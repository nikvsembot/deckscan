"Gorilla Arms: two huge steel hands burst out from behind the bottom corners (from the official close-up)"
import g05b
from g05b import *
WAY={'claw':dict(k=.41,ang=14,at=(4,786),thumb_in=False),'spread':dict(k=.41,ang=27,at=(8,776),thumb_in=True)}
def two(o,way='claw',br=1.):
    p=dict(WAY[way]); ti=p.pop('thumb_in'); at=p['at']; AL=0
    for s in(0,1):
        m=(s==0)==ti; o,a=hand(o,k=p['k'],ang=-p['ang'] if s else p['ang'],src=(600,330),at=(586-at[0] if s else at[0],at[1]),flip=False,mir=m,br=br); AL=np.maximum(AL,a)
    return o,AL
def mix(n,ws=(),mant=0,sw=0,kiro=0,fc=0,gor=None):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy()
    def on(o,t,al=None):
        d=np.clip(np.abs(t-e).max(2)*3,0,1); s=(ss(.25,.6,d) if al is None else np.clip(al*1.3,0,1)).astype(np.float32); s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((5,5)))
        gap=np.clip(G(cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),3.),0,1)[...,None]; o=o*(1-.9*gap); s=G(s,.8)[...,None]; return o*(1-s)+t*s+(scr(o,np.clip(t-e,0,1))-o)*(1-s)
    if kiro: o,al=big(o); AL=np.maximum(AL,al*.8)
    if fc: o,al=face(o,'B'); AL=np.maximum(AL,al*.6)
    if gor: t,al=two(e,gor); o=on(o,t,al); AL=np.maximum(AL,al*.85)
    if sw: t,al=satori(e); o=on(o,t,al); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): t,al=FN[ws[i]](e,i); o=on(o,t,al); AL=np.maximum(AL,al)
    if mant: o=on(o,blades(e,0))
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    C=[]
    for t,w in(('red','claw'),('white','claw'),('red','spread'),('white','spread')):
        g05b.tone(t); C.append(np.vstack([mix(55,gor=w)[250:],mix(4,['guts','night'],1,1,1,1,w)]))
    cv2.imwrite('v.jpg',(cv2.resize(np.hstack(C),None,fx=.45,fy=.45,interpolation=cv2.INTER_AREA)*255).astype(np.uint8),[1,93])
