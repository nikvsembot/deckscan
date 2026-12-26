from two import *
def rot(o,Q_,cx,cy,w,ang,mir=False):
    "centre of the gun at cx,cy; ang = direction of the muzzle in degrees (0 right, -90 up)"
    q,(x0,x1,y0,y1)=Q_; z=w/(x1-x0); q=cv2.GaussianBlur(q,(0,0),max(.3,.40/z)); t=math.radians(ang); R=np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]])*z
    if mir: R=R@np.diag([1,-1])
    c=np.array([(x0+x1)/2,(y0+y1)/2]); M=np.column_stack([R,np.array([OX+cx,OY+cy])-R@c]); q=cv2.warpAffine(q,np.float32(M),(CW,CH),flags=cv2.INTER_LINEAR).clip(0,1); h=holo(np.zeros_like(o),q,seed=6,glitch=.45,dim=0,line=.72,k=1.42); a=G(q[...,3],1.)[...,None]; return np.clip(scr(o*(1-.8*a),h),0,1)
def sat():
    p,s,t,_=Q['satori']; return p,s,t
def sword(o,a,b,mir=False): p,s,t=sat(); return hol(o,p,simil(s,t,X(*a),X(*b),mir),seed=3,own=.45,br=1.7)
def crossed(L,mantis,n):
    o=table()
    if mantis: o=blades(o,40)
    if len(L)>2: o=sword(o,(293,900),(293,-235))
    if len(L)>1: o=rot(o,L[1],293,395,1130,-125,True)
    o=rot(o,L[0],293,395,1130,-55); return over(o,card(n))
def rack(L,mantis,n):
    o=table()
    if mantis: o=blades(o,0)
    k=len(L); P_=[(293,-90,0)] if k==1 else [(170,-104,1),(416,-76,0)] if k==2 else [(110,-112,1),(476,-68,0)]
    if k>2: o=sword(o,(293,560),(293,-245))
    for (x,a,m),q in zip(P_,L): t=math.radians(a); o=rot(o,q,x+math.cos(t)*30,150,760,a,bool(m))
    return over(o,card(n))
def sides(L,mantis,n):
    o=table()
    if mantis: o=blades(o,96)
    k=len(L); 
    if k>2: o=sword(o,(293,900),(293,-235))
    o=rot(o,L[0],640,420,800,-90,False)
    if k>1: o=rot(o,L[1],-54,420,800,-90,True)
    return over(o,card(n))
if __name__=='__main__':
    R=[('D. Crossed on the back',crossed),('E. Fan above the card',rack),('F. Standing at the sides',sides)]; C_=[([GU],0,4),([GU,ZH],0,55),([GU,ZH],1,79),([GU,ZH,0],0,46)]; H_=['1 weapon','2 weapons','2 weapons + Mantis Blades','3 weapons']; k=.50; rows=[]
    for t,f in R: rows.append(np.hstack([cv2.resize(np.clip(f(*c),0,1)[:-190],None,fx=k,fy=k,interpolation=cv2.INTER_AREA) for c in C_]))
    h,w=rows[0].shape[:2]; O=np.full(((h+92)*3,w,3),.045,np.float32)
    for i,r in enumerate(rows): O[i*(h+92)+92:(i+1)*(h+92)]=r
    I=Image.fromarray((O*255).astype(np.uint8)[...,::-1]); f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if p.endswith(('DejaVuSans-Bold.ttf','LiberationSans-Bold.ttf'))][0]; d=ImageDraw.Draw(I)
    for i,(t,_) in enumerate(R):
        d.text((24,i*(h+92)+10),t,font=ImageFont.truetype(f,38),fill=(252,238,10)); [d.text((j*w//4+24,i*(h+92)+60),s,font=ImageFont.truetype(f,24),fill=(220,220,230)) for j,s in enumerate(H_)]
    I.save('kit/Weapon places.jpg',quality=92); print(I.size)
