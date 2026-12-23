from PIL import Image
import os
o='out/'; d='demo/'
for k in 'LP':
    Image.open(f'{o}{k}-back.png').convert('RGB').save(f'{d}{k}-back.webp',quality=86); f=Image.open(f'{o}{k}-front.png'); f.save(f'{d}{k}-front.webp',quality=84)
    Image.open(f'{o}{k}-mask.png').split()[3].convert('RGB').save(f'{d}{k}-mask.webp',quality=70)
for n,w in (('frame-unit',420),('frame-gear',420),('frame-program',420),('token',420),('gear-blades',500),('gear-plates',500),('gear-veins',500)):
    a=Image.open(f'{o}{n}.png'); a.resize((w,round(a.height*w/a.width)),Image.LANCZOS).save(f'{d}{n}.webp',quality=88)
for k in ('deck','legend'): Image.open(f'{o}card-{k}.png').convert('RGB').resize((420,587),Image.LANCZOS).save(f'{d}card-{k}.webp',quality=86)
for i in range(7): Image.open(f'{o}art{i}.png').convert('RGB').save(f'{d}art{i}.webp',quality=84)
L=Image.open(o+'L-back.png').convert('RGB'); f=Image.open(o+'L-front.png').convert('RGBA'); L=L.convert('RGBA'); L.alpha_composite(f); L=L.convert('RGB')
def tint(im,t):
    r,g,b=im.split(); lo=Image.composite(g,b,Image.eval(g,lambda v:0)) if 0 else g
    return Image.merge('RGB',[Image.blend(g,r.point(lambda v,k=k:int(min(255,v*k*1.25))),.8) for k in t])
W,H=L.size
for n,(x,y),t in (('p-tide',(0,H-330),(.08,.62,.72)),('p-dark',(W-330,H-330),(.16,.13,.17)),('p-melt',(230,0),(1,.45,.06))): tint(L.crop((x,y,x+300,y+330)),t).save(f'{d}{n}.webp',quality=84)
for g in ('blades','plates','veins'):
    a=Image.open(f'{o}gear-{g}.png'); b=Image.new('RGBA',a.size,(64,46,50,255)); t=Image.open(o+'token.png'); im=Image.open(o+'art0.png').convert('RGBA').resize((352,422)); b.alpha_composite(im,(154,160)); b.alpha_composite(t,((660-t.width)//2,(750-t.height)//2)); b.alpha_composite(a); b=b.crop((30,60,630,735)); b.convert('RGB').resize((330,375)).save(f'{d}g-{g}.webp',quality=84)
