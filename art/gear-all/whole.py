from card import *
import pieces
def up(n,cut=None):
    p,a,b,h=pieces.get(n) if n.startswith('gorilla') else P[n]; q=np.clip(cv2.resize(p,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC),0,1); c=q[...,:3]; q[...,:3]=np.clip(c+(c-G(c,1.6))*1.0,0,1); k=lambda t:(t[0]*2+.5,t[1]*2+.5); return q,k(a),k(b),(k(h) if h else None)
_p=P['satori'][0]; _im=pieces.F('943178c1'); _m=pieces.poly(_im.shape,pieces.S['satori'][1][0]); _y,_x=np.where(P['satori'][0][...,3]>.02)
_a,_b=pieces.S['satori'][3],pieces.S['satori'][4]; P['satori']=(np.dstack([_im,G(_m,.8)])[180:510,410:995],(_a[0]-410,_a[1]-180),(_b[0]-410,_b[1]-180),None)
Q={n:up(n) for n in P}
def fl2(n,c,rad,lo):
    im=pieces.F(pieces.S[n][0]); h,w=im.shape[:2]; v,u=np.mgrid[0:h,0:w].astype(np.float32); d=np.hypot(u-c[0],v-c[1]); ed=ss(0,150,1000-u)*ss(0,60,(790 if n=='overwatch' else 880)-v)*ss(0,90,u-90)*np.clip(ss(.03,.22,im[...,2]-im[...,0])+np.exp(-(d/90)**4),0,1); an=np.arctan2(v-c[1],u-c[0]); m=ss(lo,1.,im[...,2])*np.exp(-(d/rad)**2.2)*ed; core=np.exp(-(d/28)**2)*.55; return (G(m,.8)[...,None]*im+core[...,None]*V(.75,.95,1.))
fit.FL={'overwatch':fl2('overwatch',(765,740),250,.72),'guts':fl2('guts',(465,725),210,.80)}
X=lambda x,y:V(OX+x,OY+y); mirp=lambda q:(586-q[0],q[1])
def glow(o,col,s=22,k=.7): return scr(o,(G(CA,s)*(1-CA))[...,None]*V(*col)*k)
def hol(o,p,M,seed=5,own=0.,br=1.35,gl=.25,dim=.85):
    q=warp(p,M,(CW,CH)); h=holo(np.zeros_like(o),q,seed=seed,glitch=gl,dim=0,line=1.,k=br); a=G(q[...,3],1.2)[...,None]
    if own:
        c=q[...,:3]; m=c.max(2,keepdims=True); hue=(c/(m+.05))**1.4; l=h.max(2,keepdims=True); soft=G(hue*q[...,3:],14)/(G(q[...,3:],14)[...,None]+.02); h=h*(1-own)+l*(hue*q[...,3:]+soft.clip(0,1)*(1-q[...,3:]))*own
    return scr(o*(1-dim*a),h)
def one(o,n,a,b,mir=False,**k): p,s,t,_=Q[n]; return hol(o,p,simil(s,t,X(*a),X(*b),mir),**k)
def mantis(n,o,c):
    p,a,b,hg=Q['mantis']; rim=G(CA,20)*(1-CA)*ss(120,330,np.abs(XX-CW/2)); o=scr(o,rim[...,None]*V(.9,.62,.25)*.55)
    for s in(0,1):
        f=mirp if s else (lambda q:q); o=hol(o,p,simil(hg,b,X(*f((-104,770))),X(*f((-58,-96))),bool(s)),seed=5+s)
    return over(o,c)
def sandy(n,o,c):
    cols=[(1.,.95,.75),(1.,.80,.40),(1.,.62,.25),(.95,.62,.20),(.78,.70,.22),(.55,.74,.24),(.42,.70,.28)]; l=(c@V(.25,.5,.25))[...,None]
    for k in range(7,0,-1):
        d=-34*k; q=V(*cols[k-1]); im=np.clip((l*1.35+.10)*q+c*.10,0,1); ii=np.roll(im,d,1); A_=np.roll(CA,d,1); e=np.clip(A_-cv2.erode(A_,np.ones((5,5))),0,1); a=(A_*(.92-.075*k))[...,None]; o=o*(1-a)+np.clip(ii+e[...,None]*q*.9,0,1)*a; o=scr(o,(G(e,5))[...,None]*q*.45)
    return over(glow(o,(1.,.85,.35),16,.9),c)
def kiroshi(n,o,c):
    r=138.
    for cx in(OX-88,OX+674):
        cy=OY+300; u,v=(XX-cx)/r,(YY-cy)/r; q=np.hypot(u,v); pic=cv2.remap(G(iris,1.2),(545+u*372).astype(np.float32),(552+v*362).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); m=(1-ss(.94,1.0,q))[...,None]; pic=np.clip(pic*1.35+(pic-G(pic,2))*1.,0,1)*(.80+.20*((YY%4)<2))[...,None]; pic=pic*.55+pic.max(2,keepdims=True)**1.4*V(1.,.32,.82)*.75; o=o*(1-m)+np.clip(pic,0,1)*m; o=scr(o,(np.exp(-((q-.98)/.025)**2)*.95+np.exp(-np.abs(q-1)/.12)*.5)[...,None]*V(1.,.30,.80))
    return over(glow(o,(1.,.25,.75),18,.6),c)
def faceplate(n,o,c):
    a=G(poly(plate.shape,[(165,190),(500,140),(840,170),(885,400),(850,760),(720,1030),(520,1125),(330,1020),(215,800),(145,470)]),1.5); g=plate[...,1]; ln=np.clip((G(g,1.)-G(g,10))*3.6-.06,0,1); kx,ky=1.24,.92; M=np.float32([[kx,0,OX+293-515*kx],[0,ky,OY+409-632*ky]]); w=lambda t:np.clip(cv2.warpAffine(t,M,(CW,CH),flags=cv2.INTER_CUBIC),0,1); p,al,L=w(plate),w(a),w(ln*a); ed=np.clip(al-cv2.erode(al,np.ones((5,5))),0,1); mg=V(1.,.35,.95); o=o*(1-al[...,None]*.95)+np.clip(p*.55,0,1)*al[...,None]*.9; o=scr(o,(L*.9+ed*.9)[...,None]*(mg*.7+.3)+(G(L,4)*.9+G(ed,10)*1.2)[...,None]*mg); return over(glow(o,(1.,.25,.85),12,.5),c)
def gorilla(n,o,c):
    for s in(0,1):
        f=mirp if s else (lambda q:q); o=one(o,'gorillaL',f((-45,850)),f((-112,270)),bool(s),seed=7+s,own=.35,br=1.5)
    return over(glow(o,(.9,.55,.75),14,.4),c)
def jaw(n,o,c):
    hw,ln=415.,315.; top=(OX+293,OY+600); X_=(XX-top[0])/hw; Y_=(YY-top[1])/ln; mx=(X_+1.15)/2.3*299; my=(Y_+.3)/1.5*299; t=cv2.remap(fit.JT,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,1); l=t.mean(2); b=G(l,22); L=np.clip(.20+(l-b)*2.6+(l-G(l,5))*2.2,0,1); E_=[(1.0,-.26),(.985,.12),(.90,.44),(.80,.50),(.66,.80),(.40,.98),(.24,1.05),(.15,.99)]; a=np.zeros((CH,CW),np.float32); cv2.fillPoly(a,[np.int32([((top[0]+x*hw)*8,(top[1]+y*ln)*8) for x,y in E_]+[((top[0]-x*hw)*8,(top[1]+y*ln)*8) for x,y in E_[::-1]])],1.,cv2.LINE_AA,3); L=np.where(Y_<.12,np.clip(L*.9,0,1),L); sc=(.82+.18*((YY%4)<2)); A2=a[...,None]; o=o*(1-.55*(G(a,10)*(1-a)))[...,None]; body=(L*sc)[...,None]*V(1.,.93,.80); o=o*(1-A2)+(body*.95+V(.10,.07,.04))*A2; e=np.clip(a-cv2.erode(a,np.ones((4,4))),0,1); o=scr(o,(e*.9)[...,None]*V(1.,.90,.55)+(G(e,5)*1.1+G(ss(.55,1.,L)*a,6)*.5)[...,None]*V(1.,.80,.30)); return over(o,c)
def wire(n,o,c):
    q=(fit.WQ-V(583,0))*V(1.16,1.38)+V(OX+293,OY-300); e=q[-1]; q=np.vstack([q,fit.smooth(np.float32([e,(OX-40,OY+790),(OX-125,OY+800),(OX-150,OY+740),(OX-95,OY+690),(OX+40,OY+680)]))]); m=len(q); im=np.zeros((CH,CW),np.float32); g=np.linspace(0,1,m)
    for i in range(m-1): cv2.line(im,tuple(int(v*8) for v in q[i]),tuple(int(v*8) for v in q[i+1]),1.,int(3+3*math.sin(math.pi*min(1,.1+g[i]))),cv2.LINE_AA,3)
    return over(scr(o,im[...,None]*V(.66,.90,1.)+(G(im,4)*1.7+G(im,16)*2.6)[...,None]*V(.10,.45,1.)),c)
def relic(n,o,c): return over(one(glow(o,(.15,.2,1.),20,.6),'relic',(560,800),(690,-10),seed=3,own=.8,br=1.7),c)
def netd(n,o,c): return over(one(glow(o,(1.,.3,.75),20,.5),'netdriver',(20,760),(-105,60),False,seed=3,own=.55,br=1.6),c)
def pan(o,n,cx,cy,w,fl=False,own=.6,br=1.5):
    p=Q[n][0]; z=w/p.shape[1]; h=p.shape[0]*z; M=np.float32([[-z if fl else z,0,OX+cx+(w/2 if fl else -w/2)],[0,z,OY+cy-h/2]]); return hol(o,p,M,seed=int(cy)%9+2,own=own,br=br,dim=.5)
def rippler(n,o,c):
    o=one(glow(o,(.9,.9,.25),16,.5),'rippler',(575,640),(715,70),seed=3,own=.5,br=1.5); o=pan(o,'ripA',-128,210,235); o=pan(o,'ripC',-95,590,130); return over(pan(o,'ripB',-128,420,235),c)
def berserk(n,o,c):
    p,a,b,_=Q['berserk']; hp=int(p.shape[0]*.74); p=p[:hp].copy(); g=p[...,:3].mean(2); ln=np.clip((g-G(g,16))*2.6,0,1); red=ss(.12,.35,p[...,2]-p[...,1])[...,None]; q=(np.clip(.13+.42*(g-.30)+ln*1.15,0,1))[...,None]*V(1.,.95,.62)*(1-red)+red*V(.15,.12,1.); p=np.dstack([q,p[...,3]*ss(hp,hp*.86,np.arange(hp))[:,None]]); o=glow(o,(.95,.9,.4),20,.7); sy=800/hp; sx=sy*.60
    for s in(0,1):
        cx=OX+(646 if s else -60); M=np.float32([[-sx if s else sx,0,cx+(a[0]*sx if s else -a[0]*sx)],[0,sy,OY+5]]); w=warp(p,M,(CW,CH)); al=w[...,3:]; k=(.82+.18*((YY%4)<2))[...,None]; e=np.clip(w[...,3]-cv2.erode(w[...,3],np.ones((4,4))),0,1); o=o*(1-al)+w[...,:3]*k*al*1.25; hi=ss(.45,.95,w[...,:3].max(2))*w[...,3]; o=scr(o,(e*.8)[...,None]*V(1.,.95,.6)+(G(e,5)*1.0+G(hi,7)*.6)[...,None]*V(1.,.88,.30))
    return over(o,c)
def adren(n,o,c):
    f=c*CA[...,None]; b=cv2.blur(cv2.blur(f,(361,1)),(241,3)); w=cv2.blur(cv2.blur(CA,(361,1)),(241,3)); l=(b@V(.3,.4,.3)); rng=np.random.default_rng(4); st=G(np.repeat(rng.random((CH,1)).astype(np.float32),CW,1),1.6); st=ss(.42,.62,st); d=np.clip((np.abs(XX-CW/2)-250)/250,0,1); k=w*(.5+1.5*st)*(1-.35*d); o=scr(o,(k[...,None]*V(.10,.10,1.)*1.0+(l*st*1.1)[...,None]*V(.3,.5,1.))); o=glow(o,(.05,.12,1.),14,1.2); return over(glow(o,(.3,.6,1.),5,.7),c)
def radio(n,o,c): return over(pan(glow(o,(.12,.15,1.),18,.8),'radioA',716,260,300,own=.8,br=1.8),c)
def dead(n,o,c): 
    c=np.clip(c+(np.exp(-np.maximum(YY-OY,0)/150)*.16)[...,None]*V(.1,.1,1.),0,1); return over(pan(glow(o,(.12,.15,1.),18,.8),'dead',293,-40,560,own=.85,br=1.6),c)
def satori(n,o,c): return over(one(glow(o,(1.,.7,.4),12,.35),'satori',(640,905),(668,-160),False,seed=3,own=.45,br=1.7),c)
def shield(n,o,c): return over(one(o,'shield',(555,440),(765,480),seed=3,own=.75,br=1.6),c)
def gun(n,a,b,mir,own,fk=0):
    def f(i,o,c):
        o=one(o,n,a,b,mir,seed=3,own=own,br=1.55)
        if fk:
            s0,s1=fit.FO[n]; q=cv2.warpAffine(fit.FL[n],simil(s0,s1,X(*a),X(*b),mir),(CW,CH),flags=cv2.INTER_CUBIC); o=scr(o,q*fk+G(q,8)*.5+G(q,30)*.6)
        return over(o,c)
    return f
W_=[('Mantis Blades',mantis),('Sandevistan',sandy),('Kiroshi Optics',kiroshi),('Zetatech Faceplate',faceplate),('Gorilla Arms',gorilla),('Mandibular Upgrade',jaw),('Monowire',wire),('The Relic',relic),('NetWatch Netdriver',netd),('Tetratronic Rippler',rippler),('Zetatech Berserk',berserk),('Adrenaline Converter',adren),('Arasaka Emergency Radioport',radio),('Deadman Transmitter',dead),('Satori',satori),('Riot Shield',shield),('Guts',gun('guts',(655,600),(690,250),True,.45,1.)),('Zhuo',gun('zhuo',(662,600),(682,200),True,.35)),('Dying Night',gun('night',(634,450),(634,130),False,.5)),('Overwatch',gun('overwatch',(630,720),(672,170),False,.6,1.))]
def draw(g,n): return np.clip(W_[g][1](n,table(),card(n)),0,1)
if __name__=='__main__':
    G_=[int(x) for x in sys.argv[1].split(',')]; T=[cv2.resize(draw(g,[79,4,55,72,46][g%5]),None,fx=float(sys.argv[2]),fy=float(sys.argv[2]),interpolation=cv2.INTER_AREA) for g in G_]; k=int(sys.argv[3]); 
    while len(T)%k: T.append(T[0]*0)
    cv2.imwrite('v.jpg',(np.vstack([np.hstack(T[i:i+k]) for i in range(0,len(T),k)])*255).astype(np.uint8),[1,90])
