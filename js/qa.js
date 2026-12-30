// "Good to know": short answers to what people really ask in the middle of a game (30 Dec 2026; the user: "simple
// wording needs better explanation and more. Cause it gives me nothing when I actually need it"). His saved questions
// were about what the short text leaves out: lands too? on the table or also in hand? highest or really max? what
// happens to it when the creature dies? can I still do it now? does it count again?
// Three sources, in this order: answers written by hand for one card (explain/<game>-more.json), the official
// rulings for the card (Cyberpunk FAQ), and answers that follow from the words on the card (below; they work for new
// cards too). Every answer starts with the answer itself. Checked against the Comprehensive Rules of both games.
import { partsFor } from './parts.js';
const files = {};
export async function loadMore(game) {
  return files[game] ??= fetch(`explain/${game}-more.json`, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
}
let faqP;
/** Official Cyberpunk rulings per card name (lower case). */
export function loadFaq() {
  return faqP ??= fetch('data/rules/cyberpunk.json').then(r => (r.ok ? r.json() : null)).then(d => {
    const m = new Map();
    for (const p of d?.passages || []) {
      if (p.kind !== 'faq') continue;
      const x = String(p.text).replace(/\s+/g, ' ').match(/^(?:(.+?): )?Q: (.+?) A: (.+)$/); if (!x || !x[1]) continue;
      const k = key(x[1]); m.set(k, [...(m.get(k) || []), [tidy(x[2]), tidy(x[3])]]);
    }
    return m;
  }).catch(() => new Map());
}
const key = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
const SYM = { play: 'Play', attack: 'Attack', call: 'Call', defeated: 'Defeated', defeat: 'Defeated', blocker: 'Blocker', quick: 'Quick', adrenaline: 'Adrenaline', 'go solo': 'Go Solo', 'spend icon:': 'Spend', 'spend icon': 'Spend', spend: 'Spend', 'spend icon :': 'Spend' };
const tidy = s => s.replace(/\[([^\]]+)\]/g, (m, w) => (SYM[w.trim().toLowerCase()] ? `{${SYM[w.trim().toLowerCase()]}}` : w)).replace(/^(Yes|No)\. ?- /, '$1. ').replace(/^(Yes|No)$/, '$1.').trim();
// rulings that say nothing you need at the table
const DULL = /does not change its cost value|gain the Gear's tags|counted as part of the deck|count toward your deck count|considered part of the deck/i;

const strip = t => String(t || '').replace(/\([^)]*\)/g, ' ').replace(/\[Fl[^\]]*\][^\n]*/g, ' ');
const has = (t, re) => re.test(t);

// ───────────────────────── Cyberpunk ─────────────────────────
const CP = [
  // what gets turned
  [(c, t) => has(t, /\{Spend\}/) && c.t === 'Gear', (c, t) => ['What do I turn for {Spend}?', `The Unit or Legend that wears it, not the Gear. It has to be ready (upright), so not after it already attacked, and a Unit can’t do it the turn it’s played.${pay(t)}`]],
  [(c, t) => has(t, /\{Spend\}/) && c.t === 'Legend', (c, t) => ['What do I turn for {Spend}?', `This Legend itself. It must be face-up and ready (upright). It works from your Legends area, you don’t have to play it onto the table, and you can use it the same turn you Call it.${pay(t)}`]],
  [(c, t) => has(t, /\{Spend\}/) && c.t === 'Unit', (c, t) => ['What do I turn for {Spend}?', `This Unit itself. It must be ready (upright), so it’s either this or attacking, unless something readies it again. Not the turn it’s played.${pay(t)}`]],
  // when
  [(c, t) => has(t, /\{Quick\}/), () => ['Can I use {Quick} in my rival’s turn?', 'Yes, right after they declare an attack, before the fight or the steal. In your own turn it works any time you could play a card. You can’t use it as an answer to another card being played.']],
  [(c, t) => c.t === 'Program' && !has(t, /\{Quick\}/), () => ['Can I play it in my rival’s turn?', 'No, only in your own turn, because it has no {Quick}. In your turn any time: before, between or after your attacks.']],
  [(c, t) => has(t, /\{Attack\}/), () => ['When does the {Attack} part happen?', 'As soon as you declare the attack, before your rival can react and before the fight or steal. So power you get from it already counts in this attack. It happens again every time it attacks.']],
  [(c, t) => c.t === 'Unit' && has(t, /\{Play\}/) && !has(t, /\{Play\}[^\n]*you may/i), () => ['Do I have to do the {Play} part?', 'Yes, if it’s possible. If there’s nothing to choose, you can still play the card, that part just does nothing. It also happens when you play the card for free.']],
  [(c, t) => has(t, /\{Play\}[^\n]*you may/i), () => ['Do I have to do the {Play} part?', 'No, it says “you may”. It also works when you play the card for free.']],
  [(c, t) => c.t === 'Legend' && has(t, /\{Call\}/), () => ['When does {Call} happen?', 'Once, at the moment you flip this Legend face-up by Calling it (1 €$, one Call per turn; also when your rival attacks you). Not again later, and not when you play it onto the table.']],
  [(c, t) => c.t === 'Unit' && has(t, /\{Defeated\}/), () => ['When does {Defeated} happen?', 'Each time it’s defeated: it loses a fight, or a card defeats it, also in your rival’s turn. Not when it goes back to a hand or under the deck.']],
  // keywords
  [(c, t) => has(t, /(^|\n)\s*(\{[A-Za-z ]+\} )*\{Blocker\}/), c => [`Which attacks can ${c.t === 'Gear' ? 'the Unit' : 'it'} block?`, 'All of them: attacks on your Units and on your Gigs. It has to be ready (upright). You turn it, and it fights the attacker itself. It works from the turn it’s played.']],
  [(c, t) => has(t, /(^|\n)\s*\{Adrenaline\}/), () => ['What can it do the turn it’s played?', 'Attack, on Gigs or on spent Units, like any other Unit. Only {Spend} effects have to wait until your next turn.']],
  [(c, t) => has(t, /[^\n]\s\{Adrenaline\}/), () => ['What does {Adrenaline} allow?', 'That Unit can attack the turn it’s played, Gigs or spent Units. It can’t use {Spend} effects that turn.']],
  [(c, t) => c.t === 'Legend' && has(t, /(^|\n)\s*\{Go Solo\}/), () => ['Can I use {Go Solo} the turn I Call it?', 'Yes, and also if the Legend is spent. You pay its cost, it comes onto the table ready and can attack right away.']],
  [(c, t) => c.t === 'Legend' && has(t, /(^|\n)\s*\{Go Solo\}/), () => ['What if it’s defeated after {Go Solo}?', 'It’s out of the game for good. Its Gear goes to your trash.']],
  // which card / where
  [(c, t) => has(t, /\b(a|another|other|each|up to \d) (equipped )?friendly (equipped |unequipped |[A-Z]{3,} )*Units?\b|friendly [A-Z]{3,} Units?\b/), (c, t) => ['On the table, or also in my hand?', `Only on the table. Cards in your hand don’t count. A Legend you played onto the table counts as a Unit, one in the Legends area doesn’t.${c.t === 'Unit' && !has(t, /\b(another|other) friendly/i) && has(t, /\ba friendly Unit/) ? ' It may be this Unit itself.' : ''}`]],
  [(c, t) => has(t, /defeat a rival Unit|defeat a Unit|Bottom-deck a rival Unit|defeat 2 instead/i) && !has(t, /defeat a spent/i), () => ['Only spent Units, or any?', 'Any that fits, ready or spent, because this isn’t an attack. Blockers can’t stop it. Legends that are still in the Legends area can’t be chosen. Its Gear goes with it.']],
  [(c, t) => has(t, /spent rival Unit|a spent Unit/), () => ['What is a spent Unit?', 'One that’s turned sideways: it attacked, blocked or used a {Spend} effect, or a card turned it. It counts no matter how long it’s been sideways.']],
  [(c, t) => has(t, /with (less |lower )?power (\d|equal|of|than)|with power|less power than/), () => ['Printed power, or power right now?', 'Power right now: the printed number plus Gear and everything that raises or lowers it at this moment.']],
  [(c, t) => has(t, /with cost|card’s cost|card's cost|Gear's cost|its cost equals/), () => ['Which cost counts?', 'The number printed on the card. What you really paid, discounts or “for free”, makes no difference.']],
  // Gigs
  [(c, t) => has(t, /(Increase|decrease|adjust|set) a Gig\b/i), () => ['Whose Gig can I change?', 'Any Gig on the table, yours or your rival’s. Dice that are still waiting in the fixer area don’t count.']],
  [(c, t) => has(t, /(Increase|decrease|adjust)[^.\n]*by up to (\d)/i), (c, t) => { const n = +t.match(/(?:Increase|decrease|adjust)[^.\n]*by up to (\d)/i)[1]; return ['Do I have to use the full number?', `No. “Up to ${n}” means anything from 0 to ${n}. A die also stops at its own limits: a d6 never goes above 6 or below 1.`]; }],
  [(c, t) => has(t, /\bmax Gig|min or max/), () => ['Is a max Gig just my highest one?', 'No. It must show the highest number that die has: a d4 on 4, a d6 on 6. A d20 on 15 is high, but not max.']],
  [(c, t) => has(t, /\bmin Gig|min or max/), () => ['What is a min Gig?', 'A Gig that shows 1, on any die. Your lowest Gig isn’t enough if it shows a 2.']],
  [(c, t) => has(t, /value-pair/), () => ['What is a value-pair?', 'Two Gigs on the same side with the same number, the kind of die doesn’t matter (a d4 on 3 and a d20 on 3). Three the same is still one pair, four are two pairs.']],
  [(c, t) => has(t, /8\+ value/), () => ['Which dice can have 8+?', 'Only d8, d10, d12 and d20. A d4 or d6 can never get there. It’s about one single die, not your Gigs added up.']],
  [(c, t) => has(t, /(more|less) ☆/), () => ['What if we have the same Street Cred?', 'Then it doesn’t work: it has to be really more (or less). Street Cred is all the numbers on your Gigs added up, checked at the moment this happens.']],
  [(c, t) => has(t, /☆ \(Street Cred\) is an even/), () => ['What is my Street Cred?', 'All the numbers on your Gigs added up. With no Gigs at all you have none, and that doesn’t count as even.']],
  [(c, t) => has(t, /value of a friendly Gig|friendly Gig values?|equals the value/), () => ['Do I pick one Gig, or add them up?', 'It’s about one Gig: any single one of yours that shows exactly that number.']],
  [(c, t) => has(t, /steals? (1 or more Gigs?|a Gig|a d6|an extra)/) && c.t !== 'Program', () => ['How many Gigs does a Unit steal?', 'Power 1 to 9 steals one, 10 to 19 two, 20 to 29 three. Power 0 steals nothing. You choose which ones.']],
  // Gear
  [c => c.t === 'Gear', () => ['What happens to it when the Unit is defeated?', 'It goes to your trash together with the Unit. If the Unit goes back to your hand or under your deck, the Gear goes along.']],
  [c => c.t === 'Gear', () => ['Can I put it on a Legend, or move it later?', 'On a Legend yes, if it’s face-up, also in the Legends area. Moving it later no, unless a card says so. A Unit can wear as many Gears as you like.']],
  [(c, t) => has(t, /(is|are) spent( each turn)?,/), () => ['What counts as being spent?', 'Every time it’s turned sideways: it attacks, blocks, uses a {Spend} effect, or the Legend pays 1 €$ for something.']],
  // the rest
  [(c, t) => has(t, /wins? a fight/), () => ['What if both have the same power?', 'Then nobody wins, both lose and both are defeated. Winning counts in every fight, also when it’s attacked or blocks.']],
  [(c, t) => has(t, /Rival discards/), () => ['Who chooses the card they discard?', 'They do. If their hand is empty, nothing happens.']],
  [(c, t) => has(t, /first time[^.]*each turn/i), () => ['Once per round, or in both turns?', 'Once in every turn: once in yours and once in your rival’s. If the first time already happened before this card was there, the next one doesn’t count.']],
  [(c, t) => has(t, /[Tt]rash \d\. (Then, )?[Aa]dd [^.]*from among/), () => ['Any card from my trash?', 'No, only one of the cards you trashed just now. If there’s one that fits, you have to take it.']],
  [(c, t) => has(t, /Search the top[^.]*\. Reveal/), () => ['Do I have to take one?', 'No. You may take nothing, and you don’t have to show your rival what you saw.']],
  [(c, t) => has(t, /(play|Play)[^.\n]*for free/) && !has(t, /Call a Legend for free/), () => ['Do its effects still work when it’s free?', 'Yes. Playing it for free is still playing it, so {Play} effects happen. A Unit still can’t attack this turn unless a card says so.']],
  [(c, t) => has(t, /Call a Legend for free/), () => ['Is that an extra Call?', 'No. You can Call only one Legend per turn in total, free or paid. If you already Called this turn, this part does nothing.']],
  [(c, t) => has(t, /ready (this|that|it\b|another|up to|a friendly)/i) && !has(t, /At the end of your turn[^.]*ready|ready (Eddie|\d Eddie|up to 2 MERC Legends)/), () => ['Can a Unit that’s readied attack again?', 'Yes, still in the same turn, unless it only came onto the table this turn.']],
  [(c, t) => has(t, /At the end of your turn[^.\n]*\bready (this|that|up to|them|a friendly)/), () => ['What’s the use at the end of my turn?', 'Ready Units can’t be attacked and can block, so they’re safe and useful during your rival’s turn.']],
  [(c, t) => has(t, /Spend (a|all) rival Unit/), () => ['What does it do for me?', 'A spent Unit can’t attack or block, and your Units may attack it. At the start of your rival’s turn it’s upright again, unless the card says otherwise.']],
  [(c, t) => has(t, /ready \d Edd/), () => ['What’s a ready Eddie good for after my turn?', 'You can pay with it in your rival’s turn, for a {Quick} card or to Call a Legend when they attack.']],
  [(c, t) => has(t, /more Gigs|Gigs more/), () => ['More dice, or higher numbers?', 'More dice. What the dice show doesn’t matter here.']],
  [(c, t) => has(t, /\[CHROME (\d)\]/), (c, t) => { const n = t.match(/\[CHROME (\d)\]/)[1]; return [`What does Chrome ${n} mean?`, `This part only works while the Unit or Legend wears ${n} or more Gears.${c.t === 'Gear' ? ' This Gear counts too.' : ''}`]; }],
  [(c, t) => has(t, /\[BREACH\]/), () => ['How does Breach work?', 'You spend the Unit and steal a rival Gig that shows exactly the Unit’s power. It isn’t an attack, so your rival can’t block it or react to it. Not the turn it’s played.']],
  [(c, t) => has(t, /for -\d €\$/), () => ['How cheap can it get?', 'Never below 1 €$. You count at the moment you play it.']],
];
const pay = t => { const m = t.match(/(\d) €\$,?\s*\{Spend\}/); return m ? ` On top of that you pay ${m[1]} €$ with Eddies or other Legends.` : ''; };

// ───────────────────────── Magic ─────────────────────────
const KEY = {
  Flying: 'Only creatures with flying or reach can block it. Your 2/2 flyer attacks, their big 8/8 without flying just has to watch.',
  Reach: 'It can block flyers, but it doesn’t fly itself, so anybody can block it.',
  Trample: 'Your 6/6 is blocked by a 2/2: 2 damage is enough for the blocker, the other 4 go to the player.',
  'First strike': 'Your 3/3 with first strike fights a normal 3/3. Yours hits first, the other one is dead before it can hit back, yours has no scratch. If the other one survives the first hit, it does hit back.',
  'Double strike': 'It hits twice: first together with the first strikers, then again with everybody else. A 3/3 that isn’t blocked does 6 damage.',
  Deathtouch: 'Any damage from it kills a creature. Your 1/1 blocks a 9/9: both die. It does nothing special to players, and indestructible creatures survive it.',
  Lifelink: 'Damage it does also gives you that much life. A 4/4 hits: they lose 4, you gain 4. It works when blocking too.',
  Vigilance: 'It attacks without tapping, so it can still block in your opponent’s turn.',
  Haste: 'It can attack and use {T} the turn it comes in. Other creatures have to wait until your next turn.',
  Menace: 'One creature alone can’t block it, it takes two or more together.',
  Indestructible: 'A 5/5 hits your indestructible 2/2: 5 damage, but it stays. Damage and “destroy” can’t kill it. What does work: exile, sacrifice, back to hand, or −X/−X that brings its toughness to 0.',
  Hexproof: 'Your opponents can’t choose it as a target. You can. Effects without a target (“destroy all creatures”) still hit it.',
  Ward: 'If an opponent targets it, they have to pay the ward cost as well, or their spell is countered. Your own spells don’t pay.',
  Flash: 'You can cast it any time you could cast an instant: in your opponent’s turn, even after they attack, so it can block by surprise.',
  Defender: 'It can block, but it can’t attack.',
  Shroud: 'Nobody can choose it as a target, not even you. So you can’t put another Equipment on it while it has shroud.',
  Prowess: 'Every time you cast a spell that isn’t a creature, it gets +1/+1 until end of turn.',
};
const keyLine = (t, k) => new RegExp(`(^|\\n|, |; |— )${k}\\b(?=$|\\n|,|;| \\(|—| \\{|\\.)`, 'im').test(t);
const kwGiven = (t, k) => new RegExp(`(gains?|has|have|with|and) ([a-z ]+, )*(\\w+ )?${k}\\b`, 'i').test(t);
const CTR = /\b(\w+) counters?\b/gi, KNOWN = new Set(['1', '+1/+1', 'loyalty', 'poison', 'a', 'the', 'of', 'that', 'more', 'those', 'these', 'any', 'no', 'its', 'each', 'all', 'and', 'or', 'with', 'have', 'has', 'many', 'x', 'two', 'three', 'four', 'five', 'one', 'energy', 'experience', 'rad', 'number', 'another', 'additional', 'extra', 'get', 'gets', 'remove', 'put', 'kind', 'time', 'lore', 'stun', 'shield', 'finality', 'flying', 'indestructible', 'trample', 'deathtouch', 'lifelink', 'vigilance', 'haste', 'reach', 'menace', 'hexproof', 'spell', 'spells', 'can', 'they', 'you', 'it', 'was', 'were', 'your', 'or', 'on', 'if', 'to', 'strike', 'instead', 'long', 'fewer', 'less', 'had', 'without', 'has', 'other', 'same']);
const is = (c, w) => String(c.tl || c.t || '').includes(w);
const perm = c => /Creature|Artifact|Enchantment|Planeswalker|Battle/.test(c.tl || '');
const MT = [
  [(c, t) => is(c, 'Equipment'), () => ['What happens to it when the creature dies?', 'It stays on the table, just on nobody. Pay the equip cost again to give it to another creature. That’s the same when your commander goes back to the command zone.']],
  [(c, t) => is(c, 'Equipment') && has(t, /equip/i), () => ['When can I equip or move it?', 'In your own main phase, as often as you can pay, only onto your own creatures. So not during an attack.']],
  [(c, t) => is(c, 'Aura'), () => ['What happens to it when the creature dies?', 'It goes to the graveyard too. (Equipment would stay, an Aura doesn’t.)']],
  // counters with their own name (he asked about the necrodermis counter)
  [(c, t) => ctrOf(t).length > 0, (c, t) => { const k = ctrOf(t)[0]; return [`What does ${/^[aeio]/.test(k) ? 'an' : 'a'} ${k} counter do?`, `Nothing by itself. It’s only a marker, so you can see how many there are or which card is meant. Only what this card says about it matters.`]; }],
  // cast / play / from where
  [(c, t) => has(t, /you may cast [^.]*\b(spells?|cards?)\b[^.]*from (the top of your library|your graveyard|exile|among)/i) && !has(t, /you may play [^.]*from|play (it|that card|them)\b/i), () => ['Lands too?', 'No. Lands are never “cast”, you “play” them. A card has to say “play” if lands are meant.']],
  [(c, t) => has(t, /you may play [^.]*from|you may play (it|that card|those cards|lands?)/i), () => ['Lands too?', 'Yes, “play” means spells and lands. But it still counts as your one land for the turn.']],
  [(c, t) => has(t, /you may cast [^.]*from (the top of your library|your graveyard)/i) && !has(t, /without paying/i), () => ['Do I still pay for it?', 'Yes, the normal cost, and only when you could normally cast it.']],
  [(c, t) => has(t, /without paying its mana cost|without paying their mana cost/i), () => ['Is it completely free?', 'The mana is. Other costs, like sacrificing something, you still pay. If the cost has an X, X is 0.']],
  // words with a longer rule behind them
  [(c, t) => is(c, 'Saga'), () => ['When do the chapters happen?', 'I as soon as it comes in, II in your next turn after you draw, III the turn after that. After the last chapter it goes to the graveyard.']],
  [(c, t) => has(t, /\bcascade\b/i), () => ['How does cascade work?', 'When you cast the spell, you turn over cards from your library until you find a cheaper one that isn’t a land. You may cast that one for free. The others go under your library.']],
  [(c, t) => has(t, /\bmills? (\w+ )?(cards?|two|three|four|five|X)/i), () => ['What is milling?', 'Putting that many cards from the top of the library straight into the graveyard. Nobody draws them.']],
  [(c, t) => has(t, /\bCrew \d/), (c, t) => { const n = t.match(/Crew (\d+)/)[1]; return ['How does it become a creature?', `Tap creatures of yours with ${n} or more power together. It’s a creature until end of turn and can attack or block. Creatures that only just came in may crew too.`]; }],
  [(c, t) => has(t, /\bCrew \d/) && !keyLine(t, 'Haste'), () => ['Can it attack the turn I play it?', 'No, like a creature it has to wait until your next turn. It can block right away if you crew it.']],
  [(c, t) => has(t, /(^|\n)(.* — )?Unearth/), () => ['How does unearth work?', 'In your main phase you pay the cost and it comes back from your graveyard, only once. It can attack right away, and at the end of the turn it’s exiled.']],
  [(c, t) => has(t, /(^|\n)Flashback/), () => ['How does flashback work?', 'You can cast it one more time from your graveyard, for the flashback cost. Then it’s exiled.']],
  [(c, t) => has(t, /\bfights?\b/i), () => ['What does “fight” mean?', 'Both creatures hit each other once with their power, outside of combat. Nobody can block it. First strike doesn’t help.']],
  [(c, t) => has(t, /\bscry \d/i), () => ['What does scry do?', 'You look at that many cards on top of your library. Each one you put back on top or on the bottom.']],
  [(c, t) => has(t, /\bsurveil/i), () => ['What does surveil do?', 'You look at that many cards on top of your library. Each one you leave on top or put into your graveyard.']],
  // lands
  [(c, t) => is(c, 'Land') && has(t, /enters tapped unless/i), () => ['When can I use it right away?', 'Only if what stands after “unless” is true at the moment you play it. If not, it comes in tapped and you can use it from your next turn.']],
  [(c, t) => is(c, 'Land') && has(t, /Add \{[WUBRGC]\} or \{|Add \{[WUBRGC]\}, \{|one mana of any|one mana of the chosen/i), () => ['One mana or two?', 'One. You choose the colour every time you tap it, it doesn’t have to be the same as last time.']],
  [(c, t) => is(c, 'Land') && has(t, /deals? 1 damage to you/i) && has(t, /Add \{C\}/), () => ['Does it always hurt me?', 'No, only when you take a coloured mana. The colourless one is free.']],
  [(c, t) => is(c, 'Land') && has(t, /\{[WUBRG]\/[WUBRG]\}, \{T\}/), () => ['How does the second ability work?', 'You pay one mana of one of the two colours and tap it, and get two mana back in any mix of the two. So it’s good for changing colours, but you need another land first.']],
  // timing
  [c => is(c, 'Instant'), () => ['When can I cast it?', 'Any time: in your turn, in your opponent’s turn, during an attack, or as an answer to a spell they’re casting.']],
  [(c, t) => is(c, 'Sorcery'), () => ['Can I cast it in my opponent’s turn?', 'No, only in your own main phase, before or after attacking, when nothing else is happening.']],
  [(c, t) => is(c, 'Creature') && has(t, /\{T\}[,:]/) && !keyLine(t, 'Haste'), () => ['Can I use {T} the turn it comes in?', 'No. A creature has to wait until your next turn, for {T} as for attacking, unless it has haste. After that also in your opponent’s turn.']],
  [(c, t) => !is(c, 'Creature') && is(c, 'Artifact') && has(t, /\{T\}[,:]/) && !has(t, /enters tapped/), () => ['Can I use {T} the turn it comes in?', 'Yes, right away. Only creatures have to wait.']],
  [(c, t) => has(t, /enters tapped/i) && !has(t, /unless/i), () => ['Can I use it right away?', 'No, it comes in tapped. It untaps at the start of your next turn.']],
  // which card
  [(c, t) => has(t, /target creature(?! (you|an opponent|your|card|token|spell))/i) && !has(t, /another target creature/i), () => ['Whose creature?', 'Any creature on the table, yours or theirs. Not cards in a hand or graveyard.']],
  [(c, t) => has(t, /another target creature|other target/i), () => ['Can it choose itself?', 'No, “another” means a different one.']],
  [(c, t) => has(t, /(destroy|exile) all|each creature|all creatures/i) && !has(t, /(creature|creatures) (you control|your opponents control|an opponent)/i), () => ['Mine too?', 'Yes, everybody’s, yours included.']],
  [(c, t) => has(t, /\bartifacts? (you control|spells?|enters|creatures?|cards?|or)\b/i), () => ['What counts as an artifact?', 'Everything with “Artifact” in its type line: artifact creatures, Equipment, Vehicles, artifact lands and tokens like Treasure.']],
  [(c, t) => has(t, /you may (sacrifice|pay|tap|discard|draw|search|return|exile|put|have)/i), () => ['Do I have to?', 'No, it says “you may”. You decide each time it happens.']],
  // things that happen
  [(c, t) => has(t, /\bdies\b|\bdie\b/i), () => ['What counts as dying?', 'Going from the table to the graveyard: killed by damage, destroyed or sacrificed. Tokens count, and your commander too, even if you then move it to the command zone. Exile or back to hand doesn’t, and neither do cards you discard or mill.']],
  [(c, t) => has(t, /for each (Swamp|Island|Forest|Mountain|Plains)|number of (Swamps|Islands|Forests|Mountains|Plains)/), (c, t) => { const w = t.match(/for each (\w+)|number of (Swamps|Islands|Forests|Mountains|Plains)/), k = (w[1] || w[2]).replace(/^(Swamp|Island|Forest|Mountain)s$/, '$1'); return ['Do all my lands count?', `No, only lands with “${k}” in their type line. That can also be a land with another name.`]; }],
  [(c, t) => has(t, /combat damage to a player, (draw|create|put|you gain)[^.]*that (many|much)/i), () => ['How many is “that many”?', 'As much as the damage that reached the player. What a blocker takes doesn’t count, power that’s added before does.']],
  [c => is(c, 'Background'), () => ['Where do I put it?', 'On the table next to your other cards, not on the commander. If your commander leaves, it stays.']],
  [(c, t) => has(t, /\bwhen(ever)? [^.\n]*enters\b/i) && !has(t, /cast (it|this)/i), () => ['Does it work if I didn’t cast it?', 'Yes. It’s enough that it comes onto the table, no matter how, also from the graveyard.']],
  [(c, t) => has(t, /when(ever)? you cast/i), () => ['Does it work if the spell is countered?', 'Yes, it happens as soon as you cast it. Putting a card onto the table without casting it doesn’t count.']],
  [(c, t) => has(t, /combat damage to (a player|an opponent|one or more)/i), () => ['Does it work when it’s blocked?', 'No, damage has to reach the player. With trample, the part that gets through is enough.']],
  [(c, t) => has(t, /whenever [^.\n]*\battacks?\b/i), () => ['Does the attack count if it’s blocked?', 'Yes. It happens the moment it’s sent to attack, before anybody blocks.']],
  [(c, t) => has(t, /\+1\/\+1 counters?/), () => ['How long do +1/+1 counters stay?', 'As long as the creature stays on the table, not only this turn. When it leaves, they’re gone.']],
  [(c, t) => has(t, /gets? [−-]\d+\/[−-]\d+|gets? [−-]X\/[−-]X|-1\/-1 counter/i), () => ['Does it kill indestructible creatures?', 'Yes, if the toughness goes to 0. That isn’t damage and isn’t “destroy”.']],
  [(c, t) => has(t, /gets? \+[\dX]+\/\+[\dX]+ until end of turn/i) && (is(c, 'Instant') || has(t, /flash/i)), () => ['When is the best moment?', 'After blocks. Your opponent has already decided, and now your creature wins the fight.']],
  [(c, t) => has(t, /create[^.]*\btokens?\b/i) && !has(t, /attacking|haste|Treasure|Clue|Food|Blood/i) && has(t, /creature token/i), () => ['Can the tokens attack right away?', 'No, like any creature from your next turn. They can block right away.']],
  [(c, t) => has(t, /Treasure token/i), () => ['What is a Treasure?', 'A token you tap and sacrifice for one mana of any colour, whenever you like. It’s gone after that.']],
  [(c, t) => has(t, /counter target/i), () => ['Can I counter something that’s already on the table?', 'No, only while it’s being cast, before it happens. Lands can’t be countered.']],
  [(c, t) => has(t, /(player|opponent)s? sacrifices?/i), () => ['Who chooses what is sacrificed?', 'The player who has to sacrifice. Indestructible and hexproof don’t help against it.']],
  [(c, t) => has(t, /sacrifice (a|an|another|this|two|three|X)\b[^.]*:/i), () => ['Can I still use it when it’s about to die anyway?', 'Yes, before that happens, for example after blocks or as an answer to their spell. Sacrificing is the price, so they can’t stop it.']],
  [(c, t) => has(t, /\bdestroy target/i), () => ['What can survive it?', 'Anything indestructible. And you can’t choose what an opponent has with hexproof; with ward you pay extra.']],
  [(c, t) => has(t, /return target [^.]*to its owner['’]s hand/i), () => ['What happens to what’s on it?', 'Equipment stays on the table, Auras go to the graveyard, counters are gone. A token disappears for good.']],
  [(c, t) => has(t, /at the beginning of your upkeep/i), () => ['When is my upkeep?', 'At the very start of your turn: after untapping, before you draw.']],
  [(c, t) => has(t, /at the beginning of (your|the|each) (next )?end step/i), () => ['When is the end step?', 'After you’re done with everything, right before the turn passes. Attacking and playing lands is over by then.']],
  [(c, t) => has(t, /at the beginning of combat/i), () => ['When does it happen?', 'Right before you choose who attacks. So what it gives already counts for this attack.']],
  [(c, t) => has(t, /can['’]t be blocked/i), () => ['Can I give it after blocks?', 'Too late by then. It has to have it before blockers are chosen.']],
];
function ctrOf(t) { const L = []; for (const m of strip(t).replace(/\+1\/\+1 counters?|-1\/-1 counters?|counter target/gi, ' ').matchAll(CTR)) { const w = m[1].toLowerCase(); if (!KNOWN.has(w) && /^[a-z]{3,}$/.test(w) && !L.includes(w)) L.push(w); } return L; }


// Rule words that no card explained in plain words until 30 Dec 2026. [name, what to look for, meaning]. Used under
// "Good to know" on every card that has the word, and in Rules → Words (js/learn.js adds them there).
export const MORE_WORDS = [
  ['Attach', /\battach(es|ed)?\b/i, 'Put the Equipment or Aura onto a creature. “Equip” does the same, but it’s the price you pay yourself, only in your own main phase. When a card says “attach”, the card does it and you don’t pay the equip cost.'],
  ['Mana value', /\bmana value\b/i, 'The whole price in the top right corner as one number: {2}{B}{B} is 4. What you really paid doesn’t matter. An {X} counts as 0 on the table, a land and most tokens have 0.'],
  ['Legendary', /\blegendary (creature|permanent|spell|artifact)|\bnonlegendary\b/i, 'It says “Legendary” in the type line. You can only have one with the same name on the table: with a second one you choose which stays, the other goes to the graveyard.'],
  ['Convoke', /\bconvoke\b/i, 'Your creatures help to pay: each untapped creature you tap pays for {1} or one mana of its colour. Creatures that just came in may help too.'],
  ['Kicker', /\bkick(er|ed)\b/i, 'An extra price you may pay while you cast it. Then you get the extra part. Without it the card just does the normal part.'],
  ['Ravenous', /\bravenous\b/i, 'It comes in with X +1/+1 counters, X is what you paid for it. If X is 5 or more, you also draw a card.'],
  ['Squad', /\bsquad\b/i, 'While you cast it you may pay this price as many times as you like. For each time you get one more of the creature as a token.'],
  ['Proliferate', /\bproliferate/i, 'Choose any permanents and players that already have a counter, and give each one more of a kind it has. Yours and your opponents’, as you like.'],
  ['Phase out', /\bphases? out\b/i, 'It’s treated as if it weren’t there until its owner’s next turn: nothing can hit it, and it can’t do anything. Its counters and Equipment stay on it and come back with it.'],
  ['Modified', /\bmodified\b/i, 'A creature that wears an Equipment, has any counter on it, or has an Aura of yours on it.'],
  ['Until your next turn', /\buntil your next turn\b/i, 'It also works during your opponent’s turn and stops when your next turn begins.'],
  ['Historic', /\bhistoric\b/i, 'Legendary cards, artifacts and Sagas.'],
  ['Goad', /\bgoad/i, 'You force that creature to attack. Until your next turn it has to attack every combat, and it has to attack somebody else than you, if there is somebody else.'],
  ['Monarch', /\bmonarch\b/i, 'One player is the monarch. At the end of their own turn they draw an extra card. If a creature hits the monarch, the player of that creature becomes the monarch.'],
  ['Protection', /\bprotection from\b/i, 'Four things from that colour or kind can’t happen to it: it can’t be blocked by them, can’t be targeted by them, takes no damage from them, and can’t wear their Auras or Equipment. “Destroy all creatures” still works on it.'],
  ['Storm', /(^|\n)storm *(\n|$)|\bha(ve|s) storm\b/i, 'When you cast it, you get one copy for every spell that was cast before it this turn, your opponents’ spells too. Three spells before it: three copies plus the spell itself.'],
  ['Copy a spell', /\bcop(y|ies) (it|that spell|target (instant|sorcery|spell))/i, 'You get the same spell one more time for free. You didn’t cast the copy, so things that say “when you cast” don’t see it. You may only choose new targets if the card says so.'],
  ['Token that’s a copy', /tokens? that('s| are|['’]re) (a )?cop(y|ies)/i, 'It’s the same as the printed card: name, power, abilities. Counters, Equipment and Auras on the original are not copied. What happens “when it enters” happens for the copy too.'],
  ['Investigate', /\binvestigates?\b/i, 'You get a Clue: a token you can sacrifice for {2} to draw a card, any time you like.'],
  ['Overload', /\boverload\b/i, 'You pay the overload price instead of the normal one. Then read “target” as “each”: it hits all of them. Because nothing is targeted, hexproof doesn’t help.'],
  ['Miracle', /\bmiracle\b/i, 'If it’s the first card you draw in a turn, you may show it right away and cast it for the cheap miracle price, even in your opponent’s turn. Once it’s in your hand you pay the normal price.'],
  ['Improvise', /\bimprovise\b/i, 'Your artifacts help to pay: every untapped artifact you tap pays for one of the grey mana, for example {1} of a {4}.'],
  ['Affinity', /\baffinity for\b/i, 'It costs {1} less for each of the named things you have. It can’t get cheaper than its coloured mana.'],
  ['Teamwork', /\bteamwork\b/i, 'An extra you may add while you cast it: tap creatures of yours that have at least that much power together. Then you get the extra part of the card. Creatures that just came in may help.'],
  ['Increment', /\bincrement\b/i, 'Every time you cast a spell, look at the mana you spent. Is it more than this creature’s power or more than its toughness, it gets a +1/+1 counter.'],
  ['Prepared', /\b(un)?prepared?\b/i, 'While a creature is prepared, you may cast a copy of the spell printed on it. You pay for that spell as normal. After that it isn’t prepared any more, until something prepares it again.'],
  ['Paradigm', /\bparadigm\b/i, 'After the first time the spell is exiled. From then on you may cast a copy of it for free at the start of your first main phase, every turn.'],
  ['Mayhem', /\bmayhem\b/i, 'If you discard this card, you may still cast it from your graveyard in the same turn, for the mayhem price. Next turn it’s too late.'],
  ['Rebound', /\brebound\b/i, 'Cast it from your hand and you get it twice: it’s exiled after the first time, and at the start of your next turn you may cast it again for free.'],
  ['Transform', /\btransforms?\b/i, 'Turn the card over to its other side. It’s still the same card on the table: counters, Equipment and damage stay on it, and it doesn’t come in again.'],
  ['Web-slinging', /\bweb-slinging\b/i, 'A cheaper way to cast it: pay the web-slinging price and take a tapped creature of yours back to your hand, for example one that attacked.'],
  ['Sneak', /\bsneak\b/i, 'During your attack, when an attacker isn’t blocked: pay the sneak price and take that attacker back to your hand. This one comes in tapped and attacking instead.'],
  ['Power-up', /\bpower-up\b/i, 'An ability you can use only one time with this card. Pay its price whenever you like. If the card leaves the table and comes back, you can use it again.'],
  ['Spree', /\bspree\b/i, 'Choose one or more of the lines with a +. You pay the normal price plus the price of each line you chose.'],
  ['Suspend', /\bsuspend\b/i, 'Pay the small price and put the card aside with counters. At the start of each of your turns you take one off. When the last one goes, you cast it for free. A creature can attack right away then.'],
  ['Devour', /\bdevour\b/i, 'When it comes in, you may sacrifice as many of your creatures as you want. For each one it gets that many +1/+1 counters. You may also sacrifice none.'],
  ['City’s blessing', /\bascend\b|city['’]s blessing/i, 'You get it as soon as you have ten or more permanents (lands and tokens count). Then you keep it for the whole game, even if you have fewer later.'],
  ['Delve', /\bdelve\b/i, 'Cards in your graveyard help to pay: every card you exile from there pays for one of the grey mana, for example {1} of a {6}.'],
  ['Demonstrate', /\bdemonstrate\b/i, 'When you cast it, you may copy it. But then you choose an opponent, and they get a copy too.'],
  ['Shadow', /\bshadow\b/i, 'It can only be blocked by creatures with shadow, so nearly never. But it can’t block normal creatures either.'],
  ['Evolve', /\bevolve\b/i, 'When another creature of yours comes in with more power or more toughness than this one, this one gets a +1/+1 counter.'],
  ['Multikicker', /\bmultikicker\b/i, 'While you cast it you may pay this extra as many times as you like. The more often, the stronger it is.'],
  ['Connive', /\bconnives?\b/i, 'Draw a card, then discard a card. If the one you discarded isn’t a land, the creature gets a +1/+1 counter.'],
  ['Split second', /\bsplit second\b/i, 'Nobody can answer it. While it’s being cast, no other spells or abilities, only making mana.'],
  ['Morph', /\bmorph\b/i, 'You may play it face-down for {3}: then it’s a 2/2 without a name. Any time later you pay the morph price and turn it face-up, also in the middle of a fight.'],
  ['Replicate', /\breplicate\b/i, 'While you cast it you may pay this price several times. For each time you get one copy more.'],
  ['Gravestorm', /\bgravestorm\b/i, 'You get one copy for every permanent that went from the table to a graveyard this turn, no matter whose.'],
  ['Skulk', /\bskulk\b/i, 'Creatures with more power than this one can’t block it. So it’s good when it’s small.'],
  ['Populate', /\bpopulate\b/i, 'Choose a creature token you have and make one more of it.'],
  ['Amass', /\bamass\b/i, 'Put that many +1/+1 counters on your Army token. If you don’t have an Army yet, you get a 0/0 one first.'],
  ['Encore', /\bencore\b/i, 'From your graveyard, one last time: you get one copy for each opponent, they all attack this turn and are gone at the end.'],
  ['Bestow', /\bbestow\b/i, 'You may play it as a creature, or for the bestow price as an Aura on a creature. When that creature is gone, it stays on the table as a creature itself.'],
  ['Backup', /\bbackup\b/i, 'When it comes in, put the +1/+1 counter on a creature. If you choose another creature than this one, that creature also gets this one’s abilities for the turn.'],
  ['Echo', /(^|\n)echo \{/i, 'You pay for it twice: now, and again at the start of your next turn. If you don’t pay the second time, you sacrifice it.'],
  ['Cumulative upkeep', /\bcumulative upkeep\b/i, 'At the start of each of your turns it gets a counter, and you pay the price once for each counter. So it costs more every turn. If you don’t pay, you sacrifice it.'],
  ['Devoid', /\bdevoid\b/i, 'It counts as colourless, even though you pay coloured mana for it.'],
  ['Retrace', /\bretrace\b/i, 'You can cast it again from your graveyard, as often as you want: normal price, and you discard a land each time.'],
  ['Living weapon', /\bliving weapon\b/i, 'It comes with its own little 0/0 creature that already wears it. You can move it to another creature later, then the 0/0 dies.'],
  ['Battle cry', /\bbattle cry\b/i, 'When it attacks, all your other attackers get +1/+0 for the turn. Not itself.'],
  ['Extort', /\bextort\b/i, 'Every time you cast a spell you may pay one white or black mana. Then each opponent loses 1 life and you gain that much.'],
  ['Boast', /\bboast\b/i, 'You can use it only in a turn in which this creature attacked, and only once that turn.'],
  ['Discover', /\bdiscover \d/i, 'Turn over cards from your library until there’s one that isn’t a land and costs that much or less. Cast it for free or take it into your hand. The others go to the bottom.'],
  ['Melee', /(^|\n)melee *(\n|$)/i, 'When it attacks, it gets +1/+1 for every opponent you attacked this turn. With two opponents attacked, +2/+2.'],
  ['Madness', /\bmadness\b/i, 'If you have to discard this card, you may cast it right then for the madness price, even in your opponent’s turn.'],
  ['Bargain', /\bbargain(ed)?\b/i, 'While you cast it you may sacrifice an artifact, an enchantment or a token. Then you get the better version of the card.'],
  ['Casualty', /\bcasualty\b/i, 'While you cast the spell you may sacrifice a creature with at least that much power. Then you get a copy of the spell.'],
  ['Adapt', /\badapt \d/i, 'If it has no +1/+1 counters, it gets that many. If it already has some, nothing happens.'],
  ['Monstrosity', /\bmonstrosity\b|\bmonstrous\b/i, 'Works one time: it gets that many +1/+1 counters and is “monstrous” from then on. A second time does nothing.'],
  ['Exalted', /\bexalted\b/i, 'When you attack with only one creature, that creature gets +1/+1 for each exalted you have.'],
  ['Annihilator', /\bannihilator\b/i, 'When it attacks, the player you attack has to sacrifice that many of their permanents. They choose which ones, lands count too.'],
  ['Infect', /\binfect\b/i, 'Its damage to players is poison instead of life loss: 10 poison and you’ve lost. Its damage to creatures makes them smaller for good.'],
  ['Myriad', /\bmyriad\b/i, 'When it attacks, you get a copy of it attacking each of your other opponents too. The copies are gone after the fight. With only one opponent it does nothing.'],
  ['Decayed', /\bdecayed\b/i, 'It can’t block, and when it attacks you have to sacrifice it after that fight.'],
  ['Escape', /\bescape\b(?= ?—| cost| \{)/i, 'You may cast it from your graveyard: pay the escape price and exile that many other cards from your graveyard.'],
  ['Behold', /\bbehold\b/i, 'Show that you have one: either point to one you have on the table, or show one from your hand. You keep it.'],
  ['Landcycling', /land ?cycling|(plains|island|swamp|mountain|forest)cycling/i, 'If you don’t need the card: pay the price, discard it and take that land from your library into your hand. Any time you like.'],
  ['Stun counter', /\bstun counters?\b/i, 'The creature stays tapped longer: when it would untap, you take one stun counter off instead. So each counter costs one untap.'],
  ['Shield counter', /\bshield counters?\b/i, 'It protects one time: when it would take damage or be destroyed, you take the counter off instead.'],
  ['Finality counter', /\bfinality counters?\b/i, 'If it would die, it’s exiled instead. So you can’t bring it back a second time.'],
  ['Devotion', /\bdevotion to\b/i, 'Count the mana symbols of that colour in the top right corner of your cards on the table. A card that costs {2}{B}{B} counts as two for black.'],
  ['Domain', /\bdomain\b/i, 'Count how many different basic land types you have: Plains, Island, Swamp, Mountain, Forest. So 5 at most.'],
  ['Threshold', /\bthreshold\b/i, 'It works as soon as you have seven or more cards in your graveyard.'],
  ['Metalcraft', /\bmetalcraft\b/i, 'It works while you have three or more artifacts on the table.'],
  ['Imprint', /\bimprint\b/i, 'It takes another card along: you exile that card and this one remembers it. What it does then depends on that card.'],
  ['Magecraft', /\bmagecraft\b/i, 'It happens every time you cast an instant or a sorcery, and also every time you copy one.'],
  ['Constellation', /\bconstellation\b/i, 'It happens every time an enchantment comes in under your control, this one too if it’s one.'],
  ['Eminence', /\beminence\b/i, 'It already works while your commander is still in the command zone, before you ever cast it.'],
  ['Lieutenant', /\blieutenant\b/i, 'It only works while your own commander is on the table.'],
  ['Nontoken', /\bnontoken\b/i, 'Only real cards. Tokens don’t count.'],
  ['Exchange control', /\bexchange (control|life)/i, 'Both swap at the same time. If one of the two isn’t there any more, nothing is swapped.'],
  ['Gain control', /\bgains? control of/i, 'It moves to your side and you use it as yours, but it still belongs to the owner: when it dies it goes to their graveyard. A creature you take can’t attack this turn unless it gets haste.'],
  ['Double-faced modes', /^$/, ''],
].filter(x => x[2]);
/** The name of an ability, printed before a dash ("Flesh Flayer — Whenever …"). */
const REAL = /^(Landfall|Magecraft|Constellation|Eminence|Lieutenant|Metalcraft|Threshold|Imprint|Boast|Channel|Exhaust|Power-up|Escape|Ward|Equip|Level|Repartee|Infusion|Opus|Converge|Battalion|Strive|Enrage|Ferocious|Spell mastery|Grandeur|Vivid|Council['’]s dilemma|Domain|Delirium|Raid|Morbid|Hellbent|Heroic|Mayhem|Teamwork|Suspend|I|II|III|IV|V|VI|Choose .*|Flashback|Cycling|Companion|Will of .*|Forage|Survival)$/i;
const abName = t => { for (const l of t.split('\n')) { const m = l.trim().match(/^([A-Z][A-Za-z'’.\- ]{2,34}) — (?=[A-Z{])/); if (m && !REAL.test(m[1])) return m[1]; } return null; };

/** [[question, answer, 'official'?], …] for a card. `more` = loadMore(game), `faq` = loadFaq(). Best ones first. */
export function qaFor(game, c, text, { more, faq } = {}) {
  if (!c) return [];
  const t = strip(text), out = [], seen = new Set(), add = (q, a, o) => { const k = key(q); if (!seen.has(k)) { seen.add(k); out.push(o ? [q, a, o] : [q, a]); } };
  for (const [q, a] of more?.[c.id] || []) add(q, a);
  const rul = game === 'cyberpunk' && faq ? (faq.get(key(`${c.n} ${c.s || ''}`)) || faq.get(key(c.n)) || []).filter(([q]) => !DULL.test(q)) : [];
  if (game === 'cyberpunk') {
    for (const [ok, make] of CP) if (ok(c, t)) add(...make(c, t));
    for (const [q, a] of [...rul].sort((x, y) => (x[0].length > 150) - (y[0].length > 150))) add(q, a, 'official');
  } else {
    if (/^Basic Land/.test(c.tl || '')) return out;
    const keys = Object.keys(KEY).filter(k => keyLine(t, k)), given = Object.keys(KEY).filter(k => !keys.includes(k) && kwGiven(t, k));
    const paidAttach = is(c, 'Equipment') && t.match(/(?:^|\n)([^\n:]*\{[^\n:]*): Attach /), eq = t.match(/(?:^|\n)Equip (\{[^\n]*\})/);
    if (paidAttach && eq) add('Why are there two prices to put it on a creature?', `Both do exactly the same: they put it on a creature of yours. The difference is when. Equip ${eq[1]} only works in your own main phase. ${paidAttach[1]} works any time, for example after blockers are chosen or in your opponent’s turn. You pay one of the two, never both.`);
    const ps = partsFor('mtg', c, text).filter(r => r.paid && !r.mana && /You pay|graveyard|hand/.test(r.a) && !/^The \+/.test(r.k)), taps = ps.filter(r => r.tap).length;
    for (const [w, re, a] of MORE_WORDS) if (re.test(t) && !(w === 'Attach' && paidAttach) && !(w === 'Transform' && !/ \/\/ /.test(c.n))) add(w === 'Attach' ? 'What’s the difference between equip and attach?' : `What does “${w}” mean?`, a);
    const ch = t.match(/\bchoose (one or both|one or more|up to (?:one|two|three)|one|two|three)\b(?= —|\.? ?\n| that)/i)?.[1]?.toLowerCase();
    if (ch) add('How many of the lines do I get?', ch === 'one' ? 'One. You choose it when you cast or use it, not later. You can’t choose a line that has nothing to aim at.' : ch === 'one or both' ? 'One of them or both, you choose when you cast it.' : ch === 'one or more' ? 'As many as you like, at least one. You choose when you cast it.' : `${ch[0].toUpperCase() + ch.slice(1)}, and they have to be different ones unless the card says otherwise. You choose when you cast it.`);
    if (ps.length > 1) add('Can I use all of its abilities?', taps > 1 ? `Yes, but only one of those with {T} until it untaps, because each of them taps it.${taps < ps.length ? ' The others any time you can pay for them.' : ''}` : 'Yes, each one on its own, whenever you can pay for it. One doesn’t use up the other.');
    const L = MT.filter(([ok]) => ok(c, t)).map(([, make]) => make(c, t));
    L.slice(0, 3).forEach(x => add(...x)); for (const k of [...keys, ...given].slice(0, 4)) add(`${k}, for example?`, KEY[k]); L.slice(3).forEach(x => add(...x));
    const an = abName(t); if (an) add(`What does “${an}” mean?`, 'Nothing for the game. It’s only the name of the ability. What counts is the text after it.');
  }
  return out;
}
/** An example for a Magic keyword (Rules → Words). */
/** Official rulings of a Magic card, from Scryfall, only when asked for. */
export async function mtgRulings(name) {
  const c = await fetch('https://api.scryfall.com/cards/named?exact=' + encodeURIComponent(name.split(' // ')[0])).then(x => { if (!x.ok) throw 0; return x.json(); });
  const d = await fetch(c.rulings_uri).then(x => { if (!x.ok) throw 0; return x.json(); });
  return [...new Set((d.data || []).map(x => x.comment))];
}
export const keyExample = w => KEY[w] || null;
