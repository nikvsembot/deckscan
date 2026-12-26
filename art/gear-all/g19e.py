import g20k
from g20k import *; import g19b
NP=gunpiece(g19b.PN,True)
def night4(o,s,a=(448,96),b=(512,-196)):
    f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); return blit(o,NP,np.array(simil((1000,150),(40,140),X(*f(a)),X(*f(b)),not s)),9)
def zhuo3(o,s,w=1130,ang=-71,mz=(545,-215)):
    f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); t=math.radians(ang); u=np.array([math.cos(t),math.sin(t)]); b=np.array(mz,float); a=b-u*w; return blit(o,ZG,np.array(simil((19,250),(1301,240),X(*f(a)),X(*f(b)),bool(s))),6)
FN['night']=night4; FN['zhuo']=zhuo3
if __name__=='__main__':
    from g19c import sheet2
    A=mix(79,['night'],1); B=mix(79,['zhuo'],1); cv2.imwrite('v.jpg',(np.hstack([t[60:760,300:] for t in(A,B)])*255).astype(np.uint8),[1,94])
    sheet2([A,mix(4,['night','guts'],1)],[mix(55,['night']),mix(72,['zhuo','night'],1),mix(46,['over','night'],sw=1),mix(99,['night'],1)],'kit/19 Dying Night.jpg')
    sheet2([B,mix(4,['zhuo','over'],1)],[mix(55,['zhuo']),mix(72,['guts','zhuo'],1),mix(46,['zhuo','night'],sw=1),mix(99,['zhuo'],1)],'kit/18 Zhuo.jpg')
