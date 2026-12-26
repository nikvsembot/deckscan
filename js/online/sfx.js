// Sounds, music and vibration for "Play online" (20 Dec 2026) and the Game tab. Everything is synthesised with Web Audio — no sound files.
// On by default; the game menu switches it (localStorage deckscan.online.sound).

const KEY = 'deckscan.online';
// The Game tab (real cards) uses the same sounds and music with its own on/off switches (25 Dec 2026): audioFor('game')
// while it's open; its settings are gameSound / gameMusic.
let scope = '';
const scoped = k => (scope ? scope + k[0].toUpperCase() + k.slice(1) : k);
const flag = (k, def = true) => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}')[scoped(k)]; return v == null ? def : v; } catch { return def; } };
const setFlag = (k, v) => { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); s[scoped(k)] = v; localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
export const audioFor = s => { scope = s === 'game' ? 'game' : ''; };
export const soundOn = () => flag('sound') !== false;
export const setSound = on => setFlag('sound', !!on);

let ctx = null, master = null, noiseBuf = null, ducked = false;
function ac() {
  if (!ctx) {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return null;
    ctx = new C(); master = ctx.createGain(); master.gain.value = ducked ? 0.03 : 0.7; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// phones only allow sound after a tap: wake the audio on the first one
if (typeof addEventListener === 'function') addEventListener('pointerdown', () => { if (soundOn()) ac(); }, { passive: true });

// while the 🎤 listens, everything goes nearly silent so the phone hears you and not its own music
if (typeof addEventListener === 'function') addEventListener('deckscan:listening', e => {
  ducked = !!e.detail; if (!ctx) return;
  try { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(ducked ? 0.03 : 0.7, ctx.currentTime, 0.05); } catch {}
});

function tone({ f = 440, f2, t = 0.12, type = 'sine', v = 0.15, at = 0 }) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + t);
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, s + t);
  o.connect(g).connect(master); o.start(s); o.stop(s + t + 0.03);
}
function noise({ t = 0.15, v = 0.15, at = 0, f = 2000, q = 0.8 }) {
  const a = ac(); if (!a) return;
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(), s = a.currentTime + at;
  src.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + t);
  src.connect(bp).connect(g).connect(master); src.start(s, Math.random() * 0.5); src.stop(s + t + 0.03);
}

const SFX = {
  play: () => { noise({ t: 0.16, v: 0.12, f: 3000 }); tone({ f: 260, f2: 620, t: 0.16, type: 'triangle', v: 0.1 }); tone({ f: 520, t: 0.18, v: 0.06, at: 0.1 }); },
  draw: () => noise({ t: 0.07, v: 0.05, f: 4200 }),
  attack: () => { tone({ f: 240, f2: 80, t: 0.28, type: 'sawtooth', v: 0.1 }); noise({ t: 0.22, v: 0.14, f: 900 }); },
  block: () => { tone({ f: 180, t: 0.12, type: 'square', v: 0.08 }); noise({ t: 0.1, v: 0.12, f: 1500, at: 0.02 }); },
  fight: () => { noise({ t: 0.12, v: 0.16, f: 700 }); noise({ t: 0.14, v: 0.16, f: 500, at: 0.16 }); tone({ f: 120, f2: 60, t: 0.3, type: 'square', v: 0.08, at: 0.14 }); },
  defeat: () => { noise({ t: 0.45, v: 0.22, f: 500, q: 0.5 }); tone({ f: 150, f2: 35, t: 0.45, type: 'square', v: 0.08 }); },
  dice: () => { for (let i = 0; i < 6; i++) noise({ t: 0.035, v: 0.1, f: 2500 + Math.random() * 1500, at: i * 0.055 + Math.random() * 0.02 }); },
  steal: () => { tone({ f: 988, t: 0.08, type: 'square', v: 0.06 }); tone({ f: 1319, t: 0.22, type: 'square', v: 0.06, at: 0.08 }); },
  sell: () => { tone({ f: 1568, t: 0.07, type: 'triangle', v: 0.07 }); tone({ f: 2093, t: 0.15, type: 'triangle', v: 0.07, at: 0.06 }); },
  reveal: () => [523, 659, 784, 1047].forEach((f, i) => tone({ f, t: 0.28, type: 'triangle', v: 0.06, at: i * 0.06 })),
  ability: () => { tone({ f: 660, f2: 1320, t: 0.22, type: 'sine', v: 0.08 }); noise({ t: 0.2, v: 0.05, f: 6000 }); },
  turn: () => [392, 523, 659, 784].forEach((f, i) => tone({ f, t: 0.32, type: 'triangle', v: 0.1, at: i * 0.09 })),
  up: () => { tone({ f: 523, t: 0.09, type: 'triangle', v: 0.1 }); tone({ f: 784, t: 0.16, type: 'triangle', v: 0.1, at: 0.08 }); },
  down: () => { tone({ f: 523, t: 0.09, type: 'triangle', v: 0.1 }); tone({ f: 349, t: 0.18, type: 'triangle', v: 0.1, at: 0.08 }); },
  swap: () => { noise({ t: 0.1, v: 0.08, f: 1800 }); tone({ f: 660, f2: 440, t: 0.14, type: 'triangle', v: 0.08 }); tone({ f: 440, f2: 660, t: 0.14, type: 'triangle', v: 0.08, at: 0.13 }); },
  undo: () => { noise({ t: 0.09, v: 0.06, f: 2600 }); tone({ f: 500, f2: 300, t: 0.12, type: 'sine', v: 0.08 }); },
  overtime: () => { for (let i = 0; i < 3; i++) { tone({ f: 440, t: 0.16, type: 'square', v: 0.07, at: i * 0.36 }); tone({ f: 587, t: 0.16, type: 'square', v: 0.07, at: i * 0.36 + 0.18 }); } },
  // Magic (life counter): bells, drums and plucked strings instead of electronics
  tap: () => tone({ f: 620, t: 0.05, type: 'triangle', v: 0.05 }),
  ready: () => { tone({ f: 523, t: 0.35, type: 'sine', v: 0.07 }); tone({ f: 784, t: 0.4, type: 'sine', v: 0.06, at: 0.09 }); },
  mturn: () => { for (const [f, v, t] of [[196, 0.12, 1.6], [392, 0.07, 1.3], [587, 0.04, 1], [784, 0.03, 0.8]]) tone({ f, t, type: 'sine', v }); },
  hurt: () => { tone({ f: 130, f2: 55, t: 0.2, type: 'sine', v: 0.22 }); noise({ t: 0.08, v: 0.1, f: 500 }); },
  hit: () => { tone({ f: 110, f2: 40, t: 0.4, type: 'sine', v: 0.3 }); noise({ t: 0.16, v: 0.16, f: 420 }); },
  heal: () => [659, 880, 1109].forEach((f, i) => tone({ f, t: 0.35, type: 'sine', v: 0.07, at: i * 0.06 })),
  sword: () => { noise({ t: 0.12, v: 0.1, f: 5200 }); for (const f of [2093, 3130, 4210]) tone({ f, t: 0.3, type: 'triangle', v: 0.025, at: 0.03 }); tone({ f: 120, f2: 60, t: 0.18, type: 'sine', v: 0.2, at: 0.03 }); },
  poison: () => { tone({ f: 330, f2: 180, t: 0.16, type: 'sine', v: 0.12 }); tone({ f: 260, f2: 420, t: 0.12, type: 'sine', v: 0.08, at: 0.14 }); },
  spell: () => [523, 784, 988, 1175].forEach((f, i) => tone({ f, t: 0.5, type: 'sine', v: 0.05, at: i * 0.05 })),
  coin: () => { tone({ f: 1760, t: 0.08, type: 'triangle', v: 0.05 }); tone({ f: 2349, t: 0.2, type: 'triangle', v: 0.05, at: 0.06 }); },
  crown: () => [392, 392, 523, 659].forEach((f, i) => { tone({ f, t: i === 3 ? 0.6 : 0.16, type: 'triangle', v: 0.1, at: [0, 0.14, 0.28, 0.42][i] }); tone({ f: f / 2, t: 0.2, type: 'triangle', v: 0.05, at: [0, 0.14, 0.28, 0.42][i] }); }),
  out: () => { [220, 208, 165].forEach((f, i) => tone({ f, t: 0.7, type: 'triangle', v: 0.1, at: i * 0.22 })); tone({ f: 82, t: 1.4, type: 'sine', v: 0.18, at: 0.44 }); },
  mwin: () => [392, 523, 659, 784, 1047].forEach((f, i) => { tone({ f, t: 0.7, type: 'triangle', v: 0.09, at: i * 0.13 }); tone({ f: f / 2, t: 0.8, type: 'sine', v: 0.07, at: i * 0.13 }); }),
  tick: () => tone({ f: 1400, t: 0.035, type: 'square', v: 0.035 }),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, t: 0.4, type: 'triangle', v: 0.1, at: i * 0.11 })),
  lose: () => [440, 392, 330, 262].forEach((f, i) => tone({ f, t: 0.42, type: 'sine', v: 0.1, at: i * 0.16 })),
};
const lastAt = {};
export function sfx(name) {
  if (!soundOn() || !SFX[name]) return;
  const now = Date.now(); if (now - (lastAt[name] || 0) < 90) return; lastAt[name] = now;   // a burst (6 draws) is one sound
  try { SFX[name](); } catch {}
}
export function buzz(pattern) { if (soundOn() && navigator.vibrate) try { navigator.vibrate(pattern); } catch {} }

// ───────── announcer (the phone's own text-to-speech voice) ─────────
export const voiceOn = () => flag('voice'); export const setVoice = v => setFlag('voice', !!v);
export const musicOn = () => flag('music'); export const setMusic = v => setFlag('music', !!v);
let lastSay = 0, voices = [];
// Phones load their voices a moment after start (Chrome on Android fires voiceschanged); keep the list fresh.
const loadVoices = () => { try { voices = globalThis.speechSynthesis?.getVoices() || []; } catch {} };
if (globalThis.speechSynthesis) { loadVoices(); globalThis.speechSynthesis.addEventListener?.('voiceschanged', loadVoices); }
/** Always English, whatever language the phone is set to (21 Dec 2026: Karolina's Polish phone read the lines in a
 *  Polish voice — with no voice chosen, Android uses the phone's own language). */
export function say(text, { urgent } = {}) {
  const ss = globalThis.speechSynthesis; if (!ss || !soundOn() || !voiceOn()) return;
  const now = Date.now(); if (!urgent && now - lastSay < 1200) return; lastSay = now;
  try {
    if (urgent) ss.cancel();
    if (!voices.length) loadVoices();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';   // even if no English voice object is found, ask the engine for English
    const en = voices.filter(v => /^en[-_]/i.test(v.lang));
    u.voice = en.find(v => /^en[-_]US/i.test(v.lang) && /google|male/i.test(v.name)) || en.find(v => /^en[-_](US|GB)/i.test(v.lang)) || en[0] || null;
    if (u.voice) u.lang = u.voice.lang;
    u.rate = 1.05; u.pitch = 0.8; u.volume = 1; ss.speak(u);
  } catch {}
}

// ───────── background music: a generated synthwave loop, a different feel per table ─────────
const SONGS = {
  // Magic: a slow harp tune over strings and a soft drum, own composition
  fantasy: { bpm: 76, root: 50, prog: [[0, 3, 7], [-2, 2, 5], [3, 7, 10], [-2, 2, 5], [0, 3, 7], [5, 9, 12], [-4, 0, 3], [-2, 2, 5]],
    tune: [4, null, 3, 2, 1, null, null, 3, 4, null, 6, 4, 3, null, null, null, 7, null, 6, 4, 5, null, 3, null, 2, null, 4, 2, 1, null, null, null] },
  neon: { bpm: 100, root: 57, prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] },          // Am F C G
  arasaka: { bpm: 84, root: 50, prog: [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-5, -1, 2]] },        // Dm Bb Gm A
  rain: { bpm: 76, root: 52, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -3, 0, 3], [-2, 2, 5, 9]] },
  badlands: { bpm: 92, root: 52, prog: [[0, 4, 7], [-2, 2, 5], [-4, 0, 3], [-2, 2, 5]] },
  matrix: { bpm: 112, root: 55, prog: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 1, 5]] },
};
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
let mus = null;
export function startMusic(theme = 'neon') {
  if (!soundOn() || !musicOn()) return stopMusic();
  const a = ac(); if (!a) return;
  if (mus && mus.theme === theme) return;
  stopMusic();
  const song = SONGS[theme] || SONGS.neon, out = a.createGain(), lp = a.createBiquadFilter();
  out.gain.value = 0.0001; out.gain.exponentialRampToValueAtTime(0.22, a.currentTime + 2);
  lp.type = 'lowpass'; lp.frequency.value = 5200; out.connect(lp).connect(master);
  const step = 60 / song.bpm / 4;
  const note = (f, t, len, type, v, cut) => {
    const o = a.createOscillator(), g = a.createGain(), fl = a.createBiquadFilter();
    o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(fl).connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
  };
  const hat = (t, v) => { if (!noiseBuf) return; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + 0.06); };
  const kick = t => { const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.18); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g).connect(out); o.start(t); o.stop(t + 0.25); };
  noise({ t: 0.01, v: 0.0001 });   // makes the noise buffer
  // fantasy: a plucked string (harp / lute) — bright at the start, dark as it rings out
  const pluck = (f, t, v, len = 1.8) => { for (const [k, u, l] of [[1, 1, 1], [2, 0.35, 0.5], [3, 0.14, 0.3]]) {
    const o = a.createOscillator(), g = a.createGain(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = f * k;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * u, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len * l);
    o.connect(g).connect(out); o.start(t); o.stop(t + len * l + 0.05); } };
  const swell = (f, t, len, v) => { const o = a.createOscillator(), g = a.createGain(), fl = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 700;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + len * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + len); o.connect(fl).connect(g).connect(out); o.start(t); o.stop(t + len + 0.05); };
  const fantasy = (bar, s16, t) => {
    const ch = song.prog[bar % song.prog.length], r = song.root, scale = [0, 2, 3, 5, 7, 9, 10], play = Math.floor(bar / 4) % 3;   // dorian; the tune rests every third time round
    if (s16 === 0) { for (const iv of ch) swell(hz(r + iv), t, step * 17, 0.028); swell(hz(r + ch[0] - 12), t, step * 17, 0.05); }
    if (s16 % 2 === 0) pluck(hz(r + 12 + ch[[0, 1, 2, 1, 2, 1, 0, 2][s16 / 2]] + (s16 === 8 ? 12 : 0)), t, s16 === 0 ? 0.12 : 0.07);
    if (play < 2) { const m = song.tune[(bar % 8) * 4 + s16 / 4]; if (s16 % 4 === 0 && m != null) pluck(hz(r + 24 + scale[m % 7] + 12 * Math.floor(m / 7)), t, 0.11, 2.4); }
    if (play && (s16 === 0 || s16 === 10)) { const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(85, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.25); g.gain.setValueAtTime(s16 ? 0.16 : 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g).connect(out); o.start(t); o.stop(t + 0.45); }
  };
  let n = 0, next = a.currentTime + 0.1;
  const tickFn = () => {
    if (document.hidden) { next = a.currentTime + 0.1; return; }
    while (next < a.currentTime + 0.25) {
      if (song.tune) { fantasy(Math.floor(n / 16), n % 16, next); next += step; n++; continue; }
      const bar = Math.floor(n / 16) % song.prog.length, s16 = n % 16, ch = song.prog[bar], r = song.root;
      if (s16 % 2 === 0) note(hz(r - 12 + ch[0]), next, step * 1.8, 'sawtooth', 0.11, 420);                         // bass, 8ths
      note(hz(r + 12 + ch[s16 % ch.length] + (s16 >= 8 ? 12 : 0)), next, step * 0.9, 'square', 0.025, 2600);        // arpeggio
      if (s16 === 0) for (const iv of ch) { note(hz(r + iv), next, step * 15, 'sawtooth', 0.018, 1400); note(hz(r + iv) * 1.004, next, step * 15, 'triangle', 0.02, 1800); }   // pad
      if (s16 % 4 === 0 && theme !== 'rain') kick(next);
      if (s16 % 4 === 2) hat(next, theme === 'rain' ? 0.02 : 0.05);
      next += step; n++;
    }
  };
  const timer = setInterval(tickFn, 60); tickFn();
  mus = { theme, out, timer };
}
export function stopMusic() {
  if (!mus) return;
  const m = mus; mus = null; clearInterval(m.timer);
  try { m.out.gain.cancelScheduledValues(ctx.currentTime); m.out.gain.setValueAtTime(m.out.gain.value, ctx.currentTime); m.out.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6); setTimeout(() => m.out.disconnect(), 800); } catch {}
}

// ───────── big-play effects: sparks, rings, confetti, screen shake ─────────
let layer = null;
const fxLayer = () => { if (!layer || !layer.isConnected) { layer = document.createElement('div'); layer.className = 'ol-particles'; document.body.appendChild(layer); } return layer; };
export function burst(x, y, { n = 18, colors = ['#ffe14d', '#ff8a1f', '#fff'], spread = 90, size = 6, life = 700, gravity = 60 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const L = fxLayer();
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'), ang = Math.random() * Math.PI * 2, d = spread * (0.4 + Math.random() * 0.8), s = size * (0.5 + Math.random());
    p.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${colors[i % colors.length]};box-shadow:0 0 ${s * 2}px ${colors[i % colors.length]}`;
    L.appendChild(p);
    p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d + gravity}px)) scale(.2)`, opacity: 0 }],
      { duration: life * (0.7 + Math.random() * 0.6), easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => p.remove();
    setTimeout(() => p.remove(), life * 1.5);
  }
}
export function ring(x, y, color = '#19e3ff') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = document.createElement('b'); r.className = 'ol-ring'; r.style.cssText = `left:${x}px;top:${y}px;border-color:${color};box-shadow:0 0 18px ${color}`;
  fxLayer().appendChild(r); r.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(2.4)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => r.remove();
  setTimeout(() => r.remove(), 1000);
}
export function confetti(colors = ['#19e3ff', '#ff2e88', '#ffe14d', '#39ff88', '#b07cff']) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const L = fxLayer(), W = innerWidth;
  for (let i = 0; i < 90; i++) {
    const p = document.createElement('i'), x = Math.random() * W, c = colors[i % colors.length], w = 5 + Math.random() * 6;
    p.style.cssText = `left:${x}px;top:-12px;width:${w}px;height:${w * 1.6}px;background:${c};border-radius:1px`;
    L.appendChild(p);
    p.animate([{ transform: `translate(0,0) rotate(0)` }, { transform: `translate(${(Math.random() - 0.5) * 160}px, ${innerHeight + 40}px) rotate(${Math.random() * 900}deg)` }],
      { duration: 1800 + Math.random() * 1800, delay: Math.random() * 600, easing: 'cubic-bezier(.3,.1,.6,1)' }).onfinish = () => p.remove();
    setTimeout(() => p.remove(), 4500);
  }
}
export function flash(color = 'rgba(255,255,255,.55)') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const f = document.createElement('div'); f.className = 'ol-flash'; f.style.background = color; fxLayer().appendChild(f);
  f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' }).onfinish = () => f.remove();
  setTimeout(() => f.remove(), 800);
}
export function shake(el, px = 6) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate([0, 1, 2, 3, 4, 5].map(i => ({ transform: i === 5 ? 'none' : `translate(${(Math.random() - 0.5) * 2 * px}px, ${(Math.random() - 0.5) * 2 * px}px)` })), { duration: 380, easing: 'linear' });
}
