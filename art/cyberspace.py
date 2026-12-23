# Deckscan "Red cyberspace" board in 3D. Blender 5.x / Cycles. python3 cyberspace.py [L|P] [layer...]   layers: back front
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, noise
FINAL = not bpy.app.background
OUT = os.environ.get('ART_OUT') or os.path.join(os.path.expanduser('~'), 'Documents', 'Deckscan art')
SAMPLES = int(os.environ.get('ART_SAMPLES', '256' if FINAL else '48')); PCT = int(os.environ.get('ART_PCT', '100' if FINAL else '50'))
os.makedirs(OUT, exist_ok=True)
def scene():
    s = bpy.data.scenes.get('Cyberspace') or bpy.data.scenes.new('Cyberspace')
    if bpy.context.window: bpy.context.window.scene = s
    c = s.cycles; s.render.engine = 'CYCLES'; c.samples = SAMPLES; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 10; c.transmission_bounces = 8; c.sample_clamp_indirect = 6; c.caustics_refractive = False; c.caustics_reflective = False
    try:
        p = bpy.context.preferences.addons['cycles'].preferences
        for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
            try: p.compute_device_type = t
            except Exception: continue
            p.refresh_devices()
            if any(d.type == t for d in p.devices):
                for d in p.devices: d.use = d.type == t
                c.device = 'GPU'; break
    except Exception as e: print('cpu', e)
    s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    return s
SC = scene()
def principled(name, col, **k):
    m = bpy.data.materials.get(name)
    if m: bpy.data.materials.remove(m)
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col, 1)
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m, b
def crystal_mat(name, col, glow, trans):
    m, b = principled(name, col, Roughness=.07, IOR=1.5, Transmission_Weight=trans, Coat_Weight=.6, Coat_Roughness=.05)
    n, L = m.node_tree.nodes, m.node_tree.links
    tc = n.new('ShaderNodeTexCoord'); vo = n.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 1.7
    no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.1; no.inputs['Detail'].default_value = 6
    mx = n.new('ShaderNodeMixRGB'); mx.inputs[0].default_value = .35; L.new(tc.outputs['Object'], mx.inputs[1]); L.new(no.outputs[1], mx.inputs[2]); L.new(mx.outputs[0], vo.inputs['Vector']); L.new(tc.outputs['Object'], no.inputs['Vector'])
    cr = n.new('ShaderNodeMapRange'); cr.inputs[1].default_value = 0; cr.inputs[2].default_value = .045; cr.inputs[3].default_value = 1; cr.inputs[4].default_value = 0; L.new(vo.outputs[0], cr.inputs[0])   # glowing cracks inside
    lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35; pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2; L.new(lw.outputs['Facing'], pw.inputs[0])
    a1 = n.new('ShaderNodeMath'); a1.operation = 'MULTIPLY_ADD'; L.new(cr.outputs[0], a1.inputs[0]); a1.inputs[1].default_value = 1.1; L.new(pw.outputs[0], a1.inputs[2])
    # stronger glow near the root
    sp = n.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sp.inputs[0]); gr = n.new('ShaderNodeMapRange'); gr.inputs[1].default_value = 0; gr.inputs[2].default_value = 2.6; gr.inputs[3].default_value = 1.25; gr.inputs[4].default_value = .22; L.new(sp.outputs[2], gr.inputs[0])
    a2 = n.new('ShaderNodeMath'); a2.operation = 'MULTIPLY'; L.new(a1.outputs[0], a2.inputs[0]); L.new(gr.outputs[0], a2.inputs[1])
    a3 = n.new('ShaderNodeMath'); a3.operation = 'MULTIPLY'; a3.inputs[1].default_value = glow; L.new(a2.outputs[0], a3.inputs[0])
    L.new(a3.outputs[0], b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (1, .035, .03, 1); return m
def emis(name, col, s):
    m, b = principled(name, (0,0,0), Roughness=1); b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = s; return m
RED = crystal_mat('cy_red', (.42,.006,.010), .34, .55); DEEP = crystal_mat('cy_deep', (.05,.002,.004), .16, .12)
EDGE = emis('cy_edge', (1,.03,.035), 1.0); HOT = emis('cy_hot', (1,.10,.07), 2.6); LINE = emis('cy_line', (1,.02,.03), .55); DIM = emis('cy_dim', (1,.015,.03), .13)
CYAN = emis('cy_cyan', (.02,.6,1), 1.5); CYDIM = emis('cy_cydim', (.02,.5,1), .6)
SLAB, _ = principled('cy_slab', (.02,.003,.005), Roughness=.18, Metallic=.6)
FLOOR, fb = principled('cy_floor', (.006,.0025,.004), Roughness=.13, Metallic=0, IOR=1.6)
n, L = FLOOR.node_tree.nodes, FLOOR.node_tree.links; t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = .8; t.inputs['Detail'].default_value = 8; mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.35; mr.inputs[2].default_value=.65; mr.inputs[3].default_value = .05; mr.inputs[4].default_value = .32; L.new(t.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], fb.inputs['Roughness'])
def link(o): SC.collection.objects.link(o); return o
def mesh(bm, name, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m); return link(bpy.data.objects.new(name, me))
def crystal(R, base, direc, length, rad, m, edge=True):
    """Faceted shard from base along direc. Object space z = along the shard, so the glow fades to the tip."""
    k = R.choice((4,5,5,6)); a0 = R.random()*6.28; bm = bmesh.new(); rings = []
    for z, f in ((-.4, .8), (length*R.uniform(.35,.6), 1.0), (length*R.uniform(.72,.86), R.uniform(.5,.75))):
        rings.append([bm.verts.new((rad*f*R.uniform(.75,1.2)*math.cos(a0+6.283*i/k), rad*f*R.uniform(.75,1.2)*.75*math.sin(a0+6.283*i/k), z)) for i in range(k)])
    tip = bm.verts.new((rad*R.uniform(-.3,.3), rad*R.uniform(-.3,.3), length))
    bmesh.ops.convex_hull(bm, input=bm.verts); 
    for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    E = [(e.verts[0].co.copy(), e.verts[1].co.copy()) for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .25]
    M = Matrix.Translation(base) @ direc.to_track_quat('Z','Y').to_matrix().to_4x4()
    o = mesh(bm, 'crystal', m); o.matrix_world = M
    if edge and E:
        c = bpy.data.curves.new('edge', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .004 + .003*rad; c.bevel_resolution = 1
        for p, q in E:
            if R.random() < .4: continue
            s = c.splines.new('POLY'); s.points.add(1); s.points[0].co = (*p,1); s.points[1].co = (*q,1); s.points[0].radius = R.uniform(.3,1.4); s.points[1].radius = R.uniform(.1,1)
        c.materials.append(HOT if R.random() < .14 else EDGE); e = link(bpy.data.objects.new('edge', c)); e.matrix_world = M
def box(c, s, m, rot=(0,0,0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); o = mesh(bm, 'box', m); o.location = c; o.scale = s; o.rotation_euler = rot; return o
def build(w, h, layer, seed=4):
    for o in list(SC.collection.objects): bpy.data.objects.remove(o, do_unlink=True)
    R = random.Random(seed); X, Y = w/2, h/2; land = w > h
    cam = bpy.data.cameras.new('cam'); H = 13; cam.angle = 2*math.atan(max(w,h)/2/H); o = link(bpy.data.objects.new('cam', cam)); o.location = (0,0,H); SC.camera = o
    wd = bpy.data.worlds.get('cy_world') or bpy.data.worlds.new('cy_world'); wd.use_nodes = True; SC.world = wd
    bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.25,.02,.03,1); bg.inputs[1].default_value = .12
    def area(loc, size, e, col):
        l = bpy.data.lights.new('a','AREA'); l.energy = e; l.size = size; l.color = col; q = link(bpy.data.objects.new('a', l)); q.location = loc; q.rotation_euler = (-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-X*1.2, Y*1.5, 8), 3, 260, (1,.40,.34)); area((X*1.3, -Y*1.3, 7), 2.5, 170, (1,.16,.16)); area((X*1.1, Y*1.4, 5), 1.2, 300, (.15,.65,1)); area((-X*1.2,-Y*1.2,4), 1, 190, (.15,.6,1))
    # where along the edge, how strong: corners and the long sides carry the drama; the middle stays free
    def edge_pts(n):
        out = []
        for _ in range(n):
            u = R.random()*2*(w+h)
            if u < w: p, d = (u-X, -Y), (0,1)
            elif u < 2*w: p, d = (u-w-X, Y), (0,-1)
            elif u < 2*w+h: p, d = (-X, u-2*w-Y), (1,0)
            else: p, d = (X, u-2*w-h-Y), (-1,0)
            side = abs(p[0])/X; cor = (abs(p[0])/X)*(abs(p[1])/Y); out.append((p, d, side, cor))
        return out
    if layer == 'back':
        SC.render.film_transparent = False
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30); mesh(bm, 'floor', FLOOR)
        # data grid: fine lines, broken, fading to the middle
        g = .8
        for ax in (0,1):
            for i in range(-26, 27):
                v = i*g; L2 = -13
                while L2 < 13:
                    ln = R.choice((.8,1.6,2.4)); mid = L2+ln/2; x, y = (v, mid) if ax == 0 else (mid, v)
                    r = max(abs(x)/X, abs(y)/Y)
                    if R.random() < min(.9, max(.06, (r-.25)*1.2)): box((x,y,.004), (.012,ln-.05,.006) if ax == 0 else (ln-.05,.012,.006), DIM if R.random() < .85 else LINE)
                    L2 += ln
        # circuit slabs rising toward the edge
        for _ in range(260):
            x, y = R.uniform(-X*1.15,X*1.15), R.uniform(-Y*1.2,Y*1.2); r = max(abs(x)/X, abs(y)/Y)
            if r < .62: continue
            sx, sy = R.choice((.2,.4,.6,.8,1.2)), R.choice((.2,.4,.6,.8)); hh = R.uniform(.05,.5)*(r-.5)*2.4
            box((round(x/.2)*.2, round(y/.2)*.2, hh/2), (sx-.04, sy-.04, hh), SLAB)
            if R.random() < .45: box((round(x/.2)*.2, round(y/.2)*.2+(sy-.04)/2*R.choice((-1,1)), hh), (sx-.04,.018,.018), R.choice((LINE,LINE,EDGE,CYDIM)))
        # light streams racing in from the edges
        for _ in range(34):
            ax = R.random() < .62; s = R.choice((-1,1)); v = R.uniform(-1,1); z = R.uniform(.03,.8); m = R.choice((LINE,LINE,EDGE,EDGE,HOT,CYAN)); p = X if ax else Y; q = Y if ax else X; a = R.uniform(.62,1.0)*p
            for _k in range(R.randint(2,7)):
                ln = R.uniform(.08,1.1)
                if a < p*.5: break
                c = (s*(a-ln/2), v*q, z) if ax else (v*q, s*(a-ln/2), z); box(c, (ln,.02,.02) if ax else (.02,ln,.02), m); a -= ln + R.uniform(.05,.3)
        for (p, d, side, cor) in edge_pts(150):
            big = .45 + 1.0*cor + (.35*side if land else .1); ln = R.uniform(.7,2.3)*big; el = R.uniform(.15,.9)
            dv = Vector((d[0]+R.uniform(-.6,.6), d[1]+R.uniform(-.6,.6), el)).normalized(); b = Vector((p[0]*1.02-d[0]*.3+R.uniform(-.3,.3), p[1]*1.02-d[1]*.3+R.uniform(-.3,.3), -.1))
            crystal(R, b, dv, ln, R.uniform(.12,.34)*big, RED if R.random() < .5 else DEEP)
        for _ in range(150):    # fragments on and over the floor
            x, y = R.uniform(-X,X), R.uniform(-Y,Y); r = max(abs(x)/X, abs(y)/Y)
            if R.random() > (r-.35)*1.7: continue
            s = R.uniform(.03,.13); box((x,y,R.uniform(.05,1.4)), (s,s,s*R.choice((.2,1))), R.choice((RED,RED,EDGE,SLAB,CYDIM)), (R.random()*3,R.random()*3,R.random()*3))
    else:
        SC.render.film_transparent = True
        for (p, d, side, cor) in edge_pts(95):
            if R.random() > .35 + .75*cor + (.25*side if land else 0): continue
            big = .8 + 1.5*cor; ln = R.uniform(1.0,2.5)*big; dv = Vector((d[0]*.8+R.uniform(-.5,.5), d[1]*.8+R.uniform(-.5,.5), R.uniform(.7,1.7))).normalized()
            b = Vector((p[0]*1.05-d[0]*.45, p[1]*1.05-d[1]*.45, R.uniform(.2,1.2))); crystal(R, b, dv, ln, R.uniform(.16,.42)*big, RED if R.random() < .5 else DEEP)
        for _ in range(90):
            x, y = R.uniform(-X,X)*.86, R.uniform(-Y,Y)*.86; r = max(abs(x)/X, abs(y)/Y)
            if r < .6: continue
            s = R.uniform(.03,.12); box((x*.8,y*.8,R.uniform(1.5,4)), (s,s,s*R.choice((.15,1,1))), R.choice((RED,DEEP,EDGE,CYDIM)), (R.random()*3,R.random()*3,R.random()*3))
def backs(kind):
    """Card backs, 630x880: 'deck' and 'legend' (sealed in red crystal; it breaks when the Legend is called)."""
    for o in list(SC.collection.objects): bpy.data.objects.remove(o, do_unlink=True)
    R = random.Random(9 if kind == 'legend' else 2); w, h = 6.3, 8.8; X, Y = w/2, h/2; H = 16
    cam = bpy.data.cameras.new('cam'); cam.angle = 2*math.atan(h/2/H); o = link(bpy.data.objects.new('cam', cam)); o.location = (0,0,H); SC.camera = o; SC.render.film_transparent = False
    wd = bpy.data.worlds.get('cy_world') or bpy.data.worlds.new('cy_world'); wd.use_nodes = True; SC.world = wd; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.3,.05,.06,1); bg.inputs[1].default_value = .1
    for loc, size, e, col in (((-7.5,8.5,6),2,420,(1,.5,.42)), ((5,-4,5),1.5,120,(1,.2,.2)), ((8,8.5,5),1,330,(.15,.65,1))):
        l = bpy.data.lights.new('a','AREA'); l.energy = e; l.size = size; l.color = col; q = link(bpy.data.objects.new('a', l)); q.location = loc; q.rotation_euler = (-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=12); mesh(bm, 'floor', FLOOR)
    def tube(pts, rad, m, cyc=False):
        c = bpy.data.curves.new('t','CURVE'); c.dimensions = '3D'; c.bevel_depth = rad; c.bevel_resolution = 2; s = c.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u = cyc
        for i, p in enumerate(pts): s.points[i].co = (*p, 1)
        c.materials.append(m); link(bpy.data.objects.new('t', c))
    def frame(i, c, rad, m, z=.05): x, y = X-i, Y-i; tube([(-x+c,y,z),(x,y,z),(x,-y+c,z),(x-c,-y,z),(-x,-y,z),(-x,y-c,z)], rad, m, True)
    frame(.28, .75, .030, EDGE); frame(.42, .72, .012, LINE)
    for s1 in (-1,1):       # circuit traces, mirrored through the centre like a playing card
        Q = random.Random(5)
        for k in range(15):
            x = -X+.6+k*.36; y = Y-.55; pts = [(x*s1,y*s1,.03)]; y -= Q.uniform(.4,1.5); pts.append((x*s1,y*s1,.03)); dx = Q.choice((-.36,.36,0)); pts.append(((x+dx)*s1,(y-abs(dx))*s1,.03)); y -= abs(dx)+Q.uniform(.1,.9); pts.append(((x+dx)*s1,y*s1,.03))
            m = Q.choice((DIM,DIM,LINE,LINE,CYDIM)); tube(pts, .014, m); box(((x+dx)*s1,y*s1,.04), (.09,.09,.05), m, (0,0,.785))
        for k in range(16): x = Q.uniform(-X+.6,X-.6); yy = Q.uniform(1.6,Y-.6); box((x*s1,yy*s1,.06), (Q.choice((.2,.5,.8)),Q.choice((.05,.12,.25)),Q.uniform(.05,.2)), SLAB)
    ng = 6 if kind == 'deck' else 4
    for rr, rad, m in ((1.95,.035,EDGE),(1.72,.012,LINE),(2.2,.012,LINE if kind == 'deck' else CYDIM)):
        tube([(rr*math.cos(math.pi/2+6.2832*i/ng), rr*math.sin(math.pi/2+6.2832*i/ng)*(1 if ng == 6 else 1.35), .07) for i in range(ng)], rad, m, True)
    if kind == 'deck':
        for i in range(9): a = 6.2832*i/9+.3; crystal(R, Vector((.12*math.cos(a),.12*math.sin(a),0)), Vector((math.cos(a),math.sin(a),R.uniform(.3,1.1))).normalized(), R.uniform(1.0,1.75), R.uniform(.16,.27), RED if i%3 else DEEP)
        crystal(R, Vector((0,0,0)), Vector((.05,.1,1)).normalized(), 1.7, .34, RED)
    else:
        for i in range(17): a = 6.2832*i/17; crystal(R, Vector((.3*math.cos(a),.45*math.sin(a),0)), Vector((math.cos(a),1.5*math.sin(a),R.uniform(.25,1.0))).normalized(), R.uniform(1.1,2.5), R.uniform(.2,.38), RED if i%4 else DEEP)
        crystal(R, Vector((0,-.1,0)), Vector((.08,.12,1)).normalized(), 2.4, .55, RED)
        for i in range(46):   # ice creeping in from the rim
            u = R.random()*2*(w+h); p, d = ((u-X,-Y),(0,1)) if u < w else ((u-w-X,Y),(0,-1)) if u < 2*w else ((-X,u-2*w-Y),(1,0)) if u < 2*w+h else ((X,u-2*w-h-Y),(-1,0))
            k = .6+.9*(abs(p[0])/X)*(abs(p[1])/Y); crystal(R, Vector((p[0]*1.05,p[1]*1.05,0)), Vector((d[0]+R.uniform(-.6,.6),d[1]+R.uniform(-.6,.6),R.uniform(.2,.8))).normalized(), R.uniform(.6,1.5)*k, R.uniform(.12,.28)*k, RED if R.random() < .6 else DEEP)
    SC.render.resolution_x, SC.render.resolution_y, SC.render.resolution_percentage = 630, 880, 100; SC.render.filepath = os.path.join(OUT, f'card-{kind}.png'); bpy.ops.render.render(write_still=True, scene=SC.name); print('done card', kind, flush=True)
args = sys.argv[1:]
for k in ('deck','legend'):
    if not args or 'cards' in args: backs(k)
if args == ['cards']: args = ['none']
import time
for o in ('L','P'):
    if args == ['none']: break
    if any(a in ('L','P') for a in args) and o not in args: continue
    for layer in ('back','front'):
        if any(a in ('back','front') for a in args) and layer not in args: continue
        t = time.time(); build(*((16,9) if o == 'L' else (9,19)), layer)
        SC.render.resolution_x, SC.render.resolution_y, SC.render.resolution_percentage = *((2560,1440) if o == 'L' else (1080,2280)), PCT
        SC.render.filepath = os.path.join(OUT, f'cyber{o}-{layer}.png'); bpy.ops.render.render(write_still=True, scene=SC.name); print('done', o, layer, round(time.time()-t), 's', flush=True)
if FINAL: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'Deckscan cyberspace.blend'))
