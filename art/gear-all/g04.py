"Zetatech Faceplate: the plate from the card sits behind the whole card, which is the face wearing it"
import g03b
from g03b import *
P0_=cv2.imread('plate.jpg').astype(np.float32)/255; PH,PW=P0_.shape[:2]; CXP=517.
# outline of the plate, left half (y -> x), the right half is its mirror image
_e=np.array([(150,176),(200,169),(240,157),(300,147),(400,141),(460,148),(520,176),(620,192),(700,200),(780,204),(860,214),(930,240),(990,285),(1035,338),(1072,385),(1098,430),(1115,475),(1120,517)],float)
def edge(y): return np.interp(y,_e[:,0],_e[:,1])
def plate_tex():
    y,x=np.mgrid[0:PH,0:PW].astype(np.float32); left=np.where(x>CXP,2*CXP-x,x); d=left-edge(y).astype(np.float32)      # distance from the edge
    # fingers cover the sides from 440 down to 930: repeat the clean upper part of the rim there
    A,B=215.,440.; t=np.abs((y-B)%(2*(B-A))-(B-A)); ys=np.where((y>B)&(y<985),A+(B-A)-np.abs(((y-B)%(2*(B-A)))-(B-A)),y); ys=np.where((y>B)&(y<985),B-((B-A)-np.abs(((y-B)%(2*(B-A)))-(B-A))),y).astype(np.float32); xs=edge(ys).astype(np.float32)+d; side=ss(150,95,d)*((y>B)&(y<985)); 
    clean=cv2.remap(P0_,xs,ys,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); nat=np.where((x>CXP)[...,None],P0_,P0_); c=nat*(1-side[...,None])+clean*side[...,None]
    mir=c[:, np.clip((2*CXP-np.arange(PW)).astype(int),0,PW-1)]; wr=((x>CXP)*ss(165,110,d)*ss(188,215,y))[...,None]; c=c*(1-wr)+mir*wr
    top=[(168,205),(178,186),(215,170),(330,155),(517,146)]; pol=[(edge(v),v) for v in range(205,1121,8)]; L=top[::-1]+pol+[(517,1121)]; R=[(2*CXP-a,b) for a,b in L]; a=G(np.maximum(poly((PH,PW),L),poly((PH,PW),R)),1.2); a=ss(.40,.60,G(a,13))
    con=np.maximum(G(poly((PH,PW),[(260,86),(300,76),(306,98),(319,104),(318,162),(268,166),(262,110)]),1.),G(poly((PH,PW),[(706,52),(752,54),(755,74),(748,146),(692,142),(695,80),(706,74)]),1.)); return c.clip(0,1),a,con,d
PC_,PA_,CON,PD=plate_tex()
def face(o,sx=1.03,sy=1.06,cy=414,src=(517,628),op=1.):
    M=np.float32([[sx,0,OX+293-src[0]*sx],[0,sy,OY+cy-src[1]*sy]]); w=lambda t:cv2.warpAffine(t,M,(CW,CH),flags=cv2.INTER_CUBIC).clip(0,1); a,k=w(PA_),w(CON)*0; c=w(PC_)
    l=c.min(2); body=np.clip(c*V(1.,1.,.95)*.95+a[...,None]*V(.16,.02,.13),0,1); wh=np.clip((c[...,1]-G(c[...,1],7))*3.2,0,1)+ss(.55,.95,l)*.55; sc=(.80+.20*((YY%4)<2))[...,None]
    im=scr(body,(wh[...,None]*V(1.,.80,1.)).clip(0,1))*sc; A_=(a*op)[...,None]; o=o*(1-.86*A_)+0; o=scr(o,(im*A_).clip(0,1))
    e=np.clip(a-cv2.erode(a,np.ones((4,4))),0,1); o=scr(o,(e*.95*op)[...,None]*V(1.,.88,.50)+(G(e,7)*1.5*op)[...,None]*V(1.,.45,.75))
    g=c.max(2); gd=np.clip(.22+np.clip(g*1.25,0,1)*.95,0,1); o=o*(1-.9*k[...,None]); o=scr(o,(gd*k)[...,None]*V(.30,.74,1.)*sc); ek=np.clip(k-cv2.erode(k,np.ones((3,3))),0,1); o=scr(o,ek[...,None]*V(.55,.9,1.)*.8+(G(k,8)*.28)[...,None]*V(.15,.55,1.)); return o,np.maximum(a,k)*.8
# ---- B: only the circuits of the plate, growing out of the card's edge
def strip():
    "circuits from both sides of the plate, u = away from the card, v = along the edge"
    g=P0_.min(2); hp=np.clip((g-G(g,9))*3.0,0,1)*.9+np.clip((g-G(g,2.5))*3.0,0,.6); hp=np.clip(hp,0,1); k=4
    def cut(x0,x1,y0,y1): 
        xs=np.linspace(x0,x1,int(abs(x1-x0)*2)); ys=np.linspace(y0,y1,int(abs(y1-y0)*2)); mx,my=np.meshgrid(xs.astype(np.float32),ys.astype(np.float32)); return cv2.remap(hp,mx,my,cv2.INTER_CUBIC).clip(0,1)
    a=cut(352,190,205,440); b=cut(682,844,425,205); c=cut(352,190,300,440); T=[a,b,a[::-1],b[::-1]]; return np.vstack(T)
ST=strip()
def perim():
    "nearest place on the card's edge as a running length, and the distance outside it"
    R=30.; W_,H_=586.,818.; x=(XX-OX).astype(np.float32); y=(YY-OY).astype(np.float32); px,py=np.clip(x,R,W_-R),np.clip(y,R,H_-R); dx,dy=x-px,y-py; hw,hh=W_-2*R,H_-2*R; rr=R+36; q=np.pi/2*rr; an=np.arctan2(dy,dx)
    s=np.zeros_like(x); top=(dy<0)&(dx==0); rt=(dx>0)&(dy==0); bt=(dy>0)&(dx==0); lf=(dx<0)&(dy==0); s[top]=px[top]-R; s[rt]=hw+q+py[rt]-R; s[bt]=hw+q+hh+q+(W_-R-px[bt]); s[lf]=2*hw+hh+3*q+(H_-R-py[lf])
    tr=(dx>0)&(dy<0); br=(dx>0)&(dy>0); bl=(dx<0)&(dy>0); tl=(dx<0)&(dy<0); s[tr]=hw+(an[tr]+np.pi/2)*rr; s[br]=hw+q+hh+an[br]*rr; s[bl]=2*hw+hh+2*q+(an[bl]-np.pi/2)*rr; s[tl]=2*hw+2*hh+3*q+(an[tl]+np.pi)*rr; return s,np.hypot(dx,dy)-R,2*hw+2*hh+4*q
PS,PDI,PL=perim()
def circ(o,w=78.,z=.50):
    h_,w_=ST.shape; n=round(PL/(h_*z)); v=(PS/PL*n*h_)%h_; v2=((PS/PL*n*h_)%h_); u=(PDI+8)/(w+8)*(w_-1); m=((PDI>-2)&(PDI<w)); l=cv2.remap(G(ST,.55/z*.6),u.astype(np.float32),v.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)*m
    # uneven reach, as if the lines were still growing
    ph=PS/PL*2*np.pi; rch=w*(.74+.16*np.sin(ph*9+1)+.10*np.sin(ph*23)); f=1-ss(.72,1.,PDI/rch); l=np.clip(l*1.35,0,1)*f; sc=(.82+.18*((YY%4)<2)); mg=V(1.,.36,.95); near=np.exp(-np.maximum(PDI,0)/22.)*(PDI>-3)
    o=o*(1-.45*(near*.8+f*m*.4))[...,None]; o=scr(o,(near*.30+f*m*.10)[...,None]*V(.80,.12,.72)); o=scr(o,(l*sc)[...,None]*(mg*.55+.45)); o=scr(o,(G(l,3.)*.95)[...,None]*mg+(G(l,14)*.75)[...,None]*V(1.,.22,.85)); return o,np.clip(near+l,0,1)*(PDI<w)
def mix(n,ws=(),mant=0,sw=0,kiro=0,fc=0):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy()
    if kiro: o,al=big(o); AL=np.maximum(AL,al*.8)
    if fc: o,al=(face if fc=='A' else circ)(o); AL=np.maximum(AL,al*.8)
    def on(o,t,al=None): f=np.clip(G(np.clip(np.abs(t-e).max(2)*3,0,1),1.5),0,1)[...,None]; return o*(1-f)+t*f
    if mant: o=on(o,blades(e,0))
    if sw: t,al=satori(e); o=on(o,t); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): t,al=FN[ws[i]](e,i); o=on(o,t); AL=np.maximum(AL,al)
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    import g19c
    lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,40,0,0,cv2.BORDER_REPLICATE)
    A=mix(79,fc='A'); B=mix(79,mant=1,fc='A'); cv2.imwrite('v2.jpg',(np.hstack([t[200:1330,100:980] for t in(A,mix(4,['guts','night'],1,1,0,'A'))])*255).astype(np.uint8),[1,92])
    g19c.sheet2([lab(A),lab(B)],[lab(mix(55,fc='A',kiro=1)),lab(mix(72,['guts'],0,0,0,'A')),lab(mix(4,['zhuo','night'],1,1,0,'A')),lab(mix(99,['over','guts'],1,1,1,'A'))],'kit/04 Faceplate.jpg')
