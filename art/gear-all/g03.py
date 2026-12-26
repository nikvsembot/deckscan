"Kiroshi: the game's eye implant hangs on its cables from behind the bottom left corner; iris and display from the card"
from g21 import *
IR=cv2.imread('iris.jpg').astype(np.float32)/255; KI=cv2.imread('kiro_src.png')
def imp():
    f=KI.astype(np.float32)/255; bg=np.median(f[:30].reshape(-1,3),0); P=piece_light(KI,(.03,.10)); a=P[...,3]
    # white of the eye and housing are nearly as light as the background: fill the outline back in
    ball=[(442,212),(470,193),(520,184),(570,188),(615,205),(648,238),(667,280),(671,330),(658,380),(632,418),(600,436),(565,442),(520,400),(455,250)]; hous=[(310,320),(340,280),(385,260),(440,268),(560,410),(548,470),(500,512),(440,526),(380,515),(325,470),(300,410)]
    a=np.maximum(a,np.maximum(G(poly(a.shape,ball),1.),G(poly(a.shape,hous),1.))); c=cv2.bilateralFilter(f,7,.06,3); return np.dstack([c,a])
KP=imp(); ux=np.array([.82,-.57]); EC=(578.,298.); RA,RB=80.,90.
kang=0.
def body():
    q=prep(KP,big=.8,fine=1.2,wide=40,red=(2,3),base=.05)[0]
    # the eyeball: calm, round, light towards the lit side, dark towards the rim, so that the iris leads
    h,w=q.shape[:2]; y,x=np.mgrid[0:h,0:w].astype(np.float32); al=(x-440)*ux[0]+(y-360)*ux[1]; e=G(poly((h,w),[(442,212),(470,193),(520,184),(570,188),(615,205),(648,238),(667,280),(671,330),(658,380),(632,418),(600,436),(565,442),(552,405),(520,372),(480,310),(455,250)]),2.)*q[...,3]; r=np.hypot(x-557,y-314)/128; c0=cv2.GaussianBlur(KP[...,:3],(0,0),1.2)@V(.45,.40,.15); de=np.clip((c0-G(c0,9))*2.6,-.14,.30); sh=.05+.17*np.clip(1-r**2,0,1)+.20*np.exp(-((r-.96)/.09)**2)+.16*np.exp(-(((x-600)/60)**2+((y-405)/26)**2)); t=np.clip(sh+de,0,.62)[...,None]; q[...,:3]=q[...,:3]*(1-e[...,None])+np.repeat(t,3,2)*e[...,None]
    return q
KB=body()
def kiro(o,ball=(-32,968),d=(.52,-.854),k=.62,rot=0.):
    d=np.array(d)/np.hypot(*d); c0,c1=np.array([560.,315.]),np.array([120.,615.]); L=np.hypot(*(c1-c0))*k; b=np.array(ball,float); M=np.array(simil(tuple(c0),tuple(c1),X(*b),X(*(b+d*L)),False)); o,al=blit(o,KB,M,8)
    # iris from the card, upright, bent to the ball
    ec=pt(M,EC); u=pt(M,(EC[0]+ux[0]*100,EC[1]+ux[1]*100))-ec; s=np.hypot(*u)/100; u/=np.hypot(*u); v=np.array([-u[1],u[0]]); 
    dx,dy=XX-ec[0],YY-ec[1]; p,q=(dx*u[0]+dy*u[1])/(RA*s),(dx*v[0]+dy*v[1])/(RB*s); r=np.hypot(p,q); X2,Y2=p*u[0]+q*v[0],p*u[1]+q*v[1]
    pic=cv2.remap(G(IR,1.6),(545+X2*378).astype(np.float32),(552+Y2*368).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).clip(0,1); m=(1-ss(.93,1.03,r))[...,None]; hi=np.clip((pic-G(pic,5))*1.8,0,1); g=pic.max(2,keepdims=True); pp=np.exp(-(r/.36)**4)[...,None]; li=np.clip((pic*.8+g**1.3*V(1.,.28,.85)*.8)*(1-.93*pp)*(.55+.55*ss(.25,.6,r)[...,None])+hi*1.5,0,1)*(.84+.16*((YY%4)<2))[...,None]
    o=o*(1-m)+li*m; ring=np.exp(-((r-.98)/.045)**2)[...,None]; o=scr(o,ring*V(1.,.45,.95)*.95+(np.exp(-np.maximum(r-.9,0)/.35)*.38)[...,None]*V(1.,.20,.80)); return o,al
def mix(n,ws,mant=0,sw=0,kiros=0,**k):
    o=table(); AL=np.zeros((CH,CW),np.float32)
    if mant: o=blades(o,0)
    if sw: o,al=satori(o,**{**SW,**k}); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): o,al=FN[ws[i]](o,i); AL=np.maximum(AL,al)
    if kiros: o,al=kiro(o); AL=np.maximum(AL,al)
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    r=[mix(79,[],1,0,1),mix(4,['guts','night'],1,1,1),mix(72,['zhuo','over'],1,1,1)]
    cv2.imwrite('v.jpg',(np.hstack([cv2.resize(t,None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA) for t in r])*255).astype(np.uint8),[1,92])
    cv2.imwrite('v2.jpg',(cv2.resize(r[0][1050:1530,60:560],None,fx=1.8,fy=1.8,interpolation=cv2.INTER_CUBIC).clip(0,1)*255).astype(np.uint8),[1,94])
    import g19c
    lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,60,0,0,cv2.BORDER_REPLICATE)
    A=mix(79,[],1,0,1); ref=over(blades(table(),0),card(79)); D=np.abs(A-ref).max(2); print('blades changed:',float(D[:OY+800,:OX-6].max()),'art changed:',float(D[OY+20:OY+798,OX+20:OX+566].max()))
    g19c.sheet2([lab(A),lab(mix(4,['guts','night'],1,1,1))],[lab(mix(55,[],0,0,1)),lab(mix(72,['zhuo','over'],1,1,1)),lab(mix(46,['over'],0,1,1)),lab(mix(99,['night'],1,0,1))],'kit/03 Kiroshi.jpg')
