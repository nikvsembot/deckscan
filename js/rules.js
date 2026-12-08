// What a card does: rules text formatting, a small Magic keyword glossary, and the "Ask Claude" prompt.
import { html } from '../vendor/ui.mjs';
import { fullName, GAMES } from './data.js';

// Magic keywords (short reminder text). Cards' own text always wins; Claude answers anything else.
export const MTG_KEYWORDS = {
  Flying: "Can't be blocked except by creatures with flying or reach.",
  Reach: 'Can block creatures with flying.',
  Trample: 'Combat damage beyond what its blockers need to die goes to the player or planeswalker it attacks.',
  Deathtouch: 'Any amount of damage it deals to a creature is enough to destroy that creature.',
  Lifelink: 'Damage it deals also makes you gain that much life.',
  Vigilance: "Attacking doesn't cause it to tap.",
  Haste: 'Can attack and use {T} abilities the turn it comes under your control.',
  Menace: "Can't be blocked except by two or more creatures.",
  'First strike': 'Deals combat damage before creatures without first strike.',
  'Double strike': 'Deals both first-strike and regular combat damage.',
  Hexproof: "Can't be the target of spells or abilities your opponents control.",
  Indestructible: "Damage and \"destroy\" effects don't destroy it.",
  Ward: 'When an opponent targets it with a spell or ability, that is countered unless they pay the ward cost.',
  Flash: 'You may cast it any time you could cast an instant, even on your opponent\'s turn.',
  Defender: "Can't attack.",
  Prowess: 'Whenever you cast a noncreature spell, it gets +1/+1 until end of turn.',
  Scry: 'Look at the top N cards of your library; put any of them on the bottom and the rest back on top in any order.',
  Surveil: 'Look at the top N cards of your library; put any of them into your graveyard and the rest back on top in any order.',
  Mill: 'Put the top N cards of a library into its owner\'s graveyard.',
  Equip: 'Pay the cost to attach this Equipment to a creature you control. Only when you could cast a sorcery.',
  Flashback: 'You may cast this card from your graveyard for its flashback cost; then exile it.',
  Convoke: 'Your creatures can help cast it: each creature you tap pays for {1} or one mana of its colour.',
  Cascade: 'When you cast it, exile cards from the top of your library until you hit a cheaper nonland card; you may cast that card for free.',
  Kicker: 'You may pay an extra cost as you cast it to get the extra effect.',
  Toxic: 'Players dealt combat damage by it also get N poison counters (10 poison counters lose the game).',
  Proliferate: 'Choose any number of permanents and/or players; give each another counter of each kind already there.',
  Ravenous: 'Enters with X +1/+1 counters. If X is 5 or more, draw a card when it enters.',
  Squad: 'As you cast it, pay the squad cost any number of times; when it enters, create that many token copies of it.',
  Landfall: 'Triggers whenever a land enters the battlefield under your control.',
  Converge: 'Counts how many colours of mana were spent to cast the spell.',
  Treasure: 'A Treasure is an artifact token: {T}, sacrifice it: add one mana of any colour.',
  Food: 'A Food is an artifact token: {2}, {T}, sacrifice it: gain 3 life.',
  Clue: 'A Clue is an artifact token: {2}, sacrifice it: draw a card.',
};

export function keywordsIn(text) {
  return Object.keys(MTG_KEYWORDS).filter(k => new RegExp(`(^|[^a-z])${k}([^a-z]|$)`, 'i').test(text || ''));
}

/** Rules text with Magic symbols ({T}, {2}{U}) shown as small badges. */
/** Card rules text. link(part) can turn plain text into links; onSym(keyword) makes symbols tappable. */
export function RulesText({ text, link = null, onSym = null }) {
  const lines = String(text || '').split(/\n/);
  return html`<div class="rules">${lines.map(l => html`<p>${l.split(/(\{[^}]+\})/).map(part => {
    const m = part.match(/^\{([^}]+)\}$/);
    if (!m) return link ? link(part) : part;
    const cls = `sym sym-${m[1].replace(/[^A-Za-z0-9]/g, '')}`, label = m[1] === 'T' ? '↷' : m[1];
    return onSym && m[1].length > 1 ? html`<button class=${cls + ' sym-btn'} onClick=${() => onSym(m[1])}>${label}</button>` : html`<span class=${cls}>${label}</span>`;
  })}</p>`)}</div>`;
}

export function cardFacts(c) {
  return c.game === 'mtg'
    ? [c.tl, c.mc && `mana cost ${c.mc}`, c.pw != null && `${c.pw}/${c.tough}`].filter(Boolean).join(', ')
    : [`${c.c} ${c.t}`, c.cost != null && `cost ${c.cost}`, c.pw != null && `power ${c.pw}`, c.ram != null && `RAM ${c.ram}`, c.tags?.length && c.tags.join('/')].filter(Boolean).join(', ');
}

export function askPrompt(c, text, question) {
  const game = GAMES[c.game || 'cyberpunk'].name;
  return [
    `I'm playing ${game === 'Cyberpunk' ? 'the Cyberpunk TCG (trading card game)' : 'Magic: The Gathering'}. Help me with this card.`,
    `Card: ${fullName(c)} — ${cardFacts(c)}`,
    `Rules text:\n${text || '(not available)'}`,
    question?.trim() ? `My question: ${question.trim()}` : 'Explain what it does in simple words, with an example of when to play it.',
    game === 'Cyberpunk' ? "If the answer depends on Cyberpunk TCG rules you're not sure about, say so." : '',
  ].filter(Boolean).join('\n\n');
}
