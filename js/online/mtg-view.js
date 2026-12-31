// The board of the online Magic game (Commander, two players): full automatic rules by mtg-engine.js.
// Look: painted backgrounds, cards lying on them, no panels. Shared parts (replaying the log, invites, menu icons,
// turning the screen) come from view.js.
import { html, useState, useEffect, useRef, useMemo } from '../../vendor/ui.mjs';
import { store } from '../store.js';
import { db, loadTexts, loadExplain } from '../data.js';
import { sync } from '../sync.js';
import { prefsChanged } from '../usersync.js';
import { MTG_V, MtgGame, checkMtgAnswer, DOWN } from './mtg-engine.js';
import { SCRIPTS } from './mtg-cards-cats.js';
import { MTG_DECKS } from './mtg-decks.js';
import { botAnswer } from './mtg-bot.js';
import { twoSided, sameCard, isBack, turnCard, useSides, backFace, deckArt } from '../sides.js';
import { GoodToKnow } from '../qa-view.js';
import { sfx, buzz, soundOn, setSound, say, voiceOn, setVoice, musicOn, setMusic, startMusic, stopMusic, burst, ring, confetti, shake } from './sfx.js';
import { useGame, useBoardBox, OI, cx, ls, rid, coarse, turnScreen, followOn, setFollow, toggleFull, fullOn, leaveSideways, remember, recordResult, deleteGame, playLink, Rematch, sideOn, goSideways, refreshGame, gameFacts, backable, BackSheet, dropResult, standing } from './view.js';

/** In the game's document: 100 + the engine's version, so an app from before Magic says "close and reopen to update". */
export const MTG_DOC_V = 100 + MTG_V;
export const isMtgDoc = d => d?.game === 'mtg';
/** Games started with an earlier rules version go on with that version (the engine still has it). */
export const mtgDocOk = d => d.v > 100 && d.v <= MTG_DOC_V;
const lib = () => ({ cards: db.cardById, scripts: SCRIPTS });
export const makeMtg = doc => new MtgGame({ v: doc.v - 100, seed: doc.seed, players: doc.decks.map((d, i) => ({ name: doc.names[i], commander: d.commander, main: d.main })) }, lib());

// ───────────────────────── backgrounds and card backs ─────────────────────────
const BGS = [['split', 'Swamp and plains'], ['swamp', 'Swamp'], ['coast', 'Coast'], ['table', 'Wizard table'], ['necron', 'Necron'], ['tyranid', 'Tyranid'], ['chaos', 'Chaos'], ['imperium', 'Imperium'], ['cats', 'Sleepy cats'], ['own', 'Own picture']];
const BACKS = [['necron', 'Necron'], ['tyranid', 'Tyranid'], ['chaos', 'Chaos'], ['imperium', 'Imperium'], ['cats', 'Sleepy cat'], ['swamp', 'Swamp'], ['coast', 'Coast'], ['table', 'Spell book']];
/** The first backs were plain patterns; games and settings may still hold their names. */
const OLD_BACK = { leather: 'table', moss: 'swamp', sea: 'coast', ember: 'chaos', bone: 'imperium', night: 'necron' };
const backId = k => OLD_BACK[k] || (BACKS.some(b => b[0] === k) ? k : 'table');
// what drifts over the table: sparks, spores, embers, dust, fireflies (looks and direction per background in css/magic.css)
const MOTES = Array.from({ length: 16 }, (_, i) => { const r = k => ((Math.sin((i + 1) * 12.9898 * k) * 43758.5453) % 1 + 1) % 1; return { left: r(1) * 100 + '%', top: r(2) * 100 + '%', '--s': (.5 + r(3) * 1.1).toFixed(2), '--x': Math.round((r(4) - .5) * 140) + 'px', '--d': (9 + r(5) * 13).toFixed(1) + 's', animationDelay: (-r(6) * 20).toFixed(1) + 's' }; });
const myBg = () => ls.get().mtgBg || 'split';
export const myMtgBack = () => backId(ls.get().mtgBack);
const setPref = (k, v) => { const s = ls.get(); s[k] = v; ls.set(s); prefsChanged(); };
/** Your own background stays on this device (IndexedDB, so it can't fill up the space the collection is saved in). */
const idb = (mode, fn) => new Promise((res, rej) => {
  const r = indexedDB.open('deckscan-table', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('pic');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => { const t = r.result.transaction('pic', mode), q = fn(t.objectStore('pic')); t.oncomplete = () => { res(q?.result); r.result.close(); }; t.onerror = () => rej(t.error); };
});
let ownUrl = null;
async function loadOwn() { if (ownUrl) return ownUrl; try { const b = await idb('readonly', s => s.get('bg')); if (b) ownUrl = URL.createObjectURL(b); } catch {} return ownUrl; }
async function saveOwn(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.84));
  await idb('readwrite', s => s.put(b, 'bg')); if (ownUrl) URL.revokeObjectURL(ownUrl); ownUrl = URL.createObjectURL(b); return ownUrl;
}
function BgPick({ bg, onPick }) {
  const [own, setOwn] = useState(ownUrl);
  useEffect(() => { loadOwn().then(setOwn); }, []);
  const file = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setOwn(await saveOwn(f)); onPick('own', true); } catch (err) { alert('Could not use that picture: ' + err.message); } };
  return html`<div class="mg-bgs">${BGS.map(([k, l]) => (k === 'own'
    ? html`<div class=${cx('mg-bgp', bg === 'own' && 'on')}>${own ? html`<button onClick=${() => onPick('own')} style=${{ backgroundImage: `url(${own})` }}><span>${l}</span></button>` : ''}<label class=${cx('mg-bgadd', own && 'sm')}>${own ? 'Change' : 'Choose own picture'}<input type="file" accept="image/*" hidden onChange=${file} /></label></div>`
    : html`<div class=${cx('mg-bgp', bg === k && 'on')}><button data-mbg=${k} onClick=${() => onPick(k)}><span>${l}</span></button></div>`))}</div>`;
}
export function MtgLook({ onChange }) {
  const [open, setOpen] = useState(false);
  const set = (k, v) => { setPref(k, v); onChange?.(); };
  return html`<div class="ol-record"><div class="row"><h4 class="grow">Look</h4><button class="btn small" onClick=${() => setOpen(!open)}>${open ? 'Done' : 'Change'}</button></div>
    <div class="small muted">Background: ${BGS.find(b => b[0] === myBg())?.[1]} · Card back: ${BACKS.find(b => b[0] === myMtgBack())?.[1]}</div>
    ${open && html`<div class="small" style="margin-top:8px">Background (only you see it)</div><${BgPick} bg=${myBg()} onPick=${k => { set('mtgBg', k); const b = k === 'split' ? 'swamp' : k; if (BACKS.some(x => x[0] === b)) set('mtgBack', b); }} />
      <div class="small" style="margin-top:8px">Card back (she sees it too)</div>
      <div class="mg-backs">${BACKS.map(([k, l]) => html`<button class=${cx('mg-backpick', myMtgBack() === k && 'on')} onClick=${() => set('mtgBack', k)}><i class="mg-back" data-b=${k}></i><span class="small">${l}</span></button>`)}</div>`}</div>`;
}

// ───────────────────────── decks ─────────────────────────
export const mtgDeckData = d => ({ name: d.name, commander: d.commander, main: { ...d.main } });
const nCards = d => Object.values(d.main).reduce((a, b) => a + b, 0);
const sameList = (a, b) => { const ka = Object.keys(a.main); return ka.length === Object.keys(b.main).length && ka.every(k => a.main[k] === b.main[k]); };
/** A deck is playable online when every card in it has its rules written (mtg-cards.js). */
const isBasic = c => /^Basic /.test(c?.tl || '');
function missing(d) { return Object.keys(d.main).filter(id => { const c = db.cardById.get(id); return !c || (!SCRIPTS[c.n] && !isBasic(c)); }); }
export function mtgDecks() {
  const ready = MTG_DECKS.filter(d => d.main && Object.keys(d.main).every(id => db.cardById.has(id))).map(d => ({ d, ok: true, note: d.note }));
  const own = Object.values(store.state.decks).filter(d => d.game === 'mtg' && !MTG_DECKS.some(x => sameList(x, d))).map(d => {
    const n = nCards(d), miss = missing(d), ok = d.commander && n === 100 && !miss.length;
    return { d, ok, note: ok ? 'your deck' : !d.commander || n !== 100 ? 'needs a commander and 100 cards' : `${miss.length} card${miss.length > 1 ? 's' : ''} can't be played online yet` };
  });
  return [...ready, ...own.sort((a, b) => b.ok - a.ok)];
}
export function MtgDeckPick({ title, onPick, onClose }) {
  const list = mtgDecks(), last = ls.get().lastMtgDeck;
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="sheet ol-sheet">
    <div class="sheet-head"><b class="grow">${title}</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>
    ${!list.length && html`<p class="muted">The Magic card data isn't loaded yet. Close and reopen the app with internet on.</p>`}
    ${list.map(({ d, ok, note }) => html`<button class=${cx('ol-deck mg-deck', !ok && 'bad')} disabled=${!ok} onClick=${() => { const s = ls.get(); s.lastMtgDeck = d.name; ls.set(s); onPick(d); }}>
      <span class="mg-deckpic"><${MPic} id=${d.commander} art=${d} /></span><span class="grow left"><b>${d.name}${d.name === last ? html` <span class="small ol-last">· last used</span>` : ''}</b><span class="small muted">${db.cardById.get(d.commander)?.n || ''}</span><span class="small muted">${note}</span></span></button>`)}
  </div></div>`;
}

// ───────────────────────── small pieces ─────────────────────────
const pidOf = new Map();
/** The printing to show: the one from the precons' own sets, else the first. */
function mtgPid(id) {
  if (!pidOf.has(id)) { const L = db.prByCard.get(id) || []; pidOf.set(id, ['40k', 'msc', 'soc', 'msh', 'sos'].map(s => L.find(p => p.set === s && !p.v)).find(Boolean) || L[0] || null); }
  return pidOf.get(id);
}
/** In a game with a built-in deck that lists its exact cards, those pictures are shown (per player). */
let gameArt = [];
const setGameArt = doc => { gameArt = doc.decks.map(d => deckArt(MTG_DECKS.find(x => x.art && x.commander === d.commander && sameList(x, d)))); };
const printOf = (id, w) => db.prById.get((w && gameArt[w.owner]?.[id]) || '') || mtgPid(id);
/** The printing of a card in the game, if it can be turned over. */
const turnable = o => { if (!o || o.tok || (o.copyTok && !o.copyTok.back)) return null; const p = printOf(o.copy || o.id, o); return p && twoSided(p.id) && store.state.settings.images !== false ? p : null; };
const COLN = { W: '#e9dfb4', U: '#8fbfe0', B: '#a59d99', R: '#e08f74', G: '#88bd92' };
const frame = d => { const cs = d?.col || [...new Set((d?.mc || '').match(/[WUBRG]/g) || [])]; return cs.length > 1 ? '#d5b968' : cs.length ? COLN[cs[0]] : /Land/.test(d?.tl || '') ? '#b7a283' : '#aab2b6'; };
/** Mana symbols, drawn here: a coloured disc with its letter or number. */
export function Pips({ mc, cls }) { const L = String(mc || '').match(/\{[^}]+\}/g); return L ? html`<span class=${cx('mg-pips', cls)}>${L.map(x => { const k = x.slice(1, -1); return html`<i data-c=${k}>${k.replace('/', '')}</i>`; })}</span>` : null; }
const Rich = ({ t }) => String(t || '').split('\n').map(l => html`<p>${l.split(/(\{[^}]+\})/).map(x => (/^\{/.test(x) ? html`<${Pips} mc=${x} />` : x))}</p>`);
const inl = t => String(t || '').split(/(\{[^}]+\})/).map(x => (/^\{/.test(x) ? html`<${Pips} mc=${x} />` : x));
/** A card's picture. Tokens, and cards whose picture can't load, are drawn: name, type, text and numbers. */
export function MPic({ id, d, w, side, art, crop, cls, text }) {
  useSides();
  const c = d || db.cardById.get(id), pic = d ? d.pic || (/^mtg:/.test(d.id || '') ? d.id : null) : id, pr = pic && store.state.settings.images !== false ? (art && db.prById.get(deckArt(art)?.[pic] || '')) || printOf(pic, w) : null, p = pr && ((side ?? (d?.back || (sameCard(pr.id) && isBack(pr.id)))) && pr.img2 || pr.img);
  const [bad, setBad] = useState(null);
  return html`<div class=${cx('mg-pic', crop && 'crop', cls)} style=${{ '--f': frame(c) }}>${p && bad !== p ? html`<img src=${p} alt=${c?.n || ''} loading="eager" draggable=${false} onError=${() => setBad(p)} />`
    : html`<div class="mg-drawn"><b>${c?.n || '?'}</b><i data-t=${/Creature/.test(c?.tl) ? 'c' : /Land/.test(c?.tl) ? 'l' : 'o'}></i><u>${(c?.tl || '').replace(/^Token /, '')}</u>${text ? html`<div class="mg-dtext">${text}</div>` : ''}${c?.pw != null && html`<em>${c.pw}/${c.tough}</em>`}</div>`}</div>`;
}
const short = n => String(n).split(' ')[0];
/** What to draw for a card in the game: tokens, face-down cards and the land side have their own look. */
const dOf = o => o && (o.tok || o.copyTok);
/** Whose text to show: a face-down card keeps its secret from the other player. */
const idOf = (o, me) => (o.copyTok === DOWN && o.ctrl !== me ? '' : o.copy || o.id);
const CNAME = k => (k === '+1/+1' ? '+1/+1' : k);
const KWS = { flying: 'Flying', trample: 'Trample', lifelink: 'Lifelink', deathtouch: 'Deathtouch', vigilance: 'Vigilance', menace: 'Menace', haste: 'Haste', reach: 'Reach', indestructible: 'Indestructible', hexproof: 'Hexproof', 'first strike': 'First strike', 'double strike': 'Double strike', unblockable: "Can't be blocked", defender: 'Defender', "can't block": "Can't block", 'must attack': 'Must attack', 'must block': 'Must block' };
const manaOf = (g, p) => g.sources(p, {}).reduce((s, x) => s + Math.max(...x.ch.map(c => c.n)), 0) + Object.keys(g.P[p].pool).reduce((s, k) => s + g.P[p].pool[k] + g.P[p].keep[k], 0);
const poolMc = P => Object.keys(P.pool).map(k => `{${k}}`.repeat(P.pool[k] + P.keep[k])).join('');
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What a card is like right now (numbers, abilities it has, counters, what's on it). */
function nowText(g, o) {
  const r = [];
  if (o.zone !== 'bf') return '';
  if (g.is(o, 'Creature')) { const [p, t] = g.pt(o); r.push(`${p}/${t}${o.damage ? `, ${o.damage} damage` : ''}`); }
  const k = [...g.kw(o)].map(x => (KWS[x] || x).toLowerCase()); if (k.length) r.push(k.join(', '));
  for (const w of g.wards(o)) r.push(`ward ${w}`);
  for (const m of g.mods) if (m.prot && m.uid === o.uid && m.inc === o.inc) r.push(`protection from ${{ W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' }[m.prot]}`);
  for (const [n, v] of Object.entries(o.counters)) if (v) r.push(`${v} ${n} counter${v > 1 ? 's' : ''}`);
  if (o.atts.length) r.push(`with ${o.atts.map(u => g.short(g.objs[u])).join(' and ')}`);
  if (o.on) r.push(`on ${g.short(g.objs[o.on])}`);
  if (o.chosen) r.push(`chosen: ${{ W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' }[o.chosen] || o.chosen}`);
  if (o.tapped) r.push('tapped');
  if (o.owner !== o.ctrl) r.push(`owned by ${g.P[o.owner].name}`);
  return r.join(' · ');
}

// ───────────────────────── fitting the cards on the table ─────────────────────────
const split = (L, n) => { if (n <= 1) return [L]; const tot = L.reduce((s, x) => s + x.u, 0), rows = [[]]; let u = 0; for (const x of L) { if (u + x.u / 2 > tot / n * rows.length && rows.length < n && rows[rows.length - 1].length) rows.push([]); rows[rows.length - 1].push(x); u += x.u; } return rows; };
/** The biggest card size at which both rows (creatures in front, the rest behind) fit, breaking into more rows if needed. */
function fit(W, H, cr, ls_, max) {
  let best = null;
  const ru = r => r.reduce((s, x) => s + x.u + .07, 0) + .12, rw = r => W - 4 * (r.length - 1) - 6, rh = r => Math.max(...r.map(x => x.h));
  for (const q of [.74, .62, .52]) for (let a = 1; a <= Math.min(3, Math.max(1, cr.length)); a++) for (let b = 1; b <= Math.min(3, Math.max(1, ls_.length)); b++) {
    const A = cr.length ? split(cr, a) : [], B = ls_.length ? split(ls_, b) : [];
    const hu = A.reduce((s, r) => s + rh(r) + .09, 0) + q * B.reduce((s, r) => s + rh(r) + .1, 0) || 1;
    const w = Math.min(max, H / hu, ...A.map(r => rw(r) / ru(r)), ...B.map(r => rw(r) / (q * ru(r))));
    const v = (cr.length ? w : 0) + (ls_.length ? w * q * .7 : 0); if (!best || v > best.v * 1.04) best = { v, w, lw: w * q, A, B };
  }
  return best;
}
/** Same cards in the same state lie on one pile with a number (tokens, lands). */
function piles(g, L, busy) {
  const m = new Map();
  for (const o of L) {
    const solo = o.atts.length || o.damage || busy(o.uid) || o.isCmd;
    const k = solo ? o.uid : [g.name(o), o.tapped, JSON.stringify(o.counters), g.is(o, 'Creature') ? g.pt(o).join('/') + g.sick(o) + !!g.combat?.att.includes(o.uid) : '', o.chosen || ''].join('|');
    if (!m.has(k)) m.set(k, { os: [], back: !g.is(o, 'Creature') }); m.get(k).os.push(o);
  }
  return [...m.values()].map(x => { const n = Math.min(3, x.os.length), o = x.os[0], cr = !x.back; x.n = n;
    x.u = (o.tapped && cr ? 1.32 : 1) + (n - 1) * (x.back ? .2 : .16); x.h = cr ? 1.4 + .19 * Math.min(3, o.atts.length) : .96 + .19 * Math.min(3, o.atts.length); return x; });
}

/** Everything slides to its new place; new cards come from the pile they were in; gone ones fly to theirs. */
function useMoves(rootRef, g, sig) {
  const prev = useRef(new Map()), last = useRef(null), gRef = useRef(null);
  useEffect(() => { const f = () => { prev.current = new Map(); last.current = null; }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => {
    const root = rootRef.current; if (!root || !g || sig === last.current) return; last.current = sig;
    const base = root.getBoundingClientRect(), now = new Map();
    const at = el => { let x = 0, y = 0; for (let e = el; e && e !== root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; if (!root.contains(e.offsetParent)) break; } return { l: x, t: y, w: el.offsetWidth, h: el.offsetHeight }; };
    root.querySelectorAll('[data-k]').forEach(el => now.set(el.dataset.k, { el, r: at(el), hand: !!el.closest('.mg-hand') }));
    const pile = (z, p) => { const el = root.querySelector(`[data-pile="${z}-${p}"]`); return el && at(el); };
    const zone = o => ({ library: 'lib', graveyard: 'gy', exile: 'ex', command: 'cmd', hand: 'hand' }[o?.zone] || 'gy');
    const same = gRef.current === g; gRef.current = g;
    if (prev.current.size && !reduce()) {
      for (const [k, { el, r, hand }] of now) {
        const p = prev.current.get(k);
        if (p) { const dx = p.r.l - r.l, dy = p.r.t - r.t; if (Math.abs(dx) + Math.abs(dy) > 3 && r.w) el.animate([{ translate: `${dx}px ${dy}px`, scale: p.r.w / r.w, zIndex: 30 }, { translate: '0 0', scale: 1, zIndex: 30 }], { duration: 420, easing: 'cubic-bezier(.2,.85,.25,1)' }); }
        else if (r.w) { const o = g.objs[k], f = hand ? pile('lib', o?.owner) : null;
          el.animate(f ? [{ translate: `${f.l - r.l}px ${f.t - r.t}px`, scale: .35, opacity: 0 }, { translate: '0 0', scale: 1, opacity: 1 }] : [{ scale: 1.35, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: hand ? 420 : 320, easing: 'cubic-bezier(.2,.85,.25,1)' }); }
      }
      if (same) for (const [k, p] of prev.current) {
        if (now.has(k) || !p.clone) continue;
        const o = g.objs[k]; if (!o || o.zone === 'bf' || o.zone === 'stack' || o.zone === 'limbo') continue;
        const to = o.tok ? null : pile(zone(o), o.owner), el = p.clone; el.classList.add('mg-ghost');
        el.removeAttribute('data-k'); Object.assign(el.style, { position: 'absolute', left: p.r.l + 'px', top: p.r.t + 'px', width: p.r.w + 'px', margin: 0, zIndex: 40, pointerEvents: 'none', opacity: 0 });
        root.appendChild(el);
        const dead = !p.hand;
        el.animate([{ opacity: 1, scale: 1 }, ...(dead ? [{ opacity: 1, scale: 1.06, filter: 'brightness(1.7) sepia(1) saturate(4) hue-rotate(-30deg)', offset: .3 }] : []), { opacity: 0, translate: to ? `${to.l - p.r.l}px ${to.t - p.r.t}px` : '0 16px', scale: to ? Math.max(.1, to.w / p.r.w) : .7 }], { duration: dead ? 720 : 380, easing: 'ease-in' }).onfinish = () => el.remove();
      }
    }
    for (const x of now.values()) x.clone = x.el.cloneNode(true);
    prev.current = now;
  });
}

// ───────────────────────── the table ─────────────────────────
export function MtgTable({ api, uid, gid, doc, acts, me, link, onOpen, onLeave, onAgain }) {
  useMemo(() => setGameArt(doc), [doc.seed]);
  const st = useGame(doc, acts, me, makeMtg);
  const g = st?.g, solo = !!doc.solo, rv = 1 - me;
  const rootRef = useRef(null), box = useBoardBox();
  const [bg, setBg] = useState(myBg()), [own, setOwn] = useState(ownUrl);
  const [sent, setSent] = useState(-1);
  const [sheet, setSheet] = useState(null);        // { uid } | { pile, p } | 'log' | 'menu' | 'bg'
  const [open, setOpen] = useState(true);          // the choices panel (it can be put away to see the table)
  const [sel, setSel] = useState([]);
  const [blk, setBlk] = useState({}), [bsel, setBsel] = useState(null);
  const [drag, setDrag] = useState(null);
  const [notes, setNotes] = useState([]), [spots, setSpots] = useState([]), [lines, setLines] = useState([]);
  const [peek, setPeek] = useState(null), [hov, setHov] = useState(null);
  const [sizes, setSizes] = useState(null);
  const [, tick] = useState(0);
  const endedFor = useRef(-1);
  const dragRef = useRef(null), prefer = useRef(null), fxSeen = useRef(null), fxG = useRef(null), jumpSeen = useRef(null), missed = useRef(0), undoSeen = useRef(null), noClick = useRef(0), live = useRef({});
  const mode = box?.desk ? 'W' : box?.land ? 'S' : 'P';
  const bgStill = ls.get().mtgStill === true;
  useMoves(rootRef, g, g && box && sizes ? `${st.n}|${g.seq}|${g.fxs.length}|${mode}|${Math.round(sizes[0].w)}` : null);
  const over = g?.winner != null, sawEnd = useRef(null), ended = useRef(false);
  if (sawEnd.current === null && g) sawEnd.current = over;
  useEffect(() => { if (bg === 'own') loadOwn().then(u => (u ? setOwn(u) : setBg('split'))); }, [bg]);
  useEffect(() => { loadTexts('mtg').then(() => tick(n => n + 1)); loadExplain('mtg').then(() => tick(n => n + 1)); startMusic('fantasy'); return () => stopMusic(); }, []);
  useEffect(() => {
    if (!solo) remember(gid, { game: 'mtg', vs: doc.names[rv], deck: doc.decks[me]?.name, over: g ? over : !!(ls.get().games || []).find(x => x.id === gid)?.over });
    if (sawEnd.current === null && g) sawEnd.current = over;
    if (!over && g && ended.current) { ended.current = false; sawEnd.current = false; dropResult(solo ? 'mtg-' + doc.seed : gid); startMusic('fantasy'); }   // someone went back: the game goes on
    if (!over || !g) return;
    ended.current = true;
    const res = g.winner === me ? 'W' : 'L';
    if (!solo || sawEnd.current === false) recordResult({ id: solo ? 'mtg-' + doc.seed : gid, ...(solo ? { ai: 1 } : {}), game: 'mtg', at: Date.now(), vs: doc.names[rv], vsUid: doc.uids[rv], myDeck: doc.decks[me]?.name, theirDeck: doc.decks[rv]?.name, res, reason: g.reason, turns: g.turnN, ...gameFacts(g, me) });
    if (!sawEnd.current) { sawEnd.current = true; stopMusic(); setTimeout(() => { sfx(res === 'W' ? 'mwin' : 'out'); buzz(res === 'W' ? [60, 40, 60, 40, 160] : 200); say(res === 'W' ? 'Victory!' : 'Defeat.', { urgent: true }); if (res === 'W') confetti(['#f1ead8', '#d5b968', '#88bd92', '#8fbfe0', '#e08f74']); }, 400); }
  }, [over]);
  useEffect(() => { if (!doc.timer) return; const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, [doc.timer]);

  // how much room the two sides have
  useEffect(() => {
    const root = rootRef.current; if (!root) return;
    const f = () => { const s = [rv, me].map(p => { const e = root.querySelector(`.mg-field[data-p="${p}"]`); return { w: e?.clientWidth || 0, h: e?.clientHeight || 0 }; }); setSizes(o => (o && o.every((x, i) => Math.abs(x.w - s[i].w) < 2 && Math.abs(x.h - s[i].h) < 2) ? o : s)); };
    f(); const ro = new ResizeObserver(f); root.querySelectorAll('.mg-field').forEach(e => ro.observe(e)); return () => ro.disconnect();
  }, [!!g, !!box, mode]);

  const ask = g?.ask, caughtUp = !!st && st.n === acts.length;
  const mine = !!(g && caughtUp && ask && ask.who === me && sent !== acts.length && !over && !st.err);
  const push = ans => { const h = g.stateHash(); setSent(acts.length); setSheet(null); setPeek(null); api.push(gid, acts.length, { by: uid, who: me, ans, h, at: Date.now() }).catch(() => setSent(-1)); };
  const send = ans => { const e = checkMtgAnswer(ask, ans); if (e) return note(e); push(ans); };
  const note = (t, ms = 2600, x = {}) => { const id = Math.random(); setNotes(b => { const L = b[b.length - 1]; if (L && L.t === t && L.u === x.u) return [...b.slice(0, -1), { ...L, c: (L.c || 1) + 1 }]; return [...b.slice(-3), { id, t, ...x }]; }); setTimeout(() => setNotes(b => b.filter(y => y.id !== id)), ms); };

  // Undo: back to before your last own move of this turn, not once the rival has made moves in their turn
  const undoTo = (() => {
    if (!st || !g || over || !caughtUp || st.err || sent === acts.length || g.phase === 'setup') return -1;
    const K = st.kinds; let k = -1;
    for (let i = K.length - 1; i >= 0; i--) { if (K[i].concede) return -1; if (K[i].who === me && K[i].type === 'main') { k = i; break; } }
    if (k < 0) return -1;
    for (let i = k + 1; i < K.length; i++) if (K[i].turnN !== K[k].turnN) return -1;
    return k;
  })();
  const canBack = !!(st && g && caughtUp && !st.err && sent !== acts.length && backable(st).length);
  const undoLabel = x => { if (x?.concede) return 'conceding'; const o = x?.o; if (!o) return 'the last move'; const n = x.nm || (o.uid && g.objs[o.uid] ? g.short(g.objs[o.uid]) : ''); return { land: `playing ${n}`, cast: `casting ${n}`, act: `${n}'s ability`, mana: `mana from ${n}`, attack: 'going to attack', end: 'ending the turn' }[o.k] || 'the last move'; };
  const goBack = k => { setSent(acts.length); setSheet(null); setPeek(null); setSpots([]); sfx('draw'); api.push(gid, acts.length, { by: uid, who: me, ans: { undo: k }, at: Date.now() }).catch(() => setSent(-1)); };
  const undo = () => { if (undoTo >= 0) goBack(undoTo); else if (canBack) setSheet('back'); };
  const refresh = async () => { setSheet(null); note('Getting the newest moves…'); if (await refreshGame(gid, api, !!st?.err)) { live.current.skip?.(); note('Up to date'); } };
  useEffect(() => {
    const u = st?.undo; if (!u || undoSeen.current === u.seq) return;
    const first = undoSeen.current == null; undoSeen.current = u.seq; if (first && Date.now() - u.at > 15000) return;
    endedFor.current = -1;
    const what = undoLabel(u.what); if (u.far) { note(`${u.who === me ? 'Back' : `${short(g.P[u.who].name)} went back`} to turn ${g.turnN}, before ${what}`, 6000); if (u.who !== me) { sfx('mturn'); buzz(60); } } else if (u.who === me) note(`Taken back: ${what}`); else { note(`${short(g.P[u.who].name)} took back ${what}`, 3500); sfx('mturn'); buzz(60); }
  }, [st?.undo?.seq]);
  const tellMissed = () => { if (!missed.current || document.hidden) return; const n = missed.current; missed.current = 0; note(`Caught up: ${n} move${n > 1 ? 's' : ''} by ${short(doc.names[rv])} while you were away. Tap the middle line to see them.`, 6000); };
  useEffect(() => { const f = () => tellMissed(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  useEffect(() => {
    const pf = prefer.current; prefer.current = null;
    setSel(mine && pf && ask.type === 'pick' && ask.kind === 'attack' ? pf.map(k => ask.from.indexOf(k)).filter(i => i >= 0) : mine && ask.pre ? ask.pre.slice() : []); setBlk({}); setBsel(null); setOpen(true);
    if (!mine) { if (pf) prefer.current = pf; return; }
    // a target already chosen by dropping the card on it
    if (ask.type === 'pick' && ask.kind === 'target' && pf && ask.min === 1 && ask.max === 1) { const i = ask.from.indexOf(pf[0]); if (i >= 0 && !ask.valid?.([pf[0]])) push([i]); }
    if (ask.type === 'react' || ask.type === 'block') { sfx('ready'); buzz(50); }
  }, [mine, acts.length, ask?.type]);

  // ── what just happened: numbers and marks on the cards, sounds, notes with pictures
  useEffect(() => {
    if (!g) return;
    const jumped = st?.jump && st.jump.seq !== jumpSeen.current;
    if (jumped) { jumpSeen.current = st.jump.seq; setSpots([]); setNotes([]); missed.current += st.jump.n; tellMissed(); }
    if (fxSeen.current == null || fxSeen.current > g.fxs.length || fxG.current !== g || jumped) { fxG.current = g; fxSeen.current = g.fxs.length; return; }
    const fresh = g.fxs.slice(fxSeen.current); fxSeen.current = g.fxs.length;
    const root = rootRef.current, el = k => root?.querySelector(`[data-k="${k}"]`) || root?.querySelector(`[data-us~="${k}"]`);
    const at = k => { const r = (/^p\d$/.test(k) ? root?.querySelector(`[data-t="${k}"]`) : el(k))?.getBoundingClientRect(); return r?.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
    const float = (k, t, cls, i = 0) => { const xy = at(k); if (!xy || reduce()) return; const b = document.createElement('b'); b.className = `mg-float ${cls}`; b.textContent = t; b.style.left = xy[0] + 'px'; b.style.top = xy[1] + (i % 3) * 14 + 'px'; document.body.appendChild(b); setTimeout(() => b.remove(), 1500); };
    const hit = (k, cls, ms = 700) => { const e = el(k); if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); setTimeout(() => e.classList.remove(cls), ms); };
    const played = new Set(), once = s => { if (!played.has(s)) { played.add(s); sfx(s); } };
    const items = []; let delay = 0;
    fresh.forEach((f, i) => {
      const o = f.uid && g.objs[f.uid], who = f.p != null ? short(g.P[f.p].name) : '';
      setTimeout(() => {
        if (f.k === 'dmg') { const k = f.uid || `p${f.p}`; float(k, `−${f.d}`, 'bad', i); hit(k, 'fx-hurt'); once(f.p === me ? 'hurt' : f.combat ? 'sword' : 'hit'); if (f.p != null && f.d >= 5) shake(root, 6); if (f.p === me) buzz(90); const xy = at(k); if (xy) burst(...xy, { n: 9, colors: ['#e2503c', '#7d1f14', '#f1ead8'], spread: 46, size: 4, life: 500 }); }
        else if (f.k === 'life') { float(`p${f.p}`, `${f.d > 0 ? '+' : '−'}${Math.abs(f.d)}`, f.d > 0 ? 'good' : 'bad', i); once(f.d > 0 ? 'heal' : 'hurt'); }
        else if (f.k === 'counter') { float(f.uid, `${f.d > 0 ? '+' : '−'}${Math.abs(f.d) > 1 ? Math.abs(f.d) + ' × ' : f.kind === '+1/+1' ? '' : '1 '}${f.kind === '+1/+1' && f.d > 0 ? '1/+1' : f.kind}`, f.d > 0 ? 'good' : 'bad', i); hit(f.uid, 'fx-buff'); once('spell'); }
        else if (f.k === 'attach') { hit(f.to, 'fx-buff'); once('sword'); }
        else if (f.k === 'enter' && o && g.is(o, 'Creature')) { const xy = at(f.uid); if (xy) ring(...xy, f.p === me ? '#f3e6b0' : '#e2836f'); if (g.pw(o) >= 6) { shake(root, 5); once('hit'); } }
        else if (f.k === 'die') once('hit'); else if (f.k === 'control') { hit(f.uid, 'fx-buff'); once('spell'); }
        else if (f.k === 'cast' && f.p !== me) f.to.forEach(k => hit(k, 'fx-tgt', 1600));
      }, 120 + (delay += f.k === 'dmg' || f.k === 'counter' || f.k === 'life' ? 60 : 0));
      ({ draw: () => once('draw'), land: () => once('play'), cast: () => once('spell'), act: () => once('spell'), attack: () => { once('attack'); if (f.p !== me) buzz([70, 50, 70]); }, block: () => once('sword'), countered: () => once('out'), turn: () => { if (f.p === me) { once('mturn'); buzz([90, 60, 140]); } } })[f.k]?.();
      if (f.k === 'turn') { items.push({ kind: 'turn', mine: f.p === me, name: who }); if (f.p === me) say('Your turn'); }
      else if (f.k === 'cast' && f.p !== me) items.push({ kind: 'card', u: f.uid, t: `${who} ${f.copy ? 'copies' : 'casts'} ${f.name}`, s: f.to.length ? `on ${f.to.map(k => (/^p\d$/.test(k) ? (k === `p${me}` ? 'you' : g.P[+k[1]].name) : g.objs[k] ? g.short(g.objs[k]) : '')).filter(Boolean).join(', ')}` : '' });
      else if (f.k === 'act' && f.p !== me) note(`${who}: ${f.text}`, 3000, { u: f.uid });
      else if (f.k === 'trigger') note(f.text, 2600, { u: f.uid });
      else if (f.k === 'crown') note(f.p === me ? 'You are the monarch: draw a card at the end of your turns' : `${who} is the monarch now`, 4000, { u: f.uid });
      else if (f.k === 'countered') note(`${f.name || g.name(o)} is countered`, 3000, { u: f.uid });
      else if (f.k === 'show') f.uids.forEach(u => note(`${who} reveals ${g.name(g.objs[u])}`, 4000, { u }));
      else if (f.k === 'mill') note(`${who} mills ${f.uids.length}: ${f.uids.map(u => g.short(g.objs[u])).join(', ')}`, 3500, { u: f.uids[0] });
      else if (f.k === 'attack' && f.p !== me) say('Incoming attack!');
    });
    if (items.length && !reduce()) setSpots(s => [...s, ...items.map(x => ({ ...x, key: Math.random(), ms: x.kind === 'turn' ? 1000 : 1700 }))].slice(-4));
  }, [st?.n, g]);

  // lines: who blocks whom
  useEffect(() => {
    const t = setTimeout(() => {
      const root = rootRef.current; if (!root || !g) return; const R = root.getBoundingClientRect();
      const c = k => { const r = (root.querySelector(`[data-k="${k}"]`) || root.querySelector(`[data-us~="${k}"]`))?.getBoundingClientRect(); return r && [r.left + r.width / 2 - R.left, r.top + r.height / 2 - R.top]; };
      const pr = g.combat ? Object.entries(g.combat.blk).flatMap(([a, bs]) => bs.map(b => [b, a])) : [];
      if (mine && ask.type === 'block') for (const b in blk) pr.push([ask.from[b], ask.atk[blk[b]]]);
      const L = pr.map(([b, a]) => [c(b), c(a)]).filter(x => x[0] && x[1]).map(([x, y]) => [...x, ...y].map(Math.round));
      setLines(o => (JSON.stringify(o) === JSON.stringify(L) ? o : L));
    }, 460); return () => clearTimeout(t);
  });

  // drag: a card from your hand onto the table (or straight onto its target), a creature up to attack, a blocker onto its attacker
  useEffect(() => {
    const over = (x, y) => { const e = document.elementFromPoint(x, y); return { t: e?.closest?.('[data-t]')?.dataset.t || null, hand: !!e?.closest?.('.mg-hand, .mg-act'), up: y }; };
    const move = e => {
      const d = dragRef.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.on) { if (d.kind === 'hand' ? dy < -12 && -dy > Math.abs(dx) * .7 : Math.hypot(dx, dy) > 14) { d.on = true; setHov(null); setPeek(null); } else { if (d.kind === 'hand' && (Math.abs(dx) > 16 || dy > 16)) dragRef.current = null; return; } }
      if (e.cancelable) e.preventDefault(); setDrag({ ...d, cx: e.clientX, cy: e.clientY, ...over(e.clientX, e.clientY) });
    };
    const up = e => {
      const d = dragRef.current; dragRef.current = null; if (!d?.on) return; noClick.current = Date.now(); setDrag(null);
      const L = live.current; if (!L.mine) return; const a = over(e.clientX, e.clientY);
      if (d.kind === 'hand') {
        if (a.hand) return; const i = L.opts.findIndex(x => (x.k === 'land' || x.k === 'cast') && x.uid === d.k);
        if (i < 0) return L.note(L.why(L.g.objs[d.k]) || "You can't play that now."); const W = L.opts.filter(x => (x.k === 'land' || x.k === 'cast') && x.uid === d.k && !x.man && !x.pitch); if (W.length !== 1) return L.sheetFor(d.k); if (a.t) prefer.current = [a.t]; L.push(i);
      } else if (d.kind === 'attack') { if (d.y - e.clientY < 30) return; const i = L.opts.findIndex(x => x.k === 'attack'); if (i >= 0) { prefer.current = [d.k]; L.push(i); } }
      else if (d.kind === 'block' && a.t) L.block(d.k, a.t);
    };
    const stop = () => { dragRef.current = null; setDrag(null); };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', stop);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', stop); };
  }, []);
  // hold a card = see it big; on a PC the card under the mouse shows beside the board
  useEffect(() => {
    let t = null, x = 0, y = 0;
    const pv = e => e.target.closest?.('[data-pv]')?.dataset.pv;
    const down = e => { const k = pv(e); if (!k) return; x = e.clientX; y = e.clientY; clearTimeout(t); t = setTimeout(() => { if (dragRef.current?.on) return; dragRef.current = null; setPeek(k); noClick.current = Date.now() + 1e6; buzz(20); }, 380); };
    const mv = e => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) { clearTimeout(t); t = null; } if (e.pointerType === 'mouse' && !e.buttons) { const k = pv(e); setHov(h => (k ? (h?.k === k ? h : { k, side: e.clientX > innerWidth / 2 ? 'left' : 'right' }) : null)); } };
    const up = () => { clearTimeout(t); t = null; setPeek(p => { if (p) noClick.current = Date.now(); return null; }); };
    // the click that comes after holding or dragging a card must not press anything
    const clk = e => { if (Date.now() < noClick.current + 350 && rootRef.current?.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } };
    addEventListener('click', clk, true);
    addEventListener('pointerdown', down); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { removeEventListener('click', clk, true); removeEventListener('pointerdown', down); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); clearTimeout(t); };
  }, []);
  useEffect(() => {
    const key = e => {
      if (e.target?.closest?.('input, textarea, select')) return; const L = live.current;
      if (e.key === 'Escape') { setSheet(null); setHov(null); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); L.undo?.(); return; }
      if (e.key === ' ' && !e.repeat && !L.sheet) { e.preventDefault(); if (L.space) L.space(); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  // playing against the computer: it answers after a moment
  useEffect(() => {
    if (!solo || !g || !caughtUp || !ask || ask.who === me || over || st.err) return;
    const t = setTimeout(() => { if (g.ask?.who !== rv) return; api.push(gid, acts.length, { by: doc.uids[rv], who: rv, ans: botAnswer(g), h: g.stateHash(), at: Date.now() }); }, ask.type === 'main' ? 900 : 450);
    return () => clearTimeout(t);
  }, [solo, caughtUp, acts.length, ask]);
  const left = doc.timer && st?.turnAt && g && !over && g.phase !== 'setup' ? Math.max(0, Math.ceil(doc.timer - (Date.now() - st.turnAt) / 1000)) : null;
  useEffect(() => {
    if (left == null || g.turn !== me) return; if (left > 0 && left <= 10) sfx('tick'); if (left === 10) say('Ten seconds!');
    if (left === 0 && mine && ask.type === 'main' && endedFor.current !== g.turnN) { endedFor.current = g.turnN; note("Time's up, turn ended"); push(ask.options.findIndex(o => o.k === (ask.options.some(x => x.k === 'end') ? 'end' : 'attack'))); }
  }, [left, mine]);

  if (!st || !box) return html`<main class="tab-online"><p class="muted">Setting up…</p></main>`;
  const opts = mine && (ask.type === 'main' || ask.type === 'react') ? ask.options : [];
  const optsFor = u => opts.map((o, i) => ({ o, i })).filter(x => x.o.uid === u);
  /** An action worth lighting the card up for; 'alt' (thin dashed) = it would cost you the card, or it only makes mana. */
  const hot = x => { if (x.k !== 'act') return null; if (!x.quiet) return 'can'; const ab = g.abilities(g.objs[x.uid])[x.ai]?.ab; return !ab || ab.sac || ab.exileSelf || ab.cycle || ab.mana === true ? 'alt' : 'can'; };
  const P = g.P[me], R = g.P[rv], rn = short(R.name);

  // ── choosing on the table
  const picking = mine && ask.type === 'pick', blocking = mine && ask.type === 'block';
  const onTable = u => /^p\d$/.test(u) || g.objs[u]?.zone === 'bf';
  const boardPick = picking && !ask.labels && ask.from.every(onTable), handPick = picking && !ask.labels && P.hand.length <= 9 && ask.from.every(u => P.hand.includes(u));
  const direct = boardPick || handPick;
  const one = picking && ask.min === 1 && ask.max === 1;
  const togg = i => { sfx('tap'); setSel(s => (s.includes(i) ? s.filter(x => x !== i) : ask.max === 1 ? [i] : s.length < ask.max ? [...s, i] : s)); };
  const tapPick = us => {                       // us = every card on that pile
    const L = us.map(u => ask.from.indexOf(u)).filter(i => i >= 0); if (!L.length) return false;
    if (one && boardPick) { push([L[0]]); return true; }
    const free = L.find(i => !sel.includes(i)); if (free != null && (sel.length < ask.max || ask.max === 1)) togg(free); else setSel(s => s.filter(i => !L.includes(i))); return true;
  };
  const block = (b, a) => {
    const bi = ask.from.indexOf(b), ai = ask.atk.indexOf(a); if (bi < 0 || ai < 0) return;
    if (!ask.legal[bi].includes(ai)) return note(`${g.short(g.objs[b])} can't block ${g.short(g.objs[a])}${g.has(g.objs[a], 'flying') ? ' (it flies)' : ''}.`);
    sfx('tap'); setBlk(x => ({ ...x, [bi]: ai })); setBsel(null);
  };
  const tapBlock = us => {
    const a = us.find(u => ask.atk.includes(u));
    if (a) { if (bsel != null) block(ask.from[bsel], a); else note('Tap one of your creatures first, then the attacker it blocks.'); return true; }
    const L = us.map(u => ask.from.indexOf(u)).filter(i => i >= 0); if (!L.length) return false;
    const free = L.find(i => blk[i] == null);
    if (free == null) { const i = L[L.length - 1]; setBlk(x => { const y = { ...x }; delete y[i]; return y; }); return true; }
    if (ask.legal[free].length === 1) block(ask.from[free], ask.atk[ask.legal[free][0]]); else { sfx('tap'); setBsel(b => (b === free ? null : free)); }
    return true;
  };
  const tap = us => {
    const L = Array.isArray(us) ? us : [us];
    if (direct && tapPick(L)) return; if (blocking && tapBlock(L)) return;
    if (g.objs[L[0]]) { sfx('tap'); setSheet({ uid: L.find(u => optsFor(u).some(x => hot(x.o) === 'can')) || L.find(u => optsFor(u).some(x => x.o.k !== 'mana')) || L[0] }); }
  };
  /** Why one of your cards can't be played or can't attack right now. */
  const why = o => {
    if (!o || over || o.owner !== me) return null;
    if (o.zone === 'hand' || (o.zone === 'command' && o.isCmd)) {
      if (opts.some(x => x.uid === o.uid && (x.k === 'land' || x.k === 'cast'))) return null;
      if (g.turn !== me && !g.instantOk(me, o)) return "It's not your turn. Only instants and cards with flash can be played now.";
      if (!mine) return null;
      if (g.is(o, 'Land')) return P.lands ? 'You already played a land this turn.' : 'Lands can be played in your main phase.';
      if (!g.sorceryTime(me) && !g.instantOk(me, o)) return 'You can play it in your main phase, when nothing else is happening.';
      if (!g.canPay(me, g.spellCost(me, o, o.zone), { spell: o })) return `Not enough mana: you can make ${manaOf(g, me)}, and it costs ${costText(g.spellCost(me, o, o.zone))}.`;
      return 'There is nothing it could be played on right now.';
    }
    if (o.zone === 'bf' && o.ctrl === me && g.is(o, 'Creature') && g.turn === me && (g.phase === 'main1' || g.xcombat > 0)) {
      if (o.tapped) return "It's tapped, so it can't attack."; if (g.sick(o)) return "It came to the table this turn, so it can attack from your next turn.";
    }
    return null;
  };
  live.current = { mine, ask, opts, acts, g, push, note, why, block, sheet, sheetFor: u => setSheet({ uid: u }), skip: st.skip, undo: undoTo >= 0 || canBack ? undo : null };

  // ── how each card is marked
  const busy = u => !!(g.combat && (g.combat.blk[u] || Object.values(g.combat.blk).flat().includes(u))) || (blocking && (Object.values(blk).includes(ask.atk.indexOf(u)) || blk[ask.from.indexOf(u)] != null || bsel === ask.from.indexOf(u) && bsel != null));
  const attNow = mine && ask.type === 'main' && opts.some(x => x.k === 'attack') ? new Set(g.attackers(me).map(o => o.uid)) : new Set();
  const cls = us => {
    const u = us[0], o = g.objs[u], pk = boardPick && us.some(x => ask.from.includes(x));
    return cx(pk && (['attack', 'pay'].includes(ask.kind) ? 'can' : 'tgt'), pk && us.some(x => sel.includes(ask.from.indexOf(x))) && 'on',
      blocking && ask.from.includes(u) && 'can', blocking && (bsel != null && bsel === ask.from.indexOf(u) || blk[ask.from.indexOf(u)] != null) && 'on', blocking && ask.atk.includes(u) && (bsel == null || ask.legal[bsel].includes(ask.atk.indexOf(u))) && 'tgt',
      !pk && !blocking && us.some(x => optsFor(x).some(y => y.o.k === 'cast' || hot(y.o) === 'can')) ? 'can' : !pk && !blocking && us.some(x => optsFor(x).some(y => hot(y.o) === 'alt')) && 'alt', us.some(x => attNow.has(x)) && 'ready',
      g.combat?.att.includes(u) && 'att', drag?.t === u && 'over', (picking || blocking) && !pk && !(blocking && (ask.from.includes(u) || ask.atk.includes(u))) && 'dim');
  };
  const Perm = ({ x, w }) => {
    const o = x.os[0], us = x.os.map(y => y.uid), cr = !x.back, d = g.def(o), nSel = boardPick ? us.filter(u => sel.includes(ask.from.indexOf(u))).length : 0;
    const [pw, tf] = cr ? g.pt(o) : [0, 0], [bp, bt] = [+d.pw || 0, +d.tough || 0], cnt = Object.entries(o.counters).filter(([, v]) => v);
    const att = o.atts.slice(-3), kws = cr ? [...g.kw(o)].filter(k => KWS[k]) : [];
    const kind = attNow.has(us[0]) ? 'attack' : blocking && ask.from.includes(us[0]) ? 'block' : null;
    return html`<div class=${cx('mg-c', x.back ? 'back' : 'cr', o.tapped && 'tap', cls(us))} key=${us[0]} data-k=${us[0]} data-us=${us.join(' ')} data-t=${us[0]} data-pv=${us[0]}
      style=${{ '--w': w + 'px', '--n': x.n - 1, '--a': att.length }} onClick=${() => tap(us)} onPointerDown=${e => { if (mine && kind && e.isPrimary) dragRef.current = { k: us[0], kind, x: e.clientX, y: e.clientY }; }}>
      ${x.n > 1 && Array.from({ length: x.n - 1 }, (_, i) => html`<div class="mg-under" style=${{ '--i': i + 1 }}><${MPic} w=${o} id=${o.copy || o.id} d=${o.tok || o.copyTok} crop=${x.back} /></div>`)}
      <div class="mg-in">
        ${att.map((u, i) => { const a = g.objs[u]; return html`<div class=${cx('mg-att', cls([u]))} data-k=${u} data-t=${u} data-pv=${u} style=${{ '--i': att.length - i }} onClick=${e => { e.stopPropagation(); tap(u); }}><${MPic} w=${a} id=${a.copy || a.id} d=${a.tok || a.copyTok} /><span>${g.short(a)}</span></div>`; })}
        <div class="mg-face"><${MPic} w=${o} id=${o.copy || o.id} d=${o.tok || o.copyTok} crop=${x.back} />
          <span class="mg-name">${g.short(o)}</span>
          ${kws.length > 0 && html`<span class="mg-kws">${kws.slice(0, 3).map(k => html`<i>${KWS[k]}</i>`)}</span>`}
          ${cnt.length > 0 && html`<span class="mg-cnt">${cnt.map(([k, v]) => html`<i>${k === '+1/+1' ? `+${v}/+${v}` : `${v} ${k}`}</i>`)}</span>`}
          ${cr && html`<span class=${cx('mg-pt', (pw > bp || tf > bt) && 'buff', (pw < bp || tf < bt || o.damage > 0) && 'nerf')}>${pw}/${tf - o.damage}</span>`}
          ${cr && g.sick(o) && html`<span class="mg-new">New</span>`}
          ${g.combat?.att.includes(o.uid) && html`<span class="mg-new red">Attacks</span>`}
        </div>
        ${x.os.length > 1 && html`<span class="mg-n">${nSel ? `${nSel}/` : ''}${x.os.length}</span>`}
      </div></div>`;
  };
  const Field = ({ p }) => {
    const L = g.list(p, o => !(o.on && g.objs[o.on]?.zone === 'bf')), all = piles(g, L, busy), cr = all.filter(x => !x.back), ld = all.filter(x => x.back);
    ld.sort((a, b) => g.is(b.os[0], 'Land') - g.is(a.os[0], 'Land'));
    const s = sizes?.[p === rv ? 0 : 1], f = s ? fit(s.w, s.h, cr, ld, mode === 'W' ? 138 : mode === 'S' ? 84 : box.width > 600 ? 140 : 100) : null;
    const rows = f ? [...f.A.map(r => ({ r, w: f.w })), ...f.B.map(r => ({ r, w: f.lw }))] : [];
    if (p === rv) rows.reverse();
    return html`<div class="mg-field" data-p=${p}>${rows.map(({ r, w }) => html`<div class="mg-row">${r.map(x => Perm({ x, w }))}</div>`)}</div>`;
  };
  const Side = ({ p }) => {
    const Q = g.P[p], c = g.objs[Q.cmd], cd = Object.entries(g.P[p].cmdDmg).filter(([, v]) => v), mc = poolMc(Q), out = c.zone !== 'command', tg = picking && boardPick && ask.from.includes(`p${p}`);
    const gyTop = g.objs[Q.graveyard[Q.graveyard.length - 1]], exTop = g.objs[Q.exile[Q.exile.length - 1]];
    const gyAct = p === me && Q.graveyard.some(u => optsFor(u).length), exAct = Q.exile.some(u => optsFor(u).length), libTop = p === me && Q.library[0] && optsFor(Q.library[0]).length ? Q.library[0] : null, cmdCan = p === me && optsFor(Q.cmd).some(x => x.o.k === 'cast');
    return html`<div class=${cx('mg-who', p === me ? 'me' : 'rv', g.turn === p && 'turn', tg && 'tgt', tg && sel.includes(ask.from.indexOf(`p${p}`)) && 'on', drag?.t === `p${p}` && 'over')} data-t=${`p${p}`} data-k=${`p${p}`} onClick=${() => tg && tapPick([`p${p}`])}>
        <div class=${cx('mg-life', Q.life <= 10 && 'low')} key=${Q.life}>${Q.life}</div><div class="mg-nm">${short(Q.name)}</div>
        <div class="mg-tags"><span data-pile=${`hand-${p}`}>Hand ${Q.hand.length}</span><span>Mana ${manaOf(g, p)}</span>${mc && html`<span><${Pips} mc=${mc} /></span>`}${g.monarch === p && html`<span class="cd">Monarch</span>`}${cd.map(([u, v]) => { const o = g.objs[u], n = o ? g.short(o) : 'the commander', who = p === me ? ['You have', 'you lose'] : [`${short(Q.name)} has`, `${short(Q.name)} loses`];
          return html`<button class=${cx('mg-cdt', v >= 15 ? 'hi' : v >= 8 && 'mid')} key=${u} style=${{ '--v': Math.min(21, v) }} aria-label=${`Commander damage: ${v} of 21 from ${n}`} onClick=${e => { e.stopPropagation(); if (tg) return tapPick([`p${p}`]); note(`${who[0]} taken ${v} combat damage from ${n}. At 21 from the same commander ${who[1]}, no matter how much life is left.`, 7000, { u }); }}>${o && html`<${MPic} w=${o} id=${o.id} />`}<i></i><b key=${v}>${v}<small>/21</small></b></button>`; })}</div></div>
      <div class=${cx('mg-cmd', p === me ? 'me' : 'rv')} data-pile=${`cmd-${p}`}>${html`<div class=${cx('mg-cc', out && 'out', cmdCan && 'can')} data-pv=${c.uid} onClick=${() => tap(c.uid)} onPointerDown=${e => { if (mine && cmdCan && e.isPrimary) dragRef.current = { k: c.uid, kind: 'hand', x: e.clientX, y: e.clientY }; }}><${MPic} w=${c} id=${c.id} /><span class="mg-ccl">${out ? (c.zone === 'bf' ? 'On the table' : 'Away') : html`Costs ${costText(g.spellCost(p, c, 'command'))}`}</span></div>`}</div>
      <div class=${cx('mg-piles', p === me ? 'me' : 'rv')}>
        <button class=${cx('mg-pile', libTop && 'can')} data-pile=${`lib-${p}`} onClick=${() => (libTop ? setSheet({ uid: libTop }) : setSheet({ pile: 'library', p }))}><i class="mg-back" data-b=${backId(doc.backs?.[p])}></i><b>${Q.library.length}</b><small>Library</small></button>
        <button class=${cx('mg-pile', gyAct && 'can')} data-pile=${`gy-${p}`} data-pv=${gyTop?.uid} onClick=${() => setSheet({ pile: 'graveyard', p })}><i class=${cx('mg-slot', gyTop && 'full')}>${gyTop && html`<${MPic} w=${gyTop} id=${gyTop.id} d=${gyTop.tok} />`}</i><b>${Q.graveyard.length}</b><small>Graveyard</small></button>
        <button class=${cx('mg-pile', exAct && 'can')} data-pile=${`ex-${p}`} data-pv=${exTop?.uid} onClick=${() => setSheet({ pile: 'exile', p })}><i class=${cx('mg-slot', exTop && 'full')}>${exTop && html`<${MPic} w=${exTop} id=${exTop.id} d=${exTop.tok} />`}</i><b>${Q.exile.length}</b><small>Exile</small></button>
      </div>`;
  };

  // ── the big button
  const uniq = f => new Set(opts.filter(f).map(o => o.uid)).size;
  const nLand = opts.some(o => o.k === 'land') ? 1 : 0, nPlay = uniq(o => o.k === 'cast'), nAct = uniq(o => hot(o) === 'can');
  const leftText = [nLand && '1 land', nPlay && `${nPlay} to play`, attNow.size && `${attNow.size} can attack`, nAct && `${nAct} abilit${nAct > 1 ? 'ies' : 'y'}`].filter(Boolean).join(' · ');
  const iEnd = opts.findIndex(o => o.k === 'end'), iAtt = opts.findIndex(o => o.k === 'attack');
  const flatBlk = () => Object.entries(blk).flatMap(([b, a]) => [+b, a]);
  let big = { t: 'Your choice', off: true }, second = null, says = null, warn = null;
  if (over) big = { t: 'Game over', off: true };
  else if (!mine) big = { t: ask?.who === me ? '…' : g.turn === me ? 'Your turn' : `${rn}'s turn`, s: ask && ask.who !== me ? `${rn} is ${ask.type === 'main' ? 'playing' : 'choosing'}` : '', off: true };
  else if (ask.type === 'main') {
    if (iEnd < 0) big = { t: 'Attack first', s: `${g.mustAttack(me)[0] === 'any' ? 'one of your creatures' : g.mustAttack(me).map(u => g.short(g.objs[u])).join(', ')} must attack`, go: () => push(iAtt), done: true };
    else big = { t: 'Next turn', s: leftText || 'nothing left to do', go: () => push(iEnd), done: !leftText, space: !leftText };
    if (iAtt >= 0 && iEnd >= 0) second = { t: attNow.size ? 'Attack' : 'Combat', go: () => push(iAtt), red: true };
  } else if (picking && ask.kind === 'attack') {
    says = `Tap the creatures that attack.${g.tax(me) ? ` Each one costs {${g.tax(me)}}.` : ''}${g.maxAtt(me) === 1 ? ' Only one may attack.' : ''}`; says = inl(says); warn = sel.length && !g.mustAttack(me).length ? checkMtgAnswer(ask, sel) || null : checkMtgAnswer(ask, sel) && g.mustAttack(me).length ? `${g.mustAttack(me)[0] === 'any' ? 'One of your creatures' : g.mustAttack(me).map(u => g.short(g.objs[u])).join(' and ')} must attack.` : null;
    big = { t: sel.length ? `Attack with ${sel.length}` : "Don't attack", go: () => send(sel), done: sel.length > 0, space: true, off: !!warn };
    if (ask.max >= ask.from.length) second = { t: sel.length === ask.from.length ? 'None' : 'All', go: () => setSel(sel.length === ask.from.length ? [] : ask.from.map((_, i) => i)) };
  } else if (blocking) {
    says = bsel != null ? `${g.short(g.objs[ask.from[bsel]])}: tap the attacker it blocks.` : `${rn} attacks${ask.atk.length > 1 ? ` with ${ask.atk.length}` : ''}. ${ask.max === 1 ? 'Only one creature can block this time.' : 'Tap a creature to block with.'}`;
    const n = Object.keys(blk).length; warn = n || ask.must?.length ? checkMtgAnswer(ask, flatBlk()) || null : null;
    big = { t: n ? `Block with ${n}` : 'No blocks', go: () => send(flatBlk()), done: n > 0, space: true, off: !!warn };
    if (n) second = { t: 'Clear', go: () => { setBlk({}); setBsel(null); } };
  } else if (direct) {
    says = inl(ask.prompt); const full = sel.length >= ask.min; warn = full && sel.length ? checkMtgAnswer(ask, sel) : null;
    if (one && boardPick) big = { t: 'Pick one', s: 'on the table', off: true };
    else big = { t: ask.kind === 'pay' ? `Pay with ${sel.length}` : !sel.length && ask.min === 0 ? 'None' : `Confirm${ask.max > 1 ? ` ${sel.length}/${ask.max}` : ''}`, go: () => send(sel), done: true, off: !full || !!warn, space: true };
    if (undoTo >= 0 && g.turn === me) second = { t: 'Cancel', go: undo };
  }
  live.current.space = big && !big.off && big.space ? big.go : null;
  const srcO = ask?.src && g.objs[ask.src];
  const status = g.phase === 'setup' ? 'Getting ready' : `${g.turn === me ? 'Your turn' : `${rn}'s turn`} · ${{ untap: 'Untap', upkeep: 'Upkeep', draw: 'Draw', main1: 'Main', combat: 'Attack', main2: 'After attack', end: 'End', cleanup: 'End', over: 'Over' }[g.phase] || ''} · turn ${g.turnN}`;
  const lastLog = g.logs[g.logs.length - 1]?.t.replace(/^— (.*) —$/, '$1');
  const panel = mine && ask.type !== 'main' && !direct && !blocking;
  if (globalThis.__onlineFake || solo) { globalThis.__olDebug = { ask: mine ? ask : null, boardPick, direct }; globalThis.__olHash = () => live.current.g?.stateHash(); globalThis.__olG = () => live.current.g; }
  const nh = P.hand.length;

  return html`<main class="tab-online"><div class=${cx('mg', mode, box.width > 600 && mode === 'P' && 'wide', drag && 'dragging', direct && !boardPick && 'handpick')} data-mbg=${bg} ref=${rootRef} onContextMenu=${e => e.preventDefault()}
    style=${{ top: box.top + 'px', left: box.left + 'px', width: box.width + 'px', '--nh': nh, ...(bg === 'own' && own ? { '--own': `url(${own})` } : {}) }}>
    <div class=${cx('mg-bg', bgStill && 'still')} aria-hidden="true"><i class="gl"></i>${!bgStill && MOTES.map((m, i) => html`<s key=${i} style=${m}></s>`)}<div class="mg-cats">${['ginger', 'black', 'calico'].map(k => html`<u key=${k} class=${k}><i></i>${!bgStill && [0, 1, 2].map(i => html`<b key=${i} style=${{ '--i': i }}>z</b>`)}</u>`)}</div></div>
    ${Side({ p: rv })}${Field({ p: rv })}
    <button class="mg-mid" onClick=${() => setSheet('log')}><b>${status}</b>${left != null && html`<b class=${cx('mg-clock', left <= 20 && 'low')}>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b>`}<span>${inl(lastLog)}</span></button>
    ${Side({ p: me })}${Field({ p: me })}
    <div class=${cx('mg-hand', mine && ask.type === 'main' && 'choosing', (says && !handPick) && 'away')}>${P.hand.map((u, i) => { const o = g.objs[u], can = optsFor(u).some(x => x.o.k === 'land' || x.o.k === 'cast'), alt = !can && optsFor(u).length > 0, hs = handPick && ask.from.includes(u);
      return html`<div class=${cx('mg-h', can && 'can', alt && 'alt', hs && 'tgt', hs && sel.includes(ask.from.indexOf(u)) && 'on', drag?.k === u && 'lift')} key=${u} data-k=${u} data-pv=${u} style=${{ '--r': i - (nh - 1) / 2 }} onClick=${() => tap(u)}
        onPointerDown=${e => { if (mine && !handPick && e.isPrimary) dragRef.current = { k: u, kind: 'hand', x: e.clientX, y: e.clientY }; }}><${MPic} w=${o} id=${o.id} /><span class="mg-name">${g.short(o)}</span>${g.is(o, 'Land') ? '' : html`<${Pips} mc=${g.def(o).mc} cls="mg-hc" />`}</div>`; })}</div>
    ${says && html`<div class=${cx('mg-says', handPick && 'top')}>${srcO && !['attack'].includes(ask.kind) && html`<span class="mg-sth" data-pv=${srcO.uid}><${MPic} w=${srcO} id=${srcO.copy || srcO.id} d=${dOf(srcO)} /></span>`}<div><b>${says}</b>${warn && html`<p>${warn}</p>`}${picking && ask.max > 1 && ask.kind !== 'attack' && ask.kind !== 'pay' && html`<small>${ask.min === ask.max ? `Pick ${ask.min}` : `Up to ${ask.max}`} · ${sel.length} picked</small>`}</div></div>`}
    <div class="mg-act"><div class=${cx('mg-tools', !solo && 'four')}>
        <button aria-label="Menu" onClick=${() => setSheet('menu')}><${OI} n="menu" /><span>Menu</span></button>
        <button aria-label="Undo" disabled=${undoTo < 0 && !canBack} title=${undoTo >= 0 ? `Undo ${undoLabel(st.kinds[undoTo])}` : 'Go back to an earlier move'} onClick=${undo}><${OI} n="undo" /><span>Undo</span></button>
        ${coarse() ? html`<button aria-label="Rotate" onClick=${turnScreen}><${OI} n="rotate" /><span>Rotate</span></button>` : html`<button aria-label="Full screen" onClick=${toggleFull}><${OI} n="full" /><span>Full screen</span></button>`}
        ${!solo && html`<button aria-label="Refresh" title="Refresh: reconnect and get the newest moves" onClick=${refresh}><${OI} n="again" /><span>Refresh</span></button>`}</div>
      <div class="mg-btns">${second && html`<button class=${cx('mg-b2', second.red && 'red')} onClick=${second.go}>${second.t}</button>`}
        <button class=${cx('mg-next', big.done && 'done')} disabled=${big.off} onClick=${big.go}><b>${big.t}</b>${big.s && html`<small>${big.s}</small>`}${mode === 'W' && big.space && !big.off && !coarse() && html`<small class="key">Space</small>`}</button></div></div>
    ${lines.length > 0 && html`<svg class="mg-lines"><defs><marker id="mgah" markerWidth="7" markerHeight="7" refX="4" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 z" fill="#f1ead8" /></marker></defs>${lines.map(l => html`<line x1=${l[0]} y1=${l[1]} x2=${l[2]} y2=${l[3]} marker-end="url(#mgah)" />`)}</svg>`}
    ${link === 'retry' && html`<button class="mg-warn" onClick=${refresh}>Reconnecting… Tap to refresh.</button>`}
    ${st.err && html`<button class="mg-warn" onClick=${refresh}>${st.err} The two devices don't show the same game. Both of you: tap here to refresh. If this stays, start a new game.</button>`}
    ${notes.length > 0 && html`<div class="mg-notes">${notes.map(b => html`<div key=${b.id}>${b.u && g.objs[b.u] && html`<span class="mg-sth"><${MPic} w=${g.objs[b.u]} id=${g.objs[b.u].copy || g.objs[b.u].id} d=${dOf(g.objs[b.u])} /></span>`}<p>${b.u && g.objs[b.u] && html`<b>${g.short(g.objs[b.u])}</b>`}${inl(b.t)}${b.c > 1 ? ` ×${b.c}` : ''}</p></div>`)}</div>`}
    ${panel && html`<${Panel} g=${g} me=${me} ask=${ask} send=${send} sel=${sel} togg=${togg} open=${open} setOpen=${setOpen} live=${live} undo=${undoTo >= 0 && g.turn === me ? undo : null} />`}
    ${drag?.kind === 'hand' && html`<div class="mg-dragc" style=${{ left: drag.cx - box.left + 'px', top: drag.cy - box.top + 'px' }}><${MPic} w=${g.objs[drag.k]} id=${g.objs[drag.k].id} /></div>`}
    ${(drag?.kind === 'attack' || drag?.kind === 'block') && html`<svg class="mg-lines"><line x1=${drag.x - box.left} y1=${drag.y - box.top} x2=${drag.cx - box.left} y2=${drag.cy - box.top} /></svg>`}
    ${peek && g.objs[peek] && html`<${Big} g=${g} me=${me} o=${g.objs[peek]} cls="hold" />`}
    ${!peek && hov && !drag && !sheet && !coarse() && g.objs[hov.k] && html`<${Big} g=${g} me=${me} o=${g.objs[hov.k]} cls=${`side ${hov.side}`} />`}
    ${spots[0] && html`<${Spot} key=${spots[0].key} g=${g} x=${spots[0]} onDone=${() => setSpots(s => s.slice(1))} />`}
    ${sheet?.uid && g.objs[sheet.uid] && html`<${CardSheet} g=${g} me=${me} o=${g.objs[sheet.uid]} opts=${optsFor(sheet.uid)} why=${why(g.objs[sheet.uid])} onGo=${i => push(i)} canAttack=${attNow.has(sheet.uid)} attack=${() => { prefer.current = [sheet.uid]; push(iAtt); }} onClose=${() => setSheet(null)} />`}
    ${sheet?.pile && html`<${Pile} g=${g} me=${me} z=${sheet.pile} p=${sheet.p} can=${u => optsFor(u).length > 0} onCard=${u => setSheet({ uid: u })} onClose=${() => setSheet(null)} />`}
    ${sheet === 'log' && html`<${Log} g=${g} me=${me} marks=${st.marks || []} onClose=${() => setSheet(null)} />`}
    ${sheet === 'back' && canBack && html`<${BackSheet} st=${st} me=${me} names=${doc.names} label=${undoLabel} Wrap=${Sheet} onGo=${goBack} onClose=${() => setSheet(null)} />`}
    ${sheet === 'bg' && html`<${Sheet} title="Background" onClose=${() => setSheet(null)}><${BgPick} bg=${bg} onPick=${(k, fresh) => { setPref('mtgBg', k); if (fresh) setOwn(ownUrl); setBg(k); }} /></${Sheet}>`}
    ${sheet === 'menu' && html`<${Sheet} title="Game" cls="menu" onClose=${() => setSheet(null)}>
      ${undoTo >= 0 && html`<button onClick=${undo}><${OI} n="undo" /> Undo ${undoLabel(st.kinds[undoTo])}</button>`}
      ${canBack && html`<button onClick=${() => setSheet('back')}><${OI} n="undo" /> Go back to an earlier move</button>`}
      <button onClick=${() => setSheet('log')}><${OI} n="log" /> What happened</button>
      ${!solo && html`<button onClick=${refresh}><${OI} n="again" /> Refresh the game</button>`}
      <button onClick=${() => setSheet('bg')}><${OI} n="table" /> Background: ${BGS.find(b => b[0] === bg)?.[1]}</button>
      <button onClick=${() => { const v = ls.get(); v.mtgStill = !bgStill; ls.set(v); tick(n => n + 1); }}><${OI} n="table" /> Moving background: ${bgStill ? 'off' : 'on'}</button>
      ${coarse() && html`<button onClick=${() => { setSheet(null); turnScreen(); }}><${OI} n="rotate" /> ${box.land ? 'Turn the screen upright' : 'Turn the screen sideways'}</button>`}
      <button onClick=${() => { setSound(!soundOn()); tick(n => n + 1); if (soundOn()) { sfx('mturn'); startMusic('fantasy'); } else stopMusic(); }}><${OI} n=${soundOn() ? 'sound' : 'mute'} /> Sounds: ${soundOn() ? 'on' : 'off'}</button>
      <button onClick=${() => { setMusic(!musicOn()); tick(n => n + 1); if (musicOn()) startMusic('fantasy'); else stopMusic(); }}><${OI} n="music" /> Music: ${musicOn() ? 'on' : 'off'}</button>
      <button onClick=${() => { setVoice(!voiceOn()); tick(n => n + 1); if (voiceOn()) say('Announcer on', { urgent: true }); }}><${OI} n="voice" /> Announcer: ${voiceOn() ? 'on' : 'off'}</button>
      <button onClick=${() => { const i = BACKS.findIndex(b => b[0] === backId(doc.backs?.[me])), k = BACKS[(i + 1) % BACKS.length][0]; setPref('mtgBack', k); const nb = [...(doc.backs || [])]; nb[me] = k; doc.backs = nb; api.update(gid, { backs: nb }).catch(() => {}); tick(n => n + 1); }}><${OI} n="back" /> Card back: ${BACKS.find(b => b[0] === backId(doc.backs?.[me]))?.[1]}</button>
      ${coarse() && html`<button onClick=${() => { setFollow(!followOn()); tick(n => n + 1); }}><${OI} n="rotate" /> Turn with the phone: ${followOn() ? 'on' : 'off'}</button>`}
      ${coarse() && html`<button onClick=${() => { const on = !sideOn(), v = ls.get(); v.side = on; ls.set(v); if (on) goSideways(true); else leaveSideways(); tick(n => n + 1); }}><${OI} n="rotate" /> Start games sideways: ${sideOn() ? 'on' : 'off'}</button>`}
      ${!coarse() && document.fullscreenEnabled && html`<button onClick=${() => { setSheet(null); toggleFull(); }}><${OI} n="full" /> ${fullOn() ? 'Leave full screen' : 'Full screen'}</button>`}
      ${mode !== 'W' && html`<button onClick=${() => { setSheet(null); leaveSideways(); dispatchEvent(new Event('deckscan:menu')); }}><${OI} n="app" /> App menu</button>`}
      ${!solo && html`<button onClick=${() => { navigator.clipboard?.writeText(playLink(gid)); setSheet(null); note('Link copied'); }}><${OI} n="link" /> Copy this game's link</button>`}
      ${!over && html`<button onClick=${() => { if (confirm('Concede this game?')) { setSheet(null); api.push(gid, acts.length, { by: uid, concede: me, at: Date.now() }).catch(() => {}); } }}><${OI} n="flag" /> Concede</button>`}
      <button onClick=${onLeave}><${OI} n="leave" /> Back to online games</button>
      ${solo ? html`<button onClick=${() => { if (confirm('Start this game again from the beginning?')) onAgain(); }}><${OI} n="again" /> Start again</button>` : html`<button class="bad" onClick=${() => deleteGame(api, gid, !over, onLeave)}><${OI} n="trash" /> Delete this game</button>`}</${Sheet}>`}
    ${over && !spots.length && !sheet && html`<div class="mg-over"><div><h2>${g.winner === me ? 'You win' : `${rn} wins`}</h2><p>${g.reason}</p><p>${P.life} : ${R.life} life · turn ${g.turnN}</p>
      ${solo ? html`<button class="mg-next" onClick=${onAgain}><b>Play again</b></button>` : html`<${Rematch} api=${api} uid=${uid} gid=${gid} doc=${doc} me=${me} onOpen=${onOpen} />`}<button onClick=${() => setSheet('log')}>What happened</button>${canBack && html`<button onClick=${() => setSheet('back')}>Go back and play on</button>`}<button onClick=${onLeave}>Back to online games</button></div></div>`}
  </div></main>`;
}
const costText = c => { const n = ['W', 'U', 'B', 'R', 'G'].reduce((s, k) => s + (c[k] || 0), 0) + (c.C || 0) + c.n + (c.h?.length || 0); return String(n); };

// ───────────────────────── windows over the table ─────────────────────────
/** Title on top, buttons at the bottom, only the middle scrolls: a button can never end up out of reach. */
function Sheet({ title, cls, foot, onClose, children }) {
  return html`<div class="mg-shade" onClick=${e => e.target === e.currentTarget && onClose()}><div class=${cx('mg-sheet', cls)}>
    <div class="mg-shead"><b>${title}</b><button aria-label="Close" onClick=${onClose}>✕</button></div><div class="mg-sbody">${children}</div>${foot && html`<div class="mg-sfoot">${foot}</div>`}</div></div>`;
}
function CardText({ g, o, me, face }) {
  const id = idOf(o, me), d = face || g.def(o), off = face ? face.text : db.texts?.mtg?.[id], plain = db.explain?.mtg?.[id], now = face ? '' : nowText(g, o);
  return html`<div class="mg-txt"><h3>${d.n} <${Pips} mc=${d.mc} /></h3><small>${d.tl}${d.pw != null ? ` · ${d.pw}/${d.tough}` : ''}</small>
    ${now && html`<div class="now"><small>Right now</small><p>${inl(now)}</p></div>`}
    ${plain && html`<div class="plain"><small>In plain words</small><${Rich} t=${typeof plain === 'string' ? plain : plain.text || ''} /></div>`}
    ${off && html`<div class="off"><small>On the card</small><${Rich} t=${off} /></div>`}
    ${o.tok && !now && html`<p>A token.</p>`}${o.copyTok === DOWN && html`<p>${o.ctrl === me ? `This is ${db.cardById.get(o.id)?.n}. Your rival can't see that until you turn it up.` : 'A card lying face down. Nobody but its player knows which one.'}</p>`}</div>`;
}
const MtgKnow = ({ id }) => { const c = db.cardById?.get(id); return c ? html`<${GoodToKnow} game="mtg" c=${c} text=${db.texts?.mtg?.[id] || ''} show=${inl} open=${1} cls="mg-gtk" />` : null; };
const Big = ({ g, o, cls, me }) => html`<div class=${cx('mg-bigc', cls)}><${MPic} w=${o} id=${o.copy || o.id} d=${o.tok || o.copyTok} /><${CardText} g=${g} o=${o} me=${me} /></div>`;
const actLabel = (g, me, x, o) => {
  if (x.o.k === 'land') return x.o.back ? `Play it as a land: ${g.sc(o).back.n}` : 'Play this land';
  if (x.o.pitch) return g.sc(o).pitch.text;
  if (x.o.down) return 'Cast it face down as a 2/2 · 3 mana';
  if (x.o.man && x.o.k === 'act') return html`${inl(x.o.text)}: choose what to tap`;
  if (x.o.k === 'cast' && x.o.from === 'flashback' && g.fb(me, o)?.mana) return html`Cast from the graveyard (flashback) · ${costText(g.spellCost(me, o, 'flashback'))} mana`;
  if (x.o.man) return 'Choose what to tap';
  if (x.o.k === 'cast') return html`${{ hand: 'Cast', command: 'Cast your commander', graveyard: 'Cast from the graveyard', flashback: 'Cast from the graveyard (flashback)', library: 'Cast from the top of your library', exile: 'Cast it from exile', ruin: 'Cast it (any mana works)' }[x.o.from] || 'Cast'}${x.o.from !== 'flashback' ? ` · ${costText(g.spellCost(me, o, x.o.from))} mana` : ''}`;
  if (x.o.k === 'act') { const a = g.abilities(o)[x.o.ai]; return html`${inl(x.o.text)}${typeof a?.ab.mana === 'string' && a.ab.mana && !x.o.text.includes(a.ab.mana) ? html` <${Pips} mc=${a.ab.mana} />` : ''}${a?.ab.tap && typeof a.ab.mana !== 'boolean' ? html`<small> · taps</small>` : ''}`; }
  if (x.o.k === 'mana') return 'Tap for mana now';
  return x.o.k;
};
function CardSheet({ g, me, o, opts, why, onGo, canAttack, attack, onClose }) {
  const [look, setLook] = useState(null); useSides();
  const hid = o.zone === 'hand' && o.owner !== me;
  if (hid) return null;
  // turning: other art stays turned everywhere; a different card on the back is only shown here, the table keeps the side in play
  const tp = turnable(o), art = tp && sameCard(tp.id), inPlay = !!o.copyTok?.back, back = tp && !art && (look ?? inPlay), c0 = db.cardById.get(o.copy || o.id);
  const face = !tp || art || back === inPlay ? null : back ? backFace(c0) : { ...c0, n: c0.n.split(' // ')[0], tl: c0.tl.split(' // ')[0], text: (db.texts?.mtg?.[c0.id] || '').split('\n// ')[0].replace(`${c0.n.split(' // ')[0]}: `, '') };
  return html`<${Sheet} title=${g.name(o)} cls="card" onClose=${onClose} foot=${html`
      ${why && html`<p class="why">${why}</p>`}
      ${opts.map(x => html`<button class=${x.o.k === 'mana' || x.o.man ? '' : 'go'} onClick=${() => onGo(x.i)}><span>${actLabel(g, me, x, o)}</span></button>`)}
      ${canAttack && html`<button class="red" onClick=${attack}>Attack with it</button>`}
      ${!opts.length && !canAttack && html`<button onClick=${onClose}>Close</button>`}`}>
    <div class="mg-cs"><div class="mg-cspic"><${MPic} w=${o} id=${o.copy || o.id} d=${o.tok || o.copyTok} side=${tp && !art ? back : undefined} />${tp && html`<button class="mg-turn" onClick=${() => { sfx('draw'); if (art) turnCard(tp.id); else setLook(!back); }}>Turn over</button>`}${face && o.zone === 'bf' && html`<small>Only looking: on the table it is ${inPlay ? 'the land' : 'the other side'}.</small>`}</div><div class="mg-cst"><${CardText} g=${g} o=${o} me=${me} face=${face} /><${MtgKnow} id=${idOf(o, me)} /></div></div></${Sheet}>`;
}
function Pile({ g, me, z, p, can, onCard, onClose }) {
  const P = g.P[p], mine = p === me, who = mine ? 'Your' : `${short(P.name)}'s`;
  let L = [];
  if (z === 'library') { if (mine) { const m = new Map(); for (const u of P.library) { const o = g.objs[u], e = m.get(o.id) || { u, n: 0 }; e.n++; m.set(o.id, e); } L = [...m.values()].sort((a, b) => g.is(g.objs[a.u], 'Land') - g.is(g.objs[b.u], 'Land') || (g.name(g.objs[a.u]) < g.name(g.objs[b.u]) ? -1 : 1)); } }
  else L = [...P[z]].reverse().map(u => ({ u, n: 1 }));
  return html`<${Sheet} title=${`${who} ${z} (${P[z].length})`} onClose=${onClose}>
    ${z === 'library' && html`<p>${mine ? "What's left in it. The order stays secret." : `${P.library.length} cards left.`}</p>`}${!L.length && z !== 'library' && html`<p>Empty.</p>`}
    <div class="mg-grid">${L.map(({ u, n }) => html`<button class=${cx('mg-gc', z !== 'library' && can(u) && 'can')} data-pv=${u} onClick=${() => onCard(u)}><${MPic} w=${g.objs[u]} id=${g.objs[u].id} d=${g.objs[u].tok} /><span>${n > 1 ? `${n}× ` : ''}${g.short(g.objs[u])}</span></button>`)}</div></${Sheet}>`;
}
function Spot({ g, x, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, x.ms); return () => clearTimeout(t); }, []);
  if (x.kind === 'turn') return html`<div class="mg-spot turn" onClick=${onDone}><b>${x.mine ? 'Your turn' : `${x.name}'s turn`}</b></div>`;
  const o = g.objs[x.u]; return html`<div class="mg-spot" onClick=${onDone}><${MPic} w=${o} id=${o.copy || o.id} d=${dOf(o)} /><b>${x.t}</b>${x.s && html`<span>${x.s}</span>`}</div>`;
}

/** Every choice that isn't made on the table itself: keep the hand, respond, pick from a list of cards, yes or no. */
function Panel({ g, me, ask, send, sel, togg, open, setOpen, live, undo }) {
  const [more, setMore] = useState(false);
  const P = g.P[me], top = ask.type === 'react' ? ask.top : null, src = ask.src && g.objs[ask.src];
  let title = ask.prompt || 'Your choice', body = null, foot = null;
  const card = (u, i, extra) => { const o = g.objs[u]; return html`<button class=${cx('mg-gc', sel.includes(i) && 'on', extra)} data-pv=${u} onClick=${() => togg(i)}><${MPic} w=${o} id=${o.copy || o.id} d=${o.tok || o.copyTok} /><span>${g.short(o)}${o.zone === 'bf' && g.is(o, 'Creature') ? ` ${g.pt(o).join('/')}` : ''}</span></button>`; };
  const go = (t, f, off, cls = 'go') => html`<button class=${cls} disabled=${off} onClick=${f}><span>${t}</span></button>`;
  live.current.space = null;
  if (ask.type === 'mulligan') {
    const lands = P.hand.filter(u => g.is(g.objs[u], 'Land')).length;
    title = 'Keep this hand?';
    body = html`<p>${lands} land${lands === 1 ? '' : 's'}, ${P.hand.length - lands} other cards. ${ask.n === 0 ? 'The first new hand is free.' : `If you keep, you put ${Math.max(0, ask.n - 1)} card${ask.n === 2 ? '' : 's'} on the bottom.`}</p><div class="mg-grid seven">${P.hand.map(u => html`<div class="mg-gc" data-pv=${u}><${MPic} w=${g.objs[u]} id=${g.objs[u].id} /><span>${g.short(g.objs[u])}</span></div>`)}</div>`;
    foot = html`${go('New hand', () => send(false), false, '')}${go('Keep', () => send(true))}`; live.current.space = () => send(true);
  } else if (ask.type === 'react') {
    const L = ask.options.map((o, i) => ({ o, i })).filter(x => x.o.uid), loud = L.filter(x => g.loud(me, x.o, ask.win, g.stack[g.stack.length - 1])), rest = L.filter(x => !loud.includes(x));
    const opt = x => { const o = g.objs[x.o.uid]; return html`<button class="mg-opt" data-pv=${x.o.uid} onClick=${() => send(x.i)}><${MPic} w=${o} id=${o.copy || o.id} d=${dOf(o)} /><span><b>${g.short(o)}</b>${actLabel(g, me, x, o)}</span></button>`; };
    const pass = ask.options.findIndex(o => o.k === 'pass'), skip = ask.options.findIndex(o => o.k === 'skip');
    body = html`${top && html`<div class="mg-top" data-pv=${top.uid}><${MPic} w=${g.objs[top.uid]} id=${g.objs[top.uid]?.copy || top.id} d=${dOf(g.objs[top.uid])} /><div>${top.text && html`<p><b>${inl(top.text)}</b></p>`}<p>${g.objs[top.uid]?.copyTok === DOWN ? '' : db.explain?.mtg?.[top.id] ?? ''}</p></div></div>`}
      <div class="mg-opts">${loud.map(opt)}${more ? rest.map(opt) : ''}</div>${rest.length > 0 && !more && html`<button class="mg-link" onClick=${() => setMore(true)}>Show ${rest.length} more you could use</button>`}`;
    foot = html`${go("Don't ask again this turn", () => send(skip), false, '')}${go(top ? 'Let it happen' : 'Go on', () => send(pass))}`; live.current.space = () => send(pass);
  } else if (ask.type === 'yesno') { foot = html`${go('No', () => send(false), false, '')}${go('Yes', () => send(true))}`; }
  else if (ask.type === 'number') body = html`<div class="mg-nums">${Array.from({ length: Math.min(60, ask.max - ask.min + 1) }, (_, k) => ask.max - k).map(n => html`<button onClick=${() => send(n)}>${n}</button>`)}</div>`;
  else if (ask.type === 'option') body = html`<div class="mg-list">${ask.options.map((t, i) => html`<button onClick=${() => send(i)}>${/^\{/.test(t) ? html`<${Pips} mc=${t} />` : t}</button>`)}</div>`;
  else if (ask.type === 'pick') {
    const one = ask.min === 1 && ask.max === 1, L = ask.from.map((x, i) => ({ x, i })), lab = L.filter(y => ask.labels?.[y.i] != null || !g.objs[y.x]), crd = L.filter(y => !lab.includes(y));
    const enough = sel.length >= ask.min && sel.length <= ask.max, err = enough && sel.length ? checkMtgAnswer(ask, sel) : null;
    body = html`${lab.length > 0 && html`<div class="mg-list">${lab.map(y => html`<button class=${sel.includes(y.i) ? 'on' : ''} onClick=${() => (one ? send([y.i]) : togg(y.i))}>${ask.labels?.[y.i] ?? (/^p\d$/.test(y.x) ? (y.x === `p${me}` ? 'You' : g.P[+y.x[1]].name) : y.x)}</button>`)}</div>`}
      ${crd.length > 0 && html`<div class="mg-grid">${crd.map(y => card(y.x, y.i))}</div>`}${err && html`<p class="why">${err}</p>`}`;
    if (!(one && !crd.length)) { foot = go(!sel.length && ask.min === 0 ? 'None' : `Confirm${ask.max > 1 ? ` ${sel.length}/${ask.max}` : ''}`, () => send(sel), !enough || !!err); live.current.space = enough && !err ? () => send(sel) : null; }
    title = html`${title}${ask.max > 1 ? html`<small> · ${ask.min === ask.max ? `pick ${ask.min}` : `up to ${ask.max}`}</small>` : ''}`;
  }
  if (!open) return html`<button class="mg-back2" onClick=${() => setOpen(true)}><b>Back to the choice</b><small>${ask.prompt || title}</small></button>`;
  return html`<div class=${cx('mg-panel', ask.type)}><div class="mg-shead">${src && !top && html`<span class="mg-sth" data-pv=${src.uid}><${MPic} w=${src} id=${src.copy || src.id} d=${dOf(src)} /></span>`}<b>${title}</b><button onClick=${() => setOpen(false)}>See the table</button></div>
    ${body && html`<div class="mg-sbody">${body}</div>`}<div class="mg-sfoot">${undo && ask.type !== 'react' && html`<button onClick=${undo}>Cancel</button>`}${foot}</div></div>`;
}

/** What happened, turn by turn, newest first, with the pictures of the cards each line is about. */
function Log({ g, me, marks, onClose }) {
  const names = useMemo(() => {
    const m = new Map(); for (const o of Object.values(g.objs)) { m.set(g.name(o), o.uid); if (!m.has(g.short(o))) m.set(g.short(o), o.uid); }
    return { m, re: new RegExp([...m.keys()].sort((a, b) => b.length - a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') };
  }, [g, g.seq]);
  const timeOf = n => { const m = marks.find(x => x.n >= n); return m ? new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : ''; };
  const turns = []; let cur = { t: 'Before the game', L: [] };
  for (const l of g.logs) { const m = l.t.match(/^— Turn (\d+): (.+) —$/); if (m) { turns.push(cur); cur = { t: `Turn ${m[1]} · ${m[2] === g.P[me].name ? 'You' : m[2]}`, mine: m[2] === g.P[me].name, L: [], n: l.n }; } else cur.L.push(l); }
  turns.push(cur);
  return html`<${Sheet} title="What happened" cls="log" onClose=${onClose}>${turns.filter(t => t.L.length).reverse().map(t => html`<section class=${t.mine ? 'mine' : ''}><h4>${t.t}<small>${timeOf(t.n || 1)}</small></h4>
    ${t.L.map(l => { const us = [...new Set((l.t.match(names.re) || []).map(n => names.m.get(n)))].slice(0, 4); return html`<div class="ln"><span class="pics">${us.map(u => html`<i data-pv=${u}><${MPic} w=${g.objs[u]} id=${g.objs[u].copy || g.objs[u].id} d=${dOf(g.objs[u])} /></i>`)}</span><p>${inl(l.t)}</p></div>`; })}</section>`)}</${Sheet}>`;
}

// ───────────────────────── against the computer ─────────────────────────
const SOLO = 'deckscan.mtgSolo';
export const savedSolo = () => { try { const x = JSON.parse(localStorage.getItem(SOLO) || 'null'); return x?.doc && mtgDocOk(x.doc) ? x : null; } catch { return null; } };
/** You against the computer, on this device only. The game is kept, so you can close the app and go on later. */
export function MtgSolo({ deck, resume, onAgain, onLeave }) {
  const start = useMemo(() => {
    const s = resume && savedSolo(); if (s) return s;
    const other = MTG_DECKS.filter(d => d.name !== deck.name), foe = other[Math.floor(Math.random() * other.length)] || MTG_DECKS[0];
    return { doc: { game: 'mtg', v: MTG_DOC_V, seed: rid(16), uids: ['solo-me', 'solo-bot'], names: [short(sync.user?.displayName || 'You'), 'Computer'], decks: [mtgDeckData(deck), mtgDeckData(foe)], timer: 0, backs: [myMtgBack(), 'night'], solo: true }, acts: [] };
  }, []);
  const [acts, setActs] = useState(start.acts);
  useEffect(() => { try { localStorage.setItem(SOLO, JSON.stringify({ doc: start.doc, acts })); } catch {} }, [acts.length]);
  const api = useMemo(() => ({ uid: () => 'solo-me', name: () => start.doc.names[0], people: () => [], update: async () => {}, deleteGame: async () => {}, invite: async () => {},
    push: async (id, n, data) => setActs(a => (a.length === n ? [...a, { id: String(n).padStart(6, '0'), ...data }] : a)) }), []);
  return html`<${MtgTable} api=${api} uid="solo-me" gid="solo" doc=${start.doc} acts=${acts} me=${0} link="ok" onAgain=${() => onAgain(start.doc.decks[0])} onOpen=${() => {}} onLeave=${() => { if (standing(acts).some(a => a.concede != null)) localStorage.removeItem(SOLO); onLeave(); }} />`;
}
