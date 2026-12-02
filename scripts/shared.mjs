// Shared by the per-game data jobs (build-data.mjs = Cyberpunk, build-mtg.mjs = Magic):
// downloading (or reading a test fixture), card-image fingerprints, the artwork index and
// the recognition self-test that calibrates the scanner.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { integral, fingerprint, quantize, center, boxWeights, scanFrame, DIM, GW, GH, Matcher } from '../lib/fp.js';
export { boxWeights };

export const UA = 'deckscan-data-job/1.0 (personal collection app; daily)';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
let PREFIX = '[data]';
export const setLogPrefix = p => { PREFIX = p; };
export const log = (...a) => console.log(PREFIX, ...a);
let FIXTURE = null;
export const setFixture = dir => { FIXTURE = dir ? path.resolve(dir) : null; fixtureMap = null; };

// ---------- fetching (network or fixture) ----------
let fixtureMap = null;
async function fixtureFile(url) {
  if (!fixtureMap) fixtureMap = JSON.parse(await fs.readFile(path.join(FIXTURE, 'urls.json'), 'utf8'));
  const key = url.split('?Expires=')[0];
  const f = fixtureMap[url] || fixtureMap[key];
  if (!f) throw new Error('fixture: no file for ' + url);
  return fs.readFile(path.join(FIXTURE, f));
}
export async function getBuffer(url, tries = 3, accept = '*/*') {
  if (FIXTURE) return fixtureFile(url);
  let last;
  for (let t = 0; t < tries; t++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept } });
      if (r.status === 429 && t < tries + 3) { // rate limited (Scryfall): wait as asked, and allow a few extra tries
        const wait = Math.min(60, Number(r.headers.get('retry-after')) || 10 * (t + 1));
        last = new Error(`HTTP 429 for ${url.split('?')[0]}`); tries = Math.max(tries, 6);
        await sleep(wait * 1000); continue;
      }
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${url.split('?')[0]}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { last = e; await sleep(1500 * (t + 1)); }
  }
  throw last;
}
export const getJSON = async url => JSON.parse((await getBuffer(url, 3, 'application/json')).toString('utf8'));
export async function readJSON(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; }
}
export async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}

// ---------- 3. fingerprints ----------
export const REF_W = 280, REF_H = 392;
export async function refImage(buf) {
  return sharp(buf).flatten({ background: '#161616' }).resize(REF_W, REF_H, { fit: 'fill' }).removeAlpha().png().toBuffer();
}
export async function rawRGBA(pngOrJpg) {
  const { data, info } = await sharp(pngOrJpg).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/** printings: [{id, c, set, no}] (id = reference id); imgUrl: id -> {url, key}; opts: {cacheFile, imgDir, concurrency, delayMs} */
/** Fingerprint of one reference image: optionally blurred like a camera, optionally averaged with simulated shots. */
export async function refFingerprint(png, { refBlur = 0, weights = null, aug = 0, seed = 777 } = {}) {
  const one = async buf => { const { data, w, h } = await rawRGBA(buf); return fingerprint(integral(data, w, h), { x: 0, y: 0, w, h }, weights); };
  const base = await one(refBlur > 0 ? await sharp(png).blur(refBlur).png().toBuffer() : png);
  if (!aug) return base;
  const R = rng(seed), acc = Float32Array.from(base.v);
  for (let k = 0; k < aug; k++) {
    const shot = await simulateShot(png, R, 'fill');
    const f = fingerprint(integral(shot.data, shot.w, shot.h), { x: 0, y: 0, w: shot.w, h: shot.h }, weights).v;
    for (let i = 0; i < DIM; i++) acc[i] += f[i];
  }
  let ss = 0; for (let i = 0; i < DIM; i++) ss += acc[i] * acc[i];
  const n = Math.sqrt(ss) || 1; for (let i = 0; i < DIM; i++) acc[i] /= n;
  return { v: acc, contrast: base.contrast };
}

export async function buildFingerprints(printings, imgUrl, needImages, { cacheFile, imgDir, concurrency = 6, delayMs = 0, refBlur = 0, weights = null, weightsId = '', aug = 0 }) {
  const cachePath = cacheFile;
  const IMG_CACHE = imgDir;
  const tag = [refBlur > 0 && `blur${refBlur}`, weightsId && `w${weightsId}`, aug && `aug${aug}`].filter(Boolean).join('|');
  const keyOf = src => (tag ? `${src.key}|${tag}` : src.key); // re-fingerprint when a setting changes
  const cache = await readJSON(cachePath, {});
  await fs.mkdir(IMG_CACHE, { recursive: true });
  let downloaded = 0, failed = [];
  const images = new Map();
  await pool(printings, concurrency, async p => {
    const src = imgUrl.get(p.id);
    if (!src) return;
    const imgFile = path.join(IMG_CACHE, `${p.id}.png`);
    const cached = cache[p.id] && cache[p.id].k === keyOf(src);
    if (cached && !needImages) return;
    try {
      let png;
      if (existsSync(imgFile)) png = await fs.readFile(imgFile);
      else { png = await refImage(await getBuffer(src.url)); await fs.writeFile(imgFile, png); downloaded++; if (delayMs) await sleep(delayMs); }
      if (!cached) {
        const { v, contrast } = await refFingerprint(png, { refBlur, weights, aug });
        const { q, scale } = quantize(v);
        cache[p.id] = { k: keyOf(src), q: Buffer.from(q.buffer).toString('base64'), s: scale, c: +contrast.toFixed(1) };
      }
      if (needImages) images.set(p.id, png);
    } catch (e) { failed.push(`${p.id}: ${e.message}`); }
  });
  // drop cache entries for printings that no longer exist
  const live = new Set(printings.map(p => p.id));
  for (const k of Object.keys(cache)) if (!live.has(k)) delete cache[k];
  await fs.writeFile(cachePath, JSON.stringify(cache));
  log(`fingerprints: ${Object.keys(cache).length} (downloaded ${downloaded}, failed ${failed.length})`);
  return { cache, images, failed };
}

export function buildIndex(printings, cache) {
  // a near-blank render (placeholder art) would match everything weakly, so leave it out
  const lowContrast = printings.filter(p => cache[p.id] && cache[p.id].c != null && cache[p.id].c < 12).map(p => `${p.set} ${p.no} ${p.c} (${cache[p.id].c})`);
  const list = printings.filter(p => cache[p.id] && !(cache[p.id].c != null && cache[p.id].c < 12));
  const N = list.length;
  // raw fingerprints -> catalogue mean -> centred, re-quantised references
  const raw = list.map(p => {
    const q = Buffer.from(cache[p.id].q, 'base64');
    const qi = new Int8Array(q.buffer, q.byteOffset, DIM), s = cache[p.id].s;
    return Float32Array.from(qi, x => x / s);
  });
  const mean = new Float32Array(DIM);
  for (const v of raw) for (let k = 0; k < DIM; k++) mean[k] += v[k] / Math.max(1, N);
  const refs = new Int8Array(N * DIM), scales = new Float32Array(N);
  raw.forEach((v, i) => {
    const { q, scale } = quantize(center(v, mean));
    refs.set(q, i * DIM);
    scales[i] = scale;
  });
  // Group identical artwork (e.g. Beta and Retail prints of the same card) — only within one card.
  const parent = Array.from({ length: N }, (_, i) => i);
  const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const byCard = new Map();
  list.forEach((p, i) => { if (!byCard.has(p.c)) byCard.set(p.c, []); byCard.get(p.c).push(i); });
  const sim = (i, j) => { let s = 0; const a = i * DIM, b = j * DIM; for (let k = 0; k < DIM; k++) s += refs[a + k] * refs[b + k]; return s / (scales[i] * scales[j]); };
  for (const idx of byCard.values()) for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) {
    if (sim(idx[x], idx[y]) >= 0.9) parent[find(idx[x])] = find(idx[y]);
  }
  const gid = new Map(); const groups = new Int32Array(N);
  for (let i = 0; i < N; i++) { const r = find(i); if (!gid.has(r)) gid.set(r, gid.size); groups[i] = gid.get(r); }
  // hubness: mean similarity to the K most similar *other cards* (high = a "magnet" that looks like everything)
  const K = Math.min(10, Math.max(1, N - 1)), hub = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const top = [];
    for (let j = 0; j < N; j++) {
      if (list[j].c === list[i].c) continue;
      const v = sim(i, j);
      if (top.length < K) { top.push(v); top.sort((a, b) => a - b); } else if (v > top[0]) { top[0] = v; top.sort((a, b) => a - b); }
    }
    hub[i] = top.length ? top.reduce((a, b) => a + b, 0) / top.length : 0;
  }
  return { list, refs, scales, groups, nGroups: gid.size, mean, lowContrast, hub };
}

// ---------- 4. self-test on simulated camera shots ----------
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const OUT_W = 240, OUT_H = 336;

// The live scanner samples the guide plus 20% around it (EXPAND in js/scanner.js); the guide is the middle of that.
export const FRAME_EXPAND = 1.2;
export const frameGuide = (w, h) => ({ x: (w - w / FRAME_EXPAND) / 2, y: (h - h / FRAME_EXPAND) / 2, w: w / FRAME_EXPAND, h: h / FRAME_EXPAND });

/**
 * A fake camera frame. mode 'frame': like the live scanner sees it — the card at 45–108% of the guide, anywhere in
 * the frame, on a plain or busy background. mode 'fill': the card fills the frame (used to augment references).
 */
export async function simulateShot(png, R, mode = 'frame') {
  const s = mode === 'fill' ? 0.86 + R() * 0.14 : (0.45 + R() * 0.63) / FRAME_EXPAND;
  const cw = Math.round(OUT_W * s), ch = Math.round(OUT_H * s);
  const angle = (R() - 0.5) * 7;                // ±3.5°
  const bgs = [[40, 30, 25], [20, 20, 22], [90, 70, 50], [200, 200, 195], [60, 80, 90]];
  const bg = bgs[Math.floor(R() * bgs.length)];
  const background = { r: bg[0], g: bg[1], b: bg[2], alpha: 1 };
  const card = await sharp(png).resize(cw, ch, { fit: 'fill' }).rotate(angle, { background: { ...background, alpha: 0 } }).png().toBuffer();
  const meta = await sharp(card).metadata();
  const PAD = 80, CW = OUT_W + PAD * 2, CH = OUT_H + PAD * 2;
  const slackX = mode === 'fill' ? 0.07 * OUT_W : Math.max(0, OUT_W - meta.width) * 0.9 + 0.05 * OUT_W;
  const slackY = mode === 'fill' ? 0.06 * OUT_H : Math.max(0, OUT_H - meta.height) * 0.9 + 0.05 * OUT_H;
  const left = Math.round(PAD + (OUT_W - meta.width) / 2 + (R() - 0.5) * slackX);
  const top = Math.round(PAD + (OUT_H - meta.height) / 2 + (R() - 0.5) * slackY);
  // busy backgrounds (wood grain / cloth / clutter) for a third of the frames
  const busy = mode === 'frame' && R() < 0.35;
  const base = busy
    ? sharp({ create: { width: CW, height: CH, channels: 3, noise: { type: 'gaussian', mean: 90 + R() * 60, sigma: 25 + R() * 30 } } })
      .blur(0.8 + R() * 2.5).recomb([[0.9 + R() * 0.4, 0, 0], [0, 0.7 + R() * 0.3, 0], [0, 0, 0.5 + R() * 0.4]])
    : sharp({ create: { width: CW, height: CH, channels: 3, background } });
  const baseBuf = await base.png().toBuffer();
  const gx = Math.round(R() * OUT_W), gy = Math.round(R() * OUT_H), gr = Math.round(40 + R() * 90), go = (0.12 + R() * 0.35).toFixed(2);
  const glare = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}"><defs><radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="${go}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="${gx + PAD}" cy="${gy + PAD}" rx="${gr}" ry="${Math.round(gr * 0.6)}" fill="url(#g)"/></svg>`);
  const tint = [0.85 + R() * 0.3, 0.9 + R() * 0.2, 0.8 + R() * 0.35];
  const composed = await sharp(baseBuf)
    .composite([{ input: card, left, top }, { input: glare, left: 0, top: 0 }])
    .png().toBuffer();
  const jpg = await sharp(composed)
    .extract({ left: PAD, top: PAD, width: OUT_W, height: OUT_H })
    .modulate({ brightness: 0.6 + R() * 0.65, saturation: 0.7 + R() * 0.5 })
    .recomb([[tint[0], 0, 0], [0, tint[1], 0], [0, 0, tint[2]]])
    .blur(0.3 + R() * 1.3)
    .jpeg({ quality: Math.round(35 + R() * 35) })
    .toBuffer();
  return { ...(await rawRGBA(jpg)), size: +(s * (mode === 'fill' ? 1 : FRAME_EXPAND)).toFixed(2), busy, truth: { x: left - PAD + (meta.width - cw) / 2, y: top - PAD + (meta.height - ch) / 2, w: cw, h: ch } };
}

export const pct = (arr, p) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))]; };

export async function makeShots(list, images, rounds) {
  const R = rng(12345), shots = [];
  for (let i = 0; i < list.length; i++) {
    const png = images.get(list[i].id);
    if (!png) continue;
    for (let t = 0; t < rounds; t++) shots.push({ id: list[i].id, ...(await simulateShot(png, R)) });
  }
  return shots;
}

export async function selfTest(index, images, rounds, { lambda = 0, shots = null, quiet = false, weights = null, topK = 24 } = {}) {
  const { list, refs, scales, groups, mean, hub } = index;
  const m = new Matcher(refs, scales, groups, mean, { hub, lambda, weights, topK });
  const R = rng(12345);
  const pos = new Map(list.map((p, i) => [p.id, i]));
  const correctTop = [], margins = [], wrongTop = [], otherCard = [], fails = [], wrongShots = [];
  let n = 0, ok = 0, detected = 0;
  const diag = {};
  const jobs = shots || [];
  if (!shots) for (let i = 0; i < list.length; i++) {
    const png = images.get(list[i].id);
    if (!png) continue;
    for (let t = 0; t < rounds; t++) jobs.push({ id: list[i].id, ...(await simulateShot(png, R)) });
  }
  for (const shot of jobs) {
    const i = pos.get(shot.id);
    if (i == null) continue;
    {
      const { data, w, h } = shot;
      const out = scanFrame(m, data, w, h, frameGuide(w, h));
      const res = out.results;
      if (out.detected) detected++;
      n++;
      // diagnostics by card size / background / how well the card's edges were found
      if (shot.truth) {
        const T = shot.truth, d = out.det;
        const io = d ? (() => { const x1 = Math.max(d.x, T.x), y1 = Math.max(d.y, T.y), x2 = Math.min(d.x + d.w, T.x + T.w), y2 = Math.min(d.y + d.h, T.y + T.h);
          const I = Math.max(0, x2 - x1) * Math.max(0, y2 - y1); return I / (d.w * d.h + T.w * T.h - I); })() : 0;
        const okShot = res[0] && res[0].g === groups[i];
        const key = `${shot.size < 0.65 ? 'small' : shot.size < 0.85 ? 'medium' : 'large'}${shot.busy ? '+busy' : ''}`;
        const b = diag[key] ||= { n: 0, ok: 0, detOk: 0, okWhenDetOk: 0, detSmall: 0, detBig: 0 };
        b.n++; if (okShot) b.ok++;
        if (io > 0.8) { b.detOk++; if (okShot) b.okWhenDetOk++; }
        else if (d && d.w * d.h < T.w * T.h) { b.detSmall++; (b.smallInfo ||= []).push([d.w / T.w, d.h / T.h, (d.x + d.w / 2 - T.x - T.w / 2) / T.w, (d.y + d.h / 2 - T.y - T.h / 2) / T.h]); } else b.detBig++;
      }
      const top = res[0], second = res[1] || { s: 0 };
      const firstOther = res.find(r => list[r.i].c !== list[i].c);
      if (firstOther) otherCard.push(firstOther.s);
      if (top.g === groups[i]) { ok++; correctTop.push(top.s); margins.push(top.s - second.s); wrongTop.push(second.s); }
      else {
        wrongTop.push(top.s); wrongShots.push([top.s, top.s - second.s]);
        const truth = res.find(r => r.g === groups[i]);
        fails.push(`${list[i].c} ${list[i].set} ${list[i].no} -> ${list[top.i].c} ${list[top.i].no} (${top.s.toFixed(3)} vs ${truth ? truth.s.toFixed(3) : '?'})`);
      }
    }
  }
  const acc = n ? ok / n : null;
  if (!quiet) for (const [k, b] of Object.entries(diag).sort()) if (b.smallInfo?.length) {
    const med = j => pct(b.smallInfo.map(x => x[j]), 0.5).toFixed(2), q = (j, p) => pct(b.smallInfo.map(x => x[j]), p).toFixed(2);
    log(`self-test ${k} edges-too-small: width ${med(0)} (p25 ${q(0, 0.25)}, p75 ${q(0, 0.75)}) height ${med(1)} (p25 ${q(1, 0.25)}, p75 ${q(1, 0.75)}) of the card; centre offset x ${med(2)} y ${med(3)} (p25 ${q(3, 0.25)}, p75 ${q(3, 0.75)})`);
  }
  if (!quiet) for (const [k, b] of Object.entries(diag).sort()) log(`self-test ${k.padEnd(13)} n=${b.n} correct ${(100 * b.ok / b.n).toFixed(1)}%  edges right ${(100 * b.detOk / b.n).toFixed(0)}% (then correct ${(100 * b.okWhenDetOk / Math.max(1, b.detOk)).toFixed(1)}%)  edges too small ${(100 * b.detSmall / b.n).toFixed(0)}%  too big ${(100 * b.detBig / b.n).toFixed(0)}%`);
  // Accept a match only above almost every wrong best-score, with a clear margin over the runner-up.
  // (The scanner also needs 3 agreeing frames in a row, so a single-frame false match rarely becomes an add.)
  const accept = Math.max(0.25, Math.min(0.75, (pct(otherCard, 0.98) ?? 0.5) + 0.01));
  const margin = Math.max(0.03, Math.min(0.06, (pct(margins, 0.1) ?? 0.05) / 3));
  const stats = {
    diag, shots: n, accuracy: acc && +acc.toFixed(4), detected: n ? +(detected / n).toFixed(3) : null,
    correctTop: { p5: pct(correctTop, 0.05), p50: pct(correctTop, 0.5) },
    wrongTop: { p50: pct(wrongTop, 0.5), p99: pct(wrongTop, 0.99) },
    otherCard: { p50: pct(otherCard, 0.5), p99: pct(otherCard, 0.99), p995: pct(otherCard, 0.995), max: pct(otherCard, 1) },
    wouldAdd: { correct: correctTop.filter(s => s >= accept).length, wrongCard: 0 },
    margin: { p15: pct(margins, 0.15), p50: pct(margins, 0.5) },
    thresholds: { accept: +accept.toFixed(3), margin: +margin.toFixed(3), release: +(accept * 0.8).toFixed(3), lambda, topK },
    fails: fails.slice(0, 40),
  };
  // what the scanner would actually do with these thresholds
  stats.wouldAdd.correct = correctTop.filter((s, k) => s >= accept && margins[k] >= margin).length;
  const wrongAccepted = wrongShots.filter(([s, mg]) => s >= accept && mg >= margin).length;
  stats.recall = n ? +(stats.wouldAdd.correct / n).toFixed(4) : null;
  stats.wrongFrame = n ? +(wrongAccepted / n).toFixed(4) : null;   // single frames that would count toward a wrong add
  if (!quiet) log(`self-test: ${ok}/${n} correct (${(100 * acc).toFixed(1)}%), would add ${(100 * stats.recall).toFixed(1)}% (wrong-card frames ${(100 * stats.wrongFrame).toFixed(1)}%), card edges found ${(100 * stats.detected).toFixed(0)}%, thresholds ${JSON.stringify(stats.thresholds)}`);
  return stats;
}


/** Writes fp.bin + fp.json for one game. `refId` maps an index entry to the printing id it stands for. */
export async function writeIndex(dir, index, st, refId = p => p.id) {
  await fs.writeFile(path.join(dir, 'fp.bin'), Buffer.from(index.refs.buffer));
  await fs.writeFile(path.join(dir, 'fp.json'), JSON.stringify({
    dim: DIM, gw: GW, gh: GH, n: index.list.length, groups: index.nGroups,
    ids: index.list.map(refId), scales: [...index.scales].map(x => +x.toFixed(4)), group: [...index.groups],
    hub: [...index.hub].map(x => +x.toFixed(4)),
    weights: index.weights ? [...index.weights].map(x => +x.toFixed(3)) : null,
    mean: [...index.mean].map(x => +x.toFixed(6)),
    thresholds: st ? st.thresholds : { accept: 0.55, margin: 0.05, release: 0.44 },
  }));
}

/**
 * Compares recognition settings on the same simulated camera shots and logs a table.
 * configs: [{ blur, lambda, art, topK, aug }]; artBox: the game's artwork rectangle (card fractions).
 */
export async function experiment(refs, images, rounds, configs, artBox) {
  const shots = await makeShots(refs.filter(p => images.has(p.id)), images, rounds);
  const rows = [];
  for (const cfg of configs) {
    const weights = cfg.art && artBox ? boxWeights(artBox) : null;
    const cache = {};
    for (const p of refs) {
      const png = images.get(p.id); if (!png) continue;
      const { v, contrast } = await refFingerprint(png, { refBlur: cfg.blur || 0, weights, aug: cfg.aug || 0 });
      const { q, scale } = quantize(v);
      cache[p.id] = { q: Buffer.from(q.buffer).toString('base64'), s: scale, c: contrast };
    }
    const index = buildIndex(refs, cache);
    const st = await selfTest(index, images, rounds, { lambda: cfg.lambda || 0, shots, quiet: true, weights, topK: cfg.topK || 24 });
    const row = { ...cfg, accuracy: st.accuracy, wouldAdd: st.recall, accept: st.thresholds.accept };
    rows.push(row);
    log(`experiment ${JSON.stringify(cfg)}: accuracy ${(100 * st.accuracy).toFixed(1)}%  would-add ${(100 * st.recall).toFixed(1)}%  accept ${st.thresholds.accept}`);
  }
  rows.sort((a, b) => b.wouldAdd - a.wouldAdd || b.accuracy - a.accuracy);
  log('experiment best: ' + JSON.stringify(rows[0]));
  return rows;
}
