import sys,subprocess,time
from playwright.sync_api import sync_playwright
port=8861;srv=subprocess.Popen(['python3','-m','http.server',str(port),'-d','demo'],stdout=-3,stderr=-3);time.sleep(1)
R="""()=>{const p=__p,a=p.ask;if(p.g.winner!=null)return 'over';if(!a||p.busy)return null;const r=Math.random();let v;
if(a.type=='main'){const e=a.options.findIndex(o=>o.k=='end');const at=a.options.map((o,i)=>o.k=='end'?-1:i).filter(i=>i>=0);v=e>=0&&(r<.2||!at.length)?e:at[Math.floor(Math.random()*at.length)]}
else if(a.type=='react')v=r<.5?a.options.length-1:Math.floor(Math.random()*a.options.length);else if(a.type=='option')v=Math.floor(r*a.options.length);else if(a.type=='yesno')v=r<.5;else if(a.type=='number')v=a.min+Math.floor(r*(a.max-a.min+1));
else{const k=a.min+Math.floor(r*(a.max-a.min+1));v=[...a.from.keys()].sort(()=>Math.random()-.5).slice(0,k)}p.answer(v);return a.type}"""
CK="""()=>{const g=__p.g,c=__p.cnt();const u=g.P[0].field.length+g.P[1].field.length,e=g.P[0].eddies.length+g.P[1].eddies.length;return[c.units==u&&c.sh==e&&c.c==u+g.P[0].hand.length,JSON.stringify(c),u,e,g.P[0].hand.length]}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox'])
    for s,(m,r) in enumerate((('v2b','kill'),('kill','v2'),('v2','v2b'),('v2b','v2'),('kill','kill'))):
        W,H=((1440,810),(390,844))[s%2];g=b.new_page(viewport={'width':W,'height':H});er=[];g.on('pageerror',lambda e:er.append(str(e)));g.on('console',lambda m:m.type=='error' and er.append(m.text[:300]))
        g.goto(f'http://localhost:{port}/');g.wait_for_timeout(1200);g.evaluate("([s,m,r])=>{__p.fast(1);__p.start('t'+s,m,r)}",[s,m,r]);t=time.time();n=0;bad=[];st=None
        while time.time()-t<95:
            x=g.evaluate(R)
            if x=='over':break
            if x is None:g.wait_for_timeout(25);continue
            n+=1
            if n%6==0:
                for _ in range(200):
                    if g.evaluate('!__p.busy||__p.g.winner!=null'):break
                    g.wait_for_timeout(40)
                g.wait_for_timeout(500);q=g.evaluate(CK);o=g.evaluate('__p.orph()');o and bad.append((o,[l['t'] for l in g.evaluate('__p.g.logs.slice(-9)')]))
                if not q[0]:bad.append(q)
            if er:break
        print(m,r,'moves',n,'turn',g.evaluate('__p.g.turnN'),'end',x,g.evaluate('__p.g.reason'),'bad',bad[:3],len(bad),'ERR',er[:2],g.evaluate('window.__err||0'),round(time.time()-t));g.screenshot(path=f's_auto{s}.png');g.close()
    b.close()
finally:srv.kill()
