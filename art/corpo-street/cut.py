import glob,cv2,numpy as np
from PIL import Image
D='/tmp/claude-tool-results/98aa2e89-0ca1-5fcf-a046-09ddbf5d5fcc/'
G=lambda k:cv2.imread(glob.glob(D+'*'+k+'*')[0])
def four(a,b,c,d):
    a,b,c,d=map(G,(a,b,c,d));h,w=a.shape[:2];X=round(599*w/600);Y=round(337*h/337);o=np.zeros((Y+h,X+w,3),np.uint8);o[Y:,X:]=d;o[Y:,:w-2]=c[:,:w-2];o[:h,X:]=b;o[:h,:w-2]=a[:,:w-2];return o
def save(n,a,q=90):Image.fromarray(cv2.cvtColor(a,cv2.COLOR_BGRA2RGBA if a.shape[2]==4 else cv2.COLOR_BGR2RGB)).save(f'demo/{n}.webp',quality=q,method=5)
L=four('zsuaub','ba3sys','swye90','8m00ae');save('L',L[3:-4,4:-6]);print('L',L.shape)
p=[G(k) for k in('5f1db1','ylhll3','qs02f6')];h=p[0].shape[0];P=np.vstack([x[:round(226*h/226)] for x in p]);P=P[6:-7,9:697];print('P',P.shape)
P=cv2.resize(P,None,fx=1.6,fy=1.6,interpolation=cv2.INTER_LANCZOS4);b=cv2.GaussianBlur(P,(0,0),1.6);P=cv2.addWeighted(P,1.45,b,-.45,0);save('P',P,86)
def key(a):
    f=a.astype(np.float32);b,g,r=f[...,0],f[...,1],f[...,2];K=np.array([80,247,128],np.float32)
    ex=g-np.maximum(r*1.0,b*1.0);al=1-np.clip((ex-14)/(112-14),0,1);al=np.clip((al-.06)/.9,0,1)
    c=(f-(1-al[...,None])*K)/np.maximum(al[...,None],.05);m=np.maximum(c[...,0],c[...,2]);c[...,1]=np.where(c[...,1]>m,np.minimum(c[...,1],m*1.06),c[...,1]);
    return np.dstack([np.clip(c,0,255),al*255]).astype(np.uint8)
def parts(im,pre):
    k=key(im);h,w=k.shape[:2];k[:40,:,3]=0;k[-40:,:,3]=0;k[:,:30,3]=0;k[:,-34:,3]=0
    m=(k[...,3]>120).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9)));n,lb,st,_=cv2.connectedComponentsWithStats(m)
    c=sorted([s for i,s in enumerate(st) if i and s[4]>9000],key=lambda s:(s[0]));print(pre,[tuple(int(v) for v in s) for s in c]);out={}
    nm=['dock','door','rack'];r=c[3:];r.sort(key=lambda s:s[1]);
    for n_,s in zip(nm+['shard','plate'],c[:3]+r):
        x,y,ww,hh=s[:4];out[n_]=k[max(0,y-1):y+hh+1,max(0,x-1):x+ww+1];save(f'{pre}-{n_}',out[n_])
    return out
A=parts(four('3piq1e','658klu','wqbo0r','ud1fkr'),'a');C=parts(four('xivj5h','6aertu','512apv','csv3ou'),'c')
# tower housing for the 9-slice: spine left, lip right, carbon rails top and bottom, open middle
def house(o,pre,lip):
    r=o['rack'];d=o['dock'];H=r.shape[0];q=np.zeros((H,420,4),np.uint8);bar=d[2:50,130:390]
    for x in range(60,360,260):
        w=min(260,420-lip+4-x);q[2:50,x:x+w]=bar[:,:w];q[H-50:H-2,x:x+w]=bar[::-1][:,:w]
    q[:,:112]=r[:,:112];rr_=r[:,-lip:];q[:,-lip:]=rr_;save(f'{pre}-house',q)
house(A,'a',30);house(C,'c',22)
# hologram: brightness becomes alpha
h=four('b4gbnw','8zzsb4','wdj7fr','8swblt').astype(np.float32);l=h.max(2);al=np.clip((l-26)/190,0,1);y,x=np.where(al>.3);y0,y1,x0,x1=y[y>30].min()-8,y[y<h.shape[0]-60].max()+8,60,h.shape[1]-60
W=np.zeros(h.shape[:2]+(4,),np.uint8);W[...,:3]=255;W[...,3]=(al**.9*255);W=W[max(0,y0):y1];ys=np.where(W[20:-20,60:-60,3]>90);W=W[:, :];W=cv2.resize(W,(1300,round(1300*W.shape[0]/W.shape[1])),interpolation=cv2.INTER_AREA);save('city',W);print('city',W.shape)
# characters
f=four('khtjyi','c12j14','8w48rt','wrub8s');print('ch',f.shape)
X=[(277,679),(684,1088),(1093,1496),(1501,1903)];Y=[(5,608),(616,1218)]
for j,(a,b) in enumerate(Y):
    for i,(c,d) in enumerate(X):save(f'{"ac"[j]}{i+1}',f[a:b,c:d],88)
sh=Image.new('RGB',(1500,1500),(60,70,90));
def put(n,x,y,w):
    a=Image.open(f'demo/{n}.webp').convert('RGBA');a=a.resize((w,round(w*a.height/a.width)));sh.paste(a,(x,y),a)
for r,pre in enumerate('ac'):
    for i,(n,w) in enumerate((('dock',200),('door',200),('rack',80),('house',170),('shard',300),('plate',300))):put(f'{pre}-{n}',10+[0,220,440,540,740,1060][i],10+r*380,w)
for i in range(8):put(f'{"ac"[i//4]}{i%4+1}',10+i*180,780,170)
put('city',10,1060,700);put('P',900,1040,240);sh.save('see.png')
