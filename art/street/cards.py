# Printed cards: ink on black-core card stock, slightly off-register, rubbed at the edges.
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
import sys, io
from fontTools.ttLib import TTFont
def F(pkg,f,out):
    t=TTFont(f'pkg-fontsource-{pkg}/files/{f}'); t.flavor=None; t.save(out); return out
B7=F('barlow-condensed','barlow-condensed-latin-700-normal.woff','tex/b7.ttf'); B6=F('barlow-condensed','barlow-condensed-latin-600-normal.woff','tex/b6.ttf'); TY=F('special-elite','special-elite-latin-400-normal.woff','tex/ty.ttf')
W,H=630,880; PL=np.load('tex/paper.npy'); INK=np.array([24,21,20],np.float32); PAPER=np.array([222,212,193],np.float32)
COL={'red':(178,38,30),'blue':(38,86,128),'green':(46,108,82),'yellow':(196,146,36),'bone':(206,192,164)}
def ink(path,col,seed,size):
    """Portrait -> two-colour print: brushy black plate, halftone colour plate, a little out of register."""
    a=cv2.imread(path); a=cv2.resize(a,size,interpolation=cv2.INTER_AREA); g=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32)/255; g=cv2.createCLAHE(3.2,(6,6)).apply((g*255).astype(np.uint8)).astype(np.float32)/255
    h,w=g.shape; rr=np.random.default_rng(seed); nz=cv2.GaussianBlur(rr.random((h,w),np.float32),(0,0),1.3); nz=(nz-nz.mean())/nz.std(); br=cv2.GaussianBlur(rr.random((h,w),np.float32),(0,0),sigmaX=9,sigmaY=1.1); br=(br-br.mean())/br.std()
    d=cv2.GaussianBlur(g,(0,0),1.1)-.975*cv2.GaussianBlur(g,(0,0),2.4); line=np.clip((.018-d)*26+nz*.12,0,1)*(cv2.GaussianBlur(np.abs(cv2.Laplacian(g,cv2.CV_32F,ksize=3)),(0,0),1.5)>.035)
    blk=np.clip((.30-g+br*.05+nz*.025)*9,0,1); K=np.clip(np.maximum(blk,line*.85),0,1)
    Y,X=np.mgrid[0:h,0:w].astype(np.float32); an=.42; u=(X*np.cos(an)+Y*np.sin(an))/3.4; v=(-X*np.sin(an)+Y*np.cos(an))/3.4; dot=(np.cos(u*np.pi)*np.cos(v*np.pi)*.5+.5); tone=np.clip(1.02-g*1.12,0,1); C=np.clip((tone-dot*.86+.10)*4.5,0,1)*.93; C=np.roll(C,(2,-3),(0,1)); C*=np.clip(1.0-.35*(nz>1.25),0,1)
    p=np.ones((h,w,3),np.float32)*PAPER; c=np.array(col,np.float32); p=p*(1-C[...,None])+C[...,None]*c*(.92+.05*br[...,None]); return p*(1-K[...,None]*.96)+INK*K[...,None]*.96
def finish(im,seed,edge=(196,184,164)):
    a=np.asarray(im).astype(np.float32); w=np.load(f'tex/wear{seed%4}.npy')
    if seed%3==0: w=w[:,::-1]
    if seed%5>2: w=w[::-1]
    r=np.random.default_rng(seed); g=cv2.GaussianBlur(r.random((H,W),np.float32),(0,0),.7); g=(g-g.mean())/g.std(); a=a*(1+.040*g[...,None]); a=np.clip((a-128)*.93+124,0,255)   # ink never prints full black
    a=a*(1-w[...,None]*.9)+w[...,None]*.9*np.array(edge,np.float32)*(.86+.1*g[...,None]); a=a*(.80+.40*PL[...,None])
    m=np.zeros((H*2,W*2),np.uint8); cv2.rectangle(m,(28,2),(W*2-29,H*2-3),255,-1); cv2.rectangle(m,(2,28),(W*2-3,H*2-29),255,-1); [cv2.circle(m,c,27,255,-1) for c in ((29,29),(W*2-30,29),(29,H*2-30),(W*2-30,H*2-30))]; m=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA)
    return Image.fromarray(np.dstack([np.clip(a,0,255).astype(np.uint8),m]),'RGBA')
def sheet(): return Image.fromarray((np.ones((H,W,3),np.float32)*INK).astype(np.uint8))
def txt(d,xy,s,f,sz,fill,anchor='la',sp=0):
    f=ImageFont.truetype(f,sz)
    if not sp: d.text(xy,s,font=f,fill=fill,anchor=anchor); return
    x,y=xy
    for ch in s: d.text((x,y),ch,font=f,fill=fill,anchor='l'+anchor[1]); x+=f.getlength(ch)+sp
def wrap(d,s,f,sz,w):
    f=ImageFont.truetype(f,sz); out=[]; l=''
    for t in s.split():
        if f.getlength(l+' '+t)>w and l: out.append(l); l=t
        else: l=(l+' '+t).strip()
    return out+[l]
def front(o):
    c=COL[o['col']]; im=sheet(); d=ImageDraw.Draw(im); P=tuple(int(v) for v in PAPER); K=tuple(int(v) for v in INK)
    if o['t']=='u': A=(28,28,602,566)
    elif o['t']=='g': A=(28,118,602,566)
    else: A=(28,28,602,520)
    ar=ink(o['art'],c,o['seed'],(A[2]-A[0],A[3]-A[1])); im.paste(Image.fromarray(np.clip(ar,0,255).astype(np.uint8)),A[:2])
    if o['t']=='g': d.rectangle((28,28,602,112),fill=c); txt(d,(150,70),'GEAR',B7,74,K,'lm',14); d.line((28,115,602,115),fill=P,width=3)
    if o['t']=='p': d.polygon([(28,520),(602,452),(602,574),(28,574)],fill=c)
    # title band
    y=566 if o['t']!='p' else 574; f=62
    while ImageFont.truetype(B7,f).getlength(o['n'].upper())>560: f-=2
    d.rectangle((28,y,602,y+78),fill=P); txt(d,(44,y+40),o['n'].upper(),B7,f,K,'lm'); d.rectangle((28,y+78,602,y+90),fill=c)
    yy=y+106
    for l in wrap(d,o['d'],TY,27,430 if o['t']=='u' else 540): txt(d,(44,yy),l,TY,27,P); yy+=35
    txt(d,(44,846),{'u':'UNIT','g':'GEAR','p':'PROGRAM','l':'LEGEND'}[o.get('k',o['t'])],B6,24,tuple(int(v*.75) for v in P),'ls',4)
    # cost: a stamped block, power: big ink number
    if o.get('c') is not None: d.rectangle((14,14,112,124),fill=K); d.rectangle((22,22,106,116),fill=P); txt(d,(64,71),str(o['c']),B7,88,K,'mm')
    im=finish(im,o['seed']); im.save(f"out/{o['id']}.png")
    np.save(f"tex/{o['id']}-art.npy",ar)
    if o['t']=='u':   # art alone, for the frame on the table
        a=np.asarray(ink(o['art'],c,o['seed'],(520,600))); g=cv2.resize(PL,(520,740))[:600]; Image.fromarray(np.clip(a*(.82+.36*g[...,None]),0,255).astype(np.uint8)).save(f"demo/a-{o['id']}.webp",quality=84)
def back():
    im=sheet(); d=ImageDraw.Draw(im); c=COL['red']; P=tuple(int(v) for v in PAPER); K=tuple(int(v) for v in INK); d.rectangle((26,26,603,853),fill=c)
    # engraved line pattern, like a banknote
    big=Image.new('L',(W*2,H*2),0); b=ImageDraw.Draw(big)
    for k in range(64):
        q=[(W+(120+k*17)*np.cos(t)*(1+.13*np.sin(5*t+k*.12)),H+(120+k*17)*1.22*np.sin(t)*(1+.13*np.sin(5*t+k*.12))) for t in np.linspace(0,6.2832,260)]; b.line(q,fill=255,width=5)
    m=Image.new('L',(W,H),0); m.paste(big.resize((W,H),Image.LANCZOS)); mk=Image.new('L',(W,H),0); ImageDraw.Draw(mk).rectangle((44,44,585,835),fill=255); m=Image.fromarray((np.asarray(m).astype(np.uint16)*np.asarray(mk)//255).astype(np.uint8)); im.paste(Image.new('RGB',(W,H),K),(0,0),m); d=ImageDraw.Draw(im); d.rectangle((40,40,589,839),outline=K,width=5)
    d.polygon([(315,262),(452,440),(315,618),(178,440)],fill=K); d.polygon([(315,290),(430,440),(315,590),(200,440)],outline=P,width=4)
    for a in (0,180): s=Image.new('RGBA',(W,H),(0,0,0,0)); q=ImageDraw.Draw(s); q.polygon([(315,322),(372,412),(330,404),(330,436),(300,436),(300,404),(258,412)],fill=(*P,255)); s=s.rotate(a,center=(315,440)); im.paste(s,(0,0),s)
    finish(im,3).save('out/back.png'); im.save('tex/backflat.png')
A='/home/claude/cy2/out/'
C=[dict(id='vera',t='u',n='Vera Halt',c=3,col='blue',art=A+'art1.png',d='Tap to spend. Throw at a rival Unit to hit it.',seed=1),dict(id='courier',t='u',n='Red Courier',c=2,col='red',art=A+'art2.png',d='Paid up front. Never late, never sorry.',seed=5),dict(id='clerk',t='u',n='Null Clerk',c=4,col='red',art=A+'art0.png',d='',seed=4),dict(id='static',t='u',n='Old Static',c=3,col='green',art=A+'art3.png',d='',seed=7),
 dict(id='broker',t='u',k='l',n='The Broker',col='yellow',art=A+'art5.png',d='Knows the price of everyone in the room.',seed=2),dict(id='glass',t='u',k='l',n='Mother Glass',col='bone',art=A+'art4.png',d='She remembers what the net forgets.',seed=9),dict(id='saint',t='u',k='l',n='Saint Voltage',col='red',art=A+'art6.png',d='Pray, then plug in.',seed=11)]
if __name__=='__main__':
    back()
    for o in C: front(o)
