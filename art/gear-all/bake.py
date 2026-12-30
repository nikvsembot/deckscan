"Every OK'd gear look as its own see-through layer for the game: draw it on black and on white, solve colour and alpha. One pack file, private (official pictures inside), never in the public repo."
import g06k,sys,json,base64,os
from g06k import *
import g02,g05b,g05c,g10,g11,g15
g05b.tone('red'); B=lambda:np.zeros((CH,CW,3),np.float32); W=lambda:np.ones((CH,CW,3),np.float32)
def direct(f):
    b,w=f(B()),f(W()); b=b[0] if isinstance(b,tuple) else b; w=w[0] if isinstance(w,tuple) else w; return b,np.clip((w-b).mean(2),0,1)
def on_(f,r=17):
    x=f(B()); x,al=x[:2]; gp=np.clip(G(cv2.dilate(al.astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(r,r))),3.),0,1); q=np.clip(al*1.3,0,1); return x,(1-.92*gp)*(1-q)
def bl(o):
    b=blades(B(),0); d=np.clip(b.max(2)*3,0,1); return b,cv2.morphologyEx(ss(.25,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((5,5)))
grey=np.repeat((.45+.25*G(np.random.RandomState(2).rand(CH,CW).astype(np.float32),3)[...,None]*0+.30*cv2.resize(np.random.RandomState(2).rand(60,40).astype(np.float32),(CW,CH),interpolation=cv2.INTER_CUBIC)[...,None]-.15).clip(0,1),3,2)*CA[...,None]
# name: (z, how). z = the order in the mixer
L={'adr-rush':(2,lambda:direct(rush)),'adr-splash':(3,lambda:direct(splash)),'kiro':(4,lambda:direct(big)),'relic-glitch':(5,lambda:direct(lambda o:glitch(o,grey))),'net-code':(6,lambda:direct(matrix)),
 'shield':(7,lambda:direct(shield)),'jaw':(8,lambda:on_(lambda o:jawm(o,'M'))),'ber-spine':(9,lambda:on_(spine)),'tube':(10,lambda:direct(tube)),'face':(11,lambda:direct(lambda o:face(o,'B'))),
 'dead':(12,lambda:direct(heal)),'rad':(13,lambda:direct(lambda o:octant(light(o)))),'adr':(14,lambda:on_(adr)),'shield-hit':(15,lambda:direct(hit)),'sandy':(16,lambda:on_(dock)),
 'gor-one':(17,lambda:on_(lambda o:hand(o,k=.82,at=(302,300),br=1.),15)),'gor-two':(17,lambda:on_(lambda o:two(o,'spread'),15)),'satori':(18,lambda:on_(satori,15)),
 **{f'{w}-{i}':(20-i,(lambda w,i:lambda:on_(lambda o:FN[w](o,i),15))(w,i)) for w in('guts','zhuo','night','over') for i in(0,1)},
 'net-key':(21,lambda:on_(lambda o:key(o,**SPOT))),'ber-core':(22,lambda:on_(core)),'relic':(23,lambda:on_(lambda o:place(o,(-62,846),(652,846)))),'wire':(24,lambda:direct(wire)),'mantis':(25,lambda:on_(bl))}
def solve(F,T):
    F=np.clip(F,0,1); a=np.maximum(1-T,F.max(2)); hole=1-CA*(1-0); a=a*np.where(CA>.98,0,1)                     # nothing is ever drawn over the card itself
    a=np.where(a<.012,0,a); c=np.where(a[...,None]>0,F/np.maximum(a,.01)[...,None],0).clip(0,1); return np.dstack([c,a]).astype(np.float32)
if __name__=='__main__':
    print(OX,OY,CW,CH); os.makedirs('bake',exist_ok=True); names=sys.argv[1:] or list(L)
    for n in names:
        F,T=L[n][1](); im=solve(F,T); np.save(f'bake/{n}.npy',im.astype(np.float16)); ys,xs=np.where(im[...,3]>.02); print(n,L[n][0],(xs.min()-OX,ys.min()-OY,xs.max()-OX,ys.max()-OY) if len(ys) else 'EMPTY',flush=True)
