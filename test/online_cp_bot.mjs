// The computer rival: node test/online_cp_bot.mjs <cards.json> [games] [quick|random|bot] [seed] — plays against a simple or random player and counts wins, errors and thinking time.
import fs from 'node:fs'; import { Game } from '../js/online/engine.js'; import { SCRIPTS } from '../js/online/cards.js'; import { answerNow, quick } from '../js/online/cp-bot.js';
const data = JSON.parse(fs.readFileSync(process.argv[2])), lib = { cards: new Map(data.cards.map(c => [c.id, c])), scripts: SCRIPTS }, N = +(process.argv[3] || 10), foe = process.argv[4] || 'random', S0 = +(process.argv[5] || 1);
const rng = s => () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
const deck = r => { const L = data.cards.filter(c => c.t === 'Legend' && c.ram), legends = [], names = new Set(), lim = {}; while (legends.length < 3) { const c = L[Math.floor(r() * L.length)]; if (!names.has(c.n)) { names.add(c.n); legends.push(c.id); lim[c.c] = (lim[c.c] || 0) + (c.ram || 0); } }
  const pool = data.cards.filter(c => c.t !== 'Legend' && c.cost != null && (c.ram || 0) <= (lim[c.c] || 0)), main = {}; let n = 0, k = 0; while (n < 42 && k++ < 5000) { const c = pool[Math.floor(r() * pool.length)]; if (!main[c.id]) { const m = Math.min(3, 42 - n); main[c.id] = m; n += m; } } return { legends, main }; };
const rnd = (a, r) => (a.type === 'main' ? (r() < .15 && a.options.some(o => o.k === 'end') ? a.options.findIndex(o => o.k === 'end') : Math.floor(r() * a.options.length)) : a.type === 'react' || a.type === 'option' ? Math.floor(r() * a.options.length) : a.type === 'yesno' ? r() < .5 : a.type === 'number' ? a.min + Math.floor(r() * (a.max - a.min + 1)) : [...a.from.keys()].sort(() => r() - .5).slice(0, a.min + Math.floor(r() * (a.max - a.min + 1))));
let win = 0, lost = 0, tie = 0, err = 0, turns = 0, max = 0, sum = 0, cnt = 0; const did = {};
for (let s = S0; s < S0 + N; s++) {
  const r = rng(s * 7919 + 3), setup = { v: 3, seed: 'b' + s, players: [{ name: 'A', ...deck(r) }, { name: 'B', ...deck(r) }] }, me = s % 2; let g, k = 0;
  try { g = new Game(setup, lib);
    while (g.ask && k++ < 2500) { const a = g.ask; let x; if (a.who === me) { const t = Date.now(); x = answerNow(g, setup, lib); const d = Date.now() - t; max = Math.max(max, d); sum += d; cnt++; if (a.type === 'main') did[a.options[x].k] = (did[a.options[x].k] || 0) + 1; if (a.type === 'react') did['r:' + a.options[x].k] = (did['r:' + a.options[x].k] || 0) + 1; } else x = foe === 'random' ? rnd(a, r) : foe === 'bot' ? answerNow(g, setup, lib) : quick(g, r); const e = g.act(a.who, x); if (e) throw new Error(e + ' ' + JSON.stringify([a.type, a.prompt, x]).slice(0, 200)); }
    if (g.winner === me) win++; else if (g.winner === 'tie') tie++; else if (g.winner != null) lost++; else err++; turns += g.turnN;
  } catch (e) { err++; console.log('seed', s, e.stack.split('\n').slice(0, 4).join(' | ')); }
}
console.log(JSON.stringify({ foe, win, lost, tie, err, avgTurns: +(turns / N).toFixed(1), avgMs: Math.round(sum / cnt), maxMs: max, did }));
