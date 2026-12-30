// A simple computer opponent for the online Magic game (playing alone, and the automatic tests). It answers whatever
// the engine asks. It plays by simple rules of thumb: land, then the most expensive spell; attack when it pays off.
const val = (g, o) => { if (!g.is(o, 'Creature')) return g.mv(o) + (g.is(o, 'Land') ? 2 : 1); const [p, t] = g.pt(o); return p * 1.5 + t + g.kw(o).size * 1.2 + (o.tok ? 0 : 1.5); };
export function botAnswer(g, rnd = null) {
  const a = g.ask, me = a.who, R = rnd || (() => 0.5);
  const O = u => g.objs[u], foe = 1 - me;
  if (rnd) return randomAnswer(g, rnd);
  if (a.type === 'mulligan') { const n = g.P[me].hand.filter(u => g.is(O(u), 'Land')).length; return a.n >= 2 || (n >= 2 && n <= 5); }
  if (a.type === 'yesno') return true;
  if (a.type === 'number') return /Mortarion|remove how many/i.test(a.prompt) ? a.min : a.max;
  if (a.type === 'option') return 0;
  if (a.type === 'react') {
    let best = -1, bv = 0;
    a.options.forEach((x, i) => { const v = useValue(g, me, x, a); if (v > bv) { bv = v; best = i; } });
    return best >= 0 ? best : a.options.findIndex(x => x.k === 'pass');
  }
  if (a.type === 'main') {
    let best = -1, bv = 0;
    a.options.forEach((x, i) => { const v = useValue(g, me, x, a); if (v > bv) { bv = v; best = i; } });
    if (best >= 0) return best;
    const at = a.options.findIndex(x => x.k === 'attack'); if (at >= 0 && attackers(g, me).length) return at;
    const e = a.options.findIndex(x => x.k === 'end'); return e >= 0 ? e : at;
  }
  if (a.type === 'block') {
    const out = [], used = new Set(), order = a.atk.map((u, i) => [i, g.pw(O(u))]).sort((x, y) => y[1] - x[1]);
    const inc = a.atk.reduce((s, u) => s + Math.max(0, g.pw(O(u))), 0), danger = g.P[me].life - inc < 8;
    for (const [i] of order) {
      const A = O(a.atk[i]), [ap, at] = g.pt(A), c = a.from.map((u, b) => [b, O(u)]).filter(([b]) => !used.has(b) && a.legal[b].includes(i));
      if (a.min[i] > 1) { if (c.length >= a.min[i] && danger) c.slice(0, a.min[i]).forEach(([b]) => { used.add(b); out.push([b, i]); }); continue; }
      const good = c.filter(([, b]) => g.pw(b) >= at - A.damage || g.pt(b)[1] > ap).sort((x, y) => (g.pt(y[1])[1] > ap) - (g.pt(x[1])[1] > ap) || val(g, x[1]) - val(g, y[1]))[0];
      if (good && (g.pt(good[1])[1] > ap || val(g, good[1]) <= val(g, A) + 1)) { used.add(good[0]); out.push([good[0], i]); }
      else if (danger && c.length && !g.has(A, 'trample')) { const b = c.sort((x, y) => val(g, x[1]) - val(g, y[1]))[0]; used.add(b[0]); out.push([b[0], i]); }
    }
    if (a.max) out.splice(a.max);
    for (const b of a.must || []) if (!used.has(b)) out.push([b, a.legal[b].find(i => a.min[i] < 2)]);
    return out.flat();
  }
  // pick
  const idx = a.from.map((u, i) => i), ob = i => O(a.from[i]);
  if (a.kind === 'attack') { const L = new Set([...attackers(g, me), ...g.mustAttack(me)]); let r = idx.filter(i => L.has(a.from[i])).sort((x, y) => g.pw(ob(y)) - g.pw(ob(x))).slice(0, a.max); if (g.tax(me)) while (r.length && a.valid?.(r.map(i => a.from[i]))) r.pop(); return r.length >= a.min ? r : idx.slice(0, a.min); }
  if (a.kind === 'pay') return a.pre;
  const bad = ['discard', 'sac', 'bottom', 'tap', 'crew', 'counter'].includes(a.kind);
  if (a.kind === 'mode') return idx.slice(0, Math.max(a.min, 1));
  const src = a.src && O(a.src), helps = /\+1|\+2|protect|menace|hexproof|attach|enchant|counters to|takes all|hand/i.test(a.prompt);
  const score = i => { const u = a.from[i]; if (u[0] === 'p') return (+u.slice(1) === foe) === !/mills/.test(a.prompt) ? 5 : (/mills/.test(a.prompt) && +u.slice(1) === me ? 6 : 0); const o = ob(i); if (!o) return 0; const v = val(g, o); if (o.zone !== 'bf') return v; return (o.ctrl === me) === helps || bad ? v : -v; };
  let L = idx.slice().sort((x, y) => (bad ? score(x) - score(y) : score(y) - score(x)));
  let n = bad ? a.min : a.max;
  if (!bad && a.min < a.max && a.kind === 'target') { L = L.filter((i, k) => k < a.min || score(i) > 0); n = Math.min(n, L.length); }
  if (a.kind === 'crew') n = a.max;
  for (let k = n; k >= a.min; k--) { const r = L.slice(0, k); if (!a.valid || !a.valid(r.map(i => a.from[i]))) return r; }
  for (const i of idx) if (a.min <= 1 && (!a.valid || !a.valid([a.from[i]]))) return [i];
  return L.slice(0, a.min);
}
function attackers(g, me) {
  const foe = 1 - me, B = g.blockers(foe).filter(b => b.zone === 'bf'), A = g.attackers(me), life = g.P[foe].life;
  const all = A.reduce((s, o) => s + Math.max(0, g.pw(o)), 0); if (B.length === 0 || all >= life + B.length * 5) return A.map(o => o.uid);
  return A.filter(o => { const [p, t] = g.pt(o); if (p <= 0) return false; const can = B.filter(b => g.canBlock(b, o)); if (can.length < g.minBlock(o)) return true; return !can.some(b => g.pw(b) >= t && !g.has(o, 'indestructible') && !(p >= g.pt(b)[1] && val(g, b) > val(g, o))); }).map(o => o.uid);
}
function useValue(g, me, x, a) {
  if (x.man || x.down || x.pitch || x.back) return 0;   // the automatic payment is fine
  const o = g.objs[x.uid]; if (x.k === 'land') return g.sc(o).tapped ? 99 : 98; if (x.k === 'mana' || !o) return 0;
  const foes = g.crs(1 - me), mine = g.crs(me), S = L => L.reduce((s, c) => s + val(g, c), 0);
  if (x.k === 'cast') {
    const s = g.sc(o), c = { o, p: me };
    if (s.mass) return S(foes) > S(mine) + 6 ? 40 : 0;
    if (s.counter) return a.type === 'react' && a.top && g.mv(g.objs[a.top.uid]) >= 3 ? 30 : 0;
    if (s.tg || s.modes) { const tg = (s.tg || s.modes.find(m => g.canTarget(c, m.tg))?.tg || []); const L = tg.flatMap(t => g.targets(c, t)); if (/\bDarkness|Heroic Sacrifice/.test(g.name(o))) return 0; if (g.sub(o, 'Aura')) return mine.length ? 12 : 0; if (L.some(u => g.objs[u]?.zone === 'bf') && !L.some(u => g.objs[u]?.ctrl !== me)) return 0; const big = Math.max(0, ...L.map(u => (g.objs[u] ? val(g, g.objs[u]) : 0))); return big >= 5 || s.modes ? 25 : 0; }
    if (/^(Darkness|Silence|Harmless Offering|Nine Lives|Reverent Mantra)$/.test(g.name(o))) return 0;
    if (/^(Titanic Ultimatum|Claws Out|Violent Outburst)$/.test(g.name(o)) && mine.length < 2) return 0;
    if (g.is(o, 'Instant') && a.type === 'main') return 0;
    return 20 + g.mv(o);
  }
  const ab = g.abilities(o)[x.ai]?.ab; if (!ab) return 0;
  if (ab.unearth) return 14 + g.mv(o);
  if (/another|attack once more/.test(ab.text) && g.name(o) === 'Aggravated Assault') return g.phase === 'main2' && mine.filter(c => c.tapped && !g.sick(c)).length >= 2 && g.xcombat === 0 && foes.length <= mine.length ? 7 : 0;
  if (/Return a creature to hand|Food|face up/.test(ab.text)) return ab.tg && g.targets({ o, p: me }, ab.tg[0]).some(u => g.objs[u].ctrl !== me) || /^Sacrifice: gain/.test(ab.text) && g.P[me].life < 20 ? 5 : 0;
  if (/^Crew/.test(ab.text)) return a.type === 'main' && g.phase === 'main1' && g.pw(o) >= 3 && o.crewed !== g.turnN && !g.sick(o) && mine.filter(c => !c.tapped && g.pw(c) <= 2).length >= 2 ? 8 : 0;
  if (/^(Equip|Attach)/.test(ab.text)) return !o.on && a.type === 'main' && mine.length ? 10 : 0;
  if (/Sacrifice another|exile the top|Pay 1 life|graveyards|Protect|legendary/.test(ab.text) || ab.mana === true) return 0;
  if (/^Cycle/.test(ab.text)) return a.type === 'react' && a.win === 'end' && g.is(o, 'Land') && g.list(me, l => g.is(l, 'Land')).length >= 5 ? 5 : 0;
  if (/Sacrifice: draw/.test(ab.text)) return g.list(me, l => g.is(l, 'Land')).length >= 8 ? 4 : 0;
  if (ab.tg) { const c = { o, p: me }, foe = ab.tg.some(t => g.targets(c, t).some(u => u === 'p' + (1 - me) || g.objs[u]?.ctrl === 1 - me)); return foe || (a.win === 'blk' && mine.length) ? 6 : 0; }
  return 5;
}
/** Any legal answer (for the tests). */
export function randomAnswer(g, rnd) {
  const a = g.ask, r = n => Math.floor(rnd() * n);
  if (a.type === 'mulligan') return rnd() < 0.85; if (a.type === 'yesno') return rnd() < 0.6; if (a.type === 'number') return a.min + r(a.max - a.min + 1); if (a.type === 'option') return r(a.options.length);
  if (a.type === 'main') { const L = a.options.map((x, i) => i).filter(i => !['mana', 'end'].includes(a.options[i].k)); return L.length && rnd() < 0.93 ? L[r(L.length)] : rnd() < 0.03 ? r(a.options.length) : a.options.length - 1; }
  if (a.type === 'react') return rnd() < 0.5 ? r(a.options.length) : a.options.length - 2;
  if (a.type === 'block') { for (let k = 0; k < 6; k++) { const out = []; a.legal.forEach((L, b) => { if (L.length && rnd() < 0.55) out.push([b, L[r(L.length)]]); }); for (const b of a.must || []) if (!out.some(x => x[0] === b)) out.push([b, a.legal[b].find(i => a.min[i] < 2)]); if (a.max) out.splice(a.max); if (a.min.every((m, i) => { const n = out.filter(x => x[1] === i).length; return !n || n >= m; })) return out.flat(); } return (a.must || []).flatMap(b => [b, a.legal[b].find(i => a.min[i] < 2)]); }
  for (let k = 0; k < 60; k++) { const n = a.min + r(a.max - a.min + 1), L = a.from.map((x, i) => i); g.shuffleWith?.(L); L.sort(() => rnd() - 0.5); const p = L.slice(0, n); if (!a.valid || !a.valid(p.map(i => a.from[i]))) return p; }
  return a.min === 0 ? [] : a.from.map((x, i) => i).slice(0, a.max);
}
