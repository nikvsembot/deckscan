// Voice input (English), with the speech recognition built into Chrome (free; on Android Chrome sends the audio to
// Google's speech service, so it needs internet). Used by the Magic life counter ("Anna minus five") and by Scan /
// card lookups ("Yorinobu Embracing Destruction"). It only listens after a tap — never all the time.
import { html, useState, useEffect, useRef } from '../vendor/ui.mjs';

const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const voiceOK = () => !!SR();

/** Listen once. Resolves with the alternatives heard (best first; [] if nothing). */
export function listen({ lang = 'en-US', onInterim, alts = 5 } = {}) {
  const R = SR();
  if (!R) return { promise: Promise.reject(new Error('Voice input needs Chrome.')), stop() {} };
  const r = new R();
  r.lang = lang; r.interimResults = true; r.maxAlternatives = alts; r.continuous = false;
  let done = false;
  const promise = new Promise((res, rej) => {
    r.onresult = e => {
      const last = e.results[e.results.length - 1];
      if (!last.isFinal) { onInterim?.([...e.results].map(x => x[0].transcript).join(' ')); return; }
      done = true;
      res([...last].map(a => a.transcript.trim()).filter(Boolean));
    };
    r.onerror = e => {
      if (done) return;
      done = true;
      rej(new Error({
        'not-allowed': 'The microphone is blocked. Allow it for this site in Chrome’s site settings.',
        'service-not-allowed': 'The microphone is blocked. Allow it for this site in Chrome’s site settings.',
        'no-speech': 'Didn’t hear anything — tap 🎤 and speak right away.',
        'network': 'Voice needs internet.',
        'audio-capture': 'No microphone found.',
        'aborted': 'Stopped.',
      }[e.error] || `Voice didn’t work (${e.error}).`));
    };
    r.onend = () => { if (!done) { done = true; res([]); } };
  });
  try { r.start(); } catch (e) { return { promise: Promise.reject(e), stop() {} }; }
  return { promise, stop: () => { try { r.stop(); } catch {} } };
}

/**
 * 🎤 button: tap to listen, tap again to stop. Calls onHeard(alternatives) with what was said.
 * While listening it shows a pulsing ring and (if `showHeard`) the words so far.
 */
/** Tells the sounds and music (online/sfx.js) to hush while listening. */
const quiet = on => dispatchEvent(new CustomEvent('deckscan:listening', { detail: on }));
export function MicButton({ onHeard, onError, onState, label = 'Speak', cls = '', text, showHeard = true }) {
  const [on, setOn] = useState(false);
  const [heard, setHeard] = useState('');
  const cur = useRef(null);
  useEffect(() => () => cur.current?.stop(), []);
  if (!voiceOK()) return null;
  const go = () => {
    if (on) { cur.current?.stop(); return; }
    setHeard(''); setOn(true); onState?.(true, ''); quiet(true);
    const l = listen({ onInterim: t => { setHeard(t); onState?.(true, t); } });
    cur.current = l;
    l.promise.then(alts => { quiet(false); setOn(false); onState?.(false, ''); if (alts.length) onHeard(alts); else onError?.('Didn’t hear anything — tap 🎤 and speak right away.'); })
      .catch(e => { quiet(false); setOn(false); onState?.(false, ''); onError?.(e.message); });
  };
  return html`<button class=${'mic ' + cls + (on ? ' on' : '')} aria-label=${on ? 'Stop listening' : label} aria-pressed=${on} onClick=${go}>
    <span class="mic-ico">🎤</span>${text ? html`<span class="mic-txt">${on ? 'Listening…' : text}</span>` : ''}
    ${showHeard && on && heard ? html`<span class="mic-heard">${heard}</span>` : ''}</button>`;
}

// ---------------------------------------------------------------- words → numbers
const ONES = { zero: 0, oh: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** "twenty five" → "25", "a hundred" → "100", "-5" → "minus 5". Leaves other words alone. */
export function numberize(text) {
  const w = (' ' + text.toLowerCase().replace(/[’']/g, '').replace(/(\d),(\d)/g, '$1$2')
    .replace(/[+＋]\s*(\d)/g, ' plus $1').replace(/(^|\s)[-−–]\s*(\d)/g, '$1minus $2').replace(/[^a-z0-9#\s-]/g, ' ').replace(/-/g, ' '))
    .trim().split(/\s+/).filter(Boolean);
  const kind = (x, nx) => (x === 'hundred' ? 'hundred' : x in TENS ? 'tens' : (x === 'a' || x === 'an') ? (nx === 'hundred' ? 'ones' : null) : x === 'oh' ? null : x in ONES ? 'ones' : null);
  const out = [];
  for (let i = 0; i < w.length;) {
    if (!kind(w[i], w[i + 1])) { out.push(w[i]); i++; continue; }
    let v = 0, last = null, j = i;
    while (j < w.length) {
      const k = kind(w[j], w[j + 1]), x = w[j];
      if (k === 'tens' && (last === null || last === 'hundred')) v += TENS[x];
      else if (k === 'ones' && (last === null || last === 'hundred' || (last === 'tens' && ONES[x] < 10 && ONES[x] > 0))) v += ONES[x];
      else if (k === 'hundred' && (last === null || last === 'ones')) v = (v || 1) * 100;
      else if (x === 'and' && last === 'hundred' && kind(w[j + 1], w[j + 2])) { j++; continue; }
      else break;
      last = k; j++;
    }
    out.push(String(v)); i = j;
  }
  return out.join(' ');
}

// ---------------------------------------------------------------- fuzzy matching of spoken words
export function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m || !n) return m || n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/** A rough "sounds like" spelling, so "Yorinobu"/"yori nobu" or "Sombreron"/"sombrero" land close. */
export function phon(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
    .replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/x/g, 'ks')
    .replace(/z/g, 's').replace(/y/g, 'i').replace(/w(?=[aeiou])/g, 'v').replace(/th/g, 't').replace(/([a-z])h/g, '$1')
    .replace(/ee|ea|ie/g, 'i').replace(/oo|ou/g, 'u').replace(/(.)\1+/g, '$1');
}
const bigrams = s => { const out = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); out.set(g, (out.get(g) || 0) + 1); } return out; };
/** Dice coefficient of letter pairs (0–1). */
export function dice(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const A = bigrams(a), B = bigrams(b);
  let hit = 0, tot = 0;
  for (const [g, k] of A) { tot += k; if (B.has(g)) hit += Math.min(k, B.get(g)); }
  for (const k of B.values()) tot += k;
  return tot ? (2 * hit) / tot : 0;
}
/** How close a spoken word is to a name word (0–1). */
export function wordSim(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const pa = phon(a), pb = phon(b);
  if (pa === pb) return 0.95;
  const d = 1 - lev(pa, pb) / Math.max(pa.length, pb.length);
  return Math.max(d, dice(pa, pb), b.startsWith(a) && a.length >= 3 ? 0.8 : 0);
}

/**
 * What a card-name utterance asks for: the name words, plus an optional collector number ("number 52", "#52")
 * and "foil". E.g. "Flathead number 12 foil" → { q: 'flathead', no: '12', foil: true }.
 */
export function parseCardWords(text) {
  let t = numberize(text);
  let no = null, foil = false;
  t = t.replace(/\b(?:number|no|num|#)\s*(\d+[a-z]?)\b/, (_, n) => { no = n; return ' '; }).replace(/#(\d+)/, (_, n) => { no = n; return ' '; });
  t = t.replace(/\b(surge )?foil\b/g, () => { foil = true; return ' '; }).replace(/\b(add|the card|card|please)\b/g, ' ');
  return { q: t.replace(/\s+/g, ' ').trim(), no, foil };
}

/**
 * Rank cards by how well a spoken name matches. `cards` = [{ id, name, sub }]; `alts` = what speech heard (best first).
 * Each card scores the best of: the whole name, the name without subtitle, the subtitle alone (slightly less).
 */
export function matchCards(cards, alts, limit = 8) {
  const said = alts.map(a => parseCardWords(a).q).filter(Boolean);
  if (!said.length) return [];
  const prep = said.map((s, i) => ({ p: phon(s), w: s.split(' ').filter(x => x.length > 1), weight: i === 0 ? 1 : 0.97 }));
  const scored = [];
  for (const c of cards) {
    const forms = [[c.name + (c.sub ? ' ' + c.sub : ''), 1], [c.name, 1], ...(c.sub ? [[c.sub, 0.9]] : [])];
    let best = 0;
    for (const s of prep) {
      for (const [f, k] of forms) {
        const fp = phon(f);
        let sc = dice(s.p, fp);
        // word by word: every spoken word should find a close word in the name
        const fw = f.toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length > 1);
        if (s.w.length && fw.length) {
          const per = s.w.map(w => Math.max(...fw.map(x => wordSim(w, x))));
          const cover = per.reduce((a, b) => a + b, 0) / per.length;
          const used = Math.min(1, s.w.length / fw.length);
          sc = Math.max(sc, cover * (0.75 + 0.25 * used));
        }
        best = Math.max(best, sc * k * s.weight);
      }
    }
    if (best > 0.45) scored.push({ id: c.id, score: best });
  }
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0]?.score || 0;
  return scored.filter(x => x.score >= top - 0.25).slice(0, limit);   // only the ones close to the best
}
