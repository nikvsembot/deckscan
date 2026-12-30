// Gear looks for online Cyberpunk (30 Dec 2026): each equipped Gear is a hologram docked on the whole card.
// The pictures hold official art, so they are NOT in this public repo: the owner loads one pack file once
// (Play online → Look), it is kept privately beside the playmat, and people linked to his library can read it.
// Without the pack, or with the switch off, Gear cards peek out behind the Unit as before.
import { html, useState, useEffect } from '../../vendor/ui.mjs';

/** Gear card id (its start) → its layers. Order from back to front is each layer's z in the pack. */
const LOOK = [
  ['mantis-blades', () => ['mantis']], ['sandevistan', () => ['sandy']], ['kiroshi-optics', () => ['kiro']], ['zetatech-faceplate', () => ['face']],
  ['gorilla-arms', k => [k.busy ? 'gor-two' : 'gor-one']],   // one giant hand while nothing hides it, else two hands
  ['mandibular-upgrade', () => ['jaw']], ['monowire', () => ['wire']], ['the-relic', () => ['relic-glitch', 'relic']], ['netwatch-netdriver', () => ['net-code', 'net-key']],
  ['tetratronic-rippler', () => ['tube']], ['zetatech-berserk', () => ['ber-spine', 'ber-core']],
  ['adrenaline-converter', k => (k.calm ? ['adr-rush', 'adr-splash', 'adr'] : ['adr-splash', 'adr'])],
  ['arasaka-emergency-radioport', () => ['rad']], ['deadman-transmitter', () => ['dead']], ['riot-shield', () => ['shield', 'shield-hit']], ['satori', () => ['satori']],
];
const GUNS = [['guts', 'guts'], ['zhuo', 'zhuo'], ['dying-night', 'night'], ['overwatch', 'over']];
const has = (ids, s) => ids.some(id => id.startsWith(s));

/** All layers for the Gear on one card: [{ n: layer name, g: which Gear it belongs to }]. The same Gear twice shows once. */
export function layersFor(ids) {
  const guns = []; for (const id of ids) { const w = GUNS.find(x => id.startsWith(x[0])); if (w && !guns.includes(w[1])) guns.push(w[1]); }
  const k = { busy: guns.length > 0 || has(ids, 'satori') || has(ids, 'zetatech-faceplate'), calm: !has(ids, 'kiroshi') && !has(ids, 'zetatech-faceplate') };
  const out = LOOK.filter(([s]) => has(ids, s)).flatMap(([s, f]) => f(k).map(n => ({ n, g: s })));
  guns.slice(0, 2).forEach((w, i) => out.push({ n: `${w}-${i}`, g: w }));
  return out;
}
/** Does every Gear on this card have a look? (A Gear without one keeps peeking out as a card.) */
export const allKnown = ids => ids.every(id => LOOK.some(([s]) => id.startsWith(s)) || GUNS.some(([s]) => id.startsWith(s)));

// ───────── the pack: { deckscanGear: 1, layers: { name: { z, x, y, w, h, img } } }, places in card units (586 × 818)
let pack = null; const subs = new Set();
const tell = () => subs.forEach(f => f());
const blobUrl = data => { const [h, b] = data.split(','), s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: h.slice(5, h.indexOf(';')) })); };
const NAME = /^[a-z0-9-]{1,30}$/;
export function readPack(text) {
  let d; try { d = JSON.parse(text); } catch { throw new Error("this isn't the gear pictures file"); }
  if (d?.deckscanGear !== 1 || !d.layers || typeof d.layers !== 'object') throw new Error("this isn't the gear pictures file");
  const L = Object.entries(d.layers);
  if (!L.length || L.some(([n, l]) => !NAME.test(n) || !/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(l?.img || '') || ['z', 'x', 'y', 'w', 'h'].some(k => !Number.isFinite(l[k])))) throw new Error('the file is damaged');
  return d;
}
function use(d) {
  const old = pack; pack = Object.fromEntries(Object.entries(d.layers).map(([n, l]) => [n, { ...l, img: null, src: blobUrl(l.img) }])); tell();
  if (old) setTimeout(() => Object.values(old).forEach(l => URL.revokeObjectURL(l.src)), 4000);
}
// a copy on this device, so it is only downloaded once
const idb = (mode, f) => new Promise(res => { try { const r = indexedDB.open('deckscan-gear', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onerror = () => res(null); r.onsuccess = () => { try { const q = f(r.result.transaction('p', mode).objectStore('p')); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); } catch { res(null); } }; } catch { res(null); } });
const keep = x => idb('readwrite', s => s.put(x, 'pack')), kept = () => idb('readonly', s => s.get('pack')), forget = () => idb('readwrite', s => s.delete('pack'));

let looked = false;
/** Get the pictures: the copy on this device first, then a newer one from the first person who has them (you, the rival, linked people). */
export async function loadGear(api, uids = []) {
  if (looked || !api?.getGear) return; looked = true;
  const own = await kept(); if (own && !pack) try { use(readPack(own.text)); } catch { /* fetched again below */ }
  for (const u of [...new Set(api.gearUids?.() || [api.uid(), ...uids, ...(api.people?.() || []).map(p => p.uid)])].filter(Boolean)) {
    const r = await api.getGear(u, own?.from === u ? own.at : 0).catch(() => null);
    if (r?.same) return;
    if (r?.text) try { const d = readPack(r.text); use(d); await keep({ from: u, at: r.at, text: r.text }); return; } catch { /* try the next person */ }
  }
  if (!pack) looked = false;   // nobody has it yet: look again next time
}
export async function saveGear(api, file) {
  const text = await file.text(), d = readPack(text), at = Date.now();
  await api.setGear(text, at); await keep({ from: api.uid(), at, text }); looked = true; use(d);
}
export async function dropGear(api) { await api.removeGear(); await forget(); pack = null; looked = false; tell(); }
export function useGear() { const [, t] = useState(0); useEffect(() => { const f = () => t(n => n + 1); subs.add(f); return () => subs.delete(f); }, []); return pack; }

// ───────── on the card
const TINT = ['#9eedff', '#42c2ff', '#2999ff', '#1ab8db', '#24e08c', '#38f23d'];
const pct = (v, of) => (v / of) * 100 + '%';
export function GearLooks({ ids, pack: p, Pic, id }) {
  const L = layersFor(ids).filter(l => p[l.n]).sort((a, b) => p[a.n].z - p[b.n].z);
  return html`<div class="ol-looks" aria-hidden="true">
    ${has(ids, 'sandevistan') && html`<div class="gk gk-trail" data-g="sandevistan" key="trail">${TINT.map((c, i) => html`<div class="gk-ghost" key=${c} style=${{ '--i': 6 - i, '--t': TINT[5 - i] }}><${Pic} id=${id} /></div>`)}</div>`}
    ${L.map(({ n, g }) => { const l = p[n]; return html`<div class=${'gk gk-' + n} key=${n} data-g=${g} style=${{ left: pct(l.x, 586), top: pct(l.y, 818), width: pct(l.w, 586), height: pct(l.h, 818) }}><img src=${l.src} alt="" draggable=${false} /></div>`; })}
  </div>`;
}

// ───────── the hologram loses its signal for a moment: the picture tears into strips, splits its colours and flickers
const rnd = (a, b) => a + Math.random() * (b - a), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function distort(el, k = 1) {
  if (el.dataset.gl || !el.animate) return; const kids = [...el.children]; if (!kids.length) return;
  el.dataset.gl = '1'; const ms = rnd(300, 620), W = el.offsetWidth || 60, amp = Math.max(3, Math.min(W * .13, 16)) * k, box = document.createElement('div'); box.className = 'gk-tear';
  const copy = cls => { const d = document.createElement('div'); d.className = cls; kids.forEach(c => d.appendChild(c.cloneNode(true))); box.appendChild(d); return d; };
  // strips of uneven height, only some of them jump
  let y = 0; while (y < 100) {
    const h = Math.min(100 - y, rnd(5, 24)), s = copy('st'), jump = Math.random() < .6; s.style.clipPath = `inset(${y}% -30% ${Math.max(0, 100 - y - h - .3)}% -30%)`;
    if (jump) { const a = rnd(-1, 1) * amp, b = rnd(-1, 1) * amp; s.animate([{ transform: 'none' }, { transform: `translateX(${a}px)`, offset: .12 }, { transform: `translateX(${b}px) skewX(${rnd(-14, 14)}deg)`, offset: .4 }, { transform: `translateX(${-a * .5}px)`, offset: .62 }, { transform: 'none', offset: .8 }, { transform: 'none' }], { duration: ms, easing: 'steps(5, jump-none)' }); }
    y += h;
  }
  for (const [cls, d] of [['ca', -1], ['cb', 1]]) { const c = copy(cls), x = d * amp * .45; c.animate([{ opacity: 0 }, { opacity: .5, transform: `translateX(${x}px)`, offset: .1 }, { opacity: .3, transform: `translateX(${-x * .4}px)`, offset: .45 }, { opacity: .45, transform: `translateX(${x * .8}px)`, offset: .6 }, { opacity: 0, transform: 'none' }], { duration: ms, easing: 'steps(6, jump-none)' }); }
  box.animate([{ opacity: 1 }, { opacity: .45, offset: .18 }, { opacity: 1, offset: .26 }, { opacity: .7, offset: .55 }, { opacity: 1, offset: .62 }, { opacity: 1 }], { duration: ms, easing: 'steps(4, jump-none)' });
  el.appendChild(box); setTimeout(() => { box.remove(); delete el.dataset.gl; }, ms);
}
/** Every few seconds one Gear on the table distorts; which one and when is random. */
export function useDistort(rootRef, on) {
  useEffect(() => {
    if (!on || calm()) return; let t;
    const step = () => {
      const all = document.hidden ? [] : [...(rootRef.current?.querySelectorAll('.ol-looks .gk') || [])], groups = new Map();
      for (const e of all) { const s = e.closest('.ol-slot'), k = s?.dataset.k + e.dataset.g; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
      const L = [...groups.values()]; if (L.length) { const a = L[Math.floor(Math.random() * L.length)]; a.forEach(e => distort(e)); if (Math.random() < .3) setTimeout(() => a.forEach(e => e.isConnected && distort(e, .6)), rnd(700, 900)); }
      t = setTimeout(step, rnd(2200, 5200) / Math.max(1, Math.min(3, L.length / 2)));
    };
    t = setTimeout(step, 1500); return () => clearTimeout(t);
  }, [on]);
}
/** A Unit does something: the mandibles snap shut and the shield sparks on a block, the rest of its Gear flickers. */
export function gearAct(root, uid, what) {
  if (!root || calm()) return; const s = root.querySelector(`.ol-slot[data-k="${CSS.escape(String(uid))}"]`); if (!s) return;
  const q = c => s.querySelector('.ol-looks ' + c);
  if (what === 'block') {
    q('.gk-jaw')?.animate([{ transform: 'none' }, { transform: 'scale(1.1, .96)', offset: .25 }, { transform: 'scale(.62, 1.06)', offset: .42, easing: 'ease-out' }, { transform: 'scale(.72, 1)', offset: .6 }, { transform: 'none' }], { duration: 900, easing: 'ease-in' });
    q('.gk-shield-hit')?.animate([{ transform: 'scale(.6)', filter: 'brightness(3)' }, { transform: 'scale(1.35)', filter: 'brightness(2.2)', offset: .3 }, { transform: 'none', filter: 'none' }], { duration: 700 });
    q('.gk-shield')?.animate([{ filter: 'brightness(2.4)' }, { filter: 'none' }], { duration: 600 });
  } else s.querySelectorAll('.ol-looks .gk').forEach(e => distort(e, 1.2));
}
