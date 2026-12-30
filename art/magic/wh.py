"Four Warhammer-mood game backgrounds, repainted from our own paintings (swamp, coast, table). Each: base + a light layer that pulses. python3 wh.py"
import cv2,numpy as np
S='/home/claude/deckscan/css/magic/'; G=lambda i,s:cv2.GaussianBlur(i,(0,0),s); V=lambda r,g,b:np.array([b,g,r],np.float32); scr=lambda a,b:1-(1-a)*(1-np.clip(b,0,1)); ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def load(n): return cv2.imread(S+n+'.webp').astype(np.float32)/255
def noise(h,w,sc,seed,oct_=5):
    r=np.random.RandomState(seed); o=np.zeros((h,w),np.float32); a=1.;t=0
    for k in range(oct_): q=max(2,int(sc/2**k)); o+=a*cv2.resize(r.rand(h//q+3,w//q+3).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC); t+=a; a*=.55
    return o/t
def lum(i): return i@V(.33,.45,.22)
def tone(l,stops):
    xs=[s[0] for s in stops]; return np.dstack([np.interp(l,xs,[s[1][c] for s in stops]) for c in range(3)]).astype(np.float32)
def calm(h,w,k=.55,P=False):
    y,x=np.mgrid[0:h,0:w].astype(np.float32); d=np.hypot((x/w-.5)/(.40 if not P else .55),(y/h-.5)/(.44)); return 1-k*(1-ss(.35,1.15,d))
def cracks(h,w,sc,seed,width=.012):
    "thin branching lines: where two noise fields meet"
    a=noise(h,w,sc,seed)-noise(h,w,sc,seed+50); b=noise(h,w,sc*.5,seed+7,3)-.5; f=np.abs(a+b*.12); return np.clip(1-f/width,0,1)
def necron(P):
    i=load('swamp'+('P' if P else 'W')); h,w=i.shape[:2]; l=np.clip(lum(i)*2.3,0,1)**.92; hsv=cv2.cvtColor(i,cv2.COLOR_BGR2HSV); det=np.clip((lum(i)-G(lum(i),3))*9,-.5,1)
    b=tone(np.clip(l+det*.16,0,1),[(0,V(.004,.012,.010)),(.25,V(.022,.055,.044)),(.5,V(.10,.17,.14)),(.78,V(.33,.43,.36)),(1,V(.72,.84,.70))])
    solid=ss(.34,.60,G(l,5)); edge=np.clip((G(lum(i),1.2)-G(lum(i),4))*-26-.25,0,1)*solid              # dark seams in the stones and roots carry light
    fog=ss(.42,.86,noise(h,w,420,3)*.6+noise(h,w,190,9)*.5)*(1-solid); gl=np.zeros((h,w,3),np.float32); gl+=(fog*.30)[...,None]*V(.10,.95,.30)
    seam=np.clip(edge*1.5,0,1)*.62; gl=scr(gl,seam[...,None]*V(.45,1.,.40)); gl=scr(gl,(G(seam,5)*1.1)[...,None]*V(.12,1.,.28)); gl=scr(gl,(G(seam,28)*1.3)[...,None]*V(.05,.75,.20))
    # the circuit pattern of the app's own Necron look, waking up under the water in patches
    c=cv2.resize(cv2.imread('/home/claude/wh/old_necron'+('P' if P else 'W')+'.png'),(w,h),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255; m=c[...,1]; m=np.clip((m-G(m,6))*26-.16,0,1)*(1-solid); m[:,-int(w*.02):]=0
    wake=ss(.40,.74,noise(h,w,380,23)*.7+noise(h,w,150,24)*.35); gl=scr(gl,(m*(.10+.9*wake))[...,None]*V(.50,1.,.52)); gl=scr(gl,(G(m*wake,6)*2.6)[...,None]*V(.06,.95,.26)); gl=scr(gl,(G(m*wake,30)*2.2)[...,None]*V(.03,.6,.16))
    return b,gl
def tyranid(P):
    i=load('swamp'+('P' if P else 'W'))[:,::-1].copy(); h,w=i.shape[:2]; l=np.clip(lum(i)*2.3,0,1)**.95; det=np.clip((lum(i)-G(lum(i),3))*9,-.5,1); solid=ss(.34,.60,G(l,5))
    flesh=noise(h,w,150,31); cell=np.abs(noise(h,w,90,41,4)-.5); ves=np.clip(1-cell/.018,0,1)*ss(.4,.65,flesh)
    b=tone(np.clip(l+det*.2+(flesh-.5)*.20*(1-solid),0,1),[(0,V(.020,.006,.030)),(.25,V(.085,.028,.105)),(.5,V(.25,.085,.24)),(.78,V(.60,.36,.46)),(1,V(.96,.84,.70))])
    b=scr(b,(ves*(1-solid)*.42)[...,None]*V(.75,.12,.42)); shine=np.clip((G(flesh,2)-G(flesh,9))*16,0,1)*(1-solid); b=scr(b,(shine*.16)[...,None]*V(.9,.6,1.))
    r=np.random.RandomState(8); pod=np.zeros((h,w),np.float32); core=pod.copy(); yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
    for _ in range(30):
        x,y,q=r.rand()*w,r.rand()*h,r.uniform(7,24)*(1.2 if P else 1.)
        if abs(x/w-.5)<.30 and abs(y/h-.5)<.34: q*=.45
        d=np.hypot(xx-x,(yy-y)*1.15)/q; pod=np.maximum(pod,ss(1.05,.75,d)); core=np.maximum(core,np.exp(-(d/.62)**2))
    rim=np.clip(pod-ss(.55,.95,core),0,1); b=b*(1-.6*pod[...,None]); b=scr(b,(rim*.5)[...,None]*V(.75,.32,.55)); gl=(core*.9)[...,None]*V(.78,1.,.25); gl=scr(gl,(G(core,16)*1.0)[...,None]*V(.45,.85,.12)); gl=scr(gl,(G(ves*(1-solid),6)*.35)[...,None]*V(.8,.1,.7)); return b,gl
def chaos(P):
    i=load('coast'+('P' if P else 'W')); h,w=i.shape[:2]; hsv=cv2.cvtColor(i,cv2.COLOR_BGR2HSV); H,Sa=hsv[...,0],hsv[...,1]; l=np.clip(lum(i)*1.9,0,1); det=np.clip((lum(i)-G(lum(i),3))*9,-.5,1)
    sea=ss(.03,.10,G(i[...,0]-i[...,2],2.5)); sea=ss(.3,.7,G(sea,4)); x=np.mgrid[0:h,0:w][1]/w; sea=sea*ss(.45,.62,x)
    b=tone(np.clip(l+det*.16,0,1),[(0,V(.012,.006,.006)),(.3,V(.055,.026,.022)),(.55,V(.16,.070,.050)),(.8,V(.44,.18,.10)),(1,V(.95,.55,.28))])
    n=noise(h,w,130,61); ll=np.clip(l*1.15+(n-.5)*.7,0,1); lava=tone(ll,[(0,V(.10,.012,.004)),(.30,V(.42,.045,.008)),(.5,V(.90,.20,.02)),(.72,V(1.,.55,.08)),(1,V(1.,.93,.55))]); b=b*(1-sea[...,None])+lava*sea[...,None]
    land=1-sea; cr=cracks(h,w,330,71,.0125)*ss(.40,.62,noise(h,w,260,81))+cracks(h,w,150,91,.010)*.6*ss(.5,.7,noise(h,w,260,82)); cr=np.clip(cr,0,1)*land*ss(.0,.2,1-np.clip(l-.75,0,1)*3)
    b=b*(1-.75*np.clip(G(cr,5)*2,0,1)[...,None]*land[...,None]); gl=cr[...,None]*V(1.,.62,.16); gl=scr(gl,(G(cr,4)*1.3)[...,None]*V(1.,.24,.03)); gl=scr(gl,(G(cr,24)*1.5)[...,None]*V(.75,.07,.01)); gl=scr(gl,(G(sea*ll,34)*1.0*(1-sea*.6))[...,None]*V(1.,.22,.02)); return b,gl
def imperium(P):
    i=load('table'+('P' if P else 'W')); h,w=i.shape[:2]; hsv=cv2.cvtColor(i,cv2.COLOR_BGR2HSV); l=np.clip(lum(i)*2.,0,1); j=np.clip((i/1.)**.72*1.12,0,1)
    # the things on the desk keep their own colours: outlines traced on the picture (994 wide)
    HW,WW=956,1698; k=WW/994.; mk=np.zeros((HW,WW),np.uint8); pg=lambda L:cv2.fillPoly(mk,[np.int32(np.array(L)*k)],255,cv2.LINE_AA); ci=lambda x,y,q:cv2.circle(mk,(int(x*k),int(y*k)),int(q*k),255,-1,cv2.LINE_AA)
    ci(41,45,97); ci(102,512,31); ci(157,548,25); pg([(690,0),(692,12),(720,28),(752,45),(748,93),(790,104),(830,112),(826,120),(842,134),(945,158),(958,186),(976,213),(994,209),(994,0)]); pg([(803,422),(818,398),(860,382),(994,350),(994,560),(824,560),(812,480)])
    f=cv2.resize(cv2.imread(S+'tableW.webp'),(WW,HW)).astype(np.float32)/255; hs=cv2.cvtColor(np.clip(f**.6,0,1),cv2.COLOR_BGR2HSV); herb=np.zeros_like(mk); cv2.fillPoly(herb,[np.int32(np.array([(0,300),(45,300),(135,340),(138,460),(100,482),(70,560),(0,560)])*k)],255); hb=((hs[...,1]<.40)|(lum(f)>.20)).astype(np.float32)*(herb>0); hb=ss(.35,.65,G(cv2.morphologyEx(hb,cv2.MORPH_CLOSE,np.ones((7,7))),1.6)); M=np.maximum(G(mk.astype(np.float32)/255,1.1),hb).astype(np.float32)
    if P:
        T=np.zeros((h,w),np.float32); rr=ss(w*.40,w*.60,np.arange(w))[None]; sq=M[:,:w]*(1-rr)+M[:,WW-w:]*rr; T[:460]=sq[:460]; T[h-540:]=np.maximum(T[h-540:],sq[HW-540:]); M=T
    wood=1-M
    cloth=tone(np.clip(l*1.1,0,1),[(0,V(.010,.016,.040)),(.3,V(.030,.050,.115)),(.6,V(.085,.125,.24)),(1,V(.40,.42,.50))]); y,x=np.mgrid[0:h,0:w].astype(np.float32)
    # damask woven into the cloth
    u,v=(x%120)/60-1,(y%160)/80-1; u2,v2=((x+60)%120)/60-1,((y+80)%160)/80-1; D=lambda a,c:np.exp(-((np.abs(a)+np.abs(c)-.55)/.05)**2)+np.exp(-((np.hypot(a,c*1.3)-.26)/.05)**2)+np.exp(-((np.abs(a*c)-.06)/.018)**2)*(np.hypot(a,c)<.95)*.5
    dm=np.clip(D(u,v)+D(u2,v2),0,1); cloth=scr(cloth,(G(dm,.8)*.085)[...,None]*V(1.,.80,.42)); b=j*(1-wood[...,None])+cloth*wood[...,None]; shd=G(M,16)*(1-M); b=b*(1-.72*shd[...,None])
    c=(w*.028,h*.030) if not P else None
    # the candle: brightest warm spot in the top left corner
    q=np.zeros((h,w),np.float32); fy,fx=int(h*.36),int(w*(.18 if not P else .34)); sub=G(lum(j),9)[:fy,:fx]; cy,cx=np.unravel_index(sub.argmax(),sub.shape); d=np.hypot(x-cx,y-cy)
    gl=(np.exp(-d/(h*(.060 if not P else .032)))*.95)[...,None]*V(1.,.80,.42); gl=scr(gl,(np.exp(-d/(h*(.46 if not P else .25)))*.50)[...,None]*V(1.,.52,.16)); return b,gl,(cx/w,cy/h)
def grade(b,gl,P,k):
    h,w=b.shape[:2]; c=calm(h,w,k,P)[...,None]; r=np.random.RandomState(1); gr=(G(r.rand(h,w).astype(np.float32),.7)-.5)[...,None]*.035; return np.clip(b*c+gr*b.mean(2,keepdims=True)**.5,0,1),np.clip(gl*(c*.75+.25*c*c),0,1)
if __name__=='__main__':
    out=[]
    for n,f,k in(('necron',necron,.40),('tyranid',tyranid,.55),('chaos',chaos,.42),('imperium',imperium,.38)):
        for P in(0,1):
            R=f(P); b,g=grade(R[0],R[1],P,k); print(n,'WP'[P],b.shape,round(float(b.mean()*255),1),R[2:]); np.savez_compressed(f'{n}{"WP"[P]}.npz',b=b.astype(np.float16),g=g.astype(np.float16)); cv2.imwrite(f'{n}{"WP"[P]}.png',(scr(b,g).clip(0,1)*255).astype(np.uint8))
        out.append(cv2.resize(cv2.imread(f'{n}W.png'),(990,557)))
    cv2.imwrite('/tmp/w.jpg',np.vstack([np.hstack(out[:2]),np.hstack(out[2:])]),[1,92]); cv2.imwrite('/tmp/wp.jpg',np.hstack([cv2.resize(cv2.imread(f'{n}P.png'),(480,853)) for n in('necron','tyranid','chaos','imperium')]),[1,92])
