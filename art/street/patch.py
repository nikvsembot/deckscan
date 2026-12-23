s=open('/home/claude/cy2/demo/index.html').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:100]); s=s.replace(a,b)
def cutr(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
r('<title>Ruby table demo</title>','<title>Street table demo</title>'); r('made of ruby glass and black lacquer over dark liquid. Throw 3D cards onto the table where they turn into framed portraits','set on cracked wet concrete with raw red crystals. Throw worn printed cards onto the street where they become framed portraits')
s=s.replace('family=Rajdhani:wght@500;600;700','family=Barlow+Condensed:wght@500;600;700').replace('font:700 1px Rajdhani',"font:700 1px 'Barlow Condensed'").replace('Rajdhani','"Barlow Condensed"')
r("--ink:#f4e9e6;--mut:#b09a99;--ac:#e2453f","--ink:#e9dfcd;--mut:#b3a690;--ac:#c23a2c")
# surfaces
cutr(".panel{position",".panel h2{",".panel{position:absolute;padding:11px 17px;isolation:isolate}.panel::before{content:'';position:absolute;inset:-5px;z-index:-1;background:#191715 url(slab.webp) center/100% 100%;background-blend-mode:multiply;-webkit-mask:url(slab.webp) center/100% 100%;mask:url(slab.webp) center/100% 100%;opacity:.93}\n")
r("background:rgba(12,8,10,.78);clip-path:polygon(9px 0,100% 0,calc(100% - 9px) 100%,0 100%)}","isolation:isolate;color:#1d1a18;font-weight:700}#msg::before{content:'';position:absolute;inset:-3px -6px;z-index:-1;background:#d9ccb2 url(paint.webp) center/100% 100%;background-blend-mode:multiply;-webkit-mask:url(paint.webp) center/100% 100%;mask:url(paint.webp) center/100% 100%}")
cutr("button{font:700 16px","button:hover{","""button{font:700 18px "Barlow Condensed",sans-serif;letter-spacing:.02em;color:var(--ink);min-height:48px;padding:0 20px;white-space:nowrap;border:0;cursor:pointer;background:none;position:relative;isolation:isolate;transition:transform .09s}button::before{content:'';position:absolute;inset:-3px;z-index:-1;background:#24211f url(paint.webp) center/100% 100%;background-blend-mode:multiply;-webkit-mask:url(paint.webp) center/100% 100%;mask:url(paint.webp) center/100% 100%;transition:background-color 1.5s}button.go::before{background-color:var(--ac)}
""")
r("#stage{position:fixed","#grain{position:absolute;inset:0;pointer-events:none;background:url(grain.webp);opacity:.16;mix-blend-mode:overlay;z-index:9}#vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(130% 105% at 46% 44%,transparent 45%,rgba(4,3,4,.72))}\n#stage{position:fixed")
r('<div id="front"></div>\n','<div id="front"></div><div id="vig"></div>\n'); r('<div id="world"></div></main>','<div id="world"></div><div id="grain"></div></main>')
# the card: thin printed stock
cutr(".e{inset",".gv{left",""".e{inset:.6%;border-radius:calc(var(--w)*.04);background:#8e8574}.fr,.bk{inset:0;background:center/100% 100% no-repeat}.bk{background-image:url(c-legend.webp)}.card:not(.dn)>.bk,.dn>.tx,.dn>.pw,.dn>.pic,.dn>.nm,.dn>.tk,.dn>.fr{display:none}
.pic{left:9%;top:6%;width:82%;height:56%;overflow:hidden;opacity:0;transition:left .22s,top .22s,width .22s,height .22s}.pic>div{position:absolute;inset:-7%;background:center/cover}.pic::after{content:'';position:absolute;inset:0;box-shadow:inset 5px 9px 13px rgba(0,0,0,.62),inset 0 0 4px rgba(0,0,0,.7)}
.pw{right:4.4%;bottom:3.1%;width:21%;height:12.5%;display:grid;place-items:center;font-weight:700;font-size:calc(var(--w)*.185);line-height:1;color:#1d1a18;background:#dccfb6;transition:right .22s,bottom .22s,width .22s}
.tk{left:-12%;top:-4.64%;width:124%;height:110.9%;background:url(token.webp) center/100% 100%;opacity:0;transform:translateZ(3px) scale(1.35);transition:transform .2s cubic-bezier(.3,1.3,.5,1),opacity .1s}
""")
r(".gv{left:-27.5%;top:-12.6%;width:155%;height:126%;transform:translateZ(12px)}",".gv{left:-27.5%;top:-12.6%;width:155%;height:126%;transform:translateZ(6px)}"); r(".gv.blades{transform:translateZ(4px)}",".gv.blades{transform:translateZ(2px)}")
r("@keyframes beat{0%,30%,100%{filter:none}10%{filter:brightness(1.7)}20%{filter:brightness(1.15)}}","@keyframes beat{0%,30%,100%{transform:translateZ(6px)}10%{transform:translateZ(6px) scale(1.016)}20%{transform:translateZ(6px) scale(.998)}}")
cutr(".gv.blades::after{",".tok .fr","")
cutr(".tok .fr,.tok .e",".sh{background",""".tok .fr{opacity:0}.tok .e{background:#0d0c0b;inset:4% -2%}.tok .tk{opacity:1;transform:translateZ(3px) scale(1)}.tok .pic{left:.2%;top:6.4%;width:99.6%;height:87.2%;opacity:1}.tok .pw{right:37.5%;bottom:-1.7%;width:25%;height:10.6%;background:none;color:#ecdfc6;font-size:calc(var(--w)*.17)}.tok .pw.up{color:#fff3c4}
.nm{left:-20%;right:-20%;top:105%;text-align:center;font-size:14px;font-weight:700;color:var(--ink);opacity:0;text-shadow:0 1px 3px #000,0 0 5px #000;transition:opacity .2s}.tok .nm{opacity:.95}.spent .pic{filter:saturate(.3) brightness(.55)}
.gl{inset:.4%;border-radius:calc(var(--w)*.04);background:linear-gradient(118deg,rgba(255,240,215,.13),rgba(255,240,215,0) 45%,rgba(0,0,0,.24)) var(--sx,50%) var(--sy,50%)/240% 240%;transform:translateZ(1px)}.tok .gl{inset:5% -1%}
""")
r(".can .fr{filter:var(--hf) brightness(1.25)}.no .fr,.no .pic{filter:var(--hf) brightness(.55)}.fr,.tk{filter:var(--hf)}",".no .fr,.no .pw{filter:brightness(.5)}.tk{filter:var(--hf)}"); r("url(card-legend.webp) center/100% 100%}\n.die","url(c-legend.webp) center/100% 100%}\n.die")
r(".face>u{position:absolute;inset:0;background:var(--bd)}",".face>u{position:absolute;inset:0;background:var(--bd),url(stone.webp) center/90px;background-blend-mode:multiply}"); r(".face>b{position:absolute;color:#fff;transform:translate(-50%,-50%);text-shadow:0 1px 4px #000;",".face>b{position:absolute;color:var(--num);transform:translate(-50%,-50%);")
r("text-shadow:0 3px 10px #000;pointer","text-shadow:0 2px 0 #000,0 4px 12px #000;pointer")
cutr("const U=(n,c,p,a,d,h=0)","let W,H,cw","""const U=(id,n,p,h=0)=>({t:'u',id,n,p,h}),G=(id,n,p)=>({t:'g',id,n,p,g:id}),PR=(id,n)=>({t:'p',id,n,m:id});
const HAND=[U('vera','Vera Halt',4,215),U('courier','Red Courier',3),G('blades','Mono Blades',3),G('plates','Riot Plate',2),G('veins','Blood Wire',1),PR('tide','Deep Tide'),PR('dark','Lights Out'),PR('melt','Meltdown')],SAY={tide:'Deep Tide. The street floods.',dark:'Lights Out. Power is cut.',melt:'Meltdown. The stone heats up.'};
const RIV=[U('clerk','Null Clerk',6),U('static','Old Static',3,150)],LEG=[U('broker','The Broker',5,42),U('glass','Mother Glass',8,30),U('saint','Saint Voltage',4)],GN={blades:'Mono Blades',plates:'Riot Plate',veins:'Blood Wire'};
""")
cutr("const z=n=>`style","world.append(sh,el);const q=","""const z=n=>`style="transform:translateZ(${n}px)"`;el.innerHTML=`<div class="e" ${z(-1.8)}></div><div class="e" ${z(-.9)}></div><div class="pic" ${z(.2)}><div style="background-image:url(a-${d.id}.webp)"></div></div><div class="fr" style="background-image:url(c-${d.id}.webp)"></div><div class="tk"></div><div class="nm" ${z(4)}>${d.n}</div>${d.t=='u'?`<div class="pw" ${z(4.4)}>${d.p}</div>`:''}<div class="gl"></div><div class="bk" ${z(1.4)}></div><div class="hit"></div>`;
 """)
r("say(c.d.n+'. '+c.d.d);","say(SAY[m]);")
# table
cutr("const MOOD={","const FL=(","const MOOD={ruby:{t:[1,.0,.0],e:.92,w:1,h:0,l:0,ac:'#c23a2c',f:'none'},tide:{t:[.10,.42,.50],e:.95,w:2.6,h:0,l:1,ac:'#3c8791',f:'hue-rotate(178deg) saturate(.5) brightness(.95)'},dark:{t:[.55,.0,.0],e:.15,w:.7,h:0,l:0,ac:'#8f8676',f:'grayscale(.5) brightness(.17)'},melt:{t:[1.25,.42,.05],e:1.12,w:1.5,h:1,l:0,ac:'#d9782a',f:'hue-rotate(18deg) saturate(1.3) brightness(1.4)'}};\n")
cutr(" vec2 b=(v-.5)*cs+.5+par;"," float L=0.;",""" vec2 b=(v-.5)*cs+.5+par;vec3 mk=texture(M,b).rgb;float m=smoothstep(.3,.7,mk.r),fl=1.-m;
 float lv=K.w*1.15,wd=smoothstep(-.02,.05,lv-mk.b)*step(.001,K.w),wt=clamp(max(mk.g,wd),0.,1.)*fl;
 float shore=wd*(1.-smoothstep(.0,.10,lv-mk.b));
 vec2 bb=b+n*.020*wt;vec3 st=texture(B,bb).rgb;
 vec3 N=normalize(vec3(-n*3.2,1));float s1=pow(max(dot(N,normalize(vec3(-.42,.62,.75))),0.),22.),hot=pow(max(dot(N,normalize(vec3(-.30,.50,.86))),0.),300.);
 vec3 rf=texture(B,(b-.5)*1.24+.5+n*.13).rgb*.34+texture(B,(b-.5)*1.42+.5+n*.18).rgb*.16;
 vec3 deep=mix(st*.55,vec3(.016,.040,.046)+st*.16,wd*.85);
 vec3 c=mix(st,deep+rf*(.5+.9*length(n))+vec3(1.,.80,.56)*(s1*.055+hot*.5),wt);c+=shore*fl*.05;
 c=tn(c,T)*K.x;c*=1.-edge*.3*fl;
""")
r("(vec3(.30,.25,.22)*(.35+f0*.5)+vec3(1.,.9,.8)*(s1*.35+hot)+st*m*.9)","(st*3.6*vec3(1.,.86,.66)+rf*wt*.8)"); r("c+=T*hv.z*.16*exp(-dot((v-hv.xy)*vec2(a,1),(v-hv.xy)*vec2(a,1))*14.)*(.5+s1*3.)*fl;","c*=1.+hv.z*.35*exp(-dot((v-hv.xy)*vec2(a,1),(v-hv.xy)*vec2(a,1))*14.)*fl;")
r("c+=K.z*T*.05*fb(w*3.+vec2(0,-t*.5))*fl;","c+=K.z*vec3(1.,.28,.05)*smoothstep(.16,.02,mk.b)*(.5+.5*fb(w*4.+vec2(0,-t*.6)))*fl*1.1+K.z*m*c*.5*fb(w*5.-t*.4);")
# Programs fade back by themselves
r("rad=0,org=[.5,.5]","rad=0,fd=0,hold=0,org=[.5,.5]"); r("from=to;to=m;rad=.001;","from=to;to=m;rad=.001;fd=0;hold=m=='ruby'?0:3.2;")
r("if(rad>0&&rad<3)rad+=dt*(.25+rad*1.5);","if(rad>0&&rad<3)rad+=dt*(.35+rad*1.9);if(hold>0){hold-=dt;if(hold<=0&&to!='ruby')calmDown()}else if(to!='ruby'){fd=Math.min(1,fd+dt/4.5);if(fd>=1){from=to='ruby';rad=0;fd=0}}")
r("M0=MOOD[rad>=3?to:from],M1=MOOD[to];","M0=MOOD[rad>=3?to:from],e1=fd*fd*(3-2*fd),mixv=(a,b)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*e1):a+(b-a)*e1,M1=Object.fromEntries(['t','e','w','h','l'].map(k=>[k,mixv(MOOD[to][k],MOOD.ruby[k])]));")
r("M0.e,M0.w,M0.h,0)","M0.e,M0.w,M0.h,M0.l)"); r("M1.e,M1.w,M1.h,0)","M1.e,M1.w,M1.h,M1.l*Math.min(1,.35+rad*.6))")
r("function setMood(m,x,y){","function calmDown(){const f=$('front').style;f.transition='filter 4.5s ease-in-out';f.filter='none';document.documentElement.style.setProperty('--ac',MOOD.ruby.ac);amp=1;mood='ruby';say('It passes.')}\nfunction setMood(m,x,y){$('front').style.transition='filter .9s';")
r("mark();if(mood!='ruby')setMood('ruby',W/2,H/2);","mark();")
# motion
r("(c==held?70:17)","(c==held?70:3)"); r("*2.2*amp:0,bx","*(mood=='tide'?7:0):0,bx"); r("Math.cos(now*.0011+c.ph)*.9*amp","Math.cos(now*.0011+c.ph)*(mood=='tide'?2.4:0)"); r("Math.sin(now*.0009+c.ph*2)*.9*amp","Math.sin(now*.0009+c.ph*2)*(mood=='tide'?2.4:0)")
r("const T=v=>Math.max(-13,Math.min(13,v))*cw/130;c.im.style.transform=`translate(${T(-ry*.55).toFixed(1)}px,${T(rx*.55).toFixed(1)}px)`;","const T=v=>Math.max(-7,Math.min(7,v))*cw/130;c.im.style.transform=`translate(${T(-ry*.42).toFixed(1)}px,${T(rx*.42).toFixed(1)}px)`;")
r("+4}px,${c.y+z*.52+8}px,0)","+2}px,${c.y+z*.52+3}px,0)"); r("`blur(${(5+z*.12).toFixed(0)}px)`","`blur(${(2+z*.13).toFixed(0)}px)`")
r("T:1.6,","T:.78,"); r("turn:rnd(16,24)","turn:rnd(9,13)"); r("t:0,T:.8,fx","t:0,T:.46,fx"); r("turn:12.566","turn:6.283"); r("o.wait=.75;","o.wait=.32;"); r("opacity:0}],1150)","opacity:0}],800)"); r("Math.min(1,10*dt);","Math.min(1,20*dt);"); r("const k=Math.min(1,9*dt);o.x+=","const k=Math.min(1,13*dt);o.x+=")
r("GL={r:[196,22,26],m:[52,66,92]}","GL={r:[188,40,30],m:[214,200,170]}"); r("el.className='die';","el.className='die';el.style.setProperty('--num',who=='r'?'#eadfc8':'#120f0d');"); r("w=l**9*150","w=l**10*26"); r("},.95),rgba(","},1),rgba("); r("},.97))`","},1))`"); r("v*b*1.5+46*l+w+12","v*b*1.35+34*l+16")
open('demo/index.html','w').write(s)
s=open('demo/index.html').read()
r("vec3 tn(vec3 c,vec3 T){float m=min(c.g,c.b);return vec3(m)+T*max(c.r-m,0.);}","vec3 tn(vec3 c,vec3 T){float d=max(c.r-max(c.g,c.b),0.);d*=smoothstep(.02,.16,d);return c-vec3(d,0,0)+T*d;}")
r('<div style="background-image:url(a-${d.id}.webp)"></div>',"<div${d.t=='u'?` style=\"background-image:url(a-${d.id}.webp)\"`:''}></div>")
r("m:[214,200,170]","m:[240,224,190]")
s=s.replace("window.__demo={","window.__demo={mood:()=>mood,")
open('demo/index.html','w').write(s)
s=open('demo/index.html').read()
r("const d=Math.min(.034,(t-last)/1000||.016);last=t;fr++;","const rd=Math.min(.2,(t-last)/1000||.016),d=Math.min(.034,rd);last=t;fr++;"); r("FL.frame(d);","FL.frame(rd);")
r("const dt=Math.min(.034,(t-dl0)/1000||.016);dl0=t;","const dt=Math.min(.07,(t-dl0)/1000||.016);dl0=t;"); r("m:[240,224,190]","m:[300,280,236]")
open('demo/index.html','w').write(s)
