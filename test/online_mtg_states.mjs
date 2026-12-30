// Real mid-game positions for looking at the Magic table: plays the computer against itself and saves the log at the
// first moment player 0 is asked each kind of question. node test/online_mtg_states.mjs <data/mtg> <out.json> [seeds]
import fs from 'fs';
import { MtgGame, MTG_V } from '../js/online/mtg-engine.js';
import { SCRIPTS } from '../js/online/mtg-cards-cats.js';
import { MTG_DECKS } from '../js/online/mtg-decks.js';
import { botAnswer } from '../js/online/mtg-bot.js';
const cards = new Map(JSON.parse(fs.readFileSync(process.argv[2] + '/cards.json')).cards.map(c => [c.id, c])), out = {};
for (let s = 1; s <= +(process.argv[4] || 30); s++) {
  const N = MTG_DECKS.length, i0 = s % N, decks = [i0, (i0 + 1 + (s % (N - 1))) % N].map(i => ({ name: MTG_DECKS[i].name, commander: MTG_DECKS[i].commander, main: MTG_DECKS[i].main }));
  const doc = { game: 'mtg', v: 100 + MTG_V, seed: 'state' + s, uids: ['solo-me', 'solo-bot'], names: ['Nikita', 'Karolina'], decks, timer: 0, backs: ['leather', 'night'], solo: true };
  const g = new MtgGame({ v: MTG_V, seed: doc.seed, players: decks.map((d, i) => ({ ...d, name: doc.names[i] })) }, { cards, scripts: SCRIPTS }), acts = [];
  const save = (k, better = 0) => { if (!out[k] || better > out[k].b) out[k] = { doc, acts: acts.slice(), b: better, turn: g.turnN }; };
  while (g.winner == null && acts.length < 900) {
    const a = g.ask, n = g.list().length;
    if (a.who === 0) {
      const onT = a.type === 'pick' && a.from.every(u => /^p\d$/.test(u) || g.objs[u]?.zone === 'bf');
      if (a.type === 'pick') save(`pick-${a.kind}-${a.labels ? 'labels' : onT ? 'table' : 'cards'}`, a.kind === 'attack' || a.kind === 'target' ? n * 2 + a.from.length : a.from.length);
      else if (a.type === 'block') save('block', a.from.length * a.atk.length); else if (a.type === 'react') save('react' + (a.top ? '-stack' : ''), a.options.length);
      else if (a.type === 'main') { const big = Math.max(g.list(0).length, g.list(1).length); if (g.turnN < 4) save('main-early'); { const L = a.options.filter(x => x.k === 'act' && !x.man); if (L.some(x => g.name(g.objs[x.uid]) === 'Endless Atlas')) save('main-atlas', L.length); } if (g.turnN > 9 && g.turnN < 13) save('main-mid', n); save('main-huge', big); if (g.list(0, o => o.atts.length).length) save('main-gear', g.list(0).reduce((x, o) => x + o.atts.length, 0)); }
      else save(a.type);
    }
    const ans = botAnswer(g); acts.push({ id: String(acts.length).padStart(6, '0'), by: doc.uids[a.who], who: a.who, ans, h: g.stateHash(), at: 1 }); const e = g.act(a.who, ans); if (e) throw new Error(e);
  }
  save('over');
}
for (const k in out) console.log(k, 'moves', out[k].acts.length, 'turn', out[k].turn, 'n', out[k].b);
fs.writeFileSync(process.argv[3], JSON.stringify(out));
