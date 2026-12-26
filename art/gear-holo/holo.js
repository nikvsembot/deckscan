// Hologram gear, drawn with lines only. Every part is described along a line: t = 0..1 along it, u = sideways in units of its half width.
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rnd = s => { let a = s | 0 || 1; return () => ((a = (a * 48271) % 2147483647) / 2147483647); };
export function track(P, w, side = 1) {   // P: 2 or 4 points; w(t) = half width
  const f = P.length === 2 ? t => [lerp(P[0][0], P[1][0], t), lerp(P[0][1], P[1][1], t)] : t => { const s = 1 - t; return [0, 1].map(i => s * s * s * P[0][i] + 3 * t * s * s * P[1][i] + 3 * t * t * s * P[2][i] + t * t * t * P[3][i]); };
  const nr = t => { const a = f(cl(t - .004)), b = f(cl(t + .004)), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l * side, dx / l * side, dx / l, dy / l]; };
  const W = typeof w === 'function' ? w : () => w;
  const at = (t, u) => { const c = cl(t), p = f(c), n = nr(c), k = W(c) * u, o = t - c, L = 60; return [p[0] + n[0] * k + n[2] * o * L, p[1] + n[1] * k + n[3] * o * L]; };
  const run = (q, step = .012) => { const o = []; for (let i = 0; i < q.length - 1; i++) { const [t0, u0] = q[i], [t1, u1] = q[i + 1], n = Math.max(1, Math.ceil(Math.abs(t1 - t0) / step)); for (let j = 0; j < n; j++) o.push(at(lerp(t0, t1, j / n), lerp(u0, u1, j / n))); } o.push(at(...q[q.length - 1])); return o; };
  return { at, run, W, nr };
}
/** Pen: M = body (soft fill), C = blue lines, R = hot lines. */
function pen(w, h) {
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.lineJoin = 'round'; x.lineCap = 'round'; return x; };
  const M = mk(), C = mk(), R = mk(), path = (x, p, z) => { x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); if (z) x.closePath(); };
  return { M, C, R, fill: (p, a) => { path(M, p, 1); M.fillStyle = `rgba(255,255,255,${a})`; M.fill(); }, cut: p => { M.globalCompositeOperation = 'destination-out'; path(M, p, 1); M.fillStyle = '#000'; M.fill(); M.globalCompositeOperation = 'source-over'; },
    ln: (p, lw = 1, a = 1, hot = 0, z = 0) => { const x = hot ? R : C; path(x, p, z); x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = lw; x.stroke(); }, dot: (p, r, a = 1, hot = 0) => { const x = hot ? R : C; x.beginPath(); x.arc(p[0], p[1], r, 0, TAU); x.fillStyle = `rgba(255,255,255,${a})`; x.fill(); },
    arc: (p, r, a0, a1, lw = 1, a = 1, hot = 0) => { const x = hot ? R : C; x.beginPath(); x.arc(p[0], p[1], r, a0, a1); x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = lw; x.stroke(); } };
}
function joint(g, p, r, rot, d) {
  const teeth = 14, o = []; for (let i = 0; i < teeth * 4; i++) { const a = rot + i / (teeth * 4) * TAU, q = (i % 4 < 2 ? 1 : .86) * r; o.push([p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q]); }
  const ring = k => Array.from({ length: 28 }, (_, i) => [p[0] + Math.cos(i / 28 * TAU) * r * k, p[1] + Math.sin(i / 28 * TAU) * r * k]);
  g.cut(ring(1.02)); g.fill(o, .62); g.ln(o, 1.2 * d, .95, 0, 1); g.arc(p, r * .70, 0, TAU, 1.1 * d, .9); g.arc(p, r * .60, -rot * 2, -rot * 2 + 4.1, 2.2 * d, .75); g.arc(p, r * .34, 0, TAU, 1.2 * d, 1, 1); g.dot(p, r * .15, 1, 1);
  for (let i = 0; i < 6; i++) { const a = rot * .5 + i / 6 * TAU; g.dot([p[0] + Math.cos(a) * r * .47, p[1] + Math.sin(a) * r * .47], r * .055, .9); }
  g.arc(p, r * 1.28, rot, rot + 1.0, 1 * d, .7); g.arc(p, r * 1.28, rot + 2.2, rot + 2.7, 1 * d, .5); g.arc(p, r * 1.42, -rot, -rot + .5, 2 * d, .55, 1);
}
function limb(g, a, b, w, side, d, T, spines) {
  const k = track([a, b], w, side), R = k.run, out = [[.02, -.55], [.06, -1], [.27, -1.05], [.34, -.70], [.60, -.70], [.67, -1.12], [.90, -1.12], [.97, -.6], [.97, .55], [.91, 1.02], [.57, 1.02], [.50, .66], [.20, .66], [.12, 1.0], [.05, .9], [.02, .5]];
  // hydraulic piston on the inside, hose on the outside
  const pis = track([k.at(.10, 1.95), k.at(.93, 1.62)], w * .30, side); g.fill(pis.run([[0, -1], [.52, -1], [.52, 1], [0, 1]]), .42); g.ln(pis.run([[0, -1], [.52, -1], [.55, -.6], [.55, .6], [.52, 1], [0, 1]]), 1 * d, .85, 0, 1); [.10, .42].forEach(t => g.ln(pis.run([[t, -1.25], [t, 1.25]]), 1.8 * d, .8)); g.ln(pis.run([[.55, -.38], [1, -.38]]), .9 * d, .8); g.ln(pis.run([[.55, .38], [1, .38]]), .9 * d, .8); g.ln(pis.run([[.06, -.35], [.5, -.35]]), .7 * d, .5);
  g.ln([k.at(.10, .9), pis.at(0, 0)], 1.6 * d, .8); g.ln([k.at(.93, .8), pis.at(1, 0)], 1.6 * d, .8); g.dot(pis.at(0, 0), w * .26, .8); g.dot(pis.at(1, 0), w * .24, .8);
  for (const u of [-1.75, -2.05]) g.ln(R(Array.from({ length: 16 }, (_, i) => [.04 + i / 15 * .90, u * Math.sin(i / 15 * Math.PI) ** .55 - .3])), .9 * d, .55);
  if (spines) for (let i = 0; i < 4; i++) { const t = .22 + i * .17, s = [[t - .045, -.72], [t - .085, -1.95 + i * .12], [t + .05, -.78]]; g.fill(R(s), .55); g.ln(R(s), 1.1 * d, .95, 1); }
  g.fill(R(out), .50); g.ln(R(out), 1.5 * d, 1, 0, 1); g.ln(R(out.map(([t, u]) => [.5 + (t - .5) * .94, u * .78])), .7 * d, .45, 0, 1);
  // truss windows
  for (const [t0, t1, f] of [[.13, .26, 1], [.36, .47, -1], [.49, .60, 1], [.70, .81, -1], [.82, .90, 1]]) { const q = f > 0 ? [[t0, -.46], [t1, -.46], [t0, .44]] : [[t1, -.46], [t1, .44], [t0, .44]]; g.cut(R(q)); g.ln(R(q), .9 * d, .85, 0, 1); }
  const f = (T * .55) % 1; for (let i = 0; i < 9; i++) { const t = .10 + i * .095, on = Math.exp(-(((i / 9 - f + 1) % 1) ** 2) * 9); g.ln(R([[t, .80], [t + .05, .80]]), 1.8 * d, .30 + .7 * on, 1); }
  for (const t of [.075, .30, .63, .935]) g.dot(k.at(t, -.84), 1.1 * d, .9);
}
function hatch(g, a, b, w, side, d) {   // the forearm opened: two doors, a rail and the slide the arm rides on
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, k = track([[a[0] - dx * w * 2.6, a[1] - dy * w * 2.6], [a[0] + dx * w * 3.4, a[1] + dy * w * 3.4]], w, side), R = k.run;
  for (const s of [-1, 1]) { const dr = [[.04, 1.15 * s], [.12, 2.25 * s], [.40, 2.45 * s], [.47, 2.05 * s], [.62, 2.15 * s], [.86, 1.95 * s], [.96, 1.15 * s]]; g.fill(R(dr), .26); g.ln(R(dr), 1.2 * d, .85, 0, 1); g.ln(R([[.14, 1.45 * s], [.17, 2.0 * s], [.37, 2.15 * s], [.40, 1.45 * s]]), .7 * d, .55, 0, 1); g.ln(R([[.50, 1.45 * s], [.52, 1.85 * s], [.82, 1.72 * s], [.86, 1.45 * s]]), .7 * d, .55, 0, 1); for (let i = 0; i < 5; i++) g.ln(R([[.20 + i * .04, 1.55 * s], [.22 + i * .04, 1.95 * s]]), .8 * d, .6); }
  g.fill(R([[0, -1], [1, -1], [1, 1], [0, 1]]), .30); g.ln(R([[.02, -1], [.98, -1]]), 1.6 * d, 1); g.ln(R([[.02, 1], [.98, 1]]), 1.6 * d, 1); for (let i = 0; i <= 22; i++) g.ln(R([[.02 + i * .0436, -1], [.02 + i * .0436, i % 5 ? -.72 : -.45]]), .7 * d, .7);
  g.ln(R([[0, -1], [-.05, -.4], [-.05, .4], [0, 1]]), 1.1 * d, .8); g.ln(R([[1, -1], [1.05, -.4], [1.05, .4], [1, 1]]), 1.1 * d, .8);
}
function blade(g, P, W, side, d, T, hotK) {
  const wf = t => W * (.70 + .42 * Math.sin(Math.PI * cl(t * 1.2 + .08))) * (1 - Math.max(0, (t - .42) / .58) ** 2.1) + .4, k = track(P, wf, side), R = k.run;
  // second fang: a thinner blade riding behind the main one
  const fang = [[.30, -.62], [.38, -1.05], [.50, -1.42], [.64, -1.95], [.80, -3.3], [.66, -1.45], [.55, -.92], [.44, -.62]]; g.fill(R(fang), .38); g.ln(R(fang), 1.3 * d, .95, 0, 1); g.ln(R([[.44, -.75], [.55, -1.08], [.66, -1.66], [.78, -3.0]]), 1.5 * d, .85, 1);
  // back edge: four overlapping plates, each ending in a barb that points back
  const back = [[0, -.42], [.035, -.80], [.10, -.98]]; [[.135, 1.72, .98], [.255, 1.62, .94], [.370, 1.45, .84]].forEach(([t, h, u]) => back.push([t - .012, -u * 1.02], [t - .034, -h * .80], [t - .070, -h * 1.02], [t - .006, -h * .72], [t + .026, -u * .90], [t + .034, -u * .70], [t + .060, -u * .92])); back.push([.50, -.80], [.62, -.70], [.80, -.62], [1, 0]);
  const E = t => .92 + .05 * Math.sin(t * 7), edge = [[0, .45], [.028, .62], [.045, .40], [.070, .34], [.085, .86]]; for (let i = 0; i < 7; i++) { const t = .098 + i * .026; edge.push([t, E(t)], [t + .013, E(t) - .20], [t + .024, E(t) - .03]); } for (let t = .30; t < 1; t += .05) edge.push([t, E(t)]); edge.push([1, 0]);
  const B = R(back, .008), D = R(edge, .008); g.fill([...B, ...D.slice().reverse()], .50); g.fill([...R([[.09, .42], [.34, .46], [.62, .48], [.86, .52], [1, 0]]), ...R([[.30, .95], [.09, .86]].reverse()).reverse().slice(0, 0), ...R([[.09, .86], [.5, .95], [1, 0]]).reverse()], .30);
  for (let i = 0; i < 7; i++) { const u0 = .46 + i * .07; g.fill([...R([[.09, u0], [.5, u0], [.9, u0], [1, 0]]), ...R([[.09, .90], [.5, .95], [.9, .92], [1, 0]]).reverse()], .075); }
  g.fill([...R([[.05, -.40], [.5, -.40], [.8, -.38]]), ...R([[.05, -.78], [.5, -.74], [.8, -.55]]).reverse()], .16);
  g.ln(B, 1.7 * d, 1); g.ln(R([[0, -.42], [0, .45]]), 1.4 * d, 1);
  // bevel, ground lines towards the cutting edge
  const bev = [[.085, .30], [.20, .40], [.45, .44], [.70, .46], [.90, .50], [1, 0]]; g.ln(R(bev), 1.1 * d, .85); const r = rnd(9); for (let t = .10; t < .95; t += .0085) g.ln([k.at(t, .46), k.at(t + .010, .46 + .10 + .30 * r())], .6 * d, .22 + .35 * r());
  // energy channel with running charge
  const ch = [[.055, -.18], [.075, -.32], [.62, -.24], [.76, -.10], [.62, .04], [.075, .10], [.055, -.04]]; g.cut(R(ch)); g.ln(R(ch), 1 * d, .85, 1, 1); for (let i = 0; i < 26; i++) { const t = .085 + i * .0235, c = 1 - t * .9, on = Math.exp(-((((i / 26 - T * .9) % 1 + 1) % 1) ** 2) * 14) + .28 + hotK * .7, u0 = -.24 + t * .10, u1 = .03 - t * .06; g.ln([k.at(t, u0), k.at(t + .011, u1)], 2.0 * d * c + .4, Math.min(1, on), 1); }
  // plate seams with a step, hexagon openings, screws
  for (const t of [.150, .268, .384, .520, .660]) { const q = [[t + .030, -.92 * (1 - t * .35)], [t + .012, -.62], [t + .026, -.36]]; g.ln(R(q), 1.2 * d, .9); g.ln(R(q.map(([a, b]) => [a + .008, b])), .6 * d, .45); g.ln(R([[t + .004, .10], [t + .020, .24], [t + .006, .40]]), 1 * d, .7); }
  for (const [t, s] of [[.095, 1], [.215, 1], [.330, .92], [.455, .8], [.585, .66]]) { const c = k.at(t, -.60), r_ = k.W(t) * .155 * s, a0 = Math.atan2(k.nr(t)[3], k.nr(t)[2]), hx = q => Array.from({ length: 6 }, (_, i) => [c[0] + Math.cos(a0 + i / 6 * TAU) * r_ * q, c[1] + Math.sin(a0 + i / 6 * TAU) * r_ * q]); g.cut(hx(1)); g.ln(hx(1), 1 * d, .95, 0, 1); g.ln(hx(.55), .7 * d, .8, 1, 1); }
  // traces
  const s2 = rnd(21); for (let i = 0; i < 9; i++) { let t = .11 + i * .073, u = -.42 - .05 * s2(), p = [[t, u]]; p.push([t += .014, u -= .10]); p.push([t += .018 + .02 * s2(), u]); g.ln(R(p), .8 * d, .6); g.dot(k.at(t, u), 1 * d, .9); }
  // the cutting edge itself: a hot line and its vibration
  const DE = R(edge.slice(4), .008); g.ln(DE, 2.4 * d, 1, 1); for (const [o, a] of [[1.10, .55], [1.24, .30], [1.42, .16]]) g.ln(R(Array.from({ length: 40 }, (_, i) => { const t = .10 + i / 39 * .84; return [t, (E(t)) * o + .035 * Math.sin(i * 1.9 + T * 40)]; })), .8 * d, a + hotK * .3, 1);
  const tip = k.at(1, 0); g.ln([[tip[0] - 7 * d, tip[1]], [tip[0] + 7 * d, tip[1]]], .8 * d, .9, 1); g.ln([[tip[0], tip[1] - 7 * d], [tip[0], tip[1] + 7 * d]], .8 * d, .9, 1); return k;
}
function note(g, p, dir, a, b, d, up = -1) { const q = [p[0] + 22 * d * dir, p[1] + 18 * d * up], e = [q[0] + 26 * d * dir, q[1]]; g.ln([p, q, e], .8 * d, .7); g.dot(p, 1.8 * d, .9); const x = g.C; x.font = `600 ${11 * d}px Rajdhani, sans-serif`; x.textAlign = dir > 0 ? 'left' : 'right'; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText(a, e[0] + 5 * d * dir, e[1] + 1 * d); x.fillStyle = 'rgba(255,255,255,.5)'; x.font = `500 ${9 * d}px Rajdhani, sans-serif`; x.fillText(b, e[0] + 5 * d * dir, e[1] + 11 * d); }
/** Mantis Blades. arms: [{ a, b, c, tip, c1, c2, side, s }] in pixels. open 0..1 = unfolding, hit 0..1 = attack. */
export function mantis(g, arms, T, { open = 1, hit = 0, notes = true, d = 1 } = {}) {
  arms.forEach((m, i) => { const s = m.s, e = cl(open * 1.5), e2 = cl(open * 1.7 - .55), pt = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
    const b = pt(m.a, m.b, e), c = pt(b, m.c, e), sw = p => { const v = [p[0] - m.c[0], p[1] - m.c[1]]; return [c[0] + v[0] * e2, c[1] + v[1] * e2]; };
    hatch(g, m.a, m.b, 8.5 * s, m.side, d); limb(g, m.a, b, 11 * s, -m.side, d, T + i * .3, false); if (e2 > .02) blade(g, [c, sw(m.c1), sw(m.c2), sw(m.tip)], m.w, m.side, d, T + i * .4, hit); limb(g, b, c, 12.5 * s, m.side, d, T + i * .5, true);
    joint(g, m.a, 13 * s, T * .6 + i, d); joint(g, b, 17 * s, -T * .8 + i, d); joint(g, c, 20 * s, T * .7 + i, d);
    if (notes && open > .95) { note(g, b, m.nd, m.n1[0], m.n1[1], d, m.nu || -1); } });
}
/** Turns the three line layers into a flickering hologram over the picture. */
export function compose(ctx, art, g, w, h, T, { hit = 0, glitch = 1 } = {}) {
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); }, tint = (src, col) => { const x = mk(); x.drawImage(src.canvas, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, w, h); return x; };
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(art, 0, 0, w, h); ctx.globalAlpha = .72; ctx.filter = 'blur(2px)'; ctx.drawImage(tint(g.M, '#05080f').canvas, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1;
  const L = mk(); L.globalCompositeOperation = 'lighter'; const body = tint(g.M, '#2a93c8'), gr = L.createLinearGradient(0, 0, 0, h); L.globalAlpha = .80; L.drawImage(body.canvas, 0, 0); L.globalAlpha = 1; L.drawImage(tint(g.C, '#59dcff').canvas, 0, 0); L.drawImage(tint(g.R, '#ff3f7d').canvas, 0, 0);
  L.globalCompositeOperation = 'destination-out'; L.fillStyle = 'rgba(0,0,0,.34)'; for (let y = Math.floor(T * 22) % 4; y < h; y += 4) L.fillRect(0, y, w, 1.6);
  // slices that slip sideways, red and blue apart
  const S = mk(), n = Math.floor(T * 9), r = rnd(n * 7919 + 13), sp = (1.6 + hit * 5) * glitch; const band = (x, dx) => { let y = 0; const q = rnd(n * 7919 + 13); while (y < h) { const bh = 3 + q() * q() * 60, go = q() < .16 + hit * .35, o = go ? (q() - .5) * 46 * glitch * (1 + hit) : 0; x.drawImage(L.canvas, 0, y, w, bh, dx + o, y, w, bh); y += bh; } };
  const a = mk(), b = mk(); band(a, -sp); band(b, sp); a.globalCompositeOperation = 'multiply'; a.fillStyle = '#2fd8ff'; a.fillRect(0, 0, w, h); a.globalCompositeOperation = 'destination-in'; band(a, -sp); b.globalCompositeOperation = 'multiply'; b.fillStyle = '#ff4a86'; b.fillRect(0, 0, w, h); b.globalCompositeOperation = 'destination-in'; band(b, sp); S.globalCompositeOperation = 'lighter'; S.globalAlpha = .62; S.drawImage(a.canvas, 0, 0); S.drawImage(b.canvas, 0, 0); S.globalAlpha = .80; band(S, 0);
  ctx.globalCompositeOperation = 'lighter'; const fl = .93 + .07 * Math.sin(T * 31) * Math.sin(T * 7.3); ctx.globalAlpha = (.62 + hit * .3) * fl; ctx.filter = 'blur(8px)'; ctx.drawImage(S.canvas, 0, 0); ctx.globalAlpha = (.42 + hit * .4) * fl; ctx.filter = 'blur(26px)'; ctx.drawImage(S.canvas, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = fl; ctx.drawImage(S.canvas, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
export function bits(g, arms, T, d, n = 34) { arms.forEach((m, j) => { const k = track([m.c, m.c1, m.c2, m.tip], 1, m.side), r = rnd(77 + j); for (let i = 0; i < n; i++) { const t = r() * .95 + .04, sp = .2 + r(), life = (T * sp * .5 + r()) % 1, u = -(m.w * .6 + life * 70 * r() * m.s), p = k.at(t, u), z = (1 + 3.2 * r()) * d * (1 - life); const x = r() < .3 ? g.R : g.C; x.fillStyle = `rgba(255,255,255,${(1 - life) * .9})`; x.fillRect(p[0], p[1], z * (r() < .3 ? 3 : 1), z); } }); }
export const layers = pen;
