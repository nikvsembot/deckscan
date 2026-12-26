import os; os.environ['KIT']='1'
import cairosvg,random
class Sv:
    def __init__(s): s.d=[]; s.o=[]; s.n=0
    def gr(s,st,x0,y0,x1,y1):
        s.n+=1; s.d.append(f'<linearGradient id="q{s.n}" gradientUnits="userSpaceOnUse" x1="{x0}" y1="{y0}" x2="{x1}" y2="{y1}">'+''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in st)+'</linearGradient>'); return f'url(#q{s.n})'
    def P(s,d,f='none',k=None,w=0,o=1,cl=None,cap='round'): s.o.append(f'<path d="{d}" fill="{f}" fill-rule="evenodd" opacity="{o}"'+(f' stroke="{k}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="{cap}"' if k else '')+(f' clip-path="url(#{cl})"' if cl else '')+'/>')
    def clip(s,d): s.n+=1; s.d.append(f'<clipPath id="c{s.n}"><path d="{d}" clip-rule="evenodd"/></clipPath>'); return f'c{s.n}'
INK='#02141b'
def M(p,close=True): return 'M'+' L'.join(f'{x} {y}' for x,y in p)+(' Z' if close else '')
TEAL=[(0,'#9dfff0'),(.10,'#3fe6d2'),(.42,'#14b3ab'),(.72,'#0b7c84'),(1,'#063f50')]
PINK=[(0,'#ffc0dc'),(.12,'#ff6aa8'),(.5,'#ef2f7d'),(1,'#7d0f49')]
STEEL=[(0,'#7fa9bb'),(.12,'#36586b'),(.5,'#16303e'),(1,'#081721')]
CHR=[(0,'#0a2430'),(.18,'#5f94a6'),(.32,'#f2feff'),(.46,'#8fc3d2'),(.62,'#24505f'),(.82,'#0c2834'),(1,'#4a8494')]
def body(s,p,st,y0,y1,w=2.6,x=0): d=p if isinstance(p,str) else M(p); s.P(d,s.gr(st,x,y0,x,y1),INK,w); return d
def guts():
    s=Sv(); R=random.Random(4)
    # sling bracket at the butt
    for w,k in((11,INK),(6.5,'#2c5668'),(2,'#8ed4e6')): s.P('M41 178 L62 176 M56 178 L50 232 L48 286 Q50 303 64 303 L118 297 L156 300 M158 290 L158 308','none',k,w)
    # pistol guard and trigger behind the body
    for w,k in((8,INK),(4,'#2f6172'),(1.4,'#a8ecfb')): s.P('M386 212 Q388 246 406 253 L434 253 Q452 250 456 212','none',k,w)
    s.P('M418 212 Q412 226 420 240 L427 240 Q422 226 430 212 Z',s.gr(CHR,412,0,430,0),INK,1.6)
    # hollow stock
    out='M70 206 L76 176 Q84 160 104 154 L150 147 L236 149 L262 176 L262 183 L372 184 L386 192 L458 192 L458 213 L389 214 L390 236 L372 262 L357 316 L345 321 L104 294 Q76 288 70 270 Z'; hole='M136 211 L322 209 Q340 210 337 224 L320 276 Q316 285 303 284 L140 263 Q120 259 120 242 L121 224 Q123 212 136 211 Z'
    d=out+' '+hole; s.P(d,s.gr(TEAL,0,146,0,322),INK,2.8); c=s.clip(d)
    s.P('M60 270 L345 296 L372 240 L400 236 L370 330 L60 310 Z','#04323f',o=.62,cl=c); s.P('M60 150 L104 154 Q86 170 84 200 L84 330 L60 330 Z','#053c49',o=.45,cl=c)
    s.P('M80 186 Q90 164 110 160 L152 153 L232 154','none','#e6fffb',2.6,cl=c); s.P('M264 188 L370 189 L386 197 L456 197','none','#b8fff4',2,cl=c)
    s.P('M129 246 Q129 256 143 257 L302 277 Q311 277 314 268','none','#d8fff8',3.2,cl=c); s.P('M131 206 L322 204 Q346 205 343 226','none','#03303c',2.4,cl=c); s.P('M112 288 L342 314 L352 308','none','#7ff3e4',1.8,o=.8,cl=c)
    s.P('M86 232 L112 230 L118 236 L118 244 L112 250 L86 250 Z',s.gr(STEEL,0,230,0,250),INK,1.8); s.P('M88 236 L111 234','none','#a8ecfb',1.5)
    s.P('M140 184 L172 183 L178 188 M200 160 L214 174 L250 178 M330 192 L326 206 M352 252 L336 300','none',INK,1.8,o=.8); 
    for x,y in((98,176),(100,274),(342,302),(356,226),(240,198),(200,196)): s.P(f'M{x-3.4} {y} a3.4 3.4 0 1 0 6.8 0 a3.4 3.4 0 1 0 -6.8 0','#04222c','#8ff5e8',1.1)
    # bolt cover and bolt tube
    body(s,'M352 137 L456 137 L458 163 L352 166 Z',CHR,137,165,2.4)
    s.P('M438 137 L438 163 M446 137 L446 163','none',INK,2)
    body(s,'M236 157 L262 148 L298 129 L352 129 L360 136 L360 163 L456 164 L456 190 L386 190 L372 182 L262 181 Z',STEEL,128,192); s.P('M262 152 L299 133 L351 133','none','#c9f6ff',2.2); s.P('M268 172 L350 174 M300 134 L286 160 L262 166','none','#02121a',1.8,o=.9); s.P('M388 180 L450 180 L450 186 L394 186 Z','#020d13','#5ea0b3',1.2)
    for x,y in((284,166),(342,158),(318,166)): s.P(f'M{x-3} {y} a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0','#01090d','#7fc4d6',1)
    # upper barrel and lower tube between the blocks
    body(s,'M572 138 L692 138 L692 168 L572 168 Z',STEEL,138,168); s.P('M572 146 L692 146','none','#8fd2e4',2); 
    for i in range(5): s.P(f'M{604+i*17} 153 h9 v6 h-9 Z','#01090d','#4a8ea1',1)
    body(s,'M572 181 L692 181 L692 217 L572 217 Z',CHR,181,217); 
    # hole rail
    rail='M540 118 L690 120 L690 141 L568 141 Z'; body(s,rail,[(0,'#f4ffff'),(.3,'#a9dfe8'),(1,'#3d7d8d')],118,141,2.2)
    for i in range(7): s.P(f'M{583+i*15.5} 126 a3.6 3.6 0 1 0 7.2 0 a3.6 3.6 0 1 0 -7.2 0 M{576+i*15.5+7} 135 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0','#021019',INK,.8)
    # front of the receiver
    rc='M450 152 L498 121 L558 112 L580 119 L580 217 L590 222 L586 243 L560 247 L520 226 L456 213 Z'; body(s,rc,TEAL,112,248); c=s.clip(rc)
    s.P('M546 100 L590 100 L590 214 L560 218 L532 208 L512 200 L518 178 L540 166 L536 140 Z',s.gr(PINK,0,112,0,218),cl=c); s.P('M456 196 L520 210 L560 230 L592 226 L592 250 L456 250 Z','#04323f',o=.6,cl=c); s.P('M456 155 L500 126 L558 117 L578 123','none','#eafffb',2.6,cl=c); s.P('M462 166 L574 168 M500 126 L500 160 M530 170 L526 206 M462 202 L520 216 L562 238','none',INK,1.8,o=.75,cl=c)
    for x,y in((470,182),(570,206),(514,186)): s.P(f'M{x-3.4} {y} a3.4 3.4 0 1 0 6.8 0 a3.4 3.4 0 1 0 -6.8 0','#04222c','#bffcf2',1.1)
    # sight, with the rear blade standing on the receiver
    s.P('M462 146 L466 116 L480 110 L488 126 L484 134 Z',s.gr(PINK,0,108,0,146),INK,2)
    body(s,'M492 128 L506 107 L538 104 L548 128 L540 141 L504 143 Z',TEAL,104,143,2.4); s.P('M504 128 L511 112 L534 110 L540 127 Z','#021a22','#9ffff0',1.8); s.P('M512 124 L516 115 L524 114.5 L519 124 Z','#ff8fc0'); 
    # front block, upper
    up='M686 112 L926 112 L934 105 L950 105 L952 116 L962 126 L962 158 L946 169 L916 171 L896 186 L686 186 Z'; body(s,up,TEAL,105,187,2.8); c=s.clip(up)
    s.P('M836 108 L880 108 L862 142 L838 164 L812 190 L770 190 L796 160 L812 142 Z',s.gr(PINK,0,108,0,190),cl=c); s.P('M886 200 L914 160 L950 158 L966 140 L966 200 Z','#05333f',o=.6,cl=c); s.P('M686 172 L900 172 L890 190 L686 190 Z','#053c49',o=.5,cl=c); s.P('M690 117 L924 117','none','#f0fffd',3,cl=c); s.P('M690 131 L880 131 L904 146 L962 146','none',INK,1.8,o=.8,cl=c); s.P('M690 133.5 L879 133.5 L903 148.5 L962 148.5','none','#a6fff1',1.2,o=.8,cl=c)
    for i in range(9): x=704+i*24; s.P(f'M{x} 121 h13 l-3 5 h-13 Z','#021019','#7ff3e4',.9)
    s.P('M700 146 h40 l6 7 v14 h-46 Z','none',INK,1.6,o=.7); s.P('M701 148 h38','none','#c8fff6',1.4,o=.8); s.P('M948 128 h14 v26 h-14 Z','#01090d',INK,1.5,cl=c)
    # tube mouth
    body(s,'M896 184 L958 182 L963 188 L963 216 L957 222 L896 222 Z',[(0,'#5e8b9c'),(.2,'#122a36'),(.55,'#050f16'),(1,'#1d4250')],182,222); s.P('M950 183 L950 221','none','#8fd2e4',1.8); s.P('M930 184 L930 221 M938 184 L938 221','none',INK,2)
    for w,k in((6,INK),(3,'#8fc3d2')): s.P('M944 226 L950 232 Q962 232 960 241 Q954 248 947 241','none',k,w)
    # pump grip
    pu='M684 189 L900 189 L906 196 L906 232 L894 247 L868 247 L864 241 L692 241 L684 234 Z'; body(s,pu,TEAL,186,248,2.8); c=s.clip(pu); s.P('M740 180 L826 180 L810 210 L790 232 L744 232 L730 212 Z',s.gr(PINK,0,186,0,234),cl=c); s.P('M680 224 L910 224 L910 252 L680 252 Z','#04323f',o=.62,cl=c); s.P('M690 193.5 L899 193.5','none','#e6fffb',2.4,cl=c)
    for i in range(9): x=704+i*18; s.P(f'M{x} 203 l7 0 l-4 18 l-7 0 Z','#03262f',INK,.8,o=.85,cl=c); s.P(f'M{x+8.6} 203 l-4 18','none','#b8fff4',1.3,o=.8,cl=c)
    s.P('M868 190 L874 216 L904 216 M876 226 h18','none',INK,1.8,o=.8,cl=c); s.P('M885 205 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0','#04222c','#bffcf2',1.2)
    # wear: bright chips on the edges, fine scratches
    for x,y in((150,149),(196,150),(500,124),(700,113),(760,113),(862,113),(700,190),(842,190),(560,113),(320,131)): L=R.uniform(5,15); s.P(f'M{x} {y} l{L} {R.uniform(-.5,1.5):.1f} l-{L*.4:.1f} {R.uniform(2,4):.1f} l-{L*.3:.1f} -1 Z','#f2ffff',o=.9)
    for i in range(18): x,y=R.choice([(R.uniform(700,860),R.uniform(140,180)),(R.uniform(90,240),R.uniform(160,200)),(R.uniform(460,560),R.uniform(170,220)),(R.uniform(170,330),R.uniform(280,305))]); L=R.uniform(8,26); s.P(f'M{x:.0f} {y:.0f} l{L:.0f} {-L*.35:.0f}','none','#d8fffa',.9,o=.5)
    return f'<defs>{"".join(s.d)}</defs>{"".join(s.o)}'
def svg(inner,w,h,vb): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}">{inner}</svg>'
if __name__=='__main__':
    cairosvg.svg2png(bytestring=svg('<rect x="0" y="60" width="1010" height="300" fill="#0c1016"/>'+guts(),2020,600,'0 60 1010 300').encode(),write_to='v.png')
