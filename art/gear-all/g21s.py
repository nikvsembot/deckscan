from g21 import *
import g19c
from kit import blades
A=mix(79,[],1,1,up=0); B=mix(79,[],1,1,up=1)
r=over(blades(table(),0),card(79)); print('blade area diff',float(np.abs(A-r)[:,:OX-30].max()),float(np.abs(A-r)[:,OX+586+30:].max()))
def lab(t,s): t=cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE); t=(t*255).astype(np.uint8).copy(); cv2.putText(t,s,(60,130),cv2.FONT_HERSHEY_DUPLEX,3.2,(10,238,252),6,cv2.LINE_AA); return t.astype(np.float32)/255
S=[mix(4,['guts','night'],0,1,up=0),mix(72,['zhuo','over'],1,1,up=0),mix(46,['guts','night'],0,1,up=1),mix(99,['zhuo','over'],1,1,up=1)]
g19c.sheet2([lab(A,'A'),lab(B,'B')],[lab(S[0],'A'),lab(S[1],'A'),lab(S[2],'B'),lab(S[3],'B')],'kit/21 Satori.jpg')
