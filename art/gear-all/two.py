from ghol import *; import g17r, g18
from PIL import Image,ImageDraw,ImageFont
P1=g17r.PC.copy(); GU=prep(P1,lift=.17); ZH=g18.Z
def asp(Q_): _,(a,b,c,d)=Q_; return (d-c)/(b-a)
def stack(o,L,y=836,w=640,gap=12):
    n=len(L); w=w if n==1 else 600 if n==2 else 500
    for q in L: o=put(o,q,293-w/2,y,w); y+=asp(q)*w+gap
    return o
def side(o,L,y=840):
    w=(640-20*(len(L)-1))/len(L)
    for i,q in enumerate(L): o=put(o,q,-27+i*(w+20),y,w)
    return o
def updn(o,L): o=put(o,L[0],-27,836,640); return put(o,L[1],-27,-18-asp(L[1])*640,640)
if __name__=='__main__':
    b=lambda n=79:unit(n,'mantis'); T=[('A. Under each other',stack(b(),[GU,ZH])),('B. Next to each other',side(b(),[GU,ZH])),('C. One on top, one below',updn(b(),[GU,ZH]))]
    k=.72; ims=[cv2.resize(t[1][20:],None,fx=k,fy=k,interpolation=cv2.INTER_AREA) for t in T]; h,w=ims[0].shape[:2]; O=np.full((h+70,w*3,3),.045,np.float32); O[70:]=np.hstack(ims); I=Image.fromarray((O*255).astype(np.uint8)[...,::-1]); f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if p.endswith(('DejaVuSans-Bold.ttf','LiberationSans-Bold.ttf'))][0]; d=ImageDraw.Draw(I)
    for i,t in enumerate(T): d.text((i*w+30,18),t[0],font=ImageFont.truetype(f,34),fill=(252,238,10))
    I.save('kit/Two weapons.jpg',quality=92); print(I.size)
