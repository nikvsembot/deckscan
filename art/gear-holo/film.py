import subprocess,sys,time,base64,os,shutil
from playwright.sync_api import sync_playwright
shutil.rmtree('fr',ignore_errors=True); os.makedirs('fr')
s=subprocess.Popen([sys.executable,'-m','http.server','8830'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.7)
e=lambda x:max(0,min(1,x)); sm=lambda x:e(x)**2*(3-2*e(x))
def key(t):
    op=1-(1-e((t-.35)/1.0))**2.2; sw=0; hit=0
    if t>2.5: sw=-.55*sm((t-2.5)/.38)
    if t>2.95: sw=-.55+1.0*sm((t-2.95)/.10)
    if t>3.2: sw=.45*(1-sm((t-3.2)/.55))
    if t>2.97: hit=e(1-(t-2.97)/.6)
    if .3<t<1.5: hit=max(hit,.35*(1-e((t-.35)/1.1)))
    return op,sw,hit
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');g=b.new_page(viewport={'width':1240,'height':980});g.goto('http://127.0.0.1:8830/royce.html?s=1');g.wait_for_function("document.title=='ok'",timeout=30000)
    n=int(5.2*24); T0=time.time()
    for i in range(n):
        t=i/24; op,sw,hit=key(t); g.evaluate(f"draw({t+1:.4f},{{open:{op:.4f},swing:{sw:.4f},hit:{hit:.4f}}})"); open(f'fr/{i:04d}.jpg','wb').write(base64.b64decode(g.evaluate("c.toDataURL('image/jpeg',.93)").split(',')[1]))
    print(n,time.time()-T0)
finally: s.kill()
