import bpy, bmesh, math, sys, random
from mathutils import Vector
# card space: x 0..100, y 0..140 down. Canvas -50..150 x -45..185 (200 x 230)
S=bpy.context.scene
COL={'Red':(0.80,.035,.03),'Yellow':(.95,.55,.02),'Green':(.05,.62,.22),'Blue':(.03,.38,.85)}
def mat(n,c,r=.4,m=0,e=0,coat=0):
    M=bpy.data.materials.new(n); M.use_nodes=True; b=M.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m; b.inputs['Coat Weight'].default_value=coat
    if e: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=e
    else:
        t=M.node_tree; nz=t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=.55; nz.inputs['Detail'].default_value=8; tc=t.nodes.new('ShaderNodeTexCoord'); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.35; mr.inputs['From Max'].default_value=.7; mr.inputs['To Min'].default_value=max(.05,r-.14); mr.inputs['To Max'].default_value=r+.2
        t.links.new(tc.outputs['Object'],nz.inputs['Vector']); t.links.new(nz.outputs['Fac'],mr.inputs[0]); t.links.new(mr.outputs[0],b.inputs['Roughness'])
    return M
def P(x,y,z): return (x-50,70-y,z)
def poly(pts,z0,z1,m,bev=.9,seg=2,top=None):
    bm=bmesh.new(); a=[bm.verts.new(P(x,y,z0)) for x,y in pts]
    c=sum(x for x,_ in pts)/len(pts),sum(y for _,y in pts)/len(pts); k=top or 1
    b=[bm.verts.new(P(c[0]+(x-c[0])*k,c[1]+(y-c[1])*k,z1)) for x,y in pts]
    n=len(pts); bm.faces.new(a); bm.faces.new(b)
    for i in range(n): bm.faces.new([a[i],a[(i+1)%n],b[(i+1)%n],b[i]])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('p'); bm.to_mesh(me); o=bpy.data.objects.new('p',me); S.collection.objects.link(o); me.materials.append(m)
    if bev: d=o.modifiers.new('b','BEVEL'); d.width=bev; d.segments=seg; d.limit_method='ANGLE'
    return o
def rect(x,y,w,h,z0,z1,m,ch=0,**k):
    c=ch; pts=[(x+c,y),(x+w,y),(x+w,y+h-c),(x+w-c,y+h),(x,y+h),(x,y+c)] if c else [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
    return poly(pts,z0,z1,m,**k)
def cyl(x,y,rad,z0,z1,m,n=48,bev=.4):
    return poly([(x+rad*math.cos(i*2*math.pi/n),y+rad*math.sin(i*2*math.pi/n)) for i in range(n)],z0,z1,m,bev=bev)
def ring(x,y,r1,r2,z0,z1,m,a0=0,a1=360,n=64):
    A=[math.radians(a0+(a1-a0)*i/n) for i in range(n+1)]; full=a1-a0>=360
    pts=[(x+r2*math.cos(a),y+r2*math.sin(a)) for a in A]+[(x+r1*math.cos(a),y+r1*math.sin(a)) for a in reversed(A)]
    return poly(pts,z0,z1,m,bev=.25)
def tube(pts,r,z,m,cyc=False):
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=6; sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for bp,q in zip(sp.bezier_points,pts): bp.co=P(q[0],q[1],q[2] if len(q)>2 else z); bp.handle_left_type=bp.handle_right_type='AUTO'
    sp.resolution_u=24; o=bpy.data.objects.new('c',cu); S.collection.objects.link(o); cu.materials.append(m); return o
def mirror(objs):
    out=[]
    for o in objs:
        n=o.copy(); n.data=o.data.copy(); n.scale=(-1,1,1); S.collection.objects.link(n); out.append(n)
    return out
def setup():
    global S; bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
    S.render.engine='CYCLES'; S.cycles.samples=int(SAMP); S.cycles.use_denoising=True; S.render.film_transparent=True; S.render.resolution_x=600; S.render.resolution_y=690; S.view_settings.view_transform='Khronos PBR Neutral'; S.view_settings.exposure=.25
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.42,.55,1); w.node_tree.nodes['Background'].inputs[1].default_value=.28
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=230; co=bpy.data.objects.new('c',c); co.location=(0,0,300); S.collection.objects.link(co); S.camera=co
    def area(loc,sz,e,col,sy=None):
        l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=sz; l.color=col
        if sy: l.shape='RECTANGLE'; l.size_y=sy
        o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
    area((-120,150,170),70,620000,(1,.95,.88)); area((190,-60,70),60,260000,(.55,.75,1),200); area((-30,-190,60),160,90000,(1,.5,.4),30)
    global K,D,G,E,L,H,W
    K=mat('black',(.012,.013,.016),.34,0,0,.35); D=mat('dark',(.07,.078,.09),.42,.55); G=mat('graph',(.2,.215,.235),.36,.8); H=mat('pale',(.52,.5,.45),.45,.1)
    W=mat('wire',(.02,.02,.024),.3); 
def acc(c):
    global A,E; A=mat('acc',COL[c],.38,.0,0,.3); E=mat('em',COL[c],.4,0,1.25)
def slots(x,y,w,n,dy,z,m,h=1.2):
    for i in range(n): rect(x,y+i*dy,w,h,z-.3,z+.25,m,bev=0)
# ---- parts; each returns (back builder, front builder)
def blades_back():
    out=[]
    def bez(p,n=26):
        r=[]
        for i in range(n+1):
            t=i/n; a=[(1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3]; r.append((sum(a[k]*p[k][0] for k in range(4)),sum(a[k]*p[k][1] for k in range(4))))
        return r
    outer=bez([(12,122),(-18,104),(-40,50),(-30,-32)]); inner=bez([(-30,-32),(-20,30),(-8,62),(14,86)])
    mid=bez([(14,104),(-8,86),(-29,38),(-30,-32)])
    out.append(poly(outer+inner,-8,-5.5,K,bev=.5)); out.append(poly(mid+inner,-5.5,-3.6,G,bev=.8))
    # hot edge along the outside
    o2=bez([(12,122),(-18,104),(-40,50),(-30,-32)]); i2=bez([(-30,-32),(-37,50),(-15.5,102),(12,118)]); out.append(poly(o2+i2,-5.2,-4.4,E,bev=0))
    spine=bez([(11,96),(-6,76),(-22,34),(-28,-14)],16)
    for i in range(3,14,2):
        x,y=spine[i]; x2,y2=spine[i+1]; out.append(poly([(x-2,y+1),(x2-1.6,y2+1),(x2+1.2,y2-1),(x+1.6,y-1)],-3.8,-3.2,K,bev=0))
    mirror(out)
def blades_front():
    o=[rect(-9,84,18,34,0,5,K,4,bev=1.2),rect(-6,88,12,11,5,7,D,2.5),rect(-6,101,12,13,5,7,D,2.5),rect(-9,82,4,20,4,6.4,A,1.5,bev=.4),cyl(1,93.5,3,7,8.2,K),cyl(1,93.5,1.6,8.2,8.6,E)]
    slots(-3,104,7,3,3,7.1,K); o2=[x for x in S.collection.objects if x.name.startswith('p') and x not in o]; mirror(o+o2)
def gun_back():
    # heavy shotgun standing behind the left edge, muzzle up
    x=-17
    rect(x-6,28,13,74,-10,-2,K,2.5,bev=1.4); rect(x-4.5,-30,9.5,62,-9,-3,D,1.5,bev=1.6); rect(x-3,-34,6.5,8,-8,-3.5,K,1,bev=1)
    for i in range(6): rect(x-5.4,-20+i*7.4,11.2,3.6,-3.6,-1.4,K,1,bev=.5)
    rect(x-6,32,4,30,-2.4,-.8,A,1.4,bev=.4); rect(x+.5,34,5,9,-2.2,-1,G,1); rect(x+.5,46,5,22,-2.2,-1,D,1); slots(x+1.4,49,3.2,6,3,-1,K)
    rect(x-13,70,9,34,-9,-3,K,3,bev=1.4); rect(x-12,74,3,20,-3,-1.8,G,1); rect(x-2,100,15,26,-9,-3,K,4,bev=1.4); rect(x-4,-27,1.6,40,-2.8,-2.2,E,bev=0)
    rect(x-9,8,3,18,-8,-3,G,1); cyl(x+3,76,2.4,-2,-.6,G)
def clamps(ys,x=-5):
    for y in ys:
        rect(x-6,y,19,13,0,5,K,3,bev=1.2); rect(x-3,y+2.5,12,3.4,5,6.4,A,1,bev=.4); rect(x-3,y+7.4,7,3,5,6,G,.8,bev=.4); cyl(x+9,y+9,1.6,5,6.2,G)
def gun_front(): clamps([44,76])
def shield_front():
    # split plates that close around the lower half of the card, picture stays visible
    L=[poly([(-14,58),(-4,50),(6,54),(6,116),(20,130),(47,130),(47,150),(12,150),(-14,128)],0,5,K,bev=1.6),
       poly([(-10,64),(-4,58),(0,60),(0,119),(17,136),(43,136),(43,146),(14,146),(-10,126)],5,7.4,D,bev=1.2),
       poly([(-14,58),(-4,50),(-1,51),(-10.5,60.5),(-10.5,92),(-14,95)],5,8,A,bev=.4),
       poly([(-14,20),(-6,14),(2,18),(2,46),(-6,52),(-14,48)],0,4,K,bev=1.4),poly([(-11,24),(-6,20),(-1,22),(-1,43),(-6,47),(-11,45)],4,6,D,bev=.9)]
    for i in range(5): L.append(poly([(-7,72+i*8),(-3,69+i*8),(-3,72.6+i*8),(-7,75.6+i*8)],7.2,8,K,bev=0))
    for i in range(4): L.append(poly([(21+i*5.4,138),(24+i*5.4,138),(22+i*5.4,144),(19+i*5.4,144)],7.2,8,A if i<2 else K,bev=0))
    L.append(rect(-9.6,27,1.4,14,6,6.6,E,bev=0)); mirror(L)
    poly([(44,128),(56,128),(59,140),(50,153),(41,140)],5,9,K,bev=1.2); poly([(47,132),(53,132),(55,140),(50,147),(45,140)],9,10.2,E,bev=.4)
def arms_front():
    L=[]
    L.append(poly([(-16,52),(-4,46),(10,50),(12,60),(12,96),(6,104),(-10,104),(-18,94)],0,6,K,bev=2))
    for i in range(4): L.append(poly([(-6,53+i*12.2),(11,53+i*12.2),(15,56+i*12.2),(15,61+i*12.2),(11,64+i*12.2),(-6,64+i*12.2)],5,13,G if i%2 else D,bev=2.4,seg=3)); L.append(rect(-4,57+i*12.2,9,2.4,13,13.6,A if i in(0,1,2,3) else K,bev=.2))
    L.append(poly([(-17,58),(-9,55),(-9,96),(-17,92)],6,11,K,bev=1.2)); L.append(rect(-14.4,62,2,28,11,11.5,E,bev=0)); L.append(rect(-14,104,20,14,0,5,D,3,bev=1.4)); L.append(rect(-11,107,14,3,5,5.8,K,bev=.2)); L.append(rect(-11,112,14,3,5,5.8,K,bev=.2)); mirror(L)
def spine_back(): tube([(-13,-6),(-20,30),(-20,100),(-12,146)],2.2,-5,W); tube([(-9,-6),(-15,40),(-16,96),(-8,146)],1.2,-3,A)
def spine_front():
    n=9
    for i in range(n):
        y=-4+i*16.6; k=1-abs(i-4)*.05
        poly([(-15*k,y+3),(-8,y),(6,y+1.5),(10*k,y+6.5),(6,y+11.5),(-8,y+13),(-15*k,y+10)],0,6,K,bev=1.6); poly([(-10,y+3.6),(-4,y+2.4),(3,y+3.6),(5.5,y+6.5),(3,y+9.4),(-4,y+10.6),(-10,y+9.4)],6,8.6,G if i%2==0 else D,bev=1.1)
        cyl(-3,y+6.5,2.2,8.6,9.4,K); cyl(-3,y+6.5,1.25,9.4,9.8,E)
        if i<n-1: rect(-6,y+12.4,6,4.6,1,3.6,G,bev=.6)
def relic_back(): tube([(80,-10),(40,-20),(-6,-12),(-14,30),(-9,60)],1.7,-4,W); tube([(104,16),(117,60),(108,110),(112,140),(70,152),(30,148)],1.7,-4,W); tube([(104,22),(112,64),(104,104),(106,134),(66,147)],.9,-2.6,A)
def relic_front():
    poly([(70,-14),(108,-14),(114,-8),(114,28),(108,34),(76,34),(70,28)],0,5,K,bev=1.6); poly([(75,-9),(105,-9),(109,-5),(109,25),(105,29),(79,29),(75,25)],5,7.6,D,bev=1.2)
    for i in range(6): rect(66,-8+i*6,6,3,1,3.4,A,bev=.4); rect(112,-8+i*6,6,3,1,3.4,A,bev=.4)
    rect(82,-1,20,22,7.6,10,K,4,bev=1); ring(92,10,5.2,6.6,10,10.6,E,20,340); cyl(92,10,2.4,10,10.8,E)
    for a,b in [((77,3),(82,3)),((77,17),(82,17)),((102,3),(107,3)),((102,17),(107,17))]: rect(a[0],a[1]-.5,b[0]-a[0],1,7.6,8,A,bev=0)
    rect(-13,54,10,12,0,4.4,K,2.4,bev=1); rect(-11,57,6,2,4.4,5,E,bev=0); rect(24,140,14,12,0,4.4,K,2.4,bev=1); rect(27,145,8,2,4.4,5,E,bev=0)
PARTS={'mantis-blades':('Red',blades_back,blades_front),'guts':('Red',gun_back,gun_front),'riot-shield':('Green',None,shield_front),'gorilla-arms':('Yellow',None,arms_front),'sandevistan':('Green',spine_back,spine_front),'relic':('Yellow',relic_back,relic_front)}
args=sys.argv[1:]; SAMP=args[0]
for n in (args[1:] or PARTS):
    c,b,f=PARTS[n]
    for w,fn in (('b',b),('f',f)):
        if not fn: continue
        setup(); acc(c); fn(); S.render.filepath=f'/home/claude/gear3/{n}-{w}.png'; bpy.ops.render.render(write_still=True)
