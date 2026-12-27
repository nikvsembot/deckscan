"Deadman Transmitter, second version: the game's Biomonitor chip plugs into the bottom left edge and the Unit's heartbeat runs around the whole card as a green line of light"
import g14
from g14 import *
BI=cv2.imread('bio_src.png').astype(np.float32)/255; BI=cv2.resize(BI,None,fx=1.5,fy=1.5,interpolation=cv2.INTER_CUBIC).clip(0,1)
def bcut():
    d=np.abs(BI-.902).max(2); f=(G(d.astype(np.float32),.8)>.12).astype(np.uint8); f=cv2.morphologyEx(f,cv2.MORPH_CLOSE,np.ones((7,7))); n,l,s,_=cv2.connectedComponentsWithStats(f); f=(l==1+s[1:,4].argmax()).astype(np.uint8); c,_=cv2.findContours(f,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); g=np.zeros_like(f); cv2.drawContours(g,c,-1,1,-1); return cv2.erode(G(np.maximum(f,g*0).astype(np.float32),1.2),np.ones((3,3))),f
BA,BF=bcut(); _cy,_cx=np.mgrid[0:1200,0:1200].astype(np.float32)/1.5; _k=((_cx>540)&(_cy>200)); BA=np.where(_k,0,BA).astype(np.float32); BF=np.where(_k,0,BF).astype(np.uint8); BY,BX=np.mgrid[0:1200,0:1200].astype(np.float32); BY/=1.5; BX/=1.5
WIN=poly((1200,1200),[(p[0]*1.5,p[1]*1.5) for p in [(228,372),(418,402),(362,572),(172,532)]]).astype(np.float32)
def bparts():
    s=cv2.bilateralFilter(cv2.bilateralFilter(BI,13,.10,8),9,.06,6); l=(s@V(.25,.45,.30)).astype(np.float32); m=G(l,40); t=np.clip(l*1.0+(l-m)*.8+.10,0,1); t=np.clip(t+WIN*(.30+(l-m)*1.5),0,1); ln=np.clip((G(l,2.)-G(l,6))*8-.16,0,1); g=cv2.morphologyEx(G(l,1.2),cv2.MORPH_GRADIENT,np.ones((3,3))); ln=np.maximum(ln,np.clip(g*5-.75,0,1)*.45); ot=np.clip(BF-cv2.erode(BF,np.ones((7,7))),0,1).astype(np.float32); r=np.clip((s[...,2]-np.maximum(s[...,1],s[...,0]))*3-.55,0,1)*(1-WIN)*.75; return t.astype(np.float32),(ln*BA).astype(np.float32),G(ot,.8),(G(r.astype(np.float32),1.5)*BA).astype(np.float32)
BB,BL_,BO,BR=bparts(); EM=V(.38,1.,.16)
def chip(o,at=(-100,892),s=.60,rot=0.):
    t=math.radians(rot); k=s/1.5; R=k*np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]]); q=np.array(X(*at),float); M=np.column_stack([R,q-R@np.array([290*1.5,480*1.5])]); o,a=holo(o,(BB,BL_,BO,BA),M,V(.40,.88,.12),V(.80,1.,.72),EM,cuts=((934,7,11),),red=BR,seed=5); w=cv2.warpAffine(WIN,np.float32(M),(CW,CH)); return scr(o,(G(w,10)*.38)[...,None]*EM),a
def beat(u):
    "one heartbeat, u from -1 to 1, 1 = height of the spike"
    b=lambda c,w:np.exp(-((u-c)/w)**2); return .13*b(-.55,.12)-.20*np.clip(1-abs(u+.13)/.06,0,1)+1.*np.clip(1-abs(u)/.075,0,1)-.42*np.clip(1-abs(u-.14)/.075,0,1)+.24*b(.55,.15)
def path(d=30.,amp=1.):
    "around the card, clockwise from the bottom left: bottom, right, top, left; beats = (side, centre, half width, height)"
    W,H=586,818; r=34.; pts=[]
    segs=[('b',(-d+r,W+d-r)),('c',(W+d-r,H+d-r,90,0)),('r',(H+d-r,-d+r)),('c',(W+d-r,-d+r,0,-90)),('t',(W+d-r,-d+r)),('c',(-d+r,-d+r,-90,-180)),('l',(-d+r,H+d-r)),('c',(-d+r,H+d-r,180,90))]
    B={'b':((250,120,150),(470,105,118)),'r':((566,90,92),(300,95,120)),'t':((330,120,165),(95,100,105)),'l':((330,95,105),)}
    for k,v in segs:
        if k=='c':
            cx,cy,a0,a1=v; pts+= [(cx+r*math.cos(math.radians(a)),cy+r*math.sin(math.radians(a))) for a in np.linspace(a0,a1,14)]; continue
        for z in np.arange(v[0],v[1],1.5 if v[1]>v[0] else -1.5):
            h=sum(beat((z-c)/w*(1 if k in 'bl' else -1))*A for c,w,A in B[k])*amp; pts.append({'b':(z,H+d+h),'r':(W+d+h,z),'t':(z,-d-h),'l':(-d-h,z)}[k])
    return np.array([X(*p) for p in pts],float)
def stroke(p,w,fade=True):
    m=np.zeros((CH,CW),np.float32); n=len(p); q=np.round(p*8).astype(np.int32)
    for i in range(0,n-1,6): v=(.42+.58*(i/n)) if fade else 1.; cv2.polylines(m,[q[i:i+8]],False,float(v),w,cv2.LINE_AA,3)
    return m
def pulse(o):
    p=path(); a=stroke(p,7); core=stroke(p,3); side=ss(2,30,XX)*ss(2,30,CW-XX)*ss(2,30,YY); f=lambda m,dx=0:np.roll(m,dx,1)*side
    for i,(d,am) in enumerate(((50.,1.08),(72.,1.14))): e=stroke(path(d,am),3); o=scr(o,(f(e)*(.30-.13*i))[...,None]*EM)
    o=o*(1-.85*f(G(cv2.dilate(a,np.ones((9,9))),3))[...,None]); o=scr(o,(f(G(a,28))*1.3).clip(0,1)[...,None]*EM*.8); o=scr(o,(f(G(a,9))*.9)[...,None]*EM); o=scr(o,f(np.clip(a-core,0,1),-4)[...,None]*V(1.,.8,.1)*.6); o=scr(o,(f(a)*(.85+.15*((YY%4)<2)))[...,None]*V(.45,1.,.22)); o=scr(o,(f(core)*.95)[...,None]*V(.92,1.,.88)); z=p[-1]; return o,f(np.clip(a*1.4,0,1))
def heal(o): o,b=pulse(o); o,a=chip(o); return o,np.maximum(a,b*.8)
m=open('g14.py').read(); m=m[m.index("def mixm("):m.index("if __name__")]; exec(m)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE); F='kit/14 Deadman Transmitter.jpg'
    A=mixm(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixm(79)),lab(mixm(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixm(55,mant=1,adr_=1,rad=1)),lab(mixm(72,rel=1,net=1,ber=1)),lab(mixm(46,ws=['zhuo'],kiro=1,fc=1,wire_=1)),lab(mixm(99,rad=1,adr_=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],F); with_card(F,'deadcard.png')
