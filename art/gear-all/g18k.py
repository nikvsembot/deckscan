import g17k
from g17k import *
Z0=pieces.F('add3c6ce'); zx,zy,zX,zY=300,430,910,775; ZK=4
Zg=[(436,486),(492,444),(512,450),(540,467),(568,488),(620,493),(651,495),(760,548),(790,552),(832,570),(872,590),(886,612),(888,634),(872,652),(858,664),(842,682),(838,694),(824,702),(820,720),(806,724),(802,742),(786,748),(782,760),(766,758),(750,752),(735,745),(700,728),(600,668),(597,642),(570,634),(550,642),(537,632),(535,608),(548,590),(575,560),(520,520),(470,508),(444,500)]
Za=[(300,500),(330,478),(410,472),(440,500),(490,512),(530,510),(560,512),(600,522),(612,535),(592,546),(588,566),(572,578),(556,594),(540,612),(505,606),(460,596),(400,612),(300,588)]
Zf=[(648,512),(660,494),(690,487),(704,494),(716,492),(728,499),(746,512),(760,522),(767,546),(752,556),(738,560),(725,567),(712,552),(698,556),(684,550),(680,538),(668,532),(660,536),(648,532)]
def zpiece():
    t=lambda L:[((x-zx)*ZK,(y-zy)*ZK) for x,y in L]; c=cv2.resize(Z0[zy:zY,zx:zX],None,fx=ZK,fy=ZK,interpolation=cv2.INTER_CUBIC).clip(0,1); c=cv2.bilateralFilter(G(c,1.8),15,.08,7); sh=c.shape; f=G(poly(sh,t(Zf)),1.5); ar=G(poly(sh,t(Za)),1.5); g=G(poly(sh,t(Zg)),1.5); a=ss(.35,.8,G(np.maximum(np.maximum(g,f),ar),1.5)); hnd=np.maximum(f,ar*(1-0*g)); l=c@V(.38,.27,.35); m=a>.7; l=np.clip(l/np.percentile(l[m],96),0,1); loc=G(l,60)+.10; l=np.clip(.6*l+.4*np.clip(l/loc*.38,0,1),0,1)
    gap=np.clip(G(f,9)*1.6,0,1)*(1-f); l=l*(1-.75*gap); k=hnd[...,None]; p=np.zeros(sh[:2]+(4,),np.float32); p[...,:3]=np.stack([l*.3,l*.15,np.clip(l*.85+.20,0,1)],2)*(1-k)+np.repeat(np.clip(l*1.15+.06,0,1)[...,None],3,2)*k; p[...,3]=a; return prep(p,lift=.14,red=(.05,.22),big=.75,fine=1.1,wide=60)[0]
ZP=zpiece(); zs=lambda x,y:((x-zx)*ZK,(y-zy)*ZK)
def zhuo2(o,s,rear=(400,235),muz=(520,-190)):
    f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); return blit(o,ZP,np.array(simil(zs(560,545),zs(822,690),X(*f(rear)),X(*f(muz)),not s)),7)
import g18
_p=g18.P_.copy(); _c=_p[...,:3]; _l=_c.max(2); _t=ss(1190,1235,np.arange(_p.shape[1],dtype=np.float32))[None,:]; _loc=G(_l,40)+.06; _l=np.clip(_l*.8+.25*np.clip(_l/_loc-.8,0,1.2),0,1); _p[...,:3]=np.repeat(_l[...,None],3,2)
# the four barrels: straight tubes with open, ringed muzzles (at their places in the game picture)
_H,_W=_p.shape[:2]; _y,_x=np.mgrid[0:_H,0:_W].astype(np.float32); zone=(_x>1196)&(_y>146); _p[...,3][zone]=0; _p[...,:3][zone]=.05
for yc in (178,223,268,313):
    for x0_,x1_,h_ in ((1190,1262,14),(1254,1300,20)):
        v_=(_y-yc)/h_; m_=np.clip((1.02-np.abs(v_))*h_/1.6,0,1)*np.clip(x1_-_x,0,1)*np.clip(_x-x0_,0,1); sh=np.clip(.16+.95*np.exp(-((v_+.38)/.24)**2)+.22*np.exp(-((v_-.70)/.18)**2),0,1); sh=np.where((_x>1284)&(x1_>1290),.95,sh); sh=np.where((np.abs(_x-1268)<4)&(x1_>1290),.04,sh); _p[...,3]=np.maximum(_p[...,3],m_); _p[...,:3]=_p[...,:3]*(1-m_[...,None])+sh[...,None]*m_[...,None]
ZG=gunpiece(_p,False)
def fingers():
    t=lambda L:[((x-630)*5,(y-475)*5) for x,y in L]; c=cv2.resize(Z0[475:580,630:785],None,fx=5,fy=5,interpolation=cv2.INTER_CUBIC).clip(0,1); c=cv2.bilateralFilter(G(c,2.),15,.08,7); a=ss(.35,.8,G(poly(c.shape,t(Zf)),2.5)); l=c@V(.45,.35,.20); l=np.clip(l/np.percentile(l[a>.7],96),0,1); return prep(np.dstack([np.repeat((l**1.25)[...,None],3,2),a]),big=1.,fine=1.2,wide=45)[0]
ZF=fingers()
def zhuo2(o,s,w=1130,ang=-71,mz=(545,-215),fk=1.75,fp=(1072,292),out=0):
    f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); t=math.radians(ang); u=np.array([math.cos(t),math.sin(t)]); b=np.array(mz,float); a=b-u*w; M=np.array(simil((19,250),(1301,240),X(*f(a)),X(*f(b)),bool(s))); o,al=blit(o,ZG,M,6)
    pc=pt(M,fp); d=pt(M,(fp[0]+100,fp[1]))-pc; d/=np.hypot(*d); src=lambda p:((p[0]-630)*5,(p[1]-475)*5); p0=np.array([708.,528.]); al_=np.array([.835,.55]); nn=np.array([-d[1],d[0]])*(-1 if s else 1); c0=pc+nn*out; H_=np.array(simil(src(p0),src(p0+al_*50),c0,c0+d*50*fk,not s)); m=cv2.warpAffine(ZF[...,3],np.float32(H_),(CW,CH)); o=o*(1-.65*np.clip(G(m,7)*1.3,0,1)*(1-m))[...,None]; o,ah=blit(o,ZF,H_,9,dim=1.); return o,np.maximum(al*.7,ah)
def night3(o,s):
    f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); return arms(o,f((478,92)),f((458,-236)),bool(s))
g17k.HK=1.12; g17k.HR_=6
def guts3(o,s):
    g17k.HP=(1172,228); return guts2(o,s,w=1215,ang=-71,sh=52)
FN={'night':night3,'guts':guts3,'zhuo':zhuo2}
def mix(n,ws,mant=0,sw=0,hold=None):
    o=table(); AL=np.zeros((CH,CW),np.float32)
    if mant: o=blades(o,0)
    if sw: o=sword(o,(293,900),(293,-235))
    for i in range(len(ws)-1,-1,-1): o,al=FN[ws[i]](o,i); AL=np.maximum(AL,al)
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    from g19c import sheet2; A=mix(79,['zhuo'],1); B=mix(4,['zhuo','guts'],1); cv2.imwrite('v.jpg',(A[:760,300:]*255).astype(np.uint8),[1,94]); sheet2([A,B],[mix(55,['zhuo']),mix(79,['guts','night'],1),mix(46,['zhuo','night'],sw=1),mix(99,['guts'],1)],'kit/18 Zhuo.jpg')
