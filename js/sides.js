// Turning cards over. Some printings have a picture on both sides (img and img2):
// - the same card with other art on the back (the "Cats vs. Dogs" Jetmir): the side you choose is kept on this device and
//   shown everywhere, also in the online game;
// - a different card on the back (Witch Enchanter // Witch-Blessed Meadow): turning it is only for looking. In a game the
//   table always shows the side that is really in play.
import { useState, useEffect } from '../vendor/ui.mjs';
import { db } from './data.js';
const KEY = 'deckscan.sides', subs = new Set();
let saved = new Set(); try { saved = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch {}
const looking = new Set();   // two different cards: until the app is closed
export const twoSided = pid => !!db.prById.get(pid)?.img2;
/** Same card on both sides? */
export const sameCard = pid => { const n = db.cardById.get(db.prById.get(pid)?.c)?.n || '', [a, b] = n.split(' // '); return !b || a === b; };
export const isBack = pid => twoSided(pid) && (saved.has(pid) || looking.has(pid));
export function turnCard(pid) {
  if (!twoSided(pid)) return;
  const S = sameCard(pid) ? saved : looking; if (S.has(pid)) S.delete(pid); else S.add(pid);
  if (S === saved) try { localStorage.setItem(KEY, JSON.stringify([...saved])); } catch {}
  subs.forEach(f => f());
}
/** Draws the component again when any card is turned. */
export function useSides() { const [, t] = useState(0); useEffect(() => { const f = () => t(n => n + 1); subs.add(f); return () => subs.delete(f); }, []); }
/** What is on the back of a card with two different sides: { n, tl, mc, pw, tough, text }. */
export function backFace(c) {
  const p = (c?.n || '').split(' // '); if (p.length < 2 || p[0] === p[1]) return null;
  const t = db.texts?.mtg?.[c.id], b = t && t.split('\n// ')[1];
  return { n: p[1], tl: (c.tl || '').split(' // ')[1] || '', mc: '', ...(c.bk || {}), text: b ? b.replace(`${p[1]}: `, '') : '' };
}
/** The exact printings of a deck, written as 'set/number' (mtg-decks.js): { card id: printing id }. */
const artCache = new Map();
export function deckArt(d) {
  if (!d?.art) return null; if (artCache.has(d.id)) return artCache.get(d.id);
  const want = d.art.split(' '), m = {}; for (const id of Object.keys(d.main)) { const p = (db.prByCard.get(id) || []).find(p => want.includes(`${p.set.replace('x:', '')}/${p.no}`)); if (p) m[id] = p.id; }
  if (db.cardById.size) artCache.set(d.id, m); return m;
}
