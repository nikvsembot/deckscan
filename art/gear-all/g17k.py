from g19d import *
import g17r
# --- the approved gun, weapon colour pink, its painted patches blue
def gunpiece(p,paint=True):
    c,a=p[...,:3],p[...,3]; l=c@V(.30,.42,.28); l=np.clip(l/np.percentile(l[a>.7],97),0,1); pr=G(ss(.02,.12,c[...,2]-np.maximum(c[...,0],c[...,1])),1.5)*a if paint else np.zeros_like(l); q=np.zeros_like(p); l=np.clip(l+.42*pr,0,1); q[...,:3]=np.stack([l*.3,l*.15,np.clip(l*.85+.20,0,1)],2); q[...,3]=a; return prep(q,lift=.14,red=(.05,.22),big=.75,fine=1.,wide=30)[0]
GP=gunpiece(g17r.PC)
GA,GB=(60,190),(1330,130)                       # stock end, muzzle in the gun picture
def pt(M,p): return (M@np.array([p[0],p[1],1.]))[:2]
def blit(o,q0,M,seed,k=1.42,dim=.8):
    z=np.hypot(M[0,0],M[1,0]); q=cv2.warpAffine(cv2.GaussianBlur(q0,(0,0),max(.3,.42/z)),np.float32(M),(CW,CH),flags=cv2.INTER_LINEAR).clip(0,1); h=holo(np.zeros_like(o),q,seed=seed,glitch=.4,dim=0,line=.72,k=k); a_=G(q[...,3],1.)[...,None]; return np.clip(scr(o*(1-dim*a_),h),0,1),q[...,3]
# --- Rebecca's arm
R0_=pieces.F('c037e451'); hx,hy,hX,hY=560,440,910,730; HZ=4
HAND=[(577,655),(584,646),(603,634),(645,612),(664,602),(668,588),(676,566),(690,542),(700,528),(704,512),(722,500),(756,482),(800,470),(862,466),(882,520),(884,560),(850,585),(826,604),(800,622),(762,624),(741,642),(700,664),(664,686),(626,706),(604,709),(590,690)]
def hand():
    t=lambda L:[((x-hx)*HZ,(y-hy)*HZ) for x,y in L]; c=cv2.resize(R0_[hy:hY,hx:hX],None,fx=HZ,fy=HZ,interpolation=cv2.INTER_CUBIC).clip(0,1); c=cv2.bilateralFilter(G(c,2.),15,.08,7); a=ss(.35,.8,G(poly(c.shape,t(HAND)),2.5)); l=c@V(.45,.40,.15); l=l/np.percentile(l[a>.7],97); p=np.dstack([np.repeat(np.clip(l*.95,0,1)[...,None],3,2),a]); return prep(p,big=.9,fine=1.1,wide=50)[0]
HR=hand()
def guts2(o,s,w=1230,ang=-56,sh=88):
    f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); t=math.radians(ang); u=np.array([math.cos(t),math.sin(t)]); c=np.array([293.,395.])+u*sh; a,b=c-u*w/2,c+u*w/2; M=np.array(simil(GA,GB,X(*f(a)),X(*f(b)),bool(s))); o,al=blit(o,GP,M,6)
    # the hand closes around the pump
    pc=pt(M,HP); d=pt(M,(1185,227))-pt(M,(1085,232)); d/=np.hypot(*d); nn=np.array([-d[1],d[0]])*(-1 if s else 1); c0=pc+HO[1]*nn; r=math.radians(HR_)*(-1 if s else 1); d2=np.array([d[0]*math.cos(r)-d[1]*math.sin(r),d[0]*math.sin(r)+d[1]*math.cos(r)]); sd=np.array([-.621,.784]); src=lambda p:((p[0]-hx)*HZ,(p[1]-hy)*HZ); p0=np.array([628.,665.]); H_=np.array(simil(src(p0),src(p0+sd*100),c0,c0+d2*100*HK,not s))
    # a soft dark gap where the fingers press on the gun
    m=cv2.warpAffine(cv2.GaussianBlur(HR[...,3],(0,0),1.),np.float32(H_),(CW,CH)); o=o*(1-.6*np.clip(G(m,7)*1.3,0,1)*(1-m))[...,None]; HQ=HR.copy(); o,ah=blit(o,HQ,H_,9,dim=1.); return o,np.maximum(al*.6,ah)
HK=1.36; HO=(0,4); HR_=13; HP=(1105,205)
def mix(n,ws,mant=0,sw=0):
    o=table(); AL=np.zeros((CH,CW),np.float32); FN={'night':night2,'guts':guts2}
    if mant:
        from g19c import blades_short; o=(blades_short(o) if 'guts' in ws else blades_low(o)) if ws else blades(o,0)
    if sw: o=sword(o,(293,900),(293,-235))
    for i in range(len(ws)-1,-1,-1):
        if ws[i] in FN: o,al=FN[ws[i]](o,i); AL=np.maximum(AL,al)
        else: o=WP[ws[i]](o,i)
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    big=mix(4,['guts']); cv2.imwrite('v.jpg',(big[:760,300:]*255).astype(np.uint8),[1,94]); from g19c import sheet2; sheet2([big,mix(79,['guts','night'],1)],[mix(55,['guts','night']),mix(72,['guts']),mix(46,['guts','night'],sw=1),mix(99,['guts'],1)],'kit/17 Guts.jpg')
