// The cat deck (Cute Cats – Jetmir). Same format as mtg-cards.js; this file adds its cards to SCRIPTS and passes it on,
// so the rest of the app imports it from here.
import { cost } from './mtg-engine.js';
import { SCRIPTS, ALL, tap, less, mine, cr, crT, drawN, etb, attacks, untilEot, pump, crew, equip, other, twoBasics, landWith, kill } from './mtg-cards.js';
import './mtg-cards-40k.js';
const tk = (n, pw, tough, col, tl, kw) => ({ n, tl: `Token Creature — ${tl || n}`, pw: String(pw), tough: String(tough), mc: '', col, script: kw ? { kw } : {} });
const CAT = tk('Cat', 1, 1, ['W']), CATL = tk('Cat', 1, 1, ['W'], 'Cat', ['lifelink']), CAT2 = tk('Cat', 2, 2, ['W']), CATG = tk('Cat', 2, 2, ['G']), BEAST = tk('Cat Beast', 2, 2, ['W']);
const HUMAN = tk('Human Soldier', 1, 1, ['W']), ELEPHANT = tk('Elephant', 3, 3, ['G']), SPIRIT = tk('Spirit', 1, 1, ['W'], 'Spirit', ['flying']), ANGEL = tk('Angel', 4, 4, ['W'], 'Angel', ['flying']);
const FOOD = { n: 'Food', tl: 'Token Artifact — Food', mc: '', col: [], script: { acts: [{ text: 'Sacrifice: gain 3 life', mana: '{2}', tap: true, sac: true, quiet: true, fn: function* (g, c) { g.life(c.p, 3); } }] } };
const cat = (g, o) => cr(g, o) && g.sub(o, 'Cat'), artEnch = (g, o) => g.is(o, 'Artifact') || g.is(o, 'Enchantment');
const yours = (g, c) => c.e.p === c.p, isSpell = (g, o) => g.is(o, 'Instant') || g.is(o, 'Sorcery');
const make = (d, n = 1, opt) => function* (g, c) { yield* g.token(c.p, d, n, opt); };
/** On an Aura or Equipment: what the creature it's on gets. */
const worn = (pt, kw) => ({ ...(pt ? { pt: (g, s, o) => (s.on === o.uid ? pt : null) } : {}), ...(kw ? { kw: (g, s, o) => (s.on === o.uid ? kw : null) } : {}) });
const foeArt = { z: 'bf', min: 0, f: (g, o, c) => o.ctrl !== c.p && artEnch(g, o), q: 'destroy up to one artifact or enchantment' };
const foeHas = (g, c) => g.list(1 - c.p, o => artEnch(g, o)).length > 0;
const smash = function* (g, c) { g.destroy(c.t[0]); };
const allMine = (g, c, m) => { for (const o of g.crs(c.p)) g.mod(o, m); };
/** Shock lands and the like: pay life or it enters tapped. */
const payLand = n => ({ as: function* (g, o, p) { o.shown = !o.tapped && g.P[p].life > n && (yield* g.yn(p, `${g.short(o)}: pay ${n} life so it comes untapped?`, o)); if (o.shown) g.life(p, -n); }, tapped: (g, o) => !o.shown });
const embalm = (text, mana, col, tl, more = {}) => ({ text: `${text} ${mana}`, mana, sorcery: true, exileSelf: true, fn: function* (g, c) { yield* g.token(c.p, g.copyDef(c.o, { mc: '', col, tl, ...more })); } });
const WHITE = { can: (g, p, o) => g.P[p].hand.some(u => u !== o.uid && g.colors(g.objs[u]).includes('W')), text: 'Cast without paying: exile a white card from your hand',
  pay: function* (g, c) { const [u] = yield* g.pick(c.p, { from: g.P[c.p].hand.filter(x => x !== c.o.uid && g.colors(g.objs[x]).includes('W')), q: 'Exile which white card?', kind: 'discard', src: c.o, auto: false }); if (u) { g.log(`${g.P[c.p].name} exiles ${g.name(g.objs[u])}.`); g.exile([g.objs[u]]); } } };
const NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
const color = function* (g, p, q, src, first) { const L = [...first, ...ALL.filter(c => !first.includes(c))]; return L[yield* g.opt(p, q, L.map(c => NAMES[c]), src)]; };

Object.assign(SCRIPTS, {
  'Jetmir, Nexus of Revels': { static: { pt: (g, s, o) => { if (o.ctrl !== s.ctrl || !cr(g, o)) return null; const n = g.crs(s.ctrl).length; return n < 3 ? null : [n >= 9 ? 3 : n >= 6 ? 2 : 1, 0]; },
    kw: (g, s, o) => { if (o.ctrl !== s.ctrl || !cr(g, o)) return null; const n = g.crs(s.ctrl).length; return n < 3 ? null : ['vigilance', ...(n >= 6 ? ['trample'] : []), ...(n >= 9 ? ['double strike'] : [])]; } } },
  // ── cats
  'Felidar Sovereign': { kw: ['vigilance', 'lifelink'], on: [{ ev: 'upkeep', if: (g, c) => c.e.p === c.p && g.P[c.p].life >= 40, text: 'With 40 or more life you win', fn: function* (g, c) { if (g.P[c.p].life >= 40) g.wins(c.p, 'has 40 or more life with Felidar Sovereign'); } }] },
  'Alms Collector': { kw: ['flash'] },
  'Leonin Warleader': { on: [attacks(make(CATL, 2, { attacking: true }), { text: 'Two attacking Cats' })] },
  'Regal Caracal': { static: { pt: (g, s, o) => (other(cat)(g, s, o) ? [1, 1] : null), kw: (g, s, o) => (other(cat)(g, s, o) ? ['lifelink'] : null) }, on: [etb(make(CATL, 2), { text: 'Two Cats with lifelink' })] },
  'Qasali Slingers': { kw: ['reach'], on: [{ ev: 'enter', if: (g, c) => c.e.o.ctrl === c.p && (c.e.o === c.o || cat(g, c.e.o)) && foeHas(g, c), text: 'Destroy an artifact or enchantment', tg: [foeArt], fn: smash }] },
  'Mirri, Weatherlight Duelist': { kw: ['first strike'], guard: true, on: [attacks(function* (g) { if (g.combat) g.combat.maxBlock = 1; }, { text: 'Only one creature can block' })] },
  'Arahbo, Roar of the World': { on: [...['bf', 'cmd'].map(zone => ({ ev: 'combat', zone, if: yours, text: 'Another Cat gets +3/+3', tg: [{ z: 'bf', opt: true, f: (g, o, c) => o !== c.o && o.ctrl === c.p && cat(g, o), q: 'give +3/+3 to which Cat?' }], fn: function* (g, c) { for (const o of c.t[0]) g.mod(o, pump(3, 3)); } })),
    { ev: 'attack', if: (g, c) => c.e.o !== c.o && c.e.o.ctrl === c.p && cat(g, c.e.o) && g.canPay(c.p, cost('{1}{G}{W}'), { ability: c.o }), text: 'Pay {1}{G}{W}: double its power', fn: function* (g, c) { const o = c.e.o; if (o.zone !== 'bf') return; const x = Math.max(0, g.pw(o)); if (yield* g.mayPay(c.p, '{1}{G}{W}', `Arahbo: pay {1}{G}{W} so ${g.short(o)} gets trample and +${x}/+${x}?`, o)) g.mod(o, pump(x, x, ['trample'])); } }] },
  'Spirit of the Hearth': { kw: ['flying'], hexPlayer: true },
  'Felidar Guardian': { on: [etb(function* (g, c) { const o = c.t[0][0]; if (!o) return; g.exile([o]); yield* g.comeBack(o); }, { text: 'Exile and return a permanent', tg: [{ z: 'bf', min: 0, f: (g, o, c) => o !== c.o && o.ctrl === c.p, q: 'exile one of your permanents and return it?' }] })] },
  'Temur Sabertooth': { acts: [{ text: 'Return a creature to hand: indestructible', mana: '{1}{G}', win: ['blk'], can: (g, o, p) => g.crs(p).some(x => x !== o), fn: function* (g, c) { const [u] = yield* g.pick(c.p, { from: g.crs(c.p).filter(x => x !== c.o).map(x => x.uid), min: 0, max: 1, q: 'Temur Sabertooth: return which other creature to its owner\'s hand?', kind: 'sac', src: c.o, auto: false }); if (!u) return; g.log(`${g.name(g.objs[u])} returns to hand.`); g.move(g.objs[u], 'hand'); if (c.same) g.mod(c.o, { ...untilEot, kw: ['indestructible'] }); } }] },
  "Jinnie Fay, Jetmir's Second": {},
  'Spot, Felis catus': { on: [{ ev: 'enter', if: (g, c) => c.e.o.ctrl === c.p && (c.e.o === c.o || (!c.e.o.tok && g.legendary(c.e.o))), text: 'A Food', fn: make(FOOD) }],
    acts: [{ text: 'Sacrifice a Food: destroy an artifact', mana: '{4}', can: (g, o, p) => g.list(p, x => g.sub(x, 'Food')).length > 0, tg: [{ z: 'bf', opt: true, f: (g, o) => g.is(o, 'Artifact'), q: 'destroy which artifact?' }], cost: function* (g, c) { const [u] = yield* g.pick(c.p, { from: g.list(c.p, x => g.sub(x, 'Food')).map(x => x.uid), q: 'Sacrifice a Food', kind: 'sac', src: c.o }); if (u) g.sacrifice([g.objs[u]]); }, fn: smash }] },
  'Attended Healer': { on: [{ ev: 'gain', if: (g, c) => c.e.p === c.p && c.e.first, text: 'A 1/1 Cat', fn: make(CAT) }], acts: [{ text: 'Another Cleric gains lifelink', mana: '{2}{W}', win: ['blk'], quiet: true, tg: [{ z: 'bf', opt: true, f: (g, o, c) => o !== c.o && cr(g, o) && g.sub(o, 'Cleric'), q: 'which Cleric gains lifelink?' }], fn: function* (g, c) { for (const o of c.t[0]) g.mod(o, { ...untilEot, kw: ['lifelink'] }); } }] },
  'Cait Sith, Fortune Teller': { atCombat: true, on: [{ ev: 'combat', if: yours, text: 'Lucky Slots', fn: function* (g, c) {
    yield* g.scry(c.p, c.o); const o = g.objs[g.P[c.p].library[0]]; if (!o) return; g.exile([o]); o.may = { p: c.p, t: g.turnN }; const x = g.mv(o); g.log(`${g.P[c.p].name} exiles ${g.name(o)} and may play it this turn.`); g.fx({ k: 'show', p: c.p, uids: [o.uid] });
    if (g.crs(c.p).length && x) g.pending.push({ o: c.o, inc: c.o.inc, p: c.p, e: {}, t: { text: `A creature gets +${x}/+0`, tg: [{ z: 'bf', opt: true, f: mine(cr), q: `give +${x}/+0 to which creature?` }], fn: function* (h, k) { for (const t of k.t[0]) h.mod(t, pump(x, 0)); } } }); } }] },
  "Ajani's Pridemate": { on: [{ ev: 'gain', if: yours, text: '+1/+1 counter', fn: function* (g, c) { if (c.same) g.counters(c.o, '+1/+1', 1, c.p); } }] },
  'Arahbo, the First Fang': { static: { pt: (g, s, o) => (other(cat)(g, s, o) ? [1, 1] : null) }, on: [{ ev: 'enter', if: (g, c) => c.e.o.ctrl === c.p && (c.e.o === c.o || (!c.e.o.tok && cat(g, c.e.o))), text: 'A 1/1 Cat', fn: make(CAT) }] },
  'Prideful Parent': { kw: ['vigilance'], on: [etb(make(CAT), { text: 'A 1/1 Cat' })] },
  'Cat Collector': { on: [etb(make(FOOD), { text: 'A Food' }), { ev: 'gain', if: (g, c) => c.e.p === c.p && c.e.first && g.turn === c.p, text: 'A 1/1 Cat', fn: make(CAT) }] },
  'Charmed Stray': { kw: ['lifelink'], on: [etb(function* (g, c) { for (const o of g.crs(c.p)) if (o !== c.o && g.name(o) === 'Charmed Stray') g.counters(o, '+1/+1', 1, c.p); }, { if: (g, c) => c.e.o === c.o && g.have(c.p, 'Charmed Stray').length > 1, text: 'A counter on your other Charmed Strays' })] },
  'Sacred Cat': { kw: ['lifelink'], gyActs: [embalm('Embalm', '{W}', ['W'], 'Token Creature — Zombie Cat')] },
  'Adorned Pouncer': { kw: ['double strike'], gyActs: [embalm('Eternalize', '{3}{W}{W}', ['B'], 'Token Creature — Zombie Cat', { pw: '4', tough: '4' })] },
  'Forum Familiar': { disguise: '{1}{W}', on: [{ ev: 'faceup', if: (g, c) => c.e.o === c.o, text: 'Return a permanent to hand, +1/+1 counter', tg: [{ z: 'bf', opt: true, f: (g, o, c) => o !== c.o && o.ctrl === c.p, q: 'return which of your permanents to its owner\'s hand?' }], fn: function* (g, c) { g.moveAll(c.t[0], 'hand'); if (c.same) g.counters(c.o, '+1/+1', 1, c.p); } }] },
  'Face-down creature': { ward: '{2}', acts: [{ text: 'Turn it face up', mana: '{1}{W}', special: true, win: ['blk', 'end'], fn: function* (g, c) { c.o.copyTok = null; g.log(`${g.name(c.o)} is turned face up.`); g.emit('faceup', { o: c.o }); } }] },
  'Generous Stray': { on: [etb(drawN(1), { text: 'Draw a card' })] }, 'Helpful Hunter': { on: [etb(drawN(1), { text: 'Draw a card' })] },
  'Pridemalkin': { static: { kw: (g, s, o) => (o.ctrl === s.ctrl && o.counters['+1/+1'] > 0 && cr(g, o) ? ['trample'] : null) }, on: [etb(function* (g, c) { for (const o of c.t[0]) g.counters(o, '+1/+1', 1, c.p); }, { text: '+1/+1 counter', tg: [{ z: 'bf', opt: true, f: mine(cr), q: 'put a +1/+1 counter on' }] })] },
  'Garrison Cat': { on: [{ ev: 'die', if: (g, c) => c.e.s.uid === c.o.uid, text: 'A 1/1 Human Soldier', fn: make(HUMAN) }] },
  'Greenhouse Propagator': { mana: [tap('G')], on: [{ ev: 'enter', if: (g, c) => c.e.o !== c.o && c.e.o.ctrl === c.p && cr(g, c.e.o), text: 'Gain 1 life', fn: function* (g, c) { g.life(c.p, 1); } }] },
  'Healer of the Pride': { on: [{ ev: 'enter', if: (g, c) => c.e.o !== c.o && c.e.o.ctrl === c.p && cr(g, c.e.o), text: 'Gain 2 life', fn: function* (g, c) { g.life(c.p, 2); } }] },
  'Feline Sovereign': { static: { pt: (g, s, o) => (other(cat)(g, s, o) ? [1, 1] : null), prot: (g, s, o, src) => other(cat)(g, s, o) && g.sub(src, 'Dog') }, on: [{ ev: 'dmgPlayer', if: (g, c) => { if (!c.e.combat || c.e.src.ctrl !== c.p || !cat(g, c.e.src) || c.o.fs === g.batch || !foeHas(g, c)) return false; c.o.fs = g.batch; return true; }, text: 'Destroy an artifact or enchantment', tg: [foeArt], fn: smash }] },
  // ── other creatures
  'Windborn Muse': { kw: ['flying'] },
  'Witch Enchanter': { back: { n: 'Witch-Blessed Meadow', tl: 'Land', mc: '', ci: ['W'] }, on: [etb(smash, { text: 'Destroy an artifact or enchantment', tg: [{ ...foeArt, min: 1, opt: true, q: 'destroy which artifact or enchantment?' }] })] },
  'Witch-Blessed Meadow': { ...payLand(3), mana: [tap('W')] },
  // ── enchantments
  "Descendants' Path": { on: [{ ev: 'upkeep', if: yours, text: 'Reveal the top card', fn: function* (g, c) { const o = g.objs[g.P[c.p].library[0]]; if (!o) return; g.log(`${g.P[c.p].name} reveals ${g.name(o)}.`); g.fx({ k: 'show', p: c.p, uids: [o.uid] });
    if (cr(g, o) && g.crs(c.p).some(x => g.share(x, o)) && g.freeOk(c.p, o) && (yield* g.yn(c.p, `Descendants' Path: cast ${g.name(o)} for free?`, o))) yield* g.cast(c.p, o, 'library', { free: true }); else g.move(o, 'library', { bottom: true }); } }] },
  'Utopia Sprawl': { enchant: 'Land', tg: [{ z: 'bf', opt: true, f: mine((g, o) => g.sub(o, 'Forest')), q: 'enchant which Forest?' }], as: function* (g, o, p) { o.chosen = yield* color(g, p, 'Utopia Sprawl: which color?', o, g.def(g.objs[g.P[p].cmd]).ci || []); g.log(`Utopia Sprawl: ${NAMES[o.chosen]}.`); }, extra: (g, s) => (s.chosen ? { [s.chosen]: 1 } : {}) },
  'Aura Shards': { on: [{ ev: 'enter', if: (g, c) => c.e.o.ctrl === c.p && cr(g, c.e.o) && foeHas(g, c), text: 'Destroy an artifact or enchantment', tg: [foeArt], fn: smash }] },
  'Aggravated Assault': { acts: [{ text: 'Untap your creatures, attack once more', mana: '{3}{R}{R}', sorcery: true, can: (g, o, p) => g.crs(p).length > 0, fn: function* (g, c) { for (const o of g.crs(c.p)) g.untap(o); g.xcombat++; g.log(`${g.P[c.p].name} gets another attack this turn.`); } }] },
  'Sheltered by Ghosts': { enchantMine: true, tg: [{ z: 'bf', opt: true, f: mine(cr), q: 'enchant which creature?' }], static: worn([1, 0], ['lifelink']), gives: { ward: '{2}' }, on: [etb(function* (g, c) { const o = c.t[0][0]; if (o && c.same) g.exileUntil(o, c.o, c.o.inc, c.p); }, { text: 'Exile a permanent of your rival', tg: [{ z: 'bf', opt: true, f: (g, o, c) => o.ctrl !== c.p && !g.is(o, 'Land'), q: 'exile which permanent?' }] })] },
  'Court of Grace': { on: [etb(function* (g, c) { g.crown(c.p, c.o); }, { text: 'You become the monarch' }), { ev: 'upkeep', if: yours, text: 'An Angel or a Spirit', fn: function* (g, c) { yield* g.token(c.p, g.monarch === c.p ? ANGEL : SPIRIT); } }] },
  'Felidar Retreat': { on: [{ ev: 'enter', if: (g, c) => c.e.o.ctrl === c.p && g.is(c.e.o, 'Land'), text: 'Landfall: a Cat Beast or counters', fn: function* (g, c) { const i = g.crs(c.p).length ? yield* g.opt(c.p, 'Felidar Retreat', ['Create a 2/2 Cat Beast', '+1/+1 counter on each of your creatures, they gain vigilance'], c.o) : 0; if (i) for (const o of g.crs(c.p)) { g.counters(o, '+1/+1', 1, c.p); g.mod(o, { ...untilEot, kw: ['vigilance'] }); } else yield* g.token(c.p, BEAST); } }] },
  'Nine Lives': { kw: ['hexproof'], on: [{ ev: 'counters', if: (g, c) => c.e.o === c.o && c.e.kind === 'incarnation' && c.e.after >= 9 && c.e.before < 9, text: 'Nine counters: exile it', fn: function* (g, c) { if (c.same) g.exile([c.o]); } }, { ev: 'leave', if: (g, c) => c.e.s.uid === c.o.uid, text: 'You lose the game', fn: function* (g, c) { g.lose(c.p, 'lost Nine Lives'); } }] },
  'Doubling Season': {},
  'Colossification': { tg: [{ z: 'bf', opt: true, f: mine(cr), q: 'enchant which creature?' }], static: worn([20, 20]), on: [etb(function* (g, c) { const o = c.same && c.o.on && g.objs[c.o.on]; if (o) yield* g.tap(o); }, { text: 'Tap the creature' })] },
  // ── artifacts
  'Heirloom Blade': { static: worn([3, 1]), acts: [equip('{1}')], on: [{ ev: 'die', if: (g, c) => c.e.s.atts.includes(c.o.uid), text: 'Find a creature of the same type', fn: function* (g, c) { if (!(yield* g.yn(c.p, `Heirloom Blade: find a creature that shares a type with ${c.e.s.name}?`, c.o))) return; const [o, rest] = g.until(c.p, x => cr(g, x) && g.ty(x).sub.some(t => c.e.s.sub.includes(t))); if (o) g.move(o, 'hand'); g.moveAll(g.shuffle(rest), 'library', { bottom: true }); } }] },
  'Basilisk Collar': { static: worn(null, ['deathtouch', 'lifelink']), acts: [equip('{2}')] },
  "Esika's Chariot": { acts: [crew(4)], on: [etb(make(CATG, 2), { text: 'Two 2/2 Cats' }), attacks(function* (g, c) { for (const o of c.t[0]) yield* g.token(c.p, g.copyDef(o)); }, { text: 'Copy a token', tg: [{ z: 'bf', opt: true, f: (g, o, c) => !!o.tok && o.ctrl === c.p, q: 'copy which token?' }] })] },
  // ── instants and sorceries
  'Violent Outburst': { cascade: true, when: ['att', 'blk', 'end'], fn: function* (g, c) { allMine(g, c, pump(1, 0)); } },
  'Reverent Mantra': { pitch: WHITE, when: ['blk'], fn: function* (g, c) { const m = {}; for (const o of g.crs(1 - c.p)) for (const k of g.colors(o)) m[k] = (m[k] || 0) + 1; const k = yield* color(g, c.p, 'All creatures gain protection from which color?', c.o, Object.keys(m).sort((a, b) => m[b] - m[a] || (a < b ? -1 : 1))); g.log(`All creatures have protection from ${NAMES[k].toLowerCase()} this turn.`); for (const o of g.list(null, x => cr(g, x))) g.mod(o, { ...untilEot, prot: k }); } },
  'Generous Gift': { tg: [{ z: 'bf', opt: true, q: 'destroy which permanent?' }], fn: function* (g, c) { const o = c.t[0][0]; if (!o) return; const p = o.ctrl; g.destroy([o]); yield* g.token(p, ELEPHANT); } },
  "Kodama's Reach": SCRIPTS.Cultivate,
  'Escape to the Wilds': { fn: function* (g, c) { const L = g.P[c.p].library.slice(0, 5).map(u => g.objs[u]); g.exile(L); for (const o of L) o.may = { p: c.p, t: g.turnN + (g.turn === c.p ? 2 : 1) }; g.P[c.p].more++; if (L.length) { g.fx({ k: 'show', p: c.p, uids: L.map(o => o.uid) }); g.log(`${g.P[c.p].name} exiles ${L.map(o => g.name(o)).join(', ')} and may play them until the end of their next turn, and another land this turn.`); } } },
  'Titanic Ultimatum': { fn: function* (g, c) { allMine(g, c, pump(5, 5, ['first strike', 'trample', 'lifelink'])); } },
  'Silence': { when: ['up'], fn: function* (g, c) { g.P[1 - c.p].silent = g.turnN; g.log(`${g.P[1 - c.p].name} can't cast spells this turn.`); } },
  'Lucky Offering': { tg: [{ z: 'bf', opt: true, f: (g, o) => g.is(o, 'Artifact') && g.mv(o) <= 3, q: 'destroy which artifact?' }], fn: function* (g, c) { g.destroy(c.t[0]); g.life(c.p, 3); } },
  'Claws Out': { when: ['att', 'blk'], less: (g, p) => g.list(p, o => g.sub(o, 'Cat')).length, fn: function* (g, c) { allMine(g, c, pump(2, 2)); } },
  'Harmless Offering': { tg: [{ z: 'bf', opt: true, f: mine(() => true), q: 'give which of your permanents to your rival?' }], fn: function* (g, c) { for (const o of c.t[0]) g.control(o, 1 - c.p); } },
  'Harmonize': { fn: drawN(3) },
  'Heroic Intervention': { when: ['blk'], fn: function* (g, c) { for (const o of g.list(c.p)) g.mod(o, { ...untilEot, kw: ['hexproof', 'indestructible'] }); } },
  "White Sun's Zenith": { when: ['att', 'end'], after: 'library', fn: function* (g, c) { yield* g.token(c.p, CAT2, c.x); } },
  // ── lands
  'Boseiju, Who Shelters All': { tapped: true, mana: [{ make: () => [['C', 1]], life: 2, can: (g, o) => g.P[o.ctrl].life > 2, note: (g, o, use) => { const s = use?.spell && isSpell(g, use.spell) && g.stack.find(x => x.o === use.spell); if (s) s.sure = true; } }] },
  'Animal Sanctuary': { mana: [less], acts: [{ text: '+1/+1 counter on an animal', mana: '{2}', tap: true, win: ['blk', 'end'], tg: [{ z: 'bf', opt: true, f: (g, o) => cr(g, o) && ['Bird', 'Cat', 'Dog', 'Goat', 'Ox', 'Snake'].some(s => g.sub(o, s)), q: 'put a +1/+1 counter on which Bird, Cat, Dog, Goat, Ox or Snake?' }], fn: function* (g, c) { for (const o of c.t[0]) g.counters(o, '+1/+1', 1, c.p); } }] },
  'Prismatic Vista': { acts: [{ text: 'Pay 1 life, sacrifice: find a basic land', tap: true, sac: true, win: [], can: (g, o, p) => g.P[p].life > 1, cost: function* (g, c) { g.life(c.p, -1); }, fn: function* (g, c) { yield* g.searchLand(c.p, 1, c.o, { tapped: false }); } }] },
  "Jetmir's Garden": { tapped: true, cycle: '{3}' }, 'Jungle Shrine': { tapped: true, mana: [tap('R', 'G', 'W')] },
  'Temple Garden': payLand(2), 'Sacred Foundry': payLand(2), 'Stomping Ground': payLand(2),
  'Canopy Vista': { tapped: twoBasics }, 'Sunpetal Grove': { tapped: landWith('Forest', 'Plains'), mana: [tap('G', 'W')] }, 'Rootbound Crag': { tapped: landWith('Mountain', 'Forest'), mana: [tap('R', 'G')] },
});
// the deck list calls the card by both of its names
SCRIPTS['Witch Enchanter // Witch-Blessed Meadow'] = SCRIPTS['Witch Enchanter'];
export { SCRIPTS };
