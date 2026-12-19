# Raven's Creed: build the Crimson Raven hero without image-to-3D. An original design: a caped vigilante in black and
# blood-red scaled armour with red rune-veins, a cowl crowned with swept-back raven feathers, glowing eye slits and a
# raven-and-lightning sigil.
#
# The body is Microsoft Rocketbox's Sports_Male_01 (MIT, via ch-bas/rocketbox-threejs), decoded to plain glTF first:
#   npx gltf-transform copy Sports_Male_01.mid.glb body_dec.glb
# This script turns it into one textured A-pose mesh:
#   1. joins the head and body, removes the rig and smooths the body once,
#   2. grows armour shells off the body (chest, pauldrons, gauntlets with fins, greaves, knee guards, belt) and a cowl
#      off the head that leaves the mouth and jaw bare, then adds raven-feather crests and a tattered cape,
#   3. shades each part procedurally (scaled suit, plate, cloth, the original skin texture, emissive eyes, veins and
#      sigil) and bakes colour, normal, roughness/metal and emission into one 2048 atlas.
# Run: SRC=body_dec.glb SIGIL=sigil.png OUT=crimson_raw.glb blender -b --factory-startup --python crimson_raven.py
# Then rig it like the other cast models with char_rig.py (ARM_ZMIN=0.5 keeps the cape out of the arm tracing).
import bpy, bmesh, os, math, random
import numpy as np
from mathutils import Vector

SRC, SIGIL, OUT = os.environ['SRC'], os.environ['SIGIL'], os.environ['OUT']
RES = int(os.environ.get('RES', 2048))
random.seed(7)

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
    o.data.shade_smooth() if hasattr(o.data, 'shade_smooth') else None

# ---------- materials ----------
def nodes_of(mat):
    mat.use_nodes = True; nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return nt, nt.nodes, nt.links

def obj_coord(nodes):
    return nodes.new('ShaderNodeTexCoord')

sigil_img = bpy.data.images.load(SIGIL); sigil_img.colorspace_settings.name = 'Non-Color'

def add_sigil(nodes, links, tc, cx, cz, w, h, front, strength):
    # planar projection on the chest (front) or the cape's back: returns a float socket of glow
    sep = nodes.new('ShaderNodeSeparateXYZ'); links.new(tc.outputs['Object'], sep.inputs[0])
    u = nodes.new('ShaderNodeMath'); u.operation = 'MULTIPLY_ADD'; links.new(sep.outputs[0], u.inputs[0]); u.inputs[1].default_value = (1 if front else -1) / w; u.inputs[2].default_value = 0.5 - (1 if front else -1) * cx / w
    v = nodes.new('ShaderNodeMath'); v.operation = 'MULTIPLY_ADD'; links.new(sep.outputs[2], v.inputs[0]); v.inputs[1].default_value = 1 / h; v.inputs[2].default_value = 0.5 - cz / h
    cmb = nodes.new('ShaderNodeCombineXYZ'); links.new(u.outputs[0], cmb.inputs[0]); links.new(v.outputs[0], cmb.inputs[1])
    tex = nodes.new('ShaderNodeTexImage'); tex.image = sigil_img; tex.extension = 'CLIP'; links.new(cmb.outputs[0], tex.inputs[0])
    sp = nodes.new('ShaderNodeSeparateColor'); links.new(tex.outputs['Color'], sp.inputs[0])
    # R: shape, G: edge, B: bolt
    a = nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; links.new(sp.outputs[1], a.inputs[0]); a.inputs[1].default_value = 0.8; links.new(sp.outputs[0], a.inputs[2])
    side = nodes.new('ShaderNodeMath'); side.operation = 'LESS_THAN' if front else 'GREATER_THAN'; links.new(sep.outputs[1], side.inputs[0]); side.inputs[1].default_value = 0.0
    m = nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; links.new(a.outputs[0], m.inputs[0]); links.new(side.outputs[0], m.inputs[1])
    s = nodes.new('ShaderNodeMath'); s.operation = 'MULTIPLY'; links.new(m.outputs[0], s.inputs[0]); s.inputs[1].default_value = strength
    return s.outputs[0]

def veins(nodes, links, tc, scale, width, density):
    # thin glowing rune-veins: voronoi cell edges, kept to a sparse share of cells by a noise mask
    vor = nodes.new('ShaderNodeTexVoronoi'); vor.feature = 'DISTANCE_TO_EDGE'; vor.inputs['Scale'].default_value = scale
    links.new(tc.outputs['Object'], vor.inputs['Vector'])
    line = nodes.new('ShaderNodeMapRange'); line.inputs['From Min'].default_value = 0; line.inputs['From Max'].default_value = width; line.inputs['To Min'].default_value = 1; line.inputs['To Max'].default_value = 0
    links.new(vor.outputs['Distance'], line.inputs['Value'])
    nz = nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.5; links.new(tc.outputs['Object'], nz.inputs['Vector'])
    msk = nodes.new('ShaderNodeMapRange'); msk.inputs['From Min'].default_value = 1 - density; msk.inputs['From Max'].default_value = 1 - density + 0.06
    links.new(nz.outputs['Fac'], msk.inputs['Value'])
    m = nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; links.new(line.outputs[0], m.inputs[0]); links.new(msk.outputs[0], m.inputs[1])
    return m.outputs[0]

def scaled_surface(name, dark, red, red_share, rough, metal, cell, vein_k, sigil=None):
    mat = bpy.data.materials.new(name); nt, nodes, links = nodes_of(mat)
    out = nodes.new('ShaderNodeOutputMaterial'); bs = nodes.new('ShaderNodeBsdfPrincipled'); links.new(bs.outputs[0], out.inputs[0])
    tc = obj_coord(nodes)
    vor = nodes.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = cell; links.new(tc.outputs['Object'], vor.inputs['Vector'])
    ve = nodes.new('ShaderNodeTexVoronoi'); ve.feature = 'DISTANCE_TO_EDGE'; ve.inputs['Scale'].default_value = cell; links.new(tc.outputs['Object'], ve.inputs['Vector'])
    # red panels: large soft noise regions, each scale tinted by its cell colour
    big = nodes.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 2.2; big.inputs['Detail'].default_value = 3; links.new(tc.outputs['Object'], big.inputs['Vector'])
    pr = nodes.new('ShaderNodeMapRange'); pr.inputs['From Min'].default_value = 1 - red_share - 0.04; pr.inputs['From Max'].default_value = 1 - red_share + 0.04; links.new(big.outputs['Fac'], pr.inputs['Value'])
    cellc = nodes.new('ShaderNodeSeparateColor'); links.new(vor.outputs['Color'], cellc.inputs[0])
    var = nodes.new('ShaderNodeMath'); var.operation = 'MULTIPLY_ADD'; links.new(cellc.outputs[0], var.inputs[0]); var.inputs[1].default_value = 0.6; var.inputs[2].default_value = 0.7
    mix = nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; links.new(pr.outputs[0], mix.inputs['Factor'])
    mix.inputs[6].default_value = (*dark, 1); mix.inputs[7].default_value = (*red, 1)
    tint = nodes.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs['Factor'].default_value = 1
    links.new(mix.outputs[2], tint.inputs[6])
    gv = nodes.new('ShaderNodeCombineColor'); links.new(var.outputs[0], gv.inputs[0]); links.new(var.outputs[0], gv.inputs[1]); links.new(var.outputs[0], gv.inputs[2]); links.new(gv.outputs[0], tint.inputs[7])
    # dark grout between scales
    gr = nodes.new('ShaderNodeMapRange'); gr.inputs['From Min'].default_value = 0.0; gr.inputs['From Max'].default_value = 0.08; gr.inputs['To Min'].default_value = 0.35; gr.inputs['To Max'].default_value = 1.0
    links.new(ve.outputs['Distance'], gr.inputs['Value'])
    shade = nodes.new('ShaderNodeMix'); shade.data_type = 'RGBA'; shade.blend_type = 'MULTIPLY'; shade.inputs['Factor'].default_value = 1
    links.new(tint.outputs[2], shade.inputs[6]); g3 = nodes.new('ShaderNodeCombineColor'); links.new(gr.outputs[0], g3.inputs[0]); links.new(gr.outputs[0], g3.inputs[1]); links.new(gr.outputs[0], g3.inputs[2]); links.new(g3.outputs[0], shade.inputs[7])
    links.new(shade.outputs[2], bs.inputs['Base Color'])
    rr = nodes.new('ShaderNodeMath'); rr.operation = 'MULTIPLY_ADD'; links.new(cellc.outputs[1], rr.inputs[0]); rr.inputs[1].default_value = 0.25; rr.inputs[2].default_value = rough - 0.12
    links.new(rr.outputs[0], bs.inputs['Roughness']); bs.inputs['Metallic'].default_value = metal
    bump = nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.55; bump.inputs['Distance'].default_value = 0.004
    links.new(ve.outputs['Distance'], bump.inputs['Height']); links.new(bump.outputs[0], bs.inputs['Normal'])
    glow = veins(nodes, links, tc, 5.0, 0.012, 0.42) if vein_k else None
    tot = None
    if glow is not None:
        k = nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; links.new(glow, k.inputs[0]); k.inputs[1].default_value = vein_k; tot = k.outputs[0]
    if sigil:
        sg = add_sigil(nodes, links, tc, *sigil)
        if tot is None: tot = sg
        else:
            ad = nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; links.new(tot, ad.inputs[0]); links.new(sg, ad.inputs[1]); tot = ad.outputs[0]
    if tot is not None:
        links.new(tot, bs.inputs['Emission Strength']); bs.inputs['Emission Color'].default_value = (1.0, 0.035, 0.02, 1)
    return mat

M_SUIT = scaled_surface('suit', (0.016, 0.014, 0.015), (0.2, 0.012, 0.014), 0.32, 0.6, 0.1, 55, 0.9)
M_PLATE = scaled_surface('plate', (0.018, 0.016, 0.018), (0.26, 0.016, 0.018), 0.38, 0.4, 0.55, 22, 0.8, (0.0, 1.27, 0.32, 0.25, True, 1.0))
M_COWL = scaled_surface('cowl', (0.012, 0.012, 0.014), (0.1, 0.01, 0.012), 0.25, 0.42, 0.45, 70, 0.0)
M_FEATHER = scaled_surface('feather', (0.01, 0.01, 0.012), (0.13, 0.01, 0.014), 0.35, 0.35, 0.3, 120, 0.0)

def cloth_mat():
    mat = bpy.data.materials.new('cape'); nt, nodes, links = nodes_of(mat)
    out = nodes.new('ShaderNodeOutputMaterial'); bs = nodes.new('ShaderNodeBsdfPrincipled'); links.new(bs.outputs[0], out.inputs[0])
    tc = obj_coord(nodes); sep = nodes.new('ShaderNodeSeparateXYZ'); links.new(tc.outputs['Object'], sep.inputs[0])
    # black at the shoulders, bleeding to dark crimson at the torn hem
    ramp = nodes.new('ShaderNodeValToRGB'); r = ramp.color_ramp
    r.elements[0].position = 0.0; r.elements[0].color = (0.11, 0.008, 0.01, 1); r.elements[1].position = 1.0; r.elements[1].color = (0.012, 0.01, 0.012, 1)
    mr = nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.2; mr.inputs['From Max'].default_value = 1.1; links.new(sep.outputs[2], mr.inputs['Value']); links.new(mr.outputs[0], ramp.inputs[0])
    nz = nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 40; nz.inputs['Detail'].default_value = 8; links.new(tc.outputs['Object'], nz.inputs['Vector'])
    mul = nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 0.6
    links.new(ramp.outputs[0], mul.inputs[6]); links.new(nz.outputs['Color'], mul.inputs[7]); links.new(mul.outputs[2], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.88
    wave = nodes.new('ShaderNodeTexWave'); wave.inputs['Scale'].default_value = 260; wave.inputs['Distortion'].default_value = 3; links.new(tc.outputs['Object'], wave.inputs['Vector'])
    bump = nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.25; links.new(wave.outputs['Fac'], bump.inputs['Height']); links.new(bump.outputs[0], bs.inputs['Normal'])
    sg = add_sigil(nodes, links, tc, 0.0, 1.14, 0.5, 0.4, False, 1.0)
    geo = nodes.new('ShaderNodeNewGeometry'); gs = nodes.new('ShaderNodeSeparateXYZ'); links.new(geo.outputs['Normal'], gs.inputs[0])
    outer = nodes.new('ShaderNodeMath'); outer.operation = 'GREATER_THAN'; links.new(gs.outputs[1], outer.inputs[0]); outer.inputs[1].default_value = 0.15
    sgo = nodes.new('ShaderNodeMath'); sgo.operation = 'MULTIPLY'; links.new(sg, sgo.inputs[0]); links.new(outer.outputs[0], sgo.inputs[1])
    links.new(sgo.outputs[0], bs.inputs['Emission Strength']); bs.inputs['Emission Color'].default_value = (1.0, 0.035, 0.02, 1)
    return mat
M_CAPE = cloth_mat()

def eyes_mat():
    # the cowl's surface with two angled glowing eye slits
    mat = M_COWL.copy(); mat.name = 'cowl_eyes'; nt = mat.node_tree; nodes, links = nt.nodes, nt.links
    bs = [n for n in nodes if n.type == 'BSDF_PRINCIPLED'][0]; tc = [n for n in nodes if n.type == 'TEX_COORD'][0]
    tot = None
    for sx in (1, -1):
        sub = nodes.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; links.new(tc.outputs['Object'], sub.inputs[0]); sub.inputs[1].default_value = (sx * 0.034, -0.12, 1.684)
        rot = nodes.new('ShaderNodeVectorRotate'); rot.rotation_type = 'Y_AXIS'; rot.inputs['Angle'].default_value = sx * 0.32; links.new(sub.outputs[0], rot.inputs['Vector'])
        mp = nodes.new('ShaderNodeVectorMath'); mp.operation = 'MULTIPLY'; links.new(rot.outputs[0], mp.inputs[0]); mp.inputs[1].default_value = (1 / 0.024, 1 / 0.05, 1 / 0.0085)
        sep = nodes.new('ShaderNodeSeparateXYZ'); links.new(mp.outputs[0], sep.inputs[0])
        cx = nodes.new('ShaderNodeCombineXYZ'); links.new(sep.outputs[0], cx.inputs[0]); links.new(sep.outputs[2], cx.inputs[1]); links.new(sep.outputs[1], cx.inputs[2])
        ln = nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; links.new(cx.outputs[0], ln.inputs[0])
        e = nodes.new('ShaderNodeMapRange'); e.inputs['From Min'].default_value = 0.7; e.inputs['From Max'].default_value = 1.0; e.inputs['To Min'].default_value = 1; e.inputs['To Max'].default_value = 0
        links.new(ln.outputs['Value'], e.inputs['Value'])
        if tot is None: tot = e.outputs[0]
        else:
            ad = nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; links.new(tot, ad.inputs[0]); links.new(e.outputs[0], ad.inputs[1]); tot = ad.outputs[0]
    k = nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; links.new(tot, k.inputs[0]); k.inputs[1].default_value = 1.0
    links.new(k.outputs[0], bs.inputs['Emission Strength']); bs.inputs['Emission Color'].default_value = (1.0, 0.06, 0.03, 1)
    return mat
M_COWL_E = eyes_mat()
M_SKIN = head.data.materials[0]  # the Rocketbox head texture, kept for the bare jaw
# darken the stubble a little for a grim jaw
for n in M_SKIN.node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED':
        n.inputs['Roughness'].default_value = 0.55

# ---------- geometry helpers ----------
def shell(src, name, pred, offset, mat, thick=0.006, faces_pred=None, smooth=0):
    # copy the faces whose every vertex passes pred, push them out along the normals, give them thickness
    bm = bmesh.new(); bm.from_mesh(src.data); bm.verts.ensure_lookup_table(); bm.normal_update()
    keep = set(f for f in bm.faces if all(pred(v.co) for v in f.verts) and (faces_pred is None or faces_pred(f)))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * (offset(v.co) if callable(offset) else offset)
    for _ in range(smooth):  # soften what lies under it (the face's features under the cowl, toes under the boots)
        bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    o.data.materials.clear(); o.data.materials.append(mat)
    if thick:
        activate(o); md = o.modifiers.new('sol', 'SOLIDIFY'); md.thickness = thick; md.offset = -1; md.use_rim = True
        bpy.ops.object.modifier_apply(modifier='sol')
    return o

def blade(name, base, tip, width, thick, mat, curl=0.0, segs=6):
    # a tapered, slightly curved feather/fin from base to tip; width is perpendicular in the plane given by curl axis
    bm = bmesh.new(); b, t = Vector(base), Vector(tip); ax = (t - b)
    side = ax.cross(Vector((0, 0, 1)) if abs(ax.normalized().z) < 0.9 else Vector((1, 0, 0))).normalized()
    up = side.cross(ax).normalized()
    rows = []
    for i in range(segs + 1):
        s = i / segs; w = width * (1 - s) ** 0.7 * (0.6 + 0.4 * math.sin(math.pi * min(1, s * 1.6 + 0.2)))
        c = b + ax * s + up * curl * math.sin(math.pi * s)
        rows.append([bm.verts.new(c + side * w / 2), bm.verts.new(c + up * thick / 2), bm.verts.new(c - side * w / 2), bm.verts.new(c - up * thick / 2)])
    for i in range(segs):
        for k in range(4):
            bm.faces.new([rows[i][k], rows[i][(k + 1) % 4], rows[i + 1][(k + 1) % 4], rows[i + 1][k]])
    bm.faces.new(rows[0][::-1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(mat); return o

parts = []
L = lambda c: c  # coordinates are model space: z up, front is -y, left is +x

# ---------- cowl off the head: everything but the mouth and jaw; the neck from the body ----------
def cowl_pred(c):
    if c.y > -0.035: return c.z > 1.53          # back and sides of the head down to the neck
    return c.z > 1.628 or (abs(c.x) > 0.062 and c.z > 1.6)  # front: from just above the upper lip, cheekbones too
cowl = shell(head, 'cowl', cowl_pred, 0.011, M_COWL_E, thick=0.004, smooth=10)
parts.append(cowl)
neck = shell(body, 'collar', lambda c: 1.4 < c.z < 1.56 and abs(c.x) < 0.11, 0.008, M_COWL, thick=0.004)
parts.append(neck)
# a hard brow and a beak-like nasal ridge
parts.append(blade('nasal', (0, -0.128, 1.71), (0, -0.152, 1.648), 0.018, 0.012, M_COWL))
# swept-back raven feathers along the crown (two layered feathers each side and one along the centre)
for sx in (1, -1):
    parts.append(blade('crestA%d' % sx, (sx * 0.045, -0.07, 1.785), (sx * 0.085, 0.17, 1.83), 0.07, 0.012, M_FEATHER, curl=0.03))
    parts.append(blade('crestB%d' % sx, (sx * 0.068, -0.03, 1.745), (sx * 0.115, 0.15, 1.755), 0.055, 0.01, M_FEATHER, curl=0.025))
parts.append(blade('crestC', (0, -0.09, 1.805), (0, 0.13, 1.85), 0.05, 0.012, M_FEATHER, curl=0.035))

# ---------- armour ----------
# chest plate with the sigil, and abdominal plates
parts.append(shell(body, 'chest', lambda c: 1.02 < c.z < 1.43 and abs(c.x) < 0.175 and c.y < 0.03, 0.016, M_PLATE, thick=0.008))
parts.append(shell(body, 'back', lambda c: 1.1 < c.z < 1.43 and abs(c.x) < 0.17 and c.y > 0.03, 0.014, M_PLATE, thick=0.008))
# layered pauldrons
for sx in (1, -1):
    sh = Vector((sx * 0.2, 0.01, 1.43))
    for i, (r, off) in enumerate(((0.13, 0.03), (0.1, 0.045))):
        parts.append(shell(body, 'paul%d%d' % (sx, i), lambda c, sh=sh, r=r, i=i: (c - sh).length < r and c.z > 1.3 + i * 0.04 and sx * c.x > 0.13, off, M_PLATE, thick=0.01))
# gauntlets along the forearm with three swept fins on the outside
for sx in (1, -1):
    el, hd = Vector((sx * 0.416, 0.019, 1.23)), Vector((sx * 0.588, -0.081, 1.046))
    ax = hd - el
    def gp(c, el=el, ax=ax):
        t = (c - el).dot(ax) / ax.length_squared
        return 0.08 < t < 0.92 and (c - (el + ax * t)).length < 0.07
    parts.append(shell(body, 'gaunt%d' % sx, gp, 0.012, M_PLATE, thick=0.008))
    out = Vector((sx, 0, 0.25)).normalized()
    for k in range(3):
        b = el + ax * (0.3 + 0.2 * k) + out * 0.035
        parts.append(blade('fin%d%d' % (sx, k), b, b + out * 0.055 - ax.normalized() * 0.05 + Vector((0, 0.02, 0)), 0.03, 0.008, M_FEATHER))
# greaves and boots, knee guards, thigh plates
parts.append(shell(body, 'greaves', lambda c: 0.1 < c.z < 0.47, 0.014, M_PLATE, thick=0.008, smooth=2))
parts.append(shell(body, 'boots', lambda c: c.z < 0.16, lambda c: 0.016 + 0.01 * max(0, 0.06 - c.z) / 0.06, M_PLATE, thick=0.006, smooth=14))
for sx in (1, -1):
    kn = Vector((sx * 0.105, -0.06, 0.5))
    parts.append(shell(body, 'knee%d' % sx, lambda c, kn=kn: (c - kn).length < 0.075 and c.y < -0.01, 0.03, M_PLATE, thick=0.01))
    parts.append(shell(body, 'thigh%d' % sx, lambda c, sx=sx: 0.62 < c.z < 0.86 and sx * c.x > 0.1 and c.y < 0.05, 0.012, M_PLATE, thick=0.006))
# utility belt with pouches
parts.append(shell(body, 'belt', lambda c: 0.9 < c.z < 0.985, 0.018, M_PLATE, thick=0.012))
for k in range(-3, 4):
    if k == 0: continue
    a = k * 0.42
    p = Vector((math.sin(a) * 0.175, -math.cos(a) * 0.13, 0.925))
    bpy.ops.mesh.primitive_cube_add(size=1, location=p); cb = bpy.context.active_object
    cb.scale = (0.05, 0.03, 0.055); cb.rotation_euler = (0, 0, a); bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    md = cb.modifiers.new('bev', 'BEVEL'); md.width = 0.006; md.segments = 2; bpy.ops.object.modifier_apply(modifier='bev')
    cb.data.materials.append(M_PLATE); parts.append(cb)

# the suit itself: the body (and the head's hidden skin) keep their place; skin only shows below the cowl
body.data.materials.clear(); body.data.materials.append(M_SUIT)
# the head mesh runs down the neck to the upper chest: only the mouth and jaw stay skin
head.data.materials.append(M_SUIT)
for f in head.data.polygons:
    c = f.center
    if not (c.y < -0.035 and 1.575 < c.z < 1.66 and abs(c.x) < 0.075): f.material_index = len(head.data.materials) - 1
parts += [head, body]

# ---------- the tattered cape, hung from the shoulders and draped around the back ----------
def cape():
    bm = bmesh.new(); NU, NV = 36, 40
    top, bot = 1.45, 0.26
    grid = []
    for j in range(NV + 1):
        v = j / NV; z = top + (bot - top) * v
        half = 0.2 + 0.55 * v ** 0.8               # flares out toward the hem
        row = []
        for i in range(NU + 1):
            u = i / NU * 2 - 1
            ang = u * (1.15 + 0.45 * v)
            r = 0.15 + 0.5 * v ** 1.1
            x = math.sin(ang) * max(half, 0.2) * 0.98
            y = 0.06 + (1 - math.cos(ang)) * -0.02 + r * math.cos(ang) * 0.55 + 0.03
            fold = math.sin(u * 9.0 + v * 2) * 0.025 * v
            row.append(bm.verts.new((x, y + fold, z)))
        grid.append(row)
    # torn hem: every other column is a long point, the rest notch up between them
    cut = [0.8 + (0.2 if i % 2 == 0 else -0.06) * (0.6 + 0.4 * random.random()) - 0.1 * random.random() for i in range(NU + 1)]
    for j in range(NV + 1):
        for i in range(NU + 1):
            v = grid[j][i]; f = j / NV; z = top + (bot - top) * f * cut[i]
            v.co.z = z
    for j in range(NV):
        for i in range(NU):
            bm.faces.new([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]])
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    me = bpy.data.meshes.new('cape'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('cape', me); bpy.context.collection.objects.link(o); o.data.materials.append(M_CAPE)
    activate(o); md = o.modifiers.new('sol', 'SOLIDIFY'); md.thickness = 0.008; bpy.ops.object.modifier_apply(modifier='sol')
    # keep it clear of the back and the shoulders
    bodyco = np.array([v.co[:] for v in body.data.vertices])
    from mathutils.kdtree import KDTree
    kd = KDTree(len(bodyco))
    for i, c in enumerate(bodyco): kd.insert(c, i)
    kd.balance()
    for v in o.data.vertices:
        co, idx, d = kd.find(v.co)
        if d < 0.05:
            n = (v.co - Vector(co)); n.z = 0
            v.co += (n.normalized() if n.length > 1e-6 else Vector((0, 1, 0))) * (0.05 - d)
    return o
parts.append(cape())
# a high collar where the cape meets the shoulders
parts.append(shell(body, 'mantle', lambda c: 1.36 < c.z < 1.5 and c.y > -0.02 and abs(c.x) < 0.23, 0.04, M_CAPE, thick=0.01))

# ---------- join, UV atlas, bake ----------
for o in parts:
    activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if 'UVMap' not in o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
# tag the cape's vertices (COLOR_0 red) so char_rig.py hangs it from the torso, not the arms beside it
for o in parts:
    ca = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); v = 1.0 if o.name.startswith('cape') else 0.0
    for d in ca.data: d.color = (v, 0, 0, 1)
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join(); hero = bpy.context.active_object; hero.name = 'crimson_raven'
atlas = hero.data.uv_layers.new(name='atlas'); hero.data.uv_layers.active = atlas
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')
# the source textures still read the original UVMap
for mat in hero.data.materials:
    for n in mat.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and n.image != sigil_img:
            uvn = mat.node_tree.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'UVMap'; mat.node_tree.links.new(uvn.outputs[0], n.inputs['Vector'])

sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; sc.cycles.use_denoising = False  # this build has no denoiser, and a bake with it on comes back black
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
col = bake('DIFFUSE', 'crimson_color', 'sRGB', pass_filter={'COLOR'})
nrm = bake('NORMAL', 'crimson_normal', 'Non-Color')
rgh = bake('ROUGHNESS', 'rgh', 'Non-Color')
emi = bake('EMIT', 'crimson_emissive', 'sRGB')
# metal: bake the metallic value through emission
for mat in hero.data.materials:
    bs = [n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED']
    if not bs: continue
    bs = bs[0]; val = bs.inputs['Metallic'].default_value
    for l in list(bs.inputs['Emission Strength'].links): mat.node_tree.links.remove(l)
    bs.inputs['Emission Color'].default_value = (val, val, val, 1); bs.inputs['Emission Strength'].default_value = 1.0
met = bake('EMIT', 'met', 'Non-Color')
mr = bpy.data.images.new('crimson_mr', RES, RES, alpha=False); mr.colorspace_settings.name = 'Non-Color'
R = np.array(rgh.pixels[:]).reshape(-1, 4); Mm = np.array(met.pixels[:]).reshape(-1, 4)
px = np.ones_like(R); px[:, 0] = 1; px[:, 1] = R[:, 0]; px[:, 2] = Mm[:, 0]; mr.pixels = px.ravel()

# ---------- final material and export ----------
fin = bpy.data.materials.new('crimson_raven'); nt, nodes, links = nodes_of(fin)
out = nodes.new('ShaderNodeOutputMaterial'); bs = nodes.new('ShaderNodeBsdfPrincipled'); links.new(bs.outputs[0], out.inputs[0])
def tex(img):
    n = nodes.new('ShaderNodeTexImage'); n.image = img; return n
tc_ = tex(col); links.new(tc_.outputs['Color'], bs.inputs['Base Color'])
tm = tex(mr); sp = nodes.new('ShaderNodeSeparateColor'); links.new(tm.outputs['Color'], sp.inputs[0]); links.new(sp.outputs[1], bs.inputs['Roughness']); links.new(sp.outputs[2], bs.inputs['Metallic'])
tn = tex(nrm); nm = nodes.new('ShaderNodeNormalMap'); links.new(tn.outputs['Color'], nm.inputs['Color']); links.new(nm.outputs[0], bs.inputs['Normal'])
te = tex(emi); links.new(te.outputs['Color'], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = 1.0
hero.data.materials.clear(); hero.data.materials.append(fin)
hero.data.uv_layers.remove(hero.data.uv_layers['UVMap']); hero.data.uv_layers['atlas'].active_render = True
for im in (col, nrm, mr, emi):
    im.filepath_raw = os.path.join(os.path.dirname(OUT), im.name + '.png'); im.file_format = 'PNG'; im.save()
bpy.ops.object.select_all(action='DESELECT'); hero.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='AUTO', export_colors=True)
print('CRIMSON verts', len(hero.data.vertices), 'faces', len(hero.data.polygons))
