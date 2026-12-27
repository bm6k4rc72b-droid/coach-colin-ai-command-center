# The opening film of Stitchfall, path traced with Blender Cycles from the game's own models: blender -b --factory-startup --python film.py -- titans_dir outdir start end [samples] [step]
import bpy, sys, json, gzip, math, numpy as np
from mathutils import Vector, Matrix, Euler
root, out, F0, F1 = sys.argv[sys.argv.index('--') + 1:][:4]; X = sys.argv[sys.argv.index('--') + 5:]; SPP = int(X[0]) if X else 32; STEP = int(X[1]) if len(X) > 1 else 1; R = np.random.default_rng(17); FPS = 24; S1, S2, S3 = 0, 96, 180; END = 288
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = False; cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 2; cy.volume_bounces = 0; cy.sample_clamp_indirect = 1.2; cy.sample_clamp_direct = 5; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03
sc.render.resolution_x, sc.render.resolution_y = 640, 270; sc.render.fps = FPS; sc.render.use_persistent_data = True; sc.view_settings.view_transform = 'Filmic'; sc.view_settings.look = 'Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'
def packs(f):
    r = gzip.open(f).read(); hl = int.from_bytes(r[:4], 'little'); H = json.loads(r[4:4 + hl]); b = r[4 + hl:]; al = lambda n: n + (-n & 3); D = {}
    for k, e in H.items():
        o, n = e['o'], e['n']
        def step(t, m): nonlocal o; a = np.frombuffer(b, t, n * m, o).reshape(n, m); o += al(a.nbytes); return a
        P = step('<u2', 3) / 65535 * (np.array(e['hi']) - e['lo']) + e['lo']; N = step('i1', 3); C = step('u1', 3) / 255; M = step('u1', 4) / 255; rig = None
        if e.get('rig'): I = step('u1', 2); W = step('u1', 1) / 255; rig = (e['rig'], I, W)
        D[k] = dict(P=P, C=C, M=M, T=np.frombuffer(b, '<u4' if e.get('wide') else '<u2', e['t'] * 3, o).reshape(-1, 3).astype(int), rig=rig)
    return D
D = {}
for f in ('kit', 'kitm', 'statue', 'colin'): D.update(packs(f'{root}/assets/stitch-{f}.bin'))
def mat():   # one material: colour, roughness, metal and light all come from the vertices
    m = bpy.data.materials.new('kit'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'c'; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'm'; s = t.nodes.new('ShaderNodeSeparateColor'); L = t.links; L.new(a.outputs['Color'], s.inputs[0]); L.new(c.outputs['Color'], b.inputs['Base Color']); L.new(s.outputs[0], b.inputs['Roughness']); L.new(s.outputs[1], b.inputs['Metallic']); L.new(c.outputs['Color'], b.inputs['Emission Color']); x = t.nodes.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = 5; L.new(s.outputs[2], x.inputs[0]); L.new(x.outputs[0], b.inputs['Emission Strength'])
    nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5; nz.inputs['Detail'].default_value = 6; bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .22; bp.inputs['Distance'].default_value = .05; L.new(nz.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); m.cycles.emission_sampling = 'NONE'; return m
KIT = mat(); Y = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); MESH = {}
def mesh(k, P=None):
    d = D[k]; m = bpy.data.meshes.new(k); m.from_pydata(Y(d['P'] if P is None else P).tolist(), [], d['T'].tolist()); g = d['M'][:, GLOW]; q = np.ones((len(d['C']), 4), 'f4'); q[:, :3] = d['C']; a = m.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', q.ravel()); q = np.stack([d['M'][:, 0], d['M'][:, 1], g, g * 0 + 1], 1).astype('f4'); a = m.color_attributes.new('m', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', q.ravel()); m.materials.append(KIT); return m
GLOW = 3
def put(k, x, y, z, ry=0, s=1, name=None):   # game axes in, Blender axes out
    if k not in MESH: MESH[k] = mesh(k)
    o = bpy.data.objects.new(name or k, MESH[k]); o.location = (x, -z, y); o.rotation_euler = (0, 0, ry); o.scale = (s, s, s); sc.collection.objects.link(o); return o
def emis(name, c, k): m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = k; o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], o.inputs[0]); m.cycles.emission_sampling = 'NONE'; return m, e
def curve(pts, r, m): c = bpy.data.curves.new('l', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 2; s = c.splines.new('POLY'); s.points.add(len(pts) - 1); [setattr(s.points[i], 'co', (p[0], -p[2], p[1], 1)) for i, p in enumerate(pts)]; o = bpy.data.objects.new('l', c); c.materials.append(m); sc.collection.objects.link(o); return o
def show(o, a, b): o.hide_render = True; o.keyframe_insert('hide_render', frame=0); o.hide_render = False; o.keyframe_insert('hide_render', frame=a); o.hide_render = True; o.keyframe_insert('hide_render', frame=b)
def ground(fn, x0, x1, z0, z1, st, col, rough):
    xs, zs = np.arange(x0, x1, st), np.arange(z0, z1, st); P = [(x, fn(x, z), z) for z in zs for x in xs]; n = len(xs); F = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(zs) - 1) for i in range(n - 1)]; m = bpy.data.meshes.new('g'); m.from_pydata(Y(np.array(P)).tolist(), [], F); ma = bpy.data.materials.new('g'); ma.use_nodes = True; t = ma.node_tree; b = t.nodes['Principled BSDF']; v = t.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = .9; tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], v.inputs['Vector']); rp = t.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (*[c * 1.25 for c in col], 1); rp.color_ramp.elements[1].color = (*[c * .35 for c in col], 1); rp.color_ramp.elements[1].position = .75; t.links.new(v.outputs[0], rp.inputs[0]); t.links.new(rp.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .12; bp.invert = True; t.links.new(v.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal']); m.materials.append(ma); o = bpy.data.objects.new('g', m); sc.collection.objects.link(o); return o
# two pieces of the world with a tear between them: gothic at the left, neon at the right
edge = lambda z: 5 * math.sin(z * .06) + 3 * math.sin(z * .17 + 1) + 1.4 * math.sin(z * .5)
def cliff(s, x, z): d = s * (x - edge(z)) - 9; return -abs(min(0, d)) * 7 + (0 if d > 0 else 0)
ground(lambda x, z: max(-60, cliff(-1, x, z)) + 26 * math.exp(-(((x + 88) / 34) ** 2 + ((z + 150) / 34) ** 2) ** 2), -260, 12, -330, 90, 2.0, (.20, .165, .12), .85); ground(lambda x, z: max(-60, cliff(1, x, z)), -12, 260, -330, 90, 2.0, (.028, .028, .045), .22)
for z in range(-250, 70, 17):
    for i, x in enumerate(range(-18, -170, -15)):
        x += edge(z) * .6; z_ = z + (i % 3) * 3
        if math.hypot(x + 88, z_ + 150) < 52 or R.random() < .16: continue
        f, ry = int(R.integers(1, 4)), (0 if R.random() < .5 else math.pi / 2); T = ry + math.pi / 2 * int(R.integers(0, 2)); wd = 1 if R.random() < .5 else 2; wl = 'g_wall' if R.random() < .6 else 'g_wall2'
        for q in range(wd):
            ox = (q - (wd - 1) / 2) * 4; X_, Z_ = x + math.cos(ry) * ox, z_ - math.sin(ry) * ox; put('g_base', X_, 0, Z_, ry); [put(wl, X_, 3.66 + 3.4 * j, Z_, ry) for j in range(f)]; put('g_roof' if R.random() < .5 else 'g_roof2', X_, 3.66 + 3.4 * f, Z_, ry)
for z in range(-270, 70, 21):
    for i, x in enumerate(range(22, 190, 21)):
        if R.random() < .10: continue
        x += edge(z) * .6; f = int(R.integers(3, 8 + i)); ry = int(R.integers(0, 4)) * math.pi / 2; put('n_shop', x, 0, z, ry); [put('n_floor' if R.random() < .6 else 'n_floor2', x, 5 + 7 * j, z, ry + int(R.integers(0, 4)) * math.pi / 2, 1.18) for j in range(f)]; put('n_top', x, 5 + 7 * f, z, ry); [put('n_sign' if R.random() < .5 else 'n_sign2', x - 5.6, 9, z + 4, -math.pi / 2) for _ in range(R.random() < .5)]
# the castle on its hill, and the Seamstress
CX, CZ, CY = -88, -150, 25; [put('g_tower', CX + dx, CY + 7.05 * j * s, CZ + dz, 0, s) for dx, dz, n, s in ((0, 0, 7, 1.3), (-16, 8, 4, 1), (16, 8, 4, 1), (-14, -14, 5, 1), (14, -14, 5, 1)) for j in range(n)]; [put('g_spire', CX + dx, CY + 7.05 * n * s + (4.8 * s), CZ + dz, 0, s) for dx, dz, n, s in ((0, 0, 7, 1.3), (-16, 8, 4, 1), (16, 8, 4, 1), (-14, -14, 5, 1), (14, -14, 5, 1))]; [put('g_crown', CX + dx, CY + 7.05 * n * s, CZ + dz, 0, s) for dx, dz, n, s in ((0, 0, 7, 1.3), (-16, 8, 4, 1), (16, 8, 4, 1), (-14, -14, 5, 1), (14, -14, 5, 1))]; [put('g_batt', CX + 8.1 * i, CY - 1, CZ + 18) for i in (-3, -2, -1, 1, 2, 3)]; put('g_gate', CX, CY - 1, CZ + 18); put('c_colossus', -150, 0, -205, .5)
# rubble hanging over the tear
for i in range(46): z = R.uniform(-260, 50); o = put('p_shard' if i % 2 else 'p_shard2', edge(z) + R.uniform(-8, 8), R.uniform(-9, 22), z, R.uniform(0, 6), R.uniform(.5, 2.0)); o.rotation_euler = R.uniform(0, 6, 3); o.keyframe_insert('rotation_euler', frame=0); o.rotation_euler = np.array(o.rotation_euler) + R.uniform(-.8, .8, 3); o.keyframe_insert('rotation_euler', frame=END)
# the needle and its thread
THR, _ = emis('thread', (.42, .09, 1), 3.2); NED = bpy.data.materials.new('needle'); NED.use_nodes = True; q = NED.node_tree.nodes['Principled BSDF']; q.inputs['Metallic'].default_value = 1; q.inputs['Roughness'].default_value = .16; q.inputs['Base Color'].default_value = (.8, .82, .88, 1)
NP = lambda t: Vector((edge(-20 - t * 34) + 15 * math.sin(t * math.pi * 1.0 + .5), 8 + 13 * math.cos(t * math.pi * 1.0 + .5), 10 - t * 34)); W = [(0, .02), (3, .45), (8, .72), (13, .80), (16, .95), (18, .9), (19.4, .3)]; bm = bpy.data.meshes.new('n'); n = 24; V = [(math.cos(a) * r * (1 if y < 14 else 1.5), -y, math.sin(a) * r * (1 if y < 14 else .6)) for y, r in W for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]; bm.from_pydata(V, [], [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(W) - 1) for j in range(n)]); bm.materials.append(NED); [setattr(f, 'use_smooth', True) for f in bm.polygons]; needle = bpy.data.objects.new('needle', bm); sc.collection.objects.link(needle)
for f in range(0, S2 + 1, 4): t = f / FPS * .42 - .1; p, d = NP(t), (NP(t + .02) - NP(t - .02)).normalized(); needle.location = (p.x, -p.z, p.y); needle.rotation_euler = Vector((d.x, -d.z, d.y)).to_track_quat('Y', 'Z').to_euler('XYZ'); needle.keyframe_insert('location', frame=f); needle.keyframe_insert('rotation_euler', frame=f)
pts = [NP(-.1 - .56 + i * .02) for i in range(0, 160)]; c = curve(pts, .20, THR); c.data.bevel_factor_mapping_end = 'SPLINE'
for f in range(0, S2 + 1, 4): t = f / FPS * .42 - .1; c.data.bevel_factor_end = (t - .035 + .66) / 3.2 ; c.data.keyframe_insert('bevel_factor_end', frame=f)
c.data.bevel_factor_end = 1; c.data.keyframe_insert('bevel_factor_end', frame=S2 + 2)
for z in range(18, 62, 15): curve([(edge(z) + 15 * math.cos(a), 1 + 9 * math.sin(a), z + 2 * a) for a in np.linspace(0, math.pi, 24)], .20, THR)
for z in range(-250, -40, 22): curve([(edge(z) + 14 * math.cos(a), 1 + 7 * math.sin(a), z + 2 * a) for a in np.linspace(0, math.pi, 20)], .24, THR)
# lightning inside the tear
BOLT, be = emis('bolt', (.62, .42, 1), 16)
for f in range(0, END, 5):
    if R.random() < .45: continue
    z0 = R.uniform(-240, 10) if f < S3 else R.uniform(-150, 0); p = np.array([edge(z0), -30, z0]); P = [p.copy()]
    for i in range(16): p = p + [R.normal() * 2.6, R.uniform(2, 9), R.normal() * 3]; P.append(p.copy())
    o = curve(P, .16, BOLT); show(o, f, f + 2)
# Super Colin, posed bone by bone
def pose(k, A, extra=None):
    d = D[k]; rg, I, W = d['rig']; N = list(rg); P = d['P']; M = {}
    for n in N:
        x, y, z, pa = rg[n]; j = np.array([x, y, z]); e = Euler(A.get(n, (0, 0, 0)), 'XYZ').to_matrix(); L = np.eye(4); L[:3, :3] = np.array(e); L[:3, 3] = j - np.array(e) @ j; M[n] = L if not pa else M[pa] @ L
    B = np.stack([M[n] for n in N]); H = np.concatenate([P, np.ones((len(P), 1))], 1); a, b = B[I[:, 0]], B[I[:, 1]]; r = np.einsum('nij,nj->ni', a, H) * W + np.einsum('nij,nj->ni', b, H) * (1 - W); return r[:, :3], M
FALLP = dict(spine=(-.25, 0, 0), chest=(-.2, 0, 0), head=(-.25, 0, 0), uaL=(.2, 0, .95), faL=(-.6, 0, 0), uaR=(.1, 0, -1.05), faR=(-.5, 0, 0), thL=(-.5, 0, .22), shL=(.95, 0, 0), thR=(.25, 0, -.2), shR=(.7, 0, 0)); LANDP = dict(hips=(.30, 0, 0), spine=(.35, 0, 0), chest=(.15, .2, 0), head=(-.55, -.1, 0), uaL=(-.55, 0, -.1), faL=(-.35, 0, 0), uaR=(.9, 0, -.5), faR=(-.3, 0, 0), thL=(-1.65, 0, .15), shL=(1.75, 0, 0), ftL=(-.35, 0, 0), thR=(-.35, 0, -.22), shR=(1.95, 0, 0), ftR=(.4, 0, 0))
def colin(A, nm, mid=0): P, M = pose('s_colin', A); o = bpy.data.objects.new(nm, mesh('s_colin', P - np.array([0, mid, 0]))); sc.collection.objects.link(o); [setattr(f, 'use_smooth', True) for f in o.data.polygons]; return o, P[:, 1].min()
TX, TZ, TY = -30, -20, 36; [put('g_tower', TX, TY - 7.05 * j, TZ, 0, 1.0) for j in range(1, 6)]; put('g_crown', TX, TY, TZ, 0, 1.0) if 0 else None
fo, _ = colin(FALLP, 'fall', 1.1); lo, my = colin(LANDP, 'land'); HIT = S3 + 62
for f in range(S3, HIT + 1, 2): u = (f - S3) / (HIT - S3); fo.location = (TX + 3 * (1 - u), -TZ + 5 * (1 - u), TY + 1.0 + 74 * (1 - u) ** 1.25); fo.rotation_euler = (2.6 * (1 - u) ** 1.2 - .1, .8 * (1 - u), 2.5 * (1 - u)); fo.keyframe_insert('location', frame=f); fo.keyframe_insert('rotation_euler', frame=f)
show(fo, S3, HIT); lo.location = (TX, -TZ, TY - my); show(lo, HIT, END + 5)
RNG, re_ = emis('ring', (.45, .7, 1), 5); bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.02, location=(TX, -TZ, TY + .1)); ro = bpy.context.object; ro.data.materials.append(RNG); show(ro, HIT, HIT + 14); ro.scale = (.4,) * 3; ro.keyframe_insert('scale', frame=HIT); ro.scale = (9, 9, 1); ro.keyframe_insert('scale', frame=HIT + 14)
for i in range(34): a = R.uniform(0, 6.28); o = put('p_shard', TX, TY, TZ, 0, R.uniform(.03, .13)); show(o, HIT, END + 5); r, h = R.uniform(1.5, 5), R.uniform(.5, 2.6); [(setattr(o, 'location', (TX + math.sin(a) * r * u, -TZ + math.cos(a) * r * u, TY + .1 + h * 4 * u * (1 - u) * (u < 1))), setattr(o, 'rotation_euler', (u * 5, u * 7, a)), o.keyframe_insert('location', frame=HIT + int(u * 40)), o.keyframe_insert('rotation_euler', frame=HIT + int(u * 40))) for u in (0, .2, .4, .6, .8, 1)]
jl = bpy.data.lights.new('j', 'POINT'); jl.color = (.5, .7, 1); jl.shadow_soft_size = .4; jo = bpy.data.objects.new('j', jl); jo.location = (TX + 1.0, -TZ - 1.6, TY + 1.2); sc.collection.objects.link(jo); [(setattr(jl, 'energy', e * .05), jl.keyframe_insert('energy', frame=f)) for f, e in ((0, 0), (HIT - 1, 0), (HIT, 9000), (HIT + 9, 700), (END, 260))]
# light: a low sun on the old town, violet from the tear, air between
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']; tc = t.nodes.new('ShaderNodeTexCoord'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'], sp.inputs[0]); rp = t.nodes.new('ShaderNodeValToRGB'); mr = t.nodes.new('ShaderNodeMath'); mr.operation = 'MULTIPLY_ADD'; mr.inputs[1].default_value = .5; mr.inputs[2].default_value = .5; t.links.new(sp.outputs['X'], mr.inputs[0]); t.links.new(mr.outputs[0], rp.inputs[0]); E_ = rp.color_ramp.elements; E_[0].color = (.95, .50, .25, 1); E_[1].color = (.05, .03, .16, 1); q = E_.new(.5); q.color = (.30, .16, .34, 1); nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3; nz.inputs['Detail'].default_value = 8; t.links.new(tc.outputs['Generated'], nz.inputs['Vector']); mx = t.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .85; r2 = t.nodes.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = .35; r2.color_ramp.elements[0].color = (.25, .25, .3, 1); r2.color_ramp.elements[1].position = .62; r2.color_ramp.elements[1].color = (1.5, 1.4, 1.4, 1); t.links.new(nz.outputs[0], r2.inputs[0]); t.links.new(rp.outputs[0], mx.inputs[1]); t.links.new(r2.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .55
sl = bpy.data.lights.new('s', 'SUN'); sl.energy = 3.4; sl.color = (1, .66, .40); sl.angle = .02; so = bpy.data.objects.new('s', sl); so.rotation_euler = Vector((1, .35, -.42)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(so)
for z in range(-200, 60, 84): l = bpy.data.lights.new('v', 'AREA'); l.energy = 38000; l.color = (.5, .2, 1); l.size = 9; l.size_y = 50; l.shape = 'RECTANGLE'; o = bpy.data.objects.new('v', l); o.location = (edge(z), -z, -16); o.rotation_euler = (math.pi, 0, 0); sc.collection.objects.link(o)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.dof.use_dof = True; cam.clip_end = 2000
def shot(f, p, look, lens, fs=4, roll=0): co.location = (p[0], -p[2], p[1]); d = Vector((look[0] - p[0], -(look[2] - p[2]), look[1] - p[1])); q = d.to_track_quat('-Z', 'Y').to_euler(); q.rotate_axis('Z', roll); co.rotation_euler = q; cam.lens = lens; cam.dof.focus_distance = d.length; cam.dof.aperture_fstop = fs; [co.keyframe_insert(k, frame=f) for k in ('location', 'rotation_euler')]; cam.keyframe_insert('lens', frame=f); cam.dof.keyframe_insert('focus_distance', frame=f)
for f in range(0, S2, 5): t = f / FPS * .42 - .1; u = f / S2; p = NP(t); shot(f, (edge(50) + 7 - 11 * u, 15 + 11 * u, 52 - 26 * u), (p.x * .55, 7 + p.y * .25, p.z - 8), 26, 1.2, .06 - .1 * u)
shot(S2 - 1, (edge(50) - 4, 26, 26), (0, 8, -34), 26, 1.2, -.04)
shot(S2, (-26, 13, -58), (-92, 40, -158), 30, 2); shot(S3 - 1, (-40, 30, -66), (-112, 74, -170), 34, 2, .05)
for f in range(S3, HIT, 3): u = (f - S3) / (HIT - S3); p = fo.location; y = TY + .6 + 74 * (1 - u) ** 1.25; shot(f, (TX + 4.2 - .6 * u, y + 2.6 * (1 - u) - .3 + .5 * u, TZ + 3.4 + .6 * (1 - u)), (TX + 3 * (1 - u), y + .6, TZ - 5 * (1 - u)), 24, 2.2, .25 * (1 - u))
shot(HIT - 1, (TX + 3.4, TY + .8, TZ + 4.4), (TX, TY + .8, TZ), 26, 2); shot(HIT + 2, (TX + 2.7, TY + .55, TZ + 3.9), (TX, TY + .80, TZ), 30, 2, .05); shot(END, (TX + 1.7, TY + .62, TZ + 3.2), (TX, TY + .92, TZ), 38, 1.8, -.02)
for a in bpy.data.actions:
    for c_ in a.fcurves:
        for k in c_.keyframe_points: k.interpolation = 'CONSTANT' if 'hide' in c_.data_path else 'LINEAR'
for fr in range(int(F0), int(F1), STEP): cy.seed = fr; sc.frame_set(fr); sc.render.filepath = f'{out}/{fr:04d}.png'; bpy.ops.render.render(write_still=True)
