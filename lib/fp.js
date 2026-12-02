// Card fingerprinting and matching.
// Shared by the browser app (live camera) and the Node data job (reference images),
// so both sides compute exactly the same numbers. No dependencies.

export const GW = 14;            // grid cells across the card
export const GH = 20;            // grid cells down the card (63x88mm ≈ 14x20)
const CELLS = GW * GH;
export const DIM = CELLS * 3 + (GW - 1) * GH + GW * (GH - 1);
export const CARD_ASPECT = 63 / 88; // width / height

const W_I = 1.0, W_O = 0.55, W_D = 0.8; // block weights: intensity, colour, gradients

/** Summed-area table of an RGBA buffer, one plane per channel (R,G,B). */
export function integral(rgba, w, h) {
  const W1 = w + 1;
  const S = new Float64Array(W1 * (h + 1) * 3);
  for (let y = 0; y < h; y++) {
    let r = 0, g = 0, b = 0;
    const row = y * w * 4;
    const o = (y + 1) * W1 * 3, op = y * W1 * 3;
    for (let x = 0; x < w; x++) {
      const p = row + x * 4;
      r += rgba[p]; g += rgba[p + 1]; b += rgba[p + 2];
      const q = o + (x + 1) * 3, qp = op + (x + 1) * 3;
      S[q] = S[qp] + r; S[q + 1] = S[qp + 1] + g; S[q + 2] = S[qp + 2] + b;
    }
  }
  return { S, w, h };
}

function boxMean(ii, x0, y0, x1, y1, out) {
  const { S, w, h } = ii, W1 = w + 1;
  x0 = Math.max(0, Math.min(w, Math.round(x0))); x1 = Math.max(0, Math.min(w, Math.round(x1)));
  y0 = Math.max(0, Math.min(h, Math.round(y0))); y1 = Math.max(0, Math.min(h, Math.round(y1)));
  if (x1 <= x0) x1 = Math.min(w, x0 + 1);
  if (y1 <= y0) y1 = Math.min(h, y0 + 1);
  const n = (x1 - x0) * (y1 - y0) || 1;
  const a = (y0 * W1 + x0) * 3, b = (y0 * W1 + x1) * 3, c = (y1 * W1 + x0) * 3, d = (y1 * W1 + x1) * 3;
  for (let k = 0; k < 3; k++) out[k] = (S[d + k] - S[b + k] - S[c + k] + S[a + k]) / n;
}

function normBlock(v, start, len, weight, center) {
  let m = 0;
  if (center) { for (let i = 0; i < len; i++) m += v[start + i]; m /= len; }
  let ss = 0;
  for (let i = 0; i < len; i++) { const t = v[start + i] - m; v[start + i] = t; ss += t * t; }
  const k = ss > 1e-9 ? weight / Math.sqrt(ss) : 0;
  for (let i = 0; i < len; i++) v[start + i] *= k;
  return Math.sqrt(ss / len); // block standard deviation before scaling
}

/**
 * Fingerprint of the card occupying `rect` ({x,y,w,h}, source pixels) of an integral image.
 * Returns { v: Float32Array(DIM) unit length, contrast } where contrast says whether
 * anything textured is in view (a blank table gives ~0).
 */
/** Per-cell weights emphasising a rectangle (e.g. the artwork box) given in card fractions. */
export function boxWeights({ x0, x1, y0, y1 }, inside = 1, outside = 0.45) {
  const w = new Float32Array(CELLS);
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
    const x = (cx + 0.5) / GW, y = (cy + 0.5) / GH;
    w[cy * GW + cx] = x >= x0 && x <= x1 && y >= y0 && y <= y1 ? inside : outside;
  }
  return w;
}

export function fingerprint(ii, rect, weights = null) {
  const v = new Float32Array(DIM);
  const I = new Float32Array(CELLS);
  const px = [0, 0, 0];
  const cw = rect.w / GW, ch = rect.h / GH;
  for (let cy = 0; cy < GH; cy++) {
    for (let cx = 0; cx < GW; cx++) {
      const x0 = rect.x + cx * cw, y0 = rect.y + cy * ch;
      boxMean(ii, x0, y0, x0 + cw, y0 + ch, px);
      const i = cy * GW + cx;
      const r = px[0], g = px[1], b = px[2];
      const it = (r + g + b) / 3;
      I[i] = it;
      v[i] = it;
      v[CELLS + i] = r - g;
      v[2 * CELLS + i] = (r + g) / 2 - b;
    }
  }
  let o = 3 * CELLS;
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW - 1; cx++) v[o++] = I[cy * GW + cx + 1] - I[cy * GW + cx];
  for (let cy = 0; cy < GH - 1; cy++) for (let cx = 0; cx < GW; cx++) v[o++] = I[(cy + 1) * GW + cx] - I[cy * GW + cx];

  const contrast = normBlock(v, 0, CELLS, W_I, true);
  normBlock(v, CELLS, CELLS, W_O, true);
  normBlock(v, 2 * CELLS, CELLS, W_O, true);
  normBlock(v, 3 * CELLS, (GW - 1) * GH, W_D, false);
  normBlock(v, 3 * CELLS + (GW - 1) * GH, GW * (GH - 1), W_D, false);
  if (weights) {
    for (let b = 0; b < 3; b++) for (let k = 0; k < CELLS; k++) v[b * CELLS + k] *= weights[k];
    let o2 = 3 * CELLS;
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW - 1; cx++) v[o2++] *= (weights[cy * GW + cx] + weights[cy * GW + cx + 1]) / 2;
    for (let cy = 0; cy < GH - 1; cy++) for (let cx = 0; cx < GW; cx++) v[o2++] *= (weights[cy * GW + cx] + weights[(cy + 1) * GW + cx]) / 2;
  }
  let ss = 0; for (let i = 0; i < DIM; i++) ss += v[i] * v[i];
  const k = ss > 0 ? 1 / Math.sqrt(ss) : 0;
  for (let i = 0; i < DIM; i++) v[i] *= k;
  return { v, contrast };
}

export function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/** Int8 quantisation for storage: returns { q: Int8Array, scale } with v ≈ q / scale. */
export function quantize(v) {
  let m = 0; for (let i = 0; i < v.length; i++) m = Math.max(m, Math.abs(v[i]));
  const scale = m > 0 ? 127 / m : 1;
  const q = new Int8Array(v.length);
  for (let i = 0; i < v.length; i++) q[i] = Math.round(v[i] * scale);
  return { q, scale };
}

/** Largest card-shaped rectangle centred in a w×h frame, scaled by `fill`. */
export function guideRect(w, h, fill = 1) {
  let gw = w * fill, gh = gw / CARD_ASPECT;
  if (gh > h * fill) { gh = h * fill; gw = gh * CARD_ASPECT; }
  return { x: (w - gw) / 2, y: (h - gh) / 2, w: gw, h: gh };
}

// Small misalignments the matcher tries: card a bit smaller than the guide, or off-centre.
const SCALES = [1.0, 0.93, 0.86];
const SHIFTS = [[0, 0], [0.035, 0], [-0.035, 0], [0, 0.03], [0, -0.03]];

/**
 * Remove the "average card" (shared frame, text box, layout) so only what makes a card
 * different is compared. Returns a new unit vector.
 */
export function center(v, mean) {
  const out = new Float32Array(v.length);
  let ss = 0;
  for (let i = 0; i < v.length; i++) { const t = v[i] - mean[i]; out[i] = t; ss += t * t; }
  const k = ss > 0 ? 1 / Math.sqrt(ss) : 0;
  for (let i = 0; i < v.length; i++) out[i] *= k;
  return out;
}

export class Matcher {
  /**
   * @param refs   Int8Array of N*DIM quantised, centred reference fingerprints
   * @param scales Float32Array(N) quantisation scales
   * @param groups Int32Array(N) art-group id per reference (same artwork = same group)
   * @param mean   Float32Array(DIM) catalogue mean fingerprint (subtracted from queries)
   * @param opts.hub    Float32Array(N): mean similarity of each reference to its nearest other cards
   * @param opts.lambda hub penalty weight
   */
  constructor(refs, scales, groups, mean = null, { hub = null, lambda = 0, weights = null, topK = 24 } = {}) {
    this.refs = refs; this.scales = scales; this.groups = groups; this.mean = mean;
    this.hub = hub; this.lambda = hub ? lambda : 0;   // "hubness" penalty: score − λ·(how much this card resembles all others)
    this.weights = weights; this.topK = topK;
    this.n = scales.length;
  }

  prep(v) { return this.mean ? center(v, this.mean) : v; }

  score(i, v) {
    const off = i * DIM, r = this.refs;
    let s = 0;
    for (let k = 0; k < DIM; k++) s += r[off + k] * v[k];
    s /= this.scales[i];
    return this.lambda ? s - this.lambda * this.hub[i] : s;
  }

  /** Best reference per art group for one fingerprint, sorted by score. */
  rank(v, candidates = null) {
    const best = new Map();
    const list = candidates || Array.from({ length: this.n }, (_, i) => i);
    for (const i of list) {
      const s = this.score(i, v), g = this.groups[i];
      const cur = best.get(g);
      if (!cur || s > cur.s) best.set(g, { i, g, s });
    }
    return [...best.values()].sort((a, b) => b.s - a.s);
  }

  /**
   * Match the card inside `rect` of integral image `ii`, trying small scale/shift variants.
   * Returns { results: [{i,g,s}] sorted, contrast, v (centre fingerprint) }.
   */
  match(ii, rect, { topK = this.topK, scales = SCALES, baseScale = 1 } = {}) {
    const sub = (sc, dx = 0, dy = 0) => {
      const w = rect.w * sc, h = rect.h * sc;
      return { x: rect.x + (rect.w - w) / 2 + dx * rect.w, y: rect.y + (rect.h - h) / 2 + dy * rect.h, w, h };
    };
    const base = fingerprint(ii, sub(baseScale), this.weights);
    const bv = this.prep(base.v);
    const first = this.rank(bv);
    const cand = [];
    for (const r of first.slice(0, topK)) {
      // include every member of the candidate groups, not just the best one
      for (let i = 0; i < this.n; i++) if (this.groups[i] === r.g) cand.push(i);
    }
    const best = new Map(first.slice(0, topK).map(r => [r.g, r]));
    for (const sc of scales) {
      for (const [dx, dy] of SHIFTS) {
        if (sc === baseScale && dx === 0 && dy === 0) continue;
        const f = this.prep(fingerprint(ii, sub(sc, dx, dy), this.weights).v);
        for (const r of this.rank(f, cand)) {
          const cur = best.get(r.g);
          if (!cur || r.s > cur.s) best.set(r.g, r);
        }
      }
    }
    return { results: [...best.values()].sort((a, b) => b.s - a.s), contrast: base.contrast, v: bv };
  }
}

// ---------------------------------------------------------------- finding the card in the frame
/**
 * Finds the most card-shaped rectangle (63:88, ±6%) whose four sides lie on strong straight edges.
 * data: RGBA w×h. Returns { rect, score } or null when nothing card-like stands out.
 */
export function findCard(data, w, h, { minFill = 0.38 } = {}) {
  const g = new Float32Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
  // gradients, widened by a 5-px max filter across the edge direction (a side may sit a pixel or two off)
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h), mx = new Float32Array(w * h), my = new Float32Array(w * h);
  let total = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const a = Math.abs(g[i + 1] - g[i - 1]), c = Math.abs(g[i + w] - g[i - w]);
    gx[i] = a; gy[i] = c; total += a + c;
  }
  for (let y = 0; y < h; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; mx[i] = Math.max(gx[i - 2], gx[i - 1], gx[i], gx[i + 1], gx[i + 2]); }
  for (let y = 2; y < h - 2; y++) for (let x = 0; x < w; x++) { const i = y * w + x; my[i] = Math.max(gy[i - 2 * w], gy[i - w], gy[i], gy[i + w], gy[i + 2 * w]); }
  const G = total / (2 * w * h) + 1;
  const H1 = h + 1, W1 = w + 1;
  const cgx = new Float32Array(w * H1), rgy = new Float32Array(h * W1);
  let best = null, t = 0;
  // Sides of a card tilted by angle a: vertical sides x = x0 - (y - h/2)·t, horizontal sides y = y0 + (x - w/2)·t.
  const build = tan => {
    t = tan;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = 0; y < h; y++) {
        const xx = x - Math.round((y - h / 2) * t);
        if (xx >= 0 && xx < w) acc += mx[y * w + xx];
        cgx[x * H1 + y + 1] = acc;
      }
    }
    for (let y = 0; y < h; y++) {
      let acc = 0;
      for (let x = 0; x < w; x++) {
        const yy = y + Math.round((x - w / 2) * t);
        if (yy >= 0 && yy < h) acc += my[yy * w + x];
        rgy[y * W1 + x + 1] = acc;
      }
    }
  };
  const score = (x, y, cw, ch) => {
    if (x < 1 || y < 1 || x + cw > w - 2 || y + ch > h - 2 || cw < 8 || ch < 8) return -1;
    const ix = (cw * 0.1) | 0, iy = (ch * 0.1) | 0, tt = y + iy, b = y + ch - iy, l = x + ix, r = x + cw - ix;
    const L = (cgx[x * H1 + b] - cgx[x * H1 + tt]) / (b - tt), R = (cgx[(x + cw) * H1 + b] - cgx[(x + cw) * H1 + tt]) / (b - tt);
    const T = (rgy[y * W1 + r] - rgy[y * W1 + l]) / (r - l), B = (rgy[(y + ch) * W1 + r] - rgy[(y + ch) * W1 + l]) / (r - l);
    return Math.sqrt(Math.sqrt(L * R * T * B)) / G;
  };
  let cur = null;
  const consider = (x, y, cw, ch) => { const s = score(x, y, cw, ch); if (s > 0 && (!cur || s > cur.s)) cur = { x, y, cw, ch, s, t }; };
  const step = Math.max(3, Math.round(w / 60));
  const refine = () => {
    const b0 = cur, r = Math.ceil(step / 2);
    for (let dw = -r; dw <= r; dw++) for (let dh = -r - 2; dh <= r + 2; dh++)
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) consider(b0.x + dx, b0.y + dy, b0.cw + dw, b0.ch + dh);
  };
  for (const tan of [-0.05, 0, 0.05]) {
    build(tan);
    cur = null;
    for (let cw = Math.round(w * minFill); cw <= w - 3; cw += step) {
      for (const a of [0.95, 1.05]) {
        const ch = Math.round((cw / CARD_ASPECT) * a);
        if (ch > h - 3) continue;
        for (let y = 1; y + ch <= h - 2; y += step) for (let x = 1; x + cw <= w - 2; x += step) consider(x, y, cw, ch);
      }
    }
    if (!cur) continue;
    refine();
    // Cards have inner frame lines (art box, the inside of a black border) that also form strong rectangles.
    // Prefer the largest enclosing card-shaped rectangle that is still nearly as edgy: that's the card's outer edge.
    // The inner box (e.g. the artwork window) need not be centred in the card, so try every card-shaped
    // rectangle that fully contains it.
    const inner = cur;
    let outer = null;
    const st2 = Math.max(2, step - 1);
    for (let f = 1.04; f <= 1.6; f += 0.03) {
      const cw = Math.round(inner.cw * f);
      if (cw > w - 3) break;
      for (const a of [0.95, 1, 1.05]) {
        const ch = Math.round((cw / CARD_ASPECT) * a);
        if (ch > h - 3 || ch < inner.ch) continue;
        for (let x = inner.x + inner.cw - cw; x <= inner.x; x += st2) for (let y = inner.y + inner.ch - ch; y <= inner.y; y += st2) {
          const s = score(x, y, cw, ch);
          if (s >= inner.s * 0.5 && (!outer || cw > outer.cw || (cw === outer.cw && s > outer.s))) outer = { x, y, cw, ch, s, t };
        }
      }
    }
    if (outer) { cur = outer; refine(); cur.s = Math.max(cur.s, inner.s * 0.9); }
    if (!best || cur.s > best.s) best = cur;
  }
  if (!best) return null;
  // centre of the tilted rectangle → an upright card-sized box around it (the matcher copes with a small tilt)
  const yc = best.y + best.ch / 2 + (best.x + best.cw / 2 - w / 2) * best.t;
  const xc = best.x + best.cw / 2 - (yc - h / 2) * best.t;
  return { rect: { x: xc - best.cw / 2, y: yc - best.ch / 2, w: best.cw, h: best.ch }, score: best.s, tilt: +(Math.atan(best.t) * 180 / Math.PI).toFixed(1) };
}

const REFINE_SCALES = [1.04, 1.0, 0.95];
const REFINE_SHIFTS = [[0, 0], [0.025, 0], [-0.025, 0], [0, 0.02], [0, -0.02]];
export const DETECT_MIN = 1.6;   // findCard score needed to trust the detected rectangle

/**
 * Recognise the card in one camera frame. The card may be anywhere in the frame at roughly 45–110% of the guide:
 * proposals = the detected card rectangle (if any) + the guide itself (+ a smaller guide and the whole frame when
 * nothing was detected). Every proposal is matched against all references; the best candidates are then refined
 * with small scale/shift variants. Shared by the live scanner and the build's self-test so thresholds match.
 */
export function scanFrame(m, data, w, h, guide, { topK = m.topK } = {}) {
  const ii = integral(data, w, h);
  const det = findCard(data, w, h);
  const props = [];
  const inFrame = r => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
  const grow = (r, f) => ({ x: r.x - r.w * (f - 1) / 2, y: r.y - r.h * (f - 1) / 2, w: r.w * f, h: r.h * f });
  if (det && det.score >= DETECT_MIN) {
    props.push(det.rect);
    // the found outline may be an inner frame line (dark-bordered cards on a dark table): also try it larger
    for (const f of [1.15, 1.3]) { const r = grow(det.rect, f); if (inFrame(r)) props.push(r); }
  }
  props.push(guide);
  if (!(det && det.score >= DETECT_MIN)) {
    const s = 0.72;
    props.push({ x: guide.x + guide.w * (1 - s) / 2, y: guide.y + guide.h * (1 - s) / 2, w: guide.w * s, h: guide.h * s });
    props.push({ x: 0, y: 0, w, h });
  }
  const first = props.map(rect => {
    const f = fingerprint(ii, rect, m.weights);
    return { rect, contrast: f.contrast, v: m.prep(f.v) };
  });
  const groupsWanted = new Set(), best = new Map();
  for (const p of first) {
    for (const r of m.rank(p.v).slice(0, topK)) {
      groupsWanted.add(r.g);
      const cur = best.get(r.g);
      if (!cur || r.s > cur.s) best.set(r.g, { ...r, p });
    }
  }
  const cand = [];
  for (let i = 0; i < m.n; i++) if (groupsWanted.has(m.groups[i])) cand.push(i);
  for (const p of first) {
    const { rect } = p;
    // a detected rectangle may be the inner frame line of a black-bordered card: also try it a bit larger
    const scales = p.rect === guide ? REFINE_SCALES : [1.08, ...REFINE_SCALES];
    for (const sc of scales) for (const [dx, dy] of REFINE_SHIFTS) {
      if (sc === 1 && !dx && !dy) continue;
      const rw = rect.w * sc, rh = rect.h * sc;
      const r2 = { x: rect.x + (rect.w - rw) / 2 + dx * rect.w, y: rect.y + (rect.h - rh) / 2 + dy * rect.h, w: rw, h: rh };
      if (r2.x < 0 || r2.y < 0 || r2.x + r2.w > w || r2.y + r2.h > h) continue;
      const f = m.prep(fingerprint(ii, r2, m.weights).v);
      for (const r of m.rank(f, cand)) {
        const cur = best.get(r.g);
        if (!cur || r.s > cur.s) best.set(r.g, { ...r, p });
      }
    }
  }
  const results = [...best.values()].sort((a, b) => b.s - a.s);
  const top = results[0];
  const guideP = first.find(p => p.rect === guide);
  return {
    results: results.map(({ i, g, s }) => ({ i, g, s })),
    contrast: top ? top.p.contrast : guideP.contrast,
    v: guideP.v,                 // motion detection compares the same (guide) area frame to frame
    rect: top ? top.p.rect : guide,
    detected: !!(det && det.score >= DETECT_MIN), detectScore: det ? +det.score.toFixed(2) : 0, det: det ? det.rect : null,
  };
}
