// decks.json can be '-': then all five built-in decks play each other.
// node test/online_mtg_sim.mjs <data/mtg folder> <decks.json> <games> [bot|random] — plays whole games and checks the engine.
import fs from 'fs'; import { MtgGame } from '../js/online/mtg-engine.js'; import { SCRIPTS } from '../js/online/mtg-cards-cats.js'; import { MTG_DECKS } from '../js/online/mtg-decks.js'; import { botAnswer } from '../js/online/mtg-bot.js';
const [, , dir, dk, N = 50, mode = 'random', from = 0] = process.argv;
const cards = new Map(JSON.parse(fs.readFileSync(dir + '/cards.json')).cards.map(c => [c.id, c])), D = dk === '-' ? Object.fromEntries(MTG_DECKS.map(d => [d.id, d.main])) : JSON.parse(fs.readFileSync(dk)), K = Object.keys(D);
const cmd = Object.fromEntries(MTG_DECKS.map(d => [d.id, d.commander]));
const st = { over: 0, turns: 0, moves: 0, why: {}, win: [0, 0], deck: {}, used: {}, errs: {} };
for (let s = +from; s < +from + +N; s++) {
  let x = s * 7919 + 13; const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  const ks = K.length === 2 ? (s % 3 === 0 ? ['necron', 'avengers'] : s % 3 === 1 ? ['avengers', 'necron'] : s % 2 ? ['necron', 'necron'] : ['avengers', 'avengers']) : [K[s % K.length], K[(s + 1 + Math.floor(s / K.length)) % K.length]];
  const setup = { seed: 's' + s, players: ks.map((k, i) => ({ name: 'P' + i + k, commander: cmd[k], main: D[k] })) };
  let g; const ans = [];
  try {
    g = new MtgGame(setup, { cards, scripts: SCRIPTS });
    let n = 0; while (g.ask && n++ < 4000) {
      const who = g.ask.who, a = mode === 'bot' ? botAnswer(g) : botAnswer(g, rnd), h = g.stateHash(), e = g.act(who, a); if (e) throw new Error('refused ' + e + ' ' + g.ask.type + ' ' + g.ask.kind + ' ' + g.ask.prompt + JSON.stringify(a)); ans.push([who, a, h]);
      // every card is in exactly one place; 100 cards a player
      const seen = {}; for (const P of g.P) for (const z of ['library', 'hand', 'graveyard', 'exile', 'command']) for (const u of P[z]) { if (seen[u]) throw new Error(u + ' twice: ' + seen[u] + ',' + z); seen[u] = z; if (g.objs[u].zone !== z) throw new Error(g.name(g.objs[u]) + ' says ' + g.objs[u].zone + ' is in ' + z); }
      for (const u of g.bf) { if (seen[u]) throw new Error('bf twice ' + g.name(g.objs[u])); seen[u] = 'bf'; if (g.objs[u].zone !== 'bf') throw new Error(g.name(g.objs[u]) + ' on bf says ' + g.objs[u].zone); }
      for (const y of g.stack) if (y.kind === 'spell') seen[y.o.uid] = 'stack';
      const c = Object.values(g.objs).filter(o => !o.tok); const lost = c.filter(o => !seen[o.uid] && o.zone !== 'limbo'); if (lost.length) throw new Error('lost: ' + lost.map(o => g.name(o) + '@' + o.zone));
    }
    if (g.ask) { st.why.endless = (st.why.endless || 0) + 1; if (!st.first) st.first = [s, g.turnN, g.ask.type, g.ask.prompt, g.logs.slice(-6).map(l => l.t)]; } else { st.over++; st.turns += g.turnN; st.moves += ans.length; const w = g.reason.replace(/^\S+ /, '').replace(/from .*/, ''); st.why[w] = (st.why[w] || 0) + 1; st.win[g.winner]++; st.deck[ks[g.winner]] = (st.deck[ks[g.winner]] || 0) + 1; }
    for (const f of g.fxs) if (['cast', 'act', 'trigger', 'land'].includes(f.k)) { const n = f.name || cards.get(f.id)?.n; st.used[n] = (st.used[n] || 0) + 1; }
    if (s % 5 === 0) { const g2 = new MtgGame(setup, { cards, scripts: SCRIPTS }); for (const [w, a, h] of ans) { if (g2.stateHash() !== h) throw new Error('replay differs'); g2.act(w, a); } }
  } catch (e) { const k = e.message.slice(0, 160) + ' @ ' + (e.stack.split('\n').slice(1, 4).map(l => l.trim().replace(/.*online\//, '')).join(' < ')); (st.errs[k] ||= []).push(s); }
}
const all = new Set(Object.keys(D).flatMap(k => Object.keys(D[k]).map(i => cards.get(i).n)));
console.log(JSON.stringify({ over: st.over, avgTurns: (st.turns / st.over).toFixed(1), avgMoves: Math.round(st.moves / st.over), why: st.why, win: st.win, deckWins: st.deck, first: st.first, neverUsed: [...all].filter(n => !st.used[n]) }, null, 1)); for (const k in st.errs) console.log(st.errs[k].length, 'x', k, 'seed', st.errs[k][0]);
