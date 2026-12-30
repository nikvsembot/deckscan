// Old games must keep working after a rules update: replays saved logs (from online_mtg_states.mjs) and compares every move's hash.
// node test/online_mtg_replay.mjs <data/mtg> <states.json>
import fs from 'fs';
import { MtgGame } from '../js/online/mtg-engine.js';
import { SCRIPTS } from '../js/online/mtg-cards-cats.js';
const cards = new Map(JSON.parse(fs.readFileSync(process.argv[2] + '/cards.json')).cards.map(c => [c.id, c])), S = JSON.parse(fs.readFileSync(process.argv[3])); let ok = 0, bad = 0;
for (const [k, { doc, acts }] of Object.entries(S)) {
  const g = new MtgGame({ v: doc.v - 100, seed: doc.seed, players: doc.decks.map((d, i) => ({ ...d, name: doc.names[i] })) }, { cards, scripts: SCRIPTS }); let e = '';
  for (const [i, a] of acts.entries()) { if (g.stateHash() !== a.h) { e = `different at move ${i}`; break; } e = g.act(a.who, a.ans); if (e) { e = `move ${i}: ${e}`; break; } }
  if (e) { bad++; console.log(k, e); } else ok++;
}
console.log(JSON.stringify({ same: ok, different: bad }));
