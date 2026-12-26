from inart import *
art=cv2.imread('royce-art.jpg'); h,w=art.shape[:2]; M=lambda x,y:((x-65)/928*1236,(y-501)/928*1236-176.6)
la=Layer(w,h)
# his drawing, point by point. Left arm:
b0,b1,b2,tip=M(250,908),M(218,800),M(312,862),M(280,1106)
# slot in the bracer it folds out of
def mount(p,q,wd,wm):
    p,q=np.array(p),np.array(q); d=(q-p)/np.linalg.norm(q-p); L=np.linspace(p-d*30,p+d*34,60); body(la,L,lambda t:-wd*(1-(2*t-1)**4*.5),lambda t:wd*(1-(2*t-1)**4*.5),lambda u,t:.09+.36*g(u,.15,.12)+.12*g(u,.85,.1),lambda u,t:wm+.4*u,420,(1,3)); body(la,L[10:52],lambda t:-wd*.42,lambda t:wd*.42,lambda u,t:.01,lambda u,t:0,80,(1,2)); [pin(la,*(p+d*o),3.4,wm) for o in (-24,28)]
mount(b0,b1,24,.05); strut(la,b0,b1,15,13,1,.05,True); 
Lb=bez([b2,M(338,945),M(330,1035),tip]); blade(la,Lb,1,lambda t:.08+.35*t,29)
strut(la,b1,b2,13,17,-1,.12); pin(la,*b0,13,.05); pin(la,*b1,16,.05); pin(la,*b2,18,.15)
# right arm:
c0,c1,c2,tp=M(738,1126),M(811,1020),M(742,918),M(546,1150)
mount(c0,c1,25,.65); strut(la,c0,c1,16,14,-1,.55,True)
Rb=bez([c2,M(668,930),M(585,1020),tp]); blade(la,Rb,-1,lambda t:.28+.5*t,36)
strut(la,c1,c2,14,19,-1,.38); pin(la,*c0,14,.6); pin(la,*c1,18,.5); pin(la,*c2,21,.35)
# a little hot light on the cutting edges
gl=np.zeros((h,w,3),np.float32)
for L,s,W in ((Lb,1,29),(Rb,-1,36)):
    q,N,_=frame(L); m=len(q)
    for i in range(4,m-1): t=i/m; wf=W*(.62+.46*math.sin(math.pi*min(1,t*1.25+.10)))*(1-max(0,(t-.35)/.65)**2.3); p=q[i]+N[i]*s*wf*.96; p2=q[i+1]+N[i+1]*s*wf*.96; cv2.line(gl,tuple(int(v*8) for v in p),tuple(int(v*8) for v in p2),(.10,.16,.62*(.35+.65*math.sin(math.pi*min(1,t+.1)))),2,cv2.LINE_AA,3)
out=finish(art,la,gl); 
# the red haze of the picture lies over the lower right arm
yy,xx=np.mgrid[0:h,0:w].astype(np.float32); hz=(np.exp(-(((xx-930)/190)**2+((yy-690)/110)**2))*.42)[...,None]; a=cv2.resize(la.arr()[...,3].astype(np.float32)/255,(w,h),interpolation=cv2.INTER_AREA)[...,None]
o=out.astype(np.float32); out=(o*(1-hz*a)+np.array([38,18,120],np.float32)*hz*a).astype(np.uint8)
cv2.imwrite('royce-in.png',out)
full=cv2.resize(cv2.imread('royce.jpg'),(1236,1731),interpolation=cv2.INTER_CUBIC); y0=177; k=out[14:960]; full[y0+14:y0+960]=k; cv2.imwrite('royce-full.png',full)
sm=cv2.resize(full,(195,273),interpolation=cv2.INTER_AREA); bg=np.full((1731,1236+420,3),(11,11,10),np.uint8); bg[:,:1236]=full; bg[1300:1573,1340:1535]=sm; cv2.imwrite('v.png',cv2.resize(bg,None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
