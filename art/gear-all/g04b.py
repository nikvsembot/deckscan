"Faceplate that lets the other gear stand out: dark glass, thin circuits in another colour, dark gap around everything in front"
import g04
from g04 import *
COL={'A':(V(1.,.62,.16),V(.95,.70,.35)),'B':(V(.12,.66,1.),V(.45,.82,1.)),'C':(V(.45,1.,.35),V(.65,1.,.6))}   # BGR: blue, gold, green
def face(o,k='B',sx=1.03,sy=1.06,cy=414,src=(517,628)):
    M=np.float32([[sx,0,OX+293-src[0]*sx],[0,sy,OY+cy-src[1]*sy]]); w=lambda t:cv2.warpAffine(t,M,(CW,CH),flags=cv2.INTER_CUBIC).clip(0,1); a=w(PA_); c=w(PC_); col,ed=COL[k]
    l=c@V(.3,.4,.3); body=np.clip(l*.26+.05,0,.28); g=c[...,1]; wh=np.clip((g-G(g,7))*3.0,0,1)+ss(.55,.95,c.min(2))*.35; sc=.80+.20*((YY%4)<2)
    im=((body[...,None]*col)+(np.clip(wh,0,1)*1.15)[...,None]*(col*.85+.12))*sc[...,None]; A_=a[...,None]; o=o*(1-.88*A_); o=scr(o,(im*A_).clip(0,1))
    e=np.clip(a-cv2.erode(a,np.ones((4,4))),0,1); return scr(o,(e*1.)[...,None]*ed+(G(e,7)*1.5)[...,None]*col),a*.8
def mix(n,ws=(),mant=0,sw=0,kiro=0,fc=0):
    o=table(); AL=np.zeros((CH,CW),np.float32); e=o.copy()
    if kiro: o,al=big(o); AL=np.maximum(AL,al*.8)
    if fc: o,al=face(o,fc); AL=np.maximum(AL,al*.6)
    def on(o,t,al=None):
        d=np.clip(np.abs(t-e).max(2)*3,0,1); s=(ss(.25,.6,d) if al is None else np.clip(al*1.3,0,1)).astype(np.float32); s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((5,5)))
        gap=np.clip(G(cv2.dilate(s,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))),3.),0,1)[...,None]; o=o*(1-.88*gap); s=G(s,.8)[...,None]; return o*(1-s)+t*s+(scr(o,np.clip(t-e,0,1))-o)*(1-s)
    if mant: o=on(o,blades(e,0))
    if sw: t,al=satori(e); o=on(o,t,al); AL=np.maximum(AL,al)
    for i in range(len(ws)-1,-1,-1): t,al=FN[ws[i]](e,i); o=on(o,t,al); AL=np.maximum(AL,al)
    return np.clip(lit(over(o,card(n)),AL),0,1)
if __name__=='__main__':
    import g19c
    lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,40,0,0,cv2.BORDER_REPLICATE)
    g19c.sheet2([lab(mix(79,mant=1,fc='B')),lab(mix(4,['guts','night'],1,1,0,'B'))],[lab(mix(55,fc='B',kiro=1)),lab(mix(72,['guts'],0,0,0,'B')),lab(mix(4,['zhuo','night'],1,1,0,'B')),lab(mix(99,['over','guts'],1,1,1,'B'))],'kit/04 Faceplate.jpg')
