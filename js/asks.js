// Saved Claude chats (in-app answers with an API key). Kept on this device only, like the key itself.
// Each chat: { id, game, cards: [card ids], thread: [{ role, content }], cost, at, upd, from: 'ask' | 'card' }.
// Reading a saved chat again is free; a follow-up is a new paid question that includes the earlier ones.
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
  write([{ at: old?.at || now, ...chat, upd: now }, ...rest]);
}
export const deleteChat = id => write(read().filter(c => c.id !== id));
export const clearChats = () => write([]);
export const onChats = fn => { addEventListener(EVT, fn); return () => removeEventListener(EVT, fn); };
/** The chat's title: its first question, without the app's added prefixes. */
export const chatTitle = c => (c.thread?.find(m => m.role === 'user')?.content || 'Question').replace(/\s+/g, ' ').trim();
