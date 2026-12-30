// "When, and what it costs" + the word answers: every card builds without errors, and these cards say the right thing. node test/parts.mjs <data folder>
import fs from 'fs'; import { partsFor } from '../js/parts.js'; import { qaFor } from '../js/qa.js';
const D = process.argv[2] || 'data', J = f => JSON.parse(fs.readFileSync(`${D}/${f}`)), tx = f => { const t = J(f); return t.texts || t; };
const G = { mtg: [J('mtg/cards.json').cards, tx('mtg/cards-text.json')], cyberpunk: [J('cards.json').cards, tx('cards-text.json')] }; let bad = 0, n = 0;
for (const g in G) for (const c of G[g][0]) { const t = G[g][1][c.id]; if (!t) continue; n++; for (const r of [...partsFor(g, c, t).map(r => [r.k, r.a]), ...qaFor(g, c, t)]) if (!r[0] || !r[1] || /undefined|null|NaN|\[object/.test(r[0] + r[1])) { bad++; console.log('BAD', c.n, r); } }
const P = (g, name, k) => { const c = G[g][0].find(x => x.n === name && partsFor(g, x, G[g][1][x.id]).some(r => r.k.includes(k))); return c ? partsFor(g, c, G[g][1][c.id]).find(r => r.k.includes(k))?.a || '' : 'MISSING'; };
const T = [['mtg', 'Cranial Plating', 'Attach', /^You pay: \{B\}\{B\}\. Any time/], ['mtg', 'Cranial Plating', 'Equip {', /own main phase/], ['mtg', 'Walking Ballista', 'Remove', /As often/], ['mtg', 'Edgar Markov', 'Whenever you cast another', /command zone/], ['mtg', 'Forgotten Cave', 'Cycling', /From your hand/], ['mtg', 'Intermediate Chirography', 'Level 2', /for good/], ['cyberpunk', 'Overwatch', 'Quick', /wears it sideways.*rival’s turn/], ['cyberpunk', 'Hanako Arasaka', 'Spend', /turn you Call it/]];
for (const [g, c, k, re] of T) { const a = P(g, c, k); if (!re.test(a)) { bad++; console.log('BAD', c, k, '→', a); } }
console.log(n, 'cards checked,', bad, 'problems'); process.exit(bad ? 1 : 0);
