"""Card backs as carved and cast objects: height map + materials + light. Our own designs; no game logos or art."""
import numpy as np, cv2, math
from PIL import Image, ImageDraw, ImageFont
import os
W,H,S=eval(os.environ.get('SZ','(488,680,2)')); w,h=W*S,H*S; U=min(w,h)/2
yy,xx=np.mgrid[0:h,0:w].astype(np.float32); X=(xx-w/2)/U; Y=(yy-h/2)/U; R=np.hypot(X,Y); T=np.arctan2(Y,X); YM=h/w
G=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def noise(seed,n,o=1):
    r=np.random.default_rng(seed); out=0; k=1; tot=0
    for _ in range(o): out=out+k*cv2.resize(r.random((max(2,int(n*h/w)),max(2,int(n)))).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC); tot+=k; k*=.55; n*=2.1
    return out/tot
class M:   # masks drawn in card units: x -1..1, y -1.39..1.39
    def __init__(s): s.i=Image.new('L',(w,h),0); s.d=ImageDraw.Draw(s.i)
    def p(s,pts): return [(x*U+w/2,y*U+h/2) for x,y in pts]
    def poly(s,pts,c=255): s.d.polygon(s.p(pts),fill=c); return s
    def circ(s,x,y,r,ry=None,c=255): ry=ry or r; s.d.ellipse([*s.p([(x-r,y-ry)])[0],*s.p([(x+r,y+ry)])[0]],fill=c); return s
    def ring(s,x,y,r,t): s.circ(x,y,r); s.circ(x,y,r-t,c=0); return s
    def rect(s,a,b,c_,d,r=0,c=255): s.d.rounded_rectangle([*s.p([(a,b)])[0],*s.p([(c_,d)])[0]],radius=r*U,fill=c); return s
    def tube(s,pts,wd,c=255):   # smooth line, width list from start to end
        from scipy.interpolate import CubicSpline
        q=np.array(pts,float); t=np.linspace(0,len(q)-1,180); f=[CubicSpline(range(len(q)),q[:,k])(t) if len(q)>2 else np.interp(t,range(len(q)),q[:,k]) for k in(0,1)]; ww=np.interp(np.linspace(0,1,180),np.linspace(0,1,len(wd)),wd) if not np.isscalar(wd) else np.full(180,wd)
        for x,y,r in zip(*f,ww): s.circ(x,y,r/2,c=c)
        return s
    def line(s,pts,wd,c=255): s.d.line(s.p(pts),fill=c,width=max(1,int(wd*U)),joint='curve'); return s
    def text(s,t,x,y,size,font,c=255,sp=0,rot=0):
        f=ImageFont.truetype(font[0],int(size*U),index=font[1]) if isinstance(font,tuple) else ImageFont.truetype(font,int(size*U)); s.d.text(s.p([(x,y)])[0],t,font=f,fill=c,anchor='mm'); return s
    def a(s,mir=False): v=np.asarray(s.i).astype(np.float32)/255; return np.maximum(v,v[:,::-1]) if mir else v
def bev(m,b,z,flat=False):
    d=cv2.distanceTransform((m>.5).astype(np.uint8),cv2.DIST_L2,5)/U; t=np.clip(d/b,0,1); return z*U*(t if flat else np.sqrt(1-(1-t)**2))
class Back:
    def __init__(s,alb,spec=(.25,.25,.25),rough=22): s.Z=np.zeros((h,w),np.float32); s.A=np.zeros((h,w,3),np.float32)+np.array(alb)[::-1]; s.S=np.zeros((h,w,3),np.float32)+np.array(spec)[::-1]; s.E=np.zeros((h,w,3),np.float32); s.r=rough; s.occ=np.ones((h,w),np.float32)
    def add(s,m,z,alb=None,spec=None,sh=.55,soft=.9):   # z = height map in px, put on top; drops a shadow
        m=G(m,soft); k=np.roll(m,(int(.035*U),int(.022*U)),(0,1)); s.occ*=1-sh*G(k,.030*U)*(1-m); s.occ=s.occ*(1-m)+m
        s.Z=s.Z*(1-m)+(z+G(s.Z,20)*m)*m if False else np.where(m>.5,z+s.Z*.0,s.Z*(1-m)+z*m)
        s.E*=(1-m*.985)[...,None]
        if alb is not None: s.A=s.A*(1-m[...,None])+np.array(alb)[::-1]*m[...,None] if np.ndim(alb)==1 else s.A*(1-m[...,None])+alb*m[...,None]
        if spec is not None: s.S=s.S*(1-m[...,None])+np.array(spec)[::-1]*m[...,None]
        return s
    def cut(s,m,z,alb=None): s.Z-=bev(m,.02,z,True); s.occ*=1-.45*G(m,1.5); 
    def glow(s,m,c,k=1.6,a=.02,b=.10,ka=1.2,kb=1.0): c=np.array(c)[::-1]; s.E+=m[...,None]*c*k+(G(m,a*U)*ka+G(m,b*U)*kb)[...,None]*c; return s
    def frame(s,alb,spec,t=.075,z=.035,inner=True):
        m=M().rect(-1,-YM,1,YM,.09).a()*(1-M().rect(-1+t,-YM+t,1-t,YM-t,.05).a()); s.add(m,bev(m,t*.45,z),alb,spec)
        if inner: q=M().rect(-1+t+.035,-YM+t+.035,1-t-.035,YM-t-.035,.03).a()*(1-M().rect(-1+t+.055,-YM+t+.055,1-t-.055,YM-t-.055,.02).a()); s.add(q,bev(q,.01,.012),alb,spec,sh=.2)
        return s
    def out(s,name,wear=.5,seed=1,scr=60,amb=.20,gain=1.0,lx=-.5,ly=-.7):
        r=np.random.default_rng(seed); Z=G(s.Z,.8)+noise(seed,110)*.55*wear+noise(seed+1,260)*.32*wear
        for _ in range(int(scr)): p=(int(r.integers(0,w)),int(r.integers(0,h))); a=r.normal(.6,.6); l=r.uniform(8,90)*S; cv2.line(Z,p,(int(p[0]+math.cos(a)*l),int(p[1]+math.sin(a)*l)),float(Z[p[1],p[0]]-1.0),1,cv2.LINE_AA)
        gx=cv2.Sobel(Z,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(Z,cv2.CV_32F,0,1,ksize=3)/8; nz=1/np.sqrt(gx*gx+gy*gy+1); nx,ny=-gx*nz,-gy*nz; L=np.array((lx,ly,.8)); L/=np.linalg.norm(L); d=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1); hv=L+np.array((0,0,1)); hv/=np.linalg.norm(hv); sp=np.clip(nx*hv[0]+ny*hv[1]+nz*hv[2],0,1)**s.r
        env=(.5+.5*np.sin((ny*2.4+nx*1.4+Y*.9+X*.3)*2.5+.5))**3; ao=np.clip(1-(G(Z,.05*U)-Z)/(.075*U),.35,1.12); pat=.86+.28*noise(seed+2,6,4)
        o=s.A*pat[...,None]*(amb+.95*d)[...,None]+(sp*1.0+env*.45)[...,None]*s.S; o*=(ao*s.occ)[...,None]; lamp=1.16-.34*np.hypot((X+.35)/1.3,(Y+.55)/1.7); o*=np.clip(lamp,.45,1.2)[...,None]*gain; o+=s.E
        o=np.clip(o,0,None); o=o/(1+o*.22); im=cv2.resize(np.clip(o,0,1),(W,H),interpolation=cv2.INTER_AREA); im+=np.random.default_rng(2).normal(0,.008,(H,W,1)); im=(np.clip(im,0,1)*255).astype(np.uint8)
        a=Image.new('L',(W*2,H*2),0); ImageDraw.Draw(a).rounded_rectangle([0,0,W*2-1,H*2-1],radius=46,fill=255); a=np.asarray(a.resize((W,H),Image.LANCZOS)); Image.fromarray(np.dstack([im[...,::-1],a])).save(name+'.png'); print(name,flush=True)
GOLD=((.50,.33,.10),(1.0,.74,.32)); BRASS=((.42,.30,.12),(.85,.65,.34)); STEEL=((.20,.21,.22),(.62,.66,.70)); IRON=((.09,.085,.085),(.38,.36,.36)); SILVER=((.34,.36,.36),(.85,.92,.92))
