from PIL import Image
from playwright.sync_api import sync_playwright
import base64,io
def d(im): b=io.BytesIO(); im.convert('RGB').save(b,'PNG'); return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
B=lambda n:Image.open(f'/home/claude/backs/{n}.png')
def crop(st,y0,y1): return Image.open(f'/tmp/bd-phone-{st}.png').crop((12,y0,768,y1))
sh=Image.open('sheet.png'); cells=[sh.crop((10+(i%3)*620,5+(i//3)*700+(0),10+(i%3)*620+600,5+(i//3)*700+590)) for i in range(6)]
opt=[('A','Unknown','Someone the system can\'t identify. A different person on each Legend.',['u0','u1','u2'],'unknown'),('B','Street','Someone waiting in the rain between the towers.',['street'],'street'),('C','Optic','A cyber eye, very close.',['optic'],'optic')]
h='<style>body{margin:0;background:#101112;color:#ecebe4;font:26px Inter,sans-serif;width:1080px;padding:44px;box-sizing:border-box}h1{font-size:46px;margin:0 0 26px}h2{font-size:34px;margin:0 0 4px}p{margin:0 0 16px;color:#a9a9a2}section{margin-bottom:52px}.r{display:flex;gap:18px;align-items:flex-start}.r img{border-radius:8px;display:block}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:14px 10px}.g div{text-align:center}.g img{width:100%;display:block}</style><h1>Face-down Legends</h1>'
for k,t,s,ims,st in opt:
    h+=f'<section><h2>{k}. {t}</h2><p>{s}</p><div class="r">'+''.join(f'<img src="{d(B(i))}" style="width:{205}px">' for i in ims)+f'</div><img style="width:992px;margin-top:18px;display:block" src="{d(crop(st,1020,1334))}"></section>'
h+='<h1 style="margin-top:70px">Gear on Units</h1><div class="g">'+''.join(f'<div><img src="{d(c)}">{n}</div>' for c,n in zip(cells,['Mantis Blades','Guts','Gorilla Arms','Riot Shield','Sandevistan','The Relic']))+f'</div><p style="margin:40px 0 14px">On the phone board:</p><img style="width:992px;display:block" src="{d(crop("unknown",400,1020))}">'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); g=b.new_page(viewport={'width':1080,'height':800}); g.set_content(h); g.wait_for_timeout(400); g.screenshot(path='Legends and gear samples.png',full_page=True)
