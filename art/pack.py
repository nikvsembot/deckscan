# PNG renders -> the app's webp files: base with alpha, glow as an alpha mask
import sys, os, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True); tot = 0
SIZE = dict(tableL=(2240,1260), tableP=(1080,1920), pad=(1200,448))
for f in sorted(os.listdir(src)):
    if not f.endswith('.png'): continue
    n, p = f[:-4].rsplit('-', 1); im = Image.open(f'{src}/{f}').convert('RGBA')
    if n[0] == 'd' and n[1:].isdigit(): im = im.resize((132,132), Image.LANCZOS)
    elif n in SIZE and im.width > SIZE[n][0]: im = im.resize(SIZE[n], Image.LANCZOS)
    if p == 'glow':
        a = np.asarray(im).astype(float); k = np.clip(a[...,:3].max(-1)*a[...,3]/255*1.3, 0, 225); k[k<5] = 0
        o = np.full((*k.shape,4), 255, 'uint8'); o[...,3] = k.astype('uint8'); im = Image.fromarray(o); q = dict(quality=40, alpha_quality=60 if n.startswith('table') else 85)
    else:
        if n.startswith('table'): im = im.convert('RGB')
        q = dict(quality=62 if n.startswith('table') else 82)
    out = f'{dst}/{n}-{p}.webp'; im.save(out, method=6, **q); tot += os.path.getsize(out); print(os.path.getsize(out)//1024, 'KB', out)
print('total', tot//1024, 'KB')
