// Themes: a colour palette per game (switches automatically with Cyberpunk ⇄ Magic) and playmat images
// as backgrounds. Playmat images are kept on this device (IndexedDB) and, when signed in, in your own
// account (Firestore users/{uid}/mats) — never in the app's public files.

const BASE = { bg: '#0a0b0f', panel: '#14161c', panel2: '#1b1e26', line: '#282c37', text: '#eceef3', muted: '#8b91a1', acc: '#f6e51c', acc2: '#2de2e6' };

/** Colour themes. Cyberpunk: the game's four colours; Magic: gold + the five mana colours. */
export const PALETTES = {
  cyberpunk: [
    { id: 'night-city', name: 'Night City', note: 'Default · Yellow', ...BASE },
    { id: 'cp-red', name: 'Red', note: 'Body', acc: '#ff4655', acc2: '#ffb347', bg: '#0d0708', panel: '#1a1012', panel2: '#22151a', line: '#3a2228' },
    { id: 'cp-blue', name: 'Blue', note: 'Intelligence', acc: '#4d9bff', acc2: '#b18cff', bg: '#070a12', panel: '#0f1522', panel2: '#151d2d', line: '#24304a' },
    { id: 'cp-green', name: 'Green', note: 'Reflexes', acc: '#2fd27a', acc2: '#7fe0ff', bg: '#060c09', panel: '#0e1813', panel2: '#14201a', line: '#203528' },
    { id: 'cp-yellow', name: 'Yellow', note: 'Technical Ability', acc: '#ffc53d', acc2: '#ff7a45', bg: '#0d0b06', panel: '#19160d', panel2: '#211d12', line: '#3a3320' },
  ],
  mtg: [
    { id: 'mtg-gold', name: 'Magic', note: 'Default · Gold', acc: '#d9b45a', acc2: '#8fb8ff', bg: '#0e0c12', panel: '#18151d', panel2: '#201c27', line: '#332c3d', text: '#f1ece2', muted: '#9e94a8' },
    { id: 'mtg-w', name: 'White', note: 'Plains', acc: '#efe6c8', acc2: '#d9b45a', bg: '#100f0c', panel: '#1b1914', panel2: '#23201a', line: '#3a3528', text: '#f4efe2', muted: '#a49d8c' },
    { id: 'mtg-u', name: 'Blue', note: 'Island', acc: '#4d9bff', acc2: '#7fe0ff', bg: '#070a12', panel: '#0f1522', panel2: '#151d2d', line: '#24304a' },
    { id: 'mtg-b', name: 'Black', note: 'Swamp', acc: '#b490ca', acc2: '#8fd16a', bg: '#0b090d', panel: '#161219', panel2: '#1d1822', line: '#322938' },
    { id: 'mtg-r', name: 'Red', note: 'Mountain', acc: '#ff5a3c', acc2: '#ffc53d', bg: '#0e0807', panel: '#1a110f', panel2: '#221614', line: '#3b2521' },
    { id: 'mtg-g', name: 'Green', note: 'Forest', acc: '#2fd27a', acc2: '#d9b45a', bg: '#060c09', panel: '#0e1813', panel2: '#14201a', line: '#203528' },
  ],
};
export const DEFAULT_THEME = { cyberpunk: 'night-city', mtg: 'mtg-gold' };

// Hand-picked colours for the playmats the user already has (matched by name); other mats get colours read from the image.
const norm = s => String(s || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[’'`]/g, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
const KNOWN_MATS = [
  [/^2077 interface/, { name: '2077 Interface', kind: 'template', acc: '#ea514c', acc2: '#5ef2ff', bg: '#0b0b12', panel: '#16121a', panel2: '#1e1822', line: '#3a2630' }],
  [/^arasaka sovereign grid/, { name: 'Arasaka Sovereign Grid', kind: 'template', acc: '#ff2a33', acc2: '#f2f3f7', bg: '#0d0405', panel: '#180b0d', panel2: '#211013', line: '#3d1a1f' }],
  [/^militech warzone protocol/, { name: 'Militech Warzone Protocol', kind: 'template', acc: '#feef15', acc2: '#f2f3f7', bg: '#050505', panel: '#121210', panel2: '#1a1a16', line: '#33321c' }],
  [/^rebeccas chaos/, { name: "Rebecca's Chaos", kind: 'template', acc: '#f18aa9', acc2: '#35b7b7', bg: '#100c16', panel: '#1a1422', panel2: '#221a2c', line: '#3a2c4a' }],
  [/^(my mat|playmat my side)/, { name: 'My mat — Arasaka Relic', kind: 'made', acc: '#ff3b47', acc2: '#4fe3f0', bg: '#0d0405', panel: '#180b0d', panel2: '#211013', line: '#3d1a1f' }],
  [/^(friend mat|playmat friend)/, { name: 'Friend mat — Rebecca Neon', kind: 'made', acc: '#ff4f93', acc2: '#25cdb7', bg: '#120f13', panel: '#1c161d', panel2: '#241c26', line: '#3d2b3f' }],
  [/^(2 player mat|playmat 2player)/, { name: '2-player mat', kind: 'made', acc: '#ff4f93', acc2: '#4fe3f0', bg: '#120608', panel: '#1c0e12', panel2: '#241318', line: '#3e1f27' }],
];
const known = name => { const n = norm(name).replace(/ playmat kabuki craft shack$/, ''); const k = KNOWN_MATS.find(([re]) => re.test(n)); return k ? k[1] : null; };

// ---------------------------------------------------------------- applying a theme
const hexRgb = h => { const m = h.replace('#', ''); const v = parseInt(m.length === 3 ? m.replace(/./g, c => c + c) : m, 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
const rgba = (h, a) => `rgba(${hexRgb(h).join(',')},${a})`;
const lum = h => { const [r, g, b] = hexRgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export function resolveTheme(game, settings, matList) {
  const sel = settings?.theme?.[game] || DEFAULT_THEME[game] || DEFAULT_THEME.cyberpunk;
  if (sel.startsWith('mat:')) {
    const m = matList.find(x => x.id === sel.slice(4));
    if (m) return { ...BASE, ...m.palette, mat: m };
  }
  const list = PALETTES[game] || PALETTES.cyberpunk;
  return { ...BASE, ...(list.find(p => p.id === sel) || list[0]) };
}

let matEl = null;
export function applyTheme(t, dim = 0.72) {
  const root = document.documentElement, st = root.style;
  const withMat = !!t.mat;
  const vars = { ...t, panel: withMat ? rgba(t.panel, 0.84) : t.panel, panel2: withMat ? rgba(t.panel2, 0.9) : t.panel2 };
  for (const k of ['bg', 'panel', 'panel2', 'line', 'text', 'muted', 'acc', 'acc2']) st.setProperty('--' + k, vars[k]);
  st.setProperty('--acc-ink', lum(t.acc) > 0.35 ? '#111' : '#fff');
  st.setProperty('--mat-dim', String(dim));
  root.classList.toggle('has-mat', withMat);
  if (!matEl) { matEl = document.createElement('div'); matEl.id = 'mat-bg'; matEl.setAttribute('aria-hidden', 'true'); document.body.prepend(matEl); }
  matEl.style.backgroundImage = withMat ? `url("${t.mat.img}")` : '';
  matEl.classList.toggle('rot', withMat && t.mat.w > t.mat.h); // landscape mats turn sideways on a portrait phone
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.bg);
}

// ---------------------------------------------------------------- playmat images
const DB_NAME = 'deckscan-mats', STORE = 'mats';
let dbp = null;
const idb = () => (dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open(DB_NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
}));
const run = async (mode, fn) => {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), req = fn(t.objectStore(STORE));
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
  });
};

/** The playmats on this device (+ synced from the account). Each: {id, name, kind, img, thumb, w, h, palette, created, synced}. */
export const mats = {
  list: [],
  remote: null, // set by sync.js when signed in: { push(mat), remove(id) }
  listeners: new Set(),
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { this.list = [...this.list].sort((a, b) => (a.created || 0) - (b.created || 0)); for (const fn of this.listeners) fn(this.list); },
  async load() { try { this.list = (await run('readonly', s => s.getAll())) || []; } catch { this.list = []; } this.emit(); },
  async put(m) {
    const mat = { ...m, synced: !!this.remote || !!m.synced };
    this.list = [...this.list.filter(x => x.id !== mat.id), mat];
    this.emit();
    try { await run('readwrite', s => s.put(mat)); } catch { /* private mode: kept in memory only */ }
    if (this.remote) this.remote.push(mat);
    return mat;
  },
  async remove(id) {
    this.list = this.list.filter(x => x.id !== id);
    this.emit();
    try { await run('readwrite', s => s.delete(id)); } catch {}
    if (this.remote) this.remote.remove(id);
  },
  /** From the account: account copies win; local mats never synced are uploaded; synced ones missing there were deleted elsewhere. */
  async fromRemote(remoteList) {
    const byId = new Map(remoteList.map(m => [m.id, { ...m, synced: true }]));
    const upload = this.list.filter(m => !byId.has(m.id) && !m.synced);
    for (const m of upload) byId.set(m.id, { ...m, synced: true });
    this.list = [...byId.values()];
    this.emit();
    try { await run('readwrite', s => { s.clear(); for (const m of this.list) s.put(m); }); } catch {}
    for (const m of upload) this.remote?.push(m);
  },
  rename(id, name) { const m = this.list.find(x => x.id === id); if (m) this.put({ ...m, name }); },
};

const loadImage = file => new Promise((res, rej) => {
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => { URL.revokeObjectURL(url); res(im); };
  im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Not an image')); };
  im.src = url;
});
function toJpeg(im, max, q) {
  const s = Math.min(1, max / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height));
  const c = document.createElement('canvas');
  c.width = Math.round((im.naturalWidth || im.width) * s); c.height = Math.round((im.naturalHeight || im.height) * s);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return { url: c.toDataURL('image/jpeg', q), canvas: c };
}
/** Accent colours read from the image: the two most common bright, saturated hues + the average dark tone. */
function palette(canvas) {
  const w = 96, h = Math.max(1, Math.round(96 * canvas.height / canvas.width)), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, buckets = new Map(), darks = [];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
    if (l < 0.25) darks.push([r, g, b]);
    if (s < 0.45 || l < 0.35 || l > 0.82) continue;
    let hh = mx === r ? (g - b) / (mx - mn) : mx === g ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn);
    const k = Math.round(((hh * 60 + 360) % 360) / 20) % 18;
    const e = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += r; e.g += g; e.b += b; buckets.set(k, e);
  }
  const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const top = [...buckets.values()].sort((a, b) => b.n - a.n).map(e => hex(e.r / e.n, e.g / e.n, e.b / e.n));
  const avg = darks.length ? [0, 1, 2].map(i => darks.reduce((a, p) => a + p[i], 0) / darks.length) : [10, 11, 15];
  const bg = hex(...avg.map(v => Math.min(v, 22)));
  const mix = (a, t) => hex(...hexRgb(bg).map((v, i) => v + (hexRgb(a)[i] - v) * t));
  const acc = top[0] || BASE.acc, acc2 = top[1] || BASE.acc2;
  return { acc, acc2, bg, panel: mix(acc, 0.07), panel2: mix(acc, 0.1), line: mix(acc, 0.2) };
}

/** Turns a picked image file into a mat (resized so it syncs: ≤1600 px, JPEG). */
export async function fileToMat(file) {
  const im = await loadImage(file);
  let q = 0.8, big = toJpeg(im, 1600, q);
  while (big.url.length > 900000 && q > 0.45) { q -= 0.1; big = toJpeg(im, 1600, q); }
  const thumb = toJpeg(im, 320, 0.72).url;
  const k = known(file.name);
  const name = k?.name || file.name.replace(/\.[a-z0-9]+$/i, '').replace(/-playmat-kabuki-craft-shack$/i, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const { name: _n, kind, ...pal } = k || {};
  return {
    id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name, kind: kind || 'own', img: big.url, thumb, w: big.canvas.width, h: big.canvas.height,
    palette: k ? pal : palette(big.canvas), created: Date.now(),
  };
}
