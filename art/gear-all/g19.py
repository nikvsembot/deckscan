from place import *
F0=pieces.F('7623c001'); X0,Y0=560,270; v=lambda L:[((x/2.4+X0),(y/2.4+Y0)) for x,y in L]
OUT=v([(133,955),(150,905),(146,835),(212,760),(250,700),(308,580),(385,335),(392,262),(440,240),(470,246),(521,92),(579,110),(532,272),(563,290),(574,240),(664,266),(650,236),(644,207),(742,36),(776,140),(782,278),(722,345),(708,400),(706,486),(690,528),(664,520),(640,496),(604,488),(560,500),(530,545),(515,612),(452,700),(396,830),(346,880),(284,1044)])
def build():
    z=3; x0,y0,x1,y1=600,275,900,720; c=F0[y0:y1,x0:x1]; m=poly(F0.shape,OUT)[y0:y1,x0:x1]; hol=poly(F0.shape,v([(556,530),(602,520),(632,548),(612,600),(600,640),(575,560)]))[y0:y1,x0:x1]; m=m*(1-hol); up=lambda t:cv2.resize(t,None,fx=z,fy=z,interpolation=cv2.INTER_CUBIC).clip(0,1); c=cv2.bilateralFilter(up(c),9,.05,4); a=ss(.35,.8,G(up(m),2.)); P_=np.dstack([c,a])
    # yellow warning stripes become the pink part
    yl=ss(.18,.42,np.minimum(c[...,2],c[...,1])-c[...,0]); box=G(poly(P_.shape,[((x-x0)*z,(y-y0)*z) for x,y in v([(570,232),(672,262),(640,452),(590,450),(520,492),(498,480),(560,330)])]),2.); r=yl*box; l=c.max(2); P_[...,:3]=c*(1-r[...,None])+np.stack([l*.25,l*.12,np.clip(l*1.1+.25,0,1)],2)*r[...,None]
    # clean slanted stripes, read off the card: along (0.52,-1), dark bars between
    yy_,xx_=np.mgrid[0:P_.shape[0],0:P_.shape[1]].astype(np.float32); bx=G(poly(P_.shape,[((x-x0)*z,(y-y0)*z) for x,y in v([(572,240),(664,268),(632,446),(596,450),(560,484),(516,488),(503,470),(548,404),(560,330)])]),1.2); u=(xx_*.80+yy_*.60)/z*2.4; st=ss(.30,.42,np.abs(((u/54.)%1.)-.5)); on=bx*(1-st); off=bx*st; r=on; P_[...,:3]=P_[...,:3]*(1-bx[...,None])+np.stack([on*.22+off*.04,on*.10+off*.04,on*.95+off*.05],2)
    # the rest of the painting is warm brown: only the stripes may count as red
    g=c@V(.25,.45,.30); keep=r[...,None]; P_[...,:3]=P_[...,:3]*keep+np.stack([g*1.05,g,g*.92],2)*(1-keep); return P_,(x0,y0,z)
P9,(x0,y0,z9)=build(); NI=prep(P9,lift=.40,red=(.05,.25),big=.85,fine=1.1,wide=40)[0]
at9=lambda x,y:((x/2.4+X0-x0)*z9,(y/2.4+Y0-y0)*z9)
A9,B9=at9(225,940),at9(550,100)      # rear of the slide, muzzle
def pistol(o,s):
    "s 0 = right top corner, 1 = left top corner"
    a,b=(395,300),(590,-168); 
    if s: a,b=(586-a[0],a[1]),(586-b[0],b[1])
    M=np.float32(simil(A9,B9,X(*a),X(*b),bool(s))); k=np.hypot(M[0,0],M[1,0]); q=cv2.warpAffine(cv2.GaussianBlur(NI,(0,0),max(.3,.4/k)),M,(CW,CH),flags=cv2.INTER_LINEAR).clip(0,1); h=holo(np.zeros_like(o),q,seed=9,glitch=.45,dim=0,line=.72,k=1.42); a_=G(q[...,3],1.)[...,None]; return np.clip(scr(o*(1-.8*a_),h),0,1)
long_=lambda Q_:(lambda o,s:rot(o,Q_,293,395,1130,-125 if s else -55,bool(s)))
WP={'guts':long_(GU),'zhuo':long_(ZH),'night':pistol}
def blades_low(o):
    p,a,b,hg=Q['mantis']
    for s in (0,1):
        f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); o=hol(o,p,simil(hg,b,X(*f((-80,802))),X(*f((-60,86))),bool(s)),seed=5+s)
    return o
def back(n,ws,mantis=False,sw=False):
    o=table()
    if mantis: o=blades_low(o) if ws else blades(o,0)
    if sw: o=sword(o,(293,900),(293,-235))
    for i in range(len(ws)-1,-1,-1): o=WP[ws[i]](o,i)
    return np.clip(over(o,card(n)),0,1)
if __name__=='__main__':
    big=back(79,['night'],True)[:-190]; S=[back(4,['night']),back(55,['guts','night']),back(72,['zhuo','night']),back(46,['night','guts'],sw=True)]; sm=np.hstack([cv2.resize(a[:-190],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) for a in S]); b=cv2.resize(big,None,fx=1.15,fy=1.15,interpolation=cv2.INTER_CUBIC).clip(0,1); W=sm.shape[1]; b=cv2.copyMakeBorder(b,0,0,(W-b.shape[1])//2,W-b.shape[1]-(W-b.shape[1])//2,cv2.BORDER_REPLICATE); r=np.vstack([b,sm]); cv2.imwrite('kit/19 Dying Night.jpg',(r*255).astype(np.uint8),[1,93]); cv2.imwrite('v.jpg',(big[20:620,350:]*255).astype(np.uint8)); print(r.shape)
