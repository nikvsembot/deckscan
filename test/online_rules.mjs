// Targeted rule checks for the online engine. node test/online_rules.mjs data/cards.json
import fs from 'node:fs';
import { Game } from '../js/online/engine.js';
import { SCRIPTS } from '../js/online/cards.js';
const data = JSON.parse(fs.readFileSync(process.argv[2] || 'data/cards.json', 'utf8'));
const lib = { cards: new Map(data.cards.map(c => [c.id, c])), scripts: SCRIPTS };
let pass = 0, fail = 0;
const t = (name, cond, info = '') => { if (cond) pass++; else { fail++; console.log('✗', name, info); } };
const filler = { 'animals-wrecker': 3, 'psycho-squad': 3, 'rockn-rockerboy': 3, 'emergency-atlus': 3, 'mantis-blades': 3, 'floor-it': 3, 'industrial-assembly': 3, 'corpo-security': 3, 'riding-nomad': 3, 'secondhand-bombus': 3, 'japantown-jonin': 3, 'ruthless-lowlife': 3, 'trust-no-one': 3, 'delamain-rideshare-ai': 1 };
const legends = ['v-corporate-exile', 'saburo-arasaka-stubborn-patriarch', 'yorinobu-arasaka-embracing-destruction'];
function start(seed = 's1') {
  const g = new Game({ seed, players: [{ name: 'A', legends, main: filler }, { name: 'B', legends, main: filler }] }, lib);
  g.act(g.ask.who, 0);           // winner of the roll goes first
  while (g.ask.type === 'yesno') g.act(g.ask.who, false);   // no mulligans
  while (g.ask.type === 'pick') g.act(g.ask.who, [0]);      // roll-in choice
  return g;
}
const put = (g, p, id, zone = 'field', extra = {}) => { const u = g.make(id, p); const o = g.objs[u]; o.zone = 'limbo'; g.move(o, zone, { ctrl: p }); Object.assign(o, { up: true, lag: false, spent: false }, extra); return o; };
const opt = (g, k, uid) => (g.refresh(), g.ask.options).findIndex(o => o.k === k && (!uid || o.uid === uid));

// setup rules
{ const g = start(); const P = g.P[g.first];
  t('first player: 2 Legends start spent and stay spent on turn 1', P.legends.slice(0, 2).every(u => g.objs[u].spent));
  t('both hands: 6 + 1 draw for turn player', g.P[g.first].hand.length === 7 && g.P[1 - g.first].hand.length === 6, `${g.P[g.first].hand.length}/${g.P[1 - g.first].hand.length}`);
  t('one Gig rolled in', P.gigs.length === 1 && P.fixer.length === 5);
  t('d20 not chosen first', P.gigs[0].d !== 20); }
// steal count 9.20.1
{ const g = start(); const p = g.turn; const a = put(g, p, 'animals-wrecker');
  t('power 10 steals 2', g.stealCount(a) === 2);
  const b = put(g, p, 'emergency-atlus'); t('power 4 steals 1', g.stealCount(b) === 1);
  const z = put(g, p, 'secondhand-bombus'); t('power 0 steals 0', g.stealCount(z) === 0); }
// lag + adrenaline
{ const g = start(); const p = g.turn, r = 1 - p;
  g.P[r].gigs.push(g.P[r].fixer.shift()); g.P[r].gigs[0].v = 3;
  const lag = put(g, p, 'psycho-squad', 'field', { lag: true });
  const adr = put(g, p, 'riding-nomad', 'field', { lag: true });
  t('lagging Unit cannot attack', !g.canAttackNow(lag));
  t('Adrenaline Unit can attack while lagging', g.canAttackNow(adr));
  const cs = put(g, p, 'corpo-security'); t("Corpo Security can't attack", !g.canAttackNow(cs));
  const rl = put(g, p, 'ruthless-lowlife'); t('Ruthless Lowlife cannot attack the Gig area', !g.attackTargets(rl).some(x => x.t === 'gigs')); }
// fights
{ const g = start(); const p = g.turn, r = 1 - p;
  const a = put(g, p, 'psycho-squad'), d = put(g, r, 'psycho-squad', 'field', { spent: true });
  g.ask = null; const it = g.doFight(a, d); let x; while (!(x = it.next()).done);
  t('equal power: both defeated', a.zone === 'trash' && d.zone === 'trash');
  const z = put(g, p, 'secondhand-bombus'), y = put(g, r, 'japantown-jonin');
  const it2 = g.doFight(z, y); while (!it2.next().done);
  t('power 0 vs power 0: nobody defeated', z.zone === 'field' && y.zone === 'field'); }
// call once per turn, costs 1
{ const g = start(); const p = g.turn;
  for (let k = 0; k < 3; k++) put(g, p, 'mantis-blades', 'eddies');
  t('Call offered', opt(g, 'call') >= 0);
  g.act(p, opt(g, 'call')); if (g.ask.type === 'pick') g.act(p, [0]);
  t('a Legend is face-up', g.legendsOf(p).filter(l => l.up).length === 1);
  t('Call not offered twice', opt(g, 'call') < 0);
  t('paid with an Eddie first', g.P[p].eddies.filter(u => g.objs[u].spent).length === 1); }
// blocker redirect + steal
{ const g = start('s2'); const p = g.turn, r = 1 - p;
  g.P[r].gigs.push(g.P[r].fixer.shift()); g.P[r].gigs[0].v = 2;
  const a = put(g, p, 'animals-wrecker'); const b = put(g, r, 'secondhand-bombus');
  g.act(p, opt(g, 'attack', a.uid));
  if (g.ask.type === 'pick') g.act(p, [g.ask.from.findIndex(x => typeof x === 'object' ? x.t === 'gigs' : false) >= 0 ? g.ask.from.findIndex(x => x.t === 'gigs') : 0]);
  t('defender gets the React Step', g.ask.who === r && g.ask.type === 'react');
  const bi = g.ask.options.findIndex(o => o.k === 'block');
  t('Blocker offered', bi >= 0);
  g.act(r, bi); g.act(r, g.ask.options.findIndex(o => o.k === 'done'));
  t('blocker fought (and lost) instead of the Gig steal', b.zone === 'trash' && g.P[r].gigs.length === 1); }
// Deadman Transmitter
{ const g = start(); const p = g.turn;
  const u = put(g, p, 'psycho-squad'); const dm = put(g, p, 'animals-wrecker', 'limbo'); dm.id = 'deadman-transmitter'; g.pull(dm); dm.zone = 'field'; dm.on = u.uid; u.gear.push(dm.uid);
  const it = g.defeat(u); while (!it.next().done);
  t('Deadman Transmitter is defeated instead', u.zone === 'field' && dm.zone === 'trash'); }
// overtime starts after two turns both beginning with empty fixers
{ const g = start(); t('no overtime at start', !g.overtime); }
console.log(JSON.stringify({ pass, fail }));
process.exit(fail ? 1 : 0);
