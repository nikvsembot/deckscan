from kit import *
im=cv2.imread('guts_src.png').astype(np.float32)/255
def piece():
    l=im.max(2); m=(l>.055).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((9,9))); k,lab,st,_=cv2.connectedComponentsWithStats(m); m=np.isin(lab,[i for i in range(1,k) if st[i,4]>250]).astype(np.uint8)
    inv=1-m; k,lab,st,_=cv2.connectedComponentsWithStats(inv,connectivity=4); bg=lab[0,0]
    for i in range(1,k):
        x,y,w,h,a=st[i]
        if i!=bg and not (a>9000 or (540<x<600 and y>200 and a>900)): m[lab==i]=1
    a=G(m.astype(np.float32),1.6); a=ss(.35,.8,a); c=im.copy()
    # clean the soft picture: calm noise, then bring the edges back
    c=cv2.bilateralFilter(c,7,.06,3); d=c-G(c,2.2); c=np.clip(c+d*1.5+(c-G(c,9))*.35,0,1); return np.dstack([c,a])
PC=piece()
def gun(o,x,y,w,seed=6,br=1.0):
    p=PC; k=w/1280.; M=np.float32([[k,0,OX+x-52*k],[0,k,OY+y-58*k]]); q=cv2.warpAffine(p,M,(CW,CH),flags=cv2.INTER_AREA).clip(0,1); q=cv2.warpAffine(cv2.GaussianBlur(p,(0,0),.42/k),M,(CW,CH),flags=cv2.INTER_LINEAR).clip(0,1); a=q[...,3]; c=q[...,:3]
    l=c@V(.30,.42,.28); L=np.clip((l-.03)/.60,0,1); fine=L-G(L,1.6); wide=L-G(L,11); Lc=L/(1+.55*L)*1.30; T=np.clip(.60*Lc**1.45+wide*.22+fine*.95+.01,0,.90); r=ss(.02,.12,c[...,2]-np.maximum(c[...,0],c[...,1])); r=G(r,.6)[...,None]; st=(1-ss(.04,.14,c.max(2)-c.min(2)))[...,None]
    lo,mi,hi=V(.095,.062,.018),V(.74,.62,.17),V(1.,.97,.74); plo,pmi,phi=V(.09,.02,.11),V(.44,.17,.80),V(.86,.66,1.); slo,smi,shi=V(.055,.040,.030),V(.52,.44,.34),V(1.,.95,.86)
    def ramp(a_,b_,c_): t=T[...,None]; return np.where(t<.42,a_+(b_-a_)*(t/.42),b_+(c_-b_)*((t-.42)/.58))
    I=ramp(lo,mi,hi)*(1-r)+ramp(plo,pmi,phi)*r; I=I*(1-st*(1-r))+ramp(slo,smi,shi)*st*(1-r); dark=ss(.10,.0,L)[...,None]; I=I*(1-.75*dark)
    own=c*np.clip(.55+1.1*T,0,1.4)[...,None]; I=I*.80+own*V(1.15,.95,1.)*.20
    vy=np.clip((YY-(OY+y))/(305*k),0,1); I=I*(1.12-.30*vy)[...,None]; I=np.clip(I*(.88+.12*((YY%4)<2))[...,None]*1.22*br,0,1)
    e=np.clip(a-cv2.erode(a,np.ones((3,3))),0,1); up=np.clip(e*np.clip(a-np.roll(a,3,0)+.15,0,1),0,1); col=mi*(1-r)+pmi*r; o=o*(1-a[...,None])+I*a[...,None]; o=scr(o,(up*.5)[...,None]*V(1.,.97,.80)+(e*.25)[...,None]*col); g=I*a[...,None]; hot=np.clip(I-.62,0,1)*a[...,None]
    o=scr(o,G(hot,2.5)*.35+(G(g,5)*.55+G(g,18)*1.15+G(g,40)*.55)*(1-.80*a[...,None])); return np.clip(o,0,1)
def one1(n,*g): o=unit(n,*g) if g else over(table(),card(n)); return np.clip(gun(o,-27,836,640),0,1)
if __name__=='__main__':
    big=one1(4)[150:-190]; A=[one1(79,'mantis'),one1(55),one1(72),one1(46)]
    sm=np.hstack([cv2.resize(a[150:-190],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA) for a in A]); b=cv2.resize(big,None,fx=1.25,fy=1.25,interpolation=cv2.INTER_CUBIC).clip(0,1); W=sm.shape[1]; f=lambda t:cv2.copyMakeBorder(t,0,0,(W-t.shape[1])//2,W-t.shape[1]-(W-t.shape[1])//2,cv2.BORDER_REPLICATE)
    t=table()*0+V(.055,.045,.040); z=np.clip(gun(t,-216,200,1018),0,1)[OY+150:OY+500]; z=cv2.resize(z,None,fx=1.8,fy=1.8,interpolation=cv2.INTER_CUBIC).clip(0,1); 
    r=np.vstack([f(b),f(sm)]); cv2.imwrite('kit/17 Guts.jpg',(r*255).astype(np.uint8),[1,93]); print(r.shape)
