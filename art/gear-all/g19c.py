from g19b import *
import g19
def night(o,s):
    a,b=(503,172),(658,-178); 
    if s: a,b=(586-a[0],a[1]),(586-b[0],b[1])
    return pis(o,a,b,not s)
g19.WP['night']=night
def blades_short(o):
    p,a,b,hg=Q['mantis']
    for s in(0,1): f=(lambda q:(586-q[0],q[1])) if s else (lambda q:q); o=hol(o,p,simil(hg,b,X(*f((-78,812))),X(*f((-66,205))),bool(s)),seed=5+s)
    return o
_low=g19.blades_low
def back(n,ws,mantis=False,sw=False): g19.blades_low=blades_short if 'night' in ws else _low; return g19.back(n,ws,mantis,sw)
def sheet2(bigs,S,fn):
    B=[cv2.resize(b[40:-170],None,fx=.95,fy=.95,interpolation=cv2.INTER_AREA) for b in bigs]; sm=[cv2.resize(a[:-170],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) for a in S]; b=np.hstack(B); s=np.hstack(sm); W=max(b.shape[1],s.shape[1]); f=lambda t:cv2.copyMakeBorder(t,0,0,(W-t.shape[1])//2,W-t.shape[1]-(W-t.shape[1])//2,cv2.BORDER_REPLICATE); r=np.vstack([f(b),f(s)]); cv2.imwrite(fn,(r.clip(0,1)*255).astype(np.uint8),[1,93]); print(r.shape)
if __name__=='__main__': sheet2([back(4,['night']),back(79,['night','guts'],True)],[back(55,['guts','night']),back(72,['zhuo','night']),back(46,['night','guts'],sw=True),back(99,['night'],True)],'kit/19 Dying Night.jpg')
