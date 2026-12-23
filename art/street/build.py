import numpy as np, cv2
from PIL import Image
import cards as K
O='out/'; D='demo/'
def onto(gear,bg):
    c=Image.new('RGBA',(660,750),(*bg,255)); a=Image.open('tex/_a.png').convert('RGBA').resize((400,470)); c.alpha_composite(a,(130,140)); t=Image.open(O+'token.png'); c.alpha_composite(t,((660-t.width)//2,(750-t.height)//2)); c.alpha_composite(Image.open(f'{O}gear-{gear}.png')); return c.convert('RGB')
cv2.imwrite('tex/_a.png',cv2.imread(K.A+'art0.png'))
for g in ('blades','plates','veins'):
    im=np.asarray(onto(g,(150,146,140)).crop((10,115,650,635)))[...,::-1].astype(np.float32); cv2.imwrite(f'tex/g-{g}.png',np.clip(im*1.7,0,255))
L=cv2.imread(O+'L-back.png'); F=cv2.imread(O+'L-front.png',-1); F=cv2.resize(F,L.shape[1::-1]); al=F[...,3:]/255.; S=np.clip((L*(1-al)+F[...,:3]*al)*1.9,0,255).astype(np.uint8); h,w=S.shape[:2]
cv2.imwrite('tex/p-tide.png',S[int(h*.45):int(h*.95),int(w*.30):int(w*.72)]); cv2.imwrite('tex/p-dark.png',cv2.convertScaleAbs(S[int(h*.02):int(h*.5),int(w*.30):int(w*.7)],alpha=.55)); cv2.imwrite('tex/p-melt.png',S[int(h*.5):,int(w*.55):])
C=K.C+[dict(id='blades',t='g',n='Mono Blades',c=2,col='bone',art='tex/g-blades.png',d='Drop on your Unit. +3 power.',seed=6),dict(id='plates',t='g',n='Riot Plate',c=2,col='yellow',art='tex/g-plates.png',d='Drop on your Unit. +2 power.',seed=8),dict(id='veins',t='g',n='Blood Wire',c=1,col='red',art='tex/g-veins.png',d='Drop on your Unit. +1 power.',seed=3),
 dict(id='tide',t='p',n='Deep Tide',c=2,col='blue',art='tex/p-tide.png',d='The street floods, then drains.',seed=12),dict(id='dark',t='p',n='Lights Out',c=1,col='bone',art='tex/p-dark.png',d='Power cut. Only your Units keep a light.',seed=14),dict(id='melt',t='p',n='Meltdown',c=3,col='yellow',art='tex/p-melt.png',d='The stone heats up until it cools.',seed=17)]
for o in C:
    if o['t']!='u': K.front(o)
    Image.open(f"{O}{o['id']}.png").resize((473,660),Image.LANCZOS).save(f"{D}c-{o['id']}.webp",quality=86)
m=Image.open(O+'back.png').split()[3]
l=Image.open(O+'legend-raw.png').convert('RGB'); l=Image.eval(l,lambda v:min(255,int(v*1.25))); l.putalpha(m); l.resize((473,660),Image.LANCZOS).save(D+'c-legend.webp',quality=88)
for n,wd in (('token',480),('gear-blades',560),('gear-plates',560),('gear-veins',560)): a=Image.open(f'{O}{n}.png'); a=Image.merge('RGBA',[*[c.point(lambda v:min(255,int(v*1.35))) for c in a.split()[:3]],a.split()[3]]); a.resize((wd,round(a.height*wd/a.width)),Image.LANCZOS).save(f'{D}{n}.webp',quality=88)
for k in 'LP':
    b=Image.open(f'{O}{k}-back.png').convert('RGB'); b.save(f'{D}{k}-back.webp',quality=86); Image.open(f'{O}{k}-front.png').save(f'{D}{k}-front.webp',quality=84)
    st=Image.open(f'{O}{k}-mask.png').split()[3]; sz=(st.width*2,st.height*2); hh=cv2.imread(f'tex/{k}-h.png',-1); hh=cv2.GaussianBlur((hh/257).astype(np.uint8),(0,0),1.5); Image.merge('RGB',[st.resize(sz),Image.open(f'tex/{k}-p.png').resize(sz,Image.LANCZOS),Image.fromarray(hh).resize(sz,Image.LANCZOS)]).save(f'{D}{k}-mask.webp',quality=88)
Image.open('tex/stone.png').save(D+'stone.webp',quality=80); Image.open('tex/paint.png').save(D+'paint.webp',quality=85); Image.open('tex/slab.png').save(D+'slab.webp',quality=85)
r=np.random.default_rng(1); g=cv2.GaussianBlur(r.random((220,220),np.float32),(0,0),.6); g=(g-g.mean())/g.std()*34+128; Image.fromarray(np.clip(g,0,255).astype(np.uint8)).save(D+'grain.webp',quality=70)
