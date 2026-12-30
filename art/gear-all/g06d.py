"Mandibular Upgrade, version 4: the whole card sits in an open steel maw. Chrome teeth on a jaw rail above and below, running down the sides; the real red pistons of Smasher's jaw drive it"
import g02
from g02 import *
S_=2; HH2,WW2=CH*S_,CW*S_
_yy,_xx=np.mgrid[0:HH2,0:WW2].astype(np.float32); PX=_xx/S_-OX; PY=_yy/S_-OY   # card units
def arch(low):
    "path of the gum line around half of the card (clockwise from the left hinge to the right one), rounded corners"
    r=120.; x0,x1,y0,yh=-92.,678.,-96.,258.
    L=[(x0,y) for y in np.linspace(yh,y0+r,60)]+[(x0+r-r*math.cos(t),y0+r-r*math.sin(t)) for t in np.linspace(0,math.pi/2,40)]+[(x,y0) for x in np.linspace(x0+r,x1-r,120)]+[(x1-r+r*math.sin(t),y0+r-r*math.cos(t)) for t in np.linspace(0,math.pi/2,40)]+[(x1,y) for y in np.linspace(y0+r,yh,60)]
    P_=np.array(L,np.float32)
    if low: P_[:,1]=818-P_[:,1]
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(P_,axis=0).T))]; return P_,d
def at(P_,d,s): x=np.interp(s,d,P_[:,0]); y=np.interp(s,d,P_[:,1]); a=np.array([np.interp(s+2,d,P_[:,0])-np.interp(s-2,d,P_[:,0]),np.interp(s+2,d,P_[:,1])-np.interp(s-2,d,P_[:,1])]); a/=np.hypot(*a)+1e-6; return np.array([x,y]),a
# half of a set of teeth from the middle to the back: (kind, width, length)
SET=[('i',94,92),('i',78,88),('c',72,96),('p',70,84),('m',84,62),('m',84,54),('m',80,50),('m',74,46)]
def tooth(H,kind,p,t,n,w,l,seed):
    u=((PX-p[0])*t[0]+(PY-p[1])*t[1])/(w/2); v=((PX-p[0])*n[0]+(PY-p[1])*n[1])/l; box=(np.abs(u)<1.15)&(v>-.35)&(v<1.15)
    if not box.any(): return
    U,V_=u[box],v[box]; vv=np.clip(V_,0,1)
    if kind=='i': W=.80+.16*np.sin(np.clip(V_*1.1,-.2,1)*math.pi*.5); tip=1-.05*U**2*0-.06*np.abs(U)**3
    elif kind=='c': W=.90*(1-np.clip(vv-.30,0,1)**1.5*1.55); tip=np.ones_like(U)
    elif kind=='p': W=.88*(1-np.clip(vv-.45,0,1)**1.7*1.6); tip=np.ones_like(U)
    else: W=.93*np.ones_like(U); tip=.90+.10*np.cos(U*math.pi*2.)
    W=np.clip(W,.03,1.2); a=np.clip(1-(np.abs(U)/W)**2.6,0,1)**.5; b=np.clip((tip-V_)/.22,0,1); b=np.sqrt(np.clip(1-(1-b)**2,0,1)); h=a*b*(1+.10*np.cos(np.clip(V_,-.3,1)*math.pi))
    if kind=='i': h=h*(1-.035*np.cos(U*math.pi*2.6)*np.clip(vv*1.6-.3,0,1))
    if kind=='m': h=h*(1-.16*np.exp(-(U/.13)**2)*np.clip(vv*1.4,0,1))
    H[box]=np.maximum(H[box],h.astype(np.float32)*min(w,l)*.42)
def build(low):
    P_,d=arch(low); T=np.zeros((HH2,WW2),np.float32); mid=d[-1]/2
    for sgn in (-1,1):
        s=mid; 
        for i,(k,w,l) in enumerate(SET):
            s0=s+sgn*w/2; s+=sgn*w*1.0
            if s0<26 or s0>d[-1]-26: break
            p,t=at(P_,d,s0); n=np.array([293.,409.])-p; n0=np.array([-t[1],t[0]]); n0=n0 if n0@n>0 else -n0; q=l+(0 if i<4 else 0); gap=(-8-(-96)) ; tooth(T,k,p,t,n0,w*.97,min(q,gap+6 if abs(n0[1])>.9 else q),i)
    # the jaw rail: distance to the path
    m=np.full((CH,CW),255,np.uint8); cv2.polylines(m,[np.int32(np.round((P_+[OX,OY])*16))],False,0,1,cv2.LINE_8,4); D=cv2.distanceTransform(m,cv2.DIST_L2,5); D=cv2.resize(D,(WW2,HH2),interpolation=cv2.INTER_LINEAR); sg=np.where(np.hypot(PX-293,(PY-409)*.72)>0,1,1)
    out=((PX<P_[0,0])|(PX>P_[-1,0])|((PY<P_[:,1].min()) if not low else (PY>P_[:,1].max())))
    R=np.sqrt(np.clip(1-((D-6)/27.)**2,0,1))*17
    return T,R,D,P_,d
def chrome(H,seed=0):
    g=cv2.GaussianBlur(H,(0,0),2.2); gx=cv2.Sobel(g,cv2.CV_32F,1,0,ksize=3)/8*S_; gy=cv2.Sobel(g,cv2.CV_32F,0,1,ksize=3)/8*S_; z=1/np.sqrt(1+(gx*1.25)**2+(gy*1.25)**2); nx,ny=-gx*1.25*z,-gy*1.25*z
    r=ny*.82+nx*.34; sky=np.clip((-r)*1.35+.42,0,1)**1.3; hor=np.exp(-((r-.12)/.10)**2); low=np.clip(r-.25,0,1)*.75; s=sky*.95-hor*.38+low*.75+.10*z; spec=np.clip((-.45*nx-.62*ny+.64*z),0,1)**26; return np.clip(s,0,1).astype(np.float32),np.clip(spec*1.2,0,1).astype(np.float32)
def maw():
    A=np.zeros((HH2,WW2),np.float32); B_=A.copy(); Ln=A.copy(); O=A.copy()
    for low in (0,1):
        T,R,D,P_,d=build(low); ra=np.clip(R/2.2,0,1); ts,tp=chrome(T); rs,rp=chrome(R)
        # segments and screws on the rail
        seg=np.zeros_like(A)
        for s in np.arange(d[-1]/2%62,d[-1],62):
            p,t=at(P_,d,s); n=np.array([-t[1],t[0]]); a=(p-n*38+[OX,OY])*S_; b=(p+n*38+[OX,OY])*S_; cv2.line(seg,tuple(int(v) for v in a),tuple(int(v) for v in b),1.,5,cv2.LINE_AA); c=at(P_,d,min(s+31,d[-1]))[0]; c=(c+[OX,OY])*S_; cv2.circle(seg,(int(c[0]),int(c[1])),15,1.,3,cv2.LINE_AA); cv2.line(seg,(int(c[0])-9,int(c[1])-6),(int(c[0])+9,int(c[1])+6),.8,3,cv2.LINE_AA)
        seg*=ra; ta=np.clip(T/1.6,0,1); rb=np.clip(rs*.52+.03,0,1)*(1-.8*seg)
        b=np.where(T>0,ts*(.62+.38*np.clip(T/14,0,1)),0); sh=cv2.GaussianBlur(ra,(0,0),11); b=b*(1-.62*np.clip(sh*1.0,0,1)*(1-0)); al=np.maximum(ta,ra); bod=b*(1-ra)+rb*ra
        e=np.clip(ta-cv2.erode(ta,np.ones((5,5))),0,1)*(1-ra); e2=np.clip(ra-cv2.erode(ra,np.ones((5,5))),0,1)
        A=np.maximum(A,al); B_=np.maximum(B_,bod*al); Ln=np.maximum.reduce([Ln,(tp*(1-ra)*ta),(rp*.7*ra),e*.75,seg*.35]); O=np.maximum(O,np.maximum(np.clip(al-cv2.erode(al,np.ones((7,7))),0,1),e2*.8))
    f=lambda i:cv2.resize(i,(CW,CH),interpolation=cv2.INTER_AREA).astype(np.float32); return f(B_),f(Ln),f(O),f(A)
MW=maw(); LEM=V(.10,.90,1.)
SJ=cv2.imread('sjaw_src.png').astype(np.float32)/255
def piston():
    "the red pistons at the left of Smasher's jaw, cut out"
    c=SJ[255:560,270:520]; return c
def jawm(o):
    return holo(o,MW,FI,V(.40,.86,.95),V(.45,1.,1.),LEM*.75,hi=V(.92,1.,1.),cuts=((-64,7,-11),(150,6,9),(700,6,-9),(884,8,12)),seed=4)
m=open('g14.py').read(); m=m[m.index("def mixm("):m.index("if __name__")].replace("def mixm(n,dead=1,","def mixj(n,jw=1,sy=0,sh=0,dead=0,").replace("    if ber: c,a=spine","    if sh: g,a=shield(g); AL=np.maximum(AL,a)\n    if jw: g,a=jawm(g); AL=np.maximum(AL,a)\n    if ber: c,a=spine").replace("    if k: g=layer","    if sh: g=hit(g)\n    if sy: c,a=dock(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)\n    if k: g=layer").replace("    if adr_ and not","    if sy: g=trail(g,cc)\n    if adr_ and not"); exec(m)
if __name__=='__main__':
    import sys
    g05b.tone('red'); a=np.hstack([mixj(79),mixj(4,mant=1,ws=['guts','night'],sw=1)]); cv2.imwrite('v.jpg',(a.clip(0,1)*255).astype(np.uint8),[1,94])
