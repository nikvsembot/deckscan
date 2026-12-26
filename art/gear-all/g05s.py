import g05
from g05 import *
import g19c
def tone(t): g05.GT,g05.GM=g05.tex(t); g05.ET=g05.TONE[t][1]
def lab(t,s): t=(cv2.copyMakeBorder(t.astype(np.float32),0,150,0,0,cv2.BORDER_REPLICATE)*255).astype(np.uint8); cv2.putText(t,s,(60,130),cv2.FONT_HERSHEY_DUPLEX,3.2,(10,238,252),6,cv2.LINE_AA); return t.astype(np.float32)/255
B=[];S=[]
for t,s in(('red','A'),('white','B')):
    tone(t); B.append(lab(g05.mix(79,mant=1,gor=1),s)); S+=[lab(g05.mix(55,gor=1),s),lab(g05.mix(4,['guts','zhuo'],1,1,1,1,1),s)]
r=over(blades(table(),0),card(79)); D=np.abs(g05.mix(79,mant=1,gor=1)-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.25; print('blades max change',float(D[bl].max()),int((D[bl]>.1).sum()),'of',int(bl.sum()))
g19c.sheet2(B,S,'kit/05 Gorilla Arms.jpg')
