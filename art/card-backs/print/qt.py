from prt import *
w,h=W/2,H/2; L=W>H; o='W' if L else 'P'; N=.45
def g(s): return mask(f'<g transform="scale(2)">{s}</g>')
def jp(t,x,y,s): return txt(t,x,y,s,'Noto Serif CJK JP')
def small(a,b,x,y,an='start'): return txt(a,x,y,8.5,'Rajdhani',an,'letter-spacing="1"')+txt(b,x,y+12,8.5,'Rajdhani',an,'letter-spacing="1"')
def arasaka():   # huge, almost invisible name; one red square
    big=jp('荒',w*.70,h*.62,h*.74)+jp('坂',w*1.02,h*1.02,h*.74) if L else jp('荒',w*.40,h*.36,w*1.05)+jp('坂',w*.66,h*.86,w*1.05)
    press((20,18,20),[(g(big),(32,27,29),(0,0),1),(g(f'<rect x="{w-46}" y="18" width="28" height="28"/>'),(190,28,34),(0,0),1),(g(small('ARASAKA CORPORATION','TOWER, FLOOR 120',18,h-28)),(120,110,106),(0,0),1)],'t2_arasaka'+o,31,0,N)
def rain():   # thin rain over a dark skyline
    r=random.Random(6); ln=''.join(f'<path d="M{x:.0f} {y:.0f} l{-l*.22:.1f} {l:.1f}" stroke="#000" stroke-width="{r.choice((.8,.8,1.2))}"/>' for x,y,l in((r.uniform(0,w*1.1),r.uniform(-20,h),r.uniform(12,46)) for _ in range(int(w*h/2300))))
    def sky(seed,base,a,b):
        q=random.Random(seed); x=-4; p=[(-4,h+4)]; wn=[]
        while x<w+4: ww=q.choice((16,22,28,36)); hh=q.uniform(a,b); p+=[(x,h-base-hh),(x+ww,h-base-hh)]; wn+=[(x+5+i*7,h-base-hh+8+j*10) for i in range(int((ww-6)/7)) for j in range(int((base+hh-10)/10)) if q.random()<.07]; x+=ww
        return f'<path d="{P(p+[(w+4,h+4)])}"/>',wn
    s1,_=sky(3,0,h*.20,h*.44); s2,wn=sky(9,0,h*.06,h*.24); lit=''.join(f'<rect x="{x:.0f}" y="{y:.0f}" width="2.6" height="3.6"/>' for x,y in wn)
    press((20,26,52),[(g(s1),(27,34,68),(0,0),1),(g(s2),(12,15,32),(0,0),1),(g(ln),(66,84,136),(0,0),.8),(g(lit),(236,112,150),(0,0),1),(g(small('NIGHT CITY','RAIN UNTIL MORNING',18,20)),(120,136,186),(0,0),1)],'t2_rain'+o,33,0,N)
def badlands():   # low sun, one road, power lines
    hz=h*.60 if L else h*.70; cx=w*.80 if L else w*.70; R_=min(w,h)*.20
    sun=f'<clipPath id="k"><rect x="0" y="0" width="{w}" height="{hz}"/></clipPath><circle cx="{cx}" cy="{hz-2}" r="{R_}" clip-path="url(#k)"/>'
    pl='';X0=[w*f for f in((.06,.20,.31,.395,.46,.51))]; K=[1,.72,.53,.40,.31,.25]; T=h*.34 if L else h*.24
    for x,k in zip(X0,K): pl+=f'<path d="M{x-1.6*k} {hz+10*k} V{hz-T*k} H{x+1.6*k} V{hz+10*k}Z M{x-15*k} {hz-T*k*.93} h{30*k} v{2.4*k} h{-30*k}Z M{x-11*k} {hz-T*k*.82} h{22*k} v{2.2*k} h{-22*k}Z"/>'
    for a,b,k1,k2 in zip(X0,X0[1:],K,K[1:]):
        for sg in(-14,14): pl+=f'<path d="M{a+sg*k1:.1f} {hz-T*k1*.94:.1f} Q{(a+b)/2:.1f} {hz-T*(k1+k2)/2*.80:.1f} {b+sg*k2:.1f} {hz-T*k2*.94:.1f}" fill="none" stroke="#000" stroke-width="{.9*k1+.2:.2f}"/>'
    rd=f'<path d="M{w*.555} {hz} L{w*.575} {hz} L{w*.98} {h} L{w*.40} {h}Z"/>'; ds=''.join(f'<path d="{P([(w*.565+(w*.125)*a-1-3*a,hz+(h-hz)*a),(w*.565+(w*.125)*a+1+3*a,hz+(h-hz)*a),(w*.565+(w*.125)*b+1+3*b,hz+(h-hz)*b),(w*.565+(w*.125)*b-1-3*b,hz+(h-hz)*b)])}"/>' for a,b in((.05,.10),(.17,.25),(.36,.48),(.64,.82)))
    press((62,34,24),[(g(sun),(176,84,40),(0,0),1),(g(f'<rect x="0" y="{hz}" width="{w}" height="{h-hz}"/>'),(48,27,20),(0,0),1),(g(rd),(36,21,17),(0,0),1),(g(ds),(150,112,72),(0,0),1),(g(pl),(26,15,13),(0,0),1),(g(small('BADLANDS','NEXT WATER 112 KM',18,20)),(168,120,86),(0,0),1)],'t2_badlands'+o,35,0,N)
def matrix():   # a grid of dots, a few of them joined into a route
    r=random.Random(14); st_=22; nx,ny=int((w-30)/st_)+1,int((h-30)/st_)+1; ox,oy=(w-(nx-1)*st_)/2,(h-(ny-1)*st_)/2; X=lambda i:ox+i*st_; Yy=lambda j:oy+j*st_
    d=''.join(f'<circle cx="{X(i):.1f}" cy="{Yy(j):.1f}" r="1.25"/>' for i in range(nx) for j in range(ny) if not(X(i)<126 and Yy(j)<44)); ln=nd=''
    for _ in range(7 if L else 8):
        i,j=(r.choice((r.randint(0,nx//5),r.randint(nx-nx//5-1,nx-1))),r.randint(0,ny-1)) if L else (r.randint(0,nx-1),r.choice((r.randint(0,ny//5),r.randint(ny-ny//5-1,ny-1)))); p=[(i,j)]
        for k in range(r.randint(3,5)): a,b=r.choice(((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,1),(1,-1))); n=r.randint(1,4); i=min(nx-1,max(0,i+a*n)); j2=min(ny-1,max(0,j+b*n)); j=j2; p.append((i,j))
        if any(X(a)<150 and Yy(b)<60 for a,b in p): continue
        ln+=st(P([(X(a),Yy(b)) for a,b in p],False),1.5,'stroke-linejoin="round"'); nd+=''.join(f'<circle cx="{X(a):.1f}" cy="{Yy(b):.1f}" r="3.2"/>' for a,b in(p[0],p[-1]))
    press((14,34,28),[(g(d),(40,80,64),(0,0),1),(g(ln),(58,128,92),(0,0),1),(g(nd),(120,214,150),(0,0),1),(g(small('NETRUNNER','7 DOORS OPEN',18,20)),(120,190,150),(0,0),1)],'t2_matrix'+o,37,0,N)
for f in(arasaka,rain,badlands,matrix): f()
