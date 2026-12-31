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
import { db, GAMES, hasGame } from './data.js';
import { MicButton, voiceOK, numberize, wordSim } from './voice.js';
import { solid, mix } from './dice3d.js';
import { remindersFor } from './reminders.js';
import { sfx, soundOn, setSound, musicOn, setMusic, startMusic, stopMusic, audioFor } from './online/sfx.js';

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
/** Put a finished game away (its result is already in the past games); Game opens on the setup screen next time. */
const closeGame = () => { saved = { g: null, undo: [] }; emit(); };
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
  const b = JSON.parse(before);
  if (g.winner && !b.winner) recordResult(g);
  emit();
  soundFor(b, g);
}
/** The sound of a change (same sounds as Play online). */
function soundFor(b, g) {
  if (g.winner && !b.winner) return sfx('win');
  if (g.overtime && !b.overtime) return sfx('overtime');
  if (g.evN === b.evN) return sfx(g.players.some((x, p) => (x.up || []).length > (b.players[p].up || []).length) ? 'reveal' : 'tick');   // a Legend marked face-up / face-down
  const e = g.ev?.[0] || {};
  if (e.k === 'set') return sfx(cred(g, e.p) >= cred(b, e.p) ? 'up' : 'down');
  sfx({ start: 'turn', roll: 'dice', steal: 'steal', swap: 'swap' }[e.k]);
}
/** The music is the loop of the table picked for Play online. */
const tableMusic = () => startMusic(ls.get('deckscan.online', {}).theme || 'neon');
function undo() {
  if (!saved.undo.length) return;
  sfx('undo');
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
    v: 1, id: Math.random().toString(36).slice(2, 10), startedAt: Date.now(), first,
    players: players.map(({ name, color, deck, deckName }) => ({ name, color, deck: deck || '', deckName: deckName || '' })),
    t: { p: first, n: 1 }, fixer: [DICE.slice(), DICE.slice()], gigs: [[], []], seq: 0,
    rolled: false, starts: [], overtime: false, winner: null, log: [],
  };
  startTurn(g);
  return g;
}
/** Start phase of the turn player (8.6): win check first, then note whether both fixer areas are empty. */
const happened = (g, ev) => { g.ev = [ev]; g.evN = (g.evN || 0) + 1; };
function startTurn(g) {
  const p = g.t.p;
  g.rolled = false;
  happened(g, { k: 'start', p });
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
  happened(g, { k: 'roll', p, d, v });
  if (p === g.t.p) g.rolled = true;
  log(g, `${name(g, p)} rolled in d${d}: ${v}.`);
});
const setVal = (id, v) => act(g => { const f = findDie(g, id); if (!f) return; log(g, `${name(g, f.p)}'s d${f.die.d}: ${f.die.v} → ${v}.`); happened(g, { k: 'set', p: f.p, by: g.t.p, d: f.die.d, v }); f.die.v = v; g.last = id; });
const steal = id => act(g => {
  const f = findDie(g, id); if (!f) return;
  g.gigs[f.p].splice(f.i, 1); g.gigs[other(f.p)].push(f.die); g.last = f.die.id;
  happened(g, { k: 'steal', by: other(f.p), from: f.p, d: f.die.d, v: f.die.v });
  log(g, `${name(g, other(f.p))} stole ${name(g, f.p)}'s ${dieLabel(f.die)}.`);
});
/** Mark a Legend face-up / face-down (its reminders only count while it's face-up). */
const toggleUp = (p, id) => act(g => { const u = new Set(g.players[p].up || []); if (u.has(id)) u.delete(id); else u.add(id); g.players[p].up = [...u]; });
const swap = (idA, idB) => act(g => {
  const a = findDie(g, idA), b = findDie(g, idB); if (!a || !b || a.p === b.p) return;
  g.gigs[a.p][a.i] = b.die; g.gigs[b.p][b.i] = a.die; g.last = a.die.id;
  happened(g, { k: 'swap', by: g.t.p });
  log(g, `Swapped ${name(g, a.p)}'s ${dieLabel(a.die)} with ${name(g, b.p)}'s ${dieLabel(b.die)}.`);
});

// ---------------------------------------------------------------- voice ("steal d8", "add 2 to d4")
// The speaker is the player whose turn it is, unless a name starts the sentence ("Anna steals d8").
// Each player has one die of each size, so owner + size names a die: "my d4", "their d8", "Anna's d6" (or a colour).
const COLOR_WORDS = { red: 'red', read: 'red', blue: 'blue', blew: 'blue', yellow: 'yellow', gold: 'yellow', green: 'green', pink: 'pink', cyan: 'cyan', teal: 'cyan' };
const V_STEAL = /^(steal|steals|stole|stolen|stealing|grab|grabs|grabbed|nick|nicks)$/;
const V_SWAP = /^(swap|swaps|swapped|switch|switches|exchange|exchanges|trade|trades)$/;
const V_ROLL = /^(roll|rolls|rolled|rolling|reroll|rerolls|rerolled)$/;
const V_PLUS = /^(add|adds|plus|raise|raises|increase|increases|up|gain|gains|boost|boosts|pump|pumps|more|higher)$/;
const V_MINUS = /^(remove|removes|minus|lower|lowers|decrease|decreases|down|subtract|subtracts|reduce|reduces|less|drop|drops)$/;
const V_SET = /^(set|sets|make|makes|is|to|equals|becomes|change|changes|at|now)$/;
const WHO_ME = /^(my|mine|me|i|im|own)$/, WHO_RIVAL = /^(your|yours|their|theirs|his|her|hers|rival|rivals|opponent|opponents|enemy|enemys|enemies|other|them)$/;
/** A player named at this word (name sounds-like, possessive "annas" too, or a colour), else -1. */
function playerWord(g, w) {
  if (!w || w.length < 2 || /^\d+$/.test(w) || /^d\d+$/.test(w)) return -1;
  if (COLOR_WORDS[w]) { const p = g.players.findIndex(pl => pl.color === COLOR_WORDS[w]); if (p >= 0) return p; }
  let best = -1, bs = 0;
  g.players.forEach((pl, p) => {
    for (const nw of (pl.name || '').toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length >= 2)) {
      for (const ww of [w, w.replace(/s$/, '')]) { const sc = wordSim(ww, nw); if (sc > bs) { bs = sc; best = p; } }
    }
  });
  return best >= 0 && bs >= (w.length <= 3 ? 0.9 : w.length === 4 ? 0.75 : 0.68) ? best : -1;
}
/** Parse one command against the game; returns { k, … } to apply or { error }. */
export function parseGig(text, g, me = g.t.p) {
  let t = ' ' + numberize(text) + ' ';
  t = t.replace(/\b(?:dee|de|di|d)\s?(4|6|8|10|12|20)\b/g, ' d$1 ').replace(/\b(4|6|8|10|12|20)\s?sided( die| dice)?\b/g, ' d$1 ');
  const w = t.trim().split(/\s+/).filter(Boolean);
  const s = ' ' + w.join(' ') + ' ';
  if (/ (undo|oops|go back|cancel that|take (that|it) back) /.test(s)) return { k: 'undo' };
  if (/ (end|ends|ending|finish|done with)( my| the| this| his| her| their| your)? turn | next turn | pass( the)? turn | turn (is )?over /.test(s)) return { k: 'end', anyway: / (anyway|still|anyways) /.test(s) };
  // a name at the start = who is doing it
  let subj = me;
  for (let i = 0; i < Math.min(2, w.length); i++) { const p = playerWord(g, w[i]); if (p >= 0 && !/^d\d+$/.test(w[i + 1] || '')) { subj = p; break; } }
  const rival = other(subj);
  // dice mentioned, each with whose it is (from the 1–2 words before it)
  const dice = [];
  w.forEach((x, i) => {
    const m = x.match(/^d(4|6|8|10|12|20)$/); if (!m) return;
    // whose: the word right before the die ("my d4", "Anna's d6", "red d10"), skipping "the" / "taken"
    let owner = null, taken = false;
    for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
      const y = w[j];
      if (/^(taken|stolen)$/.test(y)) { taken = true; continue; }
      if (/^(the|a|that)$/.test(y)) continue;
      if (WHO_ME.test(y)) owner = me; else if (WHO_RIVAL.test(y)) owner = other(subj); else { const p = playerWord(g, y); if (p >= 0 && !(j === 0 && subj === p && V_STEAL.test(w[j + 1] || ''))) owner = p; }
      break;
    }
    dice.push({ d: +m[1], owner, taken, at: i });
  });
  const nums = w.map((x, i) => (/^\d+$/.test(x) && !/^d$/.test(w[i - 1] || '') ? +x : null)).filter(x => x != null);
  // "add 1 to it" — the die changed last
  if (!dice.length && w.some(x => /^(it|that|this)$/.test(x)) && g.last != null) { const f = findDie(g, g.last); if (f) dice.push({ d: f.die.d, owner: f.die.o, taken: false, at: -1 }); }
  const has = re => w.some(x => re.test(x));
  const all = [...g.gigs[0], ...g.gigs[1]];
  const where = die => findDie(g, die.id);
  /** The placed die meant by a mention. pref = which area to look in first when no owner was said. */
  const resolve = (m, pref) => {
    const same = all.filter(x => x.d === m.d);
    if (m.owner != null) return same.find(x => x.o === m.owner) || null;
    const inArea = p => g.gigs[p].filter(x => x.d === m.d).sort((a, b) => (a.o === p ? -1 : 1) - (b.o === p ? -1 : 1));
    if (m.taken) return g.gigs[pref].find(x => x.d === m.d && x.o !== pref) || null;
    return inArea(pref)[0] || inArea(other(pref))[0] || null;
  };
  const label = x => `${name(g, x.o)}’s d${x.d}`;
  if (has(V_SWAP)) {
    if (dice.length < 2) return { error: 'Swap which two? Say e.g. “swap my d4 with their d8”.' };
    const a = resolve(dice[0], subj), b = resolve({ ...dice[1], owner: dice[1].owner ?? (a ? null : dice[1].owner) }, a ? other(where(a).p) : rival);
    if (!a || !b) return { error: `There’s no ${!a ? `d${dice[0].d}` : `d${dice[1].d}`} on the table like that.` };
    if (where(a).p === where(b).p) return { error: 'Those two are on the same side — a swap is between the two sides.' };
    return { k: 'swap', a: a.id, b: b.id, msg: `Swapped ${label(a)} (${a.v}) with ${label(b)} (${b.v})` };
  }
  if (has(V_STEAL) || (has(/^(take|takes|took)$/) && dice.length && !nums.length)) {
    if (!dice.length && nums.length === 1 && DICE.includes(nums[0])) dice.push({ d: nums[0], owner: null, taken: false });   // "steal eight"
    if (!dice.length) return { error: 'Steal which die? Say e.g. “steal d8”.' };
    const m = dice[0];
    const back = / back /.test(s);
    const cands = g.gigs[rival].filter(x => x.d === m.d);
    const pick = m.owner != null ? cands.find(x => x.o === m.owner) : back ? cands.find(x => x.o === subj) : (cands.find(x => x.o === rival) || cands[0]);
    if (!pick) return { error: `${name(g, rival)} has no d${m.d}${m.owner != null ? ' like that' : ''} to steal.` };
    return { k: 'steal', id: pick.id, msg: pick.o === subj ? `${name(g, subj)} steals back their d${pick.d} (${pick.v})` : `${name(g, subj)} steals ${label(pick)} (${pick.v})` };
  }
  if (!dice.length) return { error: 'Which die? Say e.g. “steal d8”, “add 2 to d4” or “set d6 to 5”.' };
  const m = dice[0];
  if (has(V_ROLL)) {
    const v = nums[0];
    if (v == null) return { error: `What did the d${m.d} show? Say e.g. “roll d${m.d} ${Math.min(m.d, 5)}”.` };
    if (v < 1 || v > m.d) return { error: `A d${m.d} shows 1–${m.d}, not ${v}.` };
    const p = m.owner ?? subj;
    if (g.fixer[p].includes(m.d)) {
      if (m.d === 20 && g.fixer[p].some(x => x !== 20) && !/ (anyway|card|allowed|lets me) /.test(s)) return { error: 'The d20 comes in last (rule 8.6.5.1.1). If a card lets you, say “roll d20 … anyway”.' };
      return { k: 'roll', p, d: m.d, v, msg: `${name(g, p)} rolled in d${m.d}: ${v}` };
    }
    const x = resolve(m, p);
    if (!x) return { error: `No d${m.d} to roll.` };
    return { k: 'set', id: x.id, v, msg: `${label(x)}: ${x.v} → ${v}` };
  }
  const x = resolve(m, subj);
  if (!x) return { error: g.fixer[m.owner ?? subj].includes(m.d) ? `${name(g, m.owner ?? subj)}’s d${m.d} is still in the fixer area — say “roll d${m.d} 5” to roll it in.` : `There’s no d${m.d} like that on the table.` };
  const plus = has(V_PLUS), minus = has(V_MINUS) || (has(/^(take|takes|took)$/) && nums.length);
  if (plus !== minus) {
    const k = nums[0] ?? 1;
    const v = x.v + (plus ? k : -k);
    if (v < 1 || v > x.d) return { error: `${label(x)} is at ${x.v}: ${plus ? '+' : '−'}${k} would leave its faces (1–${x.d}).` };
    return { k: 'set', id: x.id, v, msg: `${label(x)}: ${x.v} ${plus ? '+' : '−'} ${k} → ${v}` };
  }
  if (nums.length && (has(V_SET) || !plus)) {
    const v = nums[nums.length - 1];
    if (v < 1 || v > x.d) return { error: `A d${x.d} shows 1–${x.d}, not ${v}.` };
    return { k: 'set', id: x.id, v, msg: `${label(x)}: ${x.v} → ${v}` };
  }
  return { error: 'Didn’t get that. Try “steal d8”, “add 2 to d4”, “remove 1 from their d6”, “set d6 to 5”, “roll d10 7”, “swap my d4 with their d8” or “end turn”.' };
}
/** Run what was said (several commands joined by "and" / "then" run one after another). */
function runVoice(alts) {
  const g0 = saved.g;
  const split = t => numberize(t).split(/\s*(?:,|;|\band then\b|\bthen\b|\band\b(?=\s+(?:steal|swap|add|remove|set|roll|raise|lower|increase|decrease|end|take|plus|minus|make)\b))\s*/).filter(Boolean);
  // pick the first alternative whose first command makes sense
  let parts = null;
  for (const a of alts) { const ps = split(a); if (ps.length && !parseGig(ps[0], g0).error) { parts = ps; break; } }
  if (!parts) { const r = parseGig(alts[0], g0); return { err: `“${alts[0]}” — ${r.error || 'didn’t get that.'}` }; }
  const done = [];
  for (const part of parts) {
    const g = saved.g, r = parseGig(part, g);
    if (r.error) return done.length ? { msg: done.join(' · '), err: `then “${part}” — ${r.error}` } : { err: `“${part}” — ${r.error}` };
    if (r.k === 'undo') { if (!saved.undo.length) return { msg: 'Nothing to undo' }; undo(); done.push('↶ Undone'); continue; }
    if (r.k === 'end') {
      if (!g.rolled && g.fixer[g.t.p].length && !r.anyway) return { err: 'No Gig rolled in this turn (rule 8.6.5). Say “end turn anyway” to end it.' };
      act(endTurn); done.push(`⏭ ${name(saved.g, saved.g.t.p)}’s turn`); continue;
    }
    if (r.k === 'roll') rollIn(r.p, r.d, r.v);
    else if (r.k === 'set') setVal(r.id, r.v);
    else if (r.k === 'steal') steal(r.id);
    else if (r.k === 'swap') swap(r.a, r.b);
    done.push(r.msg);
  }
  return { msg: done.join(' · ') };
}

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
  4: 'M50 8 L94 88 L6 88 Z',
  6: 'M12 12 H88 V88 H12 Z',
  8: 'M50 4 L94 50 L50 96 L6 50 Z',
  10: 'M50 4 L95 44 L50 96 L5 44 Z',
  12: 'M50 5 L95 38 L78 93 L22 93 L5 38 Z',
  20: 'M50 3 L93 27 V73 L50 97 L7 73 V27 Z',
};
const inkOn = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255; return 0.299 * r + 0.587 * gg + 0.114 * b > 150 ? '#111' : '#fff'; };
const TEXT_Y = { 4: 63, 6: 52, 8: 50, 10: 50, 12: 50, 20: 50 };
/** A Gig: a dark 3D die with edges in its owner's colour and a big white number, to read from across the table
 *  (25 Dec 2026, "still find it hard to read them from distance"). outline = a die still in the fixer area, flat. */
function Die({ d, v, color, outline = false, size = 52 }) {
  if (outline) {
    return html`<svg class="g-die-svg" viewBox="0 0 100 100" width=${size} height=${size} aria-hidden="true">
      <path d=${SHAPES[d]} fill="none" stroke=${color} stroke-width="5" stroke-linejoin="round" />
      <text x="50" y="62" text-anchor="middle" font-size="26" font-weight="800" fill=${color} font-family="system-ui, sans-serif">d${d}</text></svg>`;
  }
  const fs = (v > 9 ? 60 : 72) * (d === 4 ? 0.82 : 1);
  return html`<svg class="g-die-svg" viewBox="0 0 100 100" width=${size} height=${size} aria-hidden="true">
    ${solid(d).map(f => html`<path d=${f.d} fill=${mix('#0c0d11', color, 0.05 + f.l * 0.2)} stroke=${color} stroke-width="3.4" stroke-linejoin="round" />`)}
    <text x="50" y=${TEXT_Y[d] + fs * 0.355} text-anchor="middle" font-size=${fs} font-weight="900" letter-spacing=${v > 9 ? -3 : 0} font-family="Arial, system-ui, sans-serif"
      fill="#fff" stroke="#0c0d11" stroke-width="11" stroke-linejoin="round" paint-order="stroke">${v}</text>
  </svg>`;
}

// ---------------------------------------------------------------- game switch inside Game
// The same switch as the app's Cyberpunk | Magic switch (it switches the whole app). Each game's match stays saved,
// so switching back continues it; a dot marks the other game when a match there is still going.
const MATCH_KEY = { cyberpunk: KEY, mtg: 'deckscan.mtgGame' };
const matchOn = g => { const x = ls.get(MATCH_KEY[g], null); return !!(x?.g && !x.g.winner); };
export function GamePick({ value, onPick }) {
  const games = Object.keys(GAMES).filter(hasGame);
  if (games.length < 2) return null;
  const what = { cyberpunk: 'Gig dice tracker', mtg: 'Life counter · 2–4 players' };
  return html`<div class="seg g-gamepick" role="tablist" aria-label="Game">${games.map(g => html`<button role="tab" aria-selected=${value === g} class=${value === g ? 'on' : ''}
    onClick=${() => { if (value !== g) { onPick?.(); store.set({ game: g }); } }}>
    <b>${GAMES[g].name}${value !== g && matchOn(g) ? html` <i class="g-gp-dot" title="game in progress"></i>` : ''}</b><small>${value !== g && matchOn(g) ? 'game in progress' : what[g]}</small></button>`)}</div>`;
}

// ---------------------------------------------------------------- views
export function useWakeLock(on) {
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

// What the cards do to a placed Gig (all Cyberpunk cards checked 13 Dec 2026): increase by up to 2/3/4/5/6
// (Dexter, La Llorona, Industrial Assembly, V, 6th Street Recruits), decrease by up to 2/3 (Dying Night, Wakako, Jackie,
// Trust No One), adjust by 1 (Muamar, Dexter, Afterparty, Zetatech Faceplate), set to another Gig's value
// (Peace Offering, Padre). Rolling in is the only time you pick a number from scratch.
const DOWN = [-1, -2, -3], UP = [1, 2, 3, 4, 5, 6];

/** Number grid for rolling in; for a placed Gig: + / −, another Gig's value, exact value, and Steal / Swap as a backup to dragging. */
function Picker({ g, pick, onClose, onSwapStart }) {
  const [exact, setExact] = useState(false);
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
  const to = v => { setVal(die.id, v); onClose(); };
  const adj = k => {
    const nv = die.v + k, ok = nv >= 1 && nv <= die.d;
    return html`<button class=${'g-adj-btn' + (k < 0 ? ' down' : ' up')} disabled=${!ok} onClick=${() => to(nv)}>
      <b>${k < 0 ? '−' + -k : '+' + k}</b><small>${ok ? '= ' + nv : '—'}</small></button>`;
  };
  // other Gigs' values this die can take (Peace Offering, Padre); a d6 can't become 8 (rule 6.5.1)
  const seen = new Set();
  const match = [0, 1].flatMap(q => g.gigs[q].filter(x => x.id !== die.id).map(x => ({ x, q })))
    .filter(({ x }) => x.v !== die.v && x.v <= die.d && !seen.has(x.v) && seen.add(x.v))
    .sort((a, b) => a.x.v - b.x.v);
  return html`<div class="g-pick" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class="g-pick-box">
      <div class="g-pick-head"><b>${die.o !== p ? `${name(g, die.o)}'s ` : ''}d${die.d}</b> showing <b>${die.v}</b><button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
      <div class="g-adj">
        <div class="g-adj-row"><span class="g-adj-lab down" aria-hidden="true">▼<small>lower</small></span>${DOWN.map(adj)}</div>
        <div class="g-adj-row"><span class="g-adj-lab up" aria-hidden="true">▲<small>raise</small></span>${UP.slice(0, 3).map(adj)}</div>
        <div class="g-adj-row"><span class="g-adj-lab" aria-hidden="true"></span>${UP.slice(3).map(adj)}</div>
      </div>
      ${match.length > 0 && html`<div class="g-pick-sub">Same value as another Gig <span>(Peace Offering, Padre)</span></div>
        <div class="g-match">${match.map(({ x }) => html`<button onClick=${() => to(x.v)} style=${`--oc:${color(x.o)}`}><b>${x.v}</b><small>${name(g, x.o)}'s d${x.d}</small></button>`)}</div>`}
      <button class="g-exact" onClick=${() => setExact(!exact)} aria-expanded=${exact}>Set an exact value ${exact ? '▴' : '▾'}</button>
      ${exact && html`<div class=${'g-nums n' + die.d}>${Array.from({ length: die.d }, (_, i) => i + 1).map(v => html`<button class=${v === die.v ? 'on' : ''} style=${`--pc:${color(die.o)}`} disabled=${v === die.v} onClick=${() => to(v)}>${v}</button>`)}</div>`}
      <div class="g-pick-small" style=${`--rc:${rc}`}>
        <span>Drag the die to steal or swap — or</span>
        <button onClick=${() => { steal(die.id); onClose(); }}>${name(g, rival)} steals it${die.o === rival ? ' back' : ''}</button>
        ${g.gigs[rival].length > 0 && html`<button onClick=${() => { onSwapStart(die.id); onClose(); }}>Swap…</button>`}
      </div>
    </div></div>`;
}

function Half({ g, p, pick, setPick, swapFrom, setSwapFrom, confirmEnd, setConfirmEnd, drag, onPress }) {
  const pl = g.players[p], color = GAME_COLORS[pl.color] || GAME_COLORS.yellow;
  const active = g.t.p === p && !g.winner;
  const deck = pl.deck ? store.state.decks?.[pl.deck] : null;
  const rem = remindersFor(g, p, deck, name);
  const [seen, setSeen] = useState(0);   // the event number whose reminder was closed
  const up = new Set(pl.up || []);
  const legendCards = (deck?.legends || []).map(id => db.cardById.get(id)).filter(Boolean);
  const shortName = c => { const w = c.n.split(' '); return w.length > 1 && w[0].length >= 3 && w[0] !== w[1] ? w[0] : c.n; };
  const gigs = g.gigs[p], fixer = g.fixer[p];
  const counts = {}; for (const d of gigs) counts[d.v] = (counts[d.v] || 0) + 1;
  const pairs = Object.values(counts).reduce((a, n) => a + Math.floor(n / 2), 0);
  const needRoll = active && !g.rolled && fixer.length > 0;
  const tapGig = d => {
    if (g.winner) return;
    if (swapFrom != null) { const a = findDie(g, swapFrom); if (a && a.p !== p) { swap(swapFrom, d.id); setSwapFrom(null); } return; }
    sfx('tick'); setPick({ kind: 'gig', id: d.id, p });
  };
  const tapFixer = d => {
    if (g.winner) return;
    sfx('tick');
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
      const W = el.clientWidth - 2, H = el.clientHeight;   // 2 px to spare: a row that fits to the last pixel can still wrap
      if (W <= 0 || !H) return;
      const nm = mine.length, nt = taken.length;
      const BOX_H = 27, BOX_W = 15, GAP = 8, EMPTY_H = 40, EMPTY_W = 96;   // the box's label row + padding + border; gap; the empty drop box
      const dw = s => Math.max(s + 10, s < 56 ? 56 : 71), dh = s => s + (s < 56 ? 17 : 21);   // picture or label ("d20 MAX"), whichever is wider
      const rows = (n, w, s) => (n ? Math.ceil(n / Math.max(1, Math.floor((w + 6) / dw(s)))) : 0);
      const block = (r, s) => (r ? r * dh(s) + (r - 1) * 4 : 0);
      const labelW = takenLabel.length * 6.8;
      for (let s = 124; s >= 22; s -= 2) {
        if (nm && nt && nm * dw(s) - 6 + GAP + Math.max(nt * dw(s) - 6, labelW) + BOX_W <= W && dh(s) + BOX_H <= H) return setLay({ s, inline: true });
        // nothing taken yet: the empty drop box can sit beside your dice (saves height on small phones)
        if (nm && !nt && nm * dw(s) - 6 + GAP + EMPTY_W <= W && dh(s) <= H && block(rows(nm, W, s), s) + EMPTY_H + GAP > H) return setLay({ s, inline: true });
        const h = block(rows(nm, W, s), s) + (nt ? block(rows(nt, W - BOX_W, s), s) + BOX_H : EMPTY_H) + (nm ? GAP : 0);
        if (h <= H) return setLay({ s, inline: false });
      }
      setLay({ s: 22, inline: false });
    };
    fit();
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, [mine.length, taken.length, takenLabel]);
  // The numbers above are an estimate (labels, larger text on the phone, a scroll bar …): measure the real thing and go down until nothing is cut off.
  useEffect(() => {
    const el = gigRef.current; if (!el || lay.s <= 22) return;
    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) setLay(l => ({ ...l, s: Math.max(22, l.s - 2) }));
  }, [lay, takenLabel, mine.length]);
  const dieBtn = d => {
    const own = GAME_COLORS[g.players[d.o].color] || color;
    const mark = d.v === d.d ? 'max' : d.v === 1 ? 'min' : '';
    const tag = mark || (counts[d.v] > 1 ? 'pair' : '');
    const dz = drag && (drag.id === d.id ? ' dragging' : drag.fromP !== p ? ' swap-able' + (drag.target?.id === d.id ? ' swap-on' : '') : '');
    return html`<button key=${`${d.id}:${d.v}`} data-id=${d.id} class=${'g-die' + (swapFrom === d.id ? ' picked' : '') + (g.last === d.id ? ' last' : '') + (dz || '')}
      onPointerDown=${e => onPress(e, d, p)} onClick=${e => { if (e.currentTarget.dataset.dragged) return; tapGig(d); }}
      aria-label=${`${d.o !== p ? name(g, d.o) + "'s " : ''}d${d.d} showing ${d.v}${tag ? ', ' + tag : ''}`}>
      <${Die} d=${d.d} v=${d.v} color=${own} size=${size} />
      <small>d${d.d}${tag && html`<i class=${'g-tag ' + tag}>${tag === 'pair' ? '×2' : tag}</i>`}</small>
    </button>`;
  };
  const dropAble = drag && drag.fromP !== p, dropOn = dropAble && drag.target?.kind === 'steal' && drag.target.p === p;
  return html`<section data-p=${p} class=${`g-half ${p === 1 ? 'top' : 'bottom'} ${active ? 'active' : ''}${dropAble ? ' drop-able' : ''}${dropOn ? ' drop-on' : ''}`} style=${`--pc:${color};--pc-ink:${inkOn(color)}`}>
    ${dropAble && html`<div class="g-drop-hint">${dropOn ? `Let go — ${name(g, p)} steals it` : drag.target?.kind === 'swap' ? 'Let go — swap these two dice' : 'Drop here to steal · on a die to swap'}</div>`}
    <div class="g-stats">
      <div class="g-cred"><b>${cred(g, p)}</b><span>Street Cred</span></div>
      <div class="g-count">
        <div class="g-name"><i style=${`background:${color}`}></i>${name(g, p)}${g.first === p ? html`<small> · 1st</small>` : ''}
          ${deck && html`<button class=${'g-tips-btn' + (rem.now.length ? ' has' : '')} aria-label="Reminders from your deck" onClick=${() => setPick({ kind: 'tips', p })}>💡${rem.now.length ? ' ' + rem.now.length : ''}</button>`}</div>
        <div class="g-pips" aria-label=${`${gigs.length} of 7 Gigs`}>${Array.from({ length: Math.max(7, gigs.length) }, (_, i) => html`<i class=${i < gigs.length ? 'on' : ''}></i>`)}<span>${gigs.length}/7</span>${pairs > 0 && html`<em>${pairs} pair${pairs > 1 ? 's' : ''}</em>`}</div>
      </div>
      ${active ? html`<button class="g-end" onClick=${end}>End turn</button>`
        : !g.winner ? html`<div class="g-wait">Waiting</div>` : ''}
    </div>
    ${legendCards.length > 0 && html`<div class="g-leg-row"><span class="g-leg-label">Legends<small>tap face-up</small></span>
      ${legendCards.map(c => html`<button class=${'g-leg' + (up.has(c.id) ? ' on' : '')} aria-pressed=${up.has(c.id)} title=${c.n}
        aria-label=${`${c.n}: ${up.has(c.id) ? 'face-up' : 'face-down'}`} onClick=${() => toggleUp(p, c.id)}>${up.has(c.id) ? '✓ ' : ''}${shortName(c)}</button>`)}</div>`}
    ${rem.on.length > 0 && seen !== g.evN && !g.winner && html`<div class="g-remind">${rem.on.map(t => html`<div>💡 ${t}</div>`)}
      <button class="g-remind-x" aria-label="Close" onClick=${() => setSeen(g.evN)}>✕</button></div>`}
    <div class=${'g-gigs' + (swapTarget ? ' swapping' : '') + (lay.inline ? ' inline' : '') + (size < 56 ? ' tight' : '')} ref=${gigRef}>
      ${mine.length > 0 && html`<div class="g-group">${mine.map(dieBtn)}</div>`}
      ${taken.length > 0 ? html`<div class=${'g-group g-taken' + (dropOn ? ' on' : '')} style=${`--oc:${rivalColor}`}>
          <div class="g-taken-label">${takenLabel}</div>${taken.map(dieBtn)}</div>`
        : html`<div class=${'g-taken empty' + (dropOn ? ' on' : '')} style=${`--oc:${rivalColor}`}>${!gigs.length ? 'No Gigs yet · ' : ''}Drag ${name(g, other(p))}'s dice here to steal</div>`}
    </div>
    <div class=${'g-fixer' + (needRoll ? ' need' : '') + (fixer.length ? '' : ' empty')}>
      <span class="g-fix-label">${fixer.length ? (needRoll ? 'Roll in:' : 'Fixer') : 'Fixer area empty'}</span>
      ${fixer.map(d => html`<button class=${'g-fdie' + (d === 20 && fixer.some(x => x !== 20) ? ' locked' : '')} onClick=${() => tapFixer(d)} aria-label=${`Roll in d${d}`}><${Die} d=${d} color=${color} outline size=${40} /></button>`)}
    </div>
    ${pick && pick.p === p && pick.kind === 'tips' && html`<${Tips} g=${g} p=${p} deck=${deck} rem=${rem} onClose=${() => setPick(null)} />`}
    ${pick && pick.p === p && pick.kind !== 'tips' && (pick.kind === 'd20'
      ? html`<div class="g-pick" onClick=${e => e.target === e.currentTarget && setPick(null)}><div class="g-pick-box">
          <div class="g-pick-head">The d20 comes in last<button class="g-x" aria-label="Close" onClick=${() => setPick(null)}>✕</button></div>
          <p class="small">You can only roll in the d20 when it's the last die in your fixer area (rule 8.6.5.1.1).</p>
          <button class="btn small" onClick=${() => setPick({ kind: 'fixer', p, d: 20 })}>A card lets me — take it anyway</button></div></div>`
      : html`<${Picker} key=${pick.kind + (pick.id || pick.d)} g=${g} pick=${pick} onClose=${() => setPick(null)} onSwapStart=${setSwapFrom} />`)}
    ${confirmEnd === p && html`<div class="g-pick" onClick=${e => e.target === e.currentTarget && setConfirmEnd(null)}><div class="g-pick-box">
      <div class="g-pick-head">You haven't rolled in a Gig</div>
      <p class="small">Rolling in a Gig from your fixer area is a must at the start of every turn (rule 8.6.5).</p>
      <div class="g-pick-acts"><button class="btn small primary" onClick=${() => setConfirmEnd(null)}>Roll in first</button>
        <button class="btn small" onClick=${() => { setConfirmEnd(null); act(endTurn); }}>End turn anyway</button></div></div></div>`}
  </section>`;
}

/** 💡 Reminders from a player's deck: mark face-up Legends, what just happened, what's true right now. */
function Tips({ g, p, deck, rem, onClose }) {
  const up = new Set(g.players[p].up || []);
  const legends = (deck.legends || []).map(id => db.cardById.get(id)).filter(Boolean);
  return html`<div class="g-pick" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class="g-pick-box">
      <div class="g-pick-head">💡 <b>${deck.name}</b><button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
      ${legends.length > 0 && html`<div class="g-pick-sub">Your Legends — tap the ones that are face-up</div>
        <div class="g-legends">${legends.map(c => html`<button class=${up.has(c.id) ? 'on' : ''} aria-pressed=${up.has(c.id)} onClick=${() => toggleUp(p, c.id)}>
          <b>${c.n}</b><small>${up.has(c.id) ? 'face-up ✓' : 'face-down'}</small></button>`)}</div>`}
      ${rem.on.length > 0 && html`<div class="g-pick-sub">Just happened</div><ul class="g-tips now">${rem.on.map(t => html`<li>${t}</li>`)}</ul>`}
      <div class="g-pick-sub">Right now</div>
      ${rem.now.length ? html`<ul class="g-tips">${rem.now.map(t => html`<li>${t}</li>`)}</ul>` : html`<p class="small muted">Nothing from this deck depends on the dice right now.</p>`}
      <p class="small muted">From the card texts. Units, Programs and Gear only count if they're in your hand or on the field — the app can't see that.</p>
    </div></div>`;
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
  return `Tap a Gig to + / − it · drag it across to steal or swap · ${left} left to roll in`;
}

function WinOverlay({ g, onRematch, onNew, onExit }) {
  const [again, setAgain] = useState(false);
  const w = g.winner, pl = g.players[w.p], color = GAME_COLORS[pl.color] || GAME_COLORS.yellow;
  const msg = html`<div class="g-win-msg"><div class="g-trophy">🏆</div><b>${name(g, w.p)} wins!</b><span>${w.reason} · round ${roundOf(g)}</span></div>`;
  return html`<div class="g-win" style=${`--pc:${color}`}>
    <div class="g-win-half top">${msg}</div>
    <div class="g-win-acts">${again
      ? html`<span class="small">Who goes first?</span>${[0, 1].map(p => html`<button class="btn primary" onClick=${() => onRematch(p)}>${name(g, p)}</button>`)}<button class="btn" onClick=${() => setAgain(false)}>Back</button>`
      : html`<button class="btn primary" onClick=${() => setAgain(true)}>Rematch</button>
      <button class="btn" onClick=${onNew}>New game</button>
      <button class="btn" onClick=${undo}>Undo</button>
      <button class="btn g-exit" onClick=${onExit}>Exit ✕</button>`}
    </div>
    <div class="g-win-half">${msg}</div>
  </div>`;
}

function Menu({ g, onClose, onNew, onLog }) {
  const [declare, setDeclare] = useState(false);
  const [, redraw] = useState(0);
  return html`<div class="g-menu" onClick=${e => e.target === e.currentTarget && onClose()}><div class="g-menu-box">
    <div class="g-pick-head">Game<button class="g-x" aria-label="Close" onClick=${onClose}>✕</button></div>
    <${GamePick} value="cyberpunk" onPick=${onClose} />
    <button class="btn" onClick=${() => { onClose(); dispatchEvent(new Event('deckscan:menu')); }}>☰ App menu (Scan, Library, Decks…)</button>
    <button class="btn" onClick=${() => { onClose(); dispatchEvent(new CustomEvent('deckscan:peek', { detail: { lookup: true, game: 'cyberpunk', flip: false } })); }}>🔍 Look up a card (type or say it)</button>
    <button class="btn" onClick=${() => { onLog(); onClose(); }}>Game log</button>
    <div class="g-audio">
      <button class="btn" aria-pressed=${soundOn()} onClick=${() => { setSound(!soundOn()); if (soundOn()) { sfx('turn'); if (!g.winner) tableMusic(); } else stopMusic(); redraw(n => n + 1); }}>Sounds: ${soundOn() ? 'on' : 'off'}</button>
      <button class="btn" aria-pressed=${soundOn() && musicOn()} disabled=${!soundOn()} onClick=${() => { setMusic(!musicOn()); if (musicOn() && !g.winner) tableMusic(); else stopMusic(); redraw(n => n + 1); }}>Music: ${soundOn() && musicOn() ? 'on' : 'off'}</button></div>
    ${[0, 1].some(p => g.players[p].deck) ? html`<div class="g-deck-btns">${[0, 1].filter(p => g.players[p].deck).map(p => html`
      <button class="btn g-deck-btn" style=${`--pc:${GAME_COLORS[g.players[p].color] || GAME_COLORS.yellow}`}
        onClick=${() => { onClose(); dispatchEvent(new CustomEvent('deckscan:peek', { detail: { deck: g.players[p].deck, player: name(g, p), flip: p === 1 } })); }}>
        <span>📖 ${name(g, p)}’s deck: <b>${g.players[p].deckName || 'deck'}</b></span><small>guide + cards</small></button>`)}</div>`
      : html`<p class="small muted">Pick each player's deck when you start a game to open its guide and cards here.</p>`}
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
  const decks = Object.values(store.state.decks || {}).filter(d => (d.game || 'cyberpunk') === 'cyberpunk').sort((a, b) => a.name.localeCompare(b.name));
  // last time's names, colours and decks (a deck deleted since then is dropped)
  const [players, setPlayers] = useState(() => (last?.players || [{ name: 'Me', color: 'yellow', deck: '' }, { name: 'Friend', color: 'red', deck: '' }])
    .map(x => ({ ...x, deck: decks.some(d => d.id === x.deck) ? x.deck : '' })));
  const [first, setFirst] = useState(null);
  const upd = (p, k, v) => setPlayers(ps => ps.map((x, i) => (i === p ? { ...x, [k]: v } : x)));
  const start = () => {
    const pl = players.map(x => ({ ...x, name: x.name.trim() || 'Player', deckName: decks.find(d => d.id === x.deck)?.name || '' }));
    ls.set(SETUP, { players: pl.map(({ name, color, deck }) => ({ name, color, deck })) });
    onStart(pl, first);
  };
  return html`<div class="page g-setup">
    <${GamePick} value="cyberpunk" />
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

/** Deleting finished games (both games' lists): one by one, or all of them. They're only on this device. */
export function delPast(key, id) {
  if (!confirm('Delete this game from the history? It can\'t be undone.')) return false;
  ls.set(key, ls.get(key, []).filter(x => x.id !== id)); return true;
}
export function delAllPast(key, what = 'finished') {
  const n = ls.get(key, []).length;
  if (!n || !confirm(`Delete ${n === 1 ? `the only ${what} game` : `all ${n} ${what} games`}? The decks' wins and losses here go too. It can't be undone.`)) return false;
  ls.set(key, null); return true;
}

function PastGames() {
  const [, redraw] = useState(0), again = ok => ok && redraw(n => n + 1);
  const list = pastGames();
  if (!list.length) return null;
  const fmt = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  // wins per deck name
  const rec = {};
  for (const x of list) x.players.forEach((pl, p) => { if (!pl.deckName) return; const r = (rec[pl.deckName] ||= { w: 0, l: 0 }); x.winner === p ? r.w++ : r.l++; });
  return html`<div class="row"><h4 class="grow">Finished games</h4><button class="btn small" onClick=${() => again(delAllPast(HIST))}>Delete all</button></div>
    ${Object.keys(rec).length > 0 && html`<p class="small muted">Decks: ${Object.entries(rec).map(([n, r]) => `${n} ${r.w}–${r.l}`).join(' · ')}</p>`}
    <div class="list">${list.slice(0, 30).map(x => {
      const w = x.players[x.winner], l = x.players[1 - x.winner];
      return html`<div class="list-row g-past"><span class="grow left">
        <b><i class="g-dot" style=${`background:${GAME_COLORS[w.color]}`}></i>${w.name}</b> beat ${l.name}
        <div class="small muted">${fmt(x.at)} · ${x.rounds} rounds${x.overtime ? ' · overtime' : ''} · Gigs ${w.gigs}–${l.gigs}${w.deckName || l.deckName ? ` · ${w.deckName || '?'} vs ${l.deckName || '?'}` : ''}</div></span>
        <button class="icon-btn" aria-label="Delete this game" onClick=${() => again(delPast(HIST, x.id))}>Delete</button></div>`;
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
  const [voice, setVoice] = useState(null);   // { listening, heard } | { msg, err }
  useEffect(() => { if (!voice || voice.listening) return; const t = setTimeout(() => setVoice(null), voice.err ? 7000 : 4500); return () => clearTimeout(t); }, [voice]);
  // Dragging a Gig: into the other half = that player steals it; onto one of the other half's dice = swap.
  // A press only becomes a drag after 10 px, so a tap still opens the + / − menu.
  const [drag, setDrag] = useState(null);   // { id, fromP, x, y, target: { kind: 'steal', p } | { kind: 'swap', id } | null }
  const dragRef = useRef(null);
  const targetAt = (x, y, fromP) => {
    const el = document.elementFromPoint(x, y);
    const dieEl = el?.closest?.('.g-die[data-id]'), half = el?.closest?.('.g-half[data-p]');
    if (!half || +half.dataset.p === fromP) return null;
    return dieEl ? { kind: 'swap', id: +dieEl.dataset.id } : { kind: 'steal', p: +half.dataset.p };
  };
  const onPress = (e, d, p) => {
    if (g?.winner || (e.button != null && e.button > 0)) return;
    const st = { id: d.id, fromP: p, x0: e.clientX, y0: e.clientY, pid: e.pointerId, el: e.currentTarget, active: false };
    dragRef.current = st;
    const move = ev => {
      const s = dragRef.current; if (!s || ev.pointerId !== s.pid) return;
      if (!s.active) {
        if (Math.hypot(ev.clientX - s.x0, ev.clientY - s.y0) < 10) return;
        s.active = true; setPick(null); setSwapFrom(null);
      }
      ev.preventDefault();
      setDrag({ id: s.id, fromP: s.fromP, x: ev.clientX, y: ev.clientY, target: targetAt(ev.clientX, ev.clientY, s.fromP) });
    };
    const up = ev => {
      const s = dragRef.current; if (!s || ev.pointerId !== s.pid) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      dragRef.current = null;
      if (!s.active) return;
      s.el.dataset.dragged = '1'; setTimeout(() => { delete s.el.dataset.dragged; }, 400);   // no menu from the click after a drag
      const t = ev.type === 'pointerup' ? targetAt(ev.clientX, ev.clientY, s.fromP) : null;
      setDrag(null);
      if (t?.kind === 'steal') steal(s.id);
      else if (t?.kind === 'swap') swap(s.id, t.id);
    };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  useWakeLock(!!g && !g.winner && !setup);
  // sounds and music with this mode's own switches; the music plays only while a match is on the screen
  const playing = !setup && !!g && !g.winner;
  useEffect(() => { audioFor('game'); return () => audioFor('online'); }, []);
  useEffect(() => { if (!playing) return; tableMusic(); return stopMusic; }, [playing]);
  useEffect(() => { setPick(null); setSwapFrom(null); setConfirmEnd(null); }, [g?.t?.n, g?.winner, g?.id]);
  useEffect(() => { setMenu(false); setShowLog(false); setDrag(null); dragRef.current = null; }, [g?.id]);
  // The board uses the whole screen: the app's top bar hides (the ☰ menu is in the Game menu, or swipe from the left edge).
  const board = !setup && !!g;
  useEffect(() => { document.documentElement.classList.toggle('g-board', board); return () => document.documentElement.classList.remove('g-board'); }, [board]);
  if (setup || !g) {
    return html`<${Setup} onStart=${(players, first) => { saved = { g: newGame({ players, first }), undo: [] }; emit(); setSetup(false); sfx('turn'); }}
      onCancel=${g && !g.winner ? () => setSetup(false) : null} />`;
  }
  const rematch = first => { saved = { g: newGame({ players: g.players.map(x => ({ ...x })), first }), undo: [] }; emit(); sfx('turn'); };
  const hint = hintFor(g, swapFrom);
  return html`<div class="game">
    <${Half} key=${g.id + ':1'} g=${g} p=${1} pick=${pick} setPick=${setPick} swapFrom=${swapFrom} setSwapFrom=${setSwapFrom} confirmEnd=${confirmEnd} setConfirmEnd=${setConfirmEnd} drag=${drag} onPress=${onPress} />
    <div class=${'g-mid' + (g.overtime ? ' ot' : '')}>
      <button class="g-round-btn" aria-label="Game menu" onClick=${() => setMenu(true)}>≡</button>
      <div class="g-mid-text" aria-live="polite">
        ${voice ? html`<div class=${'lg-voice' + (voice.err && !voice.msg ? ' err' : '')}>${voice.listening ? `🎤 ${voice.heard || 'Listening… e.g. “steal d8”, “add 2 to d4”'}` : html`${voice.msg ? `🎤 ${voice.msg}` : ''}${voice.err ? html`<div class="lg-voice err">🎤 ${voice.err}</div>` : ''}`}</div>`
        : html`<div class="g-round">${g.overtime ? 'OVERTIME · ' : ''}Round ${roundOf(g)} · <span style=${`color:${GAME_COLORS[g.players[g.t.p].color]}`}>${name(g, g.t.p)}</span> · turn ${turnsOf(g, g.t.p)}</div>
        ${hint && html`<div class="g-hint">${hint}${swapFrom != null ? html` <button class="g-link" onClick=${() => setSwapFrom(null)}>cancel</button>` : ''}</div>`}`}
      </div>
      ${!g.winner && html`<${MicButton} cls="g-round-btn lg-mic" label="Say a move, e.g. steal d8 or add 2 to d4" showHeard=${false}
        onState=${(on, t) => setVoice(on ? { listening: true, heard: t } : v => v)} onHeard=${alts => setVoice(runVoice(alts))} onError=${e => setVoice({ err: e })} />`}
      <button class="g-round-btn" aria-label="Undo" disabled=${!saved.undo.length} onClick=${undo}>↶</button>
    </div>
    <${Half} key=${g.id + ':0'} g=${g} p=${0} pick=${pick} setPick=${setPick} swapFrom=${swapFrom} setSwapFrom=${setSwapFrom} confirmEnd=${confirmEnd} setConfirmEnd=${setConfirmEnd} drag=${drag} onPress=${onPress} />
    ${drag && (() => { const f = findDie(g, drag.id); if (!f) return null; const c = GAME_COLORS[g.players[f.die.o].color] || GAME_COLORS.yellow;
      return html`<div class="g-ghost" style=${`left:${drag.x}px;top:${drag.y}px;--rot:${drag.fromP === 0 ? 180 : 0}deg`}><${Die} d=${f.die.d} v=${f.die.v} color=${c} size=${96} /></div>`; })()}
    ${g.winner && html`<${WinOverlay} g=${g} onRematch=${rematch} onNew=${() => setSetup(true)}
      onExit=${() => { closeGame(); dispatchEvent(new Event('deckscan:leave-game')); }} />`}
    ${menu && html`<${Menu} g=${g} onClose=${() => setMenu(false)} onNew=${() => setSetup(true)} onLog=${() => setShowLog(true)} />`}
    ${showLog && html`<${GameLog} g=${g} onClose=${() => setShowLog(false)} />`}
  </div>`;
}
