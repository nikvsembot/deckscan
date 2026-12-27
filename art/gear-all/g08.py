"The Relic: the card is docked in the real chip, which overwrites it: glitch slices tear out of the card's edges"
import g07
from g07 import *
_a=np.clip(pieces.F('af2d5904'),0,1).astype(np.float32); R0=cv2.resize(_a[int(_a.shape[0]*.28):,int(_a.shape[1]*.36):int(_a.shape[1]*.66)],None,fx=1.4,fy=1.4,interpolation=cv2.INTER_CUBIC).clip(0,1)
def chip():
    im=R0.copy(); w=(im.min(2)>.72); y,x=np.mgrid[0:im.shape[0],0:im.shape[1]]; w=(w&(y>855)&(y<985)).astype(np.uint8); w=cv2.dilate(w,np.ones((9,9))); im=cv2.inpaint((im*255).astype(np.uint8),w,9,cv2.INPAINT_TELEA).astype(np.float32)/255
    P=[(276,52),(386,102),(384,128),(372,175),(374,195),(362,262),(356,335),(362,352),(346,433),(334,424),(318,560),(299,700),(290,780),(286,800),(272,862),(268,890),(254,985),(130,955),(120,905),(124,860),(134,820),(133,760),(144,690),(146,662),(162,655),(176,556),(192,424),(212,392),(232,300),(246,190),(244,132),(262,62)]
    al=G(poly(im.shape[:2],P),1.1); p,q=np.array([322.,75.]),np.array([190.,975.]); L=np.hypot(*(q-p)); ang=math.atan2(q[1]-p[1],q[0]-p[0]); c,s=math.cos(-ang),math.sin(-ang); k=1.5; W,H=int(L*k+60),int(190*k); Rm=k*np.array([[c,-s],[s,c]]); M=np.column_stack([Rm,np.array([30.,H/2])-Rm@p]).astype(np.float32)
    f=lambda i:cv2.warpAffine(i,M,(W,H),flags=cv2.INTER_CUBIC).clip(0,1); return f(im),f(al)      # lies flat: cap left, connector right
CI,CA=chip()
def tidy():
    global CI
    W=CI.shape[1]; k=W/1424.; a,b=int(1228*k),int(1322*k); src=CI[:,2*a-b:a][:,::-1]; m=np.zeros(CI.shape[:2],np.float32); m[:,a:b]=1; m=G(m,3); t=CI.copy(); t[:,a:b]=src[:, :b-a]; CI=CI*(1-m[...,None])+t*m[...,None]; x=np.mgrid[0:CI.shape[0],0:W][1]; e=ss(b-8,b+4,x.astype(np.float32))[...,None]; l=(CI@V(.3,.4,.3))[...,None]; CI=(CI*(1-e)+l*V(1.05,.95,.80)*e).clip(0,1).astype(np.float32)
tidy()
def ctex():
    l=CI@V(.3,.4,.3); sh=np.clip((l-G(l,2.2))*4,0,1); r=np.clip(CI[...,2]-.5*(CI[...,0]+CI[...,1]),0,1); c=CI*V(.9,.85,1.15)+r[...,None]*V(.02,.02,.35); c=scr(c.clip(0,1),sh[...,None]*V(.75,.80,1.)); c=scr(c,ss(.75,1.,l)[...,None]*V(.4,.7,.9)); return c.astype(np.float32)
CTX=ctex()
def place(o,a,b,flip=False,dim=.94):
    "a = middle of the cap end, b = middle of the connector end, card units"
    H,W=CA.shape; M=np.array(simil((30.,H/2),(W-30.,H/2),X(*a),X(*b),flip)).astype(np.float32); f=lambda i:cv2.warpAffine(i,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); c,al=f(CTX),f(CA); A=al[...,None]; o=o*(1-dim*A); o=scr(o,(c*(.86+.14*((YY%4)<2))[...,None]*A).clip(0,1)); e=np.clip(al-cv2.erode(al,np.ones((3,3))),0,1); o=scr(o,(e[...,None]*V(.75,.80,1.)).clip(0,1)); o=scr(o,(G(al,16)*.45*(1-al))[...,None]*V(.05,.06,1.)); return o,al
def glitch(o,cc,seed=11):
    "the chip overwrites the card from below: torn slices of its own edges, dense near the chip, thinning out upwards"
    f=over(np.zeros((CH,CW,3),np.float32),cc); g=np.clip(.22+(f@V(.3,.4,.3))*1.2,0,1); rs=np.random.RandomState(seed); al=np.zeros((CH,CW),np.float32); y=OY+812
    while y>OY+10:
        q=1-(OY+812-y)/800.; h=int(rs.choice([5,8,13,20,32],p=[.2,.25,.25,.2,.10])); 
        for s in(-1,1):
            if rs.rand()>.28+.68*q: continue
            d=int((rs.uniform(16,60)+rs.uniform(0,150)*q**1.6)); hot=rs.rand()<.45; col=V(.22,.18,1.) if (s<0)^(rs.rand()<.25) else V(1.,.84,.55); w=np.zeros(CW,np.float32); xs=np.arange(CW)
            if s<0: w[max(0,OX-d):OX]=1; dist=(OX-xs)/d
            else: w[OX+586:OX+586+d]=1; dist=(xs-OX-586)/d
            w*=np.clip(1.25-np.clip(dist,0,1)*.7,0,1); y0=y-h; a=np.roll(g[y0:y],s*d,1)
            t=np.clip(a*1.5+(.35 if hot else 0),0,1)*w; o[y0:y]*=(1-.9*np.minimum(w,1))[None,:,None]; o[y0:y]=scr(o[y0:y],t[...,None]*col); o[y0:y0+1]=scr(o[y0:y0+1],w[None,:,None]*col*.7); al[y0:y]=np.maximum(al[y0:y],w*.8)
            for _ in range(rs.randint(1,4)):       # loose pixels flying off
                bx=OX+(-d-int(rs.uniform(6,60)) if s<0 else 586+d+int(rs.uniform(2,55))); bw=int(rs.choice([5,8,14,22])); bh=min(h,int(rs.choice([4,6,9]))); yy=y0+int(rs.uniform(0,max(1,h-bh))); bx=max(0,bx); o[yy:yy+bh,bx:bx+bw]=scr(o[yy:yy+bh,bx:bx+bw],col*float(rs.uniform(.5,1)))
        y-=h+int(rs.choice([0,2,7,16],p=[.45,.25,.2,.1])*(1.6-q))
    glow=G(al,12)*(1-np.clip(al,0,1)); return scr(o,(glow*.35)[...,None]*V(.35,.12,.9)),al
def edge_red(f,k=1.):
    "the card's frame burns red from the chip upwards"
    ax,ay=np.abs(XX-OX-293)-263,np.abs(YY-OY-409)-379; q=np.hypot(np.maximum(ax,0),np.maximum(ay,0))+np.minimum(np.maximum(ax,ay),0)-30; up=np.clip((YY-OY)/818.,0,1); return scr(f,(np.exp(-(q/9.)**2)*(q<0)*up**2.2*k)[...,None]*V(.12,.12,1.))
def mixr(n,wire_=0,mant=0,**k):
    "order from back: glitch, other gear, chip, wire, blades, card"
    e=table(); cc=card(n); t=mix(n,mant=0,**k) if k else None; g,a1=glitch(table(),cc)
    if k:       # gear without the card on top: rebuild on the glitch by its difference to the bare table
        base=over(table(),cc); d=np.clip(np.abs(t-base).max(2)*4,0,1); s=cv2.morphologyEx(ss(.2,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((7,7))); gap=np.clip(G(cv2.dilate(s,np.ones((9,9))),2.5),0,1)[...,None]; s=G(s,.8)[...,None]; g=g*(1-.85*gap); g=g*(1-s)+t*s
    def on(o,x,al): gp=np.clip(G(cv2.dilate(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),3.),0,1)[...,None]; q=np.clip(al*1.3,0,1)[...,None]; return o*(1-.92*gp)*(1-q)+x*q+scr(np.zeros_like(o),np.clip(x-e,0,1))*(1-q)*1.
    c,a2=place(e.copy(),(-62,846),(652,846)); g=on(g,c,a2)
    if wire_: g,al=wire(g)
    if mant: b=blades(e.copy(),0); d=np.clip(np.abs(b-e).max(2)*3,0,1); g=on(g,b,cv2.morphologyEx(ss(.25,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((5,5))))
    return np.clip(edge_red(lit(over(g,cc),a2)),0,1)
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,40,0,0,cv2.BORDER_REPLICATE)
    A=mixr(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; bl[OY+720:]&=False; print('blades changed',int((D[bl]>.1).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixr(79)),lab(mixr(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixr(55,mant=1)),lab(mixr(72,wire_=1)),lab(mixr(46,ws=['zhuo'],kiro=1)),lab(mixr(99,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],'kit/08 The Relic.jpg')
