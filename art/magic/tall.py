import cv2,numpy as np
W,H=960,1706
def ramp(n,a,b): # 0 before a, 1 after b, smooth
    x=np.clip((np.arange(n)-a)/(b-a),0,1).astype(np.float32);return x*x*(3-2*x)
def mixx(a,b,m): return a*(1-m)+b*m
for n in('swamp','split','table','coast'):
    s=cv2.imread(n+'.png').astype(np.float32);h,w=s.shape[:2]
    if n=='coast':
        c=s[:,w-int(h*W/H):];t=cv2.resize(c,(W,H),interpolation=cv2.INTER_CUBIC)
        m=cv2.resize(s[:470,:640],(int(640*1.15),int(470*1.15)),interpolation=cv2.INTER_CUBIC);mh,mw=m.shape[:2]
        a=(1-ramp(mw,mw*.5,mw*.98))[None,:,None]*(1-ramp(mh,mh*.55,mh*.98))[:,None,None]
        t[:mh,:mw]=mixx(t[:mh,:mw],m,a)
        g=cv2.resize(s[h-330:,:620],(int(620*1.1),int(330*1.1)),interpolation=cv2.INTER_CUBIC);gh,gw=g.shape[:2]
        a=(1-ramp(gw,gw*.45,gw*.98))[None,:,None]*ramp(gh,0,gh*.55)[:,None,None]
        t[H-gh:,:gw]=mixx(t[H-gh:,:gw],g,a)
    else:
        L,R=s[:,:W],s[:,w-W:];m=ramp(W,W*.40,W*.60)[None,:,None];sq=mixx(L,R,m)
        cx=(w-W)//2;C=s[:,cx:cx+W];cc=cv2.resize(C[120:h-120],(W,H),interpolation=cv2.INTER_CUBIC) if n!='table' else np.concatenate([C[60:h-40],C[60:h-40][::-1]])[:H]
        if cc.shape[0]<H: cc=cv2.copyMakeBorder(cc,0,H-cc.shape[0],0,0,cv2.BORDER_REFLECT)
        t=cc.copy();k={'swamp':(330,372),'split':(330,460),'table':(400,500)}[n]
        # corners fade into the calm centre, each at its own height
        def put(y0,part,a):
            t[y0:y0+part.shape[0]]=mixx(t[y0:y0+part.shape[0]],part,a)
        top=sq[:k[1]];put(0,top,(1-ramp(len(top),k[0]-130,k[1]))[:,None,None])
        hb={'swamp':620,'split':470,'table':560}[n];bot=sq[h-hb:]
        put(H-hb,bot,ramp(hb,0,150)[:,None,None])
    cv2.imwrite(n+'P.png',np.clip(t,0,255).astype(np.uint8))
    for q,x in(('W',s),('P',t)):cv2.imwrite(f'{n}{q}.webp',np.clip(x,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84])
v=[cv2.resize(cv2.imread(n+'P.png'),(500,889)) for n in('swamp','split','table','coast')]
cv2.imwrite('see.png',np.hstack(v))
