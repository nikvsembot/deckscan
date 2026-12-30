import json,base64,io,numpy as np,cv2; from PIL import Image
from g06k import *
import g05b; g05b.tone('red')
D=json.load(open('bake/gear-looks.json'))['layers']
def lay(o,n):
    l=D[n]; im=np.asarray(Image.open(io.BytesIO(base64.b64decode(l['img'].split(',')[1]))).convert('RGBA')).astype(np.float32)/255; im=cv2.resize(im,(l['w'],l['h'])); x,y=l['x']+OX,l['y']+OY; a=im[...,3:]; o[y:y+l['h'],x:x+l['w']]=o[y:y+l['h'],x:x+l['w']]*(1-a)+im[...,2::-1]*a
def comp(n,names):
    o=table().astype(np.float32).copy()
    for k in sorted(names,key=lambda k:D[k]['z']): lay(o,k)
    return over(o,card(n))
G1=['jaw','mantis','guts-0','night-1','satori']; G2=['jaw','net-code','net-key','relic','relic-glitch','ber-spine','ber-core']; G3=['jaw','gor-two','zhuo-0','shield','shield-hit']; G4=[k for k in D if k not in('gor-one','adr-rush') and k not in('zhuo-0','zhuo-1','night-0','night-1','over-1','guts-0')]
A=[comp(4,G1),comp(72,G2),comp(46,G3),comp(99,G4)]; Bb=[mixj(4,mant=1,ws=['guts','night'],sw=1),mixj(72,rel=1,net=1,ber=1),mixj(46,gor='spread',ws=['zhuo'],sh=1),mixj(99,sh=1,rad=1,adr_=1,dead=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor='spread',sy=1)]
cv2.imwrite('v.jpg',(cv2.resize(np.vstack([np.hstack(Bb),np.hstack(A)]).astype(np.float32),None,fx=.48,fy=.48,interpolation=cv2.INTER_AREA).clip(0,1)*255).astype(np.uint8),[1,90])
