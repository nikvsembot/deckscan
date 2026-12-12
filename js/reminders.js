// Game tab reminders: card effects from each player's deck that depend on the Gig dice the tracker knows about.
// Written from the official card texts (all Cyberpunk cards, 13 Dec 2026). Free — no Claude.
//   now(c)       → a line while it's true ("Octant costs 5 €$ now").
//   on(ev, c)    → a line right after something happens (a roll, a steal, a turn start, a rival changing your Gig).
//   legend: true → only while that Legend is marked face-up; 'down' → only while it's still face-down ({Call} effects).
// The tracker can't see which Units and Programs are in hand or on the field, so their lines are written as hints.

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const sameCost = ['the-heist', 'heywood-ripperdoc', 'caliber-totentanz-s-top-dog', 'wired-reaver', 'hanako-arasaka-in-a-gilded-cage', 'shattered-memories'];

export const RULES = {
  // ---- Legends (face-up)
  'kerry-eurodyne-axe-attitude-audience': { legend: true,
    on: (ev, c) => ev.k === 'roll' && ev.p === c.p
      && `Kerry: you may reroll it once${ev.v === 1 || ev.v === ev.d ? ` · that's a ${ev.v === 1 ? 'min' : 'max'} — draw ${ev.d === 20 ? 3 : 1}` : ''}` },
  'hanako-arasaka-daughter-of-the-emperor': { legend: true,
    now: c => c.pairs && `Hanako: at the start of your turn, draw ${c.pairs} (${plural(c.pairs, 'pair')})`,
    on: (ev, c) => ev.k === 'start' && ev.p === c.p && c.pairs && `Hanako: draw ${c.pairs} now (${plural(c.pairs, 'pair')})` },
  'johnny-silverhand-rocking-renegade': { legend: true, now: c => c.n8 && `Johnny: his effect costs ${Math.max(0, 2 - c.n8)} €$ now (${plural(c.n8, 'Gig')} at 8+)` },
  'goro-takemura-vengeful-bodyguard': { legend: true, now: c => c.pairs && 'Goro: his Blocker also gives +1 power (you have a pair)' },
  'alt-cunningham-soulkiller-architect': { legend: true, now: c => c.mins && `Alt {Spend}: your next Program costs ${c.mins} €$ less (${plural(c.mins, 'min Gig')})` },
  'yorinobu-arasaka-embracing-destruction': { legend: true, now: c => c.credMe < 20 && 'Yorinobu: after his draw, discard 1 (under 20 Street Cred)' },
  'rogue-amendiares-preem-solo': { legend: true,
    on: (ev, c) => ev.k === 'steal' && ev.by === c.p && `Rogue: if a Legend stole it — ${ev.v % 2 === 0 ? 'draw 1 (even)' : 'a Rival discards 1 (odd)'}` },
  'evelyn-parker-beautiful-enigma': { legend: true,
    on: (ev, c) => ev.k === 'steal' && ev.by === c.p && 'Evelyn: if a CORPO or GANGER Unit stole it — ready 1 Eddie' },
  'lucyna-kushinada-fresh-beginnings': { legend: 'down', now: c => c.mins >= 2 && 'Lucyna: Call her now to draw 2 (2+ min Gigs)' },

  // ---- Units, Programs, Gear in the deck (hints: "if it's in your hand / on the field")
  'octant': { now: c => c.n8 && `Octant costs ${Math.max(1, 7 - c.n8)} €$ now (${plural(c.n8, 'Gig')} at 8+)` },
  'carnage-at-the-colosseum': { now: c => c.n8 && `Carnage at the Colosseum costs ${Math.max(1, 6 - c.n8)} €$ now` },
  'industrial-assembly': { now: c => c.n8 && 'Industrial Assembly draws 1 now (you have a Gig at 8+)' },
  'kerry-eurodyne-the-last-rockerboy': { now: c => c.n8 && 'Kerry (Unit) {Spend}: draw 2 now (Gig at 8+)' },
  'v-roamer-of-the-badlands': { now: c => c.n8 >= 2 && 'V: draw 1 at the end of your turn (2+ Gigs at 8+)',
    on: (ev, c) => ev.k === 'steal' && ev.by === c.p && 'V: if V stole it — increase it by up to 5' },
  'jackie-welles-ride-or-die-choom': { now: c => (c.evens || c.odds) && `Jackie: ${[c.evens && `attacks with +${2 * c.evens} power`, c.odds && `if defeated, draw ${c.odds}`].filter(Boolean).join(' · ')}` },
  'afterparty-at-lizzie-s': { now: c => c.distinct >= 2 && 'Afterparty at Lizzie’s draws 1 now (different values)' },
  'bootleg-black-sapphire-show': { now: c => c.evens && c.odds && 'Bootleg Black Sapphire Show draws 2 now (even + odd Gig)' },
  'peace-offering': { now: c => (c.pairs ? 'Peace Offering draws 1 now (you have a pair)' : c.my.length && 'Peace Offering: copy a value onto a Gig to make a pair → draw 1') },
  'sandayu-oda-hanako-s-guardian': { now: c => c.pairs && `Sandayu Oda spends ${plural(c.pairs, 'rival Unit')} when played` },
  'pepe-najarro-working-doubles': { now: c => c.pairs && 'Pepe Najarro: on attack, ready up to 2 MERC Legends (you have a pair)' },
  'trust-no-one': { now: c => (c.mins ? 'Trust No One draws 1 now (you have a min Gig)' : c.my.some(d => d.v <= 4) && 'Trust No One: bring a Gig down to 1 → draw 1') },
  'three-mouths-one-desire': { now: c => c.mins && `Three Mouths One Desire adds ${1 + c.mins} cards (${plural(c.mins, 'min Gig')})` },
  'chrome-reverie': { now: c => c.mins && 'Chrome Reverie: free Legend Call now (you have a min Gig)' },
  'pyramid-song': { now: c => c.my.some(d => d.d === 4 && d.v === 1) && 'Pyramid Song: choose both effects (your d4 is at 1)' },
  'el-sombrero-n-la-venganza-lenta': { now: c => c.maxes.length && `El Sombrerón: pay 2 €$ on attack for +${Math.max(...c.maxes.map(d => d.v))} power (max Gig)` },
  'over-the-edge': { now: c => c.d20 && `Over the Edge defeats a Unit with power ${c.d20} or less (your d20)` },
  'wired-reaver': { now: c => { const hit = c.riv.find(d => d.v === 5); return hit && `Wired Reaver can Breach ${c.rivName}'s d${hit.d} (5)`; } },
  'gorilla-arms': { now: c => { const own = new Set(c.my.map(d => d.v)); const ok = c.riv.filter(d => !own.has(d.v)); return ok.length && `Gorilla Arms can also take: ${ok.map(d => `d${d.d} (${d.v})`).join(', ')}`; } },
  'adrenaline-converter': { now: c => c.riv.length - c.my.length >= 2 && 'Adrenaline Converter: its Unit has Adrenaline now' },
  'bonnie-and-clyde': { now: c => c.riv.length - c.my.length >= 2 && 'Bonnie and Clyde may defeat 2 now' },
  'we-gotta-live-together': { now: c => c.riv.length - c.my.length >= 2 && 'We Gotta Live Together costs 3 €$ now' },
  'nadia-fighting-through-grief': { now: c => c.riv.length > c.my.length && 'Nadia can attack their Gig area the turn she’s played' },
  'dexter-deshawn-one-last-chance': { now: c => Math.abs(c.credMe - c.credRiv) >= 10 && 'Dexter: if defeated, draw 2 (Street Cred 10+ apart)' },
  // Street Cred
  'mt0d12-flathead': { now: c => c.credMe < c.credRiv && 'Flathead can’t be blocked now (less Street Cred)' },
  'modded-muramasa': { now: c => c.credMe < c.credRiv && 'Modded Muramasa readies at the end of your turn (less Street Cred)' },
  'minotaur': { now: c => c.credMe > c.credRiv && 'Minotaur defeats a rival Unit with power 5 or less when played (more Street Cred)' },
  'royce-don-t-call-me-simon': { now: c => c.credMe > c.credRiv && 'Royce defeats power 3 or less when played (more Street Cred)' },
  'valentino-guerrera': { now: c => c.credMe > c.credRiv && 'Valentino Guerrera can attack ready Blockers (more Street Cred)' },
  'towerfall': { now: c => c.credMe < c.credRiv && 'Towerfall: choose both effects (less Street Cred)' },
  'gunpoint-diplomacy': { now: c => c.credMe < c.credRiv && 'Gunpoint Diplomacy: the Rival picks one effect for you (less Street Cred)' },
  'evelyn-parker-scheming-siren': { now: c => c.credMe > c.credRiv && 'Evelyn: after her attack draw, discard 1 (more Street Cred)' },
  'field-operator': { now: c => c.credMe % 2 === 0 && 'Field Operator draws 1 when played (Street Cred is even)' },
  'pacifica-netrunner': { now: c => c.credMe % 2 === 0 && 'Pacifica Netrunner: a rival Unit can’t ready (Street Cred is even)' },
  'memory-relapse': { now: c => c.credMe % 2 === 0 && 'Memory Relapse draws 1 (Street Cred is even)' },
  // after a steal or a change
  '6th-street-recruits': { on: (ev, c) => ev.k === 'steal' && ev.by === c.p && ev.d === 6 && '6th Street Recruits: a d6 was stolen — increase a Gig by up to 6' },
  'wraith-marauders': { on: (ev, c) => ev.k === 'steal' && ev.by === c.p && `Wraith Marauders: if it stole it — ready a Unit with power ${ev.v}` },
  'maelstrom-goons': { on: (ev, c) => ev.k === 'steal' && ev.by === c.p && 'Maelstrom Goons: if it stole it while equipped — a Rival discards 1' },
  'rogue-amendiares-queen-of-the-afterlife': { on: (ev, c) => ev.k === 'steal' && ev.by === c.p && `Rogue: if another Unit with power over ${ev.v} stole it — ready 2 Eddies (first time this turn)` },
  'delamain-cab': { on: (ev, c) => ev.k === 'steal' && ev.by === c.p && 'Delamain Cab: if it stole — ready 1 Eddie at the end of your turn' },
  'alt-cunningham-mother-of-daemons': { on: (ev, c) => ev.k === 'steal' && ev.from === c.p && `Alt: you could discard a card with cost ${ev.v} to stop that steal — then tap ↶ Undo` },
  'meredith-stout-stone-cold-corpo': { on: (ev, c) => ((ev.k === 'set' && ev.p === c.p) || ev.k === 'swap') && ev.by !== c.p && 'Meredith: if a Rival changed your Gig — add a card from your trash to your hand' },
};

/** Numbers the rules use, for player p. */
export function context(g, p, name) {
  const my = g.gigs[p], riv = g.gigs[1 - p];
  const cnt = {}; for (const d of my) cnt[d.v] = (cnt[d.v] || 0) + 1;
  const sum = a => a.reduce((x, d) => x + d.v, 0);
  return {
    p, my, riv, rivName: name(g, 1 - p),
    n8: my.filter(d => d.v >= 8).length,
    pairs: Object.values(cnt).reduce((a, n) => a + Math.floor(n / 2), 0),
    evens: my.filter(d => d.v % 2 === 0).length, odds: my.filter(d => d.v % 2).length,
    mins: my.filter(d => d.v === 1).length, maxes: my.filter(d => d.v === d.d),
    distinct: Object.keys(cnt).length, d20: my.find(d => d.d === 20)?.v,
    credMe: sum(my), credRiv: sum(riv), vals: [...new Set(my.map(d => d.v))].sort((a, b) => a - b),
  };
}

/** { now: [lines], on: [lines] } for player p, from their deck, their face-up Legends and the last thing that happened. */
export function remindersFor(g, p, deck, name) {
  if (!deck) return { now: [], on: [] };
  const up = new Set(g.players[p].up || []);
  const legends = new Set(deck.legends || []);
  const ids = [...legends, ...Object.keys(deck.main || {}).filter(id => deck.main[id] > 0)];
  const c = context(g, p, name);
  const now = [], on = [];
  const active = (id, r) => (legends.has(id) ? (r.legend === 'down' ? !up.has(id) : up.has(id)) : !r.legend);
  for (const id of ids) {
    const r = RULES[id];
    if (!r || !active(id, r)) continue;
    const a = r.now && r.now(c);
    if (a) now.push(a);
    for (const ev of g.ev || []) { const b = r.on && r.on(ev, c); if (b) on.push(b); }
  }
  const costCards = ids.filter(id => sameCost.includes(id));
  if (costCards.length && c.vals.length) now.push(`Cost = a Gig value (${costCards.length} ${costCards.length === 1 ? 'card' : 'cards'} in your deck): your values are ${c.vals.join(', ')}`);
  return { now, on };
}
