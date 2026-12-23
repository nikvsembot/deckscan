# Hand-made textures: concrete with cracks and puddles, paper, wear, paint. No stock images.
import numpy as np, cv2
rng=np.random.default_rng(7)
def fbm(h,w,s,o=6,g=.5,seed=0):
    r=np.random.default_rng(seed); out=np.zeros((h,w),np.float32); a=1; t=0
    for i in range(o):
        k=max(2,s/2**i); n=r.random((int(h/k)+4,int(w/k)+4),np.float32); n=cv2.resize(n,None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC)[:h,:w]; out+=a*n; t+=a; a*=g
    return out/t
N=lambda a:(a-a.min())/(a.max()-a.min())
def ss(a,l,h): t=np.clip((a-l)/(h-l),0,1); return t*t*(3-2*t)
def cracks(h,w,n,seed,warp=60,wid=1.6):
    r=np.random.default_rng(seed); m=np.zeros((h,w),np.uint8); lab=cv2.Subdiv2D((0,0,w,h)); p=r.random((n,2))*[w-1,h-1]
    for x,y in p: lab.insert((float(x),float(y)))
    F,_=lab.getVoronoiFacetList([]); 
    for f in F:
        for i in range(len(f)):
            a,b=f[i],f[(i+1)%len(f)]
            if (hash((round(float(min(a[0],b[0]))),round(float(min(a[1],b[1])))))%100)<34: cv2.line(m,tuple(int(v) for v in a),tuple(int(v) for v in b),255,1)
    dx=(fbm(h,w,190,6,.5,seed+1)-.5)*warp*4; dy=(fbm(h,w,190,6,.5,seed+2)-.5)*warp*4; X,Y=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32))
    m=cv2.remap(m,(X+dx).astype(np.float32),(Y+dy).astype(np.float32),cv2.INTER_LINEAR); d=cv2.distanceTransform((m<60).astype(np.uint8),cv2.DIST_L2,5); wn=wid*(.3+1.9*fbm(h,w,240,4,.5,seed+3)); return np.exp(-(d/wn)**2),np.exp(-(d/(wn*5))**2)
def concrete(name,w,h,seed):
    big=N(fbm(h,w,520,4,.5,seed)); mid=N(fbm(h,w,90,7,.6,seed+5)); fine=N(fbm(h,w,7,3,.7,seed+9)); c1,c2=cracks(h,w,26,seed+20); s1,s2=cracks(h,w,70,seed+40,40,.7)
    pits=np.zeros((h,w),np.uint8); r=np.random.default_rng(seed)
    for _ in range(int(w*h/2600)): cv2.circle(pits,(int(r.integers(w)),int(r.integers(h))),int(r.choice([1,1,1,2,2,3,4])),int(r.integers(90,255)),-1,cv2.LINE_AA)
    pits=cv2.GaussianBlur(pits,(0,0),.8).astype(np.float32)/255*ss(mid,.35,.6)
    H=.55*big+.24*mid+.055*fine-.45*c1-.06*c2-.16*s1-.13*pits
    # where slabs broke off: a second, lower and rougher level
    brk=ss(N(fbm(h,w,300,7,.6,seed+60)),.66,.675); H-=brk*.10; H+=brk*.07*N(fbm(h,w,26,4,.6,seed+61))
    lvl=np.quantile(H,.30); pud=ss(lvl-H,-.012,.02); pud=cv2.GaussianBlur(pud,(0,0),1.1)
    agg=N(fbm(h,w,16,3,.6,seed+70)); t=np.dstack([.30*np.ones_like(H)]*3)
    base=(.62+.30*(mid-.5)+.55*(fine-.5)+.1*(big-.5)); col=base[...,None]*np.array([.232,.226,.222],np.float32)
    col*=1-.22*ss(N(fbm(h,w,210,7,.66,seed+80)),.5,.8)[...,None]                                    # damp stains
    rust=ss(N(fbm(h,w,260,7,.62,seed+90)),.60,.78)*ss(mid,.3,.7); col=col*(1-.62*rust[...,None])+rust[...,None]*.62*np.array([.165,.062,.040],np.float32)*(.6+.8*fine[...,None])
    col+=brk[...,None]*np.array([.03,.028,.024],np.float32)*(agg[...,None]*2-.4); col*=(1-.85*c1-.25*c2)[...,None]; col*=(1-.5*s1)[...,None]; col*=(1-.5*pits)[...,None]
    # leftover road paint, mostly worn away
    pt=np.zeros((h,w),np.uint8); q=int(min(w,h)*.045); cx,cy=w//2,h//2; L=int(min(w,h)*.40)
    if w>h: cv2.line(pt,(int(w*.20),cy),(int(w*.86),cy),255,max(6,q//4))
    else: cv2.line(pt,(int(w*.05),int(h*.42)),(int(w*.95),int(h*.42)),255,max(6,q//4))
    worn=pt.astype(np.float32)/255*ss(.55*mid+.45*fine,.46,.56)*(1-c1)*(1-brk); col=col*(1-.8*worn[...,None])+.8*worn[...,None]*np.array([.46,.40,.33],np.float32)*(.7+.5*fine[...,None])
    cv2.imwrite(f'tex/{name}-h.png',(np.clip(N(H),0,1)*65535).astype(np.uint16)); cv2.imwrite(f'tex/{name}-c.png',(np.clip(col[...,::-1],0,1)**(1/2.2)*255).astype(np.uint8)); cv2.imwrite(f'tex/{name}-p.png',(pud*255).astype(np.uint8))
concrete('L',2560,1440,3); concrete('P',1080,2280,12)
# paper: fibres + tooth; wear mask: rubbed edges, corners, scratches, one crease
h,w=880,630
def paper(seed):
    r=np.random.default_rng(seed); f=np.zeros((h,w),np.uint8)
    for _ in range(5200):
        x,y,a,l=r.integers(w),r.integers(h),r.random()*3.14,r.integers(5,17); cv2.ellipse(f,(int(x),int(y)),(int(l),int(max(1,l//5))),float(np.degrees(a)),0,int(r.integers(60,170)),int(r.integers(40,130)),1,cv2.LINE_AA)
    t=cv2.GaussianBlur(f,(0,0),.7).astype(np.float32)/255*.5+N(fbm(h,w,3,2,.7,seed))*.8+N(fbm(h,w,60,5,.6,seed+1))*.35; gx=cv2.Sobel(t,cv2.CV_32F,1,0,ksize=3); gy=cv2.Sobel(t,cv2.CV_32F,0,1,ksize=3); return t,np.clip(.5-(gx*.5+gy*.7)*.16,0,1)
def wear(seed):
    r=np.random.default_rng(seed); X,Y=np.meshgrid(np.arange(w),np.arange(h)); d=np.minimum(np.minimum(X,w-1-X),np.minimum(Y,h-1-Y)).astype(np.float32); cn=np.minimum.reduce([np.hypot(X-a,Y-b) for a in(0,w) for b in(0,h)]).astype(np.float32)
    n=N(fbm(h,w,34,7,.66,seed)); e=ss(n*.62+np.exp(-d/3.4)*.62+np.exp(-cn/26)*.42,.80,.92); s=np.zeros((h,w),np.uint8)
    for _ in range(30):
        x,y=r.random()*w,r.random()*h; a=r.normal(.5,.5)+(r.random()<.4)*1.5; l=r.gamma(2,38); cv2.line(s,(int(x),int(y)),(int(x+l*np.cos(a)),int(y+l*np.sin(a))),int(r.integers(30,130)),1,cv2.LINE_AA)
    s=s.astype(np.float32)/255*ss(N(fbm(h,w,20,4,.7,seed+3)),.35,.6); c=np.zeros((h,w),np.float32)
    if seed%2: y0=r.integers(int(h*.15),int(h*.4)); D=(Y-y0)-(X*.42)+(fbm(h,w,90,4,.5,seed+4)-.5)*18; c=np.exp(-(D/1.3)**2)*ss(X.astype(np.float32),w*.55,w*.9)*ss(N(fbm(h,w,9,3,.7,seed+5)),.2,.7)
    scuff=ss(N(fbm(h,w,120,7,.68,seed+7)),.66,.86)*N(fbm(h,w,4,2,.7,seed+8))*.13; return np.clip(np.maximum.reduce([e,s,c*.8,scuff]),0,1)
P,PL=paper(1); np.save('tex/paper.npy',PL)
for i in range(4): np.save(f'tex/wear{i}.npy',wear(10+i))
# worn paint patch for buttons/panels, stone speckle for the dice
def patch(name,w2,h2,seed,rough):
    X,Y=np.meshgrid(np.arange(w2),np.arange(h2)); d=np.minimum(np.minimum(X,w2-1-X),np.minimum(Y,h2-1-Y)).astype(np.float32); n=N(fbm(h2,w2,26,6,.66,seed)); f=N(fbm(h2,w2,5,3,.7,seed+1)); a=ss(d/rough+(n-.5)*1.5,.25,.42)*(1-.78*ss(n*.6+f*.4,.60,.67)*ss(18/(d+3),.1,.9)); g=.74+.34*f+.2*(n-.5); o=np.dstack([np.clip(g*255,0,255)]*3+[a*255]).astype(np.uint8); cv2.imwrite(f'tex/{name}.png',o)
patch('paint',480,150,5,11); patch('slab',700,460,9,12)
g=N(fbm(256,256,5,3,.7,4)); v=N(fbm(256,256,60,6,.62,6)); st=np.clip(.62+.5*(g-.5)+.55*(v-.5),0,1); r=np.random.default_rng(2); im=(st*255).astype(np.uint8)
for _ in range(240): cv2.circle(im,(int(r.integers(256)),int(r.integers(256))),int(r.choice([1,1,2])),int(r.choice([40,60,235])),-1,cv2.LINE_AA)
cv2.imwrite('tex/stone.png',cv2.GaussianBlur(im,(0,0),.6))
