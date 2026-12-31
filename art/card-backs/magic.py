from rel import *
def star(n,a,b,rot=0,cx=0,cy=0): return [(cx+math.sin(rot+i*math.pi/n)*(a if i%2==0 else b),cy-math.cos(rot+i*math.pi/n)*(a if i%2==0 else b)) for i in range(2*n)]
def necron():
    B=Back((.055,.075,.072),(.22,.30,.28)); r=np.random.default_rng(4); GR=(.10,1.0,.42)
    for y in np.arange(-1.25,1.3,.155): s=M().rect(-.9,y,.9,y+.14,.012).a(); B.add(s,bev(s,.012,.016),sh=.3)
    t=M()
    for i in range(13):
        y=r.uniform(-1.2,1.2); x=.93; p=[(x,y)]
        for j in range(3): x-=r.uniform(.05,.17); p.append((x,p[-1][1])); y2=p[-1][1]+r.choice((-1,1))*r.uniform(.05,.16); p.append((x,y2))
        t.line(p,.013); t.circ(*p[-1],.022)
    t=t.a(True); B.glow(t,GR,.75,.018,.09,.5,.5)
    # scarab with open wings under a green sun
    wing=M()
    for k in range(5): a0=-.35+k*.27; wing.poly([(.16,-.02+k*.07),(.16+.70*math.cos(a0-.20),-.10+.70*math.sin(a0-.20)*.95),(.16+.76*math.cos(a0-.05),-.08+.76*math.sin(a0-.05)*.95),(.16+.70*math.cos(a0+.07),-.02+.70*math.sin(a0+.07)*.95),(.16,.10+k*.07)])
    for k in range(5):
        a0=-.35+k*.27; f=M().poly([(.14,.0+k*.07),(.16+.68*math.cos(a0-.17),-.08+.68*math.sin(a0-.17)*.95),(.16+.75*math.cos(a0-.03),-.06+.75*math.sin(a0-.03)*.95),(.16+.68*math.cos(a0+.08),.0+.68*math.sin(a0+.08)*.95),(.14,.09+k*.07)]).a(True); B.add(f,bev(f,.03,.035)+k,SILVER[0],SILVER[1]); g=M().line([(.24,.03+k*.07),(.16+.62*math.cos(a0-.04),-.04+.62*math.sin(a0-.04)*.95)],.012).a(True); B.glow(g,GR,.5,.01,.05,.3,.2)
    for pts in ([(.16,-.30),(.40,-.42),(.33,-.70),(.17,-.86)],[(.22,.30),(.50,.46),(.44,.80)],[(.14,.48),(.32,.72),(.22,1.02)]): l=M().tube(pts,[.09,.07,.045,.02]).a(True); B.add(l,bev(l,.04,.045),STEEL[0],STEEL[1])
    b=M().circ(0,.18,.27,.43).a(); B.add(b,bev(b,.24,.17),(.12,.17,.16),(.75,.95,.88)); 
    for q in (M().line([(0,-.18),(0,.60)],.014),M().line([(-.24,-.02),(0,-.13),(.24,-.02)],.016)): B.glow(q.a(),GR,1.0,.012,.06,.8,.4)
    for y in(.12,.26,.40): q=M().tube([(.05,y),(.13,y+.03),(.20,y-.01)],.013).a(True); B.cut(q,.012)
    c=M().circ(0,-.28,.21,.15).a(); B.add(c,bev(c,.12,.12),(.12,.17,.16),(.75,.95,.88)); hd=M().poly([(-.12,-.38),(-.17,-.50),(-.06,-.47),(0,-.52),(.06,-.47),(.17,-.50),(.12,-.38)]).a(); B.add(hd,bev(hd,.05,.06),STEEL[0],STEEL[1]); B.glow(M().circ(.075,-.42,.018).a(True),GR,2)
    o=M().ring(0,-.92,.235,.035).a(); B.add(o,bev(o,.017,.03),*SILVER); q=M().circ(0,-.92,.19).a(); B.glow(q*(1.05-.55*np.hypot(X,Y+.92)/.19),GR,1.0,.03,.17,.7,1.3); B.glow(np.exp(-((X+.05)**2+(Y+.97)**2)/.004),(.7,1,.8),1.0,.01,.01,0,0)
    B.frame(*STEEL).out('necron',.8,3)
def tyranid():
    B=Back((.10,.035,.10),(.30,.16,.34)); f=noise(7,26,3); B.Z+=f*9; B.A*=(.55+.9*f)[...,None]
    v=np.abs(noise(9,7,3)-.5); vein=sm(.022,.0,v); B.glow(vein*(R>.55),(.75,.12,.62),.35,.012,.05,.25,.25)
    for k in range(8):   # chitin ribs folding in from both sides
        y=-1.22+k*.335; f=M().poly([(1.02,y-.17),(.70,y-.13),(.40,y+.03),(.19,y+.25),(.42,y+.19),(.72,y+.13),(1.02,y+.17)]).a(True); f=(G(f,7)>.5).astype(np.float32); st=(.5+.5*np.sin((Y-.55*np.abs(X))*70)); B.add(f,bev(f,.10,.085)+st*1.8,(.20,.075,.21),(.80,.55,.82)); tip=np.clip(1-(np.abs(X)-.19)/.42,0,1)*f; B.A=B.A*(1-tip[...,None]*.85)+np.array((.42,.62,.74))*tip[...,None]*.85
    lid=M().poly([(math.cos(t)*.62*(1 if True else 1),math.copysign(abs(math.sin(t))**1.25,math.sin(t))*.80) for t in np.linspace(0,2*math.pi,160)]).a(); B.add(lid,bev(lid,.16,.15)+4*np.sin(T*46),(.26,.08,.24),(.9,.55,.85),sh=.8)
    eye=M().poly([(math.cos(t)*.43,math.copysign(abs(math.sin(t))**1.3,math.sin(t))*.58) for t in np.linspace(0,2*math.pi,160)]).a(); q=np.hypot(X/.43,Y/.52); ir=np.clip(1.15-q,0,1); fib=.6+.4*np.sin(T*58+noise(3,30)*7)*sm(.1,.4,q); sl=np.exp(-(X/(.075*np.sqrt(np.clip(1-(Y/.50)**2,0,1))+1e-3))**4)*(np.abs(Y)<.50)
    ball=np.sqrt(np.clip(1-q*q*.9,0,1))*.16*U; col=(np.array((.05,.55,.95))*sm(.95,.35,q)[...,None]+np.array((.45,.05,.62))*sm(.35,.95,q)[...,None])*(fib*(1-sl))[...,None]; B.add(eye,ball,col*.7,(.5,.5,.5),sh=0); B.S*=(1-.9*eye*sl)[...,None]; e=eye*(1-sl)*fib*ir; B.E+=(e[...,None]*col*1.25)+(G(eye*(1-sl),.11*U)[...,None]*np.array((.35,.10,.75))*.30)
    for i in range(18):
        t=i/18*2*math.pi; c,s_=math.cos(t),math.sin(t); a=(c*.545,math.copysign(abs(s_)**1.2,s_)*.72); n=(-s_,c); d=(.80 if i%2 else .70); f=M().poly([(a[0]+n[0]*.045,a[1]+n[1]*.045),(a[0]*d,a[1]*d),(a[0]-n[0]*.045,a[1]-n[1]*.045)]).a(); B.add(f,bev(f,.03,.05),(.62,.52,.38),(.7,.62,.5),sh=.6)
    hl=np.exp(-((X+.13)**2/.004+(Y+.22)**2/.012)); B.E+=hl[...,None]*.75; B.frame((.24,.10,.24),(.85,.6,.85)).out('tyranid',1.1,8,20)
def chaos():
    B=Back((.075,.055,.050),(.20,.16,.14)); r=np.random.default_rng(12); pts=r.uniform((-1.1,-1.5),(1.1,1.5),(85,2)); wx=X+(noise(5,14,3)-.5)*.10; wy=Y+(noise(6,14,3)-.5)*.10; d1=np.full((h,w),9.,np.float32); d2=d1.copy(); ids=np.zeros((h,w),int)
    for i,(a,b) in enumerate(pts): d=np.hypot(wx-a,wy-b); m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); ids[m]=i; d1=np.where(m,d,d1)
    e=d2-d1; B.Z+=sm(.0,.06,e)*.045*U+r.uniform(0,8,85).astype(np.float32)[ids]+noise(8,30,3)*7; cr=sm(.030,.004,e)*(.45+.9*sm(.35,.65,noise(11,4,2))); B.glow(cr,(1.0,.27,.03),1.1,.018,.10,.75,.75); B.E+=(sm(.012,.0,e)*cr)[...,None]*np.array((.15,.55,.6))
    for i in range(16):   # iron thorns around a ring
        t=(i+.5)/16*2*math.pi; q=[(math.sin(t-.075)*.68,-math.cos(t-.075)*.68),(math.sin(t)*(.96 if i%2 else .84),-math.cos(t)*(.96 if i%2 else .84)),(math.sin(t+.075)*.68,-math.cos(t+.075)*.68)]; f=M().poly(q).a(); B.add(f,bev(f,.05,.05),*IRON)
    f=M().ring(0,0,.72,.10).a(); B.add(f,bev(f,.05,.055),(.24,.12,.055),(.85,.50,.28))
    for i in range(16): t=i/16*2*math.pi; q=M().circ(math.sin(t)*.67,-math.cos(t)*.67,.020).a(); B.add(q,bev(q,.02,.09),*GOLD,sh=.2)
    IN=R<.62; B.A[IN]*=.35; B.glow(np.exp(-(np.hypot(X,Y-.1)/.42)**2)*IN,(1.0,.20,.02),.55,.02,.10,.1,.25)
    for pts_,wd in(([(.20,-.16),(.46,-.30),(.60,-.62),(.42,-.98),(.20,-1.12)],[.21,.20,.15,.08,.015]),): f=M().tube(pts_,wd).a(True); B.add(f,bev(f,.09,.10)+5*np.sin((Y*1.2+np.abs(X)*.6)*95),(.34,.25,.18),(.85,.70,.55),sh=.85)
    sk=M().circ(0,-.06,.35,.34); sk.poly([(-.30,.05),(.30,.05),(.33,.20),(.20,.36),(.16,.56),(-.16,.56),(-.20,.36),(-.33,.20)]); sk=(G(sk.a(),6)>.5).astype(np.float32); zz=bev(sk,.22,.17)+.045*U*np.exp(-((np.abs(X)-.17)**2/.012+(Y+.06)**2/.003)); B.add(sk,zz,(.48,.38,.27),(.55,.45,.35),sh=.95)
    so=M().poly([(.055,.09),(.10,-.01),(.27,-.04),(.28,.08),(.18,.17),(.08,.16)]).a(True); so=(G(so,4)>.5).astype(np.float32); no=M().poly([(0,.19),(.055,.31),(.012,.33),(-.012,.33),(-.055,.31)]).a(); 
    for q in(so,no): B.A*=(1-.96*G(q,1.5))[...,None]; B.S*=(1-.95*G(q,1.5))[...,None]; B.Z-=bev(q,.05,.09)
    B.glow(np.exp(-((np.abs(X)-.165)**2+(Y-.07)**2)/.0016)*so,(1,.35,.04),2.4,.02,.09,1.2,.7)
    for x in np.arange(-.135,.14,.054): q=M().line([(x,.40),(x,.56)],.010).a(); B.cut(q,.05); B.A*=(1-.75*q)[...,None]
    q=M().line([(-.17,.47),(.17,.47)],.012).a(); B.cut(q,.04); B.A*=(1-.7*q)[...,None]; q=M().tube([(.04,-.36),(-.02,-.25),(.05,-.17),(.0,-.08)],.010).a(); B.cut(q,.03); B.A*=(1-.7*q)[...,None]
    B.frame((.24,.12,.055),(.85,.50,.28)).out('chaos',1.2,5,40)
def imperium():
    B=Back((.035,.055,.15),(.10,.12,.22)); u=(X*6.2); v=(Y*4.4); a=np.abs(((u+v)%1)-.5); b=np.abs(((u-v)%1)-.5); dm=sm(.46,.49,np.maximum(a,b)); fl=sm(.11,.07,np.hypot(a,b)-.02*np.cos(4*np.arctan2(a,b))); B.A+=(dm*.10+fl*.09)[...,None]*np.array((.10,.32,.55)); B.Z+=(dm+fl)*3+noise(2,260)*3
    for i in range(48):   # sun rays
        t=i/48*2*math.pi; L_=(.92,.70,.80,.70)[i%4]; k=.030; q=M().poly([(math.sin(t-k)*.40,-.18-math.cos(t-k)*.40),(math.sin(t)*L_,-.18-math.cos(t)*L_),(math.sin(t+k)*.40,-.18-math.cos(t+k)*.40)]).a(); B.add(q,bev(q,.012,.018),*GOLD,sh=.4)
    f=M().ring(0,-.18,.47,.075).a(); B.add(f,bev(f,.036,.05),*GOLD)
    for i in range(24): t=i/24*2*math.pi; q=M().circ(math.sin(t)*.432,-.18-math.cos(t)*.432,.014).a(); B.add(q,bev(q,.014,.075),(.55,.05,.05) if i%2 else (.75,.65,.45),(.9,.6,.5),sh=.2)
    q=M().circ(0,-.18,.395).a(); B.add(q,q*0,(.20,.022,.03),(.35,.12,.12),sh=0); B.Z+=q*(3*np.sin(R*0+np.hypot(X,Y+.18)*120))
    for i in range(9):    # laurel
        t=.32+i*.27; c=(math.sin(t)*.60,.34+math.cos(t)*.60*1.0); 
        for sd in(-1,1): an=t+sd*.55+math.pi/2; dx,dy=math.sin(an-math.pi/2+.0)*0+math.cos(t)*.0,0; tx,ty=math.cos(t),-math.sin(t); nx_,ny_=math.sin(t)*sd,math.cos(t)*sd; p0=c; p2=(c[0]+tx*.13+nx_*.085,c[1]+ty*.13+ny_*.085); mx,my=(p0[0]+p2[0])/2,(p0[1]+p2[1])/2; ox,oy=-(p2[1]-p0[1])*.30,(p2[0]-p0[0])*.30; f=M().poly([p0,(mx+ox,my+oy),p2,(mx-ox,my-oy)]).a(True); f=(G(f,3)>.5).astype(np.float32); B.add(f,bev(f,.025,.035),*GOLD,sh=.45)
    st=M().tube([(math.sin(t)*.60,.34+math.cos(t)*.60) for t in np.linspace(.12,2.65,12)],.022).a(True); B.add(st,bev(st,.011,.02),*BRASS,sh=.3)
    bl=M().poly([(-.062,-.42),(.062,-.42),(.055,.86),(0,1.03),(-.055,.86)]).a(); B.add(bl,np.clip(.062-np.abs(X),0,1)*.9*U*1.0,(.46,.49,.53),(.95,1.0,1.05),sh=.7); fu=M().line([(0,-.36),(0,.62)],.014).a(); B.cut(fu,.02)
    g=M().poly([(-.27,-.44),(-.31,-.53),(-.24,-.56),(0,-.52),(.24,-.56),(.31,-.53),(.27,-.44),(0,-.40)]).a(); B.add(g,bev(g,.04,.06),*GOLD); g=M().rect(-.036,-.82,.036,-.50,.02).a(); B.add(g,bev(g,.03,.04)+4*np.sin((Y+X*.8)*120),(.20,.03,.03),(.4,.2,.2)); g=M().circ(0,-.88,.075).a(); B.add(g,bev(g,.07,.07),*GOLD); g=M().circ(0,-.48,.045).a(); B.add(g,bev(g,.045,.09),(.6,.03,.04),(1,.6,.6))
    for x,ln in((-.05,.30),(.045,.24)): s=M().poly([(.60+x-.045,.98),(.60+x+.045,.98),(.60+x+.05,1.0+ln),(.60+x-.04,1.0+ln*.93)]).a(); B.add(s,s*3,(.66,.56,.38),(.1,.1,.08)); 
    for k in range(5): q=M().line([(.53,1.07+k*.035),(.67,1.075+k*.035)],.008).a(); B.A*=(1-.55*q)[...,None]
    sl=M().poly([(.60+math.cos(t)*(.115+.010*math.sin(t*5)+.006*math.cos(t*9)),.95+math.sin(t)*(.115+.010*math.sin(t*5))) for t in np.linspace(0,6.283,80)]).a(); B.add(sl,bev(sl,.035,.05)-.02*U*(np.hypot(X-.60,Y-.95)<.078),(.45,.025,.03),(.8,.35,.35)); q=M().poly(star(8,.055,.025,0,.60,.95)).a(); B.Z+=bev(q,.02,.02)
    B.frame(*GOLD).out('imperium',.55,4,30)
def swamp():
    B=Back((.135,.145,.125),(.12,.13,.11)); n=noise(3,9,5); B.Z+=n*26; 
    disc=M().circ(0,-.12,.80).a(); rg=M().ring(0,-.12,.86,.09).a(); B.add(rg,bev(rg,.04,.045)+n*12,(.22,.23,.19),(.2,.2,.18)); B.Z-=disc*(1-rg)*.05*U; B.A*=(1-.45*disc*(1-rg))[...,None]
    for i in range(28): t=i/28*2*math.pi; k=M().line([(math.sin(t)*.785,-.12-math.cos(t)*.785),(math.sin(t+(.09 if i%3 else -.06))*.845,-.12-math.cos(t+(.09 if i%3 else -.06))*.845)],.013).a(); B.cut(k,.02)
    q=np.exp(-((np.hypot(X-.22,Y+.42)/.215))**8); B.glow(q*(.55+.45*noise(8,14,3)),(.72,.92,.62),1.0,.03,.20,.15,.30)
    tr=M(); r=np.random.default_rng(34)
    def br(x,y,a,l,wd,dp):
        p=[(x,y)]; 
        for _ in range(3): a+=r.normal(0,.22); x+=math.sin(a)*l/3; y-=math.cos(a)*l/3; p.append((x,y))
        tr.tube(p,[wd,wd*.66]); 
        if dp: 
            for s in(-1,1): br(x,y,a+s*r.uniform(.30,.72),l*r.uniform(.62,.86),wd*.64,dp-1)
    br(-.05,.22,-.05,.30,.17,5)
    for s,e,k in((-1,.62,.60),(1,.55,.62),(-1,.30,.74),(1,.24,.76),(-1,.05,.80),(1,.80,.46),(-1,.80,.45)): tr.tube([(-.05,.16),(-.05+s*.08,.34),(-.03+s*e*.62,.40+.08*k),(s*e,k*.95)],[.17,.12,.07,.02])
    t=tr.a()*(np.hypot(X,Y+.12)<.80); B.add(t,bev(t,.045,.075)+4*np.sin(noise(4,40)*26),(.36,.30,.21),(.34,.30,.24),sh=.8)
    mo=sm(.54,.68,noise(31,8,4)+.20*sm(.4,1.3,np.hypot(X,Y*.8))-.22*sm(.84,.74,np.hypot(X,Y+.12))-.1*t); mz=noise(33,170,2); B.A=B.A*(1-mo[...,None]*.9)+np.array((.045,.20,.115))*(.5+1.1*mz)[...,None]*mo[...,None]*.9; B.Z+=mo*(mz*13+6); B.S*=(1-.8*mo)[...,None]
    for i in range(14): x,y=r.uniform(-.85,.85),r.uniform(-1.2,1.2); B.glow(np.exp(-((X-x)**2+(Y-y)**2)/.00014),(.85,1.0,.35),1.0,.012,.045,.9,.6)
    B.frame((.20,.21,.17),(.22,.22,.2),.09,.05,False).out('swamp',1.5,6,20,gain=1.25)
def coast():
    B=Back((.02,.10,.15),(.25,.42,.50)); d=Y*13+1.5*np.sin(X*5+Y*2)+noise(2,5,3)*2.2; wv=.5+.5*np.sin(d*2.0); B.Z+=wv**2*17+noise(4,24,3)*7; fo=sm(.90,.99,wv)*sm(.45,.62,noise(6,18,3)); B.A+=fo[...,None]*np.array((.50,.50,.44))+(wv**2*.05)[...,None]*np.array((1,.9,.35))
    f=M().ring(0,0,.88,.11).a(); B.add(f,bev(f,.05,.055),*BRASS)
    for i in range(72): t=i/72*2*math.pi; a,b=(.795,.86) if i%6==0 else(.815,.845); q=M().line([(math.sin(t)*a,-math.cos(t)*a),(math.sin(t)*b,-math.cos(t)*b)],.012 if i%6==0 else .007).a(); B.cut(q,.03); B.A*=(1-.6*q)[...,None]
    q=M().circ(0,0,.765).a(); B.add(q,q*0+noise(9,30,3)*2,(.62,.54,.38),(.10,.09,.07),sh=0); B.occ*=1-.55*q*sm(.62,.78,R)
    for r_ in(.70,.50,.26): c=M().ring(0,0,r_,.008).a(); B.A*=(1-.6*c)[...,None]
    def pt(n,rot,a,b,c1,c2):
        for i in range(n):
            t=rot+i/n*2*math.pi; tip=(math.sin(t)*a,-math.cos(t)*a)
            for s,c in((-1,c1),(1,c2)): e=t+s*math.pi/n*(.9 if n==4 else .8); m=M().poly([(0,0),(math.sin(e)*b,-math.cos(e)*b),tip]).a(); B.add(m,m*0+(.05*U*(1-R/a)+4)*(1.0),c,(.55,.5,.4),sh=.35)
    pt(8,math.pi/8,.52,.12,(.10,.22,.28),(.30,.42,.45)); pt(4,math.pi/4,.60,.15,(.06,.20,.28),(.26,.44,.50)); pt(4,0,.74,.17,(.40,.10,.06),(.72,.30,.14))
    c=M().circ(0,0,.095).a(); B.add(c,bev(c,.09,.10),*GOLD)
    for i in range(4):
        cx,cy=(-.70,.70)[i%2],(-1.10,1.10)[i//2]; q=M().poly(star(8,.13,.05,0,cx,cy)).a(); B.add(q,bev(q,.03,.04),*BRASS)
    q=M().rect(-1,-YM,1,YM,.09).a()*(1-M().rect(-.905,-YM+.095,.905,YM-.095,.05).a()); al=np.where(np.minimum(1-np.abs(X),YM-np.abs(Y))==1-np.abs(X),Y,X); de=np.minimum(1-np.abs(X),YM-np.abs(Y)); rp=.5+.5*np.sin((al*1.0+de*1.1)*52); B.add(q,bev(q,.047,.055)+rp*10,(.46,.35,.20),(.25,.2,.12)); B.A*=(1-.35*q*(rp<.25))[...,None]
    B.out('coast',.7,9,25,gain=1.05)
def table():
    B=Back((.17,.055,.035),(.20,.11,.08)); n=noise(3,120,3); B.Z+=n*10+noise(5,40,2)*5
    def gold(m,z=.010): m=G(m,.8); B.Z-=m*4; B.A=B.A*(1-m[...,None])+np.array(GOLD[0])[::-1]*1.1*m[...,None]*(.55+.6*noise(12,90,2))[...,None]; B.S=B.S*(1-m[...,None])+np.array(GOLD[1])[::-1]*m[...,None]
    for a,t in((.86,.016),(.81,.007),(.62,.010)): b=a+(YM-1); gold(M().rect(-a,-b,a,b,.03).a()*(1-M().rect(-a+t,-b+t,a-t,b-t,.025).a()))
    k=M()
    for i in range(15):
        y=-1.09+i*.156; s=1 if i%2 else -1; k.tube([(.715-s*.05,y-.07),(.715+s*.045,y-.02),(.715+s*.02,y+.03),(.715-s*.02,y+.005)],[.012,.016,.012,.010]); k.circ(.715-s*.035,y+.02,.013)
    for i in range(7):
        x=-.0+i*.095; s=1 if i%2 else -1; 
        for yy_ in(-1.10,1.10): k.tube([(x-.05,yy_-s*.05),(x,yy_+s*.045),(x+.04,yy_+s*.02),(x+.01,yy_-s*.02)],[.012,.016,.012,.010])
    gold(k.a(True))
    k=M()
    for i in range(8):
        t=i/8*2*math.pi; f=lambda r_,o:(math.sin(t+o)*r_*.86,-math.cos(t+o)*r_*1.25)
        k.tube([f(.30,0),f(.42,.22),f(.52,.14),f(.50,.0),f(.44,.05)],[.018,.022,.016,.012]); k.tube([f(.30,0),f(.42,-.22),f(.52,-.14),f(.50,.0),f(.44,-.05)],[.018,.022,.016,.012]); k.tube([f(.52,0),f(.64,0)],[.03,.004]); k.circ(*f(.60,.20),.014)
    gold(k.a()); 
    for i in range(2):
        for j in(-1,1): c=M().poly([(1.0,j*YM),(1.0,j*(YM-.42)),(.93,j*(YM-.36)),(.86,j*(YM-.22)),(.78,j*(YM-.14)),(.64,j*(YM-.07)),(.58,j*YM)]).a(True); 
    c=np.maximum.reduce([M().poly([(1.0,j*YM),(1.0,j*(YM-.42)),(.93,j*(YM-.36)),(.86,j*(YM-.22)),(.78,j*(YM-.14)),(.64,j*(YM-.07)),(.58,j*YM)]).a(True) for j in(-1,1)]); B.add(c,bev(c,.03,.05),*BRASS)
    for j in(-1,1): q=M().circ(.89,j*(YM-.11),.028).a(True); B.add(q,bev(q,.028,.09),*GOLD,sh=.3)
    o=M().circ(0,0,.27,.36).a(); B.add(o,bev(o,.05,.06),*GOLD); o=M().circ(0,0,.20,.28).a(); q=np.hypot(X/.20,Y/.28); B.add(o,np.sqrt(np.clip(1-q*q,0,1))*.12*U,(.42,.10,.012),(1,.85,.6),sh=0); B.E+=(o*np.exp(-((X-.05)**2/.010+(Y-.12)**2/.014)))[...,None]*np.array((.04,.34,.95))*.9+(o*np.exp(-((X+.07)**2/.0012+(Y+.12)**2/.003)))[...,None]*.8
    for i in range(12): t=i/12*2*math.pi; q=M().circ(math.sin(t)*.235,-math.cos(t)*.32,.017).a(); B.add(q,bev(q,.017,.09),*GOLD,sh=.2)
    B.out('table',.8,10,45,gain=1.2)
def cats():
    im=cv2.imread('/home/claude/cat/catsW.png').astype(np.float32)/255; q=im[330:330+int(480*H/W)//1,480:960]; q=cv2.resize(cv2.rotate(im[180:660,400:1070],cv2.ROTATE_90_CLOCKWISE),(w,h),interpolation=cv2.INTER_CUBIC); B=Back((.2,.1,.05),(.10,.07,.05)); B.A=np.clip(q*1.55,0,1); B.Z+=G(q.mean(2),1.2)*60
    # round pillow with a stitched edge
    p=M().poly([(math.cos(t)*(.86+.014*math.cos(t*16)),math.sin(t)*(.86+.014*math.cos(t*16))) for t in np.linspace(0,6.2832,400)]).a(); B.add(p,bev(p,.34,.13)+3.5*np.sin(T*16)*sm(.4,.8,R)*3+noise(6,240)*4,(.46,.13,.17),(.30,.16,.16),sh=.8); s=((np.abs(R-.765)<.010)&((T/(2*math.pi)*60)%1<.6)).astype(np.float32); B.A=B.A*(1-s[...,None])+np.array((.60,.78,.92))*s[...,None]
    def paw(cx,cy,s,a):
        k=M(); ca,sa=math.cos(a),math.sin(a)
        for dx,dy,rx,ry in((0,.25,.42,.33),(-.50,-.18,.17,.22),(-.19,-.48,.17,.24),(.19,-.48,.17,.24),(.50,-.18,.17,.22)): k.circ(cx+(dx*ca-dy*sa)*s,cy+(dx*sa+dy*ca)*s,rx*s,ry*s)
        return k.a()
    for x,y,a in((-.60,-1.05,-.45),(.60,-1.05,.45),(-.60,1.05,-2.7),(.60,1.05,2.7)): m=paw(x,y,.20,a); B.add(m,bev(m,.03,.04),*GOLD,sh=.5)
    # wool around the edge
    al=np.where(1-np.abs(X)<YM-np.abs(Y),Y,X); de=np.minimum(1-np.abs(X),YM-np.abs(Y)); m=M().rect(-1,-YM,1,YM,.09).a()*(1-M().rect(-.90,-YM+.10,.90,YM-.10,.07).a()); st=np.sin((al+de*.9)*58)*.5+.5; m2=np.abs(((de/.05)%1)-.5)*2; B.add(m,(np.sqrt(np.clip(1-m2**2,0,1))*.035*U+st*7),(.62,.20,.36),(.20,.10,.14)); B.A*=(1-.30*m*(st<.3))[...,None]
    c=cv2.resize(np.load('/home/claude/cat/ginger.npy'),(int(w*.98),int(w*.98)),interpolation=cv2.INTER_CUBIC); B.cat=c; B.out('cats0',.4,5,8,gain=1.15)
    b=cv2.imread('cats0.png',cv2.IMREAD_UNCHANGED).astype(np.float32)/255; c=cv2.resize(c,(int(W*.83),)*2,interpolation=cv2.INTER_AREA); n=c.shape[0]; x0=(W-n)//2; y0=(H-n)//2-4; a=np.zeros((H,W)); a[y0:y0+n,x0:x0+n]=c[...,3]; sh=1-(1-.60*G(np.roll(a,(10,5),(0,1)),8))*(1-.35*G(np.roll(a,(18,9),(0,1)),20)); b[...,:3]*=(1-sh)[...,None]; b[y0:y0+n,x0:x0+n,:3]=b[y0:y0+n,x0:x0+n,:3]*(1-c[...,3:])+c[...,:3]; cv2.imwrite('cats.png',(np.clip(b,0,1)*255).astype(np.uint8)); print('cats')
ALL=[necron,tyranid,chaos,imperium,cats,swamp,coast,table]
if __name__=='__main__':
    import multiprocessing as mp, sys
    L=[f for f in ALL if len(sys.argv)<2 or f.__name__ in sys.argv[1]]; ps=[mp.Process(target=f) for f in L]; [p.start() for p in ps]; [p.join() for p in ps]
    o=Image.new('RGB',(4*300+20,2*420+20),(24,24,24))
    for k,f in enumerate(ALL): i=Image.open(f.__name__+'.png').convert('RGBA').resize((290,404),Image.LANCZOS); o.paste(i,(10+k%4*300,10+k//4*420),i)
    o.save('magic.jpg',quality=93)
