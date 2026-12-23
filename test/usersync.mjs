// node test/usersync.mjs — account sync (js/usersync.js) between pretend devices and a pretend Firestore.
import assert from 'node:assert/strict';
let cur; const tick = () => new Promise(r => setTimeout(r, 2));
globalThis.localStorage = { getItem: k => cur.ls[k] ?? null, setItem: (k, v) => { cur.ls[k] = String(v); }, removeItem: k => { delete cur.ls[k]; } };
globalThis.dispatchEvent = () => true;
const server = {}; const subs = new Set(); let n = 0, refuse = false;
const col = (u, c) => ((server[u] ||= {})[c] ||= {});
const fire = () => { for (const f of [...subs]) f(); };
class Device {
  constructor(ls = {}) { this.ls = Object.fromEntries(Object.entries(ls).map(([k, v]) => [k, JSON.stringify(v)])); this.offs = []; }
  async init() { this.m = await import('../js/usersync.js?d=' + n++); return this; }
  run(f) { const was = cur; cur = this; try { return f(this.m); } finally { cur = was; } }
  get(k) { return JSON.parse(this.ls[k] || 'null'); }
  on() { return this.get('deckscan.online') || {}; }
  async signIn(u, { cacheFirst = false } = {}) {
    const dev = this, sub = f => { const g = () => dev.run(f); subs.add(g); g(); return () => subs.delete(g); };
    const w = fn => { if (refuse) return { then: (a, b) => setTimeout(() => dev.run(() => b(new Error('denied')))), catch() {} };
      fn(); return { then: a => setTimeout(() => dev.run(a)), catch() {} }; };
    this.off = this.run(m => m.attachUser({
      listen: (c, cb) => { if (cacheFirst) cb([], true); return sub(() => cb(Object.values(structuredClone(col(u, c))), false)); },
      listenPrefs: cb => { if (cacheFirst) cb(null, true); return sub(() => cb(col(u, 'meta').online || null, false)); },
      put: (c, r) => w(() => { col(u, c)[r.id] = structuredClone(r); }), del: (c, id) => w(() => { delete col(u, c)[id]; }),
      putPrefs: p => w(() => { col(u, 'meta').online = { ...col(u, 'meta').online, ...p }; }) }, u));
    await tick(); fire(); await tick();
  }
  signOut() { this.run(() => this.off()); }
  async addChat(id, text = id) { this.run(m => { const l = this.get('deckscan.asks') || []; localStorage.setItem('deckscan.asks', JSON.stringify([{ id, at: Date.now(), thread: [text], x: undefined }, ...l.filter(x => x.id !== id)])); m.changed('claudeChats', id); }); await tick(); fire(); await tick(); }
  async del(c, id) { this.run(m => { if (c === 'claudeChats') localStorage.setItem('deckscan.asks', JSON.stringify(this.get('deckscan.asks').filter(x => x.id !== id)));
    else { const o = this.on(); o.games = o.games.filter(x => x.id !== id); localStorage.setItem('deckscan.online', JSON.stringify(o)); } m.removed(c, id); }); await tick(); fire(); await tick(); }
  async pref(k, v) { this.run(m => { localStorage.setItem('deckscan.online', JSON.stringify({ ...this.on(), [k]: v })); m.prefsChanged(); }); await tick(); fire(); await tick(); }
  chats() { return (this.get('deckscan.asks') || []).map(x => x.id).sort().join(); }
  games() { return (this.on().games || []).map(x => x.id).join(); }
}
const phone = await new Device({ 'deckscan.claudeKey': 'sk-ant-SECRET', 'deckscan.asks': [{ id: 'c1', at: 1, upd: 1, thread: [] }, { id: 'c2', at: 2, upd: 2, thread: [] }],
  'deckscan.online': { games: [{ id: 'g2', at: 20, vs: 'K' }, { id: 'g1', at: 10, over: true }], results: [{ id: 'g1', at: 10, res: 'W' }], theme: 'rain', timer: 90, sound: false } }).init();
const pc = await new Device({}).init();
await pc.signIn('me', { cacheFirst: true });                    // an empty PC signs in first
assert.equal(pc.games(), '');
await phone.signIn('me', { cacheFirst: true });                 // then the phone, with everything
assert.equal(phone.games(), 'g2,g1'); assert.equal(phone.chats(), 'c1,c2');
assert.equal(pc.games(), 'g2,g1'); assert.equal(pc.chats(), 'c1,c2'); assert.equal(pc.on().results.length, 1);
assert.equal(pc.on().theme, 'rain'); assert.equal(pc.on().timer, 90); assert.equal(pc.on().sound, undefined);
assert(!JSON.stringify(server).includes('SECRET'), 'the API key must never leave the device');
await pc.del('onlineGames', 'g1'); assert.equal(phone.games(), 'g2'); assert.equal(phone.on().results.length, 1);
await pc.addChat('c3'); assert.equal(phone.chats(), 'c1,c2,c3');
await phone.pref('timer', 0); assert.equal(pc.on().timer, 0); assert.equal(pc.on().theme, 'rain');
// signed out: a new (paid) chat and a delete are kept, and sent at the next sign-in
phone.signOut(); await phone.addChat('c4'); await phone.del('claudeChats', 'c1');
assert.equal(pc.chats(), 'c1,c2,c3'); await phone.signIn('me', { cacheFirst: true });
assert.equal(pc.chats(), 'c2,c3,c4'); assert.equal(phone.chats(), 'c2,c3,c4');
// the server refuses a write: the chat stays here, and goes up next time
refuse = true; await phone.addChat('c5'); fire(); await tick(); assert.equal(phone.chats(), 'c2,c3,c4,c5'); refuse = false;
phone.signOut(); await phone.signIn('me'); assert.equal(pc.chats(), 'c2,c3,c4,c5');
// deleted on the PC while the phone is closed; the offline copy (empty) must not wipe anything meanwhile
phone.signOut(); await pc.del('claudeChats', 'c2'); await phone.signIn('me', { cacheFirst: true }); assert.equal(phone.chats(), 'c3,c4,c5');
// the same chat continued on both: the newer one stays
await pc.addChat('c3', 'newer'); assert.deepEqual(phone.get('deckscan.asks').find(x => x.id === 'c3').thread, ['newer']);
// someone else signs in on the PC: nothing of mine goes to them, and mine comes back afterwards
pc.signOut(); await pc.addChat('mine'); await pc.signIn('other'); assert.equal(pc.chats(), ''); assert.equal(pc.games(), '');
assert.deepEqual(Object.keys(col('other', 'claudeChats')), []); assert.equal(pc.on().theme, undefined);
await pc.addChat('theirs'); pc.signOut(); await pc.signIn('me'); assert.equal(pc.chats(), 'c3,c4,c5,mine'); assert.equal(phone.chats(), 'c3,c4,c5,mine');
assert(!col('me', 'claudeChats').theirs);
// delete all
await (async () => { pc.run(m => { localStorage.setItem('deckscan.asks', '[]'); m.clearedAll('claudeChats', ['c3']); }); await tick(); fire(); await tick(); })();
assert.equal(phone.chats(), ''); assert.deepEqual(col('me', 'claudeChats'), {});
console.log('usersync: all checks passed');
