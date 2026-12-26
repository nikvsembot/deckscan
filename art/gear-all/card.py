import sys; sys.path.insert(0,'.')
import fit
from fit import *
import os as _os
OX,OY,_B=(250,int(_os.environ.get("TOP","270")),400) if _os.environ.get("KIT") else (270,190,150); CW,CH=586+2*OX,818+OY+_B
fit.W,fit.H=CW,CH; fit.yy,fit.xx=np.mgrid[0:CH,0:CW].astype(np.float32); YY,XX=fit.yy,fit.xx
A=np.zeros((818,586),np.float32); r=30
cv2.rectangle(A,(r,3),(585-r,814),1,-1); cv2.rectangle(A,(3,r),(582,817-r),1,-1)
for x in(r+3,582-r): 
    for y in(r+3,814-r): cv2.circle(A,(x,y),r,1,-1,cv2.LINE_AA)
A=G(A,.8); CA=np.zeros((CH,CW),np.float32); CA[OY:OY+818,OX:OX+586]=A
def table():
    d=np.hypot((XX-CW/2)/CW,(YY-CH/2)/CH); return np.clip(V(.085,.060,.055)*(1.5-1.3*d)[...,None],0,1)
def card(n):
    c=np.zeros((CH,CW,3),np.float32); c[OY:OY+818,OX:OX+586]=cv2.resize(C[IDS[n]],(586,818),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255; return np.clip(c,0,1)
def over(o,c): sh=G(np.roll(CA,10,0),16)*.7; o=o*(1-sh[...,None]*(1-CA)[...,None]); return o*(1-CA[...,None])+c*CA[...,None]
