import{Game,ENGINE_V}from'./engine.js';import{SCRIPTS}from'./scripts.js';
//@@helpers
const wait=ms=>new Promise(r=>setTimeout(r,ms*(fast?.12:1)));let fast=0;
//@@snd
let W,H,Q,ch,cw,A={},cards=[],slots=[],shards=[],doors=[],dice=[],held=null,mx=.5,my=.5,dmg=0,E={},IM={},shake=0,parts=[],glitchN=0;
let DB,TX,DK,C,lib,g=null,ask=null,want=null,busy=1,fxN=0,over=0,deckMe='v2b',deckRv='kill',arrow=null;
const w=p=>p==0?'me':'rv',P=x=>x=='me'?0:1,zone=(z,x='me')=>cards.filter(c=>c.zone==z&&c.w==x),ent=u=>cards.find(c=>c.uid==u);
const COL={Red:'#ff2f2a',Blue:'#2f8bff',Green:'#22c76a',Yellow:'#f4e22e'},esc=s=>String(s??'').replace(/[&<>]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]));
const rich=t=>esc(t).replace(/\{([^}]+)\}/g,'<em>$1</em>').replace(/\n/g,'<br>');
const hsh=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
/* stand-in picture for a card: portraits for Units and Legends, parts for Gear, table crops for Programs */
const FACE={'adam-smasher-ender-of-legends':'c3','yorinobu-arasaka-embracing-destruction':'a4','yorinobu-arasaka-steel-dragon':'a4'};
let FI={};function pic(c,x){const h=hsh(c.id);if(c.t=='Gear')return'g'+(1+h%4);if(c.t=='Program')return'p'+(1+h%5);return FACE[c.id]?.[0]==(x=='me'?'a':'c')?FACE[c.id]:(x=='me'?'a':'c')+(1+(FI[c.id]??h)%4)}
const bgp=(c,x)=>{const h=hsh(c.id+'z');return`background-image:url(${pic(c,x)}.webp);${h%2&&(c.t=='Unit'||c.t=='Legend')?'transform:scaleX(-1);':''}`};
//@@lay
//@@board
function build(){lay();st.innerHTML='';E={};E.bg=document.createElement('canvas');E.bg.style.zIndex=0;st.append(E.bg);E.blk=mk('',2);E.blk.id='blk';
 E.cty=mk('',3);E.cty.id='cty';E.sc=mk('',60);E.sc.id='sc';score();E.rel=document.createElementNS('http://www.w3.org/2000/svg','svg');E.rel.id='rel';E.rel.style.zIndex=5;st.append(E.rel);relic();
 E.fx=document.createElement('canvas');E.fx.style.zIndex=640;st.append(E.fx);board();
 for(const x of['me','rv']){const t=E[x]={b:mk('twb',8),h:mk('tw',30),l:mk('lab'+(x=='rv'?' c':''),31),n:0,hv:0};const p=x=='me'?'a':'c',s=A[x].tw.s;t.h.style.borderWidth=`${120*s}px ${30*s}px ${120*s}px ${112*s}px`;t.h.style.borderImage=`url(${p}-house.webp) 120 30 120 112 stretch`;
  t.i=mk('inf'+(x=='rv'?' c':''),32);t.i.onclick=()=>pile(P(x));const[ix,iy]=A[x].inf;t.i.style.transform=`translate(${ix}px,${iy}px)`}
 E.end=document.createElement('button');E.end.className='end';E.end.style.zIndex=50;E.end.style.backgroundImage='url(a-plate.webp)';E.end.onclick=endTurn;st.append(E.end);{const[x,y,v]=A.end;T(E.end,x,y,v,v*.294);E.end.style.fontSize=v*.135+'px'}
 E.msg=mk('',900);E.msg.id='msg';E.msg.style.fontSize=(Q?14:cl(H*.024,13,19))+'px';E.msg.style.top=Q?'5px':'8px';
 E.menu=document.createElement('button');E.menu.id='re';E.menu.textContent='Menu';E.menu.onclick=menu;E.menu.style.cssText=Q?`left:auto;right:2px;top:${.733*H}px;padding:6px 12px!important`:'top:auto;left:auto;right:'+(.15*W)+'px;bottom:0';st.append(E.menu);
 for(const c of cards)st.append(c.sh,c.el);for(const s of slots)st.append(s.ho,s.fr,s.se);for(const s of shards)st.append(s.el);for(const d of doors)st.append(d.fr,d.ar,d.a,d.b,d.lb,d.hit);for(const o of dice)st.append(o.el,o.hit);
 sizes();for(const c of cards){const h=home(c);if(h){c.x=h.x;c.y=h.y;c.s=h.s;c.vx=c.vy=c.vs=0}}for(const s of slots){const h=shome(s);s.x=h.x;s.y=h.y;s.k=h.k}for(const o of dice){const h=dhome(o);o.x=h.x;o.y=h.y;o.dirty=1}labels();go()}
//@@sizes
//@@score
function scoreT(){if(!$('s1'))return;const c=p=>g?g.cred(p)??'–':'–',n=p=>g?g.P[p].gigs.length:0,m=g&&g.turn==0;$('s1').textContent=c(0);$('s2').textContent=c(1);$('s3').textContent=g?`${g.phase=='mulligan'||g.phase=='setup'?'Setup':(m?'Your turn':'Rival’s turn')+(g.overtime?' · Overtime':'')} · Gigs ${n(0)} / ${n(1)}`:'';$('s4').setAttribute('d',m?'M40 88H210':'');$('s4').setAttribute('stroke',m?'#ff2f2a':'#ff2ba0');E.cty.style.setProperty('--hc',!g||m?'#ff3a30':'#ff2ba0')}
//@@relic
/* ── cards ── */
function face(c,x){const s=c.pw!=null&&c.t!='Program'?`<div class="po">${c.t=='Gear'?'+':''}${c.pw}</div>`:'';return`<div class="bd sh8"><div class="ar sh8"><u style="${bgp(c,x)}"></u></div><div class="ft"><b>${esc(c.n)}</b><span>${esc(c.s||c.t)}</span></div><i class="cl" style="background:${COL[c.c]||'#888'}"></i>${c.cost!=null?`<div class="co">${c.cost}</div>`:''}${s}${c.eddie?'<div class="ed">€$</div>':''}<div class="dim"><span></span></div></div><div class="gr"></div>`}
function card(uid,zn){const o=g.objs[uid],x=w(o.ctrl),c0=C.get(o.id),el=mk('card '+(x=='rv'?'c':''),20),sh=mk('shw',19);el.innerHTML=face(c0,x);const c={uid,o,cd:c0,d:{n:c0.n},w:x,zone:zn,el,sh,x:null,y:null,vx:0,vy:0,s:1,vs:0,r:0,rx:0,ry:0,z:0,vz:0,hov:0};el.onpointerdown=e=>grab(e,c);el.onpointerenter=e=>{if(e.pointerType=='mouse')c.hov=1};el.onpointerleave=()=>c.hov=0;cards.push(c);sizes();el.style.opacity=0;return c}
//@@row
//@@shome
function home(c){if(c.zone=='unit'&&c.sl)return{x:c.sl.x,y:c.sl.y,s:c.sl.k,r:0,z:0};if(c.zone=='show')return{x:c.sx,y:c.sy,s:c.ss,r:0,z:70};
 if(c.zone=='hand'){const a=hand(),i=a.indexOf(c),n=a.length,h=A.hand,u=i-(n-1)/2,sp=Math.min(cw*h.k*.96,(h.w-cw)/Math.max(1,n-1)),hv=c.hov&&!held;return{x:h.x+u*sp,y:h.y+Math.abs(u)**1.6*ch*.007-(hv?ch*(Q?.25:.40):0)-(ask&&ask.type=='main'&&c.can?ch*.07:0),s:h.k*(hv?1.3:1),r:hv?0:u*Math.min(1.7,9/n),z:hv?40:0}}return null}
const hand=()=>zone('hand').sort((a,b)=>a.hi-b.hi);
//@@slot
//@@shut
function gone(c){c.el.remove();c.sh.remove();const i=cards.indexOf(c);i>=0&&cards.splice(i,1);if(held==c)held=null}
/* ── what may I do right now? ── */
const opt=(k,u)=>ask&&(ask.type=='main'||ask.type=='react')?ask.options.findIndex(o=>o.k==k&&(u==null||o.uid==u)):-1;
const opts=u=>ask&&(ask.type=='main'||ask.type=='react')?ask.options.map((o,i)=>({...o,i})).filter(o=>o.uid==u):[];
const pickI=u=>ask&&ask.type=='pick'?ask.from.indexOf(u):-1;
function grab(e,c){e.preventDefault();e.stopPropagation();if(held)return;snd('pick',.4);const p=pickI(c.uid);
 held=c;c.from=c.zone;c.tapOnly=c.w!='me'||p>=0||busy||!ask||ask.type!='main'||c.zone=='show';c.hx=c.x0=e.clientX;c.hy=c.y0=e.clientY;c.ox=e.clientX-c.x;c.oy=e.clientY-c.y;c.mv=0;if(!c.tapOnly){c.zone='held';c.el.classList.add('held');if(c.from=='hand')c.el.classList.remove('dk')}go()}
addEventListener('pointermove',e=>{mx=e.clientX/W;my=e.clientY/H;if(held){held.hx=e.clientX;held.hy=e.clientY;held.mv=Math.max(held.mv,Math.hypot(e.clientX-held.x0,e.clientY-held.y0));if(!held.tapOnly)hover(held)}});
const inTower=(x,y)=>{const t=A.me.tw,Tw=780*t.s;return x<t.x+Tw*1.32&&y>t.y-t.max-30&&y<t.y+30};
function near(c,l,k=1){let b=null,m=cw*k;for(const u of l){const d=Math.hypot(u.x-c.hx,(u.y-c.hy)*.7);if(d<m){m=d;b=u}}return b}
function aim(c){const x=c.hx,y=c.hy;if(c.from=='unit'){const u=near(c,zone('unit','rv'),.95);if(u)return{u};const[gx,gy]=A.rv.gig,n=g.P[1].gigs.length;if(Math.abs(y-gy)<ch*.42&&x>gx-cw&&x<gx+Math.max(1,n)*A.dr*2.6+cw)return{g:1};return{}}
 if(inTower(x,y)&&y<(Q?.8*H:H*.97))return{t:1};if(c.cd.t=='Gear'){const u=near(c,zone('unit'));if(u)return{e:u.uid};for(const d of doors)if(d.w=='me'&&d.up&&Math.abs(d.x-x)<cw*.5&&Math.abs(d.y-y)<ch*.5)return{e:d.uid};return y<.78*H?{e:null}:{}}
 if(y<(Q?.76*H:.80*H))return c.cd.t=='Unit'?{f:1}:{p:1};return{}}
function hover(c){const a=c.mv>6?aim(c):{};c.t=a;E.me.hv=a.t?1:0;if(a.f&&opt('play',c.uid)>=0){const m=slots.filter(s=>s.w=='me'&&!s.dead&&s!=c.pre),i=m.filter(s=>s.x<c.hx).length;if(!c.pre)c.pre=slot('me',i);else{const all=slots.filter(s=>s.w=='me'&&!s.dead);if(all.indexOf(c.pre)!=i){slots.splice(slots.indexOf(c.pre),1);const mm=slots.filter(s=>s.w=='me'&&!s.dead);mm[i]?slots.splice(slots.indexOf(mm[i]),0,c.pre):slots.push(c.pre)}}}else if(c.pre){shut(c.pre);c.pre=null}
 for(const u of zone('unit','rv'))u.tg=a.u==u;for(const u of zone('unit'))u.tg=!!a.e&&a.e==u.uid}
addEventListener('pointerup',()=>drop());addEventListener('pointercancel',()=>drop());
const back=c=>{c.zone=c.from;if(c.pre){shut(c.pre);c.pre=null}};
function drop(){const c=held;if(!c)return;if(!c.tapOnly)hover(c);const a=c.t||{};held=null;c.el.classList.remove('held');E.me.hv=0;cards.forEach(u=>u.tg=0);c.t=null;
 if(c.tapOnly||c.mv<8){if(!c.tapOnly)back(c);if(c.mv<14){const p=pickI(c.uid);p>=0?choose(p):sheet(c.uid)}go();return}
 if(c.from=='unit'){c.zone='unit';if(!a.u&&!a.g)return go();const i=opt('attack',c.uid);if(i<0)return say(whyNot(c.o)),go();const ts=g.attackTargets(c.o),ok=ts.some(t=>a.g?t.t=='gigs':t.uid==a.u?.uid);if(!ok)return say(a.g?'You can’t steal from there right now.':'You can only attack a spent Unit.'),go();want={k:'target',uid:a.u?.uid,g:a.g};return answer(i)}
 if(a.t){const i=opt('sell',c.uid);if(i<0){back(c);say(!c.cd.eddie?'This card can’t be sold (no €$ mark).':'You already sold a card this turn.');return go()}c.fly='sell';c.zone='wait';return answer(i)}
 const i=opt('play',c.uid);if(a.f||a.p||a.e!==undefined){if(i<0){back(c);say(noPlay(c));return go()}
  if(a.f){c.zone='unit';c.sl=c.pre;c.pre=null;c.sl.c=c;c.land=1;c.z=60;c.vz=-300}else c.zone='wait';if(c.cd.t=='Gear')want={k:'equip',uid:a.e};return answer(i)}
 back(c);go()}
const noPlay=c=>{const n=g.playCost(0,c.o),h=g.payers(0).length;return n>h?`Costs ${n} €$, you have ${h}.`:c.cd.t=='Gear'?'You need a Unit or a called Legend for this Gear.':'You can’t play this right now.'};
function whyNot(o){if(o.spent)return'This Unit is spent.';if(o.lag)return'It just arrived. It can attack next turn.';if(!g.attackTargets(o).length)return'Nothing to attack: rival Units must be spent, or the rival needs a Gig.';return'It can’t attack right now.'}
/* ── selling: a shard in the tower ── */
function shard(uid,x,now){const el=mk('shard',12),c=C.get(g.objs[uid].id),s={uid,w:x,el,o:now?.5:-2.1,vo:0,to:.5,flat:0,y:null};el.style.backgroundImage=`url(${x=='me'?'a':'c'}-shard.webp)`;el.innerHTML='<span>€$1</span><i></i>';if(x=='rv')el.firstChild.style.transform='scaleX(-1)';shards.push(s);el.onpointerdown=e=>{e.preventDefault();e.stopPropagation();if(x=='me')say(s.flat?'Spent. It pops back out at the start of your turn.':'Ready. It clicks flat by itself when you pay.')};sizes();if(!now){snd('slide');setTimeout(()=>snd('lock',.7),210)}return s}
function flat(s,f){if(!!s.flat==!!f)return 0;s.flat=f?1:0;if(f){s.to=0;s.vo=-9;snd('push',.8)}else{s.to=.5;s.vo=6;snd('pop',.8)}s.el.classList.toggle('flat',!!f);return 1}
//@@die
/* ── Legends ── */
function door(uid,i){const o=g.objs[uid],x=w(o.owner),p=x=='me'?'a':'c',c=C.get(o.id),d={uid,o,cd:c,w:x,i,o_:0,k:0,fr:mk('fr',6),ar:mk('fr sh8 leg',7),a:mk('door',9),b:mk('door',9),lb:mk('dl',10),hit:mk('hit',11)};d.fr.style.backgroundImage=`url(${p}-dock.webp)`;d.ar.innerHTML=`<u style="${bgp(c,x)}"></u>`;d.a.style.backgroundImage=d.b.style.backgroundImage=`url(${p}-door.webp)`;d.hit.onclick=()=>{const pi=pickI(uid);if(pi>=0)return choose(pi);if(x=='me'&&!d.up){const i=opt('call');if(i>=0){want={k:'legend',uid};return answer(i)}return sheet(o.known?uid:null,o.known?'':callWhy())}if(d.up||o.known&&x=='me')sheet(uid)};doors.push(d)}
const callWhy=()=>busy||!ask||ask.type!='main'?say('Wait a moment.'):say(g.P[0].called===g.turnN?'You already called a Legend this turn.':'Calling a Legend costs 1 €$.');
function dpos(d){const k=d.k,[xs,y]=A[d.w].leg;d.x=xs[d.i];d.y=y;for(const[e,s]of[[d.a,-1],[d.b,1]]){e.style.clipPath=s<0?`inset(0 50% 0 ${k*50}%)`:`inset(0 ${k*50}% 0 50%)`;e.style.transform=`translate(${xs[d.i]-d.lw/2+s*k*d.lw*.5}px,${y-d.lh/2}px)`;e.style.visibility=k>.99?'hidden':''}}
function openD(d,to){if(d.up==to&&d.k==(to?1:0))return;d.up=to;snd('vault');tween(d.k,to?1:0,420,v=>{d.k=v;dpos(d)},()=>{if(to){spark(d.x,d.y,'#ff2f2a',22);d.ar.animate([{filter:'brightness(4)'},{filter:'none'}],350)}})}
//@@tween
//@@spark
//@@say
//@@dicecore
function die_(e,x,zn){const el=document.createElement('canvas'),hit=mk('hit',29);el.className='abs';el.style.zIndex=28;st.append(el);const o={uid:e.uid,e,el,hit,g:el.getContext('2d'),d:e.d,w:x,own:w(e.owner),v:e.v,zone:zn,k:[4,6,8,10,12,20].indexOf(e.d),x:0,y:0,z:0,s:1,dirty:1};hit.onpointerdown=ev=>{ev.stopPropagation();const p=pickI(o.uid);if(p>=0)return choose(p);if(o.zone=='gig')say(`${o.w=='me'?'Your':'Rival'} d${o.d}: ${o.v}`);else if(o.w=='me')say('Dice roll in at the start of your turn.')};dice.push(o)}
const gig=x=>g?g.P[P(x)].gigs.map(d=>dice.find(o=>o.uid==d.uid)).filter(o=>o&&o.zone=='gig'&&o.w==x).concat(dice.filter(o=>o.zone=='gig'&&o.w==x&&!g.P[P(x)].gigs.some(d=>d.uid==o.uid))):[];
//@@dhome
function roll(o,v){o.v=v;const m=o.w=='me';o.roll={t:0,T:.72,fx:o.x,fy:o.y,tx:Q?rnd(.45,.75)*W:rnd(.42,.60)*W,ty:m?(Q?.50*H:.60*H):(Q?.27*H:.36*H),k:0,turn:rnd(9,13)};o.roll.ax=nor([-(o.roll.ty-o.y)-1,o.roll.tx-o.x,50]);snd('slide');go()}
//@@dstep
//@@ddraw
/* ── bring the picture in line with the engine ── */
function sync(){if(!g)return;const M=g.P[0],R=g.P[1];
 M.hand.forEach((u,i)=>{let c=ent(u);if(c&&c.zone=='unit'){const s=c.sl;c.sl=null;shut(s);c.el.classList.remove('dk')}if(!c){c=card(u,'hand');c.x=W+60;c.y=H*.85;snd('slide',.4)}c.zone=held==c?c.zone:'hand';c.land=0;c.hi=i;c.el.classList.remove('dk','sp')});
 for(const p of[0,1])for(const u of g.P[p].field){let c=ent(u);if(c&&c.w!=w(p)){shut(c.sl);gone(c);c=null}if(!c||c.zone!='unit'&&c!=held){const wasDoor=doors.find(d=>d.uid==u);c??=card(u,'unit');const s=slot(w(p),99);c.sl=s;s.c=c;c.zone='unit';if(c.x==null){c.x=wasDoor?wasDoor.x:s.x;c.y=wasDoor?wasDoor.y:p?-ch:H+ch}c.land=1;c.z=60}}
 for(const c of[...cards]){const o=c.o,p=P(c.w);if(c.zone=='show'||c.zone=='fly')continue;const okH=o.zone=='hand'&&p==0&&o.ctrl==0,okF=o.zone=='field'&&o.ctrl==p&&!o.on;if(!okH&&!okF){if(c.zone=='unit'){const s=c.sl;shut(s)}gone(c)}}
 for(const c of zone('unit').concat(zone('unit','rv')))stats(c);
 let n=0;for(const p of[0,1]){const E_=g.P[p].eddies;for(const s of[...shards])if(s.w==w(p)&&!E_.includes(s.uid)){s.el.remove();shards.splice(shards.indexOf(s),1)}for(const u of E_){const s=shards.find(s=>s.uid==u)||shard(u,w(p));const o=g.objs[u];if(!!s.flat!=!!o.spent){const k=n++;setTimeout(()=>{flat(s,g.objs[s.uid]?.spent);labels()},k*85)}}}
 for(const d of doors){const o=d.o,there=o.zone=='legends';if(there&&d.up!=o.up&&o.up)openD(d,true);d.fr.style.opacity=there?1:.35;d.ar.style.opacity=there?1:0;if(!there){d.k=1;d.up=false;dpos(d)}d.ar.classList.toggle('sp',!!o.spent);const pk=!o.up&&o.known&&d.w=='me';d.lb.innerHTML=(there?(o.spent?'<b>Spent</b>':'')+(pk?`<b>${esc(d.cd.n)}</b>`:'')+(o.gear.length?`<b>+${o.gear.length} Gear</b>`:''):'');d.a.style.filter=d.b.style.filter=there&&o.spent&&!o.up?'brightness(.45)':''}
 for(const p of[0,1])for(const z of['fixer','gigs'])for(const e of g.P[p][z]){let o=dice.find(o=>o.uid==e.uid);if(!o){die_(e,w(p),z=='gigs'?'gig':'fix');o=dice[dice.length-1];const h=dhome(o);o.x=h.x;o.y=h.y}const zn=z=='gigs'?'gig':'fix';if(o.roll||o.wait>0)continue;if(o.w!=w(p)||o.zone!=zn){o.w=w(p);o.zone=zn;o.roll={t:0,T:.4,fx:o.x,fy:o.y,hop:1}}if(o.v!=e.v&&zn=='gig'){o.v=e.v;o.dirty=1}}
 labels();go()}
function stats(c){const o=c.o,pw=g.power(o),b=g.basePower(o),e=c.el.querySelector('.po');if(e&&e.textContent!=pw){e.textContent=pw;e.animate([{filter:'brightness(3)'},{filter:'none'}],350)}e?.classList.toggle('up',pw>b);e?.classList.toggle('dn',pw<b);c.el.classList.toggle('sp',!!o.spent);c.el.querySelector('.dim span').textContent=o.spent?'SPENT':'';c.el.classList.toggle('lag',!!o.lag&&!o.spent);const gr=o.gear.map(u=>{const q=C.get(g.objs[u].id);return`<b style="border-color:${COL[q.c]}">${esc(q.n)}</b>`}).join('');const G=c.el.querySelector('.gr');if(G.innerHTML!=gr)G.innerHTML=gr}
function labels(){if(!E.me)return;scoreT();if(!g)return;const mine=ask&&ask.type=='main'&&!busy;const ed=p=>{const a=g.P[p].eddies;return a.length?`€$ ${a.filter(u=>!g.objs[u].spent).length} of ${a.length}`:''};E.me.l.textContent=ed(0)||'Sell here';E.rv.l.textContent=ed(1);for(const p of[0,1]){const q=g.P[p];E[w(p)].i.innerHTML=(p?`<b>${esc(q.name)}</b> Hand ${q.hand.length} · `:'')+`Deck ${q.deck.length} · Trash ${q.trash.length}`}
 for(const c of cards){c.can=mine&&c.zone=='hand'&&opts(c.uid).some(o=>o.k=='play');c.att=mine&&c.w=='me'&&c.zone=='unit'&&opts(c.uid).some(o=>o.k=='attack');c.pk=pickI(c.uid)>=0;c.sel=ask?.sel?.has(pickI(c.uid));const s=c.el.classList;s.toggle('can',!!c.can);s.toggle('no',!!mine&&c.zone=='hand'&&!c.can);s.toggle('sl',!!mine&&c.zone=='hand'&&opts(c.uid).some(o=>o.k=='sell'));s.toggle('att',!!c.att);s.toggle('pk',!!c.pk);s.toggle('sel',!!c.sel)}
 for(const d of doors){const pk=pickI(d.uid)>=0,a=mine&&d.w=='me'&&(d.up?opts(d.uid).length:opt('call')>=0&&d.o.zone=='legends');d.hit.className='hit'+(pk||a?' on':'')+(pk?' pk':'')}
 for(const o of dice)o.hit.className='hit die'+(pickI(o.uid)>=0?' pk':'');
 const e=ask&&!busy?opt('end'):-1,m=mine;E.end.disabled=e<0;E.end.textContent=m?(e<0?'ATTACK':'END TURN'):g.turn==0?'WAIT':'RIVAL';const left=m&&ask.options.some(o=>!['end','sell'].includes(o.k));E.end.classList.toggle('go',m&&e>=0&&!left)}
/* ── play back what the engine did, one thing at a time ── */
async function show(u,ms=950,txt){const o=g.objs[u];let c=ent(u);if(c&&c.zone=='unit')return;const was=c;if(!c){c=card(u,'show');c.x=W/2;c.y=o.ctrl?-ch:H+ch}c.zone='show';c.sx=W/2;c.sy=Q?H*.40:H*.46;c.ss=Q?1.7:1.75;c.el.classList.remove('dk','sp','no');if(txt)say(txt);snd('card');go();await wait(ms);return c}
const nm=u=>{const o=g.objs[u];return o?C.get(o.id).n:''};
async function playFx(){while(g&&fxN<g.fxs.length){const f=g.fxs[fxN++],x=f.p!=null?w(f.p):'';const me=f.p==0;
 if(f.k=='turn'){arrow=null;glitchN=10;scoreT();snd('end',.6);say(me?'Your turn':'Rival’s turn');for(const u of[...g.P[f.p].eddies])0;await wait(450)}
 else if(f.k=='draw'){if(me&&g.objs[f.uid].zone=='hand'&&!ent(f.uid)){const c=card(f.uid,'hand');c.hi=99+fxN;c.x=W+60;c.y=H*.85;snd('slide',.4);go();await wait(120)}}
 else if(f.k=='roll'){const o=dice.find(o=>o.uid==f.die);if(o){o.w=x;roll(o,f.v);say(`${me?'You rolled':'Rival rolled'} ${f.v} on the d${f.d}.`+(f.v==f.d?' Maximum!':''));await wait(1350)}}
 else if(f.k=='sell'){const c=ent(f.uid);if(!me)say('Rival sells '+nm(f.uid)+'.');if(!me)await gone2(await show(f.uid,650));else if(c)gone(c);if(!shards.some(s=>s.uid==f.uid)&&g.objs[f.uid].zone=='eddies')shard(f.uid,x);labels();await wait(me?380:420)}
 else if(f.k=='play'){const o=g.objs[f.uid],c=C.get(o.id);let e=ent(f.uid);if(f.t=='Unit'||c.t=='Unit'||c.t=='Legend'){if(!e||e.zone!='unit'){const d=doors.find(d=>d.uid==f.uid);if(o.zone=='field'||1){if(e&&e.zone!='unit'){gone(e);e=null}e=card(f.uid,'unit');const s=slot(x,99);e.sl=s;s.c=e;e.x=d?d.x:s.x;e.y=d?d.y:me?H+ch:-ch;e.land=1;e.z=60;if(d){d.k=1;d.up=false;d.ar.style.opacity=0;dpos(d)}}}say((me?'You play ':'Rival plays ')+c.n+(f.solo?', going solo!':'.'));await wait(me?450:900)}
  else if(c.t=='Gear'){const t=f.to&&(ent(f.to)||doors.find(d=>d.uid==f.to));e=me?e||card(f.uid,'wait'):await show(f.uid,750);if(e&&t){if(e.x==null){e.x=W/2;e.y=H}await fly(e,t);if(t.el){snd('lock');spark(t.x,t.y,'#fff',16);t.sl&&t.sl.fr.animate([{filter:'brightness(3)'},{filter:'none'}],400);stats(t)}say(`${c.n} on ${nm(f.to)}.`)}else e&&gone(e);await wait(350)}
  else{e=await show(f.uid,me?620:1150,(me?'You play ':'Rival plays ')+c.n+'.');glitchN=16;snd('glitch',.5);E.blk.animate([{opacity:0},{opacity:.62,offset:.06},{opacity:.62,offset:.4},{opacity:0}],{duration:2600});if(e)await gone2(e)}}
 else if(f.k=='reveal'){say(`${me?'You':'Rival'} ${f.verb||'reveals'}: ${f.uids.map(nm).join(', ')}`.replace('You reveals','You reveal'));const l=f.uids.slice(0,5).map((u,i)=>{const o=g.objs[u];const c=card(u,'show');c.x=W/2;c.y=f.p?-ch:H+ch;const n=Math.min(5,f.uids.length),sp=Math.min(cw*1.5,(W*.9)/n);c.sx=W/2+(i-(n-1)/2)*sp;c.sy=H*.45;c.ss=Math.min(1.35,sp/cw*.95);return c});go();await wait(900+l.length*350);for(const c of l)gone(c)}
 else if(f.k=='call'){const d=doors.find(d=>d.uid==f.uid);say((me?'':'Rival calls ')+nm(f.uid)+(me?' answers the call.':'.'));if(d)openD(d,true);await wait(800)}
 else if(f.k=='attack'){const a=ent(f.uid),t=f.target&&ent(f.target);arrow={a,t,g:f.gigs!=null?w(f.gigs):null};say(`${nm(f.uid)} attacks ${f.target?nm(f.target):me?'the rival’s Gigs':'your Gigs'}.`);snd('open',.6);if(a)stats(a);await wait(me?350:800)}
 else if(f.k=='block'){const b=ent(f.uid);if(arrow){arrow.t=b;arrow.g=null}if(b)b.sl&&b.sl.fr.animate([{filter:'brightness(4)'},{filter:'none'}],420);snd('lock');say(nm(f.uid)+' blocks!');await wait(700)}
 else if(f.k=='fight'){const a=ent(f.a),d=ent(f.d);arrow=null;if(a&&d){await new Promise(r=>{a.slam={x:d.x,y:d.y+(a.w=='me'?1:-1)*ch*.35,t:0,cb:()=>{snd('hit');shake=1;spark((a.x+d.x)/2,(a.y+d.y)/2,a.w=='me'?'#ff2f2a':'#f4ee2e',34);r()}};go();setTimeout(r,900)});say(`${f.pa} against ${f.pd}: ${f.aWins?nm(f.a)+' wins':f.dWins?nm(f.d)+' wins':'both lose'}.`);await wait(420)}}
 else if(f.k=='steal'){const a=ent(f.uid),o=dice.find(o=>o.uid==f.die),was=arrow;arrow=null;if(a&&o&&was)await new Promise(r=>{a.slam={x:o.x,y:o.y,t:0,cb:()=>{snd('hit',.7);shake=.6;spark(o.x,o.y,'#fff',20);r()}};go();setTimeout(r,900)});if(o){o.w=x;o.roll={t:0,T:.42,fx:o.x,fy:o.y,hop:1};snd('slide')}if(!me){dmg=1;snd('glitch')}say(me?`You stole a d${f.d} (${f.v}).`:`Rival stole your d${f.d} (${f.v}).`);scoreT();await wait(650)}
 else if(f.k=='defeat'){const c=ent(f.uid);if(c){say(c.cd.n+' is defeated.');die(c);await wait(520)}else{snd('glitch',.4);await wait(200)}}
 else if(f.k=='gig'){const o=dice.find(o=>o.uid==f.die);if(o){o.v=f.v;o.roll={t:0,T:.34,fx:o.x,fy:o.y,hop:1,low:1,turn:6.283,ax:[.4,1,.2]};snd('thud',.5);say(`d${f.d}: ${f.from} → ${f.v}`);await wait(520)}}
 else if(f.k=='discard'){if(!me)say('Rival discards '+nm(f.uid)+'.');await wait(200)}
 else if(f.k=='ability'){const c=ent(f.uid),d=doors.find(d=>d.uid==f.uid);(c?.sl?.fr||d?.fr)?.animate([{filter:'brightness(3)'},{filter:'none'}],500);if(!me)say(`Rival uses ${nm(f.uid)}.`);await wait(me?150:600)}
 else if(f.k=='trigger'){const c=ent(f.uid);c?.sl?.fr.animate([{filter:'brightness(2.2)'},{filter:'none'}],420)}
 labels()}}
async function gone2(c){if(!c)return;c.fx={x:c.x,y:c.y-20};c.ft=0;c.zone='fly';await new Promise(r=>{c.done=()=>{gone(c);r()};go();setTimeout(r,700)})}
async function fly(c,t){c.fx=t;c.ft=0;c.zone='fly';await new Promise(r=>{c.done=()=>{gone(c);r()};go();setTimeout(r,700)})}
/* ── the game loop: engine asks, someone answers ── */
let run=0;async function pump(){const id=run;busy=1;ask=null;panel();labels();try{for(;;){await playFx();if(id!=run)return;sync();if(g.winner!=null){finish();return}const a=g.ask;if(!a)return;if(a.type=='main')arrow=null;if(a.who==1){await wait(a.type=='main'?420:a.type=='react'?350:220);if(id!=run)return;const s=bot(a),err=g.act(1,s);if(err)throw new Error('Rival move refused: '+err);continue}
  const q=auto(a);if(q!=null){const err=g.act(0,q);if(err)throw new Error(err);continue}ask=a;a.sel=new Set;busy=0;panel();labels();go();return}}catch(e){console.error(e);window.__err=(window.__err||[]).concat(e.stack);say('Something went wrong here: '+e.message)}}
function answer(v){if(!ask||busy)return;const e=g.act(0,v);if(e){say(e);return}sheetOff();pump()}
function auto(a){const t=want;if(a.type!='pick'){if(a.type!='main')want=null;if(a.type=='react'&&a.options.length==1)return 0;return null}
 if(!t)return null;if(t.k=='target'&&a.kind=='target'){want=null;const i=a.from.findIndex(x=>t.g?typeof x=='object'&&x.t=='gigs':x==t.uid);return i<0?null:[i]}
 if(t.k=='equip'&&/^Equip/.test(a.prompt)){want=null;const i=a.from.indexOf(t.uid);return i<0?null:[i]}if(t.k=='legend'&&a.kind=='legend'&&a.hidden){want=null;const i=a.from.indexOf(t.uid);return i<0?null:[i]}return null}
function choose(i){const a=ask;if(!a||a.type!='pick'||busy)return;snd('pick');if(a.max==1&&a.min==1)return answer([i]);a.sel.has(i)?a.sel.delete(i):a.sel.size<a.max?a.sel.add(i):a.max==1?(a.sel.clear(),a.sel.add(i)):say(`Pick at most ${a.max}.`);panel();labels()}
function endTurn(){const i=opt('end');if(i<0||busy)return;want=null;E.end.animate([{filter:'brightness(2.6)',scale:.95},{filter:'none',scale:1}],260);snd('end');answer(i)}
/* ── question panel ── */
const isDie=x=>typeof x=='string'&&/^d\d-/.test(x);
function mini(u,hid){const o=g.objs[u],c=C.get(o.id),h=hid&&!o.up&&!o.known;return h?`<span class="mi hid" style="background-image:url(${o.owner?'c':'a'}-door.webp)"></span>`:`<span class="mi"><u style="${bgp(c,w(o.ctrl))}"></u><i style="background:${COL[c.c]}"></i><b>${esc(c.n)}</b>${c.pw!=null?`<em>${o.zone=='field'?g.power(o):c.pw}</em>`:''}</span>`}
function panel(){let e=$('ask');if(e)e.remove();const a=ask;if(!a||a.type=='main')return;e=document.createElement('div');e.id='ask';if(g.phase=='mulligan'||g.phase=='setup')e.style.bottom=(Q?H-(A.hand.y-ch*.62):ch*.9)+'px';document.body.append(e);const B=(t,i,c='')=>`<button data-i="${i}" class="${c}">${esc(t)}</button>`;let h='';
 if(a.type=='yesno')h=`<p>${esc(a.prompt)}</p><div class="rw">${B('Yes','y','p')}${B('No','n')}</div>`;
 if(a.type=='option')h=`<p>${esc(a.prompt)}</p><div class="rw wr">${a.options.map((o,i)=>B(typeof o=='string'?o:o.label||o.k,i,i?'':'p')).join('')}</div>`;
 if(a.type=='number'){const n=[];for(let i=a.min;i<=a.max;i++)n.push(B(i,i,i==a.max?'p':''));h=`<p>${esc(a.prompt)}</p><div class="rw wr">${n.join('')}</div>`}
 if(a.type=='react'){const L=a.options.map((o,i)=>o.k=='done'?'':B(o.k=='block'?'Block with '+nm(o.uid):o.k=='call'?'Call a Legend (1 €$)':o.k=='play'?'Play '+nm(o.uid):'Use '+nm(o.uid),i)).join('');const A_=g.attack;h=`<p>${esc(nm(A_?.attacker))} (${A_?g.power(g.objs[A_.attacker]):''}) attacks ${A_?.target?esc(nm(A_.target)):'your Gigs'}. React?</p><div class="rw wr">${L}${B('Let it happen',a.options.length-1,'p')}</div>`}
 if(a.type=='pick'){const die=a.from.every(isDie);const multi=!(a.max==1&&a.min==1);h=`<p>${esc(a.prompt)}${a.kind=='die'?' <small>Tap a die on the table or here.</small>':multi?` <small>${a.sel.size} of ${a.max}</small>`:''}</p><div class="rw ch">${a.from.map((x,i)=>`<button data-c="${i}" class="c ${a.sel.has(i)?'on':''}">${isDie(x)||typeof x!='string'||!g.objs[x]?`<span class="di">${esc(a.labels?.[i]??x)}</span>`:mini(x,a.hidden)}</button>`).join('')}</div>${multi?`<div class="rw">${B(a.sel.size?'Confirm':a.min?`Pick ${a.min}`:'None','ok',a.sel.size>=a.min?'p':'off')}</div>`:''}`}
 e.innerHTML=h;e.onclick=ev=>{const b=ev.target.closest('button');if(!b||busy)return;if(b.dataset.c!=null)return choose(+b.dataset.c);const i=b.dataset.i;snd('push',.5);if(i=='y'||i=='n')return answer(i=='y');if(i=='ok'){if(a.sel.size<a.min)return say(`Pick ${a.min}.`);return answer([...a.sel])}answer(+i)}}
/* ── big card with its text and what you can do ── */
function sheetOff(){$('sheet')?.remove()}
function sheet(u,note){sheetOff();if(!u)return;const o=g.objs[u],c=C.get(o.id),x=w(o.ctrl),L=busy?[]:opts(u);const e=document.createElement('div');e.id='sheet';const names={play:'Play',sell:'Sell',solo:'Go Solo',legend:'Play to the field',attack:'Attack'};
 const b=L.map(k=>{if(ask.type=='react'&&k.k!='act'&&k.k!='block'&&k.k!='play')return'';const act=k.k=='act'?g.actsOf(o)[k.ai]:null,cost=k.k=='play'?g.playCost(0,o):k.k=='solo'?g.playCost(0,o,'solo'):k.k=='legend'?g.playCost(0,o,'legend'):null;return`<button data-i="${k.i}">${act?esc(act.label||'Use ability'):k.k=='block'?'Block':names[k.k]}${cost!=null?` · ${cost} €$`:''}</button>`}).join('');
 e.innerHTML=`<div class="in ${x=='rv'?'c':''}"><div class="big"><div class="card ${x=='rv'?'c':''}" style="position:relative;width:100%;height:100%;--cw:${W<560?W*.34:Math.min(W*.44,H*.40*.716)}px">${face(c,x)}</div></div><div class="tx"><h3>${esc(c.n)}</h3><p class="su">${esc(c.s||'')}</p><p class="ty">${esc([c.c,c.t,(c.tags||[]).join(', ')].filter(Boolean).join(' · '))}</p><p class="ru">${rich(TX[c.id]||'No rules text.')}</p>${o.gear.length?`<p class="ty">Gear: ${o.gear.map(k=>esc(nm(k))).join(', ')}</p>`:''}${o.zone=='field'?`<p class="ty">Power now ${g.power(o)}${o.spent?' · Spent':''}${o.lag?' · Arrived this turn':''}</p>`:''}<div class="rw wr">${b}<button class="x">Close</button></div></div></div>`;document.body.append(e);
 e.onclick=v=>{const t=v.target.closest('button');if(t&&t.dataset.i!=null){snd('push',.5);const k=ask.options[+t.dataset.i];const c=ent(u);if(c&&k.k=='play'&&c.zone=='hand'&&c.cd.t!='Unit')c.zone='wait';return answer(+t.dataset.i)}if(t||v.target==e)sheetOff()}}
function pile(p){if(!g)return;const l=g.P[p].trash;if(!l.length)return say((p?'The rival’s':'Your')+' trash is empty.');sheetOff();const e=document.createElement('div');e.id='sheet';e.innerHTML=`<div class="in pl"><h3>${p?'Rival’s trash':'Your trash'}</h3><div class="rw wr">${[...l].reverse().map(u=>`<button class="c" data-u="${u}">${mini(u)}</button>`).join('')}</div><div class="rw"><button class="x">Close</button></div></div>`;document.body.append(e);e.onclick=v=>{const t=v.target.closest('button');if(t?.dataset.u)return sheet(t.dataset.u);if(t||v.target==e)sheetOff()}}
/* ── start, end, menu ── */
function menu(first){sheetOff();$('ask')?.remove();const e=document.createElement('div');e.id='sheet';const D=(k,cur,n)=>Object.entries(DK).map(([i,d])=>`<button data-d="${n}${i}" class="${cur==i?'on':''}">${esc(d.name)}</button>`).join('');const dr=()=>{e.innerHTML=`<div class="in mn"><h2>Corpo vs Street</h2><p class="ty">Prototype with the real rules and your real decks. The pictures are stand-ins.</p><p>Your deck</p><div class="rw wr">${D('m',deckMe,'m')}</div><p>Rival’s deck</p><div class="rw wr">${D('r',deckRv,'r')}</div><div class="rw">${`<button data-s="1" class="p">${g?'New game':'Start'}</button>`}${g?'<button class="x">Back to the game</button>':''}</div>${g?`<p class="ty">What happened</p><div class="lg">${g.logs.slice(-40).reverse().map(l=>`<div>${esc(clean(l.t))}</div>`).join('')}</div>`:''}</div>`};dr();document.body.append(e);
 e.onclick=v=>{const t=v.target.closest('button');if(!t){if(v.target==e&&g){sheetOff();panel()}return}if(t.dataset.d){t.dataset.d[0]=='m'?deckMe=t.dataset.d.slice(1):deckRv=t.dataset.d.slice(1);snd('pick');dr();return}if(t.dataset.s){sheetOff();start();return}sheetOff();panel()}}
const clean=t=>t.replace(/^[^\p{L}\p{N}“"(—…]+/u,'');
function finish(){busy=1;ask=null;panel();labels();const win=g.winner===0,t=g.winner=='tie';snd(win?'vault':'down');glitchN=20;shake=1;const e=document.createElement('div');e.id='sheet';e.innerHTML=`<div class="in mn ${win?'':'c'}"><h2>${t?'Tie':win?'Victory':'Defeat'}</h2><p>${esc(g.reason)}</p><p class="ty">Gigs ${g.P[0].gigs.length} / ${g.P[1].gigs.length}</p><div class="rw"><button class="p" data-s="1">Play again</button><button data-m="1">Change decks</button></div></div>`;document.body.append(e);e.onclick=v=>{const b=v.target.closest('button');if(!b)return;sheetOff();b.dataset.s?start():menu()}}
function start(seed){run++;sheetOff();$('ask')?.remove();cards=[];slots=[];shards=[];doors=[];dice=[];held=null;want=null;ask=null;busy=1;fxN=0;arrow=null;acted=0;FI={};for(const d of[DK[deckRv],DK[deckMe]])[...d.legends,...Object.keys(d.main).filter(i=>C.get(i).t=='Unit')].forEach((id,i)=>FI[id]=i);g=new Game({seed:seed||String(Math.random()),v:ENGINE_V,players:[{...DK[deckMe],name:'You'},{...DK[deckRv],name:'Rival'}]},lib);for(const p of[0,1])g.P[p].legends.forEach((u,i)=>door(u,i));build();pump()}
/* ── a simple rival ── */
let acted=0,actT=-1;function bot(a){const R=1,M=0,me=u=>g.objs[u],own=u=>me(u)?.ctrl==R,pw=u=>g.power(me(u)),r=Math.random();if(actT!=g.turnN){actT=g.turnN;acted=0}
 if(a.type=='yesno'){if(/Mulligan/.test(a.prompt))return g.P[R].hand.filter(u=>{const c=C.get(me(u).id);return c.t=='Unit'&&c.cost<=4}).length<1;return r<.8}if(a.type=='number')return a.max;if(a.type=='option')return/first or second/.test(a.prompt)?0:Math.floor(r*a.options.length);
 if(a.type=='react'){const A_=g.attack,at=A_&&pw(A_.attacker);let b=-1,s=0;a.options.forEach((o,i)=>{let v=0;if(o.k=='block')v=pw(o.uid)>=at?9:A_.gigs!=null&&g.P[R].gigs.length>2&&r<.5?4:0;if(o.k=='play'&&r<.45)v=5;if(o.k=='act'&&r<.4)v=3;if(v>s){s=v;b=i}});return b<0||acted++>30?a.options.length-1:b}
 if(a.type=='main'){let b=-1,s=-1;const ed=g.P[R].eddies.length;a.options.forEach((o,i)=>{let v=0;const c=o.uid&&C.get(me(o.uid).id);if(o.k=='end')v=1;if(o.k=='play')v=c.t=='Unit'?20+c.cost:c.t=='Gear'?15+c.cost:Math.random()<.55?14:0;if(o.k=='sell')v=ed<8?30-(c.cost||0)-(c.t=='Unit'?1:0):0;if(o.k=='call')v=g.payers(R).length>1?12:0;if(o.k=='solo')v=26;if(o.k=='legend')v=13;if(o.k=='act')v=acted<4&&Math.random()<.7?10:0;
   if(o.k=='attack'){const t=g.attackTargets(me(o.uid));if(t.some(t=>t.t=='gigs'))v=8;if(t.some(t=>t.uid&&pw(t.uid)<pw(o.uid)))v=9}if(v>s){s=v;b=i}});if(a.options[b].k=='act')acted++;if(acted>40)b=a.options.findIndex(o=>o.k=='end');return b}
 const n=a.from.length,sc=a.from.map((x,i)=>{if(typeof x=='object')return x.t=='gigs'?6:3;const d=dice.length&&[...g.P[0].gigs,...g.P[1].gigs,...g.P[0].fixer,...g.P[1].fixer].find(d=>d.uid==x);if(d){const mine=g.P[R].gigs.includes(d);return/steal/i.test(a.prompt)?d.v:/increase/i.test(a.prompt)?(mine?20:0)+d.d-d.v:/decrease/i.test(a.prompt)?(mine?0:20)+d.v:a.kind=='die'?d.d:Math.random()*5}const o=me(x);if(!o)return 0;const c=C.get(o.id);if(a.kind=='target'){const at=g.attack?.attacker;return 5-pw(x)*.1}if(o.zone=='field'||o.on||o.zone=='legends'){const bad=/defeat|trash|bottom|return|spend|can.t|less|−|-\d/i.test(a.prompt);return(bad?!own(x):own(x))?10+pw(x):0}return/discard/i.test(a.prompt)?10-(c.cost||0):(c.cost||0)});
 const ord=[...a.from.keys()].sort((i,j)=>sc[j]-sc[i]),k=a.min||(a.max&&sc[ord[0]]>0?a.max:0);return ord.slice(0,k).sort((x,y)=>x-y)}
/* ── motion ── */
let last=0,raf=0;function go(){if(!raf){last=performance.now();raf=requestAnimationFrame(loop)}}
//@@step
//@@draw
//@@loop
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(build,130)});document.addEventListener('visibilitychange',()=>{last=performance.now()});
const boot=async()=>{const[d]=await Promise.all([fetch('data.json').then(r=>r.json()),...['L','P'].map(async k=>IM[k]=await img(k+'.webp'))]);DB=d;TX=d.text;DK=d.decks;C=new Map(d.cards.map(c=>[c.id,c]));lib={cards:C,scripts:SCRIPTS};build();menu(1)};
window.__p={get g(){return g},get ask(){return ask},get busy(){return busy},start:(s,m,r)=>{if(m)deckMe=m;if(r)deckRv=r;start(s)},answer,bot,fast:v=>fast=v,A:()=>A,ent:u=>{const c=ent(u);return c&&[c.x,c.y,c.zone]},door:()=>doors.map(d=>[d.uid,d.x,d.y,d.w,d.up]),dice:()=>dice.map(o=>[o.uid,o.x,o.y,o.zone,o.w]),orph:()=>[...document.querySelectorAll('#st>.card')].filter(e=>!cards.some(c=>c.el==e)).map(e=>e.innerText.slice(0,30)+e.style.transform).concat(cards.filter(c=>c.zone!='hand'&&c.zone!='unit'||!isFinite(c.x)||c.x==null).map(c=>'Z '+c.zone+c.cd.n+c.x)),cnt:()=>({c:cards.length,s:slots.length,sh:shards.length,units:zone('unit').length+zone('unit','rv').length})};
boot();
