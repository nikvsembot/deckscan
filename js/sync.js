// Phone <-> PC sync through Firebase (Google sign-in + Firestore, works offline and catches up).
// Data lives under users/{uid}/coll/{printingId} = {n, f} and users/{uid}/decks/{deckId}.
import { FIREBASE_CONFIG, GOOGLE_CLIENT_ID } from './config.js';
import { store } from './store.js';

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
  const base = ['users', user.uid];
  const mergedKey = 'deckscan.merged.' + user.uid;
  // First sign-in on this device: add the cards already saved here to the synced collection, once.
  if (!localStorage.getItem(mergedKey)) {
    const ops = [];
    for (const [pid, e] of Object.entries(store.state.coll)) ops.push(['coll', pid, { n: fb.increment(e.n || 0), f: fb.increment(e.f || 0), t: fb.serverTimestamp() }]);
    for (const d of Object.values(store.state.decks)) ops.push(['decks', d.id, d]);
    for (let i = 0; i < ops.length; i += 400) {
      const b = fb.writeBatch(fsdb);
      for (const [col, id, data] of ops.slice(i, i + 400)) b.set(fb.doc(fsdb, ...base, col, id), data, { merge: true });
      await b.commit();
    }
    localStorage.setItem(mergedKey, '1');
  }
  store.remote = {
    pushItem: (pid, k, delta) => fb.setDoc(fb.doc(fsdb, ...base, 'coll', pid), { [k]: fb.increment(delta), t: fb.serverTimestamp() }, { merge: true })
      .catch(e => sync.set({ status: 'error', error: e.message })),
    pushDeck: d => fb.setDoc(fb.doc(fsdb, ...base, 'decks', d.id), d).catch(e => sync.set({ status: 'error', error: e.message })),
    deleteDeck: id => fb.deleteDoc(fb.doc(fsdb, ...base, 'decks', id)).catch(() => {}),
  };
  unsubs.push(fb.onSnapshot(fb.collection(fsdb, ...base, 'coll'), { includeMetadataChanges: true }, snap => {
    const coll = {};
    snap.forEach(d => {
      const x = d.data();
      const n = x.n || 0, f = x.f || 0;
      if (n + f > 0) coll[d.id] = { n, f, t: x.t?.toMillis?.() || Date.now() };
    });
    store.replaceColl(coll);
    queueSharePush(coll);
    sync.set({ status: snap.metadata.hasPendingWrites || snap.metadata.fromCache ? 'syncing' : 'synced' });
  }, e => sync.set({ status: 'error', error: e.message })));
  // Library link settings (synced, so every signed-in device keeps the shared copy up to date)
  unsubs.push(fb.onSnapshot(fb.doc(fsdb, ...base, 'meta', 'libShare'), snap => {
    const x = snap.exists() ? snap.data() : null;
    sync.set({ libShare: x?.id ? x : null });
    if (x?.id) queueSharePush(store.state.coll);
  }, () => {}));
  unsubs.push(fb.onSnapshot(fb.collection(fsdb, ...base, 'decks'), snap => {
    const decks = {};
    snap.forEach(d => { decks[d.id] = d.data(); });
    store.replaceDecks(decks);
  }, () => {}));
}

function detach() {
  for (const u of unsubs) u();
  unsubs = [];
  store.remote = null;
  clearTimeout(shareTimer);
  sync.set({ status: 'signedout', user: null, libShare: null });
}

// ---------------------------------------------------------------- library link (read-only, live)
// A public copy of the collection at shares/{id} = { owner, name, items: [{ p, n, f }], updated }. Anyone with the
// link (#lib=<id>) can read that one document; only the owner can write it (Firestore rules). The id is random and
// can't be listed, so the link is the key. Turning sharing off deletes the copy; a new link gets a new id.
let shareTimer = null;
const sigKey = id => 'deckscan.shareSig.' + id;
const shareItems = coll => Object.entries(coll).filter(([, e]) => (e.n || 0) + (e.f || 0) > 0).sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([p, e]) => ({ p, n: e.n || 0, f: e.f || 0 }));
function queueSharePush(coll, now = false) {
  const sh = sync.libShare, user = sync.user;
  if (!sh?.id || !user || !fsdb) return;
  clearTimeout(shareTimer);
  shareTimer = setTimeout(async () => {
    const items = shareItems(coll), sig = sh.name + '|' + items.map(i => `${i.p}:${i.n}:${i.f}`).join(',');
    try { if (localStorage.getItem(sigKey(sh.id)) === sig) return; } catch {}
    try {
      await fb.setDoc(fb.doc(fsdb, 'shares', sh.id), { v: 1, owner: user.uid, name: sh.name || '', items, updated: fb.serverTimestamp() });
      try { localStorage.setItem(sigKey(sh.id), sig); } catch {}
      sync.set({ shareError: null, sharePushed: Date.now() });
    } catch (e) { sync.set({ shareError: e.code || e.message }); }
  }, now ? 0 : 3000);
}
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join('');
/** Turn the library link on (or rename it). Needs sign-in. Returns the share id. */
export async function startLibraryShare(name) {
  if (!sync.user || !fsdb) throw new Error('Sign in first (Settings → Sign in with Google).');
  const id = sync.libShare?.id || randomId();
  const meta = { id, name: String(name || '').trim().slice(0, 40), at: Date.now() };
  sync.set({ libShare: meta });
  await fb.setDoc(fb.doc(fsdb, 'users', sync.user.uid, 'meta', 'libShare'), meta);
  try { localStorage.removeItem(sigKey(id)); } catch {}
  queueSharePush(store.state.coll, true);
  return id;
}
/** Turn the library link off: the shared copy is deleted, so the old link stops working. */
export async function stopLibraryShare() {
  const sh = sync.libShare;
  if (!sh?.id || !sync.user || !fsdb) return;
  clearTimeout(shareTimer);
  await fb.deleteDoc(fb.doc(fsdb, 'shares', sh.id)).catch(() => {});   // may never have been written
  await fb.deleteDoc(fb.doc(fsdb, 'users', sync.user.uid, 'meta', 'libShare'));
  try { localStorage.removeItem(sigKey(sh.id)); } catch {}
  sync.set({ libShare: null, shareError: null });
}
export const libraryLink = id => location.origin + location.pathname.replace(/index\.html$/, '') + '#lib=' + id;
/** Watch someone's shared library (no sign-in needed). cb(data | null if gone | { error }). Returns an unsubscribe. */
export async function watchSharedLibrary(id, cb) {
  const stub = globalThis.__deckscanSharedStub;   // tests only
  if (stub && id in stub) { setTimeout(() => cb(stub[id]), 0); return () => {}; }
  const f = await fsReady;
  if (!f) { cb({ error: 'Can’t reach the sync service right now.' }); return () => {}; }
  return fb.onSnapshot(fb.doc(fsdb, 'shares', id), { includeMetadataChanges: true }, snap => {
    if (!snap.exists() && snap.metadata.fromCache) return;   // wait for the server before saying it's gone
    cb(snap.exists() ? { ...snap.data(), updated: snap.data().updated?.toMillis?.() || null } : null);
  }, e => cb({ error: e.code === 'permission-denied' ? 'This link can’t be opened (sharing may not be switched on yet).' : (e.code || e.message) }));
}
