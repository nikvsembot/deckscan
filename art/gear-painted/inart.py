# Blades folding out of the character's own forearms, painted into the picture
import cairocffi as ca,numpy as np,math,cv2
SS=3
def mixc(a,b,t): return [x+(y-x)*t for x,y in zip(a,b)]
COOL=[(0,(.012,.018,.022)),(.25,(.045,.075,.080)),(.5,(.16,.25,.25)),(.72,(.42,.56,.54)),(.9,(.76,.88,.84)),(1,(.96,1,.97))]
WARM=[(0,(.025,.008,.012)),(.25,(.13,.022,.032)),(.5,(.38,.05,.07)),(.72,(.74,.16,.17)),(.9,(1,.50,.44)),(1,(1,.86,.80))]
def ramp(P,v):
    v=min(1,max(0,v))
    for (a,c),(b,d) in zip(P,P[1:]):
        if v<=b: return mixc(c,d,(v-a)/(b-a))
    return P[-1][1]
g=lambda x,m,s: math.exp(-((x-m)/s)**2)
class Layer:
    def __init__(s,w,h,seed=5): s.w,s.h=w*SS,h*SS; s.sf=ca.ImageSurface(ca.FORMAT_ARGB32,s.w,s.h); s.c=ca.Context(s.sf); s.c.scale(SS,SS); s.c.set_line_cap(ca.LINE_CAP_ROUND); s.c.set_line_join(ca.LINE_JOIN_ROUND); s.r=np.random.default_rng(seed)
    def arr(s): return np.ndarray((s.h,s.w,4),np.uint8,s.sf.get_data(),strides=(s.sf.get_stride(),4,1))
    def poly(s,pts,col,a=1.):
        s.c.set_source_rgba(*col,a); s.c.move_to(*pts[0]); [s.c.line_to(*p) for p in pts[1:]]; s.c.close_path(); s.c.fill()
    def line(s,pts,w,col,a=1.): s.c.set_source_rgba(*col,a); s.c.set_line_width(w); s.c.move_to(*pts[0]); [s.c.line_to(*p) for p in pts[1:]]; s.c.stroke()
def frame(L):
    L=np.asarray(L,float); d=np.gradient(L,axis=0); l=np.hypot(d[:,0],d[:,1]); return L,np.stack([-d[:,1]/l,d[:,0]/l],1),d/l[:,None]
def bez(p,n=160): t=np.linspace(0,1,n)[:,None]; p=np.array(p,float); return (1-t)**3*p[0]+3*t*(1-t)**2*p[1]+3*t*t*(1-t)*p[2]+t**3*p[3]
def body(la,line,lo,hi,tone,warm,n=1500,bw=(1.2,4.2),ln=(.05,.20)):
    "fill between the offsets lo(t) and hi(t) of a line with fine brush strokes; tone and warmth depend on u (0..1 across) and t (0..1 along)"
    q,N,_=frame(line); m=len(q); ts=np.linspace(0,1,m); A=np.array([lo(t) for t in ts]); B=np.array([hi(t) for t in ts])
    e=np.concatenate([q+N*A[:,None],(q+N*B[:,None])[::-1]]); c=la.c; c.save(); c.move_to(*e[0]); [c.line_to(*p) for p in e[1:]]; c.close_path(); c.clip()
    la.poly(e,ramp(COOL,.06))
    for k in range(n):
        f=k/n; u=la.r.uniform(0,1); l=la.r.uniform(*ln); t=la.r.uniform(-.05,1); a=max(0,int(t*m)); b=min(m,int((t+l)*m)); 
        if b-a<3: continue
        tt=(a+b)/2/m; v=tone(u,tt)+la.r.normal(0,.035); col=mixc(ramp(COOL,v),ramp(WARM,v),min(1,max(0,warm(u,tt)))); la.line(q[a:b]+N[a:b]*(A[a:b]+(B[a:b]-A[a:b])*u)[:,None],la.r.uniform(*bw)*(1.7-1.1*f),col,la.r.uniform(.45,.95))
    c.restore(); return e
def edge(la,line,off,w,colf,a=1.,gaps=.0):
    q,N,_=frame(line); m=len(q); O=np.array([off(t) for t in np.linspace(0,1,m)]); p=q+N*O[:,None]
    ph=la.r.uniform(0,9); z=lambda t:max(0,1-gaps*4*max(0,math.sin(t*13+ph)+.35*math.sin(t*31+ph)))
    for i in range(0,m-3,2): t=i/m; la.line(p[i:i+4],w*(.6+.8*math.sin(math.pi*min(1,t+.12)))+.3,colf(t),a*z(t))
def pin(la,x,y,r,warm):
    for q,v in ((1.,.03),(.80,.30),(.62,.55),(.42,.08),(.20,.75)):
        la.c.set_source_rgba(*mixc(ramp(COOL,v),ramp(WARM,v),warm)); la.c.arc(x,y,r*q,0,7); la.c.fill()
    la.c.set_line_width(r*.13); la.c.set_source_rgba(*mixc(ramp(COOL,.95),ramp(WARM,.95),warm),.9); la.c.arc(x,y,r*.74,3.5,5.1); la.c.stroke()
def strut(la,a,b,w0,w1,light,warm,twin=False):
    a,b=np.array(a,float),np.array(b,float); L=np.linspace(a,b,90); s=light
    if twin:   # two thin rods beside the arm
        for o in (-1.15,): 
            R=L[6:-6]+np.array([-(b-a)[1],(b-a)[0]])/np.linalg.norm(b-a)*w0*o; body(la,R,lambda t:-w0*.17,lambda t:w0*.17,lambda u,t:.10+.75*g(u,.3 if s>0 else .7,.2),lambda u,t:warm,120,(.8,1.8),(.2,.6))
    wf=lambda t:w0+(w1-w0)*t
    e=body(la,L,lambda t:-wf(t),lambda t:wf(t)*(1 if .1<t<.9 else .85),lambda u,t:.09+.44*g(u,.20 if s>0 else .80,.15)*(.75+.35*math.sin(t*9+a[0]))+.14*g(u,.62 if s>0 else .4,.2)-.25*(g(t%.34,.17,.018))+.10*g((t+.03)%.34,.17,.02),lambda u,t:warm+.55*(u if s>0 else 1-u)**2,700,(1,3),(.06,.25))
    # recessed channel and plate edges
    body(la,L[18:72],lambda t:-wf(t)*.28,lambda t:wf(t)*.28,lambda u,t:.02+.10*u,lambda u,t:warm,150,(.8,2))
    edge(la,L,lambda t:-wf(t)*.98*s,1.5,lambda t:mixc(ramp(COOL,.86),ramp(WARM,.86),warm),.85,.12); edge(la,L,lambda t:wf(t)*.96*s,2.2,lambda t:mixc(ramp(COOL,.40),ramp(WARM,.55),min(1,warm+.35)),.45,.2)
    for _ in range(30): i=int(la.r.uniform(4,80)); o=la.r.uniform(-.9,.9)*w0; q,N,_2=frame(L); p=q[i]+N[i]*o; la.line([p,p+la.r.normal(0,3.2,2)],la.r.uniform(.5,1.6),ramp(COOL,la.r.choice([.02,.02,.55,.8])),la.r.uniform(.25,.6))
def blade(la,line,side,warm,W=20):
    "side = which side of the line carries the cutting edge (+1/-1)"
    wf=lambda t:W*(.62+.46*math.sin(math.pi*min(1,t*1.25+.10)))*(1-max(0,(t-.35)/.65)**2.3)+.3
    lo=(lambda t:-wf(t)*.75) if side>0 else (lambda t:-wf(t)); hi=(lambda t:wf(t)) if side>0 else (lambda t:wf(t)*.75)
    U=lambda u:u if side>0 else 1-u     # 0 = back of the blade, 1 = cutting edge
    body(la,line,lo,hi,lambda u,t:(.07+.18*g(U(u),.12,.10)+(.05 if U(u)<.52 else .34+.42*g(U(u),.72+.05*math.sin(t*11),.13)*(.55+.45*math.sin(t*15+1)**2)))*(1-.15*t),lambda u,t:warm(t)*(.55+.6*U(u)),2600,(.8,3.2),(.04,.20))
    q,N,_=frame(line); edge(la,line,lambda t:side*wf(t)*.10,1.6,lambda t:(.008,.010,.014),.95); edge(la,line,lambda t:side*wf(t)*.17,.9,lambda t:mixc(ramp(COOL,.7),ramp(WARM,.75),warm(t)),.7,.2)
    edge(la,line,lambda t:side*wf(t)*.965,1.7,lambda t:mixc(ramp(COOL,1),ramp(WARM,1),warm(t)*.8),1.,.02); edge(la,line,lambda t:-side*wf(t)*.73,1.2,lambda t:mixc(ramp(COOL,.80),ramp(WARM,.7),warm(t)),.8,.2)
    m=len(q)
    for k in range(5):     # cut-outs along the back
        i=int(m*(.10+.085*k)); j=i+int(m*.045); w=lambda t:wf(t); o0,o1=-.55,-.14; P=[q[i]+N[i]*side*w(i/m)*o0,q[j]+N[j]*side*w(j/m)*o0,q[j+3]+N[j+3]*side*w(j/m)*o1,q[i+3]+N[i+3]*side*w(i/m)*o1]; la.poly(P,(.006,.008,.012),.95); la.line([P[3],P[2]],.8,mixc(ramp(COOL,.75),ramp(WARM,.75),warm(i/m)),.8)
    # nicks and scratches
    for _ in range(26): i=int(la.r.uniform(.12,.8)*m); o=la.r.uniform(.3,.9)*side*wf(i/m); p=q[i]+N[i]*o; d=la.r.normal(0,3,2)+N[i]*side*3; la.line([p,p+d],.5,mixc(ramp(COOL,.95),ramp(WARM,.95),warm(i/m)),la.r.uniform(.2,.6))
def finish(art,la,glow,shadow=(9,13,9,.62),haze=None):
    h,w=art.shape[:2]; L=cv2.resize(la.arr().astype(np.float32),(w,h),interpolation=cv2.INTER_AREA)/255; a=L[...,3]; rgb=np.where(a[...,None]>.004,L[...,:3]/np.maximum(a[...,None],1e-3),0)
    out=art.astype(np.float32)/255; sh=cv2.GaussianBlur(cv2.warpAffine(a,np.float32([[1,0,shadow[0]],[0,1,shadow[1]]]),(w,h)),(0,0),shadow[2]); out*=1-shadow[3]*sh[...,None]
    r=np.random.default_rng(1).normal(0,1,(h,w)).astype(np.float32); rgb=np.clip(rgb+cv2.GaussianBlur(r,(0,0),.7)[...,None]*.012,0,1); rgb=cv2.GaussianBlur(rgb,(0,0),.55)*.8+rgb*.2
    out=out*(1-a[...,None])+np.clip(rgb,0,1)*a[...,None]
    if glow is not None: G=cv2.GaussianBlur(glow,(0,0),2.2)*.7+cv2.GaussianBlur(glow,(0,0),13)*1.1; out=1-(1-np.clip(out,0,1))*(1-np.clip(G,0,1))
    return np.clip(out*255,0,255).astype(np.uint8)
