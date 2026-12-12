// Game tab: a two-player Gig dice tracker for the Cyberpunk TCG, for playing with real dice.
// You roll your own die, tap it in your fixer area and pick the number you rolled. The app keeps Street Cred,
// rounds, overtime and the winner by the official rules, and saves the game after every change.
//
// Rules used (official Comprehensive Rules):
//   1.10  7+ Gig dice in your Gig area at the start of your turn → you win (checked first, 8.6.1).
//   1.11  In overtime, 7+ Gig dice at any point → you win at once (1.11.2: also if you already have 7 when it begins).
//   1.11.1 Overtime begins after two consecutive turns in which both players begin with an empty fixer area
//          (checked when a turn ends, 8.17). Usually after both players have had 7 turns.
//   8.6.5 Start phase: roll in one Gig from your fixer area; the d20 only when it's the last one there (8.6.5.1.1).
//   6.3   min / max Gig; 6.6 value-pair; 6.7 swap (not a steal); 6.8 steal.
import { html, useState, useEffect, useRef } from '../vendor/ui.mjs';
import { store } from './store.js';

const KEY = 'deckscan.game', HIST = 'deckscan.games', SETUP = 'deckscan.gameSetup';
export const DICE = [4, 6, 8, 10, 12, 20];
export const GAME_COLORS = { yellow: '#f6e51c', red: '#ff4d5a', blue: '#3d8bff', green: '#35d07f', pink: '#ff5fc8', cyan: '#2de2e6' };
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// ---------------------------------------------------------------- state (saved on every change)
let saved = ls.get(KEY, null) || { g: null, undo: [] };
const subs = new Set();
const emit = () => { ls.set(KEY, saved); for (const f of subs) f(); };
export const currentGame = () => saved.g;
export const gameInProgress = () => !!(saved.g && !saved.g.winner);
function useGameState() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump(x => x + 1); subs.add(f); return () => subs.delete(f); }, []);
  return saved.g;
}
const clone = g => JSON.parse(JSON.stringify(g));
/** Apply a change: fn gets a copy of the game and changes it. The old state goes on the undo stack. */
function act(fn) {
  if (!saved.g) return;
  const before = JSON.stringify(saved.g);
  const g = clone(saved.g);
  fn(g);
  afterChange(g);
  saved.undo.push(before);
  if (saved.undo.length > 80) saved.undo.shift();
  saved.g = g;
  if (g.winner && !JSON.parse(before).winner) recordResult(g);
  emit();
}
function undo() {
  if (!saved.undo.length) return;
  const wasWon = saved.g?.winner;
  saved.g = JSON.parse(saved.undo.pop());
  if (wasWon && !saved.g.winner) forgetResult(saved.g.id);
  emit();
}

// ---------------------------------------------------------------- rules
const other = p => 1 - p;
const name = (g, p) => g.players[p].name || (p === 0 ? 'Bottom' : 'Top');
export const cred = (g, p) => g.gigs[p].reduce((a, d) => a + d.v, 0);
const roundOf = g => Math.ceil(g.t.n / 2);
const turnsOf = (g, p) => (p === g.first ? Math.ceil(g.t.n / 2) : Math.floor(g.t.n / 2));
const dieLabel = d => `d${d.d} (${d.v})`;
function log(g, text) { g.log.push({ t: Date.now(), r: roundOf(g), text }); if (g.log.length > 400) g.log.shift(); }
function win(g, p, reason) {
  if (g.winner) return;
  g.winner = { p, reason, at: Date.now() };
  log(g, `${name(g, p)} wins — ${reason}.`);
}

function newGame({ players, first }) {
  const g = {
    v: 1, id: Math.random().toString(36).slice(2, 10), startedAt: Date.now(), players, first,
    t: { p: first, n: 1 }, fixer: [DICE.slice(), DICE.slice()], gigs: [[], []], seq: 0,
    rolled: false, starts: [], overtime: false, winner: null, log: [],
  };
  startTurn(g);
  return g;
}
/** Start phase of the turn player (8.6): win check first, then note whether both fixer areas are empty. */
function startTurn(g) {
  const p = g.t.p;
  g.rolled = false;
  g.starts.push(!g.fixer[0].length && !g.fixer[1].length);
  log(g, `Round ${roundOf(g)} — ${name(g, p)}, turn ${turnsOf(g, p)}.`);
  if (g.gigs[p].length >= 7) win(g, p, `${g.gigs[p].length} Gigs at the start of their turn`);
}
function endTurn(g) {
  const p = g.t.p;
  log(g, `${name(g, p)} ended their turn.`);
  // 8.17: overtime begins at the end of a turn after two consecutive turns that began with both fixer areas empty.
  const s = g.starts;
  if (!g.overtime && s.length >= 2 && s[s.length - 1] && s[s.length - 2]) {
    g.overtime = true;
    g.overtimeRound = roundOf(g);
    log(g, 'Overtime begins: from now on, 7 Gigs wins at once.');
    for (const q of [p, other(p)]) if (g.gigs[q].length >= 7) { win(g, q, `${g.gigs[q].length} Gigs when overtime began`); return; }
  }
  g.t = { p: other(p), n: g.t.n + 1 };
  startTurn(g);
}
function afterChange(g) {
  if (g.winner || !g.overtime) return;
  for (const q of [g.t.p, other(g.t.p)]) if (g.gigs[q].length >= 7) { win(g, q, `reached ${g.gigs[q].length} Gigs in overtime`); return; }
}
function findDie(g, id) {
  for (const p of [0, 1]) { const i = g.gigs[p].findIndex(d => d.id === id); if (i >= 0) return { p, i, die: g.gigs[p][i] }; }
  return null;
}
const rollIn = (p, d, v) => act(g => {
  g.fixer[p] = g.fixer[p].filter((x, i, a) => i !== a.indexOf(d));
  g.gigs[p].push({ id: ++g.seq, d, v, o: p }); g.last = g.seq;
  if (p === g.t.p) g.rolled = true;
  log(g, `${name(g, p)} rolled in d${d}: ${v}.`);
});
const setVal = (id, v) => act(g => { const f = findDie(g, id); if (!f) return; log(g, `${name(g, f.p)}'s d${f.die.d}: ${f.die.v} → ${v}.`); f.die.v = v; g.last = id; });
const steal = id => act(g => {
  const f = findDie(g, id); if (!f) return;
  g.gigs[f.p].splice(f.i, 1); g.gigs[other(f.p)].push(f.die); g.last = f.die.id;
  log(g, `${name(g, other(f.p))} stole ${name(g, f.p)}'s ${dieLabel(f.die)}.`);
});
const swap = (idA, idB) => act(g => {
  const a = findDie(g, idA), b = findDie(g, idB); if (!a || !b || a.p === b.p) return;
  g.gigs[a.p][a.i] = b.die; g.gigs[b.p][b.i] = a.die; g.last = a.die.id;
  log(g, `Swapped ${name(g, a.p)}'s ${dieLabel(a.die)} with ${name(g, b.p)}'s ${dieLabel(b.die)}.`);
});

// ---------------------------------------------------------------- finished games
export const pastGames = () => ls.get(HIST, []);
function recordResult(g) {
  const list = pastGames().filter(x => x.id !== g.id);
  list.unshift({
    id: g.id, at: g.winner.at, startedAt: g.startedAt, winner: g.winner.p, reason: g.winner.reason, rounds: roundOf(g), overtime: g.overtime,
    players: g.players.map((pl, p) => ({ name: pl.name, color: pl.color, deck: pl.deck || null, deckName: pl.deckName || '', gigs: g.gigs[p].length, cred: cred(g, p), first: p === g.first })),
  });
  ls.set(HIST, list.slice(0, 200));
}
function forgetResult(id) { ls.set(HIST, pastGames().filter(x => x.id !== id)); }

// ---------------------------------------------------------------- dice pictures
const SHAPES = {
  4: { body: 'M50 8 L94 88 L6 88 Z', lines: '', ty: 74, fs: 34 },
  6: { body: 'M12 12 H88 V88 H12 Z', lines: '', ty: 64, fs: 44 },
  8: { body: 'M50 4 L94 50 L50 96 L6 50 Z', lines: 'M6 50 H94', ty: 44, fs: 30 },
  10: { body: 'M50 4 L95 44 L50 96 L5 44 Z', lines: 'M5 44 L50 60 L95 44 M50 60 V96', ty: 46, fs: 28 },
  12: { body: 'M50 5 L95 38 L78 93 L22 93 L5 38 Z', lines: 'M50 22 L72 38 L64 66 H36 L28 38 Z', ty: 59, fs: 25 },
  20: { body: 'M50 3 L93 27 V73 L50 97 L7 73 V27 Z', lines: 'M50 22 L80 72 H20 Z', ty: 63, fs: 24 },
};
const inkOn = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; return 0.299 * r + 0.587 * gg + 0.114 * b > 150 ? '#111' : '#fff'; };
function Die({ d, v, color, outline = false, size = 52, mark = '' }) {
  const s = SHAPES[d];
  return html`<svg class="g-die-svg" viewBox="0 0 100 100" width=${size} height=${size} aria-hidden="true">
    <path d=${s.body} fill=${outline ? 'none' : color} stroke=${color} stroke-width=${outline ? 5 : 3} stroke-linejoin="round" />
    ${s.lines && !outline && html`<path d=${s.lines} fill="none" stroke=${outline ? color : 'rgba(0,0,0,.35)'} stroke-width="2.5" stroke-linejoin="round" />`}
    ${mark === 'max' && html`<path d=${s.body} fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round" opacity=".9" />`}
    <text x="50" y=${outline ? 62 : s.ty} text-anchor="middle" font-size=${outline ? 26 : s.fs} font-weight="800" fill=${outline ? color : inkOn(color)}
      font-family="system-ui, sans-serif">${outline ? `d${d}` : v}</text>
  </svg>`;
}

// ---------------------------------------------------------------- views
function useWakeLock(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock = null, alive = true;
    const get = () => navigator.wakeLock.request('screen').then(l => { lock = l; }, () => {});
    get();
    const vis = () => { if (alive && document.visibilityState === 'visible') get(); };
    document.addEventListener('visibilitychange', vis);
    return () => { alive = false; document.removeEventListener('visibilitychange', vis); lock?.release?.().catch(() => {}); };
  }, [on]);
}

/** Number grid (and, for a die in a Gig area, steal / swap) shown inside one player's half. */
function Picker({ g, pick, onClose, onSwapStart }) {
  const color = c => GAME_COLORS[g.players[c].color] || GAME_COLORS.yellow;
  if (pick.kind === 'fixer') {
    const { p, d } = pick;
    return html`<div class="g-pick" onClick=${e => e.target === e.currentTarget && onClose()}>
      <div class="g-pick-box">
        <div class="g-pick-head"><b>d${d}</b> — what did you roll?<button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
        <div class=${'g-nums n' + d}>${Array.from({ length: d }, (_, i) => i + 1).map(v => html`<button style=${`--pc:${color(p)}`} onClick=${() => { rollIn(p, d, v); onClose(); }}>${v}</button>`)}</div>
      </div></div>`;
  }
  const f = findDie(g, pick.id);
  if (!f) return null;
  const { die, p } = f, rival = other(p);
  const rc = color(rival);
  // Steal and Swap first, big and in the rival's colour; the number grid below
  return html`<div class="g-pick" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class="g-pick-box">
      <div class="g-pick-head"><b>${die.o !== p ? `${name(g, die.o)}'s ` : ''}d${die.d}</b> showing <b>${die.v}</b><button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
      <div class="g-pick-big" style=${`--rc:${rc};--rc-ink:${inkOn(rc)}`}>
        <button class="g-steal" onClick=${() => { steal(die.id); onClose(); }}><span class="g-steal-ic" aria-hidden="true">⇄</span>${name(g, rival)} steals it${die.o === rival ? ' back' : ''}</button>
        ${g.gigs[rival].length > 0 && html`<button class="g-swap" onClick=${() => { onSwapStart(die.id); onClose(); }}>Swap with ${name(g, rival)}'s die</button>`}
      </div>
      <div class="g-pick-sub">Or change its value:</div>
      <div class=${'g-nums n' + die.d}>${Array.from({ length: die.d }, (_, i) => i + 1).map(v => html`<button class=${v === die.v ? 'on' : ''} style=${`--pc:${color(die.o)}`} disabled=${v === die.v} onClick=${() => { setVal(die.id, v); onClose(); }}>${v}</button>`)}</div>
    </div></div>`;
}

function Half({ g, p, pick, setPick, swapFrom, setSwapFrom, confirmEnd, setConfirmEnd }) {
  const pl = g.players[p], color = GAME_COLORS[pl.color] || GAME_COLORS.yellow;
  const active = g.t.p === p && !g.winner;
  const gigs = g.gigs[p], fixer = g.fixer[p];
  const counts = {}; for (const d of gigs) counts[d.v] = (counts[d.v] || 0) + 1;
  const pairs = Object.values(counts).reduce((a, n) => a + Math.floor(n / 2), 0);
  const needRoll = active && !g.rolled && fixer.length > 0;
  const tapGig = d => {
    if (g.winner) return;
    if (swapFrom != null) { const a = findDie(g, swapFrom); if (a && a.p !== p) { swap(swapFrom, d.id); setSwapFrom(null); } return; }
    setPick({ kind: 'gig', id: d.id, p });
  };
  const tapFixer = d => {
    if (g.winner) return;
    if (d === 20 && fixer.some(x => x !== 20)) return setPick({ kind: 'd20', p });
    setPick({ kind: 'fixer', p, d });
  };
  const end = () => { if (needRoll) setConfirmEnd(p); else act(endTurn); };
  const swapTarget = swapFrom != null && findDie(g, swapFrom)?.p === other(p);
  // your own dice, and the ones taken from the rival in a separate box (they keep the rival's colour)
  const bySize = (a, b) => a.d - b.d || a.id - b.id;   // always d4 → d20, so a die is in the same place every time
  const mine = gigs.filter(d => d.o === p).sort(bySize), taken = gigs.filter(d => d.o !== p).sort(bySize);
  const rivalColor = GAME_COLORS[g.players[other(p)].color] || GAME_COLORS.yellow;
  const gigRef = useRef(null);
  const [lay, setLay] = useState({ s: 52, inline: false });
  const size = lay.s;
  const takenLabel = `Taken from ${name(g, other(p))} · ${taken.length}`;
  useEffect(() => {
    const el = gigRef.current; if (!el) return;
    // biggest die size where every Gig fits in this half without scrolling (each die: picture + a small label under it).
    // Your dice and the "Taken from" box sit side by side when one row of each fits, otherwise one above the other.
    const fit = () => {
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H) return;
      const nm = mine.length, nt = taken.length;
      const BOX_H = 27, BOX_W = 15, GAP = 8;   // the box's label row + padding + border; gap between the two groups
      const dw = s => s + 10, dh = s => s + 17;
      const rows = (n, w, s) => (n ? Math.ceil(n / Math.max(1, Math.floor((w + 6) / dw(s)))) : 0);
      const block = (r, s) => (r ? r * dh(s) + (r - 1) * 4 : 0);
      const labelW = takenLabel.length * 6.8;
      for (let s = 60; s >= 22; s -= 2) {
        if (nm && nt && nm * dw(s) - 6 + GAP + Math.max(nt * dw(s) - 6, labelW) + BOX_W <= W && dh(s) + BOX_H <= H) return setLay({ s, inline: true });
        const h = block(rows(nm || (nt ? 0 : 1), W, s), s) + (nt ? block(rows(nt, W - BOX_W, s), s) + BOX_H + (nm ? GAP : 0) : 0);
        if (h <= H) return setLay({ s, inline: false });
      }
      setLay({ s: 22, inline: false });
    };
    fit();
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, [mine.length, taken.length, takenLabel]);
  const dieBtn = d => {
    const own = GAME_COLORS[g.players[d.o].color] || color;
    const mark = d.v === d.d ? 'max' : d.v === 1 ? 'min' : '';
    const tag = mark || (counts[d.v] > 1 ? 'pair' : '');
    return html`<button key=${`${d.id}:${d.v}`} class=${'g-die' + (swapFrom === d.id ? ' picked' : '') + (g.last === d.id ? ' last' : '')} onClick=${() => tapGig(d)}
      aria-label=${`${d.o !== p ? name(g, d.o) + "'s " : ''}d${d.d} showing ${d.v}${tag ? ', ' + tag : ''}`}>
      <${Die} d=${d.d} v=${d.v} color=${own} mark=${mark} size=${size} />
      ${tag && html`<i class=${'g-tag ' + tag}>${tag === 'pair' ? '×2' : tag}</i>`}
      <small>d${d.d}</small>
    </button>`;
  };
  return html`<section class=${`g-half ${p === 1 ? 'top' : 'bottom'} ${active ? 'active' : ''}`} style=${`--pc:${color};--pc-ink:${inkOn(color)}`}>
    <div class="g-stats">
      <div class="g-cred"><b>${cred(g, p)}</b><span>Street Cred</span></div>
      <div class="g-count">
        <div class="g-name"><i style=${`background:${color}`}></i>${name(g, p)}${g.first === p ? html`<small> · 1st</small>` : ''}</div>
        <div class="g-pips" aria-label=${`${gigs.length} of 7 Gigs`}>${Array.from({ length: Math.max(7, gigs.length) }, (_, i) => html`<i class=${i < gigs.length ? 'on' : ''}></i>`)}<span>${gigs.length}/7</span>${pairs > 0 && html`<em>${pairs} pair${pairs > 1 ? 's' : ''}</em>`}</div>
      </div>
      ${active ? html`<button class="g-end" onClick=${end}>End turn</button>`
        : !g.winner ? html`<div class="g-wait">Waiting</div>` : ''}
    </div>
    <div class=${'g-gigs' + (swapTarget ? ' swapping' : '') + (lay.inline ? ' inline' : '')} ref=${gigRef}>
      ${!gigs.length ? html`<p class="g-empty">No Gigs yet</p>` : html`
        ${mine.length > 0 && html`<div class="g-group">${mine.map(dieBtn)}</div>`}
        ${taken.length > 0 && html`<div class="g-group g-taken" style=${`--oc:${rivalColor}`}>
          <div class="g-taken-label">${takenLabel}</div>${taken.map(dieBtn)}</div>`}`}
    </div>
    <div class=${'g-fixer' + (needRoll ? ' need' : '') + (fixer.length ? '' : ' empty')}>
      <span class="g-fix-label">${fixer.length ? (needRoll ? 'Roll in:' : 'Fixer') : 'Fixer area empty'}</span>
      ${fixer.map(d => html`<button class=${'g-fdie' + (d === 20 && fixer.some(x => x !== 20) ? ' locked' : '')} onClick=${() => tapFixer(d)} aria-label=${`Roll in d${d}`}><${Die} d=${d} color=${color} outline size=${40} /></button>`)}
    </div>
    ${pick && pick.p === p && (pick.kind === 'd20'
      ? html`<div class="g-pick" onClick=${e => e.target === e.currentTarget && setPick(null)}><div class="g-pick-box">
          <div class="g-pick-head">The d20 comes in last<button class="g-x" aria-label="Close" onClick=${() => setPick(null)}>✕</button></div>
          <p class="small">You can only roll in the d20 when it's the last die in your fixer area (rule 8.6.5.1.1).</p>
          <button class="btn small" onClick=${() => setPick({ kind: 'fixer', p, d: 20 })}>A card lets me — take it anyway</button></div></div>`
      : html`<${Picker} g=${g} pick=${pick} onClose=${() => setPick(null)} onSwapStart=${setSwapFrom} />`)}
    ${confirmEnd === p && html`<div class="g-pick" onClick=${e => e.target === e.currentTarget && setConfirmEnd(null)}><div class="g-pick-box">
      <div class="g-pick-head">You haven't rolled in a Gig</div>
      <p class="small">Rolling in a Gig from your fixer area is a must at the start of every turn (rule 8.6.5).</p>
      <div class="g-pick-acts"><button class="btn small primary" onClick=${() => setConfirmEnd(null)}>Roll in first</button>
        <button class="btn small" onClick=${() => { setConfirmEnd(null); act(endTurn); }}>End turn anyway</button></div></div></div>`}
  </section>`;
}

function hintFor(g, swapFrom) {
  if (g.winner) return '';
  const p = g.t.p, s = g.starts;
  if (swapFrom != null) { const a = findDie(g, swapFrom); return a ? `Swap: tap one of ${name(g, other(a.p))}'s dice` : ''; }
  if (!g.rolled && g.fixer[p].length) return `${name(g, p)}: roll a die, then tap it in your fixer area`;
  if (g.overtime) return 'Overtime — 7 Gigs wins at once';
  const seven = [p, other(p)].find(q => g.gigs[q].length >= 7);
  if (seven != null) return `${name(g, seven)} has ${g.gigs[seven].length} Gigs — wins at the start of their next turn`;
  const bothEmpty = !g.fixer[0].length && !g.fixer[1].length;
  if (s[s.length - 1] && s[s.length - 2]) return 'Overtime begins when this turn ends';
  if (s[s.length - 1]) return 'Overtime begins after the next turn';
  if (bothEmpty) return 'Fixer areas empty — overtime after 2 more turns';
  const left = g.fixer[0].length + g.fixer[1].length;
  return `Tap a Gig to change, steal or swap it · ${left} left to roll in`;
}

function WinOverlay({ g, onRematch, onNew }) {
  const [again, setAgain] = useState(false);
  const w = g.winner, pl = g.players[w.p], color = GAME_COLORS[pl.color] || GAME_COLORS.yellow;
  const msg = html`<div class="g-win-msg"><div class="g-trophy">🏆</div><b>${name(g, w.p)} wins!</b><span>${w.reason} · round ${roundOf(g)}</span></div>`;
  return html`<div class="g-win" style=${`--pc:${color}`}>
    <div class="g-win-half top">${msg}</div>
    <div class="g-win-acts">${again
      ? html`<span class="small">Who goes first?</span>${[0, 1].map(p => html`<button class="btn primary" onClick=${() => onRematch(p)}>${name(g, p)}</button>`)}<button class="btn" onClick=${() => setAgain(false)}>Back</button>`
      : html`<button class="btn primary" onClick=${() => setAgain(true)}>Rematch</button>
      <button class="btn" onClick=${onNew}>New game</button>
      <button class="btn" onClick=${undo}>Undo</button>`}
    </div>
    <div class="g-win-half">${msg}</div>
  </div>`;
}

function Menu({ g, onClose, onNew, onLog }) {
  const [declare, setDeclare] = useState(false);
  return html`<div class="g-menu" onClick=${e => e.target === e.currentTarget && onClose()}><div class="g-menu-box">
    <div class="g-pick-head">Game<button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
    <button class="btn" onClick=${() => { onClose(); dispatchEvent(new Event('deckscan:menu')); }}>☰ App menu (Scan, Library, Decks…)</button>
    <button class="btn" onClick=${() => { onLog(); onClose(); }}>Game log</button>
    ${!g.winner && (declare
      ? html`<p class="small muted">Who wins? (e.g. the other player conceded or couldn't draw a card)</p>
        <div class="g-pick-acts">${[0, 1].map(p => html`<button class="btn small" onClick=${() => { act(x => win(x, p, 'declared the winner')); onClose(); }}>${name(g, p)}</button>`)}</div>`
      : html`<button class="btn" onClick=${() => setDeclare(true)}>Declare a winner (concede, deck out)</button>`)}
    <button class="btn danger" onClick=${() => { onNew(); onClose(); }}>End this game and start a new one</button>
  </div></div>`;
}

function GameLog({ g, onClose }) {
  return html`<div class="g-menu" onClick=${e => e.target === e.currentTarget && onClose()}><div class="g-menu-box tall">
    <div class="g-pick-head">Game log<button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
    <ol class="g-log">${g.log.slice().reverse().map(l => html`<li><span class="muted">R${l.r}</span> ${l.text}</li>`)}</ol>
  </div></div>`;
}

// ---------------------------------------------------------------- setup + past games
function Setup({ onStart, onCancel }) {
  const last = ls.get(SETUP, null);
  const [players, setPlayers] = useState(() => last?.players || [{ name: 'Me', color: 'yellow', deck: '' }, { name: 'Friend', color: 'red', deck: '' }]);
  const [first, setFirst] = useState(null);
  const decks = Object.values(store.state.decks || {}).filter(d => (d.game || 'cyberpunk') === 'cyberpunk').sort((a, b) => a.name.localeCompare(b.name));
  const upd = (p, k, v) => setPlayers(ps => ps.map((x, i) => (i === p ? { ...x, [k]: v } : x)));
  const start = () => {
    const pl = players.map(x => ({ ...x, name: x.name.trim() || 'Player', deckName: decks.find(d => d.id === x.deck)?.name || '' }));
    ls.set(SETUP, { players: pl.map(({ name, color, deck }) => ({ name, color, deck })) });
    onStart(pl, first);
  };
  return html`<div class="page g-setup">
    <h2>New game</h2>
    <p class="small muted">Put the phone between you: ${players[1].name || 'the top player'} sits at the top (their half is upside down), ${players[0].name || 'you'} at the bottom. Use your real dice — after rolling, tap the die in your fixer area and pick the number.</p>
    ${[0, 1].map(p => html`<div class="g-set-player">
      <div class="g-set-row"><span class="g-seat">${p === 0 ? 'Bottom' : 'Top'}</span>
        <input class="input" value=${players[p].name} placeholder="Name" onInput=${e => upd(p, 'name', e.target.value)} /></div>
      <div class="g-colors">${Object.entries(GAME_COLORS).map(([k, c]) => html`<button class=${players[p].color === k ? 'on' : ''} style=${`background:${c}`} aria-label=${k}
        disabled=${players[1 - p].color === k} onClick=${() => upd(p, 'color', k)}></button>`)}</div>
      <select class="select" value=${players[p].deck || ''} onChange=${e => upd(p, 'deck', e.target.value)}>
        <option value="">Deck: not chosen</option>${decks.map(d => html`<option value=${d.id}>${d.name}</option>`)}
      </select>
    </div>`)}
    <h4>Who goes first?</h4>
    <p class="small muted">Rules: each roll a d20; the higher roll decides who goes first (rule 7.5).</p>
    <div class="g-first">${[0, 1].map(p => html`<button class=${'btn' + (first === p ? ' primary' : '')} onClick=${() => setFirst(p)}>${players[p].name || (p ? 'Top' : 'Bottom')}</button>`)}</div>
    <button class="btn primary big" disabled=${first == null} onClick=${start}>Start game</button>
    ${onCancel && html`<button class="btn" onClick=${onCancel}>Back to the current game</button>`}
    <${PastGames} />
  </div>`;
}

function PastGames() {
  const list = pastGames();
  if (!list.length) return null;
  const fmt = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  // wins per deck name
  const rec = {};
  for (const x of list) x.players.forEach((pl, p) => { if (!pl.deckName) return; const r = (rec[pl.deckName] ||= { w: 0, l: 0 }); x.winner === p ? r.w++ : r.l++; });
  return html`<h4>Finished games</h4>
    ${Object.keys(rec).length > 0 && html`<p class="small muted">Decks: ${Object.entries(rec).map(([n, r]) => `${n} ${r.w}–${r.l}`).join(' · ')}</p>`}
    <div class="list">${list.slice(0, 30).map(x => {
      const w = x.players[x.winner], l = x.players[1 - x.winner];
      return html`<div class="list-row g-past"><span class="grow left">
        <b><i class="g-dot" style=${`background:${GAME_COLORS[w.color]}`}></i>${w.name}</b> beat ${l.name}
        <div class="small muted">${fmt(x.at)} · ${x.rounds} rounds${x.overtime ? ' · overtime' : ''} · Gigs ${w.gigs}–${l.gigs}${w.deckName || l.deckName ? ` · ${w.deckName || '?'} vs ${l.deckName || '?'}` : ''}</div></span></div>`;
    })}</div>`;
}

export function GameView() {
  const g = useGameState();
  const [setup, setSetup] = useState(!g);
  const [pick, setPick] = useState(null);
  const [swapFrom, setSwapFrom] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(null);
  const [menu, setMenu] = useState(false);
  const [showLog, setShowLog] = useState(false);
  useWakeLock(!!g && !g.winner && !setup);
  useEffect(() => { setPick(null); setSwapFrom(null); setConfirmEnd(null); }, [g?.t?.n, g?.winner]);
  // The board uses the whole screen: the app's top bar hides (the ☰ menu is in the Game menu, or swipe from the left edge).
  const board = !setup && !!g;
  useEffect(() => { document.documentElement.classList.toggle('g-board', board); return () => document.documentElement.classList.remove('g-board'); }, [board]);
  if (setup || !g) {
    return html`<${Setup} onStart=${(players, first) => { saved = { g: newGame({ players, first }), undo: [] }; emit(); setSetup(false); }}
      onCancel=${g && !g.winner ? () => setSetup(false) : null} />`;
  }
  const rematch = first => { saved = { g: newGame({ players: g.players.map(x => ({ ...x })), first }), undo: [] }; emit(); };
  const hint = hintFor(g, swapFrom);
  return html`<div class="game">
    <${Half} g=${g} p=${1} pick=${pick} setPick=${setPick} swapFrom=${swapFrom} setSwapFrom=${setSwapFrom} confirmEnd=${confirmEnd} setConfirmEnd=${setConfirmEnd} />
    <div class=${'g-mid' + (g.overtime ? ' ot' : '')}>
      <button class="g-round-btn" aria-label="Game menu" onClick=${() => setMenu(true)}>≡</button>
      <div class="g-mid-text">
        <div class="g-round">${g.overtime ? 'OVERTIME · ' : ''}Round ${roundOf(g)} · <span style=${`color:${GAME_COLORS[g.players[g.t.p].color]}`}>${name(g, g.t.p)}</span> · turn ${turnsOf(g, g.t.p)}</div>
        ${hint && html`<div class="g-hint">${hint}${swapFrom != null ? html` <button class="g-link" onClick=${() => setSwapFrom(null)}>cancel</button>` : ''}</div>`}
      </div>
      <button class="g-round-btn" aria-label="Undo" disabled=${!saved.undo.length} onClick=${undo}>↶</button>
    </div>
    <${Half} g=${g} p=${0} pick=${pick} setPick=${setPick} swapFrom=${swapFrom} setSwapFrom=${setSwapFrom} confirmEnd=${confirmEnd} setConfirmEnd=${setConfirmEnd} />
    ${g.winner && html`<${WinOverlay} g=${g} onRematch=${rematch} onNew=${() => setSetup(true)} />`}
    ${menu && html`<${Menu} g=${g} onClose=${() => setMenu(false)} onNew=${() => setSetup(true)} onLog=${() => setShowLog(true)} />`}
    ${showLog && html`<${GameLog} g=${g} onClose=${() => setShowLog(false)} />`}
  </div>`;
}
