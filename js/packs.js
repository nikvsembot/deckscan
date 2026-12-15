// Pack opening tracker: open a pack (or a box) on Scan, every card scanned while it's open counts toward it, then
// Finish → what you paid vs what you pulled. Past openings can be logged too (cards picked by name, not added again).
// Saved on this phone (localStorage), like games and settings; the cards themselves go into the synced collection.
const KEY = 'deckscan.packs';
const ls = {
  get(d) { try { return JSON.parse(localStorage.getItem(KEY)) || d; } catch { return d; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} },
};
let state = ls.get({ active: null, list: [] });
const subs = new Set();
const emit = () => { ls.set(state); for (const f of subs) f(); };
export const onPacks = f => { subs.add(f); return () => subs.delete(f); };
export const packs = () => state;
export const activePack = () => state.active;
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Start opening: { game, product, packs (how many packs, 1 for a single pack), paid, cur: 'JPY' | 'EUR' }. */
export function startPack(o) { state = { ...state, active: { id: id(), at: Date.now(), ...o } }; emit(); return state.active; }
export function cancelPack() { state = { ...state, active: null }; emit(); }
/** Finish: cards = [{ pid, foil, n, v }] (v = € value of those copies now). Returns the saved opening. */
export function finishPack(cards) {
  const a = state.active; if (!a) return null;
  const rec = { ...a, done: Date.now(), cards, value: cards.reduce((s, c) => s + (c.v || 0), 0) };
  state = { active: null, list: [rec, ...state.list].slice(0, 500) }; emit();
  return rec;
}
/** A pack opened before the app tracked it: { game, product, packs, paid, cur, at, cards }. */
export function logPast(o) {
  const rec = { id: id(), past: true, done: o.at, ...o, value: o.cards.reduce((s, c) => s + (c.v || 0), 0) };
  state = { ...state, list: [rec, ...state.list].sort((a, b) => (b.at || 0) - (a.at || 0)) }; emit();
  return rec;
}
export function deletePack(pid) { state = { ...state, list: state.list.filter(x => x.id !== pid) }; emit(); }
export function updatePack(pid, patch) { state = { ...state, list: state.list.map(x => (x.id === pid ? { ...x, ...patch } : x)) }; emit(); }

// ---------------------------------------------------------------- exchange rate (ECB daily, built with the app data)
let fx = null, fxTried = false;
/** € per ¥ etc. from data/fx.json ({ base: 'EUR', date, rates: { JPY } }); null until loaded or if missing. */
export async function loadFx() {
  if (fx || fxTried) return fx;
  fxTried = true;
  try { const r = await fetch('data/fx.json', { cache: 'no-cache' }); if (r.ok) fx = await r.json(); } catch {}
  return fx;
}
export const fxNow = () => fx;
/** Paid amount in €: EUR as is; JPY via the ECB rate (null when the rate isn't known). */
export function paidEur(p, rates = fx) {
  if (!p || !p.paid) return 0;
  if ((p.cur || 'JPY') === 'EUR') return p.paid;
  const r = rates?.rates?.[p.cur || 'JPY'];
  return r ? p.paid / r : null;
}
export const money = (v, cur) => (cur === 'EUR' ? `€${(+v).toFixed(2)}` : `¥${Math.round(v).toLocaleString('en')}`);
