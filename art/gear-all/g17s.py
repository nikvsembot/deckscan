from kit import *; import g17
def gun(o,x,y,w,scan=.13):
    k=w/925.; svg=g17.svg(f'<g transform="translate({OX+x-40*k:.2f} {OY+y-104*k:.2f}) scale({k:.5f})">{g17.guts()}</g>',CW*2,CH*2,f'0 0 {CW} {CH}'); q=cv2.imdecode(np.frombuffer(cairosvg.svg2png(bytestring=svg.encode()),np.uint8),cv2.IMREAD_UNCHANGED).astype(np.float32)/255; q=cv2.resize(q,(CW,CH),interpolation=cv2.INTER_AREA); a=q[...,3]; c=np.clip(q[...,:3]*1.06,0,1)*(1-scan*((YY%4)<2))[...,None]; hal=(G(c*a[...,None],7)*.55+G(c*a[...,None],24)*.95)*(1-a)[...,None]; o=scr(o,hal*1.25); e=np.clip(cv2.dilate(a,np.ones((3,3)))-a,0,1); o=scr(o,(e*.55)[...,None]*V(1.,.95,.55)); o=o*(1-a[...,None])+c*a[...,None]; hi=ss(.72,1.,c.min(2))*a; return scr(o,(G(hi,4)*.6)[...,None]*V(1.,1.,.85))
def one1(n,*g):
    o=unit(n,*g) if g else over(table(),card(n)); return np.clip(gun(o,-22,838,630),0,1)
if __name__=='__main__':
    W2=1086; big=one1(4)[150:-215]; A=[one1(79,'mantis'),one1(55),one1(72),one1(46,'adren')]
    sm=np.hstack([cv2.resize(a[150:-215],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) for a in A]); b=cv2.resize(big,None,fx=1.25,fy=1.25,interpolation=cv2.INTER_CUBIC); W=max(b.shape[1],sm.shape[1]); f=lambda t:cv2.copyMakeBorder(t,0,0,(W-t.shape[1])//2,W-t.shape[1]-(W-t.shape[1])//2,cv2.BORDER_REPLICATE)
    z=cairosvg.svg2png(bytestring=g17.svg(g17.guts(),1900,470,'10 85 980 250').encode()); z=cv2.imdecode(np.frombuffer(z,np.uint8),cv2.IMREAD_UNCHANGED).astype(np.float32)/255; h=520; g=np.zeros((h,W,3),np.float32)+V(.06,.045,.04); y,x=25,(W-1900)//2; g[y:y+470,x:x+1900]=g[y:y+470,x:x+1900]*(1-z[...,3:])+z[...,:3]*z[...,3:]; hl=G(g,22)*.45; g=scr(g,hl)
    im=np.vstack([g,f(b),f(sm)]); cv2.imwrite('kit/17 Guts.jpg',(im.clip(0,1)*255).astype(np.uint8),[1,92]); print(im.shape)
