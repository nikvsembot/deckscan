"bake/*.npy -> one small private pack file {v, card:[586,818], layers:{name:{z,x,y,w,h,img}}} (webp with alpha; places in card units)"
import numpy as np,cv2,io,json,base64,sys
from PIL import Image
import importlib; OX,OY=250,345; K=.5
Z={'adr-rush':2,'adr-splash':3,'kiro':4,'relic-glitch':5,'net-code':6,'shield':7,'jaw':8,'ber-spine':9,'tube':10,'face':11,'dead':12,'rad':13,'adr':14,'shield-hit':15,'sandy':16,'gor-one':17,'gor-two':17,'satori':18,'net-key':21,'ber-core':22,'relic':23,'wire':24,'mantis':25}
for w in('guts','zhuo','night','over'): Z[w+'-0']=20; Z[w+'-1']=19
out={}; tot=0
for n,z in Z.items():
    im=np.load(f'bake/{n}.npy').astype(np.float32); a=im[...,3]; ys,xs=np.where(a>.02); y0,y1,x0,x1=ys.min()//2*2,ys.max()+2,xs.min()//2*2,xs.max()+2; c=im[y0:y1,x0:x1]; h,w=c.shape[:2]; W,H=max(2,round(w*K)),max(2,round(h*K))
    p=np.dstack([c[...,:3]*c[...,3:],c[...,3]]); p=cv2.resize(p,(W,H),interpolation=cv2.INTER_AREA); al=p[...,3:]; rgb=np.where(al>.004,p[...,:3]/np.maximum(al,.004),0).clip(0,1); u=(np.dstack([rgb[...,::-1],al]).clip(0,1)*255+.5).astype(np.uint8)
    b=io.BytesIO(); Image.fromarray(u,'RGBA').save(b,'WEBP',quality=74,alpha_quality=80,method=6); s=b.getvalue(); tot+=len(s); out[n]=dict(z=z,x=int(x0-OX),y=int(y0-OY),w=int(w),h=int(h),img='data:image/webp;base64,'+base64.b64encode(s).decode()); print(n,W,H,len(s)//1024,'KB')
json.dump(dict(deckscanGear=1,v=1,layers=out),open('bake/gear-looks.json','w'),separators=(',',':')); print('total KB',tot//1024)
