// Magic (Commander, 2 players) rules engine for online play. Same idea as engine.js: deterministic, one generator that
// yields decisions; both phones replay the same answers. The cards are in mtg-cards.js (by name). Rule numbers refer to
// the Magic Comprehensive Rules. Kept simple on purpose: triggers of one player go on the stack in the order they
// happened, combat damage among several blockers is dealt so that as many as possible die, and nobody is asked to
// respond when they have nothing that matters at that moment.
// 2 (26 Dec 2026): cards that can't make mana right now aren't offered for it. Games started with 1 keep 1.
// 3 (26 Dec 2026): paying keeps the mana you still need for your other cards, and you can choose what to tap yourself.
// 4 (30 Dec 2026): the cat deck (Jetmir): monarch, face-down cards, lands on the back, cards played from exile, hybrid mana,
// extra combat and main phases, limits on attacking and blocking. Nothing changes for the decks before it.
export const MTG_V = 4;
const END = Symbol('game over');
const COLS = ['W', 'U', 'B', 'R', 'G'];
const hash = s => { let h = 2166136261 >>> 0; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const mulberry = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** '{2}{B}{B}' → { n: 2, W, U, B, R, G, x } */
export const cost = s => { const c = { n: 0, x: 0, W: 0, U: 0, B: 0, R: 0, G: 0 }; for (const [, t] of String(s || '').matchAll(/\{([^}]+)\}/g)) { if (/^\d+$/.test(t)) c.n += +t; else if (t === 'X') c.x++; else if (t in c) c[t]++; else if (/^[WUBRG]\/[WUBRG]$/.test(t)) (c.h ||= []).push(t[0] + t[2]); } return c; };
const total = c => c.n + COLS.reduce((s, k) => s + c[k], 0) + (c.h?.length || 0);
/** A creature lying face down (disguise). */
export const DOWN = { n: 'Face-down creature', tl: 'Creature', pw: '2', tough: '2', mc: '', col: [] };
const fronts = new Map();
/** Cards with a land on the back count as their front everywhere except when played as the land. */
const front = d => { if (!d || !d.tl.includes(' // ')) return d; let f = fronts.get(d.id); if (!f) fronts.set(d.id, f = { ...d, n: d.n.split(' // ')[0], tl: d.tl.split(' // ')[0] }); return f; };
const typeCache = new Map();
const parseType = tl => { let r = typeCache.get(tl); if (!r) { const [a, b = ''] = tl.split(' — '); r = { t: a.split(' ').filter(x => !['Legendary', 'Basic', 'Token'].includes(x)), sup: a.split(' ').filter(x => ['Legendary', 'Basic', 'Token'].includes(x)), sub: b.split(' ').filter(Boolean) }; typeCache.set(tl, r); } return r; };
const BASIC = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };

export class MtgGame {
  /** @param setup { seed, players: [{ name, commander: cardId, main: { cardId: n } }] }  @param lib { cards: Map, scripts: { name: script } } */
  constructor(setup, lib) {
    this.v = setup.v || MTG_V; this.C = lib.cards; this.S = lib.scripts; this.rand = mulberry(hash(setup.seed));
    this.objs = {}; this.nid = 0; this.bf = []; this.stack = []; this.pending = []; this.mods = []; this.delayed = []; this.watch = [];
    this.logs = []; this.seq = 0; this.fxs = []; this.turn = 0; this.turnN = 0; this.phase = 'setup'; this.winner = null; this.reason = ''; this.combat = null; this.flags = {};
    this.P = setup.players.map((p, i) => ({ i, name: p.name || `Player ${i + 1}`, life: 40, library: [], hand: [], graveyard: [], exile: [], command: [], pool: this.noMana(), keep: this.noMana(), cmd: null, casts: 0, cmdDmg: {}, lands: 0, drawn: 0, cast: 0, skip: -1, start: 0, attackedBy: -9, gain: 0, lost: 0, castC: 0, castN: 0, more: 0, came: 0, next: [] }));
    this.batch = 0; this.extra = 0; this.xcombat = 0; this.monarch = null; this.crownSrc = null;
    setup.players.forEach((p, i) => {
      for (const id of Object.keys(p.main).sort()) for (let k = 0; k < p.main[id] - (id === p.commander ? 1 : 0); k++) this.P[i].library.push(this.make(id, i, 'library').uid);
      const c = this.make(p.commander, i, 'command'); c.isCmd = true; this.P[i].cmd = c.uid; this.P[i].command.push(c.uid);
      this.shuffle(this.P[i].library);
    });
    this.ask = null; this.answers = []; this.co = this.run(); this.next(undefined);
  }
  noMana() { return { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }; }
  next(input) { const r = this.co.next(input); this.ask = r.done ? null : r.value; if (this.ask) this.ask.n = this.answers.length; }
  act(who, ans) {
    const a = this.ask; if (!a) return 'The game is over.'; if (who !== a.who) return 'Not your decision.';
    const bad = checkAnswer(a, ans); if (bad) return bad;
    this.answers.push({ who, ans }); this.next(ans); return '';
  }
  concede(who) { if (this.winner != null) return; this.winner = 1 - who; this.reason = `${this.P[who].name} conceded`; this.log(`${this.P[who].name} concedes.`); this.ask = null; this.phase = 'over'; }
  *run() { try { yield* this.setup(); for (;;) yield* this.doTurn(); } catch (e) { if (e !== END) throw e; this.phase = 'over'; } }
  stateHash() {
    const id = u => { const o = this.objs[u]; return o ? (o.tok ? o.tok.n : o.id.slice(4, 12)) + (o.tapped ? '*' : '') + (o.counters['+1/+1'] || '') + (o.damage || '') : String(u); };
    const a = this.ask;
    return hash([this.P.map(P => [P.life, P.library, P.hand, P.graveyard, P.exile, P.command].map(z => (Array.isArray(z) ? z.map(id).join() : z)).join('|')).join('#'), this.bf.map(u => id(u) + this.objs[u].ctrl).join(), this.stack.length, this.turnN, this.phase, ...(this.monarch != null ? ['m' + this.monarch] : []),
      a ? `${a.who}:${a.type}:${(a.options || []).map(o => `${o.k}:${o.uid || ''}:${o.ai ?? ''}`).join()}:${(a.from || []).join()}` : ''].join('§')).toString(36);
  }
  log(t) { this.logs.push({ n: ++this.seq, turn: this.turnN, t }); }
  fx(e) { this.fxs.push({ n: this.fxs.length + 1, log: this.seq, turn: this.turnN, ...e }); }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  rival(p) { return 1 - p; }

  // ───────── cards and what they are right now ─────────
  make(id, owner, zone) { const uid = `m${++this.nid}`; return this.objs[uid] = { uid, id, owner, ctrl: owner, zone, inc: 0, tapped: false, since: 0, counters: {}, damage: 0, atts: [], on: null }; }
  def(o) { return o.tok || o.copyTok || front(this.C.get(o.copy || o.id)) || { n: '?', tl: 'Artifact', mc: '' }; }
  name(o) { return this.def(o).n; }
  short(o) { return this.name(o).split(', ')[0]; }
  sc(o) { return (o.tok && o.tok.script) || this.S[this.def(o).n] || {}; }
  mv(o) { const c = cost(this.def(o).mc); return total(c) + (o.zone === 'stack' ? c.x * (o.x || 0) : 0); }
  hasX(o) { return cost(this.def(o).mc).x > 0; }
  rnd(n) { return Math.floor(this.rand() * n); }
  /** Triggered abilities a card has right now: its own, what it gained as a copy, and until end of turn. */
  ons(o) { let L = this.sc(o).on || []; if (o.xon) L = [...L, ...o.xon]; if (o.zone === 'bf') for (const m of this.mods) if (m.on && m.uid === o.uid && m.inc === o.inc) L = [...L, ...m.on]; return L; }
  /** Protection: src can't target, block or damage o. */
  prot(o, src) { if (!src || o.zone !== 'bf') return false; if (this.sc(o).prot?.(this, o, src)) return true; if (this.mods.some(m => m.prot && m.uid === o.uid && m.inc === o.inc && this.colors(src).includes(m.prot))) return true; return this.bf.some(u => { const s = this.objs[u]; return !s.phased && this.sc(s).static?.prot?.(this, s, o, src); }); }
  list(p, f) { const r = []; for (const u of this.bf) { const o = this.objs[u]; if (!o.phased && (p == null || o.ctrl === p) && (!f || f(o))) r.push(o); } return r; }
  have(p, n) { return this.list(p, o => this.name(o) === n); }
  is(o, t) { return this.ty(o).t.includes(t); }
  sub(o, s) { return this.ty(o).sub.includes(s); }
  legendary(o) { return this.ty(o).sup.includes('Legendary'); }
  basic(o) { return this.ty(o).sup.includes('Basic'); }
  hero(o) { return this.sub(o, 'Hero'); }
  ty(o) {
    const b = parseType(this.def(o).tl); let t = b.t, sub = b.sub;
    const add = x => { if (!t.includes(x)) t = [...t, x]; };
    if (o.zone === 'bf') {
      if (o.crewed === this.turnN) { add('Artifact'); add('Creature'); }
      if (o.counters.necrodermis) add('Artifact');
      if (o.counters['+1/+1'] && t.includes('Creature') && this.bf.some(u => { const x = this.objs[u]; return x.ctrl === o.ctrl && !x.phased && this.def(x).n === 'The Flesh Is Weak'; })) add('Artifact');
      if (o.chosen && this.name(o) === 'Metallic Mimic' && !sub.includes(o.chosen)) sub = [...sub, o.chosen];
    }
    if (t.includes('Creature') && !t.includes('Artifact')) { const p = o.zone === 'bf' || o.zone === 'stack' ? o.ctrl : o.owner; if (this.bf.some(u => { const x = this.objs[u]; return x.ctrl === p && !x.phased && this.def(x).n === 'Biotransference'; })) add('Artifact'); }
    return { t, sub, sup: b.sup };
  }
  colors(o) { const d = this.def(o); if (d.col) return d.col; const c = cost(d.mc); return COLS.filter(k => c[k] || c.h?.some(h => h.includes(k))); }
  kw(o) {
    const r = new Set(this.sc(o).kw || []);
    if (o.zone !== 'bf') return r;
    for (const m of this.mods) if (m.uid === o.uid && m.inc === o.inc && m.kw) for (const k of m.kw) r.add(k);
    for (const s of this.list()) { const st = this.sc(s).static; if (st?.kw) for (const k of st.kw(this, s, o) || []) r.add(k); }
    for (const m of this.mods) if (m.lose && m.uid === o.uid && m.inc === o.inc) for (const k of m.lose) r.delete(k);
    return r;
  }
  has(o, k) { return this.kw(o).has(k); }
  /** Ward costs it has right now: its own and what an Aura gives. */
  wards(o) { const L = this.sc(o).ward ? [this.sc(o).ward] : []; if (o.zone === 'bf') for (const u of o.atts) { const w = this.sc(this.objs[u]).gives?.ward; if (w) L.push(w); } return L; }
  /** Do two cards share a creature type? */
  share(a, b) { const y = this.ty(a).sub; return this.ty(b).sub.some(s => y.includes(s)); }
  pt(o) {
    const d = this.def(o); let p = +d.pw || 0, t = +d.tough || 0;
    if (o.zone !== 'bf') return [p, t];
    const L = this.list();
    for (const s of L) { const b = this.sc(s).static?.base?.(this, s, o); if (b) [p, t] = b; }
    p += (o.counters['+1/+1'] || 0); t += (o.counters['+1/+1'] || 0);
    for (const s of L) { const b = this.sc(s).static?.pt?.(this, s, o); if (b) { p += b[0]; t += b[1]; } }
    for (const m of this.mods) if (m.uid === o.uid && m.inc === o.inc && m.pt) { p += m.pt[0]; t += m.pt[1]; }
    return [p, t];
  }
  pw(o) { return this.pt(o)[0]; }
  modified(o) { return Object.values(o.counters).some(n => n > 0) || o.atts.some(u => { const a = this.objs[u]; return this.sub(a, 'Equipment') || (this.sub(a, 'Aura') && a.ctrl === o.ctrl); }); }
  sick(o) { return this.is(o, 'Creature') && o.since >= this.P[o.ctrl].start && !this.has(o, 'haste'); }
  arts(p) { return this.list(p, o => this.is(o, 'Artifact')); }
  crs(p) { return this.list(p, o => this.is(o, 'Creature')); }
  swamps(p) { return this.list(p, o => this.sub(o, 'Swamp')).length; }
  threeSame(p) { const m = {}; for (const o of this.list(p, x => this.is(x, 'Land'))) { const n = this.name(o); m[n] = (m[n] || 0) + 1; } return Object.values(m).some(n => n >= 3); }
  mod(o, m) { this.mods.push({ uid: o.uid, inc: o.inc, ...m }); }
  cmdIn(p) { const c = this.objs[this.P[p].cmd]; return c.zone === 'bf' && c.ctrl === p ? c : null; }

  // ───────── decisions ─────────
  *pick(who, { from, min = 1, max = 1, q, src, kind = 'pick', auto = true, valid, labels, pre }) {
    max = Math.min(max, from.length); min = Math.min(min, max);
    if (!from.length || max === 0) return [];
    if (auto && min === max && min === from.length) return from.slice();
    const a = yield { type: 'pick', who, from, min, max, prompt: q, src: src?.uid || src, kind, valid, labels, ...(pre ? { pre } : {}) };
    return a.map(i => from[i]);
  }
  *yn(who, q, src) { return yield { type: 'yesno', who, prompt: q, src: src?.uid || src }; }
  *opt(who, q, options, src) { if (options.length === 1) return 0; return yield { type: 'option', who, prompt: q, options, src: src?.uid || src }; }
  *num(who, q, min, max, src) { if (min >= max) return min; return yield { type: 'number', who, prompt: q, min, max, src: src?.uid || src }; }
  *creatureType(p, src) {
    const m = {}; const P = this.P[p];
    for (const u of [...P.library, ...P.hand, ...P.graveyard, ...P.command, ...this.list(p).map(o => o.uid)]) { const o = this.objs[u], y = this.ty(o); if (y.t.includes('Creature')) for (const s of y.sub) m[s] = (m[s] || 0) + 1; }
    const L = Object.keys(m).sort((a, b) => m[b] - m[a] || (a < b ? -1 : 1)).slice(0, 14);
    return L.length ? L[yield* this.opt(p, `${this.short(src)}: choose a creature type`, L, src)] : 'Human';
  }

  // ───────── mana ─────────
  /** Mana abilities of a permanent right now: [{ mi, ab, src }] (Trazyn has those of artifact cards in your graveyard). */
  manaAbs(o) {
    const y = this.ty(o), land = y.t.includes('Land'), toxic = land && this.list().find(x => this.sc(x).allLands);
    if (toxic) return [{ mi: 't', src: o, ab: this.sc(toxic).allLands }];
    const L = (this.sc(o).mana || []).map((ab, mi) => ({ ab, mi, src: o }));
    if (land && !this.sc(o).mana) L.push({ mi: 0, src: o, ab: { make: () => y.sub.filter(s => BASIC[s]).map(s => [BASIC[s], 1]) } });
    if (this.sc(o).gyAbilities) for (const u of this.P[o.ctrl].graveyard) { const x = this.objs[u]; if (this.is(x, 'Artifact')) (this.sc(x).mana || []).forEach((ab, mi) => L.push({ ab, mi: `${u}/${mi}`, src: o, via: x })); }
    if (land) for (const s of this.list()) { const ab = this.sc(s).grant?.(this, s, o); if (ab) L.push({ ab, mi: `g${s.uid}`, src: o }); }
    return L;
  }
  usable(o, ab) { return !(ab.tap !== false && (o.tapped || this.sick(o))) && (!ab.can || ab.can(this, o)); }
  landBonus(o, c) { return this.is(o, 'Land') ? this.have(o.ctrl, 'Caged Sun').filter(s => s.chosen === c).length : 0; }
  /** Extra mana a land gives because of an Aura on it (Overgrowth). */
  extraMana(o) { let e = null; for (const u of o.atts) { const x = this.sc(this.objs[u]).extra; if (x) { e = e || {}; if (typeof x === 'function') { const y = x(this, this.objs[u]); for (const k in y) e[k] = (e[k] || 0) + y[k]; } else for (const k in x) e[k] = (e[k] || 0) + x[k]; } } return e; }
  sources(p, use) {
    const r = [], cv = use?.spell && this.sc(use.spell).convoke;
    for (const o of this.list(p)) {
      const ch = [], ex = o.atts.length && this.is(o, 'Land') ? this.extraMana(o) : null;
      for (const { ab, mi } of this.manaAbs(o)) if (!ab.manual && this.usable(o, ab) && (!ab.only || ab.only(this, o, use))) for (const [c, n] of ab.make(this, o)) if (!ch.some(x => x.c === c && x.n === n && !x.pain)) ch.push({ mi, ab, c, n: n + this.landBonus(o, c), pain: ab.pain || ab.life || 0, ...(ab.fee ? { fee: ab.fee } : {}), ...(ab.plus || ex ? { ex: { ...(ab.plus?.(c) || {}), ...(ex || {}) } } : {}) });
      if (cv && !ch.length && !o.tapped && this.is(o, 'Creature')) for (const c of [...this.colors(o), 'C']) ch.push({ mi: 'cv', ab: { convoke: true }, c, n: 1, pain: 0 });
      if (ch.length) r.push({ o, ch, flex: ch.some(x => x.ab.first?.(this, use)) ? -5 : new Set(ch.map(x => x.c)).size * 2 + (this.is(o, 'Creature') ? 5 : 0) + (ch[0].ab.convoke ? 20 : 0) + (this.v >= 3 ? (this.basic(o) ? 0 : .5) + (this.sc(o).acts ? 1 : 0) : 0) });
    }
    return r;
  }
  /** Which permanents to tap for a cost: a list of [source, choice], or null if it can't be paid. */
  solve(p, c, use, { keepArts = 0, ban, only } = {}) {
    const P = this.P[p], pool = {}; for (const k in P.pool) pool[k] = P.pool[k] + P.keep[k];
    let S = this.sources(p, use).filter(s => !ban?.has(s.o.uid));
    if (only) S = S.filter(s => only.has(s.o.uid));
    if (keepArts) S.forEach(s => { if (this.is(s.o, 'Artifact')) s.flex += 20; });
    S.sort((a, b) => a.flex - b.flex);
    const pips = [...COLS.flatMap(k => Array(c[k]).fill(k)), ...(c.h || [])].sort((a, b) => S.filter(s => s.ch.some(x => a.includes(x.c))).length - S.filter(s => s.ch.some(x => b.includes(x.c))).length);
    let steps = 0;
    const rec = (i, used, pl) => {
      if (++steps > 4000) return null;
      if (i === pips.length) {
        const fees = used.reduce((a, u) => a + (u[1].fee || 0), 0), free0 = COLS.concat('C').reduce((a, k) => a + pool[k], 0);
        let need = c.n + fees; const left = { ...pl }; for (const k of ['C', ...COLS]) { const t = Math.min(need, left[k]); need -= t; left[k] -= t; }
        const out = used.slice();
        const rest = S.filter(s => !used.some(u => u[0] === s)).map(s => [s, s.ch.filter(x => !x.fee || x.ex)]).filter(([, L]) => L.length).map(([s, L]) => [s, L.reduce((a, b) => (b.pain - a.pain || a.n - b.n) < 0 || (a.pain === b.pain && b.n > a.n) ? b : a)]);
        const worth = x => x.n + (x.ex ? Object.values(x.ex).reduce((a, b) => a + b, 0) : 0) - (x.fee || 0);
        while (need > 0) {
          if (!rest.length) return null;
          let bi = rest.findIndex(([s, x]) => worth(x) <= need && worth(x) > 1); if (bi < 0) bi = rest.findIndex(([, x]) => worth(x) <= need); if (bi < 0) bi = 0;
          const [e] = rest.splice(bi, 1); out.push(e); need -= worth(e[1]);
        }
        // a filter land's {1} has to come from somewhere else
        const nf = out.filter(u => u[1].fee).length; if (nf && out.length - nf + free0 < nf) return null;
        return out;
      }
      const k = pips[i];   // 'G', or 'RG' for a hybrid symbol
      for (const q of k) if (pl[q] > 0) { const r = rec(i + 1, used, { ...pl, [q]: pl[q] - 1 }); if (r) return r; }
      const seen = new Set();
      for (const s of S) {
        if (used.some(u => u[0] === s)) continue;
        for (const x of s.ch) if (k.includes(x.c)) {
          const sig = s.ch.map(y => y.c + y.n + (y.fee || '') + (y.ex ? JSON.stringify(y.ex) : '')).join() + '/' + x.n + x.pain + (x.fee || '') + (k.length > 1 ? x.c : ''); if (seen.has(sig)) continue; seen.add(sig);
          const q = { ...pl, [x.c]: pl[x.c] + x.n - 1 }; if (x.ex) for (const e in x.ex) q[e] += x.ex[e];
          const r = rec(i + 1, [...used, [s, x]], q); if (r) return r;
        }
      }
      // the extra mana of a land (Utopia Sprawl) can be what pays for it
      if (this.v >= 4) for (const s of S) if (!used.some(u => u[0] === s)) for (const x of s.ch) for (const e of k) if (x.ex?.[e] && !k.includes(x.c)) {
        const q = { ...pl, [x.c]: pl[x.c] + x.n }; for (const z in x.ex) q[z] += x.ex[z]; q[e]--;
        const r = rec(i + 1, [...used, [s, x]], q); if (r) return r;
      }
      return null;
    };
    return rec(0, [], pool);
  }
  canPay(p, c, use, o) { return !!this.solve(p, c, use, o); }
  /** The best way to pay: tries other sources as long as that leaves more of your cards payable afterwards. */
  best(p, c, use, opts = {}) {
    let plan = this.solve(p, c, use, opts); if (!plan || !plan.length) return plan;
    const ids = L => L.map(([s]) => s.o.uid), all = this.sources(p, use).filter(s => !opts.ban?.has(s.o.uid)); if (plan.length >= all.length) return plan;
    const P = this.P[p], my = this.turn === p, rest = [];
    for (const u of [...P.hand, ...P.command]) { const o = this.objs[u]; if (o === use?.spell || this.is(o, 'Land') || !(my || this.instantOk(p, o))) continue; rest.push([this.spellCost(p, o, o.zone), { spell: o }, 10 + this.mv(o) / 4]); }
    for (const o of this.list(p)) for (const ab of this.sc(o).acts || []) if (typeof ab.mana === 'string' && ab.mana && (my || !ab.sorcery) && !(ab.tap && (o.tapped || this.sick(o)))) rest.push([cost(ab.mana), { ability: o }, 2, ab.tap ? o.uid : null]);
    const score = L => {
      const used = new Set([...(opts.ban || []), ...ids(L)]); let v = 0;
      for (const [k, w, n, self] of rest) { if (self && used.has(self)) continue; if (this.solve(p, k, w, { ban: self ? new Set([...used, self]) : used })) v += n; }
      for (const s of all) if (!used.has(s.o.uid)) v += .1 * new Set(s.ch.map(x => x.c)).size;
      for (const [s, x] of L) v -= (this.is(s.o, 'Creature') ? 1.5 : 0) + (x.pain || 0) + (this.basic(s.o) ? 0 : .2) + (this.sc(s.o).acts ? .3 : 0) + .05 * x.n;
      return v;
    };
    let v = score(plan);
    for (let k = 0; k < 6; k++) {
      let up = null;
      for (const u of ids(plan)) { const q = this.solve(p, c, use, { ...opts, ban: new Set([...(opts.ban || []), ...(plan.no || []), u]) }); if (!q) continue; q.no = [...(plan.no || []), u]; const w = score(q); if (w > v + 1e-9) { v = w; up = q; } }
      if (!up) break; plan = up;
    }
    return plan;
  }
  /** Could this be paid in more than one way? Then "choose what to tap" is offered. */
  choice(p, c, use, opts) { const n = this.sources(p, use).filter(s => !opts?.ban?.has(s.o.uid)).length; return n > 1 && total(c) > 0 && (this.solve(p, c, use, opts)?.length || n) < n; }
  *pay(p, c, use, opts) {
    let plan = this.v >= 3 ? this.best(p, c, use, opts) : this.solve(p, c, use, opts); if (!plan) return false;
    if (opts?.man && plan.length) {
      const S = this.sources(p, use).filter(s => !opts.ban?.has(s.o.uid)), from = S.map(s => s.o.uid), txt = `${c.n ? `{${c.n}}` : ''}${COLS.map(k => `{${k}}`.repeat(c[k])).join('')}${(c.h || []).map(h => `{${h[0]}/${h[1]}}`).join('')}`;
      const L = yield* this.pick(p, { from, min: 1, max: from.length, q: `Tap what to pay ${txt}?`, src: use?.spell || use?.ability, kind: 'pay', auto: false, pre: plan.map(([s]) => from.indexOf(s.o.uid)), valid: u => (this.solve(p, c, use, { ...opts, only: new Set(u) }) ? '' : 'That doesn\'t pay for it yet.') });
      plan = this.solve(p, c, use, { ...opts, only: new Set(L) });
    }
    const P = this.P[p], need = { ...c }, notes = [];
    for (const [s, x] of plan) { yield* this.tapMana(s.o, x.ab); if (x.pain) { if (x.ab.life) this.life(p, -x.pain); else this.damagePlayer(s.o, p, x.pain); } P.pool[x.c] += x.n; if (x.ex) for (const e in x.ex) P.pool[e] += x.ex[e]; if (x.fee) need.n += x.fee; if (x.ab.note) notes.push([s.o, x.ab]); }
    const take = (k, n) => { for (const z of [P.pool, P.keep]) { const t = Math.min(n, z[k]); z[k] -= t; n -= t; } return n; };
    for (const k of COLS) take(k, need[k]); for (const h of need.h || []) if (take(h[0], 1)) take(h[1], 1);
    let n = need.n; for (const k of ['C', ...COLS]) n = take(k, n);
    for (const [o, ab] of notes) ab.note(this, o, use, p);
    return true;
  }
  *tapMana(o, ab) { if (ab.tap !== false) yield* this.tap(o); ab.after?.(this, o); }

  // ───────── moving cards ─────────
  zoneArr(o) { return o.zone === 'bf' ? this.bf : o.zone === 'stack' || o.zone === 'gone' ? null : this.P[o.owner][o.zone]; }
  snap(o) { const [p, t] = this.pt(o); return { uid: o.uid, inc: o.inc, o, ctrl: o.ctrl, owner: o.owner, pw: p, tough: t, ...this.ty(o), name: this.name(o), counters: { ...o.counters }, atts: o.atts.slice(), token: !!o.tok, hurtBy: o.hurtBy || {}, colors: this.colors(o), def: this.def(o) }; }
  /** Move cards together (so that things leaving at the same time see each other leave). Returns the snapshots of permanents that left. */
  moveAll(list, zone, { bottom = false, watchers } = {}) {
    const seen = watchers || this.list(), left = [];
    const gyArt = {};
    for (const o of list) {
      if (o.zone === 'gone') continue;
      let z = zone; const from = o.zone;
      if (from === 'bf' && (o.unearthed || (o.exileT === this.turnN && z === 'graveyard'))) z = 'exile';
      o.lastCtrl = o.ctrl;
      if (from === 'graveyard' && this.is(o, 'Artifact') && !o.tok) gyArt[o.owner] = (gyArt[o.owner] || 0) + 1;
      const s = from === 'bf' ? this.snap(o) : null;
      const arr = this.zoneArr(o); if (arr) { const i = arr.indexOf(o.uid); if (i >= 0) arr.splice(i, 1); }
      if (s) {
        for (const u of o.atts) this.objs[u].on = null;
        if (o.on) { const h = this.objs[o.on]; h.atts = h.atts.filter(u => u !== o.uid); }
        if (this.combat) { this.combat.att = this.combat.att.filter(u => u !== o.uid); for (const k in this.combat.blk) this.combat.blk[k] = this.combat.blk[k].filter(u => u !== o.uid); }
        s.to = z; left.push(s);
      }
      o.inc++; o.ctrl = o.owner; o.tapped = false; o.counters = {}; o.damage = 0; o.dt = false; o.atts = []; o.on = null; o.copy = null; o.copyTok = null; o.chosen = null; o.unearthed = false; o.crewed = null; o.hurtBy = null; o.hurtT = null; o.phased = false; o.by = null; o.castBy = null; o.known = false; o.x = 0; o.k = 0; o.plus = 0; o.xon = null; o.held = null; o.lent = null; o.exileT = null; o.exPw = null; o.playBy = null; o.may = null;
      if (o.tok) { o.zone = 'gone'; continue; }
      o.zone = z; o.entered = this.turnN; const A = this.P[o.owner][z]; if (bottom) A.push(o.uid); else if (z === 'library') A.unshift(o.uid); else A.push(o.uid);
    }
    for (const p in gyArt) this.emit('artsLeftGy', { p: +p }, seen);
    if (left.length) for (const s of left) { this.emit('leave', { s, to: s.to }, seen); if (s.to === 'graveyard' && s.t.includes('Creature')) { this.flags['died' + this.turnN] = (this.flags['died' + this.turnN] || 0) + 1; this.fx({ k: 'die', uid: s.uid, p: s.ctrl, id: s.o.id, name: s.name }); this.emit('die', { s }, seen); } }
    return left;
  }
  move(o, zone, opt) { return this.moveAll([o], zone, opt)[0]; }
  /** Put a card (or a new token) onto the battlefield. */
  *enter(list, p, { tapped = false, extra, haste = false, from, attacking = false, cast = false, unearthed = false, on, after, face } = {}) {
    const inn = []; const xs = list.map(o => [o.x || 0, o.k || 0, o.plus || 0]);
    const seen0 = this.list();
    for (const o of list) {
      const was = o.zone;
      if (was === 'gone' && o.tok && o.used) continue;
      if (was !== 'stack' && !o.tok) { if (was === 'graveyard' && this.is(o, 'Artifact')) this.gyMoved = { ...(this.gyMoved || {}), [o.owner]: 1 }; const A = this.zoneArr(o); if (A) A.splice(A.indexOf(o.uid), 1); }
      const castBy = o.castBy;
      o.used = true; o.inc++; o.zone = 'limbo'; o.ctrl = p; o.came = this.turnN; [o.x, o.k, o.plus] = xs[list.indexOf(o)]; o.xon = null; o.held = null; o.lent = null; o.exileT = null; o.tapped = tapped; o.since = this.turnN; o.counters = {}; o.damage = 0; o.atts = []; o.on = null; o.unearthed = unearthed; o.chosen = null; o.copy = null; o.copyTok = face || null; o.may = null; o.phased = false; o.castBy = castBy;
      const as = this.sc(o).as; if (as) yield* as(this, o, p);
      const T = this.sc(o).tapped; if (T === true || (typeof T === 'function' && T(this, o, p))) o.tapped = true;
      inn.push({ o, from: from || was, cast });
    }
    for (const e of inn) {
      const o = e.o; o.zone = 'bf'; this.bf.push(o.uid); if (haste) this.mod(o, { kw: ['haste'], until: 'stay' });
      if (on && !on.phased && on.zone === 'bf') this.attach(o, on);
      this.fx({ k: 'enter', uid: o.uid, p, id: o.id, name: this.name(o), token: !!o.tok, from: e.from });
      const w = this.sc(o).withCounters?.(this, o); if (w) this.counters(o, w[0], w[1] + (w[0] === '+1/+1' ? o.plus || 0 : 0), p); if (o.plus && w?.[0] !== '+1/+1') this.counters(o, '+1/+1', o.plus, p); o.plus = 0;
      if (this.is(o, 'Creature')) this.P[p].came = this.turnN;
      if (this.is(o, 'Creature')) for (const m of this.list(p)) if (this.name(m) === 'Metallic Mimic' && m !== o && m.chosen && this.sub(o, m.chosen) && !inn.some(x => x.o === m)) this.counters(o, '+1/+1', 1, p);
      if (extra) { const x = extra(o); if (x) this.counters(o, '+1/+1', x, p); }
      if (attacking && this.combat) { o.tapped = true; this.combat.att.push(o.uid); }
      if (this.sc(o).saga) this.counters(o, 'lore', 1, p);
    }
    if (this.gyMoved) { const m = this.gyMoved; this.gyMoved = null; for (const q in m) this.emit('artsLeftGy', { p: +q }, seen0); }
    for (const e of inn) this.emit('enter', e);
    if (inn.length) this.emit('entered', { p, list: inn.map(e => e.o) });
    if (after) after(inn.map(e => e.o));
    return inn.map(e => e.o);
  }
  *token(p, d, n = 1, opt = {}) {
    if (n <= 0) return []; const L = [];
    for (const _ of this.have(p, 'Doubling Season')) n *= 2;
    const jf = this.have(p, 'Jinnie Fay, Jetmir\'s Second')[0];
    if (jf) { const k = n > 1 ? `${n} ` : 'a ', z = n > 1 ? 's' : '', i = yield* this.opt(p, `Jinnie Fay: what do you create instead of ${n > 1 ? `${n} ${d.n} tokens` : `a ${d.n} token`}?`, [`${n > 1 ? n + ' ' : ''}${d.n}${d.pw != null ? ` ${d.pw}/${d.tough}` : ''} (no change)`, `${k}Cat${z} 2/2 with haste`, `${k}Dog${z} 3/1 with vigilance`], jf); if (i) d = i === 1 ? JCAT : JDOG; }
    for (let i = 0; i < n; i++) { const uid = `m${++this.nid}`; L.push(this.objs[uid] = { uid, id: 'token', tok: d, owner: p, ctrl: p, zone: 'gone', inc: 0, counters: {}, damage: 0, atts: [], on: null }); }
    this.log(`${this.P[p].name} creates ${n} ${d.n}${n > 1 ? 's' : ''}.`);
    return yield* this.enter(L, p, { ...opt, from: 'token' });
  }
  /** What a token copy of this card is. */
  copyDef(o, more = {}) { const d = this.def(o); return { ...d, pic: o.copy || (o.tok ? d.pic : o.id), ...more }; }
  *fight(a, b) { if (a.zone !== 'bf' || b.zone !== 'bf') return; const x = this.pw(a), y = this.pw(b); this.log(`${this.name(a)} fights ${this.name(b)}.`); this.damageCreature(a, b, x); this.damageCreature(b, a, y); }
  /** Reveal cards from the top of a library until one fits: [that card or null, the others]. */
  until(p, f) { const L = []; for (const u of this.P[p].library) { const o = this.objs[u]; if (f(o)) { this.log(`${this.P[p].name} reveals ${L.length ? `${L.length} other card${L.length > 1 ? 's' : ''} and ` : ''}${this.name(o)}.`); this.fx({ k: 'show', p, uids: [u] }); return [o, L]; } L.push(o); } return [null, L]; }
  *scry(p, src) { const u = this.P[p].library[0]; if (u && (yield* this.yn(p, `Scry: the top card is ${this.name(this.objs[u])}. Put it on the bottom?`, this.objs[u]))) this.move(this.objs[u], 'library', { bottom: true }); }
  attach(a, o) { if (a.on) { const h = this.objs[a.on]; h.atts = h.atts.filter(u => u !== a.uid); } a.on = o.uid; if (!o.atts.includes(a.uid)) o.atts.push(a.uid); this.fx({ k: 'attach', uid: a.uid, to: o.uid }); }
  counters(o, kind, n, by) {
    if (n <= 0 || o.zone !== 'bf') return; if (kind === '+1/+1' && this.is(o, 'Creature')) n += this.have(o.ctrl, 'Hardened Scales').length;
    for (const _ of this.have(o.ctrl, 'Doubling Season')) n *= 2;
    const b = o.counters[kind] || 0; o.counters[kind] = b + n;
    this.fx({ k: 'counter', uid: o.uid, kind, d: n });
    this.emit('counters', { o, kind, n, by, before: b, after: b + n });
  }
  *tap(o) { if (o.tapped) return; o.tapped = true; if (this.is(o, 'Creature')) { const first = o.tapT !== this.turnN; o.tapT = this.turnN; this.emit('tapped', { o, first }); } }
  untap(o) { o.tapped = false; }
  destroy(list) { const L = list.filter(o => o.zone === 'bf' && !this.has(o, 'indestructible')); return this.moveAll(L, 'graveyard'); }
  sacrifice(list) { return this.moveAll(list.filter(o => o.zone === 'bf' && !o.atts.some(u => this.sc(this.objs[u]).noSac)), 'graveyard'); }
  exile(list) { return this.moveAll(list, 'exile'); }
  *mill(p, n) {
    const L = this.P[p].library.slice(0, n).map(u => this.objs[u]); this.moveAll(L, 'graveyard');
    if (L.length) { this.fx({ k: 'mill', p, uids: L.map(o => o.uid) }); this.log(`${this.P[p].name} mills ${L.map(o => this.name(o)).join(', ')}.`); }
    return L;
  }
  *draw(p, n = 1) {
    if (n > 1 && this.have(1 - p, 'Alms Collector').length) { this.log(`Alms Collector: ${this.P[p].name} and ${this.P[1 - p].name} each draw one card instead.`); this.fx({ k: 'trigger', uid: this.have(1 - p, 'Alms Collector')[0].uid, p: 1 - p, text: 'Each of you draws one card instead' }); yield* this.draw(p, 1); yield* this.draw(1 - p, 1); return; }
    const P = this.P[p]; let got = 0;
    if (n > 0 && this.have(p, 'Abundance').length) {
      const i = yield* this.opt(p, `Abundance: ${n > 1 ? `instead of drawing ${n} cards` : 'instead of drawing'}?`, ['Draw as usual', 'Find a land', 'Find a nonland card'], this.have(p, 'Abundance')[0]);
      if (i) { for (let k = 0; k < n; k++) { const [o, rest] = this.until(p, x => this.is(x, 'Land') === (i === 1)); if (o) this.move(o, 'hand'); this.moveAll(rest, 'library', { bottom: true }); } return; }
    }
    for (let i = 0; i < n; i++) {
      if (!P.library.length) {
        if (this.have(p, 'Out of the Tombs').length) {
          const c = P.graveyard.filter(u => this.is(this.objs[u], 'Creature')); if (!c.length) { this.lose(p, 'has no cards left'); continue; }
          const [u] = yield* this.pick(p, { from: c, q: 'Out of the Tombs: return a creature instead of drawing', kind: 'gy' }); this.log(`${P.name} returns ${this.name(this.objs[u])} instead of drawing.`); yield* this.enter([this.objs[u]], p); continue;
        }
        P.empty = true; continue;
      }
      const o = this.objs[P.library.shift()]; o.zone = 'hand'; o.inc++; P.hand.push(o.uid); P.drawn++; got++; this.emit('draw', { p, nth: P.drawn, o });
      if (P.drawn === 1 && this.sc(o).miracle) { const m = this.sc(o).miracle, inc = o.inc; this.pending.push({ o, inc, p, e: {}, t: { text: 'Miracle', fn: function* (g, c) { if (o.zone !== 'hand' || o.inc !== inc || !g.canPay(p, cost(m), { spell: o })) return; if (yield* g.yn(p, `Miracle: cast ${g.name(o)} for less now?`, o)) yield* g.cast(p, o, 'hand', { alt: m }); } } }); }
    }
    if (got) { this.fx({ k: 'draw', p, n: got }); this.log(`${P.name} draws ${got === 1 ? 'a card' : got + ' cards'}.`); }
  }
  life(p, d, src) { if (!d) return; if (d > 0 && this.have(1 - p, 'Plague Drone').length) d = -d; this.P[p].life += d; const first = !this.P[p].gain; if (d > 0) this.P[p].gain += d; else this.P[p].lost -= d; this.fx({ k: 'life', p, d }); this.log(`${this.P[p].name} ${d > 0 ? 'gains' : 'loses'} ${Math.abs(d)} life (${this.P[p].life}).`); if (d > 0) this.emit('gain', { p, n: d, first }); }
  lose(p, why) {
    const t = this.have(p, 'The Golden Throne')[0];
    if (t) { this.exile([t]); this.P[p].life = 1; this.P[p].empty = false; this.log(`${this.P[p].name} ${why}, but The Golden Throne is exiled instead: 1 life.`); this.fx({ k: 'life', p, d: 1 }); return; }
    this.winner = 1 - p; this.reason = `${this.P[p].name} ${why}`; this.log(`${this.reason}. ${this.P[1 - p].name} wins!`); this.fx({ k: 'win', p: 1 - p }); throw END; }
  wins(p, why) { this.winner = p; this.reason = `${this.P[p].name} ${why}`; this.log(`${this.reason} and wins!`); this.fx({ k: 'win', p }); throw END; }
  /** The monarch draws a card at the end of their turn; whoever deals combat damage to the monarch takes the crown. */
  crown(p, src) { this.crownSrc = src; if (this.monarch === p) return; this.monarch = p; this.log(`${this.P[p].name} is the monarch now.`); this.fx({ k: 'crown', p, uid: src.uid }); }
  /** Exile it until the other card leaves the battlefield. */
  exileUntil(o, by, inc, p) {
    this.exile([o]); if (o.zone !== 'exile') return; const oi = o.inc;
    this.watch.push({ ev: 'leave', stay: true, src: by, p, text: `${this.name(o)} comes back`, if: e => e.s.uid === by.uid && e.s.inc === inc, fn: function* (h) { if (o.inc === oi) yield* h.comeBack(o); } });
  }
  /** A card in exile returns to the battlefield; an Aura is put on something its owner chooses. */
  *comeBack(o) {
    if (o.zone !== 'exile') return; let on;
    if (this.sub(o, 'Aura')) { const from = this.targets({ o, p: o.owner }, this.sc(o).tg[0]); if (!from.length) return; const [u] = yield* this.pick(o.owner, { from, q: `${this.short(o)}: put it on what?`, src: o, kind: 'target' }); on = this.objs[u]; }
    yield* this.enter([o], o.owner, { on });
  }
  /** May this player play that exiled card now? */
  mayPlay(p, o) { return !!o.may && o.may.p === p && this.turnN <= o.may.t; }
  *discard(p, n, q) { const L = yield* this.pick(p, { from: this.P[p].hand.slice(), min: n, max: n, q: q || `Discard ${n} card${n > 1 ? 's' : ''}`, kind: 'discard' }); this.moveAll(L.map(u => this.objs[u]), 'graveyard'); if (L.length) this.log(`${this.P[p].name} discards ${L.map(u => this.name(this.objs[u])).join(', ')}.`); }
  /** Search your library for basic lands. */
  *searchLand(p, max, src, { ok = o => this.basic(o), to = 'bf', same = false, tapped = true } = {}) {
    const names = new Set(), from = []; const lib = this.P[p].library.map(u => this.objs[u]).filter(ok);
    for (const o of lib) { const n = lib.filter(x => this.name(x) === this.name(o) && from.includes(x.uid)).length; if (n < max) from.push(o.uid); names.add(this.name(o)); }
    const ch = yield* this.pick(p, { from, min: 0, max, q: `${this.short(src)}: search for ${max > 1 ? `up to ${max} basic lands${same ? ' of one kind' : ''}` : 'a basic land'}`, kind: 'search', auto: false, valid: same ? L => (new Set(L.map(u => this.name(this.objs[u]))).size > 1 ? 'They must be the same kind of land.' : '') : undefined });
    const L = ch.map(u => this.objs[u]);
    if (to === 'bf') yield* this.enter(L, p, { tapped }); else { this.moveAll(L, to); }
    this.shuffle(this.P[p].library); this.log(`${this.P[p].name} finds ${L.map(o => this.name(o)).join(' and ') || 'nothing'}.`);
    return L;
  }

  // ───────── damage ─────────
  redirect(p, o) { const r = this.shield?.[p]; if (!r || r.turn !== this.turnN) return null; const x = this.objs[r.uid]; return x.zone === 'bf' && x.inc === r.inc && !x.phased && x !== o ? x : null; }
  bonus(src, p) { return p !== src.ctrl ? this.have(src.ctrl, 'Thor, Asgard\'s Avenger').filter(t => t !== src).length : 0; }
  damagePlayer(src, p, n, combat = false) {
    if (n <= 0 || (combat && this.noCombat === this.turnN)) return 0;
    n += this.bonus(src, p);
    const x = this.redirect(p); if (x) return this.damageCreature(src, x, n, combat, true);
    const nine = this.have(p, 'Nine Lives')[0]; if (nine) { this.log(`Nine Lives prevents ${n} damage from ${this.name(src)}.`); this.counters(nine, 'incarnation', 1, p); return 0; }
    if (combat && this.monarch === p && src.ctrl !== p) this.pending.push({ o: src, inc: src.inc, p: src.ctrl, e: {}, t: { text: 'Becomes the monarch', fn: function* (g, c) { g.crown(c.p, g.crownSrc); } } });
    const P = this.P[p]; P.life -= n; P.lost += n; this.fx({ k: 'dmg', p, d: n, src: src.uid, combat }); this.log(`${this.name(src)} deals ${n} to ${P.name} (${P.life}).`);
    if (combat && src.isCmd) P.cmdDmg[src.uid] = (P.cmdDmg[src.uid] || 0) + n;
    this.dealt(src, n); this.emit('dmgPlayer', { src, p, n, combat }); return n;
  }
  damageCreature(src, o, n, combat = false, moved = false) {
    if (n <= 0 || o.zone !== 'bf' || (combat && this.noCombat === this.turnN)) return 0;
    if (!moved) { n += this.bonus(src, o.ctrl); const x = this.redirect(o.ctrl, o); if (x) return this.damageCreature(src, x, n, combat, true); }
    if (this.prot(o, src)) return 0;
    if (this.sc(o).betray) { o.betrayed = true; return 0; }
    o.damage += n; if (this.has(src, 'deathtouch')) o.dt = true; (o.hurtBy ||= {})[src.uid] = this.turnN;
    this.fx({ k: 'dmg', uid: o.uid, d: n, src: src.uid, combat }); const first = o.hurtT !== this.turnN; o.hurtT = this.turnN;
    this.dealt(src, n); this.emit('dmgCreature', { src, o, n, combat, first }); return n;
  }
  dealt(src, n) { if (this.has(src, 'lifelink')) this.life(src.ctrl, n); }

  // ───────── events, triggers, the stack ─────────
  emit(ev, e, watchers) {
    const seen = new Set();
    const chk = (o, zone, ctrl) => { if (seen.has(o.uid)) return; seen.add(o.uid); for (const t of this.ons(o)) if (t.ev === ev && (t.zone || 'bf') === zone && (!t.if || t.if(this, { o, p: ctrl, e }))) this.pending.push({ o, inc: o.inc, p: ctrl, t, e }); };
    if (watchers) for (const o of watchers) if (!o.phased) { const s = e.s && e.s.uid === o.uid ? e.s : null; chkDef(this, o, s, chk); }
    for (const o of this.list()) chk(o, 'bf', o.ctrl);
    for (const P of this.P) for (const u of P.graveyard) { const o = this.objs[u]; if ((this.sc(o).on || []).some(t => t.zone === 'gy')) chk(o, 'gy', P.i); }
    for (const P of this.P) for (const u of P.command) { const o = this.objs[u]; if ((this.sc(o).on || []).some(t => t.zone === 'cmd')) chk(o, 'cmd', P.i); }
    for (const w of this.watch) if (w.ev === ev && (w.stay || w.turn === this.turnN) && !w.done && w.if(e)) { w.done = true; this.pending.push({ o: w.src, inc: w.src.inc, p: w.p, t: w, e }); }
    function chkDef(g, o, s, f) { f(o, 'bf', s ? s.ctrl : o.zone === 'bf' ? o.ctrl : (o.lastCtrl ?? o.owner)); }
  }
  /** Another player gets control of a permanent. */
  control(o, p) {
    if (o.zone !== 'bf' || o.ctrl === p) return; const was = o.ctrl;
    for (const t of this.ons(o)) if (t.ev === 'lost') this.pending.push({ o, inc: o.inc, p: was, t, e: { o } });
    o.ctrl = p; o.since = this.turnN; if (this.combat) { this.combat.att = this.combat.att.filter(u => u !== o.uid); for (const k in this.combat.blk) this.combat.blk[k] = this.combat.blk[k].filter(u => u !== o.uid); }
    this.log(`${this.P[p].name} gains control of ${this.name(o)}.`); this.fx({ k: 'control', uid: o.uid, p });
  }
  /** Legal choices for one target. */
  targets(c, tg) {
    const p = c.p, L = [];
    const ok = o => !(o.ctrl !== p && o.zone === 'bf' && this.has(o, 'hexproof')) && !this.prot(o, c.o) && (!tg.f || tg.f(this, o, c));
    if (tg.z === 'bf' || tg.z === 'any') for (const o of this.list()) if ((tg.z === 'bf' || this.is(o, 'Creature')) && ok(o)) L.push(o.uid);
    if (tg.z === 'gy') for (const P of this.P) for (const u of P.graveyard) if (ok(this.objs[u])) L.push(u);
    if (tg.z === 'pl' || tg.z === 'any') for (const P of this.P) if ((!tg.pf || tg.pf(P.i, p)) && !(P.i !== p && this.list(P.i, o => this.sc(o).hexPlayer).length)) L.push('p' + P.i);
    if (tg.z === 'stack') for (const s of this.stack) if (s.kind === 'spell' && s.o !== c.o && (!tg.f || tg.f(this, s.o, c))) L.push(s.o.uid);
    if (tg.z === 'any item') for (const s of this.stack) if (s.p !== p && s.o !== c.o && (!tg.f || tg.f(this, s)) && !L.includes(s.o.uid)) L.push(s.o.uid);
    return L;
  }
  canTarget(c, tgs) { return (tgs || []).every(tg => (tg.min ?? 1) === 0 || this.targets(c, tg).length >= (tg.min ?? 1)); }
  *chooseTargets(c, tgs) {
    const out = [];
    for (const tg of tgs || []) {
      const from = this.targets(c, tg).filter(u => !(tg.other && out.flat().some(x => x.k === u)));
      if (from.length < (tg.min ?? 1)) return null;
      const ch = yield* this.pick(c.p, { from, min: tg.min ?? 1, max: tg.max ?? 1, q: `${this.short(c.o)}: ${tg.q || 'choose a target'}`, src: c.o, kind: 'target', auto: tg.z === 'pl' || !tg.opt, valid: tg.valid });
      out.push(ch.map(u => ({ k: u, inc: this.objs[u]?.inc })));
    }
    return out;
  }
  live(c, tgs, chosen) {
    let any = false, had = false;
    const t = (chosen || []).map((L, i) => { const legal = new Set(this.targets(c, tgs[i])); return L.filter(x => { had = true; const o = this.objs[x.k]; const ok = legal.has(x.k) && (!o || o.inc === x.inc); if (ok) any = true; return ok; }).map(x => (x.k[0] === 'p' ? +x.k.slice(1) : this.objs[x.k])); });
    return { t, fizz: had && !any };
  }
  *settle() {
    for (;;) {
      if (yield* this.sba()) continue;
      if (!this.pending.length) return;
      const L = this.pending; this.pending = []; const T = this.turn;
      for (const x of [...L.filter(x => x.p === T), ...L.filter(x => x.p !== T)]) {
        const c = { o: x.o, p: x.p, e: x.e, s: x.e?.s }; let tg = x.t.tg; if (typeof tg === 'function') tg = tg(this, c);
        let ch = null; if (tg) { ch = yield* this.chooseTargets(c, tg); if (!ch) continue; }
        this.stack.push({ kind: 'trigger', o: x.o, inc: x.inc, p: x.p, tgs: tg, ch, fn: x.t.fn, e: x.e, text: x.t.text, id: x.o.copy || x.o.id });
        this.fx({ k: 'trigger', uid: x.o.uid, p: x.p, id: x.o.copy || x.o.id, name: this.name(x.o), text: x.t.text });
        yield* this.ward(this.stack[this.stack.length - 1]);
      }
    }
  }
  /** Ward: whoever targets it pays, or the spell or ability is countered. */
  *ward(s) {
    const seen = new Set();
    for (const x of [...(s.ch || []).flat(), ...(s.modes || []).flatMap(m => (m.ch || []).flat())]) {
      const o = this.objs[x.k]; if (!o || seen.has(o.uid) || o.zone !== 'bf' || o.ctrl === s.p || !this.wards(o).length) continue; seen.add(o.uid);
      let paid = true; for (const w of this.wards(o)) if (paid && !(yield* this.mayPay(s.p, w, `${this.short(o)} has ward: pay ${w}? Otherwise it does nothing.`, o))) paid = false;
      if (paid) continue;
      this.log(`Ward: ${this.name(s.o)} is countered.`); this.counterItem(s); return;
    }
  }
  counterItem(s) { const i = this.stack.indexOf(s); if (i < 0) return; if (s.sure) { this.log(`${this.name(s.o)} can't be countered.`); return; } this.stack.splice(i, 1); if (s.kind === 'spell') this.offStack(s, s.exile ? 'exile' : 'graveyard'); this.fx({ k: 'countered', uid: s.o.uid, id: s.o.id, name: this.name(s.o) }); }
  /** Copy a spell on the stack, with new targets if you want. A copy of a creature or other permanent becomes a token. */
  *copySpell(s, p) {
    const uid = `m${++this.nid}`, o = this.objs[uid] = { uid, id: 'token', tok: this.copyDef(s.o), owner: p, ctrl: p, zone: 'stack', inc: 0, counters: {}, damage: 0, atts: [], on: null, x: s.x, k: s.k };
    const n = { ...s, o, p, copy: true, exile: false }, c = { o, p, x: s.x }; this.log(`${this.P[p].name} copies ${this.name(o)}.`);
    const re = function* (g, tgs, ch) { if (!ch?.flat().length || !g.canTarget(c, tgs) || !(yield* g.yn(p, `New targets for the copy of ${g.short(o)}?`, o))) return ch; return (yield* g.chooseTargets(c, tgs)) || ch; };
    this.stack.push(n);
    if (s.modes) { n.modes = []; for (const m of s.modes) n.modes.push({ ...m, ch: m.tgs ? yield* re(this, m.tgs, m.ch) : null }); } else if (s.tgs) n.ch = yield* re(this, s.tgs, s.ch);
    this.fx({ k: 'cast', uid, p, id: s.o.id, name: this.name(o), to: [], copy: true }); yield* this.ward(n);
  }
  /** Cascade: exile cards until a nonland one that costs less; you may cast it for free. */
  *cascade(p, mv, src) {
    const P = this.P[p], ex = []; let hit = null;
    while (P.library.length) { const o = this.objs[P.library[0]]; this.exile([o]); ex.push(o); if (!this.is(o, 'Land') && this.mv(o) < mv) { hit = o; break; } }
    this.log(`Cascade: ${P.name} exiles ${ex.length} card${ex.length > 1 ? 's' : ''}${hit ? ` and finds ${this.name(hit)}` : ''}.`); if (hit) this.fx({ k: 'show', p, uids: [hit.uid] });
    if (hit && this.freeOk(p, hit) && (yield* this.yn(p, `Cascade: cast ${this.name(hit)} for free?`, hit))) yield* this.cast(p, hit, 'exile', { free: true });
    this.moveAll(this.shuffle(ex.filter(o => o.zone === 'exile')), 'library', { bottom: true });
  }
  freeOk(p, o) { const sc = this.sc(o), c = { o, p }; return this.P[p].silent !== this.turnN && !this.is(o, 'Land') && (sc.modes ? sc.modes.some(m => this.canTarget(c, m.tg)) : this.canTarget(c, sc.tg)) && (!sc.addCost || !sc.addCost.can || sc.addCost.can(this, p, o)); }
  /** Players may respond, then the top of the stack resolves, until it is empty. */
  *resolveAll() {
    yield* this.settle();
    while (this.stack.length) {
      let acted = false;
      const top = this.stack[this.stack.length - 1];
      for (const p of [this.turn, 1 - this.turn]) { if (p === top.p && !(top.kind === 'spell' && this.P[p].hand.some(u => this.sc(this.objs[u]).own && this.castable(p, this.objs[u], 'hand')))) continue; if (yield* this.react(p, 'stack', top)) { acted = true; break; } }
      if (acted) { yield* this.settle(); continue; }
      yield* this.resolve(this.stack[this.stack.length - 1]); yield* this.settle();
    }
  }
  *resolve(s) {
    const at = this.stack.indexOf(s); if (at < 0) return; this.batch++;
    const c = { o: s.o, p: s.p, e: s.e, s: s.e?.s, x: s.x, k: s.k, s2: s, inc: s.inc };
    if (s.kind === 'spell') {
      const sc = this.sc(s.o); let fizz = false, runs = [];
      for (const m of s.modes || [{ tgs: s.tgs, ch: s.ch, fn: sc.fn }]) { const L = m.ch ? this.live(c, m.tgs, m.ch) : { t: [], fizz: false }; runs.push([m, L]); }
      if (runs.some(r => r[0].ch?.flat().length) && runs.every(r => r[1].fizz || !r[0].ch?.flat().length && false)) fizz = true;
      this.fx({ k: 'resolve', uid: s.o.uid, p: s.p, id: s.o.id, name: this.name(s.o) });
      if (fizz) { this.log(`${this.name(s.o)} has no legal target left and does nothing.`); this.stack.splice(at, 1); s.o.zone = 'stack'; this.offStack(s, 'graveyard'); return; }
      const y = this.ty(s.o).t;
      if (y.some(t => ['Artifact', 'Creature', 'Enchantment', 'Land'].includes(t))) {
        this.stack.splice(at, 1); s.o.castBy = s.p; s.o.x = s.x || 0; s.o.k = s.k || 0;
        const on = this.sub(s.o, 'Aura') ? runs[0][1].t[0][0] : null;
        yield* this.enter([s.o], s.p, { cast: !s.copy, from: s.from, on, face: s.down ? DOWN : undefined }); return;
      }
      for (const [m, L] of runs) if (!L.fizz) { c.t = L.t; if (m.fn) yield* m.fn(this, c); }
      const k = this.stack.indexOf(s); if (k >= 0) this.stack.splice(k, 1);
      if (s.o.zone === 'stack') this.offStack(s, s.exile || sc.after === 'exile' ? 'exile' : sc.after === 'library' ? 'library' : 'graveyard');
      if (sc.after === 'library') this.shuffle(this.P[s.o.owner].library);
      return;
    }
    const L = s.ch ? this.live(c, s.tgs, s.ch) : { t: [], fizz: false };
    this.stack.splice(at, 1);
    if (L.fizz) { this.log(`${this.name(s.o)}: no legal target left.`); return; }
    c.t = L.t; c.same = s.o.inc === s.inc; yield* s.fn(this, c);
  }
  offStack(s, z) { const o = s.o; o.x = 0; o.k = 0; o.plus = 0; o.playBy = null; o.may = null; if (o.copyTok === DOWN) o.copyTok = null; if (o.tok) { o.zone = 'gone'; o.used = true; return; } o.zone = 'limbo'; o.inc++; o.ctrl = o.owner; o.castBy = null; o.zone = z; o.entered = this.turnN; if (z === 'library') this.P[o.owner][z].unshift(o.uid); else this.P[o.owner][z].push(o.uid); }
  *counterSpell(o) { const s = this.stack.find(x => x.kind === 'spell' && x.o === o); if (!s) return; if (s.sure) { this.log(`${this.name(o)} can't be countered.`); return; } this.stack.splice(this.stack.indexOf(s), 1); this.offStack(s, s.exile ? 'exile' : 'graveyard'); this.log(`${this.name(o)} is countered.`); this.fx({ k: 'countered', uid: o.uid, id: o.id, name: this.name(o) }); }

  /** State-based actions (704). Returns true if something happened. */
  *sba() {
    for (const o of this.list()) {
      if (o.betrayed) { o.betrayed = false; this.control(o, 1 - o.ctrl); return true; }
      if (o.held) { const h = this.objs[o.held.uid]; if (h.zone !== 'bf' || h.inc !== o.held.inc) { const b = o.held.back; o.held = null; this.control(o, b); return true; } }
    }
    for (const P of this.P) {
      if (P.life <= 0) { this.lose(P.i, 'is at 0 life'); return true; }
      if (P.empty) { this.lose(P.i, 'has no cards left to draw'); return true; }
      for (const u in P.cmdDmg) if (P.cmdDmg[u] >= 21 && !(P.saved ||= {})[u]) { if (this.have(P.i, 'The Golden Throne').length) P.saved[u] = 0; this.lose(P.i, `took 21 commander damage from ${this.name(this.objs[u])}`); return true; }
    }
    const dead = [], go = [];
    for (const o of this.list()) if (this.is(o, 'Creature')) { const [, t] = this.pt(o); if (t <= 0) go.push(o); else if ((o.damage >= t || (o.dt && o.damage > 0)) && !this.has(o, 'indestructible')) dead.push(o); }
    if (go.length + dead.length) { const L = this.moveAll([...go, ...dead], 'graveyard'); this.log(`${L.map(s => s.name).join(', ')} die${L.length === 1 ? 's' : ''}.`); return true; }
    for (const o of this.list()) {
      if (this.sub(o, 'Aura') && (!o.on || !(this.sc(o).enchant ? this.is(this.objs[o.on], this.sc(o).enchant) : this.is(this.objs[o.on], 'Creature')) || this.prot(this.objs[o.on], o) || (this.sc(o).enchantMine && this.objs[o.on].ctrl !== o.ctrl))) { this.move(o, 'graveyard'); return true; }
      if (o.on && this.sub(o, 'Equipment') && (!this.is(this.objs[o.on], 'Creature') || this.objs[o.on].zone !== 'bf' || this.prot(this.objs[o.on], o))) { const h = this.objs[o.on]; h.atts = h.atts.filter(u => u !== o.uid); o.on = null; }
      const sg = this.sc(o).saga; if (sg && (o.counters.lore || 0) >= sg.length && !this.stack.some(s => s.o === o) && !this.pending.some(s => s.o === o)) { this.sacrifice([o]); return true; }
      if (this.legendary(o)) { const same = this.list(o.ctrl, x => this.legendary(x) && this.name(x) === this.name(o)); if (same.length > 1) { const [k] = yield* this.pick(o.ctrl, { from: same.map(x => x.uid), q: `You can only keep one ${this.name(o)}`, kind: 'keep' }); this.moveAll(same.filter(x => x.uid !== k), 'graveyard'); return true; } }
    }
    for (const P of this.P) { const c = this.objs[P.cmd]; if ((c.zone === 'graveyard' || c.zone === 'exile') && c.asked !== c.inc) { c.asked = c.inc; if (yield* this.yn(P.i, `Put ${this.short(c)} back in the command zone?`, c)) { this.move(c, 'command'); c.asked = c.inc; return true; } } }
    return false;
  }

  // ───────── what a player can do ─────────
  sorceryTime(p) { return p === this.turn && !this.stack.length && (this.phase === 'main1' || this.phase === 'main2'); }
  spellCost(p, o, from) {
    const c = cost(from === 'flashback' ? this.fb(p, o)?.mana ?? this.def(o).mc : this.def(o).mc); if (from === 'command') c.n += 2 * this.P[p].casts;
    if (from === 'ruin') { c.n = total(c); for (const k of COLS) c[k] = 0; delete c.h; }
    let less = this.sc(o).less?.(this, p) || 0;
    if (this.is(o, 'Creature')) less += this.have(p, 'Herald\'s Horn').filter(h => this.sub(o, h.chosen)).length;
    if (this.hero(o)) less += this.have(p, 'Director Nick Fury').length;
    for (const s of this.list(p)) less += this.sc(s).cheaper?.(this, s, o) || 0;
    c.n = Math.max(0, c.n - less); return c;
  }
  instantOk(p, o) {
    if (this.is(o, 'Instant') || this.has(o, 'flash')) return true;
    if (this.have(p, 'Quicksilver, Speedster').some(q => q.tapped)) return true;
    return this.P[1 - p].cast > 0 && this.have(p, 'Captain Mar-Vell, Space-Born').length > 0;
  }
  /** Flashback a card in your graveyard has: its own, or given by Past in Flames. */
  fb(p, o) { return this.sc(o).flashback || (this.P[p].flash?.has(o.uid + ':' + o.inc) ? { mana: this.def(o).mc } : null); }
  castable(p, o, from, pitch) {
    if (this.is(o, 'Land') || this.P[p].silent === this.turnN) return false;
    if (!this.sorceryTime(p) && !this.instantOk(p, o)) return false;
    const sc = this.sc(o), c = { o, p };
    if (sc.modes ? !sc.modes.some(m => this.canTarget(c, m.tg)) : !this.canTarget(c, sc.tg)) return false;
    if (sc.addCost?.can && !sc.addCost.can(this, p, o, from)) return false;
    if (from === 'flashback' && !this.fb(p, o).mana) return sc.flashback.can(this, p);
    if (pitch) return sc.pitch.can(this, p, o);
    const b = this.spellCost(p, o, from); if (sc.reduce) b.n = Math.max(0, b.n - sc.reduce.each * sc.reduce.max(this, p));
    return this.canPay(p, b, { spell: o });
  }
  castOptions(p) {
    const P = this.P[p], r = [];
    const add = (u, from) => { const o = this.objs[u], sc = this.sc(o); if (this.castable(p, o, from)) r.push({ k: 'cast', uid: u, from }); if (sc.pitch && this.castable(p, o, from, true)) r.push({ k: 'cast', uid: u, from, pitch: true }); if (sc.disguise && this.P[p].silent !== this.turnN && this.sorceryTime(p) && this.canPay(p, cost('{3}'), { spell: o })) r.push({ k: 'cast', uid: u, from, down: true }); };
    P.hand.forEach(u => add(u, 'hand')); P.command.forEach(u => add(u, 'command'));
    for (const u of P.graveyard) { const s = this.sc(this.objs[u]); if (s.fromGy) add(u, 'graveyard'); if (this.fb(p, this.objs[u])) add(u, 'flashback'); }
    if (P.warp === this.turnN) for (const Q of this.P) for (const u of Q.exile) if (this.objs[u].playBy === p + ':' + this.turnN) add(u, 'ruin');
    for (const u of P.exile) if (this.mayPlay(p, this.objs[u])) add(u, 'exile');
    if (P.library.length && this.have(p, 'Mystic Forge').length) { const o = this.objs[P.library[0]]; if (this.is(o, 'Artifact') || !this.colors(o).length) add(o.uid, 'library'); }
    return r;
  }
  /** Activated abilities usable now: { k: 'act', uid, ai } — ai is the index in abilities(o). */
  abilities(o) {
    const sc = this.sc(o), L = []; const push = (ab, via) => L.push({ ab, via });
    if (o.zone === 'bf') {
      if (this.is(o, 'Land') && this.list().some(x => this.sc(x).allLands)) return L;
      for (const ab of sc.acts || []) push(ab);
      for (const m of this.manaAbs(o)) if (m.ab.manual) push({ text: m.ab.text, mana: true, tap: m.ab.tap !== false, can: m.ab.can, fn: m.ab.fn, quiet: true }, m.via);
      if (sc.gyAbilities) for (const u of this.P[o.ctrl].graveyard) { const x = this.objs[u]; if (this.is(x, 'Artifact')) for (const ab of this.sc(x).acts || []) if (!ab.own) push(ab, x); }
    } else if (o.zone === 'hand' && sc.cycle) push({ text: sc.cycleText || `Cycle ${sc.cycle}`, mana: sc.cycle, cycle: true, quiet: true, fn: sc.cycleFn || function* (g, c) { yield* g.draw(c.p, 1); } });
    else if (o.zone === 'graveyard') { const un = sc.unearth || (this.ark?.[o.owner] === this.turnN && this.is(o, 'Artifact') && this.is(o, 'Creature') && this.arked?.includes(o.uid + o.inc) ? '{3}' : null); if (un) push({ text: `Unearth ${un}`, mana: un, unearth: true, sorcery: true }); for (const ab of sc.gyActs || []) push(ab); }
    return L;
  }
  actCost(p, o, ab, via) {
    const c = cost(typeof ab.mana === 'string' ? ab.mana : '');
    if (o.zone === 'graveyard' && this.cmdIn(p)) for (const _ of this.have(p, 'Convergence of Dominion')) { const m = Math.min(2, c.n); if (total(c) - m >= 1) c.n -= m; else c.n -= Math.max(0, total(c) - 1); }
    return c;
  }
  canAct(p, o, { ab, via }) {
    if (ab.sorcery && !this.sorceryTime(p)) return false;
    if (ab.tap && (o.tapped || this.sick(o))) return false;
    if (ab.can && !ab.can(this, o, p)) return false;
    if (!this.canTarget({ o, p }, ab.tg)) return false;
    const c = this.actCost(p, o, ab, via), ban = ab.tap ? new Set([o.uid]) : undefined;
    return !total(c) || this.canPay(p, c, { ability: o }, { ban });
  }
  actOptions(p) {
    const r = [], P = this.P[p];
    for (const o of [...this.list(p), ...P.hand.map(u => this.objs[u]), ...P.graveyard.map(u => this.objs[u])]) this.abilities(o).forEach((a, ai) => { if (this.canAct(p, o, a)) r.push({ k: 'act', uid: o.uid, ai, text: a.ab.text, via: a.via?.uid, quiet: !!a.ab.quiet, win: a.ab.win }); });
    return r;
  }
  mainOptions(p) {
    const P = this.P[p], r = [];
    if (P.lands <= P.more) { for (const u of [...P.hand, ...P.exile.filter(x => this.mayPlay(p, this.objs[x]))]) if (this.is(this.objs[u], 'Land')) r.push({ k: 'land', uid: u }); else if (this.sc(this.objs[u]).back) r.push({ k: 'land', uid: u, back: true }); if (P.warp === this.turnN) for (const Q of this.P) for (const u of Q.exile) if (this.objs[u].playBy === p + ':' + this.turnN && this.is(this.objs[u], 'Land')) r.push({ k: 'land', uid: u }); }
    r.push(...this.castOptions(p), ...this.actOptions(p));
    for (const o of this.list(p)) for (const { ab, mi, via } of this.manaAbs(o)) if (!ab.manual && !ab.only && this.usable(o, ab) && (this.v < 2 || ab.make(this, o).length) && (!ab.fee || this.canPay(p, { ...cost(''), n: ab.fee }, {}, { ban: new Set([o.uid]) }))) r.push({ k: 'mana', uid: o.uid, mi, via: via?.uid });
    // the same moves, but you pick what gets tapped
    if (this.v >= 3) for (const x of r.slice()) {
      const o = this.objs[x.uid];
      if (x.k === 'cast') { if (x.pitch || x.down) continue; if (x.from === 'flashback' && !this.fb(p, o).mana) continue; const c = this.spellCost(p, o, x.from); if (this.choice(p, c.x ? { ...c, n: c.n + 1 } : c, { spell: o })) r.push({ ...x, man: true }); }
      else if (x.k === 'act' && !x.via) { const { ab, via } = this.abilities(o)[x.ai], c = this.actCost(p, o, ab, via); if (total(c) && ab.mana !== true && this.choice(p, c, { ability: o }, { ban: ab.tap ? new Set([o.uid]) : undefined })) r.push({ ...x, man: true }); }
    }
    const go = this.phase === 'main1' || (this.phase === 'main2' && this.xcombat > 0), at = go ? this.attackers(p) : []; if (at.length || (go && this.list(p, o => this.sc(o).atCombat).length)) r.push({ k: 'attack' });
    if (!at.length || this.phase === 'main2' || !this.mustAttack(p, at).length) r.push({ k: 'end' });
    return r;
  }
  /** Is it worth stopping for this option at this moment? */
  loud(p, x, win, top) {
    if (top && top.p === p) return x.k === 'cast' && !!this.sc(this.objs[x.uid]).own && top.kind === 'spell' && (this.is(top.o, 'Instant') || this.is(top.o, 'Sorcery'));
    if (x.k === 'act') return win === 'up' ? false : x.quiet ? win === 'end' && !/Crew/.test(x.text) : (x.win || ['att', 'blk', 'end']).includes(win) || (win === 'stack' && this.hits(p, top));
    const o = this.objs[x.uid], sc = this.sc(o); if (win === 'up') return p !== this.turn && !!sc.when?.includes('up') && !x.pitch;
    if (sc.quiet || x.down) return false;
    if (sc.counter) return win === 'stack' && !(sc.noCr && top.kind === 'spell' && this.is(top.o, 'Creature')) && (sc.counter !== 'any' || top.kind === 'spell' || this.hits(p, top));
    if (this.is(o, 'Instant')) return win === 'stack' ? this.hits(p, top) : sc.when ? sc.when.includes(win) : ['att', 'blk', 'end'].includes(win);
    return ['end', 'att'].includes(win) && p !== this.turn;
  }
  hits(p, top) { return !!top && top.p !== p && ((top.ch || []).flat().concat((top.modes || []).flatMap(m => (m.ch || []).flat())).some(x => x.k === 'p' + p || this.objs[x.k]?.ctrl === p) || !!this.sc(top.o).mass); }
  *react(p, win, top) {
    const P = this.P[p]; if (P.skip === this.turnN) return false;
    const L = [...this.castOptions(p), ...this.actOptions(p)]; if (!L.some(x => this.loud(p, x, win, top))) return false;
    const o = [...L, { k: 'pass' }, { k: 'skip' }];
    const i = yield { type: 'react', who: p, options: o, win, top: top ? { uid: top.o.uid, id: top.o.copy || top.o.id, name: this.name(top.o), text: top.text, kind: top.kind } : null, prompt: top ? `${this.P[top.p].name}: ${this.name(top.o)}. Respond?` : { up: `${this.P[this.turn].name}'s turn begins. Anything first?`, bc: 'Combat begins. Anything first?', att: 'Attack declared. Respond?', blk: 'Blocks declared. Respond?', end: `End of ${this.P[this.turn].name}'s turn. Anything first?` }[win] };
    const x = o[i]; if (x.k === 'skip') { P.skip = this.turnN; return false; } if (x.k === 'pass') return false;
    yield* this.perform(p, x); return true;
  }
  *window(win) { for (const p of [this.turn, 1 - this.turn]) while (yield* this.react(p, win)) yield* this.resolveAll(); }
  *perform(p, x) {
    const o = this.objs[x.uid];
    if (x.k === 'land') { this.P[p].lands++; this.log(`${this.P[p].name} plays ${x.back ? this.sc(o).back.n : this.name(o)}.`); this.fx({ k: 'land', uid: o.uid, p, id: o.id }); yield* this.enter([o], p, { face: x.back ? { ...this.sc(o).back, pic: o.id, back: true } : undefined }); }
    else if (x.k === 'cast') yield* this.cast(p, o, x.from, { man: x.man, pitch: x.pitch, down: x.down });
    else if (x.k === 'act') yield* this.activate(p, o, this.abilities(o)[x.ai], x.man);
    else if (x.k === 'mana') {
      const m = this.manaAbs(o).find(y => y.mi === x.mi), ch = m.ab.make(this, o); if (!ch.length) return; if (m.ab.fee) yield* this.pay(p, { ...cost(''), n: m.ab.fee }, {}, { ban: new Set([o.uid]) }); const ex = { ...(this.extraMana(o) || {}) }, i = yield* this.opt(p, `${this.short(o)}: which mana?`, ch.map(([c, n]) => `{${c}}`.repeat(n)), o), [c, n] = ch[i], b = this.landBonus(o, c);
      yield* this.tapMana(o, m.ab); if (m.ab.pain) this.damagePlayer(o, p, m.ab.pain); if (m.ab.life) this.life(p, -m.ab.life); this.P[p].pool[c] += n + b; Object.assign(ex, m.ab.plus?.(c) || {}); for (const e in ex) this.P[p].pool[e] += ex[e];
    }
  }
  /** Cast a spell. free: no mana cost; life: pay this much life instead. */
  *cast(p, o, from, { free = false, lifeCost = 0, alt, man, pitch, down } = {}) {
    if (this.P[p].silent === this.turnN) { this.log(`${this.P[p].name} can't cast spells this turn.`); return; }
    if (down) o.copyTok = DOWN; if (pitch) free = true;
    const P = this.P[p], sc = this.sc(o), base = down ? cost('{3}') : alt ? cost(alt) : this.spellCost(p, o, from), c = { o, p }, was = o.zone, fb = from === 'flashback' ? this.fb(p, o) : null;
    const s = { kind: 'spell', o, p, from: was, id: o.id, exile: from === 'flashback', down };
    const A = this.zoneArr(o); if (A) A.splice(A.indexOf(o.uid), 1);
    o.zone = 'stack'; o.inc++; o.ctrl = p; this.stack.push(s);
    if (was === 'graveyard' && this.is(o, 'Artifact')) this.emit('artsLeftGy', { p: o.owner });
    if (base.x && !free && !lifeCost) { let m = 0; while (m < 60 && this.canPay(p, { ...base, n: base.n + (m + 1) * base.x }, { spell: o })) m++;
      if (sc.tgX) m = Math.min(m, 40); s.x = yield* this.num(p, `${this.short(o)}: how much for X?`, 0, m, o); base.n += s.x * base.x; } else s.x = 0;
    c.x = o.x = s.x;
    if (sc.reduce && !free) { let min = 0; while (!this.canPay(p, { ...base, n: Math.max(0, base.n - sc.reduce.each * min) }, { spell: o }) && min < 60) min++; const mx = Math.min(sc.reduce.max(this, p), Math.ceil(base.n / sc.reduce.each)), n = yield* this.num(p, sc.reduce.q, Math.min(min, mx), mx, o); base.n = Math.max(0, base.n - sc.reduce.each * n); yield* sc.reduce.pay(this, c, n); }
    if (sc.multi) { const m1 = cost(sc.multi).n; let m = 0; while (m < 30 && this.canPay(p, { ...(free ? cost('') : base), n: (free ? 0 : base.n) + (m + 1) * m1 }, { spell: o })) m++; s.k = yield* this.num(p, `${this.short(o)}: ${sc.multiText || 'pay'} ${sc.multi} how many times?`, 0, m, o); if (free) { if (s.k) yield* this.pay(p, { ...cost(''), n: s.k * m1 }, { spell: o }); } else base.n += s.k * m1; }
    if (sc.strive && !free) { let m = 0; while (m < 30 && this.canPay(p, { ...base, n: base.n + (m + 1) * sc.strive }, { spell: o })) m++; c.most = m + 1; }
    if (sc.modes) {
      const okm = sc.modes.map((m, i) => i).filter(i => this.canTarget(c, sc.modes[i].tg)), [mn, mx] = typeof sc.pickModes === 'function' ? sc.pickModes(this, p) : sc.pickModes || [1, 1];
      const ch = okm.length === 1 ? okm : (yield* this.pick(p, { from: okm.map(i => '#' + i), min: mn, max: mx, q: `${this.short(o)}: choose ${mn === mx ? (mn === 1 ? 'one' : mn) : 'one or more'}`, src: o, kind: 'mode', labels: okm.map(i => sc.modes[i].text) })).map(k => +k.slice(1)).sort((a, b) => a - b);
      s.modes = []; for (const i of ch) { const m = sc.modes[i]; s.modes.push({ fn: m.fn, tgs: m.tg, text: m.text, ch: m.tg ? yield* this.chooseTargets(c, m.tg) : null }); }
    } else if (sc.tg) { s.tgs = c.most ? sc.tg.map(t => ({ ...t, max: Math.min(t.max, c.most) })) : sc.tg; s.ch = yield* this.chooseTargets(c, s.tgs); if (c.most) base.n += Math.max(0, s.ch.flat().length - 1) * sc.strive; }
    if (sc.addCost) yield* sc.addCost.pay(this, c, s);
    if (pitch) yield* sc.pitch.pay(this, c); if (fb && !fb.mana) yield* fb.pay(this, p, o); else if (lifeCost) this.life(p, -lifeCost); else if (!free) yield* this.pay(p, base, { spell: o }, { man });
    if (from === 'command') P.casts++;
    P.cast++; if (this.is(o, 'Creature')) P.castC++; else P.castN++; const tn = [...(s.ch || []).flat(), ...(s.modes || []).flatMap(m => (m.ch || []).flat())].map(x => (x.k[0] === 'p' ? this.P[+x.k.slice(1)].name : this.name(this.objs[x.k])));
    this.log(`${P.name} casts ${this.name(o)}${s.x ? ` (X = ${s.x})` : ''}${tn.length ? ` → ${tn.join(', ')}` : ''}.`);
    this.fx({ k: 'cast', uid: o.uid, p, id: o.id, name: this.name(o), to: [...(s.ch || []).flat(), ...(s.modes || []).flatMap(m => (m.ch || []).flat())].map(x => x.k) });
    const hand = was === 'hand', mv = this.mv(o);
    this.emit('cast', { p, o, hand, from: was });
    if (from === 'ruin') this.life(o.owner, -mv);
    let cas = sc.cascade ? 1 : 0; for (const x of this.list(p)) cas += this.sc(x).cascades?.(this, x, o, hand, mv) || 0;
    P.next = P.next.filter(f => { if (f.t === 'cascade creature' ? this.is(o, 'Creature') : f.t === 'cascade other' ? !this.is(o, 'Creature') : false) { cas++; return false; } return true; });
    for (let i = 0; i < cas; i++) this.pending.push({ o, inc: o.inc, p, e: {}, t: { text: 'Cascade', fn: function* (g) { yield* g.cascade(p, mv, o); } } });
    const again = (P.copyX && cost(this.def(o).mc).x ? P.copyX : 0); if (again) P.copyX = 0;
    let cp = 0; if (this.is(o, 'Instant') || this.is(o, 'Sorcery')) { cp = P.next.filter(f => f.t === 'copy').length; P.next = P.next.filter(f => f.t !== 'copy'); }
    yield* this.ward(s);
    for (let i = 0; i < again + cp; i++) if (this.stack.includes(s)) yield* this.copySpell(s, p);
  }
  *activate(p, o, { ab, via }, man) {
    const c = { o, p, inc: o.inc, via };
    if (ab.unearth) {
      yield* this.pay(p, this.actCost(p, o, ab), { ability: o }, { man }); this.log(`${this.P[p].name} unearths ${this.name(o)}.`);
      const inc = o.inc; this.fx({ k: 'act', uid: o.uid, p, id: o.id, name: this.name(o), text: 'Unearth' });
      this.stack.push({ kind: 'ability', o, inc, p, id: o.id, text: 'Unearth', fn: function* (g, k) { if (o.zone === 'graveyard' && o.inc === inc) { yield* g.enter([o], p, { haste: true, unearthed: true }); const i2 = o.inc; g.delayed.push({ when: 'end', p, src: o, fn: function* (h) { if (o.zone === 'bf' && o.inc === i2) h.exile([o]); } }); } } }); return;
    }
    if (ab.mana === true) { if (ab.tap !== false) yield* this.tap(o); yield* ab.fn(this, c); return; }   // a mana ability doesn't use the stack
    let x; if (ab.x) { x = c.x = yield* this.num(p, `${this.short(o)}: how much for X?`, ab.x.min || 0, ab.x.max(this, o, p), o); }
    let ch = null; if (ab.tg) { ch = yield* this.chooseTargets(c, ab.tg); if (!ch) return; }
    if (ab.tap) yield* this.tap(o);
    const m = this.actCost(p, o, ab, via); if (ab.x && !ab.freeX && !ab.freeMana) m.n += x; if (total(m)) yield* this.pay(p, m, { ability: o }, { keepArts: ab.x ? 1 : 0, man });
    if (ab.cost) c.paid = yield* ab.cost(this, c);
    if (ab.special) { yield* ab.fn(this, c); return; }   // turning a card face up doesn't use the stack
    if (ab.cycle) this.move(o, 'graveyard');
    if (ab.sac) this.sacrifice([o]);
    if (ab.exileSelf) this.exile([o]);
    this.log(`${this.P[p].name}: ${this.name(o)}, ${ab.text}.`); this.fx({ k: 'act', uid: o.uid, p, id: o.copy || o.id, name: this.name(o), text: ab.text });
    this.stack.push({ kind: 'ability', o, inc: o.inc, p, tgs: ab.tg, ch, x, id: o.copy || o.id, text: ab.text, fn: function* (g, k) { k.paid = c.paid; k.x = x; yield* ab.fn(g, k); } });
    if (ch) yield* this.ward(this.stack[this.stack.length - 1]);
    if (ab.cycle && this.sc(o).onCycle) this.stack.push({ kind: 'trigger', o, inc: o.inc, p, id: o.id, text: 'When you cycle this', fn: this.sc(o).onCycle });
  }
  *mayPay(p, mana, q, src) { const c = cost(mana); if (!this.canPay(p, c, { ability: src })) return false; if (!(yield* this.yn(p, q, src))) return false; return yield* this.pay(p, c, { ability: src }); }

  // ───────── the turn ─────────
  *setup() {
    this.turn = Math.floor(this.rand() * 2); this.first = this.turn; this.log(`${this.P[this.turn].name} goes first.`);
    for (const p of [this.turn, 1 - this.turn]) {
      const P = this.P[p]; let m = 0;
      for (;;) {
        for (const u of P.library.splice(0, 7)) { this.objs[u].zone = 'hand'; P.hand.push(u); }
        if (m >= 5 || (yield { type: 'mulligan', who: p, n: m, prompt: m ? `Mulligan ${m}: keep these?${m > 1 ? ` You'll put ${m - 1} on the bottom.` : ''}` : 'Keep this hand? (the first mulligan is free)' })) break;
        m++; for (const u of P.hand) this.objs[u].zone = 'library'; P.library.push(...P.hand); P.hand = []; this.shuffle(P.library); this.log(`${P.name} takes a mulligan.`);
      }
      if (m > 1) { const L = yield* this.pick(p, { from: P.hand.slice(), min: m - 1, max: m - 1, q: `Put ${m - 1} card${m > 2 ? 's' : ''} on the bottom of your library`, kind: 'bottom' }); this.moveAll(L.map(u => this.objs[u]), 'library', { bottom: true }); }
      this.log(`${P.name} keeps ${P.hand.length} cards.`);
    }
  }
  *step(when) { for (const d of this.delayed.filter(d => d.when === when && (d.notTurn == null || d.notTurn !== this.turnN))) { this.delayed.splice(this.delayed.indexOf(d), 1); this.stack.push({ kind: 'trigger', o: d.src, inc: d.src.inc, p: d.p, id: d.src.id, text: d.text || '', fn: d.fn }); } }
  emptyPools() { for (const P of this.P) P.pool = this.noMana(); }
  *doTurn() {
    const T = this.turn, P = this.P[T]; this.turnN++; P.start = this.turnN; this.log(`— Turn ${this.turnN}: ${P.name} —`); this.fx({ k: 'turn', p: T });
    for (const Q of this.P) { Q.drawn = 0; Q.cast = 0; Q.lands = 0; Q.gain = 0; Q.lost = 0; Q.castC = 0; Q.castN = 0; Q.more = 0; Q.next = []; Q.copyX = 0; Q.flash = null; Q.warp = 0; } this.extra = 0; this.xcombat = 0;
    this.phase = 'untap'; for (const o of this.bf.map(u => this.objs[u])) if (o.ctrl === T) { if (o.phased) o.phased = false; o.tapped = false; for (const u of o.atts) this.objs[u].phased = false; }
    this.phase = 'upkeep'; this.emit('upkeep', { p: T }); yield* this.step('upkeep'); yield* this.resolveAll(); yield* this.window('up'); yield* this.resolveAll(); this.emptyPools();
    this.phase = 'draw'; if (this.turnN > 1) yield* this.draw(T, 1); yield* this.resolveAll(); this.emptyPools();
    this.phase = 'main1'; for (const o of this.list(T)) if (this.sc(o).saga && o.since !== this.turnN) this.counters(o, 'lore', 1, T);
    this.emit('main', { p: T }); yield* this.resolveAll();
    // an extra combat phase (Aggravated Assault) comes with another main phase after it
    while ((yield* this.main(T)) === 'attack') { if (this.phase === 'main2') this.xcombat--; yield* this.doCombat(T); while (this.extra > 0) { this.extra--; this.log('Another combat phase.'); yield* this.doCombat(T); } this.emptyPools(); this.phase = 'main2'; yield* this.resolveAll(); }
    this.emptyPools(); this.phase = 'end'; this.emit('end', { p: T }); if (this.monarch === T) this.pending.push({ o: this.crownSrc, inc: this.crownSrc.inc, p: T, e: {}, t: { text: 'Monarch: draw a card', fn: function* (g, c) { yield* g.draw(c.p, 1); } } }); yield* this.step('end'); yield* this.resolveAll(); yield* this.window('end'); yield* this.resolveAll();
    this.phase = 'cleanup'; P.seek = false; const over = P.hand.length - 7; if (over > 0 && !this.list(T, o => this.sc(o).noMax).length) yield* this.discard(T, over);
    for (const o of this.bf.map(u => this.objs[u])) { o.damage = 0; o.dt = false; o.hurtBy = null; }
    this.mods = this.mods.filter(m => m.until === 'stay' && this.objs[m.uid].inc === m.inc); for (const o of this.bf.map(u => this.objs[u])) if (o.lent != null) { const b = o.lent; o.lent = null; this.control(o, b); }
    this.watch = this.watch.filter(w => w.stay && !w.done); for (const Q of this.P) { Q.keep = this.noMana(); Q.skip = -1; }
    this.emptyPools(); yield* this.resolveAll(); this.turn = 1 - T;
  }
  *main(p) {
    for (;;) {
      const o = this.mainOptions(p), i = yield { type: 'main', who: p, options: o }, x = o[i];
      if (x.k === 'end' || x.k === 'attack') return x.k;
      yield* this.perform(p, x); yield* this.resolveAll();
    }
  }
  attackers(p) { return this.crs(p).filter(o => !o.tapped && !this.sick(o) && !this.has(o, 'defender') && !(this.sc(o).once && o.attT === this.turnN) && !(o.lent != null)); }
  blockers(p) { return this.crs(p).filter(o => !o.tapped && !this.has(o, "can't block")); }
  /** Creatures that have to attack now ('any' = at least one of them must). */
  mustAttack(p, L = this.attackers(p)) { if (this.tax(p)) return []; const m = L.filter(o => this.has(o, 'must attack')).map(o => o.uid); if (m.length > this.maxAtt(p)) return ['any']; return m.length ? m : L.length && this.have(1 - p, 'Seeker of Slaanesh').length && !this.P[p].seek ? ['any'] : []; }
  /** What each attacker costs its player (Windborn Muse), and how many may attack (Mirri while tapped). */
  tax(p) { return 2 * this.have(1 - p, 'Windborn Muse').length; }
  maxAtt(p) { return this.list(1 - p, o => o.tapped && this.sc(o).guard).length ? 1 : 99; }
  canBlock(b, a) {
    const k = this.kw(a); if (k.has('unblockable')) return false;
    if (k.has('flying') && !this.has(b, 'flying') && !this.has(b, 'reach')) return false;
    if (this.prot(a, b)) return false;
    const f = this.sc(a).evade; if (f && !f(this, a, b)) return false;
    if (this.mods.some(m => m.uid === a.uid && m.inc === a.inc && m.onlyHaste) && !this.has(b, 'haste')) return false;
    return true;
  }
  minBlock(a) { return this.sc(a).minBlock || (this.has(a, 'menace') ? 2 : 1); }
  *doCombat(T) {
    const D = 1 - T; this.phase = 'combat'; this.combat = { att: [], blk: {}, blocked: new Set(), p: T };
    this.emit('combat', { p: T }); yield* this.resolveAll(); yield* this.window('bc');
    const can = this.attackers(T).map(o => o.uid), tax = this.tax(T);
    const must = this.mustAttack(T); if (must[0] === 'any') this.P[T].seek = true;
    const L = can.length ? yield* this.pick(T, { from: can, min: must.length, max: Math.min(can.length, this.maxAtt(T)), q: tax ? `Who attacks? Each attacker costs {${tax}}` : 'Who attacks?', kind: 'attack', auto: false, valid: must.length && must[0] !== 'any' ? u => (must.every(m => u.includes(m)) ? '' : `${must.filter(m => !u.includes(m)).map(m => this.short(this.objs[m])).join(' and ')} must attack.`) : tax ? u => (!u.length || this.canPay(T, { ...cost(''), n: tax * u.length }, {}, { ban: new Set(u) }) ? '' : `That costs {${tax * u.length}}, more mana than you have.`) : undefined }) : [];
    if (!L.length) { this.combat = null; return; }
    if (tax) { yield* this.pay(T, { ...cost(''), n: tax * L.length }, {}, { ban: new Set(L) }); this.log(`${this.P[T].name} pays {${tax * L.length}} to attack.`); }
    this.combat.att = L.slice(); this.P[D].attackedBy = this.turnN;
    this.log(`${this.P[T].name} attacks with ${L.map(u => this.name(this.objs[u])).join(', ')}.`); this.fx({ k: 'attack', p: T, uids: L.slice() });
    for (const u of L) this.objs[u].attT = this.turnN;
    for (const u of L) if (!this.has(this.objs[u], 'vigilance')) yield* this.tap(this.objs[u]);
    for (const u of L) this.emit('attack', { o: this.objs[u], p: T }); this.emit('attacks', { p: T, list: L.map(u => this.objs[u]) });
    yield* this.resolveAll(); yield* this.window('att'); if (!this.combat.att.length) { this.combat = null; return; }
    // blocks
    const atk = this.combat.att.slice(), B = this.blockers(D).filter(b => atk.some(a => this.canBlock(b, this.objs[a]))).map(o => o.uid);
    if (B.length) {
      const legal = B.map(b => atk.map((a, i) => (this.canBlock(this.objs[b], this.objs[a]) ? i : -1)).filter(i => i >= 0)), min = atk.map(a => this.minBlock(this.objs[a]));
      const max = this.combat.maxBlock, must = B.map((b, i) => i).filter(i => this.has(this.objs[B[i]], 'must block') && legal[i].some(a => min[a] < 2));
      const flat = yield { type: 'block', who: D, prompt: 'Block?', from: B, atk, legal, min, must: max && must.length > max ? [] : must, ...(max ? { max } : {}), names: B.map(b => this.short(this.objs[b])) };
      const ans = pairs(flat); for (const [b, a] of ans) (this.combat.blk[atk[a]] ||= []).push(B[b]);
      if (ans.length) this.log(`${this.P[D].name} blocks: ${ans.map(([b, a]) => `${this.short(this.objs[B[b]])} → ${this.short(this.objs[atk[a]])}`).join(', ')}.`);
      for (const a in this.combat.blk) { this.combat.blocked.add(a); this.fx({ k: 'block', uid: a, by: this.combat.blk[a].slice() }); this.emit('blocked', { o: this.objs[a], n: this.combat.blk[a].length }); }
    }
    yield* this.resolveAll(); yield* this.window('blk');
    const FS = o => this.has(o, 'first strike') || this.has(o, 'double strike'), all = () => [...this.combat.att, ...Object.values(this.combat.blk).flat()].map(u => this.objs[u]);
    const did = new Set();
    if (all().some(FS)) { all().filter(FS).forEach(o => did.add(o.uid)); yield* this.strike(D, FS); }
    if (this.combat) yield* this.strike(D, o => !did.has(o.uid) || this.has(o, 'double strike'));
    this.emit('combatEnd', { p: T }); yield* this.resolveAll(); this.combat = null;
  }
  *strike(D, who) {
    const hits = [], C = this.combat; this.batch++;
    for (const u of C.att) {
      const a = this.objs[u], bl = (C.blk[u] || []).map(x => this.objs[x]).filter(b => b.zone === 'bf' && !b.phased);
      if (a.phased) continue;
      if (who(a)) {
        let n = Math.max(0, this.pw(a)); const T = this.has(a, 'trample'), dt = this.has(a, 'deathtouch');
        if (!C.blocked.has(u)) hits.push([a, null, n]);
        else {
          const need = b => (dt ? 1 : Math.max(1, this.pt(b)[1] - b.damage)); const S = bl.slice().sort((x, y) => need(x) - need(y));
          S.forEach((b, i) => { const last = i === S.length - 1 && !T, d = last ? n : Math.min(n, need(b)); if (d > 0) hits.push([a, b, d]); n -= d; });
          if (T && n > 0) hits.push([a, null, n]);
        }
      }
      for (const b of bl) if (who(b)) hits.push([b, a, Math.max(0, this.pw(b))]);
    }
    for (const [s, t, n] of hits) if (t) this.damageCreature(s, t, n, true); else this.damagePlayer(s, D, n, true);
    yield* this.resolveAll();
  }
}

const JCAT = { n: 'Cat', tl: 'Token Creature — Cat', pw: '2', tough: '2', mc: '', col: ['G'], script: { kw: ['haste'] } }, JDOG = { n: 'Dog', tl: 'Token Creature — Dog', pw: '3', tough: '1', mc: '', col: ['G'], script: { kw: ['vigilance'] } };
const pairs = L => L.reduce((r, x, i) => (i % 2 ? (r[r.length - 1].push(x), r) : [...r, [x]]), []);
function checkAnswer(a, ans) {
  if (a.type === 'main' || a.type === 'react' || a.type === 'option') return Number.isInteger(ans) && ans >= 0 && ans < a.options.length ? '' : 'Pick one of the options.';
  if (a.type === 'yesno' || a.type === 'mulligan') return typeof ans === 'boolean' ? '' : 'Yes or no.';
  if (a.type === 'number') return Number.isInteger(ans) && ans >= a.min && ans <= a.max ? '' : `Pick ${a.min}–${a.max}.`;
  if (a.type === 'pick') {
    if (!Array.isArray(ans) || ans.length < a.min || ans.length > a.max) return a.min === a.max ? `Pick ${a.min}.` : `Pick ${a.min}–${a.max}.`;
    if (new Set(ans).size !== ans.length || ans.some(i => !Number.isInteger(i) || i < 0 || i >= a.from.length)) return 'Invalid choice.';
    return typeof a.valid === 'function' ? a.valid(ans.map(i => a.from[i])) || '' : '';
  }
  if (a.type === 'block') {
    if (!Array.isArray(ans) || ans.length % 2 || ans.some(x => !Number.isInteger(x))) return 'That block isn\'t allowed.';
    ans = pairs(ans); if (ans.some(x => !a.legal[x[0]]?.includes(x[1]))) return 'That block isn\'t allowed.';
    if (a.max && ans.length > a.max) return a.max === 1 ? 'Only one creature can block this time.' : `Only ${a.max} creatures can block.`;
    if (new Set(ans.map(x => x[0])).size !== ans.length) return 'A creature can block only one attacker.';
    for (let i = 0; i < a.atk.length; i++) { const n = ans.filter(x => x[1] === i).length; if (n && n < a.min[i]) return `That attacker needs ${a.min[i]} or more blockers.`; }
    for (const m of a.must || []) if (!ans.some(x => x[0] === m)) return `${a.names[m]} must block.`;
    return '';
  }
  return 'Unknown decision.';
}
export { checkAnswer as checkMtgAnswer };
