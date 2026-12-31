from pr import *
# 2  CUT AND PRINTED: two or three flat inks, big and cropped, cut by hand, colours a little out of place
def gouge(r,x0,y0,x1,y1,n,a,l=(18,60),w=(1.5,4.5)):
    s=''
    for _ in range(n): x,y=r.uniform(x0,x1),r.uniform(y0,y1); L=r.uniform(*l); t=a+r.gauss(0,.10); q=r.uniform(*w); dx,dy=math.cos(t)*L,math.sin(t)*L; nx,ny=-math.sin(t)*q,math.cos(t)*q; s+=f'<path d="M{x:.0f} {y:.0f} Q{x+dx/2+nx:.1f} {y+dy/2+ny:.1f} {x+dx:.1f} {y+dy:.1f} Q{x+dx/2-nx:.1f} {y+dy/2-ny:.1f} {x:.0f} {y:.0f}Z"/>'
    return s
def necron():
    r=random.Random(4); n=11; A=(214,150); k=''; L=''; Rr=''   # stepped pyramid seen from the corner, in front of a big low sun
    for i in range(n):
        y0=A[1]+i*42; y1=y0+30; w0=(i+1)*17; w1=(i+1)*27; L+=f'<path d="M{A[0]-w0} {y0} L{A[0]} {y0+9} L{A[0]} {y1+9} L{A[0]-w0} {y1-2}Z"/>'; Rr+=f'<path d="M{A[0]+3} {y0+9} L{A[0]+w1} {y0-3} L{A[0]+w1} {y1-5} L{A[0]+3} {y1+9}Z"/>'
    out=f'<path d="M{A[0]-6} {A[1]-14} L{A[0]+16} {A[1]-14} L{A[0]+n*27+22} 610 L{A[0]-n*17-16} 610Z"/>'
    door=f'<path d="M{A[0]+64} 606 L{A[0]+68} 522 L{A[0]+104} 518 L{A[0]+110} 602Z"/>'
    sun='<circle cx="318" cy="250" r="176"/>'
    blk=mask('<path d="M0 0 H500 V698 H0Z"/>'+wh(sun+gouge(r,0,8,500,250,58,.04,(30,120),(1,2.8)))+out+wh(Rr)+door+wh(gouge(r,0,622,500,690,30,.03,(50,150),(1.5,4))))
    g1=mask(sun+Rr+'<path d="M0 614 H500 V698 H0Z"/>'); g2=mask(L)
    press((232,226,205),[(g1,(70,180,100),(3,-2),1),(blk,(24,30,28),(0,0),1),(g2,(38,92,64),(1,1),1)],'l_necron',3,.9,.8)
def cats():
    r=random.Random(7); head='M-30 760 C-50 560 10 418 66 372 L58 176 C60 160 72 158 82 168 L196 290 C230 280 280 280 314 290 L428 168 C438 158 452 160 452 176 L440 372 C500 420 560 560 530 760Z'
    st_=''.join(f'<path d="{d}"/>' for d in('M250 296 Q262 350 250 404 Q238 350 250 296Z','M206 304 Q226 352 222 392 Q200 356 206 304Z','M294 304 Q274 352 278 392 Q300 356 294 304Z','M20 520 Q76 520 112 548 Q66 552 14 548Z','M8 590 Q70 582 116 600 Q66 612 2 616Z','M480 520 Q424 520 388 548 Q434 552 486 548Z','M492 590 Q430 582 384 600 Q434 612 498 616Z'))
    eyes=''.join(f'<path d="M{x-46} 484 Q{x} 438 {x+46} 484 Q{x} 520 {x-46} 484Z"/>' for x in(158,342)); pup=''.join(f'<ellipse cx="{x}" cy="481" rx="9" ry="21"/>' for x in(158,342))
    nose='<path d="M226 566 Q250 556 274 566 Q268 590 250 596 Q232 590 226 566Z"/>'; mouth='<path d="M250 594 V622 M250 622 Q222 652 190 634 M250 622 Q278 652 310 634" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round"/>'
    wk=''.join(f'<path d="M{250+s*70} {600+i*16} Q{250+s*170} {586+i*22} {250+s*268} {578+i*34}" fill="none" stroke="#000" stroke-width="4"/>' for s in(-1,1) for i in range(3))
    ear='<path d="M84 212 L160 296 Q112 322 92 356Z M426 212 L350 296 Q398 322 418 356Z"/>'
    o=mask(f'<path d="{head}"/>'+wh(eyes+ear+'<path d="M250 548 C170 552 120 640 130 720 H370 C380 640 330 552 250 548Z"/>'))
    k=mask(st_+pup+mouth+wk+''.join(f'<path d="M{x-50} 486 Q{x} 430 {x+50} 486 Q{x} 446 {x-50} 486Z"/>' for x in(158,342))+wh('')+gouge(r,60,390,440,440,0,0))
    pk=mask(ear+nose+'<path d="M0 0 H500 V698 H0Z" fill="none"/>'); bg=mask('<rect width="500" height="698"/>'+wh(f'<path d="{head}"/>')+wh(gouge(r,0,0,500,150,46,.9,(24,70),(1.5,4))+gouge(r,0,150,60,560,14,1.3)+gouge(r,450,150,500,560,14,1.3)))
    press((240,231,212),[(bg,(33,78,84),(0,0),1),(o,(224,112,42),(2,2),1),(pk,(222,120,122),(-2,1),1),(k,(38,28,30),(0,0),1)],'l_cats',5,1.0,1.1)
def arasaka():
    r=random.Random(9); tw='<path d="M292 698 V236 H318 V150 H336 V96 H352 V150 H372 V236 H398 V698Z M150 698 V430 H236 V698Z M414 698 V372 H500 V698Z M0 698 V548 H92 V698Z M92 698 V610 H150 V698Z"/>'
    win=''.join(f'<rect x="{x}" y="{y}" width="9" height="4"/>' for x in range(302,392,15) for y in range(262,690,13) if r.random()<.62)+''.join(f'<path d="M414 {y} H500 v5 H414Z"/>' for y in range(392,690,18))+''.join(f'<rect x="{x}" y="446" width="5" height="252"/>' for x in range(160,232,14))
    red='<circle cx="150" cy="238" r="214"/>'
    k=mask(tw+wh(win)+'<rect x="0" y="0" width="0" height="0"/>'+txt('荒',74,196,150,'Noto Serif CJK JP')+txt('坂',74,346,150,'Noto Serif CJK JP'))
    rd=mask(red+wh(gouge(r,0,40,360,440,46,.0,(40,130),(1,2.6))))
    press((236,229,214),[(rd,(206,32,36),(3,2),1),(k,(24,22,24),(0,0),1)],'l_arasaka',7,.8,1.1)
def night():
    r=random.Random(3); k=''; vx,vy=250,-240   # looking up between towers
    def q(x0,x1,y): f=lambda x,y_:(vx+(x-vx)*(y_-vy)/(698-vy),y_); return f(x0,y),f(x1,y)
    def tower(x0,x1,top,rows,cols,side):
        nonlocal k; a,b=q(x0,x1,top); c,d=q(x0,x1,698); k+=f'<path d="{P([a,b,d,c])}"/>'; w=''
        for i in range(rows):
            t0=top+(698-top)*((i+.25)/rows)**1.0; t1=top+(698-top)*((i+.78)/rows)
            for j in range(cols):
                if r.random()<.24: continue
                u0=x0+(x1-x0)*(j+.16)/cols; u1=x0+(x1-x0)*(j+.84)/cols; e,f_=q(u0,u1,t0); g,h=q(u0,u1,t1); w+=f'<path d="{P([e,f_,h,g])}"/>'
        return w
    w=tower(-330,60,60,17,5,0)+tower(440,830,-20,18,5,1); w2=tower(90,214,300,15,3,0)+tower(290,410,214,18,3,0)
    sg='<path d="M52 250 L104 262 L104 560 L52 560Z"/>'; 
    for i,c in enumerate('夜の街'): pass
    m=mask('<path d="M404 236 L452 226 L452 560 L404 552Z M214 470 H290 V506 H214Z"/>'+wh(txt('夜',428,300,46,'Noto Sans CJK JP')+txt('の',428,366,42,'Noto Sans CJK JP')+txt('街',428,434,46,'Noto Sans CJK JP')+txt('24',428,508,40,'Tektur')+txt('OPEN',252,498,25,'Tektur')))
    k2=mask(k+wh(w+w2)+'<path d="M0 640 H500 V698 H0Z M120 116 L380 86 L380 89 L120 121Z M100 200 L400 176 V179 L100 206Z" opacity="1"/>'+''.join(f'<path d="M{x} 640 v-22 q0 -8 6 -8 q6 0 6 8 v22Z"/><circle cx="{x+6}" cy="604" r="5.5"/>' for x in(226,244,268))+wh('<path d="M404 236 L452 226 L452 560 L404 552Z M214 470 H290 V506 H214Z"/>'))
    press((247,212,20),[(m,(232,38,110),(3,-2),1),(k2,(22,20,26),(0,0),1)],'l_night',9,.7,1.0)
if __name__=='__main__': necron(); cats(); arasaka(); night()
