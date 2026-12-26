import bpy,bmesh,math,sys,random
from mathutils import Vector,Euler
W,H=1500,1500
def reset():
    global S,M; bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=48; S.cycles.use_denoising=True; S.render.film_transparent=True; S.render.resolution_x=W; S.render.resolution_y=H; S.view_settings.view_transform='Standard'
    S.cycles.samples=72; S.render.resolution_x=1200; S.render.resolution_y=1440; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - High Contrast'; S.view_settings.exposure=EXP
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.4,.5,.7,1); w.node_tree.nodes['Background'].inputs[1].default_value=.10
    def area(loc,sz,e,col,sy=None):
        l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=sz; l.color=col
        if sy: l.shape='RECTANGLE'; l.size_y=sy
        o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
    for a in LIGHTS: area(*a)
    M={}
    def mat(n,c,r,m=0,e=0,wear=1.,col2=(.55,.53,.50)):
        x=bpy.data.materials.new(n); x.use_nodes=True; t=x.node_tree; b=t.nodes['Principled BSDF']; N=t.nodes.new; Lk=t.links.new
        tc=N('ShaderNodeTexCoord')
        def noise(sc,det,st=(1,1,1)):
            mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=st; Lk(tc.outputs['Object'],mp.inputs[0]); q=N('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=.65; Lk(mp.outputs[0],q.inputs['Vector']); return q.outputs['Fac']
        def rng(f,a,b_,c0,d): q=N('ShaderNodeMapRange'); q.inputs[1].default_value=a;q.inputs[2].default_value=b_;q.inputs[3].default_value=c0;q.inputs[4].default_value=d; Lk(f,q.inputs[0]); return q.outputs[0]
        def mth(op,a,b_): q=N('ShaderNodeMath'); q.operation=op; q.use_clamp=True; [Lk(v,q.inputs[k]) if not isinstance(v,(int,float)) else setattr(q.inputs[k],'default_value',v) for k,v in enumerate((a,b_))]; return q.outputs[0]
        # bright worn metal where edges are
        bv=N('ShaderNodeBevel'); bv.samples=6; bv.inputs[0].default_value=.055; ge=N('ShaderNodeNewGeometry'); dp=N('ShaderNodeVectorMath'); dp.operation='DOT_PRODUCT'; Lk(bv.outputs[0],dp.inputs[0]); Lk(ge.outputs['Normal'],dp.inputs[1]); ed=rng(dp.outputs['Value'],.995,.90,0,1); wn=rng(noise(3.2,9),.42,.62,0,1); we=mth('MULTIPLY',ed,wn); sc=rng(noise(2.2,8,(.6,9,9)),.66,.70,0,.55); sc2=rng(noise(3.,8,(9,9,.8)),.68,.72,0,.35); we=mth('MULTIPLY',mth('ADD',we,mth('ADD',sc,sc2)),wear)
        mx=N('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*c,1); mx.inputs[7].default_value=(*col2,1); Lk(we,mx.inputs[0]); Lk(mx.outputs[2],b.inputs['Base Color'])
        ro=rng(noise(5.,10),.3,.7,max(.08,r-.13),r+.20); Lk(ro,b.inputs['Roughness']); mm=mth('MAXIMUM',we,m); Lk(mm,b.inputs['Metallic'])
        bu=N('ShaderNodeBump'); bu.inputs['Strength'].default_value=.10; bu.inputs['Distance'].default_value=.02; Lk(noise(38.,6),bu.inputs['Height']); Lk(bu.outputs[0],b.inputs['Normal'])
        if e: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=e
        M[n]=x
    mat('white',(.045,.043,.042),.42,.25); mat('black',(.012,.012,.014),.33,.5); mat('dark',(.022,.022,.025),.38,.7); mat('steel',(.62,.63,.66),.17,1,wear=.3); mat('red',(.16,.008,.008),.40,0); mat('glow',(1,.14,.03),.4,0,3); mat('brass',(.50,.27,.07),.28,1); mat('rub',(.014,.014,.015),.75,0,wear=.3)
def new(me,m,bev,seg=3,smooth=False):
    o=bpy.data.objects.new('p',me); S.collection.objects.link(o); me.materials.append(M[m])
    if bev: d=o.modifiers.new('b','BEVEL'); d.width=bev; d.segments=seg; d.limit_method='ANGLE'; d.angle_limit=.5
    if smooth:
        for p in me.polygons: p.use_smooth=True
    o.parent=ROOT; return o
def prof(pts,y0,y1,m,bev=.03,k=1.0,seg=3):
    "side profile in x,z; y0 = far, y1 = near (camera is at -y)"
    bm=bmesh.new(); cx=sum(p[0] for p in pts)/len(pts); cz=sum(p[1] for p in pts)/len(pts)
    a=[bm.verts.new((x,-y0,z)) for x,z in pts]; b=[bm.verts.new((cx+(x-cx)*k,-y1,cz+(z-cz)*k)) for x,z in pts]
    bm.faces.new(a); bm.faces.new(b); n=len(pts)
    for i in range(n): bm.faces.new([a[i],a[(i+1)%n],b[(i+1)%n],b[i]])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('p'); bm.to_mesh(me); return new(me,m,bev,seg)
def R(x,z,w,h,y0,y1,m,c=0,**k):
    p=[(x+c,z),(x+w-c,z),(x+w,z+c),(x+w,z+h-c),(x+w-c,z+h),(x+c,z+h),(x,z+h-c),(x,z+c)] if c else [(x,z),(x+w,z),(x+w,z+h),(x,z+h)]
    return prof(p,y0,y1,m,**k)
def tube(x0,x1,z,y,r,m,ri=0,n=64,bev=.015):
    bm=bmesh.new(); rs=[]
    for x,q in ([(x0,r),(x1,r)]+([(x1,ri),(x1-.5,ri)] if ri else [])):
        rs.append([bm.verts.new((x,-y+q*math.cos(i*2*math.pi/n),z+q*math.sin(i*2*math.pi/n))) for i in range(n)])
    for a,b in zip(rs,rs[1:]):
        for i in range(n): bm.faces.new([a[i],a[(i+1)%n],b[(i+1)%n],b[i]])
    bm.faces.new(rs[0]); bm.faces.new(rs[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('t'); bm.to_mesh(me); return new(me,m,bev,2,True)
def dot(x,z,y,r,m,h=.03): # small round part facing the camera
    n=28; return prof([(x+r*math.cos(i*2*math.pi/n),z+r*math.sin(i*2*math.pi/n)) for i in range(n)],y-.02,y+h,m,bev=.008,seg=2)
def root(rot,loc=(0,0,0),sc=1):
    global ROOT; ROOT=bpy.data.objects.new('r',None); S.collection.objects.link(ROOT); ROOT.rotation_euler=Euler([math.radians(a) for a in rot]); ROOT.location=loc; ROOT.scale=(sc,sc,sc)
def cam(*a):
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=2.4*U; o=bpy.data.objects.new('c',c); o.location=(0,-30,0); o.rotation_euler=(math.pi/2,0,0); S.collection.objects.link(o); S.camera=o
def bez(p,n=40):
    r=[]
    for i in range(n+1):
        t=i/n; a=[(1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3]; r.append((sum(a[k]*p[k][0] for k in range(4)),sum(a[k]*p[k][1] for k in range(4))))
    return r
def shotgun():
    root(GROT,GLOC,.86); 
    # barrels
    tube(.6,4.6,.33,0,.235,'dark',ri=.165); tube(.6,4.35,-.12,0,.20,'black',ri=.13); tube(4.42,4.7,.33,0,.285,'black',ri=.17)
    for i in range(9): R(1.0+i*.36,.50,.22,.12,-.22,.22,'black',.03,bev=.015)
    prof([(.8,.62),(4.2,.62),(4.3,.56),(4.3,.50),(.8,.50)],-.13,.13,'black',bev=.02)
    prof([(1.1,.20),(3.9,.20),(4.1,.36),(4.0,.50),(1.1,.50)],.17,.27,'white',bev=.03)
    for i in range(6): prof([(1.45+i*.4,.27),(1.68+i*.4,.27),(1.75+i*.4,.43),(1.52+i*.4,.43)],.26,.285,'black',bev=.006)
    R(4.02,.60,.07,.24,-.03,.03,'red',bev=.01)
    # pump
    prof([(1.5,-.45),(3.15,-.45),(3.35,-.28),(3.3,.08),(1.45,.08),(1.35,-.25)],-.30,.30,'black',bev=.05)
    for i in range(7): prof([(1.62+i*.22,-.38),(1.72+i*.22,-.38),(1.80+i*.22,.0),(1.70+i*.22,.0)],.29,.345,'rub',bev=.012)
    # receiver
    prof([(-2.0,-.42),(.75,-.42),(.95,-.22),(.95,.52),(.7,.68),(-1.6,.68),(-2.05,.45)],-.30,.30,'black',bev=.05)
    prof([(-1.85,-.10),(-.2,-.10),(.0,.10),(.62,.10),(.8,.28),(.8,.48),(.62,.60),(-1.55,.60),(-1.9,.42)],.28,.37,'white',bev=.03)
    prof([(-.95,.20),(.35,.20),(.45,.30),(.45,.46),(-.95,.46)],.36,.375,'black',bev=.01); prof([(-.85,.25),(.05,.25),(.05,.41),(-.85,.41)],.37,.40,'steel',bev=.02)
    prof([(-1.75,.06),(-1.25,.06),(-1.05,.52),(-1.55,.52)],.365,.385,'red',bev=.006); prof([(-1.18,.06),(-1.08,.06),(-.88,.52),(-.98,.52)],.365,.385,'red',bev=.006)
    for x,z in [(-1.7,-.28),(-.6,-.28),(.45,-.25)]: dot(x,z,.30,.075,'steel'); dot(x,z,.33,.035,'black',.02)
    R(.05,-.33,.32,.14,.29,.32,'red',.03,bev=.008)
    # shells on the side
    for i in range(4): prof([(-1.4+i*.27,.74),(-1.22+i*.27,.74),(-1.22+i*.27,1.10),(-1.4+i*.27,1.10)],.02,.20,'red',bev=.05); prof([(-1.41+i*.27,.68),(-1.21+i*.27,.68),(-1.21+i*.27,.80),(-1.41+i*.27,.80)],.01,.21,'brass',bev=.04)
    R(-1.6,.66,1.35,.12,-.05,.24,'black',.03,bev=.02)
    # grip, guard, stock
    prof([(-1.75,-.40),(-1.1,-.40),(-1.25,-.75),(-1.42,-1.5),(-2.05,-1.5),(-2.0,-1.15)],-.20,.20,'rub',bev=.09); 
    for i in range(5): prof([(-1.9+i*.02,-1.32+i*.15),(-1.44+i*.035,-1.32+i*.15),(-1.42+i*.035,-1.25+i*.15),(-1.88+i*.02,-1.25+i*.15)],.19,.225,'black',bev=.01)
    prof([(-1.12,-.42),(-.1,-.42),(-.2,-.86),(-.95,-.86),(-1.06,-.76),(-.90,-.78),(-.28,-.78),(-.20,-.50),(-1.10,-.50)],-.05,.05,'black',bev=.02); prof([(-.72,-.45),(-.60,-.45),(-.66,-.70),(-.78,-.72)],-.03,.03,'steel',bev=.01)
    prof([(-2.0,.46),(-3.6,.36),(-3.9,.30),(-4.05,-.95),(-3.5,-.95),(-2.9,-.45),(-2.0,-.34)],-.22,.22,'black',bev=.06); prof([(-2.2,.36),(-3.5,.27),(-3.72,.18),(-3.55,-.18),(-2.9,-.02),(-2.2,.02)],.20,.30,'white',bev=.03); prof([(-4.18,.32),(-3.98,.32),(-3.9,-.98),(-4.12,-.98)],-.25,.25,'rub',bev=.04); prof([(-3.0,.12),(-2.5,.15),(-2.5,.24),(-3.0,.21)],.29,.31,'black',bev=.01)
    cam(16.5,33)
def blade_one(sgn):
    # forearm housing + long curved blade, x to the tip
    prof([(-2.9,-.55),(-.6,-.62),(-.1,-.35),(.0,.25),(-.5,.55),(-2.6,.42),(-3.0,.1)],-.32,.30,'black',bev=.08)
    prof([(-2.6,-.35),(-.9,-.42),(-.45,-.18),(-.42,.18),(-.8,.38),(-2.4,.28),(-2.7,.02)],.28,.42,'white',bev=.05); prof([(-2.1,-.40),(-1.75,-.41),(-1.55,.36),(-1.9,.34)],.41,.43,'red',bev=.006); prof([(-1.35,-.18),(-.75,-.18),(-.65,.0),(-.75,.14),(-1.35,.14)],.41,.425,'black',bev=.01)
    dot(-.98,-.02,.42,.095,'steel'); dot(-.98,-.02,.45,.045,'glow',.02)
    for i in range(4): prof([(-2.85+i*.0,-.2+i*.14),(-2.62,-.2+i*.14),(-2.62,-.13+i*.14),(-2.85,-.13+i*.14)],.29,.33,'dark',bev=.01)
    back=bez([(-.3,.42),(1.6,1.05),(4.0,1.15),(6.2,-.35)]); edge=bez([(6.2,-.35),(4.0,.42),(1.9,.22),(-.2,-.42)]); mid=bez([(6.2,-.35),(3.95,.72),(1.8,.55),(-.25,-.02)]); mid2=bez([(-.25,-.02),(1.8,.55),(3.95,.72),(6.2,-.35)])
    # wedge blade: spine thick, edge thin
    bm=bmesh.new(); n=len(back); E=list(reversed(edge)); Q=list(reversed(mid)); vb=[];ve=[];vm=[];vbk=[];vmk=[]
    for i in range(n):
        t=i/(n-1); th=.13*(1-t)**.6+.004; vb.append(bm.verts.new((back[i][0],-th*.7,back[i][1]))); vm.append(bm.verts.new((Q[i][0],-th*1.25,Q[i][1]))); ve.append(bm.verts.new((E[i][0],0,E[i][1]))); vbk.append(bm.verts.new((back[i][0],th*.7,back[i][1]))); vmk.append(bm.verts.new((Q[i][0],th*1.25,Q[i][1])))
    for i in range(n-1):
        for a,b in [(vb,vm),(vm,ve),(ve,vmk),(vmk,vbk),(vbk,vb)]: bm.faces.new([a[i],a[i+1],b[i+1],b[i]])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('bl'); bm.to_mesh(me); o=new(me,'steel',0); 
    me.materials.append(M['black']); 
    for i,f in enumerate(me.polygons):
        if i%5 in(0,4,3): f.material_index=1
    # openings along the spine
    for i in range(6):
        q=5+i*4; a=back[q];b=back[q+2];c=Q[q+2];d=Q[q]; L=lambda u,v,t:(u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t); prof([L(a,d,.28),L(b,c,.28),L(b,c,.72),L(a,d,.72)],.05,.155-.012*i,'red' if i==0 else 'dark',bev=.012)
    prof([(-.45,-.30),(.35,-.05),(.55,.38),(.2,.62),(-.45,.40)],-.2,.24,'black',bev=.05); dot(.05,.18,.24,.13,'steel'); dot(.05,.18,.27,.06,'black',.02)
def blades(side):
    root((8,-58 if side<0 else -58,-10)); blade_one(1); cam(17,30)
def shield():
    root((6,0,-20)); 
    out=[(-2.0,-2.9),(-1.5,-3.3),(1.5,-3.3),(2.0,-2.9),(2.15,1.9),(1.55,2.75),(.75,3.0),(-.75,3.0),(-1.55,2.75),(-2.15,1.9)]; inn=[(x*.88,z*.92) for x,z in out]
    n=len(out)
    for i in range(n):
        j=(i+1)%n; prof([out[i],out[j],inn[j],inn[i]],-.10,.16,'black',bev=.03)
    for i in range(n):
        j=(i+1)%n
        if i in (3,8,4,7): 
            L=lambda u,v,t:(u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t); a,b=L(out[i],out[j],.12),L(out[i],out[j],.88);c,d=L(inn[i],inn[j],.88),L(inn[i],inn[j],.12); prof([L(a,d,.2),L(b,c,.2),L(b,c,.75),L(a,d,.75)],.15,.21,'white',bev=.015)
    prof([(-1.95,-.35),(1.95,-.35),(1.95,-1.0),(1.4,-1.35),(-1.4,-1.35),(-1.95,-1.0)],-.02,.22,'white',bev=.05); prof([(-1.35,-.55),(1.35,-.55),(1.25,-1.1),(-1.25,-1.1)],.21,.25,'black',bev=.02)
    prof([(-1.15,-.65),(-.35,-.65),(-.55,-1.0),(-1.05,-1.0)],.245,.27,'red',bev=.006)
    for i in range(4): prof([(.05+i*.27,-.65),(.2+i*.27,-.65),(.1+i*.27,-1.0),(-.05+i*.27,-1.0)],.245,.27,'red' if i<1 else 'dark',bev=.006)
    for x in (-1.68,1.68): dot(x,-.68,.22,.12,'steel'); dot(x,-.68,.25,.055,'black',.02)
    R(-1.9,1.55,3.8,.16,-.02,.10,'black',bev=.02)
    cam(17,30)

U=4.4   # units per card width
EXP=.35
LIGHTS=[((-6,-7,12),1.2,2600,(1,.94,.86),9),((11,-4,4),1.2,1700,(1,.42,.14),9),((-11,-3,-3),1.,800,(.45,.68,1),9),((2,-14,5),5,260,(1,.97,.94))]
GROT=(14,-24,-9); GLOC=(.20,0,-2.05)
def sword():
    root((0,0,0),(0,0,0))
    # a long, slightly bent blade from the upper left to the lower right; card space -> units
    P=lambda x,y:((x-.5)*U,(.7-y)*U)
    for off,k in ((0,1.),(.33,.93)):
        f=lambda x:.24+off+.30*x+.24*x*x
        n=70; x0,x1=-.40,1.33*k; bm=bmesh.new(); rows=[[],[],[],[],[]]
        for i in range(n):
            t=i/(n-1); x=x0+(x1-x0)*t; y=f(x); sl=.30+.48*x; q=1/math.sqrt(1+sl*sl); nx,ny=-sl*q,q; wd=.078*(1-max(0,(t-.45)/.55)**2.6)*(.9+.1*math.sin(t*3))+.0005
            for r,(d,z) in enumerate(((-.62,.0),(-.40,.10),(-.02,.125),(.10,.085),(.55,0))):
                a,b=P(x+nx*wd*d*2-(.0),y+ny*wd*d*2); rows[r].append(bm.verts.new((a,-z*(1-t*.5)*U*.18,b)))
        for r in range(4):
            for i in range(n-1): bm.faces.new([rows[r][i],rows[r][i+1],rows[r+1][i+1],rows[r+1][i]])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('bl'); bm.to_mesh(me); o=new(me,'dark',0); me.materials.append(M['steel'])
        for p in me.polygons:
            if p.normal.y>0: p.flip()
        for i,p in enumerate(me.polygons):
            p.use_smooth=False
            if i>=3*(n-1): p.material_index=1
        for i in range(5):
            x=-.02+i*.10+.33; 
        # fixed end: wrist plates
        for (a,b,c,d,z0,z1,m) in ((-.47,-.25,-.085,.075,-.1,.42,'black'),(-.44,-.30,-.055,.045,.40,.52,'white'),(-.29,-.17,-.055,.055,-.1,.36,'dark')):
            pts=[]
            for u,v in ((a,c),(b-.03,c),(b,c+.03),(b,d-.03),(b-.03,d),(a,d)):
                y=f(u)+v; pts.append(P(u,y))
            prof(pts,z0,z1,m,bev=.05)
    cam()
P=lambda x,y:((x-.5)*U,(.7-y)*U)
def pc(pts,z0,z1,m,**k): return prof([P(x,y) for x,y in pts],z0,z1,m,**k)
def disc(x,y,z,r,m,h=.05): a,b=P(x,y); return dot(a,b,z,r,m,h)
def spine():
    root((0,-16,0),(-.12,0,0)); n=8
    for i in range(n):
        y=-.06+i*.187; k=1-.035*abs(i-3); X=lambda q:-.03+q*k
        pc([(X(-.10),y+.03),(X(-.06),y),(X(.07),y+.005),(X(.105),y+.04),(X(.105),y+.10),(X(.07),y+.135),(X(-.06),y+.14),(X(-.10),y+.11)],0,.30,'black',bev=.06)
        pc([(X(-.055),y+.025),(X(.045),y+.025),(X(.07),y+.05),(X(.07),y+.09),(X(.045),y+.115),(X(-.055),y+.115),(X(-.075),y+.07)],.28,.46,'white',bev=.05,k=.92)
        pc([(X(-.02),y-.012),(X(.03),y-.012),(X(.045),y+.07),(X(.03),y+.152),(X(-.02),y+.152),(X(-.035),y+.07)],.40,.66,'steel',bev=.05,k=.7)
        pc([(X(-.165),y+.045),(X(-.09),y+.035),(X(-.09),y+.105),(X(-.165),y+.085),(X(-.19),y+.065)],.05,.24,'dark',bev=.04)
        pc([(X(.095),y+.04),(X(.165),y+.05),(X(.18),y+.07),(X(.165),y+.09),(X(.095),y+.10)],.0,.18,'dark',bev=.04)
        disc(X(.005),y+.07,.60,.075,'black',.06); disc(X(.005),y+.07,.66,.035,'gk',.02)
        if i<n-1:
            for q in (-.05,.01,.065): 
                a,b=P(X(q),y+.12); t=bpy.data.objects.new('e',None); R(a-.07,b-.36,.14,.36,.05,.24,'rub',.04,bev=.05)
    cam()
def fingers():
    root((0,0,0),(0,0,0))
    for sd in (-1,1):
        F=lambda x:(-x if sd<0 else 1+x)
        for i in range(4):
            y=.46+i*.178+(0 if sd<0 else -.07); L=(1.2,1.36,1.28,1.05)[i]; h=.079
            pc([(F(.085),y+.02),(F(.0),y+.005),(F(.0),y+2*h-.005),(F(.085),y+2*h-.02)],-.4,.30,'black',bev=.12)
            a=F(.03); disc(a,y+h,.30,.33,'dark',.18); disc(a,y+h,.47,.20,'brass',.05); disc(a,y+h,.52,.09,'black',.03)
            pc([(F(.0),y+.008),(F(-.13*L),y+.012),(F(-.13*L),y+2*h-.012),(F(.0),y+2*h-.008)],.10,.62,'black',bev=.08,k=.95)
            pc([(F(-.03),y+.032),(F(-.115*L),y+.034),(F(-.115*L),y+2*h-.034),(F(-.03),y+2*h-.032)],.60,.72,'white',bev=.04)
            disc(F(-.135*L),y+h,.34,.27,'dark',.24)
            pc([(F(-.13*L),y+.016),(F(-.22*L),y+.022),(F(-.265*L),y+.05),(F(-.265*L),y+2*h-.05),(F(-.22*L),y+2*h-.022),(F(-.13*L),y+2*h-.016)],.02,.44,'black',bev=.09,k=.93); pc([(F(-.165*L),y+.042),(F(-.215*L),y+.045),(F(-.215*L),y+2*h-.045),(F(-.165*L),y+2*h-.042)],.42,.50,'brass',bev=.03)
    cam()
def chip():
    root((0,0,-9),(.0,0,.0))
    pc([(.74,-.13),(1.12,-.13),(1.16,-.09),(1.16,.36),(1.12,.40),(.74,.40),(.70,.36),(.70,-.09)],-.05,.34,'black',bev=.05)
    pc([(.74,-.09),(1.12,-.09),(1.12,.30),(1.05,.36),(.81,.36),(.74,.30)],.33,.42,'white',bev=.04)
    pc([(.80,-.04),(1.06,-.04),(1.06,.16),(1.02,.20),(.84,.20),(.80,.16)],.41,.52,'black',bev=.04); pc([(.86,.01),(1.0,.01),(1.0,.145),(.86,.145)],.51,.56,'brass',bev=.02); disc(.93,.077,.55,.17,'black',.03); disc(.93,.077,.58,.075,'bk',.03)
    for i in range(7): pc([(.765+i*.048,.31),(.795+i*.048,.31),(.795+i*.048,.425),(.765+i*.048,.425)],.30,.45,'brass',bev=.015)
    for i in range(8):
        for sx,ex in ((.665,.72),(1.14,1.195)): pc([(sx,-.07+i*.05),(ex,-.07+i*.05),(ex,-.045+i*.05),(sx,-.045+i*.05)],.05,.18,'brass',bev=.02)
    for i in range(5):
        x=.80+i*.065; pc([(x,.225),(x+.012,.225),(x+.012,.30),(x,.30)],.41,.44,'brass',bev=.004)
    for (a,b,w) in ((.755,.02,.03),(1.075,.0,.035),(1.075,.07,.035),(.755,.09,.03)): pc([(a,b),(a+w,b),(a+w,b+.05),(a,b+.05)],.41,.48,'dark',bev=.015)
    cam()
def shieldd():
    global U
    shield(); ROOT.rotation_euler=Euler([math.radians(a) for a in (5,9,-22)]); ROOT.location=(.0,0,-.30); ROOT.scale=(1.16,1.16,1.07)
def go(n,f):
    reset(); 
    for k,c in (('gk',(.05,.85,.35)),('bk',(.12,.42,1.))):
        x=bpy.data.materials.new(k); x.use_nodes=True; b=x.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=2.2; b.inputs['Base Color'].default_value=(*c,1); M[k]=x
    f(); S.render.filepath=f'/home/claude/obj/{n}.png'; bpy.ops.render.render(write_still=True)
J={'dgun':shotgun,'dsword':sword,'dspine':spine,'dhand':fingers,'dchip':chip,'dshield':shieldd}
for n in sys.argv[1:] or J: go(n,J[n])
