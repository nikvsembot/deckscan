"Adrenaline Converter: the game's implant (ribbed cylinder, violet lens, copper ribbons, needles) grows out of the lower left side; its ribbons run behind the card and come out on the right"
import g11
from g11 import *
AS=cv2.imread('adr_src.png').astype(np.float32)/255; AS=cv2.resize(AS,None,fx=1.5,fy=1.5,interpolation=cv2.INTER_CUBIC).clip(0,1) # 1200 px
_y,_x=np.mgrid[0:1200,0:1200].astype(np.float32); _y/=1.5; _x/=1.5
def acut():
    d=np.abs(AS-.902).max(2); a=ss(.10,.30,G(d.astype(np.float32),.8)); inner=poly((1200,1200),[(p[0]*1.5,p[1]*1.5) for p in [(432,140),(520,142),(600,185),(624,235),(600,290),(520,420),(480,490),(370,490),(300,400),(410,170)]]); a=np.maximum(a,G(inner,1.5))
    for v,w in ((_x-82,14),(718-_y,18),(_y-82,6)): a=a*ss(0,w*3,v)
    return a.astype(np.float32)
AA=acut()
def atex():
    s=cv2.bilateralFilter(AS,9,.06,6); l=s@V(.25,.45,.30); cop=np.clip((s[...,2]-s[...,0])*3.2-.12,0,1); lens=G((((_x-520)/68)**2+((_y-212)/46)**2<1).astype(np.float32),6)
    cop=G(cop.astype(np.float32),2)*(1-lens); line=np.clip((l-G(l,3))*7,0,1)*(AA>.6); b=np.clip(l*1.25-.05,0,1)[...,None]
    steel=V(.13,.09,.09)+b**1.1*V(.92,.78,.74); gold=V(.02,.05,.13)+b**.8*V(.30,.85,1.55); c=steel*(1-cop[...,None])+gold*cop[...,None]
    L=lens[...,None]; c=c*(1-L)+(s**.8*V(1.5,.8,1.45)+V(.12,.0,.10))*L; e=line[...,None]*(V(1.,.85,.85)*(1-cop[...,None])+V(.45,.8,1.)*cop[...,None]); return scr(c.clip(0,1),e*.8).astype(np.float32)
AT=atex(); COP=V(.12,.48,1.); VIO=V(1.,.25,.75)
def conv(o,at=(20,640),s=.62,rot=0.,flip=1,al=None,pin=(330,500),gl=COP):
    "at: where the picture point `pin` lands on the card"
    al=AA if al is None else al; T,A=(AT[:,::-1].copy(),al[:,::-1].copy()) if flip else (AT,al); px=(800-pin[0] if flip else pin[0])*1.5; py=pin[1]*1.5; t=math.radians(rot); k=s/1.5; R=k*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); q=np.array(X(*at),float); M=np.column_stack([R,q-R@np.array([px,py])])
    o,a=put_(o,T,A,M,gl,.45,.75); return o,a,lambda x,y:M@np.array([(800-x if flip else x)*1.5,y*1.5,1.])
RIB=(AA*np.clip(ss(395,430,_y+(_x-300)*.35-0)+ss(0,14,300-_x+0)*0,0,1)).astype(np.float32)
ART=pieces.F('a9963c9f').astype(np.float32); ART=ART/255 if ART.max()>2 else ART
def rush(o):
    "the speed blur of the card's own art (its red, violet and ice blue), pulled out behind the card towards the lower right"
    t=math.radians(38); ux,uy=math.cos(t),math.sin(t); c=X(293,409); A=(XX-c[0])*ux+(YY-c[1])*uy; Q=-(XX-c[0])*uy+(YY-c[1])*ux; r=np.random.RandomState(4)
    N=1300; row=np.concatenate([ART[700:780,90:530].mean(0),ART[640:700,900:1130].mean(0)[::-1]]); row=cv2.resize(row[None],(N,1),interpolation=cv2.INTER_CUBIC)[0].clip(0,1); row[660:]=row[660:]*V(2.6,1.5,.95); row=row/(row.max(1,keepdims=True)+.12); n1=cv2.resize(r.rand(1,420).astype(np.float32),(N,1),interpolation=cv2.INTER_LINEAR)[0]; n2=cv2.resize(r.rand(1,60).astype(np.float32),(N,1),interpolation=cv2.INTER_CUBIC)[0]; n3=cv2.resize(r.rand(1,170).astype(np.float32),(N,1),interpolation=cv2.INTER_CUBIC)[0]
    br=(.10+1.5*np.clip(n1*.55+n2*.6-.38,0,1)**1.5).astype(np.float32); ln=(300+430*np.clip(n3*.7+n2*.4,0,1.2)).astype(np.float32); idx=(Q+N/2).astype(np.float32); f=lambda v:cv2.remap(v.reshape(1,N,-1).astype(np.float32),idx,np.zeros_like(idx),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    I0=1-ss(395,480,np.abs(Q)); L=f(ln); fade=np.clip(1-A/np.maximum(L,1),0,1)**.8*ss(-40,120,A); I=(f(br)*fade*I0)[...,None]*f(row); I=I*(ss(0,90,XX)*ss(0,70,CW-XX)*ss(0,70,CH-YY))[...,None]; return scr(o,(I*1.15).clip(0,1))
BL=cv2.imread('adrart_src.png').astype(np.float32)/255; BL=BL[430:880,340:800]; _bm=G((ss(.22,.42,BL[...,2]-np.maximum(BL[...,0],BL[...,1]))).astype(np.float32),.8); _bh,_bw=_bm.shape; _n,_l,_st,_=cv2.connectedComponentsWithStats((_bm>.4).astype(np.uint8)); _bm*=cv2.dilate(((_l>0)&(_st[_l,4]>150)).astype(np.float32),np.ones((5,5))); _bm*=ss(0,40,np.mgrid[0:_bh,0:_bw][0])*ss(0,25,np.mgrid[0:_bh,0:_bw][1])
def splash(o,at=(560,690),s=1.,rot=18):
    "the real spatter from the card, mirrored so that it flies with the rush"
    b=(BL*V(.5,.5,1.25)).clip(0,1)[:,::-1].copy(); m=_bm[:,::-1].astype(np.float32).copy(); t=math.radians(rot); R=s*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); q=np.array(X(*at),float); M=np.column_stack([R,q-R@np.array([_bw*.38,30.])]); return put_(o,b,m,M,V(.12,.08,1.),.35,.5)
def adr(o,streak=1):
    _o=o; o,a,f=conv(o,at=(66,70),s=.86,rot=-34,pin=(420,470)); p=f(520,212); d=np.hypot(XX-p[0],YY-p[1]); o=scr(o,(np.exp(-(d/24)**2)*.5)[...,None]*V(1.,.75,1.)+(np.exp(-d/36)*.7)[...,None]*VIO+(np.exp(-d/100)*.3)[...,None]*VIO); w=ss(6,60,XX); return _o+(o-_o)*w[...,None],a*w
def mixa(n,adr_=1,ber=0,tub=0,net=0,rel=0,wire_=0,mant=0,kiro=0,fc=0,**k):
    "from back: speed blur, Kiroshi, glitch, code matrix, spine, tube, Faceplate, hands and weapons, key, core, relic, wire, blades, card"
    e=table(); cc=card(n); g=e.copy(); AL=np.zeros((CH,CW),np.float32)
    def on(o,x,al): gp=np.clip(G(cv2.dilate(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),3.),0,1)[...,None]; q=np.clip(al*1.3,0,1)[...,None]; return o*(1-.92*gp)*(1-q)+x*q+np.clip(x-e,0,1)*(1-q)
    if adr_ and not (kiro or fc): g=rush(g)
    if adr_: g=splash(g)[0]
    if kiro: g,a=big(g); AL=np.maximum(AL,a*.6)
    if rel: g,_=glitch(g,cc)
    if net: g=matrix(g)
    if ber: c,a=spine(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a*.8)
    if tub: g,a=tube(g); AL=np.maximum(AL,a*.6)
    if fc: g=layer(g,mix(n,fc=1),e,cc)
    if adr_: c,a=adr(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)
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
    A=mixa(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixa(79)),lab(mixa(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixa(55,mant=1)),lab(mixa(72,rel=1,net=1,ber=1)),lab(mixa(46,ws=['zhuo'],kiro=1,fc=1,wire_=1)),lab(mixa(99,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],'kit/12 Adrenaline Converter.jpg')
