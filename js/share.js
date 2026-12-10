// Talking to Claude without an API: "Copy for Claude" turns the collection + decks into compact text to paste
// into a Claude chat, and importDeck() reads a deck list Claude (or any site) wrote back.
import { db, cardOf, fullName, setShort, price, eur, gameOf, GAMES, pricesDate } from './data.js';
import { checkDeck, deckGame, MTG_FORMATS, deckNeeds, deckColorSplit } from './decks.js';

const FORMAT_NOTE = {
  cyberpunk: 'Deck rules: 3 Legends with different names, 40–50 other cards, max 3 copies of a card, RAM per colour = sum of the Legends\' RAM.',
  mtg: 'Formats in the app: Limited (40+), Constructed (60+, max 4), Commander (exactly 100, singleton, commander\'s colours).',
};

function printingLine(pid, e) {
  const pr = db.prById.get(pid), c = cardOf(pid);
  if (!pr || !c) return null;
  const out = [];
  if (e.n) out.push(`${e.n}× ${fullName(c)} | ${setShort(pr.set)} #${pr.no}${pr.v ? ' ' + pr.v : ''} | ${eur(price(pid))}`);
  if (e.f) out.push(`${e.f}× ${fullName(c)} | ${setShort(pr.set)} #${pr.no}${pr.v ? ' ' + pr.v : ''} FOIL | ${eur(price(pid, true))}`);
  return out.join('\n');
}

function cardStats(c) {
  if (c.game === 'mtg') return [c.mc && c.mc.replace(/[{}]/g, ''), c.tl, c.pw != null && `${c.pw}/${c.tough}`].filter(Boolean).join(', ');
  return [c.c, c.t, c.cost != null && `cost ${c.cost}`, c.pw != null && `power ${c.pw}`, c.ram != null && `RAM ${c.ram}`, c.tags?.length && c.tags.join('/')].filter(Boolean).join(', ');
}

export function deckText(d) {
  const game = deckGame(d), lines = [];
  const chk = checkDeck(d);
  lines.push(`## ${d.name}${game === 'mtg' ? ` (${MTG_FORMATS[d.format || 'limited'].name})` : ''} — ${chk.mainCount} cards, ${chk.legal ? 'legal' : chk.checks.filter(x => !x.ok).map(x => x.text).join('; ')}`);
  if (game === 'cyberpunk' && d.legends?.length) lines.push('Legends:', ...d.legends.map(id => `1 ${fullName(db.cardById.get(id))}`), 'Main:');
  if (game === 'mtg' && d.commander) lines.push(`Commander: ${fullName(db.cardById.get(d.commander))}`);
  for (const [id, n] of Object.entries(d.main || {})) if (n > 0 && db.cardById.get(id)) lines.push(`${n} ${fullName(db.cardById.get(id))}`);
  return lines.join('\n');
}

/** Everything Claude needs to give advice: owned cards (with stats + prices) and the saved decks. */
export function exportText(game, coll, decks) {
  const owned = Object.entries(coll).filter(([pid, e]) => gameOf(pid) === game && db.prById.has(pid) && (e.n || e.f));
  const byCard = new Map();
  for (const [pid, e] of owned) {
    const c = cardOf(pid);
    if (!byCard.has(c.id)) byCard.set(c.id, []);
    byCard.get(c.id).push([pid, e]);
  }
  const cards = [...byCard.keys()].map(id => db.cardById.get(id)).sort((a, b) => (a.t || '').localeCompare(b.t || '') || fullName(a).localeCompare(fullName(b)));
  let copies = 0, value = 0;
  for (const [pid, e] of owned) { copies += (e.n || 0) + (e.f || 0); value += (e.n || 0) * (price(pid) || 0) + (e.f || 0) * (price(pid, true) || 0); }
  const myDecks = Object.values(decks).filter(d => deckGame(d) === game);
  const out = [
    `DECKSCAN EXPORT — ${GAMES[game].name} — ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`,
    `Prices: Cardmarket trend in €, updated ${pricesDate(game)}. ${FORMAT_NOTE[game]}`,
    `To save a deck you suggest: write it as "<count> <card name>" lines (with "Legends:"/"Commander:" headers where needed) — I paste it into Decks → Import deck.`,
    `To add a how-to-play guide, put it after the list: a "Quick guide:" line, then 5–8 short bullets to skim; then a "Full guide:" line, then the detailed guide (## headings, - bullets, 1. steps, **bold**).`,
    '',
    `COLLECTION — ${copies} cards, ${cards.length} different, worth ${eur(value)}`,
  ];
  for (const c of cards) {
    out.push(`# ${fullName(c)} — ${cardStats(c)}`);
    for (const [pid, e] of byCard.get(c.id)) { const l = printingLine(pid, e); if (l) out.push(l); }
  }
  out.push('', `DECKS — ${myDecks.length}`);
  for (const d of myDecks) {
    const need = deckNeeds(d, coll);
    const sp = deckColorSplit(d);
    const code = sp.code.map(x => x.l).join('');
    const colTxt = (code ? `${deckGame(d) === 'mtg' ? 'colours' : 'Legends'} ${code}; ` : '') + (sp.total ? `${sp.unit} ${sp.parts.map(p => `${p.c} ${p.n}`).join(' / ')}; ` : '');
    out.push(deckText(d), `(${colTxt}owned ${need.ownedCopies}/${need.totalCopies}${need.missingCost > 0 ? `, missing cards cost ${eur(need.missingCost)}` : ''}; how-to-play guide: ${hasGuide(d) ? 'yes' : 'not yet'})`, '');
  }
  out.push('END OF EXPORT');
  return out.join('\n');
}

// ---------------------------------------------------------------- how-to-play guides
// A deck can carry deck.guide = { quick, full, updated }: "quick" is a few bullets to skim, "full" the detailed guide.
// Written as plain text with light markdown (## headings, - bullets, 1. steps, **bold**).
const GUIDE_HEAD = /^(?:#{1,3}\s*)?\**\s*(quick( guide| version)?|short( guide| version)?|at a glance|full( guide| version)?|detailed( guide| version)?|how to play( in detail)?)\s*\**\s*:?\s*\**$/i;
const guideKind = h => (/^(quick|short|at a glance)/i.test(h) ? 'quick' : 'full');
export const hasGuide = d => !!(d?.guide && (d.guide.quick || d.guide.full));

/** Splits pasted guide text at "Quick guide:" / "Full guide:" lines. No such lines: it's all the full guide. */
export function splitGuide(text) {
  const out = { quick: [], full: [] };
  let k = null;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const h = raw.trim().match(GUIDE_HEAD);
    if (h) { k = guideKind(h[1]); continue; }
    out[k || 'full'].push(raw.replace(/\s+$/, ''));
  }
  const clean = a => a.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { quick: clean(out.quick), full: clean(out.full) };
}
export const guideToText = g => [g?.quick && `Quick guide:\n${g.quick}`, g?.full && `Full guide:\n${g.full}`].filter(Boolean).join('\n\n');

/** What to paste into Claude to get (or update) a guide for one deck. */
export function guideRequestText(d) {
  return [
    `Write a how-to-play guide for this ${GAMES[deckGame(d)].name} deck.`,
    'Answer in exactly this shape so I can paste it into the Deckscan app:',
    'Quick guide:',
    '- 5–8 short bullets to skim before a game: the plan, key cards and what they are for, what to sell or keep, how to win.',
    'Full guide:',
    '- the detailed version, still easy to read: ## headings (The plan, Legends, Opening hand, Turn by turn, Key cards and combos, What to sell, Watch out), - bullets, 1. steps, **bold** for card names.',
    '', deckText(d),
    ...(hasGuide(d) ? ['', 'Current guide (improve it):', guideToText(d.guide)] : []),
  ].join('\n');
}

// ---------------------------------------------------------------- import
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[’`']/g, '').replace(/\s*[—–-]+\s*/g, ' - ').replace(/[^a-z0-9 /-]+/g, ' ').replace(/\s+/g, ' ').trim();

function nameIndex(game) {
  const idx = new Map(), dup = new Set();
  const put = (k, id) => { k = norm(k); if (!k) return; if (idx.has(k) && idx.get(k) !== id) dup.add(k); else idx.set(k, id); };
  for (const c of db.cards) {
    if ((c.game || 'cyberpunk') !== game) continue;
    put(fullName(c), c.id);
    if (c.s) put(`${c.n} ${c.s}`, c.id);   // "Name: Subtitle" as the official site writes it
    put(c.n, c.id);
    if (c.n.includes(' // ')) put(c.n.split(' // ')[0], c.id);
  }
  for (const k of dup) if (!db.cards.some(c => norm(fullName(c)) === k)) idx.delete(k); // ambiguous short names
  return idx;
}

/**
 * Reads a deck list: lines like "3 Card Name", "3x Card Name (SOS) 123", "- Card Name".
 * Section headers: "Legends:", "Commander:", "Main:"/"Deck:"; "Sideboard:"/"Maybe:" sections are skipped.
 * A first line "# Name", "## Name" or "Name: …" names the deck.
 * A "Quick guide:" or "Full guide:" line after the list starts the deck's how-to-play guide (see splitGuide).
 */
export function parseDeck(text, game) {
  const idx = nameIndex(game);
  const deck = { name: '', legends: [], main: {}, commander: null, unknown: [], guide: null };
  let section = 'main', guideText = null;
  for (let raw of String(text).split(/\r?\n/)) {
    let line = raw.trim();
    // "Quick guide:" / "Full guide:" after the list: everything from there on is the how-to-play guide.
    if (guideText === null && GUIDE_HEAD.test(line)) guideText = [];
    if (guideText !== null) { guideText.push(raw); continue; }
    if (!line) continue;
    const head = line.match(/^(#{1,3}\s*|name\s*:\s*|deck name\s*:\s*)(.+)$/i);
    if (head && !deck.name && !/^\d/.test(head[2])) { deck.name = head[2].replace(/\s*[—(].*$/, '').trim(); continue; }
    const sec = line.match(/^(legends?|commanders?|main( ?deck)?|deck|sideboard|maybe(board)?|considering|tokens?)\s*(\(\d+\))?\s*:?$/i);
    if (sec) { const k = sec[1].toLowerCase(); section = k.startsWith('legend') ? 'legends' : k.startsWith('commander') ? 'commander' : /side|maybe|consider|token/.test(k) ? 'skip' : 'main'; continue; }
    const inlineCmd = line.match(/^commander\s*:\s*(.+)$/i);
    if (inlineCmd) { line = '1 ' + inlineCmd[1]; section = 'commander'; }
    if (section === 'skip') continue;
    const m = line.replace(/^[-•*]\s*/, '').match(/^(?:(\d+)\s*[x×]?\s+)?(.+?)\s*(?:\([A-Za-z0-9]{2,6}\)\s*[\w★-]*)?\s*(?:\*[A-Z]+\*)?\s*(?:\|.*)?$/);
    if (!m) continue;
    const n = Math.max(1, Math.min(99, Number(m[1] || 1)));
    const id = idx.get(norm(m[2]));
    if (!id) {
      const noCardsYet = !deck.legends.length && !Object.keys(deck.main).length && !deck.commander;
      if (!deck.name && noCardsYet && !m[1] && !deck.unknown.length) deck.name = line; // a plain first line is the deck's name
      else deck.unknown.push(raw.trim());
      continue;
    }
    if (section === 'legends' && game === 'cyberpunk') { if (!deck.legends.includes(id)) deck.legends.push(id); continue; }
    if (section === 'commander' && game === 'mtg') { deck.commander = id; deck.main[id] = 1; section = 'main'; continue; }
    if (game === 'cyberpunk' && db.cardById.get(id)?.t === 'Legend' && deck.legends.length < 3 && !deck.legends.includes(id)) { deck.legends.push(id); continue; }
    deck.main[id] = (deck.main[id] || 0) + n;
  }
  if (guideText) { const g = splitGuide(guideText.join('\n')); if (g.quick || g.full) deck.guide = { ...g, updated: Date.now() }; }
  return deck;
}

// ---------------------------------------------------------------- send a deck to a friend: one link that opens it in their Deckscan
// #deck=<c|m><z|t><base64url>: c = Cyberpunk, m = Magic; z = deflate-raw packed, t = plain. The payload is the same text
// Import deck reads (list + optional guide), so it survives card-data updates and works on any copy of the app.
const b64url = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Deck list (+ guide) as plain text, for anyone: friends without the app, Claude, forums. */
export const deckShareText = (d, withGuide = true) => deckText(d) + (withGuide && hasGuide(d) ? `\n\n${guideToText(d.guide)}` : '');

export async function deckLink(d, withGuide = true) {
  const bytes = new TextEncoder().encode(deckShareText(d, withGuide));
  let packed = bytes, mode = 't';
  try { packed = await pipe(bytes, new CompressionStream('deflate-raw')); mode = 'z'; } catch { /* old browser: send it unpacked */ }
  return `${location.origin}${location.pathname}#deck=${deckGame(d) === 'mtg' ? 'm' : 'c'}${mode}${b64url(packed)}`;
}

/**
 * Inflates as much of a deflate-raw stream as is there. Chat apps and SMS often cut long links, and the deck list
 * comes first, so a cut link usually still holds the whole list. Returns { bytes, complete }.
 */
async function inflatePart(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const w = ds.writable.getWriter(), r = ds.readable.getReader();
  const parts = [];
  const reading = (async () => { try { for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); } } catch {} })();
  for (let i = 0; i < bytes.length; i += 256) await w.write(bytes.subarray(i, i + 256)).catch(() => {});
  await new Promise(res => setTimeout(res, 40));                 // let what can be decoded come out
  const complete = await w.close().then(() => true, () => false);
  await Promise.race([reading, new Promise(res => setTimeout(res, 200))]);
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return { bytes: out, complete };
}

const GUIDE_START = /\n(Quick guide|Full guide):\n/;

/**
 * { game, text, cut, listComplete, guideLost } from a #deck= link (or any text containing one), or null when there's
 * no link at all. cut = part of the link went missing on the way; text then holds what came through: the full deck
 * list when listComplete (the guide, which comes after it, is dropped), else only the first part of the list.
 */
export async function readDeckLink(input) {
  const m = String(input || '').match(/#deck=([cm])([zt])([A-Za-z0-9_-]*)/);
  if (!m) return null;
  const game = m[1] === 'm' ? 'mtg' : 'cyberpunk';
  let b64 = m[3];
  if (b64.length % 4 === 1) b64 = b64.slice(0, -1);              // a cut can leave half a character
  let bytes;
  try { bytes = unb64url(b64); } catch { return { game, text: '', cut: true, listComplete: false }; }
  let text, complete = true;
  if (m[2] === 'z') {
    if (typeof DecompressionStream === 'undefined') return { game, text: '', cut: false, oldBrowser: true };
    const r = await inflatePart(bytes);
    complete = r.complete;
    text = new TextDecoder().decode(r.bytes);
  } else text = new TextDecoder().decode(bytes);
  if (complete) return { game, text, cut: false, listComplete: true };
  // Cut: throw away the half line at the end, and a guide that only partly arrived.
  const nl = text.lastIndexOf('\n');
  text = nl >= 0 ? text.slice(0, nl) : '';
  const g = text.search(GUIDE_START);
  if (g >= 0) return { game, text: text.slice(0, g), cut: true, listComplete: true, guideLost: true };
  return { game, text, cut: true, listComplete: false };
}
