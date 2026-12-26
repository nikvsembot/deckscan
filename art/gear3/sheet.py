from PIL import Image, ImageFilter
import glob
N=['mantis-blades','guts','gorilla-arms','riot-shield','sandevistan','relic']
u=3 # px per unit
S=Image.new('RGB',(3*620,2*700),(16,16,15))
bk=['p0','p3','p1','p2','p1','p0']
for i,n in enumerate(N):
    L=Image.new('RGBA',(600,690),(0,0,0,0))
    def lay(w):
        import os
        p=f'{n}-{w}.png'
        if not os.path.exists(p): return
        im=Image.open(p).convert('RGBA'); a=im.split()[3]; sh=Image.new('RGBA',im.size,(0,0,0,0)); sh.putalpha(a.filter(ImageFilter.GaussianBlur(7)).point(lambda v:int(v*.75))); 
        t=Image.new('RGBA',im.size,(0,0,0,0)); t.paste(sh,(4,10)); L.alpha_composite(t); L.alpha_composite(im)
    lay('b'); c=Image.open(f'/home/claude/backs/{bk[i]}.png').convert('RGB').resize((300,420),1); L.paste(c,(150,135)); lay('f')
    S.paste(L,(10+(i%3)*620,5+(i//3)*700),L)
S.save('sheet.png')
