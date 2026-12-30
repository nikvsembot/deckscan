// Which cards still need an "In plain words" explanation, and which new card keywords the Rules glossary
// doesn't know yet. Used by the daily Claude task that writes explanations for newly added cards.
//
//   node scripts/missing-explain.mjs <ref dir> [cyberpunk|mtg|all]
//
// <ref dir> = the `ref/` folder of the price-history branch (cyberpunk-cards.json, cyberpunk-cards-text.json, …).
// Prints JSON: { cyberpunk: { missing: [card…], noText: [card…] }, mtg: {…}, newKeywords: [{ word, cards }] }.
// A card in `missing` has rules text but no explanation; `noText` cards have no rules text in the official data yet
// (nothing to explain from — they're picked up once the text appears).
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [ref = 'ref', which = 'cyberpunk'] = process.argv.slice(2);
const games = which === 'all' ? ['cyberpunk', 'mtg'] : [which];
const read = f => JSON.parse(readFileSync(f, 'utf8'));
// How the plain words have to read (the user, 30 Dec 2026: "I want so the card is explained without the need of using ai").
const out = { style: 'Say what happens, so that somebody who has just started playing needs nothing else: 1 to 4 short sentences, up to about 280 characters, "you" and everyday words. '
  + 'No player slang (reanimate, drain, ping, bounce, blink, loot, ramp, fetch, wipe, trampler, removal, engine): say what it means. Say from where to where a card goes, who chooses, when it happens, and give a number as an example if it helps. '
  + 'Do not repeat power and toughness, and do not only shorten the card text.' };

for (const game of games) {
  const cardsFile = join(ref, `${game}-cards.json`), textFile = join(ref, `${game}-cards-text.json`);
  if (!existsSync(cardsFile)) { out[game] = { error: `no ${cardsFile}` }; continue; }
  const cards = read(cardsFile).cards, texts = existsSync(textFile) ? read(textFile) : {};
  const expl = existsSync(join(root, 'explain', `${game}.json`)) ? read(join(root, 'explain', `${game}.json`)) : {};
  const info = c => ({ id: c.id, name: c.s ? `${c.n} — ${c.s}` : c.n, type: c.t || c.tl, color: c.c, cost: c.cost ?? c.mc ?? null,
    power: c.pw ?? null, ram: c.ram ?? null, tags: c.tags || [], legality: c.leg || 'legal', text: texts[c.id] || '' });
  const todo = cards.filter(c => !expl[c.id]);
  out[game] = { missing: todo.filter(c => texts[c.id]).map(info), noText: todo.filter(c => !texts[c.id]).map(info) };
}

// Cyberpunk keywords in [BRACKETS] (e.g. [BREACH], [CHROME 2]) or {Braces} that no glossary entry in js/learn.js covers.
if (games.includes('cyberpunk') && existsSync(join(ref, 'cyberpunk-cards-text.json'))) {
  const learn = readFileSync(join(root, 'js', 'learn.js'), 'utf8').toLowerCase();
  const texts = read(join(ref, 'cyberpunk-cards-text.json'));
  const seen = new Map();
  for (const [id, text] of Object.entries(texts)) {
    for (const m of String(text).matchAll(/\[([A-Z][A-Z' -]+?)(?:\s+\d+)?\]|\{([A-Za-z' -]+)\}/g)) {
      const word = (m[1] || m[2]).trim();
      const w = word.toLowerCase();
      const known = learn.includes(`t: '${w}'`) || learn.includes(`t: '{${w}}'`) || learn.includes(`\\\\{${w}\\\\}`) || learn.includes(`\\\\[${w}`);
      if (!known) seen.set(word, [...(seen.get(word) || []), id]);
    }
  }
  out.newKeywords = [...seen].map(([word, cards]) => ({ word, cards }));
}

console.log(JSON.stringify(out, null, 1));
