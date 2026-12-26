import g05b,g05c
from g05c import *
import g19c
g05b.tone('red')
def lab(t,s): t=(cv2.copyMakeBorder(t.astype(np.float32),0,120,0,0,cv2.BORDER_REPLICATE)*255).astype(np.uint8); cv2.putText(t,s,(60,130),cv2.FONT_HERSHEY_DUPLEX,3.2,(10,238,252),6,cv2.LINE_AA); return t.astype(np.float32)/255
W=['guts','night']; A=g05c.mix(79,mant=1,gor='spread'); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed pixels',int((D[bl]>.1).sum()),'of',int(bl.sum()))
g19c.sheet2([lab(A,'A'),lab(g05b.mix(79,mant=1,gor=1,br=1.),'B')],[lab(g05c.mix(55,gor='spread'),'A'),lab(g05c.mix(4,W,1,1,1,1,'spread'),'A'),lab(g05b.mix(55,gor=1,br=1.),'B'),lab(g05b.mix(4,W,1,1,1,1,1),'B')],'kit/05 Gorilla Arms.jpg')
