// Official Cyberpunk TCG rules for the in-app Claude rules helper: Comprehensive Rules and Rules FAQ (card errata is
// already in the cards' official text from the card API)
// from cyberpunktcg.com, split into small searchable passages → data/rules/cyberpunk.json.
// The app searches these passages locally and sends only the relevant ones with a question.
import fs from 'node:fs/promises';
import path from 'node:path';
import { getBuffer, log, setLogPrefix } from './shared.mjs';

setLogPrefix('rules');
const OUT = 'data/rules';
// The official site (cyberpunktcg.com) loads these from the netdeck API, same as the card database.
const API = 'https://api.netdeck.gg/api';
const SOURCES = [
  ['comp', 'Comprehensive Rules', [`${API}/cyberpunk/comprehensive-rules`]],
  ['faq', 'Rules FAQ', [`${API}/faqs/cyberpunk`]],
];

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', bull: '•', times: '×' };
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e.toLowerCase()] ?? m));

/** Page HTML → plain text lines, keeping headings ("## …") and list items as their own lines. */
function htmlToLines(html) {
  let s = html.replace(/<(script|style|noscript|svg|head|nav|footer)\b[\s\S]*?<\/\1>/gi, ' ');
  s = s.replace(/<h([1-6])\b[^>]*>/gi, (m, n) => `\n${'#'.repeat(Math.min(+n, 4))} `)
    .replace(/<\/(h[1-6]|p|li|div|tr|section|article|dt|dd|blockquote|table|ul|ol)>/gi, '\n')
    .replace(/<(br|hr)\b[^>]*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n')
    .replace(/<t[dh]\b[^>]*>/gi, ' | ')
    .replace(/<[^>]+>/g, '');
  return decode(s).split('\n').map(l => l.replace(/[ \t ]+/g, ' ').trim()).filter(Boolean);
}

/** Text from a Next.js page's embedded JSON when the HTML itself carries little text. */
function nextDataLines(html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return [];
  const out = [];
  const walk = v => {
    if (typeof v === 'string') { if (v.length > 2 && /[a-z]/i.test(v) && !/^(https?:|\/|[\w-]+\.(png|jpg|svg|webp))/.test(v)) out.push(...htmlToLines(v)); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  try { walk(JSON.parse(m[1])); } catch {}
  return out;
}

// Markdown-ish strings → plain text
const md = t => decode(String(t)).replace(/<[^>]+>/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]{1,3}([^*_`]+)[*_`]{1,3}/g, '$1').replace(/\s+/g, ' ').trim();
const NUMK = ['number', 'num', 'ruleNumber', 'rule_number', 'code', 'label'];
const HEADK = ['title', 'name', 'heading'];
const TEXTK = ['question', 'answer', 'text', 'body', 'content', 'description', 'ruling', 'rule', 'errata', 'oldText', 'old_text', 'newText', 'new_text', 'reason'];
/** The Comprehensive Rules API: a flat list of nodes (parent_id, sort_order, display_number, title, body_markdown). */
function compLines(j) {
  const items = j.items || [];
  const kids = new Map();
  for (const it of items) { const k = it.parent_id || 'root'; if (!kids.has(k)) kids.set(k, []); kids.get(k).push(it); }
  for (const list of kids.values()) list.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const out = [];
  const walk = (id, path) => {
    for (const it of kids.get(id) || []) {
      const no = it.display_number || '';
      const body = it.body_markdown ? md(it.body_markdown) : '';
      if (it.title && (it.node_type === 'section' || !body)) out.push(`## ${no ? no + ' ' : ''}${md(it.title)}`);
      const t = it.title ? md(it.title) : '';
      if (body) out.push(`${no ? no + ' ' : ''}${t && it.node_type !== 'section' && !body.startsWith(t.replace(/[.:]$/, '')) ? t + ': ' : ''}${body}`);
      walk(it.id, path);
    }
  };
  walk('root', []);
  return out;
}

/** Any JSON document → lines: groups become "## heading" lines, entries become "number text" lines. */
function jsonLines(v, out = [], ctx = '') {
  if (Array.isArray(v)) { for (const x of v) jsonLines(x, out, ctx); return out; }
  if (typeof v === 'string') { if (v.trim().length > 15) out.push(md(v)); return out; }
  if (!v || typeof v !== 'object') return out;
  const num = NUMK.map(k => v[k]).find(x => (typeof x === 'string' && x.length < 20) || typeof x === 'number');
  const head = v.card?.name || v.cardName || v.card_name || HEADK.map(k => v[k]).find(x => typeof x === 'string' && x.length < 160);
  const texts = TEXTK.filter(k => typeof v[k] === 'string' && v[k].trim()).map(k => (k === 'question' ? 'Q: ' : k === 'answer' ? 'A: ' : /old/i.test(k) ? 'Old: ' : /new/i.test(k) ? 'New: ' : '') + md(v[k]));
  const kids = Object.entries(v).filter(([k, x]) => k !== 'card' && x && typeof x === 'object');
  if (texts.length) out.push(`${num != null ? num + ' ' : ''}${head && !kids.length ? head + ': ' : ''}${texts.join(' ')}`);
  else if (head && kids.length) out.push(`## ${num != null ? num + ' ' : ''}${head}`);
  for (const [, x] of kids) jsonLines(x, out, head || ctx);
  return out;
}

const RULE_NO = /^(\d{1,2}(\.\d{1,3}){0,3})\.?\s+\S/;   // "6.3.2 When…" / "1.4 A game…"

/** Lines → passages of at most ~700 characters that each start at a heading, a numbered rule or a question. */
function chunk(lines, kind) {
  const out = [];
  let heading = '', cur = null;
  const flush = () => { if (cur && cur.text.trim().length > 15) out.push(cur); cur = null; };
  for (const line of lines) {
    if (/^#{1,4} /.test(line)) { flush(); heading = line.replace(/^#+ /, ''); continue; }
    const starts = RULE_NO.test(line) || (kind !== 'comp') || !cur;
    if (starts || cur.text.length + line.length > 700) {
      flush();
      const no = line.match(RULE_NO)?.[1] || '';
      cur = { kind, section: heading, no, text: line };
    } else cur.text += '\n' + line;
  }
  flush();
  return out;
}

const passages = [];
const meta = {};
for (const [kind, title, urls] of SOURCES) {
  let done = false;
  for (const url of urls) {
    try {
      const raw = (await getBuffer(url, 2, 'application/json')).toString('utf8');
      const j = JSON.parse(raw);
      log(`${title}: ${url} → ${raw.length} bytes; shape: ${JSON.stringify(j, (k, v) => (typeof v === 'string' ? v.slice(0, 60) : Array.isArray(v) ? v.slice(0, 2) : v)).slice(0, 900)}`);
      const lines = kind === 'comp' && Array.isArray(j.items) && j.items[0]?.node_type ? compLines(j) : jsonLines(j);
      const updated = j.updated_at || j.updatedAt || j.lastUpdated || j.data?.updated_at || null;
      const ps = chunk(lines, kind);
      passages.push(...ps);
      meta[kind] = { title, url, updated, passages: ps.length, chars: lines.join('\n').length };
      log(`${title}: ${ps.length} passages, ${lines.join('\n').length} characters${updated ? `, updated ${updated}` : ''}`);
      log(`${title} sample: ${ps.slice(2, 5).map(p => JSON.stringify(p).slice(0, 260)).join(' | ')}`);
      done = true;
      break;
    } catch (e) { log(`${title}: ${url} failed (${e.message})`); }
  }
  if (!done) log(`${title}: not available — the app keeps working without it`);
}

// The site renders the rules with JavaScript: find where its scripts load them from (logged for setting up the source).
async function discover(url) {
  try {
    const html = (await getBuffer(url, 2, 'text/html')).toString('utf8');
    const srcs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|mjs)(?:\?[^"]*)?)"/g)].map(m => new URL(m[1], url).href);
    log(`discover: ${srcs.length} scripts on ${url}: ${srcs.slice(0, 12).join(' ')}`);
    const found = new Set();
    for (const js of srcs.slice(0, 25)) {
      const code = (await getBuffer(js, 2).catch(() => Buffer.from(''))).toString('utf8');
      for (const m of code.matchAll(/["'`]((?:https?:\/\/[^"'`\s]{3,120})|(?:\/[a-z0-9_\-\/{}$.]*(?:rule|faq|errata|document|comprehensive|doc)[a-z0-9_\-\/{}$.]*))["'`]/gi)) found.add(m[1]);
      for (const m of code.matchAll(/.{0,80}(?:comprehensive|rules-faq|errata)[^\n]{0,120}/gi)) if (found.size < 80) found.add('CTX: ' + m[0].replace(/\s+/g, ' '));
    }
    log(`discover: ${[...found].filter(x => /rule|faq|errata|api|netdeck|document|json|comprehensive/i.test(x)).slice(0, 60).join('  ||  ')}`);
  } catch (e) { log(`discover failed: ${e.message}`); }
}
if (!passages.length) await discover('https://cyberpunktcg.com/comprehensive-rules');

if (passages.length) {
  await fs.mkdir(OUT, { recursive: true });
  await fs.writeFile(path.join(OUT, 'cyberpunk.json'), JSON.stringify({ fetchedAt: new Date().toISOString(), sources: meta, passages }));
  log(`wrote ${passages.length} passages`);
} else log('no rules fetched');
