"Gorilla Arms: the official picture of the arm, both arms reach out from behind the bottom corners"
from g04b import *
SR=cv2.imread('gor_src.png').astype(np.float32)/255
def cut():
    h,w=SR.shape[:2]; y,x=np.mgrid[0:h,0:w].astype(np.float32); m=np.zeros((h,w),bool); out=(y+x*1.05<620)|((x-420)*1.0+(y-780)*1.55>330)&(y>560); bgp=[np.polyfit(np.arange(5),np.zeros(5),1)]
    A=np.c_[np.ones(out.sum()),x[out]/w,y[out]/h,(x[out]/w)**2,(y[out]/h)**2]; bg=np.dstack([sum(k*t for k,t in zip(np.linalg.lstsq(A,SR[...,i][out],rcond=None)[0],(1,x/w,y/h,(x/w)**2,(y/h)**2))) for i in range(3)])
    d=np.abs(G(SR,1.)-bg).max(2); f=(d>.042).astype(np.uint8); f=cv2.morphologyEx(f,cv2.MORPH_CLOSE,np.ones((7,7))); f=cv2.morphologyEx(f,cv2.MORPH_OPEN,np.ones((5,5))); n,l,s,_=cv2.connectedComponentsWithStats(f); f=(l==1+s[1:,4].argmax()).astype(np.uint8)
    inv=1-f; n,l,s,_=cv2.connectedComponentsWithStats(inv)
    for i in range(1,n):
        if s[i,4]<1500: f[l==i]=1
    return G(f.astype(np.float32),1.2),d
GA,GD=cut()
TONE={'red':((.10,.02,.42),(.16,.16,1.),(.78,.80,1.)),'green':((.10,.30,.03),(.35,1.,.30),(.85,1.,.88)),'white':((.34,.26,.20),(1.,.86,.72),(1.,1.,1.))}
def tex(tone='green'):
    T0,T1,T2=[np.array(t,np.float32) for t in TONE[tone]]
    c=SR; l=c@V(.30,.40,.30); r=np.clip((c[...,2]-np.maximum(c[...,0],c[...,1]))*3.2,0,1); h,w=l.shape; y,x=np.mgrid[0:h,0:w].astype(np.float32)
    arm=G((((x-250)*.55+(630-y)*1.0)>-20).astype(np.float32),6)*np.clip(1.-ss(600,625,y)*(x<375),0,1); arm=np.maximum(G(arm,2),((y>560)&(y<830)).astype(np.float32)*ss(-4,5,x-(379-np.clip(y-615,0,250)*.15)))
    fine=np.clip((l-G(l,8))*3.2,-.3,.8); s=np.clip(l,0,1)**.72; hand=np.clip(.13+s*.95+fine*.8,0,1); ar=np.clip(.26+G(c[...,2],1.6)**.8*.80+fine*.35,0,1)
    u=np.clip(hand*(1-arm)+ar*arm,0,1); u=np.clip((u-.10)/.80,0,1)[...,None]; lo=ss(0.,.55,u[...,0])[...,None]; hi=ss(.60,1.,u[...,0])[...,None]; col=(T0*(1-lo)+T1*.92*lo)*(1-hi)+T2*hi
    return col.clip(0,1).astype(np.float32),arm.astype(np.float32)
GT,GM=tex()
ET=TONE['green'][1]
def arms(o,k=.56,wr=(28,838),ang=-38.):
    t=math.radians(ang); AL=np.zeros((CH,CW),np.float32)
    for s in(0,1):
        R=k*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); p=np.array([315.,600.]); 
        if s: R=np.diag([-1.,1.])@R
        q=np.array(X(586-wr[0] if s else wr[0],wr[1]),float); M=np.column_stack([R,q-R@p]).astype(np.float32); w=lambda i:cv2.warpAffine(i,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,a,m=w(G(GT,.8)),w(GA),w(GM)
        sh=np.roll(c,2,1); c=np.dstack([np.roll(c[...,0],-1,1),c[...,1],np.roll(c[...,2],1,1)]); sc=(.80+.20*((YY%4)<2))[...,None]; A_=a[...,None]; o=o*(1-.92*A_); o=scr(o,(c*sc*1.12*A_).clip(0,1))
        e=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1)[...,None]; ec=np.array(ET,np.float32)*.6+.4; o=scr(o,(e*ec*1.05).clip(0,1)); o=scr(o,G(e[...,0],6)[...,None]*1.2*np.array(ET,np.float32)); AL=np.maximum(AL,a)
    return o,AL
def mix(n,ws=(),mant=0,sw=0,kiro=0,fc=0,gor=0):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy()
    if kiro: o,al=big(o); AL=np.maximum(AL,al*.8)
    if fc: o,al=face(o,'B'); AL=np.maximum(AL,al*.6)
    def on(o,t,al=None):
        d=np.clip(np.abs(t-e).max(2)*3,0,1); s=(ss(.25,.6,d) if al is None else np.clip(al*1.3,0,1)).astype(np.float32); s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((5,5)))
        gap=np.clip(G(cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),3.),0,1)[...,None]; o=o*(1-.88*gap); s=G(s,.8)[...,None]; return o*(1-s)+t*s+(scr(o,np.clip(t-e,0,1))-o)*(1-s)
    if sw: t,al=satori(e); o=on(o,t,al); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): t,al=FN[ws[i]](e,i); o=on(o,t,al); AL=np.maximum(AL,al)
    if gor: t,al=arms(e); o=on(o,t,al); AL=np.maximum(AL,al)
    if mant: o=on(o,blades(e,0))
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    cv2.imwrite('v2.jpg',(np.hstack([GT*GA[...,None],np.repeat(GA[...,None],3,2)])[::1]*255).astype(np.uint8),[1,90])
    r=[mix(79,gor=1),mix(79,mant=1,gor=1),mix(4,['guts','night'],1,1,1,1,1)]; f=lambda t:cv2.resize(t,None,fx=.62,fy=.62,interpolation=cv2.INTER_AREA)
    cv2.imwrite('v.jpg',(np.hstack([f(t) for t in r])*255).astype(np.uint8),[1,92]); cv2.imwrite('v2.jpg',(r[2][1080:1530,60:1030]*255).astype(np.uint8),[1,93])
