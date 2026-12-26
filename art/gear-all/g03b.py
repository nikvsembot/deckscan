"Kiroshi without the machine: three ways to use only the iris from the card"
from g21 import *
IR=cv2.imread('iris.jpg').astype(np.float32)/255
def iris(o,cx,cy,rx,ry,op=1.,hole=0.,hud=1.4,edge=1.,dim=.8):
    "the card's iris as a hologram, centre in card units"
    x,y=X(cx,cy); u,v=(XX-x)/rx,(YY-y)/ry; r=np.hypot(u,v); sc=378/max(rx,1)
    pic=cv2.remap(G(IR,max(.8,sc*.45)),(545+u*378).astype(np.float32),(552+v*368).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1)
    g=pic.max(2); loc=G(g,max(6,rx*.10)); fib=np.clip((g-loc)*2.6,-.3,.6); m=1-ss(.97,1.01,r); pp=np.exp(-(r/.36)**6) if hole==0 else 0.
    lum=np.clip(.24+.55*loc+fib,0,1)*(.45+.55*ss(.3,.62,r)); mag=V(1.,.26,.84); cy_=V(1.,.92,.35); w=ss(.80,.98,r)[...,None]
    c=lum[...,None]*(mag*(1-w)+(mag*.45+cy_*.55)*w); wh=np.clip(ss(.62,.92,pic.min(2)),0,1)*hud; c=c*(1-.95*(pp if hole==0 else np.zeros_like(r)))[...,None]; c=scr(c.clip(0,1),(wh[...,None]*V(1.,.95,.92)).clip(0,1))
    c=c*(.80+.20*((YY%4)<2))[...,None]; a=(m*op)[...,None]; o=o*(1-dim*a)+0; o=scr(o,(c*a).clip(0,1)); ring=np.exp(-np.abs(r-.985)*rx/2.2); o=scr(o,(ring*.9*edge*op)[...,None]*V(1.,.80,.75)+(np.exp(-np.abs(r-.985)*rx/16.)*.42*edge*op)[...,None]*V(1.,.30,.80)); return o,m*op
def big(o,rx=468.,ry=505.):
    "the card is the pupil: the iris lines of the card's own eye, sharp, run out from behind it"
    x,y=X(293,409); u,v=(XX-x)/rx,(YY-y)/ry; r=np.hypot(u,v); th=np.arctan2(v,u); N=7; t=(th/(2*np.pi)*N+.25)%1.; t=np.abs(t*2-1); ang=np.radians(48+84*t); rs=.50+.47*np.clip((r-.52)/.48,0,1)
    f=lambda im:cv2.remap(im,(545+np.cos(ang)*rs*385).astype(np.float32),(552+np.sin(ang)*rs*372).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    g=IR.max(2); fine=np.clip((g-G(g,16))*3.4,-.35,.8); l=f(fine.astype(np.float32)); l=G(l,.8)*1.15; m=1-ss(.985,1.005,r); w=ss(.72,.97,r)
    base=.13+.16*np.exp(-((r-.93)/.07)**2)+.17*np.exp(-((r-.66)/.13)**2); lum=np.clip(base+np.clip(l,-.12,1)*.95,0,1)*(.80+.20*((YY%4)<2)); c=lum[...,None]*(V(1.,.30,.92)*(1-w)[...,None]+V(1.,.62,.62)*w[...,None]); c=scr(c.clip(0,1),(np.clip(l-.42,0,1)*1.3)[...,None]*V(1.,.80,1.))
    o=scr(o*(1-.35*m[...,None]),(c*m[...,None]).clip(0,1)); d=np.abs(r-.992)*rx; o=scr(o,np.exp(-d/2.)[...,None]*V(1.,.85,.80)*.95+(np.exp(-d/18.)*.40)[...,None]*V(1.,.35,.80)); return o,m*.75
def lens(o): return iris(o,6,884,120,120)
def pair(o):
    o,a=iris(o,20,850,92,92); o,b=iris(o,566,850,92,92); return o,np.maximum(a,b)
K={'A':big,'B':lens,'C':pair}
def mix(n,ws,mant=0,sw=0,k='B'):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy()
    if k=='A': o,al=big(o); AL=np.maximum(AL,al*.8)
    if mant:
        if k=='A': b=blades(e,0); f=np.clip(G(np.clip(np.abs(b-e).max(2)*3,0,1),1.5),0,1)[...,None]; o=o*(1-f)+b*f
        else: o=blades(o,0)
    if sw: o,al=satori(o); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): o,al=FN[ws[i]](o,i); AL=np.maximum(AL,al)
    if k!='A': o,al=K[k](o); AL=np.maximum(AL,al)
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    import g19c
    def lab(t,s): t=(cv2.copyMakeBorder(t.astype(np.float32),0,50,0,0,cv2.BORDER_REPLICATE)*255).astype(np.uint8); cv2.putText(t,s,(60,130),cv2.FONT_HERSHEY_DUPLEX,3.2,(10,238,252),6,cv2.LINE_AA); return t.astype(np.float32)/255
    g19c.sheet2([lab(mix(79,[],1,k=k),k) for k in'AB'],[lab(mix(55,[],0,0,'A'),'A'),lab(mix(4,['guts','night'],1,1,'A'),'A'),lab(mix(55,[],0,0,'B'),'B'),lab(mix(4,['guts','night'],1,1,'B'),'B')],'kit/03 Kiroshi.jpg')
