from cutgear import *
from scipy.interpolate import RBFInterpolator
R=lambda n:cv2.imread(n).astype(np.float32)/255
# ---- Kiroshi: the iris from the card under Panam's own eyelids
def kiroshi(on=1.):
    a=R('panam.jpg'); h,w=a.shape[:2]; ir=R('iris.jpg'); yy,xx=np.mgrid[0:h,0:w].astype(np.float32); out=a.copy(); dk=np.zeros(a.shape[:2],np.float32); spill=np.zeros_like(a)
    for (x,y,rx,ry,rot,op,cat) in ((543.5,595,26.5,25.5,-8,[(503,586),(520,582),(545,580),(566,584),(580,595),(594,612),(596,624),(570,627),(545,620),(526,614),(511,600)],(559,612)),(809.5,641,24,25.5,8,[(773,651),(785,639),(800,633),(820,630),(842,630),(855,634),(855,652),(845,665),(825,668),(800,667),(786,661)],(824,657))):
        c,s=math.cos(math.radians(rot)),math.sin(math.radians(rot)); u=((xx-x)*c+(yy-y)*s)/rx; v=(-(xx-x)*s+(yy-y)*c)/ry; d=np.hypot(u,v); pic=cv2.remap(cv2.GaussianBlur(ir,(0,0),4.5),(545+u*372).astype(np.float32),(552+v*362).astype(np.float32),cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
        lid=G(poly(a.shape,op),1.5); m=(1-ss(.90,1.04,d))*lid; sat=pic.mean(2,keepdims=True); hud=np.clip((np.maximum(pic[...,0],pic[...,2])-pic[...,1])*1.7+np.clip(pic.min(2)-.62,0,1)*1.6,0,1)*(1-ss(.60,.95,d))
        shade=ss(-.95,.45,v)*(1-.55*ss(.74,1.,d)); base=np.clip((pic*.55+sat*np.array([.55,.30,.42],np.float32)*.75),0,1)*(.10+.62*shade)[...,None]*(1-.80*np.exp(-(((u-.03)**2+(v+.13)**2)/.36**2)**2))[...,None]
        lit=base+(hud**1.3*on*(.18+.62*shade))[...,None]*(pic*.70+np.array([.95,.30,.70],np.float32)*.42); pup=np.exp(-(((u-.03)**2+(v+.13)**2)/.33**2)**2); gl=np.exp(-((d-.60)/.27)**2)*(.35+.65*shade)*(1-pup); lit=lit*(1+.35*(1-pup))[...,None]+(gl*.40*on/1.7)[...,None]*np.array([1.,.16,.72],np.float32)*(.45+1.3*sat); ring=np.exp(-((d-.93)/.07)**2)*shade*.16*on; lit+=ring[...,None]*np.array([1.,.45,.75],np.float32)
        out=out*(1-m[...,None])+np.clip(lit,0,1)*m[...,None]
        k=np.exp(-(((xx-cat[0])**2+(yy-cat[1])**2)/5.2**2))[...,None]*lid[...,None]; out=out*(1-k)+np.clip(np.maximum(a,out),0,1)*k
        dk=np.maximum(dk,pup*m)
        dd=np.hypot(xx-x,(yy-y)*1.15); spill+=(np.exp(-(dd/20)**2)*.26+np.exp(-dd/30)*.34)[...,None]*np.array([1.,.34,.74],np.float32)*on
    o=scr(out,spill*(.42+1.25*G(a,3))*(1-.85*dk)[...,None]); return o*(1-.42*dk*(1-ss(.35,.6,o.max(2))*.0))[...,None]
# ---- Zetatech Faceplate: its light shines from under Goro's skin and follows the shape of his face
def plate(on=1.):
    a=R('goro.jpg'); h,w=a.shape[:2]; p=R('plate.jpg'); g=p[...,1]
    src=np.float32([(368,522),(648,522),(500,560),(505,690),(445,812),(630,812),(535,900),(520,1050),(515,235),(250,250),(790,250),(205,520),(850,520),(265,840),(800,840),(368,430),(648,430),(300,660),(720,660)])
    dst=np.float32([(292,716),(596,714),(408,760),(410,905),(345,1080),(550,1085),(445,1180),(450,1330),(445,345),(228,345),(690,330),(158,720),(800,745),(215,980),(735,960),(284,628),(606,612),(225,850),(690,850)])
    gy,gx=np.mgrid[0:h:16,0:w:16]; q=RBFInterpolator(dst,src,kernel='thin_plate_spline',smoothing=40)(np.stack([gx.ravel(),gy.ravel()],1).astype(np.float32)).reshape(*gx.shape,2).astype(np.float32); big=lambda z:cv2.resize(z,(gx.shape[1]*16,gx.shape[0]*16),interpolation=cv2.INTER_CUBIC)[:h,:w]; M=np.stack([big(q[...,0]),big(q[...,1])],2)
    M=cv2.warpAffine(M,np.float32([[1,0,-7.5],[0,1,-7.5]]),(w,h),borderMode=cv2.BORDER_REPLICATE); wp=lambda z:cv2.remap(z.astype(np.float32),M[...,0],M[...,1],cv2.INTER_LINEAR,borderValue=0)
    pm=poly(p.shape,[(175,215),(830,190),(850,400),(835,560),(830,860),(700,1040),(530,1105),(400,1050),(270,930),(225,700),(185,480)]); fine=np.clip((G(g,1.)-G(g,8))*3.6-.14,0,1); fine*=1-.55*np.clip(G(g,26)*1.6-.45,0,1); keep=np.clip(G(poly(p.shape,[(225,470),(300,430),(450,450),(470,600),(400,640),(440,760),(330,860),(235,860),(215,640)])+poly(p.shape,[(560,450),(740,430),(850,470),(850,860),(740,870),(600,760),(610,640),(540,600)]),16),0,1); L=wp(fine*G(pm,14)*keep)
    lum=G(a@np.array([.15,.5,.35],np.float32),2); skin=ss(.02,.10,a[...,2]-a[...,0])*ss(.10,.26,lum)*(1-ss(.62,.85,(a[...,2]-a[...,1])/np.maximum(a[...,2],.05)))
    face=G(poly(a.shape,[(205,320),(300,318),(420,320),(520,300),(640,268),(715,300),(745,430),(742,560),(765,680),(800,800),(770,900),(745,1000),(690,1100),(640,1154),(300,1154),(285,1040),(230,930),(170,840),(152,720),(160,560),(180,430)]),9); eyes=G(poly(a.shape,[(165,660),(260,625),(372,680),(365,740),(290,765),(200,755)])+poly(a.shape,[(440,700),(540,640),(650,600),(735,670),(730,705),(650,755),(560,765),(480,745)])+poly(a.shape,[(310,1065),(450,1045),(600,1080),(590,1154),(310,1154)]),7); eyes=np.clip(eyes,0,1)
    hair=1-ss(.05,.16,lum); m=face*(1-eyes)*(1-hair)*np.clip(skin*.6+.4,0,1); fade=np.clip(.30+.75*G(lum,18)*1.7,0,1.)*(1-.45*(1-ss(100,200,np.mgrid[0:h,0:w][0].astype(np.float32)))); I=L*m*fade*on; mag=np.array([.80,.20,1.],np.float32); I=np.clip(I*2.0,0,1.25)
    glow=G(I,2.6)*1.0+G(I,10)*1.05; under=G(I,24)*1.15; o=a*(1-.10*on*(m*G(L,20)*3).clip(0,1))[...,None]; o=o+(under[...,None]*mag*(.25+a*1.1))+glow[...,None]*mag*.42; o=scr(o,(I**.85)[...,None]*(mag*.62+.40)*.98)
    return np.clip(o,0,1)
if __name__=='__main__':
    k=kiroshi(1.7); f=plate(); cv2.imwrite('n-kiro.png',(np.clip(k,0,1)*255).astype(np.uint8)); cv2.imwrite('n-plate.png',(f*255).astype(np.uint8)); z=cv2.resize(k[540:710,450:910],None,fx=2.26,fy=2.26,interpolation=3)
    A=np.vstack([k[:680],z[:386,:1040] if z.shape[1]>1040 else z]) if False else k; cv2.imwrite('v.png',(np.clip(np.hstack([cv2.resize(A,(1005,950)),cv2.resize(f,(855,950))]),0,1)*255).astype(np.uint8)); cv2.imwrite('v2.png',(np.clip(cv2.resize(k[540:710,450:910],None,fx=3,fy=3,interpolation=3),0,1)*255).astype(np.uint8))
