"Mandibular Upgrade: the official Adam Smasher jaw (head details picture), hinged around the lower half of our card, which is the upper half of the face"
import g05c
from g05c import *
J0=cv2.imread('sjaw_src.png').astype(np.float32)/255; CX=642; GRN=np.array((.42,1.,.30),np.float32)
def half(i): L=i[:,:CX]; return np.hstack([L,L[:,::-1]])
JS=half(J0); JH,JW=JS.shape[:2]
def pm(L,s=1.2): return np.maximum(G(poly((JH,JW),L),s),G(poly((JH,JW),[(JW-x,y) for x,y in L]),s))
HINGE=[(170,258),(236,262),(236,335),(262,385),(300,445),(340,470),(330,290),(420,285),(660,285),(660,800),(545,797),(530,775),(440,782),(335,655),(312,600),(330,575),(300,560),(246,562),(168,440)]
EAR=[(48,60),(125,58),(150,95),(182,150),(188,262),(172,262),(166,350),(80,350),(92,205),(48,180)]
def jaw_tex():
    l=(JS@V(.33,.34,.33)).astype(np.float32); l=cv2.bilateralFilter(l,7,.05,4); sh=l-G(l,3.); mid=l-G(l,20); red=np.clip((JS[...,2]-np.maximum(JS[...,0],JS[...,1]))*4.5,0,1); u=np.clip(l**.55*.95+mid*1.4+sh*4.4,0,1); lo=ss(.10,.62,u)[...,None]; hi=ss(.62,1.,u)[...,None]
    T=lambda a,b,c:((np.array(a,np.float32)*(1-lo)+np.array(b,np.float32)*lo)*(1-hi)+np.array(c,np.float32)*hi); g=T((.05,.13,.02),(.32,.88,.22),(.88,1.,.90)); r=T((.02,.20,.20),(.10,.95,1.),(.75,1.,1.)); red=G(red,1.5)[...,None]; return (g*(1-red)+r*red).astype(np.float32)
JT=jaw_tex()
def jaw(o,s=.88,cut=440,by=818,ear=0):
    A=pm(HINGE); A=np.maximum(A,pm(EAR)) if ear else A
    q=np.array(X(293,by),float); M=np.float32([[s,0,q[0]-JW/2*s],[0,s,q[1]-cut*s]]); f=lambda i:cv2.warpAffine(i,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,a=f(JT),f(A); A_=a[...,None]; c=np.dstack([np.roll(c[...,0],-1,1),c[...,1],np.roll(c[...,2],1,1)]); o=o*(1-.94*A_); o=scr(o,(c*(.84+.16*((YY%4)<2))[...,None]*A_).clip(0,1)); e=np.clip(a-cv2.erode(a,np.ones((4,4))),0,1); return scr(o,(e[...,None]*(GRN*.65+.35)).clip(0,1)+G(e,6)[...,None]*GRN*1.1),a
def mix(n,ws=(),mant=0,sw=0,kiro=0,fc=0,gor=None,jw=0):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy()
    def on(o,t,al=None):
        d=np.clip(np.abs(t-e).max(2)*3,0,1); s=(ss(.25,.6,d) if al is None else np.clip(al*1.3,0,1)).astype(np.float32); s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((5,5)))
        gap=np.clip(G(cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),3.),0,1)[...,None]; o=o*(1-.9*gap); s=G(s,.8)[...,None]; return o*(1-s)+t*s+(scr(o,np.clip(t-e,0,1))-o)*(1-s)
    if kiro: o,al=big(o); AL=np.maximum(AL,al*.8)
    if fc: o,al=face(o,'B'); AL=np.maximum(AL,al*.6)
    if gor: t,al=(hand(e,k=.82,at=(302,300),br=1.) if gor=='giant' else two(e,gor)); o=on(o,t,al); AL=np.maximum(AL,al*.85)
    if sw: t,al=satori(e); o=on(o,t,al); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): t,al=FN[ws[i]](e,i); o=on(o,t,al); AL=np.maximum(AL,al)
    if jw: t,al=jaw(e); o=on(o,t,al); AL=np.maximum(AL,al)
    if mant: o=on(o,blades(e,0))
    return np.clip(lit(over(o,card(n)),AL),0,1)

# ---- steel instead of flat green; the whole head bites the card
H0=cv2.imread('shead_src.png').astype(np.float32)/255; HX=478; HS=np.hstack([H0[:,:HX],H0[:,:HX][:,::-1]]); HH,HW=HS.shape[:2]
def hm(L,s=1.2): return np.maximum(G(poly((HH,HW),L),s),G(poly((HH,HW),[(HW-x,y) for x,y in L]),s))
HA=hm([(490,74),(440,71),(415,52),(345,64),(282,104),(272,142),(222,160),(182,198),(160,262),(152,330),(138,385),(134,498),(106,520),(104,590),(124,700),(490,700)])
def steel(src,gam=.62,k=1.):
    l=(src@V(.33,.34,.33)).astype(np.float32); sh=l-G(l,1.8); mid=l-G(l,16); red=np.clip((src[...,2]-np.maximum(src[...,0],src[...,1]))*3.2,0,1); u=np.clip(l**gam*k+mid*1.1+sh*3.2,0,1)[...,None]
    lo=ss(.08,.62,u); hi=ss(.60,1.,u); g=(V(.05,.08,.02)*(1-lo)+V(.52,.74,.40)*lo)*(1-hi)+V(.96,1.,.92)*hi; r=(V(.02,.0,.16)*(1-lo)+V(.12,.10,1.)*lo)*(1-hi)+V(.70,.80,1.)*hi; red=G(red,1.)[...,None]; return (g*(1-red)+r*red).astype(np.float32)
def dark(src,k,ln,lum):
    "dark metal: deep green body with soft light, bright lines and highlights"
    l=(src@V(.33,.34,.33)).astype(np.float32); s=cv2.bilateralFilter(l,11,.10,7); y,x=np.mgrid[0:l.shape[0],0:l.shape[1]].astype(np.float32); line=np.clip((s-G(s,2.2))*ln,0,1)+np.clip((s-G(s,12))*ln*.22,0,1); b=np.clip(s**lum*k,0,1); red=np.clip((src[...,2]-np.maximum(src[...,0],src[...,1]))*3.2,0,1); red=G(red,1.)[...,None]
    g=V(.03,.06,.015)+b[...,None]*V(.20,.62,.13); g=scr(g.clip(0,1),line.clip(0,1)[...,None]*V(.62,1.,.55)); hi=ss(.62,.95,s)[...,None]; g=scr(g,hi*V(.60,.75,.55)); r=(V(.03,.02,.20)+b[...,None]*V(.10,.10,1.1)).clip(0,1); r=scr(r,line.clip(0,1)[...,None]*V(.45,.5,1.)); return (g*(1-red)+r*red).astype(np.float32)
HT=dark(HS,.95,7.,1.7); JT=dark(JS,.80,15.,.85); _r=np.clip((JS[...,2]-np.maximum(JS[...,0],JS[...,1]))*5,0,1); _r=G(_r,2.)*np.clip(.45+(JS[...,2])*1.6,0,1.3); JT=scr((JT*(1-.8*np.clip(_r,0,1)[...,None])).clip(0,1),(_r[...,None]*V(.10,.12,1.)).clip(0,1)); JT=scr(JT,(G(_r,14)*.8)[...,None].clip(0,1)*V(.04,.03,1.)).astype(np.float32)
_y=np.mgrid[0:HH,0:HW][0].astype(np.float32); HT=(HT*(.55+.45*ss(60,430,_y))[...,None]).astype(np.float32)
def lay(o,tex,A,M,gl=GRN):
    f=lambda i:cv2.warpAffine(i,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,a=f(tex),f(A); A_=a[...,None]; c=np.dstack([np.roll(c[...,0],-1,1),c[...,1],np.roll(c[...,2],1,1)]); o=o*(1-.95*A_); o=scr(o,(c*(.84+.16*((YY%4)<2))[...,None]*A_).clip(0,1)); e=np.clip(a-cv2.erode(a,np.ones((4,4))),0,1); return scr(o,(e[...,None]*(gl*.65+.35)).clip(0,1)+G(e,6)[...,None]*gl*1.1),a
JA=pm(HINGE)
def jaw(o,s=.88,cut=440,by=818):
    q=np.array(X(293,by),float); return lay(o,JT,JA,np.float32([[s,0,q[0]-JW/2*s],[0,s,q[1]-cut*s]]))
def head(o,s=.72,cut=612):
    q=np.array(X(293,0),float); M=np.float32([[s,0,q[0]-HX*s],[0,s,q[1]-cut*s]]); o,a=lay(o,HT,HA,M)
    for x,y,r in((286,537,13),(355,524,9)):
        for X0 in(x,HW-x):
            p=M@np.array([X0,y,1.]); d=np.hypot(XX-p[0],YY-p[1]); o=scr(o,np.exp(-(d/(r*s*1.1))**2)[...,None]*V(.75,.85,1.)+(np.exp(-d/(r*s*2.6))*.95)[...,None]*V(.05,.05,1.)+(np.exp(-d/(r*s*8))*.35)[...,None]*V(.05,.02,1.))
    return o,a
def bite(o,s=.605):
    o,a=head(o,s); o,b=jaw(o,s=.88); return o,np.maximum(a,b)
def mix(n,ws=(),mant=0,sw=0,kiro=0,fc=0,gor=None,jw=0):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy(); full=jw and not(ws or sw or fc)
    def on(o,t,al=None):
        d=np.clip(np.abs(t-e).max(2)*3,0,1); s=(ss(.25,.6,d) if al is None else np.clip(al*1.3,0,1)).astype(np.float32); s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((5,5)))
        gap=np.clip(G(cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),3.),0,1)[...,None]; o=o*(1-.9*gap); s=G(s,.8)[...,None]; return o*(1-s)+t*s+(scr(o,np.clip(t-e,0,1))-o)*(1-s)
    if kiro: o,al=big(o); AL=np.maximum(AL,al*.8)
    if fc: o,al=face(o,'B'); AL=np.maximum(AL,al*.6)
    if gor: t,al=two(e,'spread') if (ws or sw or fc or jw) else hand(e,k=.82,at=(302,300),br=1.); o=on(o,t,al); AL=np.maximum(AL,al*.85)
    if sw: t,al=satori(e); o=on(o,t,al); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): t,al=FN[ws[i]](e,i); o=on(o,t,al); AL=np.maximum(AL,al)
    if jw: t,al=(bite if full else jaw)(e); o=on(o,t,al); AL=np.maximum(AL,al)
    if mant: o=on(o,blades(e,0))
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,130,0,0,cv2.BORDER_REPLICATE)
    A=mix(79,mant=1,jw=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.1).sum()))
    cv2.imwrite('v2.jpg',(np.hstack([A[:560,60:1030],A[960:1520,60:1030]])*255).astype(np.uint8),[1,93])
    g19c.sheet2([lab(A),lab(mix(4,['guts','night'],1,1,jw=1))],[lab(mix(55,jw=1)),lab(mix(72,mant=1,gor=1,jw=1)),lab(mix(46,kiro=1,jw=1)),lab(mix(99,['over','guts'],1,1,1,1,1,1))],'kit/06 Mandibular Upgrade.jpg')
