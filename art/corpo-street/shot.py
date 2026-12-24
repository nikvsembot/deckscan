import sys,subprocess,time
from playwright.sync_api import sync_playwright
name,W,H=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);port=8840+len(name)
srv=subprocess.Popen(['python3','-m','http.server',str(port),'-d','demo'],stdout=-3,stderr=-3);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox']);g=b.new_page(viewport={'width':W,'height':H});er=[]
    g.on('pageerror',lambda e:er.append(str(e)));g.on('response',lambda r:r.status>=400 and er.append(r.url))
    g.goto(f'http://localhost:{port}/');g.wait_for_timeout(2500);print(er);n=[0]
    def snap():n[0]+=1;g.screenshot(path=f's_{name}{n[0]}.png')
    print('fps',g.evaluate("()=>new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)})()})"))
    S=lambda:g.evaluate('__d.s()');A=g.evaluate('__d.A()')
    def drag(x,y,X,Y,hold=0,w=900):
        g.mouse.move(x,y);g.wait_for_timeout(260);g.mouse.down();g.mouse.move((x+X)/2,(y+Y)/2,steps=4);g.mouse.move(X,Y,steps=5);g.wait_for_timeout(420)
        if hold:snap()
        g.mouse.up();g.wait_for_timeout(w)
    def hand(i=0,t=None):
        h=[c for c in g.evaluate('__d.hand()') if t is None or c[1]==t];c=h[i];return c[2]-(8 if len(h)>1 else 0),min(c[3],H-14)
    ux=(A['me']['u'][0]+A['me']['u'][1])/2;uy=A['me']['u'][2];tw=A['me']['tw'];T=(tw['x']+390*tw['s'],tw['y']-60)
    snap();x,y=hand(0,'u');drag(x,y,ux,uy,1);x,y=hand(0,'u');drag(x,y,ux+90,uy)
    x,y=hand(0,'o');drag(x,y,*T,1);x,y=hand(0,'u');drag(x,y,*T);snap();print(S())
    q=g.evaluate('__d.sh()');g.mouse.click(*q[0]);g.wait_for_timeout(500);print('press',S())
    d=g.evaluate('__d.d()');
    for i in(5,2):g.mouse.click(*d[i]);g.wait_for_timeout(1500)
    l=A['me']['leg'];g.mouse.click(l[0][0],l[1]);g.wait_for_timeout(900);snap()
    m=g.evaluate('__d.mu()');r=g.evaluate('__d.ru()');drag(m[0][0],m[0][1],r[0][0],r[0][1],0,1300);snap();print('attack',S())
    for k in range(5):
        g.click('.end');g.wait_for_timeout(1700 if k==1 else 1200)
        if k==1:snap()
        g.wait_for_timeout(5200)
        for j in range(2):
            h=g.evaluate('__d.hand()')
            if len(h)>1:
                x,y=hand(0);t='u' if h[0][1]=='u' and j==0 else 's'
                drag(x,y,*((ux,uy) if t=='u' else T),0,600)
        print(k,S())
    snap();h=g.evaluate('__d.hand()');bl=[c for c in h if c[0]=='Blackout']
    if bl:drag(bl[0][2]-8,min(bl[0][3],H-14),ux,uy,0,1500);snap()
    print('ERR',er);b.close()
finally:srv.kill()
