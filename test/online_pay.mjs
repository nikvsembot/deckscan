// Which Legend turns to pay (23 Dec 2026): Eddies first, then you choose when it matters; v2 games keep the old automatic way.
import { readFileSync } from 'node:fs';
import { Game } from '../js/online/engine.js';
import * as S from '../js/online/cards.js';
const data = JSON.parse(readFileSync(process.argv[2] || 'data/cards.json')), cards = new Map(data.cards.map(c => [c.id, c]));
const scripts = S.SCRIPTS || S.scripts || S.default;
const legends = ['adam-smasher-ender-of-legends', 'dexter-deshawn-off-the-grid', 'viktor-vektor-sit-down-and-relax'];
const main = Object.fromEntries(data.cards.filter(c => c.t === 'Unit' && c.c === 'Red').slice(0, 14).map(c => [c.id, 3]));
const make = v => new Game({ v, seed: 'pay', players: [{ name: 'A', legends, main }, { name: 'B', legends, main }] }, { cards, scripts });
const start = g => { for (const p of g.P) { p.eddies = []; for (const u of p.legends) g.objs[u].spent = false; } };
let ok = 0, bad = 0; const is = (n, c) => { c ? ok++ : bad++; console.log(c ? 'ok  ' : 'FAIL', n); };
for (const v of [3, 2]) {
  const g = make(v); start(g);
  const L = g.legendsOf(0), by = x => L.find(l => l.id.startsWith(x)), dex = by('dexter'), adam = by('adam'), vik = by('viktor');
  adam.up = vik.up = true; dex.known = true;                              // Dexter only looked at, still face-down
  const it = g.pay(0, 1), r = it.next();
  if (v === 3) { is('v3 asks which Legend', !r.done && r.value.type === 'pick' && r.value.from.length === 3); it.next([r.value.from.indexOf(adam.uid)]); is('v3 turns the picked one only', adam.spent && !dex.spent && !vik.spent); }
  else is('v2 still pays by itself (Dexter)', r.done && dex.spent && !adam.spent);
  if (v === 3) { const h = make(3); start(h); const j = h.pay(0, 1).next(); is('v3: all face-down and unseen, no question', j.done && h.legendsOf(0).filter(l => l.spent).length === 1); }
}
console.log(`${ok}/${ok + bad}`); process.exit(bad ? 1 : 0);
