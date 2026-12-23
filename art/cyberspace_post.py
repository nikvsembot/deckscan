# bloom + composite: python3 post.py <png folder> <L|P>  -> back.png / front.png with glow
import cv2, numpy as np, sys
def bloom(im, k=.55):
    s = cv2.resize(im, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); s = cv2.subtract(s, (38,38,38,0)); g = np.zeros_like(s)
    for r in (3, 9, 26): g = cv2.add(g, cv2.convertScaleAbs(cv2.GaussianBlur(s, (0,0), r), alpha=k*(1 if r < 20 else 1.3)))
    return cv2.resize(g, im.shape[1::-1], interpolation=cv2.INTER_LINEAR)
d, o = sys.argv[1:3]
b = cv2.imread(f'{d}/cyber{o}-back.png', cv2.IMREAD_UNCHANGED)[...,:3]; b = cv2.add(b, bloom(b)); cv2.imwrite(f'{d}/{o}-back.png', b)
f = cv2.imread(f'{d}/cyber{o}-front.png', cv2.IMREAD_UNCHANGED); a = f[...,3:]; p = (f[...,:3].astype(np.uint16)*a//255).astype(np.uint8); g = bloom(p, .5); P = cv2.add(p, g); A = np.maximum(a[...,0], np.max(g, 2))
out = np.dstack([np.minimum(255, P.astype(np.uint16)*255//np.maximum(A,1)[...,None]).astype(np.uint8), A]); cv2.imwrite(f'{d}/{o}-front.png', out)
c = cv2.add(cv2.convertScaleAbs(b), 0) if False else b; r = (c.astype(np.uint16)*(255-A[...,None])//255 + P).clip(0,255).astype(np.uint8); cv2.imwrite(f'{d}/{o}-all.png', r)
