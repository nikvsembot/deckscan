"Monowire: the white-hot wire from Lucy's card coils around the whole card and whips up the side"
import g06c
from g06c import *
def path(seed=0):
    "3D-ish curve: angle, centre height, tilt. front of a coil passes below (bottom) or above (top) the card, never over it"
    K=[ # angle(turns), cy, tilt, radius x, roll
      (-.30,1040,90,640,.10),(-.05,905,110,500,.12),(.25,778,120,372,.10),(.5,768,112,352,.05),(.75,760,108,350,.02),(1.0,772,112,346,-.05),(1.25,800,118,350,-.10),(1.5,796,112,356,-.08),(1.75,776,110,352,.0),(2.0,792,112,350,.08),(2.25,836,122,356,.13),(2.5,828,118,362,.10),(2.75,790,120,362,.02),
      (2.98,730,90,420,.0),(3.03,560,30,500,.0),(3.04,360,-20,500,.0),(3.04,180,-60,462,.0),(3.10,70,-100,400,-.05),(3.25,26,-122,360,-.12),(3.5,20,-112,346,-.10),(3.75,26,-110,346,-.02),(4.0,2,-112,350,.08),(4.25,-24,-128,356,.13),(4.5,-4,-120,372,.10),(4.72,10,-120,380,.02),(4.93,-20,-90,430,.0),(4.99,-120,-60,500,.0),(5.0,-215,-60,440,.0),(5.02,-285,0,330,.0)]
    from scipy.interpolate import CubicSpline
    K=np.array(K,float); d=np.r_[0,np.cumsum(np.hypot(np.diff(K[:,0])*2200,np.diff(K[:,1])))]; t=np.linspace(0,d[-1],4200); c=[np.interp(t,d,K[:,i]) for i in range(5)]
    k=np.exp(-np.linspace(-2.5,2.5,131)**2); k/=k.sum(); c=[np.convolve(np.pad(v,65,mode='edge'),k,'valid') for v in c]
    th=c[0]*2*np.pi; x=293+c[3]*np.cos(th); z=np.sin(th); y=c[1]+c[2]*z+c[4]*(x-293); return x,y,z,np.linspace(0,1,len(x))
def wire(o,wd=1.3):
    x,y,z,u=path(); S=2; F=np.zeros((CH*S,CW*S),np.uint8); B=F.copy(); w=(2.2+4.6*((z+1)/2)**1.3)*wd*np.clip(np.minimum(u/.10,(1-u)/.07),.15,1)
    for i in range(len(x)-1):
        p,q=X(x[i],y[i]),X(x[i+1],y[i+1]); f=lambda r:(int(r[0]*S*16),int(r[1]*S*16)); cv2.line(F if z[i]>-.05 else B,f(p),f(q),255,max(1,int(round(w[i]*S))),cv2.LINE_AA,4)
    R=[cv2.resize(m,(CW,CH),interpolation=cv2.INTER_AREA).astype(np.float32)/255 for m in(B,F)]; AL=np.zeros((CH,CW),np.float32)
    for m,k in zip(R,(.62,1.)):
        gap=np.clip(G(cv2.dilate(m,np.ones((9,9))),2.5),0,1)[...,None]; o=o*(1-.85*gap)
        co=np.clip(G(m,.7),0,1); o=scr(o,(co*k)[...,None]*V(.70,.93,1.)); o=scr(o,np.clip(G(m,3.2)*1.5*k,0,1)[...,None]*V(.05,.50,1.)); o=scr(o,np.clip(G(m,11)*1.5*k,0,1)[...,None]*V(.0,.28,1.)); o=scr(o,np.clip(G(m,34)*1.2*k,0,1)[...,None]*V(.0,.14,.75)); AL=np.maximum(AL,co*k)
    tx,ty=X(x[-1],y[-1]); d=np.hypot(XX-tx,YY-ty); o=scr(o,np.clip(np.exp(-(d/7)**2)+.55*np.exp(-d/16),0,1)[...,None]*V(.75,.92,1.)+(np.exp(-d/45)*.6)[...,None]*V(.0,.33,1.))
    rs=np.random.RandomState(4); M=np.zeros((CH*S,CW*S),np.uint8)       # sparks, as on the card
    for i in rs.choice(np.arange(150,4100),80,replace=False):
        a=rs.uniform(0,6.28); r=rs.uniform(12,85); l=rs.uniform(5,26); p=np.array([x[i]+r*math.cos(a),y[i]+r*math.sin(a)]); 
        if -8<p[0]<594 and -8<p[1]<826: continue
        q=p+l*np.array([math.cos(a),math.sin(a)]); f=lambda r:(int(X(*r)[0]*S),int(X(*r)[1]*S)); cv2.line(M,f(p),f(q),int(rs.uniform(110,255)),rs.randint(1,4),cv2.LINE_AA)
    m=cv2.resize(M,(CW,CH),interpolation=cv2.INTER_AREA).astype(np.float32)/255; o=scr(o,m[...,None]*V(.45,.80,1.)); o=scr(o,np.clip(G(m,4)*1.6,0,1)[...,None]*V(.0,.35,1.)); return o,AL
def mixw(n,wire_=1,mant=0,**k):
    "wire in front of all other gear, but behind the Mantis Blades and the card"
    e=table(); cc=card(n); t=mix(n,mant=0,**k); 
    t2,al=wire(t); 
    if mant:
        b=blades(e.copy(),0); d=np.clip(np.abs(b-e).max(2)*3,0,1); s=cv2.morphologyEx(ss(.25,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((5,5))); gap=np.clip(G(cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),3.),0,1)[...,None]; s=G(s,.8)[...,None]; t2=t2*(1-.9*gap); t2=t2*(1-s)+b*s+(scr(t2,np.clip(b-e,0,1))-t2)*(1-s)
    f=over(t2,cc); ax,ay=np.abs(XX-OX-293)-263,np.abs(YY-OY-409)-379; q=np.hypot(np.maximum(ax,0),np.maximum(ay,0))+np.minimum(np.maximum(ax,ay),0)-30; near=np.clip(G(al,20)*4.5,0,1)*np.exp(-(q/11.)**2)*(q<0); f=scr(f,near[...,None]*V(.10,.50,1.)*.85)
    return np.clip(f,0,1)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,60,0,0,cv2.BORDER_REPLICATE)
    A=mixw(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.1).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(A),lab(mixw(4,ws=['guts','night'],mant=1,sw=1))],[lab(mixw(55)),lab(mixw(72,gor=1,mant=1)),lab(mixw(46,ws=['zhuo'],kiro=1,fc=1)),lab(mixw(99,ws=['over','guts'],mant=1,sw=1,kiro=1,fc=1,gor=1))],'kit/07 Monowire.jpg')
