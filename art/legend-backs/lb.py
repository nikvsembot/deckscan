"""Backs for face-down Legends (30 Dec 2026). Our own art: 1 scan, 2 vault, 3 glass. python3 lb.py -> png per design and variant"""
import numpy as np, cv2, math
W,H=586,818; S=2; w,h=W*S,H*S
yy,xx=np.mgrid[0:h,0:w].astype(np.float32); X=(xx-w/2)/(w/2); Y=(yy-h/2)/(w/2)   # Y -1.396..1.396
G=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def rnd(seed,n): r=np.random.default_rng(seed); return cv2.resize(r.random((max(2,int(n*h/w)),n)).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)
def tone(i): return np.clip(i,0,None)/(1+np.clip(i,0,None)*.28)
def save(i,n): i=np.clip(tone(i),0,1); i=cv2.resize(i,(W,H),interpolation=cv2.INTER_AREA); g=np.random.default_rng(1).normal(0,.012,(H,W,1)); cv2.imwrite(n,np.clip(i+g,0,1)*255)
def head(yaw,kind,fx=1.):
    """height map of a face and shoulders, turned a little"""
    g=lambda cx,cy,sx,sy,a,x=None:a*np.exp(-(((U if x is None else x)-cx)/sx)**2-((V-cy)/sy)**2)
    V=(Y+.18)/.80; U=X/.80
    e=np.hypot(U/.60,(V+.10)/.86); jaw=np.hypot(U/(.54-.20*sm(.2,.95,V)),(V+.10)/.86); q=np.where(V>.1,jaw,e); Z=np.sqrt(np.clip(1-q*q,0,1))*.62; M=(q<1).astype(np.float32); s=U-yaw*np.clip(Z,0,1)*1.0
    F=g(0,.13,.085,.17,.20,s)+g(0,.25,.13,.06,.09,s)+g(0,-.16,.42,.07,.06,s)-g(-.215,-.02,.135,.075,.13,s)-g(.215,-.02,.135,.075,.13,s)+g(-.215,-.01,.085,.05,.055,s)+g(.215,-.01,.085,.05,.055,s)+g(-.29,.20,.13,.12,.05,s)+g(.29,.20,.13,.12,.05,s)+g(0,.435,.17,.035,.055,s)-g(0,.475,.18,.016,.05,s)+g(0,.52,.14,.04,.055,s)-g(0,.60,.16,.03,.035,s)+g(0,.70,.13,.07,.06,s)
    Z=Z*.86+F*M*fx; neck=np.sqrt(np.clip(1-(U/.30)**2,0,1))*.30*sm(.45,.7,V); sh=np.sqrt(np.clip(1-(U/1.16)**2,0,1))*.42*sm(.0,.22,V-(1.02+.36*np.abs(U)**1.7-.12)); B=np.maximum(neck,sh)
    if kind==1: hair=np.sqrt(np.clip(1-(np.hypot(U/.70,(V+.22)/.86))**2,0,1))*.62*(1-sm(-.52,-.40,V)*(np.abs(U)<.50)); Z=np.maximum(Z,hair)
    if kind==2: hd=np.sqrt(np.clip(1-(np.hypot(U/.82,(V+.05)/1.05))**2,0,1))*.66*(np.hypot(U/.56,(V+.02)/.76)>1); Z=np.maximum(Z,hd); 
    return np.maximum(Z,B),s,V
def scan(v):
    Z,s,V=head((-.30,.26,.0)[v],(0,1,2)[v],1.75); Z=G(Z.astype(np.float32),2.2*S)
    c1,c2=[((1.0,.86,.16),(.30,.16,1.0)),((.30,.18,1.0),(1.0,.80,.2)),((.24,.80,1.0),(.75,.25,1.0))][v]; c1=np.array(c1);c2=np.array(c2)
    out=np.zeros((h,w,3),np.float32); core=np.zeros((h,w),np.float32); r=np.random.default_rng(v+3); step=8*S; hid=np.full(w,1e9)
    x=np.arange(w); lines=[]
    for y0 in range(h+30*S,-20*S,-step):   # front to back, hides what is behind
        row=np.clip(y0,0,h-1); z=Z[row]*185*S; n=r.normal(0,.5*S,w); y=y0-z+np.convolve(n,np.ones(9)/9,'same')*2
        vis=y<hid; hid=np.minimum(hid,y); sl=np.abs(np.gradient(Z[row]))*w; a=.12+np.clip(Z[row]*1.5,0,1)*.42+np.clip(sl*.42,0,.85)
        p=np.stack([x,y],1)
        for i in range(0,w-3,3):
            if vis[i] and vis[i+3]: cv2.line(core,(int(p[i,0]*8),int(p[i,1]*8)),(int(p[i+3,0]*8),int(p[i+3,1]*8)),float(a[i]),S,cv2.LINE_AA,3)
    # a hologram signal: shifted slices, two colours apart
    def slices(im,k):
        o=im.copy(); q=np.random.default_rng(v*7+1)
        for _ in range(9): y=int(q.uniform(.05,.85)*h); t=int(q.uniform(6,34)*S); d=int(q.normal(0,26*S)*k); o[y:y+t]=np.roll(im[y:y+t],d,1)
        return o
    A=slices(core,1); B=np.roll(slices(core,1.35),9*S,1)
    glow=G(A,14*S)*2.2+G(A,40*S)*2.4
    bg=(.018+.05*np.exp(-((X*1.1)**2+(Y+.1)**2)*1.2))[...,None]*c1*1.1+.012
    grid=((xx%(46*S)<S)|(yy%(46*S)<S)).astype(np.float32)*.035
    out=bg+grid[...,None]*c1+A[...,None]*(c1*1.25+.16)+B[...,None]*c2*.55+glow[...,None]*c1*.32
    # eye: one hot implant
    ex=(-.215,.215,0)[v]; m=np.hypot(X-(ex*.80+(-.10,.09,0)[v]),Y+.55); 
    out+=(np.exp(-(m/.028)**2)*3+np.exp(-(m/.13)**2)*.9+np.exp(-np.abs(X-(ex*.8+(-.10,.09,0)[v]))/.5)*np.exp(-((Y+.55)/.010)**2)*1.0)[...,None]*np.array((.75,.85,1.0) if v==1 else (.35,.30,1.2))
    out*=(.86+.14*np.sin(yy*math.pi/(2.2*S)))[...,None]; out*=(1-.55*sm(.8,1.75,np.hypot(X,Y)))[...,None]
    save(frame(out,c1),f'scan{v}.png')
def frame(o,c):
    d=np.minimum(np.minimum(xx,w-1-xx),np.minimum(yy,h-1-yy))/S; ed=np.exp(-((d-15)/1.3)**2); gap=((np.abs(X)<.42)|(np.abs(Y)<.62)); ed=ed*np.where(gap,.28,1.); return o*(sm(0,10,d)*.6+.4)[...,None]+ed[...,None]*c*.9
def relight(Hm,alb,spec,lx=-.5,ly=-.7,rough=22):
    gx=cv2.Sobel(Hm,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(Hm,cv2.CV_32F,0,1,ksize=3)/8; nz=1/np.sqrt(gx*gx+gy*gy+1); nx,ny=-gx*nz,-gy*nz; L=np.array((lx,ly,.75)); L/=np.linalg.norm(L); d=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1); hv=L+np.array((0,0,1)); hv/=np.linalg.norm(hv); s=np.clip(nx*hv[0]+ny*hv[1]+nz*hv[2],0,1)**rough
    env=.5+.5*np.sin((ny*2.2+nx*1.3+Y*.8)*2.4+.6); return alb*(.18+.85*d)[...,None]+(s*1.1+env**3*.32)[...,None]*spec
def vault(v):
    acc=[(.12,.62,1.0),(.25,.18,1.0),(.95,.78,.12)][v]; acc=np.array(acc); r=np.random.default_rng(v+20)
    Hm=np.zeros((h,w),np.float32); gold=np.zeros((h,w),np.float32); lamp=np.zeros((h,w),np.float32); R=np.hypot(X,Y); T=np.arctan2(Y,X)
    # plates of dark metal around a round lock
    for k,(a,b,z,n,of) in enumerate(((.93,1.9,5,8,.2),(.70,.90,11,12,0),(.47,.66,17,6,.26),(.0,.44,9,0,0))):
        m=sm(a-.004,a+.012,R)*(1-sm(b-.012,b+.004,R))
        if n: seg=np.abs(((T/(2*math.pi)*n+of)%1)-.5)*2; m*=1-sm(.955,.975,seg)
        Hm=np.maximum(Hm,G(m.astype(np.float32),1.6*S)*z*S)
    for i in range(60): t=i/60*2*math.pi; p=(int((math.cos(t)*.80+1)*w/2),int(math.sin(t)*.80*w/2+h/2)); cv2.circle(Hm,p,int((2.4 if i%5 else 5)*S),float((7 if i%5 else 15)*S),-1,cv2.LINE_AA)
    t=np.zeros((h,w),np.float32)   # engraved gold traces, mirrored
    for i in range(15):
        a=r.uniform(-1.45,1.45); x,y=.96,a*.92; pts=[(math.sqrt(max(0,.94**2-min(.93,abs(y))**2)),y)] if abs(y)<.9 else [(.05+.05*i,math.copysign(.97,y))]
        dr=1; 
        for j in range(4): q=pts[-1]; l=r.uniform(.05,.2); pts.append((q[0]+l,q[1]) if j%2==0 else (q[0]+l*.6,q[1]+math.copysign(l*.6,y)))
        for sx in (-1,1):
            P=np.array([((sx*a_+1)*w/2,b_*w/2+h/2) for a_,b_ in pts]); cv2.polylines(t,[(P*8).astype(int)],False,1.,3*S,cv2.LINE_AA,3); cv2.circle(t,tuple((P[-1]).astype(int).tolist()),5*S,1.,-1,cv2.LINE_AA)
    gold=np.maximum(gold,t); Hm+=G(t,S)*4*S
    # iris blades in the lock
    ir=(R<.44)*(R>.15); bl=((T+R*4.2)/(2*math.pi)*9)%1; Hm+=ir*bl.astype(np.float32)*13*S
    ring=np.exp(-((R-.455)/.010)**2)+np.exp(-((R-.68)/.006)**2)*.8*((T/(2*math.pi)*24)%1<.62); lamp+=ring
    core=np.exp(-(R/.085)**2)*2.4+np.exp(-((R-.125)/.012)**2)*1.2; lamp+=core
    # screws and side bars
    for sx in(-1,1):
        for sy in(-1,1):
            c=(int((sx*.80+1)*w/2),int(sy*1.20*w/2+h/2)); cv2.circle(Hm,c,21*S,16.*S,-1,cv2.LINE_AA); cv2.line(Hm,(c[0]-13*S,c[1]-9*S*sx),(c[0]+13*S,c[1]+9*S*sx),6.*S,5*S,cv2.LINE_AA)
        for j in range(5): cv2.rectangle(lamp,(int((sx*(.20+j*.075)+1)*w/2-9*S),int(h*.047)),(int((sx*(.20+j*.075)+1)*w/2+9*S),int(h*.053)),1. if j<3 else .25,-1); cv2.rectangle(lamp,(int((sx*(.20+j*.075)+1)*w/2-9*S),int(h*.947)),(int((sx*(.20+j*.075)+1)*w/2+9*S),int(h*.953)),1. if j<3 else .25,-1)
    br=cv2.resize(r.random((h//2,24)).astype(np.float32),(w,h)); wear=rnd(v+5,9)*.6+rnd(v+6,60)*.4; Hm=G(Hm,1.1*S)+br*.5+rnd(v+9,150)*1.1
    for _ in range(70): p=(r.integers(0,w),r.integers(0,h)); a=r.normal(.5,.5); l=r.uniform(10,120)*S; cv2.line(Hm,tuple(map(int,p)),(int(p[0]+math.cos(a)*l),int(p[1]+math.sin(a)*l)),float(Hm[p[1],p[0]]-1.5),1,cv2.LINE_AA)
    alb=np.array((.105,.095,.095))*(.7+.6*wear)[...,None]; alb=alb*(1-gold[...,None])+np.array((.10,.34,.62))*gold[...,None]; sp=np.array((.75,.72,.72))*(1-gold[...,None])*.55+np.array((.30,.70,1.05))*gold[...,None]*.9
    ao=np.clip(1-(G(Hm,14*S)-Hm)/(26*S),.35,1.1); o=relight(Hm,alb,sp)*ao[...,None]; o+=lamp[...,None]*acc*1.5+(G(lamp,9*S)*1.6+G(lamp,38*S)*1.9)[...,None]*acc
    o*=(1-.45*sm(.9,1.8,np.hypot(X,Y)))[...,None]; save(o,f'vault{v}.png')
def glass(v):
    r=np.random.default_rng(v+40); pal=[((.20,.10,1.0),(1.0,.75,.10),(.15,.55,1.0)),((1.0,.80,.15),(.75,.15,1.0),(.95,.35,.25)),((.12,.70,1.0),(.25,.12,1.0),(.75,.85,.2))][v]
    b=np.zeros((h,w,3),np.float32)+np.array((.055,.030,.030))
    b+=(np.exp(-((Y-.1)/.9)**2)*.10)[...,None]*np.array(pal[0])
    for i in range(34):    # signs and windows far away
        c=np.array(pal[r.choice(3,p=(.5,.3,.2))]); x,y=r.uniform(0,w),r.uniform(-.05,.8)*h; a,b_=(r.uniform(8,26)*S,r.uniform(40,190)*S) if r.random()<.6 else (r.uniform(40,150)*S,r.uniform(6,18)*S); l=np.zeros((h,w),np.float32); cv2.rectangle(l,(int(x-a/2),int(y)),(int(x+a/2),int(y+b_)),1.,-1); b+=l[...,None]*c*r.uniform(.5,1.5)
    b=G(b,17*S); disc=np.zeros((h,w,3),np.float32)
    for i in range(26): p=(int(r.uniform(0,w)),int(r.uniform(.0,1)*h)); l=np.zeros((h,w),np.float32); R=int(r.uniform(13,34)*S); cv2.circle(l,p,R,1.,-1,cv2.LINE_AA); cv2.circle(l,p,R,1.5,2*S,cv2.LINE_AA); disc+=l[...,None]*np.array(pal[r.integers(0,3)])*r.uniform(.15,.6)
    b+=G(disc,2.2*S)
    # somebody stands behind the glass, out of focus
    Z,s,V=head((-.25,.22,0)[v],(0,1,2)[v]); Z=np.where((v==2)&(np.hypot(X/.45,(Y+.19)/.61)<1),np.maximum(Z,.3),Z); m=G((Z>.02).astype(np.float32),6*S); rim=np.clip(G(m,16*S)-np.roll(m,-9*S,1)*.95,0,1)*m; rim2=np.clip(m-np.roll(m,8*S,1),0,1)
    b=b*(1-m*.955)[...,None]+G(rim2,3*S)[...,None]*np.array(pal[0])*1.0+G(np.clip(m-np.roll(m,-8*S,1),0,1),3*S)[...,None]*np.array(pal[1])*.6
    f=np.clip(G(Z.astype(np.float32),7*S),0,1); gx=np.gradient(f,axis=1)*w; b+=(np.clip(gx*.16,0,.30)*m)[...,None]*np.array(pal[0])+(np.clip(-gx*.13,0,.25)*m)[...,None]*np.array(pal[1])
    ex=((-.27,.0),(.27,.0),(0,.0))[v][0]; e=np.hypot((X-ex)/1.5,Y+.17+.0); 
    hot=np.array((.25,.22,1.3)) if v!=0 else np.array((1.2,1.0,.25)); e=np.hypot(X-ex*.72,Y+.18); b+=(np.exp(-(e/.040)**2)*2.6+np.exp(-(e/.16)**2)*.55+np.exp(-((Y+.18)/.012)**2)*np.exp(-np.abs(X-ex*.72)/.28)*.6)[...,None]*hot
    # wet glass: every drop bends the picture behind it, upside down
    fog=.10*rnd(v+3,40)+.10; base=G(b,3*S)*(1-.18)+fog[...,None]*np.array(pal[0])*.35+.012; hm=np.zeros((h,w),np.float32); U=np.zeros((h,w,2),np.float32); own=np.zeros((h,w),bool); trail=np.zeros((h,w),np.float32)
    def drop(x,y,R,k=1.15):
        x0,x1,y0,y1=int(max(0,x-R-2)),int(min(w,x+R+2)),int(max(0,y-R*k-2)),int(min(h,y+R*k+2)); 
        if x1-x0<3 or y1-y0<3: return
        a=(xx[y0:y1,x0:x1]-x)/R; c=(yy[y0:y1,x0:x1]-y)/(R*k); c=c+.18*a*a*np.sign(c); q=a*a+c*c; z=np.sqrt(np.clip(1-q,0,1)); m=q<1; hm[y0:y1,x0:x1][m]=(z*R*.9)[m]; U[y0:y1,x0:x1][m]=np.stack([-a*(95*S),-c*(150*S)],2)[m]; own[y0:y1,x0:x1][m]=True
    for i in range(1500): drop(r.uniform(0,w),r.uniform(0,h),r.uniform(1.3,4.2)*S)
    for i in range(150): drop(r.uniform(0,w),r.uniform(0,h),r.uniform(5,11)*S,r.uniform(1.,1.3))
    for i in range(9):
        x=r.uniform(.04,.96)*w; y=r.uniform(-.05,.2)*h; end=r.uniform(.35,.95)*h; R=r.uniform(9,15)*S; pts=[]
        while y<end: pts.append((x,y)); y+=6*S; x+=r.normal(0,1.7*S)
        cv2.polylines(trail,[np.array(pts,int)],False,1.,int(R*1.35),cv2.LINE_AA)
        for p in pts[::5]:
            if r.random()<.55: drop(p[0]+r.normal(0,3*S),p[1],r.uniform(2,5)*S)
        drop(x,y,R,1.35)
    tr=G(trail,3*S)[...,None]; sharp=G(b,1.2*S); o=base*(1-tr*.75)+sharp*tr*.75
    mp=cv2.remap(sharp,np.clip(xx+U[...,0],0,w-1),np.clip(yy+U[...,1],0,h-1),cv2.INTER_LINEAR); hm=G(hm,.8*S); gx=cv2.Sobel(hm,cv2.CV_32F,1,0)/8; gy=cv2.Sobel(hm,cv2.CV_32F,0,1)/8; hi=np.clip(-gx*.6-gy*.8-.62,0,1)**1.5*2.2; lo=np.clip(gx*.5+gy*.8,0,1)
    a=G(own.astype(np.float32),.7*S)[...,None]; o=o*(1-a)+(mp*1.55+.02)*a*(1-.55*np.clip(-gy*.9+np.abs(gx)*.35,0,1))[...,None]+(hi[...,None]*np.array((.95,.95,1.))*.8+lo[...,None]*np.array(pal[0])*.35)*a
    o*=(1-.5*sm(.9,1.8,np.hypot(X,Y)))[...,None]; save(o*1.12,f'glass{v}.png')
if __name__=='__main__':
    import multiprocessing as mp
    ps=[mp.Process(target=f,args=(v,)) for f in (scan,vault,glass) for v in range(3)]; [p.start() for p in ps]; [p.join() for p in ps]
    rows=np.hstack([cv2.resize(cv2.imread(f'{n}{v}.png'),(246,343),interpolation=cv2.INTER_AREA) for n in('scan','vault','glass') for v in range(3)]); cv2.imwrite('all.jpg',rows,[1,92])
