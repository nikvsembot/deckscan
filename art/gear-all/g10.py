"Tetratronic Rippler: the card floats in the glass tube of the machine from its card (his idea); lid above, socket below, behind all other gear"
import g09
from g09 import *
L0=cv2.imread('rip_src.png').astype(np.float32)/255; LH,LW=L0.shape[:2]; LX=645.; TL=V(.72,1.,.30)      # BGR mint
def lid_alpha():
    P=[(108,60),(108,350),(170,344),(80,392),(62,410),(62,640),(118,676),(122,822),(160,836),(178,826),(176,868),(1112,868),(1114,812),(1196,768),(1204,690),(1256,662),(1264,452),(1224,424),(1220,214),(1228,60)]; P[1:3]=[(108,366)]; return G(poly((LH,LW),P),1.2)
LA=lid_alpha(); _x=np.mgrid[0:LH,0:LW][1].astype(np.float32); _yy=np.mgrid[0:LH,0:LW][0].astype(np.float32); LA=(LA*ss(-2,2,_yy-(66+62*((_x-LX)/560)**2))).astype(np.float32)
def body(src):
    l=src@V(.33,.36,.31); s=cv2.bilateralFilter(l.astype(np.float32),7,.05,4); line=np.clip((s-G(s,2.2))*8,0,1)+np.clip((s-G(s,11))*1.5,0,1)*.45; red=np.clip((src[...,2]-np.maximum(src[...,0],src[...,1]))*4,0,1); red=G(red,1.5)[...,None]; b=np.clip((s-.06)*1.15,0,.8)[...,None]
    c=V(.05,.06,.02)+b**1.25*V(.46,.58,.20); c=scr(c.clip(0,1),np.clip(line*1.25,0,1)[...,None]*V(.88,1.,.62)); c=c*(1-.8*red)+red*V(.30,.10,.95)*.8*(.5+b); return c.clip(0,1).astype(np.float32)
_y=np.mgrid[0:LH,0:LW][0].astype(np.float32)
def lamp(c,src):      # the white-hot lamp under the lid
    l=src.min(2); m=ss(.62,.92,l)*ss(600,650,_y)*(np.abs(np.mgrid[0:LH,0:LW][1]-LX)<430); m=G(m.astype(np.float32),2.); c=c*(1-m[...,None])+m[...,None]*V(.93,1.,.90); return scr(c,np.clip(G(m,40)*1.1,0,1)[...,None]*TL)
LT=lamp(body(L0),L0); H_=L0[:,:int(LX)]; LS=np.hstack([H_,H_[:,::-1]]); LS=cv2.copyMakeBorder(LS,0,0,0,max(0,LW-LS.shape[1]),cv2.BORDER_REPLICATE)[:,:LW]; AH=LA[:,:int(LX)]; AS=np.hstack([AH,AH[:,::-1]]); AS=cv2.copyMakeBorder(AS,0,0,0,max(0,LW-AS.shape[1]),cv2.BORDER_CONSTANT)[:,:LW]; ST=lamp(body(LS),LS)
def tube(o,s=.685,ty=.41,by=.33):
    AL=np.zeros((CH,CW),np.float32); hw=470*s; x0,x1=X(293-hw,0)[0],X(293+hw,0)[0]; yt,yb=X(0,-8)[1],X(0,818)[1]
    # glass: light from the lamp, darker in the middle, bright walls
    u=(XX-(x0+x1)/2)/((x1-x0)/2); v=np.clip((YY-yt)/(yb-yt),0,1); ins=((np.abs(u)<1)&(YY>yt-60)&(YY<yb+45)).astype(np.float32); o=o*(1-.72*ins[...,None]); o=scr(o,(ins*(.20+.42*np.abs(u)**6+.30*np.abs(v-.5)**1.3))[...,None]*V(.62,.92,.25))
    w=np.exp(-(np.abs(np.abs(u)-1)*(x1-x0)/2/2.6)**1.5)*((YY>yt-40)&(YY<yb+30)); o=scr(o,w[...,None]*V(.95,1.,.80)); w2=np.exp(-np.abs(np.abs(u)-1)*(x1-x0)/2/17.)*((YY>yt-40)&(YY<yb+30)); o=scr(o,(w2*.55)[...,None]*TL)
    rs=np.random.RandomState(2)       # rising data sparks in the glass and rings running along it
    for _ in range(46):
        side=rs.choice([-1,1]); px=int((x0+4+rs.uniform(2,hw*.09)) if side<0 else (x1-4-rs.uniform(2,hw*.09))); py=int(rs.uniform(yt,yb)); h=int(rs.uniform(6,30)); o[py:py+h,px:px+2]=scr(o[py:py+h,px:px+2],V(.9,1.,.8)*float(rs.uniform(.3,.9)))
    for k,(T,A,M) in enumerate(((LT,LA,np.float32([[s,0,X(293,0)[0]-LX*s],[0,ty,X(0,14)[1]-836*ty]])),(ST,AS,np.float32([[s,0,X(293,0)[0]-LX*s],[0,-by,X(0,806)[1]+836*by]])))):
        f=lambda i:cv2.warpAffine(i,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,a=f(T),f(A); top=np.float32([0]); yy=(YY-M[1,2])/M[1,1]; A_=a[...,None]; o=o*(1-.96*A_)+0; o=scr(o,(c*(.86+.14*((YY%4)<2))[...,None]*A_).clip(0,1)); e=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1); o=scr(o,(e[...,None]*V(.95,1.,.75)*.9).clip(0,1)); o=scr(o,(G(a,14)*(1-a)*.55)[...,None]*TL); AL=np.maximum(AL,a)
    return o,AL
def layer(g,t,e,cc,wide=9):
    base=over(e.copy(),cc); d=np.clip(np.abs(t-base).max(2)*4,0,1); s=cv2.morphologyEx(ss(.2,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((7,7))); gap=np.clip(G(cv2.dilate(s,np.ones((wide,wide))),2.5),0,1)[...,None]; s=G(s,.8)[...,None]; g=g*(1-.9*gap); return g*(1-s)+t*s
def mixt(n,tub=1,net=0,rel=0,wire_=0,mant=0,kiro=0,fc=0,**k):
    "from back: Kiroshi, glitch, code matrix, tube, Faceplate, hands and weapons, key, relic, wire, blades, card"
    e=table(); cc=card(n); g=e.copy(); AL=np.zeros((CH,CW),np.float32)
    if kiro: g,a=big(g); AL=np.maximum(AL,a*.6)
    if rel: g,_=glitch(g,cc)
    if net: g=matrix(g)
    if tub: g,a=tube(g); AL=np.maximum(AL,a*.6)
    if fc: g=layer(g,mix(n,fc=1),e,cc)
    if k: g=layer(g,mix(n,**k),e,cc)
    def on(o,x,al): gp=np.clip(G(cv2.dilate(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),3.),0,1)[...,None]; q=np.clip(al*1.3,0,1)[...,None]; return o*(1-.92*gp)*(1-q)+x*q+np.clip(x-e,0,1)*(1-q)
    if net: c,a=key(e.copy(),**SPOT); g=on(g,c,a); AL=np.maximum(AL,a)
    if rel: c,a=place(e.copy(),(-62,846),(652,846)); g=on(g,c,a); AL=np.maximum(AL,a)
    if wire_: g,_=wire(g)
    if mant: b=blades(e.copy(),0); d=np.clip(np.abs(b-e).max(2)*3,0,1); g=on(g,b,cv2.morphologyEx(ss(.25,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((5,5))))
    f=lit(over(g,cc),AL); return np.clip(edge_red(f) if rel else f,0,1)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE)
    A=mixt(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixt(79)),lab(mixt(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixt(55,mant=1)),lab(mixt(72,rel=1,net=1)),lab(mixt(46,ws=['zhuo'],kiro=1,fc=1)),lab(mixt(99,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],'kit/10 Tetratronic Rippler.jpg')
