from brush import *
import cv2
g=lambda x,m,s: math.exp(-((x-m)/s)**2)
def blade(seed=3):
    p=P(seed)
    # right arm; the left one is its mirror image
    arm=bez([(.70,1.50),(.90,1.34),(1.06,1.14),(1.19,.88)])
    aw=lambda t:.112-.034*t+.016*math.sin(t*6)
    fling(p,arm,lambda r:r.uniform(.05,.20),26,(.45,.03,.05),(3,11),(.2,.6),.35)
    ribbon(p,arm,aw,lambda u,t:.10+.55*g(u,-.42,.26)+.25*g(u,.80,.16)-.22*g(t%.27,.02,.035)*1.3,1500,(7,17),(.05,.16),lambda u,t:.75*g(u,.86,.20))
    for t0 in (.30,.57,.84):   # plate seams
        i=int(t0*119); a=arm[i]; d=arm[min(119,i+2)]-arm[i-2]; d/=np.hypot(*d); n=np.array([-d[1],d[0]]); s=np.linspace(-1,1,14)[:,None]; q=a+n*s*aw(t0)*.97+d*(1-s**2)*.022; p.stroke(np.stack([X(q[:,0]),X(q[:,1])],1),7,(.01,.012,.02),.95,4,.1); q=q+d*.013; p.stroke(np.stack([X(q[:,0]),X(q[:,1])],1),2.4,(.72,.82,.80),.7,2,.5)
    B=bez([(1.13,.99),(1.43,.74),(1.47,.22),(1.03,-.42)],200); bw=lambda t:(.030+.036*math.sin(math.pi*min(1,t*1.5+.12)))*(1-max(0,(t-.45)/.55)**2.2)+.001
    # cutting edge on the inside (u<0 or >0 decides the side)
    fling(p,B,lambda r:-r.uniform(.03,.16),60,(.62,.05,.07),(2,12),(.15,.5),.34); fling(p,B,lambda r:-r.uniform(.02,.10),30,(.85,.80,.78),(1,4),(.1,.4),.30)
    ribbon(p,B,bw,lambda u,t:.05+.20*g(u,-.55,.35)+.62*g(u,.62,.22)*(0.75+.4*math.sin(t*9+1))+.10*g(u,-.95,.15),2300,(5,13),(.06,.20),lambda u,t:.65*g(u,-.9,.25))
    q=np.stack([X(B[:,0]),X(B[:,1])],1); d=np.gradient(q,axis=0); l=np.hypot(d[:,0],d[:,1]); N=np.stack([-d[:,1]/l,d[:,0]/l],1); hw=np.array([bw(t) for t in np.linspace(0,1,200)])*U
    for o,c_,w_,a_ in ((.18,(.012,.014,.022),4.5,.9),(.90,(.98,1,.96),3.2,.95),(.97,(1,.62,.50),1.6,.8)):
        for j in range(9): a=int(p.r.uniform(.02,.8)*199); b=min(199,a+int(p.r.uniform(20,60))); p.stroke(q[a:b]+N[a:b]*(hw[a:b]*o)[:,None],w_,c_,a_,2,.2)
    # joint
    for r_,c_ in ((.056,(.012,.014,.022)),(.040,(.22,.31,.34)),(.022,(.02,.024,.035))):
        for j in range(26): th=p.r.uniform(0,6.28); s=np.linspace(th,th+1.5,12); rr=r_*U*p.r.uniform(.2,1); p.stroke(np.stack([X(1.145)+np.cos(s)*rr,X(.965)+np.sin(s)*rr],1),6,[v*(1.7 if math.sin(th+.7)<-.2 else 1) for v in c_],1,3,.2)
    p.save('blade.png')
blade()
b=cv2.imread('blade.png',-1); both=np.zeros_like(b); m=b[:,::-1]; 
def over(d,s): a=s[...,3:].astype(np.float32)/255; da=d[...,3:].astype(np.float32)/255; o=a+da*(1-a); rgb=(s[...,:3]*a+d[...,:3]*da*(1-a))/np.maximum(o,1e-4); return np.dstack([rgb,o*255]).astype(np.uint8)
both=over(over(both,m),b); cv2.imwrite('mantis-b.png',both)
c=cv2.imread('mantis.png'); c=cv2.resize(c,(500,700)); bg=np.full((1200,1000,3),(10,11,11),np.uint8); a=both[...,3:]/255.; bg=(bg*(1-a)+both[...,:3]*a).astype(np.uint8); bg[250:950,250:750]=c; cv2.imwrite('v.png',bg)
