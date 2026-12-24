import json,glob,os,numpy as np,cv2
from PIL import Image,ImageDraw
import lay
from lay import *
def cut(n,out,rects,R):   # rects in cm relative to region centre -> transparent outside
    a=Image.open(f'out/{n}.png').convert('RGB');w,h=a.size;k=4;q=w/R[0];m=Image.new('L',(w*k,h*k),0);d=ImageDraw.Draw(m)
    for x,y,bw,bh,r in rects:d.rounded_rectangle([(w/2+(x-bw/2)*q)*k,(h/2-(y+bh/2)*q)*k,(w/2+(x+bw/2)*q)*k,(h/2-(y-bh/2)*q)*k],r*q*k,fill=255)
    a.putalpha(m.resize((w,h),Image.LANCZOS));a.save(f'demo/{out}.webp',quality=92,method=5)
ER=(EW+1.6,EH+2.2)
for k in 'LP':
    for n in('base','relic0','e-palm','e-btn0','e-btn1','e-btn2','e-levn','e-key'):Image.open(f'out/{k}-{n}.png').convert('RGB').save(f'demo/{k}-{n}.webp',quality=90,method=5)
    cut(k+'-bank',k+'-bank',[(0,.4,BW,BH,.42)],(BW+1.2,BH+1.8))
    cut(k+'-e-lev0',k+'-knob',[(0,2.9,3.95,2.15,1.05)],ER);cut(k+'-e-key',k+'-house',[(0,3.1,7.4,3.6,.4)],ER)
    cut(k+'-lid',k+'-kn',[(0,0,2.44,2.44,1.22)],(LW+1.6,LH+1.6))
    a=Image.open(f'out/{k}-lidn.png').convert('RGB');w,h=a.size;q=w/(LW+1.6);a.crop((round(.8*q),round(.8*q),round(w-.8*q),round(h-.8*q))).save(f'demo/{k}-lidn.webp',quality=92)
for f in('vera','courier','clerk','static'):
    a=cv2.imread(f'../cy3/demo/a-{f}.webp').astype(np.float32)/255;a=cv2.resize(a,(520,600));g=a.mean(2);g=cv2.GaussianBlur(g,(0,0),1.2);H_,W_=g.shape
    y,x=np.mgrid[0:H_,0:W_].astype(np.float32);v=np.clip(1.25-np.hypot((x/W_-.5)*1.9,(y/H_-.47)*1.75)**2.6,0,1);sc=np.where((y//3)%2==0,1,.42)
    ed=np.clip(np.abs(cv2.Laplacian(cv2.GaussianBlur(g,(0,0),2),cv2.CV_32F,ksize=3))*7,0,1)
    al=np.clip((g**1.35)*1.25+ed*.9,0,1)*v*sc
    c=np.dstack([np.full_like(g,238),np.full_like(g,222),np.full_like(g,150)])*(.55+.45*np.clip(g*1.3+ed,0,1))[...,None]
    Image.fromarray(np.dstack([c[...,2],c[...,1],c[...,0],al*255]).astype(np.uint8),'RGBA').save(f'demo/h-{f}.webp',quality=88)
    t=np.clip((g-.12)*1.15,0,1)**1.25;s2=np.where((y//2)%2==0,1,.66);o=np.dstack([t*122,t*172,t*188])*s2[...,None]+np.array([5,8,10]);Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save(f'demo/g-{f}.webp',quality=86)
s=open('page.html').read();s=s.replace('/*LAY*/',json.dumps({**lay.S,'GIG':lay.GIG})).replace('/*DICE*/',open('dice.js').read())
open('demo/index.html','w').write(s)
