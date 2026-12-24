import sys,subprocess,time
from playwright.sync_api import sync_playwright
nm,W,H,seed=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];port=8870+len(nm);srv=subprocess.Popen(['python3','-m','http.server',str(port),'-d','demo'],stdout=-3,stderr=-3);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']);g=b.new_page(viewport={'width':W,'height':H});er=[];g.on('pageerror',lambda e:er.append(str(e)));g.on('console',lambda m:m.type=='error' and er.append(m.text[:300]))
    g.goto(f'http://localhost:{port}/');g.wait_for_timeout(1500);k=[0]
    def snap(t):k[0]+=1;g.screenshot(path=f's_{nm}{k[0]}.png');print(k[0],t)
    ask=lambda:g.evaluate("()=>{const a=__p.ask;return a&&!__p.busy?{t:a.type,p:a.prompt,o:(a.options||[]).map(o=>o.k||o),u:(a.options||[]).map(o=>o.uid||null),f:(a.from||[]).map(String),kind:a.kind}:null}")
    def idle(n=300):
        for _ in range(n):
            a=ask()
            if a or g.evaluate('__p.g&&__p.g.winner!=null'):return a
            g.wait_for_timeout(100)
    def drag(x,y,X,Y,hold=None):
        g.mouse.move(x,y);g.wait_for_timeout(250);g.mouse.down();g.mouse.move((x+X)/2,(y+Y)/2,steps=4);g.mouse.move(X,Y,steps=5);g.wait_for_timeout(400)
        if hold:snap(hold)
        g.mouse.up();g.wait_for_timeout(700)
    snap('menu');g.evaluate(f"__p.start('{seed}','v2b','kill')");A=g.evaluate('__p.A()');ux=(A['me']['u'][0]+A['me']['u'][1])/2;uy=A['me']['u'][2];tw=A['me']['tw'];T=(tw['x']+390*tw['s'],tw['y']-60)
    shots=set();acts=0;t0=time.time()
    while time.time()-t0<float(sys.argv[5]):
        a=idle()
        if not a:break
        key=a['t']+(a['kind'] or '')
        if key not in shots or a['t']=='react' and 'r2' not in shots:
            shots.add(key);g.wait_for_timeout(500);snap(key+': '+str(a['p'])+' '+','.join(map(str,a['o']))[:120])
        if a['t']=='main':
            E=lambda u:g.evaluate('u=>__p.ent(u)',u);card=lambda u:g.evaluate('u=>{const o=__p.g.objs[u];return o.id}',u);
            idx=lambda k:[a['u'][i] for i,o in enumerate(a['o']) if o==k];acts+=1
            if idx('sell'):
                s=idx('sell')[0];x,y,_=E(s);drag(x-6,min(y,H-60),*T,'sell' if 'sell' not in shots else None);shots.add('sell')
            elif idx('play') and acts<9:
                s=idx('play')[0];ty=g.evaluate('u=>{const o=__p.g.objs[u];return __p.g.C.get(o.id).t}',s);x,y,_=E(s)
                if ty=='Gear':
                    f=g.evaluate("__p.g.P[0].field[0]");
                    if f:X,Y,_=E(f);drag(x-6,min(y,H-60),X,Y)
                    else:g.evaluate('i=>__p.answer(i)',a['o'].index('end'))
                else:drag(x-6,min(y,H-60),ux,uy,'play '+ty if ty not in shots else None);shots.add(ty)
            elif idx('attack') and acts<14:
                s=idx('attack')[0];x,y,_=E(s);gx,gy=A['rv']['gig'][:2];drag(x,y,gx+20,gy,'attack');
                if g.evaluate('!__p.busy'):acts+=20
            else:
                if 'sheet' not in shots and g.evaluate("__p.g.P[0].hand.length"):
                    shots.add('sheet');h=g.evaluate("__p.g.P[0].hand[0]");x,y,_=E(h);g.mouse.click(x-6,min(y,H-60));g.wait_for_timeout(400);snap('sheet');g.click('#sheet .x')
                acts=0;shots.discard('mid');
                if 'end' in a['o']:g.click('.end');g.wait_for_timeout(1800);
                else:g.evaluate('i=>__p.answer(i)',0)
                if 'rv' not in shots:shots.add('rv');snap('rival turn')
        elif a['t']=='pick':
            if a['kind']=='die':
                u=a['f'][-1];d=[x for x in g.evaluate('__p.dice()') if x[0]==u][0];g.mouse.click(d[1],d[2])
            else:g.evaluate('__p.answer([...Array(Math.max(1,__p.ask.min)).keys()])')
        elif a['t']=='react':shots.add('r2');g.evaluate('__p.answer(__p.ask.options.length-1)')
        elif a['t']=='yesno':g.evaluate('__p.answer(false)')
        else:g.evaluate('__p.answer(0)')
        g.wait_for_timeout(250)
        if g.evaluate('__p.g.turnN')>=6 and 't6' not in shots:shots.add('t6');idle();g.wait_for_timeout(600);snap('turn 6')
    g.wait_for_timeout(1500);snap('last');print('turn',g.evaluate('__p.g.turnN'),'ERR',er[:3],g.evaluate('window.__err||0'));b.close()
finally:srv.kill()
