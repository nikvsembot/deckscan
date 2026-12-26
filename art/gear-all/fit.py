import sys,math,os,pickle; sys.path.insert(0,'.')
import cv2,numpy as np
from cards import C,IDS,Nm,LG,D
from rig import R
from cutgear import G,ss,scr,poly,holo,warp,simil
import pieces
K=2; W,H=586,818
if not os.path.exists('p.pkl'):
    P={n:pieces.get(n) for n in ['mantis']+[k for k in pieces.S if k!='wire']}
    p=P['jaw'][0]; l=G(p[...,:3].mean(2),5); p[...,3]*=1-ss(.62,.74,l); pickle.dump(P,open('p.pkl','wb'))
P=pickle.load(open('p.pkl','rb'))
for n_ in ('gorillaL','gorillaR'):
    p_,a_,b_,_=P[n_]; y_,x_=np.mgrid[0:p_.shape[0],0:p_.shape[1]].astype(np.float32); d_=np.array(b_)-np.array(a_); t_=((x_-a_[0])*d_[0]+(y_-a_[1])*d_[1])/(d_@d_); p_=p_.copy(); p_[...,3]*=ss(.06,.42,t_); P[n_]=(p_,a_,b_,_)
plate=cv2.imread('plate.jpg').astype(np.float32)/255; iris=cv2.imread('iris.jpg').astype(np.float32)/255
MK=dict(np.load('masks.npz')) if os.path.exists('masks.npz') else {}
FL={}
def flash(n,c,rad,lo):
    im=pieces.F(pieces.S[n][0]); add,a,b=pieces.S[n][1],pieces.S[n][3],pieces.S[n][4]; h,w=im.shape[:2]; v,u=np.mgrid[0:h,0:w].astype(np.float32); d=np.hypot(u-c[0],v-c[1]); red=im[...,2]; warm=np.clip(im[...,2]-im[...,0]*.75,0,1); hot=np.maximum(ss(lo,.98,red)*ss(.05,.35,warm+ss(.8,1.,im.min(2))),0); m=hot*(1-ss(rad*.45,rad,d)); m[:, 1010 if n=='overwatch' else 1140:]=0; m[780 if n=='overwatch' else 880:]*=0; return G(m,.8)[...,None]*im
if not os.path.exists('fl.pkl'): pickle.dump({'overwatch':flash('overwatch',(765,740),430,.80),'guts':flash('guts',(465,725),400,.86)},open('fl.pkl','wb'))
FL=pickle.load(open('fl.pkl','rb')); FO={n:(pieces.S[n][3],pieces.S[n][4]) for n in FL}
def blast(o,s,n,A,B,mir,k=1.05):
    a,b=FO[n]; q=cv2.warpAffine(FL[n],simil(a,b,A,B,mir),(W,H),flags=cv2.INTER_AREA); return scr(o,q*k+G(q,7)*.6+G(q,22)*.5)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); V=lambda *a:np.array(a,np.float32)
class S:
    def __init__(s,n):
        s.n=n; s.id=IDS[n]; r=R[n]; s.v=len(r)>3; s.a=cv2.resize(C[s.id],(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255; s.a=np.clip(s.a,0,1); f=r[0]; s.f=V(f[0],f[1])*K; s.h=f[2]*K; s.look=f[3]; s.E=[V(*e)*K for e in r[1]]; s.H=[(V(*h)*K,V(*e)*K) for h,e in r[2]]
        s.up=-1 if s.look==2 else 1; lens=[np.hypot(*(h-e)) for h,e in s.H]; s.s=float(np.clip(max(1.45*s.h if s.h<120 else 100,.75*np.median(lens)),44,122))
        if s.v: s.s=88.
        m=MK[s.id].astype(np.float32)/255 if s.id in MK else np.zeros((H,W),np.float32); s.m=G(ss(.35,.65,m),1.); s.big=s.h>150
        if s.big and s.n!=54:
            y=TOP[s.n]*2-105; s.H=[(V(84,y),V(66,y+120)),(V(502,y),V(520,y+120))]; s.s=112.
        s.txt=np.zeros((H,W),np.float32); t=(s.a.min(2)>.80).astype(np.uint8); z=t.copy(); z[:]=0; leg=s.id in LG; 
        if leg: z[60:146]=t[60:146]
        else: z[TOP[s.n]*2-4:600]=t[TOP[s.n]*2-4:600]
        s.txt=G(cv2.dilate(z,np.ones((3,3))).astype(np.float32),.7)
        s.frame=np.zeros((H,W),np.float32); s.frame[48:600,28:556]=1; s.frame=G(s.frame,1.5)
        ang=0.
        if len(s.E)==2: d=s.E[1]-s.E[0]; ang=math.atan2(d[1],d[0])
        s.ang=ang if s.look!=2 else 0.
def fin(s,o):
    "nothing covers the name, the cost or the frame"
    t0=lim(s); k=(s.frame*(1-s.txt)*(1-.82*ss(t0-14,t0+16,yy)))[...,None]; b=np.zeros((H,W),np.float32); b[:122,:116]=1; b[:130,470:]=1; k=k*(1-G(b,2))[...,None]; return np.clip(s.a*(1-k)+o*k,0,1)
def put(o,p,M,dim=.55,glow=.35,col=None,gl=.6,br=1.12,scan=.10,k=1.):
    "a real piece laid into the picture: its own colours, a little scan pattern, light around it"
    q=warp(p,M,(W,H)); a=q[...,3]*k; c=np.clip(q[...,:3]*br,0,1)*(1-scan+scan*((np.arange(H)%4)<2))[:,None,None]; e=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1)[...,None]
    if col is None: v=c[a>.6]; col=v.mean(0) if len(v) else V(1,1,1)
    col=np.array(col,np.float32); col=col/max(col.max(),.05); sh=G(np.roll(a,(5,4),(0,1)),5)*.55; o=o*(1-sh[...,None]); o=o*(1-a[...,None])+c*a[...,None]; o=scr(o,e*col*gl); return scr(o,(G(a,5)*.5+G(a,18)*.75)[...,None]*col*glow*(1-a[...,None]*.75))
def out(s,i=0):
    hnd,el=s.H[i]; side=1. if hnd[0]>=s.f[0] else -1.
    return hnd,el,side
def room(x,side): return (548-x) if side>0 else (x-36)
MB={79:[((44.5,87.5),(69,193)),((246,150),(152,212))]}
def mantis(s):
    o=s.a
    for i in range(min(2,len(s.H))):
        hnd,el,side=out(s,i); u=hnd-el; u=u/(np.hypot(*u)+1e-6); n=V(-u[1],u[0]); away=n if (n@(hnd-s.f))>0 else -n
        if abs(u[1])<.5 and away[1]>0: away=-away
        z=s.s; hinge=hnd-u*.95*z+away*.42*z; tip=hnd+u*1.22*z+away*.10*z
        p,a,b,hg=P['mantis']; c=(b[0]-hg[0])*(a[1]-hg[1])-(b[1]-hg[1])*(a[0]-hg[0]); d=(tip[0]-hinge[0])*(hnd[1]-hinge[1])-(tip[1]-hinge[1])*(hnd[0]-hinge[0]); M=simil(hg,b,hinge,tip,(c>0)!=(d>0))
        if s.n in MB: h_,t_=MB[s.n][i]; M=simil(hg,b,V(*h_)*K,V(*t_)*K,True)
        q=warp(p,M,(W,H)); o=holo(o,q,seed=s.n*3+i,glitch=.35,dim=.80,line=.9,k=1.15)
    return o
def lim(s): return TOP[s.n]*2 if s.n<78 else 505
def low(s,h,e):
    y=lim(s)-34; return h if h[1]<y else V(h[0]+(e[0]-h[0])*.5,y)
def aim(s,n,L,dy,glow=.35,**k):
    hnd,el,side=out(s); 
    if n=='satori':
        if room(hnd[0],side)<L*.75 and room(hnd[0],-side)>room(hnd[0],side): side=-side
    else:
        away=abs(hnd[0]-s.f[0])>.6*s.h; near=abs(hnd[1]-s.f[1])<.9*s.h
        if room(hnd[0],side)<L*.6 and not (near and away): side=-side
        elif room(hnd[0],side)<L*.9: L=max(L*.72,room(hnd[0],side)*.95)
    p,a,b,_=P[n]; s.side=side; hnd=low(s,hnd,el); d=V(side,dy); d=d/np.hypot(*d); t=hnd+d*L; s.A,s.B=hnd,t;  src=np.array(b)-np.array(a); s.mir=(src[0]>0)!=(side>0); return p,simil(a,b,hnd,t,s.mir),k
def satori(s): p,M,_=aim(s,'satori',2.7*s.s,-1.35 if not s.big else -3.2); return put(s.a,p,M,col=(.35,.55,1.),glow=.8,br=1.2,gl=.8)
def guts(s): p,M,_=aim(s,'guts',1.35*s.s,.42); return blast(put(s.a,p,M,glow=.4,col=(.75,.95,.55)),s,'guts',s.A,s.B,s.mir,.78)
def zhuo(s): p,M,_=aim(s,'zhuo',1.45*s.s,.30); return put(s.a,p,M,glow=.6,col=(1.,.75,.25))
def night(s): p,M,_=aim(s,'night',.78*s.s,-.12); return put(s.a,p,M,glow=.6,col=(1.,.75,.35),br=1.25)
def overwatch(s): p,M,_=aim(s,'overwatch',1.75*s.s,.22); return blast(put(s.a,p,M,glow=.3,col=(.25,.6,1.)),s,'overwatch',s.A,s.B,s.mir)
def shield(s):
    hnd,el,side=out(s); p,a,b,_=P['shield']; hh=min(2.55*s.s,300); k=hh/p.shape[0]; w=p.shape[1]*k; 
    if s.big: side=1. if s.f[0]<300 else -1.
    x=hnd[0]+side*.38*s.s if not s.big else s.f[0]+side*s.h*.62; x=float(np.clip(x,46+w*.5,536-w*.5)); y=float(np.clip(hnd[1]-.15*s.s,128+hh*.5,lim(s)+16-hh*.5)); ang=0. if side>0 else 17.; M=cv2.getRotationMatrix2D((p.shape[1]/2,p.shape[0]/2),ang,k); M[:,2]+=np.array([x-p.shape[1]/2,y-p.shape[0]/2]); return put(s.a,p,np.float32(M),glow=.8,col=(.12,.25,1.),br=1.7,gl=.7,scan=.12,k=.94)
def gorilla(s):
    o=s.a
    for i in range(min(2,len(s.H))):
        hnd,el,side=out(s,i); u=hnd-el; l=np.hypot(*u); u=u/(l+1e-6); L=max(l*1.0,1.25*s.s); n='gorillaL' if u[0]>=0 else 'gorillaR'; p,a,b,_=P[n]; o=put(o,p,simil(a,b,hnd-u*L*.92,hnd+u*L*.08,False),glow=.45,col=(1.,.55,.55),br=1.45,gl=.55)
    return o
def face_axes(s):
    c,sn=math.cos(s.ang),math.sin(s.ang); r=V(c,sn); d=V(-sn,c)*s.up; return r*s.up if s.look==2 else r,d
def eyes(s):
    r,_=face_axes(s)
    if len(s.E)>=2: return s.E[0],s.E[1]
    if len(s.E)==1: sg=1 if s.look>=0 else -1; return (s.E[0]-r*s.h*.34*sg,s.E[0]) if sg>0 else (s.E[0],s.E[0]+r*s.h*.34)
    return s.f-r*s.h*.2,s.f+r*s.h*.2
JAW=cv2.imread(__import__('glob').glob('/tmp/claude-tool-results/98aa2e89-0ca1-5fcf-a046-09ddbf5d5fcc/*afa41df6*')[0]).astype(np.float32)/255
# the same places on the card's jaw (left half) and on a face (u: 0 middle .. 1 side, v: 0 nose tip .. 1 chin)
JS=np.float32([(470,290),(520,322),(566,306),(600,296),(632,300),(645,330),(640,370),(620,430),(604,472),(560,452),(520,412),(490,352),(560,380),(590,350)])
JD=np.float32([(1.0,-.16),(.80,.06),(.56,.02),(.34,-.06),(.0,-.02),(.0,.16),(.0,.42),(.0,.80),(.0,1.02),(.42,.98),(.74,.72),(.93,.30),(.50,.50),(.30,.28)])
def tps(src,dst,q):
    U=lambda d:np.where(d>0,d*np.log(d+1e-9),0); n=len(src); D=((src[:,None]-src[None])**2).sum(2); A=np.zeros((n+3,n+3)); A[:n,:n]=U(D); A[:n,n]=1; A[:n,n+1:]=src; A[n,:n]=1; A[n+1:,:n]=src.T; w=np.linalg.solve(A+np.eye(n+3)*1e-6,np.vstack([dst,np.zeros((3,2))])); d=((q[:,None]-src[None])**2).sum(2); return U(d)@w[:n]+np.hstack([np.ones((len(q),1)),q])@w[n:]
def jawtex():
    n=300; v,u=np.mgrid[0:n,0:n].astype(np.float32); u=u/(n-1)*2.3-1.15; v=v/(n-1)*1.5-.3; q=np.stack([np.abs(u).ravel(),v.ravel()],1); m=tps(JD.astype(np.float64),JS.astype(np.float64),q.astype(np.float64)).astype(np.float32).reshape(n,n,2); t=cv2.remap(cv2.GaussianBlur(JAW,(0,0),.8),m[...,0],m[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    E=[(1.02,-.18),(.80,.03),(.58,0),(.36,-.08),(.18,-.12),(0,-.07)]; B=[(0,1.05),(.28,1.04),(.50,.94),(.72,.74),(.90,.40),(1.0,.05)]; P_=[(x,y) for x,y in E]+B; P_=np.float32([((x+1.15)/2.3*(n-1),(y+.3)/1.5*(n-1)) for x,y in P_]+[((-x+1.15)/2.3*(n-1),(y+.3)/1.5*(n-1)) for x,y in B[::-1]+E[::-1]]); a=np.zeros((n,n),np.float32); cv2.fillPoly(a,[(P_*16).astype(np.int32)],1.,cv2.LINE_AA,4); return t,G(a,1.)
JT,JA=jawtex()
def jaw(s):
    if s.v: return emblem(s,'jaw',(1.,.9,.7))
    r,d=face_axes(s); n=300; hw=s.h*.40; top=s.f+d*s.h*.10; ln=s.h*.46; lk={1:.42,-1:-.42}.get(s.look,0.)
    # turned faces: the middle line moves towards the side they look at
    v,u=np.mgrid[0:H,0:W].astype(np.float32); X=((u-top[0])*r[0]+(v-top[1])*r[1])/hw; Y=((u-top[0])*d[0]+(v-top[1])*d[1])/ln; X=np.where(X>lk,(X-lk)/(1-lk),(X-lk)/(1+lk)); mx=(X+1.15)/2.3*(n-1); my=(Y+.3)/1.5*(n-1); sc=max(.5,n/2.3/hw*.42); t=cv2.remap(G(JT,sc) if sc>.6 else JT,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); a=cv2.remap(JA,mx,my,cv2.INTER_LINEAR,borderValue=0)
    l=t.mean(2); base=G(l,max(3,s.h*.05)); line=np.clip((l-base)*2.6,0,1)*a; dark=np.clip((base-l)*2.6,0,1)*a; lum=np.clip(G(s.a.mean(2),s.h*.045)*1.15+.10,0,.85); bend=np.clip(1.12-.62*np.clip(X,-1,1)**2,.4,1.1)*np.clip(1.1-.35*np.clip(Y,0,1),.6,1.1)
    g_=t.mean(2,keepdims=True); c=(V(.31,.28,.27)+((g_-base[...,None])*V(1.,1.,1.)+(t-g_)*.35)*1.35)*((.35+1.05*lum)*bend)[...,None]; tint=G(s.a,s.h*.08); c=np.clip(c*(.62+.75*tint/(tint.mean(2,keepdims=True)+.06)*.5),0,1); ed=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1); o=s.a*(1-.40*(G(a,s.h*.03+1)*(1-a)))[...,None]; o=o*(1-.95*a[...,None])+c*.95*a[...,None]; w=V(.62,.86,1.); return scr(o,(line*.85+ed*.35)[...,None]*w+(G(line,2.5)*.9)[...,None]*V(.30,.68,1.))
def emblem(s,n,col,z=1.):
    p=P[n][0]; k=z*1.1*s.s/max(p.shape[:2]); c=s.f+V(0,-s.h*.2); M=np.float32([[k,0,c[0]-p.shape[1]*k/2],[0,k,c[1]-p.shape[0]*k/2]]); return put(s.a,p,M,glow=.7,col=col,k=.85,scan=.35)
def kiroshi(s,burn=False):
    o=s.a.copy(); Z=np.zeros_like(o); E=s.E or [s.f+V(s.h*.75,-s.h*.35)]
    for x,y in E[:2]:
        r=max(3.2,s.h*(.056 if s.big else .062)); 
        if s.v: r=10.
        if not s.E: r=9.
        dd=np.hypot(xx-x,yy-y); col=V(1.,.22,.78) if not burn else V(.05,.35,1.)
        if r>7 and not burn:
            u,v=(xx-x)/r,(yy-y)/r; q=np.hypot(u,v); pic=cv2.remap(G(iris,3),(545+u*372).astype(np.float32),(552+v*362).astype(np.float32),cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE); m=(1-ss(.86,1.08,q))*ss(-.95,-.55,v) if s.big else (1-ss(.8,1.1,q)); sat=pic.mean(2,keepdims=True); pup=np.exp(-(q/.34)**4); li=(pic*.6+sat*V(1.,.3,.8)*.9)*(.55+.6*ss(-.9,.4,v))[...,None]+np.exp(-((q-.6)/.27)**2)[...,None]*V(1.,.25,.8)*.45; li=li*(1-.85*pup)[...,None]; o=o*(1-m[...,None])+np.clip(li,0,1)*m[...,None]; Z+=(np.exp(-(dd/(r*.9))**2)*.12*(1-pup)+np.exp(-dd/(r*1.15))*.42)[...,None]*col
        else: Z+=(np.exp(-(dd/(r*.62))**2))[...,None]*(col*.55+.45)+(np.exp(-(dd/(r*1.25))**2)*.85+np.exp(-dd/(r*2.6))*.55)[...,None]*col
        Z+=(np.exp(-((yy-y)/1.3)**2)*np.exp(-np.abs(xx-x)/(r*2.4)))[...,None]*(col*.7+.3)*(.35 if s.big else .6)
    return scr(o,Z)
PL=np.float32([(368,522),(648,522),(507,820)])
def faceplate(s):
    if s.v or not s.E:
        o=s.a; c=s.f; k=s.s*1.1/900; M=np.float32([[k,0,c[0]-507*k],[0,k,c[1]-620*k]]); a=G(poly(plate.shape,[(165,190),(500,140),(840,170),(885,400),(850,760),(720,1030),(520,1125),(330,1020),(215,800),(145,470)]),1.5); return put(s.a,np.dstack([plate,a]),M,glow=.8,col=(.85,.25,1.),k=.88,scan=.3)
    e0,e1=eyes(s); r,d=face_axes(s); mth=(e0+e1)/2+d*s.h*.50; A=cv2.getAffineTransform(PL,np.float32([e0,e1,mth])); g=plate[...,1]; sc=max(.6,np.hypot(*(e1-e0))/280); bl=max(1.,.55/sc); f=np.clip((G(g,bl)-G(g,8+bl*2))*(3.4 if s.big else 4.4)-.10,0,1); keep=G(np.maximum(poly(g.shape,[(225,470),(300,430),(450,450),(470,600),(400,640),(440,760),(330,860),(235,860),(215,640)]),poly(g.shape,[(560,450),(740,430),(850,470),(850,860),(740,870),(600,760),(610,640),(540,600)])),16)
    L=np.clip(cv2.warpAffine(f*np.clip(keep*1.2,0,1),A,(W,H),flags=cv2.INTER_AREA),0,1); area=np.clip(cv2.warpAffine(keep,A,(W,H)),0,1); no=np.zeros((H,W),np.float32)
    for x,y in s.E: no=np.maximum(no,np.exp(-((xx-x)/(s.h*(.21 if s.big else .13)))**4-((yy-y-(-s.h*.03 if s.big else 0))/(s.h*(.115 if s.big else .07)))**4))
    ov=1-ss(.80,1.02,np.hypot((xx-s.f[0])/(s.h*((.54 if s.n!=55 else .42) if s.look==0 else .38)),(yy-s.f[1])/(s.h*.60))); L=L*ov; area=area*ov; m=(1-no)*np.clip(.45+G(s.a.max(2),3)*1.2,0,1); I=np.clip(L*m*(1.35 if s.big else 2.2),0,1.2); mag=V(.80,.20,1.); sm=ss(70,30,s.h) if s.h<70 else 0.; return scr(s.a+(G(I,s.h*.05)*1.0+G(area*m,s.h*.05)*(.16+.55*sm))[...,None]*mag*(.3+s.a*1.1),(I**.85)[...,None]*(mag*.62+.40)+(G(I,2.2)*.6)[...,None]*mag)
TOP=[253,272,238,257,288,257,272,272,202,256,257,241,273,237,272,237,257,272,222,221,253,237,237,252,272,257,272,241,288,241,241,222,272,272,272,272,237,273,222,288,253,253,272,272,272,257,272,252,257,257,237,272,273,257,257,237,272,237,237,253,272,237,269,202,238,272,272,288,237,257,237,273,272,272,222,257,237,272]
def sandy(s,berserk=False):
    m=s.m*s.frame; YT=(TOP[s.n] if s.n<78 else 250)*2-6; fade=ss(YT,YT-26,yy); c=s.a.copy(); bg=(1-m); o=c*(1-.22*bg[...,None]); lum=(c@V(.25,.5,.25))[...,None]; cols=[(.95,.86,.66),(1.,.74,.38),(1.,.58,.24),(.92,.60,.20),(.74,.68,.22),(.52,.72,.24),(.40,.66,.28)]; sg=-1 if s.look!=-1 else 1; n=len(cols); st=17
    for k in range(n,0,-1):
        q=V(*cols[k-1]); im=np.clip((lum*1.25+.10)*q+c*.10,0,1); dx=int(sg*st*k); mm=np.roll(m,dx,1); ii=np.roll(im,dx,1)
        if dx<0: mm[:,dx:]=0
        else: mm[:,:dx]=0
        ed=np.clip(mm-cv2.erode(mm,np.ones((3,3))),0,1)[...,None]; a=(mm*fade*(.88-.50*k/n))[...,None]; o=o*(1-a)+np.clip(ii+ed*q*.6,0,1)*a
    rim=G(m,9)*(1-m)*fade; o=scr(o,rim[...,None]*V(1.,.9,.5)*.7); return o*(1-m[...,None])+c*m[...,None]
def berserk(s):
    m=s.m*s.frame; o=s.a*(1-.15*(1-m))[...,None]; col=V(.95,.88,.42); o=scr(o,((G(m,7)*.95+G(m,26)*.9)*(1-m))[...,None]*col); p,a,b,_=P['berserk']; hp=int(p.shape[0]*.74); p=p[:hp].copy(); p[...,3]*=ss(hp,hp*.82,np.arange(hp))[:,None]; b=(b[0],hp); r,d=face_axes(s); L=1.75*s.s if not s.big else 1.4*s.s; t=s.f+d*s.h*(.62 if s.look!=2 else .5)
    if s.v: t=s.f-V(0,s.s*.9)
    if s.big: t=V(s.f[0],min(s.f[1]+s.h*.58,470))
    q=warp(p,simil(a,b,t,t+d*L,False),(W,H)); a_=q[...,3]*(.9 if s.v else np.clip(.35+m,0,1)); return scr(o*(1-.72*a_[...,None]),(q[...,:3]**2.3*1.45)*a_[...,None]+G(a_,8)[...,None]*col*.20)
def chip(s,n,col,L=None,br=1.2):
    r,d=face_axes(s); sg=-1. if s.look==1 else 1.; 
    if s.look==0 and s.f[0]>330: sg=-1.
    h=min(s.h,130.); base=s.f+r*sg*s.h*((.54 if s.n!=55 else .42) if s.look==0 else .36)+d*s.h*.20; base[0]=np.clip(base[0],60,526); p,a,b,_=P[n]; L=float(np.clip(1.15*h,46,110)); 
    if s.v: base=s.f; L=80.; r,d=V(1,0),V(0,1)
    dr=r*sg*.62-d*.78; t=base+dr*L; src=np.array(b)-np.array(a); o=put(s.a,p,simil(a,b,base,t,sg<0),glow=.95,col=col,br=br,gl=.7); dd=np.hypot(xx-base[0],yy-base[1]); return scr(o,(np.exp(-(dd/5)**2)*.9+np.exp(-dd/(h*.30))*.55)[...,None]*V(*col)),base,sg,L
def relic(s): return chip(s,'relic',(.15,.25,1.),br=1.35)[0]
def netdriver(s): return chip(s,'netdriver',(.75,.30,1.),br=1.15)[0]
def panel(o,n,c,w,fl=False,k=1.,br=1.4):
    p=P[n][0]; z=w/p.shape[1]; h=p.shape[0]*z; M=np.float32([[-z if fl else z,0,c[0]+(w/2 if fl else -w/2)],[0,z,c[1]-h/2]]); q=warp(p,M,(W,H)); a=(q[...,3]*k)[...,None]; return scr(o*(1-.35*a),np.clip(q[...,:3]*br,0,1)*a+G((q[...,:3]*a),4)*.6)
def rippler(s):
    o,b,sg,L=chip(s,'rippler',(1.,.95,.35)); w=float(np.clip(s.h*1.1,84,130)); c=b+V(sg*(L*.6+w*.62),-L*.15); c[0]=np.clip(c[0],30+w/2,552-w/2); o=panel(o,'ripB',c,w); return panel(o,'ripC',c+V(-sg*w*.1,w*.62),w*.42)
def radio(s):
    sg=1. if s.f[0]<300 else -1.; w=float(np.clip(s.h*2.0,130,190)); c=s.f+V(sg*(s.h*.55+w*.50),-s.h*.15); c[0]=np.clip(c[0],34+w/2,550-w/2); c[1]=max(c[1],160); o=panel(s.a,'radioA',c,w,sg<0,br=1.7); e=s.E[0] if s.E else s.f; ex=s.f+V(sg*s.h*.42,-s.h*.05); dd=np.hypot(xx-ex[0],yy-ex[1]); o=scr(o,(np.exp(-(dd/4)**2)*.9+np.exp(-dd/16)*.5)[...,None]*V(.15,.2,1.)); return o+(np.exp(-np.hypot(xx-c[0],yy-c[1])/90)*.16)[...,None]*V(.1,.1,1.)*(.3+s.a)
def deadman(s):
    r,d=face_axes(s); w=float(np.clip(s.h*1.55,96,210)); c=s.f-d*(s.h*.62+w*.10); 
    if s.look==2: c=s.f+V(0,s.h*.95)
    c[1]=max(c[1],118); o=panel(s.a,'dead',c,w,br=1.5); dd=np.hypot(xx-c[0],yy-(c[1]+s.h*.35)); return o+(np.exp(-(dd/(s.h*.75+18))**2)*.50)[...,None]*V(.15,.15,1.)*(.12+s.a)
def adren(s):
    m=s.m*s.frame; o=s.a.copy(); bl=cv2.blur(cv2.blur(s.a,(61,1)),(31,1)); red=bl@V(.3,.4,.3); w=((1-m)*.74*(ss(146,186,yy) if s.n>77 else 1.))[...,None]; o=o*(1-w)+(bl*.55+red[...,None]*V(.12,.10,1.05)*.75)*w; o=o*(1-m[...,None])+s.a*m[...,None]; rim=G(m,5)*(1-m); o=scr(o,rim[...,None]*V(.05,.12,1.)*.9); t=S.__new__(S); t.__dict__.update(s.__dict__); t.a=o; return kiroshi(t,True)
WR=np.float32([(785,245),(815,214),(862,184),(925,163),(972,150),(948,136),(880,133),(760,141),(640,157),(500,193),(380,240),(270,303),(205,362),(181,410),(205,438),(290,437),(420,434),(560,433),(680,441),(780,462),(862,496),(893,522),(870,552),(770,602),(640,672),(500,744),(385,804)])
def smooth(P_,k=14):
    Q=[]; P_=np.vstack([P_[:1],P_,P_[-1:]])
    for a,b,c,d in zip(P_,P_[1:],P_[2:],P_[3:]):
        for t in np.linspace(0,1,k,endpoint=False): Q.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(Q,np.float32)
WQ=smooth(WR)
def wire(s):
    m=s.m; hnd,el,side=out(s); lim=(TOP[s.n]*2-14 if s.n<78 else 500); hnd=hnd if hnd[1]<lim-50 else V(hnd[0]+(el[0]-hnd[0])*.7,min(lim-60,hnd[1]+(el[1]-hnd[1])*.7)); sg=1. if hnd[0]>292 else -1.; q=(WQ-WR[0])*V(sg,1.); mn,mx=q.min(0),q.max(0); z=4.6*s.s/790; z=min(z,(hnd[0]-34)/max(1,-mn[0]),(550-hnd[0])/mx[0],((TOP[s.n]*2-14 if s.n<78 else 500)-hnd[1])/mx[1],.62 if s.s>60 else .45); z=max(z,.20)
    if s.big: z=.30; hnd=V(np.clip(hnd[0],80,506),lim-mx[1]*z)
    q=hnd+q*z; n=len(q); fr=np.zeros((H,W),np.float32); bk=fr.copy(); g=np.linspace(0,1,n)
    for i in range(n-1):
        t=1.35*math.sin(math.pi*min(1,.10+g[i]*.95))**.5; cv2.line(bk if .10<g[i]<.50 else fr,tuple(int(v*8) for v in q[i]),tuple(int(v*8) for v in q[i+1]),float(.45+.55*t/1.35),2 if t>.8 else 1,cv2.LINE_AA,3)
    l=np.maximum(fr,bk*(1-m)); dd=np.hypot(xx-hnd[0],yy-hnd[1]); sp=np.exp(-(dd/4.5)**2)*.9+np.exp(-dd/14)*.45; col=V(.10,.45,1.); return scr(s.a,l[...,None]*V(.62,.88,1.)+(G(l,2.2)*2.1+G(l,8)*2.8+sp)[...,None]*col)
GEAR=[('mantis-blades','Mantis Blades',mantis),('sandevistan','Sandevistan',sandy),('kiroshi-optics','Kiroshi Optics',kiroshi),('zetatech-faceplate','Zetatech Faceplate',faceplate),('gorilla-arms','Gorilla Arms',gorilla),('mandibular-upgrade','Mandibular Upgrade',jaw),('monowire-lucy-s-reach','Monowire',wire),('the-relic-experimental-biochip','The Relic',relic),('netwatch-netdriver','NetWatch Netdriver',netdriver),('tetratronic-rippler','Tetratronic Rippler',rippler),('zetatech-berserk','Zetatech Berserk',berserk),('adrenaline-converter','Adrenaline Converter',adren),('arasaka-emergency-radioport','Arasaka Emergency Radioport',radio),('deadman-transmitter','Deadman Transmitter',deadman),('satori-sword-of-saburo','Satori',satori),('riot-shield','Riot Shield',shield),('guts-rebecca-s-carnage','Guts',guts),('zhuo-maine-s-answer','Zhuo',zhuo),('dying-night-v-s-pistol','Dying Night',night),('overwatch-panam-s-gift','Overwatch',overwatch)]
def draw(n,g): s=S(n) if not isinstance(n,S) else n; return fin(s,GEAR[g][2](s))
