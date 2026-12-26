import subprocess,sys,time
from playwright.sync_api import sync_playwright
html='''<style>body{margin:0;background:#0b0b0a;width:1500px}canvas{display:inline-block;width:500px;margin:0}</style><body><script type="module">
import {makeFx} from './fx.js'; const F=makeFx(); const L=async n=>{const i=new Image;i.src=n+'.webp';await i.decode();return F.tex(i)};
const P=['c2','a2','c1','c4','a1','c3']; const G=await L('a4');
const q=new URLSearchParams(location.search),t=+q.get('t'),k=+q.get('k');
for(let m=0;m<6;m++){const c=document.createElement('canvas');document.body.append(c);F.draw(c.getContext('2d'),500,{a:await L(P[m]),b:G,mode:m,t,k})} document.title='ok'</script>'''
open('t.html','w').write(html)
s=subprocess.Popen([sys.executable,'-m','http.server','8820'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.8)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page(viewport={'width':1500,'height':1200});g.on('console',lambda m:print(m.text[:600]));g.on('pageerror',lambda e:print(str(e)[:900]))
    for i,(t,k) in enumerate([(3.4,0),(7.1,.7)]):
      g.goto(f'http://127.0.0.1:8820/t.html?t={t}&k={k}');g.wait_for_function("document.title=='ok'",timeout=60000);g.screenshot(path=f's{i}.png')
finally:s.kill()
