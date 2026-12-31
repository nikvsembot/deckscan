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
    big=f'<g transform="translate(418 28) rotate(90)">{txt("EDGERUNNER",0,0,140,"Tektur","start","textLength=&quot;0&quot;")}</g>'.replace('textLength=&quot;0&quot;','')
    s=big+txt('NC / 2077',40,640,17,'Rajdhani','start','letter-spacing="1.6"')+txt('NO REFUNDS. NO RESURRECTIONS.',40,662,14.5,'Rajdhani','start','letter-spacing="1.2"')+'<path d="M40 40 H112 V52 H40Z M40 60 H88 V66 H40Z"/>'
    press((250,222,18),[(mask(s),(20,19,20),(0,0),1)],'q_edge',9,0,.6,0)
if __name__=='__main__': necron(); cats(); arasaka(); edge()
