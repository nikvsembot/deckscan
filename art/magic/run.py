from shot import go
from playwright.sync_api import sync_playwright
# the app's own Necron look as an empty page
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox'])
    for n,w,h in(('necW',1440,810),('necP',390,844),('necS',844,390)):
        g=b.new_page(viewport=dict(width=w,height=h),device_scale_factor=2 if n!='necW' else 1)
        g.set_content('<html data-theme="wh-necron" data-style="necron"><head></head><body></body></html>');g.add_style_tag(path='/home/claude/deckscan/css/app.css');g.add_style_tag(path='/home/claude/deckscan/css/themes.css');g.wait_for_timeout(2600);g.screenshot(path=n+'.png')
    b.close()
u=lambda n:f'url(file:///home/claude/mg/{n}.png)'
NEC='.next{background:#79f25c;color:#04140a;box-shadow:0 3px 0 #2f7a20}.nm,.phase{color:#c9a85a}.can,.hand .c:not(.no){outline-color:#79f25c}.bd:after{display:none}'
L=[(m,u(n),f'{n}_{m}','') for n in('split','swamp','coast','table') for m in'WSP']+[(m,u('nec'+m),f'nec_{m}',NEC) for m in'WSP']
go(L)
from PIL import Image,ImageDraw,ImageFont
import glob
F=ImageFont.truetype(glob.glob('*/package/files/x')[0],1) if 0 else None
for n in('split','swamp','coast','table','nec'):
    W=Image.open(f'{n}_W.png').convert('RGB');S=Image.open(f'{n}_S.png').convert('RGB').resize((1010,467),Image.LANCZOS);P=Image.open(f'{n}_P.png').convert('RGB').resize((596,1290),Image.LANCZOS)
    im=Image.new('RGB',(2060,1290),(20,20,22));im.paste(W,(0,0));im.paste(S,(0,823));im.paste(P,(1464,0));im.save(f'o_{n}.png')
