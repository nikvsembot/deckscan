import cv2,numpy as np,math,sys; sys.path.insert(0,'/home/claude/paint')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); G=lambda m,s:cv2.GaussianBlur(m,(0,0),s); scr=lambda a,b:1-(1-np.clip(a,0,1))*(1-np.clip(b,0,1))
def poly(shape,pts): m=np.zeros(shape[:2],np.uint8); cv2.fillPoly(m,[np.int32(np.array(pts)*8)],255,cv2.LINE_AA,3); return m.astype(np.float32)/255
def mantis_piece():
    a=cv2.imread('mantis.jpg').astype(np.float32)/255; B=[(476,122),(500,125),(520,131),(560,138),(600,148),(640,159),(670,171),(700,185),(735,204),(770,223),(810,244),(850,269),(871,286),(866,290),(840,277),(800,256),(760,237),(720,216),(690,202),(660,191),(625,180),(590,170),(570,162),(548,154),(530,150)]
    R=[(499,136),(499,158),(515,171),(545,184),(568,199),(573,212),(610,236),(645,239),(664,246),(670,236),(657,221),(630,199),(602,172),(589,175),(592,183),(560,166),(535,149)]
    m=np.maximum(poly(a.shape,B),poly(a.shape,R)); l=a.max(2); d=a.max(2)-a.min(2); hole=ss(.50,.66,l)*(1-ss(.16,.28,a[...,0]-a[...,2])); X=np.arange(a.shape[1]); al=m*(1-hole*((X>505)&(X<665))); al=np.maximum(al*1.,0); x0,y0,x1,y1=460,105,890,305; return np.dstack([a,al])[y0:y1,x0:x1],(x0,y0)
def warp(p,M,wh): return np.clip(cv2.warpAffine(p,np.float32(M),wh,flags=cv2.INTER_CUBIC),0,1)
def simil(s0,s1,d0,d1,flip):   # two source points onto two target points, optionally mirrored
    s0,s1,d0,d1=[np.array(v,float) for v in(s0,s1,d0,d1)]; F=np.diag([1.,-1.]) if flip else np.eye(2); u=F@(s1-s0); v=d1-d0; k=np.hypot(*v)/np.hypot(*u); a=math.atan2(v[1],v[0])-math.atan2(u[1],u[0]); R=k*np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]])@F; t=d0-R@s0; return np.column_stack([R,t])
CY,PK=np.array([1.,.86,.34],np.float32),np.array([.52,.27,1.],np.float32)
def holo(base,p,seed=3,glitch=1.,dim=.72,line=1.,scan=4,k=1.):
    "the cut-out itself as a hologram: its own light and dark, blue parts blue, red parts pink"
    h,w=base.shape[:2]; a=p[...,3]; c=p[...,:3]; l=c@np.array([.2,.45,.35],np.float32); v=l[a>.6]; lo,hi=np.percentile(v,3),np.percentile(v,97); L=np.clip((l-lo)/(hi-lo+1e-4),0,1)**1.15
    r=ss(.03,.22,c[...,2]-np.maximum(c[...,0],c[...,1]))[...,None]; gx=cv2.Sobel(G(L*a,.8),cv2.CV_32F,1,0); gy=cv2.Sobel(G(L*a,.8),cv2.CV_32F,0,1); e=np.clip(cv2.magnitude(gx,gy)*1.0-.12,0,1)*a; al8=(a*255).astype(np.uint8); o=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1)
    col=CY*(1-r)+PK*r; I=((.10+.80*L)*a+e*.75*line)[...,None]*col+(o*.95*line)[...,None]*(col*.7+.3); I=I*(.74+.26*((np.arange(h)%scan)<scan/2))[:,None,None]
    q=np.random.default_rng(seed); J=I.copy(); A=a.copy(); y=0
    while y<h:
        b=int(3+q.random()**2*46)
        if q.random()<.16: s=int(np.clip(q.normal(0,6),-9,9)*glitch); J[y:y+b]=np.roll(I[y:y+b],s,1); A[y:y+b]=np.roll(a[y:y+b],s,1)
        y+=b
    s=max(1,int(round(2*glitch))); S=np.stack([np.roll(J[...,0],-s,1),np.roll(J[...,1],-s,1)*.8+J[...,1]*.2,np.roll(J[...,2],s,1)],2)
    out=base*(1-dim*G(A,1.2)[...,None]); return scr(out,(S+G(S,5)*.45+G(S,22)*.55)*k)
