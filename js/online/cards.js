// Card scripts for online play: one entry per Cyberpunk card id, written from the official card text.
// Hooks (see engine.js): play, attack, defeated, call, spent, steal, block, winFight, loseFight, endTurn,
// startTurn, acts [{ label, cost, spend, quick, can, run }], on { event(g, src, ev) → generator fn }, gear { … }
// for a Gear's bottom textbox, and static hooks (goSolo, blocker, adrenaline, power, aura, canAttack,
// forbidAttack, lagUnits, lagGigs, attackReady, unblockable, onlyUnits, winsVs, costMod, costAura, altCost,
// freeCall, replaceFriendlyDefeat, quick).

const RV = (g, o) => g.rival(o.ctrl);
const F = (g, p, f) => g.units(p).filter(u => !f || f(u));
const Rv = (g, p, f) => g.units(g.rival(p)).filter(u => !f || f(u));
const cost = (g, o) => g.cost(o) ?? 0;
const tag = (g, o, ...t) => t.some(x => g.hasTag(o, x));

function* choose(g, p, list, prompt, optional = false) {
  if (!list.length) return null;
  const [x] = yield* g.pick(p, prompt, list, { min: optional ? 0 : 1, max: 1 });
  return x || null;
}
function* buff(g, p, list, n, prompt, extra = {}) {
  const u = yield* choose(g, p, list, prompt);
  if (u) { g.addMod({ kind: 'power', target: u.uid, n, by: p, ...extra }); g.log(`${g.name(u)} gets ${n > 0 ? '+' : ''}${n} power${extra.until === 'myNextTurn' ? ' until their next turn' : ' this turn'}.`); }
  return u;
}
function* defeatOne(g, p, list, prompt, optional = false) { const u = yield* choose(g, p, list, prompt, optional); if (u) yield* g.defeat(u); return u; }
function* spendOne(g, p, list, prompt) { const u = yield* choose(g, p, list, prompt); if (u) { yield* g.spendCard(u, 'effect'); g.log(`${g.name(u)} is spent.`); } return u; }
function* rivalDiscards(g, p, n = 1) { return yield* g.discard(g.rival(p), n, { prompt: `Discard ${n} (${g.P[p].name}'s effect)` }); }
/** look at the top n cards, take up to `max` matching `filter` into the hand (revealed), the rest to the bottom (or back on top). */
function* searchTop(g, p, n, { filter, min = 0, max = 1, prompt, rest = 'bottom', reveal = true } = {}) {
  const top = g.top(p, n);
  if (!top.length) return [];
  const ok = top.filter(o => !filter || filter(o));
  const took = ok.length ? yield* g.pick(p, prompt || `Search: take up to ${max}`, ok, { min: Math.min(min, ok.length), max }) : [];
  if (!ok.length) yield* g.pick(p, `${prompt || 'Search'} — nothing you can take`, top, { min: 0, max: 0 });
  for (const o of took) { g.move(o, 'hand'); if (reveal) g.log(`${g.P[p].name} reveals and takes ${g.name(o)}.`); }
  if (reveal) g.showCards(p, took, 'reveals and takes');
  const left = top.filter(o => !took.includes(o));
  if (rest === 'bottom') g.bottomDeck(left);
  return took;
}
function* breach(g, u) {   // [BREACH] steal a rival Gig with value equal to this Unit's power (Set 2)
  const r = RV(g, u), pw = g.power(u);
  if (!g.P[r].gigs.some(d => d.v === pw && g.stealAllowed(u, d, r))) { g.log(`${g.name(u)} has no Gig to breach (power ${pw}).`); return false; }
  const got = yield* g.doSteal(u, r, 1, { filter: d => d.v === pw });
  return got.length > 0;
}
const minGigs = (g, p) => g.P[p].gigs.filter(d => d.v === 1).length;
const highGigs = (g, p, n = 8) => g.P[p].gigs.filter(d => d.v >= n).length;
const gigValue = (g, p, v) => g.P[p].gigs.some(d => d.v === v);
const moreGigs = (g, p, n = 1) => g.P[g.rival(p)].gigs.length - g.P[p].gigs.length >= n;
function* option(g, p, prompt, labels) { return yield* g.option(p, prompt, labels); }
function* playFree(g, p, list, prompt, opts = {}) {
  const ok = list.filter(o => g.canPlayFromHand(p, o, { free: true }));
  const c = yield* choose(g, p, ok, prompt, true);
  if (c) yield* g.playCard(p, c, { free: true, ...opts });
  return c;
}
const trashOf = (g, p, f) => g.P[p].trash.map(u => g.o(u)).filter(o => !f || f(o));
const handOf = (g, p, f) => g.P[p].hand.map(u => g.o(u)).filter(o => !f || f(o));
const isT = (g, o, t) => g.card(o).t === t;
const lookLegend = function* (g, p, prompt) {
  const down = g.legendsOf(p).filter(l => !l.up);
  const l = yield* choose(g, p, down, prompt || 'Look at a face-down Legend');
  if (l) { l.known = true; g.log(`${g.P[p].name} looks at a face-down Legend.`); }
  return l;
};

export const SCRIPTS = {
  // ───────────── Legends ─────────────
  'adam-smasher-ender-of-legends': { goSolo: true, *play(g, o) { yield* defeatOne(g, o.ctrl, Rv(g, o.ctrl), 'Defeat a rival Unit'); } },
  'alt-cunningham-soulkiller-architect': { acts: [
    { label: 'Next Program cheaper', spend: true, *run(g, o) { const p = o.ctrl; g.addMod({ kind: 'cost', by: p, oneShot: true, test: (g, c) => g.card(c).t === 'Program', n: g => -minGigs(g, p) }); g.log('Their next Program this turn costs −1 €$ per friendly min Gig.'); } },
    { label: 'Play a Program from trash', cost: 1, spend: true, can: (g, o) => trashOf(g, o.ctrl, c => isT(g, c, 'Program')).length > 0,
      *run(g, o) { const p = o.ctrl; const c = yield* choose(g, p, trashOf(g, p, x => isT(g, x, 'Program') && g.canPlayFromHand(p, x, { how: 'trash' })), 'Play a Program from your trash (you pay its cost)'); if (c) yield* g.playCard(p, c, { from: 'trash', bottom: true }); } }] },
  'david-martinez-built-different': {},
  'dexter-deshawn-off-the-grid': {
    *call(g, o) { const p = o.ctrl; if ((yield* option(g, p, 'Dexter DeShawn: choose one', ['Give a friendly Unit +2 power this turn', 'Draw 1'])) === 0) yield* buff(g, p, F(g, p), 2, 'Give a friendly Unit +2 power'); else yield* g.draw(p, 1); },
    acts: [{ label: 'Increase a Gig by up to 2', spend: true, *run(g, o) { yield* g.changeGig(o.ctrl, { max: 2, dir: 1 }); } }] },
  'dum-dum-maelstrom-triggerman': {
    *call(g, o) { const p = o.ctrl; const gear = [...F(g, p), ...g.legendsOf(p)].flatMap(u => g.gearOf(u)); const x = yield* choose(g, p, gear, 'You may defeat a friendly Gear to draw 2 (otherwise draw 1)', true); if (x) { yield* g.defeat(x); yield* g.draw(p, 2); } else yield* g.draw(p, 1); },
    acts: [{ label: '+1 power per Gear', quick: true, cost: 1, spend: true, *run(g, o) { const p = o.ctrl; const u = yield* choose(g, p, F(g, p), 'Give a friendly Unit +1 power for each of its Gear'); if (u) { const n = u.gear.length; g.addMod({ kind: 'power', target: u.uid, n, by: p }); g.log(`${g.name(u)} gets +${n} power this turn.`); } } }] },
  'evelyn-parker-beautiful-enigma': {
    on: { steal: (g, src, ev) => { const a = g.o(ev.uid); return a.ctrl === src.ctrl && g.isType(a, 'Unit') && tag(g, a, 'Corpo', 'Ganger') ? function* () { g.readyEddies(src.ctrl, 1); } : null; } },
    acts: [{ label: 'A rival Unit must attack', cost: 1, spend: true, *run(g, o) { const u = yield* choose(g, o.ctrl, Rv(g, o.ctrl), 'A rival Unit must attack next turn if it can'); if (u) g.addMod({ kind: 'mustAttack', target: u.uid, on: g.turnN + 1, until: 'game' }); } }] },
  'goro-takemura-hands-unclean': { goSolo: true, blocker: true },
  'goro-takemura-vengeful-bodyguard': {
    acts: [{ label: 'Give Blocker', quick: true, cost: 1, spend: true, *run(g, o) { const p = o.ctrl; const u = yield* choose(g, p, F(g, p, u => cost(g, u) <= 4), 'Give a friendly Unit with cost 4 or less Blocker this turn'); if (u) { g.addMod({ kind: 'blocker', target: u.uid, by: p }); if (g.pairs(p)) g.addMod({ kind: 'power', target: u.uid, n: 1, by: p }); g.log(`${g.name(u)} gets Blocker${g.pairs(p) ? ' and +1 power' : ''} this turn.`); } } }],
    on: { block: (g, src, ev) => (ev.p === src.ctrl ? function* () { const d = yield* g.discard(src.ctrl, 1, { optional: true, prompt: 'Goro: you may discard 1 to draw 1' }); if (d.length) yield* g.draw(src.ctrl, 1); } : null) } },
  'hanako-arasaka-daughter-of-the-emperor': {
    acts: [{ label: 'Swap Gigs', spend: true, can: (g, o) => g.P[o.ctrl].gigs.length && g.P[RV(g, o)].gigs.length, *run(g, o) { const p = o.ctrl, r = RV(g, o); const a = yield* g.pick1(p, 'Swap: your Gig', g.P[p].gigs, { kind: 'gig', labels: g.P[p].gigs.map(d => g.gigLabel(d)) }); const b = yield* g.pick1(p, 'Swap: rival Gig', g.P[r].gigs, { kind: 'gig', labels: g.P[r].gigs.map(d => g.gigLabel(d)) }); yield* g.swapGig(p, a, b); } }],
    *startTurn(g, o) { const n = g.pairs(o.ctrl); if (n) yield* g.draw(o.ctrl, n); } },
  'jackie-welles-mama-s-favorite': { goSolo: true,
    *replaceFriendlyDefeat(g, src, u) { if (!g.canPay(src.ctrl, 1, [src.uid])) return false; if (!(yield* g.yesno(src.ctrl, `Pay 1 €$ to remove Jackie Welles from the game instead of ${g.name(u)} being defeated?`))) return false; yield* g.pay(src.ctrl, 1, [src.uid]); return true; } },
  'jackie-welles-pour-one-out-for-me': {
    on: { play: (g, src, ev) => { const c = g.o(ev.uid); const cd = g.card(c); if (ev.p !== src.ctrl || cd.c !== 'Blue' || !['Unit', 'Gear'].includes(cd.t)) return null; if (!g.once(`jackiePO${src.uid}`)) return null;
      return function* () { const d = yield* g.changeGig(src.ctrl, { max: 2, dir: -1, filter: d => g.gigOwner(d) === src.ctrl, optional: true, prompt: 'You may decrease a friendly Gig by up to 2' }); if (d && d.v === 1) yield* g.draw(src.ctrl, 1); }; } } },
  'johnny-silverhand-rocking-renegade': {
    acts: [{ label: 'Attack spent Units the turn played', cost: (g, o) => Math.max(0, 2 - highGigs(g, o.ctrl)), spend: true, *run(g, o) { const p = o.ctrl; const u = yield* choose(g, p, F(g, p), 'A friendly Unit can attack spent rival Units the turn it\'s played'); if (u) { g.addMod({ kind: 'lagUnits', target: u.uid, by: p }); if (g.hasTag(u, 'Rocker')) g.addMod({ kind: 'power', target: u.uid, n: 2, by: p }); } } }] },
  'judy-a-lvarez-braindance-maestro': {
    on: { play: (g, src, ev) => (ev.p === src.ctrl && ev.program && g.hasTag(g.o(ev.uid), 'Braindance') ? function* () { yield* buff(g, src.ctrl, F(g, src.ctrl), 1, 'Judy: give a friendly Unit +1 power'); } : null) },
    acts: [{ label: 'Trash the top card', spend: true, *run(g, o) { const p = o.ctrl; const [c] = yield* g.trashTop(p, 1); if (c && isT(g, c, 'Program') && (yield* g.yesno(p, `Add ${g.name(c)} to your hand?`))) g.move(c, 'hand'); } }] },
  'kerry-eurodyne-axe-attitude-audience': {
    on: { rollIn: (g, src, ev) => (ev.p === src.ctrl ? function* () { const d = ev.die; let draws = 0; const mm = () => (d.v === 1 || d.v === d.d ? (d.d === 20 ? 3 : 1) : 0);
      draws += mm();
      if (yield* g.yesno(src.ctrl, `Kerry: you rolled ${d.v} on the d${d.d}. Reroll it once?`)) { d.v = g.roll(d.d); g.log(`🎲 Rerolled: ${d.v}.`); draws += mm(); }
      if (draws) yield* g.draw(src.ctrl, draws); } : null) } },
  'lucyna-kushinada-fresh-beginnings': { *call(g, o) { yield* g.draw(o.ctrl, minGigs(g, o.ctrl) >= 2 ? 2 : 1); } },
  'muamar-reyes-el-capita-n': {
    *call(g, o) { const p = o.ctrl; if ((yield* option(g, p, 'Muamar Reyes: choose one', ["A friendly Unit can't be defeated in a fight this turn", 'Draw 1'])) === 0) { const u = yield* choose(g, p, F(g, p), "A friendly Unit can't be defeated in a fight this turn"); if (u) g.addMod({ kind: 'noFightDefeat', target: u.uid, by: p }); } else yield* g.draw(p, 1); },
    acts: [{ label: 'Adjust a Gig by 1', spend: true, *run(g, o) { yield* g.changeGig(o.ctrl, { max: 1, exact: true }); } }] },
  'padre-man-of-the-cross': {
    *call(g, o) { const p = o.ctrl; if ((yield* option(g, p, 'Padre: choose one', ['Spend a rival Unit', 'Draw 1'])) === 0) yield* spendOne(g, p, Rv(g, p, u => !u.spent), 'Spend a rival Unit'); else yield* g.draw(p, 1); },
    acts: [{ label: "Set a Gig to another player's Gig", spend: true, can: (g, o) => g.P[0].gigs.length && g.P[1].gigs.length, *run(g, o) { const p = o.ctrl; const all = g.gigsAll(); const a = yield* g.pick1(p, 'Set which Gig?', all, { kind: 'gig', labels: all.map(d => g.gigLabel(d)) }); const other = g.P[1 - g.gigOwner(a)].gigs.filter(d => d.v <= a.d); const b = yield* choose(g, p, other, `Set the d${a.d} to the value of…`); if (b) yield* g.setGig(p, a, b.v); } }] },
  'panam-palmer-nomad-cavalry': {
    acts: [{ label: 'Move a Gear to a Unit', cost: 2, spend: true, can: (g, o) => o.gear.length && F(g, o.ctrl, u => !u.gear.length).length, *run(g, o) { const p = o.ctrl; const gr = yield* choose(g, p, g.gearOf(o), 'Move which Gear?'); const u = gr && (yield* choose(g, p, F(g, p, u => !u.gear.length), 'To which unequipped Unit?')); if (gr && u) { g.moveGear(gr, u); g.ready(u); g.log(`${g.name(gr)} moves to ${g.name(u)}, which readies.`); } } }],
    *endTurn(g, o) { const p = o.ctrl; const eq = [...F(g, p), ...g.legendsOf(p)].filter(u => u.gear.length); if (eq.length >= 5) { for (const u of eq) g.ready(u); g.log('Panam Palmer readies the equipped Units and Legends.'); } } },
  'rebecca-having-a-moment': {},
  'river-ward-detective-on-the-hunt': {
    acts: [{ label: 'Play a cheap Gear free', quick: true, spend: true, can: (g, o) => handOf(g, o.ctrl, c => isT(g, c, 'Gear') && cost(g, c) <= 2 && g.equipTargets(o.ctrl, c).length).length, *run(g, o) { yield* playFree(g, o.ctrl, handOf(g, o.ctrl, c => isT(g, c, 'Gear') && cost(g, c) <= 2), 'Play a Gear with cost 2 or less for free'); } }],
    on: { defeated: (g, src, ev) => (ev.ctrl === src.ctrl && ev.equipped && !ev.wasLegend ? function* () { const top = g.top(src.ctrl, 2); if (!top.length) return; const t = yield* g.pick1(src.ctrl, 'River Ward: trash 1 of the top 2', top); g.move(t, 'trash'); g.log(`${g.P[src.ctrl].name} trashes ${g.name(t)}.`); } : null) } },
  'rogue-amendiares-preem-solo': { goSolo: true,
    on: { steal: (g, src, ev) => { const a = g.o(ev.uid); return a.ctrl === src.ctrl && g.card(a).t === 'Legend' ? function* () { if (ev.die.v % 2 === 0) yield* g.draw(src.ctrl, 1); else yield* rivalDiscards(g, src.ctrl, 1); } : null; } } },
  'royce-psycho-on-the-edge': { goSolo: true, power: (g, o) => (g.turn === o.ctrl ? 2 * o.gear.length : 0) },
  'saburo-arasaka-stubborn-patriarch': { aura: (g, src, u) => (u.ctrl === src.ctrl && g.attack?.attacker === u.uid && g.hasTag(u, 'Arasaka') && g.isType(u, 'Unit') ? 1 : 0) },
  'sasha-yakovleva-won-t-let-you-down': { goSolo: true,
    *attack(g, o) { const p = o.ctrl; const [c] = g.top(p, 1); if (!c) return; g.move(c, 'hand'); g.log(`${g.P[p].name} reveals ${g.name(c)} and adds it to their hand.`); g.showCards(p, [c], 'reveals and takes'); const n = cost(g, c); if (n) g.addMod({ kind: 'power', target: o.uid, n, by: p }); },
    *defeated(g, o) { yield* rivalDiscards(g, o.owner, 1); } },
  'v-streetkid': { goSolo: true, *call(g, o) { const p = o.ctrl; yield* g.trashTop(p, 3); const c = yield* choose(g, p, trashOf(g, p, x => isT(g, x, 'Program') && g.hasTag(x, 'Braindance')), 'Add a BRAINDANCE Program from your trash to your hand'); if (c) g.move(c, 'hand'); } },
  'v-corporate-exile': { goSolo: true },
  'viktor-vektor-sit-down-and-relax': { *call(g, o) { yield* searchTop(g, o.ctrl, 5, { filter: c => isT(g, c, 'Gear') && cost(g, c) <= 2, max: 2, prompt: 'Take up to 2 Gears with cost 2 or less' }); } },
  'wakako-okada-peace-and-harmony': {
    *call(g, o) { const p = o.ctrl; if ((yield* option(g, p, 'Wakako Okada: choose one', ['Give a rival Unit -2 power this turn', 'Draw 1'])) === 0) yield* buff(g, p, Rv(g, p), -2, 'Give a rival Unit -2 power'); else yield* g.draw(p, 1); },
    acts: [{ label: 'Decrease a Gig by up to 2', spend: true, *run(g, o) { yield* g.changeGig(o.ctrl, { max: 2, dir: -1 }); } }] },
  'yorinobu-arasaka-embracing-destruction': {
    on: { attack: (g, src, ev) => { const a = g.o(ev.uid); return a.ctrl === src.ctrl && g.hasTag(a, 'Arasaka') && g.once(`yoriED${src.uid}`) ? function* () { yield* g.draw(src.ctrl, 1); if ((g.cred(src.ctrl) ?? -1) < 20) yield* g.discard(src.ctrl, 1); } : null; } } },

  // ───────────── Units ─────────────
  '6th-street-recruits': { on: { steal: (g, src, ev) => (g.o(ev.uid).ctrl === src.ctrl && ev.die.d === 6 ? function* () { yield* g.changeGig(src.ctrl, { max: 6, dir: 1 }); } : null) } },
  'adam-smasher-metal-over-meat': { *play(g, o) { const all = g.allUnits().filter(u => u !== o); for (const u of all) yield* g.defeat(u); } },
  'alt-cunningham-mother-of-daemons': {
    on: { spent: (g, src, ev) => { const u = g.o(ev.uid); return u.ctrl === src.ctrl && u.gear.length && (g.isType(u, 'Unit') || g.card(u).t === 'Legend') ? function* () { yield* g.draw(src.ctrl, 1); } : null; },
      wouldSteal: (g, src, ev) => { const a = g.o(ev.actor); if (a.ctrl === src.ctrl || ev.from !== src.ctrl || !g.isType(a, 'Unit')) return null; return function* () { const ok = handOf(g, src.ctrl, c => cost(g, c) === ev.die.v); if (!ok.length) return; const d = yield* g.discard(src.ctrl, 1, { optional: true, filter: c => cost(g, c) === ev.die.v, prompt: `Discard a card with cost ${ev.die.v} so the d${ev.die.d} isn't stolen?` }); if (d.length) ev.prevented = true; }; } } },
  'animals-wrecker': {},
  'augmented-negotiators': { blocker: true, *block(g, o) { yield* rivalDiscards(g, o.ctrl, 1); } },
  'caliber-totentanz-s-top-dog': {
    *play(g, o) { yield* defeatOne(g, o.ctrl, Rv(g, o.ctrl, u => cost(g, u) <= 2), 'Defeat a rival Unit with cost 2 or less'); },
    *defeated(g, o) { const p = o.owner; const [c] = yield* rivalDiscards(g, p, 1); if (c && gigValue(g, p, cost(g, c))) yield* rivalDiscards(g, p, 1); } },
  'chrome-fang': { *play(g, o) { const p = o.ctrl; g.addMod({ kind: 'stealGuard', by: p, until: 'myNextTurn', test: (g, a, d) => a.ctrl !== p && g.isType(a, 'Unit') && d.v > g.power(a) }); g.log('Until their next turn, rival Units can\'t steal their Gigs with value higher than their power.'); } },
  'corpo-security': { canAttack: () => false, blocker: true },
  'delamain-rideshare-ai': { *play(g, o) { yield* g.draw(o.ctrl, 2); } },
  'delamain-cab': { *endTurn(g, o) { if (g.didThisTurn(`stole:${o.uid}`)) g.readyEddies(o.ctrl, 1); } },
  'dexter-deshawn-one-last-chance': {
    *play(g, o) { yield* g.changeGig(o.ctrl, { max: 1, optional: true }); }, *attack(g, o) { yield* g.changeGig(o.ctrl, { max: 1, optional: true }); },
    *defeated(g, o) { const p = o.owner; if (Math.abs((g.cred(p) ?? 0) - (g.cred(g.rival(p)) ?? 0)) >= 10) yield* g.draw(p, 2); } },
  'dorio-gunnarsdo-ttir-cold-steel': { blocker: true, *play(g, o) { const p = o.ctrl, r = RV(g, o); if (!moreGigs(g, p, 2)) return; yield* defeatOne(g, p, Rv(g, p, u => u.spent && g.P[r].gigs.some(d => d.v === g.power(u))), 'Defeat a spent rival Unit with power equal to a rival Gig'); } },
  'el-sombrero-n-la-venganza-lenta': { *attack(g, o) { const p = o.ctrl; const mx = g.P[p].gigs.filter(d => d.v === d.d); if (!mx.length || !g.canPay(p, 2)) return; if (!(yield* g.yesno(p, 'El Sombrerón: pay 2 €$ to gain power equal to a friendly max Gig?'))) return; yield* g.pay(p, 2); const n = Math.max(...mx.map(d => d.v)); g.addMod({ kind: 'power', target: o.uid, n, by: p }); g.log(`${g.name(o)} gets +${n} power this turn.`); } },
  'emergency-atlus': {},
  'evelyn-parker-scheming-siren': { *attack(g, o) { const p = o.ctrl; yield* g.draw(p, 1); if (g.credMore(p)) yield* g.discard(p, 1); } },
  'field-operator': { *play(g, o) { if (g.credEven(o.ctrl)) yield* g.draw(o.ctrl, 1); } },
  'gilded-mato-n': { *play(g, o) { const p = o.ctrl; const gear = [...F(g, p), ...g.legendsOf(p)].flatMap(u => g.gearOf(u)); const x = yield* choose(g, p, gear, 'You may defeat a friendly Gear to defeat a rival Unit with cost 3 or less', true); if (x) { yield* g.defeat(x); yield* defeatOne(g, p, Rv(g, p, u => cost(g, u) <= 3), 'Defeat a rival Unit with cost 3 or less'); } } },
  'gloria-martinez-on-the-clock': {
    on: { sellReveal: (g, src, ev) => (ev.p === src.ctrl && isT(g, g.o(ev.uid), 'Gear') ? function* () { yield* buff(g, src.ctrl, F(g, src.ctrl, u => u !== src), 2, 'Gloria: give another friendly Unit +2 power'); } : null) },
    *defeated(g, o) { const p = o.owner; const u = yield* choose(g, p, F(g, p, u => cost(g, u) <= 3), 'Give another Unit with cost 3 or less Adrenaline this turn'); if (u) g.addMod({ kind: 'adrenaline', target: u.uid, by: p }); } },
  'goro-takemura-losing-his-way': { *attack(g, o) { const p = o.ctrl; if (g.legendsOf(p).every(l => l.up) && g.units(p).filter(u => g.card(u).t === 'Legend').every(l => l.up)) { g.addMod({ kind: 'power', target: o.uid, n: 5, by: p }); g.log(`${g.name(o)} gets +5 power this turn.`); } } },
  'hacked-corpo': { *play(g, o) { const p = o.ctrl; const t = yield* g.trashTop(p, 3); const c = yield* choose(g, p, t.filter(x => isT(g, x, 'Program')), 'Add a Program from among them to your hand'); if (c) g.move(c, 'hand'); } },
  'hanako-arasaka-in-a-gilded-cage': { *play(g, o) { const p = o.ctrl; const vals = new Set(g.P[p].gigs.map(d => d.v)); yield* searchTop(g, p, 4, { filter: c => vals.has(cost(g, c)), max: 4, prompt: 'Take any cards with cost equal to a friendly Gig value' }); } },
  'heywood-ripperdoc': { *play(g, o) { const p = o.ctrl; const gear = g.allUnits().concat(g.legendsOf(0), g.legendsOf(1)).flatMap(u => g.gearOf(u)); const x = yield* choose(g, p, gear, 'You may defeat a Gear', true); if (x) { const c = cost(g, x); yield* g.defeat(x); if (gigValue(g, p, c)) yield* g.draw(p, 1); } } },
  'jacked-in-voodoo-boy': { canAttack: (g, o) => g.didThisTurn(`prog${o.ctrl}`) },
  'jackie-welles-ride-or-die-choom': {
    *attack(g, o) { const n = 2 * g.P[o.ctrl].gigs.filter(d => d.v % 2 === 0).length; if (n) { g.addMod({ kind: 'power', target: o.uid, n, by: o.ctrl }); g.log(`${g.name(o)} gets +${n} power this turn.`); } },
    *defeated(g, o) { const n = g.P[o.owner].gigs.filter(d => d.v % 2 === 1).length; if (n) yield* g.draw(o.owner, n); } },
  'japantown-jonin': { *play(g, o) { yield* buff(g, o.ctrl, F(g, o.ctrl), 2, 'Give a friendly Unit +2 power'); } },
  'johnny-silverhand-never-stop-fighting': { winsVs: (g, o, opp) => g.hasTag(opp, 'Corpo'), *winFight(g, o) { if (g.once(`johnnyNSF${o.uid}`) && o.zone === 'field') { g.ready(o); g.log(`${g.name(o)} readies.`); } } },
  'judy-a-lvarez-nothing-to-doubt': { acts: [{ label: 'Reveal the top card', cost: 1, spend: true, *run(g, o) { const p = o.ctrl; const [c] = g.top(p, 1); if (!c) return; g.log(`${g.P[p].name} reveals ${g.name(c)}.`); g.showCards(p, [c]); if (['Unit', 'Gear', 'Program'].includes(g.card(c).t) && g.canPlayFromHand(p, c, { free: true }) && (yield* g.yesno(p, `Play ${g.name(c)} for free? (Otherwise it goes to your hand.)`, { show: [c.uid] }))) yield* g.playCard(p, c, { free: true, from: 'deck' }); else g.move(c, 'hand'); } }] },
  'kerry-eurodyne-the-last-rockerboy': { acts: [{ label: 'Draw 2 with an 8+ Gig', spend: true, *run(g, o) { if (highGigs(g, o.ctrl)) yield* g.draw(o.ctrl, 2); } }] },
  'la-llorona-ghost-of-the-past': { blocker: true, *block(g, o) { yield* g.changeGig(o.ctrl, { max: 3, dir: 1 }); } },
  'lizzy-wizzy-delicate-weapon': { blocker: true, *play(g, o) { const p = o.ctrl; yield* playFree(g, p, [...handOf(g, p), ...trashOf(g, p)].filter(c => isT(g, c, 'Program') && cost(g, c) <= 3), 'You may play a Program with cost 3 or less from your hand or trash for free', { bottom: true }); } },
  'lucyna-kushinada-arasaka-prodigy': { canAttack: () => false, acts: [{ label: 'Breach', spend: true, *run(g, o) { if (yield* breach(g, o)) { yield* g.draw(o.ctrl, 1); yield* g.discard(o.ctrl, 1); } } }] },
  'mt0d12-flathead': { unblockable: (g, o) => g.credLess(o.ctrl) },
  'maelstrom-goons': { *steal(g, o) { if (o.gear.length) yield* rivalDiscards(g, o.ctrl, 1); } },
  'maelstrom-zealots': { *loseFight(g, o, ev) { const opp = g.o(ev.vs); if (opp.zone === 'field' && opp.ctrl !== o.ctrl) yield* g.defeat(opp); } },
  'maman-brigitte-spirit-of-death': { *play(g, o) { const p = o.ctrl; if (handOf(g, p, c => isT(g, c, 'Program')).length < 2 || !Rv(g, p, u => !u.gear.length).length) return; if (!(yield* g.yesno(p, 'Maman Brigitte: discard 2 Programs to bottom-deck a rival unequipped Unit?'))) return; const d = yield* g.discard(p, 2, { filter: c => isT(g, c, 'Program'), prompt: 'Discard 2 Programs' }); if (d.length === 2) { const u = yield* choose(g, p, Rv(g, p, u => !u.gear.length), 'Bottom-deck a rival unequipped Unit'); if (u) g.bottomDeck([u]); } } },
  'maxtac-av': { *play(g, o) { const p = o.ctrl, r = RV(g, o); if (!g.P[p].gigs.length || !g.P[r].gigs.length) return; if (!(yield* g.yesno(p, 'MaxTac AV: swap a friendly Gig with a rival Gig?'))) return; const a = yield* g.pick1(p, 'Your Gig', g.P[p].gigs, { kind: 'gig', labels: g.P[p].gigs.map(d => g.gigLabel(d)) }); const b = yield* g.pick1(p, 'Rival Gig', g.P[r].gigs, { kind: 'gig', labels: g.P[r].gigs.map(d => g.gigLabel(d)) }); yield* g.swapGig(p, a, b); } },
  'maxtac-heavy': { costMod: (g, o, p) => -g.units(g.rival(p)).length },
  'maxtac-squadron': { *endTurn(g, o) { if (!o.spent) return; const l = yield* choose(g, o.ctrl, g.legendsOf(o.ctrl).filter(l => l.up && l.spent), 'Ready a friendly face-up Legend'); if (l) g.ready(l); } },
  'maxtac-suppression-team': { forbidAttack: (g, src, u) => u.ctrl !== src.ctrl && u.played === g.turnN },
  'meredith-stout-stone-cold-corpo': { blocker: true,
    power: (g, o) => { const f = g.fight; if (!f) return 0; const opp = f.a === o.uid ? g.o(f.d) : f.d === o.uid ? g.o(f.a) : null; return opp && g.card(opp).t === 'Legend' ? 2 : 0; },
    on: { rivalTouchedGig: (g, src, ev) => (ev.owner === src.ctrl && ev.p !== src.ctrl ? function* () { const c = yield* choose(g, src.ctrl, trashOf(g, src.ctrl), 'Meredith: you may add a card from your trash to your hand', true); if (c) g.move(c, 'hand'); } : null) } },
  'minotaur': { *play(g, o) { if (g.credMore(o.ctrl)) yield* defeatOne(g, o.ctrl, Rv(g, o.ctrl, u => g.power(u) <= 5), 'Defeat a rival Unit with power 5 or less'); } },
  'misty-olszewski-mender-of-broken-spirits': { canAttack: () => false,
    *endTurn(g, o) { const p = o.ctrl; const types = ['Unit', 'Gear', 'Program']; const t = types[yield* option(g, p, 'Misty: choose a card type', types)]; const [c] = g.top(p, 1); if (!c) return; g.log(`${g.P[p].name} names ${t} and reveals ${g.name(c)}.`); g.showCards(p, [c], `names ${t} and reveals`); if (g.card(c).t === t) { g.move(c, 'hand'); g.readyEddies(p, 1); } else { g.move(c, 'trash'); } } },
  'modded-kusanagi': { adrenaline: true, *endTurn(g, o) { if (o.zone === 'field') { g.move(o, 'hand'); g.log(`${g.name(o)} returns to its owner's hand.`); } } },
  'modded-muramasa': { *endTurn(g, o) { if (g.credLess(o.ctrl) && g.ready(o)) g.log(`${g.name(o)} readies.`); } },
  'mox-inciters': { blocker: true, *play(g, o) { const u = yield* choose(g, o.ctrl, Rv(g, o.ctrl), 'A rival Unit must attack next turn if it can'); if (u) g.addMod({ kind: 'mustAttack', target: u.uid, on: g.turnN + 1, until: 'game' }); } },
  'nadia-fighting-through-grief': { lagGigs: (g, o) => o.played === g.turnN && moreGigs(g, o.ctrl, 1) },
  'octant': { costMod: (g, o, p) => -highGigs(g, p) },
  'offduty-malfini': { *play(g, o) { yield* g.spendCard(o, 'effect'); yield* spendOne(g, o.ctrl, Rv(g, o.ctrl, u => !u.spent), 'Spend a rival Unit'); } },
  'pacifica-netrunner': { *play(g, o) { if (!g.credEven(o.ctrl)) return; const u = yield* choose(g, o.ctrl, Rv(g, o.ctrl), "A rival Unit can't ready until your next turn"); if (u) g.addMod({ kind: 'cantReady', target: u.uid, by: o.ctrl, until: 'myNextTurn' }); } },
  'panam-palmer-strength-through-family': { freeCall: (g, src) => g.turn === src.ctrl,
    *attack(g, o) { const p = o.ctrl; const d = yield* g.discard(p, 1); if (d.length) { const n = g.faceUpLegends(p).length; if (n) yield* g.draw(p, n); } } },
  'pepe-najarro-working-doubles': { *attack(g, o) { const p = o.ctrl; if (!g.pairs(p)) return; const ls = yield* g.pick(p, 'Ready up to 2 MERC Legends', g.legendsOf(p).filter(l => l.spent && g.hasTag(l, 'Merc')), { min: 0, max: 2 }); for (const l of ls) g.ready(l); } },
  'placide-voodoo-sentinel': { *play(g, o) { yield* placide(g, o); }, *attack(g, o) { yield* placide(g, o); } },
  'psycho-squad': {},
  'rebecca-guns-and-giggles': { *winFight(g, o) { const p = o.ctrl; if (!g.chromeOn(o, 2) || o.zone !== 'field') return; const d = yield* g.discard(p, 1, { optional: true, filter: c => tag(g, c, "Maine's Crew", 'Weapon'), prompt: "Discard a MAINE'S CREW or WEAPON card to ready Rebecca?" }); if (d.length) g.ready(o); } },
  'riding-nomad': { adrenaline: true },
  'rita-wheeler-no-stupid-questions': { blocker: true, *spent(g, o) { if (!g.once(`rita${o.uid}`)) return; yield* g.draw(o.ctrl, 1); yield* g.discard(o.ctrl, 1); } },
  'rockn-rockerboy': {},
  'rogue-amendiares-queen-of-the-afterlife': {
    on: { steal: (g, src, ev) => { const a = g.o(ev.uid); return a !== src && a.ctrl === src.ctrl && g.isType(a, 'Unit') && ev.die.v < g.power(a) && g.once(`rogueQ${src.uid}`) ? function* () { g.readyEddies(src.ctrl, 2); } : null; } },
    acts: [{ label: 'A rival Unit loses power', quick: true, cost: 2, spend: true, *run(g, o) { yield* buff(g, o.ctrl, Rv(g, o.ctrl), -g.power(o), `A rival Unit loses ${g.power(o)} power this turn`); } }] },
  'royce-don-t-call-me-simon': { *play(g, o) { const n = g.credMore(o.ctrl) ? 3 : 2; yield* defeatOne(g, o.ctrl, Rv(g, o.ctrl, u => g.power(u) <= n), `Defeat a rival Unit with power ${n} or less`); } },
  'ruthless-lowlife': { onlyUnits: true },
  'sandayu-oda-hanako-s-guardian': { lagUnits: (g, o) => o.played === g.turnN, *play(g, o) { const p = o.ctrl; for (let k = g.pairs(p); k > 0; k--) if (!(yield* spendOne(g, p, Rv(g, p, u => !u.spent), 'Spend a rival Unit'))) break; } },
  'saul-bright-stormrider': { aura: (g, src, u) => (u !== src && u.ctrl === src.ctrl && g.attack?.attacker === u.uid ? 2 : 0),
    *endTurn(g, o) { const us = yield* g.pick(o.ctrl, 'Saul Bright: ready up to 3 friendly Units', F(g, o.ctrl, u => u.spent), { min: 0, max: 3 }); for (const u of us) g.ready(u); } },
  'screw-lovelorn-fool': { *defeated(g, o) { const c = yield* choose(g, o.owner, trashOf(g, o.owner, c => isT(g, c, 'Unit') && c !== o), 'Add another Unit from your trash to your hand'); if (c) g.move(c, 'hand'); } },
  'secondhand-bombus': { blocker: true },
  'sketchy-ripper': { *attack(g, o) { yield* searchTop(g, o.ctrl, 3, { filter: c => isT(g, c, 'Gear'), max: 1, prompt: 'Reveal a Gear and add it to your hand' }); } },
  'swordwise-huscle': { *attack(g, o) { if (g.power(o) >= 5) yield* g.draw(o.ctrl, 1); } },
  't-bug-amateur-philosopher': { *defeated(g, o) { const p = o.owner; for (const l of g.legendsOf(p)) if (!l.up) l.known = true; if (g.canCall(p, true) && (yield* g.yesno(p, 'T-Bug: Call a Legend for free?'))) yield* g.callLegend(p, { free: true }); } },
  'trauma-team-operatives': { costMod: (g, o, p) => -trashOf(g, p, c => isT(g, c, 'Unit')).length },
  'tyger-s-whisper': { *play(g, o) { const p = o.ctrl; if (g.canCall(p, true) && (yield* g.yesno(p, "Tyger's Whisper: Call a Legend for free?"))) yield* g.callLegend(p, { free: true }); } },
  'v-roamer-of-the-badlands': { *steal(g, o, ev) { const d = ev.die; if (d.v < d.d) { const n = yield* g.number(o.ctrl, `Increase the stolen d${d.d} (${d.v}) by up to 5`, 0, Math.min(5, d.d - d.v)); if (n) yield* g.setGig(o.ctrl, d, d.v + n, 'adjust'); } },
    *endTurn(g, o) { if (highGigs(g, o.ctrl) >= 2) yield* g.draw(o.ctrl, 1); } },
  'valentino-guerrera': { attackReady: (g, o, t) => g.credMore(o.ctrl) && g.hasKw(t, 'blocker') },
  'valentino-street-racer': { *play(g, o) { const u = yield* choose(g, o.ctrl, F(g, o.ctrl, u => u !== o && cost(g, u) <= 5), 'Give another friendly Unit with cost 5 or less Adrenaline this turn'); if (u) g.addMod({ kind: 'adrenaline', target: u.uid, by: o.ctrl }); } },
  'viktor-vektor-you-might-feel-a-little-pinch': { *play(g, o) { const p = o.ctrl; const list = trashOf(g, p, c => isT(g, c, 'Gear') && g.hasTag(c, 'Cyberware') && cost(g, c) <= 2); if (!F(g, p, u => u !== o).length) return; const c = yield* choose(g, p, list, 'Play a CYBERWARE Gear with cost 2 or less from your trash for free'); if (c) yield* g.playCard(p, c, { free: true, from: 'trash', equip: t => t !== o && g.isType(t, 'Unit') && t.zone === 'field' }); } },
  'viktor-vektor-drop-your-illusions': { costAura: (g, src, c, how) => (isT(g, c, 'Gear') && g.hasTag(c, 'Cyberware') && !g.didThisTurn(`cyber${src.ctrl}`) ? -3 : 0),
    on: { play: (g, src, ev) => { const c = g.o(ev.uid); if (ev.p === src.ctrl && isT(g, c, 'Gear') && g.hasTag(c, 'Cyberware')) g.mark(`cyber${src.ctrl}`); return null; } } },
  'westbrook-netrunner': { *play(g, o) { const p = o.ctrl; g.addMod({ kind: 'stealGuard', by: p, until: 'myNextTurn', test: (g, a, d) => a.ctrl !== p && g.card(a).t === 'Legend' && d.v < g.power(a) }); g.log("Until their next turn, rival Legends can't steal their Gigs with value less than their power."); } },
  'wired-reaver': { acts: [{ label: 'Breach', spend: true, *run(g, o) { const p = o.ctrl; if (!(yield* breach(g, o))) return; const [c] = yield* rivalDiscards(g, p, 1); if (c && gigValue(g, p, cost(g, c))) yield* rivalDiscards(g, p, 1); } }] },
  'wraith-marauders': { *steal(g, o, ev) { const u = yield* choose(g, o.ctrl, F(g, o.ctrl, u => u !== o && u.spent && g.power(u) === ev.die.v), `Ready another friendly Unit with power ${ev.die.v}`); if (u) g.ready(u); } },
  'yorinobu-arasaka-steel-dragon': {
    *play(g, o) { const p = o.ctrl; const c = yield* playFree(g, p, [...handOf(g, p), ...trashOf(g, p)].filter(c => isT(g, c, 'Unit') && cost(g, c) <= 4), 'You may play a Unit with cost 4 or less from your hand or trash for free', { from: 'trash', after: u => g.addMod({ kind: 'lagUnits', target: u.uid, by: p }) }); },
    on: { defeated: (g, src, ev) => (!ev.gear && (ev.tags || []).some(t => t.toUpperCase() === 'ARASAKA') && !ev.wasLegend && g.once(`yoriSD${src.uid}`) ? function* () { yield* g.draw(src.ctrl, 1); } : null) } },

  // ───────────── Gear (gear: = bottom textbox, inherited by the Unit or Legend) ─────────────
  'adrenaline-converter': { gear: { adrenaline: (g, u) => moreGigs(g, u.ctrl, 2) } },
  'arasaka-emergency-radioport': { gear: { *spent(g, u, gr) { const p = u.ctrl; const l = yield* choose(g, p, g.legendsOf(p).filter(l => !l.up), 'Radioport: you may look at a face-down Legend', true); if (!l) return; l.known = true; g.log(`${g.P[p].name} looks at a face-down Legend.`); if ((g.hasTag(l, 'Arasaka') || g.script(l).goSolo) && g.canCall(p, true) && (yield* g.yesno(p, `It's ${g.name(l)}. Call it for free?`))) yield* g.callLegend(p, { free: true, pick: l }); } } },
  'deadman-transmitter': { gear: { replaceDefeat: true } },
  'dying-night-v-s-pistol': { gear: { *attack(g, u) { yield* g.changeGig(u.ctrl, { max: 2, dir: -1, optional: true }); }, *endTurn(g, u) { if (g.named(u, 'V')) g.readyEddies(u.ctrl, 2); } } },
  'gorilla-arms': { gear: { *steal(g, u, gr) { if (!g.once(`gorilla${u.uid}`)) return; const r = RV(g, u); const mine = new Set(g.P[u.ctrl].gigs.map(d => d.v)); yield* g.doSteal(u, r, 1, { filter: d => !mine.has(d.v) }); } } },
  'guts-rebecca-s-carnage': {},
  'kiroshi-optics': { gear: { *attack(g, u) { yield* lookLegend(g, u.ctrl); } } },
  'mandibular-upgrade': { gear: { blocker: true } },
  'mantis-blades': {},
  'netwatch-netdriver': { gear: { *spent(g, u) { yield* g.draw(u.ctrl, 1); } } },
  'overwatch-panam-s-gift': { gear: { acts: [{ label: 'Discard → defeat', quick: true, cost: 1, spend: true, can: (g, u) => handOf(g, u.ctrl).length > 0, *run(g, u) { const p = u.ctrl; const [d] = yield* g.discard(p, 1); if (d) yield* defeatOne(g, p, Rv(g, p, x => x.spent && cost(g, x) <= cost(g, d)), `Defeat a spent rival Unit with cost ${cost(g, d)} or less`); } }] } },
  'riot-shield': { gear: { blocker: true, rivalSolo: 2 } },
  'sandevistan': { gear: { *endTurn(g, u) { if (g.ready(u)) g.log(`Sandevistan readies ${g.name(u)}.`); } } },
  'satori-sword-of-saburo': { gear: { *winFight(g, u, gr, ev) { const opp = g.o(ev.vs); if (opp.ctrl !== u.ctrl || opp.zone !== 'field') yield* g.draw(u.ctrl, 1); } } },
  'tetratronic-rippler': { gear: { *spent(g, u) { const p = u.ctrl; const [c] = g.top(p, 1); if (!c) return; const [t] = yield* g.pick(p, `Top card: ${g.name(c)}. Trash it?`, [c], { min: 0, max: 1 }); if (t) { g.move(t, 'trash'); g.log(`${g.P[p].name} trashes ${g.name(t)}.`); } } } },
  'the-relic-experimental-biochip': { gear: { *defeated(g, u) { const p = u.owner; yield* playFree(g, p, trashOf(g, p, c => isT(g, c, 'Unit') && c !== u && cost(g, c) <= 9), 'Play another Unit with cost 9 or less from your trash for free', { from: 'trash' }); if (u.zone === 'trash') g.bottomDeck([u]); } } },
  'zetatech-berserk': { costMod: (g, o, p) => -g.faceUpLegends(p).length },
  'zetatech-faceplate': { gear: { *spent(g, u) { yield* g.changeGig(u.ctrl, { max: 1, optional: true }); if (g.diffValues(u.ctrl) >= 3) yield* g.draw(u.ctrl, 1); } } },
  'zhuo-maine-s-answer': { *equipped(g, gr, u) { if (g.chromeOn(u, 2)) { g.addMod({ kind: 'attackReady', target: u.uid, once: true, by: u.ctrl }); g.log(`${g.name(u)} may attack ready Units the first time it attacks this turn.`); } } },

  // ───────────── Programs (play = the effect) ─────────────
  'don-t-fear-the-reaper': { *play(g, o, p) { for (const u of Rv(g, p, u => !u.spent)) yield* g.spendCard(u, 'effect'); g.log('All rival Units are spent.'); yield* defeatOne(g, p, g.allUnits().filter(u => u.spent), 'Defeat a spent Unit'); } },
  'afterparty-at-lizzie-s': { *play(g, o, p) { yield* g.changeGig(p, { max: 1 }); if (g.diffValues(p) >= 2) yield* g.draw(p, 1); } },
  'all-is-lost': { *play(g, o, p) { const t = yield* g.trashTop(p, 3); const c = yield* choose(g, p, t.filter(x => isT(g, x, 'Unit')), 'Add a Unit from among them to your hand'); if (c) g.move(c, 'hand'); } },
  'appetite-for-destruction': { *play(g, o, p) { g.addMod({ kind: 'listener', by: p, on: { winFight: (g, m, ev) => { const u = g.o(ev.uid); if (u.ctrl !== p || ev.by < 3 || m.used) return null; m.used = true; return function* () { if (u.zone === 'field') yield* g.doSteal(u, g.rival(p), 1); }; } } }); g.log('The next time a friendly Unit wins a fight by 3+ this turn, it also steals a Gig.'); } },
  'bonnie-and-clyde': { *play(g, o, p) { const n = moreGigs(g, p, 2) ? 2 : 1; for (let k = 0; k < n; k++) if (!(yield* defeatOne(g, p, Rv(g, p, u => g.power(u) <= 4), `Defeat a rival Unit with power 4 or less${n === 2 ? ` (${k + 1}/2)` : ''}`, k > 0))) break; } },
  'bootleg-black-sapphire-show': { *play(g, o, p) { const [c] = g.top(p, 1); if (c) g.sell(c, p); const v = g.P[p].gigs; if (v.some(d => d.v % 2 === 0) && v.some(d => d.v % 2 === 1)) yield* g.draw(p, 2); } },
  'carnage-at-the-colosseum': { costMod: (g, o, p) => -highGigs(g, p), *play(g, o, p) { const best = Math.max(-1, ...F(g, p).map(u => g.power(u))); yield* defeatOne(g, p, Rv(g, p, u => g.power(u) < best), 'Defeat a rival Unit with less power than a friendly Unit'); } },
  'chrome-reverie': { *play(g, o, p) { const u = yield* choose(g, p, Rv(g, p), "A rival Unit can't attack until your next turn"); if (u) g.addMod({ kind: 'cantAttack', target: u.uid, by: p, until: 'myNextTurn' }); if (minGigs(g, p) && g.canCall(p, true) && (yield* g.yesno(p, 'Chrome Reverie: Call a Legend for free?'))) yield* g.callLegend(p, { free: true }); } },
  'corporate-surveillance': { *play(g, o, p) { yield* spendOne(g, p, Rv(g, p, u => !u.spent && cost(g, u) <= 4), 'Spend a rival Unit with cost 4 or less'); } },
  'cyberpsychosis': { quick: true, *play(g, o, p) { const u = yield* choose(g, p, g.allUnits().filter(u => u.gear.length), 'Give an equipped Unit +3 power for each of its Gear'); if (!u) return; const n = 3 * u.gear.length; g.addMod({ kind: 'power', target: u.uid, n, by: p }); g.log(`${g.name(u)} gets +${n} power this turn — if it steals or fights, it's defeated at the end of the turn.`);
    g.addMod({ kind: 'listener', by: p, unit: u.uid, hit: false, on: { steal: (g, m, ev) => { if (ev.uid === m.unit) m.hit = true; return null; }, fightResult: (g, m, ev) => { if (ev.a === m.unit || ev.d === m.unit) m.hit = true; return null; } }, atEnd: function* (g, m) { const x = g.o(m.unit); if (m.hit && x.zone === 'field') yield* g.defeat(x); } }); } },
  'detonate': { quick: true, *play(g, o, p) { const gear = [...Rv(g, p), ...g.legendsOf(g.rival(p))].flatMap(u => g.gearOf(u)).filter(x => g.basePower(x) <= 2); yield* defeatOne(g, p, gear, 'Defeat a rival Gear with power 2 or less'); } },
  'floor-it': { quick: true, *play(g, o, p) { yield* buff(g, p, Rv(g, p), -1, 'Give a rival Unit -1 power'); yield* g.draw(p, 1); } },
  'fool-on-the-hill': { *play(g, o, p) { const top = g.top(p, 2); if (!top.length) return; g.log(`${g.P[p].name} reveals ${top.map(c => g.name(c)).join(' and ')}.`); g.showCards(p, top); const r = g.rival(p); const i = yield* g.option(r, `${g.P[p].name} revealed ${top.map(c => g.name(c)).join(' and ')}. Choose:`, ['They add them to their hand', 'They trash them (then draw 2)'], { show: top.map(c => c.uid) }); if (i === 0) for (const c of top) g.move(c, 'hand'); else { for (const c of top) g.move(c, 'trash'); yield* g.draw(p, 2); } } },
  'gunpoint-diplomacy': { *play(g, o, p) { const u = yield* choose(g, p, F(g, p), 'Give a friendly Unit these effects'); if (!u) return; const both = !g.credLess(p); let pick = [true, true];
    if (!both) { const i = yield* g.option(g.rival(p), `Choose one effect for ${g.P[p].name}'s ${g.name(u)}`, ['Its next attack this turn may target ready Units', '+3 power this turn']); pick = [i === 0, i === 1]; }
    if (pick[0]) g.addMod({ kind: 'attackReady', target: u.uid, once: true, by: p }); if (pick[1]) g.addMod({ kind: 'power', target: u.uid, n: 3, by: p }); } },
  'industrial-assembly': { *play(g, o, p) { yield* g.changeGig(p, { max: 4, dir: 1 }); if (highGigs(g, p)) yield* g.draw(p, 1); } },
  'les-e-le-mens': { *play(g, o, p) { const us = Rv(g, p); if (!us.length) return; const low = Math.min(...us.map(u => g.power(u))); const u = yield* choose(g, p, us.filter(u => g.power(u) === low), "Bottom-deck the Rival's lowest-power Unit"); if (u) g.bottomDeck([u]); } },
  'live-with-the-aftermath': { *play(g, o, p) { for (const q of [g.turn, g.rival(g.turn)]) yield* defeatOne(g, q, F(g, q), 'Defeat one of your Units'); } },
  'memory-relapse': { *play(g, o, p) { const u = yield* choose(g, p, Rv(g, p), 'Spend a rival Unit; it can\'t ready until your next turn'); if (u) { yield* g.spendCard(u, 'effect'); g.addMod({ kind: 'cantReady', target: u.uid, by: p, until: 'myNextTurn' }); } if (g.credEven(p)) yield* g.draw(p, 1); } },
  'nocturne-op55-n1': { altCost: (g, o, p) => (g.P[p].fixer.length ? null : 1),
    *play(g, o, p) { const i = yield* option(g, p, 'Nocturne: choose one', ['Draw 2', "A Unit can't attack until your next turn", 'A friendly Legend may Go Solo for −2 €$ this turn']);
      if (i === 0) yield* g.draw(p, 2);
      else if (i === 1) { const u = yield* choose(g, p, g.allUnits(), "A Unit can't attack until your next turn"); if (u) g.addMod({ kind: 'cantAttack', target: u.uid, by: p, until: 'myNextTurn' }); }
      else g.addMod({ kind: 'cost', by: p, test: (g, c, how) => how === 'solo', n: -2 }); } },
  'over-the-edge': { *play(g, o, p) { const d20 = g.P[p].gigs.find(d => d.d === 20); if (!d20) return; yield* defeatOne(g, p, g.allUnits().filter(u => g.power(u) <= d20.v), `Defeat a Unit with power ${d20.v} or less`); } },
  'peace-offering': { *play(g, o, p) { const all = g.gigsAll(); if (all.length >= 2 && (yield* g.yesno(p, "Peace Offering: set a Gig's value to the value of another Gig?"))) { const a = yield* g.pick1(p, 'Set which Gig?', all, { kind: 'gig', labels: all.map(d => g.gigLabel(d)) }); const others = all.filter(d => d !== a && d.v <= a.d && d.v !== a.v); const b = yield* choose(g, p, others, `To the value of…`); if (b) yield* g.setGig(p, a, b.v); } if (g.pairs(p)) yield* g.draw(p, 1); } },
  'pyramid-song': { *play(g, o, p) { const both = g.P[p].gigs.some(d => d.d === 4 && d.v === 1); const i = both ? 2 : yield* option(g, p, 'Pyramid Song: choose one', ['Give a rival Unit -4 power this turn', 'Bottom-deck a rival Unit with power 0']);
    if (i === 0 || i === 2) yield* buff(g, p, Rv(g, p), -4, 'Give a rival Unit -4 power');
    if (i === 1 || i === 2) { const u = yield* choose(g, p, Rv(g, p, u => g.power(u) === 0), 'Bottom-deck a rival Unit with power 0'); if (u) g.bottomDeck([u]); } } },
  'reboot-optics': { quick: true, *play(g, o, p) { g.addMod({ kind: 'listener', by: p, on: { fightResult: (g, m, ev) => { if (m.used) return null; const a = g.o(ev.a), d = g.o(ev.d); if (a.ctrl !== p) { m.used = true; ev.noDefeatD = true; } else if (d.ctrl !== p) { m.used = true; ev.noDefeatA = true; } return null; } } }); g.log("The next time a rival Unit fights this turn, it doesn't defeat the friendly Unit."); } },
  'safety-override': { quick: true, *play(g, o, p) { g.addMod({ kind: 'listener', by: p, on: { loseFight: (g, m, ev) => { const u = g.o(ev.uid); if (m.used || u.ctrl !== p) return null; m.used = true; return function* () { const opp = g.o(ev.vs); if (opp.zone === 'field' && opp.ctrl !== p) yield* g.defeat(opp); }; } } }); g.log('The next time a friendly Unit loses a fight this turn, the rival Unit is defeated.'); } },
  'shattered-memories': { *play(g, o, p) { let total = 0; for (const q of [g.turn, g.rival(g.turn)]) { const hand = handOf(g, q); total += hand.length; for (const c of hand) g.move(c, 'trash'); g.log(`${g.P[q].name} discards their hand (${hand.length}).`); if (g.P[q].deck.length && (yield* g.yesno(q, 'Draw 5?'))) yield* g.draw(q, 5); } if (gigValue(g, p, total)) yield* g.draw(p, 2); } },
  'synapse-burnout': { quick: true, *play(g, o, p) { const u = yield* choose(g, p, F(g, p), 'A friendly Unit gets +1 power per face-up Legend while fighting rival Units this turn'); if (u) g.addMod({ kind: 'power', by: p, target: null, test: (g, x) => x.uid === u.uid && g.fight && (g.fight.a === u.uid || g.fight.d === u.uid), n: g => g.faceUpLegends(p).length }); } },
  'take-control': { quick: true, *play(g, o, p) { const u = yield* choose(g, p, Rv(g, p), 'A rival Unit steals 1 fewer Gig this turn'); if (!u) return; g.addMod({ kind: 'stealLess', target: u.uid, n: 1, by: p }); if (tag(g, u, 'AI', 'Drone', 'Vehicle')) yield* g.draw(p, 1); } },
  'the-heist': { *play(g, o, p) { const t = yield* g.trashTop(p, 4); const c = yield* choose(g, p, t.filter(x => isT(g, x, 'Gear')), 'Add a Gear from among them to your hand'); if (!c) return; g.move(c, 'hand'); if (gigValue(g, p, cost(g, c)) && g.canPlayFromHand(p, c, { free: true }) && (yield* g.yesno(p, `Play ${g.name(c)} for free instead?`))) yield* g.playCard(p, c, { free: true }); } },
  'three-mouths-one-desire': { *play(g, o, p) { yield* searchTop(g, p, 3, { min: 1, max: 1 + minGigs(g, p), prompt: `Add 1 to your hand (+${minGigs(g, p)} more for your min Gigs)`, reveal: false }); } },
  'towerfall': { *play(g, o, p) { const both = g.credLess(p); const i = both ? 2 : yield* option(g, p, 'Towerfall: choose one', ['All rival Units get -5 power this turn', 'Bottom-deck all rival Units with power 0']);
    if (i === 0 || i === 2) { for (const u of Rv(g, p)) g.addMod({ kind: 'power', target: u.uid, n: -5, by: p }); g.log('All rival Units get -5 power this turn.'); }
    if (i === 1 || i === 2) { const zs = Rv(g, p, u => g.power(u) === 0); if (zs.length) g.bottomDeck(zs); } } },
  'trust-no-one': { *play(g, o, p) { yield* g.changeGig(p, { max: 3, dir: -1 }); if (minGigs(g, p)) yield* g.draw(p, 1); } },
  'unlikely-bond': { *play(g, o, p) { const u = yield* choose(g, p, F(g, p, u => !u.spent), 'Bottom-deck a ready friendly Unit'); if (!u) return; g.bottomDeck([u]); const r = yield* choose(g, p, Rv(g, p, x => x.spent), 'Bottom-deck a spent rival Unit'); if (r) g.bottomDeck([r]); } },
  'we-gotta-live-together': { altCost: (g, o, p) => (moreGigs(g, p, 2) ? 3 : null), *play(g, o, p) { for (let k = 0; k < 2; k++) if (!(yield* playFree(g, p, trashOf(g, p, c => isT(g, c, 'Unit') && cost(g, c) <= 3), `Play a Unit with cost 3 or less from your trash for free (${k + 1}/2)`, { from: 'trash' }))) break; } },
  'wild-in-the-streets': { *play(g, o, p) { yield* defeatOne(g, p, g.allUnits().filter(u => u.spent), 'Defeat a spent Unit'); } },
};

function* placide(g, o) {
  const p = o.ctrl;
  if (!handOf(g, p, c => isT(g, c, 'Program')).length || !Rv(g, p).length) return;
  const d = yield* g.discard(p, 1, { optional: true, filter: c => isT(g, c, 'Program'), prompt: 'Placide: you may discard a Program to bottom-deck a rival Unit' });
  if (d.length) { const u = yield* choose(g, p, Rv(g, p), 'Bottom-deck a rival Unit'); if (u) g.bottomDeck([u]); }
}

/** Cards whose effects are written. A card with no text (vanilla) also counts. */
export const AUTOMATED = new Set(Object.keys(SCRIPTS));
