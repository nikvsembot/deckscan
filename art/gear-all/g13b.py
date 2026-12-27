"Arasaka Emergency Radioport, second version: the call is answered, a real Arasaka combat drone (Octant, official picture) hovers behind the top right corner, its red searchlight falls behind the card"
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
def octant(o,at=(684,-80),s=.60,rot=-9.):
    "`at`: where the lamp in the nose lands on the card"
    _o=o; px,py=(925-B0[0])*OS,(441-B0[1])*OS; k=s/OS*1.; t=math.radians(rot); R=k*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); q=np.array(X(*at),float); M=np.column_stack([R,q-R@np.array([px,py])])
    o,a=put_(o,OT,AO,M,V(.16,.12,1.),.6,.9); f=lambda x,y:M@np.array([(x-B0[0])*OS,(y-B0[1])*OS,1.])
    for (x,y),r,c in (((925,441),9,V(.55,.6,1.)),((925,468),5,V(.2,.2,1.)),((925,492),5,V(.2,.2,1.)),((500,411),8,V(.12,.1,1.)),((566,496),7,V(.12,.1,1.))):
        p=f(x,y); d=np.hypot(XX-p[0],YY-p[1]); o=scr(o,(np.exp(-(d/r)**2)*.95)[...,None]*c+(np.exp(-d/(r*2.4))*.7)[...,None]*V(.12,.08,1.))
    w=ss(4,40,CW-XX); return _o+(o-_o)*w[...,None],a*np.maximum(w,.0)
def light(o,at=(684,-80)):
    "searchlight behind the card, towards the lower left"
    a=np.array(X(*at),float); e=np.array(X(20,900),float); u=(e-a)/np.hypot(*(e-a)); A=(XX-a[0])*u[0]+(YY-a[1])*u[1]; Q=np.abs(-(XX-a[0])*u[1]+(YY-a[1])*u[0]); w=8+A*.21; f=np.clip(1-Q/np.maximum(w,1),0,1)**.8*(A>0)*np.clip(1.15-A/1450,0,1); ed=np.exp(-((Q-w)/9.)**2)*(A>0)*np.clip(1-A/1300,0,1); f=(f*.75+ed*.12)*(.86+.14*((YY%4)<2)); f=f*ss(0,60,XX)*ss(0,60,CH-YY); return scr(o,f[...,None].astype(np.float32)*V(.10,.10,1.))
def mixd(n,rad=1,adr_=0,ber=0,tub=0,net=0,rel=0,wire_=0,mant=0,kiro=0,fc=0,**k):
    "from back: speed blur, Kiroshi, glitch, code matrix, spine, tube, Faceplate, hands and weapons, key, core, relic, wire, blades, card"
    e=table(); cc=card(n); g=e.copy(); AL=np.zeros((CH,CW),np.float32)
    def on(o,x,al): gp=np.clip(G(cv2.dilate(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),3.),0,1)[...,None]; q=np.clip(al*1.3,0,1)[...,None]; return o*(1-.92*gp)*(1-q)+x*q+np.clip(x-e,0,1)*(1-q)
    if rad and not (kiro or fc or net): g=light(g)
    if adr_ and not (kiro or fc): g=rush(g)
    if adr_: g=splash(g)[0]
    if kiro: g,a=big(g); AL=np.maximum(AL,a*.6)
    if rel: g,_=glitch(g,cc)
    if net: g=matrix(g)
    if ber: c,a=spine(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a*.8)
    if tub: g,a=tube(g); AL=np.maximum(AL,a*.6)
    if fc: g=layer(g,mix(n,fc=1),e,cc)
    if rad: c,a=octant(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)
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
    A=mixd(79,mant=1); r=over(blades(light(table()),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(over(blades(table(),0),card(79))-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixd(79)),lab(mixd(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixd(55,mant=1,adr_=1)),lab(mixd(72,rel=1,net=1,ber=1)),lab(mixd(46,ws=['zhuo'],kiro=1,fc=1,wire_=1)),lab(mixd(99,adr_=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],F); with_card(F,'radcard.png')
