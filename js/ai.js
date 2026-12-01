// In-app answers via the Claude API. Off until the user pastes their own API key in Settings.
// The key stays in this browser only (localStorage, never synced) and goes straight to api.anthropic.com.
const KEY = 'deckscan.claudeKey', MODEL = 'deckscan.claudeModel';
export const AI_MODELS = [['claude-haiku-5-5', 'Haiku — cheapest, fast'], ['claude-sonnet-5-5', 'Sonnet — smarter, ~3× the cost']];

const ls = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
export const aiKey = () => ls.get(KEY);
export const setAiKey = v => ls.set(KEY, v.trim());
export const aiModel = () => ls.get(MODEL) || AI_MODELS[0][0];
export const setAiModel = v => ls.set(MODEL, v);

const SYSTEM = `You help a player with trading card game cards inside a card-collection app. The user is a casual player.
Answer in plain, friendly English, short (usually 2–6 sentences, or a few bullets). Base answers on the card text given.
For the Cyberpunk TCG you may not know every rule: if an answer depends on a rule you're unsure about, say so briefly.
For Magic: The Gathering, use the current comprehensive rules.`;

/** messages: [{role, content}] ending with the user's question. Returns the answer text. */
export async function askClaude(cardContext, messages, signal) {
  const key = aiKey();
  if (!key) throw new Error('No API key — add one in Settings.');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: aiModel(), max_tokens: 700, system: `${SYSTEM}\n\n${cardContext}`, messages }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = j?.error?.message || `HTTP ${r.status}`;
    if (r.status === 401) throw new Error('The API key was not accepted — check it in Settings.');
    if (/credit balance/i.test(msg)) throw new Error('Your API credit has run out — add credit in the Claude Console (Billing).');
    if (r.status === 429) throw new Error('Too many questions at once — wait a moment and try again.');
    throw new Error(msg);
  }
  return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
}
