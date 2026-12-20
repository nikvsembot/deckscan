// "Play online": Cyberpunk TCG against a friend on their own phone, with the full rules engine (engine.js +
// cards.js). Both phones replay the same answer log from Firestore, so they always show the same game.
import { html, useState, useEffect, useRef, useMemo } from '../../vendor/ui.mjs';
import { store } from '../store.js';
import { db, imageUrl, loadTexts } from '../data.js';
import { sync, onlineDb } from '../sync.js';
import { checkDeck } from '../decks.js';
import { Game, ENGINE_V } from './engine.js';
import { SCRIPTS } from './cards.js';

const KEY = 'deckscan.online';
const cx = (...a) => a.filter(Boolean).join(' ');
const ls = { get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} } };
const rid = n => { const a = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint32Array(n)); for (const x of r) s += a[x % a.length]; return s; };
export const playLink = id => location.origin + location.pathname.replace(/index\.html$/, '') + '#play=' + id;
export const parsePlay = hash => { const m = String(hash || '').match(/#play=([A-Za-z0-9]{12,40})/); return m ? m[1] : null; };
const COL = { Red: '#ff4d5a', Blue: '#3d8bff', Green: '#35d07f', Yellow: '#f6e51c' };
const remember = (id, patch) => { const s = ls.get(); s.games = (s.games || []).filter(x => x.id !== id); s.games.unshift({ id, at: Date.now(), ...patch }); s.games = s.games.slice(0, 20); s.cur = id; ls.set(s); };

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
const inApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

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
/** A game id from a pasted link or code. */
const parseCode = t => parsePlay(t) || (String(t || '').trim().match(/^[A-Za-z0-9]{20}$/) || [])[0] || null;

// ───────────────────────── the section ─────────────────────────
export function OnlineView() {
  const [sy, setSy] = useState(sync.status);
  useEffect(() => sync.on(() => setSy(sync.status)), []);
  const [api, setApi] = useState(null);
  useEffect(() => { (globalThis.__onlineFake ? Promise.resolve(globalThis.__onlineFake) : onlineDb()).then(setApi); }, [sy]);   // __onlineFake: local two-page tests
  const [gid, setGid] = useState(() => parsePlay(location.hash) || null);
  useEffect(() => { const h = () => { const id = parsePlay(location.hash); if (id) setGid(id); }; addEventListener('hashchange', h); addEventListener('deckscan:play', h); return () => { removeEventListener('hashchange', h); removeEventListener('deckscan:play', h); }; }, []);
  useEffect(() => { const id = sessionStorage.getItem('deckscan.playLink'); if (id) { sessionStorage.removeItem('deckscan.playLink'); setGid(id); } }, []);
  const uid = api?.uid();
  if (sync.status === 'off' && !globalThis.__onlineFake) return html`<main class="tab-online"><p class="muted">Online play needs the app's sync (Firebase), which isn't set up here.</p></main>`;
  if (!uid) return html`<main class="tab-online"><h2>Play online</h2><p>Sign in with Google first (Settings → Sign in), so your friend's phone can find the game. They need to be signed in too.</p></main>`;
  if (gid) return html`<${GameRoom} key=${gid} api=${api} uid=${uid} gid=${gid} onLeave=${() => { setGid(null); history.replaceState(null, '', '#online'); }} />`;
  return html`<${Lobby} api=${api} uid=${uid} onOpen=${id => { setGid(id); history.replaceState(null, '', '#online'); }} />`;
}

function deckData(d) { return { name: d.name, legends: [...(d.legends || [])], main: { ...d.main } }; }
function legalDecks() {
  return Object.values(store.state.decks).filter(d => d.game === 'cyberpunk').map(d => ({ d, ok: checkDeck(d).checks.every(c => c.ok || /tournament/i.test(c.text)) })).sort((a, b) => b.ok - a.ok || a.d.name.localeCompare(b.d.name));
}
function DeckPick({ title, onPick, onClose }) {
  const list = legalDecks();
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="sheet ol-sheet">
    <div class="sheet-head"><b class="grow">${title}</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>
    ${!list.length && html`<p class="muted">You have no Cyberpunk decks yet. Make one in Decks first.</p>`}
    ${list.map(({ d, ok }) => html`<button class=${cx('ol-deck', !ok && 'bad')} disabled=${!ok} onClick=${() => onPick(d)}><b>${d.name}</b><span class="small muted">${ok ? `${Object.values(d.main).reduce((a, b) => a + b, 0)} cards` : 'not a legal deck (needs 3 Legends + 40–50 cards)'}</span></button>`)}
  </div></div>`;
}

function Lobby({ api, uid, onOpen }) {
  const [pick, setPick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [inv, setInv] = useState(invites.list);
  useEffect(() => invites.on(setInv), []);
  const [code, setCode] = useState('');
  const saved = ls.get().games || [];
  const openCode = t => { const id = parseCode(t); if (id) onOpen(id); else alert("That isn't a Deckscan game link or code."); };
  const paste = async () => { try { const t = await navigator.clipboard.readText(); setCode(t); if (parseCode(t)) openCode(t); } catch { alert('Long-press the box and choose Paste.'); } };
  const create = async d => {
    setBusy(true); setPick(false);
    const id = rid(20);
    try {
      await api.create(id, { v: ENGINE_V, seed: rid(16), created: Date.now(), status: 'open', uids: [uid], names: [api.name()], decks: [deckData(d)] });
      remember(id, { deck: d.name, host: true }); onOpen(id);
    } catch (e) { alert('Could not create the game: ' + e.message); }
    setBusy(false);
  };
  return html`<main class="tab-online">
    <h2>Play online</h2>
    ${inv.map(x => html`<div class="ol-invite"><div class="grow"><b>📨 ${x.name || 'A friend'} invites you to play</b><div class="small muted">${x.deck ? `Their deck: ${x.deck} · ` : ''}${new Date(x.at).toLocaleString()}</div></div>
      <button class="btn primary" onClick=${() => onOpen(x.gid || x.id)}>Join</button><button class="icon-btn" aria-label="Dismiss" onClick=${() => api.dropInvite(x.id).catch(() => {})}>✕</button></div>`)}
    <p class="muted">Cyberpunk TCG against a friend on their own phone, full official rules. You see your hand and both fields; every card effect is done by the app.</p>
    <button class="btn primary big" disabled=${busy} onClick=${() => setPick(true)}>＋ New online game</button>
    <p class="small muted">Then invite your friend: it pops up in their Deckscan app (or send them the link).</p>
    <h4>Got a link?</h4>
    <div class="row gap ol-code"><input class="grow" placeholder="Paste the game link or code" value=${code} onInput=${e => setCode(e.target.value)} onKeyDown=${e => e.key === 'Enter' && openCode(code)} />
      ${code ? html`<button class="btn primary" onClick=${() => openCode(code)}>Open</button>` : html`<button class="btn" onClick=${paste}>📋 Paste</button>`}</div>
    ${saved.length > 0 && html`<h4>Your online games</h4>${saved.map(s => html`<button class="lib-row" onClick=${() => onOpen(s.id)}><div class="grow left"><div class="name">${s.vs ? `vs ${s.vs}` : 'Waiting for a rival'}</div><div class="small muted">${s.deck || ''} · ${new Date(s.at).toLocaleString()}</div></div><span class="small">${s.over ? 'Over' : 'Open ›'}</span></button>`)}`}
    ${pick && html`<${DeckPick} title="Play which deck?" onPick=${create} onClose=${() => setPick(false)} />`}
  </main>`;
}

// ───────────────────────── a game ─────────────────────────
function GameRoom({ api, uid, gid, onLeave }) {
  const [doc, setDoc] = useState(undefined);
  const [acts, setActs] = useState([]);
  useEffect(() => api.watchGame(gid, setDoc), [gid]);
  useEffect(() => api.watchActions(gid, setActs, () => {}), [gid, doc?.uids?.length]);
  const [joinPick, setJoinPick] = useState(false);
  // an invite to this game is used up once I've joined it, or once someone else has
  const full = doc?.uids?.length === 2, host = doc?.uids?.[0] === uid;
  useEffect(() => { if (full && !host) api.dropInvite?.(gid).catch(() => {}); }, [full, host]);
  if (doc === undefined) return html`<main class="tab-online"><p class="muted">Loading the game…</p></main>`;
  if (doc === null) return html`<main class="tab-online"><p>This game doesn't exist (or you can't open it).</p><button class="btn" onClick=${onLeave}>Back</button></main>`;
  const me = doc.uids.indexOf(uid);
  if (doc.uids.length < 2) {
    if (me === 0) return html`<main class="tab-online"><h2>Waiting for your rival</h2>
      <${InviteButtons} api=${api} uid=${uid} gid=${gid} doc=${doc} />
      <p>${api.people?.().length ? 'Or send' : 'Send'} this link. When they open it and pick a deck, the game starts here by itself.</p>
      <div class="ol-link">${playLink(gid)}</div>
      <div class="row gap"><button class="btn primary" onClick=${() => navigator.share ? navigator.share({ text: `Play Cyberpunk TCG with me in Deckscan:\n${playLink(gid)}` }).catch(() => {}) : navigator.clipboard.writeText(playLink(gid))}>Send link</button>
      <button class="btn" onClick=${() => navigator.clipboard.writeText(playLink(gid))}>Copy link</button></div>
      <p class="small muted">Your deck: ${doc.decks[0]?.name}</p><button class="btn" onClick=${onLeave}>Back</button></main>`;
    const join = async d => {
      setJoinPick(false);
      try { await api.update(gid, { uids: [doc.uids[0], uid], names: [doc.names[0], api.name()], decks: [doc.decks[0], deckData(d)], status: 'playing', started: Date.now() }); remember(gid, { deck: d.name, vs: doc.names[0] }); api.dropInvite?.(gid).catch(() => {}); }
      catch (e) { alert('Could not join: ' + e.message); }
    };
    return html`<main class="tab-online"><h2>${doc.names[0]} invites you to play</h2>
      <p>Cyberpunk TCG, full rules, each on your own phone.</p>
      ${!inApp() && html`<p class="small muted">Opened in the browser? You can play right here. In the Deckscan app it works too: Play online → paste the link.</p>`}
      <button class="btn primary big" onClick=${() => setJoinPick(true)}>Pick a deck and join</button>
      <button class="btn" onClick=${onLeave}>Not now</button>
      ${joinPick && html`<${DeckPick} title="Join with which deck?" onPick=${join} onClose=${() => setJoinPick(false)} />`}</main>`;
  }
  if (me < 0) { return html`<main class="tab-online"><p>This game already started between ${doc.names.join(' and ')}.</p><button class="btn" onClick=${onLeave}>Back</button></main>`; }
  if (doc.v !== ENGINE_V) return html`<main class="tab-online"><p>This game was made with a ${doc.v > ENGINE_V ? 'newer' : 'older'} version of the app. ${doc.v > ENGINE_V ? 'Close and reopen the app to update, then open it again.' : "It can't be continued."}</p><button class="btn" onClick=${onLeave}>Back</button></main>`;
  return html`<${Table} api=${api} uid=${uid} gid=${gid} doc=${doc} acts=${acts} me=${me} onLeave=${onLeave} />`;
}

/** "Invite <name>" for everyone linked through the shared library: the invite pops up in their app. */
function InviteButtons({ api, uid, gid, doc }) {
  const people = api.people?.() || [];
  const [sent, setSent] = useState({});
  if (!people.length) return null;
  const send = async p => {
    setSent(x => ({ ...x, [p.uid]: 'sending' }));
    try { await api.invite(p.uid, gid, { from: uid, name: doc.names[0], gid, deck: doc.decks[0]?.name || '', at: Date.now() }); setSent(x => ({ ...x, [p.uid]: 'ok' })); }
    catch (e) { setSent(x => ({ ...x, [p.uid]: null })); alert('Could not send the invite: ' + e.message); }
  };
  return html`<div class="ol-invites">${people.map(p => html`<button class=${cx('btn big', sent[p.uid] === 'ok' ? '' : 'primary')} disabled=${!!sent[p.uid]} onClick=${() => send(p)}>${sent[p.uid] === 'ok' ? `✓ Invited ${p.name} — it pops up in their app` : sent[p.uid] ? 'Sending…' : `📨 Invite ${p.name}`}</button>`)}</div>`;
}

/** Keeps a Game in step with the action log (incrementally; rebuilds if the log ever shrinks). */
function useGame(doc, acts) {
  const ref = useRef(null);
  const [, bump] = useState(0);
  const lib = useMemo(() => ({ cards: db.cardById, scripts: SCRIPTS }), []);
  useEffect(() => {
    let st = ref.current;
    if (!st || acts.length < st.n || st.err) {   // rebuild from the whole log (also retries after a problem)
      const setup = { seed: doc.seed, players: doc.decks.map((d, i) => ({ name: doc.names[i], legends: d.legends, main: d.main })) };
      st = ref.current = { g: new Game(setup, lib), n: 0, err: null };
    }
    for (const a of acts.slice(st.n)) {
      if (st.err) break;
      if (a.id != null && a.id !== String(st.n).padStart(6, '0')) break;   // a gap: wait for the missing move
      if (doc.uids[a.who ?? a.concede] !== a.by) { st.err = 'A move came from the wrong player.'; break; }
      if (a.concede != null) st.g.concede(a.concede);
      else if (a.h && a.h !== st.g.stateHash()) { st.err = `Your phones got out of step at move ${st.n + 1}.`; break; }
      else { const e = st.g.act(a.who, a.ans); if (e) st.err = `Move ${st.n + 1} was refused: ${e}`; }
      st.n++;
    }
    bump(x => x + 1);
  }, [acts.length, acts[acts.length - 1]?.id, doc.seed]);
  return ref.current;
}

function Table({ api, uid, gid, doc, acts, me, onLeave }) {
  const st = useGame(doc, acts);
  const [sent, setSent] = useState(-1);
  const [sheet, setSheet] = useState(null);   // { uid } card actions | 'log' | 'menu'
  const over = st?.g?.winner != null, rv = 1 - me;
  useEffect(() => { remember(gid, { vs: doc.names[rv], deck: doc.decks[me]?.name, over }); }, [over]);
  useEffect(() => { loadTexts('cyberpunk').then(() => {}); }, []);
  if (!st) return html`<main class="tab-online"><p class="muted">Setting up…</p></main>`;
  const g = st.g, ask = g.ask;
  const mine = ask && ask.who === me && sent !== acts.length;
  const send = ans => { const h = g.stateHash(); setSent(acts.length); setSheet(null); api.push(gid, acts.length, { by: uid, who: me, ans, h, at: Date.now() }).catch(() => setSent(-1)); };
  const concede = () => { if (confirm('Concede this game?')) api.push(gid, acts.length, { by: uid, concede: me, at: Date.now() }).catch(() => {}); };
  const opts = mine && ask.type === 'main' ? ask.options : [];
  const optsFor = u => opts.map((o, i) => ({ o, i })).filter(x => x.o.uid === u);
  const glow = u => mine && ask.type === 'main' && optsFor(u).length > 0;
  const tap = o => setSheet({ uid: o.uid });
  const P = g.P[me], R = g.P[rv];
  const status = g.winner != null ? (g.winner === 'tie' ? 'Tie' : `${g.P[g.winner].name} wins`) : g.phase === 'setup' || g.phase === 'mulligan' ? 'Setting up' : `Turn ${g.turnN} · ${g.turn === me ? 'Your turn' : `${R.name}'s turn`}${g.overtime ? ' · ⏱ Overtime' : ''}`;
  const lastLog = g.logs.slice(-2).map(l => l.t);
  return html`<main class="tab-online ol-table">
    <${Side} g=${g} p=${rv} me=${me} rival onTap=${o => setSheet({ uid: o.uid, view: true })} />
    <div class="ol-field rival">${g.units(rv).map(o => html`<${Unit} g=${g} o=${o} me=${me} onTap=${() => setSheet({ uid: o.uid, view: true })} target=${g.attack?.target === o.uid} />`)}${!R.field.length && html`<span class="muted small">no Units</span>`}</div>
    <div class="ol-mid">
      <div class="ol-status"><b>${status}</b>${g.attack && g.winner == null && html` · ⚔️ ${g.name(g.o(g.attack.attacker))} → ${g.attack.target ? g.name(g.o(g.attack.target)) : 'Gig area'}`}</div>
      <div class="ol-log" onClick=${() => setSheet('log')}>${lastLog.map(t => html`<div>${t}</div>`)}</div>
      ${st.err && html`<div class="ol-warn">⚠️ ${st.err} The two phones don't show the same game. Both of you: close Deckscan completely and open it again. If this stays, start a new game (≡ → Back).</div>`}
    </div>
    <div class="ol-field mine">${g.units(me).map(o => html`<${Unit} g=${g} o=${o} me=${me} glow=${glow(o.uid)} onTap=${() => tap(o)} target=${g.attack?.target === o.uid} />`)}${!P.field.length && html`<span class="muted small">no Units</span>`}</div>
    <${Side} g=${g} p=${me} me=${me} glow=${glow} onTap=${tap} />
    <div class="ol-hand">${P.hand.map(u => { const o = g.o(u), c = g.card(o); return html`<button class=${cx('ol-hcard', glow(u) && 'glow')} onClick=${() => tap(o)}><${Pic} id=${o.id} /><span class="ol-cost">${c.cost ?? '–'}</span>${c.eddie && html`<span class="ol-eddie">€</span>`}<span class="ol-hname">${c.n}</span></button>`; })}${!P.hand.length && html`<span class="muted small">empty hand</span>`}</div>
    <div class="ol-bar">
      <button class="btn" onClick=${() => setSheet('menu')}>≡</button>
      ${mine && ask.type === 'main' && opts.some(o => o.k === 'call') && html`<button class="btn" onClick=${() => send(opts.findIndex(o => o.k === 'call'))}>📣 Call a Legend</button>`}
      <span class=${cx('grow small', mine ? 'ol-yours' : 'muted')}>${!ask ? '' : mine ? (ask.type === 'main' ? 'Your move: tap a glowing card' : 'Your choice') : ask.who === me ? 'Sending…' : `Waiting for ${R.name}…`}</span>
      ${mine && ask.type === 'main' && (opts.some(o => o.k === 'end') ? html`<button class="btn primary" onClick=${() => send(opts.findIndex(o => o.k === 'end'))}>End turn</button>` : html`<span class="small ol-must">A Unit must attack first</span>`)}
    </div>
    ${mine && ask.type !== 'main' && html`<${AskSheet} g=${g} me=${me} ask=${ask} send=${send} />`}
    ${sheet?.uid && html`<${CardSheet} g=${g} me=${me} uid=${sheet.uid} opts=${sheet.view ? [] : optsFor(sheet.uid)} send=${send} onClose=${() => setSheet(null)} />`}
    ${sheet === 'log' && html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && setSheet(null)}><div class="sheet ol-sheet"><div class="sheet-head"><b class="grow">Game log</b><button class="icon-btn" aria-label="Close" onClick=${() => setSheet(null)}>✕</button></div>
      <div class="ol-loglist">${[...g.logs].reverse().slice(0, 150).map(l => html`<div>${l.t}</div>`)}</div></div></div>`}
    ${sheet === 'menu' && html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && setSheet(null)}><div class="sheet ol-sheet"><div class="sheet-head"><b class="grow">Game</b><button class="icon-btn" aria-label="Close" onClick=${() => setSheet(null)}>✕</button></div>
      <button class="btn" onClick=${() => setSheet('log')}>📜 Game log</button>
      <button class="btn" onClick=${() => { navigator.clipboard?.writeText(playLink(gid)); setSheet(null); }}>🔗 Copy this game's link</button>
      ${g.winner == null && html`<button class="btn bad" onClick=${concede}>🏳️ Concede</button>`}
      <button class="btn" onClick=${onLeave}>← Back to online games</button></div></div>`}
    ${g.winner != null && html`<div class="ol-over"><div class="ol-over-box"><h2>${g.winner === 'tie' ? 'Tie' : g.winner === me ? '🏆 You win!' : `${R.name} wins`}</h2><p>${g.reason}</p><button class="btn primary" onClick=${onLeave}>Back to online games</button><button class="btn" onClick=${() => setSheet('log')}>Game log</button></div></div>`}
  </main>`;
}

function Side({ g, p, me, rival, glow, onTap }) {
  const P = g.P[p];
  const ready = P.eddies.filter(u => !g.o(u).spent).length;
  return html`<div class=${cx('ol-side', rival && 'rival')}>
    <div class="ol-who"><b>${P.name}</b><span>☆ ${g.cred(p) ?? '–'}</span><span title="cards in hand">✋ ${P.hand.length}</span><span title="deck">🂠 ${P.deck.length}</span><span title="Eddies ready / all">€ ${ready}/${P.eddies.length}</span><span title="trash">🗑 ${P.trash.length}</span></div>
    <div class="ol-row">
      <div class="ol-legends">${P.legends.map(u => { const o = g.o(u); const show = o.up || (p === me && o.known); return html`<button class=${cx('ol-leg', o.up && 'up', o.spent && 'spent', glow && glow(u) && 'glow')} onClick=${() => onTap(o)}>${show ? html`<${Pic} id=${o.id} cls="leg" /><span class="ol-lname">${g.card(o).n}${!o.up ? ' (known)' : ''}</span>` : html`<span class="ol-back">LEGEND</span>`}${o.spent && html`<span class="ol-spent">spent</span>`}</button>`; })}</div>
      <div class="ol-gigs">${P.gigs.map(d => html`<span class=${cx('ol-die', d.v === d.d && 'max', d.v === 1 && 'min')}>d${d.d}<b>${d.v}</b></span>`)}${P.fixer.length > 0 && html`<span class="ol-fixer">fixer: ${P.fixer.map(d => 'd' + d.d).join(' ')}</span>`}</div>
    </div>
  </div>`;
}

function Unit({ g, o, me, glow, target, onTap }) {
  const c = g.card(o);
  return html`<button class=${cx('ol-unit', o.spent && 'spent', glow && 'glow', target && 'target', o.ctrl !== me && 'theirs')} onClick=${onTap}>
    <${Pic} id=${o.id} /><span class="ol-pw">${g.power(o)}</span>
    <span class="ol-uname">${c.n}</span>
    <span class="ol-flags">${o.spent ? 'spent ' : ''}${o.lag ? '⏳' : ''}${o.solo ? '★' : ''}${o.gear.length ? `⚙${o.gear.length}` : ''}</span>
  </button>`;
}

const ACT_LABEL = (g, me, x) => {
  const o = x.o.uid && g.o(x.o.uid);
  if (x.o.k === 'play') return `Play — ${g.playCost(me, o)} €$`;
  if (x.o.k === 'sell') return 'Sell it (becomes an Eddie)';
  if (x.o.k === 'attack') return '⚔️ Attack';
  if (x.o.k === 'solo') return `⚡ Go Solo — ${g.playCost(me, o, 'solo')} €$`;
  if (x.o.k === 'legend') return `Play to the field — ${g.playCost(me, o, 'legend')} €$`;
  if (x.o.k === 'act') { const a = g.actsOf(o)[x.o.ai]; const c = typeof a.cost === 'function' ? a.cost(g, o) : a.cost || 0; return `${a.label}${c ? ` — ${c} €$` : ''}${a.spend ? ' (spend)' : ''}`; }
  if (x.o.k === 'block') return `🛡 Block with ${g.name(o)}`;
  if (x.o.k === 'call') return '📣 Call a Legend (1 €$)';
  if (x.o.k === 'done') return 'No (more) reactions';
  return x.o.k;
};

function CardSheet({ g, me, uid, opts, send, onClose }) {
  const o = g.o(uid), c = g.card(o), hidden = !o.up && !(o.ctrl === me && (o.zone === 'hand' || o.known));
  const text = db.texts?.cyberpunk?.[o.id] || '';
  return html`<div class="sheet-bg" onClick=${e => e.target === e.currentTarget && onClose()}><div class="sheet ol-sheet">
    <div class="sheet-head"><b class="grow">${hidden ? 'Face-down Legend' : g.name(o)}</b><button class="icon-btn" aria-label="Close" onClick=${onClose}>✕</button></div>
    ${!hidden && html`<div class="ol-cardinfo"><${Pic} id=${o.id} cls="big" /><div class="small">${c.t} · ${c.c} · cost ${c.cost ?? '–'}${c.pw != null ? ` · power ${o.zone === 'field' ? g.power(o) : c.pw}` : ''}${o.gear?.length ? html`<br />Gear: ${g.gearOf(o).map(x => g.name(x)).join(', ')}` : ''}${text ? html`<p>${text}</p>` : ''}</div></div>`}
    ${opts.map(x => html`<button class="btn primary" onClick=${() => { send(x.i); onClose(); }}>${ACT_LABEL(g, me, x)}</button>`)}
    ${!hidden && html`<button class="btn" onClick=${() => { onClose(); peek(o.id); }}>Card page</button>`}
  </div></div>`;
}

/** Every decision that isn't the main-phase menu: reactions, picks, options, yes/no, numbers. */
function AskSheet({ g, me, ask, send }) {
  const [sel, setSel] = useState([]);
  const [num, setNum] = useState(ask.min ?? 0);
  useEffect(() => { setSel([]); setNum(ask.min ?? 0); }, [ask.n]);
  const head = html`<div class="sheet-head"><b class="grow">${ask.prompt || (ask.type === 'react' ? 'React?' : 'Your choice')}</b></div>`;
  let body;
  if (ask.type === 'react') {
    const A = g.attack;
    body = html`<p class="small">${A ? `${g.name(g.o(A.attacker))} (power ${g.power(g.o(A.attacker))}) attacks ${A.target ? g.name(g.o(A.target)) : 'your Gig area'}.` : ''}</p>
      ${ask.options.map((o, i) => html`<button class=${cx('btn', o.k !== 'done' && 'primary')} onClick=${() => send(i)}>${ACT_LABEL(g, me, { o, i }) + (o.k === 'play' ? ` ${g.name(g.o(o.uid))}` : o.k === 'act' ? ` · ${g.name(g.o(o.uid))}` : '')}</button>`)}`;
  } else if (ask.type === 'option') body = ask.options.map((t, i) => html`<button class="btn primary" onClick=${() => send(i)}>${t}</button>`);
  else if (ask.type === 'yesno') body = html`<div class="row gap"><button class="btn primary grow" onClick=${() => send(true)}>Yes</button><button class="btn grow" onClick=${() => send(false)}>No</button></div>`;
  else if (ask.type === 'number') body = html`<div class="ol-nums">${Array.from({ length: ask.max - ask.min + 1 }, (_, k) => ask.min + k).map(n => html`<button class=${cx('btn', n === num && 'primary')} onClick=${() => setNum(n)}>${n}</button>`)}</div><button class="btn primary big" onClick=${() => send(num)}>OK</button>`;
  else if (ask.type === 'pick') {
    const toggle = i => setSel(s => (s.includes(i) ? s.filter(x => x !== i) : ask.max === 1 ? [i] : s.length < ask.max ? [...s, i] : s));
    const item = (x, i) => {
      const on = sel.includes(i);
      if (typeof x === 'string' && g.objs[x]) {
        const o = g.o(x), hid = ask.hidden || (!o.up && o.zone === 'legends' && !(o.ctrl === me && o.known));
        return html`<button class=${cx('ol-pickcard', on && 'on')} onClick=${() => toggle(i)}>${hid ? html`<span class="ol-back">LEGEND ${i + 1}</span>` : html`<${Pic} id=${o.id} /><span class="small">${g.name(o)}${o.zone === 'field' ? ` · ${g.power(o)}` : ''}</span>`}</button>`;
      }
      return html`<button class=${cx('btn', on && 'primary')} onClick=${() => toggle(i)}>${ask.labels?.[i] ?? (typeof x === 'object' ? (x.t === 'gigs' ? 'Gig area' : JSON.stringify(x)) : String(x))}</button>`;
    };
    const okCount = sel.length >= ask.min && sel.length <= ask.max;
    body = html`<p class="small muted">${ask.min === ask.max ? `Pick ${ask.min}` : `Pick ${ask.min}–${ask.max}`}</p>
      <div class="ol-picks">${ask.from.map(item)}</div>
      <button class="btn primary big" disabled=${!okCount} onClick=${() => send(sel)}>${ask.min === 0 && !sel.length ? 'None' : 'Confirm'}</button>`;
  }
  return html`<div class="sheet-bg ol-ask"><div class="sheet ol-sheet">${head}${body}</div></div>`;
}
