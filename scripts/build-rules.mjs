// Official Cyberpunk TCG rules for the in-app Claude rules helper: Comprehensive Rules, Rules FAQ and card errata
// from cyberpunktcg.com, split into small searchable passages → data/rules/cyberpunk.json.
// The app searches these passages locally and sends only the relevant ones with a question.
import fs from 'node:fs/promises';
import path from 'node:path';
import { getBuffer, log, setLogPrefix } from './shared.mjs';

setLogPrefix('rules');
const OUT = 'data/rules';
const SOURCES = [
  ['comp', 'Comprehensive Rules', 'https://cyberpunktcg.com/comprehensive-rules'],
  ['faq', 'Rules FAQ', 'https://cyberpunktcg.com/rules-faq'],
  ['errata', 'Card errata', 'https://cyberpunktcg.com/errata'],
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

const RULE_NO = /^(\d{1,2}(\.\d{1,3}){0,3})\.?\s+\S/;   // "6.3.2 When…" / "1.4 A game…"

/** Lines → passages of at most ~700 characters that each start at a heading, a numbered rule or a question. */
function chunk(lines, kind) {
  const out = [];
  let heading = '', cur = null;
  const flush = () => { if (cur && cur.text.trim().length > 15) out.push(cur); cur = null; };
  for (const line of lines) {
    if (/^#{1,4} /.test(line)) { flush(); heading = line.replace(/^#+ /, ''); continue; }
    const starts = RULE_NO.test(line) || (kind !== 'comp' && /\?$/.test(line)) || !cur;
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
for (const [kind, title, url] of SOURCES) {
  try {
    const html = (await getBuffer(url, 3, 'text/html')).toString('utf8');
    let lines = htmlToLines(html);
    // pick the main content: from the page's own title onwards (skips the site menu)
    if (lines.join(' ').length < 4000) lines = nextDataLines(html);
    const updated = (lines.join(' ').match(/LAST UPDATED[^0-9A-Z]*([A-Z]{3,9}\.? \d{1,2},? \d{4})/i) || [])[1] || null;
    const ps = chunk(lines, kind);
    passages.push(...ps);
    meta[kind] = { title, url, updated, passages: ps.length, chars: lines.join('\n').length };
    log(`${title}: ${ps.length} passages, ${lines.join('\n').length} characters${updated ? `, last updated ${updated}` : ''}`);
    log(`${title} sample: ${ps.slice(3, 5).map(p => JSON.stringify(p).slice(0, 220)).join(' | ')}`);
  } catch (e) {
    log(`${title}: FAILED (${e.message}) — the app keeps working without it`);
  }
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
