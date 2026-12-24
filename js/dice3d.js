// The Gig dice of the Game tab as real 3D shapes, drawn once as SVG (no moving parts, so they cost nothing).
// The number is far bigger than on a real die on purpose: it has to be read from across the table.
const P = (1 + Math.sqrt(5)) / 2;
const pm = f => [1, -1].flatMap(a => [1, -1].flatMap(b => f(a, b)));
const VERTS = {
  4: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
  6: pm((a, b) => [[a, b, 1], [a, b, -1]]),
  8: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
  10: [[0, 0, 1], [0, 0, -1], ...Array.from({ length: 10 }, (_, i) => [Math.cos(i * Math.PI / 5), Math.sin(i * Math.PI / 5), i % 2 ? 0.10557 : -0.10557])],
  12: [...pm((a, b) => [[a, b, 1], [a, b, -1]]), ...pm((a, b) => [[0, a / P, b * P], [a / P, b * P, 0], [a * P, 0, b / P]])],
  20: pm((a, b) => [[0, a, b * P], [a, b * P, 0], [a * P, 0, b]]),
};
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
function facesOf(V) {
  const out = new Map();
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) for (let k = j + 1; k < V.length; k++) {
    let n = cross(sub(V[j], V[i]), sub(V[k], V[i])); if (Math.hypot(...n) < 1e-6) continue;
    n = unit(n); let h = dot(n, V[i]); if (h < 0) { n = n.map(x => -x); h = -h; }
    if (V.some(v => dot(n, v) > h + 1e-3)) continue;
    const key = n.map(x => Math.round(x * 100) + 0).join(); if (out.has(key)) continue;
    const on = V.filter(v => dot(n, v) > h - 1e-3), c = [0, 1, 2].map(a => on.reduce((s, v) => s + v[a], 0) / on.length);
    const e = unit(sub(on[0], c)), f = cross(n, e);
    out.set(key, { n, p: on.map(v => [Math.atan2(dot(sub(v, c), f), dot(sub(v, c), e)), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]) });
  }
  return [...out.values()];
}
const rx = t => ([x, y, z]) => [x, y * Math.cos(t) - z * Math.sin(t), y * Math.sin(t) + z * Math.cos(t)];
const ry = t => ([x, y, z]) => [x * Math.cos(t) + z * Math.sin(t), y, -x * Math.sin(t) + z * Math.cos(t)];
const rz = t => ([x, y, z]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t), z];
const D = Math.PI / 180;
/** Turns a die: `a` points up the screen as far as it can, `f` points at the viewer; then a small tilt. */
function look(d, F) {
  const V = VERTS[d]; let z, up, tx = 0, ty = 0;
  if (d === 4) { z = unit(V[0]); up = V[1]; tx = 24; ty = 0; }                       // one corner towards you: three sides
  else if (d === 6) { z = [0, 0, 1]; up = [0, 1, 0]; tx = 20; ty = -20; }
  else if (d === 8) { z = unit([1, 0, .32]); up = [0, 1, 0]; tx = 14; ty = 0; }
  else if (d === 10) { z = unit([Math.cos(Math.PI / 10 * 0), Math.sin(0), 0]); up = [0, 0, 1]; tx = 26; ty = 0; }
  else if (d === 12) { const f = F[0]; z = f.n; up = f.p[0]; tx = 11; }
  else { const f = F[0]; z = f.n; up = f.p[0]; tx = 4; }
  z = unit(z); const y = unit(sub(up, z.map(q => q * dot(up, z)))), x = cross(y, z);
  const base = v => [dot(v, x), dot(v, y), dot(v, z)], a = rx(tx * D), b = ry(ty * D);
  return v => a(b(base(v)));
}
const LIGHT = unit([-0.45, 0.8, 0.75]);
const cache = {};
/** The visible sides of a die in a 100 × 100 box: [{ d: path, l: brightness 0–1 }], the outline, and the middle. */
export function solid(d) {
  if (cache[d]) return cache[d];
  const F = facesOf(VERTS[d]), T = look(d, F);
  const f = F.map(({ n, p }) => ({ n: T(n), p: p.map(T) })).filter(x => x.n[2] > 0.02);
  const xs = f.flatMap(x => x.p.map(q => q[0])), ys = f.flatMap(x => x.p.map(q => -q[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = 92 / Math.max(x1 - x0, y1 - y0), ox = 50 - k * (x0 + x1) / 2, oy = 50 - k * (y0 + y1) / 2;
  const q = v => `${(ox + k * v[0]).toFixed(1)} ${(oy - k * v[1]).toFixed(1)}`;
  return cache[d] = f.map(x => ({ d: 'M' + x.p.map(q).join('L') + 'Z', l: Math.max(0, dot(x.n, LIGHT)), z: x.n[2] })).sort((a, b) => a.z - b.z);
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Colour a moved towards colour b. */
export const mix = (a, b, t) => `rgb(${rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * t)).join()})`;
