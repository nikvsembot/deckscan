from playwright.sync_api import sync_playwright
from PIL import Image
import re
er=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');g=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2);g.on('pageerror',lambda e:er.append(str(e)));g.goto('file:///home/claude/gear/index.html');g.wait_for_timeout(1500);g.screenshot(path='a.png')
    ids=g.eval_on_selector_all('#L button','L=>L.map(b=>b.dataset.i)');seen=[]
    for i in ids:
        g.click('#off');g.click(f'#L button[data-i="{i}"]');g.wait_for_timeout(1500);bx=g.locator('.tb').bounding_box();g.screenshot(path=f's_{i}.png',clip={'x':14,'y':bx['y']+40,'width':190,'height':bx['height']-70});seen.append(i)
    g.click('#off');g.click('[data-i="mantis-blades"]');g.wait_for_timeout(900);g.click('#atk');g.wait_for_timeout(720);g.locator('.tb').screenshot(path='atk.png');print(g.evaluate('document.documentElement.scrollWidth'),er)
im=[Image.open(f's_{i}.png') for i in seen];w,h=im[0].size;S=Image.new('RGB',(7*w,3*h));[S.paste(x,(i%7*w,i//7*h)) for i,x in enumerate(im)];S.save('sheet.png')
