"Mandibular Upgrade after his mantis photo: thin two-part mechanical feelers from the card's bottom corners, tips meeting in a V. The card is the head"
import g02
from g02 import *
S_=2; HH2,WW2=CH*S_,CW*S_; NB=lambda i,s:cv2.GaussianBlur(i,(0,0),s)
P2=lambda L:np.int32(np.round((np.array(L,np.float32)+[OX,OY])*S_*16))
def poly2(L): m=np.zeros((HH2,WW2),np.float32); cv2.fillPoly(m,[P2(L)],1.,cv2.LINE_AA,4); return m
def shade(H,gain=1.):
    g=NB(H.astype(np.float32),1.3); gx=cv2.Sobel(g,cv2.CV_32F,1,0,ksize=3)/8*gain; gy=cv2.Sobel(g,cv2.CV_32F,0,1,ksize=3)/8*gain; z=1/np.sqrt(1+gx**2+gy**2); nx,ny=-gx*z,-gy*z; r=ny*.80+nx*.42
    s=np.clip(-r*1.25+.34,0,1)**1.25*.95+np.clip(r-.30,0,1)*.55+.05*z-np.exp(-((r-.14)/.12)**2)*.22; sp=np.clip(-.50*nx-.58*ny+.64*z,0,1)**22; s=np.clip(s*1.45,0,1); return np.clip(s,0,1).astype(np.float32),np.clip(sp*1.5,0,1).astype(np.float32)
RND=np.random.RandomState(7); GRAIN=NB(RND.rand(HH2,WW2).astype(np.float32),.8); GRAIN=(GRAIN-GRAIN.mean())/GRAIN.std(); SCR=cv2.resize(RND.rand(HH2//3,WW2//40).astype(np.float32),(WW2,HH2),interpolation=cv2.INTER_CUBIC)
class Rig:
    "collects plates from back to front: body light, bright lines, outline, alpha, red"
    def __init__(s): z=lambda:np.zeros((HH2,WW2),np.float32); s.b,s.l,s.o,s.a,s.r=z(),z(),z(),z(),z()
    def plate(s,L,bev=9.,h=9.,tone=1.,cut=None,red=0.,crown=0.,line=.8,screws=()):
        m=poly2(L) if not isinstance(L,np.ndarray) or L.ndim!=2 or L.shape!=(HH2,WW2) else L; ys,xs=np.where(m>.01)
        if len(ys)<20: return
        y0,y1,x0,x1=max(ys.min()-30,0),min(ys.max()+31,HH2),max(xs.min()-30,0),min(xs.max()+31,WW2); q=np.s_[y0:y1,x0:x1]; M=m[q]; D=cv2.distanceTransform((M>.5).astype(np.uint8),cv2.DIST_L2,5)/S_; t=np.clip(D/bev,0,1); H=np.sqrt(np.clip(1-(1-t)**2,0,1))*h
        if crown: H=H+np.sqrt(np.clip(D/(D.max()+1e-3),0,1))*crown
        g=np.zeros_like(M)
        for c in (cut or []): cv2.polylines(g,[P2(c)-np.int32([x0*16,y0*16])],False,1.,3,cv2.LINE_AA,4)
        g=g*(D>3); H=H-NB(g,1.2)*5
        for (cx,cy),r in screws:
            yy,xx=np.mgrid[y0:y1,x0:x1]; d=np.hypot(xx/S_-OX-cx,yy/S_-OY-cy); H=H+np.where(d<r,np.sqrt(np.clip(1-(d/r)**2,0,1))*r*.45,0)-3.*np.exp(-((d-r-1.4)/1.1)**2); a=.7+cx; sl=np.abs((xx/S_-OX-cx)*math.sin(a)-(yy/S_-OY-cy)*math.cos(a)); H=H-3.*((sl<1.1)&(d<r*.75))
        sh,sp=shade(H*S_,1.); sh=np.clip(sh*tone*(1+.05*GRAIN[q])*(.93+.14*SCR[q]),0,1); e=np.clip(M-cv2.erode(M,np.ones((4,4))),0,1); ao=NB(M,9)
        s.b[q]*=1-.75*ao*(1-M); s.l[q]*=1-.75*ao*(1-M); K=1-M; s.b[q]=s.b[q]*K+sh*M; s.l[q]=s.l[q]*K+np.maximum(sp*.75*min(1,tone+.2),e*line)*M; s.o[q]=s.o[q]*K; s.a[q]=np.maximum(s.a[q],M); s.r[q]=s.r[q]*K+red*M
    def disc(s,c,r,**k): t=np.linspace(0,2*math.pi,60); s.plate([(c[0]+r*math.cos(a),c[1]+r*math.sin(a)) for a in t],**k)
    def rod(s,a,b,w,**k): a,b=np.array(a,float),np.array(b,float); d=(b-a)/np.hypot(*(b-a)); n=np.array([-d[1],d[0]])*w/2; s.plate([a+n,b+n,b-n,a-n],**k)
    def piston(s,a,b,w=26):
        a,b=np.array(a,float),np.array(b,float); m=a+(b-a)*.56; s.rod(m-(b-a)*.1,b,w*.50,bev=w*.25,h=w*.24,tone=1.25); s.rod(a,m,w,bev=w*.5,h=w*.45,tone=.95,red=1.); u=(b-a)/np.hypot(*(b-a))
        for f in (.06,.44,.56): p=a+(b-a)*f; s.rod(p-u*3.5,p+u*3.5,w*1.18,bev=4,h=6,tone=.9)
        s.disc(b,w*.46,bev=5,h=7,screws=[((b[0],b[1]),w*.20)]); s.disc(a,w*.55,bev=5,h=7,screws=[((a[0],a[1]),w*.24)])
    def done(s,mir=True):
        if mir:
            w2=(293+OX)*2*S_; f=lambda i:np.pad(i[:,:min(w2,WW2)],((0,0),(0,max(0,w2-WW2))))[:,::-1][:,:WW2]; FA=f(s.a); sh=1-.7*NB(s.a,8)*(1-s.a)
            for n in 'blr': v=getattr(s,n); setattr(s,n,v*s.a+f(v)*sh*(1-s.a))
            s.a=np.maximum(s.a,FA)
        s.o=np.clip(s.a-cv2.erode(s.a,np.ones((7,7))),0,1); f=lambda i:cv2.resize(i,(CW,CH),interpolation=cv2.INTER_AREA).astype(np.float32); return f(s.b),f(s.l),f(s.o),f(s.a),f(s.r*s.a)
def bez(p,n=160): p=np.array(p,float); t=np.linspace(0,1,n)[:,None]; return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t**2*p[2]+t**3*p[3]
def mandible(R,ctrl,w0=96,inner=1,teeth=5,td=30,plates=4,hinge=40,pist=None,tone=.9):
    "a curved insect mandible: toothed steel blade inside, overlapping armour plates outside, screwed hinge"
    C=bez(ctrl); T=np.gradient(C,axis=0); T/=np.hypot(T[:,0],T[:,1])[:,None]; N=np.stack([-T[:,1],T[:,0]],1)*inner; t=np.linspace(0,1,len(C)); w=w0*(1-.10*t)*(np.clip((1-t)/.62,0,1)**.72)*np.clip(.72+t*1.6,0,1)
    out=C-N*(w*.5)[:,None]; inn=C+N*(w*.5)[:,None]
    # toothed inner blade
    ph=np.clip((t-.20)/.70,0,1)*teeth; fr=ph%1; saw=np.where((t>.20)&(t<.90),np.where(fr<.68,fr/.68,(1-fr)/.32),0)*td*(1-.55*t); core=C-N*(w*.10)[:,None]
    R.plate(np.vstack([core,(inn+N*(saw+3)[:,None])[::-1]]).tolist(),bev=13,h=11,tone=1.35,line=1.)
    # armour plates, tip first so each overlaps the next one
    ed=np.linspace(0,.93,plates+1)
    for i in range(plates-1,-1,-1):
        a,b=ed[i],min(ed[i+1]+.035,1.); s=(t>=a)&(t<=b); k=np.where(s)[0]; oo=out[k]; ii=(C+N*(w*.16)[:,None])[k]; L=np.vstack([oo,[oo[-1]*.5+ii[-1]*.5+T[k[-1]]*w0*.10],ii[::-1]]); mid=(out*.55+(C+N*(w*.16)[:,None])*.45); cl=[mid[k[len(k)//6]:k[-len(k)//6]].tolist()]; f=k[int(len(k)*.24)]
        scr_=[((float(mid[f][0]),float(mid[f][1])),max(3.2,w[f]*.075))]; R.plate(L.tolist(),bev=8,h=8,crown=9,tone=tone*(1-.08*(i%2)),cut=cl if i%2==0 else None,screws=scr_)
    c=C[0]+T[0]*w0*.05
    if pist: R.piston(*pist)
    R.disc(c,hinge*1.16,bev=8,h=9,tone=.8); R.disc(c,hinge*.80,bev=6,h=10,tone=1.,screws=[((c[0],c[1]),hinge*.34)]+[((c[0]+hinge*.58*math.cos(a),c[1]+hinge*.58*math.sin(a)),3.) for a in np.arange(6)*math.pi/3+.3])
def palp(R,pts,w=20):
    for i in range(len(pts)-1): R.rod(pts[i],pts[i+1],w*(1-.16*i),bev=w*.4,h=w*.36,tone=1.05)
    for i,p in enumerate(pts[:-1]): R.disc(p,w*.62*(1-.14*i),bev=4,h=6,tone=.85)
def v1():
    "his idea: a mantis's mouth under the card, two toothed mandibles crossing, two feelers"
    R=Rig(); palp(R,[(246,850),(214,906),(250,960),(236,1010)],24); mandible(R,[(96,858),(-120,900),(-60,1120),(326,1150)],w0=128,inner=-1,teeth=6,td=44,plates=4,hinge=44,pist=((232,816),(52,984),28))
    R.plate([(40,800),(293,800),(293,872),(262,880),(236,858),(80,858),(52,840)],bev=8,h=9,crown=6,tone=.85,cut=[[(90,836),(293,836)]],screws=[((70,828),6),((210,846),5)]); return R.done()
def v2():
    "the mandibles hold the whole card from both sides"
    R=Rig(); mandible(R,[(70,868),(-250,860),(-210,230),(22,-66)],w0=134,inner=1,teeth=8,td=30,plates=6,hinge=46,pist=((176,842),(-84,742),26)); R.plate([(20,800),(293,800),(293,884),(190,900),(120,884),(60,850)],bev=8,h=9,crown=6,tone=.85,cut=[[(120,846),(293,846)]],screws=[((180,866),6)]); return R.done()
def v3():
    "four mandibles, one at each corner, close over the card's edge"
    R=Rig(); mandible(R,[(150,846),(-10,960),(-170,850),(-64,560)],w0=108,inner=1,teeth=5,td=32,plates=4,hinge=38,pist=((236,846),(20,914),24)); mandible(R,[(150,-28),(-10,-142),(-170,-32),(-64,258)],w0=108,inner=-1,teeth=5,td=32,plates=4,hinge=38,pist=((236,-28),(20,-96),24))
    for q in (lambda y:y,lambda y:818-y): R.plate([(118,q(800)),(293,q(800)),(293,q(872)),(262,q(884)),(226,q(866)),(196,q(866)),(130,q(838))],bev=8,h=9,crown=6,tone=.85,cut=[[(140,q(832)),(293,q(832))]],screws=[((262,q(856)),6)])
    return R.done()
SJ=cv2.imread('sjaw_src.png').astype(np.float32)/255
def v4():
    "Smasher's real jaw, split down the middle and opened to both sides"
    c=SJ[60:830,150:633]; h,w=c.shape[:2]; m=np.zeros((h,w),np.float32); L=[(10,30),(95,30),(128,90),(118,170),(150,205),(190,185),(300,195),(340,225),(483,215),(483,740),(400,745),(330,640),(262,540),(215,480),(130,490),(80,400),(50,250)]
    cv2.fillPoly(m,[np.int32(L)],1.,cv2.LINE_AA); s=cv2.bilateralFilter(c,7,.05,5); l=(s@V(.3,.4,.3)).astype(np.float32); t=np.clip((l-NB(l,40)*.55)*2.3+.02,0,1); ln=np.clip((NB(l,1.)-NB(l,4))*9-.10,0,1); red=np.clip((s[...,2]-np.maximum(s[...,1],s[...,0]))*5-.5,0,1)
    k=.98; ang=math.radians(4); q=np.array(X(56,430),float); A=k*np.array([[math.cos(ang),-math.sin(ang)],[math.sin(ang),math.cos(ang)]]); M=np.column_stack([A,q-A@np.array([330.,400.])]); f=lambda i:cv2.warpAffine(i,np.float32(M),(CW,CH),flags=cv2.INTER_LINEAR); B=[f(i) for i in (t,ln*m,np.clip(m-cv2.erode(m,np.ones((7,7))),0,1),m,red*m)]; w2=int(586/2+OX); r=[]
    for i in B: F=i.copy(); F[:,w2:]=i[:,:w2][:,::-1][:,:CW-w2]; r.append(F)
    return r
def v5():
    "a steel trap: long fangs on armour plates bite from above and below"
    R=Rig()
    for up in (0,1):
        fy=(lambda y:818-y) if up else (lambda y:y); g=lambda L:[(x,fy(y)) for x,y in L]
        for x,w,l in ((293,92,120),(208,80,104),(130,74,150),(56,68,100),(-10,60,84),(-66,54,64)):
            b=900 if x>-40 else 880; R.plate(g([(x-w/2,b+8),(x-w*.44,b-l*.45),(x-w*.10,b-l),(x+w*.10,b-l),(x+w*.44,b-l*.45),(x+w/2,b+8)]),bev=w*.42,h=w*.34,tone=1.3,line=1.)
        for a,b_ in ((-118,-12),(-20,92),(84,196),(188,293)): 
            y0=884+max(0,(-a-20))*-.35; R.plate(g([(a,y0),(b_,884),(b_-8,948),(b_-26,966),(a+16,960+(y0-884)*.4),(a-6,930+(y0-884))]),bev=9,h=9,crown=7,tone=.85,cut=[g([(a+18,928),(b_-20,928)])],screws=[((( a+b_)/2,fy(912)),6)])
    R.piston((-92,-66),(-92,884),34); return R.done()
def limb(R,a,b,w0,w1,bow=0.,teeth=0,tone=1.,slot=True):
    "a slim steel limb from a to b, a little thicker near its joints, slightly bowed, with a dark slot and a thin rod beside it"
    a,b=np.array(a,float),np.array(b,float); L=np.hypot(*(b-a)); d=(b-a)/L; n=np.array([-d[1],d[0]]); t=np.linspace(0,1,70); C=a+np.outer(t,b-a)+np.outer(np.sin(math.pi*t)*bow,n); w=(w0+(w1-w0)*t)*(1+.34*np.exp(-(t/.10)**2)+.30*np.exp(-((1-t)/.09)**2)*(w1>8))
    q=np.array([C[8]+n*w0*.62,C[-9]+n*w1*.62]); R.rod(q[0],q[1],max(4.5,w0*.20),bev=3,h=4,tone=1.5)
    for e in q: R.disc(e,max(4.,w0*.19),bev=3,h=4,tone=1.)
    if teeth:
        ph=np.clip((t-.30)/.62,0,1)*teeth; f=ph%1; sw=np.where((t>.30)&(t<.92),np.where(f<.7,f/.7,(1-f)/.3),0)*w0*.42; R.plate(np.vstack([C,(C-np.outer(w*.5+sw,n))[::-1]]).tolist(),bev=6,h=7,tone=1.4)
    R.plate(np.vstack([C+np.outer(w*.5,n),(C-np.outer(w*.5,n))[::-1]]).tolist(),bev=w0*.34,h=w0*.30,crown=3,tone=tone,cut=[C[14:30].tolist(),C[38:56].tolist()] if slot else None)
    for k in (11,34,59): p=C[k]; ww=w[k]*.62; R.rod(p-d*2.6,p+d*2.6,ww*2,bev=2.5,h=5,tone=.95)
    return C
def edge(R,a,t,w,bow,tone=1.2):
    "a thin mantis-style blade: straight back, bellied cutting edge, needle tip, bright ground edge and a dark groove"
    a,t=np.array(a,float),np.array(t,float); L=np.hypot(*(t-a)); d=(t-a)/L; n=np.array([-d[1],d[0]]); u=np.linspace(0,1,90)
    B=a+np.outer(u,t-a)+np.outer(np.sin(math.pi*u)*bow,n)
    W=w*np.interp(u,[0,.05,.13,.32,.6,.85,1],[.5,.62,.86,1.,.80,.40,.0])
    up=B-np.outer(W*.40,n); lo=B+np.outer(W*.60,n)
    R.plate(np.vstack([up,lo[::-1]]).tolist(),bev=w*.20,h=8,tone=1.75)
    k=slice(3,84); R.plate(np.vstack([up[k],(B+np.outer(W*.16,n))[k][::-1]]).tolist(),bev=5,h=9,crown=3,tone=tone*.8,cut=[(B-np.outer(W*.12,n))[16:58].tolist()])
    for q in (8,14): R.disc(B[q]-n*W[q]*.1,3.6,bev=1.5,h=3,tone=.6)
def bez(P,m=160):
    P=np.array(P,float); t=np.linspace(0,1,m)[:,None]; C=(1-t)**3*P[0]+3*(1-t)**2*t*P[1]+3*(1-t)*t*t*P[2]+t**3*P[3]
    l=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))]; q=np.linspace(0,l[-1],m); C=np.stack([np.interp(q,l,C[:,0]),np.interp(q,l,C[:,1])],1)
    d=np.gradient(C,axis=0); d/=np.hypot(*d.T)[:,None]; return C,np.stack([-d[:,1],d[:,0]],1),l[-1]
def bent(R,P,w0,w1,seg,hook=False,tone=1.):
    "a bent mouth part: round steel segments that overlap along a curve, a thin cable on the inner side, round (not sharp) edges"
    C,n,L=bez(P); m=len(C); w=np.interp(np.linspace(0,1,m),[0,1],[w0,w1])
    I=C-n*(w*.60)[:,None]; k=slice(6,int(m*.86)); cw=max(3.2,w0*.13)
    R.plate(np.vstack([(I+n*cw)[k],(I-n*cw)[k][::-1]]).tolist(),bev=cw*.8,h=5,tone=1.5)
    R.plate(np.vstack([C+n*(w*.34)[:,None],(C-n*(w*.34)[:,None])[::-1]]).tolist(),bev=w0*.2,h=5,tone=.55)
    e=np.linspace(0,m-1,seg+1)
    for a in range(seg-1,-1,-1):
        x=np.arange(int(e[a]),min(m,int(e[a+1])+(1 if a==seg-1 else -1))); u=(x-x[0])/max(1,x[-1]-x[0]); g=np.interp(u,[0,.12,.8,1],[.86,1.06,.96,.80])
        if hook and a==seg-1: g=np.interp(u,[0,.1,.5,.85,1],[.9,1.05,.80,.42,.12])
        ww=(w[x]*g*.5)[:,None]; R.plate(np.vstack([C[x]+n[x]*ww,(C[x]-n[x]*ww)[::-1]]).tolist(),bev=w[x].mean()*.34,h=w[x].mean()*.32,crown=4,tone=tone*(1.12 if a%2 else .92))
        if w[x[0]]>13 and not(hook and a==seg-1): c=len(x)//2; R.disc(C[x[c]],max(2.6,w[x[c]]*.13),bev=1.5,h=3,tone=.5)
def horn(R,P,w0,w1,tip=False,tone=1.):
    "one single smooth bent piece of steel: swells a little after the joint, thins out evenly, one long groove and a slim lighter spine along the outer side"
    C,n,L=bez(P,240); u=np.linspace(0,1,len(C)); w=w0+(w1-w0)*u**1.15; w*=np.interp(u,[0,.10,.30,1],[.84,1.06,1.0,1.])
    if tip: w*=np.interp(u,[0,.80,.93,1],[1,1,.72,.10])
    W=w[:,None]; k=slice(int(240*.13),int(240*(.80 if tip else .84)))
    g=np.vstack([(C-n*W*.02)[k],(C-n*W*.17)[k][::-1]]).tolist() if w0>25 else None
    R.plate(np.vstack([C+n*W*.5,(C-n*W*.5)[::-1]]).tolist(),bev=w0*.30,h=w0*.30,crown=5,tone=tone)
    if g: R.plate(g,bev=2,h=2,tone=.32)
    k=slice(int(240*.08),int(240*.90)); R.plate(np.vstack([(C+n*W*.40)[k],(C+n*W*.20)[k][::-1]]).tolist(),bev=w0*.07,h=4,tone=1.45)
def feeler(o=0.):
    "bent mechanical mantis mouth: a side = short upper part, clear elbow, longer bent lower part with a small hooked end; a small thin inner pair behind (o: opening)"
    R=Rig(); A=(2,806); B=(-152-20*o,678); T=(272-100*o,1168+16*o)
    p=(128,822); q=(150-10*o,908); r=(252-40*o,1010+8*o)
    horn(R,[q,(158-12*o,960),(200-26*o,1000),r],19,9,tip=True,tone=.95); horn(R,[p,(112,850),(122-6*o,886),q],20,19,tone=.9)
    R.disc(q,14,bev=3,h=6,tone=.95); R.disc(q,4,bev=1.5,h=3,tone=1.3,red=1.)
    horn(R,[B,(-176-22*o,880),(-18-60*o,1088+10*o),T],46,18,tip=True,tone=1.1)
    horn(R,[A,(-44,778),(-104-8*o,730),B],38,42)
    R.disc(B,34,bev=6,h=9,tone=.85); R.disc(B,22,bev=4,h=9,tone=1.05,screws=[((B[0],B[1]),9)]); R.disc(B,6,bev=2,h=3,tone=1.3,red=1.)
    R.disc(A,34,bev=6,h=9,tone=.85); R.disc(A,23,bev=5,h=9,tone=1.05,screws=[((A[0],A[1]),10)]); R.disc(A,6,bev=2,h=3,tone=1.3,red=1.)
    return R.done()
LEM=V(.05,.80,1.); PARTS={'M':feeler()}
def jawm(o,k):
    p=PARTS[k]; return holo(o,p[:4],FI,V(.86,.88,.88),V(.25,.93,1.),LEM*1.1,hi=V(.92,1.,1.),red=p[4]*.9,cuts=((-40,6,-9),(300,6,8),(905,7,-10)),seed=4)
m=open('g14.py').read(); m=m[m.index("def mixm("):m.index("if __name__")].replace("def mixm(n,dead=1,","def mixj(n,jw='M',sy=0,sh=0,dead=0,").replace("    if ber: c,a=spine","    if sh: g,a=shield(g); AL=np.maximum(AL,a)\n    if jw: c,a=jawm(e.copy(),jw); g=on(g,c,a); AL=np.maximum(AL,a)\n    if ber: c,a=spine").replace("    if k: g=layer","    if sh: g=hit(g)\n    if sy: c,a=dock(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)\n    if k: g=layer").replace("    if adr_ and not","    if sy: g=trail(g,cc)\n    if adr_ and not"); exec(m)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,176,0,0,cv2.BORDER_REPLICATE); F='kit/06 Mandibular Upgrade.jpg'
    A=mixj(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixj(79)),lab(mixj(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixj(55,mant=1,sy=1)),lab(mixj(72,rel=1,net=1,ber=1)),lab(mixj(46,gor=1,ws=['zhuo'],sh=1)),lab(mixj(99,sy=1,sh=1,rad=1,adr_=1,dead=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],F); with_card(F,'mandcard.png')
