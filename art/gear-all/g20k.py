import g18k
from g18k import *
OI=cv2.imread('over_src.png'); OF=pieces.F('2e2f1ae6'); K2=3
def body():
    P=piece_light(OI); P[...,3]=np.maximum(P[...,3],G(poly(P.shape,[(12,110),(180,112),(330,114),(535,112),(556,122),(556,134),(12,134)]),.8)); P=cv2.copyMakeBorder(P,40,40,0,120,cv2.BORDER_CONSTANT); P=cv2.resize(P,None,fx=K2,fy=K2,interpolation=cv2.INTER_CUBIC).clip(0,1); return P
def rifle():
    P=body(); h,w=P.shape[:2]; yy_,xx_=np.mgrid[0:h,0:w].astype(np.float32); X_,Y_=xx_/K2,yy_/K2-40; l=P[...,:3].max(2); a=P[...,3].copy(); cy=132.
    sc=(X_>138)&(X_<332)&(Y_<111); sa,sl=np.where(sc,a,0),np.where(sc,l,0); a[(Y_<111)&(X_<470)]=0; dx=int(SCX*K2); sa,sl=np.roll(sa,dx,1),np.roll(sl,dx,1); l=np.where(sa>.02,np.clip(sl*1.35+.06,0,1),l); a=np.maximum(a,sa); cut=(X_>557); a[cut&(sa<.02)]=0; l=np.clip(l*1.15+.02,0,1)
    def tube(x0,x1,r,lum):
        nonlocal l,a
        v=(Y_-cy)/r; m=np.clip((1.-np.abs(v))*r*K2/1.4+.5,0,1)*np.clip((x1-X_)*K2,0,1)*np.clip((X_-x0)*K2,0,1); l=l*(1-m)+lum(v)*m; a=np.maximum(a,m)
    rnd=lambda b,s=1.:(lambda v:np.clip(b+.80*s*np.exp(-((v+.42)/.20)**2)+.25*np.exp(-((v-.78)/.14)**2),0,1))
    tube(548,590,13,rnd(.14))
    # Panam's silencer: skin with its scratched letters straightened out of the card art
    L0,L1,R_=582,668,27; qs=np.float32([(556,474),(676,556),(650,630),(502,562)]); W_,H_=int((L1-L0)*K2),int(2*R_*K2); M=cv2.getPerspectiveTransform(qs,np.float32([(0,H_*.04),(W_*.80,H_*.04),(W_*.80,H_*.96),(0,H_*.96)])); sk=cv2.warpPerspective(OF,M,(W_,H_),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT_101).clip(0,1); g=sk[...,0]*.55+sk[...,1]*.45; det=np.clip((g-G(g,14))*3.2,-.35,.75); full=np.zeros((h,w),np.float32); y0=int((cy+40-R_)*K2); x0=int(L0*K2); full[y0:y0+H_,x0:x0+W_]=det[:h-y0,:w-x0]
    hexa=(np.sin(X_*2.1+Y_*0)*np.sin(Y_*2.1+(np.floor(X_/3.)%2)*1.5))*.05
    tube(L0,L1,R_,lambda v:np.clip(rnd(.13,.85)(v)+full+hexa,0,1))
    for x0_,x1_,r_ in((L0-9,L0+3,21),(L0+8,L0+12,26.5),(L1-16,L1-12,26.5),(L1-5,L1+4,22)): tube(x0_,x1_,r_,lambda v:np.clip(.45+.6*np.exp(-((v+.42)/.25)**2),0,1))
    p=np.dstack([np.repeat(l[...,None],3,2),a]); return gunpiece(p,False)
SCX=238
OG=rifle(); og=lambda x,y:(x*K2,(y+40)*K2)
HA=[(376,376),(382,386),(381,404),(371,417),(364,432),(376,438),(376,447),(362,456),(345,463),(330,454),(318,452),(290,462),(262,466),(240,462),(238,440),(244,424),(262,420),(297,420),(320,421),(336,406),(350,389)]
def ohand():
    t=lambda L:[((x-210)*5,(y-325)*5) for x,y in L]; c=cv2.resize(OF[325:485,210:395],None,fx=5,fy=5,interpolation=cv2.INTER_CUBIC).clip(0,1); c=cv2.bilateralFilter(G(c,2.),15,.08,7); a=ss(.35,.8,G(poly(c.shape,t(HA)),2.5)); l=c@V(.2,.4,.4); l=np.clip(l/np.percentile(l[a>.7],96),0,1); return prep(np.dstack([np.repeat((l**1.15)[...,None],3,2),a]),big=1.,fine=1.2,wide=55)[0]
OH=ohand()
def over2(o,s,k=1.13,ang=-72,mz=(538,-236),hk=2.0,hp=(486,176),back=455):
    f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); t=math.radians(ang); u=np.array([math.cos(t),math.sin(t)]); b=np.array(mz,float); a=b-u*k*664; mk=lambda sh:np.array(simil(og(8,132),og(672,132),X(*f(a-u*k*sh)),X(*f(b-u*k*sh)),bool(s)))
    o,a2=blit(o,OG,mk(back),6); o,al=blit(o,OG,mk(0),6,dim=1.); al=np.maximum(al,a2); M=mk(0)
    pc=pt(M,og(*hp)); d=pt(M,og(hp[0]+50,hp[1]))-pc; d/=np.hypot(*d); src=lambda p:((p[0]-210)*5,(p[1]-325)*5); r=math.radians(14)*(-1 if s else 1); d2=np.array([d[0]*math.cos(r)-d[1]*math.sin(r),d[0]*math.sin(r)+d[1]*math.cos(r)]); p0=np.array([362.,425.]); H_=np.array(simil(src(p0),src(p0+np.array([40.,-4.])),pc,pc+d2*40*hk,bool(s))); m=cv2.warpAffine(OH[...,3],np.float32(H_),(CW,CH)); o=o*(1-.65*np.clip(G(m,7)*1.3,0,1)*(1-m))[...,None]; o,ah=blit(o,OH,H_,9,dim=1.); return o,np.maximum(al*.7,ah)
FN['over']=over2
if __name__=='__main__':
    from g19c import sheet2; A=mix(79,['over'],1); cv2.imwrite('v.jpg',(A[:760,300:]*255).astype(np.uint8),[1,94]); sheet2([A,mix(4,['over','guts'],1)],[mix(55,['over']),mix(72,['zhuo','over'],1),mix(46,['over','night'],sw=1),mix(99,['over'],1)],'kit/20 Overwatch.jpg')
