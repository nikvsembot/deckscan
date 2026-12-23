// Cyberpunk TCG rules engine for online play (Deckscan).
// Deterministic: both phones build the same Game from the same setup and replay the same answers,
// so shuffles, dice and every effect come out identical. The whole game is one generator that
// yields "asks" (a decision for one player) and is resumed with that player's answer (an index,
// a list of indexes, a boolean or a number). Rule numbers refer to the official Comprehensive Rules.

export const ENGINE_V = 3;   // 3: you choose which Legend turns to pay (23 Dec 2026); games made with 2 keep playing by 2.  // 2: decks are built in sorted card order (20 Dec 2026)

const END = Symbol('game over');
const DICE = [4, 6, 8, 10, 12, 20];

function hash(s) { let h = 2166136261 >>> 0; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Game {
  /**
   * @param setup { seed, players: [{ name, legends: [cardId×3], main: { cardId: n } }] }
   * @param lib { cards: Map(cardId → { n, s, t, c, cost, pw, ram, tags, eddie }), scripts: { cardId: script } }
   */
  constructor(setup, lib) {
    this.v = setup.v || ENGINE_V;
    this.setup = setup;
    this.C = lib.cards; this.S = lib.scripts || {};
    this.rand = mulberry(hash(setup.seed));
    this.objs = {}; this.nid = 0;
    this.mods = []; this.pending = []; this.flags = {}; this.logs = []; this.seq = 0; this.fxs = [];
    this.turn = 0; this.turnN = 0; this.first = 0; this.streak = 0; this.overtime = false;
    this.phase = 'setup'; this.winner = null; this.reason = ''; this.attack = null; this.fight = null;
    this.P = setup.players.map((p, i) => ({ i, name: p.name || `Player ${i + 1}`, deck: [], hand: [], field: [], legends: [], eddies: [], trash: [], removed: [], fixer: [], gigs: [], sold: -1, called: -1 }));
    this.ask = null; this.answers = [];
    this.co = this.run();
    this.next(undefined);
  }

  // ───────────────────────── driving the game ─────────────────────────
  next(input) {
    const r = this.co.next(input);
    this.ask = r.done ? null : r.value;
    if (this.ask) this.ask.n = this.answers.length;
  }
  /** Answer the current ask. Returns '' if accepted, else the reason it was refused. */
  act(who, ans) {
    const a = this.ask;
    if (!a) return 'The game is over.';
    if (who !== a.who) return 'Not your decision.';
    const bad = checkAnswer(a, ans);
    if (bad) return bad;
    this.answers.push({ who, ans });
    this.next(ans);
    return '';
  }
  /** Recompute the open main/react options (after a state change outside the game, e.g. in tests). */
  refresh() { const a = this.ask; if (a?.type === 'main') a.options = this.mainOptions(a.who); else if (a?.type === 'react') a.options = this.reactOptions(a.who); }
  concede(who) {
    if (this.winner != null) return;
    this.winner = 1 - who; this.reason = `${this.P[who].name} conceded`; this.log(`🏳️ ${this.P[who].name} concedes.`);
    this.ask = null; this.phase = 'over';
  }

  *run() {
    try {
      yield* this.doSetup();
      for (;;) yield* this.doTurn();
    } catch (e) {
      if (e !== END) throw e;
      this.phase = 'over';
    }
  }

  /** A short fingerprint of everything both phones must agree on (zones, dice, the open decision). Every move
   *  carries the sender's fingerprint, so a difference is caught at the first move instead of showing wrong cards. */
  stateHash() {
    const id = u => { const o = this.objs[u]; return o ? o.id + (o.spent ? '*' : '') + (o.up ? '^' : '') + (o.lag ? '~' : '') : String(u); };
    const z = this.P.map(P => [P.deck, P.hand, P.field, P.legends, P.eddies, P.trash, P.removed].map(a => a.map(id).join(',')).join('|')
      + '|' + P.gigs.map(d => d.d + ':' + d.v).join(',') + '|' + P.fixer.map(d => d.d).join(','));
    const a = this.ask;
    const sig = !a ? '' : `${a.who}:${a.type}:` + (a.options || []).map(o => (typeof o === 'string' ? o : `${o.k}:${o.uid ? id(o.uid) : ''}:${o.ai ?? ''}`)).join(',')
      + ':' + (a.from || []).map(x => (typeof x === 'string' ? id(x) : JSON.stringify(x))).join(',') + `:${a.min ?? ''}-${a.max ?? ''}`;
    return hash(z.join('#') + '#' + sig + '#' + this.turnN).toString(36);
  }

  // ───────────────────────── helpers: cards, zones ─────────────────────────
  log(t) { this.logs.push({ n: ++this.seq, turn: this.turnN, t }); }
  /** What just happened, for the screen's animations (never read by the rules). log = last log line before it. */
  fx(e) { this.fxs.push({ n: this.fxs.length + 1, log: this.seq, turn: this.turnN, ...e }); }
  card(o) { return this.C.get(typeof o === 'string' ? this.objs[o].id : o.id) || {}; }
  o(uid) { return this.objs[uid]; }
  script(o) { return this.S[o.id] || {}; }
  name(o) { const c = this.card(o); return c.s ? `${c.n} — ${c.s}` : c.n || o.id; }
  rival(p) { return 1 - p; }
  isType(o, t) { const c = this.card(o); return t === 'Unit' ? (c.t === 'Unit' || (c.t === 'Legend' && o.zone === 'field')) : c.t === t; }
  hasTag(o, tag) { return (this.card(o).tags || []).some(x => x.toUpperCase() === tag.toUpperCase()); }
  named(o, nm) { const n = (this.card(o).n || '').toUpperCase(); return n === nm.toUpperCase() || n.split(' & ').includes(nm.toUpperCase()); }
  cost(o) { const c = this.card(o).cost; return c == null ? null : c; }
  units(p) { return this.P[p].field.map(u => this.objs[u]); }
  allUnits() { return [...this.units(0), ...this.units(1)]; }
  legendsOf(p) { return this.P[p].legends.map(u => this.objs[u]); }
  gearOf(o) { return (o.gear || []).map(u => this.objs[u]); }
  holder(gear) { return gear.on ? this.objs[gear.on] : null; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  roll(d) { return 1 + Math.floor(this.rand() * d); }
  once(key) { const k = `${key}@${this.turnN}`; if (this.flags[k]) return false; this.flags[k] = true; return true; }
  didThisTurn(key) { return !!this.flags[`${key}@${this.turnN}`]; }
  mark(key) { this.flags[`${key}@${this.turnN}`] = true; }

  make(id, owner) { const uid = `c${++this.nid}`; this.objs[uid] = { uid, id, owner, ctrl: owner, zone: 'deck', up: false, spent: false, lag: false, gear: [], on: null, played: -1, solo: false, known: false }; return uid; }
  zoneArr(o, zone = o.zone) { return zone === 'limbo' ? null : this.P[o.ctrl][zone]; }
  pull(o) {
    const arr = this.zoneArr(o); if (arr) { const i = arr.indexOf(o.uid); if (i >= 0) arr.splice(i, 1); }
    if (o.on) { const h = this.objs[o.on]; h.gear = h.gear.filter(x => x !== o.uid); o.on = null; }
  }
  /** Move a card to a zone of its owner (or controller for field). Gear follows its Unit/Legend (4.12). */
  move(o, zone, { bottom = false, top = false, ctrl } = {}) {
    const from = o.zone;
    const gear = (from === 'field' || from === 'legends') && zone !== 'field' && zone !== 'legends' ? this.gearOf(o) : [];
    this.pull(o);
    const isLegend = this.card(o).t === 'Legend';
    if (isLegend && !['field', 'legends', 'removed'].includes(zone)) zone = 'removed';   // 4.4.1
    o.ctrl = zone === 'field' || zone === 'legends' ? (ctrl ?? o.ctrl) : o.owner;
    o.zone = zone;
    if (zone !== 'field' && zone !== 'legends') { o.spent = false; o.lag = false; }
    if (zone === 'trash' || zone === 'removed') o.up = true;
    else if (zone === 'eddies' || zone === 'deck' || zone === 'hand') o.up = false;
    if ((zone === 'field' || zone === 'legends') && (from === 'field' || from === 'legends')) for (const g of this.gearOf(o)) { g.zone = zone; g.ctrl = o.ctrl; }
    if (zone !== 'limbo') {
      const arr = this.P[o.ctrl][zone];
      if (bottom) arr.push(o.uid); else if (top || zone === 'deck') arr.unshift(o.uid); else arr.push(o.uid);
    }
    if (zone !== 'field') o.solo = false;
    for (const g of gear) { g.on = null; this.move(g, zone === 'removed' ? 'trash' : zone, { bottom }); }   // 4.12.2: Gear stays when a Legend is removed
    if (from !== 'deck' && zone === 'hand') o.known = false;
  }

  // ───────────────────────── power and state ─────────────────────────
  basePower(o) { const pw = this.card(o).pw; return pw == null ? 0 : pw; }
  rawPower(o) {
    let p = this.basePower(o);
    for (const g of this.gearOf(o)) p += this.basePower(g) + (g.pwMod || 0);
    for (const m of this.mods) if (m.kind === 'power' && (m.target === o.uid || (m.test && m.test(this, o)))) p += typeof m.n === 'function' ? m.n(this, o) : m.n;
    for (const src of this.active()) {
      const s = this.script(src);
      if (s.power && src.uid === o.uid) p += s.power(this, o) || 0;
      if (s.aura) p += s.aura(this, src, o) || 0;
      if (src.on === o.uid && s.gear?.power) p += s.gear.power(this, o, src) || 0;
    }
    return p;
  }
  power(o) { return Math.max(0, this.rawPower(o)); }   // 2.10.1
  cred(p) { const g = this.P[p].gigs; return g.length ? g.reduce((a, d) => a + d.v, 0) : null; }   // 11.2.3 null when no Gigs
  credLess(p) { const a = this.cred(p), b = this.cred(this.rival(p)); return (a ?? -1) < (b ?? -1); }
  credMore(p) { const a = this.cred(p), b = this.cred(this.rival(p)); return (a ?? -1) > (b ?? -1); }
  credEven(p) { const c = this.cred(p); return c != null && c % 2 === 0; }
  isMin(d) { return d.v === 1; }
  isMax(d) { return d.v === d.d; }
  pairs(p) { const c = {}; for (const d of this.P[p].gigs) c[d.v] = (c[d.v] || 0) + 1; return Object.values(c).reduce((a, n) => a + Math.floor(n / 2), 0); }
  diffValues(p) { return new Set(this.P[p].gigs.map(d => d.v)).size; }
  gigsAll() { return [...this.P[0].gigs, ...this.P[1].gigs]; }
  gigOwner(d) { return this.P[0].gigs.includes(d) ? 0 : this.P[1].gigs.includes(d) ? 1 : null; }
  faceUpLegends(p) { return [...this.legendsOf(p), ...this.units(p).filter(u => this.card(u).t === 'Legend')].filter(l => l.up); }
  /** Cards whose text is "on": Units on the field and face-up Legends (Legends area or field). */
  active() {
    const out = [];
    for (const p of [this.turn, this.rival(this.turn)]) {
      for (const u of this.units(p)) { out.push(u); out.push(...this.gearOf(u)); }
      for (const l of this.legendsOf(p)) if (l.up) { out.push(l); out.push(...this.gearOf(l)); }
    }
    return out;
  }
  hasKw(o, kw) {
    const s = this.script(o);
    if (s[kw] === true || (typeof s[kw] === 'function' && s[kw](this, o))) return true;
    for (const g of this.gearOf(o)) { const gs = this.script(g).gear || {}; if (gs[kw] === true || (typeof gs[kw] === 'function' && gs[kw](this, o, g))) return true; }
    return this.mods.some(m => m.kind === kw && m.target === o.uid);
  }
  chromeOn(o, n) { return this.gearOf(o).length >= n; }

  // ───────────────────────── lasting effects ─────────────────────────
  /** until: 'turn' | 'myNextTurn' (start of `by`'s next turn) | 'attack' | 'fight' | 'game' */
  addMod(m) { this.mods.push({ until: 'turn', by: this.turn, made: this.turnN, ...m }); return m; }
  endMods(until, by) { this.mods = this.mods.filter(m => !(m.until === until && (by == null || m.by === by))); }
  modOn(kind, o) { return this.mods.find(m => m.kind === kind && (m.target === o.uid || (m.test && m.test(this, o)))); }

  // ───────────────────────── asking players ─────────────────────────
  *pick(who, prompt, from, { min = 1, max = 1, labels, hidden, kind = 'card' } = {}) {
    if (!from.length) return [];
    min = Math.min(min, from.length); max = Math.min(max, from.length);
    const ans = yield { who, type: 'pick', prompt, from: from.map(x => (typeof x === 'object' && x.uid ? x.uid : x)), labels, min, max, kind, hidden };
    return ans.map(i => from[i]);
  }
  *pick1(who, prompt, from, opts = {}) { const r = yield* this.pick(who, prompt, from, { min: 1, max: 1, ...opts }); return r[0]; }
  *option(who, prompt, options, extra = {}) { return yield { who, type: 'option', prompt, options, ...extra }; }
  *yesno(who, prompt, extra = {}) { return yield { who, type: 'yesno', prompt, ...extra }; }
  /** Show revealed cards on both screens (20 Dec 2026; the user: "I played fool on the hill, it didn't show cards to me or to her"). */
  showCards(p, cards, verb = 'reveals') { const l = cards.filter(Boolean); if (l.length) this.fx({ k: 'reveal', p, uids: l.map(c => c.uid), verb }); }
  *number(who, prompt, min, max) { if (max <= min) return min; return yield { who, type: 'number', prompt, min, max }; }

  // ───────────────────────── setup (7.4–7.9) ─────────────────────────
  *doSetup() {
    for (const [i, p] of this.setup.players.entries()) {
      const P = this.P[i];
      // Sorted, never in the order the deck object happens to have: Firestore can return a map's keys in a
      // different order on each phone, and then the same shuffle dealt different cards (20 Dec 2026 bug).
      const main = p.main || {};
      for (const id of Object.keys(main).sort()) for (let k = 0; k < main[id]; k++) { const u = this.make(id, i); P.deck.push(u); }
      this.shuffle(P.deck);
      for (const id of p.legends || []) { const u = this.make(id, i); const o = this.objs[u]; o.zone = 'legends'; P.legends.push(u); }
      this.shuffle(P.legends);
      for (const d of DICE) P.fixer.push({ uid: `d${i}-${d}`, d, v: d, owner: i });
    }
    const chooser = Math.floor(this.rand() * 2);   // 7.5 random player decides
    this.log(`🎲 ${this.P[chooser].name} won the roll.`);
    const goFirst = (yield* this.option(chooser, 'You won the roll. Go first or second?', ['Go first', 'Go second'])) === 0;
    this.first = goFirst ? chooser : 1 - chooser; this.turn = this.first;
    this.log(`${this.P[this.first].name} goes first.`);
    for (const u of this.P[this.first].legends.slice(0, 2)) this.objs[u].spent = true;   // 7.7.4
    this.phase = 'mulligan';
    for (const p of [0, 1]) for (let k = 0; k < 6; k++) this.drawRaw(p);
    for (const p of [this.first, 1 - this.first]) {
      if (yield* this.yesno(p, 'Mulligan? Shuffle your 6 cards back and draw 6 new ones (once).')) {
        const P = this.P[p];
        for (const u of [...P.hand]) this.move(this.objs[u], 'deck');
        this.shuffle(P.deck);
        for (let k = 0; k < 6; k++) this.drawRaw(p);
        this.log(`${P.name} mulligans.`);
      }
    }
  }
  drawRaw(p) { const P = this.P[p]; const u = P.deck[0]; if (!u) return null; this.move(this.objs[u], 'hand'); this.fx({ k: 'draw', p, uid: u }); return this.objs[u]; }

  // ───────────────────────── turns (8.x) ─────────────────────────
  *doTurn() {
    const p = this.turn, P = this.P[p];
    this.turnN++; this.phase = 'start';
    if (P === this.P[this.first]) this.round = (this.round || 0) + 1;
    this.log(`— Turn ${this.turnN}: ${P.name} —`);
    this.fx({ k: 'turn', p });
    if (P.gigs.length >= 7) this.win(p, '7 Gigs at the start of the turn');   // 8.6.1 / 1.10
    const bothEmpty = !this.P[0].fixer.length && !this.P[1].fixer.length;
    this.streak = bothEmpty ? this.streak + 1 : 0;
    this.endMods('myNextTurn', p);   // 8.6.2.1
    yield* this.emit('startTurn', { p });
    // 8.6.3 ready (the first player's two spent Legends stay spent on the starting turn: 7.7.4)
    const firstTurn = this.turnN === 1;
    for (const z of ['legends', 'field', 'eddies']) for (const u of P[z]) {
      const o = this.objs[u];
      if (!o.spent) continue;
      if (firstTurn && z === 'legends') continue;
      if (this.modOn('cantReady', o)) continue;
      o.spent = false;
    }
    yield* this.draw(p, 1);   // 8.6.4
    if (P.fixer.length) yield* this.rollIn(p);   // 8.6.5
    this.phase = 'main';
    for (;;) {
      yield* this.flush();
      const ask = { who: p, type: 'main', options: this.mainOptions(p) };
      const i = yield ask;
      const o = ask.options[i];
      if (o.k === 'end') break;
      yield* this.doMain(p, o);
      yield* this.flush();
    }
    // End of turn (8.16)
    this.phase = 'end';
    yield* this.emit('endTurn', { p });
    yield* this.flush();
    for (const m of this.mods.filter(m => m.atEnd && m.until === 'turn')) yield* m.atEnd(this, m);
    yield* this.flush();
    this.endMods('turn');
    for (const u of this.allUnits()) u.lag = false;   // 11.3.2
    if (!this.overtime && this.streak >= 2) {   // 8.17 / 1.11.1
      this.overtime = true; this.log('⏱ Overtime! 7 Gigs now wins at once.');
      this.checkOvertime();
    }
    this.turn = this.rival(p);
  }
  win(p, why) {
    if (this.winner != null) return;
    this.winner = p; this.reason = why; this.log(`🏆 ${this.P[p].name} wins — ${why}.`);
    throw END;
  }
  lose(p, why) { this.winner = this.rival(p); this.reason = why; this.log(`🏆 ${this.P[this.rival(p)].name} wins — ${why}.`); throw END; }
  checkOvertime() {
    if (!this.overtime) return;
    const w = [0, 1].filter(p => this.P[p].gigs.length >= 7);
    if (w.length === 2) { this.winner = 'tie'; this.reason = 'both reached 7 Gigs'; this.log('Tie — both have 7 Gigs.'); throw END; }
    if (w.length) this.win(w[0], '7 Gigs in overtime');
  }

  *rollIn(p) {
    const P = this.P[p];
    const choices = P.fixer.length > 1 ? P.fixer.filter(d => d.d !== 20) : P.fixer;   // 8.6.5.1.1
    const d = choices.length === 1 ? choices[0] : yield* this.pick1(p, 'Roll in a Gig from your fixer area', choices, { kind: 'die', labels: choices.map(x => `d${x.d}`) });
    P.fixer = P.fixer.filter(x => x !== d);
    d.v = this.roll(d.d);
    this.log(`🎲 ${P.name} rolls in the d${d.d}: ${d.v}.`);
    this.fx({ k: 'roll', p, die: d.uid, d: d.d, v: d.v });
    P.gigs.push(d);
    const ev = { p, die: d };
    yield* this.emit('rollIn', ev);   // Kerry may reroll here
    yield* this.emit('rolled', { p, die: d });
    yield* this.flush();
    this.checkOvertime();
  }

  // ───────────────────────── draw, discard, trash, search ─────────────────────────
  *draw(p, n = 1) {
    for (let k = 0; k < n; k++) {
      if (!this.P[p].deck.length) this.lose(p, `${this.P[p].name} had to draw from an empty deck`);   // 1.14
      this.drawRaw(p);
    }
    if (n) this.log(`${this.P[p].name} draws ${n}.`);
  }
  *discard(p, n = 1, { filter, prompt, optional = false } = {}) {
    const hand = this.P[p].hand.map(u => this.objs[u]).filter(o => !filter || filter(o));
    if (!hand.length) return [];
    const picked = yield* this.pick(p, prompt || `Discard ${n}`, hand, { min: optional ? 0 : n, max: n });
    for (const o of picked) { this.move(o, 'trash'); this.log(`${this.P[p].name} discards ${this.name(o)}.`); this.fx({ k: 'discard', p, uid: o.uid }); }
    yield* this.emit('discarded', { p, cards: picked });
    return picked;
  }
  /** Trash X (11.10.2): reveal the top card and move it to the trash, X times. */
  *trashTop(p, n) {
    const out = [];
    for (let k = 0; k < n; k++) { const u = this.P[p].deck[0]; if (!u) break; const o = this.objs[u]; this.move(o, 'trash'); out.push(o); }
    if (out.length) { this.log(`${this.P[p].name} trashes ${out.map(o => this.name(o)).join(', ')}.`); this.showCards(p, out, 'trashes from the top of their deck'); }
    return out;
  }
  top(p, n) { return this.P[p].deck.slice(0, n).map(u => this.objs[u]); }
  bottomDeck(cards) {   // 11.15: random order (gear too, 4.12.3), each card to its owner's deck; Legends are removed (4.4.1)
    const byOwner = [[], []];
    for (const o of cards) for (const x of [o, ...(o.zone === 'field' || o.zone === 'legends' ? this.gearOf(o) : [])]) if (!byOwner[x.owner].includes(x)) byOwner[x.owner].push(x);
    for (const list of byOwner) {
      for (const x of list) this.pull(x);
      this.shuffle(list);
      for (const x of list) {
        if (this.card(x).t === 'Legend') { x.zone = 'removed'; x.up = true; this.P[x.owner].removed.push(x.uid); continue; }
        x.zone = 'deck'; x.up = false; x.spent = false; x.lag = false; x.ctrl = x.owner; x.solo = false; x.gear = []; this.P[x.owner].deck.push(x.uid);
      }
    }
    if (cards.length) this.log(`${cards.map(o => this.name(o)).join(', ')} ${cards.length > 1 ? 'go' : 'goes'} to the bottom of the deck.`);
  }
  moveGear(g, to) { this.pull(g); g.on = to.uid; g.zone = to.zone; g.ctrl = to.ctrl; to.gear.push(g.uid); }
  addToHand(o, p = o.owner) { if (this.card(o).t === 'Legend') return this.move(o, 'removed'); this.move(o, 'hand'); }

  // ───────────────────────── spend / ready / sell ─────────────────────────
  *spendCard(o, why) {
    if (o.spent) return false;
    o.spent = true;
    yield* this.emit('spent', { uid: o.uid, why });
    return true;
  }
  ready(o) { if (o.spent && !this.modOn('cantReady', o)) { o.spent = false; return true; } return false; }
  readyEddies(p, n) { let k = 0; for (const u of this.P[p].eddies) { if (k >= n) break; const o = this.objs[u]; if (o.spent) { o.spent = false; k++; } } if (k) this.log(`${this.P[p].name} readies ${k} Eddie${k > 1 ? 's' : ''}.`); return k; }
  sell(o, p) { this.move(o, 'eddies'); this.log(`${this.P[p].name} sells a card (now ${this.P[p].eddies.length} Eddies).`); }

  // ───────────────────────── paying (11.11) ─────────────────────────
  payers(p, exclude = []) {
    const P = this.P[p];
    const ed = P.eddies.map(u => this.objs[u]).filter(o => !o.spent);
    const leg = P.legends.map(u => this.objs[u]).filter(o => !o.spent && !exclude.includes(o.uid) && (!o.up || this.card(o).eddie));   // 5.7.2.2
    const keep = l => (this.script(l).acts || []).length ? 1 : 0;
    leg.sort((a, b) => (a.up ? 1 : 0) - (b.up ? 1 : 0) || keep(a) - keep(b));
    return [...ed, ...leg];
  }
  canPay(p, n, exclude) { return n <= 0 || this.payers(p, exclude).length >= n; }
  *pay(p, n, exclude = []) {
    if (n <= 0) return true;
    const list = this.payers(p, exclude);
    if (list.length < n) return false;
    // Eddies go first. When Legends must help and it matters which (one is face-up, or you have seen it), you choose
    // (23 Dec 2026; the user: "y did it pick him to turn? he is the only 1 that has active ability").
    const ed = list.filter(o => o.zone === 'eddies'), leg = list.filter(o => o.zone !== 'eddies'), need = n - ed.length;
    if (this.v >= 3 && need > 0 && leg.length > need && leg.some(o => o.up || o.known)) {
      const chosen = yield* this.pick(p, need === 1 ? 'Turn which Legend to pay 1 €$?' : `Turn which ${need} Legends to pay ${need} €$?`, leg, { min: need, max: need, kind: 'legend' });
      for (const o of [...ed, ...chosen]) { if (o.zone === 'eddies') o.spent = true; else yield* this.spendCard(o, 'pay'); }
      return true;
    }
    for (const o of list.slice(0, n)) { if (o.zone === 'eddies') o.spent = true; else yield* this.spendCard(o, 'pay'); }
    return true;
  }

  // ───────────────────────── play costs ─────────────────────────
  playCost(p, o, how = 'hand') {
    const s = this.script(o);
    let base = this.cost(o) ?? 0;
    if (s.altCost) { const a = s.altCost(this, o, p); if (a != null) base = Math.min(base, a); }
    let delta = 0;
    if (s.costMod) delta += s.costMod(this, o, p) || 0;
    for (const src of this.active()) { const ss = this.script(src); if (ss.costAura && src.ctrl === p) delta += ss.costAura(this, src, o, how) || 0; }
    for (const m of this.mods) if (m.kind === 'cost' && m.by === p && m.test(this, o, how)) delta += typeof m.n === 'function' ? m.n(this, o) : m.n;
    if (how === 'solo') for (const src of this.active()) { const ss = this.script(src).gear || {}; if (ss.rivalSolo && src.ctrl !== p) delta += ss.rivalSolo; }
    if (delta < 0) return Math.max(1, base + delta);   // 11.11.3
    return base + delta;
  }

  // ───────────────────────── main phase options ─────────────────────────
  mainOptions(p) {
    const P = this.P[p], out = [];
    for (const u of P.hand) {
      const o = this.objs[u], c = this.card(o);
      if (['Unit', 'Gear', 'Program'].includes(c.t) && this.canPlayFromHand(p, o)) out.push({ k: 'play', uid: u });
    }
    if (P.sold !== this.turnN) for (const u of P.hand) if (this.card(this.objs[u]).eddie) out.push({ k: 'sell', uid: u });
    if (this.canCall(p)) out.push({ k: 'call' });
    for (const l of this.legendsOf(p)) {
      const c = this.card(l);
      if (l.up && c.cost != null) {
        if (this.script(l).goSolo && this.canPay(p, this.playCost(p, l, 'solo'))) out.push({ k: 'solo', uid: l.uid });
        else if (this.canPay(p, this.playCost(p, l, 'legend'))) out.push({ k: 'legend', uid: l.uid });
      }
    }
    for (const o of [...this.units(p), ...this.legendsOf(p).filter(l => l.up)]) for (const [ai, a] of this.actsOf(o).entries()) if (this.canActivate(p, o, a)) out.push({ k: 'act', uid: o.uid, ai, gear: a.gear });
    for (const u of this.units(p)) if (this.canAttackNow(u)) out.push({ k: 'attack', uid: u.uid });
    if (!this.mustAttackPending(p)) out.push({ k: 'end' });
    return out;
  }
  mustAttackPending(p) { return this.units(p).some(u => this.mods.some(m => m.kind === 'mustAttack' && m.target === u.uid && m.on === this.turnN) && this.canAttackNow(u)); }
  canPlayFromHand(p, o, { free = false, how = 'hand' } = {}) {
    const c = this.card(o), s = this.script(o);
    if (!free && !this.canPay(p, this.playCost(p, o, how))) return false;
    if (c.t === 'Gear' && !this.equipTargets(p, o).length) return false;
    if (s.canPlay && !s.canPlay(this, o, p)) return false;
    return true;
  }
  equipTargets(p, gear) {
    const s = this.script(gear);
    return [...this.units(p), ...this.legendsOf(p).filter(l => l.up)].filter(t => !s.equipTo || s.equipTo(this, t, gear));
  }
  canCall(p, free = false) {
    const P = this.P[p];
    if (P.called === this.turnN) return false;   // 5.7.3
    if (!P.legends.some(u => !this.objs[u].up)) return false;
    return free || this.freeCall(p) || this.canPay(p, 1);
  }
  freeCall(p) { return this.turn === p && this.active().some(s => s.ctrl === p && this.script(s).freeCall?.(this, s)); }

  actsOf(o) {
    const s = this.script(o), out = (s.acts || []).map(a => ({ ...a, src: o }));
    for (const g of this.gearOf(o)) for (const a of this.script(g).gear?.acts || []) out.push({ ...a, src: o, gear: g.uid });
    return out;
  }
  canActivate(p, o, a, react = false) {
    if (react && !a.quick) return false;
    if (a.spend) { if (o.spent) return false; if (o.zone === 'field' && o.lag) return false; }   // 8.14.1
    if (o.zone === 'legends' && !o.up) return false;
    const cost = typeof a.cost === 'function' ? a.cost(this, o) : (a.cost || 0);
    if (!this.canPay(p, cost, a.spend ? [o.uid] : [])) return false;
    if (a.can && !a.can(this, o, a.gear && this.objs[a.gear])) return false;
    return true;
  }

  // ───────────────────────── doing main actions ─────────────────────────
  *doMain(p, opt) {
    const o = opt.uid && this.objs[opt.uid];
    if (opt.k === 'play') return yield* this.playCard(p, o);
    if (opt.k === 'sell') {
      this.P[p].sold = this.turnN;
      this.log(`${this.P[p].name} reveals ${this.name(o)} to sell it.`);
      this.fx({ k: 'sell', p, uid: o.uid });
      yield* this.emit('sellReveal', { p, uid: o.uid });
      this.sell(o, p);
      return;
    }
    if (opt.k === 'call') return yield* this.callLegend(p, {});
    if (opt.k === 'solo') return yield* this.playLegend(p, o, true);
    if (opt.k === 'legend') return yield* this.playLegend(p, o, false);
    if (opt.k === 'act') return yield* this.activate(p, o, this.actsOf(o)[opt.ai]);
    if (opt.k === 'attack') return yield* this.doAttack(p, o);
  }

  *activate(p, o, a) {
    const cost = typeof a.cost === 'function' ? a.cost(this, o) : (a.cost || 0);
    this.log(`${this.P[p].name} uses ${this.name(o)}${a.label ? ` (${a.label})` : ''}.`);
    this.fx({ k: 'ability', p, uid: o.uid, label: a.label || '' });
    if (a.spend) yield* this.spendCard(o, 'act');
    if (!(yield* this.pay(p, cost, a.spend ? [o.uid] : []))) return;
    yield* a.run(this, o, a.gear && this.objs[a.gear]);
  }

  *callLegend(p, { free = false, pick = null } = {}) {
    const P = this.P[p];
    if (P.called === this.turnN) return null;
    const down = this.legendsOf(p).filter(l => !l.up);
    if (!down.length) return null;
    const isFree = free || this.freeCall(p);
    if (!isFree && !this.canPay(p, 1)) return null;
    const l = pick || (down.length === 1 ? down[0] : yield* this.pick1(p, 'Call which face-down Legend?', down, { kind: 'legend', hidden: true }));
    if (!isFree) yield* this.pay(p, 1, [l.uid]);
    P.called = this.turnN;
    l.up = true; l.known = false;
    this.log(`📣 ${P.name} calls ${this.name(l)}.`);
    this.fx({ k: 'call', p, uid: l.uid });
    yield* this.emit('call', { p, uid: l.uid });
    return l;
  }

  *playLegend(p, l, solo) {
    const cost = this.playCost(p, l, solo ? 'solo' : 'legend');
    if (!(yield* this.pay(p, cost))) return;
    const wasSpent = l.spent;
    this.move(l, 'field');
    l.up = true; l.solo = solo; l.played = this.turnN;
    if (solo) { l.spent = false; l.lag = false; } else { l.spent = wasSpent; l.lag = true; }   // 4.5.1 / Go Solo: ready Unit
    this.log(`⚡ ${this.P[p].name} ${solo ? 'goes solo with' : 'plays'} ${this.name(l)}.`);
    this.fx({ k: 'play', p, uid: l.uid, solo });
    yield* this.emit('play', { p, uid: l.uid });
  }

  /** Play a card (11.7). opts: free, from ('hand'|'trash'|...), equip (limit targets), bottom (program → bottom-deck), after(o) */
  *playCard(p, o, opts = {}) {
    const c = this.card(o), s = this.script(o);
    const how = opts.from || 'hand';
    let target = null;
    if (c.t === 'Gear') {
      const ts = this.equipTargets(p, o).filter(t => !opts.equip || opts.equip(t));
      if (!ts.length) return false;
      target = ts.length === 1 ? ts[0] : yield* this.pick1(p, `Equip ${this.name(o)} to…`, ts);
    }
    const cost = opts.free ? 0 : this.playCost(p, o, how);
    if (!(yield* this.pay(p, cost))) return false;
    for (const m of this.mods.filter(m => m.kind === 'cost' && m.by === p && m.oneShot && m.test(this, o, how))) this.mods = this.mods.filter(x => x !== m);
    this.log(`${this.P[p].name} plays ${this.name(o)}${opts.free ? ' for free' : cost ? ` (${cost} €$)` : ''}.`);
    this.fx({ k: 'play', p, uid: o.uid, t: c.t, to: target?.uid || null });
    if (c.t === 'Unit') {
      this.move(o, 'field', { ctrl: p }); o.spent = false; o.lag = true; o.played = this.turnN; o.up = true;
      if (opts.after) opts.after(o);
      yield* this.emit('play', { p, uid: o.uid });
    } else if (c.t === 'Gear') {
      this.pull(o); o.ctrl = p; o.up = true; o.spent = false;
      o.zone = target.zone; o.on = target.uid; target.gear.push(o.uid);
      this.log(`… equipped to ${this.name(target)}.`);
      yield* this.emit('play', { p, uid: o.uid, to: target.uid });
    } else if (c.t === 'Program') {
      this.pull(o); o.zone = 'limbo'; o.up = true;
      this.mark(`prog${p}`);
      yield* this.emit('play', { p, uid: o.uid, program: true });
      if (s.play) yield* s.play(this, o, p);
      yield* this.flush();
      if (o.zone === 'limbo') { if (opts.bottom) this.bottomDeck([o]); else this.move(o, 'trash'); }
      return true;
    }
    return true;
  }

  // ───────────────────────── attacks (9.x) ─────────────────────────
  canAttackNow(u) {
    if (u.ctrl !== this.turn || u.zone !== 'field' || u.spent) return false;
    if (u.lag) { const pm = this.lagPerm(u); if (!pm.units && !pm.gigs) return false; }   // 11.3.1.1
    if (!this.canAttackAtAll(u)) return false;
    return this.attackTargets(u).length > 0;
  }
  /** What a lagging Unit may attack: Adrenaline / Go Solo = anything; some cards allow only Units or only the Gig area. */
  lagPerm(u) {
    if (this.hasKw(u, 'adrenaline') || (u.solo && u.played === this.turnN)) return { units: true, gigs: true };
    const s = this.script(u), has = k => this.mods.some(m => m.kind === k && m.target === u.uid);
    return { units: !!(s.lagUnits?.(this, u)) || has('lagUnits'), gigs: !!(s.lagGigs?.(this, u)) || has('lagGigs') };
  }
  canAttackAtAll(u) {
    const s = this.script(u);
    if (s.canAttack && !s.canAttack(this, u)) return false;
    if (this.modOn('cantAttack', u)) return false;
    for (const src of this.active()) { const ss = this.script(src); if (ss.forbidAttack && ss.forbidAttack(this, src, u)) return false; }   // "can't" beats "can" (2.6)
    return true;
  }
  attackTargets(u) {
    const p = u.ctrl, r = this.rival(p), s = this.script(u), out = [];
    const pm = u.lag ? this.lagPerm(u) : { units: true, gigs: true };
    if (pm.units) for (const t of this.units(r)) {
      const readyOk = this.mods.some(m => m.kind === 'attackReady' && m.target === u.uid) || (s.attackReady && s.attackReady(this, u, t)) || this.gearOf(u).some(g => this.script(g).gear?.attackReady?.(this, u, t, g));
      if (t.spent || readyOk) out.push({ t: 'unit', uid: t.uid });
    }
    if (pm.gigs && this.P[r].gigs.length > 0 && !s.onlyUnits) out.push({ t: 'gigs', p: r });   // 9.3.2.2
    return out;
  }
  *doAttack(p, u) {
    const r = this.rival(p);
    const ts = this.attackTargets(u);
    const labels = ts.map(t => (t.t === 'gigs' ? `${this.P[r].name}'s Gig area` : this.name(this.objs[t.uid])));
    const t = ts.length === 1 ? ts[0] : yield* this.pick1(p, `${this.name(u)} attacks…`, ts, { kind: 'target', labels });
    this.mods = this.mods.filter(m => !(m.kind === 'mustAttack' && m.target === u.uid));
    this.attack = { by: p, attacker: u.uid, target: t.t === 'unit' ? t.uid : null, gigs: t.t === 'gigs' ? r : null, blocked: false };
    this.mark(`attacked:${u.uid}`);
    this.log(`⚔️ ${this.name(u)} attacks ${t.t === 'unit' ? this.name(this.objs[t.uid]) : `${this.P[r].name}'s Gig area`}.`);
    this.fx({ k: 'attack', p, uid: u.uid, target: t.t === 'unit' ? t.uid : null, gigs: t.t === 'gigs' ? r : null });
    if (this.mods.some(m => m.kind === 'attackReady' && m.target === u.uid && m.once)) this.mods = this.mods.filter(m => !(m.kind === 'attackReady' && m.target === u.uid && m.once));
    yield* this.spendCard(u, 'attack');
    yield* this.emit('attack', { p, uid: u.uid });
    yield* this.flush();
    if (this.attackOver()) return this.endAttack();
    yield* this.reactStep(r);
    if (this.attackOver()) return this.endAttack();
    const A = this.attack;
    if (A.target) yield* this.doFight(this.objs[A.attacker], this.objs[A.target]);
    else yield* this.doSteal(this.objs[A.attacker], A.gigs, this.stealCount(this.objs[A.attacker]));
    yield* this.flush();
    this.endAttack();
  }
  attackOver() {
    const A = this.attack; if (!A) return true;
    const a = this.objs[A.attacker];
    if (a.zone !== 'field' || a.ctrl !== A.by) return true;
    if (A.target) { const t = this.objs[A.target]; if (t.zone !== 'field' || t.ctrl === A.by) return true; }
    return !!A.ended;
  }
  endAttack() { this.endMods('attack'); this.attack = null; }
  unblockable(u) { const s = this.script(u); return !!(s.unblockable && s.unblockable(this, u)); }
  reactOptions(d) {
    const A = this.attack, out = [];
    const att = this.objs[A.attacker];
    if (!this.unblockable(att)) for (const b of this.units(d)) if (!b.spent && b.uid !== A.target && this.hasKw(b, 'blocker')) out.push({ k: 'block', uid: b.uid });
    if (this.P[d].called !== this.turnN && this.legendsOf(d).some(l => !l.up) && this.canPay(d, 1)) out.push({ k: 'call' });
    for (const u of this.P[d].hand) { const o = this.objs[u]; if (this.card(o).t === 'Program' && this.script(o).quick && this.canPlayFromHand(d, o)) out.push({ k: 'play', uid: u }); }
    for (const o of [...this.units(d), ...this.legendsOf(d).filter(l => l.up)]) for (const [ai, a] of this.actsOf(o).entries()) if (this.canActivate(d, o, a, true)) out.push({ k: 'act', uid: o.uid, ai, gear: a.gear });
    out.push({ k: 'done' });
    return out;
  }
  *reactStep(d) {
    this.phase = 'react';
    for (;;) {
      if (this.attackOver()) break;
      const ask = { who: d, type: 'react', options: this.reactOptions(d) };
      const i = yield ask;
      const o = ask.options[i];
      if (o.k === 'done') break;
      if (o.k === 'block') {
        const b = this.objs[o.uid];
        yield* this.spendCard(b, 'block');
        this.attack.target = b.uid; this.attack.gigs = null; this.attack.blocked = true;
        this.log(`🛡 ${this.name(b)} blocks.`);
        this.fx({ k: 'block', p: d, uid: b.uid, attacker: this.attack.attacker });
        yield* this.emit('block', { p: d, uid: b.uid });
      } else if (o.k === 'call') yield* this.callLegend(d, {});
      else if (o.k === 'play') yield* this.playCard(d, this.objs[o.uid]);
      else if (o.k === 'act') { const src = this.objs[o.uid]; yield* this.activate(d, src, this.actsOf(src)[o.ai]); }
      yield* this.flush();
    }
    this.phase = 'main';
  }
  stealCount(u) {
    const pw = this.power(u);
    let n = pw <= 0 ? 0 : Math.floor(pw / 10) + 1;   // 9.20.1
    for (const m of this.mods) if (m.kind === 'stealLess' && m.target === u.uid) n -= m.n;
    return Math.max(0, n);
  }
  /** fight (11.4) */
  *doFight(a, d) {
    this.fight = { a: a.uid, d: d.uid };
    const pa = this.power(a), pd = this.power(d);
    let aWins = pa > pd, dWins = pd > pa;
    for (const [x, y, set] of [[a, d, v => { aWins = v; }], [d, a, v => { dWins = v; }]]) { const s = this.script(x); if (s.winsVs && s.winsVs(this, x, y)) { set(true); if (x === a) dWins = false; else aWins = false; } }
    const aLoses = !aWins, dLoses = !dWins;
    this.log(`🥊 ${this.name(a)} (${pa}) vs ${this.name(d)} (${pd}): ${aWins ? `${this.name(a)} wins` : dWins ? `${this.name(d)} wins` : 'both lose'}.`);
    const ev = { a: a.uid, d: d.uid, aWins, dWins, pa, pd };
    this.fx({ k: 'fight', a: a.uid, d: d.uid, pa, pd, aWins, dWins });
    yield* this.emit('fightResult', ev);   // lasting "next time…" effects can change defeats here
    const kill = [];
    if (dLoses && this.power(a) > 0 && !ev.noDefeatD) kill.push([d, a]);
    if (aLoses && this.power(d) > 0 && !ev.noDefeatA) kill.push([a, d]);
    const ctx = { fight: true };
    for (const [x, by] of kill) if (this.modOn('noFightDefeat', x)) { this.log(`${this.name(x)} can't be defeated in a fight.`); } else yield* this.defeat(x, { ...ctx, by: by.uid });
    this.fight = null;
    if (aWins) yield* this.emit('winFight', { uid: a.uid, vs: d.uid, by: pa - pd });
    if (dWins) yield* this.emit('winFight', { uid: d.uid, vs: a.uid, by: pd - pa });
    if (aLoses) yield* this.emit('loseFight', { uid: a.uid, vs: d.uid });
    if (dLoses) yield* this.emit('loseFight', { uid: d.uid, vs: a.uid });
    this.endMods('fight');
  }
  /** steal (11.5): actor steals n Gigs from player r's Gig area, chosen one at a time. */
  *doSteal(actor, r, n, { filter } = {}) {
    const p = actor.ctrl;
    const picked = [];
    for (let k = 0; k < n; k++) {
      const can = this.P[r].gigs.filter(d => !picked.includes(d) && this.stealAllowed(actor, d, r) && (!filter || filter(d)));
      if (!can.length) break;
      const d = can.length === 1 ? can[0] : yield* this.pick1(p, `${this.name(actor)} steals a Gig`, can, { kind: 'gig', labels: can.map(x => `d${x.d}: ${x.v}`) });
      picked.push(d);
    }
    const stolen = [];
    for (const d of picked) {
      const ev = { actor: actor.uid, die: d, from: r, prevented: false };
      yield* this.emit('wouldSteal', ev);   // Alt Cunningham: Mother of Daemons
      if (ev.prevented) { this.log(`The d${d.d} isn't stolen.`); continue; }
      stolen.push(d);
    }
    for (const d of stolen) { this.P[r].gigs = this.P[r].gigs.filter(x => x !== d); this.P[p].gigs.push(d); this.fx({ k: 'steal', p, uid: actor.uid, die: d.uid, d: d.d, v: d.v, from: r }); }
    if (stolen.length) this.log(`💰 ${this.name(actor)} steals ${stolen.map(d => `d${d.d} (${d.v})`).join(', ')}.`);
    this.checkOvertime();
    for (const d of stolen) { this.mark(`stole:${actor.uid}`); yield* this.emit('steal', { uid: actor.uid, die: d, from: r }); }
    return stolen;
  }
  stealAllowed(actor, d, r) {
    for (const m of this.mods) if (m.kind === 'stealGuard' && m.by === r && m.test(this, actor, d)) return false;
    return true;
  }

  // ───────────────────────── defeat (11.6) ─────────────────────────
  *defeat(o, ctx = {}) {
    if (!o || !['field', 'legends'].includes(o.zone)) return false;
    const c = this.card(o);
    if (c.t === 'Gear') {
      const h = this.holder(o);
      this.move(o, 'trash');
      this.log(`💥 ${this.name(o)} is defeated.`);
      this.fx({ k: 'defeat', uid: o.uid, id: o.id, ctrl: o.ctrl });
      yield* this.emit('defeated', { uid: o.uid, gear: true, holder: h?.uid, ctrl: o.ctrl });
      return true;
    }
    // replacement effects (10.24): mandatory first (Deadman Transmitter), then optional (Jackie Welles: Mama's Favorite)
    const dm = this.gearOf(o).find(g => this.script(g).gear?.replaceDefeat);
    if (dm && !ctx.replaced?.includes(dm.uid)) { this.log(`${this.name(dm)} is defeated instead.`); return yield* this.defeat(dm, { ...ctx, replaced: [...(ctx.replaced || []), dm.uid] }); }
    if (this.isType(o, 'Unit')) for (const src of this.active()) {
      const s = this.script(src);
      if (s.replaceFriendlyDefeat && src.ctrl === o.ctrl && src !== o && !(ctx.replaced || []).includes(src.uid)) {
        const r = yield* s.replaceFriendlyDefeat(this, src, o);
        if (r) return yield* this.defeat(src, { ...ctx, replaced: [...(ctx.replaced || []), src.uid] });
      }
    }
    const snap = { uid: o.uid, ctrl: o.ctrl, owner: o.owner, power: this.power(o), gear: [...o.gear], equipped: o.gear.length > 0, tags: c.tags, name: this.name(o), wasLegend: c.t === 'Legend', ...ctx };
    const gearScripts = this.gearOf(o).map(g => ({ g, s: this.script(g).gear || {} }));
    this.move(o, 'trash');
    this.log(`💥 ${snap.name} is defeated${ctx.fight ? ' in a fight' : ''}.`);
    this.fx({ k: 'defeat', uid: o.uid, id: o.id, ctrl: snap.ctrl, fight: !!ctx.fight });
    yield* this.emit('defeated', { ...snap, gearScripts });
    return true;
  }
  *removeFromGame(o) { this.move(o, 'removed'); this.log(`${this.name(o)} is removed from the game.`); }

  // ───────────────────────── Gigs (6.x) ─────────────────────────
  gigChoices(filter) { return this.gigsAll().filter(d => !filter || filter(d)); }
  gigLabel(d) { const p = this.gigOwner(d); return `${p === null ? '' : this.P[p].name + "'s "}d${d.d}: ${d.v}`; }
  /** change a Gig by up to `max` (dir: +1 increase, -1 decrease, 0 either). Returns the die or null. */
  *changeGig(p, { max, dir = 0, exact = false, filter, prompt, optional = false } = {}) {
    const movable = d => (dir > 0 ? d.v < d.d : dir < 0 ? d.v > 1 : d.v < d.d || d.v > 1);
    const ok = this.gigChoices(d => (!filter || filter(d)) && movable(d));
    if (!ok.length) return null;
    const what = dir > 0 ? 'Increase' : dir < 0 ? 'Decrease' : 'Adjust';
    const [die] = yield* this.pick(p, prompt || `${what} a Gig by ${exact ? '' : 'up to '}${max}`, ok, { kind: 'gig', labels: ok.map(d => this.gigLabel(d)), min: optional ? 0 : 1, max: 1 });
    if (!die) return null;
    const up = Math.min(max, die.d - die.v), down = Math.min(max, die.v - 1);
    let delta;
    if (dir > 0) delta = exact ? up : yield* this.number(p, `Increase the d${die.d} (${die.v}) by how much?`, 1, up);
    else if (dir < 0) delta = -(exact ? down : yield* this.number(p, `Decrease the d${die.d} (${die.v}) by how much?`, 1, down));
    else {
      const opts = []; for (let k = -down; k <= up; k++) if (k && (!exact || Math.abs(k) === max)) opts.push(k);
      if (!opts.length) return null;
      delta = opts.length === 1 ? opts[0] : opts[yield* this.option(p, `Adjust the d${die.d} (${die.v})`, opts.map(k => `${k > 0 ? '+' : ''}${k} → ${die.v + k}`))];
    }
    return yield* this.setGig(p, die, die.v + delta, 'adjust');
  }
  *setGig(p, die, v, how = 'set') {
    v = Math.max(1, Math.min(die.d, v));
    if (v === die.v) return null;   // 6.4.3
    const owner = this.gigOwner(die), was = die.v;
    die.v = v;
    this.fx({ k: 'gig', p, die: die.uid, d: die.d, from: was, v });
    this.log(`${this.P[p].name} ${how === 'set' ? 'sets' : v > was ? 'increases' : 'decreases'} ${owner != null ? this.P[owner].name + "'s " : ''}d${die.d}: ${was} → ${v}.`);
    if (owner != null && owner !== p) yield* this.emit('rivalTouchedGig', { p, owner, die });
    this.checkOvertime();
    return die;
  }
  *swapGig(p, mine, theirs) {
    const r = this.rival(p);
    this.P[p].gigs = this.P[p].gigs.filter(x => x !== mine); this.P[r].gigs = this.P[r].gigs.filter(x => x !== theirs);
    this.P[p].gigs.push(theirs); this.P[r].gigs.push(mine);
    this.log(`🔁 ${this.P[p].name} swaps d${mine.d} (${mine.v}) for d${theirs.d} (${theirs.v}).`);
    yield* this.emit('rivalTouchedGig', { p, owner: r, die: mine });
  }

  // ───────────────────────── triggered effects (10.11–10.17) ─────────────────────────
  /** Gather everything that triggers on an event. Self hooks: play, attack, defeated, call, spent, steal, block,
   *  winFight, loseFight, endTurn, startTurn. Listener hooks: on[event](g, src, ev) → generator fn or nothing. */
  *emit(event, ev) {
    const add = (ctrl, fn, src) => { if (fn) this.pending.push({ ctrl, fn, src: src?.uid, ev: event }); };
    const self = ev.uid && this.objs[ev.uid];
    if (self) {
      const s = this.script(self);
      if (event === 'play' && s.play && !ev.program && this.card(self).t !== 'Gear') add(self.ctrl, () => s.play(this, self), self);
      if (event === 'attack' && s.attack) add(self.ctrl, () => s.attack(this, self), self);
      if (event === 'call' && s.call) add(self.ctrl, () => s.call(this, self), self);
      if (event === 'spent' && s.spent) add(self.ctrl, () => s.spent(this, self, ev), self);
      if (event === 'steal' && s.steal) add(self.ctrl, () => s.steal(this, self, ev), self);
      if (event === 'block' && s.block) add(self.ctrl, () => s.block(this, self, ev), self);
      if (event === 'winFight' && s.winFight) add(self.ctrl, () => s.winFight(this, self, ev), self);
      if (event === 'loseFight' && s.loseFight) add(self.ctrl, () => s.loseFight(this, self, ev), self);
      if (event === 'play' && ev.to && s.equipped) add(self.ctrl, () => s.equipped(this, self, this.objs[ev.to]), self);
      // inherited Gear text (bottom box): attack / spent / steal / block / win fight
      for (const g of (self.zone === 'field' || self.zone === 'legends' ? this.gearOf(self) : [])) {
        const gs = this.script(g).gear || {};
        if (event === 'attack' && gs.attack) add(self.ctrl, () => gs.attack(this, self, g), g);
        if (event === 'spent' && gs.spent) add(self.ctrl, () => gs.spent(this, self, g, ev), g);
        if (event === 'steal' && gs.steal) add(self.ctrl, () => gs.steal(this, self, g, ev), g);
        if (event === 'winFight' && gs.winFight) add(self.ctrl, () => gs.winFight(this, self, g, ev), g);
      }
    }
    if (event === 'defeated' && !ev.gear) {
      const o = this.objs[ev.uid], s = this.script(o);
      if (s.defeated) add(ev.ctrl, () => s.defeated(this, o, ev), o);
      for (const { g, s: gs } of ev.gearScripts || []) if (gs.defeated) add(ev.ctrl, () => gs.defeated(this, o, g, ev), g);
    }
    if (event === 'endTurn' || event === 'startTurn') {
      for (const src of this.active()) {
        if (src.ctrl !== ev.p) continue;
        const s = this.script(src);
        const h = this.card(src).t === 'Gear' ? this.holder(src) : null;
        if (h && s.gear?.[event]) add(src.ctrl, () => s.gear[event](this, h, src), src);
        else if (!h && s[event]) add(src.ctrl, () => s[event](this, src), src);
      }
    }
    for (const src of this.active()) {
      const s = this.script(src), on = s.on?.[event];
      if (on) { const fn = on(this, src, ev); if (fn) add(src.ctrl, fn, src); }
      const h = this.card(src).t === 'Gear' && this.holder(src);
      const gon = h && s.gear?.on?.[event];
      if (gon) { const fn = gon(this, h, src, ev); if (fn) add(src.ctrl, fn, src); }
    }
    for (const m of [...this.mods]) if (m.on?.[event]) { const fn = m.on[event](this, m, ev); if (fn) add(m.by, fn); }
    // replacement-like listeners must resolve right away (they change the event itself)
    if (event === 'wouldSteal' || event === 'rollIn' || event === 'fightResult') yield* this.flush();
  }
  /** Resolve pending effects: the turn player's first, in the order they triggered (10.13). */
  *flush() {
    while (this.pending.length) {
      const idx = Math.max(0, this.pending.findIndex(x => x.ctrl === this.turn));
      const [e] = this.pending.splice(idx, 1);
      const f = e.src ? (this.fx({ k: 'trigger', p: e.ctrl, uid: e.src, ev: e.ev }), this.fxs[this.fxs.length - 1]) : null;
      yield* e.fn();
      if (f) f.end = this.seq;   // log lines f.log+1 … f.end are what this ability did
    }
  }
}

function checkAnswer(a, ans) {
  if (a.type === 'main' || a.type === 'react' || a.type === 'option') return Number.isInteger(ans) && ans >= 0 && ans < a.options.length ? '' : 'Pick one of the options.';
  if (a.type === 'yesno') return typeof ans === 'boolean' ? '' : 'Yes or no.';
  if (a.type === 'number') return Number.isInteger(ans) && ans >= a.min && ans <= a.max ? '' : `Pick ${a.min}–${a.max}.`;
  if (a.type === 'pick') {
    if (!Array.isArray(ans) || ans.length < a.min || ans.length > a.max) return a.min === a.max ? `Pick ${a.min}.` : `Pick ${a.min}–${a.max}.`;
    if (new Set(ans).size !== ans.length || ans.some(i => !Number.isInteger(i) || i < 0 || i >= a.from.length)) return 'Invalid choice.';
    return '';
  }
  return 'Unknown decision.';
}

/** Rebuild a game from its setup and answer log (both phones do this). */
export function replay(setup, lib, answers) {
  const g = new Game(setup, lib);
  for (const a of answers) {
    if (a.concede != null) { g.concede(a.concede); break; }
    const err = g.act(a.who, a.ans);
    if (err) { g.desync = `Answer ${g.answers.length + 1} was refused: ${err}`; break; }
  }
  return g;
}
