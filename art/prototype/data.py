import json,re
from PIL import Image,ImageOps,ImageEnhance
R='/home/claude/refdata/ref/';d=json.load(open(R+'cyberpunk-cards.json'));t=json.load(open(R+'cyberpunk-cards-text.json'))
def f(n,s=None):
    r=[c['id'] for c in d['cards'] if (c['n'].lower()==n.lower() if len(n)<3 else n.lower() in c['n'].lower()) and (not s or s.lower() in (c['s'] or '').lower())];assert len(r)==1,(n,s,r);return r[0]
print([ (c['id'],c['c']) for c in d['cards'] if c['t']=='Legend' and c['n'] in('V','Kerry Eurodyne','Sasha Yakovleva')])
C={c['id']:c for c in d['cards']};decks={}
for k,(n,L,M) in P.items():
    if k=='v2':
        ks=[c['id'] for c in d['cards'] if c['n']=='Kerry Eurodyne' and c['t']=='Legend'];a=[f('V','Corporate Exile'),f('Sasha')];col=[C[x]['c'] for x in a];ks=[x for x in ks if sorted(col+[C[x]['c']])==['Blue','Blue','Yellow']];print('kerry',ks);legs=a+ks[:1]
    else:legs=[f(*l) for l in L]
    decks[k]=dict(name=n,legends=legs,main={f(*m[1:]):m[0] for m in M});print(n,[C[x]['c'] for x in legs],sum(decks[k]['main'].values()))
json.dump(dict(cards=d['cards'],text=t,decks=decks),open('demo/data.json','w'),separators=(',',':'))
# stand-in art for Gear and Programs, cut from the table pictures
L=Image.open('demo/L.webp').convert('RGB');W,H=L.size
def crop(n,x,y,w,b=1.15):
    h=int(w/.67);c=L.crop((x,y,x+w,min(H,y+h)));c=ImageOps.fit(c,(300,430));ImageEnhance.Brightness(c).enhance(b).save(f'demo/{n}.webp',quality=84)
crop('p1',20,20,430);crop('p2',300,0,330);crop('p3',1830,150,330);crop('p4',1420,560,330,1.25);crop('p5',60,560,330,1.25)
def part(n,src,box,bg=(12,10,12),z=1.):
    a=Image.open(f'demo/{src}.webp').convert('RGBA');a=a.crop(tuple(int(v*s) for v,s in zip(box,(a.width,a.height)*2)));k=300*z/a.width;a=a.resize((int(a.width*k),int(a.height*k)),Image.LANCZOS)
    o=Image.new('RGB',(300,430),bg);g=L.crop((900,900,1200,1228)).resize((300,430));o=Image.blend(o,g,.6);r=a.rotate(-28,expand=True,resample=Image.BICUBIC);o.paste(r,((300-r.width)//2,(400-r.height)//2),r);o.save(f'demo/{n}.webp',quality=86)
part('g1','a-shard',(0,0,1,1),z=1.25);part('g2','c-shard',(0,0,1,1),z=1.25);part('g3','a-plate',(0,0,1,1),z=1.2);part('g4','c-door',(0,.0,1,.62),z=1.05)
