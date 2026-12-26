from g19b import *
import g19
A0=pieces.F('7623c001'); ZZ=3; bx,by,ex,ey=600,270,1000,910
GUN=[(617,673),(627,640),(619,626),(625,612),(655,583),(663,565),(685,512),(722,405),(724,378),(744,370),(758,372),(778,307),(801,315),(782,384),(796,390),(799,370),(838,385),(830,373),(828,362),(870,284),(886,330),(886,378),(862,402),(855,425),(855,472),(848,492),(837,490),(839,506),(823,544),(812,540),(817,518),(808,498),(796,494),(782,503),(772,545),(750,590),(722,632),(712,635),(700,640),(672,705)]
HND=[(782,503),(796,494),(808,498),(817,518),(811,542),(826,546),(836,551),(846,569),(860,556),(906,531),(922,570),(923,583),(944,588),(949,612),(962,628),(968,660),(950,700),(938,735),(948,762),(958,800),(960,908),(795,908),(766,795),(750,742),(745,725),(715,672),(716,648),(735,625),(752,585),(772,545)]
GAP=[(884,580),(903,561),(906,578)]
KN=[(828,362),(870,284),(886,330),(886,378),(862,402),(855,425),(855,472),(848,492),(820,462),(826,440),(838,385),(830,373)]
ST=[(799,370),(838,385),(822,452),(805,455),(792,470),(768,474),(774,455),(790,430)]
T=lambda L:[((x-bx)*ZZ,(y-by)*ZZ) for x,y in L]
def make():
    c=cv2.resize(A0[by:ey,bx:ex],None,fx=ZZ,fy=ZZ,interpolation=cv2.INTER_CUBIC).clip(0,1); c=G(c,1.6); c=cv2.bilateralFilter(c,15,.09,7); S_=c.shape; g=poly(S_,T(GUN)); h=poly(S_,T(HND))*(1-poly(S_,T(GAP))); a=ss(.35,.8,G(np.maximum(g,h),2.)); l=c@V(.22,.40,.38)
    # the sleeve is almost black: lift it so the arm stays readable
    lift=ss(180*ZZ/1.,430*ZZ,np.mgrid[0:S_[0],0:S_[1]][0].astype(np.float32)); loc=G(l,45)+.05; l=l*(1-.65*lift)+.65*lift*np.clip(l/loc*.24,0,1)
    yy_,xx_=np.mgrid[0:S_[0],0:S_[1]].astype(np.float32); u=((xx_/ZZ+bx)*.86+(yy_/ZZ+by)*.52); bar=ss(.27,.38,np.abs(((u/19.5)%1.)-.5)); st=G(poly(S_,T(ST)),1.); kn=G(poly(S_,T(KN)),1.); gg=G(g*(1-h),1.2); gap=np.clip(G(g,3.5)*G(h,3.5)*4-.35,0,1)*a; r=gg; L=np.clip(l*(1.05+.35*gg),0,1); L=L*(1-st)+st*(.70*(1-bar)+.05*bar); L=L*(1-.85*gap); r3=r[...,None]
    P_=np.zeros(S_[:2]+(4,),np.float32); P_[...,:3]=np.repeat(L[...,None],3,2)*(1-r3)+np.stack([L*.3,L*.15,np.clip(L*.9+.22,0,1)],2)*r3; P_[...,3]=a; return P_
HG=prep(make(),lift=.16,red=(.05,.22),big=.95,fine=.95,wide=60)[0]
def arms(o,wrist,tip,mir,seed=9,k=1.42):
    M=np.float32(simil(T([(845,800)])[0],T([(790,312)])[0],X(*wrist),X(*tip),mir)); z=np.hypot(M[0,0],M[1,0]); q=cv2.warpAffine(cv2.GaussianBlur(HG,(0,0),max(.3,.42/z)),M,(CW,CH),flags=cv2.INTER_LINEAR).clip(0,1); q[...,3]*=1-ss(OY+22,OY+66,YY); h=holo(np.zeros_like(o),q,seed=seed,glitch=.4,dim=0,line=.72,k=k); a_=G(q[...,3],1.)[...,None]; return np.clip(scr(o*(1-.8*a_),h),0,1),q[...,3]
_u=30.; SDC=(lambda qx,qy:np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-_u)(np.abs(XX-(OX+293))-(290-_u),np.abs(YY-(OY+409))-(406-_u))
def lit(o,al):
    "the card's edge glows where something comes out from behind it"
    near=G(al,13)*np.exp(-np.abs(SDC)/3.); wide=G(al,30)*np.exp(-np.maximum(-SDC,0)/26.)*(SDC<=0); return scr(o,(np.clip(near*1.5,0,1))[...,None]*V(1.,.97,.70)+(wide*.42)[...,None]*V(1.,.82,.30))
def night2(o,s,k=1.):
    a,b=(520,92),(503,-238)
    if s: a,b=(586-a[0],a[1]),(586-b[0],b[1])
    return arms(o,a,b,bool(s))
def mix(n,ws,mant=0,sw=0):
    o=table(); AL=np.zeros((CH,CW),np.float32)
    if mant: o=blades_low(o) if ws else blades(o,0)
    if sw: o=sword(o,(293,900),(293,-235))
    for i in range(len(ws)-1,-1,-1):
        if ws[i]=='night': o,al=night2(o,i); AL=np.maximum(AL,al)
        else: o=WP[ws[i]](o,i)
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    from g19c import sheet2
    big=mix(4,['night']); cv2.imwrite('v2.jpg',(big[:620,330:]*255).astype(np.uint8),[1,94])
    sheet2([big,mix(79,['night','guts'],1)],[mix(55,['guts','night']),mix(72,['zhuo','night']),mix(46,['night','guts'],sw=1),mix(99,['night'],1)],'kit/19 Dying Night.jpg')
