# Deckscan board art: Corpo hologram hardware. Blender 5.x, Cycles.
# Every piece is rendered twice: "base" (neutral metal, lamps off) and "glow" (only the lamps, as a mask the app tints).
# Shell:   python3 board_art.py [piece ...]      Blender: Scripting tab > open this file > Run (renders all to OUT)
import bpy, bmesh, math, os, random, sys
from mathutils import Vector
OUT = os.environ.get('ART_OUT') or globals().get('ART_OUT') or os.path.join(os.path.expanduser('~'), 'Documents', 'Deckscan art')
FINAL = not bpy.app.background      # inside Blender itself: more samples, bigger table
SAMPLES = int(os.environ.get('ART_SAMPLES', '200' if FINAL else '32'))
os.makedirs(OUT, exist_ok=True)
S = 100.0                       # pixels per Blender unit
W = H = 512
def scene():
    s = bpy.data.scenes.get('Deckscan') or bpy.data.scenes.new('Deckscan')
    for o in list(s.collection.objects): bpy.data.objects.remove(o, do_unlink=True)
    for l in list(bpy.data.curves) + list(bpy.data.meshes):
        if not l.users: (bpy.data.curves if isinstance(l, bpy.types.Curve) else bpy.data.meshes).remove(l)
    if bpy.context.window: bpy.context.window.scene = s
    s.render.engine = 'CYCLES'; c = s.cycles
    c.samples = SAMPLES; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.use_adaptive_sampling = True
    c.max_bounces = 6; c.sample_clamp_indirect = 4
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
    s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    return s
SC = scene()
MATS = {}
def mat(name, col=(.1,.1,.1), metal=0, rough=.5, wear=0, emit=0, noise=0, coat=0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.get('ds_' + name)
    if m: bpy.data.materials.remove(m)
    m = bpy.data.materials.new('ds_' + name); m.use_nodes = True; n = m.node_tree.nodes; L = m.node_tree.links
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12
    if emit:
        b.inputs['Emission Color'].default_value = (1,1,1,1); b.inputs['Emission Strength'].default_value = 0; m['emit'] = emit
    if noise or wear:
        tc = n.new('ShaderNodeTexCoord'); no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 3.2; no.inputs['Detail'].default_value = 9
        L.new(tc.outputs['Object'], no.inputs['Vector'])
        mp = n.new('ShaderNodeMapRange'); mp.inputs[1].default_value = .3; mp.inputs[2].default_value = .7
        mp.inputs[3].default_value = max(.05, rough - noise); mp.inputs[4].default_value = rough + noise
        L.new(no.outputs[0], mp.inputs[0]); L.new(mp.outputs[0], b.inputs['Roughness'])
        # fine brushed grain
        sc = n.new('ShaderNodeMapping'); sc.inputs['Scale'].default_value = (1.5, 60, 1); L.new(tc.outputs['Object'], sc.inputs[0])
        g = n.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 2; L.new(sc.outputs[0], g.inputs['Vector'])
        bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .16; bp.inputs['Distance'].default_value = .02
        L.new(g.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    if wear:   # worn, brighter edges
        bv = n.new('ShaderNodeBevel'); bv.samples = 6; bv.inputs[0].default_value = .035
        ge = n.new('ShaderNodeNewGeometry'); dt = n.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'
        L.new(bv.outputs[0], dt.inputs[0]); L.new(ge.outputs['Normal'], dt.inputs[1])
        r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .995; r.inputs[2].default_value = .86; r.inputs[3].default_value = 0; r.inputs[4].default_value = 1
        L.new(dt.outputs['Value'], r.inputs[0])
        mu = n.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L.new(r.outputs[0], mu.inputs[0]); L.new(mp.outputs[0], mu.inputs[1])
        mu2 = n.new('ShaderNodeMath'); mu2.operation = 'MULTIPLY'; mu2.use_clamp = True; mu2.inputs[1].default_value = wear * 3.2; L.new(mu.outputs[0], mu2.inputs[0])
        mx = n.new('ShaderNodeMixRGB'); mx.inputs[1].default_value = (*col, 1); mx.inputs[2].default_value = (.8,.83,.9,1)
        L.new(mu2.outputs[0], mx.inputs[0])
        ao = n.new('ShaderNodeAmbientOcclusion'); ao.samples = 6; ao.inputs['Distance'].default_value = .22
        pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.8; L.new(ao.outputs['AO'], pw.inputs[0])
        vo = n.new('ShaderNodeTexNoise'); vo.inputs['Scale'].default_value = 9; vo.inputs['Detail'].default_value = 12; vo.inputs['Roughness'].default_value = .75; L.new(tc.outputs['Object'], vo.inputs['Vector'])
        vr = n.new('ShaderNodeMapRange'); vr.inputs[1].default_value = .35; vr.inputs[2].default_value = .65; vr.inputs[3].default_value = .55; vr.inputs[4].default_value = 1.15; L.new(vo.outputs[0], vr.inputs[0])
        ml = n.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; L.new(pw.outputs[0], ml.inputs[0]); L.new(vr.outputs[0], ml.inputs[1])
        fin = n.new('ShaderNodeMixRGB'); fin.blend_type = 'MULTIPLY'; fin.inputs[0].default_value = 1; L.new(mx.outputs[0], fin.inputs[1]); L.new(ml.outputs[0], fin.inputs[2])
        L.new(fin.outputs[0], b.inputs['Base Color'])
    MATS[name] = m; return m
STEEL = mat('steel', (.115,.122,.138), 1, .36, wear=.9, noise=.12)
DARK  = mat('dark', (.045,.048,.056), 1, .42, wear=.7, noise=.12)
LIGHT = mat('light', (.30,.31,.34), 1, .30, wear=.8, noise=.1)
BLACK = mat('black', (.012,.013,.016), 0, .55, noise=.1)
COPPER= mat('copper', (.52,.27,.13), 1, .28, noise=.08)
GLASS = mat('glass', (.008,.009,.012), 0, .14, coat=1)
FLAT  = mat('flat', (.02,.02,.022), 0, 1)       # panel interior: one even dark tone, so stretched or repeated middles never show
_b = next(x for x in FLAT.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); _b.inputs['Specular IOR Level'].default_value = 0; _b.inputs['Emission Color'].default_value = (.0095,.0105,.0135,1); FLAT['flat'] = 1
LAMP  = mat('lamp', (.03,.03,.035), 0, .3, emit=5)
LAMP2 = mat('lampdim', (.03,.03,.035), 0, .3, emit=1.6)
CAPL  = mat('caplit', (.05,.053,.06), .4, .38, emit=.75, noise=.08)

def add(o): SC.collection.objects.link(o); return o
def P(x, y): return ((x - W / 2) / S, (H / 2 - y) / S)
def plate(pts, z0, z1, m, bevel=2, holes=(), seg=2):
    """Extruded polygon (pixels) from height z0 to z1 (pixels), with bevelled edges and optional holes."""
    c = bpy.data.curves.new('p', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    for q in (pts, *holes):
        sp = c.splines.new('POLY'); sp.points.add(len(q) - 1); sp.use_cyclic_u = True
        for i, (x, y) in enumerate(q): sp.points[i].co = (*P(x, y), 0, 1)
    b = min(bevel, (z1 - z0) / 2.05) / S
    c.extrude = (z1 - z0) / 2 / S - b; c.bevel_depth = b; c.bevel_resolution = seg; c.offset = -b
    o = add(bpy.data.objects.new('p', c)); o.location.z = (z0 + z1) / 2 / S; c.materials.append(m); return o
def rect(x0, y0, x1, y1): return [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
def cut(x0, y0, x1, y1, tl=0, tr=0, br=0, bl=0):
    p = []
    p += [(x0, y0+tl), (x0+tl, y0)] if tl else [(x0,y0)]
    p += [(x1-tr, y0), (x1, y0+tr)] if tr else [(x1,y0)]
    p += [(x1, y1-br), (x1-br, y1)] if br else [(x1,y1)]
    p += [(x0+bl, y1), (x0, y1-bl)] if bl else [(x0,y1)]
    return p
def circ(x, y, r, n=48, a0=0): return [(x + r*math.cos(a0+2*math.pi*i/n), y + r*math.sin(a0+2*math.pi*i/n)) for i in range(n)]
def ring(x, y, r0, r1, z0, z1, m, bevel=2, n=96): return plate(circ(x,y,r1,n), z0, z1, m, bevel, [circ(x,y,r0,n)])
def arc(x, y, r0, r1, a0, a1, z0, z1, m, bevel=1.5):
    n = max(3, int(abs(a1-a0)/4)); A = [math.radians(a0+(a1-a0)*i/n) for i in range(n+1)]
    return plate([(x+r1*math.cos(a), y+r1*math.sin(a)) for a in A] + [(x+r0*math.cos(a), y+r0*math.sin(a)) for a in reversed(A)], z0, z1, m, bevel)
def bolt(x, y, r, z, m=None):
    ring(x, y, r*.98, r*1.35, z-1, z+1.5, DARK, .8, 24); plate(circ(x,y,r,6,.3), z, z+r*.6, m or LIGHT, 1.2, [circ(x,y,r*.42,6,.1)]); plate(circ(x,y,r*.5,12), z-1, z+r*.15, BLACK, .3)
def cable(pts, r, z, m):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r/S; c.bevel_resolution = 4
    sp = c.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u = True; sp.order_u = 3
    for i, p in enumerate(pts): sp.points[i].co = (*P(p[0],p[1]), (p[2] if len(p) > 2 else z)/S, 1)
    c.materials.append(m); return add(bpy.data.objects.new('c', c))

def rig(w, h, world=.2):
    """Straight-down camera, big soft key from the top left, a cool rim from the right, strip lights for highlights."""
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = max(w, h)/S
    o = add(bpy.data.objects.new('cam', cam)); o.location = (0,0,20); SC.camera = o
    k = max(w, h)/512
    def area(loc, size, e, sy=None):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = e*k*k; l.size = size*k
        if sy: l.shape = 'RECTANGLE'; l.size_y = sy*k
        q = add(bpy.data.objects.new('a', l)); q.location = Vector(loc)*k; q.rotation_euler = (-q.location).to_track_quat('-Z','Y').to_euler()
    area((-4.6, 5.4, 2.9), 2.2, 520); area((5.4, -3.2, 2.2), 1.4, 200); area((0, 6.8, 1.4), 8, 260, .5); area((-6.6, -1, 1.3), .5, 130, 6); area((-1.5, 2.2, 6), 2.2, 60)
    wd = bpy.data.worlds.get('ds_world') or bpy.data.worlds.new('ds_world'); wd.use_nodes = True; SC.world = wd
    next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.7,.8,1,1)
    SC['world'] = world
def lamps(on):
    for m in MATS.values():
        if 'emit' in m: next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = m['emit'] if on else 0
        if 'flat' in m:
            q = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); q.inputs['Emission Strength'].default_value = 0 if on else 1; q.inputs['Base Color'].default_value = (.3,.3,.3,1) if on else (0,0,0,1)
    for o in SC.collection.objects:
        if o.type == 'LIGHT': o.hide_render = on
    next(n for n in SC.world.node_tree.nodes if n.type == 'BACKGROUND').inputs[1].default_value = 0 if on else SC['world']
def shoot(name, passes=('base', 'glow'), scale=100):
    SC.render.resolution_x, SC.render.resolution_y, SC.render.resolution_percentage = W, H, scale
    for p in passes:
        lamps(p == 'glow'); SC.render.filepath = os.path.join(OUT, f'{name}-{p}.png')
        bpy.ops.render.render(write_still=True, scene=SC.name)
    lamps(False); print('done', name, flush=True)
def start(w, h, world=.2):
    global W, H
    W, H = w, h
    for o in list(SC.collection.objects): bpy.data.objects.remove(o, do_unlink=True)
    rig(w, h, world)

# ───────── pieces ─────────
def panel():
    """Player panel frame, 9-slice 160: armoured corners, ribbed top, vents below, copper pins left. Edges tile every 192 px."""
    start(512, 512); a, b = 8, 504; t = 54
    out = cut(a,a,b,b, 14, 74, 14, 74); inn = cut(a+t,a+t,b-t,b-t, 10, 52, 10, 52)
    plate(out, 0, 14, DARK, 4, [inn]); plate(cut(a+t-3,a+t-3,b-t+3,b-t+3, 10,52,10,52), 0, 2, FLAT, .4)
    plate(cut(a+7,a+7,b-7,b-7, 12, 70, 12, 70), 10, 24, STEEL, 4, [cut(a+30,a+30,b-30,b-30, 11, 62, 11, 62)])       # raised outer rail
    plate(cut(a+42,a+42,b-42,b-42, 10, 57, 10, 57), 10, 21, STEEL, 3, [inn])                                       # inner lip
    plate(cut(a+34.5,a+34.5,b-34.5,b-34.5, 11, 60, 11, 60), 8, 15.5, LAMP, 1, [cut(a+37.2,a+37.2,b-37.2,b-37.2, 11, 58, 11, 58)])  # light channel
    for i in range(8):                                                                                              # repeating edge detail
        c = 160 + 24*i + 12
        plate(rect(c-7, a+11, c+7, a+25), 22, 29, DARK, 2)
        plate(rect(c-8.5, b-24, c+8.5, b-12), 23.5, 24.4, BLACK, .2); plate([(c-8,b-13),(c-1,b-23),(c+8,b-23),(c+1,b-13)], 23, 27, LIGHT, 1.2)
        plate(rect(a+12, c-3.5, a+25, c+3.5), 22, 27, COPPER, 1.5); plate(rect(b-25, c-9, b-12, c+9), 22, 26, DARK, 2)
    for i in range(2):
        c = 160 + 96*i + 48
        for q in (rect(b-21, c-20, b-16, c+20),): plate(q, 25, 28, LAMP2, .8)
    # armour on the corners
    def armour(f):
        M = lambda pts: [f(x,y) for x,y in pts]
        return M
    TL = lambda x,y: (x,y); BR = lambda x,y: (512-x,512-y)
    for F in (TL, BR):
        M = armour(F)
        plate(M([(a-2,a+16),(a+16,a-2),(a+142,a-2),(a+126,a+33),(a+52,a+33),(a+33,a+52),(a+33,a+126),(a-2,a+142)]), 20, 38, STEEL, 5)
        plate(M([(a+14,a+24),(a+24,a+14),(a+96,a+14),(a+88,a+24),(a+36,a+24),(a+24,a+36),(a+24,a+88),(a+14,a+96)]), 36, 42, LIGHT, 2)
        plate(M([(a+104,a+9),(a+128,a+9),(a+118,a+25),(a+97,a+25)]), 36, 40, LAMP2, 1)
        x,y = F(a+31, a+31); bolt(x, y, 8, 38)
    G = lambda x,y: (y, x)    # mirror on the diagonal: bottom-left <-> top-right
    for F in (TL, G):
        M = armour(F)                  # drawn at the top right
        plate(M([(b-150,a-2),(b-72,a-2),(b+2,a+72),(b+2,a+150),(b-33,a+132),(b-33,a+86),(b-86,a+33),(b-132,a+33)]), 20, 38, STEEL, 5)
        plate(M([(b-78,a+10),(b-10,a+78),(b-19,a+87),(b-87,a+19)]), 36, 43, DARK, 2)
        for k in range(5):
            u = 12 + 13*k; plate(M([(b-76+u,a+16+u-2),(b-70+u,a+16+u+4),(b-79+u,a+25+u-2+4),(b-85+u,a+25+u-8+4)]), 42, 46, LAMP if k in (1,2,3) else BLACK, 1)
        x,y = F(b-108,a+15); bolt(x,y,7,38); x,y = F(b-15,a+108); bolt(x,y,7,38)
    shoot('panel')
def field():
    """Play-area frame, 9-slice 160: slim rail with heavy brackets on two corners."""
    start(512, 512); a, b = 6, 506; t = 34
    plate(cut(a,a,b,b, 22,22,22,22), 0, 12, DARK, 3, [cut(a+t,a+t,b-t,b-t, 16,16,16,16)])
    plate(cut(a+3,a+3,b-3,b-3, 21,21,21,21), 8, 20, STEEL, 3, [cut(a+15,a+15,b-15,b-15, 18,18,18,18)])
    plate(cut(a+19,a+19,b-19,b-19, 18,18,18,18), 9, 13, LAMP2, .6, [cut(a+22,a+22,b-22,b-22, 17,17,17,17)])
    for i in range(4):
        c = 160 + 48*i + 24
        for q in (rect(c-15,a+6,c+15,a+12), rect(c-15,b-12,c+15,b-6), rect(a+6,c-15,a+12,c+15), rect(b-12,c-15,b-6,c+15)): plate(q, 18.5, 22, DARK, 1)
        for q in (rect(c-2,a+24,c+2,a+31), rect(c-2,b-31,c+2,b-24), rect(a+24,c-2,a+31,c+2), rect(b-31,c-2,b-24,c+2)): plate(q, 11, 15, LIGHT, .8)
    for F, big in ((lambda x,y:(x,y),1), (lambda x,y:(512-x,512-y),1), (lambda x,y:(512-x,y),0), (lambda x,y:(x,512-y),0)):
        M = lambda pts: [F(x,y) for x,y in pts]
        if big:
            plate(M([(a-2,a+24),(a+24,a-2),(a+138,a-2),(a+116,a+26),(a+56,a+26),(a+26,a+56),(a+26,a+116),(a-2,a+138)]), 17, 34, STEEL, 4)
            plate(M([(a+36,a+58),(a+58,a+36),(a+92,a+36),(a+76,a+46),(a+62,a+46),(a+46,a+62),(a+46,a+76),(a+36,a+92)]), 6, 16, LIGHT, 2)
            plate(M([(a+8,a+29),(a+29,a+8),(a+108,a+8),(a+103,a+14),(a+32,a+14),(a+14,a+32),(a+14,a+103),(a+8,a+108)]), 33, 37, LAMP, 1)
            x,y = F(a+24,a+24); bolt(x,y,6,34)
        else:
            plate(M([(a-1,a+24),(a+24,a-1),(a+70,a-1),(a+58,a+20),(a+38,a+20),(a+20,a+38),(a+20,a+58),(a-1,a+70)]), 17, 29, STEEL, 3)
            x,y = F(a+18,a+18); bolt(x,y,5,29)
    shoot('field')
def button():
    """End turn key, 9-slice 96 of 360x300: heavy housing, light ring, key cap up or pressed. cap = the cap lit from inside."""
    for state in ('up', 'down'):
        start(360, 300); a = 5; X, Y = 360-a, 300-a
        plate(cut(a,a,X,Y, 14,58,14,58), 0, 26, STEEL, 6, [cut(a+22,a+22,X-22,Y-22, 10,48,10,48)])
        plate(cut(a+20,a+20,X-20,Y-20, 10,49,10,49), 0, 8, DARK, 1); plate(cut(a+24,a+24,X-24,Y-24, 9,46,9,46), 0, 11, LAMP, 1)
        for F in (lambda x,y:(x,y), lambda x,y:(360-x,300-y)):
            M = lambda pts: [F(x,y) for x,y in pts]
            plate(M([(a+4,a+14),(a+14,a+4),(a+78,a+4),(a+70,a+17),(a+20,a+17),(a+17,a+20),(a+17,a+70),(a+4,a+78)]), 25, 31, LIGHT, 2)
            plate(M([(X-60,a+10),(X-10,a+60),(X-16,a+66),(X-66,a+16)]), 25, 31, DARK, 2)
            for u in (10, 21, 32): plate(M([(X-60+u,a+14+u-3),(X-56+u,a+14+u+1),(X-60+u,a+18+u+2),(X-64+u,a+18+u-2)]), 30, 34, COPPER, 1)
        d = 0 if state == 'up' else -19
        i = 30 if state == 'up' else 29
        plate(cut(a+i,a+i,X-i,Y-i, 8,44,8,44), 4, 40+d, STEEL if state == 'up' else DARK, 7, seg=4)
        plate(cut(a+i+11,a+i+11,X-i-11,Y-i-11, 6,39,6,39), 30+d, 41.5+d, CAPL if state == 'up' else BLACK, 2, seg=3)
        if state == 'up':
            keep = CAPL['emit']
            CAPL['emit'] = 0; shoot('endup', ('base','glow'))
            CAPL['emit'] = keep; LAMP['emit'] = 0; shoot('endcap', ('glow',)); LAMP['emit'] = 5
        else: shoot('enddown', ('base',))
def well():
    """Recessed tray (Legends, stats, hand), 9-slice 64 of 256."""
    start(256, 256); a, b = 4, 252
    plate(cut(a,a,b,b, 6,26,6,26), 0, 16, STEEL, 4, [cut(a+15,a+15,b-15,b-15, 5,20,5,20)])
    plate(cut(a+13,a+13,b-13,b-13, 5,21,5,21), 0, 1.5, BLACK, .4)
    plate(cut(a+15,a+15,b-15,b-15, 5,20,5,20), 1, 4, LAMP2, .5, [cut(a+17,a+17,b-17,b-17, 5,19,5,19)])
    shoot('well')
def band():
    """Middle status bar, 3-slice 200 of 800x120."""
    start(800, 120); 
    plate([(4,30),(30,6),(770,6),(796,30),(796,90),(770,114),(30,114),(4,90)], 0, 18, STEEL, 5, [[(96,24),(704,24),(728,48),(728,72),(704,96),(96,96),(72,72),(72,48)]])
    plate([(95,23),(705,23),(729,47),(729,73),(705,97),(95,97),(71,73),(71,47)], 0, 3, GLASS, .5)
    for y0, y1 in ((25,28),(92,95)): plate(rect(98,y0,702,y1), 2, 6, LAMP2, .8)
    for i in range(20):
        c = 200+20*i+10; plate(rect(c-6,10,c+6,18), 17, 21, DARK, 1.2); plate(rect(c-1.2,102,c+1.2,110), 17, 20, LIGHT, .8)
    for F in (lambda x,y:(x,y), lambda x,y:(800-x,y)):
        M = lambda p: [F(x,y) for x,y in p]
        plate(M([(-1,26),(26,1),(150,1),(130,20),(92,20),(66,46),(66,74),(92,100),(130,100),(150,119),(26,119),(-1,94)]), 15, 32, STEEL, 5)
        plate(M([(12,34),(34,13),(58,13),(28,42),(28,78),(58,107),(34,107),(12,86)]), 31, 37, LIGHT, 2)
        for k in range(3): plate(M([(38+k*8,44),(43+k*8,44),(43+k*8,76),(38+k*8,76)]), 31, 35, LAMP, 1)
        x,y = F(84,10.5); bolt(x,y,4.5,32); x,y = F(84,109.5); bolt(x,y,4.5,32)
    shoot('band')
def pad():
    """Holo projector under the Units, 1500x560, transparent around it."""
    start(1500, 560, .2); x, y = 750, 280
    ring(x,y,236,268, 0,16, STEEL,4,128); ring(x,y,205,232, 0,8, DARK,2,128); ring(x,y,150,200, 0,12, STEEL,3,128); plate(circ(x,y,152,96), 0,4, GLASS,.5)
    ring(x,y,233,236, 0,9, LAMP,.8,128); ring(x,y,143,147, 0,8, LAMP,.8,96); ring(x,y,96,120, 2,9, DARK,2,96); ring(x,y,52,58, 2,8, LAMP2,.8,64); ring(x,y,28,50, 2,14, STEEL,3,48); plate(circ(x,y,24,48), 0,9, LAMP2,2)
    for i in range(72):
        A = i*5
        arc(x,y,240,250 if i%6 else 262, A-.5, A+.5, 15, 18, LIGHT if i%6 else LAMP2, .6)
    for i in range(24): arc(x,y,208,229, i*15+1.5, i*15+11, 7, 13, DARK if i%4 else COPPER, 1.5)
    for i in range(6):
        A = i*60+30; arc(x,y,155,272, A-9, A+9, 10, 24, STEEL, 3); arc(x,y,164,192, A-5, A+5, 23, 27, LAMP2 if i%2 else DARK, 1)
        r = math.radians(A); bolt(x+252*math.cos(r), y+252*math.sin(r), 8, 24)
        arc(x,y,60,92, A-22, A+22, 2, 7, DARK, 1.5)
    for F in (lambda u,v:(u,v), lambda u,v:(1500-u,v)):
        M = lambda p: [F(u,v) for u,v in p]
        plate(M([(14,226),(60,180),(420,180),(478,212),(470,280),(478,348),(420,380),(60,380),(14,334)]), 0, 10, DARK, 3)
        plate(M([(26,232),(66,192),(240,192),(260,212),(260,348),(240,368),(66,368),(26,328)]), 9, 18, STEEL, 3)
        plate(M([(276,206),(414,192),(462,218),(455,262),(276,262)]), 9, 17, STEEL, 3); plate(M([(276,298),(455,298),(462,342),(414,368),(276,354)]), 9, 17, STEEL, 3)
        plate(M([(270,274),(456,274),(456,286),(270,286)]), 9, 13, LAMP, 1)
        plate(M([(84,216),(222,216),(236,230),(236,330),(222,344),(84,344),(70,330),(70,230)]), 17, 18.6, BLACK, .5)
        for k in range(7): plate(M([(88+20*k,228),(98+20*k,228),(98+20*k,332),(88+20*k,332)]), 18, 25, DARK, 2)
        plate(M([(36,250),(46,240),(46,320),(36,310)]), 17, 21, LAMP2, 1)
        for u,v in ((60,206),(60,354),(250,206),(250,354)): q = F(u,v); bolt(*q, 6, 18)
        for k in range(6): plate(M([(300+22*k,214),(310+22*k,212),(310+22*k,250),(300+22*k,250)]), 16, 20, COPPER if k in (1,4) else DARK, 1.2)
        for v in (312, 326, 340): plate(M([(300,v),(420,v),(420,v+5),(300,v+5)]), 16, 19, BLACK, 1)
        cable([(*F(462,232),14),(*F(486,222),26),(*F(505,232),24),(*F(524,236),12)], 5, 0, COPPER); cable([(*F(462,330),14),(*F(486,340),26),(*F(505,330),24),(*F(524,326),12)], 5, 0, BLACK)
    shoot('pad')
def table(w, h, name, seed):
    """The table itself: plated deck with trenches, cables and small lamps."""
    start(w, h, .16); R = random.Random(seed); g = 6
    plate(rect(-20,-20,w+20,h+20), -30, -24, BLACK, .5)
    def tile(x0,y0,x1,y1):
        a, b = x1-x0, y1-y0; k = R.random(); z = R.choice((0,0,3,6,9)); c = min(a,b)*.13
        m = R.choice((DARK,DARK,DARK,STEEL)); q = cut(x0+g/2,y0+g/2,x1-g/2,y1-g/2, *[R.choice((0,0,c)) for _ in range(4)])
        if k < .13 and min(a,b) > 50:                                   # open trench with cables
            plate(q, -14, z, m, 2.5, [cut(x0+16,y0+16,x1-16,y1-16, 8,8,8,8)])
            n = int((min(a,b)-36)/13)
            for i in range(n):
                o = 24+13*i; mm = R.choice((BLACK,BLACK,COPPER,DARK)); j = R.uniform(-5,5)
                if a > b: cable([(x0+4,y0+o),(x0+a*.35,y0+o+j),(x0+a*.7,y0+o-j),(x1-4,y0+o)], 5, -12, mm)
                else: cable([(x0+o,y0+4),(x0+o+j,y0+b*.35),(x0+o-j,y0+b*.7),(x0+o,y1-4)], 5, -12, mm)
            return
        plate(q, -14, z, m, 2.5)
        if min(a,b) < 40: return
        if k < .30:                                                     # vent
            n = int((max(a,b)-44)/13)
            for i in range(n):
                o = 24+13*i
                plate(rect(x0+o,y0+20,x0+o+6,y1-20) if a > b else rect(x0+20,y0+o,x1-20,y0+o+6), z-.5, z+5, BLACK if i%2 else DARK, 1.5)
        elif k < .44: plate(cut(x0+16,y0+16,x1-16,y1-16,c,0,c,0), z-1, z+6, STEEL, 2); 
        elif k < .56:                                                   # lamp line
            if a > b: plate(rect(x0+22,(y0+y1)/2-2,x1-22,(y0+y1)/2+2), z-.5, z+2, LAMP2, .8)
            else: plate(rect((x0+x1)/2-2,y0+22,(x0+x1)/2+2,y1-22), z-.5, z+2, LAMP2, .8)
        elif k < .66 and min(a,b) > 70:
            u, v = (x0+x1)/2, (y0+y1)/2; r = min(a,b)*.3; ring(u,v,r*.72,r, z-1,z+7, STEEL,2,48); ring(u,v,r*.5,r*.56, z-1,z+3, LAMP2,.5,40); plate(circ(u,v,r*.4,6), z-1,z+6, DARK,2)
        if R.random() < .6:
            for u,v in ((x0+14,y0+14),(x1-14,y0+14),(x0+14,y1-14),(x1-14,y1-14)): bolt(u,v,3.6,z)
    def split(x0,y0,x1,y1,d):
        a, b = x1-x0, y1-y0
        if (a < 230 and b < 230 and R.random() < .35) or max(a,b) < 90 or d > 7: return tile(x0,y0,x1,y1)
        f = R.choice((.33,.5,.5,.67))
        if a > b*R.uniform(.8,1.25): m = x0+a*f; split(x0,y0,m,y1,d+1); split(m,y0,x1,y1,d+1)
        else: m = y0+b*f; split(x0,y0,x1,m,d+1); split(x0,m,x1,y1,d+1)
    split(-10,-10,w+10,h+10,0); shoot(name, scale=160 if FINAL else 100)
def dice():
    """Six real dice, one face toward you (the app writes the number on it). 220 px each."""
    ph = (1+5**.5)/2; body = mat('die', (.016,.018,.023), .1, .12, coat=1); edge = mat('dieedge', (.09,.095,.11), .5, .25, emit=2.0)
    if 'emit' not in body:
        n = body.node_tree.nodes; L = body.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); body['emit'] = .62
        tc = n.new('ShaderNodeTexCoord'); no = n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.5; no.inputs['Detail'].default_value = 5; no.inputs['Distortion'].default_value = 2.2; L.new(tc.outputs['Object'], no.inputs['Vector'])
        mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .36; mr.inputs[2].default_value = .7; mr.inputs[3].default_value = .04; mr.inputs[4].default_value = .6; L.new(no.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0
    def verts(d):
        if d == 4: return [(1,1,1),(1,-1,-1),(-1,1,-1),(-1,-1,1)]
        if d == 6: return [(x,y,z) for x in (-1,1) for y in (-1,1) for z in (-1,1)]
        if d == 8: return [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]
        if d == 12: return [(x,y,z) for x in (-1,1) for y in (-1,1) for z in (-1,1)] + [q for s in (-1,1) for t in (-1,1) for q in ((0,s/ph,t*ph),(s/ph,t*ph,0),(s*ph,0,t/ph))]
        if d == 20: return [q for s in (-1,1) for t in (-1,1) for q in ((0,s,t*ph),(s,t*ph,0),(s*ph,0,t))]
        z = .105; return [(math.cos(math.radians(36*i)), math.sin(math.radians(36*i)), z*(1 if i%2 else -1)) for i in range(10)] + [(0,0,1.0),(0,0,-1.0)]
    R0 = {4:1.12, 6:.93, 8:1.02, 10:1.04, 12:.98, 20:1.0}
    for d in (4,6,8,10,12,20):
        start(220, 220, .5)
        bm = bmesh.new(); vs = [bm.verts.new(Vector(v)) for v in verts(d)]
        bmesh.ops.convex_hull(bm, input=vs); bmesh.ops.dissolve_limit(bm, angle_limit=.06, verts=bm.verts, edges=bm.edges)
        bm.normal_update(); k = max(v.co.length for v in bm.verts)
        for v in bm.verts: v.co *= R0[d]/k
        f = max(bm.faces, key=lambda f: (round(f.normal.z,2), round(f.normal.y,2)))
        q = f.normal.rotation_difference(Vector((0,0,1)))
        for v in bm.verts: v.co = q @ v.co
        c = f.calc_center_median(); far = max(f.verts, key=lambda v: (v.co.xy-c.xy).length)      # point the top face up
        ang = math.atan2(far.co.y-c.y, far.co.x-c.x); want = math.pi/2 if d != 6 else math.pi/4
        import mathutils
        rz = mathutils.Matrix.Rotation(want-ang, 3, 'Z'); tl = mathutils.Matrix.Rotation(math.radians(13 if d != 4 else 0), 3, 'X') @ mathutils.Matrix.Rotation(math.radians(9 if d in (6,12) else 0), 3, 'Y')
        for v in bm.verts: v.co = tl @ (rz @ v.co)
        me = bpy.data.meshes.new('die'); bm.to_mesh(me)
        wire = [(tuple(e.verts[0].co), tuple(e.verts[1].co)) for e in bm.edges]; bm.free()
        o = add(bpy.data.objects.new('die', me)); me.materials.append(body)
        b = o.modifiers.new('b','BEVEL'); b.width = .035; b.segments = 3; b.limit_method = 'NONE'
        for p, r in wire:                                                 # lit edges
            cu = bpy.data.curves.new('e','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.013; cu.bevel_resolution=3; sp = cu.splines.new('POLY'); sp.points.add(1)
            sp.points[0].co=(*[x*.985 for x in p],1); sp.points[1].co=(*[x*.985 for x in r],1); cu.use_fill_caps=True; cu.materials.append(edge); add(bpy.data.objects.new('e',cu))
        shoot(f'd{d}')
PIECES = dict(panel=panel, field=field, button=button, well=well, band=band, pad=pad, dice=dice,
              tableL=lambda: table(1600, 900, 'tableL', 11), tableP=lambda: table(900, 1600, 'tableP', 5))
want = [a for a in sys.argv[1:] if a in PIECES] or list(PIECES)
import time
for k in want: t = time.time(); PIECES[k](); print(k, round(time.time()-t), 's', flush=True)
if not bpy.app.background: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'Deckscan board art.blend'))
