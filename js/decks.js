// Deck rules.
// Cyberpunk TCG (official deckbuilding rules):
//  1. exactly 3 Legends with different names
//  2. 40–50 cards, not counting Legends
//  3. at most 3 copies of any card
//  4. every card within the RAM limit of its colour = sum of RAM of your Legends of that colour
// Magic: The Gathering:
//  Limited (Sealed/Draft, e.g. from the Bundle): at least 40 cards, any number of copies of what you opened.
//  Constructed (Standard etc.): at least 60 cards, at most 4 copies of a card except basic lands.
import { db, cheapest } from './data.js';

export const MTG_FORMATS = {
  limited: { name: 'Limited (40+ cards)', min: 40, copies: null },
  constructed: { name: 'Constructed (60+ cards)', min: 60, copies: 4 },
  commander: { name: 'Commander (100 cards)', min: 100, max: 100, copies: 1, commander: true },
};
export const isCommanderCard = c => /Legendary/.test(c?.tl || '') && /Creature/.test(c?.tl || '');
export const deckGame = deck => deck.game || 'cyberpunk';
export const copyLimit = (deck, card) => {
  if (deckGame(deck) !== 'mtg') return 3;
  if (card?.basic) return 99;
  return MTG_FORMATS[deck.format || 'limited'].copies || 99;
};

const CP_ORDER = ['Red', 'Blue', 'Green', 'Yellow'];
const MTG_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
/** A deck's colours, worked out from its cards: Cyberpunk = its Legends' colours; Magic = the commander's
 *  colour identity, or (no commander) every colour in the deck. Names match COLORS in app.js. */
export function deckColors(deck) {
  if (deckGame(deck) !== 'mtg') {
    const have = new Set((deck.legends || []).map(id => db.cardById.get(id)?.c).filter(Boolean));
    return [...CP_ORDER.filter(c => have.has(c)), ...[...have].filter(c => !CP_ORDER.includes(c))];
  }
  const cmd = deck.commander ? db.cardById.get(deck.commander) : null;
  const main = Object.entries(deck.main || {}).filter(([, n]) => n > 0).map(([id]) => db.cardById.get(id)).filter(Boolean);
  const ci = new Set(cmd ? cmd.ci || [] : main.flatMap(c => c.ci || []));
  const cols = [...'WUBRG'].filter(k => ci.has(k)).map(k => MTG_NAMES[k]);
  return cols.length ? cols : cmd || main.length ? ['Colorless'] : [];
}

const MTG_ORDER = ['White', 'Blue', 'Black', 'Red', 'Green'];
/** How the deck splits between its colours.
 *  Cyberpunk: copies of each colour in the main deck (Legends not counted).
 *  Magic: coloured mana symbols in the cards' costs ({1}{W}{W} = 2 White; a {W/B} hybrid counts for both).
 *  → { parts: [{ c, n, pct }], total, unit }. Colours of the Legends / commander with no cards yet show with n 0. */
export function deckColorSplit(deck) {
  const isMtg = deckGame(deck) === 'mtg';
  const order = isMtg ? MTG_ORDER : CP_ORDER;
  const unit = isMtg ? 'mana symbols' : 'cards';
  const base = deckColors(deck);
  const n = {};
  for (const [id, k] of Object.entries(deck.main || {})) {
    const c = db.cardById.get(id);
    if (!c || !(k > 0)) continue;
    if (!isMtg) { if (c.c) n[c.c] = (n[c.c] || 0) + k; continue; }
    for (const sym of String(c.mc || '').match(/\{[^}]+\}/g) || [])
      for (const l of new Set(sym.slice(1, -1).split('/'))) if (MTG_NAMES[l]) n[MTG_NAMES[l]] = (n[MTG_NAMES[l]] || 0) + k;
  }
  const rank = c => (order.includes(c) ? order.indexOf(c) : 99);
  const cols = [...new Set([...base.filter(c => c !== 'Colorless'), ...Object.keys(n)])].sort((a, b) => rank(a) - rank(b));
  const code = deckCode(deck, base);
  if (!cols.length) return { parts: base.map(c => ({ c, n: 0, pct: 0 })), total: 0, unit, code };
  const total = cols.reduce((a, c) => a + (n[c] || 0), 0);
  // whole percentages that add up to 100 (largest remainder)
  const raw = cols.map(c => (total ? (100 * (n[c] || 0)) / total : 0));
  const pct = raw.map(Math.floor);
  let left = total ? 100 - pct.reduce((a, x) => a + x, 0) : 0;
  for (const i of raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]).map(x => x[1])) { if (left-- <= 0) break; pct[i]++; }
  return { parts: cols.map((c, i) => ({ c, n: n[c] || 0, pct: pct[i] })), total, unit, code };
}

const CP_LETTER = { Red: 'R', Blue: 'B', Green: 'G', Yellow: 'Y' };
const MTG_LETTER = { White: 'W', Blue: 'U', Black: 'B', Red: 'R', Green: 'G', Colorless: 'C' };
/** Colour code like the user writes it: Cyberpunk one letter per Legend, most common colour first ("RRY", "BBY");
 *  Magic the commander's colour identity in WUBRG letters ("WBR"). → [{ c, l }] */
export function deckCode(deck, base = deckColors(deck)) {
  if (deckGame(deck) === 'mtg') return base.map(c => ({ c, l: MTG_LETTER[c] || '?' }));
  const cols = (deck.legends || []).map(id => db.cardById.get(id)?.c).filter(Boolean);
  const k = {};
  for (const c of cols) k[c] = (k[c] || 0) + 1;
  const rank = c => (CP_ORDER.includes(c) ? CP_ORDER.indexOf(c) : 99);
  return cols.sort((a, b) => k[b] - k[a] || rank(a) - rank(b)).map(c => ({ c, l: CP_LETTER[c] || c[0] }));
}

export function checkDeck(deck) {
  return deckGame(deck) === 'mtg' ? checkMtg(deck) : checkCyberpunk(deck);
}

function mainCards(deck) {
  return Object.entries(deck.main).map(([id, n]) => ({ c: db.cardById.get(id), n })).filter(x => x.c && x.n > 0);
}

function checkCyberpunk(deck) {
  const legends = (deck.legends || []).map(id => db.cardById.get(id)).filter(Boolean);
  const ram = {};
  for (const l of legends) ram[l.c] = (ram[l.c] || 0) + (l.ram || 0);
  const fits = c => c.t === 'Legend' || ((ram[c.c] || 0) > 0 && (ram[c.c] || 0) >= (c.ram || 0));
  const main = mainCards(deck);
  const mainCount = main.reduce((a, x) => a + x.n, 0);
  const names = legends.map(l => l.n);
  const uniqueNames = new Set(names).size === names.length;
  const over = main.filter(x => x.n > 3);
  const badRam = main.filter(x => !fits(x.c));
  const notLegal = [...legends.map(c => ({ c })), ...main].filter(x => x.c.leg);
  const checks = [
    { ok: legends.length === 3 && uniqueNames, text: legends.length < 3 ? `Legends: ${legends.length}/3` : uniqueNames ? '3 Legends with different names' : 'Your Legends need different names' },
    { ok: mainCount >= 40 && mainCount <= 50, text: `${mainCount} cards (needs 40–50, Legends not counted)` },
    { ok: over.length === 0, text: over.length ? `More than 3 copies: ${over.map(x => x.c.n).join(', ')}` : 'Max 3 copies of each card' },
    { ok: badRam.length === 0 && legends.length > 0, text: badRam.length ? `${badRam.length} card${badRam.length > 1 ? 's' : ''} over your Legends’ RAM` : legends.length ? 'All cards within RAM limits' : 'Pick Legends to set RAM limits' },
    ...(notLegal.length ? [{ ok: false, text: `Not allowed in tournaments: ${notLegal.map(x => x.c.s ? `${x.c.n}: ${x.c.s}` : x.c.n).join(', ')}` }] : []),
  ];
  const ramText = Object.keys(ram).length ? 'RAM limit: ' + Object.entries(ram).map(([c, v]) => `${c} ${v}`).join(' · ') : '';
  const problems = checks.filter(c => !c.ok).length;
  return { checks, legal: problems === 0, problems, mainCount, fits, ram, ramText };
}

function checkMtg(deck) {
  const f = MTG_FORMATS[deck.format || 'limited'];
  const main = mainCards(deck);
  const mainCount = main.reduce((a, x) => a + x.n, 0);
  const lands = main.filter(x => x.c.t === 'Land').reduce((a, x) => a + x.n, 0);
  const over = f.copies ? main.filter(x => !x.c.basic && x.n > f.copies) : [];
  const colors = [...new Set(main.flatMap(x => x.c.ci || []))];
  const NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
  const checks = [
    f.max
      ? { ok: mainCount === f.max, text: `${mainCount} cards (${f.name.toLowerCase().replace(/ \(.*/, '')} needs exactly ${f.max}, commander included)` }
      : { ok: mainCount >= f.min, text: `${mainCount} cards (${f.name.toLowerCase().replace(/ \(.*/, '')} needs at least ${f.min})` },
    f.copies
      ? { ok: over.length === 0, text: over.length ? `More than ${f.copies} copies: ${over.map(x => x.c.n).join(', ')}` : `Max ${f.copies} copies of each card (basic lands unlimited)` }
      : { ok: true, text: 'Any number of copies of cards you opened' },
    { ok: true, text: `${lands} lands${mainCount ? ` (${Math.round((100 * lands) / mainCount)}% — about ${f.commander ? '37' : '40'}% is typical)` : ''}` },
  ];
  if (f.commander) {
    const cmd = deck.commander && deck.main?.[deck.commander] ? db.cardById.get(deck.commander) : null;
    const ci = new Set(cmd?.ci || []);
    const outside = cmd ? main.filter(x => (x.c.ci || []).some(k => !ci.has(k))) : [];
    checks.push(cmd
      ? { ok: outside.length === 0, text: outside.length ? `Outside ${cmd.n}'s colours: ${outside.map(x => x.c.n).join(', ')}` : `Commander: ${cmd.n} — all cards fit its colours` }
      : { ok: false, text: 'Pick a commander (a legendary creature in the deck)' });
  }
  const problems = checks.filter(c => !c.ok).length;
  const ramText = colors.length ? 'Colours: ' + colors.map(c => NAMES[c] || c).join(' · ') : '';
  return { checks, legal: problems === 0, problems, mainCount, fits: () => true, ram: {}, ramText };
}

export function ownedByCard(cardId, coll) {
  let n = 0;
  for (const p of db.prByCard.get(cardId) || []) { const e = coll[p.id]; if (e) n += (e.n || 0) + (e.f || 0); }
  return n;
}

/** Owned vs needed copies and what the missing ones cost (cheapest printing, Cardmarket trend). */
export function deckNeeds(deck, coll) {
  const want = new Map();
  for (const id of deck.legends || []) want.set(id, (want.get(id) || 0) + 1);
  for (const [id, n] of Object.entries(deck.main)) if (n > 0) want.set(id, (want.get(id) || 0) + n);
  let totalCopies = 0, ownedCopies = 0, missingCost = 0;
  const missing = [];
  for (const [id, n] of want) {
    const card = db.cardById.get(id);
    if (!card) continue;
    const have = Math.min(ownedByCard(id, coll), n);
    totalCopies += n; ownedCopies += have;
    if (have < n) {
      const cheap = cheapest(id);
      const cost = cheap ? cheap.v * (n - have) : 0;
      missingCost += cost;
      missing.push({ card, need: n - have, cheap, cost });
    }
  }
  missing.sort((a, b) => b.cost - a.cost);
  return { totalCopies, ownedCopies, missing, missingCost };
}
