from rel import *
F='/home/claude/deckscan/fonts/'; import os
from fontTools.ttLib import TTFont
for n in('tektur-700','rajdhani-700'):
    if not os.path.exists(n+'.ttf'): f=TTFont(F+n+'.woff2'); f.flavor=None; f.save(n+'.ttf')
TK='tektur-700.ttf'; RJ='rajdhani-700.ttf'; JP=('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',0); JB=('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc',0)
YEL=(.99,.86,.02); RED=(1,.05,.10); CY=(.02,.85,.98)
def chip(B,col,seed,k=.45,keep=0):   # paint worn off at edges and in patches
    n=noise(seed,16,5); e=G(np.abs(G(B.Z,1)-G(B.Z,7)),2)/12; m=sm(.60,.66,n+np.clip(e,0,.16)*k*2)*(1-.85*np.asarray(keep)); B.A=B.A*(1-m[...,None])+np.array(col)[::-1]*m[...,None]; B.S+=(m*.35)[...,None]; B.Z-=m*3
def cpx():
    B=Back((.80,.66,.015),(.30,.28,.16)); r=np.random.default_rng(3)
    for a in([(-.92,-1.3),(.35,-1.3),(.48,-1.17),(.92,-1.17),(.92,-.98),(-.92,-.98)],[(-.92,.98),(.10,.98),(.24,1.12),(.92,1.12),(.92,1.31),(-.92,1.31)]): m=M().poly(a).a(); B.add(m,bev(m,.02,.03),(.04,.04,.045),(.35,.36,.38))
    hz=M(); 
    for i in range(9): hz.poly([(-.88+i*.13,1.16),(-.82+i*.13,1.16),(-.90+i*.13,1.28),(-.96+i*.13,1.28)])
    m=hz.a()*(X<.12)*(X>-.90); B.A=B.A*(1-m[...,None])+np.array((.015,.62,.76))*m[...,None]
    t=M().text('NO FUTURE',-.28,-1.075,.17,TK).a(); B.A=B.A*(1-t[...,None])+np.array((.02,.80,.95))*t[...,None]
    # helmet with a slit of light
    he=[(0,-.80),(.30,-.78),(.52,-.60),(.60,-.30),(.60,.04),(.53,.30),(.40,.54),(.22,.74),(.0,.80)]; m=M().poly(he+[(-x,y) for x,y in he[::-1]]).a(); B.add(m,bev(m,.30,.20),(.035,.037,.042),(.72,.76,.80),sh=.9)
    for a in([(.10,-.78),(.27,-.74),(.17,-.36),(.06,-.36)],[(.36,.16),(.56,.10),(.50,.30),(.38,.50),(.30,.42)],[(.07,.24),(.24,.20),(.20,.62),(.07,.70)]): q=M().poly(a).a(True); B.add(q,B.Z*0+G(B.Z,9)+bev(q,.018,.028),(.055,.058,.065),(.80,.85,.9),sh=.5)
    v=M().poly([(0,-.21),(.50,-.29),(.55,-.10),(.40,.06),(.10,.07),(0,.02)]).a(True); B.add(v,G(B.Z,12)-.02*U,(.01,.01,.012),(1.0,1.05,1.1),sh=0)
    ln=M().poly([(0,-.115),(.49,-.185),(.51,-.115),(.38,-.035),(0,-.055)]).a(True); g=ln*(.55+.45*(np.sin(Y*330)>-.2)); B.glow(g,RED,1.7,.022,.14,1.0,.9); 
    for sx,c in((-1,CY),(1,YEL)): q=M().circ(sx*.545,.0,.030).a(); B.glow(q,c,1.6,.02,.06,1,.6)
    for sx in(-1,1): q=M().tube([(sx*.42,.52),(sx*.66,.66),(sx*.62,.92),(sx*.80,1.02)],[.06,.055,.05,.05]).a(); B.add(q,bev(q,.028,.04)+4*np.sin((Y+X*sx*.4)*110),(.10,.10,.11),(.5,.5,.5))
    chip(B,(.17,.16,.15),11,.9,M().rect(-.80,-1.19,.40,-.97).a())
    b=r.integers(1,4,34); x=.30
    for k,wd in enumerate(b): 
        if k%2==0 and x<.88: q=M().rect(x,1.16,x+wd*.007,1.27).a(); B.A=B.A*(1-q[...,None])+np.array((.02,.72,.86))*q[...,None]
        x+=wd*.0095
    B.out('cp',1.0,12,130,gain=1.12)
def arasaka():
    B=Back((.030,.010,.012),(.62,.50,.50),34); s=.23; row=np.floor((Y+YM)/(s*.5)); d=np.full((h,w),9.,np.float32); 
    best=np.zeros((h,w),np.float32); done=np.zeros((h,w),bool)   # seigaiha: fans, front rows over back rows
    for k in range(27,-2,-1):
        cy=-YM+k*s*.5; cx=(np.floor((X+(k%2)*s)/(2*s))*2+1)*s-(k%2)*s; q=np.hypot(X-cx,Y-cy)/s; m=(q<1)&(Y<=cy)&~done; best[m]=q[m]; done|=m
    rg=.5+.5*np.cos(best*2*math.pi*3.5); B.Z+=rg*13+(1-best)*18; ed=sm(.90,.96,best); B.A=B.A*(1-ed[...,None])+np.array((.04,.035,.30))*ed[...,None]
    m=M().circ(0,-.14,.66).a(); B.add(m,bev(m,.10,.085),(.62,.012,.03),(.95,.55,.50),sh=.9); q=M().ring(0,-.14,.735,.03).a(); B.add(q,bev(q,.015,.03),*GOLD)
    for t,y in(('荒',-.40),('坂',.14)): g=M().text(t,0,y,.56,JP).a(); B.add(g,B.Z.max()*0+bev(m,.10,.085)*0+bev(g,.030,.055),(.66,.45,.15),(1.05,.80,.38),sh=.75)
    m=M().rect(-.52,.86,.52,1.05).a(); B.add(m,bev(m,.02,.035),*GOLD); m=M().rect(-.49,.885,.49,1.025).a(); B.add(m,m*4,(.02,.01,.012),(.5,.4,.4),sh=0); t=M().text('ARASAKA',0,.952,.13,TK).a(); B.glow(t,RED,1.25,.012,.06,.6,.5)
    for y in(-1.12,1.18): q=M().line([(-.80,y),(.80,y)],.012).a(); B.glow(q,RED,1.2,.02,.08,.8,.6)
    B.frame((.055,.012,.016),(.75,.45,.42)); B.out('arasaka',.25,3,24,amb=.24,gain=1.2)
def militech():
    B=Back((.15,.18,.085),(.18,.19,.14)); 
    P=([(-.90,-1.30),(.90,-1.30),(.90,-.86),(.50,-.62),(-.50,-.62),(-.90,-.86)],[(-.90,-.78),(-.52,-.54),(-.52,.44),(-.90,.68)],[(.90,-.78),(.52,-.54),(.52,.44),(.90,.68)],[(-.44,-.54),(.44,-.54),(.44,.46),(0,.74),(-.44,.46)],[(-.90,.78),(-.48,.53),(0,.83),(.48,.53),(.90,.78),(.90,1.30),(-.90,1.30)]); B.A*=.35
    for i,p in enumerate(P): m=M().poly(p).a(); B.add(m,bev(m,.035,.06),[(.205,.25,.115),(.165,.20,.095),(.165,.20,.095),(.115,.135,.075),(.205,.25,.115)][i],(.26,.27,.2),sh=.8)
    for i in range(4): y=-.40+i*.235; q=M().poly([(-.33,y),(0,y+.20),(.33,y),(.33,y+.115),(0,y+.315),(-.33,y+.115)]).a(); B.add(q,bev(q,.02,.045),(.80,.62,.10) if i<3 else (.70,.10,.05),(.45,.4,.25),sh=.55)
    for x,y in((-.80,-1.20),(.80,-1.20),(-.80,-.93),(.80,-.93),(-.71,-.52),(.71,-.52),(-.71,.40),(.71,.40),(-.80,.88),(.80,.88),(-.80,1.20),(.80,1.20)): q=M().poly([(x+.052*math.cos(a),y+.052*math.sin(a)) for a in np.arange(6)*math.pi/3+.4]).a(True) if x>0 else 0*X; 
    q=M()
    for x,y in((.80,-1.20),(.80,-.93),(.71,-.52),(.71,.40),(.80,.88),(.80,1.20)): q.poly([(x+.055*math.cos(a),y+.055*math.sin(a)) for a in np.arange(6)*math.pi/3+.4])
    q=q.a(True); B.add(q,bev(q,.02,.09),*STEEL,sh=.8)
    t=M().text('MILITECH',0,-1.02,.27,TK); 
    t=t.a(); st=(np.abs(((X+.0)*U%(1))-0)>=0); B.A=B.A*(1-.9*t[...,None])+np.array((.62,.78,.80))*.9*t[...,None]; t=M().text('PROPERTY OF THE NUSA',0,1.17,.085,RJ).a(); B.A=B.A*(1-t[...,None])+np.array((.55,.70,.72))*t[...,None]
    hz=(((X+Y)*7)%1<.5)*(np.abs(Y-1.02)<.055)*(np.abs(X)<.66); B.A=B.A*(1-hz[...,None])+np.array((.07,.55,.78))*hz[...,None]; hz=(((X+Y)*7)%1>=.5)*(np.abs(Y-1.02)<.055)*(np.abs(X)<.66); B.A*=(1-.85*hz)[...,None]
    chip(B,(.20,.19,.18),21,.9,M().rect(-.70,-1.16,.70,-.88).a())
    for x,y,a in((-.24,.02,.062),(.30,-.22,.05),(.66,.10,.055),(-.62,-1.12,.045),(.16,.98,.05)): q=np.hypot(X-x,Y-y)/a; B.Z-=np.exp(-(q/.75)**4)*.07*U; B.Z+=np.exp(-((q-1.05)/.22)**2)*.018*U; k=np.exp(-(q/1.25)**6)*(.6+.4*noise(5,60)); B.A=B.A*(1-k[...,None])+np.array((.30,.30,.30))*k[...,None]; B.S+=k[...,None]*.5; B.A*=(1-.85*np.exp(-(q/.5)**2))[...,None]
    q=M().circ(.0,-.75,.03).a(); B.glow(q,(1,.3,.05),1.6,.02,.07,1,.7)
    B.out('militech',1.3,6,170,gain=1.22)
def netwatch():
    B=Back((.015,.035,.085),(.22,.40,.66)); s=.125; qx=X/s; qy=Y/s; a=np.stack([qx/1.732,qy]); 
    def hexd(px,py): px=np.abs(px);py=np.abs(py); return np.maximum(px*.5+py*.866,px)
    sx,sy=1.0,1.732; ax=(qx/1.0)%(2*sx)-sx; ay=(qy)%(2*sy)-sy; bx=((qx+sx))%(2*sx)-sx; by=((qy+sy))%(2*sy)-sy; m=ax*ax+ay*ay<bx*bx+by*by; hx=np.where(m,ax,bx); hy=np.where(m,ay,by); d=hexd(hx,hy); cid=np.round((qx-hx)*3.1+(qy-hy)*7.7).astype(int); rr=np.random.default_rng(5).random(4000); rv=rr[(cid*37)%4000].astype(np.float32)
    B.Z+=sm(1.0,.80,d)*(.022+.035*rv)*U; B.A*=(.6+1.0*rv)[...,None]; lit=(rv>.90)*sm(.86,.76,d); B.glow(lit*(R>.6),(.10,.50,1.0),.60,.02,.10,.35,.35); gp=sm(.955,.995,d); B.glow(gp*.6*sm(1.5,.4,R),(.08,.45,1.0),.7,.012,.06,.2,.2)
    r=np.random.default_rng(8); t=M()
    for i in range(20):
        an=i/20*2*math.pi; p=[(math.cos(an)*.60,math.sin(an)*.60)]; l=r.uniform(.08,.22); p.append((math.cos(an)*(.60+l),math.sin(an)*(.60+l))); k=r.choice((-1,1)); p.append((p[-1][0]+math.cos(an+k*.8)*.10,p[-1][1]+math.sin(an+k*.8)*.10)); p.append((p[-1][0]+math.cos(an)*.12,p[-1][1]+math.sin(an)*.12)); t.line(p,.014); t.circ(*p[-1],.024)
    B.glow(t.a(),(.25,.75,1.0),1.0,.014,.07,.6,.5)
    m=M().circ(0,0,.60).a(); B.add(m,bev(m,.05,.06),(.10,.13,.17),(.70,.82,.95),sh=.9); m=M().ring(0,0,.50,.05).a(); B.add(m,bev(m,.025,.09),*STEEL)
    for i in range(12): t_=i/12*2*math.pi; q=M().poly([(math.cos(t_-.07)*.52,math.sin(t_-.07)*.52),(math.cos(t_-.05)*.585,math.sin(t_-.05)*.585),(math.cos(t_+.05)*.585,math.sin(t_+.05)*.585),(math.cos(t_+.07)*.52,math.sin(t_+.07)*.52)]).a(); B.glow(q,(.2,.7,1.0) if i%3 else (1,.12,.15),.95,.012,.05,.5,.3)
    IN=(R<.45); q=R/.45; fib=.5+.5*np.sin(T*36+np.sin(R*40)*1.2); ir=IN*sm(.36,.42,q)*sm(1.0,.93,q); B.add(IN.astype(np.float32),np.sqrt(np.clip(1-q*q*.8,0,1))*.15*U,(.01,.03,.07),(1.1,1.15,1.2),sh=0); seg=((T/(2*math.pi)*48)%1<.7)*(np.abs(q-.68)<.03)+(np.abs(q-.44)<.018)+((T/(2*math.pi)*8+.1)%1<.72)*(np.abs(q-.86)<.022); B.E+=(ir*(.25+.6*fib)*sm(1.05,.4,q))[...,None]*np.array((1.0,.55,.10))*.85; B.glow(seg.astype(np.float32)*IN,(.45,.9,1.0),.9,.008,.05,.4,.35); pu=np.exp(-(q/.20)**4); B.glow(pu,(1.0,.10,.12),1.5,.03,.16,.8,.9); B.E+=np.exp(-((X+.14)**2/.006+(Y+.18)**2/.003))[...,None]*.6
    p=M().rect(-.50,1.00,.50,1.19,.02).a(); B.add(p,bev(p,.02,.035),(.05,.07,.10),(.6,.7,.85)); t=M().text('NETWATCH',0,1.092,.145,TK).a(); B.glow(t,(.35,.85,1.0),1.1,.01,.05,.4,.35)
    p=M().rect(-.62,-1.19,.62,-1.02,.02).a(); B.add(p,bev(p,.02,.035),(.05,.07,.10),(.6,.7,.85)); t=M().text('BEYOND THE BLACKWALL',0,-1.107,.090,RJ).a(); B.glow(t,(1.0,.16,.18),1.1,.01,.05,.4,.35)
    B.frame((.10,.13,.17),(.65,.78,.95)).out('netwatch',.5,5,40,gain=1.15)
def kangtao():
    B=Back((.02,.018,.015),(.3,.25,.12)); s=.155; done=np.zeros((h,w),bool); q0=np.zeros((h,w),np.float32); ky=q0.copy(); idv=q0.copy(); rv=np.random.default_rng(3).random(999)
    for k in range(-1,44):   # dragon scales, upper rows over lower rows
        cy=-YM+k*s*.62-.05; fx=np.floor((X+(k%2)*s*.5)/s); cx=(fx+.5)*s-(k%2)*s*.5; dx=(X-cx)/(s*.56); dy=(Y-cy)/(s*1.05); q=np.hypot(dx,np.clip(dy,0,9)); m=(q<1)&(dy>-1.2)&~done; q0[m]=q[m]; ky[m]=dy[m]; idv[m]=rv[((fx*31+k*17).astype(int)%999)][m]; ax_=np.abs(dx); B.Z[m]=(np.sqrt(np.clip(1-q[m]**2*.85,0,1))*.050*U+ky[m]*.045*U-ax_[m]*.012*U); done|=m
    B.A=np.array(GOLD[0])[::-1]*(.55+.65*idv)[...,None]*(1-.55*sm(.80,.97,q0))[...,None]; B.S=np.array(GOLD[1])[::-1]*(.55+.4*idv)[...,None]
    sa=np.abs((X*.66+Y*.44)/.793)<.0; 
    m=M().poly([(-1,-.36),(1,-.70),(1,.36),(-1,.70)]).a(); B.add(m,bev(m,.03,.05),(.022,.020,.022),(.55,.5,.45),sh=.9)
    for o in(.075,): q=M().line([(-1,-.36+o),(1,-.70+o)],.018); q.line([(-1,.70-o),(1,.36-o)],.018); q=q.a(); B.add(q,B.Z*0+bev(m,.03,.05)+bev(q,.009,.012),*GOLD,sh=.2)
    c=M().circ(0,0,.44).a(); B.add(c,bev(c,.05,.075),*GOLD); c=M().circ(0,0,.385).a(); B.add(c,c*.05*U+3*np.sin(R*150),(.60,.02,.02),(.7,.3,.25),sh=0)
    for t,x in(('康',-.165),('陶',.165)): g=M().text(t,x,-.01,.33,JB).a(); B.add(g,g*.05*U+bev(g,.02,.04),(.74,.52,.18),(1.1,.85,.4),sh=.7)
    for k,(x0,x1) in enumerate(((-.98,-.50),(.50,.98))):   # smart bullets bending to their target
        for j in range(3): y=(-.05 if k==0 else -.14)+j*.10-(k*.03); q=M().tube([(x0,y+.10),((x0+x1)/2,y+(.04 if j!=1 else .06)),(x1,y)] if k==0 else [(x1,y-.02),((x0+x1)/2,y+.02),(x0,y+.10)],.014).a(); B.glow(q,(1,.62,.08),.95,.012,.05,.5,.4)
    t=M().text('KANG TAO',0,.485,.12,TK,rot=0).a(); B.glow(t,(1,.72,.20),1.0,.01,.05,.35,.3)
    B.frame((.05,.045,.04),(.7,.6,.4)).out('kangtao',.6,7,50,gain=1.12)
def nightcity():
    r=np.random.default_rng(19); PK=np.array((.62,.10,1.0)); CYB=np.array((1.0,.80,.08)); YB=np.array((.10,.72,1.0)); im=np.zeros((h,w,3),np.float32); hz=.52
    sky=np.clip((Y+YM)/(hz+YM),0,1); im+=np.array((.16,.035,.075))*(1-sky)[...,None]+np.array((.42,.13,.62))*(sky**2.2)[...,None]; cl=noise(4,5,5); im*=(.55+.9*cl)[...,None]
    q=np.hypot(X-.08,Y+.52); mo=sm(.43,.424,q)*(1-((np.abs(((Y+.52)/.085)%1-.5)<np.clip((Y+.50)*.55,0,.42))&(Y>-.5))); im+=mo[...,None]*(np.array((.25,.55,1.0))*sm(.1,-.95,Y)[...,None]+np.array((.55,.12,1.0))*sm(-.95,.1,Y)[...,None])*1.0+np.exp(-(q/.62)**2)[...,None]*PK*.20
    for L_ in range(4):
        x=-1.1; fog=np.array((.50,.14,.52))*(.50-.13*L_); 
        while x<1.1:
            wd=r.uniform(.10,.24)*(1+.22*L_); top=hz-r.uniform(.45,1.25)*(1.0-.17*L_)*(1.15-.35*abs(x+wd/2)); m=M().rect(x,top,x+wd,hz+.05)
            if r.random()<.6: m.rect(x+wd*.2,top-r.uniform(.03,.10),x+wd*r.uniform(.6,.9),top+.02)
            if r.random()<.5: xx_=x+wd*r.uniform(.3,.7); m.line([(xx_,top-.18),(xx_,top)],.006)
            m=(m.a()>.5); im[m]=(np.array((.030,.012,.022))*(1+L_*.1)+fog*np.clip(1-(hz-Y[m])*.25,0.35,1)[:,None]*.55)
            cw=.020+.004*L_; ch=.030+.004*L_; gx=np.floor((X-x)/cw); gy=np.floor((Y-top)/ch); hs=np.random.default_rng(int(r.integers(1e9))).random((200,80)); v=hs[np.clip(gy,0,199).astype(int),np.clip(gx,0,79).astype(int)]; on=m&(((X-x)/cw%1)>.32)&(((Y-top)/ch%1)>.42)&(v>.60)&(Y>top+.03)&(X>x+.012)&(X<x+wd-.012); c=[YB*.9+.05,CYB*.8,PK*.9][r.choice(3,p=(.5,.3,.2))]; im[on]+=c*(.25+1.0*(v[on]-.6)/.4)[:,None]*(.45+.17*L_)
            if L_>=2 and r.random()<.62:
                c=[PK,CYB,YB,np.array((.15,.10,1.0))][r.integers(4)]; vx=x+wd*r.uniform(.18,.55); s=M(); word=['酒','電脳','夜市','拉麺','刀','義体','薬','賭'][r.integers(8)]; sz=.10+.02*L_; y0=top+r.uniform(.10,.24); s.rect(vx-sz*.62,y0-sz*.70,vx+sz*.62,y0+sz*1.05*(len(word)-1)+sz*.70,.01); bx=s.a(); g=M(); 
                for k,ch_ in enumerate(word): g.text(ch_,vx,y0+k*sz*1.05,sz*.95,JB)
                ed=bx-(cv2.erode(bx,np.ones((7,7)))); im=im*(1-bx[...,None]*.9)+np.array((.02,.01,.02))*bx[...,None]; e=(ed+g.a())*(bx>0); im+=e[...,None]*c*1.7+G(e,.018*U)[...,None]*c*1.0+G(e,.09*U)[...,None]*c*.8
            x+=wd*r.uniform(.72,1.02)
        im+=np.exp(-((Y-hz)/.20)**2)[...,None]*PK*.05
    up=np.clip(2*(hz*U+h/2)-yy+ (noise(8,60)-.5)*26*(yy-(hz*U+h/2))/(h*.3),0,h-1).astype(np.float32); rf=cv2.remap(im,(xx+(noise(9,40,2)-.5)*46*np.clip((Y-hz)*2,0,1)).astype(np.float32),up,cv2.INTER_LINEAR); rf=cv2.blur(rf,(3,61)); wa=sm(hz-.004,hz+.006,Y); im=im*(1-wa[...,None])+(rf*.75+np.array((.03,.008,.015)))*wa[...,None]
    for i in range(420): x,y=int(r.uniform(0,w)),int(r.uniform(-.05,1)*h); l=r.uniform(18,70); cv2.line(im,(x,y),(int(x-l*.12),int(y+l)),tuple((im[min(h-1,max(0,y)),x]*1.0+np.array((.16,.12,.14))*r.uniform(.3,1)).tolist()),1,cv2.LINE_AA)
    p=M().poly([(-.72,1.0),(.60,1.0),(.72,1.08),(.72,1.27),(-.60,1.27),(-.72,1.19)]).a(); im=im*(1-.86*p[...,None]); t=M().text('NIGHT CITY',0,1.133,.205,TK).a(); 
    im+=np.roll(t,-5,1)[...,None]*CYB*.8+np.roll(t,5,1)[...,None]*PK*1.0+t[...,None]*.7+G(t,.03*U)[...,None]*PK*.6
    B=Back((0,0,0),(0,0,0)); B.E=im.astype(np.float32); m=M().rect(-1,-YM,1,YM,.09).a()*(1-M().rect(-.925,-YM+.075,.925,YM-.075,.05).a()); B.add(m,bev(m,.034,.035),(.10,.075,.12),(.75,.55,.85)); q=M().rect(-.915,-YM+.085,.915,YM-.085,.045).a()*(1-M().rect(-.90,-YM+.10,.90,YM-.10,.04).a()); B.glow(q,(1,.10,.62),.9,.012,.05,.5,.4); B.out('nightcity',.3,3,10)
ALL=[cpx,arasaka,militech,netwatch,kangtao,nightcity]
if __name__=='__main__':
    import multiprocessing as mp, sys
    L=[f for f in ALL if len(sys.argv)<2 or f.__name__ in sys.argv[1]]; ps=[mp.Process(target=f) for f in L]; [p.start() for p in ps]; [p.join() for p in ps]
    o=Image.new('RGB',(3*400+20,2*560+20),(24,24,24))
    for k,n in enumerate(('cp','arasaka','militech','netwatch','kangtao','nightcity')): i=Image.open(n+'.png').convert('RGBA').resize((390,543),Image.LANCZOS); o.paste(i,(10+k%3*400,10+k//3*560),i)
    o.save('cp.jpg',quality=93)
