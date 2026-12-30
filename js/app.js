import { OnlineView, parsePlay, invites, watchInvites, homeOrientation } from './online/view.js';
import { html, render, useState, useEffect, useMemo, useRef, useCallback } from '../vendor/ui.mjs';
import {
  db, loadData, loadMatcher, cardOf, fullName, setName, setShort, prLabel, price, eur, cmLink, cheapest, pricesDate,
  preferredMember, imageUrl, CM_SEARCH, GAMES, hasGame, gameOf,
  loadHistory, historyOf, collectionSeries, baseIndex, priceChanges, shortDate, loadTexts, loadExplain, loadSuggested,
  loadNews, loadNewsPost, EDITIONS, editionOf,
} from './data.js';
import { RulesText, askPrompt, cardFacts } from './rules.js';
import { askClaude, askRules, freePrompt, aiKey, setAiKey, aiModel, setAiModel, aiSpent, AI_MODELS, HAIKU, SONNET, autoModel, loadRules, searchRules, gameName } from './ai.js';
import { listChats, saveChat, deleteChat, clearChats, onChats, newChatId, chatTitle, chatPreview, similarChats } from './asks.js';
import { store } from './store.js';
import { sync, initSync, signIn, signInWithGoogle, signOutUser, signInLogLines, startSharing, stopSharing, removeMember, joinLibrary, leaveLibrary, inviteLink, parseInvite } from './sync.js';
import { Scanner } from './scanner.js';
import { checkDeck, ownedByCard, deckNeeds, MTG_FORMATS, isCommanderCard, copyLimit, deckGame, deckColorSplit } from './decks.js';
import { exportText, parseDeck, deckText, hasGuide, splitGuide, guideToText, guideRequestText, deckLink, readDeckLink, deckShareText } from './share.js';
import { THEMES, DEFAULT_THEME, themeFor, applyTheme } from './theme.js';
import { LEARN, findWord, searchLearn, wordsOnCard } from './learn.js';
import { keyExample } from './qa.js';
import { GoodToKnow } from './qa-view.js';
import { GameView, gameInProgress } from './game.js';
import { LifeView, lifeInProgress } from './lifegame.js';
import { MicButton, voiceOK, matchCards, parseCardWords } from './voice.js';
import { packs, onPacks, activePack, startPack, cancelPack, finishPack, saveBuy, deletePack, updatePack, loadFx, fxNow, paidEur, toEur, money as cash, CATALOG, KINDS, KIND_ICON, kindOf } from './packs.js';
import { twoSided, sameCard, isBack, turnCard, useSides, backFace } from './sides.js';
import { deckKey, placeKey, cleanPlace, placeLabel, locOf, cardPlaces, moveCopies, deckWant, boxStatus, allPlaces } from './places.js';

// ---------------------------------------------------------------- helpers
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const COLORS = { Red: '#ff4655', Blue: '#3d8bff', Green: '#2fd27a', Yellow: '#ffd23f',
  White: '#efe6c8', Black: '#a99cc0', Multi: '#d9b44a', Colorless: '#9aa3ad', Land: '#a08b6c' };
const GAME_COLORS = { cyberpunk: ['Red', 'Blue', 'Green', 'Yellow'], mtg: ['White', 'Blue', 'Black', 'Red', 'Green', 'Multi', 'Colorless'] };
const GAME_TYPES = { cyberpunk: ['Legend', 'Unit', 'Program', 'Gear'], mtg: ['Creature', 'Instant', 'Sorcery', 'Enchantment', 'Artifact', 'Planeswalker', 'Land'] };
const TYPES = GAME_TYPES.cyberpunk;
const cx = (...a) => a.filter(Boolean).join(' ');

function useStore() {
  const [s, setS] = useState(store.state);
  useEffect(() => store.subscribe(setS), []);
  return s;
}
function useSync() {
  const [, force] = useState(0);
  useEffect(() => sync.on(() => force(x => x + 1)), []);
  return sync;
}

let toastFn = () => {};
export const toast = (msg, opts) => toastFn(msg, opts);

let audioCtx = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'square'; o.frequency.value = 1320;
    g.gain.setValueAtTime(0.05, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.09);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.1);
  } catch { /* no audio */ }
}

const Icon = ({ name, size = 22 }) => {
  const p = {
    turn: 'M4 11a8 5 0 0 1 14-3M20 13a8 5 0 0 1-14 3M18 4v4h-4M6 20v-4h4',
    scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10',
    library: 'M5 4h4v16H5zM10 4h4v16h-4zM15.5 4.5l3.8 1-3.6 14.5-3.8-1',
    decks: 'M7 3h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM3 7v12a2 2 0 0 0 2 2h10',
    settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    news: 'M4 5h12v14a1 1 0 0 0 1 1H6a2 2 0 0 1-2-2zM16 9h3a1 1 0 0 1 1 1v8a2 2 0 0 1-2 2h-1M7 9h6M7 12.5h6M7 16h4',
    torch: 'M9 2h6l-1 7h3l-8 13 2-9H7z',
    pause: 'M8 5v14M16 5v14',
    play: 'M7 4l13 8-13 8z',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    x: 'M6 6l12 12M18 6L6 18',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
    ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
    copy: 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
    share: 'M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7',
    check: 'M5 12l5 5L20 7',
    prices: 'M3 20h18M5 16l4-5 4 3 6-8M15 6h4v4',
    ask: 'M4 5h16v11H9l-5 4zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.4M12 15v.01',
    chats: 'M3 4h13v9H7.5L3 16.5zM8 16.5h8.5L21 20V8.5h-5M6.5 7.5h6M6.5 10h4',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    game: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
    online: 'M2 7h8v12H2zM14 5h8v12h-8zM10 12h4M6 3v2M18 19v2',
    rules: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7.5h6M9 11h4',
    chev: 'M9 6l6 6-6 6',
    menu: 'M4 7h16M4 12h16M4 17h16',
    packs: 'M4 7.5l8-4 8 4v9l-8 4-8-4zM4 7.5l8 4 8-4M12 11.5v9M8 5.5l8 4',
  }[name];
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${p} /></svg>`;
};

// ---------------------------------------------------------------- shared UI
/** The round button that turns a card over; only on cards with a picture on both sides. A span, because pictures often sit in buttons. */
function TurnBtn({ pid, label }) {
  useSides();
  if (!twoSided(pid) || !store.state.settings.images) return null;
  const go = e => { e.stopPropagation(); e.preventDefault(); turnCard(pid); };
  return html`<span class=${cx('turn-btn', label && 'long')} role="button" tabindex="0" aria-label="Turn the card over" title="Turn the card over" onClick=${go} onKeyDown=${e => { if (e.key === 'Enter' || e.key === ' ') go(e); }}><${Icon} name="turn" size=${label ? 16 : 14} />${label ? ` ${label}` : ''}</span>`;
}
function Thumb({ pid, big = false, small = false }) {
  const ref = useRef(null);
  useSides();
  const back = isBack(pid), side0 = useRef(back);
  const [src, setSrc] = useState(null);
  const [tries, setTries] = useState(0);
  const turned = side0.current !== back || side0.moved; if (turned) side0.moved = true;
  const on = store.state.settings.images;
  useEffect(() => {
    if (!on || !pid) return;
    let alive = true;
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const u = await imageUrl(pid, back);
      if (alive) setSrc(u);
    }, { rootMargin: '200px' });
    if (ref.current) io.observe(ref.current);
    return () => { alive = false; io.disconnect(); };
  }, [pid, on, tries, back]);
  const c = cardOf(pid);
  return html`<div ref=${ref} class=${cx('thumb', big && 'big', small && 'small')} style=${{ '--c': COLORS[c?.c] || '#666' }}>
    ${src ? html`<img key=${src} class=${turned ? 'turned' : ''} src=${src} alt=${fullName(c)} loading="lazy" onError=${() => { setSrc(null); if (tries < 1) setTries(tries + 1); }} />`
      : html`<span>${(c?.n || '?').slice(0, 2)}</span>`}${on && twoSided(pid) ? html`<${TurnBtn} pid=${pid} />` : ''}
  </div>`;
}

/** The printing to show for a card: one you own, else one you ordered, else the first. */
function thumbPid(cardId) {
  const prs = db.prByCard.get(cardId) || [];
  const coll = store.state.coll;
  if (prs.length < 2) return prs[0]?.id;
  const own = prs.find(p => coll[p.id]?.n || coll[p.id]?.f); if (own) return own.id;
  const coming = new Set(packs().list.filter(r => r.status === 'coming').flatMap(r => (r.cards || []).map(x => x.pid)));
  return (prs.find(p => coming.has(p.id)) || prs[0])?.id;
}

/** Full-screen card picture: tap to zoom in/out, tap outside or ✕ to close. */
function Lightbox({ pid, onClose }) {
  const [src, setSrc] = useState(null);
  const [zoom, setZoom] = useState(false);
  const c = cardOf(pid);
  useSides();
  const back = isBack(pid);
  useEffect(() => {
    let alive = true;
    imageUrl(pid, back).then(u => alive && setSrc(u ? u.replace('/normal/', '/large/') : ''));
    const esc = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', esc);
    return () => { alive = false; removeEventListener('keydown', esc); };
  }, [pid, back]);
  return html`<div class="lightbox" role="dialog" aria-label=${fullName(c)} onClick=${onClose}>
    <button class="lb-close" aria-label="Close" onClick=${onClose}><${Icon} name="x" size="22" /></button>
    <div class=${cx('lb-scroll', zoom && 'zoom')} onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
      ${src === null ? html`<div class="spinner" />` : src ? html`<img src=${src} alt=${fullName(c)} onClick=${e => { e.stopPropagation(); setZoom(!zoom); }} />`
        : html`<p class="muted">No picture for this card.</p>`}
    </div>
    ${twoSided(pid) && html`<div class="lb-turn"><${TurnBtn} pid=${pid} label="Turn over" /></div>`}
    <p class="lb-hint">${zoom ? 'Drag to look around · tap the card to zoom out' : 'Tap the card to zoom in · tap outside to close'}</p>
  </div>`;
}

function Sheet({ onClose, children, title }) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}>
    <div class="sheet" role="dialog" aria-label=${title || 'Details'}>
      <div class="sheet-head"><b>${title}</b><button class="icon-btn" onClick=${onClose} aria-label="Close"><${Icon} name="x" /></button></div>
      <div class="sheet-body">${children}</div>
    </div>
  </div>`;
}

function Confirm({ text, yes = 'Yes', onYes, onClose }) {
  return html`<${Sheet} title="Are you sure?" onClose=${onClose}>
    <p>${text}</p>
    <div class="row gap"><button class="btn" onClick=${onClose}>Cancel</button><button class="btn danger" onClick=${() => { onYes(); onClose(); }}>${yes}</button></div>
  <//>`;
}

function Stepper({ value, onChange, min = 0, max = 99, label }) {
  return html`<span class="stepper" aria-label=${label}>
    <button onClick=${() => onChange(-1)} disabled=${value <= min} aria-label="Fewer"><${Icon} name="minus" size="16" /></button>
    <b>${value}</b>
    <button onClick=${() => onChange(1)} disabled=${value >= max} aria-label="More"><${Icon} name="plus" size="16" /></button>
  </span>`;
}

const Dot = ({ color }) => html`<i class="dot" style=${{ background: COLORS[color] || '#888' }} title=${color}></i>`;
/** A deck's colour code (one letter per Legend: "RRY"; Magic: commander's colours "WBR") and how many cards of each
 *  colour ("■ Red 32 · ■ Yellow 13"; Magic counts mana symbols, shown in the deck header only). */
const DeckCode = ({ code }) => code.length > 0 && html`<span class="deck-code" title=${code.map(x => x.c).join(', ')}>${code.map(x => html`<b style=${{ background: COLORS[x.c] || '#888' }}>${x.l}</b>`)}</span>`;
function DeckColors({ split, full = false }) {
  const { parts, total, unit, code } = split;
  if (!parts.length && !code.length) return null;
  const counts = total > 0 && (full || unit === 'cards');
  return html`<span class="deck-cols"><${DeckCode} code=${code} />${counts
    ? parts.map((p, i) => html`${i > 0 && html`<span class="muted sep">·</span>`}<span class="deck-col"><${Dot} color=${p.c} /> ${p.c} ${p.n}</span>`)
    : html`<span class="deck-col">${parts.map(p => p.c).join(' / ')}</span>`}</span>`;
}
/** Hard-stop colour segments sized by the split (equal when there are no cards yet). */
const splitBg = (split, dir) => {
  const { parts, total } = split;
  if (!parts.length) return 'var(--line)';
  let at = 0;
  return `linear-gradient(${dir}, ${parts.map(p => {
    const w = total ? (100 * p.n) / total : 100 / parts.length;
    const seg = `${COLORS[p.c] || '#888'} ${at}% ${at + w}%`; at += w; return seg;
  }).join(', ')})`;
};
/** The colour band down the left of a deck row. */
const DeckStripe = ({ split }) => html`<i class="deck-stripe" aria-hidden="true" style=${{ background: splitBg(split, 'to bottom') }}></i>`;
/** Deck header: a ratio bar + "Red 27 cards · 60%". */
const DeckSplit = ({ split }) => html`<div class="deck-split">
  ${split.total > 0 && html`<div class="split-bar" role="img" aria-label=${split.parts.map(p => `${p.c} ${p.n}`).join(', ')} style=${{ background: splitBg(split, 'to right') }}></div>`}
  <${DeckColors} split=${split} full />
  ${split.total > 0 && html`<div class="small muted">${split.unit === 'cards' ? 'Letters = your Legends’ colours · numbers = cards of each colour (Legends not counted)' : 'Letters = commander’s colours · numbers = mana symbols of each colour in the cards’ costs'}</div>`}
</div>`;

/** Cyberpunk | Magic switch (only games whose data is built). */
function GameSwitch({ value, onChange, small }) {
  const games = Object.keys(GAMES).filter(hasGame);
  if (games.length < 2) return null;
  return html`<div class=${cx('seg', small && 'small')} role="tablist">${games.map(g => html`<button role="tab" aria-selected=${value === g} class=${cx(value === g && 'on')} onClick=${() => onChange(g)}>${GAMES[g].name}</button>`)}</div>`;
}
const useGame = s => (hasGame(s.settings.game) ? s.settings.game : 'cyberpunk');
const setGame = g => store.set({ game: g });

// ---------------------------------------------------------------- card search (manual add, deck builder)
// Cost / Power / RAM filters (Magic: mana value / power). Each is a set of buckets like "3", "1–2" or "7+".
const STAT_FILTERS = {
  cyberpunk: [
    { key: 'cost', label: 'Cost', buckets: ['0', '1', '2', '3', '4', '5', '6', '7+'] },
    { key: 'pw', label: 'Power', buckets: ['0', '1–2', '3–4', '5–6', '7–9', '10+'] },
    { key: 'ram', label: 'RAM', buckets: ['1', '2', '3', '4', '5', '6'] },
  ],
  mtg: [
    { key: 'cost', label: 'Mana value', buckets: ['0', '1', '2', '3', '4', '5', '6', '7+'] },
    { key: 'pw', label: 'Power', buckets: ['0', '1', '2', '3', '4', '5', '6+'] },
  ],
};
const statOf = (c, key) => { const v = c?.[key]; const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null; };
const inBucket = (n, b) => {
  const m = b.match(/^(\d+)(?:[–-](\d+)|(\+))?$/);
  if (!m) return false;
  const lo = +m[1];
  return m[3] ? n >= lo : m[2] ? n >= lo && n <= +m[2] : n === lo;
};
const statsActive = stats => Object.values(stats || {}).reduce((a, v) => a + (v?.length ? 1 : 0), 0);

// Tags (Cyberpunk: ARASAKA, MERC, FIXER…; Magic: subtypes like Tyranid, Necron). stats.tags = any of these.
const tagCache = {};
function gameTags(game) {
  if (tagCache[game]?.n === db.cards.length) return tagCache[game].list;
  const count = new Map();
  for (const c of db.cards) if (c.game === game) for (const t of c.tags || []) count.set(t, (count.get(t) || 0) + 1);
  const list = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]);
  tagCache[game] = { n: db.cards.length, list };
  return list;
}
const tagLabel = (game, t) => (game === 'mtg' ? t : t.toUpperCase());
const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Tags a card's rules text talks about: "a friendly ARASAKA Unit", "other Tyranids you control". */
function tagsMentioned(game, text) {
  if (!text) return [];
  return gameTags(game).filter(t => new RegExp(game === 'mtg' ? `\\b${reEsc(t)}s?\\b` : `\\b${reEsc(t.toUpperCase())}\\b`).test(text));
}
// Keywords (Cyberpunk: {Blocker}, {Quick}, {Go Solo}…; Magic: Flying, Trample…). Needs the card texts (loadTexts).
// 'has' = the card has it (keyword at the start of a line / in a Magic keyword line), 'gives' = it gives it to something
// ("this Unit has {Adrenaline}", "gains flying"), 'mentions' = anything else ("attack ready Units with {Blocker}").
const kwWords = game => (LEARN[game]?.words || []).filter(w => w.g === 'keys' && w.t !== 'Keyword');
const kwName = t => t.replace(/[{}]/g, '');
const GIVES = /\b(give|gives|gain|gains|has|have|get|gets|with cost \d+ or (less|more))\b[^.]*$/i;
function kwStatus(game, term, text) {
  if (!text) return null;
  let best = null;
  const rank = { has: 3, gives: 2, mentions: 1 };
  const note = st => { if (!best || rank[st] > rank[best]) best = st; };
  for (const line of text.split('\n')) {
    if (game === 'cyberpunk') {
      let i = line.indexOf(term);
      while (i >= 0) {
        const pre = line.slice(0, i);
        if (/^((\{[^}]+\}|\d+\s*€\$|,)\s*)*$/.test(pre.trim())) note('has');
        else if (!/with\s*$/i.test(pre) && GIVES.test(pre.split(/[.:]/).pop())) note('gives');
        else note('mentions');
        i = line.indexOf(term, i + 1);
      }
    } else {
      const kw = new RegExp(`^${reEsc(term)}(?![a-z])`, 'i');
      const bare = line.replace(/\([^)]*\)/g, '').trim();
      const parts = bare.split(/[,;]\s*/);
      if (parts.some(p => kw.test(p.trim()) && /^[A-Za-z' -]+(\s+(\d+|X|(\{[^}]+\})+))?(\s*[—-].*)?\.?$/.test(p.trim()) && p.trim().split(/\s+/).length <= 4)) { note('has'); continue; }
      const m = new RegExp(`(?<![a-z])${reEsc(term)}(?![a-z])`, 'i').exec(bare);
      if (m) note(GIVES.test(bare.slice(0, m.index).split(/[.:]/).pop()) ? 'gives' : 'mentions');
    }
  }
  return best;
}
const kwCache = new Map();
/** { has, gives, mentions }: card ids for a keyword (cached per game + term). Empty until the texts are loaded. */
function kwCards(game, term) {
  const texts = db.texts[game];
  const key = `${game}|${term}`;
  if (!texts) return { has: [], gives: [], mentions: [] };
  if (kwCache.has(key)) return kwCache.get(key);
  const res = { has: [], gives: [], mentions: [] };
  for (const c of db.cards) if (c.game === game) { const st = kwStatus(game, term, texts[c.id]); if (st) res[st].push(c.id); }
  kwCache.set(key, res);
  return res;
}
const hasKw = (c, term) => { const r = kwCards(c.game || 'cyberpunk', term); return r.has.includes(c.id) || r.gives.includes(c.id); };

let pendingLib = null;   // { tags } or { kw } from a card page / word sheet → Library
const openLibrary = f => { pendingLib = f; if (location.hash === '#library') dispatchEvent(new Event('deckscan:lib')); else location.hash = '#library'; };

function matchesStats(c, stats) {
  for (const [key, buckets] of Object.entries(stats || {})) {
    if (!buckets?.length) continue;
    if (key === 'tags') { if (!buckets.some(t => c.tags?.includes(t))) return false; continue; }
    if (key === 'kw') { if (!buckets.some(t => hasKw(c, t))) return false; continue; }
    const n = statOf(c, key);
    if (n == null || !buckets.some(b => inBucket(n, b))) return false;
  }
  return true;
}
// Sorting cards by a stat: low to high, cards without that stat last, then by name.
const STAT_SORT = { cost: 'cost', power: 'pw', ram: 'ram' };
const byStat = key => (a, b) => {
  const x = statOf(a, key), y = statOf(b, key);
  return (x == null) - (y == null) || (x ?? 0) - (y ?? 0) || fullName(a).localeCompare(fullName(b));
};

function filterCards({ q = '', colors = [], types = [], game = null, stats = null }) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return db.cards.filter(c => {
    if (game && c.game !== game) return false;
    if (colors.length && !colors.includes(c.c)) return false;
    if (types.length && !types.includes(c.t)) return false;
    if (stats && !matchesStats(c, stats)) return false;
    if (!words.length) return true;
    const hay = `${c.n} ${c.s} ${c.tags.join(' ')} ${c.t} ${c.tl || ''}`.toLowerCase();
    return words.every(w => hay.includes(w));
  });
}

const statLine = c => (c.game === 'mtg'
  ? [c.cost != null && `MV ${c.cost}`, c.pw != null && `${c.pw}/${c.tough}`]
  : [c.cost != null && `cost ${c.cost}`, c.pw != null && `power ${c.pw}`, c.ram != null && `RAM ${c.ram}`]).filter(Boolean).join(' · ');

/** "Cost · Power · RAM · Tags" filter chips, folded behind one button so the screen stays short.
 *  hint = tags worth suggesting first (e.g. the ones this deck's Legends mention). */
function StatFilters({ game, value, onChange, hint = [], hintLabel = '' }) {
  const [openF, setOpenF] = useState(false);
  const [allTags, setAllTags] = useState(false);
  const defs = STAT_FILTERS[game] || [];
  const n = statsActive(value);
  const tagWord = game === 'mtg' ? 'Subtypes' : 'Tags';
  const picked = value.tags || [];
  const tags = gameTags(game);
  const shown = allTags ? tags : [...new Set([...tags.slice(0, 16), ...picked])];
  const setTags = v => onChange({ ...value, tags: v });
  const label = t => tagLabel(game, t);
  // keywords: counted from the card texts, most common first
  const [texts, setTexts] = useState(db.texts[game]);
  const [allKw, setAllKw] = useState(false);
  useEffect(() => { let on = true; loadTexts(game).then(t => on && setTexts(t)); return () => { on = false; }; }, [game]);
  const kws = useMemo(() => (texts ? kwWords(game).map(w => [w.t, (({ has, gives }) => has.length + gives.length)(kwCards(game, w.t))])
    .filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]) : []), [texts, game]);
  const pickedKw = value.kw || [];
  const shownKw = allKw ? kws : [...new Set([...kws.slice(0, 12), ...pickedKw])];
  const setKw = v => onChange({ ...value, kw: v });
  return html`<div class="statf">
    <div class="row gap wrap">
      <button class=${cx('chip', (openF || n > 0) && 'on')} onClick=${() => setOpenF(!openF)}>${[...defs.map(d => d.label), tagWord, 'Keywords'].join(' · ')}${n ? ` (${n})` : ''} ${openF ? '▴' : '▾'}</button>
      ${!openF && picked.map(t => html`<button class="chip on" aria-label=${`Remove ${t}`} onClick=${() => setTags(picked.filter(x => x !== t))}>${label(t)} ×</button>`)}
      ${!openF && pickedKw.map(t => html`<button class="chip on" aria-label=${`Remove ${kwName(t)}`} onClick=${() => setKw(pickedKw.filter(x => x !== t))}>${kwName(t)} ×</button>`)}
      ${n > 0 && html`<button class="chip" onClick=${() => onChange({})}>Clear</button>`}
    </div>
    ${openF && defs.map(d => html`<div class="statf-row"><span class="statf-label small muted">${d.label}</span>
      <${ChipToggle} options=${d.buckets} value=${value[d.key] || []} onChange=${v => onChange({ ...value, [d.key]: v })} /></div>`)}
    ${openF && hint.length > 0 && html`<div class="statf-row statf-tags statf-hint"><span class="statf-label small muted">${hintLabel}</span>
      <${ChipToggle} options=${hint} value=${picked} onChange=${setTags} render=${label} /></div>`}
    ${openF && tags.length > 0 && html`<div class="statf-row statf-tags"><span class="statf-label small muted">${tagWord}</span>
      <${ChipToggle} options=${shown} value=${picked} onChange=${setTags} render=${label} />
      ${tags.length > 16 && html`<button class="lk small" onClick=${() => setAllTags(!allTags)}>${allTags ? 'Fewer' : `All ${tags.length}`}</button>`}</div>`}
    ${openF && kws.length > 0 && html`<div class="statf-row statf-tags"><span class="statf-label small muted">Keywords</span>
      <${ChipToggle} options=${shownKw} value=${pickedKw} onChange=${setKw} render=${kwName} />
      ${kws.length > 12 && html`<button class="lk small" onClick=${() => setAllKw(!allKw)}>${allKw ? 'Fewer' : `All ${kws.length}`}</button>`}</div>`}
  </div>`;
}

function ChipToggle({ options, value, onChange, render: r = x => x }) {
  return html`<div class="chips">${options.map(o => html`<button class=${cx('chip', value.includes(o) && 'on')}
    onClick=${() => onChange(value.includes(o) ? value.filter(x => x !== o) : [...value, o])}>${r(o)}</button>`)}</div>`;
}

// ---------------------------------------------------------------- card detail sheet
// ---------------------------------------------------------------- price graph
const signEur = v => (v > 0 ? '+' : v < 0 ? '−' : '') + eur(Math.abs(v));
const pctText = p => (p == null ? '' : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(100 * p).toFixed(Math.abs(p) < 0.1 ? 1 : 0)}%`);
function Delta({ d, pct }) {
  const up = d > 0;
  return html`<span class=${cx('delta', up ? 'up' : d < 0 ? 'down' : '')}>${up ? '▲' : d < 0 ? '▼' : ''} ${signEur(d)}${pct != null ? ` (${pctText(pct)})` : ''}</span>`;
}

/** One-series line chart with a crosshair readout (touch or hover). */
function LineChart({ dates, values, label = 'Price' }) {
  const [hov, setHov] = useState(null);
  const n = values?.length || 0;
  if (n < 2) return html`<div class="chart-empty small muted">The graph starts after the next daily price update${dates?.[0] ? ` (history begins ${shortDate(dates[0])})` : ''}.</div>`;
  const W = 340, H = 150, L = 8, R = 8, T = 10, B = 22;
  let lo = Math.min(...values), hi = Math.max(...values);
  const span = hi - lo || Math.max(hi * 0.1, 0.1);
  lo = Math.max(0, lo - span * 0.12); hi = hi + span * 0.12;
  const X = i => L + (i / (n - 1)) * (W - L - R);
  const Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const pts = values.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const pick = e => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    setHov(Math.max(0, Math.min(n - 1, Math.round(((x - L) / (W - L - R)) * (n - 1)))));
  };
  const i = hov ?? n - 1;
  const grid = [0.25, 0.5, 0.75].map(f => T + f * (H - T - B));
  return html`<div class="chart">
    <div class="chart-read"><b>${eur(values[i])}</b> <span class="muted small">${label} · ${shortDate(dates[i])}</span></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label=${`${label} from ${shortDate(dates[0])} to ${shortDate(dates[n - 1])}: ${eur(values[0])} to ${eur(values[n - 1])}`}
      onPointerMove=${pick} onPointerDown=${pick} onPointerLeave=${() => setHov(null)}>
      ${grid.map(y => html`<line x1=${L} x2=${W - R} y1=${y} y2=${y} class="grid" />`)}
      <line x1=${L} x2=${W - R} y1=${H - B} y2=${H - B} class="axis" />
      <text x=${W - R} y=${T + 9} class="tick" text-anchor="end">${eur(hi)}</text>
      <text x=${W - R} y=${H - B - 4} class="tick" text-anchor="end">${eur(lo)}</text>
      <text x=${L} y=${H - 6} class="tick">${shortDate(dates[0])}</text>
      <text x=${W - R} y=${H - 6} class="tick" text-anchor="end">${shortDate(dates[n - 1])}</text>
      <polyline points=${pts} class="line" />
      ${hov != null && html`<line x1=${X(i)} x2=${X(i)} y1=${T} y2=${H - B} class="cross" />`}
      <circle cx=${X(i)} cy=${Y(values[i])} r="4.5" class="dot" />
    </svg>
  </div>`;
}

function CardPriceGraph({ pid, game }) {
  const [h, setH] = useState(db.history[game]);
  const [foil, setFoil] = useState(false);
  useEffect(() => { let on = true; loadHistory(game).then(x => on && setH(x)); return () => { on = false; }; }, [game]);
  if (h === undefined) return null;
  const hasFoil = price(pid, true) != null && price(pid, true) !== price(pid, false);
  const vals = historyOf(h, pid, foil && hasFoil);
  return html`<h4>Price history</h4>
    ${hasFoil && html`<div class="seg small-seg"><button class=${cx(!foil && 'on')} onClick=${() => setFoil(false)}>Normal</button><button class=${cx(foil && 'on')} onClick=${() => setFoil(true)}>Foil</button></div>`}
    <${LineChart} dates=${h?.dates} values=${vals} label=${foil && hasFoil ? 'Foil trend' : 'Trend'} />`;
}

// ---------------------------------------------------------------- what a card does + ask Claude
function CardRules({ c, onTag }) {
  const game = c.game || 'cyberpunk';
  const [texts, setTexts] = useState(db.texts[game]);
  const [expl, setExpl] = useState(db.explain[game]);
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState(false);
  const [thread, setThread] = useState([]);   // in-app answers: [{role, content}]
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState('');
  const [spent, setSpent] = useState(0);
  const [chatId, setChatId] = useState(null);   // the saved chat these answers go into
  const [model, setModel] = useState(aiModel);
  const chatsV = useChatsVersion();
  const dq = useDebounced(q, 350);
  const openSaved = ch => { pendingChat = ch.id; openRules({ view: 'ask' }); };
  const before = useMemo(() => listChats().filter(ch => ch.game === game && ch.id !== chatId && (ch.names || []).includes(c.n)).slice(0, 3), [chatsV, chatId]);
  const sims = useMemo(() => (dq.trim().length >= 8 ? similarChats(game, dq, [c.id], { exclude: chatId }) : []), [dq, chatsV, chatId]);
  useEffect(() => {
    let on = true;
    loadTexts(game).then(t => on && setTexts(t));
    loadExplain(game).then(x => on && setExpl(x));
    return () => { on = false; };
  }, [game]);
  if (texts === undefined) return html`<h4>What it does</h4><div class="spinner" />`;
  const text = texts?.[c.id] || '';
  const plain = expl?.[c.id];
  const kws = wordsOnCard(game, text).slice(0, 8);
  const works = tagsMentioned(game, text);
  const textSeen = new Set();
  const prompt = askPrompt(c, text, q);
  const hasKey = !!aiKey();
  const run = async (base, question, m, retry) => {
    const msgs = [...base, { role: 'user', content: question }];
    setThread(msgs); if (!retry) setQ(''); setBusy(true); setErr(''); setStatus('Thinking…');
    try {
      const r = await askRules({ game, attached: [c.id], thread: msgs, onStatus: setStatus, model: m, prevModel: [...base].reverse().find(x => x.role === 'assistant')?.model });
      const done = [...msgs, { role: 'assistant', content: r.text, model: r.model, auto: r.auto || undefined }], id = chatId || newChatId(), total = spent + r.cost;
      setThread(done); setSpent(total); setChatId(id);
      saveChat({ id, game, cards: [c.id], thread: done, cost: total, from: 'card' });
    } catch (e) { setErr(e.message); setThread(thread); if (!retry) setQ(question); }
    setBusy(false); setStatus('');
  };
  const askInApp = asked0 => run(thread, (typeof asked0 === 'string' && asked0) || q.trim() || 'What does this card do, and when should I play it?', model);
  const retry = () => run(thread.slice(0, -2), thread[thread.length - 2].content, SONNET, true);
  return html`<h4>What it does</h4>
    ${text ? html`<${RulesText} text=${text} link=${part => linkText(part, linkCtx(game, { self: c.id, seen: textSeen }))} onSym=${k => peek({ word: `{${k}}`, game })} />`
      : html`<p class="small muted">No rules text in the card data — read it on the card image above.</p>`}
    ${plain ? html`<div class="explain"><b>In plain words:</b> ${linkText(plain, linkCtx(game, { self: c.id }))}</div>`
      : text && expl !== undefined && html`<div class="explain pending"><b>In plain words:</b> <span class="muted">not written yet — this card is new to the app.</span>
        ${hasKey ? html` <button class="lk" disabled=${busy} onClick=${() => askInApp('Explain this card in plain words: what it does and when to play it.')}>Ask Claude to explain it</button>`
          : html` <a class="lk" href=${'https://claude.ai/new?q=' + encodeURIComponent(askPrompt(c, text, ''))} target="_blank" rel="noopener">Ask Claude to explain it</a>`}</div>`}
    <${GoodToKnow} game=${game} c=${c} text=${text} show=${s => inl(s, t => peek({ word: t, game }))} />
    ${kws.length > 0 && html`<div class="kw-list"><div class="label">Words on this card</div>${kws.map(w => html`<div class="kw">
      <button class="lk kw-t" onClick=${() => peek({ word: w.t, game })}>${inl(w.t)}</button> ${inl(w.s, t => peek({ word: t, game }))}</div>`)}</div>`}
    ${works.length > 0 && html`<div class="works-with"><div class="label">Works with</div>
      <div class="chips">${works.map(t => html`<button class="chip" onClick=${() => onTag(t)}>${tagLabel(game, t)} cards</button>`)}</div></div>`}
    <h4>Ask Claude</h4>
    <button class="btn small ask-more" onClick=${() => { pendingAsk = { game, ids: [c.id] }; openRules({ view: 'ask' }); }}><${Icon} name="ask" size="14" /> Ask about this card with other cards</button>
    ${(thread.length > 0 || busy) && html`<${Thread} thread=${thread} busy=${busy} status=${status} game=${game} onRetry=${retry} />`}
    ${err && html`<p class="small bad-text">${err}</p>`}
    ${hasKey && !thread.length && !sims.length && before.length > 0 && html`<div class="already"><div class="label">You asked about this card before</div>
      ${before.map(ch => html`<button class="already-row" onClick=${() => openSaved(ch)}><span class="already-q">${chatTitle(ch)}</span>
        <span class="small muted already-a">${chatPreview(ch)}</span><span class="small muted">${chatDate(ch.upd || ch.at)} · open chat ›</span></button>`)}</div>`}
    <div class="chips">${['What combos well with it?', 'When should I play it?'].map(x => html`<button class=${cx('chip', q === x && 'on')} onClick=${() => setQ(x)}>${x}</button>`)}</div>
    <textarea class="input ask-q" placeholder=${thread.length ? 'Ask a follow-up…' : 'How does it work together with…'} value=${q} onInput=${e => setQ(e.target.value)} />
    ${hasKey && html`<${AlreadyAsked} hits=${sims} onOpen=${openSaved} />`}
    ${hasKey
      ? html`<${ModelPick} value=${model} onChange=${v => { setModel(v); setAiModel(v); }} game=${game} question=${q} attached=${[c.id]}
          prevModel=${[...thread].reverse().find(x => x.role === 'assistant')?.model} />
        <button class="btn primary ask-btn" disabled=${busy} onClick=${askInApp}>${busy ? 'Thinking…' : 'Ask'}</button>
        <p class="small muted">Claude checks the exact text of every card you mention${game === 'cyberpunk' ? ' and the official rules' : ' and its official rulings'}.${spent ? ` Spent here: ≈ ${money(spent)}.` : ''}</p>
        ${chatId && html`<p class="small muted">Saved — <button class="lk" onClick=${() => { location.hash = '#chats'; }}>☰ Saved chats</button>.</p>`}`
      : html`<a class="btn primary ask-btn" href=${'https://claude.ai/new?q=' + encodeURIComponent(prompt)} target="_blank" rel="noopener" onClick=${() => { navigator.clipboard?.writeText(prompt).catch(() => {}); setAsked(true); }}>Ask Claude <${Icon} name="ext" size="14" /></a>
        <p class="small muted">${asked ? 'The question is also copied — if Claude opens with an empty box, just paste it.' : 'Opens Claude with the card and your question (no extra cost). For answers right here, add an API key in Settings.'}</p>`}`;
}

function CardSheet({ cardId, focus, onClose, onAdd, onTag }) {
  const s = useStore();
  const c = db.cardById.get(cardId);
  const prs = db.prByCard.get(cardId) || [];
  const [sel, setSel] = useState(focus || thumbPid(cardId));
  const [big, setBig] = useState(false);
  useSides();
  if (!c) return null;
  const game = c.game || 'cyberpunk', bf = isBack(sel) ? backFace(c) : null;
  const tagTap = onTag || (t => openLibrary({ tags: [t] }));   // default: Library filtered to that tag
  return html`<${Sheet} title=${fullName(c)} onClose=${onClose}>
    <div class="card-detail">
      <button class="thumb-btn" aria-label="Show the card bigger" onClick=${() => setBig(true)}><${Thumb} pid=${sel} big /></button>
      ${big && html`<${Lightbox} pid=${sel} onClose=${() => setBig(false)} />`}
      <div class="meta">
        ${bf && html`<div><b>Back: ${bf.n}</b></div>`}
        <div><${Dot} color=${c.c} /> ${bf ? bf.tl : c.game === 'mtg' ? c.tl : `${c.c} ${c.t}`}</div>
        <div class="muted">${bf ? [bf.mc && `Mana ${bf.mc.replace(/[{}]/g, '')}`, bf.pw != null && `${bf.pw}/${bf.tough}`].filter(Boolean).join(' · ') : c.game === 'mtg'
          ? [c.mc && `Mana ${c.mc.replace(/[{}]/g, '')}`, c.pw != null && `${c.pw}/${c.tough}`].filter(Boolean).join(' · ')
          : [c.cost != null && `Cost ${c.cost}`, c.pw != null && `Power ${c.pw}`, c.ram != null && `RAM ${c.ram}`].filter(Boolean).join(' · ')}</div>
        ${c.leg && html`<div class="leg-note small"><${Icon} name="x" size="13" /> Not allowed in tournament decks (official legality: ${c.leg.replace(/-/g, ' ')})</div>`}
        ${c.tags.length > 0 && html`<div class="card-tags">${c.tags.map(t => html`<button class="lk small" title=${`Show ${tagLabel(game, t)} cards`} onClick=${() => tagTap(t)}>${tagLabel(game, t)}</button>`)}</div>`}
        <div class="big-num">${eur(price(sel))}</div>
        <a class="btn small" href=${cmLink(sel)} target="_blank" rel="noopener">Cardmarket <${Icon} name="ext" size="14" /></a>
        <button class="btn small" onClick=${() => setBig(true)}><${Icon} name="search" size="14" /> Zoom card</button>
        ${twoSided(sel) && html`<button class="btn small" onClick=${() => turnCard(sel)}><${Icon} name="turn" size="14" /> Turn over</button>${sameCard(sel) && html`<div class="small muted">Other picture on the back. The side you choose is shown everywhere.</div>`}`}
        ${onAdd && html`<button class="btn small primary" onClick=${() => onAdd(sel)}><${Icon} name="plus" size="14" /> Add to collection</button>`}
      </div>
    </div>
    <${CardRules} c=${c} onTag=${tagTap} />
    <${CardPriceGraph} pid=${sel} game=${c.game || 'cyberpunk'} />
    <${CardPlaces} cardId=${cardId} game=${game} />
    <h4>Versions</h4>
    <div class="list">
      ${prs.map(p => {
        const e = s.coll[p.id] || {};
        return html`<div class=${cx('pr-row', sel === p.id && 'sel')} onClick=${() => setSel(p.id)}>
          <div class="grow"><b>${setShort(p.set)}</b> <span class="muted">#${p.no}${p.v ? ' · ' + p.v : ''}</span>${twoSided(p.id) ? html` <span class="two-tag"><${Icon} name="turn" size="12" /> two sides</span>` : ''}<div class="small muted">${p.r} · ${eur(price(p.id))}${price(p.id, true) !== price(p.id) ? ` · foil ${eur(price(p.id, true))}` : ''}</div></div>
          <div class="col-end" onClick=${ev => ev.stopPropagation()}>
            <${Stepper} label="Normal copies" value=${e.n || 0} onChange=${d => store.add(p.id, d, false)} />
            <span class="foil-step"><${Icon} name="star" size="13" /><${Stepper} label="Foil copies" value=${e.f || 0} onChange=${d => store.add(p.id, d, true)} /></span>
          </div>
        </div>`;
      })}
    </div>
  <//>`;
}

// ---------------------------------------------------------------- where the copies are (deck boxes, binders…)
let pendingWhere = null;   // Decks → "Cards I have left": Library opens filtered
/** Copies of a printing not in any deck's box (binders and not placed count as left). */
const leftOf = e => { const l = locOf(e); return l.total - Object.entries(l.placed).filter(([k]) => k.startsWith('d:')).reduce((a, [, v]) => a + v, 0); };
const customPlaces = coll => [...new Set(Object.values(coll).flatMap(e => Object.keys(e.loc || {}).filter(k => k.startsWith('p:'))))].sort();
const moveAll = (moves, coll) => { const ch = []; for (const [id, from, to, k] of moves) ch.push(...moveCopies(id, coll, from, to, k).changes); store.setLocs(ch); };
function CardPlaces({ cardId, game }) {
  const s = useStore();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const cp = cardPlaces(cardId, s.coll);
  if (!cp.total) return null;
  const move = (from, to, k = 1) => moveAll([[cardId, from, to, k]], s.coll);
  const decks = Object.values(s.decks || {}).filter(d => deckGame(d) === game).sort((a, b) => a.name.localeCompare(b.name));
  const uses = d => deckWant(d).get(cardId) || 0;
  const options = [...decks.filter(uses).map(d => [deckKey(d.id), `${d.name} box — the deck uses ${uses(d)}`]),
    ...customPlaces(s.coll).map(k => [k, k.slice(2)]), ...decks.filter(d => !uses(d)).map(d => [deckKey(d.id), `${d.name} box`])]
    .filter(([k]) => !cp.places[k]);
  const label = k => placeLabel(k, s.decks);
  return html`<h4>Where your ${cp.total === 1 ? 'copy is' : `${cp.total} copies are`}</h4>
    <div class="list places">
      ${Object.entries(cp.places).map(([k, v]) => html`<div class="pl-row"><span class="grow">${k.startsWith('d:') ? '🗃️' : '📦'} ${label(k)}</span>
        <${Stepper} value=${v} min=${0} max=${v + cp.free} label=${`Copies in ${label(k)}`} onChange=${d => (d > 0 ? move('', k, d) : move(k, '', -d))} /></div>`)}
      <div class="pl-row"><span class="grow muted">Not placed</span><b class="pl-free">${cp.free}</b></div>
    </div>
    ${cp.free > 0 ? html`<select class="select pl-put" value="" aria-label="Put a copy somewhere" onChange=${e => { const v = e.target.value; e.target.value = ''; if (v === '+new') setAdding(true); else if (v) move('', v, 1); }}>
        <option value="">＋ Put a copy in…</option>${options.map(([k, l]) => html`<option value=${k}>${l}</option>`)}<option value="+new">＋ New place (binder, box…)</option></select>`
      : html`<p class="small muted">Every copy has a place — tap − to take one out.</p>`}
    ${adding && html`<div class="row gap"><input class="input grow" autofocus placeholder="Name, e.g. Binder, Bulk box" maxlength="30" value=${name} onInput=${e => setName(e.target.value)} />
      <button class="btn primary" disabled=${!cleanPlace(name)} onClick=${() => { move('', placeKey(name), 1); setAdding(false); setName(''); }}>Put 1 copy there</button></div>`}`;
}

/** A deck's box: which of its cards are in it, where the rest are, fill it / empty it. */
function DeckBox({ deck, onClose, onOpen }) {
  const s = useStore();
  const [empty, setEmpty] = useState(false);
  const st = boxStatus(deck, s.coll);
  const short = st.rows.filter(r => r.inBox < r.n), done = st.rows.filter(r => r.inBox >= r.n);
  const canFill = short.reduce((a, r) => a + Math.min(r.free, r.n - r.inBox), 0);
  const label = k => placeLabel(k, s.decks);
  const owned = r => r.inBox + r.free + r.elsewhere.reduce((a, x) => a + x.n, 0);
  return html`<${Sheet} title=${`${deck.name} — deck box`} onClose=${onClose}>
    <div class="box-sum"><b>${st.boxed}/${st.need}</b> cards in the box</div>
    <p class="small muted">Mark what's sleeved in this deck's box. The app then knows where every copy is, so another deck can tell you “2 in ${deck.name} box”.</p>
    ${canFill > 0 && html`<button class="btn primary" onClick=${() => moveAll(short.map(r => [r.id, '', st.key, r.n - r.inBox]), s.coll)}>Put in the ${canFill} free cop${canFill === 1 ? 'y' : 'ies'} (not in any place)</button>`}
    ${short.length > 0 && html`<h4>Not in the box yet</h4><div class="list">${short.map(r => html`<div class="box-row">
      <button class="deck-open grow" onClick=${() => onOpen(r.id)}><${Thumb} pid=${thumbPid(r.id)} small /><span>${fullName(r.c)}
        <div class="small muted">in box ${r.inBox}/${r.n}${r.free ? ` · ${r.free} not placed` : ''}${owned(r) < r.n ? ` · ${r.n - owned(r)} not owned` : ''}</div></span></button>
      <div class="box-acts">
        ${r.free > 0 && html`<button class="btn small" onClick=${() => moveAll([[r.id, '', st.key, r.n - r.inBox]], s.coll)}>＋ Put ${Math.min(r.free, r.n - r.inBox)} in</button>`}
        ${r.elsewhere.map(x => html`<button class="btn small box-take" onClick=${() => moveAll([[r.id, x.key, st.key, r.n - r.inBox]], s.coll)}>Take ${Math.min(x.n, r.n - r.inBox)} from ${label(x.key)}</button>`)}
      </div></div>`)}</div>`}
    ${st.strays.length > 0 && html`<h4>In the box, but not in this deck</h4><div class="list">${st.strays.map(r => html`<div class="box-row">
      <button class="deck-open grow" onClick=${() => onOpen(r.id)}><${Thumb} pid=${thumbPid(r.id)} small /><span>${r.n}× ${fullName(r.c)}</span></button>
      <button class="btn small" onClick=${() => moveAll([[r.id, st.key, '', r.n]], s.coll)}>Take out</button></div>`)}</div>`}
    ${done.length > 0 && html`<details class="box-done"><summary>✓ ${done.length} card${done.length === 1 ? ' is' : 's are'} fully in the box</summary>
      <div class="list">${done.map(r => html`<button class="deck-open" onClick=${() => onOpen(r.id)}><${Thumb} pid=${thumbPid(r.id)} small /><span>${r.n}× ${fullName(r.c)}</span></button>`)}</div></details>`}
    ${st.boxed + st.strays.length > 0 && (empty
      ? html`<div class="row gap"><span class="grow small">Take every card out of this box (they become “not placed”)?</span>
        <button class="btn danger" onClick=${() => { moveAll([...st.rows.filter(r => r.inBox || r.extra).map(r => [r.id, st.key, '', 999]), ...st.strays.map(r => [r.id, st.key, '', 999])], s.coll); setEmpty(false); }}>Empty it</button>
        <button class="btn" onClick=${() => setEmpty(false)}>Keep</button></div>`
      : html`<button class="btn" onClick=${() => setEmpty(true)}>Empty the box…</button>`)}
  <//>`;
}

/** Library filtered to one place: its name and "Empty this place…". */
function PlaceBar({ where, decks, coll, game, onDone }) {
  const [sure, setSure] = useState(false);
  const empty = () => {
    const ch = [];
    for (const [pid, e] of Object.entries(coll)) { if (gameOf(pid) !== game) continue; const v = locOf(e).placed[where]; if (v) ch.push([pid, where, 0]); }
    store.setLocs(ch); onDone();
  };
  return html`<div class="row gap place-bar"><span class="grow">${where.startsWith('d:') ? '🗃️' : '📦'} <b>${placeLabel(where, decks)}</b></span>
    ${sure ? html`<span class="small">Take everything out?</span><button class="btn small danger" onClick=${empty}>Empty it</button><button class="btn small" onClick=${() => setSure(false)}>Keep</button>`
      : html`<button class="btn small" onClick=${() => setSure(true)}>Empty this place…</button>`}</div>`;
}

// ---------------------------------------------------------------- manual add sheet
/** This game's cards for voice matching (name + subtitle), built once per game. */
const voiceCards = {};
function voiceList(game) {
  return (voiceCards[game] ||= db.cards.filter(c => c.game === game && !/token/i.test(c.t || '')).map(c => ({ id: c.id, name: c.n, sub: c.s || '' })));
}
/**
 * Find a card by typing or by saying its name. `heard` = speech alternatives to start with (e.g. from the camera's
 * "Say the name" button). onCard(card, { no, foil }) — `no` / `foil` when the speaker said "number 52" / "foil".
 */
function CardFind({ game, onCard, heard: heard0, autofocus = true, placeholder = 'Card name…' }) {
  const [q, setQ] = useState('');
  const [heard, setHeard] = useState(heard0 || null);
  const [err, setErr] = useState('');
  const typed = useMemo(() => filterCards({ q, game }).slice(0, 60), [q, game]);
  const said = useMemo(() => {
    if (!heard) return null;
    const w = parseCardWords(heard[0]);
    return { text: heard[0], no: w.no, foil: w.foil, cards: matchCards(voiceList(game), heard).map(m => db.cardById.get(m.id)).filter(Boolean) };
  }, [heard, game]);
  const row = (c, extra) => html`<button class="list-row" onClick=${() => onCard(c, extra || {})}><${Thumb} pid=${thumbPid(c.id)} small /> <${Dot} color=${c.c} /> <span class="grow">${fullName(c)}</span><span class="muted small">${c.t}</span></button>`;
  return html`<div class="cfind">
    <div class="row gap"><input class="input grow" autofocus=${autofocus && !heard0} placeholder=${placeholder} value=${q} onInput=${e => { setQ(e.target.value); setHeard(null); }} />
      <${MicButton} cls="btn cfind-mic" label="Say the card’s name" text="Say it" onHeard=${a => { setErr(''); setQ(''); setHeard(a); }} onError=${setErr} /></div>
    ${err && html`<p class="small err">${err}</p>`}
    ${said ? html`<p class="small muted">Heard “<b>${said.text}</b>”${said.no ? ` · number ${said.no}` : ''}${said.foil ? ' · foil' : ''} — tap the card:</p>
      ${said.cards.length ? html`<div class="list">${said.cards.map(c => row(c, { no: said.no, foil: said.foil }))}</div>`
        : html`<p class="muted">No card sounds like that. Try again, or type it.</p>`}`
      : html`<div class="list">${typed.map(c => row(c))}</div>`}
  </div>`;
}

function ManualAdd({ onPick, onClose, game, heard }) {
  const [card, setCard] = useState(null);
  const [opts, setOpts] = useState({});
  const pick = (c, o) => {
    const prs = db.prByCard.get(c.id) || [];
    const byNo = o.no ? prs.filter(p => String(p.no).replace(/^0+/, '').toLowerCase() === String(o.no).replace(/^0+/, '').toLowerCase()) : [];
    // one version, or the number said picks it: add straight away
    if (prs.length === 1 || byNo.length === 1) return onPick((byNo[0] || prs[0]).id, o);
    setOpts(o); setCard(c);
  };
  return html`<${Sheet} title=${card ? fullName(card) : 'Add a card by name'} onClose=${onClose}>
    ${!card ? html`<${CardFind} game=${game} heard=${heard} onCard=${pick} />`
    : html`
      <p class="muted small">Pick the version you have${opts.foil ? ' (adding as foil ★)' : ''}:</p>
      <div class="list">${(db.prByCard.get(card.id) || []).map(p => html`<button class="list-row" onClick=${() => onPick(p.id, opts)}>
        <${Thumb} pid=${p.id} small /><span class="grow"><b>${setShort(p.set)}</b> #${p.no}${p.v ? ' · ' + p.v : ''} <span class="muted small">${p.r}</span></span><b>${eur(price(p.id, opts.foil))}</b></button>`)}</div>
      <button class="btn" onClick=${() => setCard(null)}>Back</button>`}
  <//>`;
}

/** "Look up a card" from the Game menus: find it (type or say), then its card page opens on top, facing the same way. */
function LookupSheet({ game, flip, onFlip, onClose }) {
  return html`<${Sheet} title="Look up a card" onClose=${onClose}>
    <div class="row gap"><span class="small muted grow">Type or say the name — the card opens on top.</span>
      <button class="btn small" onClick=${onFlip} aria-label="Turn this around for the other player">↻ Turn around</button></div>
    <${CardFind} game=${game} autofocus=${false} onCard=${c => peek({ card: c.id })} />
  <//>`;
}

// ---------------------------------------------------------------- opened & bought: opening on Scan
let pendingPackOpen = false;   // "Open a pack, box or deck" from the side menu / Opened & bought: Scan opens the sheet
let pendingBought = false;     // "Add cards I bought" from the side menu: Opened & bought opens that sheet
function openPackFlow() { pendingPackOpen = true; dispatchEvent(new Event('deckscan:open-pack')); }
function usePacks() { const [, b] = useState(0); useEffect(() => onPacks(() => b(x => x + 1)), []); return packs(); }
function useFx() { const [r, setR] = useState(fxNow()); useEffect(() => { let on = true; loadFx().then(x => on && setR(x)); return () => { on = false; }; }, []); return r; }
const cardWord = k => `${k} card${k === 1 ? '' : 's'}`;
const paidText = (p, rates) => {
  if (!p.paid) return 'price not set';
  if ((p.cur || 'JPY') === 'EUR') return cash(p.paid, 'EUR');
  const e = paidEur(p, rates);
  return `${cash(p.paid, p.cur || 'JPY')}${e != null ? ` ≈ ${eur(e)}` : ''}`;
};
const lastPackCur = () => packs().list[0]?.cur || packs().active?.cur || 'JPY';
const CurPick = ({ cur, setCur }) => html`<div class="seg small pack-cur">${[['JPY', '¥'], ['EUR', '€']].map(([k, l]) => html`<button class=${cx(cur === k && 'on')} onClick=${() => setCur(k)}>${l}</button>`)}</div>`;
/** Which printing a deck's card came as: the product's own set (starter deck numbers), else the main retail set, else the first. */
function pickPrinting(cardId, prod, game) {
  const prs = db.prByCard.get(cardId) || [];
  const beta = /beta/i.test(prod?.name || '');
  const own = prod?.set ? prs.filter(p => p.set === prod.set) : [];
  // a precon's own plain printing first (not its Collector's Edition surge foil or a borderless extra)
  return own.find(p => !p.v) || own.find(p => !/surge/i.test(p.v)) || own[0]
    || (game === 'mtg' && prod?.set && prs.find(p => !p.v && !p.set.startsWith('x:')))   // a precon card printed in the main set
    || (game === 'cyberpunk' && prs.find(p => p.set === (beta ? 'welcometonightcitybeta' : 'welcometonightcityretail')))
    || prs[0];
}
/** Saved decks that are this product's list (e.g. "The Heist" for The Heist – Retail Starter Deck). */
function deckChoices(game, prod, product) {
  const key = (prod?.deck || product || '').toLowerCase().trim();
  if (!key) return [];
  return Object.values(store.state.decks || {}).filter(d => deckGame(d) === game && (d.name.toLowerCase().includes(key) || (key.length > 6 && key.includes(d.name.toLowerCase()))));
}
/** "What are you opening?" — a pack, a box (of N packs), a starter deck / precon or something else; then scan it, or add a deck's whole list. */
function OpenPackSheet({ game, onClose, onStarted, onDeckDone }) {
  const cat = CATALOG[game] || [];
  const last = packs().list.find(x => x.game === game && kindOf(x) !== 'singles');
  const [kind, setKind] = useState(last && kindOf(last) !== 'singles' ? kindOf(last) : 'pack');
  const [product, setProduct] = useState(last?.product || cat.find(x => x.kind === 'pack')?.name || '');
  const prod = cat.find(x => x.name === product);
  const [qty, setQty] = useState(1);
  const [perBox, setPerBox] = useState(prod?.packs > 1 ? prod.packs : 24);
  const [paid, setPaid] = useState('');
  const [cur, setCur] = useState(lastPackCur());
  const [fresh, setFresh] = useState(true);
  const pickKind = k => { setKind(k); const first = cat.find(x => x.kind === k); setProduct(first?.name || ''); if (first?.packs > 1) setPerBox(first.packs); };
  const pickProduct = x => { setProduct(x.name); if (x.packs > 1) setPerBox(x.packs); };
  const decks = kind === 'deck' ? deckChoices(game, prod, product) : [];
  const packsTotal = kind === 'box' ? qty * perBox : kind === 'pack' ? qty : 0;
  const base = () => ({ game, kind, product: product.trim() || KINDS.find(k => k[0] === kind)[1], qty, packs: packsTotal, paid: Math.max(0, +paid || 0), cur });
  const go = () => { startPack(base()); onStarted({ fresh }); onClose(); };
  const openDeck = d => {
    const cards = [];
    for (const [cid, n] of deckWant(d)) {
      const pid = pickPrinting(cid, prod, game); if (!pid) continue;
      const k = n * qty;
      store.add(pid.id, k, false);
      cards.push({ pid: pid.id, foil: false, n: k, v: (price(pid.id) || 0) * k });
    }
    onDeckDone(saveBuy({ ...base(), at: Date.now(), cards, fromDeck: d.name })); onClose();
  };
  const unit = { pack: ['pack', 'packs'], box: ['box', 'boxes'], deck: ['deck', 'decks'], other: ['item', 'items'] }[kind];
  return html`<${Sheet} title="What are you opening?" onClose=${onClose}>
    <div class="open-kinds">${KINDS.map(([k, l]) => html`<button class=${cx('open-kind', kind === k && 'on')} aria-pressed=${kind === k} onClick=${() => pickKind(k)}><span>${KIND_ICON[k]}</span>${l}</button>`)}</div>
    ${cat.some(x => x.kind === kind) && html`<div class="open-prods">${cat.filter(x => x.kind === kind).map(x => html`<button class=${cx('open-prod', product === x.name && 'on')} onClick=${() => pickProduct(x)}>
      ${x.name}${x.kind === 'box' ? html`<small>${x.packs} packs</small>` : ''}</button>`)}</div>`}
    <input class="input" placeholder="…or type what it is" value=${prod ? '' : product} onInput=${e => setProduct(e.target.value)} aria-label="Product name" />
    <div class="row gap open-qty"><span class="grow">How many ${unit[1]}</span><${Stepper} value=${qty} min=${1} max=${99} label=${`How many ${unit[1]}`} onChange=${d => setQty(x => Math.max(1, Math.min(99, x + d)))} /></div>
    ${kind === 'box' && html`<div class="row gap open-qty"><span class="grow small muted">Packs in a box</span><${Stepper} value=${perBox} min=${1} max=${60} label="Packs in a box" onChange=${d => setPerBox(x => Math.max(1, Math.min(60, x + d)))} /></div>
      <p class="small muted">${qty} ${qty === 1 ? 'box' : 'boxes'} = ${packsTotal} packs</p>`}
    <div class="field">What you paid${qty > 1 ? ` for all ${qty}` : ''}
      <div class="row gap"><input class="input grow" type="number" inputmode="decimal" min="0" placeholder="0" value=${paid} onInput=${e => setPaid(e.target.value)} /><${CurPick} cur=${cur} setCur=${setCur} /></div></div>
    ${kind === 'deck' && html`<div class="open-deck">${decks.length
      ? html`<p class="small">Its list is saved in Decks, so it can go into your collection in one tap — no scanning:</p>
        ${decks.map(d => { const k = [...deckWant(d).values()].reduce((a, b) => a + b, 0) * qty; return html`<button class="btn primary" onClick=${() => openDeck(d)}>🃏 Add all ${k} cards of “${d.name}”</button>`; })}`
      : html`<p class="small muted">No deck with this name is saved in Decks, so scan its cards (or import its list in Decks first, then it can be added in one tap).</p>`}</div>`}
    <label class="lg-check"><input type="checkbox" checked=${fresh} onChange=${e => setFresh(e.target.checked)} /> Start a new scan session and turn on the camera</label>
    <button class=${cx('btn big', kind === 'deck' && decks.length ? '' : 'primary')} onClick=${go}><${Icon} name="scan" /> ${kind === 'deck' && decks.length ? 'Scan the cards instead' : 'Start opening — scan the cards'}</button>
  <//>`;
}
function PackBanner({ a, session, rates, onFinish, onCancel }) {
  const [sure, setSure] = useState(false);
  const mine = session.filter(e => e.pack === a.id);
  const v = mine.reduce((s, e) => s + (price(e.pid, e.foil) || 0) * (e.n || 1), 0), k = mine.reduce((s, e) => s + (e.n || 1), 0);
  return html`<div class="pack-banner">
    <div class="grow"><div class="small muted">${KIND_ICON[kindOf(a)]} Opening${a.qty > 1 ? ` ${a.qty}×` : ''}${a.packs > 1 ? ` · ${a.packs} packs` : ''}</div><b>${a.product}</b>
      <div class="small">${cardWord(k)} · <b>${eur(v)}</b> pulled · paid ${paidText(a, rates)}</div></div>
    ${sure ? html`<div class="col-end"><button class="btn small danger" onClick=${() => { onCancel(); setSure(false); }}>Stop, don't save</button><button class="btn small" onClick=${() => setSure(false)}>Keep</button></div>`
      : html`<div class="col-end"><button class="btn primary" onClick=${onFinish}>Finish</button><button class="link small" onClick=${() => setSure(true)}>Cancel…</button></div>`}
  </div>`;
}
/** After Finish (or a deck added from its list): paid vs pulled, the best pulls. */
function PackResult({ rec, rates, onClose, onAgain }) {
  const pe = paidEur(rec, rates), diff = pe != null && rec.paid ? rec.value - pe : null;
  const top = [...rec.cards].sort((a, b) => b.v - a.v).slice(0, 5);
  return html`<${Sheet} title=${rec.product} onClose=${onClose}>
    <div class="pack-verdict">
      <div><div class="label">Pulled</div><div class="total">${eur(rec.value)}</div><div class="small muted">${cardWord(rec.cards.reduce((s, c) => s + c.n, 0))}</div></div>
      <div><div class="label">Paid</div><div class="sub-total">${rec.paid ? paidText(rec, rates) : '—'}</div></div>
    </div>
    ${diff != null && html`<p class=${cx('pack-diff', diff >= 0 ? 'up' : 'down')}>${diff >= 0 ? `+${eur(diff)} — worth more than you paid 🎉` : `−${eur(-diff)} — worth less than you paid`}</p>`}
    ${top.length > 0 && html`<h4>Best pulls</h4><div class="list">${top.map(c => html`<div class="lib-row"><${Thumb} pid=${c.pid} small />
      <span class="grow">${c.n > 1 ? `${c.n}× ` : ''}${fullName(cardOf(c.pid))}${c.foil ? ' ★' : ''}</span><b>${eur(c.v)}</b></div>`)}</div>`}
    <p class="small muted">Saved in ☰ → Opened & bought.</p>
    <div class="row gap"><button class="btn primary grow" onClick=${onAgain}>Open another</button><button class="btn grow" onClick=${onClose}>Done</button></div>
  <//>`;
}

// ---------------------------------------------------------------- SCAN
function ScanView() {
  const s = useStore();
  const rootRef = useRef(null), videoRef = useRef(null), guideRef = useRef(null), scRef = useRef(null);
  const [cam, setCam] = useState('off');
  const camRef = useRef('off'); camRef.current = cam;
  const [err, setErr] = useState('');
  const [st, setSt] = useState({ state: 'idle', info: null });
  const [paused, setPaused] = useState(false);
  const [torch, setTorch] = useState(false);
  const [flash, setFlash] = useState(0);
  const [manual, setManual] = useState(false);   // true, or the speech alternatives from the camera's 🎤 button
  const [editing, setEditing] = useState(null);
  const [lookFind, setLookFind] = useState(null);   // Look up mode + 🎤: what was heard
  const [stuck, setStuck] = useState(false);   // a card has been in the frame for a while without being recognised
  const P = usePacks(), rates = useFx();
  const [packSheet, setPackSheet] = useState(false);
  const [packDone, setPackDone] = useState(null);
  useEffect(() => {
    const h = () => { if (!pendingPackOpen) return; pendingPackOpen = false; if (activePack()) toast('Finish the one you’re opening first (Finish, above your cards).'); else setPackSheet(true); };
    h(); addEventListener('deckscan:open-pack', h); return () => removeEventListener('deckscan:open-pack', h);
  }, []);
  // "Start a new scan session and turn on the camera" (the user's ask: pick what you're opening → scanner + new session)
  const startedOpening = ({ fresh }) => { if (!fresh) return; store.sessionClear(); store.set({ scanQty: 1 }); setMode('add'); if (camRef.current !== 'on' && camRef.current !== 'starting') start(); };
  const finishOpen = () => {
    const a = activePack(); if (!a) return null;
    const cards = store.state.session.filter(e => e.pack === a.id).map(e => ({ pid: e.pid, foil: !!e.foil, n: e.n || 1, v: (price(e.pid, e.foil) || 0) * (e.n || 1) }));
    const rec = finishPack(cards); setPackDone(rec); return rec;
  };
  const [confirmClear, setConfirmClear] = useState(false);
  const [mode, setMode] = useState('add');
  const [foilMode, setFoilMode] = useState(false);
  const foilRef = useRef(false);
  foilRef.current = foilMode;   // 'add' to the collection, or 'look' = just show what the card does
  const [look, setLook] = useState(null);
  const modeRef = useRef('add');
  modeRef.current = mode;
  const game = useGame(s);
  const entryRef = useRef(null); // current game's matcher, thresholds and artwork groups

  const session = s.session;
  const total = session.reduce((a, e) => a + (price(e.pid, e.foil) || 0) * (e.n || 1), 0);
  const copies = session.reduce((a, e) => a + (e.n || 1), 0);
  const qty = Math.min(4, Math.max(1, s.settings.scanQty || 1));
  const last = session[0];

  const addPid = useCallback((pid, how, foilSaid) => {
    const foil = !!foilSaid || ((how === 'scan' || how === 'manual') && foilRef.current);   // "All foil" switch: every card added here counts as foil
    // ×1–×4 picked before scanning: each scan adds that many copies (fix it after with − / +)
    const n = how === 'scan' || how === 'manual' ? Math.min(4, Math.max(1, store.state.settings.scanQty || 1)) : 1;
    store.add(pid, n, foil);
    const ap = activePack();   // a pack being opened: this card counts toward it
    const entry = { id: uid(), pid, foil, n, t: Date.now(), how, ...(ap && ap.game === gameOf(pid) ? { pack: ap.id } : {}) };
    store.sessionAdd(entry);
    const st = store.state.settings;
    if (st.sound) beep();
    if (st.vibrate) navigator.vibrate?.(40);
    setFlash(f => f + 1);
  }, []);

  const start = async () => {
    setErr(''); setCam('starting');
    try {
      const entry = await loadMatcher(game);
      entryRef.current = entry;
      const sc = new Scanner({
        video: videoRef.current, rootEl: () => rootRef.current, guideEl: () => guideRef.current, matcher: entry.matcher,
        thresholds: () => {
          const t = entryRef.current?.thresholds || { accept: 0.5, margin: 0.06, release: 0.4 };
          const sens = store.state.settings.sensitivity;
          return { accept: t.accept, margin: Math.max(0.02, t.margin - sens * 0.01), release: t.release, slack: sens * 0.04 };
        },
        onAdd: top => {
          const pid = preferredMember(entryRef.current.groupMembers.get(top.g), store.state.settings.preferSet);
          if (modeRef.current !== 'look') return addPid(pid, 'scan');
          if (scRef.current) scRef.current.paused = true;   // hold the camera while the card is shown
          if (store.state.settings.vibrate) navigator.vibrate?.(30);
          setLook(pid);
        },
        onState: (state, info) => setSt({ state, info }),
      });
      scRef.current = sc;
      window.__scanner = sc; // handy for debugging from the browser console
      await sc.start();
      setCam('on');
    } catch (e) {
      setCam('error');
      setErr(e.name === 'NotAllowedError' ? 'Camera permission was blocked. Allow the camera for this site in Chrome’s site settings, then try again.' : (e.message || String(e)));
    }
  };
  const stop = () => { scRef.current?.stop(); scRef.current = null; setCam('off'); setTorch(false); };

  useEffect(() => {
    const vis = () => { if (document.hidden && scRef.current) stop(); };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); stop(); };
  }, []);
  useEffect(() => { if (scRef.current) scRef.current.paused = paused; }, [paused]);
  // a card held in the frame for 4 s without a match → offer "Say the name"
  useEffect(() => {
    if (st.state !== 'tracking') { if (st.state === 'locked') setStuck(false); return; }
    const t = setTimeout(() => setStuck(true), 4000);
    return () => clearTimeout(t);
  }, [st.state]);
  // switching game while the camera runs: swap in that game's matcher
  useEffect(() => {
    if (!scRef.current) return;
    let alive = true;
    loadMatcher(game).then(entry => {
      if (!alive || !scRef.current) return;
      entryRef.current = entry;
      scRef.current.o.matcher = entry.matcher;
      scRef.current.reset();
    }).catch(e => toast(e.message));
    return () => { alive = false; };
  }, [game]);

  const nOf = e => e.n || 1;
  const undo = e => { store.add(e.pid, -nOf(e), e.foil); store.sessionRemove(e.id); };
  const switchTo = (e, pid) => { if (pid === e.pid) return; store.add(e.pid, -nOf(e), e.foil); store.add(pid, nOf(e), e.foil); store.sessionUpdate(e.id, { pid }); };
  const toggleFoil = e => { store.add(e.pid, -nOf(e), e.foil); store.add(e.pid, nOf(e), !e.foil); store.sessionUpdate(e.id, { foil: !e.foil }); };
  const setCopies = (e, d) => { const n = Math.max(1, Math.min(20, nOf(e) + d)); if (n === nOf(e)) return; store.add(e.pid, n - nOf(e), e.foil); store.sessionUpdate(e.id, { n }); };

  const lastCard = last && cardOf(last.pid);
  const versions = last ? db.prByCard.get(lastCard?.id) || [] : [];
  const dbg = s.settings.debug && st.info;
  const collTotal = useMemo(() => Object.entries(s.coll).filter(([pid]) => gameOf(pid) === game)
    .reduce((a, [pid, e]) => a + (e.n || 0) * (price(pid) || 0) + (e.f || 0) * (price(pid, true) || 0), 0), [s.coll, game]);

  return html`<div class="scan">
    ${look && html`<${CardSheet} cardId=${cardOf(look).id} focus=${look}
      onAdd=${pid => { addPid(pid, 'lookup'); toast('Added to your collection'); }}
      onClose=${() => { setLook(null); if (scRef.current) { scRef.current.paused = paused; scRef.current.reset(); } }} />`}
    <div class="hud">
      <div><div class="label">This session</div><div class="total">${eur(total)}</div><div class="small muted">${copies} card${copies === 1 ? '' : 's'}</div></div>
      <div class="right"><div class="label">${GAMES[game].name} collection</div><div class="sub-total">${eur(collTotal)}</div>
        ${session.length > 0 && html`<button class="link small" onClick=${() => setConfirmClear(true)}>New session</button>`}</div>
    </div>

    <div class="cam" ref=${rootRef}>
      <video ref=${videoRef} playsinline muted></video>
      <div class="cam-game"><${GameSwitch} value=${game} onChange=${setGame} small /></div>
      <div class="cam-mode seg small"><button class=${cx(mode === 'add' && 'on')} onClick=${() => setMode('add')}>Add</button><button class=${cx(mode === 'look' && 'on')} onClick=${() => setMode('look')}>Look up</button></div>
      ${mode === 'add' && html`<div class="cam-qty seg small" role="group" aria-label="Copies per scan">${[1, 2, 3, 4].map(k => html`<button class=${cx(qty === k && 'on')} aria-pressed=${qty === k} onClick=${() => store.set({ scanQty: k })}>×${k}</button>`)}</div>`}
      ${mode === 'add' && html`<button class=${cx('cam-foil', foilMode && 'on')} onClick=${() => setFoilMode(!foilMode)} aria-pressed=${foilMode}><${Icon} name="star" size="14" /> ${foilMode ? 'All foil: ON' : 'All foil'}</button>`}
      <div ref=${guideRef} class=${cx('guide', `st-${st.state}`, cam !== 'on' && 'dim')}>
        ${flash > 0 && html`<i class="flash" key=${'f' + flash}></i>`}
        <i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>
        ${cam === 'on' && html`<div class="guide-hint">${paused ? 'Paused' : st.state === 'locked' ? (mode === 'look' ? 'Found ✓' : 'Added ✓ — next card') : st.state === 'tracking' ? 'Hold still…' : mode === 'look' ? 'Hold a card inside the frame to see what it does' : 'Hold one card inside the frame'}</div>`}
      </div>
      ${cam !== 'on' && html`<div class="cam-cta">
        ${cam === 'starting' ? html`<div class="spinner"></div><p>Starting camera…</p>`
          : html`<button class="btn primary big" onClick=${start}><${Icon} name="scan" /> Start scanning</button>
          ${err && html`<p class="err">${err}</p>`}
          <p class="small muted">Hold cards one at a time inside the frame. Each card is added automatically. Lift it out and put the next one in.</p>`}
      </div>`}
      ${cam === 'on' && voiceOK() && html`<div class=${cx('cam-say', stuck && 'stuck')}>
        <${MicButton} cls="btn" label="Say the card’s name" text=${stuck ? 'Not recognised? Say the name' : 'Say the name'}
          onHeard=${a => { setStuck(false); if (mode === 'look') setLookFind(a); else setManual(a); }} onError=${toast} /></div>`}
      ${cam === 'on' && html`<div class="cam-tools">
        ${scRef.current?.torchSupported && html`<button class=${cx('round', torch && 'on')} aria-label="Flashlight" onClick=${async () => { try { await scRef.current.setTorch(!torch); setTorch(!torch); } catch {} }}><${Icon} name="torch" /></button>`}
        <button class="round" aria-label=${paused ? 'Resume' : 'Pause'} onClick=${() => setPaused(!paused)}><${Icon} name=${paused ? 'play' : 'pause'} /></button>
        <button class="round" aria-label="Stop camera" onClick=${stop}><${Icon} name="x" /></button>
      </div>`}
      ${dbg && html`<div class="debug">${(st.info.results || []).map(r => html`<div>${fullName(cardOf(entryRef.current?.fpIds[r.i]))} <b>${r.s.toFixed(3)}</b></div>`)}
        <div>contrast ${st.info.contrast.toFixed(0)} · margin ${st.info.margin.toFixed(3)} ${st.info.moving ? '· moving' : ''} · ${st.state}</div></div>`}
    </div>

    <div class="tray">
      ${P.active && html`<${PackBanner} a=${P.active} session=${session} rates=${rates} onFinish=${finishOpen} onCancel=${cancelPack} />`}
      ${last ? html`<div class="last" key=${last.id}>
        <div class="row">
          <div onClick=${() => setEditing(lastCard.id)}><${Thumb} pid=${last.pid} /></div>
          <div class="grow" onClick=${() => setEditing(lastCard.id)}>
            <div class="name">${fullName(lastCard)}</div>
            <div class="small muted">${prLabel(db.prById.get(last.pid))} · ${db.prById.get(last.pid).r}</div>
          </div>
          <div class="price">${eur((price(last.pid, last.foil) || 0) * nOf(last))}${nOf(last) > 1 ? html`<div class="small muted">${eur(price(last.pid, last.foil))} each</div>` : ''}</div>
        </div>
        <div class="row gap wrap">
          ${versions.length > 1 && versions.slice(0, 8).map(p => html`<button class=${cx('chip', p.id === last.pid && 'on')} onClick=${() => switchTo(last, p.id)}>${setShort(p.set)} ${p.no}${p.v ? ' ' + p.v : ''} · ${eur(price(p.id, last.foil))}</button>`)}
        </div>
        <div class="row gap">
          <button class=${cx('chip', last.foil && 'on')} onClick=${() => toggleFoil(last)}><${Icon} name="star" size="14" /> Foil</button>
          <span class="small muted">Copies</span><${Stepper} value=${nOf(last)} min=${1} max=${20} label="Copies of this card" onChange=${d => setCopies(last, d)} />
          <span class="grow"></span>
          <button class="btn small" onClick=${() => undo(last)}>Undo</button>
        </div>
      </div>` : html`<p class="muted center small">Scanned cards appear here with their Cardmarket price.</p>`}
      <div class="row gap">
        <button class="btn grow" onClick=${() => setManual(true)}><${Icon} name="search" size="18" /> Add by name</button>
        ${!P.active && mode === 'add' && html`<button class="btn grow" onClick=${() => setPackSheet(true)}><${Icon} name="packs" size="18" /> Open a pack, box or deck</button>`}
      </div>
      ${session.length > 1 && html`<div class="session-list">${session.slice(1, 40).map(e => {
        const c = cardOf(e.pid), p = db.prById.get(e.pid);
        return html`<div class="s-row"><span class="grow" onClick=${() => setEditing(c.id)}>${nOf(e) > 1 ? html`<b>${nOf(e)}×</b> ` : ''}${fullName(c)} <span class="muted small">${prLabel(p)}${e.foil ? ' ★' : ''}</span></span>
          <b>${eur((price(e.pid, e.foil) || 0) * nOf(e))}</b><button class="icon-btn" aria-label="Remove" onClick=${() => undo(e)}><${Icon} name="x" size="16" /></button></div>`;
      })}</div>`}
    </div>
    ${manual && html`<${ManualAdd} game=${game} heard=${Array.isArray(manual) ? manual : null} onClose=${() => setManual(false)}
      onPick=${(pid, o) => { addPid(pid, 'manual', o?.foil); setManual(false); }} />`}
    ${lookFind && html`<${Sheet} title="Look up a card" onClose=${() => setLookFind(null)}>
      <${CardFind} game=${game} heard=${lookFind} onCard=${c => { setLookFind(null); setLook(thumbPid(c.id)); }} /><//>`}
    ${editing && html`<${CardSheet} cardId=${editing} focus=${last?.pid} onClose=${() => setEditing(null)} />`}
    ${confirmClear && html`<${Confirm} text=${`Start a new session? The running total resets to €0 and copies per scan go back to ×1. Your cards stay in the collection.${P.active ? ` The pack you're opening (${P.active.product}) is finished first.` : ''}`} yes="New session"
      onYes=${() => { if (activePack()) finishOpen(); store.sessionClear(); store.set({ scanQty: 1 }); }} onClose=${() => setConfirmClear(false)} />`}
    ${packSheet && html`<${OpenPackSheet} game=${game} onClose=${() => setPackSheet(false)} onStarted=${startedOpening} onDeckDone=${setPackDone} />`}
    ${packDone && html`<${PackResult} rec=${packDone} rates=${rates} onClose=${() => setPackDone(null)} onAgain=${() => { setPackDone(null); setPackSheet(true); }} />`}
  </div>`;
}

// ---------------------------------------------------------------- LIBRARY
function LibraryView() {
  const s = useStore();
  const [q, setQ] = useState('');
  const [colors, setColors] = useState([]);
  const [types, setTypes] = useState([]);
  const [share, setShare] = useState(false);
  const [shareLib, setShareLib] = useState(false);
  const [show, setShow] = useState('mine');   // mine · all · have = cards I own in any version · none = cards I don't own at all
  const owned = show === 'mine';
  const [group, setGroupS] = useState(() => { try { return localStorage.getItem('deckscan.libGroup') === '1'; } catch { return false; } });   // one row per card, all versions together
  const setGroup = v => { setGroupS(v); try { localStorage.setItem('deckscan.libGroup', v ? '1' : '0'); } catch {} };
  const [sort, setSort] = useState('value');
  const [setF, setSetF] = useState('');
  const [eds, setEds] = useState([]);   // overall editions: retail / beta / promo / upcoming (Cyberpunk)
  const [where, setWhere] = useState(() => { const w = pendingWhere; pendingWhere = null; return w || ''; });   // '' anywhere · '~left' not in a deck box · '~free' not placed · a place key
  const [stats, setStats] = useState({});
  const [open, setOpen] = useState(null);
  const game = useGame(s);
  useEffect(() => { setColors([]); setTypes([]); setSetF(''); setEds([]); setStats({}); if (game === 'mtg' && sort === 'ram') setSort('value'); }, [game]);
  useEffect(() => {
    const take = () => { if (!pendingLib) return; const { tags, kw } = pendingLib; setStats({ ...(tags ? { tags } : {}), ...(kw ? { kw } : {}) }); setQ(''); setOpen(null); pendingLib = null; window.scrollTo(0, 0); };
    take();
    addEventListener('deckscan:lib', take);
    return () => removeEventListener('deckscan:lib', take);
  }, []);

  const totals = useMemo(() => {
    let v = 0, n = 0, u = 0; const cards = new Set();
    for (const [pid, e] of Object.entries(s.coll)) {
      const k = (e.n || 0) + (e.f || 0); if (!k || !db.prById.has(pid) || gameOf(pid) !== game) continue;
      n += k; u++; cards.add(db.prById.get(pid).c); v += (e.n || 0) * (price(pid) || 0) + (e.f || 0) * (price(pid, true) || 0);
    }
    return { v, n, u, d: cards.size };
  }, [s.coll, game]);
  // copies of each card in any version ("do I own it at all?")
  const byCard = useMemo(() => {
    const m = new Map();
    for (const [pid, e] of Object.entries(s.coll)) { const k = (e.n || 0) + (e.f || 0), p = db.prById.get(pid); if (k && p) m.set(p.c, (m.get(p.c) || 0) + k); }
    return m;
  }, [s.coll]);

  const [rows, edCounts] = useMemo(() => {
    const ids = new Set(filterCards({ q, colors, types, game, stats }).map(c => c.id));
    let list = db.printings.filter(p => ids.has(p.c) && (!setF || (setF === '@extra' ? db.sets[p.set]?.extra : p.set === setF)));
    if (owned) list = list.filter(p => store.qty(p.id) > 0);
    if (show === 'have') list = list.filter(p => byCard.get(p.c) > 0);
    if (show === 'none') list = list.filter(p => !byCard.get(p.c));
    if (where) list = list.filter(p => { const l = locOf(s.coll[p.id]); return where === '~left' ? leftOf(s.coll[p.id]) > 0 : where === '~free' ? l.free > 0 : (l.placed[where] || 0) > 0; });
    const counts = {};
    if (game === 'cyberpunk') {
      for (const p of list) { const k = editionOf(p.set); counts[k] = (counts[k] || 0) + (owned ? store.qty(p.id) : 1); }
      if (eds.length) list = list.filter(p => eds.includes(editionOf(p.set)));
    }
    const val = p => { const e = s.coll[p.id] || {}; return (e.n || 0) * (price(p.id) || 0) + (e.f || 0) * (price(p.id, true) || 0); };
    const byNumber = (a, b) => db.setOrder.indexOf(a.set) - db.setOrder.indexOf(b.set) || parseInt(a.no.replace(/\D/g, '')) - parseInt(b.no.replace(/\D/g, ''));
    const by = {
      value: (a, b) => val(b) - val(a) || (price(b.id) || 0) - (price(a.id) || 0),
      price: (a, b) => (price(b.id) || 0) - (price(a.id) || 0),
      name: (a, b) => fullName(cardOf(a.id)).localeCompare(fullName(cardOf(b.id))),
      number: byNumber,
      recent: (a, b) => (s.coll[b.id]?.t || 0) - (s.coll[a.id]?.t || 0),
    }[sort] || ((a, b) => byStat(STAT_SORT[sort])(cardOf(a.id), cardOf(b.id)) || (price(b.id) || 0) - (price(a.id) || 0));
    list.sort(by);
    if (!group) return [list, counts];
    // one row per card: the versions that passed the filters, totals over every version
    const groups = new Map();
    for (const p of list) { let g = groups.get(p.c); if (!g) groups.set(p.c, g = { group: true, id: p.c, prs: [] }); g.prs.push(p); }
    const out = [...groups.values()].map(g => {
      const all = db.prByCard.get(g.id) || [];
      const mine = all.filter(p => store.qty(p.id) > 0).sort((a, b) => store.qty(b.id) - store.qty(a.id) || val(b) - val(a));
      const shown = mine.find(p => g.prs.includes(p)) || [...g.prs].sort(byNumber)[0];
      const prices = all.map(p => price(p.id)).filter(x => x != null);
      return { ...g, rep: shown, mine, versions: all.length, val: mine.reduce((a, p) => a + val(p), 0), from: prices.length ? Math.min(...prices) : null,
        t: Math.max(0, ...mine.map(p => s.coll[p.id]?.t || 0)) };
    });
    if (sort === 'value') out.sort((a, b) => b.val - a.val);
    if (sort === 'recent') out.sort((a, b) => b.t - a.t);
    return [out, counts];
  }, [s.coll, q, colors, types, show, group, byCard, sort, setF, eds, game, stats, where]);
  const left = useMemo(() => { let n = 0, v = 0; for (const [pid, e] of Object.entries(s.coll)) { if (!db.prById.has(pid) || gameOf(pid) !== game) continue; const k = leftOf(e), t = (e.n || 0) + (e.f || 0); n += k; v += t ? k * ((e.n || 0) * (price(pid) || 0) + (e.f || 0) * (price(pid, true) || 0)) / t : 0; } return { n, v }; }, [s.coll, game]);
  const places = useMemo(() => allPlaces(s.coll, s.decks, game, gameOf, (pid, e) => (e.n || 0) * (price(pid) || 0) + (e.f || 0) * (price(pid, true) || 0)), [s.coll, s.decks, game]);

  return html`<div class="page">
    <${GameSwitch} value=${game} onChange=${setGame} />
    <div class="stat-row">
      <div><div class="label">${GAMES[game].name} collection value</div><div class="total">${eur(totals.v)}</div></div>
      <div class="right small muted">${totals.n} cards<br />${totals.d} different cards<br />${totals.u} versions<br />prices ${pricesDate(game)}</div>
    </div>
    <div class="row gap lib-actions">
      <button class="btn ask-claude grow" onClick=${() => setShare(true)}><${Icon} name="copy" size="16" /> Copy for Claude — deck advice</button>
      <button class="btn grow" onClick=${() => setShareLib(true)}><${Icon} name="share" size="16" /> ${sync.joined ? 'Shared library' : 'Share my library'}</button>
    </div>
    ${share && html`<${CopySheet} title="Ask Claude for deck advice" text=${exportText(game, s.coll, s.decks)} onClose=${() => setShare(false)} />`}
    ${shareLib && html`<${ShareLibrarySheet} onClose=${() => setShareLib(false)} />`}
    <input class="input" type="search" placeholder="Search cards, tags…" value=${q} onInput=${e => setQ(e.target.value)} />
    <${ChipToggle} options=${GAME_COLORS[game]} value=${colors} onChange=${setColors} render=${c => html`<${Dot} color=${c} /> ${c}`} />
    <${ChipToggle} options=${GAME_TYPES[game]} value=${types} onChange=${setTypes} />
    <${StatFilters} game=${game} value=${stats} onChange=${setStats} />
    ${game === 'cyberpunk' && html`<div class="chips editions" role="group" aria-label="Edition">${EDITIONS.filter(([k]) => edCounts[k] || eds.includes(k)).map(([k, label]) => html`<button class=${cx('chip', eds.includes(k) && 'on')} aria-pressed=${eds.includes(k)}
      title=${k === 'upcoming' ? 'Not on Cardmarket yet: prize cards not handed out yet, sets before release' : ''} onClick=${() => { setEds(eds.includes(k) ? eds.filter(x => x !== k) : [...eds, k]); setSetF(''); }}>${label} <span class="muted">${edCounts[k] || 0}</span></button>`)}</div>`}
    <div class="row gap wrap">
      <select class=${cx('select', (show === 'have' || show === 'none') && 'on')} value=${show} aria-label="Show"
        onChange=${e => { setShow(e.target.value); if (e.target.value !== 'mine') setWhere(''); }}>
        <option value="mine">My cards</option><option value="all">All cards</option>
        <option value="have">Cards I own (any version)</option><option value="none">Cards I don't own at all</option></select>
      <button class=${cx('chip', group && 'on')} aria-pressed=${group} onClick=${() => setGroup(!group)}
        title="Each card once, with your copies of every version added up">One row per card</button>
      <select class="select" value=${setF} onChange=${e => setSetF(e.target.value)} aria-label="Set">
        <option value="">${game === 'cyberpunk' ? 'Exact product: all' : 'All sets'}</option>${(db.games[game]?.setOrder || []).filter(k => !db.sets[k]?.extra && (game !== 'cyberpunk' || !eds.length || eds.includes(editionOf(k)))).map(k => html`<option value=${k}>${setName(k)}</option>`)}
        ${(db.games[game]?.setOrder || []).some(k => db.sets[k]?.extra) && html`<option value="@extra">Other sets (suggested decks)</option>`}
      </select>
      ${owned && (places.list.length > 0 || where) && html`<select class=${cx('select', where && 'on')} value=${where} onChange=${e => setWhere(e.target.value)} aria-label="Where">
        <option value="">Where: anywhere</option><option value="~left">Cards I have left — not in a deck box (${left.n})</option><option value="~free">Not placed (${places.free})</option>
        ${places.list.map(x => html`<option value=${x.key}>${placeLabel(x.key, s.decks)} (${x.n} · ${eur(x.v)})</option>`)}</select>`}
      <select class="select" value=${sort} onChange=${e => setSort(e.target.value)} aria-label="Sort">
        <option value="value">Sort: € worth of my copies</option><option value="price">Sort: € price per card</option>
        <option value="cost">Sort: ${game === 'mtg' ? 'mana value' : 'cost'} (low → high)</option><option value="power">Sort: power (low → high)</option>${game !== 'mtg' && html`<option value="ram">Sort: RAM (low → high)</option>`}
        <option value="name">Sort: name</option><option value="number">Sort: set & number</option><option value="recent">Sort: recently added</option>
      </select>
    </div>
    ${where === '~left' && html`<div class="row gap place-bar"><span class="grow">🗂️ <b>Cards I have left</b> — ${left.n} copies · ${eur(left.v)}<div class="small muted">Copies not in any deck box (binders and not placed count as left). Free to build a new deck with.</div></span></div>`}
    ${where && where !== '~free' && where !== '~left' && html`<${PlaceBar} where=${where} decks=${s.decks} coll=${s.coll} game=${game} onDone=${() => setWhere('')} />`}
    ${!rows.length && html`<p class="muted center">${owned && !Object.keys(s.coll).length ? 'No cards yet. Scan some on the Scan tab.' : show === 'none' ? 'You own at least one copy of every card that matches.' : 'No cards match.'}</p>`}
    <div class="list">
      ${rows.slice(0, 400).map(p => {
        if (p.group) {
          const c = db.cardById.get(p.id), t = byCard.get(p.id) || 0;
          const parts = p.mine.map(v => { const e = s.coll[v.id] || {}; return `${prLabel(v)} ×${e.n ? e.n : ''}${e.n && e.f ? ' + ' : ''}${e.f ? e.f + '★' : ''}`; });
          return html`<button class="lib-row" onClick=${() => setOpen({ card: c.id, pid: p.rep.id })}>
            <${Thumb} pid=${p.rep.id} />
            <div class="grow left">
              <div class="name">${fullName(c)}</div>
              <div class="small muted">${t ? parts.join(' · ') : 'You don’t own it'}</div>
              <div class="small">${p.versions > 1 ? `${p.versions} versions · from ` : ''}${eur(p.from)}${p.versions > 1 ? '' : ' each'}${statLine(c) ? html` <span class="muted">· ${statLine(c)}</span>` : ''}</div>
            </div>
            <div class="col-end">
              ${t ? html`<span class="qty">×${t}</span><b>${eur(p.val)}</b>` : html`<span class="muted small">none</span>`}
            </div>
          </button>`;
        }
        const c = cardOf(p.id), e = s.coll[p.id] || {}, k = (e.n || 0) + (e.f || 0), t = byCard.get(p.c) || 0;
        return html`<button class="lib-row" onClick=${() => setOpen({ card: c.id, pid: p.id })}>
          <${Thumb} pid=${p.id} />
          <div class="grow left">
            <div class="name">${fullName(c)}</div>
            <div class="small muted">${prLabel(p)} · ${p.r}</div>
            <div class="small">${eur(price(p.id))} each${statLine(c) ? html` <span class="muted">· ${statLine(c)}</span>` : ''}</div>
          </div>
          <div class="col-end">
            ${where === '~left' ? html`<span class="qty">${leftOf(e)} left</span><span class="small muted">of ${k}</span>`
              : k > 0 ? html`<span class="qty">×${e.n || 0}${e.f ? html` <span class="foil">+${e.f}★</span>` : ''}</span>`
              : t > 0 ? html`<span class="small own-other" title="You own this card in another version">✓ ${t} in another version</span>` : html`<span class="muted small">—</span>`}
            ${k > 0 && html`<b>${eur((e.n || 0) * (price(p.id) || 0) + (e.f || 0) * (price(p.id, true) || 0))}</b>`}
            ${k > 0 && t > k && where !== '~left' && html`<span class="small muted">${t} in all versions</span>`}
          </div>
        </button>`;
      })}
    </div>
    ${rows.length > 400 && html`<p class="muted center small">Showing 400 of ${rows.length}. Search to narrow down.</p>`}
    ${open && html`<${CardSheet} cardId=${open.card} focus=${open.pid} onClose=${() => setOpen(null)} />`}
  </div>`;
}

// ---------------------------------------------------------------- shared library: one library, edited by you and the friends you invite
function ShareLibrarySheet({ onClose }) {
  const sy = useSync();
  const sh = sy.libShare, members = sy.members || [];
  const [name, setName] = useState(sh?.name || (sy.user?.name || '').split(/\s+/)[0] || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const [confirm, setConfirm] = useState(null);   // 'stop' | 'leave' | member uid
  useEffect(() => { if (sh?.name != null) setName(sh.name); }, [sh?.code]);
  const run = async f => { setBusy(true); setErr(''); try { await f(); setConfirm(null); } catch (e) { setErr(e.message || String(e)); } setBusy(false); };
  if (!sy.user) return html`<${Sheet} title="Share my library" onClose=${onClose}>
    <p>Invite a friend into your library: you both see the same cards and decks, and you can both scan cards into it.</p>
    <p class="small muted">Sharing goes through your synced library, so sign in first.</p>
    <button class="btn primary" onClick=${() => { onClose(); location.hash = '#settings'; }}>Go to Settings → Sign in with Google</button>
  <//>`;
  if (sy.joined) return html`<${Sheet} title="Shared library" onClose=${onClose}>
    <p>You’re in <b>${sy.joined.name ? `${sy.joined.name}’s` : 'a'} shared library</b>. Your Library, Scan and Decks show ${sy.joined.name ? sy.joined.name + '’s' : 'the host’s'} cards and decks — anything you scan, add, remove or change in a deck goes there, and ${sy.joined.name || 'the host'} sees it right away.</p>
    <p class="small muted">Your own cards and decks are kept aside, untouched. They come back when you leave, or if ${sy.joined.name || 'the host'} stops sharing.</p>
    ${confirm === 'leave'
      ? html`<div class="row gap"><span class="small grow">Leave and go back to your own cards?</span>
          <button class="btn danger" disabled=${busy} onClick=${() => run(() => leaveLibrary())}>Leave</button><button class="btn" onClick=${() => setConfirm(null)}>Stay</button></div>`
      : html`<button class="btn" onClick=${() => setConfirm('leave')}>Leave the shared library…</button>`}
    ${err && html`<p class="small bad-text">${err}</p>`}
  <//>`;
  const link = sh?.code ? inviteLink(sy.user.uid, sh.code) : '';
  const msg = `Join my Deckscan card library — we both see and edit the same cards and decks:`;
  const copy = () => (navigator.clipboard?.writeText(`${msg} ${link}`) || Promise.reject()).then(() => setDone('copied'), () => setDone('fail'));
  const send = async () => {
    if (!navigator.share) return copy();
    try { await navigator.share({ text: `${msg}\n${link}` }); setDone('shared'); } catch (e) { if (e?.name !== 'AbortError') copy(); }
  };
  return html`<${Sheet} title="Share my library" onClose=${onClose}>
    <p class="small muted">Send the invite link to a friend. When they join (signed in with their own Google account), their Deckscan shows <b>your cards and decks</b>: you both see the same counts, both can scan cards in and remove them, and both can build and edit the decks. Their own cards are kept aside meanwhile. You’re the host: remove someone or stop sharing any time.</p>
    <label class="label" for="share-name">Your name (shown to them)</label>
    <div class="row gap"><input id="share-name" class="input grow" maxlength="40" value=${name} placeholder="e.g. Nikita" onInput=${e => setName(e.target.value)} />
      ${sh?.code && name.trim() !== (sh.name || '') && html`<button class="btn" disabled=${busy} onClick=${() => run(() => startSharing(name))}>Save</button>`}</div>
    ${!sh?.code ? html`<button class="btn primary" disabled=${busy} onClick=${() => run(() => startSharing(name))}>${busy ? 'Making the link…' : 'Make an invite link'}</button>`
      : html`<div class="share-link"><input class="input" readonly value=${link} onFocus=${e => e.target.select()} /></div>
        <div class="row gap"><button class="btn primary grow" onClick=${send}><${Icon} name="share" size="16" /> Send invite</button>
          <button class="btn grow" onClick=${copy}><${Icon} name=${done === 'copied' ? 'check' : 'copy'} size="16" /> ${done === 'copied' ? 'Copied' : 'Copy link'}</button></div>
        <h4>People in your library</h4>
        ${!members.length ? html`<p class="small muted">Nobody yet. They appear here once they open the link and tap Join.</p>`
          : html`<div class="list">${members.map(m => html`<div class="list-row member-row"><span class="grow left"><b>${m.name || m.email || 'Someone'}</b>
              <div class="small muted">${m.email || ''}${m.at ? ` · joined ${new Date(m.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}</div></span>
              ${confirm === m.uid
                ? html`<button class="btn small danger" disabled=${busy} onClick=${() => run(() => removeMember(m.uid))}>Remove</button><button class="btn small" onClick=${() => setConfirm(null)}>Keep</button>`
                : html`<button class="btn small" onClick=${() => setConfirm(m.uid)}>Remove…</button>`}</div>`)}</div>`}
        ${confirm === 'stop'
          ? html`<div class="row gap"><span class="small grow">Everyone loses access and the link stops working. Your cards and decks stay as they are.</span>
              <button class="btn danger" disabled=${busy} onClick=${() => run(stopSharing)}>Stop sharing</button><button class="btn" onClick=${() => setConfirm(null)}>Keep</button></div>`
          : html`<button class="btn small" onClick=${() => setConfirm('stop')}>Stop sharing…</button>`}`}
    ${err && html`<p class="small bad-text">${err}</p>`}
  <//>`;
}

const JOIN_KEY = 'deckscan.pendingJoin';
const pendingJoinGet = () => { try { return JSON.parse(localStorage.getItem(JOIN_KEY) || 'null'); } catch { return null; } };
const pendingJoinSet = v => { try { v ? localStorage.setItem(JOIN_KEY, JSON.stringify(v)) : localStorage.removeItem(JOIN_KEY); } catch {} };
/** Opened an invite link (#join=…): sign in if needed, then join. Kept across the Google sign-in trip. */
function JoinSheet({ invite, onClose }) {
  const sy = useSync();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const close = () => { pendingJoinSet(null); onClose(); };
  const join = async () => {
    setBusy(true); setErr('');
    try { const n = await joinLibrary(invite); close(); toast(`You’re in ${n ? n + '’s' : 'the'} shared library`, { ms: 4000 }); location.hash = '#library'; }
    catch (e) { setErr(e.message || String(e)); }
    setBusy(false);
  };
  const title = 'Join a shared library';
  if (sy.status === 'starting' || sy.signingIn) return html`<${Sheet} title=${title} onClose=${close}><div class="spinner" /><p class="muted center small">Checking your sign-in…</p><//>`;
  if (!sy.user) return html`<${Sheet} title=${title} onClose=${close}>
    <p>Someone invited you into their Deckscan card library. To join, sign in with your Google account first — after signing in, this invite opens again.</p>
    <button class="btn primary" onClick=${() => signInWithGoogle()}>Sign in with Google</button>
    <button class="btn" onClick=${close}>Not now</button>
  <//>`;
  if (invite.host === sy.user.uid) return html`<${Sheet} title=${title} onClose=${close}><p>That’s your own invite link — send it to your friend.</p><button class="btn" onClick=${close}>OK</button><//>`;
  if (sy.joined?.host === invite.host) return html`<${Sheet} title=${title} onClose=${close}><p>You’re already in ${sy.joined.name ? sy.joined.name + '’s' : 'this'} shared library.</p><button class="btn" onClick=${close}>OK</button><//>`;
  return html`<${Sheet} title=${title} onClose=${close}>
    <p>While you’re in it, your <b>Library, Scan and Decks</b> show the host’s cards and decks. You can both scan cards in, remove them and edit the decks — changes show up on both phones.</p>
    <p class="small muted">Your own cards and decks are kept aside, untouched, and come back when you leave or the host stops sharing.${sy.joined ? ` You’ll leave ${sy.joined.name ? sy.joined.name + '’s' : 'the other'} shared library.` : ''} The host sees your name and email (${sy.user.email || sy.user.name}).</p>
    <button class="btn primary" disabled=${busy} onClick=${async () => { if (sy.joined) await leaveLibrary(); join(); }}>${busy ? 'Joining…' : 'Join'}</button>
    <button class="btn" onClick=${close}>Not now</button>
    ${err && html`<p class="small bad-text">${err}</p>`}
  <//>`;
}

// ---------------------------------------------------------------- DECKS
// ---------------------------------------------------------------- Claude advisor: copy out, import back
function CopySheet({ title, text, onClose, note }) {
  const ref = useRef();
  const [done, setDone] = useState(false);
  const copy = () => {
    const ok = () => setDone(true);
    (navigator.clipboard?.writeText(text) || Promise.reject()).then(ok, () => { ref.current?.select(); document.execCommand?.('copy') && ok(); });
  };
  return html`<${Sheet} title=${title} onClose=${onClose}>
    <p class="small muted">${note || html`Paste this into your Claude chat (the TCG project) and ask for advice — e.g. "build me a deck from my cards" or "which cards should I buy next?". Claude answers with a deck list you can bring back with <b>Decks → Import deck</b>.`}</p>
    <div class="row gap"><button class="btn primary grow" onClick=${copy}><${Icon} name=${done ? 'check' : 'copy'} size="18" /> ${done ? 'Copied' : 'Copy'}</button>
      <a class="btn grow" href="https://claude.ai/new" target="_blank" rel="noopener">Open Claude <${Icon} name="ext" size="14" /></a></div>
    <textarea ref=${ref} class="input share-text" readonly value=${text} onFocus=${e => e.target.select()} />
    <p class="small muted">${text.length.toLocaleString('en')} characters</p>
  <//>`;
}

/** Send a deck to a friend: a link that opens it in their Deckscan (share sheet on phones), or the list as text. */
function SendDeck({ deck, onClose }) {
  const game = deckGame(deck);
  const withGuideAvail = hasGuide(deck);
  const [guide, setGuide] = useState(withGuideAvail);
  const [link, setLink] = useState('');
  const [done, setDone] = useState('');
  useEffect(() => { let on = true; setLink(''); deckLink(deck, guide).then(l => on && setLink(l)); return () => { on = false; }; }, [guide, deck.updated]);
  const msg = `${deck.name}: my ${GAMES[game].name} deck. Tap to open it in Deckscan:`;
  const copy = (text, what) => (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => setDone(what), () => setDone('fail'));
  const share = async () => {
    if (navigator.share) {
      // Share the link inside plain text, exactly like "Copy link" + paste: given as a separate url, some apps
      // shorten or rewrite it and the deck doesn't arrive.
      try { await navigator.share({ text: `${msg}\n${link}` }); setDone('shared'); }
      catch (e) { if (e?.name !== 'AbortError') copy(`${msg} ${link}`, 'link'); }
    } else copy(`${msg} ${link}`, 'link');
  };
  return html`<${Sheet} title=${`Send “${deck.name}”`} onClose=${onClose}>
    <p class="small muted">Your friend taps the link and the deck opens in their Deckscan app, ready to save. It doesn’t touch your account or theirs until they tap Save.</p>
    ${withGuideAvail && html`<label class="row gap check-row"><input type="checkbox" checked=${guide} onChange=${e => setGuide(e.target.checked)} /> Include the how-to-play guide</label>`}
    <div class="row gap"><button class="btn primary grow" disabled=${!link} onClick=${share}><${Icon} name="share" size="18" /> Send link</button>
      <button class="btn grow" disabled=${!link} onClick=${() => copy(link, 'link')}><${Icon} name="copy" size="16" /> Copy link</button></div>
    <button class="btn" onClick=${() => copy(deckShareText(deck, guide), 'text')}>Copy as text (for anyone, or Claude)</button>
    ${done && html`<p class=${cx('small', done === 'fail' ? 'err' : 'muted')}>${{ shared: 'Sent.', link: 'Link copied. Paste it in a chat with your friend.', text: 'Deck list copied.', fail: 'Couldn’t copy. Long-press the link below to copy it.' }[done]}</p>`}
    ${link && link.length > 1500 && html`<p class="small warn-text">This link is ${link.length.toLocaleString('en')} characters long${guide ? ' because of the guide' : ''}. Some chat apps and SMS cut long links — your friend will still get the deck list${guide ? ', but maybe not the guide' : ''}. To be safe, ${guide ? 'untick the guide, or ' : ''}use <b>Copy as text</b>.</p>`}
    ${link && html`<textarea class="input share-text send-link" readonly value=${link} onFocus=${e => e.target.select()} />`}
  <//>`;
}

/** What to tell the friend when a shared link was cut on the way. */
function linkNote(x) {
  if (!x?.cut) return '';
  return x.listComplete
    ? `The link was cut off on the way (chat apps shorten long links), but the whole deck list came through${x.guideLost ? '. The how-to-play guide didn’t — ask your friend for it with “Copy as text” if you want it' : ''}.`
    : 'The link was cut off on the way (chat apps shorten long links), so only the start of the deck list came through. Check the cards below, or ask your friend to send it with “Copy as text”.';
}

function ImportDeck({ game, onDone, onClose, initial = '', shared = false, heading = '', linkNote: note0 = '' }) {
  const [text, setText] = useState(initial);
  const [note, setNote] = useState(note0);
  const [gameIn, setGameIn] = useState(game);
  game = gameIn;
  // A deck link pasted here (or a whole shared message with the link in it) is opened like a tapped link.
  useEffect(() => {
    if (!/#deck=[cm][zt]/.test(text)) return;
    let on = true;
    readDeckLink(text).then(got => {
      if (!on || !got) return;
      if (!got.text.trim()) { setNote(got.oldBrowser ? 'This browser can’t open deck links — open the link in Chrome.' : 'That link was cut off on the way and too little of it arrived. Ask your friend for the deck with “Copy as text”.'); return; }
      if (got.game !== gameIn) { setGame(got.game); setGameIn(got.game); }
      setText(got.text); setNote(linkNote(got) || 'Deck link opened.');
    });
    return () => { on = false; };
  }, [text]);
  const [name, setName] = useState('');
  const parsed = useMemo(() => (text.trim() ? parseDeck(text, game) : null), [text, game]);
  const count = parsed ? Object.values(parsed.main).reduce((a, n) => a + n, 0) : 0;
  const pSplit = parsed ? deckColorSplit({ game, legends: parsed.legends, main: parsed.main, commander: parsed.commander }) : null;
  const save = () => {
    const format = game !== 'mtg' ? undefined : parsed.commander || count === 100 ? 'commander' : count >= 60 ? 'constructed' : 'limited';
    const d = { id: uid(), game, name: name.trim() || parsed.name || 'Imported deck', legends: parsed.legends, main: parsed.main,
      created: Date.now(), ...(game === 'mtg' ? { format, commander: parsed.commander } : {}), ...(parsed.guide ? { guide: parsed.guide } : {}) };
    store.saveDeck(d);
    onDone(d.id);
  };
  return html`<${Sheet} title=${heading || (shared ? `A ${GAMES[game].name} deck was shared with you` : `Import a ${GAMES[game].name} deck`)} onClose=${onClose}>
    ${shared ? html`<p class="small muted">Check it below and tap <b>Save deck</b> to add it to your decks. Its <b>Missing</b> tab will show which cards you still need.</p>`
      : html`<p class="small muted">Paste a deck list, e.g. from Claude: one card per line like <b>3 Card Name</b>${game === 'cyberpunk' ? ', Legends under a "Legends:" line' : ', commander as "Commander: Name"'}.</p>`}
    ${note && html`<p class=${cx('small', /cut off|too little|can’t/.test(note) ? 'warn-text' : 'muted')}>${note}</p>`}
    <input class="input" placeholder=${parsed?.name || 'Deck name'} value=${name} onInput=${e => setName(e.target.value)} />
    <textarea class="input share-text" placeholder=${'3 Card Name\n2 Another Card\n(or paste a deck link)'} value=${text} onInput=${e => setText(e.target.value)} />
    ${parsed && html`<div class="checks">
      <div class=${cx('check', count ? 'ok' : 'bad')}><${Icon} name=${count ? 'check' : 'x'} size="14" /> ${count} cards found${game === 'cyberpunk' ? ` + ${parsed.legends.length} Legends` : parsed.commander ? ` · commander ${db.cardById.get(parsed.commander)?.n}` : ''}</div>
      ${(pSplit?.parts.length > 0 || pSplit?.code.length > 0) && html`<div class="check"><${DeckColors} split=${pSplit} /></div>`}
      ${parsed.unknown.length > 0 && html`<div class="check bad"><${Icon} name="x" size="14" /> Not recognised (${parsed.unknown.length}): ${parsed.unknown.slice(0, 12).join(' · ')}${parsed.unknown.length > 12 ? ' …' : ''}</div>`}
      ${parsed.guide && html`<div class="check ok"><${Icon} name="check" size="14" /> How-to-play guide included${parsed.guide.quick ? ' (quick + full)' : ''}</div>`}
    </div>`}
    <button class="btn primary" disabled=${!count && !parsed?.legends.length} onClick=${save}>Save deck</button>
  <//>`;
}

/** Decks shipped with the app (decks/mtg/*.txt in the repo): one tap saves a copy to your decks. */
function SuggestedDecks({ game, decks, onOpen }) {
  const [list, setList] = useState([]);
  useEffect(() => { let live = true; loadSuggested(game).then(l => live && setList(l)); return () => { live = false; }; }, [game]);
  if (!list.length) return null;
  const save = sd => {
    const existing = decks.find(d => d.suggested === sd.id);
    if (existing) return onOpen(existing.id);
    const p = parseDeck(sd.text, game);
    const count = Object.values(p.main).reduce((a, n) => a + n, 0);
    const d = { id: uid(), game, name: p.name || sd.name, legends: p.legends, main: p.main, created: Date.now(), suggested: sd.id,
      ...(game === 'mtg' ? { format: p.commander || count === 100 ? 'commander' : count >= 60 ? 'constructed' : 'limited', commander: p.commander } : {}) };
    store.saveDeck(d);
    onOpen(d.id);
  };
  return html`<h3>Suggested decks</h3>
    <div class="list">${list.map(sd => {
      const saved = decks.some(d => d.suggested === sd.id);
      const p = parseDeck(sd.text, game), split = deckColorSplit({ game, legends: p.legends, main: p.main, commander: p.commander });
      return html`<button class="deck-row" onClick=${() => save(sd)}>
        <${DeckStripe} split=${split} />
        <div class="grow left"><div class="name">${sd.name}</div>${(split.parts.length > 0 || split.code.length > 0) && html`<div class="small"><${DeckColors} split=${split} /></div>`}<div class="small muted">${saved ? 'In your decks — tap to open' : 'Tap to save a copy to your decks'}</div></div>
        <span class=${saved ? 'ok-badge' : 'chip'}>${saved ? html`<${Icon} name="check" size="14" /> Saved` : 'Save'}</span>
      </button>`;
    })}</div>
    <h3>Your decks</h3>`;
}

let pendingDeckLink = null;   // "#deck=…" from a link a friend sent
/** Copies of each card the picked decks use: added up ('sum' — all built at the same time) or the most any one deck needs ('max'). */
function combineDecks(decks, how) {
  const per = new Map();
  for (const d of decks) {
    const add = (id, n) => { if (!n) return; const a = per.get(id) || []; a.push({ deck: d, n }); per.set(id, a); };
    for (const id of d.legends || []) add(id, 1);
    if (d.commander) add(d.commander, 1);
    for (const [id, n] of Object.entries(d.main || {})) add(id, n);
  }
  return [...per].map(([id, uses]) => ({ id, card: db.cardById.get(id), uses, need: how === 'sum' ? uses.reduce((a, u) => a + u.n, 0) : Math.max(...uses.map(u => u.n)) }))
    .filter(x => x.card);
}

/** "Can I build these together?" and the shopping list: free counting against the Library, cheapest Cardmarket version for what's short. */
function DeckCheck({ game, decks, mode, onClose, onOpenCard }) {
  const s = useStore();
  const [picked, setPicked] = useState(() => new Set(mode === 'shop' ? decks.map(d => d.id) : []));
  const [how, setHow] = useState(mode === 'shop' ? 'max' : 'sum');
  const [copied, setCopied] = useState(false);
  const chosen = decks.filter(d => picked.has(d.id));
  const rows = combineDecks(chosen, how).map(r => ({ ...r, have: ownedByCard(r.id, s.coll) }));
  const short = rows.filter(r => r.need > r.have).map(r => {
    const buy = r.need - r.have, cheap = cheapest(r.id);
    return { ...r, buy, cheap, cost: cheap ? cheap.v * buy : 0 };
  }).sort((a, b) => b.cost - a.cost || fullName(a.card).localeCompare(fullName(b.card)));
  const shared = rows.filter(r => r.uses.length > 1 && r.need <= r.have).sort((a, b) => fullName(a.card).localeCompare(fullName(b.card)));
  const total = short.reduce((a, r) => a + r.cost, 0), copies = short.reduce((a, r) => a + r.buy, 0);
  const toggle = id => setPicked(st => { const n = new Set(st); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const listText = short.map(r => `${r.buy} ${fullName(r.card)}`).join('\n');
  const breakdown = r => r.uses.map(u => `${u.deck.name} ${u.n}`).join(' + ');
  const enough = mode === 'together' ? chosen.length >= 2 : chosen.length >= 1;
  return html`<${Sheet} title=${mode === 'shop' ? 'Shopping list' : 'Can I build these together?'} onClose=${onClose}>
    <p class="small muted">${mode === 'shop'
      ? 'Cards your decks need that your Library doesn’t have enough of, with the cheapest version on Cardmarket (trend price).'
      : 'Pick the decks you want sleeved up at the same time. The app adds up the copies they need and checks your Library — free, no Claude.'}</p>
    <div class="dc-decks">${decks.map(d => html`<label class=${cx('dc-deck', picked.has(d.id) && 'on')}>
      <input type="checkbox" checked=${picked.has(d.id)} onChange=${() => toggle(d.id)} /><span class="grow">${d.name}</span><${DeckCode} code=${deckColorSplit(d).code} /></label>`)}</div>
    ${mode === 'shop' && html`<div class="seg small-seg dc-how">
      <button class=${cx(how === 'max' && 'on')} onClick=${() => setHow('max')}>Each deck on its own</button>
      <button class=${cx(how === 'sum' && 'on')} onClick=${() => setHow('sum')}>All at the same time</button></div>`}
    ${!enough ? html`<p class="muted">${mode === 'together' ? 'Pick at least 2 decks.' : 'Pick at least 1 deck.'}</p>` : html`
      <div class=${cx('dc-verdict', short.length ? 'bad' : 'ok')}>${short.length
        ? html`<b>${mode === 'together' ? `✗ ${plural(short.length, 'card')} short` : `${plural(copies, 'copy', 'copies')} to buy`}</b> · ${eur(total)}${mode === 'together' ? ' to buy what’s missing' : ' in all'}`
        : html`<b>✓ ${mode === 'together' ? `You can build all ${chosen.length} at the same time` : 'You already own everything for these decks'}</b>`}</div>
      ${short.length > 0 && html`<h4>${mode === 'together' ? 'Not enough copies' : 'To buy'}</h4>
        <div class="list">${short.map(r => html`<div class="deck-card">
          <button class="deck-open grow" onClick=${() => onOpenCard(r.id)}><${Thumb} pid=${r.cheap?.pid || thumbPid(r.id)} small />
            <span><${Dot} color=${r.card.c} /> ${fullName(r.card)}
              <div class="small muted">${r.uses.length > 1 ? `${breakdown(r)} = ${r.need}` : `${r.uses[0].deck.name} needs ${r.need}`} · you own ${r.have} → <b>${r.buy} more</b>${r.cheap ? ` · ${eur(r.cheap.v)} each` : ''}</div></span></button>
          <b>${r.cheap ? eur(r.cost) : '–'}</b>
          <a class="icon-btn" aria-label="Open on Cardmarket" href=${r.cheap ? cmLink(r.cheap.pid) : CM_SEARCH(r.card.n, game)} target="_blank" rel="noopener"><${Icon} name="ext" size="18" /></a></div>`)}</div>
        <div class="stat-row"><span>Total</span><b class="total">${eur(total)}</b></div>
        <button class="btn" onClick=${() => { navigator.clipboard?.writeText(listText).then(() => setCopied(true)).catch(() => {}); }}><${Icon} name="copy" size="16" /> ${copied ? 'Copied' : 'Copy the list'}</button>`}
      ${mode === 'together' && shared.length > 0 && html`<h4>Shared, and you have enough</h4>
        <div class="list">${shared.map(r => html`<button class="deck-open dc-ok" onClick=${() => onOpenCard(r.id)}><span class="grow"><${Dot} color=${r.card.c} /> ${fullName(r.card)}</span>
          <span class="small muted">${breakdown(r)} = ${r.need} · you own ${r.have} ✓</span></button>`)}</div>`}`}
  <//>`;
}
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

function DecksView() {
  const s = useStore();
  const [edit, setEdit] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [incoming, setIncoming] = useState(null);   // { game, text, cut, listComplete, guideLost }
  const [linkProblem, setLinkProblem] = useState(null);
  const game = useGame(s);
  useEffect(() => {
    const take = async () => {
      if (pendingImport) { const x = pendingImport; pendingImport = null; setGame(x.game); setEdit(null); setIncoming(x); return; }
      if (!pendingDeckLink) return;
      const got = await readDeckLink(pendingDeckLink);
      pendingDeckLink = null;
      const found = got?.text ? parseDeck(got.text, got.game) : null;
      if (!got || got.oldBrowser || !found || (!Object.keys(found.main).length && !found.legends.length && !found.commander)) {
        return setLinkProblem(got?.oldBrowser ? 'old' : 'cut');
      }
      if (!hasGame(got.game)) return toast(`This is a ${GAMES[got.game].name} deck, and the ${GAMES[got.game].name} cards aren’t loaded.`);
      setGame(got.game); setEdit(null); setIncoming(got);
    };
    take();
    addEventListener('deckscan:deck-link', take);
    return () => removeEventListener('deckscan:deck-link', take);
  }, []);
  const decks = Object.values(s.decks).filter(d => deckGame(d) === game).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  if (edit && s.decks[edit] && !incoming) return html`<${DeckEditor} deck=${s.decks[edit]} onBack=${() => setEdit(null)} />`;
  const create = () => {
    const d = { id: uid(), game, name: `${GAMES[game].name} deck ${decks.length + 1}`, legends: [], main: {}, created: Date.now(), ...(game === 'mtg' ? { format: 'limited' } : {}) };
    store.saveDeck(d); setEdit(d.id);
  };
  return html`<div class="page">
    <${GameSwitch} value=${game} onChange=${setGame} />
    <div class="row"><h2 class="grow">${GAMES[game].name} decks</h2><button class="btn primary" onClick=${create}><${Icon} name="plus" size="18" /> New deck</button></div>
    <div class="row gap"><button class="btn grow" onClick=${() => setSheet('import')}>Import deck</button><button class="btn grow" onClick=${() => setSheet('copy')}>Copy for Claude</button></div>
    ${decks.length > 0 && html`<div class="row gap">${decks.length > 1 && html`<button class="btn grow" onClick=${() => setSheet('together')}>Can I build these together?</button>`}
      <button class="btn grow" onClick=${() => setSheet('shop')}>Shopping list</button></div>`}
    ${(sheet === 'together' || sheet === 'shop') && html`<${DeckCheck} game=${game} decks=${decks} mode=${sheet} onClose=${() => setSheet(null)} onOpenCard=${id => peek({ card: id })} />`}
    ${sheet === 'import' && html`<${ImportDeck} game=${game} onClose=${() => setSheet(null)} onDone=${id => { setSheet(null); setEdit(id); }} />`}
    ${incoming && html`<${ImportDeck} game=${incoming.game} initial=${incoming.text} shared heading=${incoming.title} linkNote=${linkNote(incoming)} onClose=${() => setIncoming(null)} onDone=${id => { setIncoming(null); setEdit(id); }} />`}
    ${linkProblem && html`<${Sheet} title="The deck link didn't come through" onClose=${() => setLinkProblem(null)}>
      ${linkProblem === 'old'
        ? html`<p>This browser is too old to open deck links. Open the link in Chrome, or ask your friend for the deck as text.</p>`
        : html`<p>The link was cut off on the way — chat apps and SMS often shorten long links — and too little of it arrived to rebuild the deck.</p>
          <p class="small muted">Ask your friend to open the deck → share icon → <b>Copy as text</b> and send you that. Then here: <b>Import deck</b> → paste → <b>Save deck</b>. Or they can send the link again with “Include the how-to-play guide” unticked — it's much shorter.</p>`}
      <button class="btn primary" onClick=${() => { setLinkProblem(null); setSheet('import'); }}>Open Import deck</button>
    <//>`}
    ${sheet === 'copy' && html`<${CopySheet} title="Ask Claude for deck advice" text=${exportText(game, s.coll, s.decks)} onClose=${() => setSheet(null)} />`}
    <button class="btn left-btn" onClick=${() => { pendingWhere = '~left'; location.hash = '#library'; }}>🗂️ Cards I have left — not in any deck box ›</button>
    <${SuggestedDecks} game=${game} decks=${decks} onOpen=${setEdit} />
    ${!decks.length && html`<p class="muted">Build decks from your library. The app checks the deck rules, shows which cards you own, and adds up what the missing cards cost on Cardmarket.</p>`}
    ${(() => {
      // Sections by deck box (the user: "fully made, sharing/not complete and empty"): all its cards in its box / some / none.
      const box = new Map(decks.map(d => [d.id, boxStatus(d, s.coll)]));
      const groups = [['full', '✓ Fully made', 'every card is in its deck box'], ['part', '◐ Sharing / not complete', 'some cards are in its box — the rest are in another deck’s box, not placed or not owned'], ['empty', '○ Empty', 'nothing in its deck box yet']]
        .map(([k, title, sub]) => [k, title, sub, decks.filter(d => { const b = box.get(d.id); const st = b.need && b.boxed >= b.need ? 'full' : b.boxed > 0 ? 'part' : 'empty'; return st === k; })]);
      return groups.filter(g => g[3].length).map(([k, title, sub, ds]) => html`<h4 class=${'deck-sec ' + k}>${title} <span class="muted">${ds.length}</span></h4>
        <p class="small muted deck-sec-sub">${sub}</p>
        <div class="list">${ds.map(d => deckRow(d, box.get(d.id)))}</div>`);
    })()}
  </div>`;
  function deckRow(d, b) {
      const chk = checkDeck(d), need = deckNeeds(d, s.coll);
      const split = deckColorSplit(d);
      return html`<button class="deck-row" onClick=${() => setEdit(d.id)}>
        <${DeckStripe} split=${split} />
        <div class="grow left"><div class="name">${d.name}</div>
          ${(split.parts.length > 0 || split.code.length > 0) && html`<div class="small"><${DeckColors} split=${split} /></div>`}
          <div class="small muted">${deckGame(d) === 'mtg' ? MTG_FORMATS[d.format || 'limited'].name : (d.legends || []).map(id => db.cardById.get(id)?.n).filter(Boolean).join(' · ') || 'No Legends yet'}</div>
          <div class="small">${chk.mainCount} cards · ${need.ownedCopies}/${need.totalCopies} owned</div>
          ${b.need > 0 && html`<div class=${cx('deck-box-line', b.boxed >= b.need ? 'full' : b.boxed ? 'part' : '')}>🗃️ In its deck box: <b>${b.boxed}/${b.need}</b></div>`}</div>
        <div class="col-end">${chk.legal ? html`<span class="ok-badge"><${Icon} name="check" size="14" /> Legal</span>` : html`<span class="bad-badge">${chk.problems} issue${chk.problems === 1 ? '' : 's'}</span>`}
          ${need.missingCost > 0 && html`<span class="small">Missing ${eur(need.missingCost)}</span>`}</div>
      </button>`;
  }
}

/** Light formatting for guides: ## headings, - bullets, 1. steps, **bold**, paragraphs. */
function GuideText({ text, ctx = null }) {
  const blocks = [];
  let list = null;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) { list = null; continue; }
    const h = l.match(/^#{1,4}\s+(.+)$/) || l.match(/^\*\*([^*]+?)\*\*:?$/);
    if (h) { list = null; blocks.push(html`<h5 class="howto-h">${h[1].replace(/:$/, '')}</h5>`); continue; }
    const b = l.match(/^[-•*]\s+(.+)$/), n = l.match(/^\d+[.)]\s+(.+)$/);
    if (b || n) {
      const kind = b ? 'ul' : 'ol';
      if (!list || list.kind !== kind) { list = { isList: true, kind, items: [] }; blocks.push(list); }
      list.items.push((b || n)[1]);
      continue;
    }
    list = null;
    blocks.push(html`<p>${richLine(l, ctx)}</p>`);
  }
  return html`<div class="howto">${blocks.map(x => (!x.isList ? x : x.kind === 'ul'
    ? html`<ul>${x.items.map(i => html`<li>${richLine(i, ctx)}</li>`)}</ul>`
    : html`<ol>${x.items.map(i => html`<li>${richLine(i, ctx)}</li>`)}</ol>`))}</div>`;
}

/** A deck's "How to play": the quick version to skim, then the full guide. */
function DeckGuide({ deck, onEdit, onAsk }) {
  const g = deck.guide || {};
  if (!hasGuide(deck)) return html`<div class="howto-empty">
    <p class="muted">No guide for this deck yet. Ask Claude for one: tap <b>Ask Claude for a guide</b>, paste it into your Claude chat, then bring the answer back with <b>Paste a guide</b>.</p>
    <div class="row gap"><button class="btn primary grow" onClick=${onAsk}><${Icon} name="copy" size="16" /> Ask Claude for a guide</button><button class="btn grow" onClick=${onEdit}>Paste a guide</button></div>
  </div>`;
  const game = deckGame(deck);
  const ids = [...(deck.legends || []), ...Object.keys(deck.main || {}), deck.commander].filter(Boolean);
  return html`<div>
    ${g.quick && html`<div class="howto-quick"><h4>Quick — how to play</h4><${GuideText} text=${g.quick} ctx=${linkCtx(game, { deck: ids })} /></div>`}
    ${g.full && html`<h4>Full guide</h4><${GuideText} text=${g.full} ctx=${linkCtx(game, { deck: ids })} />`}
    <div class="row gap howto-actions"><button class="btn grow" onClick=${onEdit}>Edit guide</button><button class="btn grow" onClick=${onAsk}>Ask Claude to improve it</button></div>
    ${g.updated && html`<p class="small muted">Guide updated ${new Date(g.updated).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</p>`}
  </div>`;
}

/** A deck opened from the Game menu during a game: its play guide and card list, read-only, facing the deck's player (↻ turns it). */
function DeckPeek({ deckId, player, flip, onFlip, onClose }) {
  const s = useStore();
  const deck = s.decks?.[deckId];
  const [view, setView] = useState(() => (deck && hasGuide(deck) ? 'guide' : 'cards'));
  if (!deck) return html`<${Sheet} title="Deck" onClose=${onClose}><p class="muted">This deck isn't in Decks any more.</p><//>`;
  const game = deckGame(deck), isMtg = game === 'mtg';
  const ids = [...(deck.legends || []), ...Object.keys(deck.main || {}), deck.commander].filter(Boolean);
  const types = GAME_TYPES[game];
  const main = Object.entries(deck.main || {}).map(([id, n]) => ({ c: db.cardById.get(id), n })).filter(x => x.c)
    .sort((a, b) => (a.c.cost ?? a.c.mv ?? 0) - (b.c.cost ?? b.c.mv ?? 0) || fullName(a.c).localeCompare(fullName(b.c)));
  const sections = isMtg ? [...types, 'Other'] : types.slice(1);
  const open = id => peek({ card: id });
  const row = (c, n, extra) => html`<button class="deck-open peek-row" onClick=${() => open(c.id)}><${Thumb} pid=${thumbPid(c.id)} small />
    <span class="grow">${n ? html`<b>${n}×</b> ` : ''}<${Dot} color=${c.c} /> ${fullName(c)} <span class="muted small">${extra}</span></span></button>`;
  const g = deck.guide || {};
  return html`<${Sheet} title=${`${player ? player + '’s deck: ' : ''}${deck.name}`} onClose=${onClose}>
    <div class="row gap peek-top"><span class="grow small"><${DeckColors} split=${deckColorSplit(deck)} /></span>
      <button class="btn small" onClick=${onFlip} aria-label="Turn this around for the other player">↻ Turn around</button></div>
    <div class="tabs2"><button class=${cx(view === 'guide' && 'on')} onClick=${() => setView('guide')}>Guide</button><button class=${cx(view === 'cards' && 'on')} onClick=${() => setView('cards')}>Cards</button></div>
    ${view === 'guide' && (hasGuide(deck) ? html`
      ${g.quick && html`<div class="howto-quick"><h4>Quick — how to play</h4><${GuideText} text=${g.quick} ctx=${linkCtx(game, { deck: ids })} /></div>`}
      ${g.full && html`<h4>Full guide</h4><${GuideText} text=${g.full} ctx=${linkCtx(game, { deck: ids })} />`}`
      : html`<p class="muted">No guide for this deck yet — make one in Decks → ${deck.name} → Guide.</p>`)}
    ${view === 'cards' && html`
      ${!isMtg && deck.legends?.length > 0 && html`<h4>Legends</h4><div class="list">${deck.legends.map(id => db.cardById.get(id)).filter(Boolean).map(c => row(c, 0, `RAM ${c.ram ?? '–'}`))}</div>`}
      ${isMtg && deck.commander && db.cardById.get(deck.commander) && html`<h4>Commander</h4><div class="list">${row(db.cardById.get(deck.commander), 0, '')}</div>`}
      ${sections.map(t => { const list = main.filter(x => (t === 'Other' ? !types.includes(x.c.t) : x.c.t === t)); return list.length > 0 && html`
        <h4>${t === 'Sorcery' ? 'Sorceries' : t === 'Other' ? 'Other' : t + 's'} <span class="muted small">${list.reduce((a, x) => a + x.n, 0)}</span></h4>
        <div class="list">${list.map(({ c, n }) => row(c, n, isMtg ? (c.mc || '').replace(/[{}]/g, '') : `cost ${c.cost ?? '–'}${c.pw != null ? ` · power ${c.pw}` : ''}`))}</div>`; })}`}
  <//>`;
}

/** Paste or edit a guide. "Quick guide:" / "Full guide:" lines split it; without them it's all the full guide. */
function GuideEditor({ deck, onSave, onClose }) {
  const [text, setText] = useState(() => guideToText(deck.guide));
  const g = useMemo(() => splitGuide(text), [text]);
  return html`<${Sheet} title=${`How to play — ${deck.name}`} onClose=${onClose}>
    <p class="small muted">Paste Claude's answer, or write your own. A <b>Quick guide:</b> line starts the short version to skim; a <b>Full guide:</b> line starts the detailed one. Formatting: <b>## Heading</b>, <b>- bullet</b>, <b>1. step</b>, <b>**bold**</b>.</p>
    <textarea class="input share-text howto-input" placeholder=${'Quick guide:\n- …\n\nFull guide:\n## The plan\n…'} value=${text} onInput=${e => setText(e.target.value)} />
    <p class="small muted">${g.quick ? 'Quick version ✓' : 'No quick version'} · ${g.full ? 'Full guide ✓' : 'No full guide'}</p>
    <div class="row gap">
      <button class="btn primary grow" disabled=${!g.quick && !g.full && !hasGuide(deck)} onClick=${() => onSave(g.quick || g.full ? { ...g, updated: Date.now() } : null)}>${!g.quick && !g.full ? 'Remove guide' : 'Save guide'}</button>
      <button class="btn grow" onClick=${onClose}>Cancel</button></div>
  <//>`;
}

function DeckEditor({ deck, onBack }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const [typeF, setTypeF] = useState([]);
  const [colors, setColors] = useState([]);
  const [fits, setFits] = useState(true);
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [leftOnly, setLeftOnly] = useState(false);   // only cards with copies not in another deck's box
  const [stats, setStats] = useState({});
  const [addSort, setAddSort] = useState('cost');
  const [view, setView] = useState('deck');
  const [del, setDel] = useState(false);
  const [share, setShare] = useState(false);
  const [open, setOpen] = useState(null);
  const [guideSheet, setGuideSheet] = useState(null); // 'edit' | 'ask'
  const [box, setBox] = useState(false);
  const game = deckGame(deck), isMtg = game === 'mtg';
  const types = GAME_TYPES[game];
  const [texts, setTexts] = useState(db.texts[game]);
  useEffect(() => { let on = true; loadTexts(game).then(t => on && setTexts(t)); return () => { on = false; }; }, [game]);
  const leaders = isMtg ? [deck.commander].filter(id => db.cardById.has(id)) : deck.legends;
  const hintTags = useMemo(() => [...new Set(leaders.flatMap(id => tagsMentioned(game, texts?.[id])))], [texts, leaders.join()]);
  const tagHere = t => { setOpen(null); setView('add'); setStats(st => ({ ...st, tags: [t] })); window.scrollTo(0, 0); };
  const chk = checkDeck(deck);
  const split = deckColorSplit(deck);
  const need = deckNeeds(deck, s.coll);
  const own = id => ownedByCard(id, s.coll);
  // copies still free for this deck: owned minus the ones sitting in other decks' boxes (binders etc. count as free)
  const leftFor = id => { const cp = cardPlaces(id, s.coll); const elsewhere = Object.entries(cp.places).filter(([k]) => k.startsWith('d:') && k !== deckKey(deck.id));
    return { left: cp.total - elsewhere.reduce((a, [, v]) => a + v, 0), elsewhere }; };
  const save = patch => store.saveDeck({ ...deck, ...patch });
  const setCount = (id, d) => {
    const main = { ...deck.main };
    main[id] = Math.max(0, Math.min(copyLimit(deck, db.cardById.get(id)), (main[id] || 0) + d));
    if (!main[id]) delete main[id];
    save({ main });
  };
  const addCard = c => {
    if (isMtg) {
      const lim = copyLimit(deck, c);
      if ((deck.main[c.id] || 0) >= lim) toast(`Max ${lim} copies in ${MTG_FORMATS[deck.format || 'limited'].name.replace(/ \(.*/, '')}`);
      else setCount(c.id, 1);
    } else if (c.t === 'Legend') {
      if (deck.legends.includes(c.id)) return toast('That Legend is already in the deck');
      if (deck.legends.length >= 3) return toast('A deck has exactly 3 Legends — remove one first');
      save({ legends: [...deck.legends, c.id] });
    } else if ((deck.main[c.id] || 0) >= 3) toast('Max 3 copies of a card');
    else setCount(c.id, 1);
  };
  const results = useMemo(() => {
    let r = filterCards({ q, types: typeF, colors, game, stats });
    if (fits && !isMtg) r = r.filter(c => c.t === 'Legend' || chk.fits(c));
    if (ownedOnly) r = r.filter(c => own(c.id) > 0);
    if (leftOnly) r = r.filter(c => leftFor(c.id).left > 0);
    r = [...r].sort(addSort === 'name' ? (a, b) => fullName(a).localeCompare(fullName(b)) : byStat(STAT_SORT[addSort]));
    return r.slice(0, 80);
  }, [q, typeF, colors, fits, ownedOnly, leftOnly, deck, s.coll, stats, addSort]);

  const mainCards = Object.entries(deck.main).map(([id, n]) => ({ c: db.cardById.get(id), n })).filter(x => x.c)
    .sort((a, b) => types.indexOf(a.c.t) - types.indexOf(b.c.t) || (a.c.cost ?? 0) - (b.c.cost ?? 0) || a.c.n.localeCompare(b.c.n));
  const sections = isMtg ? [...types, 'Other'] : types.slice(1);
  const info = c => (isMtg ? `${c.mc ? c.mc.replace(/[{}]/g, '') + ' · ' : ''}${c.t}` : `${c.cost != null ? `cost ${c.cost} · ` : ''}RAM ${c.ram ?? '–'}`);

  return html`<div class="page">
    <div class="row gap"><button class="btn small" onClick=${onBack}>‹ Decks</button>
      <input class="input grow" value=${deck.name} onChange=${e => save({ name: e.target.value || 'Deck' })} aria-label="Deck name" />
      <button class="icon-btn" aria-label="Send this deck" onClick=${() => setShare(true)}><${Icon} name="share" /></button>
      <button class="icon-btn" aria-label="Delete deck" onClick=${() => setDel(true)}><${Icon} name="x" /></button></div>
    <div class="deck-head-cols">${split.parts.length || split.code.length ? html`<${DeckSplit} split=${split} />` : html`<span class="small muted">${isMtg ? 'Colours show once the deck has cards' : 'Colours show once you pick Legends'}</span>`}</div>
    ${share && html`<${SendDeck} deck=${deck} onClose=${() => setShare(false)} />`}
    ${isMtg && html`<label class="field">Format
      <select class="select" value=${deck.format || 'limited'} onChange=${e => save({ format: e.target.value })}>${Object.entries(MTG_FORMATS).map(([k, f]) => html`<option value=${k}>${f.name}</option>`)}</select></label>`}
    ${isMtg && MTG_FORMATS[deck.format || 'limited'].commander && html`<label class="field">Commander
      <select class="select" value=${deck.commander || ''} onChange=${e => save({ commander: e.target.value || null })}>
        <option value="">Choose…</option>
        ${Object.keys(deck.main || {}).map(id => db.cardById.get(id)).filter(isCommanderCard).map(c => html`<option value=${c.id}>${c.n}</option>`)}
      </select></label>`}

    <div class="checks">
      ${chk.checks.map(x => html`<div class=${cx('check', x.ok ? 'ok' : 'bad')}><${Icon} name=${x.ok ? 'check' : 'x'} size="14" /> ${x.text}</div>`)}
      <div class="check"><b>${need.ownedCopies}/${need.totalCopies}</b> cards owned${need.missingCost > 0 ? html` · missing ones cost <b>${eur(need.missingCost)}</b>` : ''}</div>
      ${need.totalCopies > 0 && (() => { const b = boxStatus(deck, s.coll); return html`<button class="check box-btn" onClick=${() => setBox(true)}>🗃️ In its deck box: <b>${b.boxed}/${b.need}</b>${b.strays.length ? ` · ${b.strays.length} not from this deck` : ''} <span class="muted">· open ›</span></button>`; })()}
    </div>
    ${box && html`<${DeckBox} deck=${deck} onClose=${() => setBox(false)} onOpen=${id => setOpen(id)} />`}

    <div class="tabs2">
      <button class=${cx(view === 'deck' && 'on')} onClick=${() => setView('deck')}>Deck (${chk.mainCount})</button>
      <button class=${cx(view === 'guide' && 'on')} onClick=${() => setView('guide')}>Guide</button>
      <button class=${cx(view === 'add' && 'on')} onClick=${() => setView('add')}>Add cards</button>
      <button class=${cx(view === 'missing' && 'on')} onClick=${() => setView('missing')}>Missing (${need.missing.length})</button>
    </div>

    ${view === 'deck' && html`
      ${isMtg ? chk.ramText && html`<p class="small muted">${chk.ramText}</p>` : html`<h4>Legends <span class="muted small">${chk.ramText}</span></h4>
      <div class="list">${deck.legends.map(id => { const c = db.cardById.get(id); return c && html`<div class="deck-card">
        <button class="deck-open grow" onClick=${() => setOpen(id)}><${Thumb} pid=${thumbPid(id)} small /><span><${Dot} color=${c.c} /> ${fullName(c)} <span class="muted small">RAM ${c.ram}</span></span></button>
        <span class=${cx('own', own(id) >= 1 ? 'yes' : 'no')}>${own(id) >= 1 ? 'owned' : 'missing'}</span>
        <button class="icon-btn" aria-label="Remove" onClick=${() => save({ legends: deck.legends.filter(x => x !== id) })}><${Icon} name="x" size="16" /></button></div>`; })}
        ${deck.legends.length < 3 && html`<button class="btn small" onClick=${() => { setTypeF(['Legend']); setView('add'); }}>+ Add Legend (${3 - deck.legends.length} left)</button>`}
      </div>`}
      ${sections.map(t => { const list = mainCards.filter(x => (t === 'Other' ? !types.includes(x.c.t) : x.c.t === t)); return list.length > 0 && html`
        <h4>${t === 'Sorcery' ? 'Sorceries' : t === 'Other' ? 'Other' : t + 's'} <span class="muted small">${list.reduce((a, x) => a + x.n, 0)}</span></h4>
        <div class="list">${list.map(({ c, n }) => html`<div class=${cx('deck-card', !chk.fits(c) && 'illegal')}>
          <button class="deck-open grow" onClick=${() => setOpen(c.id)}><${Thumb} pid=${thumbPid(c.id)} small /><span><${Dot} color=${c.c} /> ${fullName(c)} <span class="muted small">${info(c)}</span></span></button>
          <span class=${cx('own', own(c.id) >= n ? 'yes' : 'no')}>${Math.min(own(c.id), n)}/${n}</span>
          <${Stepper} value=${n} max=${copyLimit(deck, c)} label="Copies" onChange=${d => setCount(c.id, d)} /></div>`)}</div>`; })}
      ${!mainCards.length && html`<p class="muted">No cards yet. Tap “Add cards”.</p>`}`}

    ${view === 'guide' && html`<${DeckGuide} deck=${deck} onEdit=${() => setGuideSheet('edit')} onAsk=${() => setGuideSheet('ask')} />`}
    ${guideSheet === 'edit' && html`<${GuideEditor} deck=${deck} onSave=${guide => { save({ guide }); setGuideSheet(null); }} onClose=${() => setGuideSheet(null)} />`}
    ${guideSheet === 'ask' && html`<${CopySheet} title=${`Ask Claude for a guide — ${deck.name}`} text=${guideRequestText(deck)}
      note=${html`Paste this into your Claude chat. Claude answers with a <b>Quick guide</b> and a <b>Full guide</b> — copy the answer, then tap <b>${hasGuide(deck) ? 'Edit guide' : 'Paste a guide'}</b> and paste it.`} onClose=${() => setGuideSheet(null)} />`}

    ${view === 'add' && html`
      <input class="input" type="search" placeholder="Search…" value=${q} onInput=${e => setQ(e.target.value)} />
      <${ChipToggle} options=${types} value=${typeF} onChange=${setTypeF} />
      <${ChipToggle} options=${GAME_COLORS[game]} value=${colors} onChange=${setColors} render=${c => html`<${Dot} color=${c} /> ${c}`} />
      <${StatFilters} game=${game} value=${stats} onChange=${setStats} hint=${hintTags} hintLabel=${isMtg ? 'Your commander mentions' : 'Your Legends mention'} />
      <div class="row gap wrap">
        ${!isMtg && html`<button class=${cx('chip', fits && 'on')} onClick=${() => setFits(!fits)}>Fits my Legends</button>`}
        <button class=${cx('chip', ownedOnly && 'on')} onClick=${() => setOwnedOnly(!ownedOnly)}>Only cards I own</button>
        <button class=${cx('chip', leftOnly && 'on')} onClick=${() => setLeftOnly(!leftOnly)}>Only cards I have left</button>
        <select class="select" value=${addSort} onChange=${e => setAddSort(e.target.value)} aria-label="Sort">
          <option value="cost">Sort: ${isMtg ? 'mana value' : 'cost'}</option><option value="power">Sort: power</option>${!isMtg && html`<option value="ram">Sort: RAM</option>`}<option value="name">Sort: name</option>
        </select>
      </div>
      <div class="list">${results.map(c => {
        const legend = !isMtg && c.t === 'Legend';
        const inDeck = legend ? (deck.legends.includes(c.id) ? 1 : 0) : deck.main[c.id] || 0;
        // once a card is in the deck, its + becomes − count + so it can be taken out right here
        const change = d => (d > 0 ? addCard(c) : legend ? save({ legends: deck.legends.filter(x => x !== c.id) }) : setCount(c.id, -1));
        return html`<div class="deck-card">
          <button class="deck-open grow" onClick=${() => setOpen(c.id)}><${Thumb} pid=${thumbPid(c.id)} small /><span><${Dot} color=${c.c} /> ${fullName(c)}<div class="small muted">${isMtg ? info(c) : `${c.t} · ${info(c)}`} · own ${own(c.id)}</div>
            ${own(c.id) > 0 && (({ left, elsewhere }) => html`<div class=${cx('small left-line', left > 0 ? 'ok' : 'none')}>${left > 0 ? `${left} left` : 'none left'}${elsewhere.length ? ` · ${elsewhere.map(([k, v]) => `${v} in ${placeLabel(k, s.decks)}`).join(', ')}` : ''}</div>`)(leftFor(c.id))}</span></button>
          ${inDeck > 0
            ? html`<${Stepper} value=${inDeck} max=${legend ? 1 : copyLimit(deck, c)} label=${`Copies of ${c.n} in the deck`} onChange=${change} />`
            : html`<button class="icon-btn add" aria-label="Add to deck" onClick=${() => addCard(c)}><${Icon} name="plus" /></button>`}</div>`;
      })}</div>`}

    ${view === 'missing' && html`
      ${!need.missing.length ? html`<p class="muted">You own every card in this deck.</p>` : html`
      <p class="small muted">Cards in this deck you don’t have enough copies of yet, with the cheapest version on Cardmarket (trend price).</p>
      <div class="list">${need.missing.map(m => html`<div class="deck-card">
        <button class="deck-open grow" onClick=${() => setOpen(m.card.id)}><${Thumb} pid=${m.cheap?.pid || thumbPid(m.card.id)} small /><span><${Dot} color=${m.card.c} /> ${fullName(m.card)}<div class="small muted">need ${m.need} more${m.cheap ? ` · ${eur(m.cheap.v)} each (${setShort(db.prById.get(m.cheap.pid).set)})` : ''}</div></span></button>
        <b>${eur(m.cost)}</b>
        <a class="icon-btn" aria-label="Open on Cardmarket" href=${m.cheap ? cmLink(m.cheap.pid) : CM_SEARCH(m.card.n, game)} target="_blank" rel="noopener"><${Icon} name="ext" size="18" /></a></div>`)}</div>
      <div class="stat-row"><span>Total to complete</span><b class="total">${eur(need.missingCost)}</b></div>`}`}

    ${open && html`<${CardSheet} cardId=${open} onClose=${() => setOpen(null)} onTag=${tagHere} />`}
    ${del && html`<${Confirm} text=${`Delete “${deck.name}”? This can't be undone.`} yes="Delete" onYes=${() => { store.deleteDeck(deck.id); onBack(); }} onClose=${() => setDel(false)} />`}
  </div>`;
}

// ---------------------------------------------------------------- OPENED & BOUGHT (☰): packs, boxes, decks opened; singles bought
const valueNow = rec => (rec.cards || []).reduce((a, c) => a + (price(c.pid, c.foil) || 0) * c.n, 0);
const fmtDay = t => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'date not set');
const dayInput = t => (t ? new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');
const fromDay = v => (v ? new Date(v + 'T12:00').getTime() : null);
const nCards = rec => (rec.cards || []).reduce((a, c) => a + c.n, 0);
/** Put bought cards that arrived into the collection. */
/**
 * Bought cards that the Library has as another version of the same card (the scanner can't tell some promos from the
 * main-set card): what to switch, from which version. Starter-deck and box-topper versions are left alone.
 */
function versionFixes(list, coll) {
  const need = new Map();
  for (const r of list) if (kindOf(r) === 'singles' && r.status !== 'coming') for (const c of r.cards || []) { const x = need.get(c.pid) || { n: 0, foil: !!c.foil }; x.n += c.n; need.set(c.pid, x); }
  const fixes = [], used = {};
  for (const [pid, x] of need) {
    const e = coll[pid], p = db.prById.get(pid);
    let short = x.n - ((e?.n || 0) + (e?.f || 0));
    if (short <= 0 || !p) continue;
    const others = (db.prByCard.get(p.c) || []).filter(o => o.id !== pid && !need.has(o.id) && !/starterdeck|boxtopper/.test(o.set))
      .sort((a, b) => (/welcometonightcity/.test(a.set) ? 1 : 0) - (/welcometonightcity/.test(b.set) ? 1 : 0));   // other promo versions first
    for (const o of others) {
      if (short <= 0) break;
      const oe = coll[o.id], k = Math.min((oe?.n || 0) + (oe?.f || 0) - (used[o.id] || 0), short);
      if (k <= 0) continue;
      fixes.push({ from: o.id, to: pid, n: k, foil: x.foil }); used[o.id] = (used[o.id] || 0) + k; short -= k;
    }
  }
  return fixes;
}
/** Move copies to the bought version; a copy that sat in a deck box or binder keeps its place. */
function applyFixes(fixes) {
  let moved = 0;
  for (const f of fixes) for (let i = 0; i < f.n; i++) {
    const e = store.state.coll[f.from]; if (!e) break;
    const l = locOf(e), key = l.free > 0 ? null : Object.keys(l.placed).pop();
    store.add(f.from, -1, (e.f || 0) > 0);
    store.add(f.to, 1, f.foil);
    if (key) store.setLocs([[f.from, key, l.placed[key] - 1], [f.to, key, (locOf(store.state.coll[f.to]).placed[key] || 0) + 1]]);
    moved++;
  }
  return moved;
}
function VersionFix({ list, coll }) {
  const fixes = versionFixes(list, coll);
  const n = fixes.reduce((a, f) => a + f.n, 0);
  if (!n) return null;
  const label = pid => { const p = db.prById.get(pid); return `${setName(p.set).replace(/ – Retail$/, '')} #${p.no}`; };
  return html`<div class="fix-box">
    <b>⚠️ ${n} card${n === 1 ? '' : 's'} you bought ${n === 1 ? 'is' : 'are'} saved as a different version</b>
    <div class="small">The scanner can't always tell a promo from the same card in the main set. Switch them to the versions you bought — their values change to the promo prices, and deck boxes keep their cards.</div>
    <details><summary class="small">Show which</summary><div class="list">${fixes.map(f => html`<div class="pl-row small"><span class="grow"><b>${fullName(cardOf(f.to))}</b>${f.n > 1 ? ` ×${f.n}` : ''}<div class="muted">${label(f.from)} → ${label(f.to)}${f.foil ? ' ★' : ''}</div></span>
      <span>${eur(price(f.from))} → <b>${eur(price(f.to, f.foil))}</b></span></div>`)}</div></details>
    <button class="btn primary" onClick=${() => toast(`Switched ${applyFixes(fixes)} cards to the versions you bought`)}>Switch ${n === 1 ? 'it' : `all ${n}`} to the versions I bought</button>
  </div>`;
}
function arrive(rec) { for (const c of rec.cards || []) store.add(c.pid, c.n, !!c.foil); updatePack(rec.id, { status: 'done', arrived: Date.now(), inColl: true }); }
function PacksView() {
  const s = useStore();
  const game = useGame(s);
  const P = usePacks(), rates = useFx();
  const [open, setOpen] = useState(null);
  const [sheet, setSheet] = useState(null);   // 'bought' | 'past'
  const [show, setShow] = useState('all');   // all | opened | bought
  useEffect(() => { const h = () => { if (pendingBought) { pendingBought = false; setSheet('bought'); } }; h(); addEventListener('deckscan:bought', h); return () => removeEventListener('deckscan:bought', h); }, []);
  const mine = P.list.filter(x => x.game === game);
  const coming = mine.filter(x => x.status === 'coming');
  const list = mine.filter(x => x.status !== 'coming' && (show === 'all' || (show === 'bought') === (kindOf(x) === 'singles')));
  const tot = mine.reduce((t, x) => {
    const pe = paidEur(x, rates), k = kindOf(x);
    if (k === 'singles') t.cards += nCards(x); else if (k === 'deck') t.decks += x.qty || 1; else t.packs += x.packs || (x.qty || 1);
    if (x.status !== 'coming') t.now += valueNow(x);
    if (x.paid && x.status !== 'coming') { if (pe != null) t.paidE += pe; t.paid[x.cur || 'JPY'] = (t.paid[x.cur || 'JPY'] || 0) + x.paid; }
    return t;
  }, { packs: 0, decks: 0, cards: 0, now: 0, paidE: 0, paid: {} });
  const byProduct = Object.values(mine.filter(x => ['pack', 'box'].includes(kindOf(x))).reduce((m, x) => {
    const k = x.product.replace(/ booster (pack|box)$/i, '').replace(/ (Play|Collector) Booster( box)?$/i, ' $1 Booster');
    const r = (m[k] ||= { product: k, packs: 0, then: 0, paidE: 0, paidN: 0 });
    const n = x.packs || x.qty || 1; r.packs += n; r.then += x.value || 0;
    const pe = paidEur(x, rates); if (x.paid && pe != null) { r.paidE += pe; r.paidN += n; }
    return m;
  }, {})).sort((a, b) => b.packs - a.packs);
  const best = rec => [...(rec.cards || [])].sort((a, b) => b.v - a.v)[0];
  const net = tot.paidE ? tot.now - tot.paidE : null;
  const row = x => { const b = best(x), k = kindOf(x), pe = paidEur(x, rates), v = x.status === 'coming' ? valueNow(x) : x.value;
    return html`<button class="lib-row pack-row" onClick=${() => setOpen(x.id)}>
      ${b ? html`<${Thumb} pid=${b.pid} />` : html`<div class="thumb pack-ph">${KIND_ICON[k]}</div>`}
      <div class="grow left"><div class="name">${KIND_ICON[k]} ${x.product}${x.qty > 1 && k !== 'singles' ? ` ×${x.qty}` : ''}</div>
        <div class="small muted">${fmtDay(x.at)}${x.past ? ' · logged later' : ''} · ${cardWord(nCards(x))}${k === 'box' && x.packs ? ` · ${x.packs} packs` : ''}${b && k !== 'singles' ? ` · best: ${cardOf(b.pid)?.n || ''}` : ''}</div>
        <div class="small">paid ${paidText(x, rates)}${x.status === 'coming' ? html` · <b class="pack-coming">🚚 on the way</b>` : ''}</div></div>
      <div class="right"><b>${eur(v)}</b>${x.paid && pe != null ? html`<div class=${cx('small pack-diff', v >= pe ? 'up' : 'down')}>${v >= pe ? '+' : '−'}${eur(Math.abs(v - pe))}</div>` : ''}</div>
    </button>`; };
  return html`<div class="page packs-page">
    <${GameSwitch} value=${game} onChange=${setGame} />
    <div class="buy-acts">
      ${P.active ? html`<a class="btn primary" href="#scan">${KIND_ICON[kindOf(P.active)]} Opening ${P.active.product} — go to Scan</a>`
        : html`<button class="btn primary big" onClick=${openPackFlow}>📦 Open a pack, box or deck</button>`}
      <button class="btn big" onClick=${() => setSheet('bought')}>🛒 Add cards I bought</button>
      <button class="btn" onClick=${() => setSheet('past')}>＋ Log something I opened before</button>
    </div>
    <div class="stat-row pack-tot">
      <div><div class="label">${[tot.packs && `${tot.packs} pack${tot.packs === 1 ? '' : 's'}`, tot.decks && `${tot.decks} deck${tot.decks === 1 ? '' : 's'}`, tot.cards && `${tot.cards} bought`].filter(Boolean).join(' · ') || 'Nothing yet'}</div>
        <div class="total">${eur(tot.now)}</div><div class="small muted">worth today${coming.length ? ' · what’s on the way isn’t counted yet' : ''}</div></div>
      <div class="right"><div class="label">Spent</div><div class="sub-total">${Object.entries(tot.paid).map(([c, v]) => cash(v, c)).join(' + ') || '—'}</div>
        ${tot.paid.JPY && tot.paidE ? html`<div class="small muted">≈ ${eur(tot.paidE)}</div>` : ''}
        ${net != null && html`<div class=${cx('pack-diff small', net >= 0 ? 'up' : 'down')}>${net >= 0 ? '+' : '−'}${eur(Math.abs(net))}</div>`}</div>
    </div>
    <${VersionFix} list=${mine} coll=${s.coll} />
    ${coming.length > 0 && html`<h4>🚚 On the way</h4><div class="list">${coming.map(x => html`<div class="coming-row">${row(x)}
      <button class="btn small primary" onClick=${() => arrive(x)}>It arrived — add ${cardWord(nCards(x))} to my collection</button></div>`)}</div>`}
    ${mine.length > 0 && html`<div class="chips buy-show">${[['all', 'All'], ['opened', 'Opened'], ['bought', 'Bought']].map(([k, l]) => html`<button class=${cx('chip', show === k && 'on')} onClick=${() => setShow(k)}>${l}</button>`)}</div>`}
    ${show !== 'bought' && byProduct.length > 0 && html`<h4>Packs by product</h4><div class="list">${byProduct.map(r => html`<div class="pack-prod">
      <span class="grow"><b>${r.product}</b><div class="small muted">${r.packs} pack${r.packs === 1 ? '' : 's'}${r.paidN ? ` · paid ${eur(r.paidE / r.paidN)} a pack` : ''}</div></span>
      <span class="right"><b>${eur(r.then / r.packs)}</b><div class="small muted">pulled a pack</div></span></div>`)}</div>`}
    ${list.length > 0 && html`<h4>${show === 'bought' ? 'Bought' : show === 'opened' ? 'Opened' : 'Everything'}</h4><div class="list">${list.map(row)}</div>`}
    ${!mine.length && html`<p class="muted">Tap <b>Open a pack, box or deck</b>, pick what it is, and scan what came out — then you see what you pulled against what you paid. Cards bought on their own go under <b>Add cards I bought</b>.</p>`}
    ${rates?.rates?.JPY && html`<p class="small muted">¥ → € at the European Central Bank rate of ${rates.date}: €1 = ¥${rates.rates.JPY.toFixed(2)}. Card values are Cardmarket trend prices in € (never below the cheapest copy for sale, unless recent sales were lower).</p>`}
    ${open && P.list.some(x => x.id === open) && html`<${PackDetail} rec=${P.list.find(x => x.id === open)} rates=${rates} onClose=${() => setOpen(null)} />`}
    ${sheet === 'bought' && html`<${BoughtSheet} game=${game} onClose=${() => setSheet(null)} />`}
    ${sheet === 'past' && html`<${LogPastSheet} game=${game} onClose=${() => setSheet(null)} />`}
  </div>`;
}
function PackDetail({ rec, rates, onClose }) {
  const [card, setCard] = useState(null);
  const [del, setDel] = useState(false);
  const [editPaid, setEditPaid] = useState(false);
  const [paid, setPaid] = useState(String(rec.paid || ''));
  const [cur, setCur] = useState(rec.cur || 'JPY');
  const k = kindOf(rec), cards = [...(rec.cards || [])].sort((a, b) => b.v - a.v);
  const now = valueNow(rec);
  return html`<${Sheet} title=${`${KIND_ICON[k]} ${rec.product}${rec.qty > 1 && k !== 'singles' ? ` ×${rec.qty}` : ''}`} onClose=${onClose}>
    <div class="row gap"><label class="field grow">Date<input class="input" type="date" value=${dayInput(rec.at)} onChange=${e => updatePack(rec.id, { at: fromDay(e.target.value) })} /></label>
      ${rec.seller && html`<div class="field">Seller<div><b>${rec.seller}</b></div></div>`}</div>
    ${rec.status === 'coming' && html`<div class="coming-box"><b>🚚 On the way</b> — these cards aren't in your collection yet.
      <button class="btn primary" onClick=${() => { arrive(rec); }}>It arrived — add them to my collection</button></div>`}
    ${rec.past && html`<p class="small muted">Logged later — the value is from when it was logged.</p>`}
    <div class="pack-verdict">
      <div><div class="label">${k === 'singles' ? 'Worth' : 'Pulled'}</div><div class="total">${eur(rec.status === 'coming' ? now : rec.value)}</div>
        <div class="small muted">${rec.status !== 'coming' && Math.abs(now - rec.value) >= 0.01 ? `${eur(now)} today` : 'today'}</div></div>
      <div><div class="label">Paid</div><div class="sub-total">${rec.paid ? paidText(rec, rates) : '—'}</div>${rec.ship ? html`<div class="small muted">incl. ${cash(rec.ship, rec.cur || 'JPY')} shipping</div>` : ''}
        <button class="link small" onClick=${() => setEditPaid(!editPaid)}>Change</button></div>
    </div>
    ${editPaid && html`<div class="row gap"><input class="input grow" type="number" inputmode="decimal" min="0" value=${paid} onInput=${e => setPaid(e.target.value)} />
      <${CurPick} cur=${cur} setCur=${setCur} />
      <button class="btn primary" onClick=${() => { updatePack(rec.id, { paid: Math.max(0, +paid || 0), cur }); setEditPaid(false); }}>Save</button></div>`}
    <h4>${cardWord(nCards(rec))}</h4>
    <div class="list">${cards.map(c => html`<button class="lib-row" onClick=${() => setCard(c.pid)}><${Thumb} pid=${c.pid} small />
      <span class="grow left">${c.n > 1 ? `${c.n}× ` : ''}${fullName(cardOf(c.pid))}${c.foil ? ' ★' : ''}<div class="small muted">${prLabel(db.prById.get(c.pid))}${c.paid != null ? ` · paid ${cash(c.paid, rec.cur || 'JPY')}${c.n > 1 ? ' each' : ''}` : ''}</div></span>
      <b>${eur((price(c.pid, c.foil) || 0) * c.n)}</b></button>`)}</div>
    ${del ? html`<div class="row gap"><span class="grow small">Delete this from the list? The cards stay in your collection.</span>
      <button class="btn danger" onClick=${() => { deletePack(rec.id); onClose(); }}>Delete</button><button class="btn" onClick=${() => setDel(false)}>Keep</button></div>`
      : html`<button class="btn" onClick=${() => setDel(true)}>Delete…</button>`}
    ${card && html`<${CardSheet} cardId=${cardOf(card).id} focus=${card} onClose=${() => setCard(null)} />`}
  <//>`;
}
/** Pick cards (type or say the name, then the version) with copies — and, for bought cards, the price paid each. */
function BuyCards({ game, cards, setCards, withPrice, cur }) {
  const [finding, setFinding] = useState(!cards.length);
  const [pickCard, setPickCard] = useState(null);
  const addRow = (pid, foil) => { setCards(cs => { const i = cs.findIndex(c => c.pid === pid && c.foil === foil); return i >= 0 ? cs.map((c, j) => (j === i ? { ...c, n: c.n + 1 } : c)) : [...cs, { pid, foil, n: 1, paid: '' }]; }); setFinding(false); setPickCard(null); };
  const val = c => (price(c.pid, c.foil) || 0) * c.n;
  const upd = (i, patch) => setCards(cs => cs.map((x, j) => (j === i ? { ...x, ...patch } : x)).filter(x => x.n > 0));
  return html`${cards.length > 0 && html`<div class="list">${cards.map((c, i) => html`<div class="buy-card">
      <${Thumb} pid=${c.pid} small /><div class="grow"><div>${fullName(cardOf(c.pid))}</div><div class="small muted">${prLabel(db.prById.get(c.pid))} · worth ${eur(val(c))}</div>
        <div class="row gap buy-card-acts"><${Stepper} value=${c.n} min=${0} max=${20} label="Copies" onChange=${d => upd(i, { n: c.n + d })} />
          <button class=${cx('chip', c.foil && 'on')} onClick=${() => upd(i, { foil: !c.foil })}>★ Foil</button>
          ${withPrice && html`<input class="input buy-price" type="number" inputmode="decimal" min="0" placeholder=${cur === 'EUR' ? '€ each' : '¥ each'} value=${c.paid} onInput=${e => upd(i, { paid: e.target.value })} aria-label="Price paid each" />`}</div></div></div>`)}</div>`}
    ${finding ? (pickCard
      ? html`<p class="small muted">Which version of <b>${fullName(pickCard.c)}</b>?</p><div class="list">${(db.prByCard.get(pickCard.c.id) || []).map(p => html`<button class="list-row" onClick=${() => addRow(p.id, !!pickCard.o.foil)}>
          <${Thumb} pid=${p.id} small /><span class="grow"><b>${setShort(p.set)}</b> #${p.no}${p.v ? ' · ' + p.v : ''} <span class="muted small">${p.r}</span></span><b>${eur(price(p.id, pickCard.o.foil))}</b></button>`)}</div>
        <button class="btn" onClick=${() => setPickCard(null)}>Back</button>`
      : html`<${CardFind} game=${game} autofocus=${false} onCard=${(c, o) => { const prs = db.prByCard.get(c.id) || []; const byNo = o.no ? prs.filter(p => String(p.no).replace(/^0+/, '') === String(o.no).replace(/^0+/, '')) : []; if (prs.length === 1 || byNo.length === 1) addRow((byNo[0] || prs[0]).id, !!o.foil); else setPickCard({ c, o }); }} />
        ${cards.length > 0 && html`<button class="btn" onClick=${() => setFinding(false)}>Done adding</button>`}`)
      : html`<button class="btn" onClick=${() => setFinding(true)}>＋ Add a card (type or say it)</button>`}`;
}
/** Cards bought on their own (Cardmarket etc.): seller, date, price each, shipping; arrived (→ collection) or on the way. */
function BoughtSheet({ game, onClose }) {
  const [seller, setSeller] = useState('');
  const [day, setDay] = useState(dayInput(Date.now()));
  const [status, setStatus] = useState('done');
  const [cur, setCur] = useState(lastPackCur());
  const [ship, setShip] = useState('');
  const [cards, setCards] = useState([]);
  const [addColl, setAddColl] = useState(true);
  const each = cards.reduce((a, c) => a + (+c.paid || 0) * c.n, 0), total = each + (+ship || 0);
  const save = () => {
    const list = cards.map(c => ({ pid: c.pid, foil: !!c.foil, n: c.n, paid: +c.paid || 0, v: (price(c.pid, c.foil) || 0) * c.n }));
    const arrivedNow = status === 'done' && addColl;
    if (arrivedNow) for (const c of list) store.add(c.pid, c.n, c.foil);
    saveBuy({ game, kind: 'singles', product: seller.trim() ? `Bought from ${seller.trim()}` : 'Bought cards', seller: seller.trim(), at: fromDay(day), status, cur, ship: +ship || 0, paid: total, cards: list, inColl: arrivedNow });
    onClose();
  };
  return html`<${Sheet} title="Cards I bought" onClose=${onClose}>
    <div class="row gap"><label class="field grow">Seller (optional)<input class="input" placeholder="e.g. a Cardmarket seller" value=${seller} onInput=${e => setSeller(e.target.value)} /></label>
      <label class="field">Date<input class="input" type="date" value=${day} onInput=${e => setDay(e.target.value)} /></label></div>
    <div class="seg buy-status">${[['done', '✓ Arrived'], ['coming', '🚚 On the way']].map(([k, l]) => html`<button class=${cx(status === k && 'on')} onClick=${() => setStatus(k)}>${l}</button>`)}</div>
    <h4>Cards</h4>
    <${BuyCards} game=${game} cards=${cards} setCards=${setCards} withPrice=${true} cur=${cur} />
    <div class="row gap"><span class="grow">Prices in</span><${CurPick} cur=${cur} setCur=${setCur} /></div>
    <label class="field">Shipping (optional)<input class="input" type="number" inputmode="decimal" min="0" placeholder="0" value=${ship} onInput=${e => setShip(e.target.value)} /></label>
    <p><b>Total paid: ${cash(total, cur)}</b>${cur === 'JPY' && toEur(total, cur) ? html` <span class="muted small">≈ ${eur(toEur(total, cur))}</span>` : ''} · worth <b>${eur(cards.reduce((a, c) => a + (price(c.pid, c.foil) || 0) * c.n, 0))}</b> now</p>
    ${status === 'done' ? html`<label class="lg-check"><input type="checkbox" checked=${addColl} onChange=${e => setAddColl(e.target.checked)} /> Add them to my collection now (untick if you scanned them already)</label>`
      : html`<p class="small muted">They go into your collection when you tap “It arrived”.</p>`}
    <button class="btn primary big" disabled=${!cards.length} onClick=${save}>Save</button>
  <//>`;
}
/** Something opened before tracking: what, when, paid, and the cards (picked by name; not added to the collection unless ticked). */
function LogPastSheet({ game, onClose }) {
  const cat = (CATALOG[game] || []);
  const [kind, setKind] = useState('box');
  const [product, setProduct] = useState(cat.find(x => x.kind === 'box')?.name || '');
  const [day, setDay] = useState(dayInput(Date.now()));
  const [qty, setQty] = useState(1);
  const [paid, setPaid] = useState('');
  const [cur, setCur] = useState(lastPackCur());
  const [cards, setCards] = useState([]);
  const [addToColl, setAddToColl] = useState(false);
  const prod = cat.find(x => x.name === product);
  const save = () => {
    const list = cards.map(c => ({ pid: c.pid, foil: !!c.foil, n: c.n, v: (price(c.pid, c.foil) || 0) * c.n }));
    if (addToColl) for (const c of list) store.add(c.pid, c.n, c.foil);
    saveBuy({ past: true, game, kind, product: product.trim() || KINDS.find(k => k[0] === kind)[1], qty, packs: kind === 'box' ? qty * (prod?.packs || 24) : kind === 'pack' ? qty : 0,
      paid: Math.max(0, +paid || 0), cur, at: fromDay(day), cards: list });
    onClose();
  };
  return html`<${Sheet} title="Something I opened before" onClose=${onClose}>
    <div class="open-kinds">${KINDS.map(([k, l]) => html`<button class=${cx('open-kind', kind === k && 'on')} onClick=${() => { setKind(k); setProduct(cat.find(x => x.kind === k)?.name || ''); }}><span>${KIND_ICON[k]}</span>${l}</button>`)}</div>
    ${cat.some(x => x.kind === kind) && html`<div class="open-prods">${cat.filter(x => x.kind === kind).map(x => html`<button class=${cx('open-prod', product === x.name && 'on')} onClick=${() => setProduct(x.name)}>${x.name}</button>`)}</div>`}
    <input class="input" placeholder="…or type what it was" value=${prod ? '' : product} onInput=${e => setProduct(e.target.value)} aria-label="Product name" />
    <div class="row gap"><label class="field grow">When<input class="input" type="date" value=${day} onInput=${e => setDay(e.target.value)} /></label>
      <div class="field">How many<${Stepper} value=${qty} min=${1} max=${99} label="How many" onChange=${d => setQty(x => Math.max(1, x + d))} /></div></div>
    <div class="field">What you paid<div class="row gap"><input class="input grow" type="number" inputmode="decimal" min="0" placeholder="0" value=${paid} onInput=${e => setPaid(e.target.value)} /><${CurPick} cur=${cur} setCur=${setCur} /></div></div>
    <h4>What came out <span class="muted small">${eur(cards.reduce((a, c) => a + (price(c.pid, c.foil) || 0) * c.n, 0))}</span></h4>
    <${BuyCards} game=${game} cards=${cards} setCards=${setCards} withPrice=${false} cur=${cur} />
    <label class="lg-check"><input type="checkbox" checked=${addToColl} onChange=${e => setAddToColl(e.target.checked)} /> Also add these cards to my collection (leave off if you scanned them already)</label>
    <button class="btn primary big" onClick=${save}>Save</button>
  <//>`;
}

// ---------------------------------------------------------------- SETTINGS
// ---------------------------------------------------------------- prices: collection value over time + what changed
const PERIODS = [[1, 'Day'], [7, 'Week'], [30, 'Month'], [Infinity, 'All'], ['avg', 'vs 30-day avg']];
function PricesView() {
  const s = useStore();
  const game = useGame(s);
  const [h, setH] = useState(db.history[game]);
  const [period, setPeriod] = useState(7);
  const [mine, setMine] = useState(true);
  const [open, setOpen] = useState(null);
  const [more, setMore] = useState(60);
  useEffect(() => { let on = true; setH(db.history[game]); loadHistory(game).then(x => on && setH(x)); return () => { on = false; }; }, [game]);
  const series = useMemo(() => collectionSeries(h, s.coll, game), [h, s.coll, game]);
  const rows = useMemo(() => (h === undefined ? [] : priceChanges({ h, period, mine, coll: s.coll, game })), [h, period, mine, s.coll, game]);
  const L = h?.dates.length || 0;
  const bi = period === 'avg' ? -1 : baseIndex(h, period);
  const current = useMemo(() => Object.entries(s.coll).reduce((t, [pid, e]) => gameOf(pid) !== game ? t
    : t + (e.n || 0) * (price(pid) || 0) + (e.f || 0) * (price(pid, true) || 0), 0), [s.coll, game]);
  const now = series?.[L - 1] ?? current;
  const then = period === 'avg' ? (mine ? now - rows.reduce((a, r) => a + r.total, 0) : null) : bi >= 0 ? series?.[bi] : null;
  const since = period === 'avg' ? "Cardmarket's 30-day average" : bi >= 0 ? shortDate(h.dates[bi]) : null;
  const up = rows.filter(r => r.total > 0).length, down = rows.filter(r => r.total < 0).length;
  const noHistory = period !== 'avg' && bi < 0;

  return html`<div class="page">
    <${GameSwitch} value=${game} onChange=${setGame} />
    <div class="stat-row">
      <div><div class="label">${GAMES[game].name} collection value</div><div class="total">${eur(now ?? 0)}</div>
        ${then != null && now != null && html`<div class="small"><${Delta} d=${now - then} pct=${then > 0 ? (now - then) / then : null} /> <span class="muted">since ${since}</span></div>`}</div>
      <div class="right small muted">prices ${pricesDate(game)}<br />updated daily</div>
    </div>
    ${h === undefined ? html`<div class="spinner" />` : html`<${LineChart} dates=${h?.dates} values=${series} label="Collection value" />`}

    <h4>What changed</h4>
    <div class="chips">${PERIODS.map(([k, label]) => html`<button class=${cx('chip', period === k && 'on')} onClick=${() => { setPeriod(k); setMore(60); }}>${label}</button>`)}</div>
    <div class="seg"><button class=${cx(mine && 'on')} onClick=${() => setMine(true)}>My cards</button><button class=${cx(!mine && 'on')} onClick=${() => setMine(false)}>All cards</button></div>
    ${noHistory ? html`<p class="muted small">Price history started ${L ? shortDate(h.dates[0]) : 'today'}. Day-to-day changes show up after the next daily update (about 15:30 Japan time). Meanwhile, "vs 30-day avg" compares today's prices with Cardmarket's 30-day average.</p>`
    : html`<p class="small muted">${rows.length ? html`<span class="delta up">▲ ${up} up</span> · <span class="delta down">▼ ${down} down</span> since ${since}${mine ? '' : ' (changes of 5 cents or more)'}` : mine && !Object.keys(s.coll).some(pid => gameOf(pid) === game) ? 'Scan or add cards to see how their prices move.' : `No price changes since ${since}.`}</p>
      <div class="list">${rows.slice(0, more).map(r => {
        const pr = db.prById.get(r.pid), c = cardOf(r.pid);
        return html`<button class="list-row change-row" onClick=${() => setOpen({ card: c.id, pid: r.pid })}>
          <span class="grow left"><b>${fullName(c)}</b><div class="small muted">${setShort(pr.set)} #${pr.no}${pr.v ? ' · ' + pr.v : ''} · ${eur(r.from)} → ${eur(r.to)}</div></span>
          <span class="right"><${Delta} d=${r.d} pct=${r.pct} />${mine && r.qty > 1 ? html`<div class="small muted">×${r.qty} = ${signEur(r.total)}</div>` : ''}</span>
        </button>`;
      })}</div>
      ${rows.length > more && html`<button class="btn" onClick=${() => setMore(more + 100)}>Show more (${rows.length - more})</button>`}`}
    ${open && html`<${CardSheet} cardId=${open.card} focus=${open.pid} onClose=${() => setOpen(null)} />`}
  </div>`;
}

// ---------------------------------------------------------------- News (official Cyberpunk TCG news, built daily)
const SITE = 'https://cyberpunktcg.com';
const NEWS_TOPICS = [['all', 'All'], ['cards', 'Cards'], ['official', 'Official'], ['events', 'Events & decks'], ['rules', 'Rules'], ['prices', 'My prices'], ['japan', 'Japan & Asia']];
const inTopic = (it, t) => t === 'all' || (it.topics || []).includes(t) || (t === 'events' && it.topics?.includes('decks'));
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
const todayIso = () => new Date().toISOString().slice(0, 10);
function newsDate(d) {
  const n = daysBetween(d, todayIso());
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n > 1 && n < 7 ? `${n} days ago` : shortDate(d);
}
function dateRange(a, b) {
  if (!a) return '';
  const f = d => new Date(d + 'T12:00:00Z');
  const da = f(a), db_ = f(b || a);
  const m = d => d.toLocaleDateString(undefined, { month: 'short' });
  if (!b || a === b) return `${da.getUTCDate()} ${m(da)}`;
  return da.getUTCMonth() === db_.getUTCMonth() ? `${da.getUTCDate()}–${db_.getUTCDate()} ${m(da)}` : `${da.getUTCDate()} ${m(da)} – ${db_.getUTCDate()} ${m(db_)}`;
}
const safeUrl = u => { u = String(u || '').trim(); if (u.startsWith('//')) u = 'https:' + u; else if (u.startsWith('/')) u = SITE + u; return /^https?:\/\//i.test(u) ? u : null; };
const Ext = ({ href, children, cls = 'btn small' }) => safeUrl(href) && html`<a class=${cls} href=${safeUrl(href)} target="_blank" rel="noopener">${children}</a>`;

/** A blog post's markdown (plus the bits of HTML it uses for pictures and videos) → safe elements, with card links. */
const MD_INLINE = /\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\*\*(.+?)\*\*|__(.+?)__|\*([^*\n]+?)\*|(?<![\w])_([^_\n]+?)_(?![\w])/g;
function mdInline(text, ctx) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(MD_INLINE)) {
    if (m.index > last) out.push(linkText(text.slice(last, m.index), ctx));
    if (m[1]) { const u = safeUrl(m[2]); out.push(u ? html`<a href=${u} target="_blank" rel="noopener">${m[1].replace(/\s*>$/, '')}</a>` : m[1]); }
    else if (m[3] || m[4]) out.push(html`<b>${mdInline(m[3] || m[4], ctx)}</b>`);
    else out.push(html`<i>${mdInline(m[5] || m[6], ctx)}</i>`);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(linkText(text.slice(last), ctx));
  return out;
}
function mdClean(md) {
  return String(md || '')
    .replace(/<img\b[^>]*>/gi, t => { const src = t.match(/\bsrc=["']([^"']+)["']/i)?.[1]; const alt = t.match(/\balt=["']([^"']*)["']/i)?.[1] || ''; return src ? `\n\n![${alt}](${src})\n\n` : ''; })
    .replace(/<iframe\b[^>]*>(?:\s*<\/iframe>)?/gi, t => { const src = t.match(/\bsrc=["']([^"']+)["']/i)?.[1]; return src ? `\n\n[▶ Watch the video](${src})\n\n` : ''; })
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '');
}
function PostBody({ md, ctx }) {
  const blocks = [];
  let para = [], list = null, table = null;
  const flush = () => {
    if (para.length) blocks.push(html`<p>${mdInline(para.join(' '), ctx)}</p>`);
    para = [];
    if (list) blocks.push(list.ordered ? html`<ol>${list.items.map(i => html`<li>${mdInline(i, ctx)}</li>`)}</ol>` : html`<ul>${list.items.map(i => html`<li>${mdInline(i, ctx)}</li>`)}</ul>`);
    list = null;
    if (table) blocks.push(html`<div class="post-table"><table>${table.map((r, i) => html`<tr>${r.map(c => (i === 0 ? html`<th>${mdInline(c, ctx)}</th>` : html`<td>${mdInline(c, ctx)}</td>`))}</tr>`)}</table></div>`);
    table = null;
  };
  for (const raw of mdClean(md).split('\n')) {
    const l = raw.trim();
    if (!l) { flush(); continue; }
    const img = l.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
    if (img) { flush(); const u = safeUrl(img[2]); if (u) blocks.push(html`<img class="post-img" src=${u} alt=${img[1]} loading="lazy" />`); continue; }
    const h = l.match(/^(#{1,6})\s+(.+)$/);
    if (h) { flush(); blocks.push(html`<div class=${cx('post-h', h[1].length > 2 && 'minor')} role="heading" aria-level=${h[1].length <= 2 ? 3 : 4}>${mdInline(h[2], ctx)}</div>`); continue; }
    if (/^\|/.test(l)) {
      if (para.length || list) { const t = table; table = null; flush(); table = t; }
      if (/^\|?\s*:?-{2,}/.test(l)) continue;
      (table = table || []).push(l.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      continue;
    }
    const li = l.match(/^([-*•]|\d+[.)])\s+(.+)$/);
    if (li) { if (para.length || table) flush(); const ordered = /\d/.test(li[1]); if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; } list.items.push(li[2]); continue; }
    if (list || table) flush();
    para.push(l.replace(/^>\s*/, ''));
  }
  flush();
  return html`<div class="post-body">${blocks}</div>`;
}

function PostSheet({ item, onClose }) {
  const [md, setMd] = useState(undefined);
  useEffect(() => { let on = true; loadNewsPost(item.slug).then(t => on && setMd(t)); return () => { on = false; }; }, [item.slug]);
  const ctx = useMemo(() => linkCtx('cyberpunk'), [item.slug]);
  return html`<${Sheet} title="Official blog" onClose=${onClose}>
    ${item.img && html`<img class="post-hero" src=${item.img} alt=${item.imgAlt || ''} />`}
    <div class="post-title" role="heading" aria-level="2">${item.title}</div>
    <p class="small muted">${[item.author, shortDate(item.date)].filter(Boolean).join(' · ')}</p>
    ${md === undefined ? html`<div class="spinner" />` : md ? html`<${PostBody} md=${md} ctx=${ctx} />` : html`<p>${item.text}</p><p class="small muted">The full post is on the official site.</p>`}
    <div class="row gap"><${Ext} href=${item.url} cls="btn grow">Open on cyberpunktcg.com<//></div>
  <//>`;
}

let pendingImport = null;   // { game, text, title } from News → Decks → Import
const openImport = x => { pendingImport = x; if (location.hash === '#decks') dispatchEvent(new Event('deckscan:deck-link')); else location.hash = '#decks'; };

function NewsCards({ ids, pids }) {
  let list = (pids || []).map(pid => ({ pid, c: db.prById.has(pid) ? cardOf(pid) : null })).filter(x => x.c);
  if (!list.length) list = (ids || []).map(id => ({ pid: thumbPid(id), c: db.cardById.get(id) })).filter(x => x.c && x.pid);
  const seen = new Set();
  const uniq = list.filter(x => (seen.has(x.c.id) ? false : seen.add(x.c.id)));
  return uniq.length > 0 && html`<div class="news-cards">${uniq.slice(0, 12).map(x => html`<button class="news-card" onClick=${() => peek({ card: x.c.id })}><${Thumb} pid=${x.pid} small /><span>${fullName(x.c)}</span></button>`)}
    ${uniq.length > 12 && html`<span class="small muted">+${uniq.length - 12} more</span>`}</div>`;
}

const KIND_LABEL = { post: 'Official blog', cards: 'Card database', faq: 'Rules FAQ', errata: 'Card errata', page: 'Official site', event: 'Events', tournament: 'Official tournament' };
function NewsItem({ it, isNew, onRead }) {
  const ctx = linkCtx('cyberpunk');
  const meta = html`<div class="news-meta small"><span class="news-src">${KIND_LABEL[it.kind] || 'News'}</span> · ${newsDate(it.date)}${it.tags?.length ? ` · ${it.tags.slice(0, 2).join(', ')}` : ''}${isNew && html` <b class="new-badge">NEW</b>`}</div>`;
  if (it.kind === 'post') return html`<article class="news-item post">
    ${it.img && html`<button class="news-img" onClick=${onRead} aria-label=${'Read: ' + it.title}><img src=${it.img} alt=${it.imgAlt || ''} loading="lazy" /></button>`}
    ${meta}<div class="news-title" role="heading" aria-level="3"><button onClick=${onRead}>${it.title}</button></div>
    ${it.text && html`<p>${linkText(it.text, ctx)}</p>`}
    <div class="row gap"><button class="btn small primary" onClick=${onRead}>Read</button><${Ext} href=${it.url}>Website<//></div>
  </article>`;
  return html`<article class=${'news-item ' + it.kind}>
    ${meta}<div class="news-title" role="heading" aria-level="3">${it.title}</div>
    ${it.text && it.kind !== 'errata' && html`<p class="small">${linkText(it.text, ctx)}</p>`}
    ${it.kind === 'cards' && html`<${NewsCards} pids=${it.printings} ids=${it.cards} />`}
    ${it.kind === 'errata' && html`${it.img && html`<img class="news-errata-img" src=${it.img} alt=${it.title} loading="lazy" />`}<p class="small">${linkText(it.text, ctx)}</p><${NewsCards} ids=${it.cards} />`}
    ${it.kind === 'faq' && html`<div class="news-rulings">${it.rulings.map(r => html`<div class="ruling">${r.section && html`<b>${linkText(r.section, ctx)}</b> `}${linkText(r.text, ctx)}</div>`)}</div>
      <div class="row gap"><button class="btn small" onClick=${() => openRules({ view: 'official' })}>Open in Rules</button></div>`}
    ${it.kind === 'tournament' && html`<div class="list">${(it.decks || []).map(d => html`<div class="news-deck">
      <span class="news-place">#${d.place}</span>
      <span class="grow left"><b>${d.name || d.player || 'Deck'}</b><div class="small muted">${[d.player && d.name ? d.player : '', d.legends.join(' · ')].filter(Boolean).join(' — ')}</div></span>
      ${d.text && html`<button class="btn small" onClick=${() => openImport({ game: 'cyberpunk', text: `# ${d.name || d.player || 'Tournament deck'}\n${d.text}`, title: `${d.player || 'A player'}'s deck from ${it.title.replace(/^Top decks: /, '')}` })}>Save</button>`}
      ${d.url && html`<${Ext} href=${d.url}>Open<//>`}</div>`)}</div>`}
    ${['page', 'event', 'tournament'].includes(it.kind) && it.url && html`<div class="row gap"><${Ext} href=${it.url}>${it.kind === 'tournament' ? 'All decks on the website' : 'Open'}<//></div>`}
  </article>`;
}

function ComingUp({ events, limit = 3 }) {
  const [open, setOpen] = useState(null);
  const today = todayIso();
  const list = (events || []).filter(e => !e.end || e.end >= today).slice(0, limit);
  if (!list.length) return null;
  return html`<div class="news-box">
    <h4>Coming up</h4>
    ${list.map(e => {
      const now = e.start && e.start <= today && (e.end || e.start) >= today;
      const days = e.start ? daysBetween(today, e.start) : null;
      return html`<div class="event-row">
        <button class="event-head" onClick=${() => setOpen(open === e.key ? null : e.key)} aria-expanded=${open === e.key}>
          <span class="event-date">${dateRange(e.start, e.end) || e.dateText}</span>
          <span class="grow left"><b>${e.title}</b><div class="small muted">${e.venue}</div></span>
          <span class=${cx('event-when small', now && 'now')}>${now ? 'Now' : days === 1 ? 'Tomorrow' : days != null && days < 60 ? `in ${days} days` : ''}</span>
        </button>
        ${open === e.key && html`<div class="event-more small">
          ${e.offer && html`<p>${e.offer}</p>`}${(e.info || []).map(x => html`<p class="muted">${x}</p>`)}
          <div class="row gap wrap">${(e.links || []).map(l => html`<${Ext} href=${l.url}>${l.label}<//>`)}</div></div>`}
      </div>`;
    })}
  </div>`;
}

function MyPriceJumps({ coll, onOpen, full }) {
  const [h, setH] = useState(db.history.cyberpunk);
  useEffect(() => { let on = true; loadHistory('cyberpunk').then(x => on && setH(x)); return () => { on = false; }; }, []);
  const rows = useMemo(() => (h ? priceChanges({ h, period: 7, mine: true, coll, game: 'cyberpunk' }) : []), [h, coll]);
  if (h === undefined) return null;
  const n = full ? 10 : 3;
  const up = rows.filter(r => r.total > 0).slice(0, n), down = rows.filter(r => r.total < 0).slice(0, n);
  const row = r => { const c = cardOf(r.pid); return html`<button class="list-row change-row" onClick=${() => onOpen({ card: c.id, pid: r.pid })}>
    <span class="grow left"><b>${fullName(c)}</b><div class="small muted">${eur(r.from)} → ${eur(r.to)}${r.qty > 1 ? ` · you have ${r.qty}` : ''}</div></span><span class="right"><${Delta} d=${r.d} pct=${r.pct} /></span></button>`; };
  return html`<div class="news-box">
    <h4>My cards this week</h4>
    ${!rows.length ? html`<p class="small muted">${h ? 'No price changes on your cards in the last 7 days.' : 'Price changes show up after a few daily price updates.'}</p>`
      : html`${up.length > 0 && html`<div class="small muted">Went up</div><div class="list">${up.map(row)}</div>`}
        ${down.length > 0 && html`<div class="small muted">Went down</div><div class="list">${down.map(row)}</div>`}`}
    <div class="row gap"><button class="btn small" onClick=${() => { setGame('cyberpunk'); location.hash = '#prices'; }}>All price changes</button></div>
  </div>`;
}

function NewsView({ news, onSeen }) {
  const s = useStore();
  const [topic, setTopic] = useState('all');
  const [reading, setReading] = useState(null);
  const [openCard, setOpenCard] = useState(null);
  const [more, setMore] = useState(20);
  const [prevSeen] = useState(() => s.settings.newsSeen || new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10));
  const latest = news?.items?.[0]?.date;
  useEffect(() => { if (latest && latest > (store.state.settings.newsSeen || '')) onSeen(latest); }, [latest]);
  if (news === undefined) return html`<div class="page"><div class="spinner" /></div>`;
  if (!news) return html`<div class="page"><h2>Cyberpunk TCG news</h2><p class="muted">News couldn’t be loaded. It’s updated once a day (about 15:30 Japan time); check your connection and try again.</p></div>`;
  const items = news.items.filter(it => inTopic(it, topic));
  const nearest = news.events?.find(e => e.key === news.japan?.nearest);
  return html`<div class="page news">
    <div class="row"><h2 class="grow">Cyberpunk TCG news</h2><span class="small muted">Updated ${shortDate(news.updatedAt.slice(0, 10))}</span></div>
    <div class="chips news-topics">${NEWS_TOPICS.map(([k, label]) => html`<button class=${cx('chip', topic === k && 'on')} onClick=${() => { setTopic(k); setMore(20); }}>${label}</button>`)}</div>

    ${(topic === 'all' || topic === 'events') && html`<${ComingUp} events=${news.events} limit=${topic === 'events' ? 10 : 3} />`}
    ${(topic === 'all' || topic === 'prices') && html`<${MyPriceJumps} coll=${s.coll} onOpen=${setOpenCard} full=${topic === 'prices'} />`}
    ${topic === 'japan' && html`<div class="news-box">
      <h4>Japan</h4>
      <p class="small">${news.japan?.storesNote} <span class="muted">(${shortDate(news.japan?.storesChecked || '2026-12-09')})</span></p>
      ${nearest && html`<p class="small">Closest big event: <b>${nearest.title}</b> — ${dateRange(nearest.start, nearest.end)}, ${nearest.venue}.</p>`}
      <div class="row gap wrap"><${Ext} href=${SITE + '/stores'}>Store locator<//><${Ext} href="https://melee.gg">Event finder (Melee)<//></div>
      <p class="small muted">Below: official news that mentions Japan or Asia.</p>
    </div>`}

    ${topic !== 'prices' && html`<div class="news-feed">
      ${items.slice(0, more).map(it => html`<${NewsItem} key=${it.id} it=${it} isNew=${it.date > prevSeen} onRead=${() => setReading(it)} />`)}
      ${!items.length && html`<p class="muted small">${topic === 'japan' ? 'Nothing about Japan or Asia yet.' : 'Nothing here yet.'}</p>`}
      ${items.length > more && html`<button class="btn" onClick=${() => setMore(more + 20)}>Show more (${items.length - more})</button>`}
    </div>`}

    ${topic === 'rules' && news.errata?.length > 0 && html`<div class="news-box">
      <h4>All card errata (${news.errata.length})</h4>
      ${news.errata.map(e => html`<div class="errata-row">${e.card ? html`<button class="lk lk-card" onClick=${() => peek({ card: e.card })}><b>${e.title}</b></button>` : html`<b>${e.title}</b>`}<p class="small">${e.text}</p></div>`)}
      <div class="row gap"><${Ext} href=${SITE + '/errata'}>Errata page<//></div>
    </div>`}

    <p class="small muted">From the official Cyberpunk TCG site: blog, events, errata, Rules FAQ, card database${news.sources?.tournaments === 'ok' ? ', tournament decks' : ''}. Updated once a day.</p>
    ${reading && html`<${PostSheet} item=${reading} onClose=${() => setReading(null)} />`}
    ${openCard && html`<${CardSheet} cardId=${openCard.card} focus=${openCard.pid} onClose=${() => setOpenCard(null)} />`}
  </div>`;
}

// Sign-in: Google by full-page redirect (works on phones + installed app); Firebase's popup as a PC fallback.
function GoogleSignIn({ busy }) {
  const log = signInLogLines().length > 0 && html`<p class="muted small">Last sign-in tries: ${signInLogLines().join(' · ')}</p>`;
  if (busy) return html`<div class="gsi-wrap"><p class="muted small">Signing in…</p>${log}</div>`;
  return html`<div class="gsi-wrap">
    <button class="btn primary" onClick=${signInWithGoogle}>Sign in with Google</button>
    <button class="btn small" onClick=${signIn}>Other way to sign in (PC)</button>
    ${log}
  </div>`;
}

// ---------------------------------------------------------------- Ask: rules questions about one or more cards
let pendingAsk = null;   // set by "Ask about this card with other cards" on a card's page
let pendingChat = null;  // id of a saved chat to open in Ask (from a card page, or one of the other game)

const chatDate = t => { const d = new Date(t); return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`; };
const money = x => `$${x < 0.01 ? x.toFixed(4) : x < 0.1 ? x.toFixed(3) : x.toFixed(2)}`;   // Haiku answers cost a fraction of a cent

/** ☰ → Saved chats: every in-app answer is saved (js/asks.js, synced per account by js/usersync.js). Tap one to read it again (free) or ask a follow-up in Rules → Ask. */
function ChatsView() {
  const open = c => { pendingChat = c.id; openRules({ view: 'ask' }); };
  return html`<div class="page chats-page">
    <h2>Saved chats</h2>
    <p class="small muted">Every answer Claude gives in the app — in Rules → Ask and on card pages — is kept here${sync.user ? ', on all your devices' : ' on this device (sign in to have them on all your devices)'}. Tap a chat to read it again (free) or ask a follow-up.</p>
    <button class="btn primary" onClick=${() => openRules({ view: 'ask' })}><${Icon} name="ask" size="16" /> Ask a new question</button>
    <${ChatList} onOpen=${open} />
  </div>`;
}
function ChatList({ onOpen }) {
  const [list, setList] = useState(listChats);
  const [del, setDel] = useState(null);   // id waiting for "Delete?"
  const [clear, setClear] = useState(false);
  const [find, setFind] = useState('');
  const [gf, setGf] = useState('all');
  const [copied, setCopied] = useState('');
  useEffect(() => onChats(() => setList(listChats())), []);
  const total = list.reduce((a, c) => a + (c.cost || 0), 0);
  const games = [...new Set(list.map(c => c.game))];
  const f = find.trim().toLowerCase();
  const shown = list.filter(c => (gf === 'all' || c.game === gf) && (!f || c.thread.some(m => m.content.toLowerCase().includes(f)) || (c.names || []).some(n => n.toLowerCase().includes(f))));
  // grouped by day, newest first: Today · Yesterday · 10 Dec …
  const dayOf = t => { const d = new Date(t), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
    return d.toDateString() === now.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };
  const groups = [];
  for (const c of shown) { const k = dayOf(c.upd || c.at); if (groups[groups.length - 1]?.[0] !== k) groups.push([k, []]); groups[groups.length - 1][1].push(c); }
  const time = t => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  // only the questions (no answers), to send to somebody or keep: what to explain better on the cards comes from here
  const copyQs = async () => {
    const text = shown.map(c => { const names = c.names || (c.cards || []).map(id => db.cardById.get(id)?.n).filter(Boolean);
      return `${names.length ? names.join(' + ') : gameName(c.game)}\n${c.thread.filter(m => m.role === 'user').map(m => `- ${m.content.replace(/\s+/g, ' ').trim()}`).join('\n')}`; }).join('\n\n');
    try { await navigator.clipboard.writeText(text); setCopied('ok'); } catch { setCopied(text); }
  };
  return html`<div class="chat-wrap">
    ${!list.length ? html`<p class="muted">No saved chats yet.${aiKey() ? '' : ' They’re saved when Claude answers inside the app, which needs an API key (Settings → Claude answers in the app).'}</p>`
    : html`<p class="small muted">${list.length} ${list.length === 1 ? 'chat' : 'chats'} · ≈ ${money(total)} spent on them in all.</p>
      ${list.length > 4 && html`<input class="input chat-find" type="search" placeholder="Find a chat: card or words…" value=${find} onInput=${e => setFind(e.target.value)} />`}
      ${games.length > 1 && html`<div class="chips">${[['all', 'All'], ...games.map(g => [g, gameName(g)])].map(([k, l]) => html`<button class=${cx('chip', gf === k && 'on')} onClick=${() => setGf(k)}>${l}</button>`)}</div>`}
      ${shown.length > 0 && html`<button class="btn small chat-copy" onClick=${copyQs}>${copied === 'ok' ? 'Copied. Paste it anywhere' : `Copy all ${shown.reduce((a, c) => a + c.thread.filter(m => m.role === 'user').length, 0)} questions`}</button>`}
      ${copied && copied !== 'ok' && html`<textarea class="input" rows="6" readonly value=${copied} onFocus=${e => e.target.select()} />`}
      ${!shown.length && html`<p class="muted small">No chat matches “${find}”.</p>`}
      ${groups.map(([day, cs]) => html`<div class="chat-day">${day}</div><div class="chat-list">${cs.map(c => {
        const n = c.thread.filter(m => m.role === 'user').length;
        const names = c.names || (c.cards || []).map(id => db.cardById.get(id)?.n).filter(Boolean);
        return html`<div class=${cx('chat-row', 'g-' + c.game)} key=${c.id}>
          <button class="chat-open" onClick=${() => onOpen(c)}>
            <span class="chat-title">${chatTitle(c)}</span>
            ${chatPreview(c) && html`<span class="chat-prev">${chatPreview(c)}</span>`}
            ${names.length > 0 && html`<span class="chat-cards">${names.slice(0, 3).map(x => html`<span class="chat-card">${x}</span>`)}${names.length > 3 ? html`<span class="small muted">+${names.length - 3}</span>` : ''}</span>`}
            <span class="small muted">${time(c.upd || c.at)}${games.length > 1 ? ' · ' + gameName(c.game) : ''} · ${n} ${n === 1 ? 'question' : 'questions'} · ≈ ${money(c.cost || 0)}</span>
          </button>
          ${del === c.id
            ? html`<span class="chat-del"><button class="btn small danger" onClick=${() => { deleteChat(c.id); setDel(null); }}>Delete</button><button class="btn small" onClick=${() => setDel(null)}>Keep</button></span>`
            : html`<button class="icon-btn" aria-label="Delete this chat" onClick=${() => setDel(c.id)}><${Icon} name="x" size="16" /></button>`}
        </div>`;
      })}</div>`)}
      <button class="btn small danger chat-clear" onClick=${() => setClear(true)}>Delete all saved chats…</button>`}
    ${clear && html`<${Confirm} text=${`Delete all ${list.length} saved chats${sync.user ? ' from all your devices' : ''}? This can't be undone.`} yes="Delete all" onYes=${() => { clearChats(); setClear(false); }} onClose=${() => setClear(false)} />`}
  </div>`;
}

/** Claude's answer as text: paragraphs, numbered steps and **bold**. */
const richLine = (l, ctx) => l.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? html`<b>${linkText(part, ctx)}</b>` : linkText(part, ctx)));
function Thread({ thread, busy, status, game, onRetry }) {
  const last = thread[thread.length - 1];
  const canRetry = onRetry && !busy && last?.role === 'assistant' && isHaiku(last.model) && aiKey();
  return html`<div class="ai-thread">${thread.map(m => html`<div class=${cx('ai-msg', m.role)}>${m.content.split(/\n+/).filter(Boolean).map(l =>
      html`<p class=${/^\s*(\d+[.)]|[-•])\s/.test(l) ? 'ai-step' : ''}>${richLine(l.replace(/^#+\s*/, ''), m.role === 'assistant' ? linkCtx(game) : null)}</p>`)}
      ${m.role === 'assistant' && m.model && html`<div class="ai-by">${m.auto ? `Auto → ${modelName(m.model)}` : modelName(m.model)}</div>`}</div>`)}
    ${canRetry && html`<button class="btn small retry-sonnet" onClick=${onRetry}>Not sure about this? Re-ask with Sonnet (1–5¢)</button>`}
    ${busy && html`<div class="ai-msg assistant"><div class="row gap"><div class="spinner small" /><span class="small muted">${status || 'Thinking…'}</span></div></div>`}</div>`;
}

const isHaiku = m => /haiku/.test(m || '');
const modelName = m => (isHaiku(m) ? 'Haiku' : 'Sonnet');
function useDebounced(v, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v]);
  return d;
}
const useChatsVersion = () => { const [n, setN] = useState(0); useEffect(() => onChats(() => setN(x => x + 1)), []); return n; };
/** The Auto / Haiku / Sonnet switch next to Ask (the same setting as in Settings). With Auto, a line says what it will use for this question. */
function ModelPick({ value, onChange, game, question, attached = [], prevModel = null }) {
  const dq = useDebounced(question || '', 350);
  const pick = value === 'auto' ? autoModel(game, dq, attached, prevModel) : null;
  return html`<div class="seg model-pick" role="group" aria-label="Which Claude answers">
    ${[['auto', 'Auto', 'picks for you'], [HAIKU, 'Haiku', '1 card · under 1¢'], [SONNET, 'Sonnet', 'combos · 1–5¢']].map(([v, name, note]) =>
      html`<button class=${cx(value === v && 'on')} aria-pressed=${value === v} onClick=${() => onChange(v)}><b>${name}</b><span>${note}</span></button>`)}
  </div>
  ${pick && html`<p class="small muted auto-hint">Auto: ${dq.trim() || attached.length ? html`this question goes to <b>${modelName(pick.model)}</b> (${pick.why})${isHaiku(pick.model) ? ' — under 1¢' : ' — about 1–5¢'}.` : 'Haiku for one card or a word, Sonnet when cards work together or timing matters.'}</p>`}`;
}
/** "Already asked": saved chats that answer something like the question being typed — free to read again. */
function AlreadyAsked({ hits, onOpen }) {
  if (!hits.length) return null;
  return html`<div class="already"><div class="label">Already asked — read it again for free</div>
    ${hits.map(h => html`<button class="already-row" onClick=${() => onOpen(h.chat)}>
      <span class="already-q">${h.q}</span>
      <span class="small muted already-a">${h.a.split('\n').map(l => l.trim()).find(Boolean)?.replace(/\*\*/g, '')}</span>
      <span class="small muted">${chatDate(h.chat.upd || h.chat.at)} · open chat ›</span></button>`)}
  </div>`;
}

function CardPicker({ game, onPick, onClose }) {
  const [q, setQ] = useState('');
  const res = useMemo(() => filterCards({ q, game }).slice(0, 60), [q, game]);
  return html`<${Sheet} title="Add a card to your question" onClose=${onClose}>
    <input class="input" autofocus placeholder="Card name…" value=${q} onInput=${e => setQ(e.target.value)} />
    <div class="list">${res.map(c => html`<button class="list-row" onClick=${() => onPick(c.id)}><${Dot} color=${c.c} /> <span class="grow">${fullName(c)}</span><span class="muted small">${c.t}</span></button>`)}</div>
    ${game === 'mtg' && html`<p class="small muted">Not in the list? Just type the card's name in your question — Claude looks up any Magic card ever printed.</p>`}
  <//>`;
}

const ASK_EXAMPLES = {
  cyberpunk: ['What happens step by step when I play this?', 'Does this trigger if my Unit is defeated in a fight?', 'Can I Call a Legend and Go Solo in the same turn?'],
  mtg: ['If I cast this, what triggers and in what order?', 'Does this combo go infinite?', 'What happens if my opponent responds with removal?'],
};

// ---------------------------------------------------------------- links in text: card names → card page, game words → meaning
// Used in deck guides, card text, "In plain words" and Claude's answers. A tapped link opens a "peek" sheet on top of
// whatever is open (App renders it), so you never lose your place.
const peek = to => dispatchEvent(new CustomEvent('deckscan:peek', { detail: to }));
const LINK_SKIP = {
  cyberpunk: new Set(['Unit', 'Legend', 'Gear', 'Program', 'Power', 'Play', 'Cost', 'Value', 'Hand', 'Deck', 'Field', 'Draw', 'Set', 'Move', 'Control',
    'Friendly', 'Rival', 'Pay', 'Instead', 'This turn', 'Trigger', 'Effect', 'Colour', 'Face-up', 'Name and subtitle', 'Tag', 'Negative numbers',
    'Card beats rules', 'Do as much as you can', 'Null (–)', 'You may', 'Up to', 'Can’t', 'Turn player', 'Flip', 'Look at', 'Shuffle', 'Base power']),
  mtg: new Set(['Spell', 'Ability', 'Opponent', 'Control', 'X', 'Hand', 'Draw', 'Return', 'Life', 'Land', 'Creature', 'Permanent', 'Attack', 'Block',
    'Target', 'Mana', 'Enters', 'Dies', 'Keyword', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Reveal']),
};
const AKA_SKIP = new Set(['die', 'dice', 'max', 'min', 'star', 'cred', 'money', 'name', 'own', 'owner', 'when', 'whenever', 'colon', 'react', 'reaction',
  'red', 'blue', 'green', 'yellow', 'color', '8+', '€', 'arasaka', 'cyberware', 'netrunner', 'opponent', 'called', 'call', 'tags', 'power', 'cast', 'create',
  'counters', 'die', 'attacker', 'blocker', 'tutor', 'bounce', 'mv']);
const linkCache = new Map();
const wordRe = new Map();
const NB = '[\\p{L}\\p{N}]';
const buildRe = keys => (keys.length ? new RegExp(`(?<!${NB})(${keys.sort((a, b) => b.length - a.length).map(reEsc).join('|')})(?!${NB})`, 'gu') : null);

/** Card names (and safe short forms) → card id. In a deck, the deck's own cards win and their short names work too. */
function cardLinks(game, deckIds = []) {
  const key = `${game}|${deckIds.join()}|${db.cards.length}`;
  if (linkCache.has(key)) return linkCache.get(key);
  const map = new Map();   // alias → id, or null when two cards share it
  const put = (a, id) => { if (!a || a.length < 3) return; map.set(a, map.has(a) && map.get(a) !== id ? null : id); };
  for (const c of db.cards) {
    if (c.game !== game) continue;
    put(fullName(c), c.id);
    put(c.n, c.id);
    if (c.s) { put(`${c.n}: ${c.s}`, c.id); if (c.s.includes(' ')) put(c.s, c.id); }
    if (game === 'cyberpunk' && c.n.length > 4) put(c.n.toUpperCase(), c.id);   // card text names cards in capitals
  }
  // the deck's cards: name alone, subtitle, first name, last word ("Radioport", "Viktor")
  const local = new Map();
  const add = (a, id) => { if (a && a.length >= 3) local.set(a, local.has(a) && local.get(a) !== id ? null : id); };
  // Magic: a deck's creature types ("Hero", "Heroes") are never a card's short name (Plaza of Heroes)
  const types = new Set();
  if (game === 'mtg') for (const id of deckIds) for (const t of db.cardById.get(id)?.tags || []) { const l = t.toLowerCase(); types.add(l); types.add(l + 's'); types.add(l + 'es'); }
  for (const id of deckIds) {
    const c = db.cardById.get(id);
    if (!c) continue;
    add(c.n, id);
    if (c.s) add(c.s, id);
    // Magic legends are "Name, Title" ("Iron Man, Armored Avenger"): the part before the comma is the short name
    const head = game === 'mtg' && c.n.includes(', ') ? c.n.split(', ')[0] : null;
    if (head) add(head, id);
    const w = c.n.replace(/,/g, '').split(/\s+/), ok = a => !types.has(a.toLowerCase());
    if (!head && w.length > 1 && w[0].length >= 4 && ok(w[0])) add(w[0], id);
    if (w.length > 1 && w[w.length - 1].length >= 6 && ok(w[w.length - 1])) add(w[w.length - 1], id);
  }
  for (const [a, id] of local) if (id) map.set(a, id); else if (!map.get(a) || deckIds.includes(map.get(a))) map.delete(a);
  const keys = [...map].filter(([, id]) => id).map(([a]) => a);
  const res = { re: buildRe(keys), map };
  linkCache.set(key, res);
  return res;
}

/** Glossary words → term. Keywords (Go Solo, Blocker, Flying…) only match as written; other words in any case. */
function wordLinks(game) {
  if (wordRe.has(game)) return wordRe.get(game);
  const map = new Map();
  for (const w of LEARN[game]?.words || []) {
    if (LINK_SKIP[game]?.has(w.t)) continue;
    const cs = w.g === 'keys';
    // card-text trigger symbols ({Play}, {Attack}…) are plain verbs in prose: those link from the symbol only
    if (cs && /^\{(Spend|Play|Attack|Call|Defeated)\}$/.test(w.t)) continue;
    for (const a of [w.t.replace(/[{}]/g, ''), ...(w.aka || [])]) {
      if (a.length < 3 || AKA_SKIP.has(a.toLowerCase()) || /[{}]/.test(a)) continue;
      const k = a.toLowerCase();
      if (!map.has(k)) map.set(k, { t: w.t, cs, a });
    }
  }
  const keys = [...map.values()].map(x => x.a);
  const res = { re: keys.length ? new RegExp(buildRe(keys).source, 'giu') : null, map };
  wordRe.set(game, res);
  return res;
}

/** Plain text → text with links. ctx = { game, deck: [card ids], self: card id not to link, seen: Set (words link once) }. */
function linkText(text, ctx) {
  if (!ctx?.game || !text) return text;
  const out = [];
  const words = wordLinks(ctx.game);
  const pushWords = s => {
    if (!s) return;
    if (!words.re) { out.push(s); return; }
    let last = 0;
    for (const m of s.matchAll(words.re)) {
      const w = words.map.get(m[1].toLowerCase());
      if (!w || (w.cs && m[1] !== w.a) || ctx.seen?.has(w.t)) continue;
      ctx.seen?.add(w.t);
      out.push(s.slice(last, m.index));
      out.push(html`<a class="lk lk-word" href="#" onClick=${e => { e.preventDefault(); e.stopPropagation(); peek({ word: w.t, game: ctx.game }); }}>${m[1]}</a>`);
      last = m.index + m[1].length;
    }
    out.push(s.slice(last));
  };
  const cards = cardLinks(ctx.game, ctx.deck || []);
  let last = 0;
  if (cards.re) for (const m of text.matchAll(cards.re)) {
    const id = cards.map.get(m[1]);
    if (!id || id === ctx.self) continue;
    pushWords(text.slice(last, m.index));
    out.push(html`<a class="lk lk-card" href="#" onClick=${e => { e.preventDefault(); e.stopPropagation(); peek({ card: id }); }}>${m[1]}</a>`);
    last = m.index + m[1].length;
  }
  pushWords(text.slice(last));
  return out;
}
const linkCtx = (game, extra = {}) => ({ game, seen: new Set(), ...extra });

/** A game word on its own sheet (tapped in a guide, card text or answer). */
function KwCards({ game, term }) {
  const s = useStore();
  const [texts, setTexts] = useState(db.texts[game]);
  const [mine, setMine] = useState(false);
  const [more, setMore] = useState(false);
  useEffect(() => { let on = true; loadTexts(game).then(t => on && setTexts(t)); return () => { on = false; }; }, [game]);
  if (!texts) return html`<div class="spinner small" />`;
  const r = kwCards(game, term);
  const own = id => ownedByCard(id, s.coll);
  const sortIds = ids => ids.map(id => db.cardById.get(id)).filter(Boolean).filter(c => !mine || own(c.id) > 0)
    .sort((a, b) => (b.c === a.c ? 0 : a.c < b.c ? -1 : 1) || (a.cost ?? 99) - (b.cost ?? 99) || fullName(a).localeCompare(fullName(b)));
  const row = c => html`<button class="list-row kw-card" onClick=${() => peek({ card: c.id })}>
    <${Dot} color=${c.c} /><span class="grow left">${fullName(c)}<span class="small muted"> ${c.t}${c.cost != null ? ` · ${c.game === 'mtg' ? 'MV' : 'cost'} ${c.cost}` : ''}</span></span>
    <span class=${cx('own', own(c.id) > 0 ? 'yes' : 'no')}>${own(c.id) > 0 ? `own ${own(c.id)}` : 'none'}</span></button>`;
  const withIt = sortIds([...r.has, ...r.gives]), mention = sortIds(r.mentions);
  const name = kwName(term);
  return html`<div class="kw-cards">
    <div class="row gap wrap"><h4 class="grow">Cards with ${name} (${withIt.length})</h4>
      <button class=${cx('chip', mine && 'on')} onClick=${() => setMine(!mine)}>Only cards I own</button></div>
    ${withIt.length ? html`<div class="list">${withIt.map(row)}</div>` : html`<p class="small muted">${mine ? 'You don’t own any yet.' : 'No cards in the app have it.'}</p>`}
    ${mention.length > 0 && html`<button class="lk small" onClick=${() => setMore(!more)}>${more ? 'Hide' : 'Show'} ${mention.length} more that mention ${name}</button>
      ${more && html`<div class="list">${mention.map(row)}</div>`}`}
  </div>`;
}

function WordSheet({ game, term, onClose }) {
  const w = findWord(game, term);
  if (!w) return null;
  const isKw = w.g === 'keys' && w.t !== 'Keyword';
  const ctx = linkCtx(game);
  return html`<${Sheet} title=${w.t.replace(/[{}]/g, '')} onClose=${onClose}>
    <div class="word-peek">
      <div class="word-s">${inl(w.s, t => peek({ word: t, game }))}</div>
      ${game === 'mtg' && keyExample(w.t) && html`<div class="word-ex"><b>For example:</b> ${inl(keyExample(w.t))}</div>`}
      ${w.d && html`<div class="word-more"><${LearnText} text=${w.d} onWord=${t => peek({ word: t, game })} /></div>`}
      ${w.rule && html`<p class="small muted">Official rules ${w.rule}</p>`}
      <div class="row gap wrap">
        ${isKw && html`<button class="btn small" onClick=${() => { onClose(); setGame(game); loadTexts(game).then(() => openLibrary({ kw: [w.t] })); }}>Show in Library</button>`}
        <button class="btn small" onClick=${() => { onClose(); openRules({ view: 'words', word: w.t }); }}>Open in Rules</button>
        <button class="btn small" onClick=${() => { onClose(); openRules({ ask: `What does “${w.t.replace(/[{}]/g, '')}” mean in ${game === 'mtg' ? 'Magic: The Gathering' : 'the Cyberpunk TCG'}? Explain simply with an example.`, view: 'ask' }); }}><${Icon} name="ask" size="14" /> Ask about this</button>
      </div>
      ${isKw && html`<${KwCards} game=${game} term=${w.t} />`}
    </div>
  <//>`;
}

// ---------------------------------------------------------------- RULES: how to play, words, official rules, ask Claude
let pendingRules = null;   // { view, word, q, ask } set by other screens before opening #rules
const openRules = o => { pendingRules = o; if (location.hash === '#rules') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#rules'; };
const slug = t => String(t).toLowerCase().replace(/[^a-z0-9€$]+/g, '-');
const CP_KEYWORDS = new Set(['Spend', 'Play', 'Attack', 'Call', 'Defeated', 'Blocker', 'Quick', 'Go Solo', 'Adrenaline', 'T', 'W', 'U', 'B', 'R', 'G', 'C', 'X']);

/** One line of learn text: [[word|shown]] links, **bold**, *italic*, {Keyword} symbols. */
function inl(s, onWord) {
  return String(s).split(/(\[\[[^\]]+\]\]|\*\*.+?\*\*|\*[^*\s][^*]*?\*|\{[^}]+\})/).map(part => {
    let m;
    if ((m = part.match(/^\[\[([^\]|]+)\|?([^\]]*)\]\]$/))) return html`<button class="lk" onClick=${e => { e.stopPropagation(); onWord(m[1]); }}>${m[2] || m[1]}</button>`;
    if ((m = part.match(/^\*\*(.+)\*\*$/))) return html`<b>${inl(m[1], onWord)}</b>`;
    if ((m = part.match(/^\*(.+)\*$/))) return html`<i>${m[1]}</i>`;
    if ((m = part.match(/^\{([^}]+)\}$/)) && (CP_KEYWORDS.has(m[1]) || /^(\d+|[QSEP]|[WUBRGC\d]\/[WUBRGP])$/.test(m[1]))) return html`<span class=${`sym sym-${m[1].replace(/[^A-Za-z0-9]/g, '')}`}>${m[1] === 'T' ? '↷' : m[1]}</span>`;
    return part.replace(/€\$/g, '€\u2060$');   // keep €$ on one line
  });
}
function LearnText({ text, onWord }) {
  const blocks = [];
  let list = null;
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim();
    if (!l) { list = null; continue; }
    const b = l.match(/^-\s+(.+)$/), n = l.match(/^\d+\.\s+(.+)$/);
    if (b || n) {
      const kind = b ? 'ul' : 'ol';
      if (!list || list.kind !== kind) { list = { isList: true, kind, items: [] }; blocks.push(list); }
      list.items.push((b || n)[1]);
      continue;
    }
    list = null;
    blocks.push(html`<p>${inl(l, onWord)}</p>`);
  }
  return html`<div class="learn-text">${blocks.map(x => (!x.isList ? x : x.kind === 'ul'
    ? html`<ul>${x.items.map(i => html`<li>${inl(i, onWord)}</li>`)}</ul>`
    : html`<ol>${x.items.map(i => html`<li>${inl(i, onWord)}</li>`)}</ol>`))}</div>`;
}

const firstRule = r => String(r || '').match(/\d+(\.\d+)*/)?.[0] || '';
const OFFICIAL_CHAPTERS = { 1: 'Game overview', 2: 'Golden rules', 3: 'Reading cards', 4: 'Card types', 5: 'Game areas', 6: 'Gigs', 7: 'Game setup',
  8: 'Turn order', 9: 'Attack, fight and steal', 10: 'Effects', 11: 'Terms' };
const KEYWORD_NAMES = { ATTACK: 'Attack', CALL: 'Call', PLAY: 'Play', DEFEATED: 'Defeated', ADRENALINE: 'Adrenaline', BLOCKER: 'Blocker', 'GO SOLO': 'Go Solo', QUICK: 'Quick' };

/** An official passage made readable: heading/body/example, symbols instead of [Spend Icon] etc. */
function cleanPassage(p) {
  let t = p.text;
  if (p.kind === 'comp') t = t.replace(/^\S+\s/, '');
  const cut = t.indexOf('…: ');
  if (cut > 0) t = t.slice(cut + 3);
  else { const j = t.indexOf('.: '); if (j > 0 && t.slice(j + 3, j + 18) === t.slice(0, 15)) t = t.slice(j + 3); }
  t = t.replace(/\[\\\[([A-Z ]+)\\\]\]\([^)]*\)/g, (m, k) => `{${KEYWORD_NAMES[k] || k}}`)
    .replace(/\[(ATTACK|CALL|PLAY|DEFEATED|ADRENALINE|BLOCKER|GO SOLO|QUICK)\]/gi, (m, k) => `{${KEYWORD_NAMES[k.toUpperCase()]}}`)
    .replace(/\[Spend Icon:?\]:?|\[Spend\] icon/gi, '{Spend}').replace(/\[Star\]/g, '☆')
    .replace(/\{([^{}]*?)\s*>\s*([^{}]*)\}/g, (m, a, b) => b || a).replace(/\{(\d[\d.\-–]*)\}/g, '$1');
  let head = '', ex = '';
  const h = t.match(/^(.+?): #{2,4} \1\s*(.*)$/s);
  if (h) { head = h[1]; t = h[2]; }
  const e = t.match(/^(.*?)\s*> (EXAMPLE|TIP): (.*)$/s);
  if (e) { t = e[1]; ex = `${e[2] === 'TIP' ? 'Tip' : 'Example'}: ${e[3]}`; }
  return { head, text: t.trim(), ex };
}
function Passage({ p, flat = false }) {
  if (/^!Figure/.test(p.text.replace(/^\S+\s/, ''))) return null;
  if (p.kind === 'faq') {
    const m = p.text.match(/^(.*?):?\s*Q:\s*(.*?)\s*A:\s*(.*)$/s);
    const cardId = m?.[1] && cardLinks('cyberpunk').map.get(m[1].replace(/:$/, ''));
    return html`<div class="rp faq">${m?.[1] && (cardId ? html`<button class="lk lk-card rp-card" onClick=${() => peek({ card: cardId })}>${m[1].replace(/:$/, '')}</button>` : html`<div class="rp-card">${m[1].replace(/:$/, '')}</div>`)}
      <div><b>Q:</b> ${inl(cleanPassage({ ...p, text: m ? m[2] : p.text }).text)}</div><div><b>A:</b> ${inl(m ? m[3] : '')}</div></div>`;
  }
  const c = cleanPassage(p);
  const depth = (p.no.match(/\./g) || []).length;
  return html`<div class=${cx('rp', c.head && 'rp-head')} style=${{ marginLeft: `${flat ? 0 : Math.min(3, Math.max(0, depth - 1)) * 10}px` }}>
    <span class="rp-no">${p.no}</span>${c.head && html`<b>${c.head}</b>`}${c.text && html`<span> ${inl(c.text)}</span>`}
    ${c.ex && html`<div class="rp-ex">${inl(c.ex)}</div>`}</div>`;
}

function OfficialRules({ rules, onAsk }) {
  const [open, setOpen] = useState(null);
  const [faqOpen, setFaqOpen] = useState(null);
  const chapters = useMemo(() => {
    const by = {};
    for (const p of rules?.passages || []) if (p.kind === 'comp') (by[p.no.split('.')[0]] ||= []).push(p);
    return by;
  }, [rules]);
  const faq = useMemo(() => {
    const by = new Map([['General', []]]);
    for (const p of rules?.passages || []) if (p.kind === 'faq') {
      const m = p.text.match(/^(.+?):\s*Q:/);
      const k = m ? m[1].replace(/:$/, '') : 'General';
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(p);
    }
    return [...by].filter(([, v]) => v.length);
  }, [rules]);
  if (!rules) return html`<div class="spinner" />`;
  return html`<div class="official">
    <p class="small muted">The full official rules, word for word (English). Search above finds any rule; numbers like 9.20 work too.</p>
    ${Object.entries(OFFICIAL_CHAPTERS).map(([n, title]) => chapters[n] && html`<div class=${cx('step', open === n && 'open')}>
      <button class="step-head" aria-expanded=${open === n} onClick=${() => setOpen(open === n ? null : n)}><span class="step-n">${n}</span><span class="grow">${title}</span><${Icon} name="chev" size="16" /></button>
      ${open === n && html`<div class="step-body">${chapters[n].map(p => html`<${Passage} p=${p} />`)}</div>`}</div>`)}
    <h3>Official rulings (FAQ)</h3>
    ${faq.map(([k, list]) => html`<div class=${cx('step', faqOpen === k && 'open')}>
      <button class="step-head" aria-expanded=${faqOpen === k} onClick=${() => setFaqOpen(faqOpen === k ? null : k)}><span class="grow">${k}</span><span class="muted small">${list.length}</span><${Icon} name="chev" size="16" /></button>
      ${faqOpen === k && html`<div class="step-body">${list.map(p => html`<${Passage} p=${{ ...p, text: k === 'General' ? p.text : p.text.slice(p.text.indexOf('Q:')) }} />`)}</div>`}</div>`)}
    <p class="small muted">Source: Cyberpunk TCG Comprehensive Rules and Rules FAQ (cyberpunktcg.com)${rules.fetchedAt ? `, downloaded ${new Date(rules.fetchedAt).toLocaleDateString()}` : ''}.</p>
  </div>`;
}

function WordCard({ w, open, onToggle, onWord, onAsk, onRule, game }) {
  return html`<div class=${cx('word', open && 'open')} id=${'w-' + slug(w.t)}>
    <button class="word-head" aria-expanded=${open} onClick=${onToggle}><span class="word-t">${inl(w.t)}</span><${Icon} name="chev" size="16" /></button>
    <div class="word-s">${inl(w.s, onWord)}</div>
    ${open && html`<div class="word-more">
      ${game === 'mtg' && keyExample(w.t) && html`<div class="word-ex"><b>For example:</b> ${inl(keyExample(w.t))}</div>`}
      ${w.d && html`<${LearnText} text=${w.d} onWord=${onWord} />`}
      ${w.aka?.length > 0 && html`<p class="small muted">Also: ${w.aka.join(', ')}</p>`}
      <div class="row gap wrap">
        ${w.g === 'keys' && w.t !== 'Keyword' && html`<button class="btn small" onClick=${() => peek({ word: w.t, game })}>Cards with ${kwName(w.t)}</button>`}
        ${w.rule && game === 'cyberpunk' && html`<button class="btn small" onClick=${() => onRule(firstRule(w.rule))}>Official rule ${w.rule}</button>`}
        <button class="btn small" onClick=${() => onAsk(`What does “${w.t.replace(/[{}]/g, '')}” mean in ${game === 'mtg' ? 'Magic: The Gathering' : 'the Cyberpunk TCG'}? Explain simply with an example.`)}><${Icon} name="ask" size="14" /> Ask about this</button>
      </div></div>`}
  </div>`;
}

function RulesView() {
  const s = useStore();
  const game = useGame(s);
  const L = LEARN[game];
  const [init] = useState(() => { const x = pendingRules; pendingRules = null; return x || {}; });
  const [view, setView] = useState(init.view || (init.word ? 'words' : 'learn'));
  const [q, setQ] = useState(init.q || '');
  const [word, setWord] = useState(init.word ? findWord(game, init.word)?.t : null);
  const [step, setStep] = useState(null);
  const [group, setGroup] = useState('all');
  const [seed, setSeed] = useState(init.ask ? { q: init.ask, n: 1 } : null);
  const [rules, setRules] = useState(null);
  useEffect(() => { let on = true; if (game === 'cyberpunk') loadRules().then(r => on && setRules(r)); return () => { on = false; }; }, [game]);
  useEffect(() => { if (view === 'official' && !L.official) setView('learn'); }, [game]);
  const scrollTo = id => setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'center' }), 60);
  useEffect(() => { if (word) scrollTo('w-' + slug(word)); }, []);
  const onWord = t => {
    const w = findWord(game, t);
    if (!w) return;
    setQ(''); setGroup('all'); setView('words'); setWord(w.t); scrollTo('w-' + slug(w.t));
  };
  const onAsk = text => { setQ(''); setSeed({ q: text, n: Date.now() }); setView('ask'); window.scrollTo(0, 0); };
  const onRule = no => { setQ(no); window.scrollTo(0, 0); };
  const onStep = id => { setQ(''); setView('learn'); setStep(id); scrollTo('s-' + id); };
  const tabs = [['learn', 'How to play'], ['words', 'Words'], ...(L.official ? [['official', 'Official']] : []), ['ask', 'Ask']];
  const query = q.trim();
  const found = useMemo(() => searchLearn(game, query), [game, query]);
  const official = useMemo(() => {
    if (game !== 'cyberpunk' || query.length < 2 || !rules) return [];
    // a rule number ("9.20") lists that rule and its sub-rules in order
    if (/^\d+(\.\d+)*\.?$/.test(query)) { const n = query.replace(/\.$/, ''); return rules.passages.filter(p => p.kind === 'comp' && (p.no === n || p.no.startsWith(n + '.'))).slice(0, 20); }
    return searchRules(rules, query, { k: 8, kinds: ['comp', 'faq'] });
  }, [game, query, rules]);
  const words = useMemo(() => [...L.words].filter(w => group === 'all' || w.g === group)
    .sort((a, b) => a.t.replace(/[{}]/g, '').localeCompare(b.t.replace(/[{}]/g, ''))), [L, group]);

  return html`<div class="page rules-page">
    <${GameSwitch} value=${game} onChange=${setGame} />
    <h2>Rules</h2>
    <input class="input rules-search" type="search" placeholder=${game === 'mtg' ? 'Search: trample, the stack, mulligan…' : 'Search: lag, reveal, steal, 9.20…'} value=${q}
      onInput=${e => setQ(e.target.value)} aria-label="Search the rules" />
    <div class="tabs2">${tabs.map(([k, label]) => html`<button class=${cx(!query && view === k && 'on')} onClick=${() => { setQ(''); setView(k); }}>${label}</button>`)}</div>

    ${query ? html`<div class="search-res">
      ${found.words.length > 0 && html`<h3>Words</h3><div class="words">${found.words.slice(0, 12).map(w => html`<${WordCard} w=${w} game=${game} open=${word === w.t}
        onToggle=${() => setWord(word === w.t ? null : w.t)} onWord=${onWord} onAsk=${onAsk} onRule=${onRule} />`)}</div>`}
      ${found.steps.length > 0 && html`<h3>How to play</h3><div class="list">${found.steps.slice(0, 5).map(st => html`<button class="res-step" onClick=${() => onStep(st.id)}>
        <b>${st.title}</b><span class="small muted">${st.text.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (m, a, b) => b || a).replace(/[*{}]/g, '').replace(/\n/g, ' ').slice(0, 110)}…</span></button>`)}</div>`}
      ${official.length > 0 && html`<h3>Official rules</h3><div class="official">${official.map(p => html`<${Passage} p=${p} flat=${!/^\d/.test(query)} />`)}</div>`}
      ${!found.words.length && !found.steps.length && !official.length && html`<p class="muted">Nothing found for “${query}”. Try another word, or ask Claude.</p>`}
      <button class="btn primary ask-claude" onClick=${() => onAsk(query)}><${Icon} name="ask" size="16" /> Ask Claude: “${query.length > 40 ? query.slice(0, 40) + '…' : query}”</button>
    </div>`

    : view === 'learn' ? html`
      <div class="learn-quick"><h4>The game in 30 seconds</h4><${LearnText} text=${L.quick} onWord=${onWord} /></div>
      <div class="steps">${L.steps.map((st, i) => html`<div class=${cx('step', step === st.id && 'open')} id=${'s-' + st.id}>
        <button class="step-head" aria-expanded=${step === st.id} onClick=${() => setStep(step === st.id ? null : st.id)}><span class="step-n">${i + 1}</span><span class="grow">${st.title}</span><${Icon} name="chev" size="16" /></button>
        ${step === st.id && html`<div class="step-body"><${LearnText} text=${st.text} onWord=${onWord} />
          <div class="row gap wrap">
            ${st.rule && html`<button class="btn small" onClick=${() => onRule(firstRule(st.rule))}>Official rules ${st.rule}</button>`}
            <button class="btn small" onClick=${() => onAsk(`Explain “${st.title}” in ${game === 'mtg' ? 'Magic: The Gathering' : 'the Cyberpunk TCG'} with a short example.`)}><${Icon} name="ask" size="14" /> Ask about this</button>
          </div></div>`}</div>`)}</div>
      ${!L.official && html`<p class="small muted">Full official rules: <a class="link" href="https://magic.wizards.com/en/rules" target="_blank" rel="noopener">magic.wizards.com/en/rules</a></p>`}`

    : view === 'words' ? html`
      <div class="chips word-groups"><button class=${cx('chip', group === 'all' && 'on')} onClick=${() => setGroup('all')}>All ${L.words.length}</button>
        ${L.groups.map(([k, label]) => html`<button class=${cx('chip', group === k && 'on')} onClick=${() => setGroup(k)}>${label}</button>`)}</div>
      <div class="words">${words.map(w => html`<${WordCard} w=${w} game=${game} open=${word === w.t} onToggle=${() => setWord(word === w.t ? null : w.t)}
        onWord=${onWord} onAsk=${onAsk} onRule=${onRule} />`)}</div>`

    : view === 'official' ? html`<${OfficialRules} rules=${rules} onAsk=${onAsk} />`

    : html`<${AskView} embedded seed=${seed} />`}
  </div>`;
}

function AskView({ embedded = false, seed = null }) {
  const s = useStore();
  const game = useGame(s);
  const [attached, setAttached] = useState(() => (pendingAsk && pendingAsk.game === game ? pendingAsk.ids : []));
  const [thread, setThread] = useState([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const [pick, setPick] = useState(false);
  const [spent, setSpent] = useState(0);
  const [copied, setCopied] = useState(false);
  const [chatId, setChatId] = useState(null);   // the saved chat this conversation goes into
  const [opened, setOpened] = useState(null);   // date of a saved chat opened from the list
  const [model, setModel] = useState(aiModel);
  const chatsV = useChatsVersion();
  const dq = useDebounced(q, 350);
  const sims = useMemo(() => (aiKey() && dq.trim().length >= 8 ? similarChats(game, dq, attached, { exclude: chatId }) : []), [dq, game, attached, chatId, chatsV]);
  const recent = useMemo(() => listChats().filter(c => c.game === game), [game, chatsV]);
  const prevModel = [...thread].reverse().find(x => x.role === 'assistant')?.model;
  const first = useRef(true);
  const openChat = c => {
    if (!c) return;
    if (c.game !== game) { pendingChat = c.id; setGame(c.game); return; }   // the game effect below opens it after the switch
    setAttached((c.cards || []).filter(id => db.cardById.has(id))); setThread(c.thread || []); setSpent(c.cost || 0);
    setChatId(c.id); setOpened(c.upd || c.at); setErr(''); setQ('');
    window.scrollTo(0, 0);
  };
  const takePending = () => { const id = pendingChat; pendingChat = null; return id && listChats().find(c => c.id === id); };
  useEffect(() => { pendingAsk = null; if (pendingChat) openChat(takePending()); }, []);
  useEffect(() => { if (seed?.q) setQ(seed.q); }, [seed?.n]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const c = pendingChat && takePending();
    if (c && c.game === game) { openChat(c); return; }
    setAttached([]); setThread([]); setErr(''); setSpent(0); setChatId(null); setOpened(null);
  }, [game]);
  const hasKey = !!aiKey();
  const names = attached.map(id => db.cardById.get(id)).filter(Boolean);
  const ask = async () => {
    const question = q.trim();
    if (!question) return;
    if (!hasKey) {
      const prompt = await freePrompt({ game, attached, question });
      navigator.clipboard?.writeText(prompt).catch(() => {});
      setCopied(true);
      window.open('https://claude.ai/new?q=' + encodeURIComponent(prompt.slice(0, 6000)), '_blank', 'noopener');
      return;
    }
    run(thread, question, model);
  };
  const run = async (base, question, m, retry) => {
    const msgs = [...base, { role: 'user', content: question }];
    setThread(msgs); if (!retry) setQ(''); setBusy(true); setErr(''); setStatus('Thinking…');
    try {
      const r = await askRules({ game, attached, thread: msgs, onStatus: setStatus, model: m, prevModel: [...base].reverse().find(x => x.role === 'assistant')?.model });
      const done = [...msgs, { role: 'assistant', content: r.text, model: r.model, auto: r.auto || undefined }], id = chatId || newChatId(), total = spent + r.cost;
      setThread(done); setSpent(total); setChatId(id);
      saveChat({ id, game, cards: attached, thread: done, cost: total, from: 'ask' });
    } catch (e) { setErr(e.message); setThread(thread); if (!retry) setQ(question); }
    setBusy(false); setStatus('');
  };
  const retry = () => run(thread.slice(0, -2), thread[thread.length - 2].content, SONNET, true);
  const reset = () => { setThread([]); setAttached([]); setErr(''); setQ(''); setSpent(0); setChatId(null); setOpened(null); };
  return html`<div class=${cx(!embedded && 'page', 'ask-page')}>
    ${!embedded && html`<${GameSwitch} value=${game} onChange=${setGame} />`}
    ${!embedded && html`<h2>Ask about cards & rules</h2>`}
    ${!thread.length && !busy && recent.length > 0 && html`<div class="recent-chats">
      <div class="row"><span class="label grow">Your recent chats</span><button class="lk small" onClick=${() => { location.hash = '#chats'; }}>All ${recent.length} ›</button></div>
      ${recent.slice(0, 3).map(c => html`<button class="recent-row" onClick=${() => openChat(c)}><span class="grow recent-q">${chatTitle(c)}</span><span class="small muted">${chatDate(c.upd || c.at)}</span></button>`)}
    </div>`}
    ${chatId && html`<p class="small muted saved-bar">${opened ? `Saved chat from ${chatDate(opened)}` : 'Saved'} · <button class="lk" onClick=${() => { location.hash = '#chats'; }}>☰ Saved chats</button></p>`}
    <p class="small muted">Add the cards involved and ask what happens. Claude reads the exact text of every card${game === 'cyberpunk' ? ', the official rules and the official rulings' : ' (any Magic card ever printed) and its official rulings'}, then answers short and simple.</p>
    <div class="ask-cards">
      ${names.map(c => html`<span class="chip on ask-card">${fullName(c)}<button aria-label=${'Remove ' + fullName(c)} onClick=${() => setAttached(a => a.filter(x => x !== c.id))}><${Icon} name="x" size="12" /></button></span>`)}
      <button class="chip" onClick=${() => setPick(true)}><${Icon} name="plus" size="14" /> Add card</button>
    </div>
    ${pick && html`<${CardPicker} game=${game} onClose=${() => setPick(false)} onPick=${id => { setAttached(a => (a.includes(id) ? a : [...a, id])); setPick(false); }} />`}
    ${(thread.length > 0 || busy) && html`<${Thread} thread=${thread} busy=${busy} status=${status} game=${game} onRetry=${retry} />`}
    ${err && html`<p class="small bad-text">${err}</p>`}
    ${!thread.length && html`<div class="chips">${ASK_EXAMPLES[game].map(x => html`<button class=${cx('chip', q === x && 'on')} onClick=${() => setQ(x)}>${x}</button>`)}</div>`}
    <textarea class="input ask-q" placeholder=${thread.length ? 'Ask a follow-up…' : 'e.g. "I play Jackie, then Dex attacks — does Jackie trigger again?"'} value=${q} onInput=${e => setQ(e.target.value)} />
    <${AlreadyAsked} hits=${sims} onOpen=${openChat} />
    ${hasKey && html`<${ModelPick} value=${model} onChange=${v => { setModel(v); setAiModel(v); }} game=${game} question=${q} attached=${attached} prevModel=${prevModel} />`}
    <div class="row gap">
      <button class="btn primary grow" disabled=${busy || !q.trim()} onClick=${ask}>${busy ? 'Thinking…' : hasKey ? 'Ask' : 'Ask in the Claude app'}</button>
      ${(thread.length > 0 || attached.length > 0) && html`<button class="btn" onClick=${reset}>New question</button>`}
    </div>
    <p class="small muted">${hasKey
      ? `Answered here with your API key.${spent ? ` This conversation: ≈ ${money(spent)}.` : ''} Answers are saved in ☰ Saved chats.`
      : copied ? 'The question (with the cards and rules) is also copied — if Claude opens with an empty box, paste it.'
      : 'Without an API key this opens the Claude app with your question, the cards and the relevant rules (free). For answers right here, add a key in Settings.'}</p>
  </div>`;
}

function AiSettings() {
  const [key, setKey] = useState(aiKey());
  const [model, setModel] = useState(aiModel());
  const [test, setTest] = useState('');
  const save = v => { setKey(v); setAiKey(v); setTest(''); };
  const check = async () => {
    setTest('Testing…');
    try { await askClaude('Game: test', [{ role: 'user', content: 'Reply with just: OK' }]); setTest('✓ Works'); }
    catch (e) { setTest(e.message); }
  };
  return html`<section><h4>Claude answers in the app (optional)</h4>
    <p class="small muted">Paste a Claude API key from console.anthropic.com (API keys → Create key) to get answers to card and rules questions right inside the app — on a card's page and in the Ask tab. It's paid per use from your Console credit: about 1–5¢ a question with Sonnet, a fraction of a cent with Haiku. The key stays on this device only. Without a key, "Ask" opens the Claude app instead (free).</p>
    <input class="input" type="password" autocomplete="off" placeholder="sk-ant-…" value=${key} onChange=${e => save(e.target.value)} />
    <label class="field">Model <span class="muted small">(also switchable next to every Ask button)</span> <select class="select" value=${model} onChange=${e => { setModel(e.target.value); setAiModel(e.target.value); }}>${AI_MODELS.map(([v, l]) => html`<option value=${v}>${l}</option>`)}</select></label>
    <div class="row gap">${key && html`<button class="btn" onClick=${check}>Test key</button><button class="btn" onClick=${() => save('')}>Remove key</button>`}<span class="small muted">${test}</span></div>
    ${aiSpent() > 0 && html`<p class="small muted">Spent on answers on this phone so far: ≈ ${money(aiSpent())} (estimated from Claude's token counts; the Console shows the exact amount).</p>`}
  </section>`;
}

// ---------------------------------------------------------------- Look (css/themes.css)
function ThemePicker({ game, value, onPick }) {
  return THEMES[game].map(g => html`<div class="look-group"><div class="label">${g.group}</div><div class="theme-grid">
    ${g.items.map(t => html`<button class=${cx('theme-opt', value === t.id && 'on')} data-theme=${t.id} data-style=${t.style} aria-pressed=${value === t.id} onClick=${() => onPick(t.id)}>
      <span class="sw" aria-hidden="true"><span class="sw-zone" /><span class="sw-plate">${game === 'mtg' ? 'Mana' : 'Gigs'}</span><span class="sw-row" /><span class="sw-btn" /></span>
      <span class="theme-txt"><span class="theme-name">${t.name}</span>${t.note && html`<span class="theme-note">${t.note}</span>`}</span></button>`)}
  </div></div>`);
}

function ThemeSettings() {
  const s = useStore();
  const theme = { ...DEFAULT_THEME, ...(s.settings.theme || {}) };
  const pick = (g, id) => store.set({ theme: { ...theme, [g]: id } });
  return html`<section><h4>Look</h4>
    <p class="small muted">Each look copies a playmat’s style. Cyberpunk and Magic have their own look, and it changes when you switch games.</p>
    <${ThemePicker} game="cyberpunk" value=${themeFor('cyberpunk', s.settings).id} onPick=${id => pick('cyberpunk', id)} />
    ${hasGame('mtg') && html`<${ThemePicker} game="mtg" value=${themeFor('mtg', s.settings).id} onPick=${id => pick('mtg', id)} />`}
  </section>`;
}

function SettingsView({ installEvt }) {
  const s = useStore();
  const sy = useSync();
  const st = s.settings;
  const fileRef = useRef(null);
  const [reset, setReset] = useState(false);
  const fpSets = useMemo(() => (db.games.cyberpunk?.setOrder || []).filter(k => db.printings.some(p => p.set === k)), []);
  const exportFile = () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `deckscan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const importFile = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const n = store.importJSON(await f.text()); toast(`Imported ${n} cards`); }
    catch (err) { toast('Import failed: ' + err.message); }
    e.target.value = '';
  };
  return html`<div class="page settings">
    <h2>Settings</h2>
    ${installEvt && html`<button class="btn primary" onClick=${() => installEvt.prompt()}>Install app on this device</button>`}

    <${ThemeSettings} />

    <section><h4>Sync (phone ↔ PC)</h4>
      ${sy.status === 'off' ? html`<p class="muted small">Sync isn’t set up yet. Cards are saved on this device.</p>`
        : sy.user ? html`<p>Signed in as <b>${sy.user.email}</b></p>
          <p class="small ${sy.status === 'error' ? 'err' : 'muted'}">${{ syncing: 'Syncing…', synced: 'Synced ✓', error: 'Sync problem: ' + sy.error }[sy.status] || sy.status}</p>
          <button class="btn" onClick=${signOutUser}>Sign out</button>`
        : html`<p class="muted small">Sign in with the same Google account on your phone and your PC to share one collection.</p>
          <${GoogleSignIn} busy=${sy.signingIn} />${sy.error && html`<p class="err small">${sy.error}</p>`}`}
    </section>

    <section><h4>Scanner</h4>
      <label class="field">Cyberpunk: when Beta and Retail look the same, pick
        <select class="select" value=${st.preferSet} onChange=${e => store.set({ preferSet: e.target.value })}>${fpSets.map(k => html`<option value=${k}>${setName(k)}</option>`)}</select></label>
      <label class="field">Sensitivity <span class="muted small">(raise it if cards aren’t picked up, lower it if wrong cards are added)</span>
        <input type="range" min="0" max="3" step="0.5" value=${st.sensitivity} onInput=${e => store.set({ sensitivity: +e.target.value })} /></label>
      <label class="switch"><input type="checkbox" checked=${st.sound} onChange=${e => store.set({ sound: e.target.checked })} /> Beep on scan</label>
      <label class="switch"><input type="checkbox" checked=${st.vibrate} onChange=${e => store.set({ vibrate: e.target.checked })} /> Vibrate on scan</label>
      <label class="switch"><input type="checkbox" checked=${st.images} onChange=${e => store.set({ images: e.target.checked })} /> Show card pictures</label>
      <label class="switch"><input type="checkbox" checked=${st.debug} onChange=${e => store.set({ debug: e.target.checked })} /> Show match scores while scanning</label>
    </section>

    <${AiSettings} />
    <section><h4>Prices</h4>
      <p class="small muted">Cardmarket “price trend” in euros, from Cardmarket’s daily price guides (Cyberpunk updated ${pricesDate('cyberpunk')}${hasGame('mtg') ? `, Magic updated ${pricesDate('mtg')}` : ''}). Foil-only versions (Epic, Iconic, Secret, Nova) use the foil trend; versions too new to have a trend use the lowest listing. When the trend is below the cheapest copy for sale (it lags on rare promos), the cheapest copy for sale counts instead (or the 30-day average sale price if lower). A few promo versions aren’t sold on Cardmarket yet and show “–”. Magic cards are matched to Cardmarket by Scryfall’s product ids.</p>
    </section>

    <section><h4>Backup</h4>
      <div class="row gap wrap">
        <button class="btn" onClick=${exportFile}>Export backup</button>
        <button class="btn" onClick=${() => fileRef.current.click()}>Import backup</button>
        <input ref=${fileRef} type="file" accept="application/json,.json" hidden onChange=${importFile} />
        <button class="btn danger" onClick=${() => setReset(true)}>Clear collection</button>
      </div>
    </section>

    <section class="small muted"><h4>About</h4>
      <p>Unofficial fan tool for personal use. Cyberpunk card data and pictures come from the official Cyberpunk TCG card database; Magic card data and pictures from Scryfall. Prices come from Cardmarket’s public price guides. Not affiliated with WeirdCo, CD PROJEKT RED, Wizards of the Coast, Scryfall or Cardmarket. Magic: The Gathering is © Wizards of the Coast.</p>
    </section>
    ${reset && html`<${Confirm} text="Remove every card from your collection? Decks are kept. This can't be undone (export a backup first)." yes="Clear collection" onYes=${() => { store.resetCollection(); toast('Collection cleared'); }} onClose=${() => setReset(false)} />`}
  </div>`;
}

// ---------------------------------------------------------------- shell
const TABS = [['scan', 'Scan'], ['game', 'Game'], ['online', 'Play online'], ['library', 'Library'], ['prices', 'Prices'], ['packs', 'Opened & bought'], ['news', 'News'], ['rules', 'Rules'], ['chats', 'Saved chats'], ['decks', 'Decks'], ['settings', 'Settings']];
const TAB_NAME = Object.fromEntries(TABS);
// The side menu (☰, like the chat list in the Claude app): sections in groups.
const MENU = [['Collection', ['scan', 'packs', 'library', 'prices']], ['Play', ['decks', 'game', 'online', 'rules', 'chats']], ['More', ['news', 'settings']]];
const WIDE = '(min-width: 1024px)';   // wide screens keep the menu open at the side
// While the physical Game board is up (html.g-board), even a wide screen acts like a phone: the board gets the whole
// screen (a tablet lies between two players) and ≡ → App menu slides the menu in (23 Dec 2026, tablets).
const isWide = () => matchMedia(WIDE).matches && !document.documentElement.classList.contains('g-board');
function useWide() {
  const [w, setW] = useState(isWide);
  useEffect(() => {
    const m = matchMedia(WIDE), h = () => setW(isWide()); m.addEventListener('change', h);
    const mo = new MutationObserver(h); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => { m.removeEventListener('change', h); mo.disconnect(); };
  }, []);
  return w;
}
/** Anything open on top of the screen (card page, picture, game picker…) — then an edge swipe doesn't open the menu. */
const overlayOpen = () => !!document.querySelector('.sheet-bg, .lightbox, .g-menu, .g-pick, .g-win');

function SideMenu({ open, tab, wide, unread, gameOn, nChats, nInv, onPick, onClose }) {
  const ref = useRef(null);
  useEffect(() => { if (open && !wide) ref.current?.querySelector('.drawer-item.on, .drawer-item')?.focus({ preventScroll: true }); }, [open]);
  return html`<div class=${cx('drawer-scrim', open && 'on')} onClick=${onClose} aria-hidden="true"></div>
    <nav ref=${ref} class=${cx('drawer', open && 'on')} aria-label="Sections" onKeyDown=${e => e.key === 'Escape' && onClose()}>
      <div class="drawer-head"><span class="drawer-logo">Deckscan</span>
        <button class="icon-btn drawer-x" aria-label="Close menu" onClick=${onClose}><${Icon} name="x" /></button></div>
      <div class="drawer-acts">
        <button class="drawer-act" onClick=${() => { pendingPackOpen = true; onPick('scan'); setTimeout(() => dispatchEvent(new Event('deckscan:open-pack')), 0); }}>📦 Open a pack, box or deck</button>
        <button class="drawer-act" onClick=${() => { pendingBought = true; onPick('packs'); setTimeout(() => dispatchEvent(new Event('deckscan:bought')), 0); }}>🛒 Add cards I bought</button>
      </div>
      <div class="drawer-list">${MENU.map(([group, keys]) => html`<div class="drawer-group">
        <div class="drawer-label">${group}</div>
        ${keys.map(k => html`<button class=${cx('drawer-item', tab === k && 'on')} aria-current=${tab === k ? 'page' : null} onClick=${() => onPick(k)}>
          <${Icon} name=${k} size="20" /><span class="grow">${TAB_NAME[k]}</span>
          ${k === 'news' && unread && html`<span class="drawer-badge">New</span>`}
          ${k === 'game' && gameOn && html`<span class="drawer-badge ok">In progress</span>`}
          ${k === 'chats' && nChats > 0 && html`<span class="drawer-badge dim">${nChats}</span>`}
          ${k === 'online' && nInv > 0 && html`<span class="drawer-badge">Invite</span>`}
        </button>`)}
      </div>`)}</div>
    </nav>`;
}
/** Tab for the address bar's #hash; the old #ask opens Rules → Ask. */
function hashTab() {
  const play = parsePlay(location.hash);
  if (play) { try { sessionStorage.setItem('deckscan.playLink', play); } catch {} dispatchEvent(new Event('deckscan:play')); return 'online'; }
  const inv = parseInvite(location.hash);
  if (inv) {
    pendingJoinSet(inv);
    history.replaceState(null, '', '#library');   // the invite stays in local storage (also across the Google sign-in)
    dispatchEvent(new Event('deckscan:join'));
    return 'library';
  }
  if (location.hash.startsWith('#deck=')) {
    pendingDeckLink = location.hash;
    history.replaceState(null, '', '#decks');   // don't keep the long link in the address bar
    dispatchEvent(new Event('deckscan:deck-link'));
    return 'decks';
  }
  const t = location.hash.slice(1);
  if (t === 'ask') { pendingRules = { ...(pendingRules || {}), view: 'ask' }; return 'rules'; }
  return TABS.some(x => x[0] === t) ? t : null;
}

// the app may turn on tablets; phones stay upright outside a game (an online game turns the screen itself)
if (!/^#(online|play)/.test(location.hash)) homeOrientation();
function App() {
  const s = useStore();
  const game = useGame(s);
  useEffect(() => { applyTheme(themeFor(game, s.settings)); }, [game, s.settings.theme]);
  const [ready, setReady] = useState(false);
  const [fail, setFail] = useState('');
  const [tab, setTab] = useState(() => hashTab() || 'scan');
  // { card } or { word, game } opened from a link anywhere; a stack, so closing a card goes back to the list it came from
  const [peeks, setPeeks] = useState([]);
  // a card or word opened from a turned sheet (a deck opened for the top player in a game) is turned too
  useEffect(() => { const h = e => setPeeks(st => [...st.slice(-8), { flip: st[st.length - 1]?.flip || false, ...e.detail }]); addEventListener('deckscan:peek', h); return () => removeEventListener('deckscan:peek', h); }, []);
  useEffect(() => setPeeks([]), [tab]);
  const peekTo = peeks[peeks.length - 1];
  const closePeek = () => setPeeks(st => st.slice(0, -1));
  const [visit, setVisit] = useState(0);   // remounts a tab opened again from another screen (e.g. a word on a card page)
  const [msg, setMsg] = useState(null);
  const [installEvt, setInstallEvt] = useState(null);
  const [news, setNews] = useState(undefined);   // official news (News tab); undefined = loading, null = unavailable
  const sy = useSync();
  const [invite, setInvite] = useState(() => pendingJoinGet());
  const [joinedInfo, setJoinedInfo] = useState(false);
  useEffect(() => {
    const j = () => setInvite(pendingJoinGet());
    addEventListener('deckscan:join', j);
    const off = sync.on(() => { if (sync.notice) { const m = sync.notice; sync.notice = null; toast(m, { ms: 7000 }); } });
    return () => { removeEventListener('deckscan:join', j); off(); };
  }, []);

  useEffect(() => {
    loadData().then(() => { setReady(true); loadNews().then(setNews); }).catch(e => setFail(e.message));
    initSync();
    const h = () => { const t = hashTab(); if (t) { setTab(t); setVisit(v => v + 1); } };
    addEventListener('hashchange', h);
    const bip = e => { e.preventDefault(); setInstallEvt(e); };
    addEventListener('beforeinstallprompt', bip);
    let timer;
    toastFn = (m, o = {}) => { setMsg(m); clearTimeout(timer); timer = setTimeout(() => setMsg(null), o.ms || 2600); };
    return () => { removeEventListener('hashchange', h); removeEventListener('beforeinstallprompt', bip); };
  }, []);
  const go = t => { setTab(t); history.replaceState(null, '', '#' + t); };
  // "Exit" on a finished game goes back to the section you came from
  const lastTab = useRef('scan');
  useEffect(() => { if (tab !== 'game') lastTab.current = tab; }, [tab]);
  useEffect(() => { const h = () => go(lastTab.current || 'scan'); addEventListener('deckscan:leave-game', h); return () => removeEventListener('deckscan:leave-game', h); }, []);
  const unread = !!(news?.items?.[0]?.date && news.items[0].date > (s.settings.newsSeen || '') && tab !== 'news');
  const gameOn = tab !== 'game' && (game === 'mtg' ? lifeInProgress() : gameInProgress());
  const [nChats, setNChats] = useState(() => listChats().length);
  useEffect(() => onChats(() => setNChats(listChats().length)), []);
  // Online-game invites: a badge on Play online and a toast when a new one arrives
  const [nInv, setNInv] = useState(0);
  useEffect(() => {
    watchInvites(); const offSync = sync.on(watchInvites);
    let seen = null;
    const offInv = invites.on(l => {
      setNInv(l.length);
      if (seen) { const fresh = l.find(x => !seen.has(x.id)); if (fresh) toast(`📨 ${fresh.name || 'A friend'} invites you to play online — open Play online`, { ms: 6000 }); }
      seen = new Set(l.map(x => x.id));
    });
    return () => { offSync(); offInv(); };
  }, []);

  // ☰ side menu. On a phone, opening it adds a history step, so the phone's Back button closes it.
  const wide = useWide();
  const [drawer, setDrawer] = useState(false);
  const nav = useRef({});
  nav.current.open = () => {
    if (wide || nav.current.isOpen) return;
    try { history.pushState({ deckscanMenu: 1 }, ''); nav.current.pushed = true; } catch { nav.current.pushed = false; }
    setDrawer(true);
  };
  nav.current.close = then => {
    setDrawer(false);
    if (!nav.current.pushed) { then?.(); return; }
    nav.current.pushed = false;
    nav.current.after = then || null;
    history.back();
    setTimeout(() => { const f = nav.current.after; nav.current.after = null; f?.(); }, 500);   // in case Back never reports back
  };
  nav.current.isOpen = drawer && !wide;
  useEffect(() => {
    const pop = () => {
      if (nav.current.pushed) { nav.current.pushed = false; setDrawer(false); }   // the phone's Back button
      const f = nav.current.after; nav.current.after = null; f?.();
    };
    const openEvt = () => nav.current.open();
    // swipe right from the left edge opens it; swipe left closes it (like the Claude app)
    let sx = null, sy = 0, mode = '';
    const ts = e => {
      sx = null;
      if (e.touches.length !== 1 || isWide()) return;
      const t = e.touches[0];
      if (nav.current.isOpen) mode = 'close';
      else if (t.clientX <= 24 && !overlayOpen()) mode = 'open';
      else return;
      sx = t.clientX; sy = t.clientY;
    };
    const tm = e => {
      if (sx == null) return;
      const t = e.touches[0], dx = t.clientX - sx, dy = Math.abs(t.clientY - sy);
      if (dy > 40 && dy > Math.abs(dx)) { sx = null; return; }
      if (mode === 'open' && dx > 48) { sx = null; nav.current.open(); }
      else if (mode === 'close' && dx < -48) { sx = null; nav.current.close(); }
    };
    addEventListener('popstate', pop);
    addEventListener('deckscan:menu', openEvt);
    addEventListener('touchstart', ts, { passive: true });
    addEventListener('touchmove', tm, { passive: true });
    return () => { removeEventListener('popstate', pop); removeEventListener('deckscan:menu', openEvt); removeEventListener('touchstart', ts); removeEventListener('touchmove', tm); };
  }, []);
  useEffect(() => { if (wide && drawer) nav.current.close(); }, [wide]);
  const pick = k => (nav.current.isOpen ? nav.current.close(() => k !== tab && go(k)) : k !== tab && go(k));

  if (fail) return html`<div class="page"><h2>Couldn’t load card data</h2><p class="err">${fail}</p><button class="btn" onClick=${() => location.reload()}>Retry</button></div>`;
  if (!ready) return html`<div class="boot"><div class="spinner"></div><p>Loading cards & prices…</p></div>`;
  return html`<div class=${cx('app', wide && 'wide')}>
    <header class="topbar">
      <button class="menu-btn" aria-label="Open menu" aria-expanded=${drawer && !wide} onClick=${() => nav.current.open()}>
        <span class="tab-ic"><${Icon} name="menu" />${(unread || gameOn || (nInv > 0 && tab !== 'online')) && html`<i class=${cx('tab-dot', !unread && !nInv && 'game')} aria-label=${unread ? 'new news' : nInv ? 'game invite' : 'game in progress'}></i>`}</span></button>
      <div class="topbar-title"><${Icon} name=${tab} size="18" /><span>${TAB_NAME[tab]}</span></div>
    </header>
    <${SideMenu} open=${drawer && !wide} tab=${tab} wide=${wide} unread=${unread} gameOn=${gameOn} nChats=${nChats} nInv=${nInv} onPick=${pick} onClose=${() => nav.current.close()} />
    <main class=${'tab-' + tab}>
      ${sy.joined && tab !== 'game' && html`<button class="joined-bar" onClick=${() => setJoinedInfo(true)}><${Icon} name="share" size="14" /><span class="grow">Shared library: <b>${sy.joined.name ? sy.joined.name + '’s' : 'host’s'}</b> cards & decks</span><span class="small">Info</span></button>`}
      ${tab === 'scan' && html`<${ScanView} />`}
      ${tab === 'game' && (game === 'mtg' ? html`<${LifeView} />` : html`<${GameView} />`)}
      ${tab === 'online' && html`<${OnlineView} />`}
      ${tab === 'library' && html`<${LibraryView} />`}
      ${tab === 'prices' && html`<${PricesView} />`}
      ${tab === 'news' && html`<${NewsView} news=${news} onSeen=${d => store.set({ newsSeen: d })} />`}
      ${tab === 'rules' && html`<${RulesView} key=${visit} />`}
      ${tab === 'chats' && html`<${ChatsView} />`}
      ${tab === 'packs' && html`<${PacksView} />`}
      ${tab === 'decks' && html`<${DecksView} />`}
      ${tab === 'settings' && html`<${SettingsView} installEvt=${installEvt} />`}
    </main>
    ${msg && html`<div class="toast" role="status">${msg}</div>`}
    ${invite && html`<${JoinSheet} invite=${invite} onClose=${() => setInvite(null)} />`}
    ${joinedInfo && html`<${ShareLibrarySheet} onClose=${() => setJoinedInfo(false)} />`}
    <div class=${cx('peeks', peekTo?.flip && 'flipped')}>
    ${peekTo?.card && html`<${CardSheet} key=${peeks.length + peekTo.card} cardId=${peekTo.card} onClose=${closePeek} />`}
    ${peekTo?.word && html`<${WordSheet} key=${peeks.length + peekTo.word} game=${peekTo.game} term=${peekTo.word} onClose=${closePeek} />`}
    ${peekTo?.lookup && html`<${LookupSheet} key=${peeks.length + 'lookup'} game=${peekTo.game || game}
      onFlip=${() => setPeeks(st => st.map((x, i) => (i === st.length - 1 ? { ...x, flip: !x.flip } : x)))} onClose=${closePeek} />`}
    ${peekTo?.deck && html`<${DeckPeek} key=${peeks.length + peekTo.deck} deckId=${peekTo.deck} player=${peekTo.player} flip=${peekTo.flip}
      onFlip=${() => setPeeks(st => st.map((x, i) => (i === st.length - 1 ? { ...x, flip: !x.flip } : x)))} onClose=${closePeek} />`}
    </div>
  </div>`;
}

applyTheme(themeFor(store.state.settings.game === 'mtg' ? 'mtg' : 'cyberpunk', store.state.settings));
render(html`<${App} />`, document.getElementById('app'));
// For Claude working in the user's browser: read the collection and save decks through the app itself.
window.deckscan = {
  exportText: (game = 'cyberpunk') => exportText(game, store.state.coll, store.state.decks),
  importDeck(text, game = 'cyberpunk', name = '') {
    const p = parseDeck(text, game), count = Object.values(p.main).reduce((a, n) => a + n, 0);
    const d = { id: uid(), game, name: name || p.name || 'Imported deck', legends: p.legends, main: p.main, created: Date.now(),
      ...(game === 'mtg' ? { format: p.commander || count === 100 ? 'commander' : count >= 60 ? 'constructed' : 'limited', commander: p.commander } : {}),
      ...(p.guide ? { guide: p.guide } : {}) };
    store.saveDeck(d);
    return { id: d.id, cards: count, legends: p.legends.length, unknown: p.unknown, guide: !!p.guide };
  },
  /** Saves a how-to-play guide on a deck (by id or exact name). text = "Quick guide: … Full guide: …". */
  setDeckGuide(deckIdOrName, text) {
    const d = store.state.decks[deckIdOrName] || Object.values(store.state.decks).find(x => x.name === deckIdOrName);
    if (!d) return { ok: false, error: 'No deck with that id or name' };
    const g = splitGuide(text);
    store.saveDeck({ ...d, guide: g.quick || g.full ? { ...g, updated: Date.now() } : null });
    return { ok: true, id: d.id, quick: g.quick.length, full: g.full.length };
  },
  getDeckGuide(deckIdOrName) {
    const d = store.state.decks[deckIdOrName] || Object.values(store.state.decks).find(x => x.name === deckIdOrName);
    return d ? { id: d.id, name: d.name, text: guideToText(d.guide) } : null;
  },
};

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  // When a new version of the app takes over, reload once so every file is from the same version.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
}
