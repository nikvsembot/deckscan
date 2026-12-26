import sys; sys.path.insert(0,'/home/claude/ml'); sys.path.insert(0,'.')
from cards import *; from rig import R; from cut import mask
from cutgear import G,ss
M=dict(np.load('masks.npz')); BAD=[3,5,8,11,14,15,16,17,19,20,24,27,28,29,30,32,33,37,38,45,47,50,51,54,62,64,69,71,78,79,81,83,87,93,98,100,101,104,105]
out=[]
for n in BAD:
    i=IDS[n]; r=R[n]; f=r[0]; h=max(f[2],14); sg=-1 if f[3]==2 else 1; P=[(f[0],f[1])]+[p for he in r[2] for p in he]+[(f[0],f[1]+sg*3.6*h if h<60 else 280)]; xs=[p[0] for p in P]; ys=[p[1] for p in P]; pad=max(1.3*h,22)
    x0,x1=int(max(16,min(xs)-pad)),int(min(277,max(xs)+pad)); y0,y1=int(max(24,min(ys)-pad)),int(min(296,max(ys)+pad)); a=cv2.resize(C[i][y0:y1,x0:x1],None,fx=3,fy=3,interpolation=cv2.INTER_CUBIC); m1=mask(a); m2=mask(a,True)
    # a simple body made from the marked points: head, chest, both arms
    b=np.zeros((409,293),np.float32); t=(int(f[0]),int(f[1]+sg*1.5*h)); cv2.ellipse(b,(int(f[0]),int(f[1])),(int(h*.52),int(h*.72)),0,0,360,1,-1); ch=(int(f[0]),int(min(296,f[1]+sg*2.9*h))); cv2.line(b,t,ch,1,int(max(6,h*1.35)))
    for ha,el in r[2]:
        cv2.line(b,(int(t[0]),int(t[1]-sg*.2*h)),tuple(int(v) for v in el),1,int(max(4,h*.5))); cv2.line(b,tuple(int(v) for v in el),tuple(int(v) for v in ha),1,int(max(4,h*.42)))
    bb=b[y0:y1,x0:x1]; best=None
    for m in (m1,m2,np.maximum(m1,m2)):
        q=cv2.resize(m,(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)/255.; cov=(q*bb).sum()/max(1,bb.sum()); sp=(q*(1-cv2.dilate(bb,np.ones((9,9))))).sum()/max(1,bb.sum()); v=cov-.35*sp
        if best is None or v>best[0]: best=(v,q,cov)
    q=best[1]
    if best[2]<.80:   # the model misses the figure: let the picture's own edges finish the marked body
        im=C[i][y0:y1,x0:x1]; g=np.full(bb.shape,cv2.GC_PR_BGD,np.uint8); g[cv2.dilate(bb,np.ones((7,7)))>.5]=cv2.GC_PR_FGD; g[(cv2.erode(bb,np.ones((5,5)))>.5)]=cv2.GC_FGD; g[cv2.dilate(bb,np.ones((25,25)))<.5]=cv2.GC_BGD; g[(q>.8)&(cv2.dilate(bb,np.ones((15,15)))>.5)]=cv2.GC_PR_FGD
        cv2.grabCut(im,g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK); q=((g==1)|(g==3)).astype(np.uint8); q=cv2.morphologyEx(q,cv2.MORPH_OPEN,np.ones((3,3)))
        k,l,st,_=cv2.connectedComponentsWithStats(q); z=np.zeros_like(q); [z.__setitem__(l==c,1) for c in range(1,k) if st[c,4]>.12*st[1:,4].max()]; q=cv2.GaussianBlur(z.astype(np.float32),(0,0),1.)
    F=np.zeros((409,293),np.float32); F[y0:y1,x0:x1]=q; M[i]=(cv2.resize(F,(586,818),interpolation=cv2.INTER_CUBIC).clip(0,1)*255).astype(np.uint8); out.append((n,round(best[2],2)))
np.savez_compressed('masks.npz',**M); print(out)
O=np.zeros((4*298,10*186,3),np.uint8)
for j,n in enumerate(BAD):
    c=C[IDS[n]][:298].astype(np.float32); m=cv2.resize(M[IDS[n]],(293,409))[:298,:,None]/255.; c=c*(.25+.75*m)+np.array([80,0,80])*(1-m)*.6; O[(j//10)*298:(j//10)*298+189,(j%10)*186:(j%10+1)*186]=cv2.resize(c.clip(0,255).astype(np.uint8),(186,189)); 
O=np.vstack([O[k*298:k*298+189] for k in range(4)]); cv2.imwrite('m.png',O)
