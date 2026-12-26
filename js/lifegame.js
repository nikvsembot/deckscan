// Game tab with Magic picked: a life counter for 2–4 players around one phone lying in the middle of the table.
// Each player has a side of the screen (the top ones upside down) and can turn their side to face them with ⟳.
// Tap − / + for 1, hold for 10. Saved after every change, with undo.
// Counters (26 Dec 2026): "+ Counter" turns the player's own side into a board of tiles (commander damage per rival, poison,
// tax, energy, …); a number tile opens a big − / + there. What a player has shows as chips under their life; tap one to change it.
//
// Rules used (Magic Comprehensive Rules):
//   704.5a  0 or less life → that player loses.      704.5c  10 or more poison counters → loses.
//   903.10a Commander: 21 or more combat damage from the same commander → loses (that damage also takes life).
//   Commander starts at 40 life; other games at 20. Turns go to each player's left (clockwise around the table).
//   When everyone left loses at the same time, the game is a draw.
import { html, useState, useEffect, useRef } from '../vendor/ui.mjs';
import { store } from './store.js';
import { GAME_COLORS, useWakeLock, GamePick, delPast, delAllPast } from './game.js';
import { sfx, soundOn, setSound, musicOn, setMusic, startMusic, stopMusic, audioFor } from './online/sfx.js';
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
  const b = JSON.parse(before);
  if (g.winner && !b.winner) recordResult(g);
  emit();
  soundFor(b, g);
}
/** The sound of a change; the most important one when several things changed at once. */
function soundFor(b, g) {
  const ps = g.players.map((_, p) => p), up = f => ps.some(p => f(g, p) > f(b, p));
  if (g.winner && !b.winner) return sfx('mwin');
  if (ps.some(p => outWhy(g, p) && !outWhy(b, p))) return sfx('out');
  if (g.turns !== b.turns) return sfx('mturn');
  if (up((x, p) => x.cmd[p].reduce((s, v) => s + v, 0))) return sfx('sword');
  if (up((x, p) => x.poison[p]) || up((x, p) => count(x, p, 'rad'))) return sfx('poison');
  if (Object.keys(MARKS).some(m => ps.some(p => has(g, p, m) && !has(b, p, m)))) return sfx('crown');
  if (up((x, p) => count(x, p, 'treasure'))) return sfx('coin');
  const low = Math.min(...ps.map(p => g.life[p] - b.life[p])), high = Math.max(...ps.map(p => g.life[p] - b.life[p]));
  if (low < 0) return sfx(low <= -5 ? 'hit' : 'hurt');
  if (high > 0) return sfx('heal');
  if (g.day !== b.day || JSON.stringify(g.ctr) !== JSON.stringify(b.ctr) && ps.some(p => Object.keys(g.ctr?.[p] || {}).some(k => count(g, p, k) > count(b, p, k)))) return sfx('spell');
  sfx('tick');
}
function undo() {
  if (!saved.undo.length) return;
  const wasWon = saved.g?.winner;
  sfx('undo');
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
/** Commander damage is damage: it also takes life (and taking it back gives the life back). */
function addCmd(g, p, q, k) { const v = Math.max(0, g.cmd[p][q] + k), d = v - g.cmd[p][q]; g.cmd[p][q] = v; g.life[p] -= d; }

/** Player counters with a number. Kept in g.ctr[p] = { energy: 3, 'x:Name': 1 } (poison and commander damage have their own places). */
const KINDS = {
  poison: ['Poison', '10 = out'],
  tax: ['Tax', '+2 mana each time you cast your commander from the command zone'],
  energy: ['Energy', ''],
  exp: ['Experience', ''],
  rad: ['Rad', 'In your main phase: mill this many. Each nonland card = lose 1 life and 1 rad'],
  treasure: ['Treasure', ''],
  ring: ['The Ring', 'Times the Ring tempted you. All 4 abilities at 4'],
};
/** Things you have or don't have. monarch and init belong to one player at a time. */
const MARKS = {
  monarch: ['Monarch', 'draws a card at their end step'],
  init: ['Initiative', 'ventures into the Undercity in their upkeep'],
  bless: ['City’s blessing', ''],
};
const kindName = k => (k.startsWith('x:') ? k.slice(2) : KINDS[k][0]);
const count = (g, p, k) => (k === 'life' ? g.life[p] : k === 'poison' ? g.poison[p] : k.startsWith('cmd:') ? g.cmd[p][+k.slice(4)] : g.ctr?.[p]?.[k] || 0);
function add(g, p, k, d) {
  if (k === 'life') g.life[p] += d;
  else if (k === 'poison') g.poison[p] = Math.max(0, g.poison[p] + d);
  else if (k.startsWith('cmd:')) addCmd(g, p, +k.slice(4), d);
  else { g.ctr ||= g.players.map(() => ({})); const v = Math.max(0, (g.ctr[p][k] || 0) + d); if (v) g.ctr[p][k] = v; else delete g.ctr[p][k]; }
}
const change = (p, k, d) => act(g => add(g, p, k, d));
const has = (g, p, m) => (m === 'bless' ? !!g.bless?.[p] : g[m] === p);
function setMark(g, p, m, on) {
  if (m === 'bless') { g.bless ||= g.players.map(() => false); g.bless[p] = on; }
  else if (on) g[m] = p; else if (g[m] === p) g[m] = null;
}
/** What the player whose turn it is must not forget. */
function reminder(g) {
  const p = g.turn, out = [];
  if (count(g, p, 'rad')) out.push(`${count(g, p, 'rad')} rad: mill ${count(g, p, 'rad')}`);
  if (has(g, p, 'init')) out.push('initiative: venture');
  if (has(g, p, 'monarch')) out.push('monarch: draw at end');
  return out.join(' · ');
}
/** Who's next: to the left, past players who are out. */
function nextUp(g) {
  const n = g.players.length; let q = g.turn;
  for (let i = 0; i < n; i++) { q = (q + 1) % n; if (!outWhy(g, q)) break; }
  return q;
}
function nextTurn() {
  act(g => {
    const n = g.players.length, seat = p => (p - g.first + n) % n, q = nextUp(g);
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
    if (w.length >= 2 && !/^\d+$/.test(w) && !MINUS.test(w) && !PLUS.test(w) && !SET.test(w) && !HIT.test(w) && !/^(from|by|for|and|life|poison|commander|counters?|energy|experience|rads?|radiation|treasures?|tax|monarch|initiative|blessing|pays?|paid|spends?|uses?|the|a|of|with|turn|next|undo|except|but|not)$/.test(w)) {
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
const VOICE_KIND = [['poison', /\b(poison|poisoned|infect|toxic)\b/], ['energy', /\benergy\b/], ['exp', /\bexperience\b/], ['rad', /\b(rad|rads|radiation)\b/], ['treasure', /\btreasures?\b/], ['tax', /\btax\b/]];
const VOICE_MARK = [['monarch', /\bmonarch\b/], ['init', /\binitiative\b/], ['bless', /\bblessing\b/]];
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
    const cmd = /\bcommander\b/.test(s) && !/\btax\b/.test(s), kind = VOICE_KIND.find(([, re]) => re.test(s))?.[0], mark = VOICE_MARK.find(([, re]) => re.test(s))?.[0];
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
    if (mark) {
      const who = targets.length ? targets : carry; carry = [];
      if (!who.length) return { error: `Who? Say e.g. “${nm(g, 0)} is the monarch”.` };
      for (const p of who.slice(0, mark === 'bless' ? 9 : 1)) ops.push({ k: 'mark', p, m: mark, on: !/\b(lose|loses|lost|not|no|remove)\b/.test(s) });
      continue;
    }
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
    if (kind) { const sign = /\b(minus|remove|take away|less|subtract|lose|loses|pay|pays|paid|spend|spends|use|uses)\b/.test(s) ? -1 : 1; for (const p of targets) ops.push({ k: 'ctr', c: kind, p, d: sign * v }); continue; }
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
      else if (o.k === 'ctr') add(g, o.p, o.c, o.d);
      else if (o.k === 'mark') setMark(g, o.p, o.m, o.on);
      else if (o.k === 'cmd') addCmd(g, o.p, o.q, o.d);
    }
  });
  const g = saved.g, sg = d => (d > 0 ? '+' : '−') + Math.abs(d);
  return ops.map(o => o.k === 'life' ? `${nm(g, o.p)} ${sg(o.d)} → ${g.life[o.p]}`
    : o.k === 'set' ? `${nm(g, o.p)} = ${g.life[o.p]}`
    : o.k === 'ctr' ? `${nm(g, o.p)} ${kindName(o.c)} ${sg(o.d)} → ${count(g, o.p, o.c)}`
    : o.k === 'mark' ? `${nm(g, o.p)}: ${MARKS[o.m][0]}${o.on ? '' : ' gone'}`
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

const ICONS = {
  life: 'M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10z',
  poison: 'M12 3a7 7 0 0 0-4 12.8V19h8v-3.2A7 7 0 0 0 12 3zM9.5 10.5v1M14.5 10.5v1M10.5 19v2M13.5 19v2',
  cmd: 'M5 3l14 14M19 3L5 17M3 15l6 6M21 15l-6 6',
  tax: 'M12 3l8 5v8l-8 5-8-5V8zM9 12h6M12 9v6',
  energy: 'M13 2L5 13h6l-1 9 9-12h-6z',
  exp: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z',
  rad: 'M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM9 6.8L6.5 2.7A11 11 0 0 0 1 12h5a6 6 0 0 1 3-5.2zM15 6.8l2.5-4.1A11 11 0 0 1 23 12h-5a6 6 0 0 0-3-5.2zM9 17.2l-2.5 4.1a11 11 0 0 0 11 0L15 17.2a6 6 0 0 1-6 0z',
  treasure: 'M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8H4zM4 12h16M12 11v3',
  ring: 'M12 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 9.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM9.5 3h5',
  monarch: 'M3 18h18M4 15L3 7l5 4 4-7 4 7 5-4-1 8z',
  init: 'M6 21V9l6-6 6 6v12zM10 21v-6h4v6M10 10h4',
  bless: 'M3 21h18M5 21V10h4v11M10 21V5l2-2 2 2v16M15 21V10h4v11',
  day: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  night: 'M20 14A8.5 8.5 0 0 1 10 4a8.5 8.5 0 1 0 10 10z',
  other: 'M12 5v14M5 12h14',
  turn: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4',
  out: 'M6 21V4h11l-2 4 2 4H6',
};
const Ico = ({ n }) => html`<svg class="lg-ico" viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[n] || ICONS.exp} /></svg>`;
const icoOf = k => (k.startsWith('cmd:') ? 'cmd' : k.startsWith('x:') ? 'exp' : k);
/** Every counter a player has now, the dangerous ones first. */
function chipsOf(g, p) {
  const out = [];
  if (g.cmdOn) g.cmd[p].forEach((v, q) => { if (v) out.push({ k: 'cmd:' + q, v, of: 21, c: col(g.players[q]), hot: v >= 16, label: `Commander damage from ${nm(g, q)}` }); });
  if (g.poison[p]) out.push({ k: 'poison', v: g.poison[p], of: 10, hot: g.poison[p] >= 7, label: 'Poison' });
  for (const m of Object.keys(MARKS)) if (has(g, p, m)) out.push({ k: m, mark: true, label: MARKS[m][0] });
  const mine = g.ctr?.[p] || {};
  for (const k of [...Object.keys(KINDS), ...Object.keys(mine).filter(x => x.startsWith('x:'))]) if (k !== 'poison' && mine[k]) out.push({ k, v: mine[k], text: k.startsWith('x:') ? k.slice(2) : '', label: kindName(k) });
  return out;
}

function Panel({ g, p }) {
  const pl = g.players[p], rot = pl.rot || 0, why = outWhy(g, p);
  const delta = useDelta(g.life[p], g.id);
  const [open, setOpen] = useState(null);   // null | 'all' (the tiles) | a counter's key
  const turn = !g.winner && g.turn === p, chips = chipsOf(g, p);
  useEffect(() => { setOpen(null); }, [g.id, !!g.winner]);
  return html`<div class="lg-cell" style=${`grid-area:${AREAS[g.players.length][p]}`}>
    <div class=${'lg-p' + (rot % 180 ? ' side' : '') + (turn ? ' turn' : '') + (why ? ' out' : '')} data-p=${p} style=${`--pc:${col(pl)};--rot:${rot}deg`}>
      <${HoldBtn} cls="lg-adj down" label=${`${nm(g, p)}: lose life (hold for 10)`} onStep=${k => changeLife(p, -k)}><i>−</i><//>
      <${HoldBtn} cls="lg-adj up" label=${`${nm(g, p)}: gain life (hold for 10)`} onStep=${k => changeLife(p, k)}><i>+</i><//>
      <div class="lg-top">
        <span class="lg-name">${turn ? '▶ ' : ''}${nm(g, p)}</span>
        <button class="lg-mini rot" aria-label=${`Turn ${nm(g, p)}’s side`} onClick=${() => turnSide(p)}>⟳</button>
      </div>
      <div class=${'lg-life' + (chips.length > 2 ? ' many' : '') + (Math.abs(g.life[p]) > 99 ? ' long' : '')}>
        ${why ? html`<span class="lg-out">OUT · ${why}</span>` : delta ? html`<span class=${'lg-delta ' + (delta < 0 ? 'down' : 'up')}>${delta > 0 ? '+' : '−'}${Math.abs(delta)}</span>` : html`<span class="lg-delta"> </span>`}
        <b>${g.life[p]}</b>
        <div class="lg-chips">${chips.map(c => html`<button key=${c.k} class=${'lg-chip' + (c.hot ? ' hot' : '')} style=${c.c ? `--cc:${c.c}` : ''} aria-label=${`${nm(g, p)}: ${c.label}${c.mark ? '' : ' ' + c.v}`}
          onClick=${() => setOpen(c.mark ? 'all' : c.k)}><${Ico} n=${icoOf(c.k)} />${c.text && html`<small>${c.text}</small>`}${!c.mark && html`<b>${c.v}</b>`}${c.of && html`<small>/${c.of}</small>`}</button>`)}
          <button class="lg-chip add" aria-label=${`${nm(g, p)}: add a counter`} onClick=${() => setOpen('all')}><${Ico} n="other" />${!chips.length && 'Counter'}</button></div>
      </div>
      ${open === 'all' && html`<${Tiles} g=${g} p=${p} onPick=${setOpen} onClose=${() => setOpen(null)} />`}
      ${open && open !== 'all' && html`<${Stepper} key=${open} g=${g} p=${p} k=${open} onBack=${() => setOpen('all')} onClose=${() => setOpen(null)} />`}
    </div>
  </div>`;
}
/** Remember how each seat was turned, for the next game with the same number of players. */
function rememberRot(g) {
  const s = ls.get(SETUP, {}) || {};
  ls.set(SETUP, { ...s, rots: { ...(s.rots || {}), [g.players.length]: g.players.map(x => x.rot || 0) } });
}
const turnSide = p => tweak(x => { x.players[p].rot = ((x.players[p].rot || 0) + 90) % 360; rememberRot(x); });

/** All counters and effects as tiles, on the player's own side. */
function Tiles({ g, p, onPick, onClose }) {
  const tile = (k, label, { v = 0, c = '', on = false, tap }) => html`<button key=${k} class=${'lg-tile' + (v || on ? ' on' : '')} style=${c ? `--cc:${c}` : ''} aria-pressed=${on || undefined} onClick=${tap || (() => onPick(k))}>
    <${Ico} n=${icoOf(k)} />${v ? html`<b>${v}</b>` : ''}<small>${label}</small></button>`;
  const other = () => {
    const name = (prompt('Name of the counter (e.g. Storm, Clue, Tickets)') || '').trim().slice(0, 14);
    if (name) onPick('x:' + name);
  };
  const flip = m => { act(x => setMark(x, p, m, !has(x, p, m))); onClose(); };
  const next = g.day === 'day' ? 'night' : 'day';
  return html`<div class="lg-over"><div class="lg-ohead"><b>${nm(g, p)}</b><button class="lg-mini" aria-label="Close" onClick=${onClose}>✕</button></div>
    <div class="lg-tiles">
      ${g.cmdOn && g.players.map((_, q) => q !== p && tile('cmd:' + q, nm(g, q), { v: g.cmd[p][q], c: col(g.players[q]) }))}
      ${Object.keys(KINDS).filter(k => k !== 'tax' || g.cmdOn).map(k => tile(k, ({ tax: 'Tax', exp: 'Exp.' })[k] || KINDS[k][0], { v: count(g, p, k) }))}
      ${Object.keys(g.ctr?.[p] || {}).filter(k => k.startsWith('x:')).map(k => tile(k, k.slice(2), { v: count(g, p, k) }))}
      ${Object.keys(MARKS).map(m => tile(m, m === 'bless' ? 'Blessing' : MARKS[m][0], { on: has(g, p, m), tap: () => flip(m) }))}
      ${tile(next, g.day === 'day' ? 'Night' : 'Day', { tap: () => { act(x => { x.day = next; }); onClose(); } })}
      ${tile('other', 'Other…', { tap: other })}
      ${tile('life', 'Life ±5', {})}
      ${tile('turn', 'Turn side', { tap: () => turnSide(p) })}
      ${tile('out', g.conceded[p] ? 'Back in' : 'Concede', { tap: () => { if (g.conceded[p] || confirm(`${nm(g, p)} concedes?`)) { act(x => { x.conceded[p] = !x.conceded[p]; }); onClose(); } } })}
    </div></div>`;
}

/** One counter, big: − / + (hold for 10) and quick amounts. Closes by itself 8 s after the last tap. */
function Stepper({ g, p, k, onBack, onClose }) {
  const isCmd = k.startsWith('cmd:'), v = count(g, p, k), by = k === 'tax' ? 2 : 1;
  useEffect(() => { const t = setTimeout(onClose, 8000); return () => clearTimeout(t); }, [v]);
  const q = isCmd ? +k.slice(4) : -1;
  const title = isCmd ? `from ${nm(g, q)}` : k === 'life' ? 'Life' : kindName(k);
  const sub = isCmd ? 'Commander damage. 21 = out. Life goes down too' : k === 'life' ? '' : KINDS[k]?.[1] || '';
  const quick = k === 'life' ? [-5, -10, 5, 10] : k === 'tax' ? [] : isCmd ? [3, 5, 7, 10] : [2, 3, 5];
  return html`<div class="lg-over" style=${isCmd ? `--cc:${col(g.players[q])}` : ''}>
    <div class="lg-ohead"><button class="lg-mini" aria-label="All counters" onClick=${onBack}>‹</button><b><${Ico} n=${icoOf(k)} />${title}</b><button class="lg-mini" aria-label="Done" onClick=${onClose}>✓</button></div>
    <div class="lg-step">
      <${HoldBtn} cls="lg-sbtn down" label=${title + ' minus'} onStep=${n => change(p, k, -(n === 10 ? 10 : by))}>−<//>
      <b class="lg-sval" aria-live="polite">${v}</b>
      <${HoldBtn} cls="lg-sbtn up" label=${title + ' plus'} onStep=${n => change(p, k, n === 10 ? 10 : by)}>+<//>
    </div>
    ${quick.length > 0 && html`<div class="lg-quick">${quick.map(n => html`<button onClick=${() => change(p, k, n)}>${n > 0 ? '+' : '−'}${Math.abs(n)}</button>`)}</div>`}
    ${sub && html`<small class="lg-sub">${sub}</small>`}
  </div>`;
}

function Menu({ g, onClose, onNew }) {
  const [declare, setDeclare] = useState(false);
  const [rnd, setRnd] = useState('');
  const [, redraw] = useState(0);
  const roll = what => { sfx(what === 'coin' ? 'coin' : 'dice'); setRnd(what === 'coin' ? `🪙 ${Math.random() < 0.5 ? 'Heads' : 'Tails'}`
    : what === 'player' ? `👤 ${nm(g, Math.floor(Math.random() * g.players.length))}`
    : `🎲 d${what}: ${1 + Math.floor(Math.random() * what)}`); };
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
    <div class="g-audio">
      <button class="btn" aria-pressed=${soundOn()} onClick=${() => { setSound(!soundOn()); if (soundOn()) { sfx('mturn'); if (!g.winner) startMusic('fantasy'); } else stopMusic(); redraw(n => n + 1); }}>Sounds: ${soundOn() ? 'on' : 'off'}</button>
      <button class="btn" aria-pressed=${soundOn() && musicOn()} disabled=${!soundOn()} onClick=${() => { setMusic(!musicOn()); if (musicOn() && !g.winner) startMusic('fantasy'); else stopMusic(); redraw(n => n + 1); }}>Music: ${soundOn() && musicOn() ? 'on' : 'off'}</button></div>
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
  const [voice, setVoice] = useState(null);   // { listening, heard } | { msg } | { err }
  useEffect(() => { if (!voice || voice.listening) return; const t = setTimeout(() => setVoice(null), voice.err ? 7000 : 4500); return () => clearTimeout(t); }, [voice]);
  useWakeLock(!!g && !g.winner && !setup);
  // the same switches as the Cyberpunk Game tab; music only while a match is on the screen
  const playing = !setup && !!g && !g.winner;
  useEffect(() => { audioFor('game'); return () => audioFor('online'); }, []);
  useEffect(() => { if (!playing) return; startMusic('fantasy'); return stopMusic; }, [playing]);
  useEffect(() => { setMenu(false); }, [g?.id, !!g?.winner]);
  const board = !setup && !!g;
  useEffect(() => { document.documentElement.classList.toggle('g-board', board); return () => document.documentElement.classList.remove('g-board'); }, [board]);
  if (setup || !g) {
    return html`<${Setup} onStart=${opts => { saved = { g: newGame(opts), undo: [] }; emit(); setSetup(false); sfx('mturn'); }}
      onCancel=${g && !g.winner ? () => setSetup(false) : null} />`;
  }
  const n = g.players.length;
  const rematch = first => {
    const f = first ?? Math.floor(Math.random() * n);
    saved = { g: newGame({ players: g.players.map(x => ({ ...x })), life: g.start, cmdOn: g.cmdOn, first: f, firstRandom: first == null }), undo: [] }; emit(); sfx('mturn');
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
      ${g.players.map((_, p) => html`<${Panel} key=${g.id + ':' + p} g=${g} p=${p} />`)}
      <div class="g-mid lg-mid">
        <button class="g-round-btn" aria-label="Game menu" onClick=${() => setMenu(true)}>≡</button>
        <div class="g-mid-text" aria-live="polite">${voice
          ? html`<div class=${'lg-voice' + (voice.err ? ' err' : '')}>${voice.listening ? `🎤 ${voice.heard || 'Listening… say e.g. “Anna minus 5”'}` : voice.msg || voice.err}</div>`
          : html`<div class="g-round">Round ${g.round}${g.day ? html` <span title=${g.day === 'day' ? 'Day' : 'Night'}><${Ico} n=${g.day} /></span>` : ''} <span class="lg-who" style=${`color:${tc}`}>${nm(g, g.turn)}’s turn</span></div>
          <div class="g-hint">${g.turns === 1 && g.firstRandom ? `🎲 ${nm(g, g.turn)} goes first (random pick)` : reminder(g) ? reminder(g) : voiceOK() ? 'Hold − / + for 10' : 'Hold − / + for 10'}</div>`}
        </div>
        <${MicButton} cls="g-round-btn lg-mic" label="Say a life change, e.g. Anna minus 5" showHeard=${false}
          onState=${(on, t) => setVoice(on ? { listening: true, heard: t } : v => v)} onHeard=${heard} onError=${e => setVoice({ err: '🎤 ' + e })} />
        <button class="g-round-btn" aria-label="Undo" disabled=${!saved.undo.length} onClick=${undo}>↶</button>
        <button class="lg-next" style=${`--nc:${tc}`} aria-label=${`Next turn: ${nm(g, nextUp(g))}`} onClick=${nextTurn}><b>Next turn</b><small>${nm(g, nextUp(g))} ›</small></button>
      </div>
    </div>
    ${g.winner && html`<${WinOverlay} g=${g} onRematch=${rematch} onNew=${() => setSetup(true)}
      onExit=${() => { closeGame(); dispatchEvent(new Event('deckscan:leave-game')); }} />`}
    ${menu && html`<${Menu} g=${g} onClose=${() => setMenu(false)} onNew=${() => setSetup(true)} />`}
  </div>`;
}
