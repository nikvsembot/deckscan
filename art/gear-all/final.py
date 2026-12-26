import cv2,numpy as np,os
from PIL import Image,ImageDraw,ImageFont
from fit import GEAR
import glob
f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'Bold' in p and ('DejaVuSans-' in p or 'Liberation' in p)][0]; F=lambda z:ImageFont.truetype(f,z)
os.makedirs('send',exist_ok=True); w=300; h=292; c=6
def cell(g,n,w=w,h=h): return cv2.resize(cv2.imread(f'out/{g:02d}-{n:03d}.jpg')[30:600],(w,h),interpolation=cv2.INTER_AREA)
for g,(_,nm,_f) in enumerate(GEAR):
    R=(107+c-1)//c; O=np.full((90+R*h,w*c,3),14,np.uint8)
    for n in range(107): y,x=90+(n//c)*h,(n%c)*w; O[y:y+h,x:x+w]=cell(g,n)
    im=Image.fromarray(O[...,::-1]); d=ImageDraw.Draw(im); d.text((24,18),f'{g+1}. {nm}',font=F(46),fill=(252,238,10)); d.text((w*c-24,30),'all 107 characters',font=F(28),fill=(190,190,200),anchor='ra'); im.save(f'send/{g+1:02d} {nm}.jpg',quality=86)
B=[79,4,55,46,14,26,74,95,18,99,57,25,40,85,91,63,13,49,59,58]; B2=[85,74,34,31,35,57,71,74,99,49,96,97,96,49,74,79,74,25,99,95]
W2=430; H2=418; O=np.full((110+10*(H2+44),W2*4,3),14,np.uint8); L=[]
for g in range(20):
    y=110+(g//2)*(H2+44); x=(g%2)*2*W2
    for k,n in enumerate((B[g],B2[g])): O[y+44:y+44+H2,x+k*W2:x+(k+1)*W2]=cell(g,n,W2,H2)
    L.append((x+10,y+6,f'{g+1}. {GEAR[g][1]}'))
im=Image.fromarray(O[...,::-1]); d=ImageDraw.Draw(im); d.text((24,28),'All 20 gears',font=F(52),fill=(252,238,10)); [d.text((x,y),t,font=F(28),fill=(255,255,255)) for x,y,t in L]; im.save('send/00 All 20 gears.jpg',quality=88)
