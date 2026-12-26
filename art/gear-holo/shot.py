import subprocess,sys,time,base64
from playwright.sync_api import sync_playwright
s=subprocess.Popen([sys.executable,'-m','http.server','8830'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(.7)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');g=b.new_page(viewport={'width':1980,'height':1560});g.on('pageerror',lambda e:print('ERR',str(e)[:500]));g.on('console',lambda m:print(m.text[:300]) if m.type=='error' else None)
    g.goto('http://127.0.0.1:8830/royce.html');g.wait_for_function("document.title=='ok'",timeout=30000)
    for i,(T,o) in enumerate([(1.3,'{}'),(2.05,'{hit:.7,swing:-.35}')]): g.evaluate(f'draw({T},{o})'); open(f'f{i}.png','wb').write(base64.b64decode(g.evaluate("c.toDataURL('image/png')").split(',')[1]))
finally: s.kill()
