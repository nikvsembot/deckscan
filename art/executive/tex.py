import numpy as np,cv2,sys
from lay import *
R=np.random.default_rng(7)
def fbm(h,w,s,o=5):
    a=np.zeros((h,w),np.float32);k=1.;t=0
    for i in range(o):
        n=R.random((max(2,int(h/s)+2),max(2,int(w/s)+2)),dtype=np.float32);a+=k*cv2.resize(n,(w,h),interpolation=cv2.INTER_CUBIC);t+=k;k*=.55;s=max(1.5,s/2)
    return a/t
for k,L in S.items():
    q=L['px']/L['w'];W=L['px'];H=round(L['h']*q);P=lambda x,y:(int((x+L['w']/2)*q),int((L['h']/2-y)*q))
    # glass: colour
    c=np.zeros((H,W,3),np.float32)+np.array([.0085,.0095,.0115],np.float32)
    c*=(0.75+.5*fbm(H,W,500,3))[...,None]
    g=np.zeros((H,W),np.uint8)
    for i in range(-40,41):
        x=i*2.15;cv2.line(g,P(x,60),P(x,-60),255 if i%4==0 else 120,1,cv2.LINE_AA)
        y=i*2.15+.6;cv2.line(g,P(-60,y),P(60,y),255 if i%4==0 else 120,1,cv2.LINE_AA)
    g=g.astype(np.float32)/255*np.clip(fbm(H,W,160)*2.6-.75,0.12,1)
    c+=g[...,None]*np.array([.26,.022,.016],np.float32)*1.05
    # scratches
    s=np.zeros((H,W),np.uint8)
    for i in range(420):
        x,y=R.random()*W,R.random()*H;a=R.normal(.5,.6);l=R.exponential(60)+8;cv2.line(s,(int(x),int(y)),(int(x+l*np.cos(a)),int(y+l*np.sin(a))),int(R.integers(20,110)),1,cv2.LINE_AA)
    s=s.astype(np.float32)/255;c+=s[...,None]*.05
    # coffee ring
    cr=np.zeros((H,W),np.float32);yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    cx,cy=P(*((-13.2,16.4) if k=='L' else (12.4,18.2)));d=np.hypot(xx-cx,yy-cy)/q;an=np.arctan2(yy-cy,xx-cx)
    cr=np.exp(-((d-2.9)/.10)**2)*(.55+.45*np.sin(an*1.3+1))+.25*np.exp(-((d-2.7)/.22)**2);cr*=np.clip(fbm(H,W,40)*2.2-.5,0,1)
    c+=cr[...,None]*np.array([.16,.075,.028],np.float32)
    cv2.imwrite(f'tex/{k}-c.png',(np.clip(c,0,1)[...,::-1]**(1/2.2)*255).astype(np.uint8))
    # glass: roughness = smears, prints, dust
    r=.17+.16*(fbm(H,W,420)-.5)*2
    st=cv2.resize(fbm(H//2,W//2,9,3),(W,H));M=cv2.getRotationMatrix2D((W/2,H/2),28,1.3);sm=cv2.blur(cv2.warpAffine(st,M,(W,H),borderMode=cv2.BORDER_REFLECT),(61,1));r+=np.clip(sm-.5,0,1)*.22*np.clip(fbm(H,W,500)*3-1.2,0,1)
    f=np.zeros((H,W),np.float32)
    def fp(x,y,a,z):
        px,py=P(x,y);n=int(1.5*q*z);u,v=np.meshgrid(np.arange(-n,n),np.arange(-n,n));u=u.astype(np.float32)/q/z;v=v.astype(np.float32)/q/z
        U=u*np.cos(a)+v*np.sin(a);V=-u*np.sin(a)+v*np.cos(a);rr=np.sqrt(U*U+(V-.12)**2*.7);w=np.clip(1-(U/.62)**2-(V/.85)**2,0,1)**.5*(.55+.45*np.sin(rr*62+2.4*np.sin(U*3)))
        y0,x0=py-n,px-n
        if y0<0 or x0<0 or y0+2*n>H or x0+2*n>W:return
        f[y0:y0+2*n,x0:x0+2*n]=np.maximum(f[y0:y0+2*n,x0:x0+2*n],w*R.uniform(.4,1))
    spots=[(L['end'][0]-6.5,L['end'][1]+7.6),(L['bank'][0]-4,L['bank'][1]-6.6),(L['units'][0][0]-5,L['units'][0][1]+5.6),(L['proj'][0]+10.5,L['proj'][1]-5)]
    for x,y in spots:
        a=R.uniform(-.6,.6)
        for i in range(4):fp(x+i*1.75*np.cos(a)+R.normal(0,.2),y+[0,.8,.9,.2][i]+R.normal(0,.1),a+R.normal(0,.15),R.uniform(.9,1.1))
    r+=f*.30+s*.25
    du=(R.random((H,W))>.9988).astype(np.float32);r+=cv2.GaussianBlur(du,(3,3),0)*1.2+cr*.4
    cv2.imwrite(f'tex/{k}-r.png',(np.clip(r,.06,.9)*255).astype(np.uint8))
# black marble, tileable enough
H=W=3072;b=fbm(H,W,420,6);wx=fbm(H,W,90,4);wy=fbm(H,W,90,4);gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32));v=np.zeros((H,W),np.float32)
for s,a in((560,1.),(300,.5),(800,.8)):
    n=cv2.remap(fbm(H,W,s,2),gx+(wx-.5)*150,gy+(wy-.5)*150,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT);e=np.abs(n-.5);v+=a*np.exp(-(e/.0026)**2)*np.clip(fbm(H,W,300)*3.4-1.55,0,1)*(.35+wx)
m=.016+.02*b+.10*np.clip(b-.55,0,1);c=m[...,None]*np.array([1,.97,.93])+np.clip(v,0,1)[...,None]*np.array([.42,.36,.28])*.62
cv2.imwrite('tex/stone.png',(np.clip(c,0,1)[...,::-1]**(1/2.2)*255).astype(np.uint8))
# hand on the scanner
H,W=1100,900;h=np.zeros((H,W),np.uint8)
def cap(p,q_,r0,r1):
    for t in np.linspace(0,1,90):cv2.circle(h,(int(p[0]+(q_[0]-p[0])*t),int(p[1]+(q_[1]-p[1])*t)),int(r0+(r1-r0)*t),255,-1,cv2.LINE_AA)
for p,e,a,b_ in(((330,610),(255,300),52,41),((425,580),(400,215),54,42),((525,590),(550,245),52,40),((610,640),(690,365),46,34),((330,800),(135,600),66,44)):cap(p,e,a,b_)
cap((400,690),(560,700),130,125);cap((390,800),(540,810),125,120);cap((420,880),(530,880),105,105)
e=cv2.erode(h,np.ones((21,21)));n=fbm(H,W,150,4);dt=cv2.distanceTransform(h,cv2.DIST_L2,5)
o=cv2.GaussianBlur(e.astype(np.float32)/255,(0,0),9)*np.clip(n*2.7-.7,.12,1)*(.62+.38*np.sin((dt+n*50)/2.6))
for y in(505,415,560):o*=1-.75*np.exp(-((np.arange(H)[:,None]-y-20*np.sin(np.arange(W)/90.)[None])/9.)**2)*(np.arange(H)[:,None]<600)
cv2.imwrite('tex/hand.png',(np.clip(o,0,1)*255).astype(np.uint8))
