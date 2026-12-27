"Riot Shield: the Militech shield from its card, straightened, stands as a glowing hot hologram along the right side of the whole card; real sparks fly where a hit lands"
import g14b
from g14b import *
SI=cv2.imread('shl_src.png').astype(np.float32)/255; HH,HW=900,430
def straight():
    "source plate leans: take the lean out"
    a=np.float32([(68,40),(562,40),(738,1130),(240,1130)]); b=np.float32([(0,0),(HW,0),(HW,HH),(0,HH)]); return cv2.warpPerspective(SI,cv2.getPerspectiveTransform(a,b),(HW,HH),flags=cv2.INTER_CUBIC).clip(0,1),cv2.getPerspectiveTransform(a,b)
PL,HM=straight()
SP_=[(2,104),(40,48),(110,10),(170,4),(290,40),(380,78),(414,150),(427,250),(427,790),(388,858),(332,897),(98,897),(40,850),(2,780)]
SA=np.zeros((HH,HW),np.float32); cv2.fillPoly(SA,[np.int32(SP_)],1.,cv2.LINE_AA)
def sparts():
    s=cv2.bilateralFilter(PL,7,.05,5); l=(s@V(.10,.35,.55)).astype(np.float32); m=G(l,30); t=np.clip(l*1.35-.12+(l-m)*1.6,0,1); ln=np.clip((G(l,.9)-G(l,3.5))*11-.10,0,1); ot=np.clip(SA-cv2.erode(SA,np.ones((9,9))),0,1); txt=np.clip((np.minimum(s[...,0],s[...,1])-G(np.minimum(s[...,0],s[...,1]),14))*5-.15,0,1); y,x=np.mgrid[0:HH,0:HW]; txt*=((x>165)&(x<285)&(y>70)&(y<770)); ln=np.maximum(ln,txt.astype(np.float32)); return t.astype(np.float32),(ln*SA).astype(np.float32),ot.astype(np.float32)
SB,SL_,SO=sparts(); HOT=V(.04,.32,1.)
# the whole card stands in front of the shield
BXO=[(-58,-128),(60,-150),(150,-141),(196,-152),(236,-143),(470,-146),(634,-122),(716,-28),(716,900),(626,1022),(-40,1022),(-130,900),(-130,-40)]
def pl(L,s=0.): m=np.zeros((CH,CW),np.float32); cv2.fillPoly(m,[np.int32(np.round(np.array([X(*p) for p in L])*16))],1.,cv2.LINE_AA,4); return G(m,s) if s else m
def ln_(L,w,closed=False): m=np.zeros((CH,CW),np.float32); cv2.polylines(m,[np.int32(np.round(np.array([X(*p) for p in L])*16))],closed,1.,w,cv2.LINE_AA,4); return m
def inset(L,d): c=np.array([293.,436.]); r=np.array(L,float)-c; k=np.array([1-d/423.,1-d/586.]); return [tuple(p) for p in c+r*k]
_m=cv2.imread('mil_src.png').astype(np.float32); _k=_m.shape[1]/1521; _m=_m[int(318*_k):int(476*_k),int(392*_k):int(1521*_k)]; WORD=ss(60,150,np.abs(_m[...,0]-229)).astype(np.float32)
def word(x,y,w):
    h=w*WORD.shape[0]/WORD.shape[1]; q=X(x,y); k=w*(X(1,0)[0]-X(0,0)[0])/WORD.shape[1]; return cv2.warpAffine(WORD,np.float32([[k,0,q[0]],[0,k,q[1]]]),(CW,CH),flags=cv2.INTER_AREA)
def bricks():
    "the hot armour cells from the art: standing bricks in shifted rows, brighter towards the bottom"
    m=np.zeros((CH,CW),np.float32); r=np.random.RandomState(9); w,h=19,74
    for i,x in enumerate(range(-116,706,w)):
        for j in range(-1,17):
            y=-140+j*h+(i%2)*h/2; v=np.clip((y+60)/1000,0,1)**1.5*r.choice([.12,.3,.55,.8,1.]); 
            if v>.03: cv2.rectangle(m,tuple(np.int32(X(x+3,y+3))),tuple(np.int32(X(x+w-3,y+h-3))),float(v),-1,cv2.LINE_AA)
    return m
def plate():
    al=pl(BXO); IN=inset(BXO,30); i_=pl(IN); y=np.clip((YY-X(0,-150)[1])/(X(0,1022)[1]-X(0,-150)[1]),0,1)
    M=cv2.getPerspectiveTransform(np.float32([(0,0),(HW,0),(HW,HH),(0,HH)]),np.float32([X(*p) for p in ((-130,-150),(716,-150),(716,1022),(-130,1022))])); art=cv2.warpPerspective(G((PL@V(.1,.35,.55)).astype(np.float32),.8),M,(CW,CH))
    sm=np.maximum(ln_([(-40,-118),(-40,700),(-6,770),(-6,992)],4),ln_([(626,-118),(626,700),(592,770),(592,992)],4)); mid=pl([(-40,-118),(626,-118),(626,700),(592,770),(592,992),(-6,992),(-6,770),(-40,700)])
    bk=bricks()*i_; bd=.10+.16*art+.20*y**1.5+bk*(.42+.38*mid); bd=bd*(1-.35*(al-i_)); rim=(al-i_)*(.22+.35*y); bd=np.clip(bd+rim*.6,0,1)
    W=word(18,908,550); hole=np.clip(G(cv2.dilate(W,np.ones((13,13))),2.),0,1); bd=bd*(1-.75*hole)
    ln=np.maximum.reduce([sm*(.35+.65*y),ln_(IN,3,True)*(.35+.6*y),W,(bk-cv2.erode(bk,np.ones((3,3))))*.7*y])
    for x,yy in ((-85,-55),(671,-55),(-102,300),(688,300),(-102,620),(688,620),(-80,915),(666,915)): c=X(x,yy); cv2.circle(ln,(int(c[0]),int(c[1])),7,.8,2,cv2.LINE_AA)
    ot=np.clip(al-cv2.erode(al,np.ones((7,7))),0,1); return (bd*al).astype(np.float32),(ln*al).astype(np.float32),ot.astype(np.float32),al
SB,SL_,SO,SAL=plate(); FI=np.float32([[1,0,0],[0,1,0]])
def shield(o):
    o,a=holo(o,(SB,SL_,SO,SAL),FI,V(.03,.20,1.),V(.62,.88,1.),V(.03,.26,1.)*.8,hi=V(.10,.42,1.),cuts=((-96,6,9),(972,7,-10)),seed=5); up=np.clip((YY-X(0,640)[1])/(X(0,1022)[1]-X(0,640)[1]),0,1)*SAL; return scr(o,(G(up.astype(np.float32),18)*.30)[...,None]*V(.02,.22,1.)),a*.4
KS=cv2.imread('spk_src.png')[0:792,309:1211].astype(np.float32)/255; KS=cv2.resize(KS,(1025,900))
def ktex():
    r=KS[...,2]-KS[...,0]; hp=np.clip((r-G(r,16))*3.2-.35,0,1); y,x=np.mgrid[0:900,0:1025].astype(np.float32); d=np.hypot(x-395,y-535); return (hp*(1-ss(230,520,d))).astype(np.float32)
KT=ktex()
def hit(o,at=(664,120),s=.80,rot=-150.):
    "real sparks from the official shield picture"
    t=math.radians(rot); R=s*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); q=np.array(X(*at),float); M=np.column_stack([R,q-R@np.array([395.,535.])]); k=cv2.warpAffine(KT,np.float32(M),(CW,CH),flags=cv2.INTER_AREA)*ss(2,30,CW-XX); d=np.hypot(XX-q[0],YY-q[1]); o=scr(o,(G(k,7)*.8)[...,None]*HOT); o=scr(o,(k[...,None]*V(.35,.80,1.)).clip(0,1)); return scr(o,(np.exp(-(d/16)**2)*.95+np.exp(-d/34)*.45)[...,None]*V(.45,.8,1.))
def guard(o): o,a=shield(o); return hit(o),a
m=open('g14.py').read(); m=m[m.index("def mixm("):m.index("if __name__")].replace("def mixm(n,dead=1,","def mixs(n,sh=1,dead=0,").replace("    if ber: c,a=spine","    if sh: g,a=shield(g); AL=np.maximum(AL,a)\n    if ber: c,a=spine").replace("    if k: g=layer","    if sh: g=hit(g)\n    if k: g=layer"); exec(m)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE); F='kit/15 Riot Shield.jpg'
    A=mixs(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixs(79)),lab(mixs(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixs(55,mant=1,adr_=1,rad=1)),lab(mixs(72,rel=1,net=1,ber=1)),lab(mixs(46,ws=['zhuo'],kiro=1,fc=1,dead=1)),lab(mixs(99,rad=1,adr_=1,dead=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],F); with_card(F,'shieldcard.png')
