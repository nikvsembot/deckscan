// Cyberpunk TCG news for the app's News tab → data/news/cyberpunk.json, plus data/news/posts.json (full blog posts).
//
// Sources, all official:
//  - the official site's content (cyberpunktcg.com runs on the netdeck content API, same as the card database):
//    dev blog, events calendar, Edgerunner Open Regional schedule, card errata, and the list of site pages
//  - official tournaments with decklists (the deck builder's "Tournament decks"; used as soon as the API offers them)
//  - the Rules FAQ (data/rules/cyberpunk.json, built just before this) and the card list (data/cards.json)
// What counts as new is decided against a small state file of first-seen dates (argv[2], default
// .cache/news-state.json; the workflow also keeps a copy on the price-history branch). On the very first run
// everything that already exists is recorded as "seen before" so the feed doesn't fill up with old things.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { UA, log, setLogPrefix, readJSON, sleep } from './shared.mjs';

setLogPrefix('news');
const API = 'https://api.netdeck.gg/api';
const SITE = 'https://cyberpunktcg.com';
const OUT = 'data/news';
const STATE_FILE = process.argv[2] || '.cache/news-state.json';
const FIXTURE = process.env.NEWS_FIXTURE || '';        // folder with blog.json, pages.json, page-<slug>.json, tournaments.json
const TODAY = (process.env.NEWS_TODAY || new Date().toISOString()).slice(0, 10);
const KEEP_DAYS = 120, MAX_ITEMS = 80, POSTS_WITH_BODY = 30;
const ASIA = /\b(japan|japanese|tokyo|osaka|kyoto|nagoya|yokohama|fukuoka|sapporo|asia|apac|korea|seoul|taiwan|taipei|china|chinese|hong kong|singapore|thailand|bangkok|philippines|manila|indonesia|jakarta|malaysia|vietnam|australia|melbourne|sydney|new zealand)\b|日本|東京|大阪/i;

const daysAgo = n => { const d = new Date(TODAY + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const httpsUrl = u => (!u ? null : u.startsWith('//') ? 'https:' + u : /^https?:\/\//.test(u) ? u : u.startsWith('/') ? SITE + u : null);

// ---------------------------------------------------------------- fetching
async function request(url, opts = {}, tries = 3) {
  let last;
  for (let t = 0; t < tries; t++) {
    try {
      const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) } });
      if (r.status === 404) { const e = new Error('HTTP 404'); e.status = 404; throw e; }
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
      return await r.json();
    } catch (e) { last = e; if (e.status === 404) break; await sleep(1500 * (t + 1)); }
  }
  throw last;
}
async function fixture(file) {
  try { return JSON.parse(await fs.readFile(path.join(FIXTURE, file), 'utf8')); }
  catch { const e = new Error('fixture missing: ' + file); e.status = 404; throw e; }
}
/** The official site's content API (Contentful-style query). */
async function content(params) {
  if (FIXTURE) {
    const f = params.content_type === 'cyberpunkBlogPost' ? 'blog.json'
      : params['fields.slug'] ? `page-${params['fields.slug']}.json` : 'pages.json';
    return fixture(f);
  }
  return request(`${API}/cyberpunk/content/query`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ params }) });
}
const getApi = p => (FIXTURE ? fixture(p.replace(/^\/cyberpunk\//, '').replace(/[/?=&]+/g, '_') + '.json') : request(API + p));

// ---------------------------------------------------------------- pieces
const sources = {};
async function step(name, fn) {
  try { const v = await fn(); sources[name] = 'ok'; return v; }
  catch (e) { sources[name] = e.status === 404 ? 'not available' : 'failed: ' + e.message; log(`${name}: ${sources[name]}`); return null; }
}

/** Contentful page → its markdown blocks in order, with the section they're in. */
function pageBlocks(p) {
  const page = p?.items?.[0];
  if (!page) return [];
  const byId = Object.fromEntries((p.includes?.Entry || []).map(e => [e.sys.id, e]));
  const out = [];
  const walk = (link, section) => {
    const e = byId[link?.sys?.id];
    if (!e) return;
    const f = e.fields || {}, type = e.sys.contentType?.sys?.id || '';
    if (f.bodyMarkdown) out.push({ id: e.sys.id, section, heading: f.heading || f.title || '', md: f.bodyMarkdown, updated: e.sys.updatedAt });
    const sec = type === 'cyberpunkPageSection' ? (f.title || f.internalName || section) : section;
    for (const v of Object.values(f)) if (Array.isArray(v) && v[0]?.sys?.type === 'Link') v.forEach(l => walk(l, sec));
  };
  (page.fields.sectionEntries || []).forEach(l => walk(l, ''));
  return out;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** "December 11-13, 2026", "January 30 - 31, 2027", "November 13 - December 6", "February 26 – 28, 2027" → ISO start/end. */
function parseDates(txt) {
  const s = String(txt || '').toLowerCase().replace(/[–—]/g, '-');
  const re = /(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?/g;
  const found = [...s.matchAll(re)].map(m => ({ m: MONTHS.indexOf(m[1]), d: +m[2], y: m[3] ? +m[3] : null, end: m.index + m[0].length }));
  if (!found.length) return null;
  const a = found[0];
  let b = found[1] || null;
  if (!b) { const r = s.slice(a.end).match(/^\s*-\s*(\d{1,2})(?:\s*,?\s*(\d{4}))?/); if (r) b = { m: a.m, d: +r[1], y: r[2] ? +r[2] : null }; }
  const year = (b?.y || a.y) ?? guessYear(a.m);
  const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const start = iso(a.y ?? (b && b.m < a.m ? year - 1 : year), a.m, a.d);
  const end = b ? iso(b.y ?? year, b.m, b.d) : start;
  return { start, end };
}
function guessYear(m) {   // a date without a year: the next time that month comes round (from about a month ago)
  const t = new Date(TODAY + 'T12:00:00Z'), y = t.getUTCFullYear();
  return m < t.getUTCMonth() - 1 ? y + 1 : y;
}

/** "__Date:__ …" style lines of a markdown block → { Date: '…', Venue: '…' }. */
function fieldsOf(md) {
  const f = {};
  for (const m of md.matchAll(/__([^_]+?):?__:?\s*([^\n]+)/g)) f[m[1].replace(/:$/, '').trim()] = m[2].trim();
  return f;
}
const links = md => [...md.matchAll(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map(m => ({ label: m[1].replace(/\s*>$/, '').trim(), url: httpsUrl(m[2]) })).filter(l => l.url);
const stripMd = s => String(s || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, '$1').replace(/^#+\s*/gm, '').replace(/\n{2,}/g, '\n').trim();

function eventsFrom(blocks, kind) {
  const out = [];
  for (const b of blocks) {
    const f = fieldsOf(b.md);
    if (!f.Date) continue;
    const when = parseDates(f.Date);
    const ls = links(b.md);
    out.push({
      key: hash(norm(b.heading) + '|' + (when?.start || f.Date)),
      title: b.heading || 'Event', kind: /in-store/i.test(b.section) ? 'store' : kind,
      dateText: f.Date, start: when?.start || null, end: when?.end || null,
      venue: f.Venue || f.Location || '', offer: stripMd(f['What’s on offer'] || f["What's on offer"] || f.Description || f.Format || ''),
      info: Object.entries(f).filter(([k]) => /ticket|lottery|sales/i.test(k)).map(([k, v]) => `${k}: ${stripMd(v)}`).slice(0, 3),
      links: ls.slice(0, 3),
    });
  }
  return out;
}

/** "### Card name" sections of the errata page. */
function errataFrom(blocks) {
  const out = [];
  for (const b of blocks) {
    for (const part of b.md.split(/^###\s+/m).slice(1)) {
      const [head, ...rest] = part.split('\n');
      const body = rest.join('\n');
      const img = body.match(/!\[[^\]]*\]\(([^)\s]+)/)?.[1];
      out.push({ key: hash(norm(head)), title: head.replace(/[*_]/g, '').trim(), text: stripMd(body), img: httpsUrl(img) });
    }
  }
  return out;
}

/** Best guess at which card a title like "Johnny Silverhand: Never Stop Fighting (Beta Iconic Rare)" is about. */
function cardMatcher(cards) {
  const full = new Map(), names = new Map();
  for (const c of cards) {
    full.set(norm(c.s ? `${c.n} ${c.s}` : c.n), c.id);
    const k = norm(c.n);
    names.set(k, names.has(k) && names.get(k) !== c.id ? null : c.id);
  }
  const keys = [...full.keys()].sort((a, b) => b.length - a.length);
  return title => {
    const t = norm(String(title).replace(/\([^)]*\)/g, ''));
    if (full.has(t)) return full.get(t);
    const k = keys.find(k => t.startsWith(k + ' ') || t === k);
    return k ? full.get(k) : names.get(t) || null;
  };
}

/** Pull a decklist out of a tournament deck, whatever shape the API gives it ([{ name|card, quantity|count }…]). */
function deckText(deck, cardName) {
  const lines = { legends: [], main: [] };
  const seen = new Set();
  const walk = (v, zone) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) return v.forEach(x => walk(x, zone));
    const q = v.quantity ?? v.count ?? v.qty ?? v.copies;
    const ref = v.card?.name ? v.card : v;
    const name = ref.name || ref.card_name || cardName(ref.card_id || ref.cardId || ref.slug || ref.id);
    if (typeof q === 'number' && q > 0 && name) {
      const legend = /legend/i.test(zone || '') || /legend/i.test(ref.type || ref.card_type || '');
      const sub = ref.subtitle || ref.subname;
      const full = sub && !name.includes(sub) ? `${name}: ${sub}` : name;
      (legend ? lines.legends : lines.main).push(`${q} ${full}`);
      return;
    }
    for (const [k, x] of Object.entries(v)) if (x && typeof x === 'object') walk(x, /legend|main|side|deck|zone/i.test(k) ? k : (v.zone || v.name || zone));
  };
  walk(deck, '');
  const n = lines.main.reduce((a, l) => a + parseInt(l, 10), 0);
  if (n < 30) return null;
  return [...(lines.legends.length ? ['Legends:', ...lines.legends, '', 'Deck:'] : []), ...lines.main].join('\n');
}

// ---------------------------------------------------------------- main
const fresh = await readJSON(STATE_FILE, null);
const state = fresh || { v: 1, started: TODAY, printings: {}, faq: {}, errata: {}, pages: {}, events: {}, tournaments: {} };
state.legal ||= {}; state.legalChanges ||= [];
const INIT = '';                                   // "already there before the News tab existed"
const firstSeen = (bucket, key) => {
  if (!(key in state[bucket])) state[bucket][key] = fresh ? TODAY : INIT;
  return state[bucket][key];
};
const isNew = d => !!d && d >= daysAgo(KEEP_DAYS);
const items = [];

// cards: new printings (promos, Set 2 cards once they're in the database)
const cardsData = await readJSON('data/cards.json', { cards: [], printings: [], sets: {} });
const cardById = new Map(cardsData.cards.map(c => [c.id, c]));
const nameOf = id => { const c = cardById.get(id); return c ? (c.s ? `${c.n}: ${c.s}` : c.n) : null; };
const matchCard = cardMatcher(cardsData.cards);
{
  const byDate = {};
  for (const p of cardsData.printings) {
    const d = firstSeen('printings', p.id);
    if (isNew(d)) (byDate[d] ||= []).push(p);
  }
  for (const [d, ps] of Object.entries(byDate)) {
    const cards = [...new Set(ps.map(p => p.c))];
    const sets = [...new Set(ps.map(p => cardsData.sets[p.set]?.name || p.set))];
    items.push({ id: `cards:${d}`, kind: 'cards', date: d, topics: ['cards'],
      title: cards.length === 1 ? `New card: ${nameOf(cards[0]) || 'a new card'}` : `${cards.length} new cards in the official database`,
      text: `${ps.length} new printing${ps.length === 1 ? '' : 's'} · ${sets.join(', ')}`, cards: cards.slice(0, 40), printings: ps.slice(0, 40).map(p => p.id) });
  }
}

// tournament legality (the card database's "standard" legality): bans, and cards becoming legal
{
  for (const c of cardsData.cards) {
    const now = c.leg || 'legal', before = state.legal[c.id];
    if (before !== undefined && before !== now) state.legalChanges.push({ id: c.id, from: before, to: now, date: TODAY });
    state.legal[c.id] = now;
  }
  state.legalChanges = state.legalChanges.filter(x => x.date >= daysAgo(KEEP_DAYS));
  const byDate = {};
  for (const x of state.legalChanges) (byDate[x.date] ||= []).push(x);
  for (const [d, xs] of Object.entries(byDate)) {
    const out = xs.filter(x => x.to !== 'legal'), back = xs.filter(x => x.to === 'legal');
    const names = a => a.map(x => nameOf(x.id) || x.id).join(', ');
    items.push({ id: `legal:${d}`, kind: 'legality', date: d, topics: ['rules'],
      title: out.length ? `${out.length === 1 ? 'Card' : `${out.length} cards`} no longer allowed in tournaments` : `${back.length === 1 ? 'Card' : `${back.length} cards`} allowed in tournaments again`,
      text: [out.length ? `Not allowed: ${names(out)}${out.some(x => x.to !== 'not-legal') ? ` (${[...new Set(out.map(x => x.to))].join(', ')})` : ''}` : '', back.length ? `Allowed again: ${names(back)}` : ''].filter(Boolean).join(' · '),
      cards: xs.map(x => x.id).slice(0, 20), url: `${SITE}/cards` });
  }
}

// Rules FAQ: new or reworded rulings
{
  const rules = await readJSON('data/rules/cyberpunk.json', null);
  const byDate = {};
  for (const p of rules?.passages || []) {
    if (p.kind !== 'faq') continue;
    const d = firstSeen('faq', hash(norm(p.text)));
    if (isNew(d)) (byDate[d] ||= []).push(p);
  }
  for (const [d, ps] of Object.entries(byDate)) {
    items.push({ id: `faq:${d}`, kind: 'faq', date: d, topics: ['rules'],
      title: ps.length === 1 ? 'New ruling in the official Rules FAQ' : `${ps.length} new rulings in the official Rules FAQ`,
      rulings: ps.slice(0, 12).map(p => ({ section: p.section || '', text: p.text })), url: `${SITE}/rules-faq` });
  }
  sources.faq = rules ? 'ok' : 'missing';
}

// official blog
const blog = await step('blog', () => content({ content_type: 'cyberpunkBlogPost', order: '-fields.publishedAt', limit: '60', include: '0' }));
const posts = {};
for (const [i, it] of (blog?.items || []).entries()) {
  const f = it.fields || {};
  if (!f.slug || !f.title) continue;
  const date = String(f.publishedAt || it.sys?.createdAt || '').slice(0, 10);
  if (!date || date > TODAY) continue;                                        // scheduled for later
  const tags = f.tags || [];
  const hay = `${f.title} ${f.excerpt || ''} ${tags.join(' ')}`;
  const topics = ['official'];
  if (tags.some(t => /decklist|metagame/i.test(t)) || /decklist|winning deck|top 8|meta/i.test(f.title)) topics.push('decks');
  if (tags.some(t => /organized play|edgerunner open|event|convention/i.test(t)) || /tournament|showdown|brawl|edgerunner open|eor\b|invitational|convention|pax/i.test(f.title)) topics.push('events');
  if (/reveal|preview|spoiler|set two|set 2|burn bright|new card|promo|prize card|art\b/i.test(hay)) topics.push('cards');
  if (/\bban|legality|errata|rules|faq|most wanted/i.test(hay)) topics.push('rules');
  if (ASIA.test(`${hay} ${f.bodyMarkdown || ''}`)) topics.push('japan');
  items.push({ id: `post:${f.slug}`, kind: 'post', date, topics, title: f.title, text: (f.excerpt || '').trim(), tags,
    author: [f.author, f.authorTitle].filter(Boolean).join(', '), img: httpsUrl(f.heroImageUrl), imgAlt: f.heroImageAlt || '',
    url: `${SITE}/blog/${f.slug}`, slug: f.slug, cards: [] });
  if (i < POSTS_WITH_BODY && f.bodyMarkdown) posts[f.slug] = f.bodyMarkdown;
}

// events: calendar + Edgerunner Open Regionals
let events = [];
for (const [slug, kind] of [['eor', 'eor'], ['calendar', 'convention']]) {
  const p = await step(`page:${slug}`, () => content({ content_type: 'cyberpunkPage', 'fields.slug': slug, limit: '1', include: '4' }));
  events.push(...eventsFrom(pageBlocks(p), kind));
}
{
  const seen = new Set();
  events = events.filter(e => (seen.has(e.key) ? false : seen.add(e.key)));
  for (const e of events) {
    const d = firstSeen('events', e.key);
    if (isNew(d) && (!e.end || e.end >= TODAY)) items.push({ id: `event:${e.key}`, kind: 'event', date: d, topics: ['events', ...(ASIA.test(`${e.title} ${e.venue}`) ? ['japan'] : [])],
      title: `New event: ${e.title}`, text: [e.dateText, e.venue].filter(Boolean).join(' · '), event: e.key, url: e.links[0]?.url || `${SITE}/calendar` });
  }
  events = events.filter(e => !e.end || e.end >= daysAgo(1)).sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
}

// errata
let errata = [];
{
  const p = await step('page:errata', () => content({ content_type: 'cyberpunkPage', 'fields.slug': 'errata', limit: '1', include: '4' }));
  errata = errataFrom(pageBlocks(p)).map(e => ({ ...e, card: matchCard(e.title), first: firstSeen('errata', e.key) }));
  for (const e of errata) if (isNew(e.first)) items.push({ id: `errata:${e.key}`, kind: 'errata', date: e.first, topics: ['rules'],
    title: `Errata: ${e.title}`, text: e.text, img: e.img, cards: e.card ? [e.card] : [], url: `${SITE}/errata` });
}

// new pages on the official site (e.g. a ban list)
{
  const p = await step('pages', () => content({ content_type: 'cyberpunkPage', limit: '100', include: '0' }));
  for (const it of p?.items || []) {
    const f = it.fields || {};
    if (!f.slug) continue;
    const d = firstSeen('pages', f.slug);
    if (isNew(d)) items.push({ id: `page:${f.slug}`, kind: 'page', date: d, topics: ['official', ...(/ban|legal|most wanted|errata|rules/i.test(f.pageTitle || f.slug) ? ['rules'] : [])],
      title: `New on the official site: ${f.pageTitle || f.slug}`, text: stripMd(f.introMarkdown || '').slice(0, 300), url: `${SITE}/${f.slug}` });
  }
}

// official tournament decks (the deck builder's "Tournament decks", once it's live)
{
  const list = await step('tournaments', () => getApi('/cyberpunk/tournaments?official=true'));
  for (const t of (list?.items || []).slice(0, 12)) {
    if (!t?.id) continue;
    const date = String(t.ends_at || t.starts_at || '').slice(0, 10) || firstSeen('tournaments', t.id);
    firstSeen('tournaments', t.id);
    if (date < daysAgo(KEEP_DAYS)) continue;
    const full = await step(`tournament:${t.id}`, () => getApi(`/cyberpunk/tournaments/${encodeURIComponent(t.id)}`)) || {};
    const decks = (full.decks || full.items || full.standings || []).slice(0, 8).map((d, i) => ({
      place: d.placement ?? d.place ?? d.rank ?? d.standing ?? i + 1,
      player: d.player_name || d.owner?.display_name || d.player || '',
      name: d.name || d.deck_name || '',
      legends: (d.legends || []).map(l => l.name || nameOf(l.card_id || l.id) || l).filter(x => typeof x === 'string').slice(0, 3),
      url: d.id ? `${SITE}/decks/tournaments/${t.id}/${d.id}` : null,
      text: deckText(d, nameOf),
    }));
    items.push({ id: `tour:${t.id}`, kind: 'tournament', date, topics: ['events', 'decks'], title: `Top decks: ${t.name || 'official tournament'}`,
      text: [t.format?.name || t.format, t.deck_count ? `${t.deck_count} decks` : ''].filter(Boolean).join(' · '), decks, url: `${SITE}/decks/tournaments/${t.id}` });
  }
}

// ---------------------------------------------------------------- write
items.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
const kept = items.filter(i => i.date >= daysAgo(KEEP_DAYS)).slice(0, MAX_ITEMS);
const asiaEvents = events.filter(e => ASIA.test(`${e.title} ${e.venue}`));
const out = {
  updatedAt: new Date().toISOString(), today: TODAY, sources,
  items: kept, events: events.slice(0, 20), errata,
  japan: { nearest: asiaEvents[0]?.key || null, storesChecked: '2026-12-09', storesNote: 'The official store locator listed no Cyberpunk TCG stores within 250 miles of Tokyo when this was set up.' },
};
await fs.mkdir(OUT, { recursive: true });
await fs.writeFile(path.join(OUT, 'cyberpunk.json'), JSON.stringify(out));
await fs.writeFile(path.join(OUT, 'posts.json'), JSON.stringify(posts));
await fs.mkdir(path.dirname(STATE_FILE), { recursive: true });
await fs.writeFile(STATE_FILE, JSON.stringify(state));
log(`${kept.length} items (${Object.entries(kept.reduce((a, i) => ({ ...a, [i.kind]: (a[i.kind] || 0) + 1 }), {})).map(([k, n]) => `${k} ${n}`).join(', ')}), ${events.length} upcoming events, ${errata.length} errata; sources: ${JSON.stringify(sources)}${fresh ? '' : ' (first run: existing things recorded as seen)'}`);
if (!blog && !events.length) process.exitCode = 1;     // nothing official came through: let the workflow keep yesterday's copy
