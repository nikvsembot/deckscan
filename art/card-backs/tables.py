from rel import *
import sys
o_='W' if w>h else 'P'; XM=w/2/U; YM_=h/2/U; Rn=np.hypot(X/XM,Y/YM_); ED=sm(.45,1.15,Rn)
JP=('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',0); JB=('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc',0)
def fin(B,name,k=(.42,1.0),**a):   # calm and dark in the middle, where the cards lie
    B.S*=(.35+.65*ED)[...,None]; B.out('/tmp/_t',**a); i=np.asarray(Image.open('/tmp/_t.png').convert('RGB')).astype(np.float32)/255; e=cv2.resize(ED,(W,H)); i=i*(k[0]+(k[1]-k[0])*e)[...,None]; Image.fromarray((np.clip(i,0,1)*255).astype(np.uint8)).save(f't_{name}{o_}.png'); print(name,o_)
def arasaka():
    B=Back((.055,.012,.016),(.55,.35,.36),30); s=.20; best=np.zeros((h,w),np.float32); done=np.zeros((h,w),bool)
    for k in range(int(2*YM_/(s*.5))+4,-2,-1):
        cy=-YM_+k*s*.5; cx=(np.floor((X+(k%2)*s)/(2*s))*2+1)*s-(k%2)*s; q=np.hypot(X-cx,Y-cy)/s; m=(q<1)&(Y<=cy)&~done; best[m]=q[m]; done|=m
    B.Z+=(.5+.5*np.cos(best*2*math.pi*3.5))*6*S+(1-best)*9*S; e=sm(.90,.96,best); B.A=B.A*(1-e[...,None])+np.array((.05,.04,.42))*e[...,None]
    for a in((-XM*.93,),(XM*.93,)): q=M().line([(a[0],-YM_*.9),(a[0],YM_*.9)],.012).a(); B.glow(q,(1,.05,.10),1.1,.02,.16,.8,.55)
    cx,cy=(XM*.80,-YM_*.62) if o_=='W' else (XM*.62,-YM_*.80); m=M().circ(cx,cy,.46).a(); B.add(m,bev(m,.10,.07),(.58,.012,.03),(.8,.4,.38),sh=.9); q=M().ring(cx,cy,.53,.022).a(); B.add(q,bev(q,.011,.02),*GOLD)
    for t,d in(('荒',-.17),('坂',.20)): g=M().text(t,cx,cy+d,.38,JP).a(); B.add(g,bev(m,.10,.07)*0+bev(g,.02,.04)+.05*U,(.66,.45,.15),(1.05,.80,.38),sh=.7)
    fin(B,'arasaka',wear=.3,seed=3,scr=60,amb=.22,gain=1.15)
def badlands():
    B=Back((.26,.115,.05),(.20,.13,.09)); r=np.random.default_rng(4); st=.62; ny_=int(YM_/st)+2; nx_=int(XM/.9)+2
    for j in range(-ny_,ny_+1):
        for i in range(-nx_,nx_+1):
            x=i*1.25+(.31 if j%3==0 else -.22 if j%3==1 else .05); y=j*st; m=M().poly([(x-.61,y-.24),(x-.55,y-.30),(x+.61,y-.30),(x+.61,y+.24),(x+.55,y+.30),(x-.61,y+.30)]).a()
            if m.max()<.5: continue
            B.add(m,bev(m,.02,.03)+r.uniform(0,5),np.array((.30,.135,.06))*r.uniform(.6,1.15),(.22,.15,.10),sh=.7); q=M()
            for a in(-.50,-.17,.17,.50):
                for b in(-.255,.255): q.circ(x+a,y+b,.017)
            q=q.a(); B.add(q,bev(m,.02,.03)+bev(q,.017,.030),(.24,.12,.06),(.4,.3,.22),sh=.4)
    n=noise(5,9,5); ru=sm(.48,.66,n); B.A=B.A*(1-ru[...,None]*.75)+np.array((.03,.17,.46))*(.5+noise(6,120,2))[...,None]*ru[...,None]*.75; B.Z+=ru*noise(7,160,2)*12*S; pa=sm(.60,.64,noise(8,5,4)); B.A=B.A*(1-pa[...,None]*.8)+np.array((.36,.40,.12))*pa[...,None]*.8*.8
    sa=np.clip(sm(.52,.80,noise(12,4,4)+.42*ED-.12)+0,0,1); rp=.5+.5*np.sin((Y*1.0+X*.35)*46+noise(13,8,3)*16); B.A=B.A*(1-sa[...,None])+np.array((.25,.46,.68))*(.75+.3*noise(14,200))[...,None]*sa[...,None]; B.Z=B.Z*(1-sa*.8)+sa*(rp*5*S+14*S); B.S*=(1-.9*sa)[...,None]
    fin(B,'badlands',(.34,.98),wear=1.1,seed=8,scr=160,gain=1.05)
def matrix():
    B=Back((.020,.055,.040),(.18,.30,.24)); r=np.random.default_rng(6); GR=(.12,1.0,.42); n=noise(3,70,2); B.Z+=n*3; tr=np.zeros((h,w),np.float32); li=tr.copy()
    t=M(); tl=M()
    for i in range(int(150*XM*YM_)):
        x=round(r.uniform(-XM,XM)/.05)*.05; y=round(r.uniform(-YM_,YM_)/.05)*.05; d=r.integers(8); p=[(x,y)]
        for k in range(r.integers(2,5)): l=r.uniform(.08,.42); a=d*math.pi/4; x+=math.cos(a)*l; y+=math.sin(a)*l; p.append((x,y)); d+=r.choice((-1,1))
        g=tl if r.random()<.22 else t; 
        for o in range(r.integers(1,4)): g.line([(a+o*.026,b+o*.012) for a,b in p],.010)
        g.circ(*p[0],.016); g.circ(*p[-1],.016)
    tr=t.a(); li=tl.a(); B.Z+=G(tr,1)*4*S; B.A+=tr[...,None]*np.array((.05,.10,.03)); 
    for i in range(int(17*XM*YM_)):
        x,y=r.uniform(-XM,XM),r.uniform(-YM_,YM_); 
        if (abs(x)/XM<.55 and abs(y)/YM_<.55) and r.random()<.8: continue
        a,b=r.uniform(.06,.22),r.uniform(.05,.16); pn=M()
        for k in np.arange(-a+.02,a-.01,.035): pn.rect(x+k,y-b-.03,x+k+.015,y+b+.03)
        pn=pn.a(); B.add(pn,pn*.012*U,(.30,.28,.20),(.8,.8,.6),sh=.3); m=M().rect(x-a,y-b,x+a,y+b,.012).a(); B.add(m,bev(m,.012,.045),(.035,.045,.042),(.35,.42,.40),sh=.8); tx=M().text(['ICE-9','RABIDS','DAEMON','PING','BLACKWALL','0xFF','1C BD','E9 55'][r.integers(8)],x,y,min(b*.7,a*.42),'rajdhani-700.ttf').a(); B.A+=tx[...,None]*np.array((.20,.38,.24)); li=li*(1-m)
        if r.random()<.6: q=M().circ(x+a-.03,y-b+.03,.010).a(); B.glow(q,GR if r.random()<.8 else (1,.2,.1),1.6,.015,.06,1.2,.8)
    B.glow(li*(.25+.75*ED),GR,.75,.012,.07,.55,.45); fin(B,'matrix',(.50,1.05),wear=.5,seed=2,scr=30,gain=1.25)
def rain():   # Night City through a wet window
    r=np.random.default_rng(41); pal=[np.array(c) for c in((.62,.10,1.0),(1.0,.78,.10),(.15,.60,1.0),(.95,.30,.30))]; b=np.zeros((h,w,3),np.float32)+np.array((.075,.030,.025)); k_=h/900
    b+=np.exp(-((Y+YM_*.2)/.9)**2)[...,None]*np.array((.10,.03,.07))
    for i in range(int(46*XM*YM_)):
        x,y=r.uniform(0,w),r.uniform(-.05,.95)*h; hv=r.random()<.65; a,c=(r.uniform(8,24),r.uniform(50,210)) if hv else (r.uniform(50,170),r.uniform(6,16)); l=np.zeros((h,w),np.float32); cv2.rectangle(l,(int(x-a/2),int(y)),(int(x+a/2),int(y+c)),1.,-1); b+=l[...,None]*pal[r.choice(4,p=(.36,.30,.16,.18))]*r.uniform(.5,1.6)
    b=G2(b,15); ds=np.zeros((h,w,3),np.float32)
    for i in range(int(34*XM*YM_)): p=(int(r.uniform(0,w)),int(r.uniform(0,h))); l=np.zeros((h,w),np.float32); R_=int(r.uniform(12,38)); cv2.circle(l,p,R_,1.,-1,cv2.LINE_AA); cv2.circle(l,p,R_,1.6,2,cv2.LINE_AA); ds+=l[...,None]*pal[r.integers(4)]*r.uniform(.12,.55)
    b+=G2(ds,1.8); hm=np.zeros((h,w),np.float32); Uv=np.zeros((h,w,2),np.float32); own=np.zeros((h,w),bool); trl=np.zeros((h,w),np.float32)
    def drop(x,y,Rr,k=1.15):
        x0,x1,y0,y1=int(max(0,x-Rr-2)),int(min(w,x+Rr+2)),int(max(0,y-Rr*k-2)),int(min(h,y+Rr*k+2))
        if x1-x0<3 or y1-y0<3: return
        a=(xx[y0:y1,x0:x1]-x)/Rr; c=(yy[y0:y1,x0:x1]-y)/(Rr*k); q=a*a+c*c; m=q<1; hm[y0:y1,x0:x1][m]=(np.sqrt(1-q[m])*Rr*.9); Uv[y0:y1,x0:x1][m]=np.stack([-a*95,-c*150],2)[m]; own[y0:y1,x0:x1][m]=True
    A_=w*h/1.44e6
    for i in range(int(4200*A_)): drop(r.uniform(0,w),r.uniform(0,h),r.uniform(1.2,3.6))
    for i in range(int(420*A_)): drop(r.uniform(0,w),r.uniform(0,h),r.uniform(4,10),r.uniform(1.,1.3))
    for i in range(int(20*XM)):
        x=r.uniform(0,1)*w; y=r.uniform(-.05,.3)*h; end=r.uniform(.4,1.05)*h; Rr=r.uniform(7,13); pts=[]
        while y<end: pts.append((x,y)); y+=6; x+=r.normal(0,1.6)
        cv2.polylines(trl,[np.array(pts,int)],False,1.,int(Rr*1.35),cv2.LINE_AA)
        for p in pts[::5]:
            if r.random()<.55: drop(p[0]+r.normal(0,3),p[1],r.uniform(2,5))
        drop(x,y,Rr,1.35)
    tr=G(trl,3)[...,None]; sharp=G2(b,1.2); fog=(.10+.10*noise(3,40))[...,None]; o=(G2(b,4)*.80+fog*np.array((.5,.22,.42))*.35)*(1-tr*.7)+sharp*tr*.7; mp=cv2.remap(sharp,np.clip(xx+Uv[...,0],0,w-1),np.clip(yy+Uv[...,1],0,h-1),cv2.INTER_LINEAR); hm=G(hm,.8); gx=cv2.Sobel(hm,cv2.CV_32F,1,0)/8; gy=cv2.Sobel(hm,cv2.CV_32F,0,1)/8; hi=np.clip(-gx*.6-gy*.8-.62,0,1)**1.5*1.7; a=G(own.astype(np.float32),.7)[...,None]; o=o*(1-a)+(mp*1.5+.02)*a*(1-.55*np.clip(-gy*.9+np.abs(gx)*.35,0,1))[...,None]+hi[...,None]*a*.8
    o*=(.26+.72*ED)[...,None]; o=o/(1+o*.28); im=cv2.resize(np.clip(o,0,1),(W,H),interpolation=cv2.INTER_AREA); cv2.imwrite(f't_rain{o_}.png',im*255); print('rain',o_)
def G2(a,s): return cv2.GaussianBlur(a.astype(np.float32),(0,0),s)
for f in(arasaka,badlands,matrix,rain):
    if len(sys.argv)<2 or f.__name__ in sys.argv[1]: f()
