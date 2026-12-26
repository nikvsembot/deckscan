"the recipe he liked for Guts, for any real game picture"
from kit import *
import glob
def newest(fn):
    f=max([p for p in glob.glob(pieces.T+'*') if p.endswith(('.jpg','.png'))],key=os.path.getmtime); im=cv2.imread(f); cv2.imwrite(fn,im); return im
def piece_light(im,thr=(.05,.16)):
    "cut a dark item out of a plain light background"
    f=im.astype(np.float32)/255; bg=np.median(np.concatenate([f[:6].reshape(-1,3),f[-6:].reshape(-1,3)]),0); d=np.abs(f-bg).max(2); m=ss(*thr,d); k,lab,st,_=cv2.connectedComponentsWithStats((m>.4).astype(np.uint8)); keep=np.isin(lab,[i for i in range(1,k) if st[i,4]>200]); hol=((m<.5)&(~keep)).astype(np.uint8); k,lab,st,_=cv2.connectedComponentsWithStats(hol,connectivity=4); a=keep.astype(np.float32)
    for i in range(1,k):
        x,y,w,h,ar=st[i]
        if ar<350: a[lab==i]=1
    a=ss(.4,.8,G(a,1.6)); c=cv2.bilateralFilter(f,7,.05,3); return np.dstack([c,a])
def prep(p,gain=1.,gam=1.,red=(.02,.12),base=.02,big=.75,fine=1.,lift=.17,wide=30):
    c,a=p[...,:3],p[...,3]; l=c@V(.30,.42,.28); in_=a>.7; hi=np.percentile(l[in_],97); L=np.clip(l/hi,0,1)**gam*gain; fill=np.where(in_,L,np.median(L[in_])).astype(np.float32); r=G(ss(*red,c[...,2]-np.maximum(c[...,0],c[...,1]))*a,1.5); T=np.clip(.34*L**1.5+(fill-G(fill,wide))*big+(fill-G(fill,5))*fine+base,0,1); T=np.clip(T+lift*r,0,1); q=np.zeros_like(p); q[...,0]=T*(1-.55*r); q[...,1]=T*(1-.60*r); q[...,2]=np.clip(T*(1-.10*r)+.24*r,0,1); q[...,3]=a; y,x=np.where(a>.5); return q,(x.min(),x.max(),y.min(),y.max())
def put(o,Q_,x,y,w,seed=6,k=1.42,gl=.45,dim=.75,line=.72,flip=False):
    q,(x0,x1,y0,y1)=Q_; z=w/(x1-x0); q=cv2.GaussianBlur(q,(0,0),max(.3,.40/z)); M=np.float32([[z,0,OX+x-x0*z],[0,z,OY+y-y0*z]]); 
    if flip: M=np.float32([[-z,0,OX+x+x1*z],[0,z,OY+y-y0*z]])
    q=cv2.warpAffine(q,M,(CW,CH),flags=cv2.INTER_LINEAR).clip(0,1); h=holo(np.zeros_like(o),q,seed=seed,glitch=gl,dim=0,line=line,k=k); a=G(q[...,3],1.)[...,None]; return np.clip(scr(o*(1-dim*a),h),0,1)
def sheet(f,fn,also=('mantis',)):
    "f(o) puts the gear on; big card shows it together with others"
    mk=lambda n,*g:f(unit(n,*g) if g else over(table(),card(n)))
    big=mk(79,*also)[150:-190]; A=[mk(n) for n in(4,55,72,46)]; sm=np.hstack([cv2.resize(a[150:-190],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) for a in A]); b=cv2.resize(big,None,fx=1.3,fy=1.3,interpolation=cv2.INTER_CUBIC).clip(0,1); W=sm.shape[1]; b=cv2.copyMakeBorder(b,0,0,(W-b.shape[1])//2,W-b.shape[1]-(W-b.shape[1])//2,cv2.BORDER_REPLICATE); r=np.vstack([b,sm]); cv2.imwrite(fn,(r*255).astype(np.uint8),[1,93]); cv2.imwrite('v.jpg',(big[-330:]*255).astype(np.uint8),[1,95]); print(r.shape)
