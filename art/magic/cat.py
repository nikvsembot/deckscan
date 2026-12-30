"""Sleeping cats seen from above, painted hair by hair (numpy + cv2). Our own art, no game or brand pictures."""
import numpy as np, cv2, math, sys
S=1500; U=S*.40; CX,CY=S/2,S/2
yy,xx=np.mgrid[0:S,0:S].astype(np.float32); X=(xx-CX)/U; Y=(yy-CY)/U
def noise(seed,scale):
    r=np.random.default_rng(seed); n=max(3,int(S/scale)); return cv2.resize(r.random((n,n)).astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC)*2-1
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def light(H,k=1.0):
    H=cv2.GaussianBlur(H.astype(np.float32),(0,0),5); gx=cv2.Sobel(H,cv2.CV_32F,1,0,ksize=5)/128*U; gy=cv2.Sobel(H,cv2.CV_32F,0,1,ksize=5)/128*U
    n=np.sqrt(gx*gx+gy*gy+1); d=(gx*.55+gy*.62+.62)/n; return np.clip(.34+.8*np.clip(d,0,1)*k,0,1.35)
def fur(alb,sh,mask,dx,dy,n,length,seed,wid=2.4,curl=.35):
    """hairs from the smooth picture alb*sh inside mask, following (dx,dy)"""
    r=np.random.default_rng(seed); L=np.zeros((S,S,4),np.uint8); base=np.clip(alb*sh[...,None],0,255)
    m=(mask>.5); L[m]=np.dstack([base*.8,np.full((S,S,1),255)])[m].astype(np.uint8); L=cv2.GaussianBlur(L,(0,0),2)
    ys,xs=np.nonzero(m); i=r.integers(0,len(xs),n); P=np.stack([xs[i],ys[i]],1).astype(float); D=np.stack([dx[ys[i],xs[i]],dy[ys[i],xs[i]]],1); D/=np.linalg.norm(D,axis=1,keepdims=True)+1e-6
    order=np.argsort(-(P[:,0]*D[:,0]+P[:,1]*D[:,1])+r.normal(0,60,n))
    for k in order:
        x,y=P[k]; a=math.atan2(D[k,1],D[k,0])+r.normal(0,.2); l=length*r.uniform(.6,1.25); c=base[int(y),int(x)]*r.normal(1.02,.13)+r.normal(0,3); b=r.normal(0,curl); q=(x,y)
        for s in range(4):
            a+=b/4; p=(q[0]+math.cos(a)*l/4,q[1]+math.sin(a)*l/4); t=max(1,round(wid*(1-s*.25)*r.uniform(.8,1.3)))
            cc=np.clip(c*(1+.07*s),0,255); cv2.line(L,(int(q[0]*8),int(q[1]*8)),(int(p[0]*8),int(p[1]*8)),(*map(float,cc),255.),t,cv2.LINE_AA,3); q=p
    return L.astype(np.float32)/255
def over(b,t): return t+b*(1-t[...,3:])
def shadow(b,t,dx,dy,bl,k):
    a=cv2.GaussianBlur(np.roll(t[...,3],(dy,dx),(0,1)),(0,0),bl)*k; b=b.copy(); b[...,:3]*=(1-a)[...,None]; return b
def curve(pts,n=260):
    pts=np.array(pts,float); t=np.linspace(0,len(pts)-1,n); from_=np.arange(len(pts))
    from scipy.interpolate import CubicSpline
    return np.stack([CubicSpline(from_,pts[:,0])(t),CubicSpline(from_,pts[:,1])(t)],1)
def tube(c,w):
    """distance to a thick line: height, side, position along, direction"""
    best=np.full((S,S),9.,np.float32); A=np.zeros_like(best); DX=np.zeros_like(best); DY=np.zeros_like(best); W=np.zeros_like(best); T=np.gradient(c,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)
    for i in range(0,len(c),2):
        d=np.hypot(X-c[i,0],Y-c[i,1])/w[i]; m=d<best; best[m]=d[m]; A[m]=i/len(c); DX[m]=T[i,0]; DY[m]=T[i,1]; W[m]=w[i]
    return best,A,DX,DY,W
COATS=dict(ginger=dict(a=(52,128,222),b=(24,72,156),w=(196,224,243),stripes=1),grey=dict(a=(138,130,124),b=(74,68,66),w=(226,230,234),stripes=.8),black=dict(a=(52,46,46),b=(30,26,28),w=(232,236,240),stripes=0),calico=dict(a=(214,230,240),b=(214,230,240),w=(226,238,246),stripes=0),cream=dict(a=(168,204,232),b=(112,152,194),w=(222,236,246),stripes=.45))
def cat(coat,seed,flip=False,dens=1.):
    c=COATS[coat]; a,b,w=[np.array(v,np.float32) for v in (c['a'],c['b'],c['w'])]; N1,N2,N3=noise(seed,70),noise(seed+1,200),noise(seed+2,330)
    def coatmap(t,side=None):
        s=sm(.05,.55,np.sin(t+N1*1.1+N2*.9)*c['stripes'])[...,None]*(c['stripes']>0); m=a*(1-s)+b*s
        if coat=='calico':
            o=sm(.12,.2,N3+N1*.18)[...,None]; k=sm(.12,.2,-N3+N1*.18-.05)[...,None]; m=m*(1-o)+np.array((44,118,214),np.float32)*o; m=m*(1-k)+np.array((48,44,46),np.float32)*k
        return m*(1+.06*N1[...,None])
    out=np.zeros((S,S,4),np.float32)
    # body: a round loaf, higher in a ring (back), a soft dip in the middle
    e=np.hypot(X/1.0,(Y+.03)/.86); th=np.arctan2((Y+.03)/.86,X); ed=e+.012*np.sin(th*5+seed)
    H=np.sqrt(np.clip(1-np.clip((ed-.60)/.40,-1,1)**2,0,1))*.42-.20*np.exp(-(e/.27)**2)
    tx,ty=-np.sin(th),np.cos(th)*.86; dx=tx*.9+np.cos(th)*.35; dy=ty*.9+np.sin(th)*.35
    out=over(out,fur(coatmap(th*11+e*2.5),light(H),ed<1,dx,dy,int(52000*dens),52,seed))
    # the hind leg: a round hip on the right
    hx,hy=.50,.18; q=np.hypot((X-hx)/.44,(Y-hy)/.40); h=np.sqrt(np.clip(1-q*q,0,1))*.30+.15; hip=fur(coatmap(np.arctan2(Y-hy,X-hx)*2+q*9),light(h),q<1,(X-hx)*.5-(Y-hy)*.8,(Y-hy)*.5+(X-hx)*.8+.1,int(15000*dens),46,seed+3)
    fade=np.clip(1.25-sm(.72,1.0,q)*(Y<hy+.05),0,1); hip*=np.clip(fade,0,1)[...,None]; out=over(shadow(out,hip,-8,10,16,.35),hip)
    # front paw under the chin
    pw=curve([(-.62,.40),(-.42,.66),(-.12,.74),(.10,.70)]); d,A,DX,DY,W=tube(pw,np.interp(np.linspace(0,1,260),[0,.8,1],[.17,.13,.13])); m=coatmap(A*16); k=sm(.62,.7,A)[...,None]*(coat!='grey'); paw=fur(m*(1-k)+w*k,light(np.sqrt(np.clip(1-d*d,0,1))*.15),d<1,DX,DY,int(7000*dens),30,seed+4)
    out=over(shadow(out,paw,0,8,12,.5),paw)
    # tail: from the hip round the front, tip near the nose
    tl=curve([(.93,.02),(.90,.42),(.62,.76),(.20,.93),(-.22,.93),(-.55,.80)]); d,A,DX,DY,W=tube(tl,np.interp(np.linspace(0,1,260),[0,.15,.75,.95,1],[.15,.165,.155,.11,.07])); m=coatmap(A*34); k=sm(.84,.9,A)[...,None]*(coat in('black','ginger','cream')); nx,ny=X,Y
    tail=fur(m*(1-k)+w*k,light(np.sqrt(np.clip(1-d*d,0,1))*.17),d<1,DX+.35*(np.gradient(d,axis=1)*U),DY+.35*(np.gradient(d,axis=0)*U),int(17000*dens),46,seed+5,curl=.5)
    # head, resting low on the left, turned a little
    ang=math.radians(-14); hx,hy=-.36,.27; u=((X-hx)*math.cos(ang)+(Y-hy)*math.sin(ang)); v=(-(X-hx)*math.sin(ang)+(Y-hy)*math.cos(ang))
    def P(a_,b_): return (hx+a_*math.cos(ang)-b_*math.sin(ang),hy+a_*math.sin(ang)+b_*math.cos(ang))
    def px(a_,b_): p=P(a_,b_); return (CX+p[0]*U,CY+p[1]*U)
    for s in (-1,1):   # ears
        tri=np.array([px(s*.43,-.08),px(s*(.41 if s>0 else .47),-.58),px(s*.05,-.31)],np.float32); mid=tri.mean(0)
        big=np.zeros((S,S),np.uint8); cv2.fillConvexPoly(big,tri.astype(int),255); big=(cv2.GaussianBlur(big,(0,0),9)>120).astype(np.float32)
        inn=np.zeros((S,S),np.uint8); t2=(tri-mid)*.62+mid+np.array([0,10]); cv2.fillConvexPoly(inn,t2.astype(int),255); inn=cv2.GaussianBlur(inn,(0,0),10)[...,None]/255.
        tip=tri[1]-(tri[0]+tri[2])/2; al=(coatmap(X*0+.1*s) if coat!='calico' else np.broadcast_to(np.array((44,118,214) if s<0 else (52,48,50),np.float32),(S,S,3)))*(1-inn)+np.array((128,138,206),np.float32)*inn
        ear=fur(al,.98-.25*inn[...,0]+.0*X,big,tip[0]+0*X,tip[1]+0*X,int(6000*dens),34,seed+7+s); out=over(shadow(out,ear,6,10,12,.4),ear)
    q=np.hypot(u/.44,v/.365+.05*np.cos(u*4)); hh=np.sqrt(np.clip(1-q*q,0,1))*.34+.05*np.exp(-((np.abs(u)-.13)**2+(v-.17)**2)/.012)
    m=coatmap(np.full((S,S),-1.5,np.float32))
    if c['stripes']:   # tabby M and cheek lines
        f=sm(.2,.7,np.cos(u*31))*sm(-.10,-.2,v)*sm(.3,.2,np.abs(u)); g=sm(.3,.8,np.sin(v*38+np.abs(u)*9))*sm(.24,.32,np.abs(u)); m=m*(1-(np.clip(f+g,0,1)*c['stripes']*.85)[...,None])+b*(np.clip(f+g,0,1)*c['stripes']*.85)[...,None]
    muz=np.clip(np.exp(-((np.abs(u)-.085)**2/.011+(v-.17)**2/.0085))*1.6+np.exp(-(u*u/.0022+(v-.0)**2/.03))*(1.3 if coat in('black','calico','ginger') else .3),0,1)[...,None]; m=m*(1-muz)+w*muz
    head=fur(m,light(hh),q<1,(X-P(0,.09)[0]),(Y-P(0,.09)[1])-.02,int(26000*dens),32,seed+9,wid=2.1)
    out=over(shadow(out,head,8,14,22,.6),head); out=over(shadow(out,tail,-2,-8,14,.5),tail)
    # face: closed happy eyes, nose, mouth, whiskers
    F=np.zeros((S,S,4),np.uint8); dk=(24,20,26,255) if coat!='black' else (150,150,160,255)
    def ln(pts,col,t): cv2.polylines(F,[np.array([[int(8*z) for z in px(*p)] for p in pts])],False,col,t,cv2.LINE_AA,3)
    for s in (-1,1):
        ln([(s*(.185+.085*math.cos(t)),.025+.058*math.sin(t)) for t in np.linspace(.12,math.pi-.12,24)],dk,9); ln([(s*.265,.035),(s*.30,.012)],dk,6)
        ln([(s*(.034+.034*math.cos(t)),.165+.032*math.sin(t)) for t in np.linspace(0,math.pi,14)],dk if coat!='black' else (60,50,60,255),5)
        for j in range(3): ln([(s*(.13+.42*t),.155+.025*j+(.05*j-.05)*t+.05*t*t) for t in np.linspace(0,1,12)],(235,240,245,255),2)
    no=np.array([[int(8*z) for z in px(*p)] for p in [(-.036,.105),(.036,.105),(.012,.142),(-.012,.142)]]); cv2.fillConvexPoly(F,no,(140,140,226,255),cv2.LINE_AA,3); cv2.polylines(F,[no],True,(140,140,226,255),7,cv2.LINE_AA,3)
    F=cv2.GaussianBlur(F,(0,0),1.1).astype(np.float32)/255; out=over(out,F)
    out=over(shadow(out,tail,0,0,1,0),tail*0) # keep order
    if flip: out=out[:,::-1]
    return out
if __name__=='__main__':
    import multiprocessing as mp
    names=sys.argv[1].split(','); d=float(sys.argv[2]) if len(sys.argv)>2 else 1
    def go(n): o=cat(n,{'ginger':11,'grey':23,'black':37,'calico':44,'cream':58}[n],dens=d); np.save(f'{n}.npy',cv2.resize(o,(750,750),interpolation=cv2.INTER_AREA)); 
    ps=[mp.Process(target=go,args=(n,)) for n in names]; [p.start() for p in ps]; [p.join() for p in ps]
    row=[]
    for n in names: o=np.load(f'{n}.npy'); bg=np.full((750,750,3),(.09,.14,.22),np.float32); row.append(o[...,:3]+bg*(1-o[...,3:]))
    cv2.imwrite('cats.jpg',np.clip(np.hstack(row),0,1)*255)
