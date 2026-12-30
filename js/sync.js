// Phone <-> PC sync through Firebase (Google sign-in + Firestore, works offline and catches up).
// Data lives under users/{uid}/coll/{printingId} = {n, f} and users/{uid}/decks/{deckId}.
import { FIREBASE_CONFIG, GOOGLE_CLIENT_ID } from './config.js';
import { store } from './store.js';
import { attachBuys } from './packs.js';
import { attachUser } from './usersync.js';

let fb = null, auth = null, fsdb = null, unsubs = [];
let fsReadyResolve; const fsReady = new Promise(r => { fsReadyResolve = r; });   // Firestore started (or failed: null)
export const sync = {
  status: FIREBASE_CONFIG ? 'starting' : 'off', // off | starting | signedout | syncing | synced | error
  user: null, error: null, signingIn: false,
  listeners: new Set(),
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  set(patch) { Object.assign(this, patch); for (const fn of this.listeners) fn(this); },
};

export async function initSync() {
  if (!FIREBASE_CONFIG) return;
  try {
    // Leftovers of Firebase's own redirect sign-in (no longer used) can make Firebase wait for its
    // firebaseapp.com helper on start-up, which never answers in the installed phone app.
    for (const st of [sessionStorage, localStorage]) {
      try { for (const k of Object.keys(st)) if (k.startsWith('firebase:pendingRedirect') || k.startsWith('firebase:redirectEvent')) st.removeItem(k); } catch {}
    }
    fb = await import('../vendor/firebase.mjs');
    const app = fb.initializeApp(FIREBASE_CONFIG);
    // No popup/redirect helper at start-up (it's only passed to the PC popup sign-in), so start-up never
    // depends on the firebaseapp.com iframe. Same saved sign-in as before (browserLocalPersistence).
    auth = fb.initializeAuth(app, { persistence: fb.browserLocalPersistence }); // localStorage only: no IndexedDB in the sign-in path
    try {
      fsdb = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
    } catch { fsdb = fb.initializeFirestore(app, {}); }
    fsReadyResolve(fsdb);
    fb.onAuthStateChanged(auth, user => (user ? attach(user) : detach()));
    finishGoogleRedirect();
  } catch (e) {
    fsReadyResolve(null);
    if (pendingSignIn) signInLog('Firebase start-up: ' + e.message);
    sync.set({ status: 'error', error: e.message });
  }
}

// Fallback sign-in through Firebase's popup (works on PC). No Firebase redirect: on phones it comes
// back signed out (browsers block the github.io <-> firebaseapp.com storage it relies on).
export async function signIn() {
  if (!auth) return;
  sync.set({ error: null });
  try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider(), fb.browserPopupRedirectResolver); }
  catch (e) {
    if (/popup-closed|cancelled-popup/i.test(e.code || '')) return;
    sync.set({ error: (e.code || e.message) + ' — try "Sign in with Google" above.' });
  }
}

// Main sign-in (phones, the installed app and PC): a plain full-page redirect to Google and straight back
// to this page with an access token in the address (#access_token=…). Nothing cross-site, no popups.
// Firebase then signs in with that token: same Google account = same uid = same collection.
// Needs REDIRECT_URI in the OAuth client's "Authorized redirect URIs" (Google Cloud → Credentials).
const REDIRECT_URI = location.origin + location.pathname.replace(/index\.html$/, '');
const SIGNIN_KEY = 'deckscan.googleSignIn';
// A small sign-in log (this device only), shown under the sign-in buttons, to see where a phone sign-in gets lost.
const LOG_KEY = 'deckscan.signInLog';
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function signInLog(msg) {
  try {
    const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const log = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    log.push(`${t} ${msg} (${standalone() ? 'app' : 'browser'})`);
    localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(-8)));
  } catch {}
}
export const signInLogLines = () => { try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch { return []; } };

// Google sends the token back in the address (#access_token=…). Read it when the page loads AND when only
// the address changes (on Android the installed app can get the address without reloading the page).
function takeTokenFromHash() {
  const h = location.hash.slice(1);
  if (!/(^|&)(access_token|error)=/.test(h)) return null;
  const p = new URLSearchParams(h);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SIGNIN_KEY) || 'null'); localStorage.removeItem(SIGNIN_KEY); } catch {}
  history.replaceState(null, '', location.pathname + location.search + '#settings'); // token out of the address bar
  if (p.get('error')) { signInLog('back from Google: ' + p.get('error')); return p.get('error') === 'access_denied' ? null : { error: 'Google sign-in: ' + p.get('error') }; }
  if (!saved || saved.state !== p.get('state')) { signInLog('back from Google: ' + (saved ? 'state mismatch' : 'no saved state')); return { error: 'Sign-in expired — tap "Sign in with Google" again.' }; }
  signInLog('back from Google with sign-in');
  try { localStorage.setItem(TOKEN_KEY, JSON.stringify({ t: p.get('access_token'), at: Date.now() })); } catch {}
  return { accessToken: p.get('access_token') };
}
// The Google token is kept until Firebase has signed in (Google tokens last 1 hour), so if the app is
// closed or hangs mid-way, opening it again retries without going back to Google.
const TOKEN_KEY = 'deckscan.pendingGoogleToken';
function savedToken() {
  try {
    const x = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null');
    if (x && Date.now() - x.at < 50 * 60e3) { signInLog('retrying the sign-in'); return { accessToken: x.t }; }
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
  return null;
}
let pendingSignIn = takeTokenFromHash() || savedToken();
addEventListener('hashchange', () => {
  const r = takeTokenFromHash();
  if (!r) return;
  pendingSignIn = r;
  if (auth) finishGoogleRedirect(); // (the app's own hashchange handler runs after this and sees #settings)
});
// Went to Google but came back to the app without a sign-in: note it, so the log shows where it got lost.
addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  try {
    const saved = JSON.parse(localStorage.getItem(SIGNIN_KEY) || 'null');
    if (saved && Date.now() - saved.at > 3000) { signInLog('back in Deckscan, no sign-in received'); localStorage.removeItem(SIGNIN_KEY); sync.set({}); }
  } catch {}
});

export function signInWithGoogle() {
  const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(SIGNIN_KEY, JSON.stringify({ state, at: Date.now() })); } catch {}
  signInLog('went to Google');
  const q = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'token',
    scope: 'openid email profile', state, prompt: 'select_account',
  });
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + q);
}

async function finishGoogleRedirect() {
  const p = pendingSignIn;
  pendingSignIn = null;
  if (!p) return;
  if (p.error) { sync.set({ error: p.error }); return; }
  sync.set({ signingIn: true, error: null });
  signInLog('signing in…');
  const slow = setTimeout(() => { signInLog('still waiting after 20 s'); sync.set({ error: 'Sign-in is taking long. Close and reopen the app to retry.' }); }, 20000);
  // Log Firebase's network calls during sign-in, to see whether it's the network or saving that hangs.
  const realFetch = window.fetch;
  window.fetch = function (input) {
    const url = String(input?.url || input), watch = /identitytoolkit|securetoken/.test(url);
    if (watch) signInLog('asking Firebase');
    const r = realFetch.apply(this, arguments);
    if (watch) r.then(res => signInLog('Firebase answered ' + res.status), e => signInLog('Firebase request failed: ' + e.message));
    return r;
  };
  try {
    await auth.authStateReady();
    signInLog('Firebase ready');
    await fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(null, p.accessToken));
    signInLog('signed in ✓');
    localStorage.removeItem(TOKEN_KEY);
    sync.set({ error: null });
  } catch (e) {
    signInLog('Firebase: ' + (e.code || e.message));
    localStorage.removeItem(TOKEN_KEY);
    sync.set({ error: 'Sign-in failed: ' + (e.code || e.message) });
  } finally {
    window.fetch = realFetch;
    clearTimeout(slow);
    sync.set({ signingIn: false });
  }
}

export const signOutUser = () => auth && fb.signOut(auth);

async function attach(user) {
  sync.set({ status: 'syncing', user: { name: user.displayName, email: user.email, uid: user.uid }, error: null });
  const own = ['users', user.uid];
  const mergedKey = 'deckscan.merged.' + user.uid;
  // First sign-in on this device: add the cards already saved here to the synced collection, once.
  if (!localStorage.getItem(mergedKey)) {
    const ops = [];
    for (const [pid, e] of Object.entries(store.state.coll)) ops.push(['coll', pid, { n: fb.increment(e.n || 0), f: fb.increment(e.f || 0), t: fb.serverTimestamp() }]);
    for (const d of Object.values(store.state.decks)) ops.push(['decks', d.id, d]);
    for (let i = 0; i < ops.length; i += 400) {
      const b = fb.writeBatch(fsdb);
      for (const [col, id, data] of ops.slice(i, i + 400)) b.set(fb.doc(fsdb, ...own, col, id), data, { merge: true });
      await b.commit();
    }
    localStorage.setItem(mergedKey, '1');
  }
  // Which library this account uses: its own, or a shared one it joined (users/{me}/meta/joined = { host, name }).
  // While joined, cards and decks are read and written in the host's library; your own stay untouched.
  unsubs.push(fb.onSnapshot(fb.doc(fsdb, ...own, 'meta', 'joined'), snap => {
    const j = snap.exists() ? snap.data() : null;
    const joined = j?.host && j.host !== user.uid ? { host: j.host, name: j.name || '' } : null;
    sync.set({ joined });
    useLibrary(joined ? ['users', joined.host] : own);
  }, () => { sync.set({ joined: null }); useLibrary(own); }));
  // Opened & bought (packs, boxes, decks, bought singles): always this account's own, also while in a shared library.
  unsubs.push(attachBuys({
    listen: cb => fb.onSnapshot(fb.collection(fsdb, ...own, 'buys'), snap => { const list = []; snap.forEach(d => list.push({ ...d.data(), id: d.id })); cb(list); }, () => {}),
    put: rec => fb.setDoc(fb.doc(fsdb, ...own, 'buys', rec.id), rec).catch(() => {}),
    del: id => fb.deleteDoc(fb.doc(fsdb, ...own, 'buys', id)).catch(() => {}),
  }, user.uid));
  // Saved Claude chats, online games, online record and table settings (js/usersync.js): also always this account's own.
  const metaOnline = fb.doc(fsdb, ...own, 'meta', 'online');
  unsubs.push(attachUser({
    listen: (col, cb) => fb.onSnapshot(fb.collection(fsdb, ...own, col), { includeMetadataChanges: true }, snap => { const l = []; snap.forEach(d => l.push({ ...d.data(), id: d.id })); cb(l, snap.metadata.fromCache); }, () => {}),
    put: (col, rec) => fb.setDoc(fb.doc(fsdb, ...own, col, rec.id), rec),
    del: (col, id) => fb.deleteDoc(fb.doc(fsdb, ...own, col, id)),
    listenPrefs: cb => fb.onSnapshot(metaOnline, { includeMetadataChanges: true }, snap => cb(snap.exists() ? snap.data() : null, snap.metadata.fromCache), () => {}),
    putPrefs: p => fb.setDoc(metaOnline, p, { merge: true }),
  }, user.uid));
  // Hosting: the invite settings and who has joined (users/{me}/meta/libShare = { code, name }, users/{me}/members/{uid}).
  unsubs.push(fb.onSnapshot(fb.doc(fsdb, ...own, 'meta', 'libShare'), snap => {
    const x = snap.exists() ? snap.data() : null;
    sync.set({ libShare: x?.code ? x : null });
  }, () => {}));
  unsubs.push(fb.onSnapshot(fb.collection(fsdb, ...own, 'members'), snap => {
    const members = [];
    snap.forEach(d => members.push({ uid: d.id, ...d.data() }));
    sync.set({ members: members.sort((a, b) => (a.at || 0) - (b.at || 0)) });
  }, () => {}));
}

// Cards and decks listeners for the library in use (own or joined); switching re-subscribes.
let libUnsubs = [], libKey = '';
function useLibrary(base) {
  const key = base.join('/');
  if (key === libKey) return;
  for (const u of libUnsubs) u();
  libUnsubs = []; libKey = key;
  const fail = e => {
    // removed from a shared library, or the host stopped sharing: back to your own cards
    if (sync.joined && e?.code === 'permission-denied') return leaveLibrary(true);
    sync.set({ status: 'error', error: e.message });
  };
  store.remote = {
    pushItem: (pid, k, delta) => fb.setDoc(fb.doc(fsdb, ...base, 'coll', pid), { [k]: fb.increment(delta), t: fb.serverTimestamp() }, { merge: true }).catch(fail),
    pushDeck: d => fb.setDoc(fb.doc(fsdb, ...base, 'decks', d.id), d).catch(fail),
    deleteDeck: id => fb.deleteDoc(fb.doc(fsdb, ...base, 'decks', id)).catch(() => {}),
    pushLoc: (pid, key, v) => fb.setDoc(fb.doc(fsdb, ...base, 'coll', pid), { loc: { [key]: v } }, { merge: true }).catch(fail),
  };
  libUnsubs.push(fb.onSnapshot(fb.collection(fsdb, ...base, 'coll'), { includeMetadataChanges: true }, snap => {
    const coll = {};
    snap.forEach(d => {
      const x = d.data();
      const n = x.n || 0, f = x.f || 0;
      if (n + f > 0) {
        coll[d.id] = { n, f, t: x.t?.toMillis?.() || Date.now() };
        const loc = Object.entries(x.loc || {}).filter(([, v]) => v > 0);   // where the copies are (0 = taken out)
        if (loc.length) coll[d.id].loc = Object.fromEntries(loc);
      }
    });
    store.replaceColl(coll);
    sync.set({ status: snap.metadata.hasPendingWrites || snap.metadata.fromCache ? 'syncing' : 'synced' });
  }, fail));
  libUnsubs.push(fb.onSnapshot(fb.collection(fsdb, ...base, 'decks'), snap => {
    const decks = {};
    snap.forEach(d => { decks[d.id] = d.data(); });
    store.replaceDecks(decks);
  }, fail));
}

function detach() {
  for (const u of unsubs) u();
  for (const u of libUnsubs) u();
  unsubs = []; libUnsubs = []; libKey = '';
  store.remote = null;
  sync.set({ status: 'signedout', user: null, libShare: null, members: [], joined: null });
}

// ---------------------------------------------------------------- shared library (host + members)
// The host's link #join=<hostUid>.<code> lets a signed-in friend add themselves to users/{host}/members with that code.
// Firestore rules then let members read and write the host's cards and decks — but only while their code matches the
// host's current code, so removing a member (deleting their doc) or stopping sharing (deleting the code) ends access.
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join('');
export const inviteLink = (host, code) => location.origin + location.pathname.replace(/index\.html$/, '') + '#join=' + host + '.' + code;
export const parseInvite = hash => { const m = String(hash || '').match(/#join=([A-Za-z0-9]{10,40})\.([A-Za-z0-9]{10,40})/); return m ? { host: m[1], code: m[2] } : null; };
const needUser = () => { if (!sync.user || !fsdb) throw new Error('Sign in first (Settings → Sign in with Google).'); return sync.user.uid; };
/** Host: make (or rename) the invite. */
export async function startSharing(name) {
  const me = needUser();
  const x = { code: sync.libShare?.code || randomId(), name: String(name || '').trim().slice(0, 40), at: sync.libShare?.at || Date.now() };
  await fb.setDoc(fb.doc(fsdb, 'users', me, 'meta', 'libShare'), x);
  sync.set({ libShare: x });
}
/** Host: remove one person. Their app goes back to their own cards. */
export async function removeMember(uid) {
  const me = needUser();
  await fb.deleteDoc(fb.doc(fsdb, 'users', me, 'members', uid));
}
/** Host: stop sharing — everyone loses access and the link stops working. */
export async function stopSharing() {
  const me = needUser();
  await fb.deleteDoc(fb.doc(fsdb, 'users', me, 'meta', 'libShare'));
  for (const m of sync.members || []) await fb.deleteDoc(fb.doc(fsdb, 'users', me, 'members', m.uid)).catch(() => {});
  sync.set({ libShare: null });
}
const once = ref => new Promise((res, rej) => { const u = fb.onSnapshot(ref, snap => { if (snap.metadata.fromCache && !snap.exists()) return; u(); res(snap.exists() ? snap.data() : null); }, e => { rej(e); }); });
/** Friend: join a shared library with an invite. */
export async function joinLibrary({ host, code }) {
  const me = needUser();
  if (host === me) throw new Error('That’s your own invite link — send it to your friend.');
  try {
    await fb.setDoc(fb.doc(fsdb, 'users', host, 'members', me), { code, name: sync.user.name || '', email: sync.user.email || '', at: Date.now() });
    const info = await once(fb.doc(fsdb, 'users', host, 'meta', 'libShare'));
    await fb.setDoc(fb.doc(fsdb, 'users', me, 'meta', 'joined'), { host, name: info?.name || '', at: Date.now() });
    return info?.name || '';
  } catch (e) {
    if (e?.code === 'permission-denied') throw new Error('This invite link doesn’t work anymore — sharing was stopped or a new link was made. Ask for a new one.');
    throw e;
  }
}
/** Friend: leave the shared library (or it was taken away: removed = true). Back to your own cards and decks. */
export async function leaveLibrary(removed = false) {
  const j = sync.joined, me = sync.user?.uid;
  if (!j || !me) return;
  sync.set({ joined: null });
  if (!removed) await fb.deleteDoc(fb.doc(fsdb, 'users', j.host, 'members', me)).catch(() => {});
  await fb.deleteDoc(fb.doc(fsdb, 'users', me, 'meta', 'joined')).catch(() => {});
  sync.set({ notice: removed ? `${j.name || 'The host'} stopped sharing their library with you — you’re back to your own cards and decks.` : 'You left the shared library — back to your own cards and decks.' });
}

/** Online play (js/online): games/{id} = setup, games/{id}/actions/{000000…} = one answer each (create-only). */
let freshing = null;
export async function onlineDb() {
  await fsReady;
  if (!fb || !fsdb) return null;
  const d = (...p) => fb.doc(fsdb, ...p);
  const once1 = ref => new Promise(res => { let off = null, done = false; const end = v => { if (done) return; done = true; res(v); setTimeout(() => off?.(), 0); }; off = fb.onSnapshot(ref, s => end(s.exists() ? s.data() : null), () => end(null)); });
  return {
    uid: () => auth?.currentUser?.uid || null,
    name: () => auth?.currentUser?.displayName || auth?.currentUser?.email?.split('@')[0] || 'Player',
    create: (id, data) => fb.setDoc(d('games', id), data),
    update: (id, patch) => fb.setDoc(d('games', id), patch, { merge: true }),
    // null = the game is gone. Only the server can say that: offline, a game from another device just isn't here yet.
    watchGame: (id, cb, err) => {
      let last;
      return fb.onSnapshot(d('games', id), { includeMetadataChanges: true }, s => {
        if (!s.exists() && s.metadata.fromCache) return;
        const x = s.exists() ? s.data() : null, key = JSON.stringify(x);
        if (key === last) return;   // only the "from the offline copy" mark changed
        last = key; cb(x);
      }, err || (() => { if (auth?.currentUser) cb(null); }));
    },
    // Only moves the server has confirmed: a write it refuses (e.g. two taps racing for the same move number)
    // briefly shows up locally before it's rolled back, and must never reach the game.
    watchActions: (id, cb, err) => fb.onSnapshot(fb.collection(fsdb, 'games', id, 'actions'), { includeMetadataChanges: true }, s => { const list = []; s.forEach(x => { if (!x.metadata.hasPendingWrites) list.push({ id: x.id, ...x.data() }); }); list.sort((a, b) => (a.id < b.id ? -1 : 1)); cb(list); }, err || (() => {})),
    // A new connection right now, then wait until the server has answered with this game's moves (30 Dec 2026: after a
    // phone slept, the old connection can look alive for a while without bringing anything). false = no answer in time.
    fresh: id => (freshing ||= (async () => {
      let off = null, t = null;
      try {
        await fb.disableNetwork(fsdb); await fb.enableNetwork(fsdb);
        return await new Promise(res => { t = setTimeout(() => res(false), 7000); off = fb.onSnapshot(fb.collection(fsdb, 'games', id, 'actions'), { includeMetadataChanges: true }, s => { if (!s.metadata.fromCache) res(true); }, () => res(false)); });
      } catch { try { await fb.enableNetwork(fsdb); } catch {} return false; }
      finally { clearTimeout(t); try { off?.(); } catch {} freshing = null; }
    })()),
    push: (id, n, data) => fb.setDoc(d('games', id, 'actions', String(n).padStart(6, '0')), data),
    // In-app invites (no link needed): playInvites/{toUid}/items/{gameId}. Only people linked through the shared
    // library can invite each other (Firestore rules check users/{a}/members/{b} either way).
    people: () => {
      const me = auth?.currentUser?.uid, out = [];
      if (sync.joined?.host) out.push({ uid: sync.joined.host, name: sync.joined.name || 'Library owner' });
      for (const m of sync.members || []) out.push({ uid: m.uid, name: m.name || (m.email || '').split('@')[0] || 'Friend' });
      return out.filter((p, i) => p.uid !== me && out.findIndex(q => q.uid === p.uid) === i);
    },
    // Delete a game for both players: every move, then the game itself, in one batch (rules allow players only).
    deleteGame: id => new Promise((resolve, reject) => {
      const off = fb.onSnapshot(fb.collection(fsdb, 'games', id, 'actions'), async snap => {
        off();
        try {
          const ids = []; snap.forEach(x => ids.push(x.id));
          for (let i = 0; i < ids.length; i += 450) {          // a batch holds at most 500 writes
            const b = fb.writeBatch(fsdb);
            for (const a of ids.slice(i, i + 450)) b.delete(d('games', id, 'actions', a));
            if (i + 450 >= ids.length) b.delete(d('games', id));
            await b.commit();
          }
          if (!ids.length) await fb.deleteDoc(d('games', id));
          resolve();
        } catch (e) { reject(e); }
      }, e => { off(); reject(e); });
    }),
    // Playmat pictures for the online board (private: you + people linked through your library can read them).
    // playmats/{uid} = { has: ['a','b'], at }; playmats/{uid}/sides/{a|b} = { img: data URL } (a = your side, b = the other player's).
    setMat: async sides => { const me = auth.currentUser.uid; for (const k of Object.keys(sides)) await fb.setDoc(d('playmats', me, 'sides', k), { img: sides[k] }); await fb.setDoc(d('playmats', me), { has: Object.keys(sides), at: Date.now() }); },
    removeMat: async () => { const me = auth.currentUser.uid; for (const k of ['a', 'b']) await fb.deleteDoc(d('playmats', me, 'sides', k)).catch(() => {}); await fb.deleteDoc(d('playmats', me)).catch(() => {}); },
    getMat: async uid => { const [a, b] = await Promise.all(['a', 'b'].map(k => once1(d('playmats', uid, 'sides', k)))); return a?.img && b?.img ? { a: a.img, b: b.img } : a?.img ? { a: a.img } : null; },
    // Gear pictures (js/online/gear-looks.js), kept beside the playmat with the same privacy: sides/gear = { img: '{"at":…,"n":2}' },
    // sides/gear0, gear1 … = pieces of the pack file. The index is written last, so a half-finished save is never read.
    setGear: async (text, at) => { const me = auth.currentUser.uid, S = 850000, n = Math.ceil(text.length / S); for (let i = 0; i < n; i++) await fb.setDoc(d('playmats', me, 'sides', 'gear' + i), { img: text.slice(i * S, (i + 1) * S) }); await fb.setDoc(d('playmats', me, 'sides', 'gear'), { img: JSON.stringify({ at, n }) }); },
    getGear: async (uid, have) => {
      const x = await once1(d('playmats', uid, 'sides', 'gear')); if (!x?.img) return null;
      const { at, n } = JSON.parse(x.img); if (at === have) return { same: true };
      const parts = await Promise.all(Array.from({ length: Math.min(9, n) }, (_, i) => once1(d('playmats', uid, 'sides', 'gear' + i)))); return parts.every(q => q?.img) ? { at, text: parts.map(q => q.img).join('') } : null;
    },
    removeGear: async () => { const me = auth.currentUser.uid; await fb.deleteDoc(d('playmats', me, 'sides', 'gear')); for (let i = 0; i < 9; i++) await fb.deleteDoc(d('playmats', me, 'sides', 'gear' + i)).catch(() => {}); },
    invite: (to, gid, data) => fb.setDoc(d('playInvites', to, 'items', gid), data),
    unInvite: (to, gid) => fb.deleteDoc(d('playInvites', to, 'items', gid)),
    dropInvite: gid => fb.deleteDoc(d('playInvites', auth.currentUser.uid, 'items', gid)),
    watchInvites: cb => fb.onSnapshot(fb.collection(fsdb, 'playInvites', auth.currentUser.uid, 'items'), s => { const l = []; s.forEach(x => l.push({ id: x.id, ...x.data() })); cb(l.sort((a, b) => (b.at || 0) - (a.at || 0))); }, () => cb([])),
  };
}
