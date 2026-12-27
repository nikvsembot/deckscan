"Arasaka Emergency Radioport, third version: the card projects the Arasaka drone as an orange-red hologram out of its top right corner"
import g13
from g13 import *
O0=cv2.imread('oct_src.png').astype(np.float32)/255
P=[(462,149),(476,154),(511,168),(543,181),(566,186),(562,150),(572,140),(628,140),(633,145),(632,125),(645,110),(690,108),(722,115),(738,135),(758,137),(759,146),(790,154),(812,148),(793,65),(797,64),(816,146),(830,143),(857,145),(873,153),(874,145),(905,144),(916,144),(919,157),(906,168),(925,174),(946,183),(962,172),(985,158),(993,156),(1007,168),(1002,182),(1026,171),(1039,180),(1038,194),(1065,183),(1079,190),(1082,201),(1095,198),(1107,207),(1109,221),(1126,216),(1136,230),(1131,245),(1100,252),(1064,259),(1058,255),(1059,285),(1062,300),(1113,301),(1138,326),(1145,420),(1150,482),(1168,484),(1173,490),(1155,500),(1154,525),(1120,534),(1076,537),(1030,528),(990,516),(986,495),(984,468),(990,447),(965,532),(947,605),(945,632),(951,650),(945,658),(925,661),(905,655),(885,640),(866,638),(824,596),(782,560),(782,532),(770,530),(755,505),(748,470),(742,468),(738,485),(724,496),(708,478),(700,494),(645,494),(640,490),(650,458),(633,445),(603,455),(603,485),(610,510),(618,530),(605,538),(586,543),(583,565),(551,573),(520,577),(470,578),(460,570),(447,550),(430,535),(422,520),(415,505),(427,498),(425,484),(405,484),(385,465),(378,455),(360,425),(358,418),(385,378),(395,370),(415,300),(420,265),(430,250),(484,252),(478,240),(480,229),(465,228),(452,205),(446,185),(450,170)]
B0=(350,55); OS=2; C=cv2.resize(O0[55:670,350:1185],None,fx=OS,fy=OS,interpolation=cv2.INTER_CUBIC).clip(0,1).astype(np.float32); OH,OW=C.shape[:2]
AO=np.zeros((OH,OW),np.float32); cv2.fillPoly(AO,[np.int32([((x-B0[0])*OS,(y-B0[1])*OS) for x,y in P])],1.,cv2.LINE_AA); AO=cv2.erode(G(AO,1.2),np.ones((3,3)))
def otex():
    s=cv2.bilateralFilter(C,7,.05,5); l=(s@V(.25,.45,.30)).astype(np.float32); m=G(l,45); d=l-m; t=np.clip(.30+d*1.15+np.clip(l-.75,0,1)*.9,0,1); line=np.clip((l-G(l,2.6))*8,0,1); gap=np.clip((G(l,5)-l)*4,0,1)
    b=t[...,None]; c=V(.075,.05,.06)+b**1.25*V(.92,.84,.86); red=np.clip((s[...,2]-np.maximum(s[...,1],s[...,0]))*3-.75,0,1)[...,None]; c=c*(1-red)+V(.10,.10,1.)*red
    c=scr(c.clip(0,1),(gap*.55)[...,None]*V(.08,.05,.8)); return scr(c,line[...,None]*V(.95,.88,1.)*.75).astype(np.float32)
OT=otex()
def hparts():
    "luminance of the drone split into body light, fine lines and outline"
    s=cv2.bilateralFilter(C,9,.06,6); l=(s@V(.25,.45,.30)).astype(np.float32); m=G(l,45); t=np.clip(.36+(l-m)*2.3,0,1); ln=np.clip((G(l,1.)-G(l,4))*9-.28,0,1); n=np.zeros_like(l); g=cv2.morphologyEx(G(l,1.),cv2.MORPH_GRADIENT,np.ones((3,3))); ln=np.maximum(ln,np.clip(g*4-.75,0,1)*.7); ot=np.clip(AO-cv2.erode(AO,np.ones((9,9))),0,1); return t.astype(np.float32),(ln*AO).astype(np.float32),ot.astype(np.float32)
HB,HL,HO=hparts(); HC=V(.12,.18,1.)
def octant(o,at=(664,-64),s=.62,rot=-9.):
    px,py=(925-B0[0])*OS,(441-B0[1])*OS; k=s/OS; t=math.radians(rot); R=k*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); q=np.array(X(*at),float); M=np.column_stack([R,q-R@np.array([px,py])])
    r=np.random.RandomState(11); sh=np.zeros(CH,np.float32)                      # torn slices
    for y0,h,d in ((X(0,-226)[1],8,14),(X(0,-118)[1],6,-16),(X(0,-28)[1],9,12)): sh[int(y0):int(y0)+h]=d
    def f(i,dx=0.):
        w=cv2.warpAffine(i,np.float32(M),(CW,CH),flags=cv2.INTER_AREA); return cv2.remap(w,(XX-sh[:,None]-dx).astype(np.float32),YY.astype(np.float32),cv2.INTER_LINEAR)
    side=ss(4,40,CW-XX); a=f(AO)*side; b,l,e=f(HB)*side,f(HL)*side,f(HO)*side; low=ss(X(0,40)[1],X(0,-70)[1],YY)*.45+.55; sc=np.where((YY%5)<2.5,.62,1.).astype(np.float32); n=.92+.16*cv2.resize(r.rand(CH//3,1).astype(np.float32),(CW,CH),interpolation=cv2.INTER_NEAREST)
    o=o*(1-.80*a[...,None]); c=(a*(.03+b**1.35*1.05)*sc*n*low)[...,None]*V(.10,.13,1.); L=np.clip(l*.8+e*1.1,0,1)
    c=scr(c.clip(0,1),(L*(.7+.3*sc)*low)[...,None]*V(.62,.66,1.)); d1=np.clip(np.maximum(f(HL,-3)*.5,f(HO,-3)*1.)*side-L,0,1); d2=np.clip(np.maximum(f(HL,3)*.5,f(HO,3)*1.)*side-L,0,1); c=scr(c,(d1*.8)[...,None]*V(1.,.8,.1)); c=scr(c,(d2*.6)[...,None]*V(.55,.05,1.)); o=scr(o,c.clip(0,1))
    o=scr(o,(G(a,16)*.30)[...,None]*HC); o=scr(o,(G(L,5)*.4)[...,None]*HC); g=lambda x,y:M@np.array([(x-B0[0])*OS,(y-B0[1])*OS,1.])
    for (x,y),w in (((925,441),10),((925,468),6),((925,492),6)):
        p=g(x,y); d=np.hypot(XX-p[0],YY-p[1]); o=scr(o,(np.exp(-(d/w)**2)*.95)[...,None]*V(.75,.9,1.)+(np.exp(-d/(w*2.6))*.6)[...,None]*HC)
    return o,a
def light(o):
    "the projection: rays fan out of the card's top right corner up to the drone"
    a=np.array(X(500,95),float); an=np.degrees(np.arctan2(-(YY-a[1]),XX-a[0])); rr=np.hypot(XX-a[0],YY-a[1]); lo,hi=24.,118.; m=ss(lo-10,lo+10,an)*(1-ss(hi-10,hi+10,an)); r=np.random.RandomState(8); ray=cv2.resize(r.rand(1,64).astype(np.float32),(1300,1),interpolation=cv2.INTER_CUBIC)[0]; ray=np.clip(ray*1.5-.45,0,1)**1.5
    I=ray[np.clip((an*10).astype(int),0,1299)]; fd=np.clip(1-rr/520,0,1); v=m*fd*(.22+.9*I)*np.where((YY%5)<2.5,.65,1.); return scr(o,(G(v.astype(np.float32),1.2)*ss(4,40,CW-XX))[...,None]*HC)
def mixd(n,rad=1,adr_=0,ber=0,tub=0,net=0,rel=0,wire_=0,mant=0,kiro=0,fc=0,**k):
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
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE); F='kit/13 Arasaka Emergency Radioport.jpg'
    A=mixd(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(over(blades(table(),0),card(79))-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixd(79)),lab(mixd(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixd(55,mant=1,adr_=1)),lab(mixd(72,rel=1,net=1,ber=1)),lab(mixd(46,ws=['zhuo'],kiro=1,fc=1,wire_=1)),lab(mixd(99,adr_=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],F); with_card(F,'radcard.png')
