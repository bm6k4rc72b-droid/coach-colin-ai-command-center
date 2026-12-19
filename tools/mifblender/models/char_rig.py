# Raven's Creed: auto-rig a generated A-pose character to the game's bone names (NPCs and enemies).
#
# Input: a textured A-pose GLB from Higgsfield image-to-3D. Run in Blender with SRC/OUT set (MifBlender run_python with
# `file`, after setting SRC/OUT in the namespace, or `blender --python` with them in the environment). It
#   1. welds UV-split vertices, centres the model, stands it on z = 0 and scales it to the game's 1.78 m local height,
#   2. finds the joints from the geometry: the arm line from the outer forearm and hand, the crotch gap for the legs
#      (fixed proportions under a long dress), slice centres for the spine,
#   3. binds with automatic weights and fills any vertex the heat solver missed from its nearest bone,
#   4. shrinks the textures (colour and normal 1024, metal/roughness 512) and exports a skinned GLB.
# The hand bones hdL/hdR deform nothing; they carry the grip points the game puts weapons in. Then:
#   npx gltf-transform webp OUT b_webp.glb --quality 80
#   npx gltf-transform meshopt b_webp.glb ../../ravens-creed-web/assets/<name>.glb --level medium
import bpy, bmesh, os, numpy as np
from mathutils import Vector

SRC = globals().get('SRC') or os.environ.get('SRC')
OUT = globals().get('OUT') or os.environ.get('OUT')
H = 1.78
# ARM_ZMIN (fraction of height): ignore geometry below it when tracing the arms, for a wide cape or tattered hem
ARM_ZMIN = float(globals().get('ARM_ZMIN') or os.environ.get('ARM_ZMIN') or 0)

for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.images):
    for d in list(coll): coll.remove(d)
bpy.ops.import_scene.gltf(filepath=SRC)
me = [o for o in bpy.data.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = me
bpy.ops.object.select_all(action='DESELECT'); me.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new(); bm.from_mesh(me.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me.data); bm.free()

co = np.array([v.co[:] for v in me.data.vertices])
mn, mx = co.min(0), co.max(0)
s = H / (mx[2] - mn[2])
co = (co - np.array([(mn[0] + mx[0]) / 2, 0, mn[2]])) * s
# depth centre from the torso
tor = co[(np.abs(co[:, 0]) < 0.08 * H) & (np.abs(co[:, 2] - 0.62 * H) < 0.03 * H)]
co[:, 1] -= (tor[:, 1].min() + tor[:, 1].max()) / 2
for v, c in zip(me.data.vertices, co): v.co = c
me.data.update()

def ymid(x, z, rx=0.04 * H, rz=0.02 * H):
    m = (np.abs(co[:, 0] - x) < rx) & (np.abs(co[:, 2] - z) < rz)
    return float((co[m, 1].min() + co[m, 1].max()) / 2) if m.sum() > 3 else 0.0

# legs: the highest height with no geometry on the centre line is the crotch (none under a long dress)
def gap(z): return not ((np.abs(co[:, 0]) < 0.015 * H) & (np.abs(co[:, 2] - z) < 0.006 * H)).any()
crotch = None
for z in np.arange(0.55 * H, 0.3 * H, -0.005 * H):
    if all(gap(z - k * 0.01 * H) for k in range(4)):  # a real gap between the legs runs down, a sparse spot doesn't
        crotch = z; break
dress = crotch is None or crotch < 0.38 * H  # a gap that low is under a tunic or dress hem, not the crotch
th_z = 0.5 * H if dress else crotch + 0.045 * H
hip_z = th_z + 0.035 * H
kn_z, an_z = 0.28 * H, 0.052 * H
def side_x(z, rz=0.01 * H):
    m = (co[:, 0] > 0.01 * H) & (np.abs(co[:, 2] - z) < rz)
    return float(np.clip(co[m, 0].mean(), 0.035 * H, 0.13 * H)) if m.sum() >= 5 else 0.065 * H
ax = side_x(0.035 * H, 0.02 * H)  # the feet always show below the hem
kx = side_x(kn_z) if not dress else 0.5 * (0.058 * H + ax)
kx, ax = side_x(kn_z, 0.06 * H), side_x(an_z, 0.065 * H)

# arms: a line fitted through the outer forearm and hand, traced back to shoulder height
J = {}
for sgn, L in ((1, 'L'), (-1, 'R')):
    up = co[co[:, 2] > ARM_ZMIN * H]
    tipx = (up[:, 0] * sgn).max()
    a = up[(up[:, 0] * sgn) > 0.62 * tipx]
    c = a.mean(0); d = np.linalg.svd(a - c)[2][0]
    if d[0] * sgn < 0: d = -d
    tip = a[np.argmax((a - c) @ d)]
    # shoulder: inside the outline of the upper body, just below the top of the shoulder
    sh_z = 0.795 * H
    band = co[(np.abs(co[:, 2] - 0.81 * H) < 0.008 * H) & (co[:, 0] * sgn > 0)]
    half = np.percentile(np.abs(band[:, 0]), 97) if len(band) else 0.13 * H
    sh = np.array([sgn * np.clip(half - 0.05 * H, 0.07 * H, 0.14 * H), 0.0, sh_z])
    wr = tip - d * 0.105 * H; grip = tip - d * 0.06 * H
    el = sh + 0.56 * (wr - sh)
    for n, p in (('ua', sh), ('fa', el), ('hd', grip)):
        J[n + L] = [float(p[0]), ymid(p[0], p[2], 0.03 * H, 0.03 * H), float(p[2])]
    J['th' + L] = [sgn * 0.058 * H, ymid(sgn * 0.058 * H, th_z), th_z]
    J['sh' + L] = [sgn * kx, ymid(sgn * kx, kn_z, 0.03 * H), kn_z]
    J['ft' + L] = [sgn * ax, ymid(sgn * ax, an_z, 0.03 * H), an_z]
for n, z in (('hips', hip_z), ('spine', hip_z + 0.055 * H), ('chest', hip_z + 0.17 * H), ('neck', 0.83 * H), ('head', 0.885 * H)):
    J[n] = [0.0, ymid(0, z, 0.08 * H), float(z)]
J['head'][1] = J['neck'][1]
# MIRROR_ARM=L (or R): copy one arm's joints, mirrored in x, onto the other side, for a model whose cape or scarf
# hides one arm from the fit
MIRROR_ARM = globals().get('MIRROR_ARM') or os.environ.get('MIRROR_ARM')
if MIRROR_ARM in ('L', 'R'):
    o = 'R' if MIRROR_ARM == 'L' else 'L'
    for n in ('ua', 'fa', 'hd'): J[n + o] = [-J[n + MIRROR_ARM][0], J[n + MIRROR_ARM][1], J[n + MIRROR_ARM][2]]

TAILS = {'hips': 'spine', 'spine': 'chest', 'chest': 'neck', 'neck': 'head', 'thL': 'shL', 'shL': 'ftL', 'uaL': 'faL', 'faL': 'hdL',
         'thR': 'shR', 'shR': 'ftR', 'uaR': 'faR', 'faR': 'hdR'}
PARENTS = {'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'thL': 'hips', 'shL': 'thL', 'ftL': 'shL', 'uaL': 'chest', 'faL': 'uaL',
           'hdL': 'faL', 'thR': 'hips', 'shR': 'thR', 'ftR': 'shR', 'uaR': 'chest', 'faR': 'uaR', 'hdR': 'faR'}
ORDER = ['hips', 'spine', 'chest', 'neck', 'head', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'hdL', 'uaR', 'faR', 'hdR']
arm = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm); bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
eb = {}
for n in ORDER:
    b = arm.edit_bones.new(n); b.head = Vector(J[n])
    if n in TAILS: b.tail = Vector(J[TAILS[n]])
    elif n == 'head': b.tail = b.head + Vector((0, 0, 0.12 * H))
    elif n.startswith('hd'): b.tail = b.head + (Vector(J[n]) - Vector(J['fa' + n[-1]])).normalized() * 0.05 * H
    else: b.tail = b.head + Vector((0, -0.09 * H, -0.035 * H))
    if n.startswith('fa'): b.tail = b.head + (Vector(J['hd' + n[-1]]) - b.head) * 1.35  # forearm covers the hand
    b.use_deform = not n.startswith('hd')
    eb[n] = b
for n, p in PARENTS.items(): eb[n].parent = eb[p]
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); me.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')

# fill what bone heat missed from the nearest bone segment
segs = {b.name: (np.array(b.head_local), np.array(b.tail_local)) for b in arm.bones if b.use_deform}
groups = {g.name: g for g in me.vertex_groups}
for n in segs:
    if n not in groups: groups[n] = me.vertex_groups.new(name=n)
filled = 0
for v in me.data.vertices:
    if sum(g.weight for g in v.groups if me.vertex_groups[g.group].name in segs) > 1e-3: continue
    p = np.array(v.co); best, bd = None, 1e9
    for n, (h, t) in segs.items():
        d = t - h; u = np.clip(np.dot(p - h, d) / max(np.dot(d, d), 1e-9), 0, 1); dist = np.linalg.norm(p - (h + d * u))
        if dist < bd: best, bd = n, dist
    groups[best].add([v.index], 1.0, 'REPLACE'); filled += 1

# cloth tagged in COLOR_0 (red, e.g. a cape) hangs from the torso alone: chest at the shoulders, easing to spine and hips
cape_n = 0
if me.data.color_attributes:
    ca = me.data.color_attributes[0]
    red = np.zeros(len(me.data.vertices))
    if ca.domain == 'POINT':
        for i, d in enumerate(ca.data): red[i] = d.color[0]
    else:
        for l, d in zip(me.data.loops, ca.data): red[l.vertex_index] = max(red[l.vertex_index], d.color[0])
    zc, zs, zh = J['chest'][2], J['spine'][2], J['hips'][2]
    for v in me.data.vertices:
        if red[v.index] < 0.5: continue
        for g in list(v.groups): me.vertex_groups[g.group].remove([v.index])
        z = v.co.z
        if z >= zc: w = {'chest': 1.0}
        elif z >= zs: t = (z - zs) / max(zc - zs, 1e-6); w = {'chest': t, 'spine': 1 - t}
        else: t = min(max((z - zh) / max(zs - zh, 1e-6), 0), 1); w = {'spine': 0.4 + 0.3 * t, 'hips': 0.6 - 0.3 * t}
        for n, wt in w.items(): groups[n].add([v.index], wt, 'REPLACE')
        cape_n += 1
    while me.data.color_attributes: me.data.color_attributes.remove(me.data.color_attributes[0])

base = None
for n in me.active_material.node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED' and n.inputs['Base Color'].links:
        fn = n.inputs['Base Color'].links[0].from_node
        if fn.type != 'TEX_IMAGE':  # the importer multiplies in COLOR_0: wire the texture straight back
            fn = next(l.from_node for i in fn.inputs for l in i.links if l.from_node.type == 'TEX_IMAGE')
            me.active_material.node_tree.links.new(fn.outputs['Color'], n.inputs['Base Color'])
        base = fn.image
for im in bpy.data.images:
    if im.size[0] > 0: im.scale(1024, 1024) if (im is base or 'normal' in im.name.lower() or 'emissive' in im.name.lower()) else im.scale(512, 512)

bpy.ops.object.select_all(action='DESELECT'); me.select_set(True); rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=88,
                          export_skins=True, export_animations=False, export_morph=False, export_yup=True)
import json
json.dump(J, open(OUT.replace('_rig.glb', '_j.json'), 'w'))
result = {'joints': J, 'dress': bool(dress), 'crotch': None if crotch is None else float(crotch), 'filled': filled, 'cloth': cape_n, 'scale': float(s)}
