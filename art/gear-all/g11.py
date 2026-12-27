"Zetatech Berserk: the chrome spine from its card runs behind the whole card; the game's Berserk core (black/yellow, red eye) claws into the right side"
import g10
from g10 import *
S1=cv2.imread('spine_src.png').astype(np.float32)/255; SX=412; SM=np.hstack([S1[:,:SX],S1[:,:SX][:,::-1]]); SH,SW_=SM.shape[:2]
def sp(L,s=1.1): return np.maximum(G(poly((SH,SW_),L),s),G(poly((SH,SW_),[(SW_-x,y) for x,y in L]),s))
HEAD=sp([(416,238),(388,243),(372,262),(357,277),(364,296),(350,318),(320,343),(308,355),(318,370),(334,396),(318,424),(292,468),(266,490),(272,516),(290,546),(318,588),(285,640),(260,700),(243,790),(236,900),(416,900)])
HIPS=sp([(416,900),(340,930),(318,1000),(300,1010),(262,1120),(240,1115),(195,1070),(150,1062),(108,1075),(140,1110),(160,1150),(205,1195),(228,1200),(218,1228),(250,1240),(240,1262),(200,1240),(118,1182),(80,1190),(58,1215),(88,1268),(150,1300),(232,1262),(262,1288),(296,1282),(306,1330),(346,1372),(380,1352),(416,1330)])
def chrome():
    l=(SM@V(.30,.38,.32)).astype(np.float32); s=cv2.bilateralFilter(l,7,.05,4); line=np.clip((s-G(s,2.2))*9,0,1)+np.clip((s-G(s,10))*2.2,0,1)*.55; gap=np.clip((G(s,7)-s)*5,0,1); y,x=np.mgrid[0:SH,0:SW_].astype(np.float32); b=np.clip((s-.25)*1.2,0,1)[...,None]
    c=V(.07,.04,.06)+b**1.4*V(.44,.36,.42); hot=(gap*ss(420,560,y))[...,None]; c=scr(c.clip(0,1),hot*V(.10,.04,1.)*.95); c=scr(c,np.clip(line*1.2,0,1)[...,None]*V(1.,.97,.98)); c=scr(c,ss(.80,1.,s)[...,None]*V(.5,.5,.55)); red=np.clip((SM[...,2]-np.maximum(SM[...,0],SM[...,1]))*2.2-.15,0,1); red=G((red*(np.hypot(x-SX,y-346)<26)).astype(np.float32),1.)[...,None]; return (c*(1-red)+V(.12,.10,1.)*red).clip(0,1).astype(np.float32)
CR=chrome(); RED=V(.10,.08,1.)
def put_(o,tex,al,M,gl,ge=.5,edge=.9):
    f=lambda i:cv2.warpAffine(i,np.float32(M),(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,a=f(tex),f(al); A_=a[...,None]; o=o*(1-.96*A_); o=scr(o,(c*(.88+.12*((YY%4)<2))[...,None]*A_).clip(0,1)); e=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1); o=scr(o,(e[...,None]*(gl*.4+.6)*edge).clip(0,1)); return scr(o,(G(a,14)*(1-a)*ge)[...,None]*gl),a
def spine(o,s=.80):
    q=X(293,0); m=np.float32([[s,0,q[0]-SX*s],[0,s,X(0,12)[1]-650*s]]); h=np.float32([[s*.98,0,q[0]-SX*s*.98],[0,s,X(0,806)[1]-1048*s]]); g=V(.30,.22,1.)
    o,a=put_(o,CR,HEAD*(np.mgrid[0:SH,0:SW_][0]<800),m,g); o,b=put_(o,CR,HIPS,h,g); p=m@np.array([SX,346,1.]); d=np.hypot(XX-p[0],YY-p[1]); return scr(o,np.exp(-(d/11)**2)[...,None]*V(.6,.65,1.)+(np.exp(-d/26)*.9)[...,None]*RED+(np.exp(-d/75)*.35)[...,None]*RED),np.maximum(a,b)
C0=cv2.imread('core_src.png').astype(np.float32)/255
def core_cut():
    bg=np.median(C0[:20].reshape(-1,3),0); d=np.abs(G(C0,.8)-bg).max(2); f=(d>.06).astype(np.uint8); f=cv2.morphologyEx(f,cv2.MORPH_CLOSE,np.ones((5,5))); n,l,s,_=cv2.connectedComponentsWithStats(f); f=(l==1+s[1:,4].argmax()).astype(np.float32); return cv2.erode(G(f,1.),np.ones((2,2)))
CA_=core_cut(); _cy,_cx=np.mgrid[0:800,0:800].astype(np.float32)[:, :C0.shape[0], :C0.shape[1]]; _al=(628-_cx)*.64+(_cy-152)*.77; CA_=(CA_*(1-ss(355,418,_al))).astype(np.float32)
def core_tex():
    l=C0@V(.3,.4,.3); s=cv2.bilateralFilter(l.astype(np.float32),7,.05,4); line=np.clip((s-G(s,2.4))*7,0,1); c=(C0*V(.75,1.12,1.18)).clip(0,1); c=c**.9; c=scr(c.clip(0,1),line[...,None]*V(.55,.85,1.)*.9); return c.astype(np.float32)
CT=core_tex()
def core(o,tip=(592,172),ang=-11.,s=.53):
    # claws of the picture point up right (0.64,-0.77): mirror, then turn so that they bite into the right edge
    p=np.array([800-628.,152.]); v=np.array([-.64,-.77]); want=np.array([-math.cos(math.radians(ang)),math.sin(math.radians(ang))]); t=math.atan2(want[1],want[0])-math.atan2(v[1],v[0]); c,k=math.cos(t),math.sin(t); R=s*np.array([[c,-k],[k,c]]); q=np.array(X(*tip),float); M=np.column_stack([R,q-R@p]); o,a=put_(o,CT[:,::-1].copy(),CA_[:,::-1].copy(),M,V(.15,.75,1.),.6); a=a; e=M@np.array([800-572.,218.,1.]); d=np.hypot(XX-e[0],YY-e[1]); return scr(o,(np.exp(-(d/13)**2)*.8)[...,None]*V(.35,.35,1.)+(np.exp(-d/24)*.8)[...,None]*RED+(np.exp(-d/70)*.35)[...,None]*RED),a
def mixb(n,ber=1,tub=0,net=0,rel=0,wire_=0,mant=0,kiro=0,fc=0,**k):
    "from back: Kiroshi, glitch, code matrix, spine, tube, Faceplate, hands and weapons, key, core, relic, wire, blades, card"
    e=table(); cc=card(n); g=e.copy(); AL=np.zeros((CH,CW),np.float32)
    def on(o,x,al): gp=np.clip(G(cv2.dilate(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),3.),0,1)[...,None]; q=np.clip(al*1.3,0,1)[...,None]; return o*(1-.92*gp)*(1-q)+x*q+np.clip(x-e,0,1)*(1-q)
    if kiro: g,a=big(g); AL=np.maximum(AL,a*.6)
    if rel: g,_=glitch(g,cc)
    if net: g=matrix(g)
    if ber: c,a=spine(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a*.8)
    if tub: g,a=tube(g); AL=np.maximum(AL,a*.6)
    if fc: g=layer(g,mix(n,fc=1),e,cc)
    if k: g=layer(g,mix(n,**k),e,cc)
    if net: c,a=key(e.copy(),**SPOT); g=on(g,c,a); AL=np.maximum(AL,a)
    if ber: c,a=core(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)
    if rel: c,a=place(e.copy(),(-62,846),(652,846)); g=on(g,c,a); AL=np.maximum(AL,a)
    if wire_: g,_=wire(g)
    if mant: b=blades(e.copy(),0); d=np.clip(np.abs(b-e).max(2)*3,0,1); g=on(g,b,cv2.morphologyEx(ss(.25,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((5,5))))
    f=lit(over(g,cc),AL); return np.clip(edge_red(f) if rel else f,0,1)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE)
    A=mixb(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixb(79)),lab(mixb(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixb(55,mant=1)),lab(mixb(72,rel=1,net=1)),lab(mixb(46,ws=['zhuo'],kiro=1,fc=1,wire_=1)),lab(mixb(99,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],'kit/11 Zetatech Berserk.jpg')
