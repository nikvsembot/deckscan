"Arasaka Emergency Radioport: the two orange-red call screens from its card open out of the top right and the bottom left corner of the whole card"
import g12
from g12 import *
_l=cv2.imread('logo_src.png').astype(np.float32); print('logo',_l.shape); _k=_l.shape[1]/1521
LG=ss(60,130,_l[...,2]-_l[...,1])[int(312*_k):int(480*_k),int(58*_k):int(1464*_k)].astype(np.float32); TREE=LG[:,:int(164*_k)]
def fit(m,img,x,y,w):
    h=int(round(w*img.shape[0]/img.shape[1])); t=cv2.resize(img,(int(w),h),interpolation=cv2.INTER_AREA); m[y:y+h,x:x+int(w)]=np.maximum(m[y:y+h,x:x+int(w)],t); return h
def bar(m,x0,y0,x1,y1,v=1.,cut=0):
    p=np.array([(x0,y0),(x1-cut,y0),(x1,min(y1,y0+cut)),(x1,y1),(x0,y1)],np.int32); t=np.zeros_like(m); cv2.fillPoly(t,[p],v,cv2.LINE_AA); np.maximum(m,t,out=m)
def screen1():
    "720x460: thick bars, text lines, logo box (as on the card, the box on the outer side so that guns do not hide it)"
    m=np.zeros((460,720),np.float32); g=np.zeros_like(m); bar(g,0,0,720,460)
    bar(m,20,14,706,44,1,18); bar(m,20,66,400,94,1,16)
    for i,w in enumerate((330,300,344,250,330,290)): bar(m,20,122+i*34,20+w,136+i*34,.9)
    bar(m,20,352,400,358,.9); bar(m,20,384,250,408,1); bar(m,270,384,400,408,.6); bar(m,8,436,712,443,1); bar(m,700,60,707,180,1)
    b=np.array([(424,66),(664,66),(686,88),(686,410),(424,410)],np.int32); cv2.polylines(m,[b],True,1.,5,cv2.LINE_AA); fit(m,TREE,466,96,180); fit(m,LG[:,int(164*_k):],444,320,222); return m,g
def screen2():
    "640x520: header, lines, logo, barcode, foot line, the two double bars at the side"
    m=np.zeros((520,640),np.float32); g=np.zeros_like(m); bar(g,0,0,640,520); r=np.random.RandomState(3)
    bar(m,16,14,560,30,1,10)
    for i in range(5): bar(m,16,52+i*18,150,61+i*18,.9); bar(m,160,52+i*18,230-(i%2)*22,61+i*18,.8)
    for i in range(5): bar(m,262,52+i*18,(520,470,540,430,500)[i],61+i*18,.8)
    for i,w in enumerate((250,190,286,120)): bar(m,16,168+i*18,16+w,175+i*18,.8)
    x=16
    while x<560: w=int(r.choice([4,6,9,14,20])); bar(m,x,256,min(x+w,566),400,1); x+=w+int(r.choice([5,7,10]))
    bar(m,16,412,566,438,.95); bar(m,8,492,632,498,1)
    for x in (590,612): bar(m,x,60,x+13,300,1); bar(m,x+3,300,x+6,496,1)
    return m,g
S1_,G1_=screen1(); S2_,G2_=screen2(); OR=V(.10,.24,1.)
def show(o,m,g,quad,k=1.):
    h,w=m.shape; q=np.float32([X(*p) for p in quad]); f=lambda t,dx=0:cv2.warpPerspective(t,cv2.getPerspectiveTransform(np.float32([(0,0),(w,0),(w,h),(0,h)]),q+np.float32([dx,0])),(CW,CH),flags=cv2.INTER_AREA)
    m=G(m,.8); a=f(m); gl=f(g); y,mg=f(m,-3.),f(m,3.); sc=(.82+.18*((YY%4)<2))
    o=o*(1-.80*gl[...,None])+gl[...,None]*V(.075,.035,.15); c=a[...,None]*V(.08,.17,.98)*sc[...,None]; c=np.maximum(c,np.clip(y-a,0,1)[...,None]*V(.10,.85,1.)*.9); c=np.maximum(c,np.clip(mg-a,0,1)[...,None]*V(.85,.10,.95)*.9); o=scr(o,(c*k).clip(0,1)); o=scr(o,(np.clip(a-.6,0,1)*.12)[...,None]*V(.3,.8,1.)); o=scr(o,(G(a,9)*.38)[...,None]*OR); o=scr(o,(G(gl,24)*(1-gl)*.35)[...,None]*OR); return o,gl
Q1=[(425,-118),(786,-292),(822,-52),(470,96)]; Q2=[(-160,668),(172,804),(150,1086),(-190,912)]
def beam(o,frm,to):
    m=np.zeros((CH,CW),np.float32); cv2.fillPoly(m,[np.int32([X(*frm),X(*to[0]),X(*to[1])])],1.,cv2.LINE_AA); return scr(o,(G(m,3)*.10)[...,None]*OR)
def radio(o): o,a=show(o,S1_,G1_,Q1); o,b=show(o,S2_,G2_,Q2); return o,np.maximum(a,b)
def mixd(n,rad=1,adr_=0,ber=0,tub=0,net=0,rel=0,wire_=0,mant=0,kiro=0,fc=0,**k):
    "from back: speed blur, Kiroshi, glitch, code matrix, spine, tube, Faceplate, hands and weapons, key, core, relic, wire, blades, card"
    e=table(); cc=card(n); g=e.copy(); AL=np.zeros((CH,CW),np.float32)
    def on(o,x,al): gp=np.clip(G(cv2.dilate(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),3.),0,1)[...,None]; q=np.clip(al*1.3,0,1)[...,None]; return o*(1-.92*gp)*(1-q)+x*q+np.clip(x-e,0,1)*(1-q)
    if adr_ and not (kiro or fc): g=rush(g)
    if adr_: g=splash(g)[0]
    if kiro: g,a=big(g); AL=np.maximum(AL,a*.6)
    if rel: g,_=glitch(g,cc)
    if net: g=matrix(g)
    if ber: c,a=spine(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a*.8)
    if tub: g,a=tube(g); AL=np.maximum(AL,a*.6)
    if fc: g=layer(g,mix(n,fc=1),e,cc)
    if rad: c,a=radio(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)
    if adr_: c,a=adr(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)
    if k: g=layer(g,mix(n,**k),e,cc)
    if net: c,a=key(e.copy(),**SPOT); g=on(g,c,a); AL=np.maximum(AL,a)
    if ber: c,a=core(e.copy()); g=on(g,c,a); AL=np.maximum(AL,a)
    if rel: c,a=place(e.copy(),(-62,846),(652,846)); g=on(g,c,a); AL=np.maximum(AL,a)
    if wire_: g,_=wire(g)
    if mant: b=blades(e.copy(),0); d=np.clip(np.abs(b-e).max(2)*3,0,1); g=on(g,b,cv2.morphologyEx(ss(.25,.6,d).astype(np.float32),cv2.MORPH_CLOSE,np.ones((5,5))))
    f=lit(over(g,cc),AL); return np.clip(edge_red(f) if rel else f,0,1)
def with_card(sheet,cardpng,w=640):
    "adds the real Gear card at the left of the sample sheet, for comparing"
    f=cv2.imread(sheet); c=cv2.imread(cardpng); c=cv2.resize(c,(w,int(c.shape[0]*w/c.shape[1])),interpolation=cv2.INTER_AREA); p=np.zeros((f.shape[0],w+90,3),np.uint8); p[:]=(20,14,12); y=300; p[y:y+c.shape[0],50:50+w]=c; cv2.putText(p,'THE GEAR CARD',(50,y-36),cv2.FONT_HERSHEY_DUPLEX,1.5,(225,225,225),2,cv2.LINE_AA); cv2.putText(p,'ON OUR UNITS  >',(50,y+c.shape[0]+80),cv2.FONT_HERSHEY_DUPLEX,1.5,(225,225,225),2,cv2.LINE_AA); cv2.imwrite(sheet,np.hstack([p,f]),[cv2.IMWRITE_JPEG_QUALITY,92])
if __name__=='__main__':
    import g19c
    g05b.tone('red'); lab=lambda t:cv2.copyMakeBorder(t.astype(np.float32),0,110,0,0,cv2.BORDER_REPLICATE); F='kit/13 Arasaka Emergency Radioport.jpg'
    A=mixd(79,mant=1); r=over(blades(table(),0),card(79)); D=np.abs(A-r).max(2); bl=np.abs(r-over(table(),card(79))).max(2)>.3; print('blades changed',int((D[bl]>.15).sum()),'of',int(bl.sum()))
    g19c.sheet2([lab(mixd(79)),lab(mixd(4,mant=1,ws=['guts','night'],sw=1))],[lab(mixd(55,mant=1,adr_=1)),lab(mixd(72,rel=1,net=1,ber=1)),lab(mixd(46,ws=['zhuo'],kiro=1,fc=1,wire_=1)),lab(mixd(99,adr_=1,ber=1,tub=1,rel=1,net=1,wire_=1,mant=1,ws=['over','guts'],sw=1,kiro=1,fc=1,gor=1))],F)
    gc=cv2.imread('radcard_src.png'); k=gc.shape[1]/1521; cv2.imwrite('radcard.png',gc[:int(716*k),:int(513*k)]); with_card(F,'radcard.png')
