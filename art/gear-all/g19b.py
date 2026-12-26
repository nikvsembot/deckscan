from g19 import *
if not os.path.exists('night_src.png'): newest('night_src.png')
im=cv2.imread('night_src.png'); PN=piece_light(im,(.045,.13)); print(im.shape)
PN[...,3]=np.maximum(PN[...,3],G(poly(im.shape,[(66,90),(580,84),(580,190),(56,190)]),.8)); PN[...,3]=np.maximum(PN[...,3],G(poly(im.shape,[(36,112),(60,106),(60,170),(44,172)]),.8))
_c=PN[...,:3]; gold=ss(.05,.16,np.minimum(_c[...,1],_c[...,2])-_c[...,0]-.02); gold=np.maximum(gold,G(poly(im.shape,[(58,90),(210,90),(208,232),(150,262),(108,262),(104,226),(56,210)]),1.)*ss(.18,.35,_c.max(2))); gold=ss(.25,.7,G(gold,3.))*PN[...,3]; _l=_c.max(2)
PN[...,:3]=np.repeat(((_c@V(.33,.34,.33))[...,None]),3,2)*(1-gold[...,None])+np.stack([_l*.25,_l*.12,np.clip(_l*.95+.25,0,1)],2)*gold[...,None]
NG=prep(PN,lift=.34,red=(.05,.25),big=.80,fine=1.1,wide=60)[0]
def pis(o,a,b,mir):
    "a = back end of the slide, b = muzzle, on the card"
    M=np.float32(simil((1000,150),(40,140),X(*a),X(*b),mir)); k=np.hypot(M[0,0],M[1,0]); q=cv2.warpAffine(cv2.GaussianBlur(NG,(0,0),max(.3,.42/k)),M,(CW,CH),flags=cv2.INTER_LINEAR).clip(0,1); h=holo(np.zeros_like(o),q,seed=9,glitch=.4,dim=0,line=.72,k=1.42); a_=G(q[...,3],1.)[...,None]; return np.clip(scr(o*(1-.8*a_),h),0,1)
def draw(n,opt,guts=0,mant=0):
    o=table(); 
    if mant: o=blades_low(o) if guts else blades(o,0)
    if guts: o=long_(GU)(o,1 if opt==1 else 0)
    if opt==1: o=pis(o,(505,190),(668,-168),True)
    if opt==2: o=pis(o,(596,500),(548,850),False)
    if opt==3: o=pis(o,(622,600),(622,215),True)
    return np.clip(over(o,card(n)),0,1)
if __name__=='__main__':
    T=[('1. On the back, whole gun',1),('2. In a holster at the hip',2),('3. At the side, barrel up',3)]; k=.62; R=[]
    for g,m,n in((0,0,4),(1,0,55),(1,1,79)): R.append(np.hstack([cv2.resize(draw(n,t[1],g,m)[60:-130],None,fx=k,fy=k,interpolation=cv2.INTER_AREA) for t in T]))
    h,w=R[0].shape[:2]; O=np.full((3*h+70,w,3),.045,np.float32); O[70:]=np.vstack(R); I=Image.fromarray((O*255).astype(np.uint8)[...,::-1]); f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if p.endswith(('DejaVuSans-Bold.ttf','LiberationSans-Bold.ttf'))][0]; d=ImageDraw.Draw(I); [d.text((i*w//3+24,18),t[0],font=ImageFont.truetype(f,32),fill=(252,238,10)) for i,t in enumerate(T)]; I.save('kit/19 Dying Night.jpg',quality=92); print(I.size)
