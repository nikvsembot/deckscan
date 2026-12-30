// Rules tab content: how to play step by step, and what every word means, in plain words.
// Cyberpunk: written from the official Comprehensive Rules and Rules FAQ (cyberpunktcg.com, Dec 2026); `rule` = the
// official rule numbers it comes from, so the Official view and Claude can show the exact wording.
// Text format: **bold**, [[Word]] or [[Word|shown text]] links to a word, {Keyword} card symbols, "- " bullets,
// "1. " numbered lines, blank line = new paragraph.
import { MORE_WORDS } from './qa.js';
import { MTG_KEYWORDS } from './rules.js';

// ---------------------------------------------------------------- Cyberpunk TCG
const CP_QUICK = `- **Goal:** have **7 [[Gig|Gigs]]** (dice) in your [[Gig area]] at the start of your turn. You only own 6, so you must [[Steal|steal]] at least 1 from your [[Rival]].
- **Every turn:** [[Ready]] everything, draw 1, [[Roll in|roll in]] 1 Gig. Then: [[Sell|sell]] 1 card, [[Call a Legend|call a Legend]], play cards, use {Spend} effects, attack.
- **Money is [[€$]]:** your face-down [[Legend|Legends]] and your [[Eddies]] (cards you sold) each pay 1 €$.
- **Attack** with a ready [[Unit]]: hit your Rival’s Gig area to steal Gigs, or a [[Spent|spent]] rival Unit to [[Fight|fight]] it.
- **New Units have [[Lag]]:** they can’t attack or use {Spend} the turn they’re played.
- **Power steals Gigs:** power 1–9 steals 1, 10–19 steals 2, 20–29 steals 3.`;

const CP_STEPS = [
  { id: 'need', title: 'What you need', rule: '7.1–7.3', text: `- **A deck:** 3 [[Legend|Legends]] + **40–50 other cards**.
- **Max 3 copies** of a card (same name and subtitle).
- **No two Legends with the same name**: “V: Streetkid” and “V: Corporate Exile” can’t be in one deck.
- Every card must fit your [[RAM limit]]: add up your Legends’ RAM in each colour; a card’s RAM can’t be higher than its colour’s total.
- **6 dice:** d4, d6, d8, d10, d12 and d20. Each die is one [[Gig]].` },

  { id: 'setup', title: 'Set up the game', rule: '7.4–7.9', text: `1. Decide who goes first: both roll the d20; the higher roll chooses first or second (roll again on a tie).
2. Shuffle your deck. Your Rival may cut or shuffle it too.
3. Shuffle your 3 Legends and put them **face-down** in your [[Legends area]]. You don’t know which is which.
4. The player going first [[Spend|spends]] their 2 left-most Legends. They stay spent on that first turn.
5. Put your 6 dice in your [[Fixer area]], d4 at the bottom up to the d20.
6. Draw 6 cards. Each player may [[Mulligan|mulligan]] once (the first player decides first).` },

  { id: 'start', title: 'Start of your turn', rule: '8.6', text: `These happen by themselves, in this order:
1. **Win check:** if you have 7 or more Gigs in your Gig area, you win.
2. Effects that lasted “until your next turn” end. Effects that say “at the start of your turn” happen.
3. [[Ready]] everything of yours that’s spent: Legends, Units and Eddies.
4. **Draw 1.** If your deck is empty, you lose.
5. **[[Roll in]] a Gig:** pick a die from your fixer area, roll it, and put it in your Gig area showing the number you rolled. The **d20 always comes last**: you can only pick it when it’s the only die left.` },

  { id: 'main', title: 'Your main phase: what you can do', rule: '8.9–8.15', text: `Do any of these, in any order, as often as you like (unless it says once):
- **[[Sell]] a card** (once per turn): show a card with the € [[Sell tag]] from your hand and put it face-down in your [[Eddies area]]. From now on it pays 1 €$ every turn.
- **[[Call a Legend]]** (once per turn): pay 1 €$ to flip one of your face-down Legends face-up. Its {Call} effect happens.
- **Play a card** from your hand by paying its [[Cost|cost]]. See “Playing each type of card”.
- **Use a {Spend} effect** of a ready Unit or face-up Legend. Not on Units with [[Lag]].
- **Attack** with a ready Unit. See “Attacking, step by step”.

When you’re done, **pass**: your turn ends.` },

  { id: 'pay', title: 'Paying (€$)', rule: '11.11, 5.7.2, 5.8', text: `- Costs are in [[€$]]. A card’s cost is the number in its **top-left corner**.
- To pay 1 €$, [[Spend|spend]] **1 Eddie** (a card you sold, in your [[Eddies area]]) or **1 Legend** in your [[Legends area]].
- Face-down Legends can always pay. A face-up Legend can only pay if it has a € [[Sell tag]].
- You must pay the whole cost, or you can’t do it.
- Discounts can’t make you pay less than 1 €$, unless you play it [[For free|for free]].
- Spent cards come back ([[Ready|ready]]) at the start of your next turn.` },

  { id: 'types', title: 'Playing each type of card', rule: '4.5–4.14', text: `Every card you play is shown to your Rival, then paid for.
- **[[Unit]]:** put it **ready** on your [[Field]]. It has [[Lag]] this turn: no attacking and no {Spend} yet (unless it has {Adrenaline}).
- **[[Gear]]:** [[Equip]] it to a friendly Unit or a face-up Legend. That card gets the Gear’s power and the text in the Gear’s **bottom** text box.
- **[[Program]]:** do what it says, then it goes to your [[Trash]].
- **[[Legend]]:** Legends start face-down. [[Call a Legend|Call]] one to flip it face-up. You can also pay a Legend’s cost to put it on the field as a Unit (it gets Lag). With {Go Solo} it comes in **ready and can attack this turn**, but if it ever leaves the field it’s [[Removed from the game|removed from the game]].` },

  { id: 'attack', title: 'Attacking, step by step', rule: '9.3–9.14', text: `1. Pick one of your **ready** Units that doesn’t have Lag.
2. Pick a target: your Rival’s **Gig area** (if it has at least 1 Gig), or one of their **spent** Units. Ready Units can’t be attacked.
3. [[Spend]] your Unit and say what it attacks.
4. Your {Attack} effects happen now.
5. **Your Rival can react** (the [[React step]]): a ready Unit with {Blocker} can take the attack instead, they can play or use {Quick} cards, and they can Call a Legend.
6. Target is a Unit → the two [[Fight|fight]]. Target is the Gig area → you [[Steal|steal]].

If your Unit or the Unit you attack leaves the field before that, the attack just ends.` },

  { id: 'fight', title: 'Fights', rule: '11.4', text: `- Compare [[Power|power]]. **Higher power wins.** The loser is [[Defeat|defeated]]: it goes to the trash with its Gear.
- **Same power: both lose, both are defeated.**
- A Unit with power 0 can’t defeat anything.
- If a card says a Unit wins or loses a fight, that counts instead.
- Fighting never steals Gigs. Only attacking the Gig area does.` },

  { id: 'steal', title: 'Stealing Gigs', rule: '9.18–9.20, 11.5', text: `- Attack your Rival’s Gig area with a Unit with power 1 or more.
- **Power 1–9 steals 1 Gig, 10–19 steals 2, 20–29 steals 3**, and so on. Power 0 steals nothing.
- **You choose** which of their Gigs to take. A Gig keeps its number while it’s stolen.
- Stolen Gigs move to your Gig area and are yours now.
- Every Gig counts as **1** toward your 7, whatever number it shows. The number matters for [[Street Cred]] and card effects.` },

  { id: 'end', title: 'End of your turn', rule: '8.16–8.18, 11.3.2', text: `1. Effects that say “at the end of your turn” happen.
2. Effects that lasted “this turn” stop.
3. All Units lose [[Lag]].
4. If it’s time, [[Overtime]] starts.
5. Your Rival’s turn begins.` },

  { id: 'win', title: 'Winning and losing', rule: '1.10–1.17', text: `- **You win** if you have 7 or more Gigs in your Gig area **at the start of your turn**.
- **In [[Overtime]]** you win **the moment** you have 7 or more.
- **You lose** if you have to draw and your deck is empty, or if you give up (concede).
- If both happen at once, it’s a tie.
- Some cards have their own way to win or lose.` },

  { id: 'overtime', title: 'Overtime', rule: '1.11', text: `- Overtime starts after two turns in a row where both players began with an empty [[Fixer area]]. Usually that’s once both players have had 7 turns.
- From then on, 7 Gigs wins **right away**, on anyone’s turn.
- If someone already has 7 when overtime starts, they win immediately.` },

  { id: 'golden', title: 'Golden rules', rule: '2.1–2.10', text: `- **The card wins:** if a card says something different from the rules, do what the card says.
- **“Can’t” beats “can”:** if one effect lets you do something and another says you can’t, you can’t.
- **Do as much as you can:** if you can’t do all of an effect, do the part you can.
- **“You may”** means it’s optional. **“Up to X”** means you can pick 0.
- Do a card’s effects in the order they’re written.
- If both players do something at once, the player whose turn it is goes first.
- A number below 0 (like power -1) counts as 0.` },

  { id: 'card', title: 'Reading a card', rule: '3.9–3.21', text: `- **Name and subtitle:** in “V: Streetkid”, V is the name and Streetkid the subtitle. Same name with a different subtitle = a different card.
- **Cost** (top-left): €$ to play it.
- **€ sell tag** (top-left): you can [[Sell|sell]] this card.
- **RAM and colour:** only for building your deck. See [[RAM limit]].
- **Power:** for fights and stealing. On a Gear, it’s added to the card it’s equipped to.
- **Type:** [[Legend]], [[Unit]], [[Gear]] or [[Program]].
- **Tags** in CAPITALS (like ARASAKA or CYBERWARE): other cards can refer to them. See [[Tag]].
- **Text box:** what the card does. Text in *(brackets)* is only a [[Reminder text|reminder]] and does nothing itself. Gears have a top box and a bottom box, see [[Top and bottom text box]].` },

  { id: 'tips', title: 'Tips for your first games', text: `These aren’t rules, just good to know:
- Attacking spends your Unit, and spent Units can be attacked on your Rival’s turn. Think before attacking with your only Unit.
- Units your Rival attacked with stay spent until their next turn. That’s your chance to fight them.
- A ready Unit with {Blocker} protects your Gigs: it takes the attack instead.
- Every sold card pays 1 €$ **every turn** from then on, so selling early grows your money.
- The number on a Gig doesn’t matter for winning, but it does for [[Street Cred]] and many cards.
- Once you’ve looked at a face-down Legend, mark it so you remember which one it is.` },
];

// g = group; s = short meaning; d = more (optional); rule = official rule numbers; m = how to spot it in card text
// (regex source, case-insensitive), so the card page can list the words a card uses.
const CP_WORDS = [
  // Gigs and winning
  { t: 'Gig', aka: ['Gigs', 'Gig dice', 'dice', 'die'], g: 'gigs', rule: '6.1', m: '\\bgigs?\\b',
    s: 'One die = one Gig. You have 6: d4, d6, d8, d10, d12 and d20. Have 7 in your [[Gig area]] at the start of your turn to win.',
    d: 'Gigs start in your [[Fixer area]] and you [[Roll in|roll in]] one each turn. Its number is its [[Value]].' },
  { t: 'Gig area', aka: ['friendly Gig area', 'rival Gig area'], g: 'gigs', rule: '5.11–5.12', m: 'gig area',
    s: 'Where your Gigs sit once rolled in. They’re yours (friendly) and count for [[Street Cred]].',
    d: 'Your Rival can attack your Gig area to [[Steal|steal]] Gigs, but only if it has at least 1 Gig in it.' },
  { t: 'Fixer area', g: 'gigs', rule: '5.10', m: 'fixer area',
    s: 'Where your dice wait at the start of the game. Each turn you [[Roll in|roll in]] one.',
    d: 'Dice here aren’t yours yet: they aren’t Gigs, don’t count for Street Cred, and card effects about Gigs ignore them (unless the card says “fixer area”).' },
  { t: 'Roll in', g: 'gigs', rule: '8.6.5', m: '\\broll(ed|s)? in',
    s: 'At the start of your turn: pick a die from your fixer area, roll it, put it in your Gig area showing what you rolled.',
    d: 'The d20 can only be picked when it’s the last die left.' },
  { t: 'Value', aka: ['8+'], g: 'gigs', rule: '6.3', m: '\\bvalue',
    s: 'The number a Gig is showing. “8+” means 8 or more.' },
  { t: 'Max Gig', aka: ['Min Gig', 'max', 'min'], g: 'gigs', rule: '6.3.1–6.3.2', m: '\\b(max|min) gigs?\\b',
    s: 'Max Gig: a die showing its highest number (a d6 on 6, a d20 on 20). Min Gig: a die showing 1.' },
  { t: 'Value-pair', g: 'gigs', rule: '6.6', m: 'value-pair',
    s: '2 Gigs in the same Gig area showing the same number. A die can only be in one pair.' },
  { t: 'Street Cred', aka: ['☆', 'star', 'cred'], g: 'gigs', rule: '11.2', m: 'street cred|☆',
    s: 'The numbers on all your Gigs added up. Shown as ☆ on cards.',
    d: 'No Gigs at all = no Street Cred (“null”), which counts as lower than 0. Many cards check who has more.' },
  { t: 'Steal', aka: ['stealing', 'stolen'], g: 'gigs', rule: '9.20, 11.5', m: '\\bst(eal|ole)',
    s: 'Take Gigs from your Rival’s Gig area into yours, by attacking their Gig area.',
    d: '- Power 1–9 steals 1 Gig, 10–19 steals 2, 20–29 steals 3. Power 0 steals nothing.\n- The attacking player picks which Gigs.\n- A Gig keeps its number while it’s stolen.' },
  { t: 'Swap', g: 'gigs', rule: '6.7', m: '\\bswap',
    s: 'Trade one of your Gigs with one of your Rival’s at the same time. The numbers stay the same.',
    d: 'A swap isn’t stealing, so “when you steal” effects don’t happen.' },
  { t: 'Adjust', aka: ['Increase', 'Decrease'], g: 'gigs', rule: '6.4', m: '\\b(adjust|increase|decrease)',
    s: 'Change a Gig’s number: increase = up, decrease = down. A die can only show its own numbers (a d6 can’t go to 7).',
    d: '“Up to 2” means by 0, 1 or 2. Choosing 0 doesn’t count as adjusting, so “when you adjust a Gig” effects don’t happen.' },
  { t: 'Set', g: 'gigs', rule: '6.5', m: '\\bset\\b',
    s: 'Turn a Gig to a certain number. It has to be a number that die has (a d6 can’t be set to 8).' },
  { t: 'Overtime', g: 'gigs', rule: '1.11', m: 'overtime',
    s: 'Late game: once both players have had about 7 turns, having 7 Gigs wins **immediately**, on anyone’s turn.',
    d: 'Exactly: it starts after two turns in a row where both players began with an empty [[Fixer area]].' },

  // money
  { t: '€$', aka: ['Eddies', 'Eddie', '€', 'money'], g: 'money', rule: '11.20', m: '€\\$|\\beddies\\b|\\beddie\\b',
    s: 'The game’s money (Eddies). To pay 1 €$, spend 1 Eddie or 1 Legend in your Legends area.',
    d: '“2 €$, {Spend}:” before an effect means: pay 2 €$ and spend this card to use it.' },
  { t: 'Eddies area', g: 'money', rule: '5.8', m: 'eddies? area',
    s: 'Where sold cards go, face-down. Each card here is 1 Eddie: spend it to pay 1 €$. It readies again at the start of your turn.' },
  { t: 'Sell', aka: ['sold'], g: 'money', rule: '8.11, 11.12', m: '\\b(sell|sold)\\b',
    s: 'Put a card face-down in your Eddies area. It becomes an Eddie (1 €$ every turn).',
    d: 'Once per turn you may sell a card with a € [[Sell tag]] from your hand. When a card effect tells you to sell, that doesn’t use up your once-per-turn sell, and the card doesn’t need a sell tag.' },
  { t: 'Sell tag', g: 'money', rule: '3.12',
    s: 'The € mark in a card’s top-left corner. Only cards with it can be sold from your hand (mostly Programs and Gear).',
    d: 'A face-up Legend can only be spent for €$ if it has a sell tag.' },
  { t: 'Pay', g: 'money', rule: '11.11', m: '\\bpa(y|id)\\b',
    s: 'Spend Eddies and/or Legends in your Legends area, one per €$. You must pay all of it, or you can’t do it.' },
  { t: 'Cost', g: 'money', rule: '3.11, 11.11', m: '\\bcosts?\\b',
    s: 'The number in a card’s top-left corner: how many €$ it takes to play it.',
    d: 'Discounts can’t take it below 1 €$. Paying more or less doesn’t change the card’s cost number (what other cards check). A Legend with cost – (null) can’t be played to the field.' },
  { t: 'For free', g: 'money', rule: '11.11.4', m: 'for free',
    s: 'Play it without paying. Discounts and extra charges are ignored, but any other condition still counts.' },
  { t: 'RAM', g: 'money', rule: '3.20', m: '\\bRAM\\b',
    s: 'A number and colour on each card. It only matters when you build your deck, not during the game.',
    d: 'Each card’s RAM must be at or under your [[RAM limit]] in its colour.' },
  { t: 'RAM limit', g: 'money', rule: '3.20.3–3.20.6',
    s: 'Your 3 Legends’ RAM added up per colour. Your other cards must fit under it.',
    d: 'Example: Goro (2 Green) + Saburo (2 Green) + Yorinobu (2 Red) = 4 Green, 2 Red, 0 Blue, 0 Yellow. So Green cards up to RAM 4, Red up to RAM 2, no Blue or Yellow.' },
  { t: 'Colour', aka: ['color', 'Red', 'Blue', 'Green', 'Yellow'], g: 'money', rule: '3.20.2',
    s: 'Red, Blue, Green or Yellow. Shown by the frame around the cost and the RAM symbol.' },

  // cards
  { t: 'Legend', aka: ['Legends'], g: 'cards', rule: '4.3–4.5', m: '\\blegends?\\b',
    s: 'Your 3 leaders. They start face-down in your [[Legends area]], where each one can pay 1 €$.',
    d: '- [[Call a Legend|Call]] one to flip it face-up and use its text.\n- Pay its cost to put it on the field as a Unit (then it’s both a Legend and a Unit).\n- A Legend that would go anywhere else (hand, trash, deck) is [[Removed from the game|removed from the game]] instead.' },
  { t: 'Unit', aka: ['Units'], g: 'cards', rule: '4.6–4.8', m: '\\bunits?\\b',
    s: 'Your fighters. Play them to your [[Field]]. They attack to steal Gigs or fight spent rival Units.' },
  { t: 'Gear', aka: ['Gears'], g: 'cards', rule: '4.9–4.12', m: '\\bgears?\\b',
    s: 'Equipment. [[Equip]] it to a friendly Unit or face-up Legend: that card gets the Gear’s power and its bottom-box text.',
    d: 'There’s no limit to how many Gears one Unit can have. If the Unit leaves the field, its Gear goes with it.' },
  { t: 'Program', aka: ['Programs'], g: 'cards', rule: '4.13–4.14', m: '\\bprograms?\\b',
    s: 'A one-time effect: pay, do what it says, then it goes to your trash.' },
  { t: 'Tag', aka: ['tags', 'ARASAKA', 'CYBERWARE', 'NETRUNNER'], g: 'cards', rule: '3.13',
    s: 'A word in CAPITALS on a card (ARASAKA, CYBERWARE…). Other cards can refer to it, like “an ARASAKA Unit”.',
    d: 'A Unit doesn’t get the tags of the Gear equipped to it.' },
  { t: 'Power', aka: ['+2 power'], g: 'cards', rule: '3.17', m: '\\bpower\\b',
    s: 'How strong a Unit is, for fights and stealing: printed power + its Gears’ power + bonuses.',
    d: '“Give a Unit +2 power this turn” = it’s 2 stronger until the turn ends. Below 0 counts as 0.' },
  { t: 'Base power', g: 'cards', rule: '3.17.4', m: 'base power',
    s: 'The power printed on the card, without Gear or bonuses.' },
  { t: 'Name and subtitle', aka: ['subtitle', 'name'], g: 'cards', rule: '3.9–3.10, 7.3',
    s: 'In “V: Streetkid”, V is the name and Streetkid the subtitle.',
    d: 'Same name, different subtitle = different cards (3 copies of each allowed). But they share the name, so you can’t use two Legends named V.' },
  { t: 'Reminder text', g: 'cards', rule: '3.18.1.2.2',
    s: 'Text in *(brackets)* on a card. It only reminds you of a rule and does nothing itself.' },
  { t: 'Top and bottom text box', aka: ['bottom textbox', 'top textbox'], g: 'cards', rule: '4.11',
    s: 'Gears have two text boxes. The top one matters when you play the Gear. The bottom one goes to the card it’s equipped to.',
    d: 'Read the bottom box as if it were printed on that Unit or Legend.' },

  // places
  { t: 'Hand', g: 'places', rule: '5.4', m: '\\bhand\\b',
    s: 'Your cards in hand. Your Rival can’t see them but can count them. No hand size limit.' },
  { t: 'Deck', g: 'places', rule: '5.5, 1.14', m: '\\bdeck\\b',
    s: 'Your face-down pile. You can’t look at it or change its order. If you must draw and it’s empty, you lose.' },
  { t: 'Field', g: 'places', rule: '5.6', m: '\\bfield\\b',
    s: 'Where your Units (and Legends played as Units) are. Cards here are “in play”.' },
  { t: 'Legends area', g: 'places', rule: '5.7', m: 'legends area',
    s: 'Where your 3 Legends sit, face-down at first. Spend any of them for 1 €$ each.',
    d: 'A face-up Legend can only pay if it has a € sell tag. Face-up Legends here can use their {Spend} effects and can have Gear.' },
  { t: 'Trash', g: 'places', rule: '5.9, 11.10', m: '\\btrash',
    s: '1) Your face-up discard pile; anyone can look through it. 2) “Trash 3”: show the top card of your deck and put it in your trash, 3 times.',
    d: 'Trash takes cards from your **deck**; [[Discard]] takes them from your **hand**.' },
  { t: 'Removed from the game', aka: ['remove from the game'], g: 'places', rule: '5.13', m: 'remove(d)? (it )?from the game',
    s: 'Gone for good. Put it in a separate pile outside the play areas. It can’t come back unless a card says so.' },

  // keywords and symbols
  { t: '{Spend}', aka: ['Spend icon'], g: 'keys', rule: '11.19', m: '\\{spend\\}',
    s: 'Spend this card (turn it sideways) to use the effect after it.',
    d: 'Units with [[Lag]] can’t use it. Spending the card for something else (like attacking) doesn’t use the effect. A Legend can use it the turn it’s called.' },
  { t: '{Play}', g: 'keys', rule: '11.24', m: '\\{play\\}',
    s: 'Happens when you play this card.',
    d: 'Calling a Legend (flipping it face-up) isn’t playing it, so {Play} doesn’t happen then. Playing it to the field with {Go Solo} does.' },
  { t: '{Attack}', g: 'keys', rule: '11.25', m: '\\{attack\\}',
    s: 'Happens when this Unit attacks: when you spend it to attack, before your Rival can react.' },
  { t: '{Call}', g: 'keys', rule: '11.22', m: '\\{call\\}',
    s: 'Happens when you flip this Legend face-up with [[Call a Legend]].' },
  { t: '{Defeated}', g: 'keys', rule: '11.23', m: '\\{defeated\\}',
    s: 'Happens when this card is defeated (goes to the trash).',
    d: 'If something stops the defeat, it doesn’t happen.' },
  { t: '{Blocker}', g: 'keys', rule: '11.28', m: '\\{blocker\\}',
    s: 'When a rival Unit attacks, you may spend this ready Unit to make the attack hit it instead.',
    d: 'Works when they attack your Gig area or another of your Units, even the turn it was played. It must be on the field, not in the Legends area.' },
  { t: '{Quick}', g: 'keys', rule: '11.30', m: '\\{quick\\}',
    s: 'You can also use this (or play this Program) during your Rival’s attack, in the [[React step]].',
    d: 'You can still use it on your own turn too.' },
  { t: '{Go Solo}', g: 'keys', rule: '11.29', m: '\\{go solo\\}',
    s: 'Pay this Legend’s cost to play it as a ready Unit that can attack this turn. If it leaves the field, it’s removed from the game.',
    d: 'Works even if the Legend is spent or was just called.' },
  { t: '{Adrenaline}', g: 'keys', rule: '11.27', m: '\\{adrenaline\\}',
    s: 'This Unit can attack the turn it’s played.',
    d: 'It still can’t use {Spend} that turn.' },
  // Set 2 (Edgerunners: Burn Bright) — from the official preview post of 11 Dec 2026; not in the Comprehensive Rules yet
  { t: 'Breach', aka: ['Breaching', 'Breached'], g: 'keys', m: '\\bbreach',
    s: 'New in Set 2. {Spend} this Unit or Legend to [[Steal|steal]] a Rival [[Gig]] whose [[Value|value]] is exactly its power, straight from their [[Gig area]].',
    d: 'It isn’t an attack: your Rival can’t block, can’t use {Quick} cards and can’t call a Legend in response. A Unit still has [[Lag]], so it can’t Breach the turn it’s played. Set it up by changing their Gig values or your Unit’s power (Gear). From the official Set 2 preview (11 Dec 2026); not in the Comprehensive Rules yet.' },
  { t: 'Chrome', aka: ['Chrome 1', 'Chrome 2', 'Chrome 3', 'Chrome 4'], g: 'keys', m: '\\[chrome',
    s: 'New in Set 2. “Chrome 2” means: this ability only works while the Unit or Legend has at least 2 [[Gear]] [[Equip|equipped]]. Chrome 3 needs 3, and so on.',
    d: 'A Gear with Chrome counts itself: Zhuo’s Chrome 2 needs 1 other Gear already on that Unit. More Gear on one Unit means more to lose if it’s [[Defeat|defeated]]. From the official Set 2 preview (11 Dec 2026); not in the Comprehensive Rules yet.' },

  // actions
  { t: 'Draw', g: 'actions', rule: '11.8', m: '\\bdraws?\\b',
    s: 'Take the top card of your deck into your hand. “Draw 2” = one at a time, twice.',
    d: 'If you have to draw and can’t, you lose.' },
  { t: 'Discard', g: 'actions', m: '\\bdiscard',
    s: 'Put a card from your hand into your trash.',
    d: 'Not defined in the official rules glossary; this is how cards use it. Compare [[Trash]] (from your deck).' },
  { t: 'Reveal', g: 'actions', rule: '11.18', m: '\\breveal',
    s: 'Show a card to your Rival so both of you can read it.',
    d: 'It stays where it is unless the card says to move it (“reveal a Gear and add it to your hand”). When you search your deck for a certain card, you may choose to find nothing and reveal nothing.' },
  { t: 'Search', g: 'actions', rule: '11.17', m: '\\bsearch',
    s: '“Search the top 5 cards of your deck”: look at them (only you). Do what the card says; the rest go back in the same order.',
    d: 'If the card tells you where the rest go (like “bottom-deck the rest”), do that instead.' },
  { t: 'Look at', g: 'actions', rule: '5.7.4', m: 'look at',
    s: 'Secretly look at a hidden card, like a face-down Legend. Afterwards you can’t look again.',
    d: 'Mark a Legend you’ve looked at so you remember it (and so your Rival knows you know).' },
  { t: 'Bottom-deck', aka: ['bottom of your deck'], g: 'actions', rule: '11.15', m: 'bottom-deck|bottom of',
    s: 'Put cards on the bottom of your deck in random order (unless the card says “in any order”).' },
  { t: 'Top-deck', aka: ['top of your deck'], g: 'actions', rule: '11.16', m: 'top-deck',
    s: 'Put cards on top of your deck in random order (unless the card says “in any order”).' },
  { t: 'Shuffle', g: 'actions', rule: '5.5.7', m: '\\bshuffle',
    s: 'Mix the cards properly so the order is random.' },
  { t: 'Mulligan', g: 'actions', rule: '7.9',
    s: 'Once, before the game starts: put your 6 cards back, shuffle, and draw 6 new ones.' },
  { t: 'Play', g: 'actions', rule: '11.7', m: '\\bplay(s|ed)?\\b(?!\\})',
    s: 'Show the card, pay its cost, then follow the rules for its type. Normally from your hand, unless a card says otherwise (like “from your trash”).' },
  { t: 'Equip', aka: ['equipped', 'unequipped'], g: 'actions', rule: '11.9', m: '\\b(un)?equip',
    s: 'Attach a Gear under a Unit or Legend, with only its bottom text box showing. That card is now “equipped”.',
    d: 'With no Gear it’s “unequipped”.' },
  { t: 'Move', g: 'actions', rule: '11.9.6', m: '\\bmove',
    s: 'Take an equipped Gear off one card and equip it to another.' },
  { t: 'Flip', g: 'actions', rule: '11.13', m: '\\bflip',
    s: 'Turn a card face-up or face-down.' },
  { t: 'Call a Legend', aka: ['Call', 'called'], g: 'actions', rule: '11.14, 8.12', m: '\\bcall(ed)?\\b(?!\\})',
    s: 'Pay 1 €$ to flip one of your face-down Legends face-up. Its {Call} effect happens.',
    d: '- Once per turn. On your turn it’s a main-phase action; on your Rival’s turn you can do it when one of their Units attacks ([[React step]]).\n- You choose which face-down Legend, but you don’t know what it is unless you’ve looked.\n- It stays spent or ready as it was.' },
  { t: 'Spend', aka: ['spent'], g: 'actions', rule: '3.6–3.7', m: '\\bsp(end|ent)\\b(?!\\})',
    s: 'Turn a ready card sideways. A spent card can’t be spent again until it’s ready.',
    d: 'Spent rival Units can be attacked. Attacking spends your Unit.' },
  { t: 'Ready', g: 'actions', rule: '3.5, 3.8', m: '\\bready',
    s: 'Upright. To ready a card, turn it upright again. Everything of yours readies at the start of your turn.',
    d: 'Ready Units can’t be attacked. “Ready 2 Eddies” = turn 2 spent Eddies upright.' },
  { t: 'Defeat', aka: ['defeated'], g: 'actions', rule: '11.6', m: '\\bdefeat(?!ed\\})',
    s: 'Send a Unit, Legend or Gear from the field or Legends area to the trash, with all its Gear.' },
  { t: 'Fight', aka: ['win a fight', 'lose a fight'], g: 'actions', rule: '11.4', m: '\\bfight',
    s: 'Two Units compare power. Higher wins; the loser is defeated. Equal power: both lose.',
    d: 'Power 0 can’t defeat anything. If a card says a Unit wins or loses, that counts instead.' },
  { t: 'Control', aka: ['controller', 'owner', 'own'], g: 'actions', rule: '1.7', m: '\\bcontrol',
    s: 'You control what’s in your Gig area, field, Legends area and Eddies area, even things your Rival owns.',
    d: 'At the end of the game everyone gets their own things back.' },

  // states
  { t: 'Lag', aka: ['lagging'], g: 'states', rule: '11.3', m: '\\blag',
    s: 'The turn a Unit comes into play it has Lag: it can’t attack or use {Spend}. All Units lose Lag at the end of each turn.',
    d: '{Adrenaline} lets a Unit attack anyway. {Blocker} still works the turn a Unit is played.' },
  { t: 'Face-up', aka: ['face-down', 'face up', 'face down'], g: 'states', rule: '3.3–3.4', m: 'face-?(up|down)',
    s: 'Face-up shows the picture and text; face-down shows the back.',
    d: 'A face-down card has no text in the game; you only know whether it’s a Legend (different back).' },
  { t: 'Friendly', aka: ['rival', 'Rival'], g: 'states', rule: '1.4, 1.7.2', m: '\\b(friendly|rival)\\b',
    s: 'Friendly = yours (things you control). Rival = your opponent’s.' },
  { t: 'Rival', aka: ['opponent'], g: 'states', rule: '1.4',
    s: 'Your opponent.' },
  { t: 'Turn player', g: 'states', rule: '2.9',
    s: 'The player whose turn it is. When both players do something at once, they go first.' },

  // timing and effects
  { t: 'Effect', g: 'timing', rule: '10.1–10.4',
    s: 'What a card’s text does. Each paragraph is one effect. Do them in the order written.' },
  { t: 'Trigger', aka: ['when', 'whenever', 'triggered effect'], g: 'timing', rule: '10.16–10.17', m: '\\bwhen(ever)?\\b',
    s: 'An effect that happens by itself when something happens (“When this Unit attacks…”, {Play}, {Defeated}…).',
    d: 'It waits ([[Pending]]) until what’s happening now is done, then you do it. If it happens twice, the effect happens twice.' },
  { t: 'Pending', g: 'timing', rule: '10.11–10.15',
    s: 'Waiting to happen. Nothing else can be done until all pending effects are done.',
    d: 'Your own pending effects: any order you like. Both players have some: the turn player does all theirs first.' },
  { t: 'Activated effect', aka: ['colon'], g: 'timing', rule: '10.18–10.20',
    s: 'An effect you choose to use on your turn, with a cost before a colon (like “1 €$, {Spend}:”). Pay all of the cost first.' },
  { t: 'Persistent effect', g: 'timing', rule: '10.22–10.23',
    s: 'An effect that’s always on while its card is there (“Other friendly Units have +1 power”).' },
  { t: 'Instead', aka: ['would', 'replacement effect'], g: 'timing', rule: '10.24–10.30', m: '\\binstead\\b',
    s: '“If this Unit would be defeated, … instead”: the new thing happens and the original doesn’t happen at all.' },
  { t: 'React step', aka: ['reaction', 'react'], g: 'timing', rule: '9.7–9.14',
    s: 'During an attack on you, after the attacker’s {Attack} effects: your chance to answer.',
    d: 'Use {Blocker}, play or use {Quick} cards, and Call a Legend, as many as you want, then end it.' },
  { t: 'This turn', aka: ['until your next turn', 'until end of turn'], g: 'timing', rule: '8.6.2, 8.16', m: 'this turn|until your next turn',
    s: '“This turn” ends when the current turn ends. “Until your next turn” also lasts through your Rival’s turn.' },
  { t: 'You may', g: 'timing', rule: '2.1.1, 2.7', m: 'you may',
    s: 'Optional: you can choose not to do that part. If an effect has a cost, you can also just not pay it.' },
  { t: 'Up to', g: 'timing', rule: '2.8', m: 'up to',
    s: 'Any number from 0 up to that number.' },
  { t: 'Can’t', aka: ['cannot'], g: 'timing', rule: '2.6', m: 'can.t|cannot',
    s: '“Can’t” always beats “can”: if one effect lets you and another says you can’t, you can’t.' },
  { t: 'Card beats rules', g: 'timing', rule: '2.5',
    s: 'If a card says something different from the rules, do what the card says.' },
  { t: 'Do as much as you can', g: 'timing', rule: '2.4, 10.6',
    s: 'If you can’t do all of an effect, do the part you can.' },
  { t: 'Null (–)', aka: ['null', 'dash'], g: 'timing', rule: '2.10.2, 3.11.2, 5.11.4',
    s: 'A dash instead of a number. It isn’t 0 and isn’t even or odd.',
    d: 'A Legend with cost – can’t be played to the field. No Gigs = null Street Cred, which is lower than 0.' },
  { t: 'Negative numbers', g: 'timing', rule: '2.10',
    s: 'A value below 0 (like power -1) counts as 0.' },
];

const CP_GROUPS = [['gigs', 'Gigs & winning'], ['money', 'Money & RAM'], ['cards', 'Cards'], ['places', 'Places'],
  ['keys', 'Keywords'], ['actions', 'Actions'], ['states', 'States'], ['timing', 'Timing & effects']];

// ---------------------------------------------------------------- Magic: The Gathering
const MTG_QUICK = `- **Goal:** bring your opponent from 20 [[Life|life]] to 0 (Commander: 40).
- **Every turn:** [[Untap]] your things, draw a card, play up to **one [[Land|land]]**, cast spells with [[Mana|mana]], attack.
- **Lands make mana.** [[Tap]] a land for its mana, then spend the mana to cast cards.
- **Creatures fight:** you attack, your opponent chooses blockers. Unblocked damage hits the player.
- **New creatures can’t attack** the turn they come in ([[Summoning sickness]]), unless they have [[Haste]].
- **[[Instant|Instants]]** can be cast any time, even on your opponent’s turn.`;

const MTG_STEPS = [
  { id: 'need', title: 'What you need', text: `- **A deck:** 60+ cards (max 4 copies of a card, except basic lands). Limited (draft): 40+. [[Commander]]: exactly 100, 1 copy each.
- About 2 in 5 cards are usually [[Land|lands]].
- Something to count life (dice, a pen, an app).` },
  { id: 'setup', title: 'Set up the game', text: `1. Shuffle your deck ([[Library]]). Start at **20 life** (Commander: 40).
2. Decide who goes first (roll a die).
3. Draw 7 cards. Don’t like them? [[Mulligan]]: shuffle them back, draw 7 again, then put 1 card on the bottom for each time you mulliganed.
4. The player going first **skips their first draw** (in a two-player game).` },
  { id: 'turn', title: 'Your turn, step by step', text: `1. **[[Untap]]** everything you control.
2. **Upkeep:** “at the beginning of your upkeep” effects happen.
3. **Draw** a card.
4. **Main phase 1:** play a land, cast spells.
5. **Combat:** attack with creatures (see “Combat”).
6. **Main phase 2:** play a land (if you haven’t), cast more spells.
7. **End step**, then **cleanup:** discard down to 7 cards in hand; damage on creatures goes away.` },
  { id: 'mana', title: 'Lands and mana', text: `- Play **one land per turn**, in your main phase.
- [[Tap]] a land to get its [[Mana|mana]]: Plains = white {W}, Island = blue {U}, Swamp = black {B}, Mountain = red {R}, Forest = green {G}.
- A card’s cost is in its top-right corner. {2}{R} = 2 mana of any kind + 1 red.
- Unused mana disappears at the end of each step.` },
  { id: 'cast', title: 'Casting spells', text: `- **Creatures, sorceries, artifacts, enchantments, planeswalkers:** only in your own main phase, when nothing else is happening.
- **[[Instant|Instants]]** and cards with [[Flash]]: any time you could act, even on your opponent’s turn.
- Pay the cost, and choose [[Target|targets]] if it has any. The spell goes on [[The stack|the stack]], then happens if nobody answers it.
- Creatures, artifacts, enchantments and planeswalkers stay on the [[Battlefield|battlefield]] ([[Permanent|permanents]]). Instants and sorceries go to your [[Graveyard|graveyard]] after they happen.` },
  { id: 'combat', title: 'Combat', text: `1. **Declare attackers:** [[Tap]] the creatures you attack with (not ones with [[Summoning sickness]]). Choose who each attacks: a player, or a planeswalker or battle.
2. **Declare blockers:** your opponent chooses which of their untapped creatures block. Each blocker blocks one attacker; one attacker can be blocked by several.
3. **Damage:** every creature deals damage equal to its **power** at the same time. Unblocked attackers hit what they attacked.
4. A creature with damage equal to or more than its **toughness** dies.` },
  { id: 'fights', title: 'Combat: what people ask', text: `- **Can I attack a creature?** No. You always attack the player, and your opponent decides who blocks. That’s different from the Cyberpunk game.
- **Can I attack a tapped creature?** No, also not. But tapped creatures can’t block, so that’s a good moment to attack the player.
- **Can several of my creatures block one attacker?** Yes, and their damage adds up. Two 3/3 block a 5/5: it takes 6 damage and dies. It has 5 damage to share, so it kills one of yours and hurts the other.
- **Can one creature block several attackers?** No, only one. Several of your attackers can’t team up on one blocker either.
- **Is damage kept?** Only until the end of the turn. A 5/5 with 4 damage is a full 5/5 again next turn.
- **Vehicles:** crew one by tapping creatures. It can’t attack the turn you play it, but it can block.
- **What is a “battle”?** A rare kind of card you can attack like a player. If you have none in your decks, ignore the word.` },
  { id: 'stack', title: 'Responding: the stack', text: `- When a spell or ability is cast, the other player can **respond** with an instant or ability.
- Responses go on top of [[The stack|the stack]]. The **last one in happens first**.
- When both players pass without doing anything, the top thing happens.` },
  { id: 'win', title: 'Winning and losing', text: `- A player at **0 life** loses.
- A player who has to draw from an empty library loses.
- A player with **10 poison counters** loses (see [[Toxic]]).
- [[Commander]]: also loses after taking 21 combat damage from one commander.` },
  { id: 'commander', title: 'Commander rules', text: `- 100 cards including your **[[Commander|commander]]** (a legendary creature). Only 1 copy of each card except basic lands.
- Every card must use only your commander’s colours ([[Color identity|colour identity]]).
- Start at **40 life**. Your commander starts in the **command zone** and can be cast from there.
- Each time you cast it from the command zone again, it costs {2} more (commander tax).
- If your commander would go to the graveyard or exile, you may put it back in the command zone.
- 21 combat damage from a single commander = you lose.` },
  { id: 'card', title: 'Reading a card', text: `- **Top-right:** mana cost. **Middle:** type line (Creature — Elf Warrior). **Text box:** what it does.
- **Bottom-right:** power/toughness (creatures) or loyalty (planeswalkers).
- Text in *(brackets)* is reminder text that explains a [[Keyword|keyword]].
- The card always beats the rules: if a card says something different, do what the card says.` },
];

const MTG_WORDS = [
  { t: 'Tap', aka: ['tapped', '{T}', 'turn sideways'], g: 'basics', m: '\\btap|\\{T\\}', s: 'Turn a card sideways to use it (attacking, making mana, {T} abilities). A tapped card can’t be tapped again until it untaps.' },
  { t: 'Untap', g: 'basics', m: '\\buntap', s: 'Turn a tapped card upright again. Everything of yours untaps at the start of your turn.' },
  { t: 'Mana', aka: ['{W}', '{U}', '{B}', '{R}', '{G}', '{C}'], g: 'basics', m: '\\bmana\\b', s: 'What you pay costs with. Lands make it. White {W}, blue {U}, black {B}, red {R}, green {G}, colourless {C}. A number like {2} = any mana.' },
  { t: 'Mana value', aka: ['MV', 'converted mana cost'], g: 'basics', m: 'mana value', s: 'The total of a card’s mana cost. {2}{R}{R} has mana value 4.' },
  { t: 'Land', aka: ['lands', 'basic land'], g: 'basics', m: '\\blands?\\b', s: 'Makes mana. You can play one land per turn, in your main phase. Basic lands: Plains, Island, Swamp, Mountain, Forest.' },
  { t: 'Life', aka: ['life total'], g: 'basics', m: '\\blife\\b', s: 'You start at 20 (Commander 40). At 0 you lose. “Gain life” goes up, “lose life” goes down.' },
  { t: 'Library', g: 'places', m: '\\blibrary', s: 'Your deck during the game. Draw from the top. If you must draw from an empty library, you lose.' },
  { t: 'Graveyard', g: 'places', m: 'graveyard', s: 'Your discard pile, face-up. Dead creatures, used instants and sorceries, discarded cards go here.' },
  { t: 'Battlefield', aka: ['in play'], g: 'places', m: 'battlefield', s: 'Where permanents (lands, creatures, artifacts, enchantments, planeswalkers) are once they’re in play.' },
  { t: 'Exile', aka: ['exiled'], g: 'places', m: '\\bexile', s: 'Removed from the game, face-up. Exiled cards usually never come back, unless a card says so.' },
  { t: 'Command zone', g: 'places', m: 'command zone', s: 'Where your commander waits in Commander games. You can cast it from there.' },
  { t: 'Hand', g: 'places', m: '\\bhand\\b', s: 'Your cards in hand. At the end of your turn, discard down to 7.' },
  { t: 'Permanent', aka: ['permanents'], g: 'cards', m: '\\bpermanents?\\b', s: 'A card that stays on the battlefield: land, creature, artifact, enchantment, planeswalker, battle.' },
  { t: 'Creature', aka: ['creatures', 'power', 'toughness'], g: 'cards', m: '\\bcreatures?\\b', s: 'Attacks and blocks. Power (first number) is damage dealt, toughness (second) is damage it can take.' },
  { t: 'Instant', aka: ['instants'], g: 'cards', m: '\\binstants?\\b', s: 'A one-time spell you can cast any time, even on your opponent’s turn or during combat.' },
  { t: 'Sorcery', aka: ['sorceries'], g: 'cards', m: '\\bsorcer', s: 'A one-time spell you can only cast in your own main phase, when nothing else is happening.' },
  { t: 'Artifact', aka: ['artifacts'], g: 'cards', m: '\\bartifacts?\\b', s: 'A permanent object. Often colourless. Equipment and Treasure are artifacts.' },
  { t: 'Enchantment', aka: ['Aura', 'enchantments'], g: 'cards', m: '\\benchant', s: 'A permanent magic effect. An Aura is an enchantment attached to something (enchant creature).' },
  { t: 'Planeswalker', aka: ['loyalty'], g: 'cards', m: 'planeswalker|loyalty', s: 'A powerful ally with loyalty counters. Once per turn (in your main phase) use one loyalty ability: + adds loyalty, − removes it. Damage to it removes loyalty; at 0 loyalty it goes to the graveyard.' },
  { t: 'Legendary', aka: ['legend rule'], g: 'cards', m: 'legendary', s: 'You can only control one with the same name. If you get a second, choose one and put the other into the graveyard.' },
  { t: 'Token', aka: ['tokens', 'create'], g: 'cards', m: '\\btokens?\\b|\\bcreate', s: 'A permanent made by an effect, not a real card (use a marker). If it leaves the battlefield, it’s gone.' },
  { t: 'Spell', aka: ['cast'], g: 'cards', m: '\\bspells?\\b|\\bcast', s: 'A card while you’re casting it (on the stack). “Cast” = pay its cost and put it on the stack.' },
  { t: 'Ability', aka: ['abilities', 'activated ability', 'triggered ability'], g: 'timing', m: '\\babilit', s: 'What a permanent can do. “Cost: effect” = activated (you choose to use it). “When/Whenever/At” = triggered (happens by itself). Others just apply all the time.' },
  { t: 'The stack', aka: ['stack', 'respond'], g: 'timing', m: '\\bstack', s: 'Where spells and abilities wait to happen. The last one added happens first; the other player can respond in between.' },
  { t: 'Target', aka: ['targets'], g: 'timing', m: '\\btarget', s: 'Something you choose for a spell or ability when you cast it. If it’s gone or no longer valid, that part doesn’t happen.' },
  { t: 'Counter', aka: ['countered', '+1/+1 counter', 'counters'], g: 'timing', m: '\\bcounter', s: '1) “Counter target spell”: cancel it; it goes to the graveyard. 2) A counter (+1/+1, loyalty, poison…) is a marker put on something.' },
  { t: 'Enters', aka: ['enters the battlefield', 'ETB', 'when it enters'], g: 'timing', m: '\\benters', s: '“When this enters”: happens when it comes onto the battlefield.' },
  { t: 'Dies', aka: ['die'], g: 'timing', m: '\\bdies\\b', s: 'A creature dies when it goes from the battlefield to the graveyard (too much damage, destroyed, sacrificed).' },
  { t: 'Destroy', g: 'actions', m: '\\bdestroy', s: 'Put it into its owner’s graveyard. Indestructible stops it.' },
  { t: 'Sacrifice', g: 'actions', m: '\\bsacrific', s: 'Put one of your own permanents into the graveyard. You choose which; indestructible doesn’t stop it.' },
  { t: 'Discard', g: 'actions', m: '\\bdiscard', s: 'Put a card from your hand into your graveyard.' },
  { t: 'Draw', g: 'actions', m: '\\bdraws?\\b', s: 'Put the top card of your library into your hand.' },
  { t: 'Search your library', aka: ['tutor'], g: 'actions', m: 'search your library', s: 'Look through your whole library for a card the effect asks for, take it, then shuffle.' },
  { t: 'Reveal', g: 'actions', m: '\\breveal', s: 'Show a card to everyone, then put it where the effect says.' },
  { t: 'Return', aka: ['bounce'], g: 'actions', m: '\\breturn', s: 'Move a card back somewhere, usually to its owner’s hand (“return target creature to its owner’s hand”).' },
  { t: 'Attack', aka: ['attacking', 'attacker'], g: 'actions', m: '\\battack', s: 'In combat, tap a creature to send it at a player, planeswalker or battle.' },
  { t: 'Block', aka: ['blocking', 'blocker'], g: 'actions', m: '\\bblock', s: 'Put your untapped creature in front of an attacker. They deal damage to each other instead of the player.' },
  { t: 'Summoning sickness', g: 'actions', s: 'A creature can’t attack or use {T} abilities until you’ve had it since the start of your turn. Haste removes this.' },
  { t: 'Mulligan', g: 'actions', s: 'Shuffle your opening hand back, draw 7 new cards, then put 1 card on the bottom for each mulligan you took.' },
  { t: 'Control', aka: ['own', 'owner', 'controller'], g: 'basics', m: '\\bcontrol', s: 'You control what you have on the battlefield and the spells you cast. The owner is who the card belongs to.' },
  { t: 'Opponent', aka: ['each opponent'], g: 'basics', m: 'opponent', s: 'The other player (or players, in multiplayer). “Each opponent” = all of them.' },
  { t: 'X', g: 'basics', m: '\\{X\\}|\\bX\\b', s: 'A number you choose as you cast it, and pay that much extra mana.' },
  { t: 'Commander', aka: ['commander tax'], g: 'basics', m: '\\bcommander', s: 'Your deck’s leader in the Commander format: a legendary creature in the command zone. Casting it again costs {2} more each time.' },
  { t: 'Color identity', aka: ['colour identity'], g: 'basics', s: 'All the mana symbols on your commander. Every card in your Commander deck must fit inside them.' },
  ...Object.entries(MTG_KEYWORDS).map(([t, s]) => ({ t, g: 'keys', s, m: `(^|[^a-z])${t.toLowerCase()}([^a-z]|$)` })),
  { t: 'Cycling', aka: ['cycle'], g: 'keys', m: '\\bcycl(ing|e)\\b', s: 'Pay the cycling cost and discard this card from your hand: draw a card. Some cards do something extra when you cycle them (Dismantling Wave).' },
  { t: 'Crew', aka: ['Vehicle', 'vehicles', 'crewed'], g: 'keys', m: '\\bcrew(ed)?\\b|\\bvehicles?\\b', s: 'A Vehicle is an artifact that isn’t a creature until you crew it. Crew N: tap any of your untapped creatures with total power N or more; the Vehicle is an artifact creature until end of turn and can attack or block.' },
  { t: 'Phasing', aka: ['phase out', 'phases out', 'phased out'], g: 'keys', m: '\\bphas(e|es|ed|ing)\\b', s: 'A permanent that phases out (with everything attached) is treated as though it doesn’t exist until its controller’s next untap step, then phases back in. It doesn’t die or leave the battlefield, so removal can’t touch it.' },
  { t: 'Modified', aka: ['modifications', 'modification'], g: 'keys', m: '\\bmodifi(ed|cations?)\\b', s: 'A creature is modified if it has a counter on it, is equipped, or has an Aura you control attached to it.' },
  { t: 'Background', aka: ['Choose a Background'], g: 'cards', m: '\\bbackground\\b', s: 'A legendary enchantment type for Commander. A commander with “Choose a Background” can start with a Background as a second commander; otherwise you just cast it from your hand like any enchantment.' },
  { t: 'Keyword', aka: ['keywords'], g: 'keys', s: 'A word that stands for a longer rule (Flying, Trample…). Reminder text in brackets often explains it.' },
];

const MTG_GROUPS = [['basics', 'Basics'], ['places', 'Places'], ['cards', 'Card types'], ['keys', 'Keywords'], ['actions', 'Actions'], ['timing', 'Timing']];

// the words explained on the cards (js/qa.js) also stand here, unless there is an entry already
for (const [t, re, m] of MORE_WORDS) if (!MTG_WORDS.some(w => w.t.toLowerCase() === t.toLowerCase())) MTG_WORDS.push({ t, g: 'keys', m: re.source, s: m });

export const LEARN = {
  cyberpunk: { quick: CP_QUICK, steps: CP_STEPS, words: CP_WORDS, groups: CP_GROUPS, official: true },
  mtg: { quick: MTG_QUICK, steps: MTG_STEPS, words: MTG_WORDS, groups: MTG_GROUPS, official: false },
};

// ---------------------------------------------------------------- look-ups
const fold = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/[{}]/g, '');
const strip = s => String(s || '').replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (m, a, b) => b || a).replace(/\*\*/g, '');
const plain = s => fold(strip(s));

/** The word entry for a name or alternative name ("Lag", "lagging", "{Blocker}", "Blocker"). */
export function findWord(game, name) {
  const n = fold(name).trim();
  const words = LEARN[game]?.words || [];
  return words.find(w => fold(w.t) === n) || words.find(w => (w.aka || []).some(a => fold(a) === n)) || null;
}

/** Words + steps matching a search, best first. */
export function searchLearn(game, query) {
  const L = LEARN[game];
  const q = fold(query).trim();
  if (!L || q.length < 2) return { words: [], steps: [] };
  const STOPW = new Set(['how', 'many', 'what', 'does', 'do', 'the', 'a', 'an', 'is', 'can', 'i', 'my', 'to', 'of', 'in', 'when', 'it']);
  const terms = q.split(/\s+/).filter(x => x.length > 1 && !STOPW.has(x));
  const score = (head, alts, body) => {
    const h = fold(head);
    let s = h === q ? 100 : h.startsWith(q) ? 60 : h.includes(q) ? 40 : 0;
    if ((alts || []).some(a => fold(a) === q)) s = Math.max(s, 70);
    else if ((alts || []).some(a => fold(a).startsWith(q))) s = Math.max(s, 35);
    const text = plain(`${head} ${(alts || []).join(' ')} ${body}`);
    const hits = terms.filter(t => text.includes(t)).length;
    if (!s && hits < terms.length) return 0;
    return s + hits * 5 + (text.includes(q) ? 10 : 0);
  };
  const words = L.words.map(w => [score(w.t, w.aka, `${w.s} ${w.d || ''}`), w]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const steps = L.steps.map(st => [score(st.title, [], st.text), st]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  return { words, steps };
}

/** Words a card's rules text uses, in glossary order (for the card page). */
export function wordsOnCard(game, text) {
  if (!text) return [];
  const words = LEARN[game]?.words || [];
  const skip = new Set(['Unit', 'Legend', 'Gear', 'Program', 'Friendly', 'Hand', 'Deck', 'Field', 'Gig', 'Play', 'Power', 'Value', 'Cost', 'Draw',
    'Creature', 'Spell', 'Land', 'Control', 'Opponent', 'Mana', 'Hand', 'Permanent', 'Library', 'X', 'Trigger', 'You may', 'Up to', 'Can’t']);
  const body = text.replace(/\([^)]*\)/g, ' ');   // reminder text in brackets only explains a keyword
  const found = words.filter(w => w.m && !skip.has(w.t) && new RegExp(w.m, 'i').test(w.g === 'keys' ? text : body));
  return [...found.filter(w => w.g === 'keys'), ...found.filter(w => w.g !== 'keys')];
}

/** Glossary as searchable passages for Claude (kind "guide"), so its answers use the same simple words. */
export function guidePassages(game) {
  return (LEARN[game]?.words || []).map(w => ({ kind: 'guide', section: 'Deckscan glossary (plain words)', no: '',
    text: `${w.t.replace(/[{}]/g, '')}: ${strip(w.s)}${w.d ? ' ' + strip(w.d) : ''}${w.rule ? ` (official rules ${w.rule})` : ''}`.replace(/\s+/g, ' ') }));
}
