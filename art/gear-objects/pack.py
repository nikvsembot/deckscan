# layers for each object: back (behind the card), front, its shadow, and hot light
import cv2,numpy as np
from PIL import Image
W,H=1000,1200
def load(n): return cv2.resize(cv2.imread(n+'.png',-1),(W,H),interpolation=cv2.INTER_AREA)
def save(n,a,q=84): Image.fromarray(cv2.cvtColor(a,cv2.COLOR_BGRA2RGBA)).save(f'/home/claude/gfx/{n}.webp',quality=q)
y,x=np.mgrid[0:H,0:W].astype(np.float32); X=x/500-.5; Y=y/500-.5
def shadow(n,a,dx=10,dy=16,bl=11,k=.8):
    m=cv2.GaussianBlur(cv2.warpAffine(a[...,3],np.float32([[1,0,dx],[0,1,dy]]),(W,H)),(0,0),bl); o=np.zeros_like(a); o[...,3]=(m*k).astype(np.uint8); save(n+'-s',cv2.resize(o,(W//2,H//2)),60)
for n in ['dsword','dgun','dhand','dshield','dspine','dchip']:
    a=load(n); 
    if n=='dgun': a[...,:3]=np.clip(a[...,:3].astype(np.float32)*1.15,0,255)
    if n=='dsword':
        save('dsword-b',a); f=a.copy(); m=np.zeros((H,W),np.float32)
        d=(X-.285)*.905+(Y-.347)*.425; d2=(X-.285)*.905+(Y-.677)*.425; fx=.24+.165+.30*X+.24*X*X+.02; top=Y<fx; keep=np.where(top,d,d2); m=np.clip(keep*180+.5,0,1)
        f[...,3]=(f[...,3]*m).astype(np.uint8)
        # hot cutting edge + heat where it leaves the slit
        al=a[...,3].astype(np.float32)/255; sh=cv2.warpAffine(al,np.float32([[1,0,6],[0,1,-10]]),(W,H)); e=np.clip(al-sh,0,1)*m; t=np.clip((X-.2)/1.1,0,1); g=cv2.GaussianBlur(e,(0,0),1.2)*1.3+cv2.GaussianBlur(e,(0,0),9)*.9; root=al*m*np.exp(-np.maximum(keep,0)*11); I=np.clip(g*(.35+.9*t)+root*.75,0,1.4)
        G=np.zeros((H,W,4),np.uint8); G[...,2]=255; G[...,1]=np.clip(70+I**2*120,0,255); G[...,0]=np.clip(20+I**3*70,0,255); G[...,3]=np.clip(I*230,0,255); save('dsword-h',G); a=f
    save(n+'-f',a); shadow(n,a)
