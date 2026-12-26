# Painted gear parts: thousands of short brush strokes laid over a shape, no 3D.
import cairocffi as ca,numpy as np,math
W,H=1000,1200; U=500
def X(x): return (x+.5)*U
class P:
    def __init__(s,seed=1): s.sf=ca.ImageSurface(ca.FORMAT_ARGB32,W,H); s.c=ca.Context(s.sf); s.c.set_line_cap(ca.LINE_CAP_ROUND); s.r=np.random.default_rng(seed)
    def stroke(s,pts,w,col,a=1.,bris=7,dry=.35):
        "one brush stroke = a few bristles that start, stop and fade a little differently"
        c=s.c; pts=np.asarray(pts,float); n=len(pts); d=np.gradient(pts,axis=0); L=np.hypot(d[:,0],d[:,1])+1e-6; N=np.stack([-d[:,1]/L,d[:,0]/L],1)
        for b in range(bris):
            o=(b+.5)/bris-.5; i0=int(s.r.uniform(0,.16)*n); i1=n-int(s.r.uniform(0,.24)*n)
            if i1-i0<3: continue
            q=pts[i0:i1]+N[i0:i1]*(o*w+s.r.normal(0,w*.03)); k=s.r.normal(0,.045); rgb=[min(1,max(0,v*(1+k*1.6)+k*.25)) for v in col]
            c.set_source_rgba(*rgb,a*(1 if s.r.random()>dry else s.r.uniform(.25,.7))); c.set_line_width(max(.6,w/bris*s.r.uniform(1.1,1.9))); c.move_to(*q[0]); [c.line_to(*z) for z in q[1:]]; c.stroke()
    def save(s,f): 
        a=np.ndarray((H,W,4),np.uint8,s.sf.get_data(),strides=(s.sf.get_stride(),4,1)).astype(np.float32); al=a[...,3:]/255; rgb=np.where(al>0,a[...,:3]/np.maximum(al,1e-3),0); 
        import cv2; cv2.imwrite(f,np.dstack([np.clip(rgb,0,255),a[...,3]]).astype(np.uint8))
def bez(p,n=120):
    t=np.linspace(0,1,n)[:,None]; p=np.array(p,float); return (1-t)**3*p[0]+3*t*(1-t)**2*p[1]+3*t*t*(1-t)*p[2]+t**3*p[3]
PAL=[(0,(.020,.024,.036)),(.25,(.060,.085,.110)),(.45,(.17,.25,.29)),(.62,(.38,.49,.51)),(.80,(.68,.78,.77)),(1,(.97,.99,.95))]
def pal(v,P_=PAL):
    v=min(1,max(0,v))
    for (a,c),(b,d) in zip(P_,P_[1:]):
        if v<=b: t=(v-a)/(b-a); return [x+(y-x)*t for x,y in zip(c,d)]
    return P_[-1][1]
def ribbon(p,line,wid,tone,n=900,w=(5,13),L=(.06,.22),red=None,seed=0):
    "paint a long shape: line = centre line in card units, wid(t) half width, tone(u,t) light 0..1 with u -1..1 across"
    q=np.stack([X(line[:,0]),X(line[:,1])],1); d=np.gradient(q,axis=0); l=np.hypot(d[:,0],d[:,1]); N=np.stack([-d[:,1]/l,d[:,0]/l],1); m=len(q); ts=np.linspace(0,1,m); hw=np.array([wid(t) for t in ts])*U
    for k in range(n):
        f=k/n; ln=p.r.uniform(*L)*(1.3-.7*f); t0=p.r.uniform(-.02,1-ln*.6); a=max(0,int(t0*m)); b=min(m,int((t0+ln)*m))
        if b-a<4: continue
        u=p.r.uniform(-1,1); bw=p.r.uniform(*w)*(1.35-.75*f); tt=(a+b)/2/m; h=hw[a:b]; mh=max(1.,h.mean()); u=np.sign(u)*min(abs(u),max(0,1-bw*.42/mh)); bw=min(bw,mh*1.3)
        v=tone(u,tt)+p.r.normal(0,.05); col=pal(v)
        if red: rr=red(u,tt); col=[c*(1-rr)+z*rr for c,z in zip(col,(.80,.07,.09) if v>.3 else (.34,.02,.04))]
        p.stroke(q[a:b]+N[a:b]*(u*h)[:,None],bw,col,1,6,.30)
def fling(p,line,off,n,col,w=(1.2,5),L=(.10,.35),a=.5):
    "loose strokes that leave the shape: motion"
    q=np.stack([X(line[:,0]),X(line[:,1])],1); d=np.gradient(q,axis=0); l=np.hypot(d[:,0],d[:,1]); N=np.stack([-d[:,1]/l,d[:,0]/l],1); m=len(q)
    for _ in range(n):
        ln=p.r.uniform(*L); a0=int(p.r.uniform(0,1-ln)*m); b=min(m,a0+int(ln*m)); o=off(p.r)*U; p.stroke(q[a0:b]+N[a0:b]*(o+np.linspace(0,1,b-a0)[:,None]*0+0)*1.0 if 0 else q[a0:b]+N[a0:b]*(o*np.linspace(.6,1.3,b-a0))[:,None],p.r.uniform(*w),col,a*p.r.uniform(.3,1),3,.5)
