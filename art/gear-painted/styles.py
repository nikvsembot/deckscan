from inart import *
art=cv2.imread('royce-art.jpg'); h,w=art.shape[:2]; M=lambda x,y:((x-65)/928*1236,(y-501)/928*1236-176.6)
b0,b1,b2,tip=M(250,908),M(218,800),M(312,862),M(280,1106); c0,c1,c2,tp=M(738,1126),M(811,1020),M(742,918),M(546,1150)
Lb=bez([b2,M(338,945),M(330,1035),tip]); Rb=bez([c2,M(668,930),M(585,1020),tp])
wf=lambda W,t:W*(.62+.46*math.sin(math.pi*min(1,t*1.25+.10)))*(1-max(0,(t-.35)/.65)**2.3)+.3
def bl(line,side,W,a=-.75,b=1.):
    q,N,_=frame(line); t=np.linspace(0,1,len(q)); k=np.array([wf(W,x) for x in t])[:,None]*side; return q+N*k*a,q+N*k*b
def quad(a,b,w0,w1): a,b=np.array(a),np.array(b); d=(b-a)/np.linalg.norm(b-a); n=np.array([-d[1],d[0]]); return np.array([a+n*w0,b+n*w1,b-n*w1,a-n*w0])
ARMS=[(b0,b1,15,13),(b1,b2,13,17),(c0,c1,16,14),(c1,c2,14,19)]; PINS=[(b0,13),(b1,16),(b2,18),(c0,14),(c1,18),(c2,21)]; BL=[(Lb,1,29),(Rb,-1,36)]
S=3; blank=lambda ch=3:np.zeros((h*S,w*S,ch) if ch>1 else (h*S,w*S),np.float32); I=lambda p:np.round(np.asarray(p)*S*8).astype(np.int32)
def fill(m,p,v): cv2.fillPoly(m,[I(p)],v,cv2.LINE_AA,3)
def ln(m,p,v,t,closed=False): cv2.polylines(m,[I(p)],closed,v,max(1,int(round(t*S))),cv2.LINE_AA,3)
def circ(m,p,r,v,t=-1): cv2.circle(m,tuple(int(x) for x in I(p)),int(r*S*8),v,t if t<0 else max(1,int(round(t*S))),cv2.LINE_AA,3)
dn=lambda m:cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA)
base=art.astype(np.float32)/255; scr=lambda a,b:1-(1-np.clip(a,0,1))*(1-np.clip(b,0,1)); G=lambda m,s:cv2.GaussianBlur(m,(0,0),s)
def sil(grow=0):
    m=blank(1)
    for a,b,p,q in ARMS: fill(m,quad(a,b,p+grow,q+grow),1.)
    for p,r in PINS: circ(m,p,r+grow,1.)
    for L,s,W in BL: x,y=bl(L,s,W+grow); fill(m,np.concatenate([x,y[::-1]]),1.)
    return m
def neon():
    red,cy=np.array([.32,.16,1.]),np.array([1.,.86,.25]); dark=dn(sil(1)); o=base*(1-.62*dark[...,None]); lr,lc=blank(1),blank(1)
    for a,b,p,q in ARMS: ln(lc,quad(a,b,p*.80,q*.80),1.,1.7,True); ln(lc,np.linspace(np.array(a)*.78+np.array(b)*.22,np.array(a)*.22+np.array(b)*.78,9),.55,1.1)
    for p,r in PINS: circ(lc,p,r*.95,1.,1.9); circ(lc,p,r*.36,.9)
    for L,s,W in BL:
        x,y=bl(L,s,W); ln(lr,y,1.,3.4); ln(lr,x,.62,1.5); ln(lr,bl(L,s,W,0,.17)[1][6:150],.40,1.)
        for i in range(12,120,13): ln(lr,[x[i],bl(L,s,W,0,.17)[1][i+7]],.30,.9)
    r,c=dn(lr)[...,None],dn(lc)[...,None]; core=np.array([1.,.97,1.]); L=0
    for m,col in ((r,red),(c,cy)): L=L+m*(.45*core+.75*col)+G(m[...,0],3)[...,None]*col*1.5+G(m[...,0],11)[...,None]*col*1.25+G(m[...,0],34)[...,None]*col*1.2*(.6+base*1.2)
    f=blank(1); [fill(f,np.concatenate([*(lambda z:(z[0],z[1][::-1]))(bl(L_,s,W))]),1.) for L_,s,W in BL]; L=L+G(dn(f),2)[...,None]*red*.13
    return scr(o,L)
def comic():
    ink=(.05,.03,.03); c=blank(); a=sil(3.2); K=[np.array(x)[::-1] for x in ((.17,.25,.28),(.33,.47,.49),(.72,.86,.84),(.86,.16,.18))]; c[:]=ink
    for i,(p,q,u,v) in enumerate(ARMS):
        t=quad(p,q,u,v); s=1 if i==0 else -1; sh,md=(K[0],K[1]) if i<2 else (np.array([.16,.10,.30]),np.array([.25,.20,.58])); fill(c,t,sh.tolist()); n=(t[0]-t[3])/2*s; P,Q=np.array(p),np.array(q); fill(c,[P+n*.92,Q+n*.92,Q+n*.30,P+n*.30],md.tolist()); d=(Q-P)
        ln(c,[P+d*.22-n*.12,P+d*.78-n*.12],ink,5.5); ln(c,[P+d*.12+n*.72,P+d*.55+n*.72],(.90,.93,.85) if i<2 else (.62,.60,1.),1.8); [ln(c,[P+d*k-n*.95,P+d*(k+.03)-n*.45],ink,1.4) for k in (.3,.36,.42,.62,.68)]
    for L,s,W in BL:
        x,y=bl(L,s,W); r=L is Rb; m=bl(L,s,W,0,.12)[1]; e=bl(L,s,W,0,.62)[1]; fill(c,np.concatenate([x,m[::-1]]),(K[0]*.8 if not r else np.array([.12,.07,.24])).tolist()); fill(c,np.concatenate([m,y[::-1]]),(K[1] if not r else np.array([.40,.36,.80])).tolist()); fill(c,np.concatenate([e,y[::-1]]),(K[2] if not r else np.array([.84,.86,1.])).tolist()); ln(c,m,ink,2.2)
        for i in range(12,86,14): q=bl(L,s,W,-.55,-.12); fill(c,[q[0][i],q[0][i+8],q[1][i+11],q[1][i+3]],ink)
        for i in range(20,140,6): 
            if i%18: q=bl(L,s,W,.14,.14+.30*((i*7)%5+2)/6)
            ln(c,[q[0][i],q[1][min(159,i+4)]],ink,1.1)
    for p,r in PINS: circ(c,p,r+1,ink); circ(c,p,r*.78,(.50,.55,.42)); circ(c,(p[0]-r*.2,p[1]-r*.2),r*.40,(.86,.88,.78)); circ(c,p,r*.24,ink)
    A=dn(a)[...,None]; o=base*(1-.55*G(np.roll(np.roll(A[...,0],12,0),8,1),6)[...,None]); return o*(1-A)+dn(c)*A
def inkbrush():
    r=np.random.default_rng(3); k,wh,rd=blank(1),blank(1),blank(1)
    def br(m,L,wd,v,n=26,j=.10):
        L=np.asarray(L); q,N,_=frame(L); mm=len(q); t=np.linspace(0,1,mm)
        for i in range(n):
            o=(i+.5)/n*2-1; a=int(r.uniform(0,.05)*mm); b=mm-int(abs(r.normal(0,.10))*mm); u=np.array([wd(x) for x in t]); p=q+N*(o*u+r.normal(0,1.)*.9)[:,None]; ln(m,p[a:b],v,max(.7,u.mean()*2/n*r.uniform(.9,2.1)))
    for a,b,p,q in ARMS: P=np.linspace(np.array(a),np.array(b),60); br(k,P+np.array([0,1.]),lambda t:p*.95,1.,24); d=np.array(b)-np.array(a); n=np.array([-d[1],d[0]])/np.linalg.norm(d); br(wh,P[6:50]+n*p*.35,lambda t:p*.10,.8,4)
    for L,s,W in BL:
        q,N,_=frame(L); br(rd,q-N*s*W*.9,lambda t:W*1.0*math.sin(math.pi*min(1,t+.05))**.7,.9,20); br(k,q,lambda t:wf(W,t)*1.0,1.,40); y=bl(L,s,W,0,.88)[1]; br(wh,y,lambda t:wf(W,t)*.15,1.,7); br(wh,bl(L,s,W,0,.45)[1][20:120],lambda t:wf(W,t)*.10,.7,4)
        for _ in range(70): i=int(r.uniform(.45,1)*159); p=q[i]+N[i]*s*r.normal(0,W*1.1)+r.normal(0,14,2); circ(rd if r.random()<.65 else k,p,abs(r.normal(0,2.6))+.5,.95)
    for p,z in PINS: circ(k,p,z*1.1,1.); circ(wh,p,z*.62,.9,2.2); circ(wh,p,z*.18,.9)
    gr=np.random.default_rng(7).random((h,w)).astype(np.float32); gr=np.clip((G(gr,.8)-.5)*9+.86,0,1); K_,R_,W_=[dn(m)[...,None] for m in (k,rd,wh)]; o=base*(1-R_*.88)+np.array([.10,.05,.80])*R_*.88*gr[...,None]; o=o*(1-K_)+np.array([.045,.035,.035])*K_; return o*(1-W_*gr[...,None])+np.array([.90,.95,.96])*W_*gr[...,None]
def holo():
    m=blank(1); e=blank(1); r=np.random.default_rng(4)
    for i,(a,b,p,q) in enumerate(ARMS): fill(m,quad(a,b,p,q),.40); ln(e,quad(a,b,p,q),.9,1.2,True)
    for p,z in PINS: circ(m,p,z,.55); circ(e,p,z,1.,1.3); circ(e,p,z*.4,1.,1.)
    for L,s,W in BL:
        x,y=bl(L,s,W); fill(m,np.concatenate([x,y[::-1]]),.50); fill(m,np.concatenate([bl(L,s,W,0,.55)[1],y[::-1]]),.85); ln(e,np.concatenate([x,y[::-1]]),1.,1.4)
        for i in range(8,150,9): ln(e,[x[i],y[min(159,i+5)]],.45,.7)
    m,e=dn(m),dn(e); f=np.clip(m*.75+e,0,1); 
    y=0; g_=f.copy()
    while y<h:
        k=int(r.integers(3,20)); 
        if r.random()<.30: g_[y:y+k]=np.roll(f[y:y+k],int(r.normal(0,15)),1)
        y+=k
    sc=(.70+.30*(np.arange(h)%4<2))[:,None]; c=np.roll(g_,-4,1)*sc; rr=np.roll(g_,5,1)*sc; L=np.stack([c*1.05+rr*.25,c*.95+rr*.05,rr*1.0+c*.10],2)
    n=blank(1); 
    for L_,s,W in BL:
        q,N,_=frame(L_)
        for _ in range(60): i=int(r.uniform(.1,1)*159); p=q[i]-N[i]*s*r.exponential(28); z=r.choice([2.,3.,5.]); fill(n,[p,p+[z,0],p+[z,z],p+[0,z]],r.uniform(.3,1))
    L+=dn(n)[...,None]*np.array([1.,.85,.2])*.8; return scr(base*(1-.35*np.clip(m*1.6,0,1)[...,None]),L+G(f,9)[...,None]*np.array([1.,.75,.25])*.35)
if __name__=='__main__':
    for n,fn in (('neon',neon),('comic',comic),('ink',inkbrush),('holo',holo)): cv2.imwrite(f's-{n}.png',(np.clip(fn(),0,1)*255).astype(np.uint8))
    r=[cv2.imread(f's-{n}.png')[90:760,70:1170] for n in ('neon','comic','ink','holo')]; cv2.imwrite('v.png',cv2.resize(np.vstack([np.hstack(r[:2]),np.hstack(r[2:])]),None,fx=.85,fy=.85,interpolation=cv2.INTER_AREA))
