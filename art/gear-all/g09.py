"NetWatch Netdriver: the real shard is plugged into the left side of the card like a key (the bottom belongs to the Relic); the game's code matrix opens behind the card"
import g08,glob
from g08 import *
from PIL import Image,ImageDraw,ImageFont
FP='raj.ttf'
YG=V(.25,.95,.80); CY=V(.85,1.,.10)      # BGR: yellow-green of the matrix, mint of the selection
def field(seed=3):
    S=2; rs=np.random.RandomState(seed); W,H=CW*S,CH*S; a=Image.new('L',(W,H)); b=Image.new('L',(W,H)); da,db=ImageDraw.Draw(a),ImageDraw.Draw(b); f=ImageFont.truetype(FP,45*S)
    cx=[-172,-96,-24,53,133,213,293,373,453,533,610,682,758]; cy=[-168,-108,-48,20,88,156,224,292,360,428,496,564,632,700,768,840,900,960]; T=['1C','BD','55','E9','7A','FF']
    sel=[(1,3),(1,8),(11,8),(11,12),(12,12),(12,7),(0,7),(0,14),(1,14)]
    for i,x in enumerate(cx):
        for j,y in enumerate(cy):
            t=T[rs.randint(6)]; p=X(x,y); q=(p[0]*S,p[1]*S); s=(i,j) in sel; lum=255 if s else int(rs.choice([255,170,70],p=[.35,.35,.30])); (db if s else da).text(q,t,font=f,fill=lum,anchor='mm')
            if s: db.rounded_rectangle([q[0]-31*S,q[1]-25*S,q[0]+31*S,q[1]+25*S],4*S,outline=255,width=3*S)
    for (i,j),(k,l) in zip(sel,sel[1:]):
        p,q=X(cx[i],cy[j]),X(cx[k],cy[l]); d=np.sign(np.array(q,float)-p)*np.array([31,25]); db.line([(p[0]+d[0])*S,(p[1]+d[1])*S,(q[0]-d[0])*S,(q[1]-d[1])*S],fill=255,width=3*S)
    # frame of the matrix window, as in the game
    x0,y0=X(-215,-205); x1,y1=X(801,1000); c=26
    for u,v,p,q in((x0,y0,1,1),(x1,y0,-1,1),(x0,y1,1,-1),(x1,y1,-1,-1)): db.line([(u*S,(v+q*70)*S),(u*S,(v+q*18)*S),((u+p*18)*S,v*S),((u+p*70)*S,v*S)],fill=235,width=4*S)
    g=lambda i:cv2.resize(np.asarray(i,np.float32)/255,(CW,CH),interpolation=cv2.INTER_AREA); return g(a),g(b)
FA,FB=field()
_r=np.maximum(np.abs(XX-OX-293)/520.,np.abs(YY-OY-398)/615.); _f=(1-ss(.62,1.0,_r)*.72).astype(np.float32); FA=FA*_f
def matrix(o):
    x0,y0=X(-215,-205); x1,y1=X(801,1000); w=((XX>x0)&(XX<x1)&(YY>y0)&(YY<y1)).astype(np.float32); o=scr(o,(w*.07*(1-ss(.5,1.,_r)))[...,None]*YG); sl=(.82+.18*((YY%4)<2))
    o=scr(o,(FA*.95*sl)[...,None]*YG); o=scr(o,(np.clip(G(FA,4)*1.0,0,1))[...,None]*YG*.7); o=scr(o,FB[...,None]*(CY*.75+.25)); return scr(o,np.clip(G(FB,6)*1.3,0,1)[...,None]*CY)
N0=cv2.imread('netd_src.png').astype(np.float32)/255
def shard():
    bg=np.median(N0[:20].reshape(-1,3),0); d=np.abs(N0-bg).max(2); h,w=d.shape; P=[(612,84),(720,138),(692,184),(694,212),(638,262),(612,256),(586,262),(596,292),(570,318),(536,318),(544,346),(516,374),(474,376),(484,404),(460,430),(424,428),(416,436),(428,470),(322,574),(334,612),(238,714),(150,662),(146,632),(84,596),(84,562),(336,322),(380,280),(456,198),(556,112)]
    al=G(poly((h,w),P),1.1); p,q=np.array([668.,110.]),np.array([192.,650.]); L=np.hypot(*(q-p)); a=math.atan2(q[1]-p[1],q[0]-p[0]); t=math.pi/2-a; c,s=math.cos(t),math.sin(t); k=1.3; W,H=int(300*k),int(L*k+120); Rm=k*np.array([[c,-s],[s,c]]); M=np.column_stack([Rm,np.array([W/2,40.])-Rm@p]).astype(np.float32); f=lambda i:cv2.warpAffine(i,M,(W,H),flags=cv2.INTER_CUBIC).clip(0,1); return f(N0),f(al)
NI,NA=shard()
def ntex():
    l=NI@V(.3,.4,.3); red=np.clip((NI[...,2]-np.maximum(NI[...,0],NI[...,1]))*2.2,0,1); red=G(red,1.2)[...,None]; sh=np.clip((l-G(l,2.4))*5,-.25,1); r=(NI*V(1.35,.85,1.6)+V(.04,.0,.08)).clip(0,1); r=scr(r,np.clip(sh,0,1)[...,None]*V(.8,.7,1.)); u=np.clip(.05+(l-.30)*1.25+sh*1.5,0,1)[...,None]; st=V(.20,.13,.05)*(1-u)+V(1.,.98,.90)*u; st=scr(st.clip(0,1),np.clip(l-.62,0,1)[...,None]*V(.9,.8,.5)); return (r*red+st*(1-red)).clip(0,1).astype(np.float32)
NT=ntex()
def key(o,x=293,top=700,L=440,tilt=0.):
    H,W=NA.shape; s=L/(H-80.); t=math.radians(tilt); R=s*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); q=np.array(X(x,top),float); M=np.column_stack([R,q-R@np.array([W/2,40.])]).astype(np.float32); f=lambda i:cv2.warpAffine(i,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,a=f(NT),f(NA); A=a[...,None]; o=o*(1-.95*A); o=scr(o,(c*(.88+.12*((YY%4)<2))[...,None]*A).clip(0,1)); e=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1); o=scr(o,(e[...,None]*V(.95,.95,1.)).clip(0,1)); return scr(o,(G(a,16)*.75*(1-a)*ss(0,34,XX.astype(np.float32)))[...,None]*V(.45,.25,1.)),a
SPOT=dict(x=128,top=205,L=352,tilt=90.)      # plugged into the left side, always the same place
def mixn(n,rel=0,wire_=0,mant=0,**k):
    "from back: glitch, code matrix, other gear, relic chip, key, wire, blades, card"
    e=table(); cc=card(n); g=e.copy()
    if rel: g,_=glitch(g,cc)
    g=matrix(g)
    if k:
        t=mix(n,mant=0,**k); base=over(table(),cc); d=np.clip(np.abs(t-base).max(2)*4,0,1); s=cv2.morphologyEx(ss(.2,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((7,7))); gap=np.clip(G(cv2.dilate(s,np.ones((9,9))),2.5),0,1)[...,None]; s=G(s,.8)[...,None]; g=g*(1-.9*gap); g=g*(1-s)+t*s
    def on(o,x,al): gp=np.clip(G(cv2.dilate(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),3.),0,1)[...,None]; q=np.clip(al*1.3,0,1)[...,None]; return o*(1-.92*gp)*(1-q)+x*q+np.clip(x-e,0,1)*(1-q)
    AL=np.zeros((CH,CW),np.float32)
    c,a=key(e.copy(),**SPOT); g=on(g,c,a); KA=a; AL=np.maximum(AL,a)
    if rel:      # bottom belongs to the chip
        c,a=place(e.copy(),(-62,846),(652,846)); g=on(g,c,a); AL=np.maximum(AL,a)
    if wire_: g,_=wire(g)
    if mant: b=blades(e.copy(),0); d=np.clip(np.abs(b-e).max(2)*3,0,1); g=on(g,b,cv2.morphologyEx(ss(.25,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((5,5))))
    f=lit(over(g,cc),AL); return np.clip(edge_red(f) if rel else f,0,1)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,60,0,0,cv2.BORDER_REPLICATE)
    A=mixn(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixn(79,rel=1)),lab(mixn(4,rel=1,mant=1,ws=['guts','night'],sw=1))],[lab(mixn(55)),lab(mixn(72,mant=1)),lab(mixn(46,rel=1,ws=['zhuo'],kiro=1)),lab(mixn(99,rel=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],'kit/09 NetWatch Netdriver.jpg')
