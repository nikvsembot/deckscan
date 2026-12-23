// Things that follow your Google account from device to device, besides cards and decks (23 Dec 2026; the user, on his PC:
// "y is nothing here if all is shared?"): saved Claude chats, your online games, your online record, and the online table
// settings (table, card back, turn timer, last deck). Always the account's own data (users/{uid}/…), also while in a
// shared library. The Claude API key is NOT here on purpose: it stays on each device.
//
// Each list lives in localStorage as before (so everything works offline and signed out); this file mirrors it to
// Firestore: users/{uid}/{claudeChats|onlineGames|onlineResults}/{id}, and users/{uid}/meta/online for the settings.
//  · The first time a device meets the account, what it already has is ADDED to what's there; nothing is replaced.
//  · Changes not confirmed by the server yet are remembered (`put` / `del`), also when made signed out, and are never lost.
//  · After that the server's list is the truth, so deleting on one device deletes on the others.
//  · If another account signs in on this device, the first account's lists are set aside, not mixed in.
const STATE = 'deckscan.usersync', KEEP = 'deckscan.usersync.kept.', ONLINE = 'deckscan.online', ASKS = 'deckscan.asks';
export const PREFS = ['theme', 'back', 'timer', 'lastDeck'];
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const plain = x => JSON.parse(JSON.stringify(x));   // Firestore refuses `undefined`
const tell = evt => { try { dispatchEvent(new Event(evt)); } catch {} };
const stampOf = x => x?.upd || x?.at || 0;
const list = x => (Array.isArray(x) ? x : []);

const onlineList = (field, max) => ({
  max, evt: 'deckscan:online-lists', order: x => x.at || 0,
  read: () => list(get(ONLINE, {})[field]),
  write: l => set(ONLINE, { ...get(ONLINE, {}), [field]: l }),
});
const COLS = {
  claudeChats: { max: 200, evt: 'deckscan:asks', order: stampOf, read: () => list(get(ASKS, [])),
    // storage full: keep the newest that fit (the account still has them all)
    write: l => { while (!set(ASKS, l) && l.length > 1) l = l.slice(0, Math.ceil(l.length * 0.8)); } },
  onlineGames: onlineList('games', 60),
  onlineResults: onlineList('results', 300),
};

const state = () => { const s = get(STATE, {}); return { owner: s.owner || null, merged: s.merged || {}, put: s.put || {}, del: s.del || {}, prefsUpd: s.prefsUpd || 0 }; };
const edit = fn => { const s = state(); fn(s); set(STATE, s); };
const mark = (kind, col, id, on) => edit(s => { const m = s[kind][col] ||= {}; if (on) m[id] = 1; else delete m[id]; });

let remote = null;   // { listen(col, cb(records, fromCache)), put(col, rec), del(col, id), listenPrefs(cb(data|null, fromCache)), putPrefs(data) }
const known = {};    // ids the account has, per list (so "delete all" also gets the ones too old to show here)

function send(col, rec) {
  if (!remote) return;
  remote.put(col, plain(rec)).then(() => {
    const now = COLS[col].read().find(x => x.id === rec.id);
    if (!now || stampOf(now) <= stampOf(rec)) mark('put', col, rec.id, false);
  }, () => {});   // refused: stays marked, tried again next time
}
function sendDel(col, id) { remote?.del(col, id).then(() => mark('del', col, id, false), () => {}); }

/** Call after a record was added or changed locally. */
export function changed(col, id) {
  const c = COLS[col], l = c.read(), i = l.findIndex(x => x.id === id);
  if (i < 0) return;
  l[i] = { ...l[i], upd: Math.max(Date.now(), stampOf(l[i]) + 1) };
  c.write(l);
  edit(s => { (s.put[col] ||= {})[id] = 1; if (s.del[col]) delete s.del[col][id]; });
  send(col, l[i]);
}
/** Call after a record was deleted locally. */
export function removed(col, id) {
  edit(s => { (s.del[col] ||= {})[id] = 1; if (s.put[col]) delete s.put[col][id]; });
  sendDel(col, id);
}
/** Call after the whole list was cleared: also removes the ones this device doesn't show. */
export function clearedAll(col, ids) { for (const id of new Set([...ids, ...(known[col] || [])])) removed(col, id); }

/** What the account has now (docs) + what this device has → this device's new list. */
function receive(col, docs, fromCache, first) {
  const c = COLS[col], s = state(), put = s.put[col] || {}, del = s.del[col] || {}, merged = !!s.merged[col];
  const local = c.read(), mine = new Map(local.map(x => [x.id, x])), theirs = new Map(docs.map(x => [x.id, x]));
  if (!fromCache) known[col] = new Set(theirs.keys());
  const out = [], push = [], drop = [];
  for (const x of docs) {
    if (del[x.id]) { if (first) drop.push(x.id); continue; }
    const m = mine.get(x.id);
    if (m && stampOf(m) >= stampOf(x)) { out.push(m); if (first && stampOf(m) > stampOf(x)) push.push(m); }
    else { out.push(x); }
  }
  for (const m of local) {
    if (theirs.has(m.id)) continue;
    // Not in the account: new here (upload it), or deleted on another device (drop it). An answer from the offline
    // copy never counts as "deleted".
    if (fromCache || put[m.id] || !merged) { out.push(m); if (first) push.push(m); }
  }
  out.sort((a, b) => c.order(b) - c.order(a));
  const next = out.slice(0, c.max);
  if (JSON.stringify(next) !== JSON.stringify(local)) { c.write(next); tell(c.evt); }
  if (first) {
    edit(x => { x.merged[col] = 1; for (const m of push) (x.put[col] ||= {})[m.id] = 1;
      for (const id of Object.keys(x.del[col] || {})) if (!theirs.has(id)) delete x.del[col][id];
      for (const id of Object.keys(x.put[col] || {})) if (!push.some(m => m.id === id)) delete x.put[col][id]; });
    for (const m of push) send(col, m);
    for (const id of drop) sendDel(col, id);
  }
}

// ---------------------------------------------------------------- settings of Play online
const prefsNow = () => { const o = get(ONLINE, {}), p = {}; for (const k of PREFS) if (o[k] != null) p[k] = o[k]; return p; };
/** Call after a table setting was changed by hand. */
export function prefsChanged() {
  const upd = Math.max(Date.now(), state().prefsUpd + 1);
  edit(s => { s.prefsUpd = upd; });
  remote?.putPrefs({ ...prefsNow(), upd }).catch(() => {});
}
function receivePrefs(data, fromCache, first) {
  const mineUpd = state().prefsUpd, mine = prefsNow();
  if (data && (data.upd || 0) > mineUpd) {
    const o = get(ONLINE, {}), next = { ...o };
    for (const k of PREFS) if (data[k] != null) next[k] = data[k];   // what the account doesn't have stays as it is here
    if (JSON.stringify(next) !== JSON.stringify(o)) { set(ONLINE, next); tell('deckscan:online-lists'); }
    edit(s => { s.prefsUpd = data.upd; });
  }
  if (!first || fromCache) return;
  const missing = PREFS.some(k => mine[k] != null && data?.[k] == null);
  if (missing || (data && mineUpd > (data.upd || 0))) prefsChanged();
}

// ---------------------------------------------------------------- set up by sync.js after sign-in
function changeOwner(uid) {
  const s = state();
  if (s.owner && s.owner !== uid) {
    const o = get(ONLINE, {}), kept = { state: s, prefs: prefsNow(), lists: {} };
    for (const k of Object.keys(COLS)) kept.lists[k] = COLS[k].read();
    set(KEEP + s.owner, kept);
    for (const k of [...PREFS, 'games', 'results', 'cur']) delete o[k];
    const back = get(KEEP + uid, null);
    set(ONLINE, { ...o, ...(back?.prefs || {}) });
    for (const k of Object.keys(COLS)) { COLS[k].write(back?.lists?.[k] || []); tell(COLS[k].evt); }
    set(STATE, { ...(back?.state || {}), owner: uid });
    try { localStorage.removeItem(KEEP + uid); } catch {}
  } else edit(x => { x.owner = uid; });
}
export function attachUser(r, uid) {
  changeOwner(uid);
  remote = r;
  for (const k of Object.keys(known)) delete known[k];
  const offs = Object.keys(COLS).map(col => {
    let done = false;
    return r.listen(col, (docs, fromCache) => { if (remote !== r) return; const first = !fromCache && !done; if (first) done = true; receive(col, docs, fromCache, first); });
  });
  let pdone = false;
  offs.push(r.listenPrefs((d, fromCache) => { if (remote !== r) return; const first = !fromCache && !pdone; if (first) pdone = true; receivePrefs(d, fromCache, first); }));
  return () => { for (const f of offs) f(); if (remote === r) remote = null; };
}
