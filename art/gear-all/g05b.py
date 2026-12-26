"Gorilla Arms, big: one giant steel hand rises behind the card and holds it"
import g05
from g05 import *
S2=cv2.copyMakeBorder(cv2.imread('gor2_src.png').astype(np.float32)/255,0,70,0,0,cv2.BORDER_CONSTANT,value=(.15,.07,.03))
def cut2():
    S=S2.copy(); h,w=S.shape[:2]; y,x=np.mgrid[0:h,0:w].astype(np.float32)
    # the caption covers the tip of the index finger: use the middle finger's tip there
    dx,dy=-245,95; m=G(poly((h,w),[(405,840),(640,840),(660,1010),(640,1130),(500,1130),(455,1000)]),3.); bg=S2[1000:1060,900:1100].reshape(-1,3); bgc=np.array([.146,.072,.035],np.float32)
    k=np.float32([[1,0,dx],[0,1,dy]]); tip=cv2.warpAffine(S2,k,(w,h),borderValue=tuple(float(v) for v in bgc)); mt=cv2.warpAffine(G(poly((h,w),[(655,735),(805,735),(850,880),(852,960),(815,1018),(760,1018),(705,940),(668,840)]),1.5),k,(w,h)); 
    text=((y>905)&(x<705))|(y>1012); clean=S.copy(); clean[text&(x>318)]=bgc; clean[(y>1075)]=bgc; clean[(x<75)&(y>900)]=bgc
    idx=G(poly((h,w),[(380,760),(560,760),(600,905),(400,905)]),1.); S=clean*(1-mt[...,None])+tip*mt[...,None]
    d=np.abs(G(S,1.2)-bgc).max(2); f=(d>.035).astype(np.uint8); f[text&(mt<.5)&(x>335)]=0; f=cv2.morphologyEx(f,cv2.MORPH_CLOSE,np.ones((9,9))); f=cv2.morphologyEx(f,cv2.MORPH_OPEN,np.ones((9,9))); n,l,s,_=cv2.connectedComponentsWithStats(f); f=(l==1+s[1:,4].argmax()).astype(np.uint8); inv=1-f; n,l,s,_=cv2.connectedComponentsWithStats(inv)
    for i in range(1,n):
        if s[i,4]<2500: f[l==i]=1
    a=f.astype(np.float32); add=np.zeros_like(a)
    for p in([(290,850),(372,850),(371,890),(352,932),(322,972),(298,968)],[(500,770),(572,800),(610,900),(606,990),(520,985)],[(640,800),(735,870),(760,1000),(738,992),(708,942),(664,868)]): add=np.maximum(add,poly((h,w),p))
    a=np.maximum(a,add); a[poly((h,w),[(609,985),(612,900),(585,815),(600,770),(636,800),(662,868),(700,935),(640,1000)])>.5]=0
    a=ss(.42,.58,G(a,3.)); return S,a.astype(np.float32)
H2,A2=cut2()
def tex2(tone='red'):
    T0,T1,T2=[np.array(t,np.float32) for t in TONE[tone]]; l=H2@V(.36,.34,.30); fine=np.clip((l-G(l,9))*2.6,-.3,.8); red=np.clip((H2[...,2]-H2[...,1])*1.2,0,1); u=np.clip(l*.62+fine*.75+red*.22+.05,0,1); lo=ss(0,.42,u)[...,None]; hi=ss(.55,.95,u)[...,None]; return ((T0*.55*(1-lo)+T1*.86*lo)*(1-hi)+T2*hi).astype(np.float32)
X2=tex2(); TN='red'
def hand(o,k=.80,ang=-20.,src=(640,430),at=(293,300),flip=True,mir=False,br=1.):
    t=math.radians(ang); F=np.diag([-1. if mir else 1.,-1. if flip else 1.]); R=k*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]])@F; q=np.array(X(*at),float); M=np.column_stack([R,q-R@np.array(src,float)]).astype(np.float32); w=lambda i:cv2.warpAffine(i,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,a=w(X2),w(A2); A_=a[...,None]
    c=np.dstack([np.roll(c[...,0],-1,1),c[...,1],np.roll(c[...,2],1,1)])*br; sc=(.82+.18*((YY%4)<2))[...,None]; o=o*(1-.92*A_); o=scr(o,(c*sc*A_).clip(0,1)); e=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1); T=np.array(TONE[TN][1],np.float32); return scr(o,(e[...,None]*(T*.6+.4)).clip(0,1)+G(e,6)[...,None]*T*1.2),a
g05.TONE.update(orange=((.0,.06,.30),(.05,.45,1.),(.70,.92,1.)),lime=((.02,.16,.08),(.25,1.,.62),(.85,1.,.95)))
def dim(c,f): return c*f
def mix(n,ws=(),mant=0,sw=0,kiro=0,fc=0,gor=0,br=None):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy(); busy=bool(ws) or sw or fc
    if kiro: o,al=big(o); AL=np.maximum(AL,al*.8)
    def on(o,t,al=None):
        d=np.clip(np.abs(t-e).max(2)*3,0,1); s=(ss(.25,.6,d) if al is None else np.clip(al*1.3,0,1)).astype(np.float32); s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((5,5)))
        gap=np.clip(G(cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),3.),0,1)[...,None]; o=o*(1-.9*gap); s=G(s,.8)[...,None]; return o*(1-s)+t*s+(scr(o,np.clip(t-e,0,1))-o)*(1-s)
    if gor: t,al=hand(e,k=.82,at=(302,300),br=br or .8); o=on(o,t,al); AL=np.maximum(AL,al*.7)
    if fc: t,al=face(e,'B'); o=on(o,t,al*1.25); AL=np.maximum(AL,al*.6)
    if sw: t,al=satori(e); o=on(o,t,al); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): t,al=FN[ws[i]](e,i); o=on(o,t,al); AL=np.maximum(AL,al)
    if mant: o=on(o,blades(e,0))
    return np.clip(lit(over(o,card(n)),AL),0,1)
def tone(t):
    global X2,TN
    X2=tex2(t); TN=t
if __name__=='__main__':
    C=[]
    for t in('red','white','lime','orange'):
        tone(t); C.append(np.vstack([mix(79,mant=1,gor=1)[:-150],mix(4,['guts','night'],1,1,0,0,1)[:-150],mix(4,['guts','night'],1,1,1,1,1)[:-150]]))
    cv2.imwrite('v.jpg',(cv2.resize(np.hstack(C),None,fx=.44,fy=.44,interpolation=cv2.INTER_AREA)*255).astype(np.uint8),[1,92])
