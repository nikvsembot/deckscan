// Game tab with Magic picked: a life counter for 2–4 players around one phone lying in the middle of the table.
// Each player has a side of the screen (the top ones upside down) and can turn their side to face them with ⟳.
// Tap − / + for 1, hold for 10. Saved after every change, with undo.
//
// Rules used (Magic Comprehensive Rules):
//   704.5a  0 or less life → that player loses.      704.5c  10 or more poison counters → loses.
//   903.10a Commander: 21 or more combat damage from the same commander → loses (that damage also takes life).
//   Commander starts at 40 life; other games at 20. Turns go to each player's left (clockwise around the table).
//   When everyone left loses at the same time, the game is a draw.
import { html, useState, useEffect, useRef } from '../vendor/ui.mjs';
import { store } from './store.js';
import { GAME_COLORS, useWakeLock, GamePick, delPast, delAllPast } from './game.js';
import { MicButton, voiceOK, numberize, wordSim } from './voice.js';

const KEY = 'deckscan.mtgGame', HIST = 'deckscan.mtgGames', SETUP = 'deckscan.mtgSetup';
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// Seats go clockwise from the bottom-left player, so the turn order (to the left) is 1 → 2 → 3 → 4.
const SEATS = { 2: ['Bottom', 'Top'], 3: ['Bottom left', 'Top', 'Bottom right'], 4: ['Bottom left', 'Top left', 'Top right', 'Bottom right'] };
const AREAS = { 2: ['b', 'a'], 3: ['b', 'a', 'c'], 4: ['b', 'a', 'd', 'c'] };
const ROTS = { 2: [0, 180], 3: [0, 180, 0], 4: [0, 180, 180, 0] };
const DEFAULT_PLAYERS = [{ name: 'Me', color: 'yellow' }, { name: 'Player 2', color: 'red' }, { name: 'Player 3', color: 'blue' }, { name: 'Player 4', color: 'green' }];
const LIFES = [[20, 'Standard'], [30, 'Brawl'], [40, 'Commander']];

// ---------------------------------------------------------------- state (saved on every change)
let saved = ls.get(KEY, null) || { g: null, undo: [] };
const subs = new Set();
const emit = () => { ls.set(KEY, saved); for (const f of subs) f(); };
export const lifeInProgress = () => !!(saved.g && !saved.g.winner);
const closeGame = () => { saved = { g: null, undo: [] }; emit(); };
function useLife() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump(x => x + 1); subs.add(f); return () => subs.delete(f); }, []);
  return saved.g;
}
function act(fn) {
  if (!saved.g) return;
  const before = JSON.stringify(saved.g), g = JSON.parse(before);
  fn(g);
  settle(g);
  saved.undo.push(before);
  if (saved.undo.length > 200) saved.undo.shift();
  saved.g = g;
  if (g.winner && !JSON.parse(before).winner) recordResult(g);
  emit();
}
function undo() {
  if (!saved.undo.length) return;
  const wasWon = saved.g?.winner;
  saved.g = JSON.parse(saved.undo.pop());
  if (wasWon && !saved.g.winner) ls.set(HIST, pastGames().filter(x => x.id !== saved.g.id));
  emit();
}
/** A change that isn't part of the game (turning a side to face its player): no undo step. */
const tweak = fn => { if (saved.g) { fn(saved.g); emit(); } };

// ---------------------------------------------------------------- rules
const nm = (g, p) => g.players[p].name || `Player ${p + 1}`;
const col = pl => GAME_COLORS[pl.color] || GAME_COLORS.yellow;
export function outWhy(g, p) {
  if (g.conceded[p]) return 'conceded';
  if (g.life[p] <= 0) return `${g.life[p]} life`;
  if (g.poison[p] >= 10) return `${g.poison[p]} poison`;
  if (g.cmdOn) { const q = g.cmd[p].findIndex(v => v >= 21); if (q >= 0) return `21 commander damage from ${nm(g, q)}`; }
  return '';
}
function settle(g) {
  const alive = g.players.map((_, p) => p).filter(p => !outWhy(g, p));
  if (g.declared != null) g.winner = g.winner?.p === g.declared ? g.winner : { p: g.declared, at: Date.now(), reason: 'declared the winner' };
  else if (alive.length === 1) g.winner = g.winner?.p === alive[0] ? g.winner : { p: alive[0], at: Date.now(), reason: 'last player standing' };
  else if (!alive.length) g.winner = g.winner?.p === -1 ? g.winner : { p: -1, at: Date.now(), reason: 'everyone left lost at the same time' };
  else g.winner = null;
}
function newGame({ players, life, cmdOn, first, firstRandom }) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), startedAt: Date.now(), start: life, cmdOn,
    players: players.map(({ name, color, deck, deckName, rot }) => ({ name, color, deck: deck || '', deckName: deckName || '', rot: rot || 0 })),
    life: players.map(() => life), poison: players.map(() => 0), cmd: players.map(() => players.map(() => 0)), conceded: players.map(() => false),
    first, firstRandom: !!firstRandom, turn: first, round: 1, turns: 1, declared: null, winner: null,
  };
}
const changeLife = (p, k) => act(g => { g.life[p] += k; });
const changePoison = (p, k) => act(g => { g.poison[p] = Math.max(0, g.poison[p] + k); });
/** Commander damage is damage: it also takes life (and taking it back gives the life back). */
const changeCmd = (p, q, k) => act(g => { const v = Math.max(0, g.cmd[p][q] + k), d = v - g.cmd[p][q]; g.cmd[p][q] = v; g.life[p] -= d; });
function nextTurn() {
  act(g => {
    const n = g.players.length, seat = p => (p - g.first + n) % n;
    let q = g.turn;
    for (let i = 0; i < n; i++) { q = (q + 1) % n; if (!outWhy(g, q)) break; }
    if (seat(q) <= seat(g.turn)) g.round++;
    g.turn = q; g.turns++;
  });
}

export const pastGames = () => ls.get(HIST, []);
function recordResult(g) {
  const list = pastGames().filter(x => x.id !== g.id);
  list.unshift({
    id: g.id, at: g.winner.at, startedAt: g.startedAt, n: g.players.length, start: g.start, winner: g.winner.p, reason: g.winner.reason, rounds: g.round,
    players: g.players.map((pl, p) => ({ name: nm(g, p), color: pl.color, deckName: pl.deckName || '', life: g.life[p], out: outWhy(g, p) })),
  });
  ls.set(HIST, list.slice(0, 200));
}

// ---------------------------------------------------------------- voice ("Anna minus five")
const COLOR_WORDS = { red: 'red', read: 'red', blue: 'blue', blew: 'blue', yellow: 'yellow', gold: 'yellow', green: 'green', pink: 'pink', cyan: 'cyan', teal: 'cyan', turquoise: 'cyan' };
const MINUS = /\b(minus|take|takes|took|taking|lose|loses|lost|losing|down|damage|damaged|hurt|subtract|less|pay|pays|paid|drain|drains|drained|bleed|bleeds|negative)\b/;
const PLUS = /\b(plus|gain|gains|gained|gaining|up|heal|heals|healed|add|adds|added|get|gets|got|more|lifelink|positive)\b/;
const SET = /\b(set|sets|is at|is on|at|is|now|has|have|to|equals|becomes)\b/;
const HIT = /\b(deals|deal|dealt|hits|hit|attacks|attacked|attack|swings|swung)\b/;
/** Who is meant: names (sounds-like), "player 2", colours, seats ("top left"), "me", "everyone (else)". */
function refsIn(words, g) {
  const n = g.players.length, refs = [];
  const seats = SEATS[n].map((x, p) => [x.toLowerCase().split(' '), p]).sort((a, b) => b[0].length - a[0].length);
  const meP = Math.max(0, g.players.findIndex(pl => (pl.name || '').trim().toLowerCase() === 'me'));
  for (let i = 0; i < words.length; i++) {
    const w = words[i], two = words.slice(i, i + 2).join(' '), three = words.slice(i, i + 3).join(' ');
    const add = (p, len, group) => { refs.push({ p, at: i, len, group }); i += len - 1; };
    if (/^(everyone|everybody|all|each) (else|opponents?|other(s| players?)?)$/.test(two) || /^(each|all|my|the) opponents?$/.test(two) || /^(the )?others$/.test(two)) { add(null, 2, 'others'); continue; }
    if (/^(all|each) (of )?the opponents$/.test(three)) { add(null, 3, 'others'); continue; }
    if (/^(opponents|others)$/.test(w)) { add(null, 1, 'others'); continue; }
    if (/^(everyone|everybody|all players|each player)$/.test(w) || /^(all|each) players?$/.test(two)) { add(null, /^(all|each) players?$/.test(two) ? 2 : 1, 'all'); continue; }
    if (w === 'player' && /^\d$/.test(words[i + 1] || '') && +words[i + 1] >= 1 && +words[i + 1] <= n) { add(+words[i + 1] - 1, 2); continue; }
    const seat = seats.find(([sw]) => words.slice(i, i + sw.length).join(' ') === sw.join(' '));
    if (seat) { add(seat[1], seat[0].length); continue; }
    if (/^(me|i|im|my|myself|mine)$/.test(w)) { add(meP, 1); continue; }
    if (COLOR_WORDS[w]) { const p = g.players.findIndex(pl => pl.color === COLOR_WORDS[w]); if (p >= 0) { add(p, 1); continue; } }
    if (w.length >= 2 && !/^\d+$/.test(w) && !MINUS.test(w) && !PLUS.test(w) && !SET.test(w) && !HIT.test(w) && !/^(from|by|for|and|life|poison|commander|counters?|the|a|of|with|turn|next|undo|except|but|not)$/.test(w)) {
      let best = -1, bs = 0;
      g.players.forEach((pl, p) => {
        for (const nw of (pl.name || '').toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length >= 2 && x !== 'player')) {
          const sc = wordSim(w, nw);
          if (sc > bs) { bs = sc; best = p; }
        }
      });
      if (best >= 0 && bs >= (w.length <= 3 ? 0.9 : w.length === 4 ? 0.75 : 0.68)) add(best, 1);
    }
  }
  return refs;
}
/** Turn what was said into changes. Returns { ops: [...] } or { error }. */
export function parseLife(text, g) {
  const t = numberize(text);
  if (/\b(undo|oops|go back|cancel that|take (that|it) back)\b/.test(t)) return { ops: [{ k: 'undo' }] };
  if (/\b(next turn|next player|pass( the)? turn|end( of)?( my| the| his| her| their| your)? turn|turn (is )?over|my turn is done)\b/.test(t)) return { ops: [{ k: 'next' }] };
  const alive = g.players.map((_, p) => p).filter(p => !outWhy(g, p));
  const ops = [];
  let carry = [];
  for (const clause of t.split(/\s*(?:,|;|\band then\b|\bthen\b|\band\b(?=\s+\S+\s+(?:minus|plus|gains?|loses?|takes?|poison|commander|is|to|at|set)\b)|\balso\b)\s*/)) {
    const words = clause.split(' ').filter(Boolean);
    if (!words.length) continue;
    const refs = refsIn(words, g);
    const nums = words.map((w, i) => (/^\d+$/.test(w) && !refs.some(r => i >= r.at && i < r.at + r.len) ? +w : null)).filter(x => x != null);
    const s = ' ' + words.join(' ') + ' ';
    const exceptAt = words.findIndex(w => w === 'except' || w === 'but');
    let targets = [], source = null;
    const fromAt = words.findIndex(w => w === 'from' || w === 'by');
    const cmd = /\bcommander\b/.test(s), poison = /\b(poison|poisoned|infect|toxic)\b/.test(s);
    const people = refs.filter(r => !r.group && (exceptAt < 0 || r.at < exceptAt));
    const groups = refs.filter(r => r.group);
    const excluded = exceptAt >= 0 ? refs.filter(r => !r.group && r.at > exceptAt).map(r => r.p) : [];
    if (cmd) {
      const src = fromAt >= 0 ? people.find(r => r.at > fromAt) : people.find(r => words[r.at + r.len] === 'commander' || words[r.at + r.len] === 's');
      source = src ? src.p : null;
      targets = people.filter(r => r !== src).map(r => r.p);
    } else if (HIT.test(s) && people.length >= 2) {
      const vAt = words.findIndex(w => HIT.test(w));
      targets = people.filter(r => r.at > vAt).map(r => r.p);
    } else targets = people.map(r => r.p);
    for (const gr of groups) {
      const turnP = g.turn;
      targets.push(...alive.filter(p => gr.group === 'all' || p !== (people.length ? people[0].p : turnP)));
      if (gr.group === 'others' && people.length) targets = targets.filter(p => p !== people[0].p);
    }
    targets = [...new Set(targets)].filter(p => !excluded.includes(p));
    if (!nums.length) {
      if (targets.length && !MINUS.test(s) && !PLUS.test(s)) { carry = targets; continue; }
      return { error: 'How much? Say a number, e.g. “Anna minus 5”.' };
    }
    targets = [...new Set([...carry, ...targets])];   // "Anna and Bob minus 3"
    carry = [];
    if (!targets.length) return { error: 'Who? Say a name, a colour or a seat, e.g. “Red minus 5” or “top left plus 3”.' };
    const v = nums[0];
    if (cmd) {
      if (!g.cmdOn) return { error: 'Commander damage is off for this game.' };
      if (source == null) return { error: 'Whose commander? Say e.g. “Anna commander 6 from Bob”.' };
      const sign = /\b(minus|remove|undo|take away|less|subtract)\b/.test(s) ? -1 : 1;
      for (const p of targets) if (p !== source) ops.push({ k: 'cmd', p, q: source, d: sign * v });
      continue;
    }
    if (poison) { const sign = /\b(minus|remove|take away|less|subtract|lose|loses)\b/.test(s) ? -1 : 1; for (const p of targets) ops.push({ k: 'poison', p, d: sign * v }); continue; }
    const minus = MINUS.test(s) || HIT.test(s), plus = PLUS.test(s);
    if (minus && !plus) { for (const p of targets) ops.push({ k: 'life', p, d: -v }); continue; }
    if (plus && !minus) { for (const p of targets) ops.push({ k: 'life', p, d: v }); continue; }
    if (SET.test(s) || (!minus && !plus)) {
      if (!minus && !plus && !SET.test(s)) return { error: `Plus or minus? Say e.g. “${nm(g, targets[0])} minus ${v}” or “set ${nm(g, targets[0])} to ${v}”.` };
      for (const p of targets) ops.push({ k: 'set', p, v });
      continue;
    }
    return { error: 'Plus or minus? Say e.g. “Anna minus 5”.' };
  }
  return ops.length ? { ops } : { error: 'Didn’t get that. Try “Anna minus 5”, “Red plus 3” or “everyone else minus 2”.' };
}
/** Apply what parseLife found as one undo step; returns a short summary ("Anna −5 → 35 · Bob +3 → 43"). */
function applyVoice(ops) {
  if (ops[0]?.k === 'undo') { const had = saved.undo.length; undo(); return had ? '↶ Undone' : 'Nothing to undo'; }
  if (ops[0]?.k === 'next') { nextTurn(); return `⏭ ${nm(saved.g, saved.g.turn)}’s turn`; }
  act(g => {
    for (const o of ops) {
      if (o.k === 'life') g.life[o.p] += o.d;
      else if (o.k === 'set') g.life[o.p] = o.v;
      else if (o.k === 'poison') g.poison[o.p] = Math.max(0, g.poison[o.p] + o.d);
      else if (o.k === 'cmd') { const v = Math.max(0, g.cmd[o.p][o.q] + o.d), d = v - g.cmd[o.p][o.q]; g.cmd[o.p][o.q] = v; g.life[o.p] -= d; }
    }
  });
  const g = saved.g, sg = d => (d > 0 ? '+' : '−') + Math.abs(d);
  return ops.map(o => o.k === 'life' ? `${nm(g, o.p)} ${sg(o.d)} → ${g.life[o.p]}`
    : o.k === 'set' ? `${nm(g, o.p)} = ${g.life[o.p]}`
    : o.k === 'poison' ? `${nm(g, o.p)} ☠ ${sg(o.d)} → ${g.poison[o.p]}`
    : `${nm(g, o.p)} ⚔ ${sg(o.d)} from ${nm(g, o.q)} → ${g.cmd[o.p][o.q]} (life ${g.life[o.p]})`).join(' · ');
}

// ---------------------------------------------------------------- pieces
/** A − or + area: a tap changes by 1; holding changes by 10, then 10 more every 0.6 s. */
function HoldBtn({ cls, label, onStep, children }) {
  const st = useRef(null);
  const stop = () => { const s = st.current; if (s) { clearTimeout(s.a); clearInterval(s.b); } };
  useEffect(() => stop, []);
  const down = e => {
    if (e.button > 0) return;
    stop();
    const s = { held: false };
    s.a = setTimeout(() => { s.held = true; onStep(10); s.b = setInterval(() => onStep(10), 600); }, 500);
    st.current = s;
  };
  const up = e => { const s = st.current; if (!s) return; stop(); st.current = null; if (!s.held && e.type === 'pointerup') onStep(1); };
  return html`<button class=${cls} aria-label=${label} onPointerDown=${down} onPointerUp=${up} onPointerCancel=${up} onPointerLeave=${up}
    onClick=${e => { if (e.detail === 0) onStep(1); }} onContextMenu=${e => e.preventDefault()}>${children}</button>`;
}

/** Shows the sum of the last quick changes (e.g. −7) for 2 s after the last tap. */
function useDelta(life, key) {
  const [delta, setDelta] = useState(0);
  const prev = useRef(life), t = useRef(null);
  useEffect(() => { prev.current = life; setDelta(0); }, [key]);
  useEffect(() => {
    const d = life - prev.current; prev.current = life;
    if (!d) return;
    setDelta(x => x + d);
    clearTimeout(t.current); t.current = setTimeout(() => setDelta(0), 2000);
  }, [life]);
  useEffect(() => () => clearTimeout(t.current), []);
  return delta;
}

function Panel({ g, p, onMore }) {
  const pl = g.players[p], rot = pl.rot || 0, why = outWhy(g, p);
  const delta = useDelta(g.life[p], g.id);
  const cmdMax = g.cmdOn ? Math.max(0, ...g.cmd[p]) : 0, cmdFrom = cmdMax ? g.cmd[p].indexOf(cmdMax) : -1;
  const turn = !g.winner && g.turn === p;
  return html`<div class="lg-cell" style=${`grid-area:${AREAS[g.players.length][p]}`}>
    <div class=${'lg-p' + (rot % 180 ? ' side' : '') + (turn ? ' turn' : '') + (why ? ' out' : '')} data-p=${p} style=${`--pc:${col(pl)};--rot:${rot}deg`}>
      <${HoldBtn} cls="lg-adj down" label=${`${nm(g, p)}: lose life (hold for 10)`} onStep=${k => changeLife(p, -k)}><i>−</i><//>
      <${HoldBtn} cls="lg-adj up" label=${`${nm(g, p)}: gain life (hold for 10)`} onStep=${k => changeLife(p, k)}><i>+</i><//>
      <div class="lg-top">
        <span class="lg-name">${turn ? '▶ ' : ''}${nm(g, p)}</span>
        <button class="lg-mini rot" aria-label=${`Turn ${nm(g, p)}’s side`} onClick=${() => tweak(x => { x.players[p].rot = (rot + 90) % 360; rememberRot(x); })}>⟳</button>
        <button class="lg-mini" aria-label=${`${nm(g, p)}: poison, commander damage, concede`} onClick=${() => onMore(p)}>⋯</button>
      </div>
      <div class="lg-life">
        ${why ? html`<span class="lg-out">OUT · ${why}</span>` : delta ? html`<span class=${'lg-delta ' + (delta < 0 ? 'down' : 'up')}>${delta > 0 ? '+' : '−'}${Math.abs(delta)}</span>` : html`<span class="lg-delta"> </span>`}
        <b>${g.life[p]}</b>
        <span class="lg-info">${g.poison[p] > 0 && html`<span>☠ ${g.poison[p]}/10</span>`}${cmdMax > 0 && html`<span>⚔ ${cmdMax}/21${g.players.length > 2 ? ` ${nm(g, cmdFrom)}` : ''}</span>`}</span>
      </div>
    </div>
  </div>`;
}
/** Remember how each seat was turned, for the next game with the same number of players. */
function rememberRot(g) {
  const s = ls.get(SETUP, {}) || {};
  ls.set(SETUP, { ...s, rots: { ...(s.rots || {}), [g.players.length]: g.players.map(x => x.rot || 0) } });
}

function Counters({ g, p, onClose }) {
  const pl = g.players[p], rot = pl.rot || 0;
  const row = (label, val, onMinus, onPlus, sub) => html`<div class="lg-crow"><span class="grow">${label}${sub && html`<small>${sub}</small>`}</span>
    <button class="g-adj-btn down lg-sm" aria-label=${`${label} minus 1`} onClick=${onMinus}><b>−</b></button><b class="lg-cval">${val}</b><button class="g-adj-btn up lg-sm" aria-label=${`${label} plus 1`} onClick=${onPlus}><b>+</b></button></div>`;
  return html`<div class="g-menu" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class=${'g-menu-box lg-sheet' + (rot % 180 ? ' side' : '')} style=${`--pc:${col(pl)};transform:rotate(${rot}deg)`}>
      <div class="g-pick-head"><b style="color:var(--pc)">${nm(g, p)}</b><button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
      <div class="lg-crow"><span class="grow">Life</span>
        <button class="g-adj-btn down lg-sm" onClick=${() => changeLife(p, -5)}><b>−5</b></button>
        <button class="g-adj-btn down lg-sm" onClick=${() => changeLife(p, -1)}><b>−1</b></button><b class="lg-cval">${g.life[p]}</b>
        <button class="g-adj-btn up lg-sm" onClick=${() => changeLife(p, 1)}><b>+1</b></button>
        <button class="g-adj-btn up lg-sm" onClick=${() => changeLife(p, 5)}><b>+5</b></button></div>
      ${row('☠ Poison', g.poison[p], () => changePoison(p, -1), () => changePoison(p, 1), '10 = out')}
      ${g.cmdOn && html`<h5 class="lg-h">⚔ Commander damage taken from…</h5>
        <p class="small muted">Only combat damage from a commander counts. It also takes the same life. 21 from one commander = out.</p>
        ${g.players.map((_, q) => q !== p && row(nm(g, q), g.cmd[p][q], () => changeCmd(p, q, -1), () => changeCmd(p, q, 1)))}`}
      <button class="btn" onClick=${() => tweak(x => { x.players[p].rot = (rot + 90) % 360; rememberRot(x); })}>⟳ Turn this side</button>
      <button class=${'btn' + (g.conceded[p] ? '' : ' danger')} onClick=${() => { act(x => { x.conceded[p] = !x.conceded[p]; }); onClose(); }}>
        ${g.conceded[p] ? 'Back in the game (undo concede)' : `${nm(g, p)} concedes`}</button>
    </div>
  </div>`;
}

function Menu({ g, onClose, onNew }) {
  const [declare, setDeclare] = useState(false);
  const [rnd, setRnd] = useState('');
  const roll = what => setRnd(what === 'coin' ? `🪙 ${Math.random() < 0.5 ? 'Heads' : 'Tails'}`
    : what === 'player' ? `👤 ${nm(g, Math.floor(Math.random() * g.players.length))}`
    : `🎲 d${what}: ${1 + Math.floor(Math.random() * what)}`);
  const withDeck = g.players.map((_, p) => p).filter(p => g.players[p].deck);
  return html`<div class="g-menu" onClick=${e => e.target === e.currentTarget && onClose()}><div class="g-menu-box">
    <div class="g-pick-head">Game<button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
    <${GamePick} value="mtg" onPick=${onClose} />
    <button class="btn" onClick=${() => { onClose(); dispatchEvent(new Event('deckscan:menu')); }}>☰ App menu (Scan, Library, Decks…)</button>
    <button class="btn" onClick=${() => { onClose(); dispatchEvent(new CustomEvent('deckscan:peek', { detail: { lookup: true, game: 'mtg', flip: false } })); }}>🔍 Look up a card (type or say it)</button>
    <div class="lg-rnd">${[['6', 'd6'], ['20', 'd20'], ['coin', 'Coin'], ['player', 'Player']].map(([k, l]) => html`<button class="btn small" onClick=${() => roll(k === 'coin' || k === 'player' ? k : +k)}>${k === 'coin' ? '🪙' : k === 'player' ? '👤' : '🎲'} ${l}</button>`)}</div>
    ${rnd && html`<div class="lg-rnd-out" aria-live="polite">${rnd}</div>`}
    ${withDeck.length > 0 && html`<div class="g-deck-btns">${withDeck.map(p => html`
      <button class="btn g-deck-btn" style=${`--pc:${col(g.players[p])}`}
        onClick=${() => { onClose(); dispatchEvent(new CustomEvent('deckscan:peek', { detail: { deck: g.players[p].deck, player: nm(g, p), flip: (g.players[p].rot || 0) === 180 } })); }}>
        <span>📖 ${nm(g, p)}’s deck: <b>${g.players[p].deckName || 'deck'}</b></span><small>guide + cards</small></button>`)}</div>`}
    ${!g.winner && (declare
      ? html`<p class="small muted">Who wins?</p>
        <div class="g-pick-acts">${g.players.map((_, p) => html`<button class="btn small" onClick=${() => { act(x => { x.declared = p; }); onClose(); }}>${nm(g, p)}</button>`)}</div>`
      : html`<button class="btn" onClick=${() => setDeclare(true)}>Declare a winner</button>`)}
    <button class="btn danger" onClick=${() => { onNew(); onClose(); }}>End this game and start a new one</button>
  </div></div>`;
}

function WinOverlay({ g, onRematch, onNew, onExit }) {
  const [again, setAgain] = useState(false);
  const w = g.winner, draw = w.p < 0, color = draw ? 'var(--muted)' : col(g.players[w.p]);
  const msg = html`<div class="g-win-msg"><div class="g-trophy">${draw ? '🤝' : '🏆'}</div><b>${draw ? 'Draw' : `${nm(g, w.p)} wins!`}</b><span>${w.reason} · round ${g.round}</span></div>`;
  return html`<div class="g-win" style=${`--pc:${color}`}>
    <div class="g-win-half top">${msg}</div>
    <div class="g-win-acts">${again
      ? html`<span class="small">Who goes first?</span>${g.players.map((_, p) => html`<button class="btn primary" onClick=${() => onRematch(p)}>${nm(g, p)}</button>`)}
        <button class="btn" onClick=${() => onRematch(null)}>🎲 Random</button><button class="btn" onClick=${() => setAgain(false)}>Back</button>`
      : html`<button class="btn primary" onClick=${() => setAgain(true)}>Rematch</button>
      <button class="btn" onClick=${onNew}>New game</button>
      <button class="btn" onClick=${undo}>Undo</button>
      <button class="btn g-exit" onClick=${onExit}>Exit ✕</button>`}
    </div>
    <div class="g-win-half">${msg}</div>
  </div>`;
}

// ---------------------------------------------------------------- setup + past games
function Setup({ onStart, onCancel }) {
  const last = ls.get(SETUP, null) || {};
  const decks = Object.values(store.state.decks || {}).filter(d => d.game === 'mtg').sort((a, b) => a.name.localeCompare(b.name));
  const [n, setN] = useState(last.n || 4);
  const [life, setLife] = useState(last.life || 40);
  const [cmdOn, setCmdOn] = useState(last.cmdOn ?? true);
  const [players, setPlayers] = useState(() => DEFAULT_PLAYERS.map((d, i) => ({ ...d, deck: '', ...(last.players?.[i] || {}) }))
    .map(x => ({ ...x, deck: decks.some(d => d.id === x.deck) ? x.deck : '' })));
  const [first, setFirst] = useState(null);
  const upd = (p, k, v) => setPlayers(ps => ps.map((x, i) => (i === p ? { ...x, [k]: v } : x)));
  const pickLife = v => { setLife(v); setCmdOn(v >= 40); };
  const start = () => {
    const rots = last.rots?.[n] || ROTS[n];
    const pl = players.slice(0, n).map((x, i) => ({ ...x, name: x.name.trim() || `Player ${i + 1}`, deckName: decks.find(d => d.id === x.deck)?.name || '', rot: rots[i] ?? ROTS[n][i] }));
    const f = first != null && first < n ? first : Math.floor(Math.random() * n);
    ls.set(SETUP, { ...last, n, life, cmdOn, players: players.map(({ name, color, deck }) => ({ name, color, deck })) });
    onStart({ players: pl, life: Math.max(1, Math.min(999, +life || 20)), cmdOn, first: f, firstRandom: first == null || first >= n });
  };
  const taken = p => new Set(players.slice(0, n).filter((_, i) => i !== p).map(x => x.color));
  return html`<div class="page g-setup lg-setup">
    <${GamePick} value="mtg" />
    <h2>New Magic game</h2>
    <p class="small muted">A life counter for 2–4 players. Lay the phone in the middle of the table — each player gets a side of the screen and can turn it to face them with ⟳. Tap − / + for 1, hold for 10.</p>
    <h4>Players</h4>
    <div class="g-first">${[2, 3, 4].map(k => html`<button class=${'btn' + (n === k ? ' primary' : '')} aria-pressed=${n === k} onClick=${() => setN(k)}>${k} players</button>`)}</div>
    <h4>Starting life</h4>
    <div class="g-first lg-lifes">${LIFES.map(([v, l]) => html`<button class=${'btn' + (+life === v ? ' primary' : '')} aria-pressed=${+life === v} onClick=${() => pickLife(v)}><b>${v}</b><small>${l}</small></button>`)}
      <input class="input lg-life-in" type="number" inputmode="numeric" min="1" max="999" aria-label="Other starting life" value=${life} onInput=${e => setLife(e.target.value)} /></div>
    <label class="lg-check"><input type="checkbox" checked=${cmdOn} onChange=${e => setCmdOn(e.target.checked)} /> Track commander damage (21 from one commander = out)</label>
    ${players.slice(0, n).map((pl, p) => html`<div class="g-set-player" style=${`--pc:${GAME_COLORS[pl.color]}`}>
      <div class="g-set-row"><span class="g-seat">${p + 1} · ${SEATS[n][p]}</span>
        <input class="input" value=${pl.name} placeholder=${`Player ${p + 1}`} onInput=${e => upd(p, 'name', e.target.value)} /></div>
      <div class="g-colors">${Object.entries(GAME_COLORS).map(([k, c]) => html`<button class=${pl.color === k ? 'on' : ''} style=${`background:${c}`} aria-label=${k}
        disabled=${taken(p).has(k)} onClick=${() => upd(p, 'color', k)}></button>`)}</div>
      ${decks.length > 0 && html`<select class="select" value=${pl.deck || ''} onChange=${e => upd(p, 'deck', e.target.value)}>
        <option value="">Deck: not chosen</option>${decks.map(d => html`<option value=${d.id}>${d.name}</option>`)}
      </select>`}
    </div>`)}
    <h4>Who goes first?</h4>
    <p class="small muted">Turns go to the left, clockwise around the table: ${players.slice(0, n).map((x, i) => x.name.trim() || `Player ${i + 1}`).join(' → ')}.</p>
    <div class="g-first lg-firsts">${players.slice(0, n).map((x, p) => html`<button class=${'btn' + (first === p ? ' primary' : '')} onClick=${() => setFirst(p)}>${x.name.trim() || `Player ${p + 1}`}</button>`)}
      <button class=${'btn' + (first == null || first >= n ? ' primary' : '')} onClick=${() => setFirst(null)}>🎲 Random</button></div>
    <button class="btn primary big" onClick=${start}>Start game</button>
    ${onCancel && html`<button class="btn" onClick=${onCancel}>Back to the current game</button>`}
    <${PastGames} />
  </div>`;
}

function PastGames() {
  const [, redraw] = useState(0), again = ok => ok && redraw(n => n + 1);
  const list = pastGames();
  if (!list.length) return null;
  const fmt = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const rec = {};
  for (const x of list) x.players.forEach((pl, p) => { if (!pl.deckName) return; const r = (rec[pl.deckName] ||= { w: 0, l: 0 }); x.winner === p ? r.w++ : r.l++; });
  return html`<div class="row"><h4 class="grow">Finished Magic games</h4><button class="btn small" onClick=${() => again(delAllPast(HIST, 'finished Magic'))}>Delete all</button></div>
    ${Object.keys(rec).length > 0 && html`<p class="small muted">Decks (wins–losses): ${Object.entries(rec).map(([k, r]) => `${k} ${r.w}–${r.l}`).join(' · ')}</p>`}
    <div class="list">${list.slice(0, 40).map(x => {
      const w = x.players[x.winner], rest = x.players.filter((_, p) => p !== x.winner);
      return html`<div class="list-row g-past"><span class="grow left">
        ${w ? html`<b><i class="g-dot" style=${`background:${GAME_COLORS[w.color]}`}></i>${w.name}</b> won` : html`<b>Draw</b>`}
        <span class="muted"> · ${x.n} players · ${x.start} life</span>
        <div class="small muted">${fmt(x.at)} · round ${x.rounds} · ${rest.map(pl => `${pl.name}${pl.out ? ` (${pl.out})` : ` ${pl.life} life`}`).join(', ')}${w?.deckName ? ` · ${w.deckName}` : ''}</div></span>
        <button class="icon-btn" aria-label="Delete this game" onClick=${() => again(delPast(HIST, x.id))}>Delete</button></div>`;
    })}</div>`;
}

// ---------------------------------------------------------------- view
export function LifeView() {
  const g = useLife();
  const [setup, setSetup] = useState(!g);
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(null);
  const [voice, setVoice] = useState(null);   // { listening, heard } | { msg } | { err }
  useEffect(() => { if (!voice || voice.listening) return; const t = setTimeout(() => setVoice(null), voice.err ? 7000 : 4500); return () => clearTimeout(t); }, [voice]);
  useWakeLock(!!g && !g.winner && !setup);
  useEffect(() => { setMenu(false); setMore(null); }, [g?.id, !!g?.winner]);
  const board = !setup && !!g;
  useEffect(() => { document.documentElement.classList.toggle('g-board', board); return () => document.documentElement.classList.remove('g-board'); }, [board]);
  if (setup || !g) {
    return html`<${Setup} onStart=${opts => { saved = { g: newGame(opts), undo: [] }; emit(); setSetup(false); }}
      onCancel=${g && !g.winner ? () => setSetup(false) : null} />`;
  }
  const n = g.players.length;
  const rematch = first => {
    const f = first ?? Math.floor(Math.random() * n);
    saved = { g: newGame({ players: g.players.map(x => ({ ...x })), life: g.start, cmdOn: g.cmdOn, first: f, firstRandom: first == null }), undo: [] }; emit();
  };
  const tc = col(g.players[g.turn]);
  const heard = alts => {
    let r = null;
    for (const a of alts) { r = parseLife(a, g); if (r.ops) break; }
    if (r.ops) setVoice({ msg: '🎤 ' + applyVoice(r.ops), said: alts[0] });
    else setVoice({ err: `🎤 “${alts[0]}” — ${r.error}` });
  };
  return html`<div class="game lg">
    <div class=${`lg-board n${n}`}>
      ${g.players.map((_, p) => html`<${Panel} key=${g.id + ':' + p} g=${g} p=${p} onMore=${setMore} />`)}
      <div class="g-mid lg-mid">
        <button class="g-round-btn" aria-label="Game menu" onClick=${() => setMenu(true)}>≡</button>
        <div class="g-mid-text" aria-live="polite">${voice
          ? html`<div class=${'lg-voice' + (voice.err ? ' err' : '')}>${voice.listening ? `🎤 ${voice.heard || 'Listening… say e.g. “Anna minus 5”'}` : voice.msg || voice.err}</div>`
          : html`<div class="g-round">Round ${g.round} · <span style=${`color:${tc}`}>${nm(g, g.turn)}</span>’s turn</div>
          <div class="g-hint">${g.turns === 1 && g.firstRandom ? `🎲 ${nm(g, g.turn)} goes first (random pick)` : voiceOK() ? 'Hold − / + for 10 · 🎤 say “Anna minus 5”' : 'Hold − / + for 10 · ⏭ next turn'}</div>`}
        </div>
        <${MicButton} cls="g-round-btn lg-mic" label="Say a life change, e.g. Anna minus 5" showHeard=${false}
          onState=${(on, t) => setVoice(on ? { listening: true, heard: t } : v => v)} onHeard=${heard} onError=${e => setVoice({ err: '🎤 ' + e })} />
        <button class="g-round-btn" aria-label="Next turn" onClick=${nextTurn}>⏭</button>
        <button class="g-round-btn" aria-label="Undo" disabled=${!saved.undo.length} onClick=${undo}>↶</button>
      </div>
    </div>
    ${more != null && html`<${Counters} g=${g} p=${more} onClose=${() => setMore(null)} />`}
    ${g.winner && html`<${WinOverlay} g=${g} onRematch=${rematch} onNew=${() => setSetup(true)}
      onExit=${() => { closeGame(); dispatchEvent(new Event('deckscan:leave-game')); }} />`}
    ${menu && html`<${Menu} g=${g} onClose=${() => setMenu(false)} onNew=${() => setSetup(true)} />`}
  </div>`;
}
