from g17r import *
def prep(k_=1.):
    c=PC[...,:3]; a=PC[...,3]; l=c@V(.30,.42,.28); L=np.clip(l/.62,0,1); r=G(ss(.02,.12,c[...,2]-np.maximum(c[...,0],c[...,1])),1.5)
    # even out the paint so that shape, not colour, makes the light; pink stays marked as red
    T=np.clip(.34*L**1.5+(L-G(L,30))*.75+(L-G(L,5))*1.0+.02,0,1); T=np.clip(T+.17*r,0,1); q=np.zeros_like(PC); q[...,0]=T*(1-.55*r); q[...,1]=T*(1-.60*r); q[...,2]=np.clip(T*(1-.10*r)+.24*r,0,1); q[...,3]=a; return q
QH=prep()
def hgun(o,x,y,w,seed=6,k=1.42,gl=.45,see=1.,dim=.75,line=.72):
    z=w/1280.; M=np.float32([[z,0,OX+x-52*z],[0,z,OY+y-58*z]]); q=cv2.warpAffine(cv2.GaussianBlur(QH,(0,0),.40/z),M,(CW,CH),flags=cv2.INTER_LINEAR).clip(0,1)
    h=holo(np.zeros_like(o),q,seed=seed,glitch=gl,dim=0,line=line,k=k); a=G(q[...,3],1.)[...,None]; return np.clip(scr(o*(1-dim*a),h*(see+(1-see)*(1-a))),0,1)
def one2(n,*g,**kw): o=unit(n,*g) if g else over(table(),card(n)); return hgun(o,-27,836,640,**kw)
if __name__=='__main__':
    big=one2(79,'mantis')[150:-190]; A=[one2(4),one2(55),one2(72),one2(46)]
    sm=np.hstack([cv2.resize(a[150:-190],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) for a in A]); b=cv2.resize(big,None,fx=1.3,fy=1.3,interpolation=cv2.INTER_CUBIC).clip(0,1); W=sm.shape[1]; f=lambda t:cv2.copyMakeBorder(t,0,0,(W-t.shape[1])//2,W-t.shape[1]-(W-t.shape[1])//2,cv2.BORDER_REPLICATE)
    r=np.vstack([f(b),sm]); cv2.imwrite('kit/17 Guts.jpg',(r*255).astype(np.uint8),[1,93]); cv2.imwrite('v.jpg',(big[-330:]*255).astype(np.uint8),[1,95]); print(r.shape)
