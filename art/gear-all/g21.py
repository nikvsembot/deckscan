"Satori: the whole katana from the game picture, upright behind the middle of the card"
import g19e
from g19e import *
S0=piece_light(cv2.imread('satori_src.png'))
# the cut-out lost the brightest steel (as light as the background): put the blade's outline back, traced on the picture
_t=np.array([(470,209),(600,208),(718,206),(818,204),(918,200),(1018,196),(1118,190.5),(1218,182),(1318,173),(1399,167)]); _b=np.array([(470,252),(600,252),(718,250),(818,246),(918,240),(1018,233),(1118,225),(1218,213),(1318,201),(1366,195)])
_pt=np.polyfit(_t[:,0],_t[:,1],3); _pb=np.polyfit(_b[:,0],_b[:,1],3); _xt=np.linspace(480,1399,60); _xb=np.linspace(1366,480,60)
S0=cv2.copyMakeBorder(S0,0,0,0,0,cv2.BORDER_CONSTANT); BL=G(poly(S0.shape,[(x,np.polyval(_pt,x)) for x in _xt]+[(1392,176)]+[(x,np.polyval(_pb,x)) for x in _xb]),.8); _xx=np.mgrid[0:S0.shape[0],0:S0.shape[1]][1]; S0[...,3]=np.where(_xx>482,BL,S0[...,3])
def katana():
    P=cv2.resize(S0,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC).clip(0,1); c,a=P[...,:3],P[...,3]; l=c@V(.30,.42,.28); h,w=l.shape; x=np.mgrid[0:h,0:w][1].astype(np.float32)
    bl=ss(945,960,x); m=a>.7                     # blade part
    hl=l.copy(); hl=np.clip((hl-.10)/.42,0,1); b=np.clip((l-.30)/.62,0,1)**1.15
    er=1-np.clip(G(a,3.2)*2-1,0,1); rim=np.clip(er*a*1.5,0,1)     # polished edges
    l2=hl*(1-bl)+np.clip(b*.85+.12+rim*.75*bl,0,1)*bl; p=np.dstack([np.repeat(l2[...,None],3,2),a]); return gunpiece(p,False)
KT=katana()
def glow():
    "the burning blade from the Satori card: bright core with the steel pattern of the game picture"
    h,w=KT.shape[:2]; c=cv2.resize(S0[...,:3],(w,h),interpolation=cv2.INTER_CUBIC).clip(0,1); a=KT[...,3]; x=np.mgrid[0:h,0:w][1].astype(np.float32); bl=ss(950,960,x); l=c@V(.30,.42,.28); loc=G(l*a,40)/(G(a,40)+1e-3); d=np.clip((l-loc)*1.6,-.35,.3); core=np.clip(G(a,7)*2-1.05,0,1); v=(core*(.62+d)*a*bl)[...,None]; q=KT.copy(); q[...,:3]=np.clip(np.maximum(q[...,:3]*(1-.0*v),v*V(.62,.50,1.)),0,1); return q
CORE=None
def core():
    h,w=KT.shape[:2]; a=cv2.resize(BL,(w,h),interpolation=cv2.INTER_CUBIC).clip(0,1); c=cv2.resize(S0[...,:3],(w,h),interpolation=cv2.INTER_CUBIC).clip(0,1); l=c@V(.30,.42,.28); d=np.clip((l-G(l*a,30)/(G(a,30)+1e-3))*1.8,-.45,.35); return (np.clip(G(a,8)*2.2-1.1,0,1)*(.75+d)*(np.mgrid[0:h,0:w][1]>962)).astype(np.float32)
CO=core(); kx=lambda x,y:(x*2,y*2)
def satori(o,up=0,k=.90,th=1.35,g=-26,far=185):
    "up=0: handle up, guard just above the card, tip out at the bottom. up=1: the other way round. The middle is hidden, so both ends sit where they read best"
    def M(p,y,sy):
        # source point p of the sword lands on (293,y); the sword stands upright; sy=-1: handle up
        z=k/2; X0=np.array(X(293,y)); px,py=kx(*p); R=np.array([[0,-th*z*sy],[-z*sy,0]],float); t=X0-R@np.array([px,py]); return np.column_stack([R,t])
    ends=[((436,229),g,-1),((1399,170),818+far,-1)] if not up else [((436,229),818-g,1),((1399,170),-far-128,1)]
    AL=0; src=np.mgrid[0:KT.shape[0],0:KT.shape[1]][1]
    for i,(p,y,sy) in enumerate(ends):
        q=KT.copy(); q[...,3]*=(src<1500) if i==0 else (src>1500); q[...,:3]*=q[...,3:]>0; o,al=blit(o,q,M(p,y,sy),4,dim=.8); AL=np.maximum(AL,al)
        c=cv2.warpAffine(CO*q[...,3],np.float32(M(p,y,sy)),(CW,CH),flags=cv2.INTER_AREA); sl=.86+.14*np.sin(np.arange(CH)*2*np.pi/5)[:,None].astype(np.float32); o=scr(o,(c*sl)[...,None]*V(.93,.80,1.)); o=scr(o,(G(c,16)*.75)[...,None]*V(.75,.25,1.))
    return o,AL
SW=dict(up=0)
def mix(n,ws,mant=0,sw=0,**k):
    o=table(); AL=np.zeros((CH,CW),np.float32)
    if mant: o=blades(o,0)
    if sw: o,al=satori(o,**{**SW,**k}); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): o,al=FN[ws[i]](o,i); AL=np.maximum(AL,al)
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    r=[mix(79,[],1,1,up=1),mix(79,[],1,1,up=0),mix(4,['guts','night'],1,1,up=1),mix(4,['guts','night'],1,1,up=0)]
    cv2.imwrite('v.jpg',(np.hstack([cv2.resize(t,None,fx=.55,fy=.55,interpolation=cv2.INTER_AREA) for t in r])*255).astype(np.uint8),[1,92])
    cv2.imwrite('v2.jpg',(np.hstack([t[20:390,330:760] for t in r[:2]]+[t[1130:1500,330:760] for t in r[:2]])*255).astype(np.uint8),[1,94])
