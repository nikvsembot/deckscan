// The computer rival for the Cyberpunk game against the computer (26 Dec 2026). It has no rules per card: it tries
// every move on a copy of the game, plays the move out and takes the one that leaves it best off. Before trying, the
// copy's hidden cards and dice are reshuffled, so it never knows your hand, the deck order or what will be rolled.
import { replay } from './engine.js';

const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mix = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } };
const GIG = [0, 8, 16, 25, 35, 47, 62, 95, 110, 120, 130, 140, 150];

/** Worth of a Unit on the table. */
const unit = (g, u) => 2 + Math.max(0, g.power(u)) * 1.1 + (g.card(u).cost || 0) * .6 + (g.hasKw(u, 'blocker') ? 2 : 0);
/** How good the game looks for player p. */
export function score(g, p) {
  if (g.winner != null) return g.winner === p ? 1e4 : g.winner === 'tie' ? 0 : -1e4;
  const r = 1 - p, side = q => {
    const P = g.P[q], ed = P.eddies.length; let v = GIG[Math.min(12, P.gigs.length)] + Math.min(ed, 7) * 3.6 + Math.max(0, ed - 7) * 1.1 + g.legendsOf(q).filter(l => l.up).length * 4;
    for (const u of g.units(q)) v += unit(g, u);
    return v;
  };
  let v = side(p) - side(r);
  for (const u of g.P[p].hand) { const c = g.card(g.objs[u]); v += 2.1 + Math.min(c.cost || 0, 6) * .22 - ((c.cost || 0) > g.P[p].eddies.length + 3 ? .8 : 0); }
  v -= Math.min(g.P[r].hand.length, 10) * 2.6;
  // what the rival can do next turn: spent Units can be attacked, ready Blockers stop a steal
  const foes = g.units(r).map(u => g.power(u)).sort((a, b) => b - a), mine = g.units(p); let hits = foes.length;
  for (const u of mine.filter(x => x.spent).sort((a, b) => unit(g, b) - unit(g, a))) { const pw = g.power(u), i = foes.findIndex(x => x > pw); if (i >= 0) { v -= unit(g, u) * .4; foes.splice(i, 1); } else if (foes.includes(pw)) v -= unit(g, u) * .12; }
  v += Math.min(hits, mine.filter(x => !x.spent && g.hasKw(x, 'blocker')).length) * 3.5;
  return v;
}

/** A quick sensible answer, for the choices inside a try-out (and for simple asks). */
export function quick(g, r = () => .5) {
  const a = g.ask, me = a.who, O = u => (typeof u === 'string' ? g.objs[u] : null);
  if (a.type === 'yesno') return g.phase === 'mulligan' ? wantsNewHand(g, me) : true;
  if (a.type === 'option') return 0;
  if (a.type === 'number') return a.max;
  if (a.type === 'main') { const e = a.options.findIndex(o => o.k === 'end'); return e >= 0 ? e : a.options.findIndex(o => o.k === 'attack'); }
  if (a.type === 'react') {
    const A = g.attack, att = A && g.objs[A.attacker], done = a.options.length - 1; if (!att) return done;
    let best = done, bv = 0; a.options.forEach((o, i) => { if (o.k !== 'block') return; const b = g.objs[o.uid], d = g.power(b) - g.power(att), v = (d > 0 ? 6 : d === 0 ? 3 : -unit(g, b) * .5) + (A.gigs != null ? 7 + (g.P[me].gigs.length <= 1 ? 2 : 0) : unit(g, g.objs[A.target]) * .4); if (v > bv) { bv = v; best = i; } });
    return best;
  }
  if (a.hidden) { const i = [...a.from.keys()]; mix(i, r); return i.slice(0, a.min || (a.max ? 1 : 0)); }
  const lose = /discard|trash|bottom|sacrifice|defeat a friendly/i.test(a.prompt || '');
  const v = x => { if (x && typeof x === 'object') return x.t === 'gigs' ? 12 : x.v != null ? x.v : unit(g, g.objs[x.uid] || {}); const o = O(x); if (!o) { const d = g.gigsAll?.().find(z => z.uid === x); return d ? d.v : 0; } return ['field'].includes(o.zone) ? unit(g, o) : (g.card(o).cost || 0) + 1; };
  const L = [...a.from.keys()].sort((x, y) => (lose ? v(a.from[x]) - v(a.from[y]) : v(a.from[y]) - v(a.from[x])));
  return L.slice(0, Math.max(a.min, lose ? a.min : Math.min(1, a.max)));
}
const wantsNewHand = (g, p) => { const H = g.P[p].hand.map(u => g.card(g.objs[u])); return H.filter(c => c.eddie).length < 2 || !H.some(c => c.t === 'Unit' && (c.cost || 0) <= 4); };

/** The ways one ask can be answered, worth trying out one by one (null = too many: use the quick answer). */
function ways(a) {
  if (a.type === 'main' || a.type === 'react' || a.type === 'option') return a.options.map((_, i) => i);
  if (a.type === 'yesno') return [true, false];
  if (a.type === 'number') { const n = a.max - a.min; return n <= 7 ? Array.from({ length: n + 1 }, (_, i) => a.min + i) : [a.min, a.min + Math.floor(n / 2), a.max]; }
  if (a.type === 'pick' && !a.hidden) {
    if (a.max === 0) return [[]]; const one = [...a.from.keys()].slice(0, 12).map(i => [i]);
    if (a.min <= 1) return [...(a.min === 0 ? [[]] : []), ...one]; }
  return null;
}
/** Thinks about the open ask. A generator: it yields between try-outs, so the screen can stay smooth. Returns the answer. */
export function* think(g, setup, lib, { tries = 90, ms = 900 } = {}) {
  const a = g.ask, me = a.who, t0 = Date.now(), base = g.answers.slice(); let n = 0;
  if (g.phase === 'setup' || g.phase === 'mulligan') return quick(g);
  const W = ways(a);
  const open = () => {
    const c = replay(setup, lib, base), r = rng(base.length * 977 + 5), foe = 1 - me; n++;
    c.rand = r; mix(c.P[me].deck, r);
    const H = c.P[foe].hand, D = c.P[foe].deck, hid = H.filter(u => !c.objs[u].known), all = [...hid, ...D]; mix(all, r);
    c.P[foe].hand = [...H.filter(u => c.objs[u].known), ...all.slice(0, hid.length)]; c.P[foe].deck = all.slice(hid.length);
    for (const u of c.P[foe].hand) c.objs[u].zone = 'hand'; for (const u of c.P[foe].deck) c.objs[u].zone = 'deck';
    return [c, r];
  };
  const over = () => n >= tries || Date.now() - t0 > ms;
  function* worth(path, depth) {
    const [c, r] = open();
    for (const x of path) if (c.act(c.ask.who, x)) return -1e6;
    // choices of my own that belong to this move: try those too
    if (depth < 2 && c.ask?.who === me && c.ask.type !== 'main' && !over()) { const w = ways(c.ask); if (w && w.length > 1) { let b = -1e9; for (const x of w) { yield; const v = yield* worth([...path, x], depth + 1); if (v > b) b = v; if (over()) break; } return b; } }
    let guard = 0; while (c.ask && !(c.ask.type === 'main' && !c.attack) && guard++ < 80) if (c.act(c.ask.who, quick(c, r))) break;
    return score(c, me);
  }
  if (!W) {   // several cards at once: rate them one by one
    if (a.hidden) return quick(g, rng(base.length));
    const good = []; for (const i of a.from.keys()) { if (over()) break; const rest = [...a.from.keys()].filter(j => j !== i); const v = yield* worth([[i, ...rest.slice(0, a.min - 1)]], 2); good.push([i, v]); yield; }
    good.sort((x, y) => y[1] - x[1]); const L = good.map(x => x[0]); for (const i of a.from.keys()) if (!L.includes(i)) L.push(i); return L.slice(0, a.min);
  }
  if (W.length === 1) return W[0];
  let best = null, bv = -1e9;
  const cheap = a.type === 'main' ? W.slice().sort((x, y) => rank(a.options[x]) - rank(a.options[y])) : W;
  for (const x of cheap) {
    const end = a.type === 'main' && a.options[x].k === 'end', done = a.type === 'react' && a.options[x].k === 'done';
    const v = end ? score(g, me) + .35 : (yield* worth([x], 0)) + (done ? .5 : 0);
    if (v > bv) { bv = v; best = x; } yield;
    if (over() && best != null) break;
  }
  return best;
}
const rank = o => ({ end: 0, attack: 1, call: 2, play: 3, solo: 3, legend: 4, act: 4, sell: 5 }[o.k] ?? 6);
/** For tests: think to the end without pauses. */
export function answerNow(g, setup, lib, opt) { const it = think(g, setup, lib, opt); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
/** In the app: think in small steps, so animations keep running. */
export async function answerSoon(g, setup, lib, opt, stop = () => false) {
  const it = think(g, setup, lib, opt); let t = performance.now();
  for (;;) { const r = it.next(); if (r.done) return r.value; if (performance.now() - t > 12) { await new Promise(f => setTimeout(f)); t = performance.now(); if (stop()) return null; } }
}
