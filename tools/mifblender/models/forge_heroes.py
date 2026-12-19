# Raven's Creed: build two original armoured heroes without image-to-3D, the same way as crimson_raven.py.
#   KIND=warden  The Iron Warden: a hulking gunmetal siege-trooper in heavy powered plate, red studs and lenses, a gold
#                winged-raven crest, a backpack reactor, a grilled helm, chest and belt pouches, a leather tabard, a
#                gold knee guard and a hanging chain. Inspired by heavy sci-fi power armour, with no faction marks.
#   KIND=ronin   The Jade Ronin: a wandering gun-samurai in jade lamellar with bronze trim, a crested helm with a
#                horizontal slit visor and maroon cheek plates, a rangefinder, layered shoulder sode, a leather
#                bandolier, a lamellar skirt over dark cloth and tattered sashes. Inspired by samurai-styled bounty
#                hunter concept art, with its own helm (no T-visor).
# The body is Rocketbox Sports_Male_01 (MIT), decoded: npx gltf-transform copy Sports_Male_01.mid.glb body_dec.glb
# Run: KIND=warden SRC=body_dec.glb EMBLEM=emblem.png OUT=warden_raw.glb blender -b --factory-startup --python forge_heroes.py
# Then rig with char_rig.py; parts named cape* (tabard straps, skirt plates, sashes) hang from the torso.
import bpy, bmesh, os, math, random
import numpy as np
from mathutils import Vector

KIND, SRC, OUT = os.environ['KIND'], os.environ['SRC'], os.environ['OUT']
EMBLEM = os.environ.get('EMBLEM')
RES = int(os.environ.get('RES', 2048))
random.seed(11)

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and (o.name.startswith('Icosphere') or not o.data.uv_layers): bpy.data.objects.remove(o)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
head = [o for o in meshes if o.name.endswith('bones')][0]
body = [o for o in meshes if o.name.endswith('static')][0]
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    for m in list(o.modifiers): o.modifiers.remove(m)
    o.vertex_groups.clear()
    if o.data.shape_keys: o.shape_key_clear()
bpy.data.objects.remove(arm)

def activate(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

for o in meshes:
    activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(o.data); bm.free()
    md = o.modifiers.new('sub', 'SUBSURF'); md.levels = 1; md.render_levels = 1
    bpy.ops.object.modifier_apply(modifier='sub')

# ---------- materials ----------
def nodes_of(mat):
    mat.use_nodes = True; nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return nt, nt.nodes, nt.links

def mixc(nodes, links, fac, a, b, blend='MIX'):
    m = nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = blend
    if isinstance(fac, float): m.inputs['Factor'].default_value = fac
    else: links.new(fac, m.inputs['Factor'])
    for i, v in ((6, a), (7, b)):
        if isinstance(v, tuple): m.inputs[i].default_value = (*v, 1)
        else: links.new(v, m.inputs[i])
    return m.outputs[2]

def mrange(nodes, links, src, a, b, lo=0.0, hi=1.0):
    r = nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = a; r.inputs['From Max'].default_value = b
    r.inputs['To Min'].default_value = lo; r.inputs['To Max'].default_value = hi; links.new(src, r.inputs['Value']); return r.outputs[0]

def paint(name, base, wear, rough, metal, grime=0.55, panel=0.0, scratch=0.5, emblem=None, glow=None):
    """Worn painted plate: grime in the hollows, bare metal on the edges and scratches, optional panel lines,
    an optional emblem (image mask: gold relief) and optional emissive spots (list of (centre, radii, colour))."""
    mat = bpy.data.materials.new(name); nt, nodes, links = nodes_of(mat)
    out = nodes.new('ShaderNodeOutputMaterial'); bs = nodes.new('ShaderNodeBsdfPrincipled'); links.new(bs.outputs[0], out.inputs[0])
    tc = nodes.new('ShaderNodeTexCoord'); geo = nodes.new('ShaderNodeNewGeometry')
    nz = nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; nz.inputs['Detail'].default_value = 8; links.new(tc.outputs['Object'], nz.inputs['Vector'])
    big = nodes.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 2.5; big.inputs['Detail'].default_value = 4; links.new(tc.outputs['Object'], big.inputs['Vector'])
    col = mixc(nodes, links, mrange(nodes, links, big.outputs['Fac'], 0.3, 0.75), tuple(c * 0.8 for c in base), base)
    # grime: dark noise in the hollows (low pointiness)
    hol = mrange(nodes, links, geo.outputs['Pointiness'], 0.47, 0.5, 1.0, 0.0)
    gmask = nodes.new('ShaderNodeMath'); gmask.operation = 'MULTIPLY'; links.new(hol, gmask.inputs[0]); links.new(mrange(nodes, links, nz.outputs['Fac'], 0.35, 0.7), gmask.inputs[1])
    gk = nodes.new('ShaderNodeMath'); gk.operation = 'MULTIPLY'; links.new(gmask.outputs[0], gk.inputs[0]); gk.inputs[1].default_value = grime * 0.6
    col = mixc(nodes, links, gk.outputs[0], col, (0.012, 0.011, 0.01))
    # worn edges and scratches show the metal under the paint
    edge = mrange(nodes, links, geo.outputs['Pointiness'], 0.57, 0.64)
    sc = nodes.new('ShaderNodeTexVoronoi'); sc.feature = 'DISTANCE_TO_EDGE'; sc.inputs['Scale'].default_value = 40; links.new(tc.outputs['Object'], sc.inputs['Vector'])
    scm = mrange(nodes, links, sc.outputs['Distance'], 0.0, 0.012, 1.0, 0.0)
    scn = nodes.new('ShaderNodeMath'); scn.operation = 'MULTIPLY'; links.new(scm, scn.inputs[0]); links.new(mrange(nodes, links, nz.outputs['Fac'], 0.58, 0.64), scn.inputs[1])
    wm = nodes.new('ShaderNodeMath'); wm.operation = 'MULTIPLY_ADD'; links.new(scn.outputs[0], wm.inputs[0]); wm.inputs[1].default_value = scratch; links.new(edge, wm.inputs[2])
    wcl = nodes.new('ShaderNodeClamp'); links.new(wm.outputs[0], wcl.inputs[0])
    col = mixc(nodes, links, wcl.outputs[0], col, wear)
    rgh = nodes.new('ShaderNodeMath'); rgh.operation = 'MULTIPLY_ADD'; links.new(wcl.outputs[0], rgh.inputs[0]); rgh.inputs[1].default_value = -0.25; rgh.inputs[2].default_value = rough
    met = nodes.new('ShaderNodeMath'); met.operation = 'MULTIPLY_ADD'; links.new(wcl.outputs[0], met.inputs[0]); met.inputs[1].default_value = 0.9 - metal; met.inputs[2].default_value = metal
    height = nodes.new('ShaderNodeMath'); height.operation = 'MULTIPLY'; links.new(nz.outputs['Fac'], height.inputs[0]); height.inputs[1].default_value = 0.3
    hsock = height.outputs[0]
    if panel:  # recessed panel lines
        br = nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = panel; br.inputs['Mortar Size'].default_value = 0.012; br.offset = 0.5
        br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (1, 1, 1, 1); br.inputs['Mortar'].default_value = (0, 0, 0, 1)
        links.new(tc.outputs['Object'], br.inputs['Vector'])
        col = mixc(nodes, links, 1.0, col, br.outputs['Color'], 'MULTIPLY')
        ad = nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; links.new(br.outputs['Fac'], ad.inputs[0]); ad.inputs[1].default_value = 0.6; links.new(hsock, ad.inputs[2]); hsock = ad.outputs[0]
    if emblem:  # gold relief from an image mask, planar-projected on the front: (cx, cz, w, h)
        cx, cz, w, h = emblem
        sep = nodes.new('ShaderNodeSeparateXYZ'); links.new(tc.outputs['Object'], sep.inputs[0])
        u = nodes.new('ShaderNodeMath'); u.operation = 'MULTIPLY_ADD'; links.new(sep.outputs[0], u.inputs[0]); u.inputs[1].default_value = 1 / w; u.inputs[2].default_value = 0.5 - cx / w
        v = nodes.new('ShaderNodeMath'); v.operation = 'MULTIPLY_ADD'; links.new(sep.outputs[2], v.inputs[0]); v.inputs[1].default_value = 1 / h; v.inputs[2].default_value = 0.5 - cz / h
        cmb = nodes.new('ShaderNodeCombineXYZ'); links.new(u.outputs[0], cmb.inputs[0]); links.new(v.outputs[0], cmb.inputs[1])
        tex = nodes.new('ShaderNodeTexImage'); tex.image = EMB_IMG; tex.extension = 'CLIP'; links.new(cmb.outputs[0], tex.inputs[0])
        sp = nodes.new('ShaderNodeSeparateColor'); links.new(tex.outputs['Color'], sp.inputs[0])
        front = nodes.new('ShaderNodeMath'); front.operation = 'LESS_THAN'; links.new(sep.outputs[1], front.inputs[0]); front.inputs[1].default_value = 0.0
        em = nodes.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; links.new(sp.outputs[0], em.inputs[0]); links.new(front.outputs[0], em.inputs[1])
        col = mixc(nodes, links, em.outputs[0], col, (0.75, 0.52, 0.12))
        r2 = nodes.new('ShaderNodeMath'); r2.operation = 'MULTIPLY_ADD'; links.new(em.outputs[0], r2.inputs[0]); r2.inputs[1].default_value = -0.3; links.new(rgh.outputs[0], r2.inputs[2]); rgh = r2
        m2 = nodes.new('ShaderNodeMath'); m2.operation = 'MAXIMUM'; links.new(em.outputs[0], m2.inputs[0]); links.new(met.outputs[0], m2.inputs[1]); met = m2
        ad = nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; links.new(em.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = 1.5; links.new(hsock, ad.inputs[2]); hsock = ad.outputs[0]
    links.new(col, bs.inputs['Base Color']); links.new(rgh.outputs[0], bs.inputs['Roughness']); links.new(met.outputs[0], bs.inputs['Metallic'])
    bump = nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35; bump.inputs['Distance'].default_value = 0.003; links.new(hsock, bump.inputs['Height']); links.new(bump.outputs[0], bs.inputs['Normal'])
    if glow:  # emissive ellipsoids in object space: (centre, radii, colour); the brightest wins
        tot = None
        for c, r, ecol in glow:
            sub = nodes.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; links.new(tc.outputs['Object'], sub.inputs[0]); sub.inputs[1].default_value = c
            mp = nodes.new('ShaderNodeVectorMath'); mp.operation = 'MULTIPLY'; links.new(sub.outputs[0], mp.inputs[0]); mp.inputs[1].default_value = tuple(1 / x for x in r)
            ln = nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; links.new(mp.outputs[0], ln.inputs[0])
            e = mrange(nodes, links, ln.outputs['Value'], 0.75, 1.0, 1.0, 0.0)
            if tot is None: tot = e
            else:
                mx = nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; links.new(tot, mx.inputs[0]); links.new(e, mx.inputs[1]); tot = mx.outputs[0]
            ecol_ = ecol
        links.new(tot, bs.inputs['Emission Strength']); bs.inputs['Emission Color'].default_value = (*ecol_, 1)
    return mat

def plain(name, color, rough, metal, bumpscale=0.0, emis=None):
    mat = bpy.data.materials.new(name); nt, nodes, links = nodes_of(mat)
    out = nodes.new('ShaderNodeOutputMaterial'); bs = nodes.new('ShaderNodeBsdfPrincipled'); links.new(bs.outputs[0], out.inputs[0])
    tc = nodes.new('ShaderNodeTexCoord')
    nz = nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 30; nz.inputs['Detail'].default_value = 6; links.new(tc.outputs['Object'], nz.inputs['Vector'])
    links.new(mixc(nodes, links, mrange(nodes, links, nz.outputs['Fac'], 0.3, 0.7), tuple(c * 0.7 for c in color), color), bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
    if bumpscale:  # woven / ribbed cloth
        wv = nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = bumpscale; wv.inputs['Distortion'].default_value = 1.5; links.new(tc.outputs['Object'], wv.inputs['Vector'])
        b = nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.3; links.new(wv.outputs['Fac'], b.inputs['Height']); links.new(b.outputs[0], bs.inputs['Normal'])
    if emis:
        bs.inputs['Emission Color'].default_value = (*emis, 1); bs.inputs['Emission Strength'].default_value = 1.0
    return mat

EMB_IMG = None
if EMBLEM:
    EMB_IMG = bpy.data.images.load(EMBLEM); EMB_IMG.colorspace_settings.name = 'Non-Color'

# ---------- geometry helpers ----------
def shell(src, name, pred, offset, mat, thick=0.006, smooth=0):
    bm = bmesh.new(); bm.from_mesh(src.data); bm.verts.ensure_lookup_table(); bm.normal_update()
    keep = set(f for f in bm.faces if all(pred(v.co) for v in f.verts))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * (offset(v.co) if callable(offset) else offset)
    for _ in range(smooth):
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(mat)
    if thick:
        activate(o); md = o.modifiers.new('sol', 'SOLIDIFY'); md.thickness = thick; md.offset = -1; md.use_rim = True
        bpy.ops.object.modifier_apply(modifier='sol')
        md = o.modifiers.new('bev', 'BEVEL'); md.width = min(0.004, thick * 0.4); md.segments = 2; md.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier='bev')
    return o

def box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.005):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.active_object; o.name = name
    o.scale = size; o.rotation_euler = rot; bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel:
        md = o.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = 2; bpy.ops.object.modifier_apply(modifier='bev')
    o.data.materials.append(mat); return o

def cyl(name, loc, r, depth, mat, rot=(0, 0, 0), verts=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot); o = bpy.context.active_object; o.name = name
    o.data.materials.append(mat); return o

def torus(name, loc, R, r, mat, rot=(0, 0, 0), arc=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=24, minor_segments=8, location=loc, rotation=rot); o = bpy.context.active_object; o.name = name
    if arc is not None:  # keep only part of the ring (a horseshoe): drop vertices whose angle is outside the arc
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(math.atan2(v.co.y, v.co.x) + math.pi / 2) > arc / 2], context='VERTS'); bm.to_mesh(o.data); bm.free()
    o.data.materials.append(mat); return o

def dome(name, c, r, scale, tilt, mat, cut=-0.25, thick=0.014):
    # a rounded shell (big pauldrons): the top of a sphere, scaled, tilted outward, given thickness
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16, radius=r, location=(0, 0, 0)); o = bpy.context.active_object; o.name = name
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < cut * r], context='VERTS'); bm.to_mesh(o.data); bm.free()
    o.scale = scale; o.rotation_euler = (0, tilt, 0); o.location = c; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    md = o.modifiers.new('sol', 'SOLIDIFY'); md.thickness = thick; md.offset = -1; bpy.ops.object.modifier_apply(modifier='sol')
    md = o.modifiers.new('bev', 'BEVEL'); md.width = 0.004; md.segments = 2; md.limit_method = 'ANGLE'; bpy.ops.object.modifier_apply(modifier='bev')
    o.data.materials.append(mat); return o

def fin(name, base, tip, width, thick, mat, segs=5):
    bm = bmesh.new(); b, t = Vector(base), Vector(tip); ax = t - b
    side = ax.cross(Vector((0, 0, 1)) if abs(ax.normalized().z) < 0.9 else Vector((1, 0, 0))).normalized(); up = side.cross(ax).normalized()
    rows = []
    for i in range(segs + 1):
        s = i / segs; w = width * (1 - s) ** 0.6; c = b + ax * s
        rows.append([bm.verts.new(c + side * w / 2), bm.verts.new(c + up * thick / 2), bm.verts.new(c - side * w / 2), bm.verts.new(c - up * thick / 2)])
    for i in range(segs):
        for k in range(4): bm.faces.new([rows[i][k], rows[i][(k + 1) % 4], rows[i + 1][(k + 1) % 4], rows[i + 1][k]])
    bm.faces.new(rows[0][::-1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(mat); return o

def seg_pred(a, b, r, t0=0.0, t1=1.0):  # points within r of the segment a-b (limbs)
    a, b = Vector(a), Vector(b); ax = b - a
    def p(c):
        t = (c - a).dot(ax) / ax.length_squared
        return t0 < t < t1 and (c - (a + ax * t)).length < r
    return p

parts = []
SH = {1: Vector((0.2, 0.01, 1.43)), -1: Vector((-0.2, 0.01, 1.43))}
EL = {s: Vector((s * 0.416, 0.019, 1.23)) for s in (1, -1)}
HD = {s: Vector((s * 0.588, -0.081, 1.046)) for s in (1, -1)}
KN = {s: Vector((s * 0.105, -0.02, 0.5)) for s in (1, -1)}
HIP = {s: Vector((s * 0.1, 0.0, 0.93)) for s in (1, -1)}
AN = {s: Vector((s * 0.11, 0.02, 0.09)) for s in (1, -1)}

def helm(mat, offset, smooth):
    # a full helm off the head (face and all), joined to a gorget off the neck
    parts.append(shell(head, 'helm', lambda c: c.z > 1.545, offset, mat, thick=0.006, smooth=smooth))
    parts.append(shell(body, 'gorget', lambda c: 1.4 < c.z < 1.58 and abs(c.x) < 0.12, offset * 0.6, mat, thick=0.006, smooth=2))
    # the head and the body under the armour are hidden by it; the suit covers whatever shows
    head.data.materials.clear(); head.data.materials.append(M_SUIT); body.data.materials.clear(); body.data.materials.append(M_SUIT)

if KIND == 'warden':
    GUN = (0.13, 0.135, 0.14); STEEL = (0.5, 0.5, 0.48)
    M_PLATE = paint('plate', GUN, STEEL, 0.5, 0.35, panel=6.0, emblem=(0.0, 1.29, 0.24, 0.24))
    M_HELM = paint('helmet', (0.12, 0.125, 0.13), STEEL, 0.45, 0.4, glow=[((0.036, -0.17, 1.69), (0.017, 0.03, 0.009), (1.0, 0.05, 0.03)), ((-0.036, -0.17, 1.69), (0.017, 0.03, 0.009), (1.0, 0.05, 0.03))])
    M_DARK = paint('dark', (0.035, 0.036, 0.04), (0.3, 0.3, 0.3), 0.6, 0.3, panel=14.0)
    M_SUIT = plain('suit', (0.025, 0.025, 0.027), 0.75, 0.05, bumpscale=180)
    M_GOLD = plain('gold', (0.8, 0.55, 0.15), 0.28, 1.0)
    M_RED = plain('red', (0.5, 0.02, 0.02), 0.4, 0.1, emis=(0.25, 0.0, 0.0))
    M_LEATHER = plain('leather', (0.16, 0.07, 0.04), 0.7, 0.0, bumpscale=60)
    M_POUCH = plain('pouch', (0.07, 0.07, 0.065), 0.85, 0.0, bumpscale=240)
    M_SCREEN = plain('screen', (0.02, 0.2, 0.05), 0.3, 0.0, emis=(0.1, 1.0, 0.25))
    helm(M_HELM, 0.032, 14)
    # helm: a hard angular brow, cheek guards and a slatted grille over the mouth
    parts.append(fin('brow', (0.0, -0.16, 1.725), (0.0, -0.185, 1.7), 0.15, 0.02, M_HELM))
    for sx in (1, -1):
        parts.append(box('cheek%d' % sx, (sx * 0.07, -0.13, 1.61), (0.035, 0.06, 0.07), M_HELM, rot=(0, 0, sx * 0.5)))
    parts.append(box('grille', (0, -0.165, 1.6), (0.07, 0.03, 0.06), M_DARK))
    for k in range(5): parts.append(box('slat%d' % k, (0, -0.182, 1.575 + k * 0.012), (0.075, 0.008, 0.004), M_HELM, bevel=0.0015))
    parts.append(box('crestridge', (0, -0.02, 1.82), (0.025, 0.2, 0.025), M_HELM))
    # chest: a heavy cuirass with the crest, stacked abdominal plates; the back carries the reactor
    parts.append(shell(body, 'cuirass', lambda c: 1.12 < c.z < 1.46 and abs(c.x) < 0.2, lambda c: 0.05 + 0.02 * max(0, -c.y) / 0.1, M_PLATE, thick=0.012))
    for k in range(3):
        z0 = 1.0 + k * 0.045
        parts.append(shell(body, 'abs%d' % k, lambda c, z0=z0: z0 < c.z < z0 + 0.05 and c.y < 0.02 and abs(c.x) < 0.15, 0.04 - k * 0.004, M_DARK, thick=0.008))
    parts.append(box('reactor', (0, 0.21, 1.28), (0.34, 0.16, 0.3), M_PLATE, bevel=0.02))
    for sx in (1, -1):
        parts.append(cyl('vent%d' % sx, (sx * 0.1, 0.25, 1.47), 0.045, 0.12, M_DARK))
        parts.append(cyl('ventcap%d' % sx, (sx * 0.1, 0.25, 1.535), 0.05, 0.015, M_GOLD))
    # pouches on the chest rig and the belt
    for k, x in enumerate((-0.09, 0.0, 0.09)):
        parts.append(box('cpouch%d' % k, (x, -0.17, 1.12), (0.08, 0.04, 0.07), M_POUCH, bevel=0.008))
    # big rounded pauldrons with a raised rim, red studs, and the arms in heavy plate
    for sx in (1, -1):
        sh = SH[sx]
        pc = sh + Vector((sx * 0.07, 0.0, 0.0))
        parts.append(dome('paul%d' % sx, pc, 0.17, (1.0, 1.08, 0.85), sx * 0.55, M_PLATE))
        parts.append(dome('paulrim%d' % sx, pc + Vector((sx * 0.008, 0, -0.004)), 0.18, (1.0, 1.08, 0.85), sx * 0.55, M_DARK, cut=-0.25, thick=0.01))
        parts[-1].data.materials.clear(); parts[-1].data.materials.append(M_DARK)
        # keep only the rim band of the second dome
        o = parts[-1]; bm = bmesh.new(); bm.from_mesh(o.data)
        top = max(v.co.z for v in bm.verts); bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co - pc).normalized().dot(Vector((sx * math.sin(0.55), 0, math.cos(0.55)))) > 0.35], context='VERTS'); bm.to_mesh(o.data); bm.free()
        for k in range(3):
            d_ = Vector((sx * math.sin(0.55), 0, math.cos(0.55))); side = Vector((0, 1, 0))
            parts.append(box('stud%d%d' % (sx, k), pc + d_ * 0.15 + side * (-0.07 + k * 0.07) + Vector((sx * 0.02, 0, -0.06)), (0.024, 0.024, 0.024), M_RED, bevel=0.004))
        parts.append(shell(body, 'upper%d' % sx, seg_pred(sh, EL[sx], 0.085, 0.35, 0.95), 0.03, M_PLATE, thick=0.01))
        parts.append(shell(body, 'gaunt%d' % sx, seg_pred(EL[sx], HD[sx], 0.08, 0.05, 0.95), 0.035, M_PLATE, thick=0.01))
        parts.append(shell(body, 'fist%d' % sx, lambda c, sx=sx: (c - HD[sx]).length < 0.075, 0.012, M_DARK, thick=0.006))
        parts.append(shell(body, 'elbow%d' % sx, lambda c, sx=sx: (c - EL[sx]).length < 0.06, 0.045, M_DARK, thick=0.01))
    # the wrist display on the left gauntlet
    d = EL[1] + (HD[1] - EL[1]) * 0.6
    parts.append(box('screen', d + Vector((0.035, -0.035, 0.03)), (0.02, 0.05, 0.035), M_SCREEN, rot=(0, 0.3, 0.4), bevel=0.003))
    # legs: thick plate, knee caps, greaves and armoured boots
    for sx in (1, -1):
        parts.append(shell(body, 'thigh%d' % sx, seg_pred(HIP[sx], KN[sx], 0.12, 0.25, 0.85), 0.04, M_PLATE, thick=0.012))
        parts.append(shell(body, 'knee%d' % sx, lambda c, sx=sx: (c - KN[sx]).length < 0.08 and c.y < 0.02, 0.06, M_DARK, thick=0.012, smooth=2))
        parts.append(shell(body, 'greave%d' % sx, seg_pred(KN[sx], AN[sx], 0.1, 0.15, 0.8), 0.045, M_PLATE, thick=0.012))
    parts.append(shell(body, 'boots', lambda c: c.z < 0.2, lambda c: 0.035 + 0.01 * max(0, 0.06 - c.z) / 0.06, M_DARK, thick=0.008, smooth=14))
    # the gold horseshoe guard over the left knee
    parts.append(torus('kneegold', KN[1] + Vector((0, -0.075, 0.02)), 0.06, 0.012, M_GOLD, rot=(math.pi / 2, 0, 0), arc=4.4))
    # belt, gold buckle, pouches, the tabard straps and the chain at the right hip
    parts.append(shell(body, 'belt', lambda c: 0.9 < c.z < 0.99, 0.04, M_LEATHER, thick=0.012))
    parts.append(box('buckle', (0, -0.16, 0.945), (0.07, 0.02, 0.06), M_GOLD, bevel=0.006))
    for k in (-3, -2, 2, 3):
        a = k * 0.45; parts.append(box('bpouch%d' % k, (math.sin(a) * 0.2, -math.cos(a) * 0.15, 0.93), (0.06, 0.04, 0.07), M_POUCH, rot=(0, 0, a), bevel=0.008))
    for k, x in enumerate((-0.04, 0.0, 0.04)):
        parts.append(box('cape_strap%d' % k, (x, -0.165 - 0.005 * k, 0.76), (0.034, 0.008, 0.3), M_LEATHER, rot=(-0.06, 0, (k - 1) * 0.04), bevel=0.002))
        parts.append(box('cape_tip%d' % k, (x + (k - 1) * 0.012, -0.172, 0.6), (0.026, 0.012, 0.03), M_GOLD, bevel=0.004))
    for k in range(9):  # a chain looping from the right hip down the thigh
        t = k / 8; p = Vector((-0.2, -0.06, 0.88)) + Vector((-0.02 * math.sin(t * math.pi), -0.04 * math.sin(t * math.pi), -0.28 * t))
        parts.append(torus('chain%d' % k, p, 0.016, 0.004, M_GOLD, rot=(0, (k % 2) * math.pi / 2, 0)))

elif KIND == 'ronin':
    JADE = (0.1, 0.26, 0.22); BRONZE = (0.62, 0.42, 0.22)
    M_PLATE = paint('plate', JADE, (0.55, 0.58, 0.55), 0.45, 0.25, panel=9.0)
    M_HELM = paint('helmet', JADE, (0.55, 0.58, 0.55), 0.4, 0.3, glow=[((0.0, -0.165, 1.688), (0.06, 0.05, 0.006), (1.0, 0.3, 0.08))])
    M_MAROON = paint('maroon', (0.25, 0.05, 0.05), (0.5, 0.45, 0.42), 0.5, 0.2)
    M_BRONZE = plain('bronze', BRONZE, 0.35, 1.0)
    M_SUIT = plain('suit', (0.05, 0.045, 0.04), 0.85, 0.0, bumpscale=150)
    M_LEATHER = plain('leather', (0.2, 0.11, 0.06), 0.7, 0.0, bumpscale=60)
    M_CLOTH = plain('cloth', (0.07, 0.07, 0.065), 0.9, 0.0, bumpscale=200)
    M_DARK = plain('visor', (0.01, 0.01, 0.012), 0.2, 0.6)
    helm(M_HELM, 0.022, 12)
    # helm: maroon cheek plates, a black visor band carrying the lit slit, a fin crest, a brow peak and a rangefinder
    for sx in (1, -1):
        parts.append(box('cheek%d' % sx, (sx * 0.06, -0.14, 1.63), (0.05, 0.03, 0.075), M_MAROON, rot=(0.1, 0, sx * 0.35)))
    parts.append(box('visor', (0, -0.155, 1.688), (0.13, 0.03, 0.022), M_DARK, bevel=0.006))
    parts.append(box('slit', (0, -0.1705, 1.688), (0.11, 0.004, 0.006), plain('slit', (1.0, 0.35, 0.1), 0.3, 0.0, emis=(1.0, 0.32, 0.08)), bevel=0.0))
    parts.append(box('mempo', (0, -0.15, 1.6), (0.07, 0.03, 0.05), M_MAROON))
    for k in range(3): parts.append(box('mslat%d' % k, (0, -0.167, 1.585 + k * 0.015), (0.06, 0.006, 0.004), M_BRONZE, bevel=0.0015))
    parts.append(fin('crest', (0, -0.11, 1.8), (0, 0.12, 1.86), 0.06, 0.012, M_PLATE))
    parts.append(fin('peak', (0, -0.12, 1.735), (0, -0.2, 1.74), 0.2, 0.012, M_PLATE))
    parts.append(cyl('rangestem', (0.12, -0.02, 1.76), 0.006, 0.14, M_BRONZE))
    parts.append(box('rangeeye', (0.12, -0.08, 1.83), (0.018, 0.12, 0.018), M_PLATE, bevel=0.004))
    # chest: a grid-ridged plate, lamellar rows over the belly, a back plate; a bandolier strap across the chest
    parts.append(shell(body, 'chest', lambda c: 1.15 < c.z < 1.44 and abs(c.x) < 0.18 and c.y < 0.03, 0.03, M_PLATE, thick=0.01))
    parts.append(shell(body, 'back', lambda c: 1.12 < c.z < 1.44 and abs(c.x) < 0.17 and c.y > 0.03, 0.025, M_PLATE, thick=0.01))
    for k in range(4):
        z0 = 0.98 + k * 0.045
        parts.append(shell(body, 'lam%d' % k, lambda c, z0=z0: z0 < c.z < z0 + 0.05, 0.03 + (3 - k) * 0.006, M_PLATE, thick=0.008))
        parts.append(shell(body, 'lamtrim%d' % k, lambda c, z0=z0: z0 < c.z < z0 + 0.008, 0.036 + (3 - k) * 0.006, M_BRONZE, thick=0.006))
    def band(c):  # a strap from the left shoulder to the right hip
        n = Vector((0.85, 0, 1)).normalized(); return abs((c - Vector((0, 0, 1.18))).dot(n)) < 0.03 and 0.9 < c.z < 1.48
    parts.append(shell(body, 'bandolier', band, 0.045, M_LEATHER, thick=0.01))
    for k in range(7):
        t = k / 6; p = Vector((0.16, -0.14, 1.4)).lerp(Vector((-0.14, -0.15, 1.04)), t)
        parts.append(cyl('round%d' % k, p + Vector((0, -0.012, 0)), 0.009, 0.045, M_BRONZE, rot=(0, 0.7, 0), verts=8))
    # shoulders: three stacked sode plates with bronze edges; bracers and gloves
    for sx in (1, -1):
        for k in range(3):
            z0 = 1.42 - k * 0.07
            parts.append(shell(body, 'sode%d%d' % (sx, k), lambda c, z0=z0, sx=sx: z0 - 0.075 < c.z < z0 and sx * c.x > 0.14 and (c - SH[sx]).length < 0.24, 0.05 + k * 0.012, M_PLATE, thick=0.01))
            parts.append(shell(body, 'sodetrim%d%d' % (sx, k), lambda c, z0=z0, sx=sx: z0 - 0.075 < c.z < z0 - 0.06 and sx * c.x > 0.14 and (c - SH[sx]).length < 0.24, 0.058 + k * 0.012, M_BRONZE, thick=0.008))
        parts.append(shell(body, 'bracer%d' % sx, seg_pred(EL[sx], HD[sx], 0.07, 0.25, 0.9), 0.024, M_PLATE, thick=0.008))
        parts.append(shell(body, 'glove%d' % sx, lambda c, sx=sx: (c - HD[sx]).length < 0.07, 0.008, M_LEATHER, thick=0.004))
        # legs: jade thigh guards, bronze knee rings, greaves with ridges, dark boots
        parts.append(torus('kneering%d' % sx, KN[sx] + Vector((0, 0.0, 0.03)), 0.075, 0.018, M_BRONZE))
        parts.append(shell(body, 'greave%d' % sx, seg_pred(KN[sx], AN[sx], 0.09, 0.15, 0.82), 0.028, M_PLATE, thick=0.01))
        parts.append(shell(body, 'kneeplate%d' % sx, lambda c, sx=sx: (c - KN[sx]).length < 0.07 and c.y < 0.0, 0.04, M_PLATE, thick=0.01))
    parts.append(shell(body, 'boots', lambda c: c.z < 0.17, lambda c: 0.02 + 0.008 * max(0, 0.06 - c.z) / 0.06, M_LEATHER, thick=0.006, smooth=14))
    parts.append(shell(body, 'obi', lambda c: 0.9 < c.z < 0.98, 0.035, M_CLOTH, thick=0.01))
    # the lamellar skirt (kusazuri): panels of three overlapping rows hung from the belt, front, sides and back
    for k, a in enumerate((-1.0, -0.35, 0.35, 1.0, math.pi - 0.5, math.pi + 0.5)):
        for r in range(3):
            z = 0.88 - r * 0.075; R = 0.2 + r * 0.012
            parts.append(box('cape_kz%d_%d' % (k, r), (math.sin(a) * R, -math.cos(a) * R * 0.85, z), (0.11, 0.012, 0.08), M_PLATE if r < 2 else M_BRONZE if False else M_PLATE, rot=(0.12 * math.cos(a), -0.12 * math.sin(a) * 0, a), bevel=0.004))
            parts.append(box('cape_kzt%d_%d' % (k, r), (math.sin(a) * (R + 0.002), -math.cos(a) * (R + 0.002) * 0.85, z - 0.04), (0.112, 0.013, 0.008), M_BRONZE, rot=(0, 0, a), bevel=0.002))
    # tattered sashes hanging between the plates
    for k, a in enumerate((-0.68, 0.68, math.pi)):
        for j in range(2):
            parts.append(box('cape_sash%d%d' % (k, j), (math.sin(a) * 0.21 + j * 0.03, -math.cos(a) * 0.17, 0.62 - j * 0.04), (0.035, 0.006, 0.42 - j * 0.1), M_CLOTH, rot=(0, 0.05 * (j - 0.5), a), bevel=0.0))

# ---------- join, UV atlas, bake (as crimson_raven.py) ----------
parts += [head, body]
for o in parts:
    activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if 'UVMap' not in o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    ca = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); v = 1.0 if o.name.startswith('cape') else 0.0
    for d_ in ca.data: d_.color = (v, 0, 0, 1)
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join(); hero = bpy.context.active_object; hero.name = KIND
DEC = float(os.environ.get('DECIMATE', 0.45))
if DEC < 1:
    activate(hero); md = hero.modifiers.new('dec', 'DECIMATE'); md.ratio = DEC; md.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='dec')
atlas = hero.data.uv_layers.new(name='atlas'); hero.data.uv_layers.active = atlas
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')

sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; sc.cycles.use_denoising = False  # no denoiser in this build: a bake with it on is black
sc.render.bake.margin = 6
def bake(kind, name, colorspace, **kw):
    img = bpy.data.images.new(name, RES, RES, alpha=False, float_buffer=False); img.colorspace_settings.name = colorspace
    for mat in hero.data.materials:
        nt = mat.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = 'BAKE'
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'atlas'; nt.links.new(uvn.outputs[0], n.inputs['Vector'])
        for m in nt.nodes: m.select = False
        n.select = True; nt.nodes.active = n
    activate(hero); bpy.ops.object.bake(type=kind, **kw)
    for mat in hero.data.materials:
        nt = mat.node_tree
        for n in [n for n in nt.nodes if n.name.startswith('BAKE')]: nt.nodes.remove(n)
    return img
nrm = bake('NORMAL', KIND + '_normal', 'Non-Color')
rgh = bake('ROUGHNESS', 'rgh', 'Non-Color')
emi = bake('EMIT', KIND + '_emissive', 'sRGB')
# albedo through emission: a DIFFUSE colour bake comes out dark wherever the surface is metal
saved = []
for mat in hero.data.materials:
    bs = [n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED']
    if not bs: continue
    bs = bs[0]; nt = mat.node_tree
    for l in list(bs.inputs['Emission Strength'].links): nt.links.remove(l)
    for l in list(bs.inputs['Emission Color'].links): nt.links.remove(l)
    if bs.inputs['Base Color'].links: nt.links.new(bs.inputs['Base Color'].links[0].from_socket, bs.inputs['Emission Color'])
    else: bs.inputs['Emission Color'].default_value = bs.inputs['Base Color'].default_value
    bs.inputs['Emission Strength'].default_value = 1.0
col = bake('EMIT', KIND + '_color', 'sRGB')
# metal: bake the metallic socket through emission (link or value)
for mat in hero.data.materials:
    bs = [n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED']
    if not bs: continue
    bs = bs[0]; nt = mat.node_tree
    for l in list(bs.inputs['Emission Strength'].links): nt.links.remove(l)
    for l in list(bs.inputs['Emission Color'].links): nt.links.remove(l)
    if bs.inputs['Metallic'].links:
        src = bs.inputs['Metallic'].links[0].from_socket; cc = nt.nodes.new('ShaderNodeCombineColor')
        nt.links.new(src, cc.inputs[0]); nt.links.new(src, cc.inputs[1]); nt.links.new(src, cc.inputs[2]); nt.links.new(cc.outputs[0], bs.inputs['Emission Color'])
    else:
        val = bs.inputs['Metallic'].default_value; bs.inputs['Emission Color'].default_value = (val, val, val, 1)
    bs.inputs['Emission Strength'].default_value = 1.0
met = bake('EMIT', 'met', 'Non-Color')
mr = bpy.data.images.new(KIND + '_mr', RES, RES, alpha=False); mr.colorspace_settings.name = 'Non-Color'
R = np.array(rgh.pixels[:]).reshape(-1, 4); Mm = np.array(met.pixels[:]).reshape(-1, 4)
px = np.ones_like(R); px[:, 1] = R[:, 0]; px[:, 2] = Mm[:, 0]; mr.pixels = px.ravel()

fin_ = bpy.data.materials.new(KIND); nt, nodes, links = nodes_of(fin_)
out = nodes.new('ShaderNodeOutputMaterial'); bs = nodes.new('ShaderNodeBsdfPrincipled'); links.new(bs.outputs[0], out.inputs[0])
def tex(img):
    n = nodes.new('ShaderNodeTexImage'); n.image = img; return n
links.new(tex(col).outputs['Color'], bs.inputs['Base Color'])
sp = nodes.new('ShaderNodeSeparateColor'); links.new(tex(mr).outputs['Color'], sp.inputs[0]); links.new(sp.outputs[1], bs.inputs['Roughness']); links.new(sp.outputs[2], bs.inputs['Metallic'])
nm = nodes.new('ShaderNodeNormalMap'); links.new(tex(nrm).outputs['Color'], nm.inputs['Color']); links.new(nm.outputs[0], bs.inputs['Normal'])
links.new(tex(emi).outputs['Color'], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = 1.0
hero.data.materials.clear(); hero.data.materials.append(fin_)
hero.data.uv_layers.remove(hero.data.uv_layers['UVMap']); hero.data.uv_layers['atlas'].active_render = True
for im in (col, nrm, mr, emi):
    im.filepath_raw = os.path.join(os.path.dirname(OUT), im.name + '.png'); im.file_format = 'PNG'; im.save()
bpy.ops.object.select_all(action='DESELECT'); hero.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='AUTO', export_colors=True)
print('FORGE', KIND, 'verts', len(hero.data.vertices), 'faces', len(hero.data.polygons))
