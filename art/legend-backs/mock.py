import subprocess,sys,json,time
from playwright.sync_api import sync_playwright
import shutil,os
R='/tmp/lbapp'; shutil.rmtree(R,ignore_errors=True); shutil.copytree('/tmp/gl',R)
for d in('js','css'): shutil.copytree('/home/claude/deckscan/'+d,f'{R}/{d}',dirs_exist_ok=True)
from PIL import Image
for n in('scan','vault','glass'):
    for v in range(3): Image.open(f'{n}{v}.png').resize((293,409),Image.LANCZOS).save(f'{R}/{n}{v}.webp',quality=86)
T='/home/claude/deckscan/test/'; src=open(T+'online_look_solo.py').read(); ns={}; sys.argv=['x','/tmp',R]
exec(src[:src.index("base = 'http")].replace("ROOT = sys.argv[2] if len(sys.argv) > 2 else '.'",f"ROOT = {R!r}"),ns); st=ns['state']; st['settings']['images']=True
sv=subprocess.Popen(['python3','-m','http.server','8841','-d',R],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True)
    for m,w,h in(('S',844,390),('P',390,844),('W',1366,768)):
      x=b.new_context(viewport={'width':w,'height':h},device_scale_factor=3 if m!='W' else 2,is_mobile=m!='W',has_touch=m!='W'); x.add_init_script(f"localStorage.setItem('deckscan.v1',{json.dumps(json.dumps(st))});"); x.add_init_script(ns['FAKE']); A=x.new_page(); A.on('pageerror',lambda e:print('ERR',e))
      A.goto('http://127.0.0.1:8841/?u=A#online'); A.get_by_text('Solo deck test').click(); A.locator('.ol-deck',has_text='Blue Yellow test').click(); A.wait_for_selector('.ol-board'); A.wait_for_timeout(1500)
      k=A.locator('.ol-dock .btn.primary'); k.count() and k.first.click(); A.wait_for_timeout(1200)
      for _ in range(4):
        if A.locator('.ol-spot').count(): A.locator('.ol-spot').first.click(); A.wait_for_timeout(200)
      A.wait_for_timeout(1500)
      print(m,A.evaluate("()=>[...document.querySelectorAll('.ol-legends')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)})"),A.locator('.ol-legends .ol-back').count())
      A.evaluate("async()=>{const{db}=await import('/js/data.js');for(const p of db.prById.values())p.img='/_p/'+p.c+'.jpg'}")
      for n in('now','scan','vault','glass'):
        if n!='now': A.evaluate("n=>{let s=document.getElementById('lbs')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'lbs'}));s.textContent=[1,2,3].map(i=>`.ol-legends>:nth-child(${i}) .ol-back{background:url(/${n}${i-1}.webp) center/cover!important}`).join('')+'.ol-legends .ol-back i{display:none!important}'}",n); A.wait_for_timeout(500)
        A.screenshot(path=f'm_{m}_{n}.png')
      x.close()
finally: sv.terminate()
