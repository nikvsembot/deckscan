#!/usr/bin/env node
// Magic: The Gathering data job — Secrets of Strixhaven (what's in the Bundle's Play Boosters).
//  1. Cards, versions and pictures from Scryfall: SOS main set, SOA Mystical Archive (English),
//     SPG Special Guests released with SOS, and SOS promos (bundle promo, prerelease, …).
//  2. Prices from Cardmarket's Magic price guide (game 1), matched exactly through each
//     Scryfall card's Cardmarket product id; Scryfall's own € price as a fallback.
//  3. Scan fingerprints of every card face + the recognition self-test (shared with Cyberpunk).
// Writes data/mtg/cards.json, prices.json, fp.json, fp.bin, meta.json.
// To add more sets later, extend SETS below.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setFixture, setLogPrefix, getJSON, readJSON, log, sleep, buildFingerprints, buildIndex, selfTest, writeIndex, experiment, boxWeights } from './shared.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'mtg');
const CACHE_DIR = path.join(ROOT, '.cache');
const FIXTURE = process.env.DECKSCAN_MTG_FIXTURE || null;
const SELFTEST_ROUNDS = process.argv.includes('--no-selftest') ? 0 : Number(process.env.SELFTEST_ROUNDS || 2);
// recognition tuning (see EXPERIMENT): blur references like a camera would; penalise "magnet" cards
const REF_BLUR = Number(process.env.MTG_REF_BLUR ?? 2);
const HUB_LAMBDA = Number(process.env.MTG_HUB_LAMBDA ?? 0.25);
const ART_FOCUS = process.env.MTG_ART === '1';            // weight the artwork box more than frame/text
const TOPK = Number(process.env.MTG_TOPK ?? 24);           // candidate cards compared in detail
const AUG = Number(process.env.MTG_AUG ?? 0);             // simulated camera shots averaged into each reference
const ART_BOX = { x0: 0.07, x1: 0.93, y0: 0.1, y1: 0.57 };
const EXPERIMENT = !!process.env.EXPERIMENT;
setFixture(FIXTURE);
setLogPrefix('[mtg]');

const SCRY = 'https://api.scryfall.com';
const CM_PRICE_URL = 'https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_1.json';
// [Scryfall query, set label]; SPG is a running set, so only the Special Guests released with SOS are kept.
const MAIN_SET = 'sos';
const SETS = [
  ['e:sos', 'sos'],
  ['e:soa', 'soa'],
  ['e:spg', 'spg'],
  ['e:psos', 'psos'],
  ['e:soc', 'soc'],          // Secrets of Strixhaven Commander decks (5 precons + Codex Bundle promos)
  ['e:40k', '40k'],          // Warhammer 40,000 Commander decks (regular + Collector's Edition surge foils)
  ['e:msh', 'msh'],          // Marvel Super Heroes main set (some precon cards and the Islands are printed only here)
  ['e:msc', 'msc'],          // Marvel Super Heroes Commander decks (Avengers Assemble, Wakanda Forever, The Fantastic Four, Doom Prevails; + Collector's Editions)
  ['e:tsos', 'tsos'],        // Secrets of Strixhaven tokens (Inkling, Pest, Elemental, Spirit, Fractal, Treasure …)
];
const SET_NAMES = { sos: 'Secrets of Strixhaven', soa: 'Mystical Archive', spg: 'Special Guests', psos: 'SOS Promos', soc: 'Secrets of Strixhaven Commander', '40k': 'Warhammer 40,000 Commander', msh: 'Marvel Super Heroes', msc: 'Marvel Super Heroes Commander', tsos: 'SOS Tokens' };
const SET_ORDER = ['sos', 'soa', 'spg', 'psos', 'soc', '40k', 'msh', 'msc', 'tsos'];
// Suggested decks (decks/mtg/*.txt) are shown in the app's Decks tab. Every card they use that isn't in the sets
// above is added too, with all its English paper printings (so prices and "cheapest version" work). Their printings
// get set labels "x:<scryfall set code>". To keep the scanner sharp they get no scan references by default
// (6 per card took the self-test from 66% to 52% auto-add); MTG_EXTRA_REFS=N scans the newest N printings of each.
const DECKS_DIR = process.env.DECKSCAN_MTG_DECKS || path.join(ROOT, 'decks', 'mtg');
const EXTRA_REFS = Number(process.env.MTG_EXTRA_REFS ?? 0);
// tokens, art cards etc. aren't playable cards; World Championship / Collectors' Edition cards (memorabilia, not
// tournament legal) are kept: they play the same at a casual table and can cost far less (gold-border Gaea's Cradle)
const SKIP_SET_TYPES = new Set(['token', 'minigame', 'alchemy']);
const SKIP_LAYOUTS = new Set(['art_series', 'token', 'double_faced_token', 'emblem', 'planar', 'scheme', 'vanguard']);

const COLOR = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
const TYPES = ['Creature', 'Planeswalker', 'Battle', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Land'];
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

async function search(q) {
  const out = [];
  // include_extras: tokens are "extras" on Scryfall and are left out of searches otherwise
  let url = `${SCRY}/cards/search?q=${encodeURIComponent(q)}&unique=prints&order=set${/\be:t/.test(q) ? '&include_extras=true' : ''}`;
  while (url) {
    let j;
    try { j = await getJSON(url); }
    catch (e) { if (/HTTP 404|fixture: no file/.test(e.message)) break; throw e; } // no cards for this query (yet)
    out.push(...j.data);
    url = j.has_more ? j.next_page : null;
    await sleep(550); // Scryfall allows about 2 searches per second (HTTP 429 when faster)
  }
  return out;
}

function face(c) { return c.card_faces?.[0] || c; }
function mainType(typeLine) {
  const front = String(typeLine || '').split('//')[0];
  return TYPES.find(t => front.includes(t)) || 'Other';
}
function colorName(c) {
  const cols = c.colors ?? face(c).colors ?? [];
  if (!cols.length) return mainType(c.type_line) === 'Land' ? 'Land' : 'Colorless';
  return cols.length > 1 ? 'Multi' : COLOR[cols[0]];
}
// Collectors'/International Edition and 30th Anniversary have non-standard backs; World Championship decks have gold borders
const NOT_LEGAL_SETS = new Set(['ced', 'cei', '30a']);
function variantLabel(c) {
  // every Marvel card has 'universesbeyond'; a Marvel precon printing = the regular deck's non-foil card + the Collector's
  // Edition surge foil, so 'surgefoil' only names it when the printing is foil-only
  const shared = (c.finishes || []).includes('nonfoil');
  const fx = c.frame_effects || [], pt = (c.promo_types || []).filter(x => x !== 'universesbeyond' && !(shared && x === 'surgefoil'));
  if (c.border_color === 'gold') return 'Gold border · not tournament legal';
  if (NOT_LEGAL_SETS.has(c.set)) return 'Not tournament legal';
  if (pt.includes('bundle')) return 'Bundle promo';
  if (pt.includes('prerelease')) return 'Prerelease';
  if (pt.includes('serialized')) return 'Serialized';
  if (pt.includes('surgefoil')) return 'Surge foil';
  if (c.border_color === 'borderless') return 'Borderless';
  if (fx.includes('extendedart')) return 'Extended art';
  if (fx.includes('showcase')) return 'Showcase';
  if (c.full_art) return 'Full art';
  if ((c.finishes || []).length === 1 && c.finishes[0] === 'etched') return 'Etched';
  if (pt.length) return cap(pt[0].replace(/([a-z])([A-Z])/g, '$1 $2'));
  return '';
}

/** Suggested decks: "# Name" first line, "Commander: X", "<count> <card>"; "//" lines are comments. */
async function loadSuggested() {
  let files = [];
  try { files = (await fs.readdir(DECKS_DIR)).filter(f => f.endsWith('.txt')).sort(); } catch { return { decks: [], names: [], prints: [] }; }
  const decks = [], names = new Set(), prints = [];
  for (const f of files) {
    const all = (await fs.readFile(path.join(DECKS_DIR, f), 'utf8')).split(/\r?\n/);
    // "// Versions: sld 2690 2692" = these exact versions too (basics and cards of the sets above get no other printings)
    for (const l of all) { const m = l.match(/^\/\/\s*Versions:\s*(\w+)\s+(.+)$/i); if (m) prints.push([m[1].toLowerCase(), m[2].trim().split(/\s+/)]); }
    const lines = all.filter(l => !l.trim().startsWith('//'));
    for (const l of lines) {
      const m = l.trim().match(/^(?:commander\s*:\s*|\d+\s+)(.+)$/i);
      if (m) names.add(m[1].trim());
    }
    const title = (lines.find(l => /^#\s/.test(l)) || f).replace(/^#\s*/, '').trim();
    decks.push({ id: f.replace(/\.txt$/, ''), name: title, text: lines.join('\n').trim() + '\n' });
  }
  log(`suggested decks: ${decks.length} (${names.size} different cards)`);
  return { decks, names: [...names], prints };
}

/** Every English paper printing of the named cards (exact names), 20 names per Scryfall query. */
async function loadExtras(want, known = new Set()) {
  const all = [];
  for (let i = 0; i < want.length; i += 20) {
    const chunk = want.slice(i, i + 20);
    // include:extras — Scryfall leaves gold-border / Collectors' Edition printings out of searches without it
    all.push(...await search(`(${chunk.map(n => `!"${n.replace(/"/g, '')}"`).join(' or ')}) game:paper include:extras`));
  }
  const list = all.filter(c => (c.lang || 'en') === 'en' && !c.digital && !c.oversized && !SKIP_SET_TYPES.has(c.set_type) && !SKIP_LAYOUTS.has(c.layout));
  const found = new Set(list.flatMap(c => [c.name, c.card_faces?.[0]?.name].filter(Boolean).map(n => n.toLowerCase())));
  const missing = want.filter(n => !found.has(n.toLowerCase()) && !known.has(n.toLowerCase()));
  if (missing.length) log(`WARNING suggested-deck cards not found on Scryfall: ${missing.join(', ')}`);
  return { list, missing };
}

async function loadCards() {
  const sos = await getJSON(`${SCRY}/sets/${MAIN_SET}`);
  const raw = [];
  for (const [q, label] of SETS) {
    let list = await search(q);
    if (label === 'spg') list = list.filter(c => c.released_at === sos.released_at);
    list = list.filter(c => (c.lang || 'en') === 'en' && !c.digital);
    log(`${q}: ${list.length} printings`);
    raw.push(...list.map(c => ({ c, label })));
  }
  // cards used by the suggested decks: all printings of each one that isn't in the Warhammer decks (those you own anyway);
  // cards already here from Strixhaven (Mystical Archive, Special Guests) get their other printings too
  const suggested = await loadSuggested();
  const precon = new Set(raw.filter(r => r.label === '40k').flatMap(({ c }) => [c.name, c.card_faces?.[0]?.name].filter(Boolean).map(n => n.toLowerCase())));
  const want = suggested.names.filter(n => !precon.has(n.toLowerCase()) && !/^(snow-covered )?(plains|island|swamp|mountain|forest|wastes)$/i.test(n));
  const seen = new Set(raw.map(({ c }) => c.id));
  const known = new Set(raw.flatMap(({ c }) => [c.name, c.card_faces?.[0]?.name].filter(Boolean).map(n => n.toLowerCase())));
  const extra = want.length ? await loadExtras(want, known) : { list: [], missing: [] };
  for (const [set, nos] of suggested.prints) for (let i = 0; i < nos.length; i += 15) {
    const got = await search(`e:${set} (${nos.slice(i, i + 15).map(n => `cn:"${n}"`).join(' or ')})`);
    extra.list.push(...got.filter(c => (c.lang || 'en') === 'en' && !c.digital && nos.includes(c.collector_number) && !extra.list.some(x => x.id === c.id)));
  }
  const extraSets = {}, extraRef = new Set();
  const byOracle = new Map();
  for (const c of extra.list) {
    if (seen.has(c.id)) continue; // already in a set above (e.g. a Mystical Archive version)
    seen.add(c.id);
    const label = 'x:' + c.set;
    extraSets[label] = extraSets[label] || { name: c.set_name, short: c.set.toUpperCase(), at: c.released_at, extra: true };
    raw.push({ c, label });
    const k = c.oracle_id || c.card_faces?.[0]?.oracle_id || c.name;
    if (!byOracle.has(k)) byOracle.set(k, []);
    byOracle.get(k).push(c);
  }
  // scan references: the newest few printings of each extra card (plain versions first on the same date)
  for (const prints of byOracle.values()) {
    prints.sort((a, b) => String(b.released_at).localeCompare(String(a.released_at)) || (variantLabel(a) ? 1 : 0) - (variantLabel(b) ? 1 : 0));
    for (const c of prints.slice(0, EXTRA_REFS)) extraRef.add(c.id);
  }
  const nExtra = [...byOracle.values()].reduce((a, l) => a + l.length, 0);
  log(`suggested-deck extras: ${byOracle.size} cards, ${nExtra} printings, ${extraRef.size} with scan references`);
  const cards = new Map(), printings = [], refs = [], imgUrl = new Map(), texts = {};
  for (const { c: c0, label } of raw) {
    // reversible cards (the same card on both sides, e.g. the "Cats vs. Dogs" Secret Lair) are "Name // Name" there
    const c = c0.layout === 'reversible_card' && c0.card_faces?.length ? { ...c0, ...Object.fromEntries(['name', 'type_line', 'oracle_text', 'mana_cost', 'cmc', 'oracle_id'].filter(k => c0.card_faces[0][k] != null).map(k => [k, c0.card_faces[0][k]])) } : c0;
    const cid = 'mtg:' + (c.oracle_id || face(c).oracle_id || c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    if (!cards.has(cid)) {
      const typeLine = c.type_line || c.card_faces?.map(f => f.type_line).join(' // ') || '';
      cards.set(cid, {
        id: cid, game: 'mtg', n: c.name, s: '', t: mainType(typeLine), c: colorName(c),
        cost: c.cmc ?? null, pw: face(c).power ?? null, tough: face(c).toughness ?? null, ram: null,
        mc: face(c).mana_cost || '', tl: typeLine, ci: c.color_identity || [],
        tags: (typeLine.split('—')[1] || '').split('//')[0].trim().split(/\s+/).filter(Boolean),
        basic: /Basic Land/.test(typeLine),
        // a different card on the back: what the app shows when you turn it
        ...(!c.image_uris && c.card_faces?.[1] && c.card_faces[1].name !== c.card_faces[0].name ? { bk: { mc: c.card_faces[1].mana_cost || '', pw: c.card_faces[1].power ?? null, tough: c.card_faces[1].toughness ?? null } } : {}),
      });
      texts[cid] = c.oracle_text ?? (c.card_faces || []).map(f => `${f.name}: ${f.oracle_text || ''}`).join('\n// ');
    }
    const front = c.image_uris || c.card_faces?.[0]?.image_uris;
    const back = !c.image_uris && c.card_faces?.[1]?.image_uris;
    printings.push({
      id: c.id, c: cid, set: label, no: c.collector_number, r: cap(c.rarity), a: c.artist || '',
      v: variantLabel(c), fin: c.finishes || [], img: front?.normal || null, img2: back?.normal || null,
      cm: c.cardmarket_id || null, eur: c.prices?.eur ? +c.prices.eur : null, eurf: c.prices?.eur_foil ? +c.prices.eur_foil : null,
    });
    // one scan reference per printed face (double-faced cards can be scanned either side up)
    if (label.startsWith('x:') && !extraRef.has(c.id)) continue;
    if (front?.normal) { refs.push({ id: c.id, pid: c.id, c: cid, set: label, no: c.collector_number }); imgUrl.set(c.id, { url: front.normal, key: front.normal.split('?')[0] }); }
    if (back?.normal) { const rid = c.id + '#b'; refs.push({ id: rid, pid: c.id, c: cid, set: label, no: c.collector_number }); imgUrl.set(rid, { url: back.normal, key: back.normal.split('?')[0] }); }
  }
  const sets = {};
  for (const p of printings) { sets[p.set] = sets[p.set] || { ...(extraSets[p.set] || { name: SET_NAMES[p.set] || p.set.toUpperCase() }), n: 0 }; sets[p.set].n++; }
  log(`cards ${cards.size}, printings ${printings.length}, scan references ${refs.length}`);
  const extraReport = { cards: byOracle.size, printings: nExtra, scanReferences: extraRef.size, notFound: extra.missing };
  return { cards: [...cards.values()], printings, refs, imgUrl, sets, texts, suggested: suggested.decks, extraReport };
}

/**
 * Scryfall lists surge foils as their own printings ("231★") but mostly without a Cardmarket id. Cardmarket sells them
 * as the foil of the regular card (same product; Scryfall itself gives a few ★ printings their sibling's id), so a ★
 * printing without an id borrows the id of the same set's printing with the same number minus the ★ and is marked
 * foilOnly: only the foil prices apply to it. Returns how many printings got an id this way.
 */
export function borrowSurgeFoilIds(printings) {
  const bySetNo = new Map(printings.map(p => [`${p.set}|${p.no}`, p]));
  let n = 0;
  for (const p of printings) {
    if (p.cm || !/★$/.test(p.no)) continue;
    const sib = bySetNo.get(`${p.set}|${p.no.replace(/★$/, '')}`);
    if (sib?.cm && sib.c === p.c) { p.cm = sib.cm; p.foilOnly = true; n++; }
  }
  return n;
}

async function loadPrices(printings) {
  const r2 = x => (x == null || Number.isNaN(x) || x <= 0 ? null : Math.round(x * 100) / 100);
  const borrowed = borrowSurgeFoilIds(printings);
  log(`surge foils priced as their regular card's foil: ${borrowed}`);
  let pg = null;
  try { pg = await getJSON(CM_PRICE_URL); } catch (e) { log('Cardmarket price guide failed, using Scryfall € prices:', e.message); }
  const wanted = new Set(printings.map(p => p.cm).filter(Boolean));
  const byId = new Map();
  for (const g of pg?.priceGuides || []) if (wanted.has(g.idProduct)) byId.set(g.idProduct, g);
  const out = {};
  let cm = 0, scry = 0, none = 0;
  for (const p of printings) {
    const g = p.cm ? byId.get(p.cm) : null;
    // a trend under half the cheapest offer comes from a few odd sales (e.g. a prerelease Breeding Pool at
    // €0.39 when the cheapest copy is €10): use the 30-day average (or the cheapest offer) instead
    const fixTrend = (t, low, avg) => (t != null && low != null && t < 0.5 * low ? Math.max(avg || 0, low) : t);
    const row = g
      ? [p.cm, r2(fixTrend(g.trend, g.low, g.avg30)), r2(g.low), r2(g.avg30),
        r2(fixTrend(g['trend-foil'], g['low-foil'], g['avg30-foil'])), r2(g['low-foil']), r2(g['avg30-foil'])]
      : [p.cm, null, null, null, null, null, null];
    // a surge foil that borrowed its regular card's product: the non-foil prices belong to the regular card
    if (p.foilOnly) row[1] = row[2] = row[3] = null;
    // Scryfall's € prices also come from Cardmarket; use them only where the price guide has nothing
    if (row.slice(1).every(x => x == null) && (p.eur || p.eurf)) { row[1] = r2(p.eur); row[4] = r2(p.eurf); scry++; }
    else if (g) cm++;
    if (row.slice(1).some(x => x != null)) out[p.id] = row; else none++;
  }
  log(`prices: ${cm} from Cardmarket price guide, ${scry} from Scryfall, ${none} without a price`);
  return {
    prices: { updatedAt: pg?.createdAt || new Date().toISOString(), fetchedAt: new Date().toISOString(), currency: 'EUR',
      fields: ['idProduct', 'trend', 'low', 'avg30', 'trendFoil', 'lowFoil', 'avg30Foil'], p: out },
    report: { fromCardmarket: cm, fromScryfall: scry, noPrice: none, noCardmarketId: printings.filter(p => !p.cm).map(p => `${p.set} ${p.no}`).slice(0, 40) },
  };
}

async function main() {
  const t0 = Date.now();
  await fs.mkdir(OUT, { recursive: true });
  const { cards, printings, refs, imgUrl, sets, texts, suggested, extraReport } = await loadCards();
  if (!printings.length) throw new Error('Scryfall returned no cards');
  const pr = await loadPrices(printings);
  const fp = await buildFingerprints(refs, imgUrl, SELFTEST_ROUNDS > 0 || EXPERIMENT, {
    cacheFile: path.join(CACHE_DIR, 'mtg-fp-cache.json'), imgDir: path.join(CACHE_DIR, 'mtg-img'), concurrency: 4, delayMs: 60, refBlur: REF_BLUR,
    weights: ART_FOCUS ? boxWeights(ART_BOX) : null, weightsId: ART_FOCUS ? 'art' : '', aug: AUG,
  });
  const index = buildIndex(refs, fp.cache);
  index.weights = ART_FOCUS ? boxWeights(ART_BOX) : null;
  const prevMeta = await readJSON(path.join(OUT, 'meta.json'), {});
  const st = SELFTEST_ROUNDS > 0 ? await selfTest(index, fp.images, SELFTEST_ROUNDS, { lambda: HUB_LAMBDA, weights: index.weights, topK: TOPK }) : prevMeta.selftest || null;
  const exp = EXPERIMENT ? await experiment(refs, fp.images, 2, [
    { blur: 2, lambda: 0.25 },
    { blur: 2, lambda: 0.25, topK: 64 },
    { blur: 2, lambda: 0.25, art: true },
    { blur: 2, lambda: 0.25, art: true, topK: 64 },
    { blur: 1, lambda: 0.25, aug: 3 },
    { blur: 1, lambda: 0.25, aug: 3, topK: 64 },
    { blur: 1, lambda: 0.25, aug: 3, art: true, topK: 64 },
  ], ART_BOX) : null;

  // the app doesn't need these per-printing helper fields
  const slim = printings.map(({ eur, eurf, cm, ...p }) => p);
  // the main sets first, then the suggested-deck extras newest first
  const setOrder = Object.keys(sets).sort((a, b) => {
    const ia = SET_ORDER.indexOf(a), ib = SET_ORDER.indexOf(b);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    return String(sets[b].at || '').localeCompare(String(sets[a].at || ''));
  });
  await fs.writeFile(path.join(OUT, 'suggested.json'), JSON.stringify({ decks: suggested }));
  await fs.writeFile(path.join(OUT, 'cards-text.json'), JSON.stringify(texts));   // rules text, for the Claude deck advisor
  await fs.writeFile(path.join(OUT, 'cards.json'), JSON.stringify({ updatedAt: new Date().toISOString(), source: 'Scryfall', game: 'mtg', sets, setOrder, cards, printings: slim }));
  await fs.writeFile(path.join(OUT, 'prices.json'), JSON.stringify(pr.prices));
  await writeIndex(OUT, index, st, p => p.pid);
  await fs.writeFile(path.join(OUT, 'meta.json'), JSON.stringify({
    builtAt: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000),
    cards: cards.length, printings: printings.length, scanReferences: index.list.length, artGroups: index.nGroups,
    imageFailures: fp.failed.slice(0, 20), lowContrastSkipped: index.lowContrast, prices: pr.report, extras: extraReport, selftest: st,
    tuning: { refBlur: REF_BLUR, hubLambda: HUB_LAMBDA, artFocus: ART_FOCUS, topK: TOPK, aug: AUG }, experiment: exp,
  }, null, 1));
  log(`done in ${Math.round((Date.now() - t0) / 1000)}s`);
}

main().catch(e => { console.error(e); process.exit(1); });
