from pr import *
# 3  QUIET: one colour, very little on it, like good packaging
def necron():
    s=''.join(st(f'M250 {520-i*0} m{-(14+i*15)} {i*13} L250 {520-i*13-14-0} L{250+14+i*15} {520+i*13}',2.4) for i in range(0))
    g=''.join(f'<path d="M{250-i*21} 560 V{560-(7-i)*21} H{250-i*21+21*0+ (0)}" fill="none" stroke="#000" stroke-width="3"/>' for i in range(0))
    p=[(103,560)]; 
    for i in range(7): p+=[(103+i*21,560-(i+1)*20),(103+(i+1)*21,560-(i+1)*20)]
    p2=[(500-x,y) for x,y in reversed(p)]; s=st(P(p+p2,False),3.2)+'<circle cx="250" cy="372" r="15"/>'+st('M60 560 H440',3.2)
    press((22,34,31),[(mask(s),(134,222,150),(0,0),1)],'q_necron',3,0,.6,0)
def cats():
    k=mask('<path d="M330 698 C300 640 330 566 396 560 C400 536 392 520 398 498 L428 520 C440 517 452 517 463 520 L494 496 C500 520 496 540 500 556 V698Z"/>'); 
    f=mask('<path d="M418 548 q9 9 18 0 M458 548 q9 9 18 0 M441 562 q6 7 6 0 q0 7 6 0" fill="none" stroke="#000" stroke-width="3.4" stroke-linecap="round"/>')
    t=mask('<path d="M338 676 C250 690 214 640 232 604 C244 580 276 586 268 612" fill="none" stroke="#000" stroke-width="22" stroke-linecap="round"/>')
    press((196,92,58),[(np.maximum(k,t),(246,232,208),(0,0),1),(f,(92,40,28),(0,0),1)],'q_cats',5,0,.6,0)
def arasaka():
    s='<rect x="40" y="40" width="54" height="54"/>'
    w=txt('荒坂',40,640,58,'Noto Serif CJK JP','start')+txt('ARASAKA CORPORATION',40,664,14.5,'Rajdhani','start','letter-spacing="1.6"')+txt('SECURITY / BANKING / LEGAL',460,58,12.5,'Rajdhani','end','letter-spacing="1.2"')+txt('LOT 2077-0813',460,75,12.5,'Rajdhani','end','letter-spacing="1.2"')+''.join(f'<rect x="{x}" y="620" width="{w_}" height="44"/>' for x,w_ in zip(range(352,460,6),[3,1.5,2,4,1.5,3,1.5,1.5,4,2,1.5,3,4,1.5,2,3,1.5,3]))
    press((26,24,26),[(mask(w),(232,226,216),(0,0),1),(mask(s),(214,30,38),(0,0),1)],'q_arasaka',7,0,.6,0)
def edge():
    big=f'<g transform="translate(425 32) rotate(90)">{txt("EDGERUNNER",0,0,103,"Tektur","start","textLength=&quot;0&quot;")}</g>'.replace('textLength=&quot;0&quot;','')
    s=big+txt('NC / 2077',40,640,17,'Rajdhani','start','letter-spacing="1.6"')+txt('NO REFUNDS. NO RESURRECTIONS.',40,662,14.5,'Rajdhani','start','letter-spacing="1.2"')+'<path d="M40 40 H112 V52 H40Z M40 60 H88 V66 H40Z"/>'
    press((250,222,18),[(mask(s),(20,19,20),(0,0),1)],'q_edge',9,0,.6,0)

N=.6
def tyranid():   # three claw marks
    c=''.join(f'<path d="M{x} {y} C{x-22} {y+70} {x-60} {y+l*.62} {x-104} {y+l} C{x-74} {y+l*.6} {x-46} {y+66} {x-14} {y-4}Z"/>' for x,y,l in((452,58,250),(408,40,300),(362,52,232)))
    press((58,30,66),[(mask(c),(226,196,214),(0,0),1)],'q_tyranid',11,0,N,0)
def chaos():   # a horned head coming up from below
    h='<path d="M300 652 C330 640 352 612 356 574 C360 536 350 508 332 482 C378 500 404 540 402 588 C400 640 366 682 318 698 Z"/>'
    r=''.join(f'<path d="M{397-i*7} {604+i*20} q-24 -4 -40 {-15+i}" fill="none" stroke="#000" stroke-width="3"/>' for i in range(4))
    m=lambda q:q+f'<g transform="translate(500 0) scale(-1 1)">{q}</g>'
    a=mask(m(h)+'<path d="M168 698 C168 640 204 606 250 606 C296 606 332 640 332 698Z"/>'); b=mask(m(r)+m('<path d="M268 676 L308 660 L304 684 Q288 694 270 688Z"/>'))
    press((112,24,22),[(a,(238,222,196),(0,0),1),(b,(92,18,18),(0,0),1)],'q_chaos',13,0,N,0)
def imperium():   # a sword hanging from the top edge
    s='<path d="M345 0 H351 V34 H345Z M320 34 H376 V41 H320Z M343 41 H353 V330 L348 346 L343 330Z"/>'; w=st('M348 52 V322',1.6)
    l=''.join(f'<path d="M{348+sg*(26+i*1.5)} {398-i*17} q{sg*15} -3 {sg*17} -17 q{-sg*15} 2 {-sg*17} 17Z"/>' for i in range(0) for sg in(-1,1))
    press((24,34,72),[(mask(f'<g transform="translate(348 0) scale(1.35) translate(-348 0)">{s}</g>'),(220,178,92),(0,0),1),(mask(f'<g transform="translate(348 0) scale(1.35) translate(-348 0)">{w}</g>'),(24,34,72),(0,0),1)],'q_imperium',15,0,N,0)
def swamp():   # one bare tree, moon, still water
    r=random.Random(12); t=''
    def br(x,y,a,l,w,d):
        nonlocal t; x2=x+math.sin(a)*l; y2=y-math.cos(a)*l; mx=(x+x2)/2+r.uniform(-4,4); t+=f'<path d="M{x:.1f} {y:.1f} Q{mx:.1f} {(y+y2)/2:.1f} {x2:.1f} {y2:.1f}" fill="none" stroke="#000" stroke-width="{w:.1f}" stroke-linecap="round"/>'
        if d: [br(x2,y2,a+sg*r.uniform(.24,.62),l*r.uniform(.64,.84),w*.64,d-1) for sg in(-1,1)]
    br(142,560,.06,54,8,5); ln=st('M52 561 H300 M96 576 H214 M120 589 H176',2.6)
    press((44,56,42),[(mask(t+ln),(206,214,178),(0,0),1),(mask('<circle cx="352" cy="150" r="24"/>'),(232,226,170),(0,0),1)],'q_swamp',17,0,N,0)
def coast():   # a small boat on the horizon
    b='<path d="M338 418 H402 L390 434 H350Z M366 352 V412 H330Z M372 340 V412 H410Z"/>'; w=''.join(st('M'+' '.join(f'{"" if i else ""}{x0+i*24} {y} q6 -7 12 0 t12 0' if i==0 else 'q6 -7 12 0 t12 0' for i in range(n)),2.8) for x0,y,n in((40,470,7),(210,496,6),(76,522,4)))
    press((52,108,124),[(mask(b),(244,238,220),(0,0),1),(mask(st('M0 435 H330 M412 435 H500',2.6)+w),(196,222,220),(0,0),1)],'q_coast',19,0,N,0)
def table():   # cloth binding with a stamped star
    s=st('M52 0 V698',2.6)+st('M60 0 V698',1.4)+'<g transform="translate(276 236)"><path d="M0 -44 C4 -12 12 -4 44 0 C12 4 4 12 0 44 C-4 12 -12 4 -44 0 C-12 -4 -4 -12 0 -44Z"/><circle cx="46" cy="-40" r="4.5"/><circle cx="-40" cy="38" r="3.5"/><circle cx="58" cy="34" r="2.6"/></g>'
    press((96,34,38),[(mask(s),(218,176,104),(0,0),1)],'q_table',21,0,N*1.5,0)
def militech():
    c=''.join(f'<path d="M40 {48+i*24} L70 {66+i*24} L100 {48+i*24} V{60+i*24} L70 {78+i*24} L40 {60+i*24}Z"/>' for i in range(3))
    t=txt('MILITECH',40,640,46,'Tektur','start')+txt('PROPERTY OF NUSA. DO NOT OPEN.',40,662,14.5,'Rajdhani','start','letter-spacing="1.2"')+txt('AMMO / 9 MM / 60 CARDS',460,58,12.5,'Rajdhani','end','letter-spacing="1.2"')+txt('CRATE 04 OF 12',460,75,12.5,'Rajdhani','end','letter-spacing="1.2"')
    press((92,100,66),[(mask(t),(230,226,200),(0,0),1),(mask(c),(236,190,60),(0,0),1)],'q_militech',23,0,N*1.4,0)
def netwatch():   # everyone is a dot; one is being watched
    d=''.join(f'<circle cx="{54+i*28}" cy="{54+j*28}" r="2.7"/>' for i in range(15) for j in range(19) if (i,j)!=(10,6)); r_='<circle cx="334" cy="222" r="7.5"/>'+f'<circle cx="334" cy="222" r="17" fill="none" stroke="#000" stroke-width="2.4"/>'
    t=txt('NETWATCH',40,640,46,'Tektur','start')+txt('WE SEE YOU.',40,662,14.5,'Rajdhani','start','letter-spacing="1.2"')
    press((22,42,92),[(mask(d.replace('r="2.7"','r="2.7" opacity=".62"')+t),(196,216,240),(0,0),1),(mask(r_),(240,72,62),(0,0),1)],'q_netwatch',25,0,N,0)
def kangtao():
    r_='<circle cx="250" cy="250" r="62"/>'; t=txt('康陶',460,648,58,'Noto Serif CJK JP','end')+txt('KANG TAO ARMS',460,668,14.5,'Rajdhani','end','letter-spacing="1.6"')+txt('SMART WEAPONS',40,58,12.5,'Rajdhani','start','letter-spacing="1.2"')+txt('IT NEVER MISSES',40,75,12.5,'Rajdhani','start','letter-spacing="1.2"')
    b=st('M0 560 C120 560 150 470 196 300',2.6)+'<path d="M203 274 L204 303 L189 299Z"/>'
    press((238,232,218),[(mask(r_),(196,34,30),(0,0),1),(mask(t+b),(30,26,24),(0,0),1)],'q_kangtao',27,0,N,0)
def nightcity():
    r=random.Random(8); x=0; p=[(0,698)]; wn=''
    while x<500: w=r.choice((22,28,34,42)); h=r.randint(60,190)*(1.0 if 150<x<360 else .7); p+=[(x,698-h),(x+w,698-h)]; wn+=''.join(f'<rect x="{x+6+i*8}" y="{698-h+10+j*12:.0f}" width="4" height="5"/>' for i in range(int((w-8)/8)) for j in range(int((h-14)/12)) if r.random()<.10); x+=w
    p.append((500,698)); t=txt('NIGHT CITY',40,72,40,'Tektur','start')+txt('POP. 6,900,000. MINUS ONE.',40,96,14.5,'Rajdhani','start','letter-spacing="1.2"')
    press((66,42,104),[(mask(f'<path d="{P(p)}"/>'),(26,18,44),(0,0),1),(mask(t+wn),(250,108,150),(0,0),1)],'q_nightcity',29,0,N,0)
ALL='necron tyranid chaos imperium cats swamp coast table edge arasaka militech netwatch kangtao nightcity'.split()
if __name__=='__main__':
    for n in ALL: globals()[n]()
    o=Image.new('RGB',(5*294+16,3*416+14),(40,40,43))
    for k,n in enumerate(ALL): i=Image.open(f'q_{n}.png').resize((282,394),Image.LANCZOS); o.paste(i,(14+k%5*294,14+k//5*416),i)
    o.save('quiet.jpg',quality=93)
