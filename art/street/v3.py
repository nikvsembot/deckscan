# Deckscan board v2: ruby glass + black lacquer, lit like a studio, no neon. python3 v2.py [piece...]
import bpy, bmesh, math, os, random, sys, time
from mathutils import Vector, Matrix
FINAL = not bpy.app.background
OUT = os.environ.get('ART_OUT') or os.path.join(os.path.expanduser('~'), 'Documents', 'Deckscan art', 'v2'); os.makedirs(OUT, exist_ok=True)
SMP = int(os.environ.get('ART_SAMPLES', '256' if FINAL else '40')); PCT = int(os.environ.get('ART_PCT', '100' if FINAL else '50'))
SC = bpy.data.scenes.new('v2'); c = SC.cycles; SC.render.engine = 'CYCLES'; c.samples = SMP; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 10; c.transmission_bounces = 8; c.sample_clamp_indirect = 5; c.caustics_refractive = False; c.caustics_reflective = False
if bpy.context.window: bpy.context.window.scene = SC
try:
    p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX','CUDA','HIP','ONEAPI'):
        try: p.compute_device_type = t
        except Exception: continue
        p.refresh_devices()
        if any(d.type == t for d in p.devices):
            for d in p.devices: d.use = d.type == t
            c.device = 'GPU'; break
except Exception as e: print('cpu', e)
SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - High Contrast'; SC.render.image_settings.file_format = 'PNG'; SC.render.image_settings.color_mode = 'RGBA'
def mat(name, col, **k):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*col,1)
    for a, v in k.items(): b.inputs[a.replace('_',' ')].default_value = v
    return m, b
def bump(m, b, scale, s, stretch=None):
    n, L = m.node_tree.nodes, m.node_tree.links; tc = n.new('ShaderNodeTexCoord'); no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = scale; no.inputs['Detail'].default_value = 5; bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = s; bp.inputs['Distance'].default_value = .1
    if stretch: mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], no.inputs['Vector'])
    else: L.new(tc.outputs['Object'], no.inputs['Vector'])
    L.new(no.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
def worn(name, paint, metal=(.33,.31,.29), rough=.62, chip=.5, grime=1, mrough=.42):
    """Old paint on metal: chipped where edges get hit, scratched, dusty in the corners."""
    m, b = mat(name, paint, Roughness=rough, Specular_IOR_Level=.35); n, L = m.node_tree.nodes, m.node_tree.links
    N = lambda t, **k: (lambda q: ([setattr(q, a, v) for a, v in k.items()], q)[1])(n.new(t))
    tc = N('ShaderNodeTexCoord')
    def noise(sc, det=8, ro=.65, st=None):
        q = N('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = sc; q.inputs['Detail'].default_value = det; q.inputs['Roughness'].default_value = ro
        if st: mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = st; mp.inputs['Rotation'].default_value = (0,0,.5); L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], q.inputs['Vector'])
        else: L.new(tc.outputs['Object'], q.inputs['Vector'])
        return q.outputs[0]
    def rng(x, a, c, lo=0, hi=1): q = N('ShaderNodeMapRange'); q.inputs[1].default_value = a; q.inputs[2].default_value = c; q.inputs[3].default_value = lo; q.inputs[4].default_value = hi; L.new(x, q.inputs[0]); return q.outputs[0]
    def mth(op, x, y): q = N('ShaderNodeMath', operation=op, use_clamp=op in ('ADD','SUBTRACT')); L.new(x, q.inputs[0]); (L.new(y, q.inputs[1]) if not isinstance(y,(int,float)) else setattr(q.inputs[1],'default_value',y)); return q.outputs[0]
    bv = N('ShaderNodeBevel', samples=8); bv.inputs[0].default_value = .075; ge = N('ShaderNodeNewGeometry'); dt = N('ShaderNodeVectorMath', operation='DOT_PRODUCT'); L.new(bv.outputs[0], dt.inputs[0]); L.new(ge.outputs['Normal'], dt.inputs[1])
    edge = rng(dt.outputs['Value'], .995, .80); big = noise(2.4, 10, .72); fine = noise(26, 5, .7); scr = noise(5, 6, .8, (1, 34, 1))
    chips = rng(mth('ADD', mth('MULTIPLY', edge, .55), mth('MULTIPLY', big, .8)), .78-.16*chip, .80-.16*chip); sc2 = rng(scr, .69, .72, 0, .8); msk = mth('MAXIMUM', chips, sc2)
    ao = N('ShaderNodeAmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .35; gr = rng(ao.outputs['AO'], .35, .95, .25 if grime else 1, 1); var = rng(fine, .3, .7, .72, 1.2); v2 = rng(big, .3, .7, .78, 1.15)
    def mix(f, a, c): q = N('ShaderNodeMixRGB'); L.new(f, q.inputs[0]); (L.new(a, q.inputs[1]) if hasattr(a,'node') else setattr(q.inputs[1],'default_value',(*a,1))); (L.new(c, q.inputs[2]) if hasattr(c,'node') else setattr(q.inputs[2],'default_value',(*c,1))); return q.outputs[0]
    col = mix(msk, paint, metal); mu = N('ShaderNodeMixRGB', blend_type='MULTIPLY'); mu.inputs[0].default_value = 1; L.new(col, mu.inputs[1]); L.new(mth('MULTIPLY', mth('MULTIPLY', gr, var), v2), mu.inputs[2])
    dust = mth('MULTIPLY', rng(big, .48, .75), .16); L.new(mix(dust, mu.outputs[0], (.17,.15,.13)), b.inputs['Base Color']); L.new(mth('MULTIPLY', msk, .85), b.inputs['Metallic'])
    L.new(rng(msk, 0, 1, rough, mrough), b.inputs['Roughness']); bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = .16; bp.inputs['Distance'].default_value = .02; L.new(mth('SUBTRACT', mth('MULTIPLY', fine, .5), mth('MULTIPLY', msk, .6)), bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
LAQ = worn('blackpaint', (.022,.021,.021)); LAQ2 = worn('dark2', (.038,.035,.034), chip=.3); RED = worn('redpaint', (.40,.022,.016), chip=.85); STEEL = worn('steel', (.085,.080,.076), (.40,.385,.36), .42, .75, 1, .30); RUBBER = worn('rubber', (.22,.020,.018), (.10,.02,.018), .8, .3, 1, .8); GOLD = RED; CHROME = STEEL; GEM = RED; FOIL = RED
def stone(name, a, c2, tr):
    """Raw ruby in rock: cloudy veils, growth lines, frosted patches, dust."""
    m, b = mat(name, a, IOR=1.6, Specular_IOR_Level=.4); n, L = m.node_tree.nodes, m.node_tree.links; tc = n.new('ShaderNodeTexCoord')
    def noise(sc, det=7, ro=.65, st=None):
        q = n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = sc; q.inputs['Detail'].default_value = det; q.inputs['Roughness'].default_value = ro
        if st: mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = st; L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], q.inputs['Vector'])
        else: L.new(tc.outputs['Object'], q.inputs['Vector'])
        return q.outputs[0]
    def rng(x, a, c, lo, hi): q = n.new('ShaderNodeMapRange'); q.inputs[1].default_value = a; q.inputs[2].default_value = c; q.inputs[3].default_value = lo; q.inputs[4].default_value = hi; L.new(x, q.inputs[0]); return q.outputs[0]
    veil = noise(2.2, 9, .7, (1,1,.45)); lines = noise(3, 5, .7, (.6,.6,16)); mx = n.new('ShaderNodeMixRGB'); mx.inputs[1].default_value = (*a,1); mx.inputs[2].default_value = (*c2,1); L.new(rng(veil,.42,.66,0,1), mx.inputs[0]); L.new(mx.outputs[0], b.inputs['Base Color'])
    L.new(rng(veil,.38,.62,tr,.05), b.inputs['Transmission Weight']); ro = n.new('ShaderNodeMath'); ro.operation = 'ADD'; L.new(rng(noise(5,8,.75),.4,.62,.13,.55), ro.inputs[0]); L.new(rng(lines,.4,.7,0,.16), ro.inputs[1]); L.new(ro.outputs[0], b.inputs['Roughness'])
    ad = n.new('ShaderNodeMath'); ad.operation = 'ADD'; L.new(lines, ad.inputs[0]); L.new(rng(noise(14,5,.7),0,1,0,.7), ad.inputs[1]); bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .035; L.new(ad.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    v = n.new('ShaderNodeVolumeAbsorption'); v.inputs[0].default_value = (.9,.10,.10,1); v.inputs[1].default_value = .7; L.new(v.outputs[0], next(x for x in n if x.type == 'OUTPUT_MATERIAL').inputs['Volume']); return m
RUBY = stone('ruby', (.42,.010,.014), (.30,.035,.030), .95); GARNET = stone('garnet', (.15,.006,.010), (.13,.022,.022), .85); SMOKE = stone('quartz', (.060,.052,.050), (.17,.15,.135), .8)
ROCK, b = mat('rock', (.15,.145,.14), Roughness=.9); bump(ROCK, b, 5, .8)
def ground(o, w, h):
    """The slab: my concrete picture pushed into real relief, standing water where it is low."""
    import numpy as np
    img = bpy.data.images.load(os.path.abspath(f'tex/{o}-h.png')); img.colorspace_settings.name = 'Non-Color'; iw, ih = img.size; a = np.empty(iw*ih*4, np.float32); img.pixels.foreach_get(a); a = a.reshape(ih, iw, 4)[...,0]
    im2 = bpy.data.images.load(os.path.abspath(f'tex/{o}-p.png')); im2.colorspace_settings.name = 'Non-Color'; p2 = np.empty(iw*ih*4, np.float32); im2.pixels.foreach_get(p2); p2 = p2.reshape(ih, iw, 4)[...,0]; lv = float(np.median(a[(p2 > .3) & (p2 < .7)])); a = np.where(p2 > .15, np.maximum(a, lv), a)
    st = 3; g = a[::st, ::st]; ny, nx = g.shape; X = np.linspace(-w/2*1.04, w/2*1.04, nx); Y = np.linspace(-h/2*1.04, h/2*1.04, ny); xx, yy = np.meshgrid(X, Y); co = np.stack([xx, yy, (g-.62)*.42], -1).reshape(-1,3).astype(np.float32); idx = np.arange(ny*nx).reshape(ny, nx); f = np.stack([idx[:-1,:-1], idx[:-1,1:], idx[1:,1:], idx[1:,:-1]], -1).reshape(-1)
    me = bpy.data.meshes.new('slab'); me.vertices.add(nx*ny); me.vertices.foreach_set('co', co.ravel()); k = len(f)//4; me.loops.add(len(f)); me.loops.foreach_set('vertex_index', f.astype(np.int32)); me.polygons.add(k); me.polygons.foreach_set('loop_start', np.arange(0,len(f),4,dtype=np.int32)); uv = me.uv_layers.new(name='u'); U = np.stack([idx.ravel()%nx/(nx-1), idx.ravel()//nx/(ny-1)], -1)[f]; uv.data.foreach_set('uv', U.astype(np.float32).ravel()); me.update(); me.validate()
    m, b = mat('concrete', (.2,.2,.2), Specular_IOR_Level=.45); n, L = m.node_tree.nodes, m.node_tree.links; T = {}
    for q, cs in (('c','sRGB'),('p','Non-Color'),('h','Non-Color')): t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(f'tex/{o}-{q}.png')); t.image.colorspace_settings.name = cs; T[q] = t.outputs[0]
    dk = n.new('ShaderNodeMixRGB'); dk.blend_type = 'MULTIPLY'; dk.inputs[2].default_value = (.20,.185,.18,1); L.new(T['p'], dk.inputs[0]); L.new(T['c'], dk.inputs[1]); L.new(dk.outputs[0], b.inputs['Base Color'])
    r = n.new('ShaderNodeMapRange'); r.inputs[3].default_value = .74; r.inputs[4].default_value = .06; L.new(T['p'], r.inputs[0]); L.new(r.outputs[0], b.inputs['Roughness']); bp = n.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .09; iv = n.new('ShaderNodeMapRange'); iv.inputs[3].default_value = 1; iv.inputs[4].default_value = 0; L.new(T['p'], iv.inputs[0]); L.new(iv.outputs[0], bp.inputs['Strength']); L.new(T['h'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); me.materials.append(m); return link(bpy.data.objects.new('slab', me))
def link(o): SC.collection.objects.link(o); return o
def mesh(bm, m): me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); me.materials.append(m); return link(bpy.data.objects.new('m', me))
def clear():
    for o in list(SC.collection.objects): bpy.data.objects.remove(o, do_unlink=True)
W = bpy.data.worlds.new('w'); W.use_nodes = True; SC.world = W; BG = next(n for n in W.node_tree.nodes if n.type == 'BACKGROUND')
def world(col, s): BG.inputs[0].default_value = (*col,1); BG.inputs[1].default_value = s
def area(loc, size, e, col=(1,.93,.88), sy=None, to=(0,0,0), glossy=True):
    l = bpy.data.lights.new('a','AREA'); l.energy = e; l.size = size; l.color = col
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    q = link(bpy.data.objects.new('a', l)); q.location = loc; q.rotation_euler = (Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); q.visible_glossy = glossy; return q
def camera(w, h, H, dof=None):
    k = bpy.data.cameras.new('c'); k.angle = 2*math.atan(max(w,h)/2/H); o = link(bpy.data.objects.new('c', k)); o.location = (0,0,H); SC.camera = o
    if dof: k.dof.use_dof = True; k.dof.focus_distance = dof[0]; k.dof.aperture_fstop = dof[1]
STONES = bpy.data.collections.new('stones')
def unlink_floor(f):
    for o in SC.collection.objects:
        if o is not f and o.name not in STONES.objects: STONES.objects.link(o)
    for o in SC.collection.objects:
        if o.type == 'LIGHT': o.light_linking.receiver_collection = STONES
def shoot(name, x, y, pct=100, alpha=True, smp=None):
    SC.render.film_transparent = alpha; SC.render.resolution_x, SC.render.resolution_y, SC.render.resolution_percentage = x, y, pct; c.samples = smp or SMP; SC.render.filepath = os.path.join(OUT, name+'.png'); bpy.ops.render.render(write_still=True, scene=SC.name); c.samples = SMP
def shard(R, base, d, ln, rad, m, bev=.02):
    k = R.choice((5,6,6)); a0 = R.random()*6.28; bm = bmesh.new()
    for z, f in ((-.5,.85),(ln*R.uniform(.55,.75),1.0)):
        for i in range(k): bm.verts.new((rad*f*R.uniform(.8,1.15)*math.cos(a0+6.283*i/k), rad*f*R.uniform(.8,1.15)*.8*math.sin(a0+6.283*i/k), z))
    bm.verts.new((rad*R.uniform(-.35,.35), rad*R.uniform(-.35,.35), ln)); bmesh.ops.convex_hull(bm, input=bm.verts)
    for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = mesh(bm, m); o.matrix_world = Matrix.Translation(base) @ d.to_track_quat('Z','Y').to_matrix().to_4x4(); q = o.modifiers.new('b','BEVEL'); q.width = bev*min(1,rad*4); q.segments = 1; return o
def plate(pts, z0, z1, m, bevel=.03, holes=(), seg=4, off=True):
    k = bpy.data.curves.new('p','CURVE'); k.dimensions = '2D'; k.fill_mode = 'BOTH'
    for q in (pts, *holes):
        s = k.splines.new('POLY'); s.points.add(len(q)-1); s.use_cyclic_u = True
        for i, (x,y) in enumerate(q): s.points[i].co = (x,y,0,1)
    bv = min(bevel, (z1-z0)/2.05); k.extrude = (z1-z0)/2-bv; k.bevel_depth = bv; k.bevel_resolution = seg; k.offset = -bv if off else 0; o = link(bpy.data.objects.new('p', k)); o.location.z = (z0+z1)/2; k.materials.append(m); return o
def cut(x, y, a, b, r=.0, cx=0, cy=0):
    """Rectangle +-x, +-y with a = cut at top right and bottom left, b = cut on the others, corners rounded by r."""
    p = [(-x,y-b),(-x+b,y),(x-a,y),(x,y-a),(x,-y+b),(x-b,-y),(-x+a,-y),(-x,-y+a)]; out = []
    for i in range(8):
        A, B, C = Vector(p[i-1]), Vector(p[i]), Vector(p[(i+1)%8])
        if (A-B).length < 1e-4: continue
        if (B-C).length < 1e-4: C = Vector(p[(i+2)%8])
        q = min(r, (A-B).length/2.01, (C-B).length/2.01); s, e = B+(A-B).normalized()*q, B+(C-B).normalized()*q
        for t in range(6): u = t/5; v = s*(1-u)**2+B*2*u*(1-u)+e*u*u; out.append((v.x+cx, v.y+cy))
    return out
def gem(x, y, r, z, m=None, k=8):
    bm = bmesh.new()
    for zz, f in ((0,1.0),(.34*r,.98),(.62*r,.62)):
        for i in range(k): bm.verts.new((r*f*math.cos(6.283*(i+.5*(f<.7))/k), r*f*math.sin(6.283*(i+.5*(f<.7))/k), zz))
    bmesh.ops.convex_hull(bm, input=bm.verts); o = mesh(bm, m or GEM); o.location = (x,y,z); q = o.modifiers.new('b','BEVEL'); q.width = .02; q.segments = 2
    plate([(x+r*1.17*math.cos(6.283*i/40), y+r*1.17*math.sin(6.283*i/40)) for i in range(40)], z-.08, z+.13, LAQ, .05, [[(x+r*.97*math.cos(6.283*i/40), y+r*.97*math.sin(6.283*i/40)) for i in range(40)]])
def studio(k=1):
    world((.68,.72,.78), .42); area((-5*k,7*k,6*k), 2.4*k, 560*k*k, (1,.93,.84)); area((6*k,5*k,5*k), .7*k, 90*k*k, (.8,.88,1), 7*k); area((0,-8*k,5*k), 7*k, 90*k*k, (.75,.82,1), 1*k); area((-7*k,-2*k,4*k), .5*k, 70*k*k, (1,.9,.85), 6*k)
# ───────── pieces ─────────
def scenery(o):
    w, h = (16,9) if o == 'L' else (9,19); X, Y = w/2, h/2
    def pts(R, n):
        for _ in range(n):
            u = R.random()*2*(w+h); q = ((u-X,-Y),(0,1)) if u < w else ((u-w-X,Y),(0,-1)) if u < 2*w else ((-X,u-2*w-Y),(1,0)) if u < 2*w+h else ((X,u-2*w-h-Y),(-1,0)); yield (*q, (abs(q[0][0])/X)*(abs(q[0][1])/Y), abs(q[0][0])/X)
    def lights():
        world((.45,.62,.85), .085); area((-X*1.15,Y*1.5,5.0), 1.5, 2300, (1,.80,.56)); area((X*1.5,Y*.2,3.2), 2.4, 520, (.38,.66,1), 7); area((X*.5,-Y*2.0,3.4), 5, 420, (1,.30,.22), 1); area((0,0,11), 5, 260, (1,.88,.74))
    def stones(R, n, big0, lift, pitch, keep):
        for p, d, cor, side in pts(R, n):
            if R.random() > keep(cor, side): continue
            big = big0*(.5+1.25*cor+(.3*side if o == 'L' else .15)); dv = Vector((d[0]+R.uniform(-.55,.55), d[1]+R.uniform(-.55,.55), R.uniform(*pitch))).normalized()
            shard(R, Vector((p[0]*1.04-d[0]*.2+R.uniform(-.2,.2), p[1]*1.04-d[1]*.2+R.uniform(-.2,.2), lift)), dv, R.uniform(.7,2.4)*big, R.uniform(.14,.40)*big, R.choices((RUBY,GARNET,SMOKE),(5,4,2))[0])
    clear(); R = random.Random(21); camera(w, h, 13); lights(); stones(R, 135, .95, -.2, (.15,.95), lambda c,s: 1)
    for _ in range(120):    # broken chips lying on the glass
        x, y = R.uniform(-X,X), R.uniform(-Y,Y); r = max(abs(x)/X, abs(y)/Y)
        if R.random() < (r-.5)*1.5: s = R.uniform(.05,.2); shard(R, Vector((x,y,.03)), Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(0,.25))).normalized(), s*1.6, s*.5, R.choice((RUBY,GARNET,SMOKE)), .01)
    for _ in range(420):    # rubble and grit round the roots
        x, y = R.uniform(-X,X), R.uniform(-Y,Y); q = max(abs(x)/X, abs(y)/Y)
        if R.random() > (q-.62)*2.3: continue
        s_ = R.choice((.03,.04,.05,.07,.11,.17)); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=s_)
        for v in bm.verts: v.co *= R.uniform(.72,1.15)
        e = mesh(bm, ROCK); e.location = (x,y,s_*.2); e.scale = (1,R.uniform(.6,1),R.uniform(.4,.8)); e.rotation_euler = (0,0,R.random()*6)
    shoot(o+'-mask', *((2560,1440) if o == 'L' else (1080,2280)), 25, True, 6)
    ground(o, w, h); shoot(o+'-back', *((2560,1440) if o == 'L' else (1080,2280)), PCT, False)
    clear(); R = random.Random(8); camera(w, h, 13, (12.0,.16)); lights(); stones(R, 80, 1.9, .3, (.6,1.6), lambda c,s: .04+.62*c**1.6); shoot(o+'-front', *((2560,1440) if o == 'L' else (1080,2280)), PCT, True)
def backs(kind):
    clear(); camera(6.3, 8.8, 16); studio(1.1); R = random.Random(3); X, Y = 3.15, 4.4
    m, b = mat('print', (1,1,1), Roughness=.85, Specular_IOR_Level=.2); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath('out/back.png')); m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    bm = bmesh.new(); bm.loops.layers.uv.new('u'); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1, calc_uvs=True); o = mesh(bm, m); o.scale = (X,Y,1)
    for i in range(15): a = 6.2832*i/15+R.uniform(-.2,.2); shard(R, Vector((.2*math.cos(a),.3*math.sin(a),-.15)), Vector((math.cos(a),1.35*math.sin(a),R.uniform(.35,1.1))).normalized(), R.uniform(.9,2.0), R.uniform(.18,.40), R.choice((RUBY,RUBY,GARNET,SMOKE)))
    shard(R, Vector((0,0,-.1)), Vector((.08,.1,1)).normalized(), 1.5, .5, RUBY)
    for _ in range(46):
        u = R.random()*2*(6.3+8.8); p, d = ((u-X,-Y),(0,1)) if u < 6.3 else ((u-6.3-X,Y),(0,-1)) if u < 12.6 else ((-X,u-12.6-Y),(1,0)) if u < 21.4 else ((X,u-21.4-Y),(-1,0)); k = .4+1.0*(abs(p[0])/X)*(abs(p[1])/Y); shard(R, Vector((p[0],p[1],-.1)), Vector((d[0]+R.uniform(-.6,.6),d[1]+R.uniform(-.6,.6),R.uniform(.25,.9))).normalized(), R.uniform(.6,1.4)*k, R.uniform(.12,.26)*k, R.choice((RUBY,GARNET,SMOKE)))
    shoot('legend-raw', 630, 880, 100, False)
def tube(p, r, m, z=.012, cyc=False):
    k = bpy.data.curves.new('t','CURVE'); k.dimensions = '3D'; k.bevel_depth = r; k.bevel_resolution = 3; s = k.splines.new('POLY'); s.points.add(len(p)-1); s.use_cyclic_u = cyc
    for i, q in enumerate(p): s.points[i].co = (q[0],q[1],q[2] if len(q) > 2 else z,1); s.points[i].radius = q[3] if len(q) > 3 else 1
    k.materials.append(m); link(bpy.data.objects.new('t', k))
def frame(kind):
    """Card frame 630x880 with a deep picture window; 'gear' and 'program' get other windows."""
    clear(); camera(6.3, 8.8, 22); studio(1.15); X, Y = 3.15, 4.4; O = cut(X-.02,Y-.02,.42,.16,.14)
    win = {'unit': cut(2.62,2.45,.62,.12,.12,0,1.42), 'gear': [(2.55*math.cos(6.2832*i/72),1.62+2.3*math.sin(6.2832*i/72)) for i in range(72)], 'program': cut(2.62,2.45,1.5,1.5,.15,0,1.42)}[kind]
    big = [(x*1.045,(y-1.42)*1.05+1.42) for x,y in win]; mid = [(x*1.02,(y-1.42)*1.022+1.42) for x,y in win]
    plate(O, 0, .34, LAQ, .11, [big]); plate(big, .02, .26, GARNET if kind != 'gear' else GOLD, .06, [mid]); plate(mid, -.25, .2, LAQ2, .05, [win])
    plate(cut(2.86,.36,.3,.08,.08,0,-1.5), .28, .5, LAQ2, .08); plate(cut(2.78,1.08,.4,.1,.1,0,-3.12), .24, .36, LAQ2, .06); tube([(-2.7,-1.93,.36),(2.7,-1.93,.36)], .014, GOLD)
    gem(-2.52, 3.74, .5, .3); 
    if kind == 'unit': gem(2.42, -3.72, .56, .3)
    shoot('frame-'+kind, 630, 880, 80)
def token():
    clear(); camera(5.28, 6.6, 20); studio(1); X, Y = 2.2, 2.55; win = cut(X-.30,Y-.30,.50,.10,.05); a = cut(X-.17,Y-.17,.56,.13,.06)
    plate(cut(X,Y,.66,.18,.09), 0, .20, LAQ, .05, [a]); plate(a, 0, .15, RED, .03, [win]); plate(cut(.60,.46,.2,.2,.04,0,-Y+.02), .12, .30, LAQ, .05); plate(cut(.48,.345,.15,.15,.03,0,-Y+.02), .26, .345, RED, .025)
    for sx in (-1,1):
        for sy in (-1,1):
            if sx*sy < 0: plate([(sx*(X-.16)+.055*math.cos(t*.524), sy*(Y-.16)+.055*math.sin(t*.524)) for t in range(12)], .16, .235, STEEL, .02)
    shoot('token', 528, 660, 100)
def gear(kind):
    clear(); camera(6.6, 7.5, 20); studio(1.05); X, Y = 2.2, 2.55
    if kind == 'blades':
        for s in (-1,1):
            for k, (r, sp) in enumerate(((1.0,1.0),(.72,.62))):
                P = [];
                for i in range(25): t = i/24; a = -1.15+2.3*t; P.append((s*(X-.05+1.0*r*math.cos(a)**.8+.05), sp*2.45*math.sin(a)*1.05+.15))
                Q = [(s*(X-.1+.38*r*math.cos(-1.15+2.3*i/24)), sp*2.45*math.sin(-1.15+2.3*i/24)*1.05+.15) for i in reversed(range(25))]
                plate(P+Q, .0+.2*k, .16+.2*k, CHROME, .075, seg=3)
            tube([(s*(X+.03),-1.0,.42),(s*(X+.12),0,.5),(s*(X+.03),1.1,.42)], .085, RUBY)
    if kind == 'plates':
        for sx in (-1,1):
            for sy in (-1,1):
                for k in range(3):
                    f = lambda p: [(sx*(x+X-1.08+k*.2), sy*(y+Y-1.18+k*.22)) for x,y in p]; w = 1.05-k*.16
                    plate(f([(0,w+.35),(.35,w+.35),(w+.3,.45),(w+.3,0),(w-.12,0),(w-.12,.3),(.22,w-.02),(0,w-.02)]), .3+.13*k, .48+.13*k, LAQ if k%2 == 0 else LAQ2, .07)
                tube([(sx*(X-.35),sy*(Y+.13),.68),(sx*(X+.13),sy*(Y-.38),.68)], .05, GOLD)
    if kind == 'veins':
        R = random.Random(6)
        for v in range(13):
            a0 = v*6.2832/13; p = []; rr = R.uniform(-.1,.1)
            for i in range(26): t = i/25; a = a0+t*R.choice((1.0,1.05,.95)); k = 1.0+.035*math.sin(t*7+v)+rr*.45; q = max(abs(math.cos(a))/(X+.02), abs(math.sin(a))/(Y+.02)); q2 = (abs(math.cos(a)/(X+.05))**5+abs(math.sin(a)/(Y+.05))**5)**.2; p.append((math.cos(a)/q2*k, math.sin(a)/q2*k, .42+.12*math.sin(t*5+v*2), 1))
            tube(p, .10, RUBBER if v%3 else LAQ2)
        for v in range(6): a = v*1.047+.4; q2 = (abs(math.cos(a)/X)**5+abs(math.sin(a)/Y)**5)**.2; plate(cut(.17,.12,.05,.05,.02,math.cos(a)/q2,math.sin(a)/q2), .3, .62, STEEL, .03)
    shoot('gear-'+kind, 660, 750, 100)
def bust(i, look):
    """Sample portraits: faceless couriers, so the frames have something in them."""
    clear(); R = random.Random(i); col = look['col']; k = bpy.data.cameras.new('c'); k.lens = 70; o = link(bpy.data.objects.new('c', k)); o.location = (look.get('cx',1.3),-8.2,.7); o.rotation_euler = (Vector((0,0,.05))-o.location).to_track_quat('-Z','Y').to_euler(); SC.camera = o; k.dof.use_dof = True; k.dof.focus_distance = 7.8; k.dof.aperture_fstop = .6
    world(tuple(v*.5 for v in col), .16); area((4,-3,5), 1.4, 420, (1,.9,.84)); area((-5,3,2.5), 2.4, 1500, col, to=(0,0,.5)); area((4.5,4,1), 1.5, 700, tuple(.4+.6*v for v in col[::-1]), to=(0,0,0)); area((-3,-6,-1), 3, 60, col)
    m, b = mat('wall', tuple(.05+.35*v for v in col), Roughness=.8); bump(m, b, .7, .6); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=14); q = mesh(bm, m); q.rotation_euler = (1.5708,0,0); q.location = (0,6,0)
    for _ in range(16): 
        e, eb = mat('bok', (0,0,0)); eb.inputs['Emission Color'].default_value = (*[min(1,v*R.uniform(.6,1.5)+.1) for v in col],1); eb.inputs['Emission Strength'].default_value = 5; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=R.uniform(.04,.13)); q = mesh(bm, e); q.location = (R.uniform(-4,4),R.uniform(3.5,5.5),R.uniform(-2.5,3))
    def ball(loc, s, m, rot=(0,0,0)):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1); 
        for f in bm.faces: f.smooth = True
        q = mesh(bm, m); q.location = loc; q.scale = s; q.rotation_euler = rot; return q
    skin = {'lac': LAQ, 'chr': CHROME, 'red': FOIL}[look['skin']]
    ball((0,0,.75), (.78,.92,1.0), skin); ball((0,-.12,.18), (.56,.72,.52), LAQ2); ball((.80,.05,.62),(.10,.26,.28),CHROME); ball((-.80,.05,.62),(.10,.26,.28),CHROME)
    v = ball((0,-.22,.78), (.735,.78,.30 if look['visor'] == 'slit' else .52), GEM if look['skin'] != 'red' else LAQ); v.rotation_euler = (.05,0,0)
    if look.get('fin'):
        for s in look['fin']: shard(R, Vector((s*.35,.25,1.35)), Vector((s*.9,.45,1)).normalized(), 1.7, .20, RUBY)
    for j in range(5): 
        bpy.ops.mesh.primitive_torus_add(major_radius=.42+.05*j, minor_radius=.095, location=(0,.12,-.32-.17*j)); q = bpy.context.object
        for cl in list(q.users_collection): cl.objects.unlink(q)
        link(q); q.data.materials.append(LAQ2 if j%2 else CHROME)
        for f in q.data.polygons: f.use_smooth = True
    for s in (-1,1): ball((s*1.25,.2,-1.55),(.92,.72,.66),skin if s == look.get('pad',1) else LAQ2); tube([(s*.6,.5,1.0),(s*1.0,.8,.3),(s*.9,.6,-.6),(s*.7,.3,-1.4)], .07, GARNET)
    ball((0,.25,-2.1),(1.5,.8,.95),LAQ2); shoot(f'art{i}', 640, 704, 55, False)
LOOKS = [dict(col=(1,.10,.07),skin='lac',visor='slit',fin=(1,)), dict(col=(.10,.45,1),skin='chr',visor='full',cx=-1.4), dict(col=(1,.42,.08),skin='red',visor='slit',fin=(-1,1)), dict(col=(.05,.8,.62),skin='lac',visor='full',cx=1.8,pad=-1), dict(col=(.62,.14,1),skin='chr',visor='slit',fin=(-1,),cx=-1.2), dict(col=(1,.72,.12),skin='lac',visor='full',fin=(1,),cx=1.0), dict(col=(1,.08,.35),skin='red',visor='full',cx=-1.7)]
P = {'L': lambda: scenery('L'), 'P': lambda: scenery('P'), 'backs': lambda: backs('legend'), 'frames': lambda: [frame(k) for k in ('unit','gear','program')], 'token': token, 'gears': lambda: [gear(k) for k in ('blades','plates','veins')], 'arts': lambda: [bust(i,l) for i,l in enumerate(LOOKS)]}
for k in [a for a in sys.argv[1:] if a in P] or P: t = time.time(); P[k](); print('done', k, round(time.time()-t), 's', flush=True)
