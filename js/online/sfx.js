// Sounds and vibration for "Play online" (20 Dec 2026). Everything is synthesised with Web Audio — no sound files.
// On by default; the game menu switches it (localStorage deckscan.online.sound).

const KEY = 'deckscan.online';
export const soundOn = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}').sound !== false; } catch { return true; } };
export function setSound(on) { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); s.sound = !!on; localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

let ctx = null, master = null, noiseBuf = null;
function ac() {
  if (!ctx) {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return null;
    ctx = new C(); master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// phones only allow sound after a tap: wake the audio on the first one
if (typeof addEventListener === 'function') addEventListener('pointerdown', () => { if (soundOn()) ac(); }, { passive: true });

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
