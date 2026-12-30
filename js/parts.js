// "When, and what it costs" (30 Dec 2026; the user, on Cranial Plating: "What's the difference in equip and attach? And
// why they have different cost?", then: "Still missing info. Fix that for all cards"). Every ability on a card, one row
// each: what you pay, when you may use it, how often. Read from the card's own text, so new cards get it by themselves.
const noRem = l => l.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
const cut = (s, n = 58) => { s = s.trim().replace(/[.:]$/, ''); if (s.length <= n) return s; const x = s.slice(0, n), i = x.lastIndexOf(' '); return x.slice(0, i > 24 ? i : n).replace(/[,;:. ]+$/, '') + ' …'; };
const cap = s => s && s[0].toUpperCase() + s.slice(1);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ───────── Magic
const FULL = 'Any time, also during an attack or in your opponent’s turn.', MAIN = 'Only in your own main phase, not during an attack.', MANY = 'As often as you can pay.';
// keywords with a price behind them: what the price is for, and when
const PRICE = [
  [/^Equip\b/i, (m, l) => { const w = l.match(/^Equip ([a-z][^{—]*?)\s*(\{|—)/i)?.[1]; return `You pay it to put this on ${w ? `a ${w} of yours` : 'a creature of yours'}, or to move it to another one. ${MAIN} ${MANY}`; }],
  [/^Reconfigure\b/i, () => `You pay it to put this on another creature of yours, or to take it off again. ${MAIN}`],
  [/^Crew (\d+)/i, m => `No mana: tap creatures of yours with ${m[1]} or more power together, then it’s a creature until end of turn. Any time, so before you attack or before you block. Creatures that just came in may help.`],
  [/^(Basic land|[A-Z][a-z]+)cycling\b/, m => `From your hand: pay it and discard this card, then take ${/basic/i.test(m[1]) ? 'a basic land' : `a ${m[1]} card`} from your library. ${FULL}`],
  [/^Cycling\b/i, () => `From your hand: pay it and discard this card, then draw a card. ${FULL}`],
  [/^Unearth\b/i, () => `From your graveyard: it comes back for this turn, can attack right away and is exiled at the end. ${MAIN} Only once.`],
  [/^Encore\b/i, () => `From your graveyard, you exile it for this. ${MAIN} Only once.`],
  [/^(Flashback|Harmonize)\b/i, () => 'From your graveyard, one more time, for this price instead of the normal one. After that it’s exiled. Same moments as when you cast it from your hand.'],
  [/^Escape\b/i, () => 'From your graveyard, for this price instead of the normal one. Same moments as when you cast it from your hand. You can do it again later if you can pay again.'],
  [/^Retrace\b/i, () => 'From your graveyard: the normal price, plus you discard a land card. Same moments as from your hand, as often as you can pay.'],
  [/^Mayhem\b/i, () => 'From your graveyard, but only in the turn you discarded it. You pay this instead of the normal price, at the moments you could cast it from your hand.'],
  [/^(Kicker|Bargain|Casualty|Teamwork)\b/i, () => 'An extra you may add while you cast it. You pay it on top of the normal price. Without it the card still works, just without the extra part.'],
  [/^(Multikicker|Replicate|Squad)\b/i, () => 'An extra you may add while you cast it, on top of the normal price, and as many times as you can pay.'],
  [/^Spree\b/i, () => 'You pay the normal price plus the price of every line you choose, at least one.'],
  [/^Overload\b/i, () => 'You may pay this instead of the normal price. Then it hits every one it could have targeted, not only one.'],
  [/^Miracle\b/i, () => 'You may pay this instead of the normal price, but only right when you draw it, as your first card of that turn.'],
  [/^Madness\b/i, () => 'You may pay this instead of the normal price at the moment you discard it, whenever that is.'],
  [/^Suspend\b/i, () => 'From your hand, when you could cast it: pay this small price, exile it and wait. In each of your turns one counter comes off, at the last one you cast it for free.'],
  [/^(Web-slinging|Sneak|Ninjutsu)\b/i, (m) => (/web/i.test(m[1]) ? 'You may pay this instead of the normal price, if you also take a tapped creature of yours back to your hand.' : 'You may pay this instead of the normal price, during your attack: after your opponent has chosen blockers, you take an unblocked attacker back to your hand. This one comes in attacking.')],
  [/^(Evoke|Dash|Blitz|Warp|Impending|Prototype|Spectacle)\b/i, () => 'You may pay this instead of the normal price when you cast it.'],
  [/^Bestow\b/i, () => 'You may pay this instead of the normal price. Then it goes onto a creature as an Aura. When that creature leaves, this one stays as a creature.'],
  [/^Morph\b/i, () => 'You may play it face-down for {3} as a 2/2. Pay this price any time to turn it face-up.'],
  [/^Ward\b/i, () => 'Your opponent pays it, not you: every time they target this. If they don’t, their spell or ability is countered.'],
  [/^Echo\b/i, () => 'You pay it once, at the start of your next turn. If you don’t, you have to sacrifice it.'],
  [/^Cumulative upkeep\b/i, () => 'You pay it at the start of each of your turns, and every time once more than the last time. If you don’t, you sacrifice it.'],
];
function payWords(cost, own) {
  return cost.split(/,\s*(?![^{]*\})/).map(x => x.trim()).filter(Boolean).map(x => {
    if (/^\{T\}$/.test(x)) return 'tap it'; if (/^\{Q\}$/.test(x)) return 'untap it';
    if (/^\{/.test(x)) return x.replace(/, *$/, '');
    if (/^Sacrifice this\b/i.test(x) || (own.test(x) && /^Sacrifice/i.test(x))) return 'sacrifice it';
    if (/^Exile this card from your graveyard/i.test(x)) return 'exile it from your graveyard'; if (/^Discard this card/i.test(x)) return 'discard it from your hand';
    if (own.test(x) && /^(Exile|Return)/i.test(x)) return x[0].toLowerCase() + x.slice(1).replace(own, 'it').replace(/this (card|creature|artifact|enchantment|land|permanent)/i, 'it');
    return x[0].toLowerCase() + x.slice(1);
  }).join(', ');
}
const COST = /^(\{[^}]+\}|[+−-]?\d+$|[−-]X$|Tap |Untap |Sacrifice |Discard |Pay |Exile |Remove |Return |Reveal |Put |Mill |Collect )/i;
function activated(l, raw, tl, own, haste) {
  const m = l.match(/^([^:"“”]{1,110}?): ?(.+)$/); if (!m || !COST.test(m[1].trim())) return null;
  const cost = m[1].trim(), eff = m[2];
  if (/^[+−-]?\d+$|^[−-]X$/.test(cost)) return { loyal: true, k: `${cost}: ${eff}`, cost };
  if (/^Level \d/.test(eff)) return { k: `${cost}: ${cut(eff)}`, a: `You pay ${cost} once and get what stands under it, for good. ${MAIN} One level after the other.` };
  const out = [], tap = /\{T\}/.test(cost), gone = /Sacrifice this|Exile this|Discard this/i.test(cost) || (own.test(cost) && /Sacrifice|Exile/i.test(cost));
  out.push(`You pay: ${payWords(cost, own)}.`);
  if (/Exile this card from your graveyard/i.test(cost) || /return this card from your graveyard/i.test(eff)) out.push('Works while this card is in your graveyard.'); else if (/Discard this card/i.test(cost)) out.push('Works from your hand.');
  const only = [...raw.matchAll(/Activate (?:this ability |each [a-z-]+ ability )?only ([^.)]+)/gi)].map(x => x[1]).join(' and ');
  const mana = /^Add /.test(eff) && !/target/i.test(eff);
  if (/as a sorcery/i.test(only) || /^Channel/.test('')) out.push(MAIN);
  else if (/during your turn/i.test(only)) out.push('Only in your own turn, also during your attack.');
  else if (/during combat|declare/i.test(only)) out.push('Only during an attack.');
  else out.push(mana ? 'Any time you need the mana.' : FULL);
  const cond = only.match(/\bif ([^,]+?)(?= and only| and only once|$)/i); if (cond) out.push(`Only if ${cond[1].replace(/^you /, 'you ')}.`);
  if (/once each turn|once per turn/i.test(only)) out.push('Once per turn.'); else if (/only once|^once\b/i.test(only) || /\bonce$/i.test(only)) out.push('Only one time, as long as it stays on the table.');
  else if (/^Transform /i.test(eff)) out.push('Then it’s turned over, so one time.');
  else if (gone) out.push('Only once, after that it’s gone.');
  else if (tap) out.push(`Once, then it stays tapped until your next turn.${/Creature/.test(tl) && !haste ? ' Not in the turn it comes in.' : ''}`);
  else out.push(MANY);
  return { k: `${cost}: ${eff}`, a: out.join(' '), paid: true, tap, mana };
}
function timed(l) {
  const once = /(only once each turn|for the first time (each|this) turn|first time [^.]*each turn|once each turn)/i.test(l), may = /\byou may\b/i.test(l), out = [];
  const pay = l.match(/(?:you may pay|unless you pay|if you pay) (\{[^ ,.]+\}|\d+ life)/i);
  if (/^At the beginning/i.test(l)) {
    if (/of your next/i.test(l)) out.push('By itself, one time, in your next turn.');
    else if (/^At the beginning of (combat on your turn|your |the first|each of your)/i.test(l)) out.push('By itself, in each of your turns, not in your opponent’s.');
    else if (/^At the beginning of (each|every)( player['’]s)? |^At the beginning of the /i.test(l) && !/each opponent|enchanted/i.test(l)) out.push('By itself, in every turn, yours and your opponent’s.');
    else if (/each opponent['’]s/i.test(l)) out.push('By itself, in each of your opponents’ turns.');
    else out.push('By itself, at that moment.');
  } else if (/^When (this|[^,]*?) enters?(?! or)[^,]*,/i.test(l) && !/another|you control enter/i.test(l.split(',')[0])) out.push('By itself, once, when it comes in.');
  else if (/^When /i.test(l)) out.push('By itself, when that happens.');
  else out.push(/attacks?\b|combat|\byour (turn|upkeep|end)|you (attack|draw|play a land)|during/i.test(l.split(',')[0]) ? 'By itself, every time that happens.' : 'By itself, every time that happens, no matter whose turn it is.');
  if (once) out.push('Only the first time in each turn.');
  if (pay) out.push(/unless/i.test(pay[0]) ? `You pay ${pay[1]}, or you take what it says.` : `You may pay ${pay[1]} for it each time.`); else out.push('It costs nothing.');
  if (may && !pay) out.push('The part after “you may” you can skip.');
  if (/(return|cast) (this card|it) from your graveyard/i.test(l) && !/dies/i.test(l)) out.push('Works while this card is in your graveyard.');
  if (/in the command zone or on the battlefield/i.test(l)) out.push('Also while it’s still in the command zone.');
  return out.join(' ');
}
function always(l, tl) {
  if (/^(This spell costs|Affinity|As an additional cost|If you (control|cast)[^.]*this spell|You may (cast|pay)[^.]*(this (spell|card)|rather than))/i.test(l)) return 'It counts while you cast it.';
  if (/^This spell /i.test(l)) return 'It counts while you cast it.';
  if (/(cast|return|play) (this card|it) from your graveyard|if this card is in your graveyard/i.test(l)) return 'Works while this card is in your graveyard.';
  if (/enters? prepared/i.test(l)) return 'One time, as it comes in.';
  if (/in the command zone or on the battlefield/i.test(l)) return 'All the time, also while it’s still in the command zone. It costs nothing.';
  if (/^Enchant /.test(l)) return 'What you may put it on. You choose it when you cast it.';
  if (/^(This|It|As |[A-Z][^.]{1,40}) ?(enters|[^.]{0,40} enters) (tapped|with|the battlefield tapped|as a)|^As (this|an|[A-Z])[^,]* enters/i.test(l)) return 'One time, as it comes in.';
  if (/^Equipped creature/i.test(l)) return 'All the time, for the creature that wears it. It costs nothing.';
  if (/^Enchanted /i.test(l)) return 'All the time, as long as it’s attached. It costs nothing.';
  if (/^(During|On) your turn|^As long as it['’]s your turn/i.test(l)) return 'All the time, but only in your own turn. It costs nothing.';
  if (/^As long as|as long as/i.test(l)) return 'By itself, for as long as that’s true. When it stops being true, this stops too.';
  if (/^(Once (during each of your|each)|Once per)/i.test(l)) return 'One time per turn, you choose when.';
  if (/^If /i.test(l)) return 'By itself, every time. It costs nothing.';
  if (/^You may (play|cast)/i.test(l)) return 'All the time while it’s on the table. You still cast things only when you normally could, and you still pay for them unless it says free.';
  if (/^You may look/i.test(l)) return 'Whenever you like, while it’s on the table.';
  return 'All the time while it’s on the table. It costs nothing.';
}
const KW = /^(Flying|Reach|Trample|First strike|Double strike|Deathtouch|Lifelink|Vigilance|Haste|Menace|Indestructible|Hexproof|Flash|Defender|Shroud|Prowess|Convoke|Cascade|Storm|Delve|Improvise|Devoid|Shadow|Skulk|Changeling|Infect|Wither|Fear|Intimidate|Protection|Rebound|Split second|Ascend|Gravestorm|Demonstrate|Paradigm|Exalted|Evolve|Extort|Increment|Melee|Battle cry|Myriad|Living weapon|Ravenous|Devour|Backup|Persist|Undying|Toxic|Annihilator|Partner|Choose a Background|Ward\b.*|Decayed|Umbra armor|Totem armor|Hideaway)\b/i;
function mtgParts(c, text) {
  if (/^Basic Land/.test(c.tl || '')) return [];
  const names = String(c.n || '').split(' // '), types = String(c.tl || '').split(' // '), rows = []; let face = 0, loyal = false;
  const haste = /(^|\n|, )haste\b/i.test(noRem(text));
  for (const raw0 of String(text || '').split('\n')) {
    let raw = raw0.trim(); if (!raw) continue;
    if (/^\/\/ /.test(raw)) { face = 1; raw = raw.slice(3); }
    for (const n of [names[face], names[0]]) if (n && raw.startsWith(n + ': ')) raw = raw.slice(n.length + 2);
    let l = noRem(raw); if (!l || /^•/.test(l) || /^[+−-]?\d+\/\d+$|^LEVEL|^STATION/i.test(l)) continue;
    const tl = types[face] || types[0] || '', spell = /Instant|Sorcery/.test(tl), short = (names[face] || '').split(',')[0], own = new RegExp(`(${esc(names[face] || '~~')}|${esc(short || '~~')})`);
    if (/^(I|V|X)+(, (I|V|X)+)* —/.test(l)) continue;                      // Saga chapters have their own answer
    const p = PRICE.map(([re, f]) => [l.match(re), f]).find(x => x[0]);
    if (p && !/^(Ward)\b/i.test(l) && l.length < 90 && (/[{\d—]/.test(l) || /^(Bargain|Retrace|Spree)/i.test(l))) { rows.push({ k: cut(l), a: p[1](p[0], l), paid: true }); continue; }
    const aw = l.match(/^([A-Z][A-Za-z'’\- ]{2,34}) — (?=\S)/); let from = ''; if (aw) { l = l.slice(aw[0].length); if (/^Channel$/.test(aw[1])) from = ' From your hand, not from the table.'; }
    const act = activated(l, raw, tl, own, haste);
    if (act?.loyal) { if (!loyal) { loyal = true; rows.push({ k: 'The + and − abilities', a: 'One of them per turn, only in your own main phase, also right in the turn it comes in. “+” adds that many loyalty counters, “−” takes them away. At 0 it goes to the graveyard.', paid: true }); } continue; }
    if (act) { rows.push({ ...act, k: cut(act.k), a: act.a + from }); continue; }
    if (KW.test(l) && l.length < 80 && !/\./.test(l)) continue;
    if (spell) { if (/^(As an additional cost|This spell costs|You may (cast|pay)[^.]*(this|rather))/i.test(l)) rows.push({ k: cut(l), a: 'It counts while you cast it.' }); continue; }
    if (/^(When|Whenever|At the beginning)\b/i.test(l)) { rows.push({ k: cut(l), a: timed(l), ev: true }); continue; }
    rows.push({ k: cut(l), a: always(l, tl) });
  }
  // a plain land, or a card whose only line is always on: nothing to explain
  if (!rows.some(r => r.paid && !r.mana || r.ev) && rows.length < 2) return [];
  if (/^Land|Land$/.test(c.tl || '') && rows.every(r => r.mana || /tapped|comes in/.test(r.a + r.k))) return [];
  return rows;
}

// ───────── Cyberpunk
function cpParts(c, text) {
  const rows = [], where = c.t === 'Gear' ? 'while a Unit or Legend wears it' : c.t === 'Legend' ? 'while this Legend is face-up' : 'while it’s on the table';
  let choose = false;
  for (const raw of String(text || '').split('\n')) {
    let l = noRem(raw); if (!l || /^["“]/.test(l) || /^\[Fl/.test(l)) continue;
    const ch = l.match(/^\[(CHROME \d|BREACH)\]\s*/i); if (ch) l = l.slice(ch[0].length);
    const tags = []; let m, eddies = null, rest = l;
    while ((m = rest.match(/^(\{([A-Za-z ]+)\}|(\d) €\$)[,:]?\s*/))) { if (m[2]) tags.push(m[2]); else eddies = +m[3]; rest = rest.slice(m[0].length); }
    if (choose && !tags.length && eddies == null) continue;                 // the choices under "Choose one effect"
    choose = /choose one effect/i.test(l);
    const T = n => tags.some(x => x.toLowerCase() === n), more = ch && /chrome/i.test(ch[1]) ? ` Only with ${ch[1].match(/\d/)[0]} or more Gears on it.` : '';
    let a = null;
    if (T('go solo')) a = 'You pay this Legend’s cost, in your own turn. It comes onto the table ready and can attack right away.';
    else if (T('blocker') && !rest) a = `Free. In your rival’s turn, when they attack: you turn ${c.t === 'Gear' ? 'the Unit that wears it' : 'it'} sideways and it takes the attack.`;
    else if (T('adrenaline') && !rest) a = 'All the time. It can attack in the turn it’s played.';
    else if (T('spend') || eddies != null && !/^Play this/.test(rest)) a = `You pay: ${[eddies != null && `${eddies} €$`, T('spend') && (c.t === 'Gear' ? 'turn the Unit or Legend that wears it sideways' : 'turn it sideways')].filter(Boolean).join(' and ')}. In your own turn, any time you could play a card${T('quick') ? ', and also in your rival’s turn, right after they declare an attack' : ''}. ${c.t === 'Legend' ? 'Also in the turn you Call it.' : c.t === 'Unit' ? 'Not in the turn it’s played.' : 'A Unit can’t do it in the turn it’s played.'} You can do it again when it’s upright again.`;
    else if (T('call')) a = 'By itself, one time, when you flip it by Calling it.';
    else if (T('play')) a = `By itself, one time, when you play it${c.t === 'Legend' ? ' onto the table' : ', also when you play it for free'}.${T('attack') ? ' And again every time it attacks.' : ''}`;
    else if (T('attack')) a = 'By itself, every time it attacks. It costs nothing.';
    else if (T('defeated')) a = 'By itself, when it’s defeated. It costs nothing.';
    else if (c.t === 'Program') continue;
    else if (/^(When|Whenever|At the (end|start)|The (first|next) time)/i.test(l)) a = `By itself, ${/first time/i.test(l) ? 'the first time in each turn' : /^At the/i.test(l) ? `at the ${/^At the start/i.test(l) ? 'start' : 'end'} of each of your turns` : 'every time that happens'}, ${where}. It costs nothing.${/\byou may\b/i.test(l) ? ' The part after “you may” you can skip.' : ''}`;
    else if (/^During your turn/i.test(l)) a = `All the time in your own turn, ${where}. It costs nothing.`;
    else if (/^Play this/i.test(l)) a = 'It counts at the moment you play it.';
    else { const pm = l.match(/you may pay (\d €\$)/i); a = pm ? `By itself, every time that happens, ${where}. You may pay ${pm[1]} for it each time.` : `All the time, ${where}. It costs nothing.`; }
    rows.push({ k: cut(l.replace(/\s*[:]\s*$/, '')), a: a + more, paid: T('spend') });
  }
  return rows.length > 1 || rows.some(r => r.paid) ? rows : [];
}
/** [{ k: the start of the ability as printed, a: when, what it costs, how often }] */
export const partsFor = (game, c, text) => { if (!c || !text) return []; const L = game === 'cyberpunk' ? cpParts(c, text) : mtgParts(c, text); return L.filter((r, i) => L.findIndex(q => q.k === r.k) === i); };
