from kit import *; cv2.setNumThreads(1)
from multiprocessing import Pool
from PIL import Image,ImageDraw,ImageFont
import glob; f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if p.endswith(('DejaVuSans-Bold.ttf','LiberationSans-Bold.ttf'))][0]; F=lambda z:ImageFont.truetype(f,z)
NM=dict(mantis='Mantis Blades',sandy='Sandevistan',kiro='Kiroshi',face='Faceplate',arms='Gorilla Arms',jaw='Mandibular',wire='Monowire',relic='The Relic',netd='Netdriver',tube='Rippler',spine='Berserk',adren='Adrenaline',radio='Radioport',dead='Deadman',satori='Satori',shield='Riot Shield',guts='Guts',zhuo='Zhuo',night='Dying Night',over='Overwatch')
TG=[(79,'mantis','night'),(4,'satori','sandy'),(55,'kiro','over'),(46,'jaw','guts','adren'),(72,'shield','zhuo','radio'),(14,'arms','spine','relic'),(99,'mantis','face','relic','night'),(85,'tube','dead','netd','guts'),(74,'wire','kiro','jaw','zhuo','radio'),(55,'mantis','arms','spine','netd','dead','zhuo','night'),(79,'sandy','shield','kiro','relic','guts'),(4,'satori','over','adren','radio','netd')]
SG=[([79,4,55,72,46][i%5],k) for i,k in enumerate(NM)]
def one_(x): return (cv2.resize(unit(*x),None,fx=.62,fy=.62,interpolation=cv2.INTER_AREA)*255).astype(np.uint8)
def sheet(L,T,k,title,fn,lab):
    h,w=T[0].shape[:2]; H_=74; n=(len(T)+k-1)//k; O=np.full((96+n*(h+H_),k*w,3),11,np.uint8)
    for i,a in enumerate(T): y,x=96+(i//k)*(h+H_)+H_,(i%k)*w; O[y:y+h,x:x+w]=a
    I=Image.fromarray(O[...,::-1]); d=ImageDraw.Draw(I); d.text((26,24),title,font=F(48),fill=(252,238,10))
    for i,x in enumerate(L):
        t=lab(i,x); z=27
        X0,Y0_=(i%k)*w+22,96+(i//k)*(h+H_)+8; words=t.split(' + '); ln=['']
        for q in words:
            c=(ln[-1]+' + '+q) if ln[-1] else q
            if d.textlength(c,font=F(z))>w-34: (ln.__setitem__(-1,ln[-1]+' +'),ln.append(q))
            else: ln[-1]=c
        [d.text((X0,Y0_+j*32),t_,font=F(z),fill=(255,255,255)) for j,t_ in enumerate(ln)]
    I.save(fn,quality=90); print(I.size)
if __name__=='__main__':
    os.makedirs('kit',exist_ok=True)
    with Pool(2) as p: A=p.map(one_,TG); B=p.map(one_,SG)
    sheet(TG,A,3,'Gears together on one card','kit/Gears together.jpg',lambda i,x:' + '.join(NM[q] for q in x[1:]))
    sheet(SG,B,4,'Each gear alone','kit/Each gear alone.jpg',lambda i,x:f'{i+1}. {NM[x[1]]}')
