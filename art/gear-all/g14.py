"Deadman Transmitter: the signal calls Trauma Team, their medic (official helmet picture) appears as a green hologram projected out of the card's bottom left corner, the red star stays red"
import g13c
from g13c import *
ME=cv2.imread('med_src.png').astype(np.float32)/255; EH,EW=ME.shape[:2]; _my,_mx=np.mgrid[0:EH,0:EW].astype(np.float32)
MP=[(118,480),(122,410),(136,360),(134,340),(150,284),(182,226),(230,160),(290,106),(330,86),(346,94),(380,70),(436,65),(520,68),(550,92),(562,68),(580,65),(660,92),(740,150),(790,206),(824,276),(834,350),(828,400),(808,440),(810,460),(830,456),(842,500),(856,560),(856,588),(866,606),(858,700),(842,750),(820,790),(800,798),(830,815),(866,790),(894,782),(914,815),(917,870),(905,915),(880,935),(850,912),(812,940),(772,950),(700,1000),(620,1040),(530,1054),(460,1050),(380,1032),(300,995),(230,950),(196,920),(180,870),(182,836),(226,812),(200,760),(180,690),(174,634),(196,618),(210,620),(200,600),(150,626),(60,626),(44,600),(44,552),(72,510),(110,498),(166,494),(178,520),(180,466),(150,462)]
MA=np.zeros((EH,EW),np.float32); cv2.fillPoly(MA,[np.int32(MP)],1.,cv2.LINE_AA); MA=cv2.erode(G(MA,1.2),np.ones((3,3))); MFADE=1-.35*ss(930,1060,_my); MA=(MA*MFADE).astype(np.float32)
def mparts():
    s=cv2.bilateralFilter(ME,9,.05,6); l=(s@V(.25,.45,.30)).astype(np.float32); m=G(l,60); t=np.clip(l*1.0+np.clip(l-m,-.2,.4)*.7+.03+.9*np.clip(.22-l,0,.22)*0+np.clip((l-G(l,14))*2.2,0,.35)*(l<.4),0,1); ln=np.clip((G(l,1.)-G(l,4))*8-.14,0,1); g=cv2.morphologyEx(G(l,1.),cv2.MORPH_GRADIENT,np.ones((3,3))); ln=np.maximum(ln,np.clip(g*4-.5,0,1)*.8); hard=np.zeros_like(l); cv2.fillPoly(hard,[np.int32(MP)],1.); ot=np.clip(hard-cv2.erode(hard,np.ones((9,9))),0,1)*MFADE; r=np.clip((s[...,2]-np.maximum(s[...,1],s[...,0]))*6-.8,0,1)
    return t.astype(np.float32),(ln*MA).astype(np.float32),ot.astype(np.float32),G(r.astype(np.float32),1.)*MA
MB,ML,MO,MR=mparts(); GC=V(.42,1.,.10)
def holo(o,parts,M,body,edge,glow,cuts=(),lim=None,seed=11,red=None,flip=0,hi=None):
    "one light colour, scan lines, bright edges, torn slices, small colour split. parts = body, lines, outline, alpha"
    b0,l0,e0,a0=[p[:,::-1].copy() if flip else p for p in parts]; r=np.random.RandomState(seed); sh=np.zeros(CH,np.float32)
    for y0,h,d in cuts: sh[int(X(0,y0)[1]):int(X(0,y0)[1])+h]=d
    side=ss(4,40,XX)*ss(4,40,CW-XX)
    def f(i,dx=0.): w=cv2.warpAffine(i,np.float32(M),(CW,CH),flags=cv2.INTER_AREA); return cv2.remap(w,(XX-sh[:,None]-dx).astype(np.float32),YY.astype(np.float32),cv2.INTER_LINEAR)*side
    a,b,l,e=f(a0),f(b0),f(l0),f(e0); sc=np.where((YY%5)<2.5,.62,1.).astype(np.float32); n=.92+.16*cv2.resize(r.rand(CH//3,1).astype(np.float32),(CW,CH),interpolation=cv2.INTER_NEAREST)
    o=o*(1-.95*a[...,None]); c=(a*(.035+b**1.15*1.05)*sc*n)[...,None]*(body*(1-(b**2)[...,None])+(V(.80,1.,.70) if hi is None else hi)*(b**2)[...,None]); L=np.clip(l*.8+e*1.1,0,1); c=scr(c.clip(0,1),(L*(.7+.3*sc))[...,None]*edge)
    if red is not None: R=np.clip(f(red[:,::-1].copy() if flip else red)*1.5,0,1)[...,None]; c=c*(1-R)+R*V(.10,.05,1.)*(.7+.3*sc*n)[...,None]
    d1=np.clip(np.maximum(f(l0,-3)*.5,f(e0,-3))-L,0,1); d2=np.clip(np.maximum(f(l0,3)*.5,f(e0,3))-L,0,1); c=scr(c,(d1*.8)[...,None]*V(1.,.8,.1)); c=scr(c,(d2*.6)[...,None]*V(.55,.05,1.)); o=scr(o,c.clip(0,1)); o=scr(o,(G(a,16)*(1-.85*a)*.42)[...,None]*glow); return scr(o,(G(L,4)*.24)[...,None]*glow),a
def rays(o,src,lo,hi,col,seed=8,R=520.):
    a=np.array(X(*src),float); an=np.degrees(np.arctan2(-(YY-a[1]),XX-a[0]))%360; rr=np.hypot(XX-a[0],YY-a[1]); m=ss(lo-10,lo+10,an)*(1-ss(hi-10,hi+10,an)); r=np.random.RandomState(seed); ray=cv2.resize(r.rand(1,64).astype(np.float32),(1300,1),interpolation=cv2.INTER_CUBIC)[0]; ray=np.clip(ray*1.5-.45,0,1)**1.5
    v=m*np.clip(1-rr/R,0,1)*(.22+.9*ray[np.clip(((an-lo+12)*10).astype(int),0,1299)])*np.where((YY%5)<2.5,.65,1.); return scr(o,(G(v.astype(np.float32),1.2)*ss(4,40,XX)*ss(4,40,CH-YY))[...,None]*col)
def medic(o,at=(-72,772),s=.40,rot=-5.):
    "`at`: where the red star lands on the card"
    px,py=435,163; t=math.radians(rot); R=s*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); q=np.array(X(*at),float); M=np.column_stack([R,q-R@np.array([px,py])]); o,a=holo(o,(MB,ML,MO,MA),M,V(.42,.92,.10),V(.80,1.,.72),GC,cuts=((846,7,-13),(934,5,12),(1078,9,-12)),red=MR,seed=5)
    p=M@np.array([89.,590.,1.]); d=np.hypot(XX-p[0],YY-p[1]); return scr(o,(np.exp(-(d/12)**2)*.95)[...,None]*V(.95,1.,.9)+(np.exp(-d/28)*.55)[...,None]*GC),a
def heal(o): o=rays(o,(95,722),186,292,GC*.62); return medic(o)
def mixm(n,dead=1,rad=0,adr_=0,ber=0,tub=0,net=0,rel=0,wire_=0,mant=0,kiro=0,fc=0,**k):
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
    if dead: g,a=heal(g); AL=np.maximum(AL,a)
    if rad: g=light(g); g,a=octant(g); AL=np.maximum(AL,a)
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
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE); F='kit/14 Deadman Transmitter.jpg'
    A=mixm(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixm(79)),lab(mixm(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixm(55,mant=1,adr_=1,rad=1)),lab(mixm(72,rel=1,net=1,ber=1)),lab(mixm(46,ws=['zhuo'],kiro=1,fc=1,wire_=1)),lab(mixm(99,rad=1,adr_=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],F); with_card(F,'deadcard.png')
