"""Card backs made like real print: every design is a few flat inks (drawn as vectors), pressed onto paper one after the other."""
import numpy as np, cv2, math, io, random
from PIL import Image, ImageDraw
W,H=500,698; S=2
FONTS=['tektur-700.ttf','rajdhani-700.ttf','/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc','/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc']
def mask(body,defs=''):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W*S}" height="{H*S}"><defs>{defs}</defs><rect width="100%" height="100%" fill="#fff"/><g fill="#000" stroke="none">{body}</g></svg>'
    import resvg_py; b=resvg_py.svg_to_bytes(svg_string=svg,font_files=FONTS); return 1-np.asarray(Image.open(io.BytesIO(bytes(b))).convert('L')).astype(np.float32)/255
def nz(seed,n):
    r=np.random.default_rng(seed); return cv2.resize(r.random((int(n*H/W),int(n))).astype(np.float32),(W*S,H*S),interpolation=cv2.INTER_CUBIC)
def press(paper,inks,name,seed=1,rough=0,grain=.5,wear=0):
    """inks: [(mask, rgb, (dx,dy), opacity)]"""
    o=np.zeros((H*S,W*S,3),np.float32)+np.array(paper)/255; o*=(1+(nz(seed,240)-.5)*.045*grain+(nz(seed+1,30)-.5)*.03*grain)[...,None]
    for k,(m,c,(dx,dy),a) in enumerate(inks):
        m=np.roll(m,(int(dy*S),int(dx*S)),(0,1))
        if rough: g=cv2.GaussianBlur(m,(0,0),1.1+rough*.8); m=np.clip((g+(nz(seed+7+k,130)-.5)*.42*rough+(nz(seed+9+k,300)-.5)*.30*rough-.5)*5+.5,0,1)
        t=1-np.clip((nz(seed+20+k,330)-.86)*6,0,1)*.45*grain-np.clip((nz(seed+30+k,60)-.62),0,1)*.28*grain
        a_=(m*a*t)[...,None]; ink=np.array(c)/255; q=.04 if np.mean(c)>np.mean(paper) or np.mean(c)>170 else .35; o=o*(1-a_)+(o*ink*q+ink*(1-q))*a_
    if wear:
        d=np.minimum(np.minimum(np.arange(W*S)[None],W*S-1-np.arange(W*S)[None]),np.minimum(np.arange(H*S)[:,None],H*S-1-np.arange(H*S)[:,None]))/S; w=np.clip((nz(seed+40,150)*.6+nz(seed+41,40)*.5-.18-d/9)*4,0,1)*wear; o=o*(1-w[...,None])+np.array((.93,.91,.86))*w[...,None]
    i=cv2.resize(np.clip(o,0,1),(W,H),interpolation=cv2.INTER_AREA); al=Image.new('L',(W*2,H*2),0); ImageDraw.Draw(al).rounded_rectangle([0,0,W*2-1,H*2-1],radius=44,fill=255)
    Image.fromarray(np.dstack([(i*255).astype(np.uint8),np.asarray(al.resize((W,H),Image.LANCZOS))])).save(name+'.png'); print(name)
P=lambda pts,close=True:'M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+('Z' if close else '')
def st(d,w=2,extra=''): return f'<path d="{d}" fill="none" stroke="#000" stroke-width="{w}" {extra}/>'
def wh(s): return f'<g fill="#fff">{s}</g>'
def two(s): return s+f'<g transform="rotate(180 {W/2} {H/2})">{s}</g>'   # same both ways up, like a playing card
def txt(t,x,y,s,f='Tektur',a='middle',e=''): return f'<text x="{x}" y="{y}" font-family="{f}" font-size="{s}" font-weight="700" text-anchor="{a}" {e}>{t}</text>'
CAT_SIT='M0 0 C-58 0 -78 -34 -74 -86 C-71 -128 -46 -158 -40 -186 C-62 -200 -70 -226 -64 -250 L-60 -300 L-30 -272 C-12 -279 12 -279 30 -272 L60 -300 L64 -250 C70 -226 62 -200 40 -186 C46 -158 71 -128 74 -86 C78 -34 58 0 0 0Z'
