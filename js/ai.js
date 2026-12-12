// In-app rules answers via the Claude API. Off until the user pastes their own API key in Settings.
// The key stays in this browser only (localStorage, never synced) and goes straight to api.anthropic.com.
//
// askRules() lets Claude look things up while it answers (tool use):
//   find_card     — exact text + official rulings of a card. Cyberpunk: the app's daily card data + the official
//                   Rules FAQ / errata. Magic: any card ever printed, from Scryfall (text + Gatherer rulings).
//   search_rules  — Cyberpunk: the official Comprehensive Rules, Rules FAQ and errata (data/rules/cyberpunk.json).
//   search_cards  — Cyberpunk: cards whose name/text contains some words.
import { db, loadTexts, fullName, GAMES } from './data.js';
import { guidePassages } from './learn.js';

const KEY = 'deckscan.claudeKey', MODEL = 'deckscan.claudeModel', SPENT = 'deckscan.claudeSpent';
export const HAIKU = 'claude-haiku-5-5', SONNET = 'claude-sonnet-5-5';
export const AI_MODELS = [
  ['auto', 'Auto — Haiku for one card or a word, Sonnet for 2+ cards, timing and combos (recommended)'],
  [SONNET, 'Sonnet — best for rules and combos (about 1–5¢ a question)'],
  [HAIKU, 'Haiku — cheapest (a fraction of a cent), simpler questions'],
];
// USD per million tokens: input, output, cache write (5 min), cache read
const PRICES = {
  'claude-sonnet-5-5': { in: 2, out: 10, cw: 2.5, cr: 0.1 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cw: 0.125, cr: 0.01 },
};

const ls = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
export const aiKey = () => ls.get(KEY);
export const setAiKey = v => ls.set(KEY, v.trim());
export const aiModel = () => ls.get(MODEL) || 'auto';   // 'auto' | a model id
// 12 Dec 2026: Auto became the default (the user: "I think this is best"); switch everyone to it once
if (!ls.get('deckscan.autoSet')) { ls.set(MODEL, 'auto'); ls.set('deckscan.autoSet', '1'); }
export const setAiModel = v => ls.set(MODEL, v);
/** Everything spent on answers on this device so far (USD, estimated from the token counts). */
export const aiSpent = () => +ls.get(SPENT) || 0;
const addSpent = c => { if (c > 0) ls.set(SPENT, String(aiSpent() + c)); };
const costOf = (model, u = {}) => {
  const p = PRICES[model] || PRICES['claude-sonnet-5-5'];
  return ((u.input_tokens || 0) * p.in + (u.output_tokens || 0) * p.out + (u.cache_creation_input_tokens || 0) * p.cw + (u.cache_read_input_tokens || 0) * p.cr) / 1e6;
};

async function call(body, signal) {
  const key = aiKey();
  if (!key) throw new Error('No API key — add one in Settings.');
  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify(body),
    });
  } catch (e) { if (e.name === 'AbortError') throw e; throw new Error('No connection to Claude — check your internet and try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = j?.error?.message || `HTTP ${r.status}`;
    if (r.status === 401) throw new Error('The API key was not accepted — check it in Settings.');
    if (/credit balance/i.test(msg)) throw new Error('Your API credit has run out — add credit in the Claude Console (Billing).');
    if (r.status === 429) throw new Error('Too many questions at once — wait a moment and try again.');
    if (r.status === 529 || r.status >= 500) throw new Error('Claude is busy right now — try again in a minute.');
    throw new Error(msg);
  }
  addSpent(costOf(body.model, j.usage));
  return j;
}

/** Simple one-off question (used by "Test key"). */
export async function askClaude(system, messages, signal) {
  const m = aiModel();
  const j = await call({ model: m === 'auto' ? HAIKU : m, max_tokens: 700, system, messages }, signal);
  return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
}

// ---------------------------------------------------------------- official Cyberpunk rules (searched locally)
let rulesP = null;
// + the app's plain-words glossary (kind "guide", from js/learn.js), so answers and the Rules tab use the same words
export const loadRules = () => (rulesP ||= fetch('data/rules/cyberpunk.json').then(r => (r.ok ? r.json() : null)).catch(() => null)
  .then(r => (r ? { ...r, passages: [...r.passages, ...guidePassages('cyberpunk')] } : null)));
const STOP = new Set(('the a an and or of to in on for with is are be it this that if when what does do can my your you at by from as into than then their there they them ' +
  'his her its was were has have had not no yes will would how which who while each any all one get gets got card cards play played').split(' '));
const stem = w => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w);
const words = s => (String(s).toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => w.length > 2 && !STOP.has(w)).map(stem);
export const textWords = words;   // also used to find similar saved chats (js/asks.js)
function indexRules(rules) {
  if (rules._df) return;
  const df = new Map();
  for (const p of rules.passages) {
    p._w = new Set(words(`${p.section} ${p.text}`));
    for (const w of p._w) df.set(w, (df.get(w) || 0) + 1);
  }
  rules._df = df;
}
export function searchRules(rules, query, { k = 8, kinds = null } = {}) {
  if (!rules?.passages?.length) return [];
  indexRules(rules);
  const N = rules.passages.length, q = [...new Set(words(query))];
  const nums = String(query).match(/\b\d{1,2}(\.\d{1,3}){1,3}\b/g) || [];
  const scored = [];
  for (const p of rules.passages) {
    if (kinds && !kinds.includes(p.kind)) continue;
    let s = 0;
    for (const w of q) if (p._w.has(w)) s += Math.log(1 + N / (rules._df.get(w) || 1));
    if (nums.some(n => p.no === n || p.no.startsWith(n + '.'))) s += 20;
    if (s > 0) scored.push([s / Math.sqrt(1 + p.text.length / 400), p]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, k).map(([, p]) => p);
}
const cite = p => ({ source: { comp: 'Comprehensive Rules', faq: 'Rules FAQ', errata: 'Card errata', guide: 'Deckscan glossary (plain-words summary of the official rules)' }[p.kind] || p.kind, rule: p.no || undefined, section: p.section || undefined, text: p.text });

// ---------------------------------------------------------------- card lookups
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function localMatches(game, name, max = 4) {
  const n = norm(name);
  if (!n) return [];
  const cards = db.cards.filter(c => (c.game || 'cyberpunk') === game);
  const exact = cards.filter(c => norm(fullName(c)) === n || norm(c.n) === n);
  if (exact.length) return exact.slice(0, max);
  const starts = cards.filter(c => norm(fullName(c)).startsWith(n) || norm(c.n).startsWith(n));
  if (starts.length) return starts.slice(0, max);
  const all = n.split(' ');
  return cards.filter(c => all.every(w => norm(fullName(c)).includes(w))).slice(0, max);
}
// Cards named in a question ("Panam Palmer", "Panam Palmer: Strength Through Family", "Dum Dum"…).
const normCache = new Map();
const cardNorms = c => { let v = normCache.get(c.id); if (!v) normCache.set(c.id, v = [norm(fullName(c)), norm(c.n)]); return v; };
export function cardsInText(game, text, max = 6) {
  const q = ` ${norm(text)} `;
  if (q.length < 6) return [];
  const strong = [], weak = [];
  for (const c of db.cards) {
    if ((c.game || 'cyberpunk') !== game || (game === 'mtg' && /token/i.test(c.t || ''))) continue;
    const [full, name] = cardNorms(c);
    if (full !== name && q.includes(` ${full} `)) { strong.push(c); continue; }
    const longEnough = game === 'mtg' ? name.includes(' ') || name.length >= 7 : name.length >= 4;
    if (longEnough && q.includes(` ${name} `)) weak.push(c);
  }
  const named = new Set(strong.map(c => c.n));   // "Name — Subtitle" given: only that version
  return [...strong, ...weak.filter(c => !named.has(c.n))].slice(0, max);
}
// Auto: Haiku for one card or a word, Sonnet when cards work together or the order of things matters.
const HARD = /\b(whenever|in response|respond\w*|same time|at once|trigger\w*|chain\w*|combo\w*|twice|stack|interact\w*|in what order|what happens (if|when))\b/i;
export function autoModel(game, question, attached = [], prevModel = null) {
  const names = new Set([...attached.map(id => db.cardById.get(id)?.n), ...cardsInText(game, question).map(c => c.n)].filter(Boolean));
  if (names.size >= 2) return { model: SONNET, why: `${names.size} cards` };
  if (HARD.test(question)) return { model: SONNET, why: 'timing, triggers or combos' };
  if (prevModel === SONNET) return { model: SONNET, why: 'follow-up to a Sonnet answer' };
  return { model: HAIKU, why: names.size ? 'one card' : 'a simple question' };
}

function cpFacts(c) {
  return { name: fullName(c), color: c.c, type: c.t, cost: c.cost ?? undefined, power: c.pw ?? undefined, ram: c.ram ?? undefined, tags: c.tags?.length ? c.tags : undefined };
}
async function findCyberpunk(name) {
  const [texts, rules] = await Promise.all([loadTexts('cyberpunk'), loadRules()]);
  const found = localMatches('cyberpunk', name);
  if (!found.length) {
    const near = db.cards.filter(c => (c.game || 'cyberpunk') === 'cyberpunk' && norm(name).split(' ').some(w => w.length > 3 && norm(fullName(c)).includes(w))).slice(0, 8).map(fullName);
    return { error: `No Cyberpunk TCG card named "${name}".`, did_you_mean: near };
  }
  return found.map(c => {
    const inName = p => norm(`${p.section} ${p.text}`).includes(norm(c.n));
    const rulings = rules?.passages?.filter(p => (p.kind === 'faq' || p.kind === 'errata') && inName(p)).slice(0, 6).map(cite) || [];
    return { ...cpFacts(c), text: texts?.[c.id] || '(no text in the card data)', official_rulings_and_errata: rulings.length ? rulings : undefined };
  });
}
const SCRY = 'https://api.scryfall.com';
async function findMagic(name) {
  try {
    const r = await fetch(`${SCRY}/cards/named?fuzzy=${encodeURIComponent(name)}`, { headers: { Accept: 'application/json' } });
    const c = await r.json();
    if (!r.ok) {
      const ac = await fetch(`${SCRY}/cards/autocomplete?q=${encodeURIComponent(name)}`).then(x => x.json()).catch(() => ({}));
      return { error: c.details || `No Magic card named "${name}".`, did_you_mean: (ac.data || []).slice(0, 8) };
    }
    const faces = c.card_faces?.length ? c.card_faces : [c];
    let rulings = [];
    try { rulings = ((await fetch(c.rulings_uri).then(x => x.json())).data || []).slice(-12).map(x => `${x.published_at}: ${x.comment}`); } catch {}
    return {
      name: c.name,
      faces: faces.map(f => ({ name: f.name, mana_cost: f.mana_cost || undefined, type_line: f.type_line, oracle_text: f.oracle_text, power: f.power, toughness: f.toughness, loyalty: f.loyalty, defense: f.defense })),
      keywords: c.keywords?.length ? c.keywords : undefined,
      official_rulings: rulings.length ? rulings : undefined,
    };
  } catch {
    // offline: the app's own Magic cards still work
    const texts = await loadTexts('mtg');
    const found = localMatches('mtg', name);
    if (!found.length) return { error: `Couldn't reach Scryfall and "${name}" isn't in the app's Magic cards.` };
    return found.map(c => ({ name: c.n, type_line: c.tl, mana_cost: c.mc, power: c.pw ?? undefined, toughness: c.tough ?? undefined, oracle_text: texts?.[c.id] || '' }));
  }
}
async function searchCyberpunkCards(query) {
  const texts = await loadTexts('cyberpunk');
  const q = words(query);
  const hits = [];
  for (const c of db.cards) {
    if ((c.game || 'cyberpunk') !== 'cyberpunk') continue;
    const w = new Set(words(`${fullName(c)} ${(c.tags || []).join(' ')} ${texts?.[c.id] || ''}`));
    const s = q.filter(x => w.has(x)).length;
    if (s) hits.push([s, c]);
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, 15).map(([, c]) => ({ ...cpFacts(c), text: (texts?.[c.id] || '').slice(0, 300) }));
}

const TOOLS = {
  cyberpunk: [
    { name: 'find_card', description: 'Exact official text, stats, official Rules FAQ rulings and errata of a Cyberpunk TCG card. Use it for every card the question involves (never rely on memory for card text).',
      input_schema: { type: 'object', properties: { name: { type: 'string', description: 'Card name, e.g. "Jackie Welles" or "Dying Night"' } }, required: ['name'] } },
    { name: 'search_rules', description: 'Search the official Cyberpunk TCG Comprehensive Rules and Rules FAQ (plus the app\'s plain-words glossary of game terms, which the player sees in the app\'s Rules tab). Returns the most relevant passages with rule numbers. Use it for every rule the answer depends on (timing, triggers, Call, Go Solo, fight, steal, defeat, Gigs, keywords…).',
      input_schema: { type: 'object', properties: { query: { type: 'string', description: 'Keywords or a rule number, e.g. "Call legend once per turn", "steal gig", "6.3"' } }, required: ['query'] } },
    { name: 'search_cards', description: 'Find Cyberpunk TCG cards whose name, tags or text contain some words (e.g. "Go Solo", "when defeated", "Netrunner").',
      input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  ],
  mtg: [
    { name: 'find_card', description: 'Exact Oracle text, type, mana cost, P/T and official Gatherer rulings of any Magic: The Gathering card ever printed (from Scryfall). Use it for every card the question involves (never rely on memory for card text).',
      input_schema: { type: 'object', properties: { name: { type: 'string', description: 'Card name; small typos are fine' } }, required: ['name'] } },
  ],
};
async function runTool(game, name, input) {
  if (name === 'find_card') return game === 'mtg' ? findMagic(input.name) : findCyberpunk(input.name);
  if (name === 'search_rules') {
    const rules = await loadRules();
    if (!rules) return { error: 'The official rules are not available right now; answer from the card text and say that you could not check the rules.' };
    return searchRules(rules, input.query).map(cite);
  }
  if (name === 'search_cards') return searchCyberpunkCards(input.query);
  return { error: `Unknown tool ${name}` };
}
const statusOf = b => (b.name === 'find_card' ? `Looking up ${b.input?.name || 'a card'}…` : b.name === 'search_rules' ? `Checking the rules: ${b.input?.query || ''}…` : `Searching cards: ${b.input?.query || ''}…`);

function systemFor(game) {
  const g = game === 'mtg' ? 'Magic: The Gathering' : 'the Cyberpunk TCG (trading card game by WeirdCo)';
  return `You are a friendly, precise rules judge inside Deckscan, a card-collection app. The player plays ${g} and asks about cards, rules and interactions between cards — sometimes one action that sets off a long chain of triggers.

How to answer:
- Use the exact text of EVERY card involved. The app usually sends the text and official rulings of the cards named in the question, and rules passages that may apply — use those as they are. Call find_card only for a card whose text isn't included, and search_rules only for a rule that isn't included (fewer look-ups keep answers cheap). Never rely on memory for card text or rulings.
${game === 'mtg'
    ? '- Apply the Magic Comprehensive Rules (stack, triggers, replacement effects, state-based actions, layers). Use the card rulings find_card returns.'
    : '- Check every rule the answer depends on with search_rules (the official Comprehensive Rules and Rules FAQ). Card text overrides the rules; an official Rules FAQ ruling about a card settles that card.'}
- When one action causes several effects, trace the whole chain in order: what triggers, the order things happen or resolve, and the result of each step.
- Answer in short, simple English for someone still learning the game:
  1. First line: the direct answer ("Yes — …", "No — …", or exactly what happens).
  2. Then "Step by step:" as a short numbered list — only when there is a chain or a rule that isn't obvious.
  3. Last line: the rules or rulings you relied on, in brackets, e.g. (Rule 6.3.2) or (Rules FAQ: Jackie Welles).
- If the official text really doesn't settle it, say so plainly and give the most likely reading.
- No preamble, don't restate the question, no long explanations of things that weren't asked.`;
}

async function attachedContext(game, ids) {
  if (!ids?.length) return '';
  const parts = [];
  for (const id of ids) {
    const c = db.cardById.get(id);
    if (!c) continue;
    const info = await runTool(game, 'find_card', { name: game === 'mtg' ? c.n : fullName(c) });
    parts.push(JSON.stringify(info));
  }
  return parts.length ? `Cards I'm asking about (looked up by the app):\n${parts.join('\n')}` : '';
}

/** Done by the app before asking (free): the cards named in the question and the rules that may apply, so Claude needs fewer paid look-ups. */
async function prefetch(game, question, attached) {
  const named = cardsInText(game, question).filter(c => !attached.includes(c.id));
  const parts = [];
  if (named.length) {
    const infos = [];
    for (const c of named) infos.push(JSON.stringify(await runTool(game, 'find_card', { name: game === 'mtg' ? c.n : fullName(c) })));
    parts.push(`Cards named in this question (looked up by the app):\n${infos.join('\n')}`);
  }
  if (game !== 'mtg') {
    const rules = await loadRules();
    const cards = [...attached.map(id => db.cardById.get(id)), ...named].filter(Boolean);
    const about = `${question} ${cards.map(c => c.n).join(' ')}`;
    // rulings about these cards already came with find_card; add the Comprehensive Rules and other cards' rulings that fit
    const own = new Set(cards.map(c => norm(c.n)));
    const isOwn = p => [...own].some(n => norm(p.text).startsWith(n));
    const hits = [...searchRules(rules, question, { k: 4, kinds: ['comp'] }), ...searchRules(rules, about, { k: 8, kinds: ['faq'] }).filter(p => !isOwn(p)).slice(0, 2)];
    if (hits.length) parts.push(`Official rules that may apply (found by the app; use search_rules if you need others):\n${hits.map(p => JSON.stringify(cite(p))).join('\n')}`);
  }
  return parts.join('\n\n');
}

// cache the conversation so far, so each follow-up call in the tool loop re-reads it cheaply
function markCache(msgs) {
  const out = msgs.map(m => ({ ...m, content: Array.isArray(m.content) ? m.content.map(b => ({ ...b })) : m.content }));
  for (const m of out) if (Array.isArray(m.content)) for (const b of m.content) delete b.cache_control;
  const last = out[out.length - 1];
  if (typeof last.content === 'string') last.content = [{ type: 'text', text: last.content }];
  last.content[last.content.length - 1].cache_control = { type: 'ephemeral' };
  return out;
}

/**
 * Ask a rules question. thread: [{role:'user'|'assistant', content:string}] ending with the user's question.
 * attached: card ids the question is about (their text and rulings are looked up first).
 * model: 'claude-…' to override the default from Settings (the Haiku/Sonnet switch next to Ask).
 * Returns { text, cost, model }.
 */
export async function askRules({ game, attached = [], thread, onStatus, signal, model: pick, prevModel = null }) {
  const chosen = pick || aiModel();
  const lastQ = thread[thread.length - 1]?.content || '';
  const model = chosen === 'auto' ? autoModel(game, lastQ, attached, prevModel).model : chosen;
  onStatus?.('Looking up the cards and rules…');
  const [ctx, pre] = await Promise.all([attachedContext(game, attached), prefetch(game, lastQ, attached)]);
  const last = thread.length - 1;
  const msgs = thread.map((m, i) => {
    const extra = [i === 0 && ctx, i === last && pre].filter(Boolean);
    return { role: m.role, content: extra.length ? `${extra.join('\n\n')}\n\nQuestion: ${m.content}` : m.content };
  });
  onStatus?.('Thinking…');
  const system = [{ type: 'text', text: systemFor(game), cache_control: { type: 'ephemeral' } }];
  let cost = 0;
  for (let round = 0; round < 10; round++) {
    const last = round === 9;   // after many look-ups: answer with what's known
    const j = await call({ model, max_tokens: 6000, system, messages: markCache(msgs), ...(last ? {} : { tools: TOOLS[game] }) }, signal);
    cost += costOf(model, j.usage);
    msgs.push({ role: 'assistant', content: j.content });
    const uses = (j.content || []).filter(b => b.type === 'tool_use');
    if (j.stop_reason !== 'tool_use' || !uses.length) {
      const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      return { text: text || (j.stop_reason === 'max_tokens' ? 'The answer got too long — try a narrower question.' : 'No answer — try asking again.'), cost, model, auto: chosen === 'auto' };
    }
    const results = [];
    for (const b of uses) {
      onStatus?.(statusOf(b));
      let out;
      try { out = await runTool(game, b.name, b.input || {}); } catch (e) { out = { error: e.message }; }
      results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out).slice(0, 15000) });
    }
    msgs.push({ role: 'user', content: results });
  }
  return { text: 'Claude needed too many look-ups — try a narrower question.', cost, model, auto: chosen === 'auto' };
}

/** Without a key: a ready-made question for the Claude app, with the cards' text and the most relevant official rules. */
export async function freePrompt({ game, attached = [], question }) {
  const parts = [`I'm playing ${game === 'mtg' ? 'Magic: The Gathering' : 'the Cyberpunk TCG (trading card game)'}. Please answer my rules question: first the direct answer, then step by step what happens, simply.`];
  const ctx = await attachedContext(game, attached);
  if (ctx) parts.push(ctx);
  if (game !== 'mtg') {
    const rules = await loadRules();
    const about = `${question} ${attached.map(id => db.cardById.get(id)?.n || '').join(' ')}`;
    const hits = searchRules(rules, about, { k: 5, kinds: ['comp', 'faq'] });
    if (hits.length) parts.push(`Possibly relevant official rules:\n${hits.map(p => `- ${p.no ? p.no + ' ' : ''}${p.text}`).join('\n')}`);
    const words = searchRules(rules, about, { k: 2, kinds: ['guide'] });
    if (words.length) parts.push(`How my app explains these words (plain-words summary of the official rules):\n${words.map(p => `- ${p.text}`).join('\n')}`);
  }
  parts.push(`Question: ${question}`);
  return parts.join('\n\n');
}
export const gameName = g => GAMES[g]?.name || g;
