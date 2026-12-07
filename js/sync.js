// Phone <-> PC sync through Firebase (Google sign-in + Firestore, works offline and catches up).
// Data lives under users/{uid}/coll/{printingId} = {n, f} and users/{uid}/decks/{deckId}.
import { FIREBASE_CONFIG, GOOGLE_CLIENT_ID } from './config.js';
import { store } from './store.js';

let fb = null, auth = null, fsdb = null, unsubs = [];
export const sync = {
  status: FIREBASE_CONFIG ? 'starting' : 'off', // off | starting | signedout | syncing | synced | error
  user: null, error: null,
  listeners: new Set(),
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  set(patch) { Object.assign(this, patch); for (const fn of this.listeners) fn(this); },
};

export async function initSync() {
  if (!FIREBASE_CONFIG) return;
  try {
    fb = await import('../vendor/firebase.mjs');
    const app = fb.initializeApp(FIREBASE_CONFIG);
    auth = fb.getAuth(app);
    await fb.setPersistence(auth, fb.browserLocalPersistence).catch(() => {});
    try {
      fsdb = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
    } catch { fsdb = fb.initializeFirestore(app, {}); }
    fb.getRedirectResult(auth).catch(e => sync.set({ error: e.message }));
    fb.onAuthStateChanged(auth, user => (user ? attach(user) : detach()));
  } catch (e) {
    sync.set({ status: 'error', error: e.message });
  }
}

// Fallback sign-in through Firebase's popup (works on PC). No redirect fallback: on phones the
// redirect comes back signed out (browsers block the cross-site storage it relies on).
export async function signIn() {
  if (!auth) return;
  sync.set({ error: null });
  try { await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); }
  catch (e) {
    if (/popup-closed|cancelled-popup/i.test(e.code || '')) return;
    sync.set({ error: (e.code || e.message) + ' — try the Google button above.' });
  }
}

// Google's own sign-in (Google Identity Services): the button and the phone's Google account sheet
// return an ID token on this page, which Firebase turns into the same account (same uid as before).
let gsiLoad = null, gsiInit = false;
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  gsiLoad ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gsiLoad = null; reject(new Error('Could not load Google sign-in (offline?)')); };
    document.head.appendChild(s);
  });
  return gsiLoad;
}
async function onGoogleCredential({ credential }) {
  if (!credential || !auth) return;
  sync.set({ error: null });
  try { await fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(credential)); }
  catch (e) { sync.set({ error: 'Sign-in failed: ' + (e.code || e.message) }); }
}
/** Draws Google's sign-in button into `el` and offers the phone's Google account sheet (One Tap). */
export async function showGoogleSignIn(el, { prompt = true } = {}) {
  if (!FIREBASE_CONFIG || !GOOGLE_CLIENT_ID) return false;
  try {
    while (!auth && sync.status === 'starting') await new Promise(r => setTimeout(r, 100));
    await loadGsi();
    if (!gsiInit) {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID, callback: onGoogleCredential,
        auto_select: false, cancel_on_tap_outside: true, itp_support: true,
        use_fedcm_for_prompt: true, use_fedcm_for_button: true,
      });
      gsiInit = true;
    }
    if (el?.isConnected) {
      el.replaceChildren();
      window.google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', width: Math.min(320, el.clientWidth || 300) });
    }
    if (prompt && !sync.user) window.google.accounts.id.prompt();
    return true;
  } catch (e) {
    sync.set({ error: e.message });
    return false;
  }
}
export const hideGoogleSignIn = () => { try { window.google?.accounts?.id?.cancel(); } catch {} };
export const signOutUser = () => {
  try { window.google?.accounts?.id?.disableAutoSelect(); } catch {}
  return auth && fb.signOut(auth);
};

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
    sync.set({ status: snap.metadata.hasPendingWrites || snap.metadata.fromCache ? 'syncing' : 'synced' });
  }, e => sync.set({ status: 'error', error: e.message })));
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
  sync.set({ status: 'signedout', user: null });
}
