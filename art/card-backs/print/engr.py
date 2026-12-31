from pr import *
# 1  PLAYING CARD: one ink, white border, fine lines, same both ways up
def rose(cx,cy,R0,R1,n,k,turns=1,w=.9,ph=0):   # banknote rosette
    s=''
    for j in range(k):
        p=[]; 
        for i in range(361): t=i/360*2*math.pi; r=(R0+R1)/2+(R1-R0)/2*math.sin(n*t+ph+j/k*2*math.pi); p.append((cx+r*math.cos(t),cy+r*math.sin(t)))
        s+=st(P(p),w,'stroke="#fff"').replace('stroke="#000" ','')
    return s
def ws(d,w=1.4): return f'<path d="{d}" fill="none" stroke="#fff" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'
BASE='<rect x="26" y="26" width="448" height="646" rx="12"/>'
BORD=''.join(f'<rect x="{a}" y="{a}" width="{W-2*a}" height="{H-2*a}" rx="{max(2,14-(a-26)*.5)}" fill="none" stroke="#fff" stroke-width="{w}"/>' for a,w in((34,1.6),(40,3.4),(47,1.2)))
def necron():
    s=BASE+BORD; g=''
    for k in range(17):   # stepped pyramids, line inside line
        y=349-k*0; a=k*9.2; pts=[]; n=9
        for i in range(n+1): pts+= [(250-(196-a)*(1-i/n)-0,349-6-i*(250-a*1.1)/n),(250-(196-a)*(1-(i+1)/n) if i<n else 250,349-6-i*(250-a*1.1)/n)]
        L=pts; Rr=[(500-x,y_) for x,y_ in reversed(L)]; g+=ws(P(L+Rr,False),1.25 if k%4 else 2.6)
    for i in range(29): t=math.pi*(1+i/28); g+=ws(P([(250+math.cos(t)*0+math.cos(t)*70,122+math.sin(t)*0-0+math.sin(t)*0),(250,122)],False),0)
    g+=f'<circle cx="250" cy="84" r="26" fill="#fff"/><circle cx="250" cy="84" r="19"/><circle cx="250" cy="84" r="12" fill="#fff"/>'
    for i in range(24):
        t=i/24*2*math.pi; 
        if math.sin(t)<.5: g+=ws(P([(250+math.cos(t)*33,84+math.sin(t)*33),(250+math.cos(t)*(44 if i%2 else 54),84+math.sin(t)*(44 if i%2 else 54))],False),1.5) if 84+math.sin(t)*54>52 or 1 else ''
    for sx in(0,1):
        q=''
        for k in range(9): q+=ws(P([(56,70+k*22),(56+88-k*9,70+k*22),(56+88-k*9,70+k*22+11),(56,70+k*22+11)],False),1.2)
        g+=q if not sx else f'<g transform="translate(500 0) scale(-1 1)">{q}</g>'
    s+=two(f'<clipPath id="t"/>'+g)+'<rect x="50" y="344" width="400" height="10" fill="#fff"/><rect x="50" y="347.5" width="400" height="3"/>'
    press((244,241,230),[(mask(s),(13,84,58),(0,0),1)],'e_necron',3,0,.5)
def cats():
    s=BASE+BORD; g=''
    for k in range(13): g+=f'<circle cx="250" cy="349" r="{44+k*9}" fill="none" stroke="#fff" stroke-width="{1.2 if k%3 else 2.6}"/>'
    c=''
    for sx in(-1,1):
        q=f'<g transform="translate({250+sx*92} 330) scale({.72*sx} .72)"><path d="M58 -6 C120 -4 150 -44 128 -84 C112 -112 80 -96 92 -74" fill="none" stroke="#000" stroke-width="34" stroke-linecap="round"/><path d="{CAT_SIT}" stroke="#000" stroke-width="14"/><path d="M58 -8 C116 -6 142 -46 124 -80 C112 -100 88 -92 94 -76" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/><path d="{CAT_SIT}" fill="#fff"/><path d="M-34 -238 q10 9 20 0 M14 -238 q10 9 20 0 M-7 -222 q7 7 7 0 q0 7 7 0 M-10 -272 v16 M0 -275 v20 M10 -272 v16" fill="none" stroke="#000" stroke-width="4.4" stroke-linecap="round"/><path d="M-16 0 C-14 -30 -14 -60 -22 -84 M16 0 C14 -30 14 -60 22 -84" fill="none" stroke="#000" stroke-width="3.6"/>'+''.join(f'<path d="M{sg*(68-i*3)} {-104+i*17} q{-sg*18} 3 {-sg*30} -5" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round"/>' for i in range(4) for sg in(-1,1))+'</g>'
        c+=q
    for sx in(-1,1):   # wool thread flourishes in the corners
        p=[]; 
        for i in range(200): t=i/199*4.6*math.pi; r=6+t*2.9; p.append((250+sx*(150+math.cos(t)*r),104+math.sin(t)*r))
        c+=ws(P(p,False),2.6); c+=ws(f'M{250+sx*104} 112 C{250+sx*70} 150 {250+sx*30} 60 250 74',2.6)
    for i in range(11): x=60+i*38; c+=f'<g transform="translate({x} 62) scale(.55)" fill="#fff"><ellipse cx="0" cy="5" rx="7" ry="5.6"/><circle cx="-8" cy="-3" r="3"/><circle cx="-3" cy="-8" r="3.2"/><circle cx="3" cy="-8" r="3.2"/><circle cx="8" cy="-3" r="3"/></g>'
    s+=g+two(c)+'<circle cx="250" cy="349" r="22"/><circle cx="250" cy="349" r="18" fill="none" stroke="#fff" stroke-width="2.4"/><g transform="translate(250 351) scale(1.05)" fill="#fff"><ellipse cx="0" cy="4" rx="6.6" ry="5.2"/><circle cx="-7.4" cy="-3" r="2.6"/><circle cx="-2.8" cy="-7.4" r="2.8"/><circle cx="2.8" cy="-7.4" r="2.8"/><circle cx="7.4" cy="-3" r="2.6"/></g>'
    press((246,240,226),[(mask(s),(178,62,36),(0,0),1)],'e_cats',5,0,.5)
def arasaka():
    s=BASE; g=''; R_=36
    for j in range(24,-1,-1):
        pass
    for j in range(0,40):
        y=20+j*R_*.5*1.0*1.0
        for i in range(-1,9):
            x=i*R_*2+(R_ if j%2 else 0)-2; g+=f'<circle cx="{x}" cy="{y+R_}" r="{R_}"/>'+''.join(f'<circle cx="{x}" cy="{y+R_}" r="{r}" fill="none" stroke="#fff" stroke-width="{w}"/>' for r,w in((R_-1.2,2.0),(R_-8,1.1),(R_-13,1.1),(R_-18,1.1),(R_-25,2.2)))
    s=f'<clipPath id="c"><rect x="26" y="26" width="448" height="646" rx="12"/></clipPath><g clip-path="url(#c)">{g}</g><rect x="26" y="26" width="448" height="646" rx="12" fill="none" stroke="#000" stroke-width="22"/>'.replace('rx="12" fill="none"','rx="12" fill="none"')+BORD.replace('x="34" y="34"','x="33" y="33"')
    s+='<circle cx="250" cy="349" r="128"/><circle cx="250" cy="349" r="122" fill="none" stroke="#fff" stroke-width="2"/><circle cx="250" cy="349" r="114" fill="#fff"/>'
    s+=txt('荒',250,338,86,'Noto Serif CJK JP')+txt('坂',250,428,86,'Noto Serif CJK JP')
    press((243,238,228),[(mask(s),(160,16,28),(0,0),1)],'e_arasaka',7,0,.5)
def night():
    r=random.Random(5); g=''; x=62
    while x<436:
        w=r.choice((26,32,38,46)); h=r.randint(90,258); w=min(w,438-x); g+=f'<rect x="{x}" y="{349-h}" width="{w}" height="{h}" stroke="#fff" stroke-width="1.6"/>'
        m=r.randint(0,4)
        if m==0: g+=''.join(ws(f'M{x+4} {349-h+8+i*6} H{x+w-4}',1.2) for i in range(int((h-10)/6)))
        elif m==1: g+=''.join(ws(f'M{x+5+i*5} {349-h+8} V344',1.2) for i in range(int((w-6)/5)))
        elif m==2: g+=''.join(f'<rect x="{x+5+i*8}" y="{349-h+9+j*11}" width="4.6" height="6.4" fill="#fff"/>' for i in range(int((w-6)/8)) for j in range(int((h-14)/11)) if r.random()<.72)
        elif m==3: g+=''.join(ws(f'M{x+3} {349-h+16+i*13} L{x+w/2} {349-h+7+i*13} L{x+w-3} {349-h+16+i*13}',1.3) for i in range(int((h-14)/13)))
        else: g+=f'<rect x="{x+4}" y="{349-h+6}" width="{w-8}" height="{h-6}" fill="#fff"/>'+''.join(f'<rect x="{x+7+i*8}" y="{349-h+11+j*11}" width="4.6" height="6.4"/>' for i in range(int((w-12)/8)) for j in range(int((h-14)/11)))
        if r.random()<.6: g+=ws(f'M{x+w/2} {349-h} v{-r.randint(14,34)}',1.6)
        x+=w
    sun=''.join(f'<path d="M250 200 m{-108} 0" />' for _ in range(0))+''.join(ws(f'M{250-math.sqrt(max(0,104**2-(y-168)**2)):.1f} {y} H{250+math.sqrt(max(0,104**2-(y-168)**2)):.1f}',max(1.1,5.4-(y-64)*.024)) for y in range(68,272,8))
    s=BASE+two(sun+g)+'<rect x="50" y="341" width="400" height="16"/><rect x="50" y="344" width="400" height="10" fill="#fff"/>'+BORD
    press((243,240,232),[(mask(s),(38,32,92),(0,0),1)],'e_night',9,0,.5)
if __name__=='__main__': necron(); cats(); arasaka(); night()
