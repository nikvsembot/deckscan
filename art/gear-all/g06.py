"Mandibular Upgrade: the metal jaw from its card, straightened, under our card, which is the upper half of the face"
import g05c
from g05c import *
J0=cv2.imread('jaw_src.png').astype(np.float32)/255; GRN=np.array((.42,1.,.30),np.float32); K_=1/.8
def upright(W=1840,H=1000):
    p,q=np.array([808.,180.]),np.array([623.,790.]); d=q-p; t=math.atan2(d[0],d[1]); c,s=math.cos(t),math.sin(t); R=1.19*np.array([[c,-s],[s,c]]); M=np.column_stack([R,np.array([W/2,120.])-R@p]).astype(np.float32); a=cv2.warpAffine(J0,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1)[:,:W//2]; return np.hstack([a,a[:,::-1]])
JU=upright(); JH,JW=JU.shape[:2]
def P2(L,s): P=[((x+(26 if x<734 else 0))*K_ if x<700 else min(x+13,735)*K_,y*K_+2) for x,y in L]; P+=[(JW-x,y) for x,y in P[::-1]]; return G(poly((JH,JW),P),s)
JA=P2([(735,300),(690,304),(650,318),(618,345),(590,378),(545,404),(500,400),(440,396),(385,375),(320,335),(245,312),(200,304),(165,304),(140,318),(130,345),(130,378),(142,412),(172,446),(222,466),(290,470),(325,520),(372,560),(420,618),(468,668),(512,708),(560,722),(610,716),(645,712),(690,742),(735,752)],1.6); JA=ss(.40,.60,G(JA,4.))
def jaw_tex():
    l=(JU@V(.33,.34,.33)).astype(np.float32); l=cv2.bilateralFilter(l,9,.06,6); sh=l-G(l,3.); mid=l-G(l,24); u=np.clip(.22+(l-.42)*.8+mid*1.4+sh*3.6,0,1); lo=ss(.02,.48,u)[...,None]; hi=ss(.55,.95,u)[...,None]; T0,T1,T2=[np.array(t,np.float32) for t in((.06,.17,.02),(.34,.90,.24),(.88,1.,.90))]; col=(T0*(1-lo)+T1*lo)*(1-hi)+T2*hi
    m=P2([(735,300),(690,304),(650,318),(618,345),(592,378),(560,400),(585,418),(640,436),(690,448),(735,450)],3.)*ss(.36,.56,G(l,2.)); tl=ss(.46,1.0,l+sh*4.5+(l-G(l,8))*1.6-.03); tc=tl[...,None]*np.array((1.,1.,.97),np.float32)+(1-tl)[...,None]*np.array((.10,.24,.05),np.float32); return (col*(1-m[...,None])+tc*m[...,None]).astype(np.float32)
JT=jaw_tex()
def jaw(o,k=.61,cy=340,by=818):
    s=k*.8; q=np.array(X(293,by),float); M=np.float32([[s,0,q[0]-JW/2*s],[0,s,q[1]-cy*K_*s]]); f=lambda i:cv2.warpAffine(i,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,a=f(JT),f(JA); A_=a[...,None]; c=np.dstack([np.roll(c[...,0],-1,1),c[...,1],np.roll(c[...,2],1,1)]); o=o*(1-.94*A_); o=scr(o,(c*(.84+.16*((YY%4)<2))[...,None]*A_).clip(0,1)); e=np.clip(a-cv2.erode(a,np.ones((4,4))),0,1); return scr(o,(e[...,None]*(GRN*.65+.35)).clip(0,1)+G(e,6)[...,None]*GRN*1.1),a
def mix(n,ws=(),mant=0,sw=0,kiro=0,fc=0,gor=None,jw=0):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy()
    def on(o,t,al=None):
        d=np.clip(np.abs(t-e).max(2)*3,0,1); s=(ss(.25,.6,d) if al is None else np.clip(al*1.3,0,1)).astype(np.float32); s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((5,5)))
        gap=np.clip(G(cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),3.),0,1)[...,None]; o=o*(1-.9*gap); s=G(s,.8)[...,None]; return o*(1-s)+t*s+(scr(o,np.clip(t-e,0,1))-o)*(1-s)
    if kiro: o,al=big(o); AL=np.maximum(AL,al*.8)
    if fc: o,al=face(o,'B'); AL=np.maximum(AL,al*.6)
    if gor: t,al=two(e,gor); o=on(o,t,al); AL=np.maximum(AL,al*.85)
    if sw: t,al=satori(e); o=on(o,t,al); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): t,al=FN[ws[i]](e,i); o=on(o,t,al); AL=np.maximum(AL,al)
    if jw: t,al=jaw(e); o=on(o,t,al); AL=np.maximum(AL,al)
    if mant: o=on(o,blades(e,0))
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE)
    A=mix(79,mant=1,jw=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.1).sum()))
    cv2.imwrite('v2.jpg',(A[1080:1450,130:960]*255).astype(np.uint8),[1,94])
    g19c.sheet2([lab(A),lab(mix(4,['guts','night'],1,1,0,0,None,1))],[lab(mix(55,jw=1)),lab(mix(72,mant=1,gor='spread',jw=1)),lab(mix(46,['zhuo'],0,0,1,1,None,1)),lab(mix(99,['over','guts'],1,1,1,1,'spread',1))],'kit/06 Mandibular Upgrade.jpg')
