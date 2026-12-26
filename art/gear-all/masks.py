import sys; sys.path.insert(0,'/home/claude/ml'); sys.path.insert(0,'.')
from cards import *; from rig import R; from cut import mask
M={}
for n,i in enumerate(IDS):
    a=C[i][24:296,16:277]; b=cv2.resize(a,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC); m1,m2=mask(b),mask(b,True); f=R[n][0]; best=None
    pts=[(f[0],f[1])]+[h[1] for h in R[n][2]]+[(int(f[0]),int(f[1]+f[2]*1.1))]
    sc=[]
    for m in (m1,m2,np.maximum(m1,m2)):
        v=np.mean([m[min(543,max(0,int((y-24)*2))),min(521,max(0,int((x-16)*2)))] for x,y in pts])/255; ar=(m>128).mean(); sc.append(v-abs(ar-.33)*.6)
    m=(m1,m2,np.maximum(m1,m2))[int(np.argmax(sc))]; r=(m>110).astype(np.uint8); k,l,st,_=cv2.connectedComponentsWithStats(r); keep=np.zeros_like(m)
    for q in range(1,k):
        if st[q,4]>.10*st[1:,4].max(): keep[l==q]=m[l==q]
    full=np.zeros((818,586),np.uint8); full[48:48+544,32:32+522]=keep; M[i]=full
np.savez_compressed('masks.npz',**M)
W=11; O=np.zeros((10*150,W*146),np.uint8)
for n,i in enumerate(IDS): O[(n//W)*150:(n//W)*150+149,(n%W)*146:(n%W)*146+145]=cv2.resize(M[i][:596],(145,149),interpolation=cv2.INTER_AREA)
cv2.imwrite('v.png',O)
