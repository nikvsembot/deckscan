// "Play online": Cyberpunk TCG against a friend on their own phone, with the full rules engine (engine.js +
// cards.js). Both phones replay the same answer log from Firestore, so they always show the same game.
import { html, useState, useEffect, useRef, useMemo } from '../../vendor/ui.mjs';
import { store } from '../store.js';
import { db, imageUrl, loadTexts, loadExplain } from '../data.js';
import { GoodToKnow } from '../qa-view.js';
import { sync, onlineDb } from '../sync.js';
import { changed, removed, prefsChanged } from '../usersync.js';
import { checkDeck } from '../decks.js';
import { Game, ENGINE_V } from './engine.js';
import { SCRIPTS } from './cards.js';
import { answerSoon } from './cp-bot.js';
import { useGear, loadGear, saveGear, dropGear, GearLooks, allKnown, useDistort, gearAct } from './gear-looks.js';
import { MPic, MtgTable, MtgSolo, MtgDeckPick, MtgLook, mtgDeckData, myMtgBack, isMtgDoc, mtgDocOk, MTG_DOC_V, savedSolo } from './mtg-view.js';
import { sfx, buzz, soundOn, setSound, say, voiceOn, setVoice, musicOn, setMusic, startMusic, stopMusic, burst, ring, confetti, flash, shake } from './sfx.js';

const KEY = 'deckscan.online';
export const cx = (...a) => a.filter(Boolean).join(' ');
export const ls = { get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} } };
export const rid = n => { const a = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint32Array(n)); for (const x of r) s += a[x % a.length]; return s; };
export const playLink = id => location.origin + location.pathname.replace(/index\.html$/, '') + '#play=' + id;
export const parsePlay = hash => { const m = String(hash || '').match(/#play=([A-Za-z0-9]{12,40})/); return m ? m[1] : null; };
const COL = { Red: '#ff4d5a', Blue: '#3d8bff', Green: '#35d07f', Yellow: '#f6e51c' };
export const recordResult = r => { const s = ls.get(); if ((s.results || []).some(x => x.id === r.id && x.res === r.res)) return; s.results = (s.results || []).filter(x => x.id !== r.id); s.results.unshift(r); s.results = s.results.slice(0, 300); ls.set(s); changed('onlineResults', r.id); };
/** A finished game that goes on after all (someone went back): its result no longer counts. */
export const dropResult = id => { const s = ls.get(); if (!(s.results || []).some(x => x.id === id)) return; s.results = s.results.filter(x => x.id !== id); ls.set(s); removed('onlineResults', id); };
const TIMERS = [[0, 'Off'], [60, '60 s'], [90, '90 s'], [120, '2 min']];
const THEMES = [['neon', 'Your Look'], ['arasaka', 'Arasaka'], ['rain', 'Night rain'], ['badlands', 'Badlands'], ['matrix', 'Netrunner']];
const BACKS = [['cp', 'Edgerunner'], ['arasaka', 'Arasaka'], ['militech', 'Militech'], ['netwatch', 'NetWatch'], ['kangtao', 'Kang Tao'], ['nightcity', 'Night City']];
const GLYPH = { cp: 'CP', arasaka: '荒坂', militech: 'MILITECH', netwatch: 'NETWATCH', kangtao: 'KANG TAO', nightcity: 'NIGHT CITY' };
const SPOTIFY = [
  ['Cyberpunk 2077 — Original Score', 'Cyberpunk 2077 Original Score'],
  ['Phantom Liberty — Original Score', 'Cyberpunk 2077 Phantom Liberty Original Score'],
  ['Night City radio songs', 'Cyberpunk 2077 More Music from Night City Radio'],
  ['Cyberpunk: Edgerunners soundtrack', 'Cyberpunk Edgerunners Original Series Soundtrack'],
];
/** The real Cyberpunk music plays in Spotify, behind the game (it can't be inside the app: copyright, public code). */
function SpotifySheet({ onClose }) {
  const open = q => { setMusic(false); stopMusic(); window.open(`https://open.spotify.com/search/${encodeURIComponent(q)}`, '_blank', 'noopener'); onClose(); };
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="sheet ol-sheet">
    <div class="sheet-head"><b class="grow">Cyberpunk music on Spotify</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>
    <p class="small">Opens Spotify. Press play there, then come back — it keeps playing behind the game. The app's own music switches off (sound effects and the announcer stay).</p>
    ${SPOTIFY.map(([l, q]) => html`<button class="btn primary" onClick=${() => open(q)}>▶ ${l}</button>`)}
    <p class="small muted">Back in the game, tap Turn sideways if the screen turned back.</p>
  </div></div>`;
}
/** The 2-player playmat picture → two upright halves: a = the bottom half (yours), b = the top half turned round (theirs). */
async function splitMat(file) {
  const bmp = await createImageBitmap(file);
  const half = Math.floor(bmp.height / 2), W = Math.min(1100, bmp.width), H = Math.round(half * W / bmp.width);
  const cut = (y, turn) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    if (turn) { x.translate(W, H); x.rotate(Math.PI); }
    x.drawImage(bmp, 0, y, bmp.width, half, 0, 0, W, H);
    return c.toDataURL('image/jpeg', 0.74);
  };
  return { a: cut(bmp.height - half, false), b: cut(0, true) };
}
const matCache = new Map();
const loadMat = (api, uid) => { if (!uid || !api?.getMat) return Promise.resolve(null); if (!matCache.has(uid)) matCache.set(uid, api.getMat(uid).catch(() => null)); return matCache.get(uid); };
const myTheme = () => ls.get().theme || 'neon';
const gearOn = () => ls.get().gearFx !== false;   // holograms on equipped Units (this phone only)
const myBack = () => ls.get().back || 'cp';
let curBacks = [];   // card backs of the game on screen: [player 0's, player 1's]
const Back = ({ p, b }) => { const k = b || curBacks[p] || 'cp'; return html`<span class="ol-back" data-b=${k}><i>${GLYPH[k] || 'CP'}</i></span>`; };
export const remember = (id, patch) => { const s = ls.get(); s.games = (s.games || []).filter(x => x.id !== id); s.games.unshift({ id, at: Date.now(), ...patch }); s.games = s.games.slice(0, 60); s.cur = id; ls.set(s); changed('onlineGames', id); };

function cardPid(cardId) {
  const prs = db.prByCard.get(cardId) || [];
  return (prs.find(p => /retail/.test(p.set) && !/beta|box/.test(p.set)) || prs[0])?.id;
}
function Pic({ id, cls }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let on = true; const pid = id && cardPid(id); if (pid && store.state.settings.images) imageUrl(pid).then(u => on && setSrc(u)).catch(() => {}); return () => { on = false; }; }, [id]);
  const c = db.cardById.get(id);
  return html`<div class=${cx('ol-pic', cls)} style=${{ '--c': COL[c?.c] || '#666' }}>${src ? html`<img src=${src} alt="" loading="lazy" />` : html`<span>${(c?.n || '?').slice(0, 10)}</span>`}</div>`;
}
const peek = id => dispatchEvent(new CustomEvent('deckscan:peek', { detail: { card: id } }));
/** Line icons in the app's own style (24×24, stroke 2), so buttons and numbers read at a glance (21 Dec 2026; the user:
 *  "u removed … icons from the menu for easier understanding", "I cant see the sell … icon"). */
const OIP = {
  cred: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  gigs: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01',
  hand: 'M9 3h7a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 6.5L4.7 7.4a1 1 0 0 0-.7 1.2l2.9 10.6a1 1 0 0 0 1.2.7L13 18.6',
  deck: 'M7 3h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM3 7v12a2 2 0 0 0 2 2h10',
  eddies: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15 8.8a4 4 0 1 0 0 6.4M7.5 11h5.5M7.5 13.5h5.5',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  rotate: 'M10 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zM15 5a6 6 0 0 1 5 6M18 9.5l2 1.5 1.5-2.2M14 21h6a1 1 0 0 0 1-1v-4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  log: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  sound: 'M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
  mute: 'M11 5L6 9H3v6h3l5 4zM16 9l6 6M22 9l-6 6',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  spotify: 'M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z',
  voice: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v3M8 21h8',
  table: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  back: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9.5 8l5 8M14.5 8l-5 8',
  app: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  leave: 'M19 12H5M11 6l-6 6 6 6',
  again: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  call: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z',
  sell: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v10M8 11l4-4 4 4',
  full: 'M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3',
  skip: 'M4 5l8 7-8 7zM13 5l8 7-8 7z',
};
export const OI = ({ n, s = 20 }) => html`<svg class="ol-ic" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${OIP[n]} /></svg>`;
/** Sideways (landscape) like Hearthstone: full screen + orientation lock, started from a tap (browsers need one).
 *  Phones only; on by default, switch in the game menu. */
export const coarse = () => matchMedia('(pointer: coarse)').matches;
export const sideOn = () => ls.get().side !== false;
const landscape = () => matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
/** PC (and big tablets held sideways): the sideways phone layout, scaled up to the whole window (23 Dec 2026;
 *  the user: "Love the phone version. Now pc"). */
const desk = () => matchMedia('(orientation: landscape) and (min-width: 1000px) and (min-height: 600px)').matches;
export const fullOn = () => !!document.fullscreenElement;
export const toggleFull = () => { try { fullOn() ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch {} };
export function goSideways(force) {
  if (!coarse() || (!force && !sideOn())) return;
  const lock = () => screen.orientation?.lock?.('landscape').catch(() => {});
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(lock, lock); else lock();
}
/** The turn button: sideways ⇄ upright. Locking needs full screen on Android, as for goSideways. */
export function turnScreen() {
  const want = landscape() ? 'portrait' : 'landscape';
  const lock = () => screen.orientation?.lock?.(want).catch(() => {});
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(lock, lock); else lock();
}
/** The game turns with the phone (30 Dec 2026; the user: "make it so it auto flips in game"): hold it sideways and the
 *  board goes sideways, hold it upright and it goes upright, for both games. It reads which way is down from the motion
 *  sensor, so it works with the phone's own auto-rotate switched off too. Lying flat changes nothing, and neither does
 *  the Turn button's choice until you really turn the phone again. Tablets turn by themselves. */
export const followOn = () => ls.get().follow !== false;
export const setFollow = on => { const v = ls.get(); v.follow = on; ls.set(v); };
export const poseOf = a => { if (!a || a.x == null || a.y == null) return null; const x = Math.abs(a.x), y = Math.abs(a.y), z = Math.abs(a.z || 0); if (Math.hypot(x, y) < 4.5 || z > 8.6) return null; return x > y * 1.7 ? 'landscape' : y > x * 1.7 ? 'portrait' : null; };
const upright = () => matchMedia('(orientation: portrait)').matches;
function followPhone() {
  if (!coarse() || isTablet() || !('DeviceMotionEvent' in window)) return () => {};
  let pose = null, cand = null, since = 0, waiting = null;
  const turned = want => (want === 'landscape') !== upright();
  const drop = () => { if (waiting) removeEventListener('pointerup', waiting, true); waiting = null; };
  const go = want => {
    drop(); if (turned(want)) return;
    const lock = () => { const q = screen.orientation?.lock?.(want); return q || Promise.reject(); };
    // a page in the browser may only turn in full screen, and full screen needs a tap: do it at the next one
    lock().catch(() => { if (fullOn() || !document.documentElement.requestFullscreen) return; waiting = () => { drop(); if (!turned(want)) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => lock().catch(() => {}), () => {}); }; addEventListener('pointerup', waiting, true); });
  };
  const f = e => {
    if (!followOn() || document.hidden) return;
    const p = poseOf(e.accelerationIncludingGravity), t = Date.now();
    if (!p) { cand = null; return; }
    if (p !== cand) { cand = p; since = t; return; }
    if (t - since < 450 || p === pose) return;
    const first = pose === null; pose = p;
    if (first && p === 'portrait') return;   // the game just opened sideways by itself: leave it until the phone turns
    go(p);
  };
  addEventListener('devicemotion', f); return () => { drop(); removeEventListener('devicemotion', f); };
}
/** Refresh (26 Dec 2026; the user: "instead of reentering after closing phone can just press it to update and go on").
 *  First a new connection without leaving the game (30 Dec 2026); true = the server answered. If it doesn't, or the
 *  devices are out of step (hard), the app loads again and opens this same game. A move that was still being sent is
 *  kept by the database. The screen goes back to sideways / full screen at the first tap. */
export async function refreshGame(gid, api, hard) {
  if (navigator.onLine === false) { alert('No internet right now. The game goes on by itself as soon as you are connected.'); return false; }
  if (!hard && api?.fresh && await api.fresh(gid).catch(() => false)) return true;
  try { sessionStorage.setItem('deckscan.back', JSON.stringify({ full: fullOn(), land: landscape() })); } catch {}
  history.replaceState(null, '', location.pathname + location.search + '#play=' + gid); location.reload();
  return false;
}
function afterRefresh() {
  let b = null; try { b = JSON.parse(sessionStorage.getItem('deckscan.back') || 'null'); sessionStorage.removeItem('deckscan.back'); } catch {}
  if (!b?.full || !coarse()) return;
  const again = () => { removeEventListener('pointerup', again, true); const el = document.documentElement, lock = () => screen.orientation?.lock?.(b.land ? 'landscape' : 'portrait').catch(() => {}); if (!fullOn() && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(lock, lock); else lock(); };
  addEventListener('pointerup', again, true);
}

export function leaveSideways() { homeOrientation(); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); }
const inApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** Outside a game (23 Dec 2026; the user wanted the whole app sideways on tablets): the installed app may now turn
 *  (manifest "orientation": "any"). Tablets (shorter screen side 600+ px: Galaxy Tab, iPads) turn freely; phones
 *  stay upright outside Play online, as before. iPads ignore locking, which is fine. */
const isTablet = () => Math.min(screen.width, screen.height) >= 600;
export function homeOrientation() {
  try { if (isTablet()) screen.orientation?.unlock?.(); else if (inApp()) screen.orientation?.lock?.('portrait').catch(() => {}); } catch {}
}

/** Invites to online games that are waiting for me (listened to app-wide for the ☰ badge and a toast). */
export const invites = { list: [], subs: new Set(), on(f) { this.subs.add(f); return () => this.subs.delete(f); }, set(l) { this.list = l; this.subs.forEach(f => f(l)); } };
let invOff = null, invUid = null;
export function watchInvites() {
  (globalThis.__onlineFake ? Promise.resolve(globalThis.__onlineFake) : onlineDb()).then(api => {
    const uid = api?.uid() || null;
    if (uid === invUid) return;
    invOff?.(); invOff = null; invUid = uid; invites.set([]);
    if (uid && api.watchInvites) invOff = api.watchInvites(l => invites.set(l));
  }).catch(() => {});
}
const forget = id => { const s = ls.get(); s.games = (s.games || []).filter(x => x.id !== id); if (s.cur === id) delete s.cur; ls.set(s); removed('onlineGames', id); };
/** Deletes a game for both players (moves and all). If the database won't (e.g. it's someone else's game), it's
 *  still taken off this phone's list. */
export async function deleteGame(api, id, running, after) {
  if (!confirm(running ? 'Delete this game? It ends the game for both of you and can\'t be undone.' : 'Delete this game? It can\'t be undone.')) return false;
  try { await api.deleteGame(id); } catch {}
  for (const p of api.people?.() || []) api.unInvite?.(p.uid, id).catch(() => {});
  forget(id); after?.();
  return true;
}
/** A game id from a pasted link or code. */
/** Log lines without the leading emoji the engine writes (🎲 ⚔️ 💥 …): plain text reads calmer. */
const clean = t => String(t).replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '');
const parseCode = t => parsePlay(t) || (String(t || '').trim().match(/^[A-Za-z0-9]{20}$/) || [])[0] || null;

// ───────────────────────── the section ─────────────────────────
export function OnlineView() {
  const [sy, setSy] = useState(sync.status);
  useEffect(() => sync.on(() => setSy(sync.status)), []);
  const [api, setApi] = useState(null);
  useEffect(() => { (globalThis.__onlineFake ? Promise.resolve(globalThis.__onlineFake) : onlineDb()).then(setApi); }, [sy]);   // __onlineFake: local two-page tests
  const [gid, setGid] = useState(() => parsePlay(location.hash) || null);
  const [solo, setSolo] = useState(null);
  useEffect(() => { const h = () => { const id = parsePlay(location.hash); if (id) setGid(id); }; addEventListener('hashchange', h); addEventListener('deckscan:play', h); return () => { removeEventListener('hashchange', h); removeEventListener('deckscan:play', h); }; }, []);
  useEffect(() => { const id = sessionStorage.getItem('deckscan.playLink'); if (id) { sessionStorage.removeItem('deckscan.playLink'); setGid(id); } }, []);
  const uid = api?.uid();
  useEffect(() => { if (!gid) leaveSideways(); }, [gid]);
  useEffect(() => () => leaveSideways(), []);
  if (sync.status === 'off' && !globalThis.__onlineFake) return html`<main class="page tab-online"><p class="muted">Online play needs the app's sync (Firebase), which isn't set up here.</p></main>`;
  if (!uid) return html`<main class="page tab-online"><h2>Play online</h2><p>Sign in with Google first (Settings → Sign in), so your friend's phone can find the game. They need to be signed in too.</p></main>`;
  if (gid) return html`<${GameRoom} key=${gid} api=${api} uid=${uid} gid=${gid} onOpen=${id => { setGid(id); history.replaceState(null, '', '#online'); }} onLeave=${() => { setGid(null); history.replaceState(null, '', '#online'); }} />`;
  if (solo?.mtg) return html`<${MtgSolo} key=${'m' + solo.n} deck=${solo.deck} resume=${solo.resume} onAgain=${d => setSolo(x => ({ mtg: true, deck: d, n: x.n + 1 }))} onLeave=${() => { setSolo(null); leaveSideways(); }} />`;
  if (solo) return html`<${SoloRoom} key=${solo.n} deck=${solo.deck} foe=${solo.foe} resume=${solo.resume} realApi=${api} onAgain=${doc => setSolo(x => (doc.bot ? { deck: doc.decks[0], foe: doc.decks[1], n: x.n + 1 } : { ...x, n: x.n + 1 }))} onLeave=${() => { setSolo(null); leaveSideways(); }} />`;
  return html`<${Lobby} api=${api} uid=${uid} onSolo=${(d, x) => setSolo({ deck: d, n: 1, ...x })} onOpen=${id => { setGid(id); history.replaceState(null, '', '#online'); }} />`;
}

/** Table look: your table (only you see it, on all your devices) and your card back (she sees it on your face-down cards). */
function Look({ api, onChange }) {
  const [open, setOpen] = useState(false);
  const [mat, setMat] = useState(undefined);
  const [busy, setBusy] = useState('');
  const uid = api?.uid?.();
  useEffect(() => { if (open && mat === undefined) loadMat(api, uid).then(m => setMat(m || null)); }, [open]);
  const pickMat = async e => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    setBusy('Preparing…');
    try {
      const m = await splitMat(f);
      if (m.a.length > 900000 || m.b.length > 900000) throw new Error('the picture is too big after shrinking');
      setBusy('Saving…'); await api.setMat(m); matCache.set(uid, Promise.resolve(m)); setMat(m); setBusy('');
    } catch (err) { setBusy(''); alert('Could not use that picture: ' + err.message); }
  };
  const gear = useGear(), [gBusy, setGBusy] = useState('');
  useEffect(() => { if (open) loadGear(api); }, [open]);
  const pickGear = async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setGBusy('Saving…'); try { await saveGear(api, f); } catch (err) { alert('Could not use that file: ' + err.message); } setGBusy(''); };
  const set = (k, v) => { const s = ls.get(); s[k] = v; ls.set(s); prefsChanged(); onChange?.(); };
  return html`<div class="ol-record"><div class="row"><h4 class="grow">Look</h4><button class="btn small" onClick=${() => setOpen(!open)}>${open ? 'Done' : 'Change'}</button></div>
    <div class="small muted">Table: ${THEMES.find(t => t[0] === myTheme())?.[1]} · Card back: ${BACKS.find(b => b[0] === myBack())?.[1]}</div>
    ${open && html`<div class="small" style="margin-top:8px">Table (only you see it)</div>
      <div class="ol-themes">${THEMES.map(([k, l]) => html`<button class=${cx('ol-theme', myTheme() === k && 'on')} data-table=${k} onClick=${() => set('theme', k)}><span>${l}</span></button>`)}</div>
      <div class="small" style="margin-top:8px">Card back (she sees it on your face-down cards)</div>
      <div class="ol-backs">${BACKS.map(([k, l]) => html`<button class=${cx('ol-backpick', myBack() === k && 'on')} onClick=${() => set('back', k)}><span class="ol-backprev"><${Back} b=${k} /></span><span class="small">${l}</span></button>`)}</div>
      ${api?.setMat && html`<div class="small" style="margin-top:10px">Playmat (online games, both phones)</div>
        ${mat && html`<div class="ol-matprev"><div><img src=${mat.b} style="transform:rotate(180deg)" alt="" /><span class="small muted">their side</span></div><div><img src=${mat.a} alt="" /><span class="small muted">your side</span></div></div>`}
        <p class="small muted">Pick the 2-player playmat picture (both sides in one, the top half upside down). Your side is the bottom half; it shows under you, and the top half under the other player — on both phones. Kept private: only people linked to your library can see it.</p>
        <label class="btn">${busy || (mat ? 'Change playmat picture' : 'Load our 2-player playmat')}<input type="file" accept="image/*" hidden disabled=${!!busy} onChange=${pickMat} /></label>
        ${mat && html`<button class="btn" onClick=${async () => { if (!confirm('Remove the playmat from online games?')) return; await api.removeMat().catch(() => {}); matCache.delete(uid); setMat(null); }}>Remove playmat</button>`}`}
      ${api?.setGear && html`<div class="small" style="margin-top:12px">Gear holograms ${gear ? '(loaded)' : ''}</div>
        <p class="small muted">Equipped Gear shows as a hologram on the whole card. Pick the file "Deckscan gear holograms.json" once. Kept private like the playmat: people linked to your library see them too, without loading anything.</p>
        <label class="btn">${gBusy || (gear ? 'Change the gear pictures' : 'Load the gear pictures')}<input type="file" accept=".json,application/json" hidden disabled=${!!gBusy} onChange=${pickGear} /></label>
        ${gear && html`<button class="btn" onClick=${() => { const s = ls.get(); s.gearFx = !gearOn(); ls.set(s); onChange?.(); setGBusy(''); }}>Gear holograms: ${gearOn() ? 'on' : 'off'}</button>`}`}`}
  </div>`;
}

/** Solo deck test: your deck against a practice dummy (same deck) that always passes. Runs on this phone only. */
const CP_SOLO = 'deckscan.cpSolo';
const savedCp = () => { try { const x = JSON.parse(localStorage.getItem(CP_SOLO) || 'null'); return x?.doc?.v === ENGINE_V ? x : null; } catch { return null; } };
function SoloRoom({ deck, foe, resume, realApi, onAgain, onLeave }) {
  const kept = useMemo(() => (resume ? savedCp() : null), []);
  const [acts, setActs] = useState(kept?.acts || []);
  const doc = useMemo(() => kept?.doc || (foe ? { v: ENGINE_V, seed: rid(16), uids: ['solo-me', 'solo-bot'], names: [(sync.user?.displayName || 'You').split(' ')[0], 'Computer'], decks: [deckData(deck), deckData(foe)], timer: 0, backs: [myBack(), 'arasaka'], solo: true, bot: true } : { v: ENGINE_V, seed: rid(16), uids: ['solo-me', 'solo-bot'], names: [(sync.user?.displayName || 'You').split(' ')[0], 'Practice dummy'], decks: [deckData(deck), deckData(deck)], timer: 0, backs: [myBack(), 'cp'], solo: true }), []);
  useEffect(() => { if (doc.bot) try { localStorage.setItem(CP_SOLO, JSON.stringify({ doc, acts })); } catch {} }, [acts.length]);
  const api = useMemo(() => ({ uid: () => 'solo-me', name: () => doc.names[0], people: () => [], getGear: realApi?.getGear, gearUids: () => [realApi?.uid?.(), ...(realApi?.people?.() || []).map(p => p.uid)], getMat: u => (u === 'solo-me' && realApi?.getMat ? loadMat(realApi, realApi.uid()) : Promise.resolve(null)), update: async () => {}, deleteGame: async () => {}, invite: async () => {},
    push: async (id, n, data) => setActs(a => (a.length === n ? [...a, { id: String(n).padStart(6, '0'), ...data }] : a)) }), []);
  return html`<${Table} api=${api} uid="solo-me" gid="solo" doc=${doc} acts=${acts} me=${0} link="ok" onAgain=${() => onAgain(doc)} onOpen=${() => {}} onLeave=${() => { if (doc.bot && acts.some(a => a.concede != null)) localStorage.removeItem(CP_SOLO); onLeave(); }} />`;
}

function deckData(d) { return { name: d.name, legends: [...(d.legends || [])], main: { ...d.main } }; }
function legalDecks() {
  return Object.values(store.state.decks).filter(d => d.game === 'cyberpunk').map(d => ({ d, ok: checkDeck(d).checks.every(c => c.ok || /tournament/i.test(c.text)) })).sort((a, b) => b.ok - a.ok || a.d.name.localeCompare(b.d.name));
}
function DeckPick({ title, onPick, onClose, extra }) {
  const last = ls.get().lastDeck;
  const list = legalDecks().sort((a, b) => (b.d.name === last) - (a.d.name === last));
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="sheet ol-sheet">
    <div class="sheet-head"><b class="grow">${title}</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>
    ${!list.length && html`<p class="muted">You have no Cyberpunk decks yet. Make one in Decks first.</p>`}
    ${extra && html`<button class="ol-deck" onClick=${extra.go}><b>${extra.t}</b><span class="small muted">${extra.s}</span></button>`}
    ${list.map(({ d, ok }) => html`<button class=${cx('ol-deck', !ok && 'bad')} disabled=${!ok} onClick=${() => onPick(d)}><b>${d.name}${d.name === last ? html` <span class="small ol-last">· last used</span>` : ''}</b><span class="small muted">${ok ? `${Object.values(d.main).reduce((a, b) => a + b, 0)} cards` : 'not a legal deck (needs 3 Legends + 40–50 cards)'}</span></button>`)}
  </div></div>`;
}

function Lobby({ api, uid, onOpen, onSolo }) {
  const [pick, setPick] = useState(false);
  const [soloPick, setSoloPick] = useState(false);
  const [spot, setSpot] = useState(false);
  const [vsPick, setVsPick] = useState(null);   // against the computer: true = my deck, then { deck } = the computer's
  const [busy, setBusy] = useState(false);
  const [inv, setInv] = useState(invites.list);
  useEffect(() => invites.on(setInv), []);
  const [code, setCode] = useState('');
  const [, redraw] = useState(0);
  // games, record or table settings arrived from another device
  useEffect(() => { const f = () => redraw(n => n + 1); addEventListener('deckscan:online-lists', f); return () => removeEventListener('deckscan:online-lists', f); }, []);
  const saved = ls.get().games || [];
  // the same Cyberpunk / Magic choice as everywhere in the app, so the look changes with it (it had its own until 30 Dec 2026)
  useState(() => { const v = ls.get(); if (v.lobby) { const g = v.lobby === 'mtg' ? 'mtg' : 'cyberpunk'; delete v.lobby; ls.set(v); if (store.state.settings.game !== g) setTimeout(() => store.set({ game: g })); } });
  const mtg = store.state.settings.game === 'mtg', setGame = k => store.set({ game: k === 'mtg' ? 'mtg' : 'cyberpunk' }), soloGame = mtg ? savedSolo() : savedCp();
  const delAllOver = async () => {
    const over = saved.filter(x => x.over); if (!over.length || !confirm(`Delete ${over.length} finished game${over.length > 1 ? 's' : ''}? It can't be undone.`)) return;
    for (const x of over) { try { await api.deleteGame(x.id); } catch {} forget(x.id); }
    redraw(n => n + 1);
  };
  const openCode = t => { const id = parseCode(t); if (id) onOpen(id); else alert("That isn't a Deckscan game link or code."); };
  const paste = async () => { try { const t = await navigator.clipboard.readText(); setCode(t); if (parseCode(t)) openCode(t); } catch { alert('Long-press the box and choose Paste.'); } };
  const create = async d => {
    goSideways();
    setBusy(true); setPick(false);
    const id = rid(20);
    try {
      await api.create(id, { ...(mtg ? { game: 'mtg' } : {}), v: mtg ? MTG_DOC_V : ENGINE_V, seed: rid(16), created: Date.now(), status: 'open', uids: [uid], names: [api.name()], decks: [mtg ? mtgDeckData(d) : deckData(d)], timer: ls.get().timer || 0, backs: [mtg ? myMtgBack() : myBack()] });
      const v = ls.get(); if (!mtg) v.lastDeck = d.name; ls.set(v); prefsChanged();
      remember(id, { deck: d.name, host: true, ...(mtg ? { game: 'mtg' } : {}) }); onOpen(id);
    } catch (e) { alert('Could not create the game: ' + e.message); }
    setBusy(false);
  };
  return html`<main class="page tab-online">
    <h2>Play online</h2>
    ${inv.map(x => html`<div class="ol-invite"><div class="grow"><b>${x.name || 'A friend'} invites you to play</b><div class="small muted">${x.deck ? `Their deck: ${x.deck} · ` : ''}${new Date(x.at).toLocaleString()}</div></div>
      <button class="btn primary" onClick=${() => { goSideways(); onOpen(x.gid || x.id); }}>Join</button><button class="icon-btn" aria-label="Dismiss" onClick=${() => api.dropInvite(x.id).catch(() => {})}>✕</button></div>`)}
    <div class="mg-which"><button class=${mtg ? '' : 'on'} onClick=${() => setGame('cp')}>Cyberpunk TCG</button><button class=${mtg ? 'on' : ''} onClick=${() => setGame('mtg')}>Magic</button></div>
    <p class="muted">${mtg ? 'Magic (Commander, 40 life) for two, each on your own phone or PC. The app does all the rules. Six decks: the four Warhammer 40,000 ones, Avengers Assemble and Cute Cats.' : 'Cyberpunk TCG against a friend on their own phone or PC, full official rules. You see your hand and both fields; every card effect is done by the app.'}</p>
    <button class="btn primary big" disabled=${busy} onClick=${() => setPick(true)}>＋ New online game</button>
    <div class="row gap ol-timer-pick"><span class="small">Turn timer</span>${TIMERS.map(([t, l]) => html`<button class=${cx('chip', (ls.get().timer || 0) === t && 'on')} onClick=${() => { const v = ls.get(); v.timer = t; ls.set(v); prefsChanged(); redraw(n => n + 1); }}>${l}</button>`)}</div>
    <p class="small muted">Then invite your friend: it pops up in their Deckscan app (or send them the link).</p>
    ${mtg && html`${soloGame && html`<button class="btn" onClick=${() => { goSideways(); onSolo(null, { mtg: true, resume: true }); }}>Continue against the computer</button>`}
      <button class="btn" onClick=${() => setSoloPick(true)}>Play against the computer</button>
      <p class="small muted">Good for learning the decks. The game is kept on this device only.</p>`}
    <${Record} game=${mtg ? 'mtg' : 'cp'} />
    ${mtg ? html`<${MtgLook} onChange=${() => redraw(n => n + 1)} />` : html`<${Look} api=${api} onChange=${() => redraw(n => n + 1)} />
    <button class="btn" onClick=${() => setSpot(true)}>Cyberpunk music on Spotify</button>`}
    ${spot && html`<${SpotifySheet} onClose=${() => setSpot(false)} />`}
    ${!mtg && html`<div class="ol-vsrow">${soloGame && html`<button class="btn primary" onClick=${() => { goSideways(); onSolo(null, { resume: true }); }}>Continue against the computer</button>`}
      <button class="btn" onClick=${() => setVsPick(true)}>Play against the computer</button></div>
      <p class="small muted">It plays by itself and tries to win. You pick both decks. The game is kept on this device only.</p>
      ${vsPick === true && html`<${DeckPick} title="Your deck" onPick=${d => setVsPick({ deck: d })} onClose=${() => setVsPick(null)} />`}
      ${vsPick?.deck && html`<${DeckPick} title="The computer's deck" extra=${{ t: 'Surprise me', s: 'one of your other decks', go: () => { const L = legalDecks().filter(x => x.ok && x.d.name !== vsPick.deck.name), f = (L[Math.floor(Math.random() * L.length)] || { d: vsPick.deck }).d; setVsPick(null); goSideways(); onSolo(vsPick.deck, { foe: f }); } }} onPick=${f => { const d = vsPick.deck; setVsPick(null); goSideways(); onSolo(d, { foe: f }); }} onClose=${() => setVsPick(null)} />`}`}
    ${!mtg && html`<button class="btn" onClick=${() => setSoloPick(true)}>Solo deck test</button>
    <p class="small muted">Play your deck alone against a practice dummy that just passes — for testing openings and combos. Nothing is saved.</p>`}
    ${soloPick && mtg && html`<${MtgDeckPick} title="Play with which deck?" onPick=${d => { setSoloPick(false); goSideways(); onSolo(d, { mtg: true }); }} onClose=${() => setSoloPick(false)} />`}
    ${soloPick && !mtg && html`<${DeckPick} title="Test which deck?" onPick=${d => { setSoloPick(false); goSideways(); onSolo(d); }} onClose=${() => setSoloPick(false)} />`}
    <h4>Got a link?</h4>
    <div class="row gap ol-code"><input class="grow" placeholder="Paste the game link or code" value=${code} onInput=${e => setCode(e.target.value)} onKeyDown=${e => e.key === 'Enter' && openCode(code)} />
      ${code ? html`<button class="btn primary" onClick=${() => openCode(code)}>Open</button>` : html`<button class="btn" onClick=${paste}>Paste</button>`}</div>
    ${saved.length > 0 && html`<div class="row"><h4 class="grow">Your online games</h4>${saved.some(x => x.over) && html`<button class="btn small" onClick=${delAllOver}>Delete finished</button>`}</div>
      ${saved.map(s => html`<div class="ol-game"><button class="lib-row grow" onClick=${() => { if (!s.over) goSideways(); onOpen(s.id); }}><div class="grow left"><div class="name">${s.vs ? `vs ${s.vs}` : 'Waiting for a rival'}</div><div class="small muted">${s.game === 'mtg' ? 'Magic · ' : ''}${s.deck || ''} · ${new Date(s.at).toLocaleString()}</div></div><span class="small">${s.over ? 'Over' : 'Open ›'}</span></button>
        <button class="icon-btn" aria-label="Delete this game" onClick=${() => deleteGame(api, s.id, !s.over && !!s.vs).then(ok => ok && redraw(n => n + 1))}>Delete</button></div>`)}`}
    ${pick && mtg && html`<${MtgDeckPick} title="Play which deck?" onPick=${create} onClose=${() => setPick(false)} />`}
    ${pick && !mtg && html`<${DeckPick} title="Play which deck?" onPick=${create} onClose=${() => setPick(false)} />`}
  </main>`;
}

/** What the stats need from a finished game: who started, and the three cards that did the most.
 *  Cyberpunk: Gigs stolen + fights won. Magic: damage to the rival. */
export function gameFacts(g, me) {
  const m = new Map(), add = (u, n) => { const o = g.objs[u]; if (o && !o.tok) m.set(o.id, (m.get(o.id) || 0) + n); };
  for (const f of g.fxs) {
    if (f.k === 'steal' && f.p === me) add(f.uid, 1);
    else if (f.k === 'fight') { const w = f.aWins ? f.a : f.dWins ? f.d : null; if (w && g.objs[w].owner === me) add(w, 1); }
    else if (f.k === 'dmg' && f.p === 1 - me && g.objs[f.src]?.owner === me) add(f.src, f.d);
  }
  return { first: g.fxs.find(f => f.k === 'turn')?.p === me ? 1 : 0, top: [...m].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ id, n })) };
}
/** Your online results (kept in your account, also after games are deleted): per rival, per deck, the latest few. */
function Record({ game = 'cp' }) {
  const [open, setOpen] = useState(false);
  const every = (ls.get().results || []).filter(r => (r.game || 'cp') === game), res = every.filter(r => !r.ai), ai = every.filter(r => r.ai);
  if (!every.length) return null;
  const sum = L => { const t = { W: 0, L: 0, T: 0 }; for (const r of L) t[r.res]++; return t; }, wl = L => { const t = sum(L); return `${t.W}–${t.L}${t.T ? `–${t.T}` : ''}`; }, pc = L => { const t = sum(L), n = t.W + t.L; return n ? Math.round(100 * t.W / n) : 0; };
  const by = (L, k) => { const m = new Map(); for (const r of L) { const x = k(r) || '?'; m.has(x) ? m.get(x).push(r) : m.set(x, [r]); } return [...m].sort((a, b) => b[1].length - a[1].length); };
  const rounds = L => { const x = L.filter(r => r.turns); return x.length ? Math.round(x.reduce((a, r) => a + r.turns, 0) / x.length / 2) : 0; };
  const best = L => { const m = new Map(); for (const r of L) for (const t of r.top || []) m.set(t.id, (m.get(t.id) || 0) + t.n); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 3); };
  const what = game === 'mtg' ? n => `${n} damage` : n => `${n} × stole a Gig or won a fight`;
  const started = L => { const x = L.filter(r => r.first != null), a = x.filter(r => r.first), b = x.filter(r => !r.first); return x.length ? `Going first ${wl(a)}, second ${wl(b)}` : ''; };
  const Deck = ([name, L]) => { const top = best(L), s = started(L); return html`<div class="ol-stat-deck"><div class="row"><b class="grow">${name}</b><b>${wl(L)}</b><span class="small muted">${pc(L)}%</span></div>
    <div class="ol-stat-bar"><i style=${{ width: pc(L) + '%' }}></i></div>
    ${by(L, r => r.theirDeck).map(([d, M]) => html`<div class="row small ol-stat-vs"><span class="grow">against ${d}</span><b>${wl(M)}</b></div>`)}
    <div class="small muted">${[rounds(L) ? `${rounds(L)} rounds on average` : '', s].filter(Boolean).join(' · ')}</div>
    ${top.length > 0 && html`<div class="ol-stat-top">${top.map(([id, n], i) => html`<button onClick=${() => peek(id)}>${game === 'mtg' ? html`<${MPic} id=${id} />` : html`<${Pic} id=${id} />`}<span class="small">${i === 0 ? html`<b>Best card</b><br />` : ''}${db.cardById.get(id)?.n || ''}<br /><span class="muted">${what(n)}</span></span></button>`)}</div>`}</div>`; };
  return html`<div class="ol-record">
    <div class="row"><h4 class="grow">Your record</h4><button class="btn small" onClick=${() => setOpen(!open)}>${open ? 'Less' : 'Stats'}</button></div>
    <div class="ol-rec-row">${by(res, r => r.vs).map(([k, L]) => html`<span class="ol-rec">vs ${k.split(' ')[0]}: <b>${wl(L)}</b></span>`)}${ai.length > 0 && html`<span class="ol-rec">vs the computer: <b>${wl(ai)}</b></span>`}</div>
    ${open && html`${by(res, r => r.myDeck).map(Deck)}
      ${ai.length > 0 && html`<h4>Against the computer</h4>${by(ai, r => r.myDeck).map(Deck)}`}
      ${every.some(r => !r.top) && html`<p class="small muted">Best cards and who went first are counted from 26 December on.</p>`}
      <h4>Latest games</h4>
      ${every.slice(0, 12).map(r => html`<div class="ol-res small"><b class=${r.res === 'W' ? 'win' : r.res === 'L' ? 'loss' : ''}>${r.res === 'W' ? 'Won' : r.res === 'L' ? 'Lost' : 'Tie'}</b> vs ${r.vs} · ${r.myDeck} vs ${r.theirDeck} · ${r.turns ? `${Math.ceil(r.turns / 2)} rounds · ` : ''}${new Date(r.at).toLocaleDateString()}${r.reason ? html`<div class="muted">${r.reason}</div>` : ''}</div>`)}`}
  </div>`;
}

// ───────────────────────── a game ─────────────────────────
function GameRoom({ api, uid, gid, onOpen, onLeave }) {
  const [doc, setDoc] = useState(undefined);
  const [acts, setActs] = useState([]);
  useEffect(() => api.watchGame(gid, setDoc), [gid]);
  useEffect(() => afterRefresh(), []);
  // a game of the other card game opened by an invite or link: the app follows
  useEffect(() => { if (!doc) return; const g = doc.game === 'mtg' ? 'mtg' : 'cyberpunk'; if (store.state.settings.game !== g && (g === 'mtg' || store.state.settings.game)) store.set({ game: g }); }, [doc?.game, !!doc]);
  const isPlayer = !!doc?.uids?.includes(uid);
  const [link, setLink] = useState('ok');
  useEffect(() => {
    if (!isPlayer) return;
    let off = null, dead = false, t = null, tries = 0;
    const sub = () => {
      off = api.watchActions(gid, l => { tries = 0; setLink('ok'); setActs(l); }, () => {
        try { off?.(); } catch {} off = null;
        if (dead) return;
        setLink('retry'); t = setTimeout(sub, Math.min(8000, 600 * 2 ** tries++));
      });
    };
    sub();
    return () => { dead = true; clearTimeout(t); try { off?.(); } catch {} };
  }, [gid, isPlayer]);
  // Back after the screen was off, or the internet came back: a new connection by itself, no need to leave the game
  useEffect(() => {
    if (!isPlayer || !api.fresh) return;
    let hid = 0;
    const again = () => { if (navigator.onLine !== false) api.fresh(gid).then(ok => { if (ok) setLink('ok'); }).catch(() => {}); };
    const vis = () => { if (document.hidden) hid = Date.now(); else if (hid && Date.now() - hid > 5000) { hid = 0; again(); } };
    const lost = () => setLink('retry');
    document.addEventListener('visibilitychange', vis); addEventListener('online', again); addEventListener('offline', lost);
    return () => { document.removeEventListener('visibilitychange', vis); removeEventListener('online', again); removeEventListener('offline', lost); };
  }, [gid, isPlayer]);
  // a game that was deleted: off this phone's list too, and any invite to it
  useEffect(() => { if (doc === null) { forget(gid); api.dropInvite?.(gid).catch(() => {}); } }, [doc === null]);
  const [joinPick, setJoinPick] = useState(false);
  // an invite to this game is used up once I've joined it, or once someone else has
  const full = doc?.uids?.length === 2, host = doc?.uids?.[0] === uid;
  useEffect(() => { if (full && !host) api.dropInvite?.(gid).catch(() => {}); }, [full, host]);
  if (doc === undefined) return html`<main class="page tab-online"><p class="muted">Loading the game…</p></main>`;
  if (doc === null) return html`<main class="page tab-online"><p>This game was deleted, or it doesn't exist.</p><button class="btn" onClick=${onLeave}>Back</button></main>`;
  const me = doc.uids.indexOf(uid);
  if (doc.uids.length < 2) {
    if (me === 0) return html`<main class="page tab-online"><h2>Waiting for your rival</h2>
      <${InviteButtons} api=${api} uid=${uid} gid=${gid} doc=${doc} />
      <p>${api.people?.().length ? 'Or send' : 'Send'} this link. When they open it and pick a deck, the game starts here by itself.</p>
      <div class="ol-link">${playLink(gid)}</div>
      <div class="row gap"><button class="btn primary" onClick=${() => navigator.share ? navigator.share({ text: `Play ${isMtgDoc(doc) ? 'Magic' : 'Cyberpunk TCG'} with me in Deckscan:\n${playLink(gid)}` }).catch(() => {}) : navigator.clipboard.writeText(playLink(gid))}>Send link</button>
      <button class="btn" onClick=${() => navigator.clipboard.writeText(playLink(gid))}>Copy link</button></div>
      <p class="small muted">Your deck: ${doc.decks[0]?.name}</p><button class="btn" onClick=${onLeave}>Back</button>
      <button class="btn bad" onClick=${() => deleteGame(api, gid, false, onLeave)}>Cancel this game</button></main>`;
    const join = async d => {
      goSideways();
      setJoinPick(false);
      if (!isMtgDoc(doc)) { const v = ls.get(); v.lastDeck = d.name; ls.set(v); prefsChanged(); }
      try { await api.update(gid, { uids: [doc.uids[0], uid], names: [doc.names[0], api.name()], decks: [doc.decks[0], isMtgDoc(doc) ? mtgDeckData(d) : deckData(d)], ...(isMtgDoc(doc) ? { v: MTG_DOC_V } : {}), status: 'playing', started: Date.now(), backs: [doc.backs?.[0] || 'cp', isMtgDoc(doc) ? myMtgBack() : myBack()] }); remember(gid, { deck: d.name, vs: doc.names[0], ...(isMtgDoc(doc) ? { game: 'mtg' } : {}) }); api.dropInvite?.(gid).catch(() => {}); }
      catch (e) { alert('Could not join: ' + e.message); }
    };
    return html`<main class="page tab-online"><h2>${doc.names[0]} invites you to play</h2>
      <p>${isMtgDoc(doc) ? 'Magic (Commander)' : 'Cyberpunk TCG'}, full rules, each on your own phone.${doc.timer ? ` Turn timer: ${TIMERS.find(t => t[0] === doc.timer)?.[1] || doc.timer + ' s'}.` : ''}</p>
      ${!inApp() && html`<p class="small muted">Opened in the browser? You can play right here. In the Deckscan app it works too: Play online → paste the link.</p>`}
      <button class="btn primary big" onClick=${() => setJoinPick(true)}>Pick a deck and join</button>
      <button class="btn" onClick=${onLeave}>Not now</button>
      ${joinPick && isMtgDoc(doc) && html`<${MtgDeckPick} title="Join with which deck?" onPick=${join} onClose=${() => setJoinPick(false)} />`}
      ${joinPick && !isMtgDoc(doc) && html`<${DeckPick} title="Join with which deck?" onPick=${join} onClose=${() => setJoinPick(false)} />`}</main>`;
  }
  if (me < 0) { return html`<main class="page tab-online"><p>This game already started between ${doc.names.join(' and ')}.</p><button class="btn" onClick=${onLeave}>Back</button></main>`; }
  if (isMtgDoc(doc) && mtgDocOk(doc)) {
    if (doc.decks.some(d => !d.commander)) return html`<main class="page tab-online"><p>${doc.names[1]} joined with an older version of the app, so there is no Magic deck. Ask them to close and reopen Deckscan, then start a new game.</p><button class="btn" onClick=${onLeave}>Back</button><button class="btn bad" onClick=${() => deleteGame(api, gid, false, onLeave)}>Delete this game</button></main>`;
    return html`<${MtgTable} api=${api} uid=${uid} gid=${gid} doc=${doc} acts=${acts} me=${me} link=${link} onOpen=${onOpen} onLeave=${onLeave} />`;
  }
  if (isMtgDoc(doc) || (doc.v !== ENGINE_V && doc.v !== 2)) return html`<main class="page tab-online"><p>This game was made with a ${doc.v > (isMtgDoc(doc) ? MTG_DOC_V : ENGINE_V) ? 'newer' : 'older'} version of the app. ${doc.v > (isMtgDoc(doc) ? MTG_DOC_V : ENGINE_V) ? 'Close and reopen the app to update, then open it again.' : "It can't be continued."}</p><button class="btn" onClick=${onLeave}>Back</button></main>`;
  return html`<${Table} api=${api} uid=${uid} gid=${gid} doc=${doc} acts=${acts} me=${me} link=${link} onOpen=${onOpen} onLeave=${onLeave} />`;
}

/** "Invite <name>" for everyone linked through the shared library: the invite pops up in their app. */
function InviteButtons({ api, uid, gid, doc }) {
  const people = api.people?.() || [];
  const [sent, setSent] = useState({});
  if (!people.length) return null;
  const send = async p => {
    setSent(x => ({ ...x, [p.uid]: 'sending' }));
    try { await api.invite(p.uid, gid, { from: uid, name: doc.names[0], gid, deck: (isMtgDoc(doc) ? 'Magic, ' : '') + (doc.decks[0]?.name || ''), at: Date.now() }); setSent(x => ({ ...x, [p.uid]: 'ok' })); }
    catch (e) { setSent(x => ({ ...x, [p.uid]: null })); alert('Could not send the invite: ' + e.message); }
  };
  return html`<div class="ol-invites">${people.map(p => html`<button class=${cx('btn big', sent[p.uid] === 'ok' ? '' : 'primary')} disabled=${!!sent[p.uid]} onClick=${() => send(p)}>${sent[p.uid] === 'ok' ? `Invited ${p.name}, it pops up in their app` : sent[p.uid] ? 'Sending…' : `Invite ${p.name}`}</button>`)}</div>`;
}

/** Keeps a Game in step with the action log. Catches up at once when a game opens; after that the rival's
 *  moves are shown one at a time (so each one can be seen and animated), your own at once. */
/** Undo (21 Dec 2026; the user: "add back button, back action if made a mistake… who cares its a friends game").
 *  An undo is an ordinary move { who, ans: { undo: k } }: it takes back every move from position k (in the list of
 *  moves still standing) on. Both phones rebuild the game from the log without them. The dice and shuffles come from
 *  the game's seed, so doing the same thing again gives the same result. */
const isUndo = a => a && a.ans && typeof a.ans === 'object' && !Array.isArray(a.ans) && a.ans.undo != null;
export function standing(list) { const out = []; for (const a of list) { if (isUndo(a)) out.length = Math.min(out.length, a.ans.undo); else out.push(a); } return out; }
export function useGame(doc, acts, me, make) {
  const ref = useRef(null);
  const timer = useRef(null);
  const skipNow = useRef(false), stepRef = useRef(null);
  const [, bump] = useState(0);
  const lib = useMemo(() => ({ cards: db.cardById, scripts: SCRIPTS }), []);
  useEffect(() => {
    const fresh = () => ({ g: make ? make(doc) : new Game({ v: doc.v, seed: doc.seed, players: doc.decks.map((d, i) => ({ name: doc.names[i], legends: d.legends, main: d.main })) }, lib), n: 0, err: null, warm: false, kinds: [], marks: [] });
    // one standing move: check it, play it, remember what kind of move it was (for Undo) and when (for the log)
    const apply = (st, a, i) => {
      if (doc.uids[a.who ?? a.concede] !== a.by) return 'A move came from the wrong player.';
      if (a.concede != null) { st.g.concede(a.concede); st.kinds.push({ concede: true }); }
      else if (a.h && a.h !== st.g.stateHash()) return `Your phones got out of step at move ${i + 1}.`;
      else {
        const ak = st.g.ask, kind = { who: a.who, type: ak?.type, turnN: st.g.turnN, o: ak?.type === 'main' ? ak.options[a.ans] : null, at: a.at };
        const ob = kind.o?.uid && st.g.objs[kind.o.uid]; if (ob) kind.nm = st.g.short ? st.g.short(ob) : st.g.name(ob);   // its name then, for "Go back"
        const e = st.g.act(a.who, a.ans); if (e) return `Move ${i + 1} was refused: ${e}`;
        st.kinds.push(kind);
      }
      st.marks.push({ n: st.g.seq, at: a.at || Date.now() });
      if (st.g.turnN !== st.turnN) { st.turnN = st.g.turnN; st.turnAt = a.at || Date.now(); }
      return null;
    };
    const step = () => {
      timer.current = null;
      let st = ref.current;
      if (!st || acts.length < st.n || st.err) st = ref.current = fresh();   // rebuild from the whole log (also retries after a problem)
      // Moves are shown one by one only while you watch them happen. Anything that piled up while you were away
      // (screen off, app in the background, bad internet) is applied at once, and the board says it caught up.
      const waiting = acts.slice(st.n), first = waiting[0], last = waiting[waiting.length - 1];
      const away = st.warm && waiting.length > 0 && (skipNow.current || document.hidden
        || (waiting.length >= 2 && (last.at || 0) - (first.at || 0) > 8000)       // made over a while, not just now
        || Date.now() - (first.at || Date.now()) > 45000);                          // old (allows for phone clocks a bit off)
      let budget = st.warm && !away ? 1 : Infinity;
      skipNow.current = false;
      const n0 = st.n;
      while (st.n < acts.length && budget > 0 && !st.err) {
        const a = acts[st.n];
        if (a.id != null && a.id !== String(st.n).padStart(6, '0')) break;   // a gap: wait for the missing move
        if (isUndo(a)) {
          if (doc.uids[a.who] !== a.by) { st.err = 'A move came from the wrong player.'; break; }
          // several moves taken back while catching up: build the game once, from the last one
          let j = st.n;
          if (budget === Infinity) for (let i = st.n + 1; i < acts.length && (acts[i].id == null || acts[i].id === String(i).padStart(6, '0')); i++) if (isUndo(acts[i])) j = i;
          const u = acts[j], was = st, k = u.ans.undo, rest = standing(acts.slice(0, j + 1)), gone = j === st.n ? was.kinds.slice(k) : [];
          st = ref.current = fresh(); st.warm = was.warm; st.jump = was.jump;
          for (const [i, b] of rest.entries()) { const e = apply(st, b, i); if (e) { st.err = e; break; } }
          // back in an earlier turn: its clock starts again (else a turn timer would end that turn at once)
          if (st.g.turnN !== was.g.turnN || j !== was.n) st.turnAt = u.at || Date.now(); else st.turnAt = was.turnAt;
          st.n = j + 1; st.undo = { who: u.who, at: u.at || Date.now(), what: gone[0] || null, far: gone.length > 0 && (gone[0].turnN !== was.g.turnN || gone.some(x => x.who !== u.who && x.type === 'main')), seq: (was.undo?.seq || 0) + 1 };
          if (u.who !== me) budget--;
          continue;
        }
        const e = apply(st, a, st.n); if (e) { st.err = e; break; }
        st.n++;
        if (a.who !== me) budget--;
      }
      if (away && st.n - n0 >= 1) st.jump = { seq: (st.jump?.seq || 0) + 1, n: acts.slice(n0, st.n).filter(a => a.who !== me).length, hidden: document.hidden };
      st.warm = acts.length > 0;   // the first batch after opening (or Refresh) is applied at once
      bump(x => x + 1);
      // one rival move every 0.75 s so you can follow it; faster when a lot piled up (phone asleep, bad internet)
      if (st.n < acts.length && !st.err) timer.current = setTimeout(step, acts.length - st.n > 4 ? 300 : 750);
    };
    stepRef.current = step;
    clearTimeout(timer.current); step();
    return () => clearTimeout(timer.current);
  }, [acts.length, acts[acts.length - 1]?.id, doc.seed]);
  // "Skip to now": play every move that is still waiting at once (23 Dec 2026; the user: after bad internet or
  // leaving the screen, "going back to it takes minutes to just pass to current stage")
  if (ref.current) ref.current.skip = () => { skipNow.current = true; clearTimeout(timer.current); stepRef.current?.(); };
  useEffect(() => {
    const back = () => { const st = ref.current; if (!document.hidden && st && st.n < acts.length) st.skip(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [acts]);
  return ref.current;
}

/** Go back (30 Dec 2026; the user: "go back overall in case made a mistake and either person started a turn"): any
 *  move of either player, in any turn, can be the one to go back to. It is the same "undo" move as above, only further
 *  back, so an older app follows it too. */
export const backable = st => (st?.kinds || []).map((k, i) => ({ ...k, i })).filter(k => k.concede || (k.type === 'main' && k.o && k.o.k !== 'mana'));
export function BackSheet({ st, me, names, label, Wrap, onGo, onClose }) {
  const [pick, setPick] = useState(null);
  const L = useMemo(() => backable(st), [st, st.n]), gone = pick == null ? [] : L.filter(x => x.i >= pick), at = gone[0];
  const nm = w => (w === me ? 'You' : names[w].split(' ')[0]), turns = [];
  for (const x of L) { const T = turns[turns.length - 1], n = x.turnN ?? T?.n; if (T && T.n === n) T.L.push(x); else turns.push({ n, who: x.who, L: [x] }); }
  const cnt = w => gone.filter(x => x.who === w).length, m = cnt(me), t = cnt(1 - me), pl = n => `${n} move${n > 1 ? 's' : ''}`;
  const foot = at && html`<p class="bk-sum">Back to turn ${at.turnN ?? turns[turns.length - 1]?.n}, before ${label(at)}. Taken back: ${[m && `${pl(m)} of yours`, t && `${pl(t)} of ${nm(1 - me)}'s`].filter(Boolean).join(' and ')}.</p>
    <button class="btn go primary bk-go" onClick=${() => onGo(pick)}><span>Go back to here</span></button>`;
  return html`<${Wrap} title="Go back" cls="back" onClose=${onClose} foot=${foot}>
    <p class="bk-tip">Tap the move that was wrong. The game goes back to just before it, for both of you.</p>
    ${turns.slice().reverse().map(T => html`<section class=${cx('bk-turn', T.who === me ? 'mine' : 'theirs')} key=${T.n}><h4>Turn ${T.n} · ${nm(T.who)}</h4>
      ${T.L.slice().reverse().map(x => html`<button class=${cx('bk-row', pick === x.i && 'on', pick != null && x.i > pick && 'gone')} onClick=${() => setPick(p => (p === x.i ? null : x.i))}><span>${label(x).replace(/^./, c => c.toUpperCase())}</span>
        <small>${x.at ? new Date(x.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : ''}</small></button>`)}</section>`)}
    ${!L.length && html`<p>No moves yet.</p>`}</${Wrap}>`;
}
const CpSheet = ({ title, cls, foot, onClose, children }) => html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class=${cx('sheet ol-sheet ol-backsheet', cls)}>
  <div class="sheet-head"><b class="grow">${title}</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>${children}${foot && html`<div class="bk-foot">${foot}</div>`}</div></div>`;

// ───────────────────────── the board ─────────────────────────
const BIG = new Set(['play', 'call', 'ability', 'sell', 'trigger', 'attack', 'block', 'fight']);
const fromKey = x => (typeof x === 'string' ? x : x && x.t === 'gigs' ? `gigs-${x.p}` : null);
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The board sits fixed under the app's top bar and fills the rest of the screen (no page scrolling). */
export function useBoardBox() {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const f = () => {
      const d = desk();
      document.documentElement.classList.toggle('ol-land', landscape() || d);
      document.documentElement.classList.toggle('ol-desk', d);
      if (landscape() || d) return setBox({ top: 0, left: 0, width: innerWidth, land: true, desk: d });
      const tb = document.querySelector('.topbar'), m = document.querySelector('main');
      const top = tb ? parseFloat(getComputedStyle(tb).paddingTop) || 0 : 0;   // the app's top bar is hidden during a game; only a notch counts
      const r = m ? m.getBoundingClientRect() : { left: 0, width: innerWidth };
      setBox({ top, left: Math.max(0, r.left), width: Math.min(innerWidth, r.width || innerWidth) });
    };
    document.documentElement.classList.add('ol-on');
    f(); addEventListener('resize', f); const off = followPhone();
    return () => { off(); removeEventListener('resize', f); document.documentElement.classList.remove('ol-on', 'ol-land', 'ol-desk'); };
  }, []);
  return box;
}

/** Hearthstone-style motion for free: every card and die carries data-k. After each render, anything that moved
 *  slides from where it was; anything new flies in from its owner's deck (hand) or pops in; anything gone
 *  leaves a ghost that flies to the pile it went to (trash, Eddies…), shattering if it was defeated. */
function useFlip(rootRef, g, sig) {
  const prev = useRef(new Map()), last = useRef(null);
  useEffect(() => { const f = () => { prev.current = new Map(); last.current = null; }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => {
    const root = rootRef.current; if (!root || !g || sig === last.current) return;
    last.current = sig;
    // Layout positions, not on-screen ones: getBoundingClientRect would include animations still running,
    // and the next change would then slide cards that never moved (seen live on 20 Dec).
    const base = root.getBoundingClientRect();
    const at = el => {
      let x = 0, y = 0;
      for (let e = el; e && e !== root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; if (!root.contains(e.offsetParent)) break; }
      for (let e = el.parentElement; e && e !== root; e = e.parentElement) { x -= e.scrollLeft; y -= e.scrollTop; }
      return { left: base.left + x, top: base.top + y, width: el.offsetWidth, height: el.offsetHeight };
    };
    const now = new Map();
    root.querySelectorAll('[data-k]').forEach(el => now.set(el.dataset.k, { el, r: at(el) }));
    const pileRect = (zone, owner) => { const el = root.querySelector(`[data-pile="${zone}-${owner}"]`); return el && at(el); };
    let moved = 0;
    if (prev.current.size && !reduceMotion()) {
      for (const [k, { el, r }] of now) {
        const p = prev.current.get(k);
        if (p) {
          const dx = p.r.left - r.left, dy = p.r.top - r.top;
          if (Math.abs(dx) + Math.abs(dy) > 3 && r.width) {
            moved++; el.getAnimations().forEach(a => a.cancel());
            el.animate([{ transform: `translate(${dx}px,${dy}px) scale(${p.r.width / r.width}, ${p.r.height / r.height})`, zIndex: 30 }, { transform: 'none', zIndex: 30 }], { duration: 520, easing: 'cubic-bezier(.2,.9,.25,1)' });
          }
        } else {
          moved++;
          const from = el.dataset.kind === 'card' && el.closest('.ol-hand, .ol-rhand') ? pileRect('deck', el.dataset.owner) : null;
          if (from && r.width) el.animate([{ transform: `translate(${from.left - r.left}px,${from.top - r.top}px) scale(.3)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2,.9,.25,1)' });
          else el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
        }
      }
      for (const [k, p] of prev.current) {
        if (now.has(k) || !p.clone) continue;
        moved++;
        const o = g.objs[k];
        const zone = o ? (o.zone === 'removed' ? 'trash' : o.zone) : 'trash';
        const to = pileRect(zone, o ? o.owner : p.el.dataset.owner);
        const ghost = p.clone; ghost.classList.add('ol-ghost');
        Object.assign(ghost.style, { position: 'fixed', left: p.r.left + 'px', top: p.r.top + 'px', width: p.r.width + 'px', height: p.r.height + 'px', margin: 0, zIndex: 80, pointerEvents: 'none' });
        document.body.appendChild(ghost);
        const dx = to ? to.left + to.width / 2 - (p.r.left + p.r.width / 2) : 0, dy = to ? to.top + to.height / 2 - (p.r.top + p.r.height / 2) : 0;
        const defeated = o && zone === 'trash' && p.el.closest('.ol-field');
        const frames = defeated
          ? [{ transform: 'none', filter: 'none' }, { transform: 'scale(1.18) rotate(-5deg)', filter: 'brightness(2.2) saturate(2) hue-rotate(-30deg)', offset: .22 }, { transform: 'scale(1.05) rotate(4deg)', filter: 'brightness(1.4) grayscale(.6)', opacity: .9, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.2) rotate(40deg)`, opacity: 0 }]
          : [{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0 }];
        ghost.animate(frames, { duration: defeated ? 950 : 520, easing: 'ease-in', fill: 'forwards' }).onfinish = () => ghost.remove();
        if (defeated) { burst(p.r.left + p.r.width / 2, p.r.top + p.r.height / 2, { n: 24, colors: ['#ff3355', '#ff8a1f', '#fff'], spread: 100 }); shake(root, 7); }
        setTimeout(() => ghost.remove(), 1400);   // also if the app was in the background and the animation never finished
      }
    }
    if (globalThis.__onlineFake) (globalThis.__olFlip = globalThis.__olFlip || []).push(moved);
    for (const v of now.values()) v.clone = v.el.cloneNode(true);
    prev.current = now;
  });
}

function Table({ api, uid, gid, doc, acts, me, link, onOpen, onLeave, onAgain }) {
  const st = useGame(doc, acts, me);
  curBacks = doc.backs || [];
  const solo = !!doc.solo;
  const [theme, setTheme] = useState(myTheme());
  const [mats, setMats] = useState(null);
  const gearPack = useGear(), [fxOn, setFxOn] = useState(gearOn()), looks = fxOn ? gearPack : null;
  useEffect(() => { if (fxOn) loadGear(api, doc.uids.filter(u => !/^solo-/.test(u))); }, [fxOn]);
  useEffect(() => {
    let on = true;
    Promise.all([loadMat(api, doc.uids[me]), loadMat(api, doc.uids[1 - me])]).then(([mine, theirs]) => {
      if (!on) return;
      if (mine?.a && mine?.b) setMats({ me: mine.a, rv: mine.b });          // your 2-player mat: you get your side
      else if (theirs?.a && theirs?.b) setMats({ me: theirs.b, rv: theirs.a });   // theirs: you get the other side
    });
    return () => { on = false; };
  }, []);
  // the playmat's seam sits on the middle line
  useEffect(() => { const r = rootRef.current, m = r?.querySelector('.ol-mid'); if (r && m) r.style.setProperty('--seam', m.offsetTop + m.offsetHeight / 2 + 'px'); });
  const g = st?.g;
  const rootRef = useRef(null);
  useDistort(rootRef, !!looks);
  // Upright on a small phone everything must fit: when it doesn't (many Gigs take a second row), the board packs tighter
  // step by step. (The buttons at the bottom also stick to the screen edge, whatever happens.)
  const fitKey = useRef('');
  useEffect(() => {
    const b = rootRef.current; if (!b || !g) return; if (b.dataset.land) { delete b.dataset.tight; fitKey.current = ''; return; }
    const key = [b.clientWidth, b.clientHeight, ...g.P.map(p => `${p.gigs.length}.${p.fixer.length}.${p.legends.map(u => (g.o(u).spent ? 1 : 0)).join('')}`)].join('|'); if (key === fitKey.current) return; fitKey.current = key;
    const kids = [...b.children].filter(e => /ol-(strip|field|mid|hand|bar)\b/.test(e.className));
    const fit = () => { for (let l = 0; l < 4; l++) { b.dataset.tight = l; if (kids.reduce((h, e) => h + e.getBoundingClientRect().height + 2, 2) <= b.clientHeight + 1.5) break; } };
    fit(); setTimeout(() => { if (b.isConnected && !b.dataset.land) fit(); }, 450);   // once more when the cards have finished turning
  });
  const box = useBoardBox();
  const [sent, setSent] = useState(-1);
  const [sheet, setSheet] = useState(null);   // { uid } | 'log' | 'menu'
  const [dock, setDock] = useState(true);
  const [sel, setSel] = useState([]);
  const [drag, setDrag] = useState(null);
  const [spots, setSpots] = useState([]);
  const [banners, setBanners] = useState([]);
  const [arrow, setArrow] = useState(null);
  const skipFx = useRef(false), jumpSeen = useRef(null), missed = useRef(0);
  // one note for everything that was applied while you were away, shown once you're looking at the screen
  const tellMissed = () => {
    if (!missed.current || document.hidden) return;
    const n = missed.current; missed.current = 0;
    banner(`Caught up: ${n} move${n > 1 ? 's' : ''} by ${doc.names[1 - me].split(' ')[0]} while you were away. Tap the middle line to see them.`, 6000);
  };
  useEffect(() => { const f = () => tellMissed(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const endedFor = useRef(-1);
  const dragRef = useRef(null), prefer = useRef(null), fxSeen = useRef(null), fxG = useRef(null), undoSeen = useRef(null), noClick = useRef(0), live = useRef({});
  const [peekId, setPeekId] = useState(null);
  const [hov, setHov] = useState(null);   // PC: the card under the mouse, shown big beside the board
  const gigsSeen = useRef([null, null]), otSeen = useRef(false);
  const [, tick] = useState(0);
  useFlip(rootRef, g, st && box ? `${st.n}|${g.fxs.length}|${g.seq}|${sent}` : null);
  const rv = 1 - me;
  const over = g?.winner != null;
  const sawEnd = useRef(null), ended = useRef(false);
  if (sawEnd.current === null && g) sawEnd.current = g.winner != null;
  useEffect(() => {
    if (!solo) remember(gid, { vs: doc.names[rv], deck: doc.decks[me]?.name, over: g ? over : !!(ls.get().games || []).find(x => x.id === gid)?.over });
    if (sawEnd.current === null && g) sawEnd.current = over;   // already over when opened: no fanfare
    if (!over && g && ended.current) { ended.current = false; sawEnd.current = false; dropResult(solo ? 'cp-' + doc.seed : gid); startMusic(theme); }   // someone went back: the game goes on
    if (!over || !g) return;
    ended.current = true;
    const res = g.winner === me ? 'W' : g.winner === 'tie' ? 'T' : 'L';
    if (!solo || (doc.bot && sawEnd.current === false)) recordResult({ id: solo ? 'cp-' + doc.seed : gid, ...(solo ? { ai: 1 } : {}), at: Date.now(), vs: doc.names[rv], vsUid: doc.uids[rv], myDeck: doc.decks[me]?.name, theirDeck: doc.decks[rv]?.name, res, reason: g.reason, turns: g.turnN, ...gameFacts(g, me) });
    if (!sawEnd.current) { sawEnd.current = true; stopMusic(); setTimeout(() => { sfx(res === 'W' ? 'win' : 'lose'); buzz(res === 'W' ? [60, 40, 60, 40, 160] : 200); say(res === 'W' ? 'Victory!' : res === 'T' ? 'Draw.' : 'Defeat.', { urgent: true }); if (res === 'W') confetti(); }, 400); }
  }, [over]);
  useEffect(() => { startMusic(theme); }, [theme]);
  useEffect(() => () => stopMusic(), []);
  // turn timer: one tick a second while it runs
  useEffect(() => { if (!doc.timer) return; const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, [doc.timer]);
  useEffect(() => { loadTexts('cyberpunk').then(() => {}); }, []);
  const ask = g?.ask;
  const caughtUp = !!st && st.n === acts.length;
  const mine = !!(g && caughtUp && ask && ask.who === me && sent !== acts.length && !over && !st.err);
  const send = ans => { const h = g.stateHash(); setSent(acts.length); setSheet(null); api.push(gid, acts.length, { by: uid, who: me, ans, h, at: Date.now() }).catch(() => setSent(-1)); };
  // Undo: your last main move (and whatever followed it in the same turn, the rival's reactions included). Not once
  // the rival has started their own turn's moves, and not after the game is over.
  const undoTo = (() => {
    if (!st || !g || over || !caughtUp || st.err || sent === acts.length || g.phase === 'setup' || g.phase === 'mulligan') return -1;
    const K = st.kinds; let k = -1;
    for (let i = K.length - 1; i >= 0; i--) { if (K[i].concede) return -1; if (K[i].who === me && K[i].type === 'main') { k = i; break; } }
    if (k < 0) return -1;
    for (let i = k + 1; i < K.length; i++) if (K[i].turnN !== K[k].turnN) return -1;
    return k;
  })();
  const canBack = !!(st && g && caughtUp && !st.err && sent !== acts.length && backable(st).length);
  const undoLabel = x => { if (x?.concede) return 'conceding'; const o = x?.o; if (!o) return 'the last move'; const n = x.nm || (o.uid && g.objs[o.uid] ? g.name(g.o(o.uid)) : ''); if (o.k === 'sell' && x.who !== me) return 'selling a card';
    return { play: `playing ${n}`, legend: `playing ${n}`, solo: `${n} going solo`, sell: `selling ${n}`, attack: `${n}'s attack`, call: 'calling a Legend', act: `${n}'s ability`, end: 'ending the turn' }[o.k] || 'the last move'; };
  const goBack = k => { setSent(acts.length); setSheet(null); setSpots([]); sfx('draw'); api.push(gid, acts.length, { by: uid, who: me, ans: { undo: k }, at: Date.now() }).catch(() => setSent(-1)); };
  const undo = () => { if (undoTo >= 0) goBack(undoTo); else if (canBack) setSheet('back'); };
  const refresh = async () => { setSheet(null); banner('Getting the newest moves…'); if (await refreshGame(gid, api, !!st?.err)) { live.current.skip?.(); banner('Up to date'); } };
  useEffect(() => {
    const u = st?.undo; if (!u || undoSeen.current === u.seq) return;
    const first = undoSeen.current == null; undoSeen.current = u.seq;
    if (first && Date.now() - u.at > 15000) return;   // an old undo seen while opening the game
    endedFor.current = -1;
    const what = u.what ? undoLabel(u.what) : 'a move';
    if (u.far) { banner(`${u.who === me ? 'Back' : `${g.P[u.who].name.split(' ')[0]} went back`} to turn ${g.turnN}, before ${what}`, 6000); if (u.who !== me) { sfx('reveal'); buzz(60); } }
    else if (u.who === me) banner(`Taken back: ${what}`);
    else { banner(`${g.P[u.who].name.split(' ')[0]} took back ${what}`); sfx('reveal'); buzz(60); }
  }, [st?.undo?.seq]);
  const banner = (t, ms = 2200) => { const id = Math.random(); setBanners(b => [...b.slice(-2), { id, t }]); setTimeout(() => setBanners(b => b.filter(x => x.id !== id)), ms); };
  useEffect(() => { setSel([]); setDock(true); }, [ask?.n, mine]);

  // answers the screen can give by itself: a target already chosen by dragging, or a choice with only one answer
  useEffect(() => {
    if (!mine) return;
    if (ask.type === 'pick') {
      const keys = ask.from.map(fromKey), pf = prefer.current;
      if (pf && pf.n === ask.n) { prefer.current = null; const i = keys.indexOf(pf.key); if (i >= 0) return send([i]); }
      if (ask.min > 0 && ask.min === ask.max && ask.min === ask.from.length) return send(ask.from.map((_, i) => i));
    }
    if (ask.type === 'option' && ask.options.length === 1) return send(0);
    if (ask.type === 'main') prefer.current = null;
  }, [mine, ask?.n]);

  // what just happened → big card pop-ups (plays, abilities with what they did, fights) and small banners
  useEffect(() => {
    if (!g) return;
    const jumped = st?.jump && st.jump.seq !== jumpSeen.current;
    if (jumped) { jumpSeen.current = st.jump.seq; setSpots([]); setBanners([]); missed.current += st.jump.n; tellMissed(); }
    if (fxSeen.current == null || fxSeen.current > g.fxs.length || fxG.current !== g || skipFx.current || jumped) { skipFx.current = false; fxG.current = g; fxSeen.current = g.fxs.length; return; }
    const fresh = g.fxs.slice(fxSeen.current); fxSeen.current = g.fxs.length;
    const items = [];
    const linesOf = f => {
      const nx = g.fxs.slice(f.n).find(x => BIG.has(x.k));
      const end = f.end ?? (nx ? nx.log : g.seq);
      return g.logs.filter(l => l.n > f.log && l.n <= end && !l.t.startsWith('—')).map(l => clean(l.t));
    };
    for (const f of fresh) {
      const o = f.uid && g.o(f.uid);
      ({ play: () => sfx('play'), call: () => sfx('reveal'), sell: () => sfx('sell'), ability: () => sfx('ability'), trigger: () => sfx('ability'), draw: () => sfx('draw'),
        attack: () => { sfx('attack'); if (f.gigs === me || (f.target && g.objs[f.target]?.ctrl === me)) buzz([70, 50, 70]); }, block: () => sfx('block'), fight: () => sfx('fight'),
        defeat: () => sfx('defeat'), roll: () => sfx('dice'), gig: () => sfx('dice'), steal: () => { sfx('steal'); if (f.from === me) buzz(120); }, reveal: () => sfx('reveal'),
        turn: () => { if (f.p === me) { sfx('turn'); buzz([90, 60, 140]); } } })[f.k]?.();
      if (looks && ['block', 'attack', 'ability', 'trigger'].includes(f.k)) setTimeout(() => gearAct(rootRef.current, f.uid, f.k), 60);
      if (f.k === 'trigger' && o) {
        const last = items[items.length - 1], lines = linesOf(f);
        if (last && last.uid === f.uid && last.merge) { last.lines.push(...lines); last.quiet = false; continue; }
        items.push({ kind: 'card', uid: f.uid, id: o.id, who: f.p, title: g.name(o), sub: `${g.P[f.p].name.split(' ')[0]}'s ${(g.card(o).t || 'card').toLowerCase()} ability`, lines });
      } else if ((f.k === 'play' || f.k === 'call' || f.k === 'ability' || f.k === 'sell') && o) {
        const verb = { play: f.solo ? 'goes solo with' : f.t === 'Gear' ? 'equips' : 'plays', call: 'calls', ability: 'uses', sell: 'sells' }[f.k];
        const lines = f.k === 'play' && f.t === 'Program' || f.k === 'ability' ? linesOf(f) : [];
        const onto = f.k === 'play' && f.t === 'Gear' && f.to && g.objs[f.to] ? ` on ${g.name(g.o(f.to))}` : '';
        items.push({ kind: 'card', uid: f.uid, id: o.id, who: f.p, title: g.name(o), sub: `${g.P[f.p].name} ${verb}${onto}${f.label ? ` · ${f.label}` : ''}`, lines, merge: true, quiet: f.p === me && f.k !== 'ability' && f.t !== 'Program' });
      } else if (f.k === 'fight') items.push({ kind: 'fight', who: g.o(f.a).ctrl, ...f, ida: g.o(f.a).id, idd: g.o(f.d).id });
      else if (f.k === 'steal') banner(`${g.P[f.p].name.split(' ')[0]} steals the d${f.d} (${f.v})`);
      else if (f.k === 'roll' && f.turn > 0) banner(`${g.P[f.p].name.split(' ')[0]} rolls in the d${f.d}: ${f.v}`);
      else if (f.k === 'gig') banner(`d${f.d} goes from ${f.from} to ${f.v}`);
      else if (f.k === 'block' && o) banner(`${g.name(o)} blocks`);
      else if (f.k === 'turn') items.push({ kind: 'turn', who: f.p, mine: f.p === me });
      else if (f.k === 'reveal') items.push({ kind: 'cards', who: f.p, ids: f.uids.map(u => g.o(u).id), sub: `${g.P[f.p].name} ${f.verb}`, names: f.uids.map(u => g.name(g.o(u))) });
      else if (f.k === 'attack' && o) banner(`${g.name(o)} attacks ${f.target ? g.name(g.o(f.target)) : `${g.P[f.gigs].name.split(' ')[0]}'s Gigs`}`);
    }
    const root = rootRef.current;
    const at = sel => { const r = root?.querySelector(sel)?.getBoundingClientRect(); return r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
    const later = (ms, fn) => setTimeout(fn, ms);
    for (const f of fresh) {
      const side = f.p === me ? '#19e3ff' : '#ff2e88';
      if (f.k === 'play' && f.t === 'Unit' && g.objs[f.uid]) {
        const c = g.card(g.o(f.uid)), big = (c.cost || 0) >= 5 || (c.pw || 0) >= 7;
        later(520, () => { const xy = at(`[data-k="${f.uid}"]`); if (!xy) return; ring(...xy, side); if (big) { burst(...xy, { n: 26, colors: [side, '#ffe14d', '#fff'], spread: 120 }); shake(root, 6); sfx('fight'); } });
      } else if (f.k === 'call') { later(200, () => flash(f.p === me ? 'rgba(25,227,255,.35)' : 'rgba(255,46,136,.35)')); say(f.p === me ? 'Legend called!' : 'They called a Legend!'); }
      else if (f.k === 'steal') { later(560, () => { const xy = at(`[data-t="gigs-${f.p}"]`); if (xy) burst(...xy, { n: 20, colors: ['#ffe14d', '#fff27a', '#ff8a1f'], spread: 80 }); }); say(f.p === me ? 'Gig stolen!' : 'They stole your Gig!'); }
      else if (f.k === 'fight') later(300, () => { const xy = at(`[data-k="${f.d}"]`) || at(`[data-k="${f.a}"]`); if (xy) burst(...xy, { n: 14, colors: ['#ff3355', '#fff', '#ffe14d'], spread: 70 }); });
      else if (f.k === 'roll' && f.v === f.d && f.turn > 0) later(560, () => { const xy = at(`[data-k="${f.die}"]`); if (xy) burst(...xy, { n: 16, colors: ['#ffe14d', '#fff'], spread: 50, size: 4 }); });
      else if (f.k === 'turn' && f.p === me) say('Your turn');
    }
    for (const p of [0, 1]) {
      const n = g.P[p].gigs.length, was = gigsSeen.current[p];
      if (was != null && was < 6 && n >= 6 && !g.winner) say(p === me ? 'Six Gigs. One to go!' : 'Warning! They have six Gigs.');
      gigsSeen.current[p] = n;
    }
    if (g.overtime && !otSeen.current) say('Overtime!'); otSeen.current = !!g.overtime;
    const show = items.filter(x => !x.quiet).map(x => ({ ...x, key: Math.random(), ms: x.kind === 'turn' ? 1100 : x.kind === 'fight' ? 1900 : x.kind === 'cards' ? 2300 + 500 * x.ids.length : Math.min(4200, 1500 + 750 * x.lines.length) }));
    if (show.length && !reduceMotion()) setSpots(s => [...s, ...show].slice(-6));
  }, [st?.n, g]);

  // the attack arrow
  useEffect(() => {
    const A = g?.attack, root = rootRef.current;
    if (!A || !root) { if (arrow) setArrow(null); return; }
    const c = el => { const r = el?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const a = c(root.querySelector(`[data-k="${A.attacker}"]`)), t = c(root.querySelector(`[data-t="${A.target || `gigs-${A.gigs}`}"]`));
    const next = a && t ? { x1: a.x, y1: a.y, x2: t.x, y2: t.y } : null;
    if (JSON.stringify(next) !== JSON.stringify(arrow)) setTimeout(() => setArrow(next), 520);
  });

  useEffect(() => {
    const at = (x, y) => { const el = document.elementFromPoint(x, y); return { t: el?.closest?.('[data-t]')?.dataset.t || null, zone: el?.closest?.('[data-drop]')?.dataset.drop || null }; };
    const move = e => {
      const d = dragRef.current; if (!d) return;
      const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
      if (!d.on) {
        if (dy < -10 && Math.abs(dy) > Math.abs(dx) * .8) d.on = true;
        else { if (Math.abs(dx) > 14 || dy > 14) dragRef.current = null; return; }
      }
      if (e.cancelable) e.preventDefault();
      setDrag({ k: d.k, kind: d.kind, x: e.clientX, y: e.clientY, ...at(e.clientX, e.clientY), sx: d.x0, sy: d.y0 });
    };
    const up = e => {
      const d = dragRef.current; dragRef.current = null;
      if (!d?.on) return;
      noClick.current = Date.now(); setDrag(null);
      const { mine, ask, opts, acts, g, send } = live.current;
      if (!mine || ask.type !== 'main') return;
      const { t, zone } = at(e.clientX, e.clientY);
      const o = g.o(d.k);
      if (d.kind === 'play') {
        if (zone === 'eddies') { const i = opts.findIndex(x => x.k === 'sell' && x.uid === d.k); return i >= 0 ? send(i) : banner('You already sold a card this turn.'); }
        if (zone !== 'board') return;
        const i = opts.findIndex(x => (x.k === 'play' || x.k === 'legend' || x.k === 'solo') && x.uid === d.k);
        if (i < 0) return banner(`Can't play ${g.name(o)} now${g.card(o).cost != null ? ` (costs ${g.playCost(me, o)} €$)` : ''}.`);
        if (t) prefer.current = { key: t, n: acts.length + 1 };
        return send(i);
      }
      const i = opts.findIndex(x => x.k === 'attack' && x.uid === d.k); if (i < 0) return;
      const key = t && (t.startsWith('gigs-') || g.objs[t]?.ctrl === rv) ? t : zone === `side-${rv}` ? `gigs-${rv}` : null;
      if (!key) return;
      const ok = g.attackTargets(o).map(x => (x.t === 'gigs' ? `gigs-${x.p}` : x.uid));
      if (!ok.includes(key)) return banner(`${g.name(o)} can't attack that.`);
      prefer.current = { key, n: acts.length + 1 };
      send(i);
    };
    const cancel = () => { dragRef.current = null; setDrag(null); };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); };
  }, []);

  useEffect(() => {
    let t = null, sx = 0, sy = 0;
    const visible = k => { const { g } = live.current; const o = g?.objs[k]; if (!o) return null; return o.up || (o.ctrl === me && (o.zone === 'hand' || o.known)) || (o.zone === 'field' && !g.P[0].legends.includes(k) && !g.P[1].legends.includes(k)) ? o.id : null; };
    const down = e => {
      const el = e.target?.closest?.('[data-pv], [data-k]'); if (!el || !rootRef.current?.contains(el)) return;
      sx = e.clientX; sy = e.clientY; clearTimeout(t);
      t = setTimeout(() => { t = null; const id = el.dataset.pv || visible(el.dataset.k); if (!id) return; dragRef.current = null; setDrag(null); noClick.current = Date.now() + 1e7; setPeekId(id); buzz(12); }, 400);
    };
    const move = e => { if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 9) { clearTimeout(t); t = null; } };
    const up = () => { clearTimeout(t); t = null; setPeekId(p => { if (p) noClick.current = Date.now(); return null; }); };
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    return () => { clearTimeout(t); removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); };
  }, []);
  // PC: rest the mouse on a card to see it big (no holding needed). Hidden while dragging or clicking.
  useEffect(() => {
    if (!box?.desk) return;
    const root = rootRef.current; if (!root) return;
    let t = null, cur = null;
    const clear = () => { clearTimeout(t); t = null; cur = null; setHov(null); };
    const over = e => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const el = e.target?.closest?.('[data-pv], [data-k]');
      if (el === cur) return;
      clearTimeout(t); cur = el; setHov(null);
      if (!el || dragRef.current) return;
      t = setTimeout(() => {
        const { g } = live.current; if (!g || dragRef.current) return;
        const k = el.dataset.k, o = k && g.objs[k];
        const id = el.dataset.pv || (o && (o.up || (o.ctrl === me && (o.zone === 'hand' || o.known)) || (o.zone === 'field' && !g.P[0].legends.includes(k) && !g.P[1].legends.includes(k))) ? o.id : null);
        if (!id) return;
        const r = el.getBoundingClientRect(), b = root.getBoundingClientRect();
        setHov({ id, side: r.left + r.width / 2 - b.left < b.width / 2 ? 'right' : 'left' });
      }, 260);
    };
    root.addEventListener('pointerover', over); root.addEventListener('pointerleave', clear); root.addEventListener('pointerdown', clear, true);
    return () => { clearTimeout(t); root.removeEventListener('pointerover', over); root.removeEventListener('pointerleave', clear); root.removeEventListener('pointerdown', clear, true); };
  }, [box?.desk, !!g]);
  // keyboard: Esc closes, Ctrl+Z takes back, Space ends the turn when the button is green
  useEffect(() => {
    const key = e => {
      if (e.target?.closest?.('input, textarea, select')) return;
      const L = live.current;
      if (e.key === 'Escape') { setSheet(null); setHov(null); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { if (L.undo) { e.preventDefault(); L.undo(); } return; }
      if (e.key === ' ' && !e.repeat && !L.sheet && L.mine && L.ask?.type === 'main') {
        const end = L.opts.findIndex(o => o.k === 'end');
        if (end >= 0 && !L.opts.some(o => o.k !== 'end' && o.k !== 'sell')) { e.preventDefault(); L.send(end); }
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  // solo test: the practice dummy always passes (keeps its hand, ends its turn, never reacts, picks the minimum)
  useEffect(() => {
    if (!solo || !g || !caughtUp || !ask || ask.who === me || over) return;
    if (doc.bot) {   // the computer thinks on copies of the game, in small steps
      let stop = false; const n = acts.length, h = g.stateHash(), at = Date.now(), who = ask.who;
      answerSoon(g, { v: doc.v, seed: doc.seed, players: doc.decks.map((d, i) => ({ name: doc.names[i], legends: d.legends, main: d.main })) }, { cards: db.cardById, scripts: SCRIPTS }, {}, () => stop)
        .then(async ans => { const wait = (ask.type === 'main' ? 950 : 500) - (Date.now() - at); if (wait > 0) await new Promise(f => setTimeout(f, wait)); if (!stop && ans != null) api.push(gid, n, { by: 'solo-bot', who, ans, h, at: Date.now() }); });
      return () => { stop = true; };
    }
    const t = setTimeout(() => {
      const a = g.ask; if (!a || a.who === me) return;
      let ans;
      if (a.type === 'main') { ans = a.options.findIndex(o => o.k === 'end'); if (ans < 0) ans = Math.max(0, a.options.findIndex(o => o.k === 'attack')); }
      else if (a.type === 'react') ans = Math.max(0, a.options.findIndex(o => o.k === 'done'));
      else if (a.type === 'option') { ans = a.options.findIndex(o => /second/i.test(String(o))); if (ans < 0) ans = 0; }
      else if (a.type === 'yesno') ans = false;
      else if (a.type === 'number') ans = a.min;
      else if (a.type === 'pick') ans = a.from.slice(0, a.min).map((_, i) => i);
      api.push(gid, acts.length, { by: 'solo-bot', who: a.who, ans, h: g.stateHash(), at: Date.now() });
    }, 350);
    return () => clearTimeout(t);
  }, [solo, caughtUp, ask?.n, acts.length]);
  // the turn timer runs out: your phone ends your turn (when you're at your main move)
  const left = doc.timer && st && st.turnAt && g && !over && g.phase !== 'setup' && g.phase !== 'mulligan' ? Math.max(0, Math.ceil(doc.timer - (Date.now() - st.turnAt) / 1000)) : null;
  useEffect(() => {
    if (left == null || g.turn !== me) return;
    if (left > 0 && left <= 10) sfx('tick');
    if (left === 10) say('Ten seconds!');
    if (left === 0 && mine && ask.type === 'main' && endedFor.current !== g.turnN) {
      const i = ask.options.findIndex(o => o.k === 'end');
      if (i >= 0) { endedFor.current = g.turnN; banner("Time's up, turn ended"); send(i); }
    }
  }, [left, mine, ask?.n]);

  if (!st || !box) return html`<main class="tab-online"><p class="muted">Setting up…</p></main>`;
  const opts = mine && ask.type === 'main' ? ask.options : [];
  const optsFor = u => opts.map((o, i) => ({ o, i })).filter(x => x.o.uid === u);
  const P = g.P[me], R = g.P[rv];

  // choosing on the board: every option of the pick is something shown on the board
  const onBoard = new Set([...g.P.flatMap(p => [...p.field, ...p.legends, ...[...p.field, ...p.legends].flatMap(u => g.o(u).gear.slice(-3)), ...p.gigs.map(d => d.uid), ...p.fixer.map(d => d.uid)]), 'gigs-0', 'gigs-1']);
  const pickKeys = mine && ask.type === 'pick' ? ask.from.map(fromKey) : null;
  const boardPick = !!pickKeys && pickKeys.every(k => k && onBoard.has(k));
  const blockers = mine && ask.type === 'react' ? ask.options.map((o, i) => ({ o, i })).filter(x => x.o.k === 'block') : [];
  const tapPick = k => {
    const i = pickKeys.indexOf(k); if (i < 0) return false;
    if (ask.min === 1 && ask.max === 1) { send([i]); return true; }
    setSel(s => (s.includes(i) ? s.filter(x => x !== i) : s.length < ask.max ? [...s, i] : s)); return true;
  };
  const tap = (k, view) => {
    if (Date.now() - noClick.current < 400) return;
    if (boardPick && tapPick(k)) return;
    const b = blockers.find(x => x.o.uid === k); if (b) return send(b.i);
    if (g.objs[k]) setSheet({ uid: k, view });
  };
  const cls = k => cx(boardPick && pickKeys.includes(k) && 'pickable', boardPick && sel.some(i => pickKeys[i] === k) && 'picked', blockers.some(x => x.o.uid === k) && 'pickable');

  // drag a card from your hand onto the table to play it (or onto your € to sell it); drag a Unit onto a target to attack
  live.current = { mine, ask, opts, acts, g, send, undo: undoTo >= 0 || canBack ? undo : null, sheet, skip: st?.skip };
  const startDrag = (e, k, kind) => { if (mine && ask.type === 'main' && e.isPrimary) dragRef.current = { k, kind, x0: e.clientX, y0: e.clientY, on: false }; };

  const status = over ? (g.winner === 'tie' ? 'Tie' : `${g.P[g.winner].name} wins`) : g.phase === 'setup' || g.phase === 'mulligan' ? 'Setting up' : `${g.turn === me ? 'Your turn' : `${R.name.split(' ')[0]}'s turn`} · round ${Math.ceil(g.turnN / 2)}, turn ${g.turnN}${g.overtime ? ', overtime' : ''}`;
  const lastLog = g.logs.slice(-2).map(l => clean(l.t));
  const canEnd = opts.some(o => o.k === 'end');
  const nothingLeft = canEnd && !opts.some(o => o.k !== 'end' && o.k !== 'sell');
  // End turn says what you can still do (Hearthstone-style: outlined while moves are left, green when you're done)
  const nLeft = ks => new Set(opts.filter(o => ks.includes(o.k)).map(o => o.uid ?? o.k)).size;
  const lp = nLeft(['play', 'legend']), la = nLeft(['attack']), lo = nLeft(['call', 'act', 'solo']);
  const leftText = [lp && `${lp} play${lp > 1 ? 's' : ''}`, la && `${la} attack${la > 1 ? 's' : ''}`, lo && `${lo} more`].filter(Boolean).join(' · ');
  const hint = !mine ? '' : ask.type === 'main' ? (!box?.land && box?.width > 560 ? 'Drag a card up to play it, or onto Sell here to sell it. Drag a green-edged Unit onto a target to attack.' : 'Drag up to play, drag green to attack') : '';
  const ccls = k => {
    const o = g.objs[k], myOpts = o && o.ctrl === me && o.zone !== 'hand' ? optsFor(k) : [];
    return cx(cls(k), myOpts.some(x => x.o.k === 'attack') && 'can-attack', myOpts.some(x => x.o.k !== 'attack') && 'can-act',
      g.attack?.attacker === k && 'attacking', g.attack?.target === k && 'targeted', drag?.t === k && 'hover');
  };
  // why one of my Units can't attack right now (21 Dec 2026: El Sombrerón "could not attack next turn": the rival had no
  // Gigs left and no spent Units, so there was nothing it was allowed to attack, rule 9.3.2)
  const noAttack = o => {
    if (!o || o.ctrl !== me || o.zone !== 'field' || g.turn !== me || !mine || ask.type !== 'main' || o.spent) return null;
    if (opts.some(x => x.k === 'attack' && x.uid === o.uid)) return null;
    const rn = R.name.split(' ')[0];
    if (o.lag && !g.lagPerm(o).units && !g.lagPerm(o).gigs) return { text: 'It came onto the field this turn, so it can attack from your next turn (Lag).' };
    if (!g.canAttackAtAll(o)) return { flag: "Can't attack", text: 'A card effect stops it from attacking right now.' };
    if (!g.attackTargets(o).length) return { flag: 'No target', text: R.gigs.length
      ? `None of ${rn}'s Units are spent, and this Unit can only attack Units.`
      : `Nothing it may attack: ${rn} has no Gigs left and no spent Units. A Unit can only attack a spent rival Unit, or a Gig area with Gigs in it (rule 9.3.2). Ready Units can't be attacked unless a card says so.` };
    return null;
  };
  const card = o => { const k = o.uid, c = ccls(k);
    return html`<${Slot} g=${g} o=${o} me=${me} looks=${looks} cls=${c} kcls=${ccls} note=${noAttack(o)?.flag} tapK=${x => tap(x, o.ctrl !== me)} onTap=${() => tap(k, o.ctrl !== me)} onDown=${c.includes('can-attack') ? e => startDrag(e, k, 'attack') : null} />`; };
  if (globalThis.__onlineFake) { globalThis.__olDebug = { ask: mine ? ask : null, boardPick }; globalThis.__olHash = () => live.current.g?.stateHash(); globalThis.__olG = () => live.current.g; }

  return html`<main class="tab-online"><div data-table=${theme} data-mat=${mats ? '1' : null} onContextMenu=${e => e.preventDefault()} class=${cx('ol-board', g.turn === me && !over && 'my-turn', drag && 'dragging', drag?.kind === 'play' && drag.zone === 'board' && 'drop-ok', mine && ask.type !== 'main' && dock && 'has-dock')} ref=${rootRef}
    style=${{ top: box.top + 'px', left: box.left + 'px', width: box.width + 'px' }} data-land=${box.land ? '1' : null} data-desk=${box.desk ? '1' : null}>
    <div class="ol-bg" aria-hidden="true"><i></i><i></i><i></i><u></u>
      ${mats && html`<div class="ol-mat rv" style=${{ backgroundImage: `url(${mats.rv})` }}></div><div class="ol-mat me" style=${{ backgroundImage: `url(${mats.me})` }}></div>`}</div>
    <${Strip} g=${g} p=${rv} me=${me} looks=${looks} rival cls=${ccls} tap=${tap} onPile=${(k, p) => setSheet({ pile: k, p })} attackT=${g.attack?.gigs === rv} hover=${drag?.zone === `side-${rv}` || drag?.t === `gigs-${rv}`} />
    <div class="ol-field rival" data-drop="board">${g.units(rv).map(card)}${!R.field.length && html`<span class="ol-empty">no Units</span>`}</div>
    <div class="ol-mid" data-drop="board" onClick=${() => setSheet('log')}>
      <div class="ol-status"><b>${status}</b>${left != null && html` <span class=${cx('ol-clock', left <= 20 && 'low')}>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span>`}</div>
      ${left != null && left <= 20 && html`<div class=${cx('ol-rope', g.turn === me ? 'mine' : 'theirs')}><i style=${{ width: (left / 20) * 100 + '%' }}></i></div>`}
      <div class="ol-log">${lastLog.map(l => html`<div>${l}</div>`)}</div>
      ${st.err && html`<div class="ol-warn">${st.err} The two phones don't show the same game. Both of you: tap Refresh. If this stays, start a new game (≡ → Back).</div>`}
    </div>
    <div class="ol-field mine" data-drop="board">${g.units(me).map(card)}${!P.field.length && html`<span class="ol-empty">${hint ? 'Drop cards here to play them' : 'no Units'}</span>`}</div>
    <${Strip} g=${g} p=${me} me=${me} looks=${looks} cls=${ccls} tap=${tap} onPile=${(k, p) => setSheet({ pile: k, p })} attackT=${g.attack?.gigs === me} canSell=${opts.some(o => o.k === 'sell')}
      sell=${drag?.kind === 'play' && opts.some(o => o.k === 'sell' && o.uid === drag.k) ? (drag.zone === 'eddies' ? 'hover' : 'on') : null} />
    <div class=${cx('ol-hand', mine && ask.type === 'main' && 'choosing')} data-drop="hand">${P.hand.map(u => {
      const o = g.o(u), c = g.card(o), playable = opts.some(x => (x.k === 'play' || x.k === 'legend') && x.uid === u);
      const sellNow = opts.some(x => x.k === 'sell' && x.uid === u);
      return html`<div class=${cx('ol-hcard', playable && 'playable', drag?.k === u && 'lifted')} data-k=${u} data-kind="card" data-owner=${me}
        onPointerDown=${e => startDrag(e, u, 'play')} onClick=${() => tap(u)}>
        <${Pic} id=${o.id} /><span class="ol-cost">${c.cost ?? '–'}</span>${c.eddie && html`<span class=${cx('ol-eddie', sellNow && 'now')} title=${sellNow ? 'You can sell this now: drag it to Sell here' : 'Can be sold (one card per turn)'}><${OI} n="eddies" s=${13} /><b>Sell</b></span>`}<span class="ol-hname">${c.n}</span></div>`;
    })}${!P.hand.length && html`<span class="ol-empty">empty hand</span>`}</div>
    <div class="ol-bar">
      <div class="ol-tools">
        <button class="btn ol-ib" aria-label="Game menu" title="Game menu" onClick=${() => setSheet('menu')}><${OI} n="menu" /></button>
        ${(undoTo >= 0 || canBack) && html`<button class="btn ol-ib ol-undo" aria-label=${undoTo >= 0 ? `Undo ${undoLabel(st.kinds[undoTo])}` : 'Go back'} title=${undoTo >= 0 ? `Undo ${undoLabel(st.kinds[undoTo])}` : 'Go back to an earlier move'} onClick=${undo}><${OI} n="undo" /></button>`}
        ${box.desk && !coarse() && document.fullscreenEnabled && html`<button class="btn ol-ib" aria-label="Full screen" title="Full screen (F11 works too)" onClick=${toggleFull}><${OI} n="full" /></button>`}
        ${coarse() && html`<button class="btn ol-ib" aria-label=${box.land ? 'Turn the screen upright' : 'Turn the screen sideways'} title=${box.land ? 'Turn upright' : 'Turn sideways'} onClick=${turnScreen}><${OI} n="rotate" /></button>`}
        ${!solo && html`<button class="btn ol-ib" aria-label="Refresh the game" title="Refresh: reconnect and get the newest moves" onClick=${refresh}><${OI} n="again" /></button>`}
      </div>
      ${mine && opts.some(o => o.k === 'call') && html`<button class="btn ol-call" aria-label="Call a Legend" onClick=${() => send(opts.findIndex(o => o.k === 'call'))}><${OI} n="call" s=${18} /> Call</button>`}
      <span class=${cx('grow small ol-hint', mine && 'ol-yours')}>${link === 'retry' ? html`<button class="btn small" onClick=${refresh}>Reconnecting… Refresh</button>` : !ask || over ? '' : mine ? hint || 'Your choice' : ask.who === me ? (caughtUp ? 'Sending…' : '') : `${R.name} is thinking…`}</span>
      ${g.turn === me && !over && g.phase !== 'setup' && g.phase !== 'mulligan'
        ? (canEnd ? html`<button class=${cx('ol-end', nothingLeft ? 'ready' : 'left')} title=${box.desk && nothingLeft ? 'Space' : null} onClick=${() => send(opts.findIndex(o => o.k === 'end'))}><span class="ol-end-t">End turn</span>${!nothingLeft && leftText ? html`<small class="ol-left">${leftText} left</small>` : ''}${box.desk && nothingLeft ? html`<small class="ol-key">Space</small>` : ''}</button>`
          : mine && ask.type === 'main' ? html`<button class="ol-end must" disabled>Attack first</button>` : html`<button class="ol-end wait" disabled>Your turn</button>`)
        : !over && html`<button class="ol-end wait" disabled>${R.name.split(' ')[0]}'s turn</button>`}
    </div>

    ${mine && ask.type !== 'main' && html`<${AskDock} g=${g} me=${me} ask=${ask} send=${send} sel=${sel} setSel=${setSel} boardPick=${boardPick} open=${dock} setOpen=${setDock} />`}
    ${banners.length > 0 && html`<div class="ol-banners">${banners.map(b => html`<div class="ol-banner" key=${b.id}>${b.t}</div>`)}</div>`}
    ${arrow && html`<svg class="ol-arrow" style=${{ top: -box.top + 'px', left: -box.left + 'px' }}><defs><marker id="olah" markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" style="fill: var(--bad)" /></marker></defs><line x1=${arrow.x1} y1=${arrow.y1} x2=${arrow.x2} y2=${arrow.y2} marker-end="url(#olah)" /></svg>`}
    ${drag?.kind === 'attack' && html`<svg class="ol-arrow live" style=${{ top: -box.top + 'px', left: -box.left + 'px' }}><defs><marker id="olah2" markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" style="fill: var(--bad)" /></marker></defs><line x1=${drag.sx} y1=${drag.sy} x2=${drag.x} y2=${drag.y} marker-end="url(#olah2)" /></svg>`}
    ${drag?.kind === 'play' && html`<div class="ol-dragcard" style=${{ left: drag.x - box.left + 'px', top: drag.y - box.top + 'px' }}><${Pic} id=${g.o(drag.k).id} /></div>`}
    ${peekId && html`<${BigCard} id=${peekId} />`}
    ${!peekId && hov && !drag && html`<${HoverCard} id=${hov.id} side=${hov.side} />`}
    ${spots[0] && html`<${Spotlight} key=${spots[0].key} g=${g} me=${me} item=${spots[0]} onDone=${() => setSpots(s => s.slice(1))} />`}

    ${sheet?.uid && html`<${CardSheet} g=${g} me=${me} uid=${sheet.uid} opts=${sheet.view ? [] : optsFor(sheet.uid)} note=${noAttack(g.objs[sheet.uid])?.text} send=${send} onClose=${() => setSheet(null)} />`}
    ${sheet === 'spotify' && html`<${SpotifySheet} onClose=${() => setSheet(null)} />`}
    ${sheet?.pile && html`<${PileSheet} g=${g} me=${me} pile=${sheet.pile} p=${sheet.p} onClose=${() => setSheet(null)} />`}
    ${sheet === 'back' && canBack && html`<${BackSheet} st=${st} me=${me} names=${doc.names} label=${undoLabel} Wrap=${CpSheet} onGo=${goBack} onClose=${() => setSheet(null)} />`}
    ${sheet === 'log' && html`<${Story} g=${g} me=${me} marks=${st.marks || []} onClose=${() => setSheet(null)} />`}
    ${sheet === 'menu' && html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && setSheet(null)}><div class="sheet ol-sheet ol-menu"><div class="sheet-head"><b class="grow">Game</b><button class="icon-btn" aria-label="Close" onClick=${() => setSheet(null)}>✕</button></div>
      ${undoTo >= 0 && html`<button class="btn" onClick=${undo}><${OI} n="undo" /> Undo ${undoLabel(st.kinds[undoTo])}</button>`}
      ${canBack && html`<button class="btn" onClick=${() => setSheet('back')}><${OI} n="undo" /> Go back to an earlier move</button>`}
      <button class="btn" onClick=${() => setSheet('log')}><${OI} n="log" /> What happened</button>
      ${!solo && html`<button class="btn" onClick=${refresh}><${OI} n="again" /> Refresh the game</button>`}
      ${coarse() && html`<button class="btn" onClick=${() => { setSheet(null); turnScreen(); }}><${OI} n="rotate" /> ${box.land ? 'Turn the screen upright' : 'Turn the screen sideways'}</button>`}
      <button class="btn" onClick=${() => { setSound(!soundOn()); setSheet(null); if (soundOn()) { sfx('turn'); startMusic(theme); } else stopMusic(); }}><${OI} n=${soundOn() ? 'sound' : 'mute'} /> ${soundOn() ? 'Sounds: on' : 'Sounds: off'}</button>
      <button class="btn" onClick=${() => { setMusic(!musicOn()); setSheet(null); if (musicOn()) startMusic(theme); else stopMusic(); }}><${OI} n="music" /> ${musicOn() ? 'Built-in music: on' : 'Built-in music: off'}</button>
      <button class="btn" onClick=${() => setSheet('spotify')}><${OI} n="spotify" /> Cyberpunk music on Spotify</button>
      <button class="btn" onClick=${() => { setVoice(!voiceOn()); setSheet(null); if (voiceOn()) say('Announcer on', { urgent: true }); }}><${OI} n="voice" /> ${voiceOn() ? 'Announcer: on' : 'Announcer: off'}</button>
      ${gearPack || !fxOn ? html`<button class="btn" onClick=${() => { const v = ls.get(); v.gearFx = !fxOn; ls.set(v); setFxOn(!fxOn); }}><${OI} n="call" /> Gear holograms: ${fxOn ? 'on' : 'off'}</button>` : ''}
      <button class="btn" onClick=${() => { const i = THEMES.findIndex(t => t[0] === theme), k = THEMES[(i + 1) % THEMES.length][0]; const v = ls.get(); v.theme = k; ls.set(v); prefsChanged(); setTheme(k); }}><${OI} n="table" /> Table: ${THEMES.find(t => t[0] === theme)?.[1]}</button>
      <button class="btn" onClick=${() => { const i = BACKS.findIndex(b => b[0] === (curBacks[me] || 'cp')), k = BACKS[(i + 1) % BACKS.length][0]; const v = ls.get(); v.back = k; ls.set(v); prefsChanged(); const nb = [...(doc.backs || [])]; nb[me] = k; doc.backs = nb; api.update(gid, { backs: nb }).catch(() => {}); setSheet(null); }}><${OI} n="back" /> Card back: ${BACKS.find(b => b[0] === (curBacks[me] || 'cp'))?.[1]}</button>
      ${coarse() && html`<button class="btn" onClick=${() => { setFollow(!followOn()); tick(n => n + 1); }}><${OI} n="rotate" /> Turn with the phone: ${followOn() ? 'on' : 'off'}</button>`}
      ${coarse() && html`<button class="btn" onClick=${() => { const on = !sideOn(); const v = ls.get(); v.side = on; ls.set(v); if (on) goSideways(true); else leaveSideways(); setSheet(null); }}><${OI} n="rotate" /> Start games sideways: ${sideOn() ? 'on' : 'off'}</button>`}
      ${!box.desk && html`<button class="btn" onClick=${() => { setSheet(null); leaveSideways(); dispatchEvent(new Event('deckscan:menu')); }}><${OI} n="app" /> App menu</button>`}
      ${box.desk && !coarse() && document.fullscreenEnabled && html`<button class="btn" onClick=${() => { setSheet(null); toggleFull(); }}><${OI} n="full" /> ${fullOn() ? 'Leave full screen' : 'Full screen'}</button>`}
      ${!solo && html`<button class="btn" onClick=${() => { navigator.clipboard?.writeText(playLink(gid)); setSheet(null); }}><${OI} n="link" /> Copy this game's link</button>`}
      ${!over && html`<button class="btn bad" onClick=${() => { if (confirm('Concede this game?')) api.push(gid, acts.length, { by: uid, concede: me, at: Date.now() }).catch(() => {}); }}><${OI} n="flag" /> Concede</button>`}
      <button class="btn" onClick=${onLeave}><${OI} n="leave" /> Back to online games</button>
      ${solo ? html`<button class="btn" onClick=${onAgain}><${OI} n="again" /> ${doc.bot ? 'Start a new game' : 'Start the test again'}</button>` : html`<button class="btn bad" onClick=${() => deleteGame(api, gid, !over, onLeave)}><${OI} n="trash" /> Delete this game</button>`}</div></div>`}
    ${over && !spots.length && !sheet && html`<div class="ol-over"><div class="ol-over-box"><h2>${g.winner === 'tie' ? 'Tie' : g.winner === me ? 'You win' : `${R.name} wins`}</h2><p>${g.reason}</p>
      ${solo ? html`<button class="btn primary big" onClick=${onAgain}>${doc.bot ? 'Play again' : 'Test again'}</button>` : html`<${Rematch} api=${api} uid=${uid} gid=${gid} doc=${doc} me=${me} onOpen=${onOpen} />`}<button class="btn primary" onClick=${onLeave}>Back to online games</button><button class="btn" onClick=${() => setSheet('log')}>Game log</button>${canBack && html`<button class="btn" onClick=${() => setSheet('back')}>Go back and play on</button>`}</div></div>`}
  </div></main>`;
}

/** A card on the table (Unit or Legend). Spent cards turn sideways. */
/** A card on the table (Unit or Legend). Spent cards turn sideways (with their Gear). Equipped Gear sits tucked
 *  behind the card, peeking out toward the middle of the table with its name (20 Dec 2026; the user: "When i equip
 *  gear i dont see it on the card"). */
function Slot({ g, o, me, cls, kcls, onTap, onDown, small, tapK, note, looks }) {
  const c = g.card(o), show = o.up || (o.ctrl === me && o.known);
  const isField = o.zone === 'field';
  const gear = g.gearOf(o), peek = gear.slice(-3);
  // holograms instead of the peeking Gear cards; the cards come out again while one of them can be picked
  const holo = looks && show && gear.length > 0 && allKnown(gear.map(x => x.id)), fan = holo && gear.some(x => /pickable|picked|hover/.test(kcls?.(x.uid) || ''));
  const pw = isField ? g.power(o) : 0, base = c.pw ?? 0;
  return html`<div class=${cx('ol-slot', small && 'small', o.spent && 'spent', o.ctrl !== me && 'theirs', gear.length > 0 && 'geared', holo && 'looks', fan && 'fan', cls)} data-k=${o.uid} data-t=${o.uid} data-kind="card" data-owner=${o.owner}
    style=${gear.length ? { '--gn': peek.length } : null} onClick=${onTap} onPointerDown=${onDown}>
    <div class="ol-turn">
      ${holo && html`<${GearLooks} ids=${gear.map(x => x.id)} pack=${looks} Pic=${Pic} id=${o.id} />`}
      ${peek.map((x, i) => html`<div class=${cx('ol-gcard', kcls?.(x.uid))} data-k=${x.uid} data-t=${x.uid} data-kind="card" data-owner=${x.owner} style=${{ '--gi': peek.length - i }}
        onClick=${e => { e.stopPropagation(); tapK?.(x.uid); }}><${Pic} id=${x.id} /><span class="ol-gname">${(() => { const b = g.basePower(x) + (x.pwMod || 0); return b ? `${b > 0 ? '+' : ''}${b} ` : ''; })()}${g.card(x).n}</span></div>`)}
      <div class=${cx('ol-face', show ? 'up' : 'down', show && !o.up && !isField && 'seen')} key=${show ? 'u' : 'd'}>
        ${show ? html`<${Pic} id=${o.id} />` : html`<${Back} p=${o.owner} />`}
        ${show && isField && html`<span class=${cx('ol-pw', pw > base && 'buff', pw < base && 'nerf')}>${pw}</span>`}
        ${show && !isField && html`<span class="ol-lname">${c.n}</span>${!o.up && html`<span class="ol-seen">Face-down</span>`}`}
        ${isField && html`<span class="ol-uname">${c.n}</span>`}
        ${(o.lag || o.solo || gear.length > 3 || (holo && gear.length > 0) || note) && html`<span class="ol-flags">${o.lag ? html`<i>New</i>` : ''}${o.solo ? html`<i>Solo</i>` : ''}${note ? html`<i class="warn">${note}</i>` : ''}${gear.length > 3 || holo ? html`<i>${gear.length} gear</i>` : ''}</span>`}
      </div>
    </div>
  </div>`;
}

/** A player's strip: name and counters (piles the animations fly to), Legends, Gig dice and fixer dice. */
function Strip({ g, p, me, rival, looks, cls, tap, attackT, hover, onPile, canSell, sell }) {
  const P = g.P[p], ready = P.eddies.filter(u => !g.o(u).spent).length;
  return html`<div class=${cx('ol-strip', rival ? 'rival' : 'mine', g.turn === p && 'turn')} data-drop=${rival ? `side-${p}` : null} data-label=${rival ? 'Rival' : 'You'}>
    <div class="ol-who"><b class="ol-name">${P.name}</b>
      ${rival && P.hand.length > 0 && html`<span class="ol-rhand" title="cards in their hand">${P.hand.map(u => html`<span class="ol-rback" data-b=${curBacks[p] || 'cp'} data-k=${u} data-kind="card" data-owner=${p}></span>`)}</span>`}</div>
    <div class="ol-stats">
      <span class="ol-stat cred" title="Street Cred"><b><${OI} n="cred" s=${13} />${g.cred(p) ?? 0}</b><i>Cred</i></span>
      <span class=${cx('ol-stat gig', P.gigs.length >= 6 && 'near')} title="Gigs (7 wins)"><b><${OI} n="gigs" s=${13} />${P.gigs.length}/7</b><i>Gigs</i></span>
      <span class="ol-stat" title="Cards in hand"><b><${OI} n="hand" s=${13} />${P.hand.length}</b><i>Hand</i></span>
      <span class="ol-stat tap" data-pile=${`deck-${p}`} title="Deck" onClick=${() => onPile?.('deck', p)}><b><${OI} n="deck" s=${13} />${P.deck.length}</b><i>Deck</i></span>
      <span class=${cx('ol-stat eds', canSell && 'can-sell')} data-pile=${`eddies-${p}`} data-drop=${p === me ? 'eddies' : null} title=${canSell ? 'Drag a card here to sell it' : 'Eddies ready / all'}><b><${OI} n="eddies" s=${13} />${ready}/${P.eddies.length}</b><i>${canSell ? 'Sell here' : 'Eddies'}</i></span>
      <span class="ol-stat tap" data-pile=${`trash-${p}`} title="Trash" onClick=${() => onPile?.('trash', p)}><b><${OI} n="trash" s=${13} />${P.trash.length}</b><i>Trash</i></span>
    </div>
    ${sell && html`<div class=${cx('ol-sellzone', sell === 'hover' && 'hover')} data-drop="eddies"><${OI} n="sell" s=${26} /><b>${sell === 'hover' ? 'Let go to sell' : 'Sell here'}</b><i>+1 Eddie</i></div>`}
    <div class="ol-row">
      <div class="ol-legends">${P.legends.map(u => html`<${Slot} g=${g} o=${g.o(u)} me=${me} looks=${looks} small cls=${cls(u)} kcls=${cls} tapK=${x => tap(x, p !== me)} onTap=${() => tap(u, p !== me)} />`)}</div>
      <div class=${cx('ol-gigs', attackT && 'targeted', hover && 'hover', cls(`gigs-${p}`))} data-t=${`gigs-${p}`} onClick=${() => tap(`gigs-${p}`)}>
        ${P.gigs.map(d => html`<span class=${cx('ol-die', d.owner !== p && 'stolen', d.v === d.d && 'max', cls(d.uid))} data-k=${d.uid} data-t=${d.uid} data-owner=${d.owner} style=${{ '--dc': d.owner === me ? 'var(--me)' : 'var(--rv)' }}
          onClick=${e => { e.stopPropagation(); tap(d.uid); }}><i>d${d.d}</i><b key=${d.v}>${d.v}</b></span>`)}
        ${!P.gigs.length && html`<span class="ol-empty small">no Gigs</span>`}
      </div>
      <div class="ol-fixer">${P.fixer.map(d => html`<span class=${cx('ol-fdie', cls(d.uid))} data-k=${d.uid} data-t=${d.uid} data-owner=${d.owner} onClick=${() => tap(d.uid)}>d${d.d}</span>`)}</div>
    </div>
  </div>`;
}

/** Big pop-up for what just happened: a card played / an ability and what it did / a fight. Tap to skip. */
function Spotlight({ g, me, item, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, item.ms); return () => clearTimeout(t); }, []);
  const from = item.who === me ? 'from-me' : 'from-rival';
  if (item.kind === 'turn') return html`<div class=${cx('ol-spot turn', from)} onClick=${onDone}><div class="ol-turnflash">${item.mine ? 'Your turn' : `${g.P[item.who].name.split(' ')[0]}'s turn`}</div></div>`;
  if (item.kind === 'cards') return html`<div class=${cx('ol-spot', from)} onClick=${onDone}><div class="ol-spot-in fight">
    <div class="ol-spot-sub">${item.sub}</div>
    <div class="ol-fight">${item.ids.map((id, i) => html`<div class="ol-fcard reveal" style=${{ animationDelay: i * 180 + 'ms' }}><${Pic} id=${id} /></div>`)}</div>
    <div class="ol-spot-line">${item.names.join(' · ')}</div>
  </div></div>`;
  if (item.kind === 'fight') {
    const side = (id, pw, win, lose) => html`<div class=${cx('ol-fcard', win && 'win', lose && 'lose')}><${Pic} id=${id} /><b>${pw}</b></div>`;
    return html`<div class=${cx('ol-spot', from)} onClick=${onDone}><div class="ol-spot-in fight">
      <div class="ol-spot-sub">Fight</div>
      <div class="ol-fight">${side(item.ida, item.pa, item.aWins, !item.aWins)}<span class="ol-vs">VS</span>${side(item.idd, item.pd, item.dWins, !item.dWins)}</div>
      <div class="ol-spot-line">${item.aWins ? `${g.name(g.o(item.a))} wins` : item.dWins ? `${g.name(g.o(item.d))} wins` : 'Both lose'}</div>
    </div></div>`;
  }
  return html`<div class=${cx('ol-spot', from)} onClick=${onDone}><div class="ol-spot-in">
    <div class="ol-spot-sub">${item.sub}</div>
    <div class="ol-spot-card"><${Pic} id=${item.id} /></div>
    <div class="ol-spot-title">${item.title}</div>
    ${item.lines.map((l, i) => html`<div class="ol-spot-line" style=${{ animationDelay: 250 + i * 350 + 'ms' }}>${l}</div>`)}
  </div></div>`;
}

/** The game log as a story (20 Dec 2026; the user: "In log show clearly when and what happened and cards with
 *  images so ik what was used and why"): grouped by turn, newest turn first; each line with the time of the move,
 *  pictures of the cards involved, and effects grouped under the card that caused them. Hold a picture to see it big. */
function Story({ g, me, marks, onClose }) {
  const BIGK = new Set(['play', 'call', 'sell', 'ability', 'trigger', 'attack', 'block', 'fight', 'reveal', 'turn']);
  // what each log line was about (cards) and what caused it (a card's ability, a Program, a used ability)
  const cards = new Map(), cause = new Map();
  const add = (n, x) => { if (!x) return; const l = cards.get(n) || []; if (!l.some(y => y.uid === x.uid)) l.push(x); cards.set(n, l); };
  g.fxs.forEach((f, i) => {
    const pic = (u, extra) => g.objs[u] && { uid: u, id: g.objs[u].id, ...extra };
    if (['play', 'call', 'sell', 'ability', 'defeat', 'discard', 'block'].includes(f.k)) add(f.log, pic(f.uid));
    if (f.k === 'play' && f.to) add(f.log, pic(f.to, { on: true }));
    if (f.k === 'attack') { add(f.log, pic(f.uid)); add(f.log, f.target ? pic(f.target, { target: true }) : null); }
    if (f.k === 'fight') { add(f.log, pic(f.a, { pw: f.pa, win: f.aWins })); add(f.log, pic(f.d, { pw: f.pd, win: f.dWins })); }
    if (f.k === 'reveal') f.uids.forEach(u => add(f.log, pic(u)));
    // lines that happened because of a card
    let src = null, end = null;
    if (f.k === 'trigger') { src = f.uid; end = f.end; }
    else if ((f.k === 'play' && f.t === 'Program') || f.k === 'ability') { src = f.uid; const nx = g.fxs.slice(i + 1).find(x => BIGK.has(x.k) && x.k !== 'trigger' && x.k !== 'reveal'); end = nx ? nx.log : g.seq; }
    if (src && end != null) for (let n = f.log + 1; n <= end; n++) if (!cause.has(n) || f.k === 'trigger') cause.set(n, { uid: src, p: f.p, kind: f.k });
  });
  const timeOf = n => { const m = marks.find(x => x.n >= n); return m ? new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }) : ''; };
  // group into turns
  const turns = []; let cur = { title: 'Setup', lines: [] };
  for (const l of g.logs) {
    const m = l.t.match(/^— Turn (\d+): (.+) —$/);
    if (m) { turns.push(cur); cur = { title: `Round ${Math.ceil(+m[1] / 2)} · Turn ${m[1]} — ${m[2]}`, mine: m[2] === g.P[me].name, lines: [] }; continue; }
    cur.lines.push(l);
  }
  turns.push(cur);
  const Thumb = ({ x }) => html`<span class=${cx('ol-sthumb', x.target && 'target', x.on && 'on', x.win === true && 'win', x.win === false && 'lose')} data-pv=${x.id}><${Pic} id=${x.id} />${x.pw != null && html`<b>${x.pw}</b>`}</span>`;
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="sheet ol-sheet ol-storysheet">
    <div class="sheet-head"><b class="grow">What happened</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>
    <p class="small muted">Newest turn first. Hold a card picture to see it big.</p>
    ${turns.filter(t => t.lines.length).reverse().map(t => {
      let lastTime = '', lastCause = null;
      return html`<div class=${cx('ol-sturn', t.mine ? 'mine' : t.title !== 'Setup' && 'theirs')}>
        <div class="ol-stitle">${t.title}</div>
        ${t.lines.map(l => {
          const tm = timeOf(l.n), showT = tm && tm !== lastTime; lastTime = tm || lastTime;
          const c = cause.get(l.n), head = c && c.uid !== lastCause; lastCause = c ? c.uid : null;
          const cs = cards.get(l.n) || [];
          return html`${head && html`<div class="ol-scause"><${Thumb} x=${{ uid: c.uid, id: g.objs[c.uid]?.id }} /><span>${c.kind === 'trigger' ? 'Ability of' : c.kind === 'ability' ? 'Used' : 'Program'} <b>${g.name(g.o(c.uid))}</b>:</span></div>`}
            <div class=${cx('ol-sline', c && 'caused')}>
              ${showT ? html`<span class="ol-stime">${tm}</span>` : html`<span class="ol-stime"></span>`}
              <span class="ol-stext">${clean(l.t)}</span>
              ${cs.length > 0 && html`<span class="ol-sthumbs">${cs.map((x, i) => html`${i > 0 && cs[i - 1] && (x.target || x.pw != null) ? html`<i class="ol-sarrow">${x.pw != null ? 'vs' : '→'}</i>` : ''}<${Thumb} x=${x} />`)}</span>`}
            </div>`;
        })}
      </div>`;
    })}
  </div></div>`;
}

/** Trash (newest first) and, for your own deck, the cards left in it (grouped, not in order). */
function PileSheet({ g, me, pile, p, onClose }) {
  const P = g.P[p], mine = p === me;
  let body;
  if (pile === 'trash') {
    const list = [...P.trash].reverse().map(u => g.o(u)), gone = (P.removed || []).map(u => g.o(u));
    body = html`${!list.length && html`<p class="muted">Empty.</p>`}<div class="ol-pile">${list.map(o => html`<div class="ol-dcard" data-pv=${o.id}><${Pic} id=${o.id} /><span class="small">${g.name(o)}</span></div>`)}</div>
      ${gone.length > 0 && html`<h4>Removed from the game</h4><div class="ol-pile">${gone.map(o => html`<div class="ol-dcard" data-pv=${o.id}><${Pic} id=${o.id} /><span class="small">${g.name(o)}</span></div>`)}</div>`}`;
  } else if (!mine) body = html`<p>${P.deck.length} cards left in ${P.name.split(' ')[0]}'s deck.</p>`;
  else {
    const by = new Map(); for (const u of P.deck) { const o = g.o(u); const e = by.get(o.id) || { o, n: 0 }; e.n++; by.set(o.id, e); }
    const order = { Unit: 0, Gear: 1, Program: 2 };
    const list = [...by.values()].sort((a, b) => (order[g.card(a.o).t] ?? 3) - (order[g.card(b.o).t] ?? 3) || g.name(a.o).localeCompare(g.name(b.o)));
    body = html`<p class="small muted">What's left, not the order (that stays secret).</p><div class="ol-pile">${list.map(e => html`<div class="ol-dcard" data-pv=${e.o.id}><${Pic} id=${e.o.id} /><span class="small">${e.n > 1 ? `${e.n}× ` : ''}${g.name(e.o)}</span></div>`)}</div>`;
  }
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="sheet ol-sheet">
    <div class="sheet-head"><b class="grow">${pile === 'trash' ? `${mine ? 'Your' : `${P.name.split(' ')[0]}'s`} trash (${P.trash.length})` : `${mine ? 'Your' : `${P.name.split(' ')[0]}'s`} deck (${P.deck.length})`}</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>
    ${body}<p class="small muted">Hold a card to see it big.</p></div></div>`;
}

/** The card you're holding your finger on, big, with its text. */
/** PC: the card under the mouse, big, beside the board; it never catches the mouse. */
function HoverCard({ id, side }) {
  const c = db.cardById.get(id), text = db.texts?.cyberpunk?.[id] || '';
  return html`<div class=${cx('ol-hovcard', side)} aria-hidden="true"><div class="ol-bigpic"><${Pic} id=${id} /></div>
    ${text && html`<div class="ol-bigtext"><b>${c?.n || ''}</b><div class="small muted">${[c?.t, c?.cost != null ? `cost ${c.cost}` : '', c?.pw != null ? `power ${c.pw}` : ''].filter(Boolean).join(' · ')}</div><p>${text}</p></div>`}</div>`;
}
function BigCard({ id }) {
  const c = db.cardById.get(id), text = db.texts?.cyberpunk?.[id] || '';
  return html`<div class="ol-bigcard"><div class="ol-bigcard-in"><div class="ol-bigpic"><${Pic} id=${id} /></div>
    <div class="ol-bigtext"><b>${c?.n || ''}</b><div class="small muted">${[c?.t, c?.c, c?.cost != null ? `cost ${c.cost}` : '', c?.pw != null ? `power ${c.pw}` : '', c?.ram ? `RAM ${c.ram}` : ''].filter(Boolean).join(' · ')}</div>${text && html`<p>${text}</p>`}</div></div></div>`;
}

/** Rematch: your deck again, the other player gets an invite; if they asked first, join theirs. */
export function Rematch({ api, uid, gid, doc, me, onOpen }) {
  const [inv, setInv] = useState(invites.list);
  useEffect(() => invites.on(setInv), []);
  const [busy, setBusy] = useState(false);
  const theirs = inv.find(x => x.rematchOf === gid);
  const rv = 1 - me;
  if (theirs) return html`<button class="btn primary big" onClick=${() => { goSideways(); onOpen(theirs.gid || theirs.id); }}>${doc.names[rv].split(' ')[0]} wants a rematch — Join</button>`;
  const go = async () => {
    goSideways(); setBusy(true);
    const id = rid(20), deck = doc.decks[me];
    try {
      await api.create(id, { ...(isMtgDoc(doc) ? { game: 'mtg' } : {}), v: isMtgDoc(doc) ? MTG_DOC_V : ENGINE_V, seed: rid(16), created: Date.now(), status: 'open', uids: [uid], names: [api.name()], decks: [deck], timer: doc.timer || 0, rematchOf: gid, backs: [isMtgDoc(doc) ? myMtgBack() : myBack()] });
      remember(id, { deck: deck.name, host: true, ...(isMtgDoc(doc) ? { game: 'mtg' } : {}) });
      await api.invite(doc.uids[rv], id, { from: uid, name: api.name(), gid: id, deck: deck.name, at: Date.now(), rematchOf: gid }).catch(() => {});
      onOpen(id);
    } catch (e) { alert('Could not start the rematch: ' + e.message); setBusy(false); }
  };
  return html`<button class="btn primary big" disabled=${busy} onClick=${go}>Rematch</button>`;
}

const ACT_LABEL = (g, me, x) => {
  const o = x.o.uid && g.o(x.o.uid);
  if (x.o.k === 'play') return `Play — ${g.playCost(me, o)} €$`;
  if (x.o.k === 'sell') return 'Sell it (becomes an Eddie)';
  if (x.o.k === 'attack') return 'Attack';
  if (x.o.k === 'solo') return `Go Solo — ${g.playCost(me, o, 'solo')} €$`;
  if (x.o.k === 'legend') return `Play to the field — ${g.playCost(me, o, 'legend')} €$`;
  if (x.o.k === 'act') { const a = g.actsOf(o)[x.o.ai]; const c = typeof a.cost === 'function' ? a.cost(g, o) : a.cost || 0; return `${a.label}${c ? ` — ${c} €$` : ''}${a.spend ? ' (spend)' : ''}`; }
  if (x.o.k === 'block') return `Block with ${g.name(o)}`;
  if (x.o.k === 'call') return 'Call a Legend (1 €$)';
  if (x.o.k === 'done') return 'No (more) reactions';
  return x.o.k;
};

const cpInl = s => String(s).split(/\{([A-Za-z ]+)\}/).map((x, i) => (i % 2 ? html`<b class="ol-kw">${x}</b>` : x));
function CardSheet({ g, me, uid, opts, send, onClose, note }) {
  const o = g.o(uid), c = g.card(o), hidden = !o.up && !(o.ctrl === me && (o.zone === 'hand' || o.known));
  const text = db.texts?.cyberpunk?.[o.id] || '';
  const [plain, setPlain] = useState(db.explain?.cyberpunk?.[o.id]);
  useEffect(() => { loadExplain('cyberpunk').then(x => setPlain(x?.[o.id])); }, [o.id]);
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="sheet ol-sheet">
    <div class="sheet-head"><b class="grow">${hidden ? 'Face-down Legend' : g.name(o)}</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>
    ${!hidden && html`<div class="ol-cardinfo"><${Pic} id=${o.id} cls="big" /><div class="small">${c.t} · ${c.c} · cost ${c.cost ?? '–'}${c.pw != null ? ` · power ${o.zone === 'field' ? g.power(o) : c.pw}` : ''}${o.spent ? ' · spent' : ''}${text ? html`<p>${cpInl(text)}</p>` : ''}</div></div>`}
    ${!hidden && o.gear?.length > 0 && html`<div class="ol-gearrow"><span class="small muted">Gear on it (tap to read)</span>${g.gearOf(o).map(x => html`<button key=${x.uid} aria-label=${g.name(x)} onClick=${() => peek(x.id)}><${Pic} id=${x.id} /><span>${g.card(x).n}</span></button>`)}</div>`}
    ${note && html`<p class="ol-why"><b>Can't attack now.</b> ${note}</p>`}
    ${opts.map(x => html`<button class="btn primary" onClick=${() => { send(x.i); onClose(); }}>${ACT_LABEL(g, me, x)}</button>`)}
    ${opts.some(x => x.o.k === 'play') && html`<p class="small muted">Tip: you can also drag cards from your hand onto the table.</p>`}
    ${!hidden && plain && html`<div class="explain"><b>In plain words:</b> ${cpInl(plain)}</div>`}
    ${!hidden && html`<${GoodToKnow} game="cyberpunk" c=${c} text=${text} show=${cpInl} open=${1} />`}
    ${!hidden && html`<button class="btn" onClick=${() => { onClose(); peek(o.id); }}>Card page</button>`}
  </div></div>`;
}

/** Decisions other than your main move, docked at the bottom so the board stays in view. "▾" tucks it away. */
function AskDock({ g, me, ask, send, sel, setSel, boardPick, open, setOpen }) {
  const title = ask.prompt || (ask.type === 'react' ? 'React to the attack?' : g.phase === 'mulligan' ? 'Keep your hand?' : 'Your choice');
  if (!open) return html`<button class="ol-dock-min" onClick=${() => setOpen(true)}>▴ ${title}</button>`;
  const head = html`<div class="ol-dock-head"><b class="grow">${title}</b><button class="icon-btn" aria-label="Hide to see the board" onClick=${() => setOpen(false)}>▾</button></div>`;
  const toggle = i => setSel(s => (s.includes(i) ? s.filter(x => x !== i) : ask.max === 1 ? [i] : s.length < ask.max ? [...s, i] : s));
  const shown = (ask.show || []).filter(u => g.objs[u]);
  const showRow = shown.length > 0 && html`<div class="ol-dock-cards">${shown.map(u => html`<div class="ol-dcard" data-pv=${g.o(u).id}><${Pic} id=${g.o(u).id} /><span class="small">${g.name(g.o(u))}</span></div>`)}</div>`;
  let body;
  if (ask.type === 'react') {
    const A = g.attack;
    body = html`<p class="small">${A ? `${g.name(g.o(A.attacker))} (power ${g.power(g.o(A.attacker))}) attacks ${A.target ? g.name(g.o(A.target)) : 'your Gig area'}.` : ''}${ask.options.some(o => o.k === 'block') ? ' Tap a glowing Unit to block with it.' : ''}</p>
      <div class="ol-dock-btns">${ask.options.map((o, i) => html`<button class=${cx('btn', o.k !== 'done' && 'primary')} onClick=${() => send(i)}>${ACT_LABEL(g, me, { o, i }) + (o.k === 'play' ? ` ${g.name(g.o(o.uid))}` : o.k === 'act' ? ` · ${g.name(g.o(o.uid))}` : '')}</button>`)}</div>`;
  } else if (ask.type === 'option') body = html`${showRow}<div class="ol-dock-btns">${ask.options.map((t, i) => html`<button class="btn primary" onClick=${() => send(i)}>${t}</button>`)}</div>`;
  else if (ask.type === 'yesno' && g.phase === 'mulligan') body = html`
    <div class="ol-dock-cards">${g.P[me].hand.map(u => html`<div class="ol-dcard" data-pv=${g.o(u).id}><${Pic} id=${g.o(u).id} /><span class="small">${g.card(g.o(u)).n}</span></div>`)}</div>
    <div class="ol-dock-btns"><button class="btn primary" onClick=${() => send(false)}>Keep these</button><button class="btn" onClick=${() => send(true)}>Mulligan (draw 6 new)</button></div>`;
  else if (ask.type === 'yesno') body = html`${showRow}<div class="ol-dock-btns ol-dock-go"><button class="btn primary" onClick=${() => send(true)}>Yes</button><button class="btn" onClick=${() => send(false)}>No</button></div>`;
  else if (ask.type === 'number') body = html`<div class="ol-nums">${Array.from({ length: ask.max - ask.min + 1 }, (_, k) => ask.min + k).map(n => html`<button class="btn primary" onClick=${() => send(n)}>${n}</button>`)}</div>`;
  else if (ask.type === 'pick') {
    const one = ask.min === 1 && ask.max === 1;
    const okCount = sel.length >= ask.min && sel.length <= ask.max;
    // short names on the buttons: "Your d10: 9", "Karolina's d10: 9" (full names made 9 Gig buttons wrap into a wall, 22 Dec)
    const mine = g.P[me].name, theirs = g.P[1 - me].name;
    const short = s => String(s).split(`${mine}'s `).join('Your ').split(`${theirs}'s `).join(`${theirs.split(' ')[0]}'s `);
    const labelled = ask.from.map((x, i) => ({ x, i, l: ask.labels?.[i] != null ? short(ask.labels[i]) : (typeof x === 'object' && x?.t === 'gigs' ? 'Gig area' : null) })).filter(y => y.l);
    const cards = !boardPick && ask.from.map((x, i) => ({ x, i })).filter(y => typeof y.x === 'string' && g.objs[y.x] && !ask.labels?.[y.i]);
    body = html`
      <p class="small muted">${boardPick ? (one ? 'Tap one on the board.' : `Tap on the board · ${sel.length}/${ask.max}`) : one ? 'Pick 1' : `Pick ${ask.min === ask.max ? ask.min : `${ask.min}–${ask.max}`} · ${sel.length} picked`}</p>
      ${labelled.length > 0 && html`<div class="ol-dock-btns chips">${labelled.map(y => html`<button class=${cx('btn', (one || sel.includes(y.i)) && 'primary')} onClick=${() => (one ? send([y.i]) : toggle(y.i))}>${y.l}</button>`)}</div>`}
      ${cards && cards.length > 0 && html`<div class="ol-dock-cards">${cards.map(({ x, i }) => {
        const o = g.o(x), seen = o.ctrl === me && o.known, hid = !seen && (ask.hidden || (!o.up && o.zone === 'legends'));
        return html`<button class=${cx('ol-dcard', sel.includes(i) && 'on')} data-pv=${hid ? null : o.id} onClick=${() => toggle(i)}>${hid ? html`<${Back} p=${o.owner} />` : html`<${Pic} id=${o.id} />`}<span class="small">${hid ? `Legend ${i + 1}` : `${g.card(o).n}${o.zone === 'field' ? ` · ${g.power(o)}` : ''}`}</span></button>`;
      })}</div>`}
      ${!(one && (boardPick || labelled.length === ask.from.length)) && html`<div class="ol-dock-btns ol-dock-go"><button class="btn primary" disabled=${!okCount} onClick=${() => send(sel)}>${ask.min === 0 && !sel.length ? 'None' : 'Confirm'}</button></div>`}`;
  }
  return html`<div class=${cx('ol-dock', boardPick && 'slim')}>${head}${body}</div>`;
}
