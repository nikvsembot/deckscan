// Saved Claude chats (in-app answers with an API key). Kept on this device and, when signed in, in your account
// (js/usersync.js), so they're on all your devices. The API key itself stays on the device.
// Each chat: { id, game, cards: [card ids], names: [card names in the chat], thread: [{ role, content, model?, auto? }], cost, at, upd, from: 'ask' | 'card' }.
// Reading a saved chat again is free; a follow-up is a new paid question that includes the earlier ones.
import { db } from './data.js';
import { textWords, cardsInText } from './ai.js';
import { changed, removed, clearedAll } from './usersync.js';

const KEY = 'deckscan.asks', MAX = 200;
const EVT = 'deckscan:asks';

const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
const write = list => {
  let l = list.slice(0, MAX);
  // if the phone's storage is full, drop the oldest chats until it fits
  for (;;) {
    try { localStorage.setItem(KEY, JSON.stringify(l)); break; }
    catch { if (l.length <= 1) break; l = l.slice(0, Math.ceil(l.length * 0.8)); }
  }
  dispatchEvent(new Event(EVT));
};

/** Names of the cards a chat is about: the ones added to it and the ones named in its questions. */
const namesOf = c => [...new Set([...(c.cards || []).map(id => db.cardById.get(id)?.n),
  ...c.thread.filter(m => m.role === 'user').flatMap(m => cardsInText(c.game, m.content).map(x => x.n))].filter(Boolean))];

export const newChatId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** All saved chats, newest first. */
export const listChats = () => read().sort((a, b) => (b.upd || 0) - (a.upd || 0));
export const getChat = id => read().find(c => c.id === id) || null;
/** Save (or update) a chat after an answer. */
export function saveChat(chat) {
  const now = Date.now();
  const list = read();
  const old = list.find(c => c.id === chat.id);
  const rest = list.filter(c => c.id !== chat.id);
  write([{ at: old?.at || now, ...chat, names: namesOf(chat), upd: now }, ...rest]);
  changed('claudeChats', chat.id);
}
export const deleteChat = id => { write(read().filter(c => c.id !== id)); removed('claudeChats', id); };
export const clearChats = () => { const ids = read().map(c => c.id); write([]); clearedAll('claudeChats', ids); };
export const onChats = fn => { addEventListener(EVT, fn); return () => removeEventListener(EVT, fn); };
/** The chat's title: its first question. */
export const chatTitle = c => (c.thread?.find(m => m.role === 'user')?.content || 'Question').replace(/\s+/g, ' ').trim();
/** First line of the first answer, without list marks or bold. */
export const chatPreview = c => (c.thread?.find(m => m.role === 'assistant')?.content || '').split('\n').map(l => l.trim()).find(Boolean)?.replace(/\*\*/g, '').replace(/^#+\s*/, '') || '';

// ---------------------------------------------------------------- "Already asked": similar saved chats (free to read again)
// game words people say in different ways → one word, so differently worded questions still match
const SAME = { kill: 'defeat', killed: 'defeat', destroy: 'defeat', destroyed: 'defeat', dies: 'defeat', die: 'defeat',
  cost: 'free', costless: 'free', summon: 'call', flip: 'call', flipp: 'call', dice: 'gig',
  take: 'steal', stole: 'steal', stolen: 'steal', fight: 'attack', hit: 'attack', blocker: 'block',
  graveyard: 'trash', opponent: 'rival', enemy: 'rival', again: 'twice', second: 'twice' };
const keyWords = s => new Set(textWords(s).map(w => SAME[w] || w));
/**
 * Saved chats that already answer something like `question`: about the same card(s) and sharing a word,
 * or (no shared card) with most key words the same. Returns [{ chat, q, a }], best first.
 */
export function similarChats(game, question, attached = [], { exclude = null, max = 3 } = {}) {
  const qw = keyWords(question);
  const qNames = new Set([...attached.map(id => db.cardById.get(id)?.n), ...cardsInText(game, question).map(c => c.n)].filter(Boolean));
  if (qw.size < 2 && !qNames.size) return [];
  const best = new Map();
  for (const c of listChats()) {
    if (c.game !== game || c.id === exclude) continue;
    const shared = (c.names || namesOf(c)).filter(n => qNames.has(n)).length;
    c.thread.forEach((m, i) => {
      if (m.role !== 'user' || !c.thread[i + 1]) return;
      const w = keyWords(m.content);
      let both = 0; for (const x of qw) if (w.has(x)) both++;
      const overlap = both / Math.max(1, Math.min(qw.size, w.size));
      if (!((shared && both >= 1) || (both >= 3 && overlap >= 0.6))) return;
      const score = overlap + 0.5 * Math.min(shared, 2);
      if (!best.has(c.id) || best.get(c.id).score < score) best.set(c.id, { chat: c, q: m.content, a: c.thread[i + 1].content, score });
    });
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, max);
}
