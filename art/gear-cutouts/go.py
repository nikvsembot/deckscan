from cutgear import *
from real import crop,cut
from PIL import Image,ImageDraw,ImageFont
import subprocess,os
P='/home/claude/paint/'; art=cv2.imread(P+'royce-art.jpg').astype(np.float32)/255; h,w=art.shape[:2]; M=lambda x,y:np.array([(x-65)/928*1236,(y-501)/928*1236-176.6])
pc,(ox,oy)=mantis_piece(); hinge,tip=(490-ox,133-oy),(868-ox,287-oy); out=art
for d0,d1 in ((M(206,778),M(284,1112)),(M(846,975),M(548,1172))): out=holo(out,warp(pc,simil(hinge,tip,d0,d1,True),(w,h)),seed=int(d0[0]),glitch=.7,dim=.85)
cv2.imwrite('r-mantis.png',(out*255).astype(np.uint8)); cv2.imwrite('piece.png',(np.dstack([pc[...,:3],pc[...,3:]])*255).astype(np.uint8))

def big(c): return cv2.resize(c,(1000,1400),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255
# Sandevistan: only the character, copies green far away and blue close by, as on the David Martinez card
hus=crop('s2.jpg',0); mk=cv2.imread(P+'mh.png',0); H_,W_=1500,1240; OX,OY=200,50; c=np.ones((H_,W_,3),np.float32)*np.array([11,11,10],np.float32)/255; card=big(hus); m=G(ss(.35,.65,cv2.resize(mk,(1000,1400),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255),1.2)
rm=np.zeros((1400,1000),np.float32); cv2.rectangle(rm,(40,0),(959,1399),1,-1); cv2.rectangle(rm,(0,40),(999,1359),1,-1); [cv2.circle(rm,p,40,1,-1,cv2.LINE_AA) for p in((40,40),(959,40),(40,1359),(959,1359))]
F=np.zeros((H_,W_),np.float32); F[OY:OY+1400,OX:OX+1000]=rm; c=scr(c,G(F,38)[...,None]*np.array([.95,.70,.22],np.float32)*.45)
def put(im,a,x,y):
    x0,y0=max(0,x),max(0,y); x1,y1=min(W_,x+1000),min(H_,y+1400); s=(slice(y0-y,y1-y),slice(x0-x,x1-x)); d=(slice(y0,y1),slice(x0,x1)); c[d]=c[d]*(1-a[s][...,None])+im[s]*a[s][...,None]
put(card,rm,OX,OY); cols=[(.95,.86,.66),(1.,.74,.38),(1.,.58,.24),(.92,.60,.20),(.74,.68,.22),(.52,.72,.24),(.40,.66,.28)]; n=len(cols); tx=np.zeros((1400,1000),np.uint8); tx[955:1075,80:690]=((card[955:1075,80:690].min(2)>.45)*255).astype(np.uint8); tx=cv2.dilate(tx,np.ones((13,13))); clean=cv2.inpaint((card*255).astype(np.uint8),tx,7,cv2.INPAINT_TELEA).astype(np.float32)/255; mg=m*(1-ss(1000,1120,np.arange(1400,dtype=np.float32)))[:,None]
for k in range(n,0,-1):
    q=np.array(cols[k-1],np.float32); lum=(clean@np.array([.25,.5,.25],np.float32))[...,None]; im=np.clip((lum*1.25+.10)*q+clean*.10,0,1); ed=np.clip(mg-cv2.erode(mg,np.ones((5,5))),0,1)[...,None]; im=np.clip(im+ed*q*.6,0,1); put(im,mg*(.92-.50*k/n),OX-int(34*k),OY)
put(card,m,OX,OY); fr=np.zeros((1400,1000),np.float32); fr[1150:]=1; fr[:200,:200]=1; t=card.min(2); fr[955:1070,90:680]=ss(.45,.65,t[955:1070,90:680]); fr[1100:1150,840:]=1; put(card,fr*rm,OX,OY); cv2.imwrite('r-sande.png',(np.clip(c,0,1)*255).astype(np.uint8))
# Kiroshi: the iris from the card in both eyes, with its own violet light
kir=crop('s3.jpg',1); e=big(hus); ir=cv2.resize(kir,(1000,1400),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255; ir=ir[536-150:536+150,482-150:482+150]; yy,xx=np.mgrid[0:1400,0:1000].astype(np.float32); L=np.zeros_like(e)
for x,y,r,sx in ((516,327,13,1.),(584,328,12,.85)):
    q=cv2.resize(ir,(int(2*r*sx),2*r),interpolation=cv2.INTER_AREA); a=np.zeros(q.shape[:2],np.float32); cv2.ellipse(a,(q.shape[1]//2,r),(int(r*sx*.93),int(r*.93)),0,0,360,1,-1,cv2.LINE_AA); s_=(slice(y-r,y+r),slice(x-q.shape[1]//2,x-q.shape[1]//2+q.shape[1])); e[s_]=e[s_]*(1-a[...,None])+np.clip(q*1.7,0,1)*a[...,None]; d=np.hypot(xx-x,yy-y); L+=(np.exp(-(d/5)**2)*.35)[...,None]*np.array([1,.85,.98],np.float32)+(np.exp(-d/17)*.55)[...,None]*np.array([1,.30,.70],np.float32)+(np.exp(-d/80)*.30)[...,None]*np.array([1,.30,.70],np.float32)
e=scr(e,L); cv2.imwrite('r-kiro.png',(np.clip(e,0,1)*255).astype(np.uint8))
# Zetatech Faceplate: the plate from the card over the face
f=cv2.imread('row2.jpg')[60:380,140:380].astype(np.float32)/255; pl=poly(f.shape,[(22,40),(40,34),(110,33),(180,35),(211,40),(218,60),(216,110),(209,160),(196,210),(172,255),(140,288),(118,296),(96,288),(64,262),(38,215),(24,160),(18,110),(16,65)]); pl=pl*(1-G(ss(.06,.22,f[...,1]-f[...,0]*1.05)*ss(.3,.5,f[...,2]),1.5)); som=big(crop('s2.jpg',1)); D=np.float32([[402,372],[585,352],[520,712]]); A=cv2.getAffineTransform(np.float32([[18,45],[215,45],[118,296]]),D); wp=lambda z:cv2.warpAffine(z,A,(1000,1400),flags=cv2.INTER_CUBIC); fa=G(np.clip(wp(pl),0,1),1.5); fi=np.clip(wp(f),0,1); lit=np.clip(fi**1.45*1.02,0,1); lit*=(.84+.16*(np.arange(1400)%6<3))[:,None,None]; B=lit*fa[...,None]; o=som*(1-.80*fa[...,None])+B*.92; o=scr(o,G(B,10)*.18+G(B,50)*.42); cv2.imwrite('r-face.png',(np.clip(o,0,1)*255).astype(np.uint8))
r=[cv2.resize(cv2.imread(n),(d,900),interpolation=cv2.INTER_AREA) for n,d in(('r-sande.png',744),('r-kiro.png',643),('r-face.png',643))]; cv2.imwrite('v.png',np.hstack(r))

fp=lambda w_:subprocess.check_output(['fc-match','-f','%{file}','Inter:'+w_]).decode(); F1=ImageFont.truetype(fp('bold'),44); F2=ImageFont.truetype(fp('regular'),28)
O=Image.new('RGB',(1080,3700),(11,11,10)); d=ImageDraw.Draw(O); y=0; I=lambda n,b:Image.fromarray(cv2.imread(n)[:,:,::-1]).crop(b)
for n,t,u,b in (('r-mantis.png','Mantis Blades','Cut out of the real Mantis Blades card',(70,95,1170,765)),('r-sande.png','Sandevistan','Only the character, colours from the David Martinez card',(0,60,1240,1260)),('r-kiro.png','Kiroshi Optics','The iris from the Kiroshi card in her eyes',(290,120,810,480)),('r-face.png','Zetatech Faceplate','The plate from the card over his face',(120,130,880,830))):
    im=I(n,b); s=1040/im.width; hh=int(im.height*s); 
    if hh>820: s=820/im.height; hh=820
    im=im.resize((int(im.width*s),hh),1); d.text((20,y+20),t,font=F1,fill='#ecebe2'); d.text((22,y+76),u,font=F2,fill='#a9a99f'); O.paste(im,(20,y+118)); y+=hh+130
O.crop((0,0,1080,y)).save('Real gear on characters.png'); O.crop((0,0,1080,y)).resize((540,y//2),1).save('v.png')
