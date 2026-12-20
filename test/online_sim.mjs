// Fuzz test for the online engine: random legal play, many seeds.
// node test/online_sim.mjs <cards.json> [games] [seed]
import fs from 'node:fs';
import { Game, replay } from '../js/online/engine.js';
import { SCRIPTS } from '../js/online/cards.js';

const file = process.argv[2] || 'data/cards.json';
const N = +(process.argv[3] || 200), base = +(process.argv[4] || 1);
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const cards = new Map(data.cards.map(c => [c.id, c]));
const lib = { cards, scripts: SCRIPTS };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function deck(r) {
  const legends = [], names = new Set();
  const L = data.cards.filter(c => c.t === 'Legend' && c.ram);
  while (legends.length < 3) { const c = L[Math.floor(r() * L.length)]; if (!names.has(c.n)) { names.add(c.n); legends.push(c.id); } }
  const pool = data.cards.filter(c => c.t !== 'Legend' && c.cost != null);
  const main = {}; let n = 0;
  while (n < 40) { const c = pool[Math.floor(r() * pool.length)]; if ((main[c.id] || 0) < 3) { main[c.id] = (main[c.id] || 0) + 1; n++; } }
  return { legends, main };
}
function check(g) {
  const seen = new Map();
  for (const P of g.P) for (const z of ['deck', 'hand', 'field', 'legends', 'eddies', 'trash', 'removed']) for (const u of P[z]) {
    if (seen.has(u)) throw new Error(`card ${u} in two places: ${seen.get(u)} and ${P.i}.${z}`);
    seen.set(u, `${P.i}.${z}`);
    if (g.objs[u].zone !== z) throw new Error(`card ${u} (${g.objs[u].id}) listed in ${z} but zone=${g.objs[u].zone}`);
  }
  for (const o of Object.values(g.objs)) {
    if (o.on) { const h = g.objs[o.on]; if (!h.gear.includes(o.uid)) throw new Error(`gear ${o.uid} on ${o.on} not in its list`); if (seen.has(o.uid)) throw new Error(`equipped gear ${o.uid} also in ${seen.get(o.uid)}`); if (!['field', 'legends'].includes(h.zone)) throw new Error(`gear on a card in ${h.zone}`); continue; }
    if (!seen.has(o.uid) && o.zone !== 'limbo') throw new Error(`card ${o.uid} (${o.id}) lost (zone ${o.zone})`);
  }
  for (const P of g.P) { const n = P.gigs.length + P.fixer.length; if (n > 12) throw new Error('too many dice'); }
  const dice = g.P[0].gigs.length + g.P[0].fixer.length + g.P[1].gigs.length + g.P[1].fixer.length;
  if (dice !== 12) throw new Error(`dice count ${dice}`);
}
function answer(a, r) {
  if (a.type === 'main') { const end = a.options.findIndex(o => o.k === 'end'); return end >= 0 && r() < 0.18 ? end : Math.floor(r() * a.options.length); }
  if (a.type === 'react') { const d = a.options.length - 1; return r() < 0.5 ? d : Math.floor(r() * a.options.length); }
  if (a.type === 'option') return Math.floor(r() * a.options.length);
  if (a.type === 'yesno') return r() < 0.5;
  if (a.type === 'number') return a.min + Math.floor(r() * (a.max - a.min + 1));
  if (a.type === 'pick') { const k = a.min + Math.floor(r() * (a.max - a.min + 1)); const idx = [...a.from.keys()].sort(() => r() - 0.5).slice(0, k); return idx; }
}

let ok = 0, fail = 0, turns = 0, wins = { reason: {} };
const used = new Map();
for (let s = base; s < base + N; s++) {
  const r = rng(s * 7919);
  const setup = { seed: `t${s}`, players: [{ name: 'A', ...deck(r) }, { name: 'B', ...deck(r) }] };
  let g, steps = 0;
  try {
    g = new Game(setup, lib);
    while (g.ask && steps < 6000) {
      const a = g.ask, ans = answer(a, r);
      const err = g.act(a.who, ans);
      if (err) throw new Error(`answer refused: ${err} (${JSON.stringify(a).slice(0, 200)})`);
      check(g); steps++;
      if (a.type === 'main' && a.options[ans].k === 'play') { const id = g.objs[a.options[ans].uid].id; used.set(id, (used.get(id) || 0) + 1); }
    }
    // replay must give the same result
    const g2 = replay(setup, lib, g.answers);
    if (JSON.stringify(g2.logs) !== JSON.stringify(g.logs)) throw new Error('replay differs');
    ok++; turns += g.turnN; wins.reason[g.reason || 'unfinished'] = (wins.reason[g.reason || 'unfinished'] || 0) + 1;
  } catch (e) {
    fail++;
    if (fail <= 8) console.log(`seed ${s} step ${steps}:`, e.stack.split('\n').slice(0, 5).join('\n'), '\n  last log:', g?.logs.slice(-4).map(l => l.t).join(' | '));
  }
}
console.log(JSON.stringify({ ok, fail, avgTurns: +(turns / Math.max(1, ok)).toFixed(1), reasons: wins.reason, distinctCardsPlayed: used.size }));
