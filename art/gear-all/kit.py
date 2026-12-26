import os; os.environ['KIT']='1'
import sys,math,cairosvg
from whole import *
C0,P0,R0,Y0,V0='#4fe0ff','#ff3f8e','#ff3348','#ffd23f','#d86bff'
def pp(p): return ' '.join(f'{x:.1f},{y:.1f}' for x,y in p)
class Art:
    "one drawn piece: dark glass body, bright edges, fine detail"
    def __init__(s,c=C0): s.o=[]; s.c=c; s.d=[]
    def b(s,p,t=.30,c=None,w=2.6,dark=.80):
        c=c or s.c; i=len(s.d); ys=[y for _,y in p]; s.d.append(f'<linearGradient id="g{i}" gradientUnits="userSpaceOnUse" x1="0" y1="{min(ys):.1f}" x2="0" y2="{max(ys):.1f}"><stop offset="0" stop-color="{c}" stop-opacity="{min(1,t*1.9):.2f}"/><stop offset=".45" stop-color="{c}" stop-opacity="{t:.2f}"/><stop offset="1" stop-color="{c}" stop-opacity="{t*.45:.2f}"/></linearGradient>')
        s.o+= [f'<polygon points="{pp(p)}" fill="#041019" fill-opacity="{dark}"/>',f'<polygon points="{pp(p)}" fill="url(#g{i})" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"/>']; return s
    def l(s,p,w=1.8,c=None,o=1.): s.o.append(f'<polyline points="{pp(p)}" fill="none" stroke="{c or s.c}" stroke-width="{w}" stroke-opacity="{o}" stroke-linecap="round" stroke-linejoin="round"/>'); return s
    def f(s,p,c='#eafcff',o=1.): s.o.append(f'<polygon points="{pp(p)}" fill="{c}" fill-opacity="{o}"/>'); return s
    def e(s,x,y,r,w=2.2,c=None,fill=None,o=1.): s.o.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill or "none"}" fill-opacity="{o}" stroke="{c or s.c}" stroke-width="{w}"/>'); return s
    def p(s,d,w=2.4,c=None,fill='none',fo=1.,o=1.): s.o.append(f'<path d="{d}" fill="{fill}" fill-opacity="{fo}" stroke="{c or s.c}" stroke-opacity="{o}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'); return s
    def slots(s,x,y,n,dx,w,h,sk=0,c=None):
        for i in range(n): s.f([(x+i*dx+sk,y),(x+i*dx+w+sk,y),(x+i*dx+w,y+h),(x+i*dx,y+h)],c or s.c,.95)
        return s
    def ras(s,M):
        a,b,c,d,e,f=M[0][0],M[1][0],M[0][1],M[1][1],M[0][2],M[1][2]
        svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{CW}" height="{CH}"><defs>{"".join(s.d)}</defs><g transform="matrix({a:.5f} {b:.5f} {c:.5f} {d:.5f} {e:.2f} {f:.2f})">{"".join(s.o)}</g></svg>'
        q=cv2.imdecode(np.frombuffer(cairosvg.svg2png(bytestring=svg.encode()),np.uint8),cv2.IMREAD_UNCHANGED).astype(np.float32)/255; return q
def lay(o,art,M,glow_=1.,scan=.16,k=1.):
    q=art.ras(M); a=q[...,3]*k; c=q[...,:3]*(1-scan+scan*2*((YY%4)<2)*.5)[...,None]; o=o*(1-a[...,None])+c*a[...,None]; li=np.clip(c.max(2)*a-.45,0,1)[...,None]*c; return scr(o,G(li,3)*.9*glow_+G(li,11)*1.5*glow_+G(li,30)*1.0*glow_)
def pos(x,y,k=1.,rot=0,mir=False):
    t=math.radians(rot); R=np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]])*k
    if mir: R=R@np.diag([-1,1])
    return np.column_stack([R,[OX+x,OY+y]])
# ---------- weapons: side view, muzzle right, drawn around (0,0), about 560 wide ----------
def w_guts():
    a=Art()
    a.b([(-280,-22),(-262,-46),(-196,-50),(-168,-34),(-150,-34),(-150,24),(-176,30),(-206,74),(-262,84),(-280,60)],.26)           # stock
    a.l([(-262,-24),(-204,-28),(-184,-10),(-214,52),(-256,60),(-262,-24)],1.6,o=.8)
    a.b([(-150,-58),(-104,-72),(86,-72),(112,-54),(112,38),(70,46),(-96,46),(-150,28)],.34)                                      # big body
    a.b([(-92,46),(-44,46),(-62,122),(-84,134),(-122,128),(-118,112)],.28); a.slots(-104,64,4,-3,30,4)                            # grip
    a.p('M -44 46 L -40 74 L 2 78 L 14 46',2.4); a.l([(-22,48),(-26,66)],3)
    a.b([(112,-58),(254,-58),(266,-46),(266,-6),(112,-6)],.24); a.b([(258,-66),(286,-66),(286,2),(258,2)],.42)                      # barrel + brake
    a.f([(266,-54),(280,-54),(280,-44),(266,-44)]); a.f([(266,-24),(280,-24),(280,-14),(266,-14)])
    a.b([(120,2),(236,2),(244,12),(238,44),(226,54),(132,54),(120,42)],.34,P0); a.slots(134,12,8,12.5,5,32,5,P0)                     # pump
    a.b([(-120,-92),(96,-92),(104,-72),(-128,-72)],.2); a.slots(-112,-88,16,13,7,10)                                              # rail
    a.b([(-128,-44),(-20,-44),(-6,-28),(-20,-4),(-128,-4)],.40,P0); a.f([(-120,-36),(-30,-36),(-24,-28),(-120,-28)],P0,.9)          # paint block
    a.l([(6,-52),(92,-52),(98,-40),(98,22),(20,22),(6,8),(6,-52)],1.6); a.slots(22,-38,4,18,10,44,-6); a.e(-134,12,6)
    for i in range(4): a.b([(-6+i*24,28),(12+i*24,28),(12+i*24,42),(-6+i*24,42)],.5,P0,1.6)                                       # shells
    return a
def w_zhuo():
    a=Art()
    a.b([(-280,-30),(-226,-48),(-180,-40),(-168,-20),(-168,18),(-206,24),(-236,58),(-272,62),(-280,44)],.24); a.l([(-262,-22),(-206,-30),(-192,-6),(-222,8),(-246,42),(-262,44),(-262,-22)],1.6)
    a.p('M -168 -46 Q -120 -84 -30 -84 L 92 -84 Q 118 -84 126 -62 L 126 34 Q 118 56 92 56 L -110 56 Q -160 48 -168 20 Z',2.8,None,'#041019',.82); a.p('M -168 -46 Q -120 -84 -30 -84 L 92 -84 Q 118 -84 126 -62 L 126 34 Q 118 56 92 56 L -110 56 Q -160 48 -168 20 Z',2.8,None,C0,.26)
    a.b([(-104,56),(-52,56),(-70,130),(-94,140),(-130,132)],.28); a.p('M -52 56 L -46 84 L -4 88 L 10 56',2.4); a.l([(-28,58),(-32,76)],3)
    for r in range(2):                                                                                                         # eight barrels
        for i in range(2): a.b([(126,-72+r*66+i*28),(262,-72+r*66+i*28),(270,-66+r*66+i*28),(270,-52+r*66+i*28),(262,-46+r*66+i*28),(126,-46+r*66+i*28)],.30); a.e(264,-59+r*66+i*28,7.5,2.6,P0,'#ff9ac2')
    a.b([(168,-86),(192,-86),(192,62),(168,62)],.42); a.b([(222,-86),(242,-86),(242,62),(222,62)],.42); 
    a.b([(-30,-112),(60,-112),(76,-98),(76,-84),(-46,-84)],.40,P0); a.e(58,-98,7,2,P0,'#ffd0e2'); a.l([(-20,-100),(38,-100)],2.4,P0)       # smart sight
    a.p('M -146 -30 Q -110 -62 -30 -62 L 84 -62',1.8); a.p('M -146 8 Q -110 -34 -20 -34 L 98 -34',1.8,o=.8); a.p('M -130 30 L 40 30 L 60 10 L 104 10',2.2,P0)
    a.slots(-92,-18,7,16,9,30,8); a.e(74,-10,14); a.e(74,-10,6,2,P0,'#ff9ac2'); return a
def w_night():
    a=Art()
    a.b([(-172,-66),(-150,-78),(196,-78),(212,-62),(212,-18),(-172,-18)],.34); a.slots(-154,-62,9,13,6,34,7)                        # slide
    a.b([(-20,-62),(66,-62),(58,-40),(-28,-40)],.10,P0,2.2,.9); a.l([(84,-48),(200,-48)],1.8); a.f([(204,-58),(214,-58),(214,-32),(204,-32)])
    a.b([(-172,-18),(178,-18),(170,12),(96,16),(60,34),(-164,34),(-184,14)],.24); a.b([(98,16),(170,12),(166,40),(112,42)],.40,P0); a.e(150,27,6,2,P0,'#ffd0e2')
    a.b([(-164,34),(-66,34),(-90,122),(-104,150),(-206,150),(-196,112)],.30)                                                    # grip
    for i in range(5): a.l([(-164-i*6,54+i*17),(-92-i*5,54+i*17)],2.2,o=.8)
    a.b([(-206,150),(-104,150),(-112,196),(-214,196)],.44,P0); a.l([(-200,166),(-118,166)],2,P0); a.l([(-203,180),(-121,180)],2,P0)
    a.p('M -66 34 L -58 76 Q -52 88 -36 88 L 26 88 Q 40 88 44 74 L 60 34',2.8); a.p('M -26 36 Q -14 56 -26 74',4)
    for i in range(5): a.f([(-44+i*20,-12),(-33+i*20,-12),(-43+i*20,8),(-54+i*20,8)],Y0,.95)                                     # the card's hazard stripes
    a.b([(-172,-90),(-140,-90),(-134,-78),(-172,-78)],.4); a.b([(176,-90),(194,-90),(198,-78),(172,-78)],.4); return a
def w_over():
    a=Art()
    a.b([(-300,-30),(-276,-40),(-204,-40),(-172,-26),(-140,-26),(-140,6),(-180,10),(-206,44),(-286,52),(-300,38)],.24); a.b([(-278,-22),(-214,-22),(-198,-8),(-222,24),(-278,30)],.05,None,1.8,.95)
    a.b([(-140,-40),(-20,-40),(-6,-30),(-6,14),(-30,20),(-128,20),(-140,10)],.36); a.b([(-122,20),(-84,20),(-100,82),(-140,84)],.28); a.p('M -84 20 L -80 42 L -48 44 L -40 20',2.2)
    a.b([(-34,20),(6,16),(18,70),(-20,76)],.42,P0); a.l([(-26,36),(8,32)],2,P0); a.l([(-23,52),(11,48)],2,P0)
    a.b([(-6,-30),(84,-26),(84,4),(-6,8)],.24); a.slots(6,-20,6,12,5,16)
    a.b([(84,-18),(120,-18),(120,-4),(84,-4)],.3); a.b([(120,-32),(134,-38),(276,-34),(288,-26),(288,6),(276,14),(134,18),(120,12)],.30)                 # wrapped silencer
    for i in range(9): a.l([(140+i*15,-36+i*.4),(148+i*15,-10),(140+i*15,16-i*.4)],2.,P0 if i%3==1 else None,.9)
    a.f([(288,-18),(298,-18),(298,-2),(288,-2)])
    a.b([(-112,-84),(-84,-92),(6,-88),(34,-96),(50,-90),(50,-58),(34,-52),(6,-60),(-84,-56),(-112,-62)],.34); a.e(44,-74,10,2.4,P0,'#ff9ac2'); a.b([(-74,-56),(-54,-56),(-54,-40),(-74,-40)],.4); a.b([(-14,-58),(6,-58),(6,-38),(-14,-38)],.4)
    a.b([(56,4),(72,4),(66,74),(52,96),(44,92),(52,68)],.30); a.b([(74,4),(86,4),(98,74),(112,92),(104,98),(86,76)],.24); return a
WEAP={'guts':(w_guts,(-280,286),(-92,134)),'zhuo':(w_zhuo,(-280,272),(-112,140)),'night':(w_night,(-214,214),(-90,196)),'over':(w_over,(-300,298),(-96,98))}
REF={'night':520}
def rail(o,ws,y):
    "weapons hang under the card, side by side, always inside the card's width"
    n=len(ws); g=22; w=(586-g*(n-1))/n
    for i,k in enumerate(ws):
        cx=i*(w+g)+w/2
        if k=='satori':
            p,s,t,_=Q['satori']; o=hol(o,p,simil(s,t,X(i*(w+g)+w*.09,y+44+ (30 if n==1 else 10)),X(i*(w+g)+w*.99,y+30),False),seed=3,own=.45,br=1.7); continue
        f,(x0,x1),(t,b)=WEAP[k]; z=min(w/max(x1-x0,REF.get(k,0)),1.0); o=lay(o,f(),pos(cx-(x0+x1)/2*z,y-t*z+8,z))
    return o
# ---------- built onto the card ----------
def g_jaw(o,y=818):
    "a steel lower jaw that bites the bottom edge"
    a=Art(); a.b([(-306,-58),(-284,-62),(-262,-20),(-196,14),(-96,30),(96,30),(196,14),(262,-20),(284,-62),(306,-58),(300,10),(262,58),(176,84),(70,96),(-70,96),(-176,84),(-262,58),(-300,10)],.30)
    for sg in(-1,1):
        a.e(sg*288,-30,8,2.4,P0,'#ff9ac2'); a.b([(sg*270,6),(sg*236,30),(sg*214,62),(sg*254,46),(sg*284,14)],.45,P0,2.); a.l([(sg*200,30),(sg*188,70)],2); a.l([(sg*104,46),(sg*98,84)],2); a.b([(sg*182,40),(sg*114,54),(sg*110,72),(sg*176,60)],.12,None,1.6,.95)
        a.l([(sg*44,50),(sg*64,58),(sg*64,84)],1.8)
    a.b([(-30,50),(30,50),(40,64),(26,86),(-26,86),(-40,64)],.45,P0,2.2)
    T=[]; 
    for i in range(13):
        x=-222+i*37; u=x/240; base=30-u*u*34; h=30 if i in(2,10) else 20; wd=15; a.b([(x-wd,base+4),(x-wd+3,base-h*.55),(x,base-h-10),(x+wd-3,base-h*.55),(x+wd,base+4)],.55,'#dff8ff',2.,.9)
    return lay(o,a,pos(293,y+6))
def g_arms(o,dx=0,mid=560):
    "two armoured fists hold the card from behind"
    for m in(False,True):
        a=Art(); a.b([(-150,250),(-128,120),(-104,70),(-70,48),(-26,60),(-22,120),(-50,196),(-62,262),(-116,290)],.26); a.b([(-134,130),(-108,78),(-76,60),(-50,72),(-62,120),(-92,170),(-128,196)],.40,P0,2.2)
        for i in range(3): a.l([(-128+i*8,206+i*22),(-66+i*3,196+i*22)],2)
        a.b([(-108,46),(-98,-40),(-74,-74),(-30,-86),(4,-78),(4,44),(-28,62),(-74,60)],.32)
        for i in range(4):   # fingers over the edge
            y=-80+i*33; a.b([(-34,y),(24,y+2),(44,y+9),(44,y+24),(26,y+29),(-34,y+28)],.36,None,2.4,.92); a.b([(-44,y+2),(-18,y+1),(-14,y+14),(-18,y+27),(-44,y+26),(-52,y+14)],.62,P0,2.); a.l([(8,y+4),(8,y+26)],1.8); a.f([(30,y+11),(40,y+12),(40,y+20),(30,y+20)])
        a.l([(-94,-30),(-64,-44),(-60,34)],2); a.e(-78,8,11); a.e(-78,8,4,2,P0,'#ff9ac2')
        o=lay(o,a,pos((586+dx) if m else -dx,mid,1.,0,m))
    return o
def g_spine(o):
    "vertebrae clamped down both long edges, joined by a cable, like the spine on the card"
    for m in(False,True):
        a=Art(); a.p('M -14 30 L -14 790',5,R0,o=.9)
        for i in range(9):
            y=30+i*84; w=40 if i else 48; a.b([(12,y+6),(-10,y),(-w,y-14),(-w-14,y+2),(-w+2,y+18),(-w+2,y+36),(-12,y+58),(12,y+52)],.36,None,2.4,.9); a.l([(-w-4,y+2),(-w+12,y+8),(-8,y+18)],1.8); a.l([(-w+10,y+32),(-10,y+42)],1.6); a.f([(-6,y+20),(6,y+22),(6,y+36),(-6,y+38)],'#ff5a6c')
        a.e(-20,20,13,2.6,R0,'#ff3348'); a.e(-20,20,5,1,'#ffffff','#ffffff'); o=lay(o,a,pos(586 if m else 0,0,1.,0,m))
    return o
def g_shield(o,d=40):
    "the barrier stands in front of the whole card; only its rim is solid"
    x0,y0,x1,y1=-d,-d,586+d,818+d; k=62; p=[(x0+k,y0),(x1-k,y0),(x1,y0+k),(x1,y1-k),(x1-k,y1),(x0+k,y1),(x0,y1-k),(x0,y0+k)]; h=15; q=[(x0+h+k*.93,y0+h),(x1-h-k*.93,y0+h),(x1-h,y0+h+k*.93),(x1-h,y1-h-k*.93),(x1-h-k*.93,y1-h),(x0+h+k*.93,y1-h),(x0+h,y1-h-k*.93),(x0+h,y0+h+k*.93)]
    c='#ff6a2b'; a=Art(c); S=lambda z:'M '+' L '.join(f'{x:.0f} {y:.0f}' for x,y in z)+' Z'; a.o.append(f'<path d="{S(p)} {S(q)}" fill-rule="evenodd" fill="{c}" fill-opacity=".34" stroke="{c}" stroke-width="3"/>')
    for i in range(8): (xa,ya),(xb,yb)=p[i],p[(i+1)%8]; (xc,yc),(xd,yd)=q[i],q[(i+1)%8]; a.l([(xa,ya),(xc,yc)],2.4)
    for x in(x0+110,x1-110-90): 
        for y in(y0+3,y1-12): a.slots(x,y,6,15,8,9,3,'#ffd9b0')
    for y in(y0+150,y1-250):
        for x in(x0+3,x1-12): 
            for i in range(6): a.f([(x,y+i*16),(x+9,y+i*16-3),(x+9,y+i*16+6),(x,y+i*16+9)],'#ffd9b0',.95)
    o=lay(o,a,pos(0,0)); m=poly((CH,CW),[(OX+x,OY+y) for x,y in q]); r=22.; u=(XX/(r*1.732)); v=YY/(r*1.5); 
    def hx(x,y):
        q_=(math.sqrt(3)/3*x-y/3)/r; s_=(2/3*y)/r; a_,c_=q_,s_; b_=-a_-c_; ra,rb,rc=np.round(a_),np.round(b_),np.round(c_); da,db,dc=np.abs(ra-a_),np.abs(rb-b_),np.abs(rc-c_); f1=(da>db)&(da>dc); f2=~f1&(db>dc); ra=np.where(f1,-rb-rc,ra); rc=np.where(~f1&~f2,-ra-rb,rc); cx_=r*(math.sqrt(3)*ra+math.sqrt(3)/2*rc); cy_=r*1.5*rc; dx,dy=np.abs(x-cx_),np.abs(y-cy_); return np.maximum(dx,dx*.5+dy*.866)/(r*.866)
    h_=ss(.90,1.0,hx(XX,YY)); ed=np.clip(1-np.minimum(np.minimum(XX-(OX+x0),(OX+x1)-XX),np.minimum(YY-(OY+y0),(OY+y1)-YY))/92,0,1); return scr(o,(h_*m*ed**1.5*.75+m*ed**2*.14)[...,None]*V(.17,.42,1.))
def g_adren(o):
    "injector with three ampoules, and the red dose running round the card's edge"
    rim=np.exp(-np.abs(SDK)/5.)*.9+np.exp(-np.maximum(SDK,0)/22.)*.45*(SDK>0)+np.exp(-np.maximum(-SDK,0)/16.)*.35*(SDK<=0); th=np.arctan2(YY-(OY+409),XX-(OX+293)); pul=.55+.45*np.clip(np.sin(th*5+1.2),-1,1); o=scr(o,(rim*pul)[...,None]*V(.18,.12,1.))
    a=Art(R0); a.b([(-96,0),(-84,-10),(16,-10),(16,150),(-84,150),(-96,140)],.20)
    for i in range(3): y=4+i*46; a.b([(-128,y+8),(-118,y),(-22,y),(-12,y+8),(-12,y+28),(-22,y+36),(-118,y+36),(-128,y+28)],.18,'#ffd0d5',2.2); a.f([(-114,y+7),(-44-i*16,y+7),(-50-i*16,y+29),(-114,y+29)],R0,.95); a.l([(-108,y+12),(-52-i*16,y+12)],2.4,'#ffd0d5'); a.b([(-140,y+12),(-128,y+8),(-128,y+28),(-140,y+24)],.5)
    return lay(o,a,pos(0,96))
def g_radio(o):
    "emergency call: Arasaka-red signal rings from the top right corner"
    a=Art(R0); 
    for i,r_ in enumerate((58,92,126,160)):
        for q_ in((-172,-122),(-112,-62),(-52,-2) ,(8,34)):
            t0,t1=[math.radians(z) for z in q_]; a.p(f'M {r_*math.cos(t0):.1f} {r_*math.sin(t0):.1f} A {r_} {r_} 0 0 1 {r_*math.cos(t1):.1f} {r_*math.sin(t1):.1f}',[10,8,6,4][i],o=[1,.85,.6,.4][i])
    a.b([(-34,-12),(-12,-34),(12,-34),(34,-12),(34,12),(12,34),(-12,34),(-34,12)],.45); a.e(0,0,15,3,'#ffd0d5'); 
    for k in range(3): t=math.radians(-90+k*120); a.e(7*math.cos(t),7*math.sin(t),5,1.6,'#ffd0d5','#ff3348')
    a.b([(-6,-34),(6,-34),(4,-84),(-4,-84)],.5); a.e(0,-88,6,2,'#ffd0d5','#ffffff'); return lay(o,a,pos(556,18))
def g_dead(o):
    "bio monitor over the card: the pulse goes flat, the transmitter keeps sending"
    a=Art(R0); a.b([(-196,-118),(-176,-138),(196,-138),(210,-124),(196,-40),(176,-26),(-182,-26),(-196,-40)],.16,None,3.,.78); a.l([(-150,-26),(-160,2)],3); a.l([(150,-26),(160,2)],3)
    pts=[(-180,-80),(-130,-80),(-118,-92),(-106,-80),(-92,-80),(-80,-122),(-64,-44),(-52,-88),(-44,-80),(-10,-80),(2,-88),(12,-80),(22,-80),(30,-104),(42,-62),(50,-80),(186,-80)]; a.l(pts,4.5,'#ffd0d5'); 
    for i in range(8): a.l([(-180+i*50,-130),(-180+i*50,-34)],1,o=.35)
    for i in range(3): a.l([(-188,-110+i*30),(196,-110+i*30)],1,o=.35)
    a.e(186,-80,7,2,'#ffd0d5','#ffffff'); a.slots(90,-58,6,15,9,12,4); return lay(o,a,pos(250,0))
# ---------- the ones he kept, moved to their spot ----------
def g_kiro(o):
    r=78.; cx,cy=OX+40,OY-66; u,v=(XX-cx)/r,(YY-cy)/r; q=np.hypot(u,v); pic=cv2.remap(G(iris,1.),(545+u*372).astype(np.float32),(552+v*362).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); m=(1-ss(.96,1.02,q))[...,None]; o=o*(1-m)+np.clip(pic*1.25,0,1)*m; a=Art(V0); a.e(0,0,80,5); a.e(0,0,90,2)
    for k in range(4): t=math.radians(45+90*k); a.b([(84*math.cos(t-.16),84*math.sin(t-.16)),(104*math.cos(t-.10),104*math.sin(t-.10)),(104*math.cos(t+.10),104*math.sin(t+.10)),(84*math.cos(t+.16),84*math.sin(t+.16))],.6)
    return lay(o,a,pos(40,-66))
def g_face(o):
    a=Art('#ff5ad8'); rng=np.random.default_rng(8)
    for s in range(2):
        for i in range(17):
            y=42+i*46; f=(lambda x:586-x) if s else (lambda x:x); L_=rng.choice([16,22,28]); d=rng.choice([-14,14]); a.l([(f(3),y),(f(L_*.5),y),(f(L_*.5+6),y+d),(f(L_),y+d)],2.6); a.e(f(L_+5),y+d,4.5,2.2)
            if i%3==0: a.b([(f(6),y+16),(f(17),y+16),(f(17),y+28),(f(6),y+28)],.6)
    for x in range(120,480,44): 
        for y,sg in((3,1),(815,-1)): a.l([(x,y),(x,y+sg*10),(x+10,y+sg*18)],2.4); a.e(x+13,y+sg*20,3.6,2)
    a.o.append('<rect x="3" y="3" width="580" height="812" rx="30" fill="none" stroke="#ff5ad8" stroke-width="4"/>'); return lay(o,a,pos(0,0),1.15)
def sock(o,ks):
    for i,k in enumerate(ks):
        y=150+i*150; n,col=(('relic',(.15,.25,1.)),('netdriver',(1.,.3,.75)))[0 if k=='relic' else 1]; p,s,t,_=Q[n]; o=one(o,n,(500,y),(746 if k=='relic' else 736,y),False,seed=3,own=.75 if k=='relic' else .5,br=1.6)
        a=Art(R0 if k=='relic' else P0); a.b([(566,y-38),(604,y-46),(616,y-34),(616,y+34),(604,y+46),(566,y+38)],.4,None,2.4,.9); o=lay(o,a,pos(0,0))
    return o
def tube(o):
    cx=OX+293; w=352; yt,yb=-46,858; b=ss(w+4,w-10,np.abs(XX-cx))*ss(OY+yt-2,OY+yt+8,YY)*ss(OY+yb+2,OY+yb-8,YY); sh=.16+.34*np.exp(-((np.abs(XX-cx)-w)/26.)**2)+.10*np.exp(-((XX-cx+w*.9)/7.)**2); o=scr(o,(b*sh)[...,None]*V(.80,1.,.42)); a=Art('#5dffd0')
    for y,s in((yt,-1),(yb,1)): a.b([(293-w-16,y),(293+w+16,y),(293+w+16,y+s*22),(293+w-20,y+s*52),(293-w+20,y+s*52),(293-w-16,y+s*22)],.34); a.slots(293-130,min(y+s*18,y+s*34),14,19,10,16,4,'#dfffe8'); a.e(293-w+44,y+s*28,8,2.4,None,'#dfffe8'); a.e(293+w-44,y+s*28,8,2.4,None,'#dfffe8')
    a.l([(293-w,yt),(293-w,yb)],4); a.l([(293+w,yt),(293+w,yb)],4); return lay(o,a,pos(0,0))
_w=30.; SDK=(lambda qx,qy:np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-_w)(np.abs(XX-(OX+293))-(290-_w),np.abs(YY-(OY+409))-(406-_w))
def blades(o,dx,up=False):
    p,a,b,hg=Q['mantis']; h0,t0=((-104,770),(-58,-96)) if not up else ((-96,430),(-52,-150))
    for s in(0,1):
        f=(lambda q:(586-q[0]+dx,q[1])) if s else (lambda q:(q[0]-dx,q[1])); o=hol(o,p,simil(hg,b,X(*f(h0)),X(*f(t0)),bool(s)),seed=5+s)
    return o
def unit(n,*g):
    g=set(g); c=card(n); o=table(); 
    side=0
    if 'tube' in g: side=max(side,64)
    if 'shield' in g: side=max(side,40)
    if 'spine' in g: side=max(side,34)
    if 'sandy' in g:
        cols=[(1.,.95,.75),(1.,.80,.40),(1.,.62,.25),(.95,.62,.20),(.78,.70,.22),(.55,.74,.24)]; l=(c@V(.25,.5,.25))[...,None]
        for k in range(6,0,-1): d=-30*k; q=V(*cols[k-1]); im=np.clip((l*1.35+.10)*q+c*.10,0,1); ii=np.roll(im,d,1); A_=np.roll(CA,d,1); e=np.clip(A_-cv2.erode(A_,np.ones((5,5))),0,1); a=(A_*(.90-.09*k))[...,None]; o=o*(1-a)+np.clip(ii+e[...,None]*q*.9,0,1)*a
    if 'tube' in g: o=tube(o)
    if 'wire' in g:
        q=(fit.WQ-V(583,0))*V(1.04,1.30)+V(OX+293,OY-250); m=len(q); im=np.zeros((CH,CW),np.float32); gg=np.linspace(0,1,m)
        for i in range(m-1): cv2.line(im,tuple(int(v*8) for v in q[i]),tuple(int(v*8) for v in q[i+1]),1.,int(3+3*math.sin(math.pi*min(1,.1+gg[i]))),cv2.LINE_AA,3)
        o=scr(o,im[...,None]*V(.66,.90,1.)+(G(im,4)*1.7+G(im,16)*2.6)[...,None]*V(.10,.45,1.))
    if 'mantis' in g: o=blades(o,side,'arms' in g)
    if 'dead' in g: o=lay_shift(g_dead,o,-(92 if 'tube' in g else 42 if 'shield' in g else 0),70 if 'kiro' in g else 0)
    s=[k for k in('relic','netd') if k in g]; o=sock(o,s) if s else o
    o=over(o,c)
    if 'face' in g: o=g_face(o)
    if 'adren' in g: o=g_adren(o)
    if 'spine' in g: o=g_spine(o)
    if 'shield' in g: o=g_shield(o)
    if 'kiro' in g: o=lay_shift(g_kiro,o,-(66 if 'tube' in g else 30 if 'shield' in g else 0))
    if 'radio' in g: o=lay_shift(g_radio,o,-(40 if 'tube' in g else 0))
    if 'jaw' in g: o=g_jaw(o)
    if 'arms' in g: o=g_arms(o,side*.5)
    w=[k for k in('over','guts','zhuo','night','satori') if k in g]
    if w: o=rail(o,w,818+16+(98 if 'jaw' in g else 0)+(36 if 'shield' in g and 'jaw' not in g else 0)+(74 if 'tube' in g and 'jaw' not in g else 0))
    return np.clip(o,0,1)
def lay_shift(f,o,dy,dx=0):
    global OY,OX
    s,t=OY,OX; OY=OY+dy; OX=OX+dx
    try: return f(o)
    finally: OY=s; OX=t
def grid(L,k,z,fn='v.jpg'):
    T=[cv2.resize(unit(*x),None,fx=z,fy=z,interpolation=cv2.INTER_AREA) for x in L]
    while len(T)%k: T.append(T[0]*0)
    cv2.imwrite(fn,(np.vstack([np.hstack(T[i:i+k]) for i in range(0,len(T),k)])*255).astype(np.uint8),[1,91])
