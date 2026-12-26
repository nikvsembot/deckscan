import subprocess,json
from playwright.sync_api import sync_playwright
svgs=json.loads(subprocess.check_output(['node','-e',"const b=require('./backs.js');console.log(JSON.stringify([b.unknown(0),b.unknown(1),b.unknown(2),b.street(),b.optic(),b.unknown(0,'#7a2e33'),b.unknown(1,'#8a7434'),b.unknown(2,'#2f6a52'),b.unknown(1,'#35566f')]))"]))
names=['u0','u1','u2','street','optic','p0','p1','p2','p3']
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport={'width':252,'height':352},device_scale_factor=2)
    for n,s in zip(names,svgs):
        g.set_content(f'<style>body{{margin:0}}svg{{display:block;width:252px}}</style>{s}'); g.wait_for_timeout(200); g.screenshot(path=f'{n}.png')
from PIL import Image
S=Image.new('RGB',(9*330+10,560),'#111')
for i,n in enumerate(names):
    im=Image.open(n+'.png').convert('RGB'); im.save(n+'.webp',quality=80); S.paste(im.resize((315,440),1),(10+i*330,10)); S.paste(im.resize((66,92),1),(10+i*330,460))
S.save('all.png')
