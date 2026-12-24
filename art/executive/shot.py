import sys,subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8831','-d','demo'],stdout=-3,stderr=-3);time.sleep(1)
name,W,H=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']);g=b.new_page(viewport={'width':W,'height':H});er=[]
    g.on('pageerror',lambda e:er.append(str(e)));g.on('response',lambda r:r.status>=400 and er.append(r.url));g.on('requestfailed',lambda r:'fonts' in r.url or er.append(r.url))
    g.goto('http://localhost:8831/');g.wait_for_timeout(1500);n=[0]
    def snap():n[0]+=1;g.screenshot(path=f'out_{name}{n[0]}.png')
    pos=lambda nm:g.evaluate('n=>{const c=__d.cards.find(c=>c.d.n==n);return[c.x,c.y]}',nm)
    pt=lambda k,i=0:g.evaluate('([k,i])=>{const L=__d.L(),v=k=="units"?L.units[i]:L[k];return[__d.X(v[0]),__d.Y(v[1])]}',[k,i])
    def drag(nm,t,off=(0,0),hold=False):
        x,y=pos(nm);g.mouse.move(x-8,y-10);g.wait_for_timeout(300);x,y=pos(nm);g.mouse.down();g.mouse.move((x+t[0])/2,(y+t[1])/2,steps=4);g.mouse.move(t[0]+off[0],t[1]+off[1],steps=4);g.wait_for_timeout(350)
        if hold:snap()
        g.mouse.up();g.wait_for_timeout(1300)
    print(er);snap();drag('Vera Halt',pt('units',0),hold=True);drag('Red Courier',pt('units',1));drag('Null Clerk',pt('units',2))
    for k in('Mono Blades','Deep Tide','Meltdown'):drag(k,pt('bank'),(0,40))
    snap();q=g.evaluate('__d.q()')
    b1=g.evaluate('__d.cards.filter(c=>c.zone=="bank").map(c=>[c.x,c.y,c.flat])');print(b1)
    if b1:g.mouse.click(b1[0][0],b1[0][1]+q*1.6)
    g.wait_for_timeout(500)
    d=g.evaluate('__d.dice.filter(o=>o.zone=="fix").map(o=>[o.x,o.y])')
    for x,y in(d[5],d[2],d[0]):g.mouse.click(x,y);g.wait_for_timeout(1700)
    x,y=pt('leg');g.mouse.click(x,y);g.wait_for_timeout(2300);snap();print(g.evaluate('__d.s()'))
    x,y=pt('leg');g.mouse.click(x,y);g.wait_for_timeout(1600);
    for k in('Hand','Button','Lever','Key card'):
        g.click(f'#bar button:has-text("{k}")');g.wait_for_timeout(400);x,y=pt('end');g.mouse.click(x,y)
        if k=='Button':g.wait_for_timeout(300);g.mouse.click(x,y)
        g.wait_for_timeout(250);r=g.evaluate('__d.s()');g.wait_for_timeout(500);snap();g.wait_for_timeout(4300);print(k,r,g.evaluate('__d.s()'))
    print('flat',g.evaluate('__d.cards.filter(c=>c.zone=="bank").map(c=>c.flat)'),g.evaluate('__d.dice.map(o=>o.zone).join()'));snap();print('ERR',er);b.close()
srv.kill()
