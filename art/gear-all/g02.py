"Sandevistan: the real steel spine from its card (red lights) is docked on the card's left edge; the whole Unit leaves torn hologram after-images behind it, ice blue to green as in the anime"
import g15
from g15 import *
SY=cv2.imread('sandy_src.jpg').astype(np.float32)/255
LFT=[(480,243),(462,246),(453,300),(434,299),(425,318),(428,346),(438,368),(452,384),(442,398),(456,410),(440,438),(404,468),(395,504),(404,532),(424,534),(434,548),(428,562),(396,590),(391,626),(408,648),(430,650),(438,664),(420,688),(390,714),(383,750),(398,782),(434,780),(456,778),(464,806),(480,806)]
def spine_():
    A=SY[236:812,370:480]; r=np.hstack([A,A[:,::-1]]); m=np.zeros(r.shape[:2],np.float32); L=[(x-370,y-236) for x,y in LFT]; R_=[(219-x,y) for x,y in L[::-1]]; cv2.fillPoly(m,[np.int32(L+R_)],1.,cv2.LINE_AA); s=2.; r=cv2.resize(r,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC).clip(0,1); m=G(cv2.resize(m,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC).clip(0,1),1.2)
    r=cv2.bilateralFilter(r,9,.05,6); l=(r@V(.4,.4,.2)).astype(np.float32); q=G(l,34); t=np.clip(l*1.25-.10+(l-q)*1.2,0,1); ln=np.clip((G(l,1.2)-G(l,5))*8-.10,0,1); ot=np.clip(m-cv2.erode(m,np.ones((9,9))),0,1); red=np.clip((r[...,2]-np.maximum(r[...,0],r[...,1]))*4.-.35,0,1); red=np.maximum(G(red.astype(np.float32),1.5),0)
    return t.astype(np.float32),(ln*m).astype(np.float32),ot.astype(np.float32),m.astype(np.float32),(red*m).astype(np.float32)
SP1,SP2,SP3,SPA,SPR=spine_()
import sys as _s
CA=_s.modules['card'].CA   # the card's own outline (a later script reuses the name)
ICE=V(1.,.80,.42)
def dock(o,cx=-26,cy=409,s=.70,rot=0.):
    "the implant; its middle with the red lights stays visible outside the card"
    h,w=SPA.shape; M=np.float32([[s*1.02,0,X(cx,0)[0]-w*s*1.02/2],[0,s,X(0,cy)[1]-h*s/2]]); o,a=holo(o,(SP1,SP2,SP3,SPA),M,V(1.,.66,.20),V(1.,.95,.72),V(.95,.55,.12),hi=V(1.,.92,.70),red=SPR,seed=9,cuts=((150,6,-9),(560,7,10)))
    R=cv2.warpAffine(SPR,M,(CW,CH),flags=cv2.INTER_AREA); return scr(scr(o,(R*.9)[...,None]*V(.25,.30,1.)),(G(R,9)*1.5)[...,None]*V(.05,.10,1.)),a
def trail(o,c,N=6,step=35,sp=1):
    "after-images of the whole card, farthest first"
    cols=[(1.,.93,.62),(1.,.76,.26),(1.,.60,.16),(.86,.72,.10),(.55,.88,.14),(.24,.95,.22)]; l=(c@V(.25,.5,.25)).astype(np.float32); l=np.clip(l*1.25+(l-G(l,9))*1.3,0,1); ed=np.clip(CA-cv2.erode(CA,np.ones((6,6))),0,1); r=np.random.RandomState(3); sc=np.where((YY%5)<2.5,.55,1.).astype(np.float32)
    for k in range(N,0,-1):
        d=step*k*(1+.02*k); q=V(*cols[k-1]); sh=np.zeros(CH,np.float32)
        for _ in range(3): y=int(r.randint(OY,OY+800)); sh[y:y+r.randint(4,16)]=r.choice([-1,1])*r.randint(8,22)
        f=lambda i,dx=0.: cv2.remap(i,(XX-d-sh[:,None]-dx).astype(np.float32),YY.astype(np.float32),cv2.INTER_LINEAR)
        a=f(CA)*ss(0,34,CW-XX); L=f(l); e=f(ed)*ss(0,34,CW-XX); f_=1-.10*(k-1); b=(L**.85*1.25+.12)*sc*f_
        o=o*(1-a[...,None]*(.94-.05*k)); o=scr(o,(a*b)[...,None]*q); o=scr(o,(e*f_)[...,None]*(q*.75+.25)); o=scr(o,(f(ed,-4)*.35*f_*ss(0,34,CW-XX))[...,None]*V(1.,.1,.5)); o=scr(o,(G(e,7)*1.0*f_)[...,None]*q)
    # speed streaks in the card's own light, running out to the right
    n=np.clip(cv2.resize(r.rand(120,1).astype(np.float32),(1,818),interpolation=cv2.INTER_CUBIC)[:,0]*1.6-.7,0,1); S=np.zeros((CH,CW),np.float32); u=(XX[0]-OX-586)/250.; S[OY:OY+818]=n[:,None]*((1-np.clip(u,0,1))*(u>0))[None]; return scr(o,G(S,.8)[...,None]*V(1.,.92,.70)*.55)
m=open('g14.py').read(); m=m[m.index("def mixm("):m.index("if __name__")].replace("def mixm(n,dead=1,","def mixy(n,sy=1,sh=0,dead=0,").replace("    if ber: c,a=spine","    if sh: g,a=shield(g); AL=np.maximum(AL,a)\n    if ber: c,a=spine").replace("    if k: g=layer","    if sh: g=hit(g)\n    if sy: c,a=dock(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)\n    if k: g=layer").replace("    if adr_ and not","    if sy: g=trail(g,cc)\n    if adr_ and not"); exec(m)
if __name__=='__main__':
    import g19c,sys
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE); F='kit/02 Sandevistan.jpg'
    if len(sys.argv)>1: a=np.hstack([mixy(79),mixy(4,mant=1,ws=['guts','night'],sw=1)]); cv2.imwrite('v.jpg',(a.clip(0,1)*255).astype(np.uint8),[1,94]); sys.exit()
    A=mixy(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixy(79)),lab(mixy(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixy(55,mant=1,adr_=1,rad=1)),lab(mixy(72,rel=1,net=1,ber=1)),lab(mixy(46,ws=['zhuo'],kiro=1,fc=1,sh=1)),lab(mixy(99,sh=1,rad=1,adr_=1,dead=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],F); with_card(F,'sandycard.png')
