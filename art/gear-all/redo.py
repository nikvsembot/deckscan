import whole
from whole import *
F_=pieces.F; NEWN=cv2.imread(glob.glob(pieces.T+'*bd330ce8*')[0]).astype(np.float32)/255 if (glob:=__import__('glob')) else 0
NEWB=cv2.imread(glob.glob(pieces.T+'*3297e8f8*')[0]).astype(np.float32)/255
sharp=lambda c,k=1.,s=1.6:np.clip(c+(c-G(c,s))*k,0,1)
def cutp(im,pts,soft=.9,z=2,k=1.):
    m=G(poly(im.shape,pts),soft); q=np.dstack([im,m]); y,x=np.where(m>.02); q=q[y.min():y.max()+1,x.min():x.max()+1]; o=(x.min(),y.min()); q=np.clip(cv2.resize(q,None,fx=z,fy=z,interpolation=cv2.INTER_CUBIC),0,1); q[...,:3]=sharp(q[...,:3],k); return q,lambda p:((p[0]-o[0])*z,(p[1]-o[1])*z)
def nat(o,p,M,col=(1.,.8,.4),br=1.25,gam=.85,rim=.8,gl=.8,scan=.12,k=1.,cov=1.):
    q=cv2.warpAffine(p,np.float32(M),(CW,CH),flags=cv2.INTER_AREA if abs(M[0][0])+abs(M[0][1])<.8 else cv2.INTER_CUBIC).clip(0,1); a=q[...,3]*k; c=np.clip(q[...,:3]**gam*br,0,1)*(1-scan+scan*((YY%4)<2))[...,None]; e=np.clip(a-cv2.erode(a,np.ones((4,4))),0,1); col=V(*col); o=o*(1-cov*a[...,None])+c*a[...,None]; return scr(o,(e*rim)[...,None]*(col*.6+.4)+((G(a,6)*.45+G(a,24)*.75)*(1-a)*gl)[...,None]*col)
# distance to the card's edge (negative inside) and the direction around it
def sdf(rad=30.):
    qx=np.abs(XX-(OX+293))-(290-rad); qy=np.abs(YY-(OY+409))-(406-rad); return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-rad
SD=sdf()
def kiroshi(n,o,c):
    rx,ry=486.,560.; u,v=(XX-(OX+293))/rx,(YY-(OY+405))/ry; q=np.hypot(u,v); src=sharp(iris,1.3,2.); k=1.0
    pic=cv2.remap(src,(545+u*372*k).astype(np.float32),(552+v*362*k).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1); l=pic.max(2,keepdims=True); pic=np.clip(pic*.75+l**1.5*V(1.,.30,.80)*.75,0,1)*(.88+.12*((YY%4)<2))[...,None]
    m=(1-ss(.955,1.0,q)); o=o*(1-m[...,None])+pic*(.55+.6*ss(.45,.9,q))[...,None]*m[...,None]; rg=np.exp(-((q-.975)/.012)**2); o=scr(o,rg[...,None]*V(1.,.72,.95)+(np.exp(-np.abs(q-.98)/.07)*.6)[...,None]*V(1.,.28,.78)); return over(glow(o,(1.,.45,.9),12,.8),c)
def faceplate(n,o,c):
    g=plate[...,1]; ln=np.clip((G(g,.6)-G(g,6))*5.2-.10,0,1); kx=.98; M=np.float32([[kx,0,OX+293-515*kx],[0,kx,OY+409-600*kx]]); L=cv2.warpAffine(ln,M,(CW,CH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).clip(0,1); band=ss(-24,-14,SD)*(1-ss(18,92,SD)); mg=V(1.,.35,.95); cc=c.copy(); ins=(SD<0)
    fr=over(o,c); I=L*band; ed=np.exp(-(SD/2.2)**2)*.9; fr=scr(fr*(1-.55*band*ins)[...,None],(I*1.25+ed)[...,None]*(mg*.62+.38)+(G(I,4)*1.1+G(I,16)*.8+np.exp(-np.abs(SD)/16)*.35)[...,None]*mg); return fr
_g=F_('b3d1c7c2'); fit.FL={k:np.clip(v,0,1) for k,v in fit.FL.items()}
GL,gl_=cutp(_g,[(62,612),(150,585),(222,560),(232,522),(320,490),(345,455),(395,428),(420,395),(480,378),(524,392),(500,440),(492,485),(500,520),(536,546),(480,592),(420,575),(395,560),(384,612),(290,700),(180,800),(66,880)],k=1.1)
def gorilla(n,o,c):
    o=over(glow(o,(.85,.5,.9),16,.5),c); p=GL.copy(); H0,W0=p.shape[:2]; a,b=gl_((90,760)),gl_((470,480)); y,x=np.mgrid[0:H0,0:W0].astype(np.float32); d=np.array(b)-np.array(a); t=((x-a[0])*d[0]+(y-a[1])*d[1])/(d@d); p[...,3]*=ss(-.10,.22,t)
    for s in(0,1):
        f=mirp if s else (lambda q:q); o=nat(o,p,simil(a,b,X(*f((-252,905))),X(*f((-20,560))),bool(s)),col=(1.,.6,.85),br=1.9,gam=.80,gl=.5,rim=.5)
    return o
def jaw(n,o,c):
    o=over(o,c); hw,ln=172.,158.; top=(OX+293,OY+817); X_=(XX-top[0])/hw; Y_=(YY-top[1])/ln; mx=(X_+1.15)/2.3*299; my=(Y_+.3)/1.5*299; t=cv2.remap(G(fit.JT,.5),mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1); a=cv2.remap(fit.JA,mx,my,cv2.INTER_CUBIC,borderValue=0).clip(0,1); a=ss(.35,.65,a); g=t.mean(2); g=sharp(g,1.4,3); bend=np.clip(1.15-.65*X_**2,.35,1.15); C_=(np.clip((g-.18)*1.45,0,1)**1.15)[...,None]*V(.84,.95,1.); hi=ss(.55,.95,g)*a; e=np.clip(a-cv2.erode(a,np.ones((4,4))),0,1); o=o*(1-.7*G(a,9)*(1-a))[...,None]; o=o*(1-a[...,None])+np.clip(C_*bend[...,None]+V(.05,.04,.04),0,1)*a[...,None]; return scr(o,(e*.7)[...,None]*V(1.,.9,.6)+(G(hi,5)*.35+G(e,8)*.8)[...,None]*V(1.,.78,.3))
ND,nd_=cutp(NEWN,[(203,582),(218,575),(238,585),(312,572),(320,562),(548,540),(556,545),(775,519),(792,515),(845,521),(862,535),(870,580),(862,592),(822,598),(812,612),(640,636),(556,646),(400,662),(346,668),(312,678),(288,668),(286,648),(262,642),(246,660),(222,660),(214,640)],z=1,k=.6)
def netd(n,o,c):
    a,b=nd_((225,620)),nd_((860,555)); return over(nat(glow(o,(1.,.35,.75),20,.7),ND,simil(a,b,X(-78,800),X(-78,20),False),col=(1.,.35,.80),br=1.3,gl=1.),c)
_r=F_('31e47686')
def rippler(n,o,c):
    # the machine from the card, stretched so that the unit's card floats in its tube
    cx=OX+293.; kx=2.36; sx=(XX-cx)/kx+535; yd=YY-OY; ys=np.interp(yd,[-190,-34,30,790,846,966],[128,262,300,690,734,800]).astype(np.float32); wx=ss(400,345,np.abs(XX-cx)); pic=cv2.remap(sharp(_r,.9,1.5),sx.astype(np.float32),ys,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1)
    tube=(np.abs(XX-cx)<343)&(yd>-30)&(yd<850); beam=(ss(352,335,np.abs(XX-cx))*ss(-60,-10,yd)*ss(866,840,yd)); soft=V(.62,.85,.12)*(.75-.35*ss(0,800,yd))[...,None]+V(.25,.0,.0)*ss(300,850,yd)[...,None]; edge=np.exp(-((np.abs(XX-cx)-338)/3.)**2)*ss(-40,0,yd)*ss(856,836,yd)
    head=(yd<=-8); base=(yd>=838); m=np.where(head,ss(395,372,np.abs(XX-cx))*ss(-190,-150,yd),np.where(base,ss(372,352,np.abs(XX-cx))*ss(966,925,yd),0)); m=G(m.astype(np.float32),1.2)[...,None]
    o=scr(o,beam[...,None]*soft*1.0); o=o*(1-m)+np.clip(pic*1.25,0,1)*m; o=scr(o,edge[...,None]*V(.95,1.,.75)+(G(edge,8)*2.2)[...,None]*V(.7,.9,.2)+(G(beam,40)*(1-beam)*.45)[...,None]*V(.6,.8,.15))
    rng=np.random.default_rng(6); dots=np.zeros((CH,CW),np.float32)
    for q in range(90): x=cx+rng.uniform(-335,335); y=OY+rng.uniform(0,840); cv2.line(dots,(int(x),int(y)),(int(x),int(y+rng.uniform(4,22))),float(rng.uniform(.4,1)),1)
    o=scr(o,(dots+G(dots,3))[...,None]*V(1.,1.,.6)); o=over(glow(o,(1.,1.,.6),14,.9),c); o=pan(o,'ripA',-172,150,185,own=.35); o=pan(o,'ripB',758,250,185,own=.35); return pan(o,'ripC',742,470,96,own=.8)
_b=NEWB[:1096]; _w=_b[195:1090,297:508]; _bm=poly(_b.shape,[(507,228),(482,232),(468,255),(446,266),(448,290),(428,316),(392,346),(396,366),(420,380),(424,400),(404,412),(388,452),(344,500),(346,528),(370,572),(392,600),(384,640),(330,730),(326,790),(306,850),(320,905),(302,965),(300,1040),(306,1088),(507,1088)])
def _sp():
    h=np.dstack([_b,G(_bm,.8)])[222:1088,297:508]; f=np.concatenate([h,h[:,::-1][:,1:]],1); f[...,:3]=sharp(f[...,:3],.8); f[...,3]*=ss(0,60,f.shape[0]-np.arange(f.shape[0]))[:,None]; return f
SP=_sp()
def berserk(n,o,c):
    h,w=SP.shape[:2]; k=.86; p=SP.copy(); p[...,:3]=np.clip(p[...,:3]**1.9*1.15,0,1); M=np.float32([[k*.62,0,OX+706-w*k*.31],[0,k,OY+28]]); o=glow(o,(.75,.8,.25),18,.7)
    im=np.zeros((CH,CW),np.float32); 
    return over(nat(o,p,M,col=(.95,.9,.35),br=1.15,gam=1.,gl=.9),c)
_a=F_('a9963c9f'); AR,ar_=cutp(_a,[(82,318),(400,288),(640,264),(706,258),(745,252),(757,226),(790,213),(822,208),(862,216),(886,236),(892,212),(925,200),(958,204),(974,236),(1030,212),(1082,190),(1096,206),(1078,244),(1000,262),(950,290),(900,300),(876,332),(864,400),(838,500),(806,568),(768,602),(738,640),(700,654),(666,636),(666,606),(690,566),(702,515),(742,428),(784,345),(766,324),(738,322),(700,318),(640,334),(400,352),(82,366)],k=1.)
def adren(n,o,c):
    a,b=ar_((90,342)),ar_((820,270)); o=glow(o,(.10,.15,1.),18,.9); return over(nat(o,AR,simil(a,b,X(10,-60),X(642,-60),False),col=(.25,.25,1.),br=1.5,gam=.85,gl=.9),c)
_q=F_('5a067390'); GA,ga_=cutp(_q,[(112,562),(143,558),(146,650),(165,605),(205,590),(212,535),(235,510),(262,503),(300,515),(320,545),(318,572),(350,595),(378,630),(386,700),(398,745),(395,768),(100,768),(88,680),(105,655),(118,630)],k=1.); GB,gb_=cutp(_q,[(920,440),(940,395),(980,382),(1020,395),(1045,440),(1040,490),(1015,495),(1050,520),(1075,570),(1090,625),(1152,655),(1152,700),(1090,690),(1080,720),(1096,768),(925,768),(940,700),(912,640),(890,560),(885,510),(925,492),(918,465)],k=1.)
def radio(n,o,c):
    o=glow(o,(.12,.15,1.),18,.8)
    for p,f_,s0,d0,k in((GA,ga_,(262,503),(-62,250),1.02),(GB,gb_,(982,382),(668,215),.86)):
        a=f_(s0); M=np.float32([[k,0,OX+d0[0]-a[0]*k],[0,k,OY+d0[1]-a[1]*k]]); q=cv2.warpAffine(p,M,(CW,CH),flags=cv2.INTER_CUBIC).clip(0,1); al=q[...,3]*ss(OY+800,OY+640,YY); l=q[...,:3].max(2); l=np.clip((l**.8)*1.35,0,1); sc=(.70+.30*((YY%5)<2.6)); e=np.clip(al-cv2.erode(al,np.ones((4,4))),0,1); red=np.clip(q[...,:3]**.75*1.5,0,1)*.62*V(.8,.8,1.1)+l[...,None]*V(.10,.12,.55); o=o*(1-.9*al[...,None])+np.clip(red*sc[...,None],0,1)*al[...,None]; gh=np.roll(al*l,-7,1)*(1-al); o=scr(o,(gh*.55)[...,None]*V(1.,.8,.1)+(e*.9)[...,None]*V(.45,.5,1.)+(G(al,14)*(1-al)*.8)[...,None]*V(.1,.12,1.))
    return over(o,c)
_t=F_('d8e53028')
def dead(n,o,c):
    # the bathtub from the card turned straight; the unit's card lies in the water
    s=np.float32([(268,415),(728,316),(398,815)]); d=np.float32([X(-112,-62),X(698,-62),X(-112,700)]); M=cv2.getAffineTransform(s,d); pic=cv2.warpAffine(sharp(_t,.8),M,(CW,CH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1); m=ss(0,110,XX)*ss(0,110,CW-XX)*ss(0,50,YY)*(1-ss(OY+470,OY+730,YY)*(1-ss(-125,-100,XX-OX)*(1-ss(690,715,XX-OX)))) *(1-ss(OY+600,OY+800,YY)); o=o*(1-m[...,None])+np.clip(pic**.85*1.35,0,1)*m[...,None]; sh=G(CA,14)*(1-CA)*.6; o=o*(1-sh[...,None]); return over(o,c)
SH,sh_=cutp(F_('714531aa'),pieces.S['shield'][1][0],k=.9)
def shield(n,o,c):
    M=simil(sh_((735,150)),sh_((930,870)),X(708,60),X(708,700),False); M=np.array(M); T=np.array([[.80,0,(OX+708)*.20],[0,1,0]]); M=np.float32(np.vstack([[M[0]*.80+np.array([0,0,(OX+708)*.20])],[M[1]]])); return over(nat(o,SH,M,col=(.15,.35,1.),br=1.9,gam=.8,gl=1.),c)
def G2(n,k=1.): p,a,b,_=P[n]; q=np.clip(cv2.resize(p,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC),0,1); q[...,:3]=sharp(q[...,:3],1.1); s=lambda t:(t[0]*2+.5,t[1]*2+.5); return q,s(a),s(b)
def gun(n,a,b,mir,col,fk=0,**kw):
    p,s0,s1=G2(n)
    if n=='overwatch':   # without the burning light on the barrel and without the loose foot
        im=F_('2e2f1ae6'); q=[(330,270),(352,262),(395,272),(400,310),(412,335),(425,362),(465,378),(480,410),(520,440),(545,466),(600,480),(660,535),(705,600),(742,660),(790,700),(800,745),(770,778),(722,768),(655,720),(590,665),(530,615),(495,570),(484,520),(455,476),(440,440),(400,415),(360,360),(320,330)]; p,f_=cutp(im,q,k=1.1); s0,s1=f_((400,400)),f_((765,745)); C_=p[...,:3]; l=C_.max(2,keepdims=True); y=ss(.50,.85,l)*ss(.10,.45,C_[...,2:]-C_[...,:1]); tx=np.clip(.5+(l-G(l[...,0],4)[...,None])*3,.2,1); p[...,:3]=C_*(1-y)+V(.24,.33,.55)*tx*1.25*y
    def f(i,o,c):
        M=simil(s0,s1,X(*a),X(*b),mir); 
        if fk: q=cv2.warpAffine(fit.FL[n],simil(fit.FO[n][0],fit.FO[n][1],X(*a),X(*b),mir),(CW,CH),flags=cv2.INTER_CUBIC).clip(0,1); o=scr(o,q*fk+G(q,20)*.35)
        return over(nat(o,p,M,col=col,**kw),c)
    return f
PLT=lambda:plate
def pmask(pts,soft=.8): return G(poly((CH,CW),[(OX+x,OY+y) for x,y in pts]),soft)
def panel_in(o,im,M,pts,col,br=1.2,gam=.88,k=.7,shift=(0,0)):
    "a piece of the gear card's own picture as a slanted cut-in"
    col=V(*col); m=pmask(pts); q=cv2.warpAffine(im,np.float32(M),(CW,CH),flags=cv2.INTER_AREA if np.hypot(M[0][0],M[0][1])<1 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1); q=np.clip(sharp(q,k,1.4)**gam*br,0,1); sh=G(m,16)*.0
    o=scr(o,((G(m,10)*.55+G(m,34)*.6)*(1-m))[...,None]*col); o=o*(1-m[...,None])+q*m[...,None]; e=np.clip(cv2.dilate(m,np.ones((3,3)))-cv2.erode(m,np.ones((5,5))),0,1); return scr(o,(e*1.)[...,None]*(col*.6+.4)+(G(e,5)*1.3)[...,None]*col)
def at(k,ax,ay,x,y,mir=False): return [[-k if mir else k,0,OX+x+(ax*k if mir else -ax*k)],[0,k,OY+y-ay*k]]
RP=[(540,150),(842,60),(842,640),(540,730)]
def cut(f,xc,y0,y1,col,k=.62,mid=390,**kw):
    im=F_(f); h=(y1-y0)*k; T=mid-h/2; B=mid+h/2; pts=[(540,T+62),(842,T),(842,B-62),(540,B)]
    def g(n,o,c): return over(panel_in(glow(o,col,16,.45),im,at(k,xc,y0,712,T),pts,col,**kw),c)
    return g
EYE=lambda:iris
def kiroshi(n,o,c):
    col=(1.,.35,.85); o=glow(o,col,16,.5)
    for s in(0,1):
        f=mirp if s else (lambda q:q); pts=[f(q) for q in((-255,140),(60,200),(60,440),(-255,500))]; im=iris.copy(); l=im.max(2,keepdims=True); l=cv2.GaussianBlur(np.zeros(1,np.float32),(1,1),0) if 0 else 0; o=panel_in(o,im,at(.37,560,520,707 if s else -121,320,bool(s)),pts,col,br=1.1,gam=.95)
    return over(o,c)
def faceplate(n,o,c):
    col=(1.,.35,.95); o=glow(o,col,16,.5)
    for s in(0,1):
        pts=[(-255,20),(60,90),(60,790),(-255,720)] if not s else [(526,90),(841,20),(841,720),(526,790)]; o=panel_in(o,np.clip(plate**1.7,0,1),at(.80,330 if not s else 690,600,-120 if not s else 706,405),pts,col,br=1.0,gam=1.)
    return over(o,c)
def netd(n,o,c):
    col=(1.,.4,.85); M=np.float32([[0,-.78,0],[.78,0,0]]); ce=np.array([[0,.86],[-.86,0]]); a=np.array([540.,590.]); d=np.array([OX+708.,OY+400.]); t=d-ce@a; return over(panel_in(glow(o,col,16,.5),NEWN,np.column_stack([ce,t]),[(540,90),(842,0),(842,725),(540,815)],col,br=1.1,gam=.95),c)
def berserk(n,o,c):
    col=(.85,1.,.55); return over(panel_in(glow(o,(.75,.9,.4),16,.5),NEWB,at(.80,507,560,712,405),[(540,60),(842,-30),(842,745),(540,835)],col,br=1.05,gam=1.),c)
N_={2:kiroshi,3:faceplate,4:gorilla,5:cut('afa41df6',600,45,660,(1.,.85,.5),k=.86,br=1.0,gam=1.),8:netd,9:rippler,10:berserk,11:cut('a9963c9f',610,120,870,(.2,.2,1.),k=.68),12:radio,13:dead,15:cut('714531aa',800,75,858,(.2,.4,1.),k=.64,br=1.35),16:cut('c037e451',640,45,882,(.45,.85,1.)),17:cut('add3c6ce',690,60,815,(1.,.6,.25),k=.68),18:cut('7623c001',760,140,882,(1.,.65,.3),k=.68),19:cut('2e2f1ae6',560,130,782,(.25,.65,1.),k=.66)}
for g,f in N_.items(): W_[g]=(W_[g][0],f)
if __name__=='__main__':
    G_=[int(x) for x in sys.argv[1].split(',')]; z=float(sys.argv[2]); k=int(sys.argv[3]); T=[cv2.resize(draw(g,[79,4,55,72,46][g%5]),None,fx=z,fy=z,interpolation=cv2.INTER_AREA) for g in G_]
    while len(T)%k: T.append(T[0]*0)
    cv2.imwrite('v.jpg',(np.vstack([np.hstack(T[i:i+k]) for i in range(0,len(T),k)])*255).astype(np.uint8),[1,91])
