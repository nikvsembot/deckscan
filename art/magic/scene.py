import numpy as np, cv2, math
from PIL import Image
D='/home/claude/deckscan/css/magic/'
r=np.random.default_rng(5)
def save(o,p,size,q=82):   # premultiplied BGRA 0..1
    o=cv2.resize(o,(size,size),interpolation=cv2.INTER_AREA); a=o[...,3:]; c=np.where(a>1e-3,o[...,:3]/np.maximum(a,1e-3),0); Image.fromarray((np.clip(np.dstack([c[...,::-1],a]),0,1)*255).astype('uint8')).save(p,quality=q,method=6)
def drop(o,k=.72):
    n=o.shape[0]; a=o[...,3]; s=np.zeros_like(a)
    for dy,b,w in ((10,8,.6),(22,26,.55)): s=1-(1-s)*(1-cv2.GaussianBlur(np.roll(a,(dy,dy//2),(0,1)),(0,0),b)*w)
    t=np.zeros_like(o); e=np.clip(np.minimum.outer(np.minimum(np.arange(n),n-1-np.arange(n)),np.full(n,1e9))/50,0,1); e=e*e.T; t[...,3]=s*k*e; return o+t*(1-o[...,3:])
cats={}
for n in ('ginger','calico','black','grey'):
    o=np.load(n+'.npy'); o[...,:3]*=np.array((.80,.9,.98)); o[...,:3]*=(.9 if n!='black' else 1.02); cats[n]=drop(o)
    if n=='black': cats[n]=cats[n][:,::-1].copy()
    save(cats[n],D+f'cat-{n}.webp',480)
# ball of wool
S=900; L=np.zeros((S,S,4),np.uint8); R=330; c=(S/2,S/2)
cv2.circle(L,(S//2,S//2),R-6,(50,32,110,255),-1,cv2.LINE_AA)
for band in range(11):
    ax=r.normal(0,1,3); ax/=np.linalg.norm(ax); ax[2]=abs(ax[2]); u=np.cross(ax,(0,0,1.)); u/=np.linalg.norm(u)+1e-6; v=np.cross(ax,u); of=r.uniform(-.35,.35)
    for j in range(15):
        h=of+(j-7)*.05
        if abs(h)>.97: continue
        rr=math.sqrt(1-h*h); t=np.linspace(0,2*math.pi,160); p=ax*h+rr*(np.cos(t)[:,None]*u+np.sin(t)[:,None]*v)
        for i in range(159):
            if p[i,2]<0.02: continue
            l=max(0,p[i]@np.array((-.5,-.6,.62)))*.85+.28; tw=.86+.14*math.sin(i*1.9+j); q0=(int((c[0]+p[i,0]*R)*8),int((c[1]+p[i,1]*R)*8)); q1=(int((c[0]+p[i+1,0]*R)*8),int((c[1]+p[i+1,1]*R)*8))
            if j%1==0: cv2.line(L,q0,q1,(30*l,20*l,70*l,255),15,cv2.LINE_AA,3)
        for i in range(159):
            if p[i,2]<0.02: continue
            l=max(0,p[i]@np.array((-.5,-.6,.62)))*.85+.28; tw=.84+.16*math.sin(i*1.9+j); q0=(int((c[0]+p[i,0]*R)*8),int((c[1]+p[i,1]*R)*8)); q1=(int((c[0]+p[i+1,0]*R)*8),int((c[1]+p[i+1,1]*R)*8)); cv2.line(L,q0,q1,(min(255,150*l*tw),min(255,104*l*tw),min(255,232*l*tw),255),10,cv2.LINE_AA,3)
wool=drop(L.astype(np.float32)/255)
def thread(img,pts,w):
    from scipy.interpolate import CubicSpline
    p=np.array(pts,float); t=np.linspace(0,len(p)-1,900); q=np.stack([CubicSpline(range(len(p)),p[:,k])(t) for k in (0,1)],1)
    sh=np.zeros(img.shape[:2],np.float32); cv2.polylines(sh,[(q+[w*.6,w*.9]).astype(int)],False,1.,int(w*1.5),cv2.LINE_AA); img*=(1-.55*cv2.GaussianBlur(sh,(0,0),w*.5))[...,None]
    cv2.polylines(img,[(q*8).astype(int)],False,(.24,.16,.40),int(w*1.15),cv2.LINE_AA,3)
    for i in range(0,898,2):
        k=.72+.28*math.sin(i*.42); cv2.line(img,tuple((q[i]*8).astype(int).tolist()),tuple((q[i+2]*8).astype(int).tolist()),(.52*k,.36*k,.80*k),max(1,int(w*.7)),cv2.LINE_AA,3)
def paw(img,x,y,s,a,k):
    m=np.zeros(img.shape[:2],np.float32)
    def e(dx,dy,rx,ry,an): 
        ca,sa=math.cos(a),math.sin(a); cv2.ellipse(m,(int(x+(dx*ca-dy*sa)*s),int(y+(dx*sa+dy*ca)*s)),(int(rx*s),int(ry*s)),math.degrees(a)+an,0,360,1.,-1,cv2.LINE_AA)
    e(0,.25,.42,.34,0); e(-.50,-.18,.15,.21,-22); e(-.19,-.46,.16,.23,-6); e(.19,-.46,.16,.23,6); e(.50,-.18,.15,.21,22)
    m=cv2.GaussianBlur(m,(0,0),s*.045)*k*(.6+.4*cv2.resize(r.random((60,60)).astype(np.float32),(m.shape[1],m.shape[0]))); img[:]=img*(1-m[...,None])+np.array((.66,.78,.88))*m[...,None]
def paste(img,o,cx,cy,sz,rot=0):
    o=cv2.resize(o,(sz,sz),interpolation=cv2.INTER_AREA); o=cv2.warpAffine(o,cv2.getRotationMatrix2D((sz/2,sz/2),rot,1),(sz,sz)); H,W=img.shape[:2]; x,y=int(cx-sz/2),int(cy-sz/2); a,b=max(0,x),max(0,y); c_,d=min(W,x+sz),min(H,y+sz); q=o[b-y:d-y,a-x:c_-x]; img[b:d,a:c_]=q[...,:3]+img[b:d,a:c_]*(1-q[...,3:])
for m in 'WP':
    im=cv2.imread(D+f'table{m}.webp').astype(np.float32)/255; H,W=im.shape[:2]
    im=np.clip(im*np.array((1.06,1.05,1.08))*1.08,0,1)
    trail=[(.30+.055*i,.70-.062*i+(.022 if i%2 else -.022)) for i in range(8)] if m=='W' else [(.30+.05*i+(.035 if i%2 else -.035),.76-.066*i) for i in range(9)]
    for i,(a,b) in enumerate(trail): paw(im,a*W,b*H,min(W,H)*.032,math.atan2(.055*W,.062*H) if m=='W' else math.atan2(.05*W,.066*H),.17)
    if m=='W': thread(im,[(.52*W,.045*H),(.47*W,.12*H),(.40*W,.07*H),(.35*W,.13*H),(.28*W,.06*H),(.21*W,.10*H),(.17*W,.16*H)],8); paste(im,wool,.545*W,.02*H,270)
    else: thread(im,[(.42*W,.05*H),(.36*W,.085*H),(.46*W,.115*H),(.36*W,.15*H),(.22*W,.13*H),(.12*W,.17*H)],8); paste(im,wool,.44*W,.022*H,250)
    cv2.imwrite(f'cats{m}.png',(im*255).astype('uint8')); Image.fromarray((im[...,::-1]*255).astype('uint8')).save(D+f'cats{m}.webp',quality=80,method=6)
    g=cv2.imread(D+f'imperium{m}G.webp') if False else None
    if m=='W':
        t=im.copy(); paste(t,cats['ginger'],.86*W,.70*H,620); paste(t,cats['black'],.13*W,.66*H,560); paste(t,cats['calico'],.84*W,.16*H,480); cv2.imwrite('mock.jpg',t*255); Image.fromarray((cv2.resize(t,(400,225),interpolation=cv2.INTER_AREA)[...,::-1]*255).astype('uint8')).save(D+'catsT.webp',quality=78)
# warm candle light layer
for m,(W,H) in dict(W=(849,478),P=(480,853)).items():
    y,x=np.mgrid[0:H,0:W]; d=np.hypot(x-.04*W,(y-.05*H)); g=np.exp(-d/(.30*max(W,H)))[...,None]*np.array((255,150,62))*.42; Image.fromarray(np.clip(g,0,255).astype('uint8')).save(D+f'cats{m}G.webp',quality=70)
