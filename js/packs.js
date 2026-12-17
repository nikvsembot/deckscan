// "Opened & bought": what you opened (booster packs, booster boxes, starter decks / precons) and single cards you
// bought — what you paid against what the cards are worth. Opening runs on Scan: every card added while it's open
// counts toward it. Bought cards can be "on the way" until they arrive (then they go into the collection).
// Synced per account (users/{uid}/buys/{id}, never the shared library) when signed in; kept on the phone too.
const KEY = 'deckscan.packs';
const ls = {
  get(d) { try { return JSON.parse(localStorage.getItem(KEY)) || d; } catch { return d; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} },
};
const sortList = list => [...list].sort((a, b) => (b.at ?? -1) - (a.at ?? -1) || (b.done || 0) - (a.done || 0));
let state = ls.get({ active: null, list: [] });
state = { active: state.active || null, list: sortList(state.list || []) };
const subs = new Set();
const emit = () => { ls.set(state); for (const f of subs) f(); };
export const onPacks = f => { subs.add(f); return () => subs.delete(f); };
export const packs = () => state;
export const activePack = () => state.active;
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clean = x => JSON.parse(JSON.stringify(x));   // Firestore refuses `undefined`

// ---------------------------------------------------------------- sync (set up by sync.js after sign-in)
let remote = null;
/** r = { listen(cb) → unsubscribe, put(rec), del(id) }. Records saved on this phone before syncing are uploaded once. */
export function attachBuys(r, uid) {
  remote = r;
  const key = 'deckscan.buysMerged.' + uid;
  const unsub = r.listen(list => {
    if (!localStorage.getItem(key)) {
      const have = new Set(list.map(x => x.id));
      const mine = state.list.filter(x => !have.has(x.id));
      for (const x of mine) r.put(clean(x));
      list = [...list, ...mine];
      localStorage.setItem(key, '1');
    }
    state = { ...state, list: sortList(list) }; emit();
  });
  return () => { unsub(); remote = null; };
}
function put(rec) {
  state = { ...state, list: sortList([rec, ...state.list.filter(x => x.id !== rec.id)]).slice(0, 1000) }; emit();
  remote?.put(clean(rec));
  return rec;
}

// ---------------------------------------------------------------- what kinds of things you open
export const KINDS = [['pack', 'Booster pack'], ['box', 'Booster box'], ['deck', 'Starter deck / precon'], ['other', 'Other']];
export const kindOf = r => r.kind || (r.packs > 1 ? 'box' : 'pack');
export const KIND_ICON = { pack: '📦', box: '🗃️', deck: '🃏', other: '🎁', singles: '🛒' };
/** Products to pick from. Cyberpunk: retail box = 24 packs, Beta box = 36, 12 cards a pack (WeirdCo). */
export const CATALOG = {
  cyberpunk: [
    { kind: 'pack', name: 'Welcome to Night City – Retail booster pack', packs: 1 },
    { kind: 'pack', name: 'Welcome to Night City – Beta booster pack', packs: 1 },
    { kind: 'box', name: 'Welcome to Night City – Retail booster box', packs: 24 },
    { kind: 'box', name: 'Welcome to Night City – Beta booster box', packs: 36 },
    { kind: 'deck', name: 'The Heist – Retail Starter Deck', set: 'theheistretailstarterdeck', deck: 'The Heist' },
    { kind: 'deck', name: 'Embracing Power – Retail Starter Deck', set: 'embracingpowerretailstarterdeck', deck: 'Embracing Power' },
    { kind: 'deck', name: 'The Heist – Beta Starter Deck', set: 'theheistbetastarterdeck', deck: 'The Heist' },
    { kind: 'deck', name: 'Embracing Power – Beta Starter Deck', set: 'embracingpowerbetastarterdeck', deck: 'Embracing Power' },
  ],
  mtg: [
    { kind: 'pack', name: 'Secrets of Strixhaven Play Booster', packs: 1 },
    { kind: 'pack', name: 'Secrets of Strixhaven Collector Booster', packs: 1 },
    { kind: 'box', name: 'Secrets of Strixhaven Play Booster box', packs: 30 },
    { kind: 'box', name: 'Secrets of Strixhaven Collector Booster box', packs: 12 },
    { kind: 'deck', name: 'Warhammer 40,000 Commander – Necron Dynasties', deck: 'Necron Dynasties' },
    { kind: 'deck', name: 'Warhammer 40,000 Commander – Tyranid Swarm', deck: 'Tyranid Swarm' },
    { kind: 'deck', name: 'Warhammer 40,000 Commander – Forces of the Imperium', deck: 'Forces of the Imperium' },
    { kind: 'deck', name: 'Warhammer 40,000 Commander – The Ruinous Powers', deck: 'Ruinous Powers' },
    { kind: 'pack', name: 'Marvel Super Heroes Play Booster', packs: 1, set: 'msh' },
    { kind: 'pack', name: 'Marvel Super Heroes Collector Booster', packs: 1, set: 'msh' },
    { kind: 'box', name: 'Marvel Super Heroes Play Booster box', packs: 30, set: 'msh' },
    { kind: 'box', name: 'Marvel Super Heroes Collector Booster box', packs: 12, set: 'msh' },
    { kind: 'deck', name: 'Marvel Super Heroes Commander – Avengers Assemble', deck: 'Avengers Assemble', set: 'msc' },
    { kind: 'deck', name: 'Marvel Super Heroes Commander – Wakanda Forever', deck: 'Wakanda Forever', set: 'msc' },
    { kind: 'deck', name: 'Marvel Super Heroes Commander – The Fantastic Four', deck: 'Fantastic Four', set: 'msc' },
    { kind: 'deck', name: 'Marvel Super Heroes Commander – Doom Prevails', deck: 'Doom Prevails', set: 'msc' },
  ],
};

// ---------------------------------------------------------------- opening (on Scan)
/** o = { game, kind, product, qty, packs, paid, cur }. */
export function startPack(o) { state = { ...state, active: { id: newId(), at: Date.now(), ...o } }; emit(); return state.active; }
export function cancelPack() { state = { ...state, active: null }; emit(); }
/** Finish: cards = [{ pid, foil, n, v }] (v = € value of those copies now). */
export function finishPack(cards) {
  const a = state.active; if (!a) return null;
  state = { ...state, active: null };
  return put({ ...a, kind: a.kind || 'pack', status: 'done', done: Date.now(), cards, value: cards.reduce((s, c) => s + (c.v || 0), 0) });
}
/** Saved in one go: a past opening, a deck opened from its list, or bought cards. */
export function saveBuy(o) { return put({ id: newId(), done: Date.now(), status: 'done', ...o, value: (o.cards || []).reduce((s, c) => s + (c.v || 0), 0) }); }
export function updatePack(id, patch) { const r = state.list.find(x => x.id === id); if (r) put({ ...r, ...patch }); }
export function deletePack(id) { state = { ...state, list: state.list.filter(x => x.id !== id) }; emit(); remote?.del(id); }
// old names, still used by the opening sheet
export const logPast = o => saveBuy({ past: true, ...o });

// ---------------------------------------------------------------- exchange rate (ECB daily, built with the app data)
let fx = null, fxTried = false;
/** € → other currencies from data/fx.json ({ base: 'EUR', date, rates: { JPY } }); null until loaded or if missing. */
export async function loadFx() {
  if (fx || fxTried) return fx;
  fxTried = true;
  try { const r = await fetch('data/fx.json', { cache: 'no-cache' }); if (r.ok) fx = await r.json(); } catch {}
  return fx;
}
export const fxNow = () => fx;
/** An amount in € (EUR as is; JPY via the ECB rate; null when the rate isn't known). */
export function toEur(v, cur, rates = fx) {
  if (!v) return 0;
  if ((cur || 'JPY') === 'EUR') return v;
  const r = rates?.rates?.[cur || 'JPY'];
  return r ? v / r : null;
}
export const paidEur = (p, rates = fx) => toEur(p?.paid || 0, p?.cur, rates);
export const money = (v, cur) => (cur === 'EUR' ? `€${(+v).toFixed(2)}` : `¥${Math.round(v).toLocaleString('en')}`);
