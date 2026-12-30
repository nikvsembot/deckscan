import subprocess,sys,json,time
from playwright.sync_api import sync_playwright
import shutil,os
R='/tmp/lbapp2'; shutil.rmtree(R,ignore_errors=True); shutil.copytree('/tmp/gl',R)
for d in('js','css'): shutil.copytree('/home/claude/deckscan/'+d,f'{R}/{d}',dirs_exist_ok=True)
from PIL import Image
for n in():
    for v in range(3): Image.open(f'{n}{v}.png').resize((293,409),Image.LANCZOS).save(f'{R}/{n}{v}.webp',quality=86)
shutil.copy('/home/claude/lb2/backs.js',R)
T='/home/claude/deckscan/test/'; src=open(T+'online_look_solo.py').read(); ns={}; sys.argv=['x','/tmp',R]
exec(src[:src.index("base = 'http")].replace("ROOT = sys.argv[2] if len(sys.argv) > 2 else '.'",f"ROOT = {R!r}"),ns); st=ns['state']; st['settings']['images']=True
sv=subprocess.Popen(['python3','-m','http.server','8843','-d',R],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True)
    for m,w,h in(('S',844,390),('P',390,844),('W',1366,768)):
      x=b.new_context(viewport={'width':w,'height':h},device_scale_factor=3 if m!='W' else 2,is_mobile=m!='W',has_touch=m!='W'); x.add_init_script(f"localStorage.setItem('deckscan.v1',{json.dumps(json.dumps(st))});"); x.add_init_script(ns['FAKE']); A=x.new_page(); A.on('pageerror',lambda e:print('ERR',e))
      A.goto('http://127.0.0.1:8843/?u=A#online'); A.get_by_text('Solo deck test').click(); A.locator('.ol-deck',has_text='Blue Yellow test').click(); A.wait_for_selector('.ol-board'); A.wait_for_timeout(1500)
      k=A.locator('.ol-dock .btn.primary'); k.count() and k.first.click(); A.wait_for_timeout(1200)
      for _ in range(4):
        if A.locator('.ol-spot').count(): A.locator('.ol-spot').first.click(); A.wait_for_timeout(200)
      A.wait_for_timeout(1500)
      print(m,A.evaluate("()=>[...document.querySelectorAll('.ol-legends')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)})"),A.locator('.ol-legends .ol-back').count())
      A.evaluate("async()=>{const{db}=await import('/js/data.js');for(const p of db.prById.values())p.img='/_p/'+p.c+'.jpg'}")
      for n in('now','poster','holo','breach'):
        if n!='now': A.evaluate("async n=>{const m=await import('/backs.js');const s=document.getElementById('lbs')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'lbs'}));s.textContent=m.css+'.ol-legends .ol-back{overflow:hidden}';[...document.querySelectorAll('.ol-legends .ol-back')].forEach((e,i)=>e.innerHTML=m.back(n,[0,2,3,5,7,8][i]))}",n); A.wait_for_timeout(900)
        A.screenshot(path=f'm_{m}_{n}.png')
      x.close()
finally: sv.terminate()
