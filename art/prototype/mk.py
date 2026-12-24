import re
o=open('../ac/page.html').read();js=o.split('<script>')[1].split('</script>')[0]
L=js.split('\n')
def block(start,stop=None):
    i=next(k for k,l in enumerate(L) if l.startswith(start));j=i+1
    while j<len(L) and (L[j].startswith(' ') or (stop and not L[j].startswith(stop))):j+=1
    return '\n'.join(L[i:j])
def upto(a,b):
    i=next(k for k,l in enumerate(L) if l.startswith(a));j=next(k for k,l in enumerate(L) if k>i and l.startswith(b));return '\n'.join(L[i:j])
B={}
B['helpers']=upto('const $=','/* sounds')
B['snd']=upto('let ac;var snd','/* data')
B['snd']=B['snd'].replace('pick(){','card(){N(0,.06,900,.8,.4);O(0,130,60,.07,.25)},pick(){')
B['lay']=block('function lay(')
B['lay']=B['lay'].replace("rv:{u:[.30*W,.70*W,.232*H]","rv:{inf:[.103*W,.285*H],u:[.30*W,.70*W,.232*H]").replace("A={me:{u:[.305*W","A={me:{inf:[.737*W,.772*H-14],u:[.305*W").replace("A={me:{u:[.37*W","A={me:{inf:[.40*W,.755*H-8],u:[.37*W").replace("rv:{u:[.03*W","rv:{inf:[6,.121*H],u:[.03*W").replace("ch=Math.min(H*.142,W*.31);","ch=Math.min(H*.142,W*.31);").replace(".215*H],tw",".231*H],tw")
B['board']=block('function board(')
B['sizes']=block('function sizes(').replace("T(d.hit,x,y,lw,lh);dpos(d)","T(d.hit,x,y,lw,lh);T(d.lb,x,y,lw,lh);d.lb.style.fontSize=Math.max(9,lw*.17)+'px';dpos(d)")
B['score']=block('function score(').replace('scoreT()}','scoreT()}').replace('stroke="#fff" stroke-width="1.6"','stroke="#fff" stroke-width="1.6"')
B['relic']=block('function relic(')
for n in('shome','slot','shut','die','dhome','dstep','ddraw','say','tween','step','draw','loop'):B[n]=block(f'function {n}(')
B['row']=block('const row=').replace('w=>','w=>')
B['spark']=block('function fx(')+'\n'+re.search(r'function spark\(.*',js).group(0)
B['say']='let mT;'+B['say'].replace('2900','2600')
B['dicecore']=open('../ac/dice.js').read()+'\n'+upto('const SZ=','function die_(')
B['dhome']=B['dhome'].replace("A.dr*2.55,y,s:1}","Math.min(A.dr*2.55,(o.w=='me'&&!Q?.13*W:.56*W)/Math.max(1,a.length)),y,s:1}")
B['dstep']=B['dstep'].replace("if(o.w=='me')say(`You rolled ${o.v} on the d${o.d}.`+(o.v==o.d?' Maximum!':''));",'')
B['die']=B['die'].replace("setTimeout(()=>shut(s),240)","setTimeout(()=>s&&shut(s),240)")
B['draw']=B['draw'].replace("const zi=c.zone=='held'||c.slam?300:c.zone=='fly'?290:c.zone=='hand'?(c.hov&&!held?260:200+zone('hand').indexOf(c))","const zi=c.zone=='show'?500:c.zone=='held'||c.slam?300:c.zone=='fly'||c.zone=='wait'?290:c.zone=='hand'?(c.hov&&!held?260:200+Math.min(50,c.hi||0))").replace("const tg=c.tg?1:0","const tg=c.tg||c.pk||c.att?1:0").replace("tg?'brightness(1.9) saturate(1.5)':''","tg?'brightness(1.7) saturate(1.5)':''")
B['step']=B['step'].replace("if(c.w=='me')say(c.d.n+' locks in.');endLab()","").replace("if(c.zone=='held'){tx","if(c.zone=='held'&&!c.tapOnly){tx").replace("if(c.x==null)","if(c.x==null)")
lp=B['loop']
lp=re.sub(r" if\(turn=='me'&&!document\.hidden\)\{.*?\}\n","",lp,flags=re.S)
lp=lp.replace("const c=cred('me')","const c=g?.cred(0)||0").replace("fx(rd);","fx(rd);aline(t);")
B['loop']="""function aline(t){if(!arrow)return;const a=arrow.a,q=E.fx.getContext('2d');let x,y;if(!a)return;if(arrow.t){x=arrow.t.x;y=arrow.t.y}else{const z=arrow.g||'rv',l=gig(z);x=l.length?l.reduce((s,o)=>s+o.x,0)/l.length:W/2;y=A[z].gig[1]}const c=a.w=='me'?'#ff2f2a':'#ff2ba0';q.save();if(!parts.length)q.clearRect(0,0,W,H);q.strokeStyle=c;q.lineWidth=3;q.setLineDash([14,9]);q.lineDashOffset=-t/18;q.beginPath();q.moveTo(a.x,a.y);q.lineTo(x,y);q.stroke();q.setLineDash([]);q.lineWidth=2;q.strokeStyle='#fff';const r=22+Math.sin(t/120)*3;q.beginPath();for(const[sx,sy]of[[-1,-1],[1,-1],[1,1],[-1,1]]){q.moveTo(x+sx*r,y+sy*r*.5);q.lineTo(x+sx*r,y+sy*r);q.lineTo(x+sx*r*.5,y+sy*r)}q.stroke();q.restore();E.fx.dirty=1}
"""+lp
m=open('main.js').read()
for k,v in B.items():
    assert '//@@'+k+'\n' in m,k;m=m.replace('//@@'+k+'\n',v+'\n')
assert '//@@' not in m,re.findall('//@@.*',m)
css=o.split('<style>')[1].split('</style>')[0]
css+="""
.card .ar u,.leg u,.mi u{position:absolute;inset:0;background-size:cover;background-position:50% 20%}.card .ar{overflow:hidden}.card .cl{position:absolute;left:0;top:19%;width:5.5%;height:22%}
.card .ft span{display:block;font-size:calc(var(--cw)*.095);color:#c9c5c0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:26%}.card .ft b{white-space:normal;padding-right:20%}.card.dk .ft span{display:none}
.card .ed{position:absolute;right:0;top:0;background:#f1efec;color:#0a0a0a;font-weight:800;font-size:calc(var(--cw)*.13);padding:3% 5% 2% 7%;clip-path:polygon(0 0,100% 0,100% 100%,30% 100%)}.card.dk .ed{display:none}
.card .dim span{font-weight:800;font-size:calc(var(--cw)*.17);color:#fff;letter-spacing:.04em}.card.no .bd{filter:brightness(.42)}.card.no.sl .bd{filter:brightness(.6)}.card.can .bd{background:#fff}.card.can .bd::after{content:'';position:absolute;left:22%;right:22%;top:0;height:3px;background:var(--red)}.card.sl .ed{background:var(--red);color:#fff}
.card.pk,.card.att{cursor:pointer}.card.sel .bd{background:var(--red)}.card.sel .ar{inset:4%}.card .po.up{background:#16b45c;color:#fff}.card .po.dn{background:#5a5a60;color:#fff}.card.lag .bd::before{content:'NEW';position:absolute;z-index:2;left:7%;top:5%;background:#0a0a0c;color:#fff;font-weight:800;font-size:calc(var(--cw)*.115);padding:2% 5%}
.card .gr{position:absolute;left:-3%;top:22%;display:flex;flex-direction:column;gap:3px;pointer-events:none}.card .gr b{background:#070709;color:#fff;font-size:calc(var(--cw)*.105);font-weight:700;padding:2px 6px;border-left:3px solid;white-space:nowrap;max-width:calc(var(--cw)*.98);overflow:hidden;text-overflow:ellipsis}
.leg{overflow:hidden;background:#000!important}.leg.sp u{filter:brightness(.38)}.dl{pointer-events:none;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;padding:4px 4px 7px}.dl b{background:#070709e6;color:#fff;text-align:center;font-weight:700;padding:1px 2px;line-height:1.05}
.hit.on{outline:1.5px solid #ff2f2a;outline-offset:2px}.hit.pk{outline:2px solid #fff;outline-offset:2px}.hit.die.pk{outline-offset:-2px}
.inf{font-size:var(--fs);color:#bdb8b2;white-space:nowrap;padding:3px 7px;background:#070708d0;cursor:pointer}.inf b{color:#fff}.inf.c b{color:var(--cy)}
.end.go{animation:eg 1.5s infinite}@keyframes eg{50%{filter:brightness(1.75)}}
#re{z-index:260!important;padding:10px 14px!important}
#ask{position:fixed;z-index:700;left:50%;bottom:0;transform:translateX(-50%);width:min(100vw,720px);max-height:46vh;overflow:auto;background:#070708;border-top:2px solid var(--red);padding:10px 14px calc(12px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:9px}#ask p{margin:0;text-align:center;font-size:17px;font-weight:700;color:#fff}#ask small{font-size:14px;font-weight:600;color:#aaa49d}
.rw{display:flex;gap:8px;justify-content:center}.rw.wr{flex-wrap:wrap}.rw.ch{overflow-x:auto;justify-content:safe center;padding:3px}#ask button,#sheet button{font:700 16px/1.1 "Saira Condensed","Arial Narrow",sans-serif;background:#1a1a1d;color:#fff;border:0;min-height:44px;padding:8px 18px;cursor:pointer;clip-path:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px)}#ask button.p,#sheet button.p{background:#f1efec;color:#0a0a0a}#ask button.off{color:#77726c}#sheet button[data-i]{background:var(--red)}
#ask button.c,#sheet button.c{padding:0;background:none;clip-path:none;flex:none;min-height:0}.mi{position:relative;display:block;width:72px;height:102px;overflow:hidden;background:#000;background-size:100% 100%;outline:1.5px solid #57534e}.mi.hid{outline:0}.mi b{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(#0000,#060607 40%);font-size:12.5px;line-height:1;padding:14px 4px 5px 6px;text-align:left}.mi i{position:absolute;left:0;top:0;width:4px;height:34%}.mi em{position:absolute;right:0;top:0;background:#060607;font-style:normal;font-weight:800;padding:3px 6px}.di{display:grid;place-items:center;min-width:64px;height:48px;padding:0 12px;background:#1a1a1d;color:#fff;font-size:16px;white-space:nowrap}#ask button.c.on>span{outline:3px solid var(--red)}
#sheet{position:fixed;inset:0;z-index:950;background:#000b;display:grid;place-items:center;padding:12px}#sheet .in{background:#09090a;border-left:4px solid var(--red);max-width:min(96vw,760px);max-height:94vh;overflow:auto;padding:18px;display:flex;gap:18px;color:#fff;font-weight:500}#sheet .in.c{border-color:var(--cy)}#sheet .big{flex:none;width:calc(min(44vw,40vh*.716));height:calc(min(44vw,40vh*.716)/.716)}#sheet .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px}#sheet p,#sheet h2,#sheet h3{margin:0}#sheet h3{font-size:24px;line-height:1}#sheet h2{font-size:42px;line-height:.95;font-weight:800}.su{font-size:17px;color:#d8d4cf}.ty{font-size:15px;color:#a39d96}.ru{font-size:17px;line-height:1.3}.ru em{font-style:normal;font-weight:800;color:#0a0a0a;background:#f1efec;padding:0 5px}#sheet .rw{justify-content:flex-start;margin-top:6px}
#sheet .mn,#sheet .pl{flex-direction:column;min-width:min(92vw,460px);gap:10px}#sheet .mn button.on{background:var(--red)}.lg{max-height:26vh;overflow:auto;font-size:15px;line-height:1.35;color:#c9c5c0}
@media(max-width:560px){#sheet .in{padding:13px;gap:12px}#sheet h2{font-size:36px}#sheet .big{width:34vw;height:calc(34vw/.716)}}
"""
css=css.replace("#ff2f2a30 11px 12px","#ff2f2a30 11px 12px")
html=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Corpo vs Street prototype</title>
<meta name="claude:search" content="A playable prototype of a two-player cyberpunk card game against a computer rival, with full rules, three decks to pick from, a corporate half and a street billboard half, slots that open under cards, a vertical tower for sold cards, dice, Legends, attacks, reactions and a hologram score.">
<link href="https://fonts.googleapis.com/css2?family=Saira+Condensed:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>{css}</style></head><body><div id="st"></div>
<script type="module" src="main.js"></script></body></html>'''
open('demo/index.html','w').write(html);open('demo/main.js','w').write(m)
