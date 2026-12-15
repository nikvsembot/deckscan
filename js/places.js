// Where each copy is kept: a deck's box ('d:<deckId>') or a place the user names ('p:Binder', 'p:Bulk box'…).
// Stored per printing in the collection (coll[pid].loc = { key: copies }) and synced with it, so a shared library
// shows the same places to everyone. Copies not in any place are "not placed".
import { db } from './data.js';

export const deckKey = id => 'd:' + id;
export const cleanPlace = name => name.replace(/[./`~*[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
export const placeKey = name => 'p:' + cleanPlace(name);
export function placeLabel(key, decks) {
  if (key === '') return 'Not placed';
  if (key.startsWith('d:')) { const d = decks?.[key.slice(2)]; return d ? `${d.name} box` : 'Box of a deleted deck'; }
  return key.slice(2);
}
const ownedOf = e => (e?.n || 0) + (e?.f || 0);

/** One printing: copies per place (never more than owned, in the order they were placed) and copies not placed. */
export function locOf(e) {
  const total = ownedOf(e), placed = {};
  let free = total;
  for (const [k, v] of Object.entries(e?.loc || {})) { const t = Math.min(v, free); if (t > 0) { placed[k] = t; free -= t; } }
  return { placed, free, total };
}

/** One card (all its printings): { total, free, places: { key: copies } }. */
export function cardPlaces(cardId, coll) {
  const out = { total: 0, free: 0, places: {} };
  for (const p of db.prByCard.get(cardId) || []) {
    const l = locOf(coll[p.id]);
    out.total += l.total; out.free += l.free;
    for (const [k, v] of Object.entries(l.placed)) out.places[k] = (out.places[k] || 0) + v;
  }
  return out;
}

/**
 * Move up to k copies of a card from one place to another ('' = not placed). Returns { moved, changes } where
 * changes = [[pid, key, newCount]] for store.setLocs. Printings with the most copies at `from` go first.
 */
export function moveCopies(cardId, coll, from, to, k) {
  const changes = [];
  let left = k;
  const prs = (db.prByCard.get(cardId) || []).map(p => ({ p, l: locOf(coll[p.id]) }))
    .sort((a, b) => (from ? (b.l.placed[from] || 0) - (a.l.placed[from] || 0) : b.l.free - a.l.free));
  for (const { p, l } of prs) {
    if (left <= 0) break;
    const have = from ? l.placed[from] || 0 : l.free;
    const t = Math.min(have, left);
    if (!t) continue;
    if (from) changes.push([p.id, from, have - t]);
    if (to) changes.push([p.id, to, (l.placed[to] || 0) + t]);
    left -= t;
  }
  return { moved: k - left, changes };
}

/** Copies a deck uses per card (Legends, commander and main deck). */
export function deckWant(deck) {
  const want = new Map();
  for (const id of deck.legends || []) want.set(id, (want.get(id) || 0) + 1);
  if (deck.commander && !(deck.main || {})[deck.commander]) want.set(deck.commander, (want.get(deck.commander) || 0) + 1);
  for (const [id, n] of Object.entries(deck.main || {})) if (n > 0) want.set(id, (want.get(id) || 0) + n);
  return want;
}

/** How full a deck's box is: per card in the box / needed / free / in other places; plus cards in the box the deck no longer uses. */
export function boxStatus(deck, coll) {
  const key = deckKey(deck.id), want = deckWant(deck), rows = [];
  let need = 0, boxed = 0;
  for (const [id, n] of want) {
    const c = db.cardById.get(id); if (!c) continue;
    const cp = cardPlaces(id, coll), inBox = Math.min(cp.places[key] || 0, n);
    need += n; boxed += inBox;
    rows.push({ id, c, n, inBox, free: cp.free, extra: Math.max(0, (cp.places[key] || 0) - n),
      elsewhere: Object.entries(cp.places).filter(([k, v]) => k !== key && v > 0).map(([k, v]) => ({ key: k, n: v })) });
  }
  // cards sitting in this box that the deck doesn't use (any more)
  const strays = [];
  const seen = new Set(want.keys());
  for (const [pid, e] of Object.entries(coll)) {
    const v = locOf(e).placed[key]; if (!v) continue;
    const cid = db.prById.get(pid)?.c; if (!cid || seen.has(cid)) continue;
    seen.add(cid);
    strays.push({ id: cid, c: db.cardById.get(cid), n: cardPlaces(cid, coll).places[key] || 0 });
  }
  return { key, need, boxed, rows, strays };
}

/** Every place in use (with copies and value) plus each deck's box of this game. */
export function allPlaces(coll, decks, game, gameOf, value) {
  const out = new Map();
  let free = 0, freeV = 0;
  for (const [pid, e] of Object.entries(coll)) {
    if (!db.prById.has(pid) || gameOf(pid) !== game) continue;
    const l = locOf(e), each = l.total ? value(pid, e) / l.total : 0;
    free += l.free; freeV += l.free * each;
    for (const [k, v] of Object.entries(l.placed)) { const x = out.get(k) || { key: k, n: 0, v: 0 }; x.n += v; x.v += v * each; out.set(k, x); }
  }
  return { free, freeV, list: [...out.values()].sort((a, b) => b.n - a.n) };
}
