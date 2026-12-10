# Raven's Creed hero (Bjorn): skin a generated PBR model to the game's bone names.
#
# Input: the textured A-pose GLB from Higgsfield image-to-3D (meshy_v7_image_to_3d, 30k triangles, PBR), made from a
# full-body A-pose reference of the user's Bjorn art. Run in Blender (MifBlender run_python with `file`, or
# `blender --python`) with SRC/OUT set. It welds the UV-split vertices (bone heat needs a connected surface), builds an
# armature whose joints sit on the model, binds with automatic weights, bakes a glow mask for the carved runes into the
# emissive slot, and exports a skinned GLB. Then:
#   npx gltf-transform webp OUT b_webp.glb --quality 82
#   npx gltf-transform meshopt b_webp.glb ../../ravens-creed-web/assets/bjorn.glb --level medium
# The game (src/46-hero3.js) reads the joints back from the skin, so moving a joint here needs no code change.
import bpy, bmesh, numpy as np
from mathutils import Vector

SRC = '/tmp/meshy.glb'
OUT = '/tmp/bjorn_rig.glb'

# joints in the model's Blender space (character faces -Y, left is +X, soles at z = -0.951)
J = {'hips': [0, -0.04, -0.12], 'spine': [0, -0.04, -0.02], 'chest': [0, -0.04, 0.2], 'neck': [0, -0.01, 0.63], 'head': [0, -0.01, 0.75],
     'thL': [0.115, -0.04, -0.17], 'shL': [0.18, -0.04, -0.41], 'ftL': [0.198, -0.05, -0.85],
     'uaL': [0.28, 0.0, 0.52], 'faL': [0.415, -0.02, 0.29], 'hdL': [0.55, -0.115, 0.0]}
for k in list(J):
    if k.endswith('L'):
        x, y, z = J[k]; J[k[:-1] + 'R'] = [-x, y, z]
TAILS = {'hips': 'spine', 'spine': 'chest', 'chest': 'neck', 'neck': 'head', 'thL': 'shL', 'shL': 'ftL', 'uaL': 'faL', 'faL': 'hdL',
         'thR': 'shR', 'shR': 'ftR', 'uaR': 'faR', 'faR': 'hdR'}
PARENTS = {'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'thL': 'hips', 'shL': 'thL', 'ftL': 'shL', 'uaL': 'chest', 'faL': 'uaL',
           'thR': 'hips', 'shR': 'thR', 'ftR': 'shR', 'uaR': 'chest', 'faR': 'uaR'}
ORDER = ['hips', 'spine', 'chest', 'neck', 'head', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'uaR', 'faR']

bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
me = [o for o in bpy.data.objects if o.type == 'MESH'][0]
bm = bmesh.new(); bm.from_mesh(me.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me.data); bm.free()

arm = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm); bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
eb = {}
for n in ORDER:
    b = arm.edit_bones.new(n); b.head = Vector(J[n])
    if n in TAILS: b.tail = Vector(J[TAILS[n]])
    elif n == 'head': b.tail = b.head + Vector((0, 0, 0.2))
    else: b.tail = b.head + Vector((0, -0.17, -0.07))  # feet
    if n.startswith('fa'): b.tail = b.head + (Vector(J['hd' + n[-1]]) - b.head) * 1.25  # forearm covers the hand
    eb[n] = b
for n, p in PARENTS.items(): eb[n].parent = eb[p]
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); me.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')

# rune glow: thin warm strokes brighter than their surroundings, away from the large skin areas
bsdf = [n for n in me.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
img = bsdf.inputs['Base Color'].links[0].from_node.image
px = np.array(img.pixels[:]).reshape(img.size[1], img.size[0], 4)[..., :3]
def box(a, r):
    c = np.cumsum(np.cumsum(np.pad(a, ((r + 1, r), (r + 1, r)), mode='edge'), 0), 1)
    return (c[2 * r + 1:, 2 * r + 1:] - c[:-2 * r - 1, 2 * r + 1:] - c[2 * r + 1:, :-2 * r - 1] + c[:-2 * r - 1, :-2 * r - 1]) / ((2 * r + 1) ** 2)
r, g, b = px[..., 0], px[..., 1], px[..., 2]
lum = px @ np.array([0.3, 0.55, 0.15]); warm = (r - b) / np.maximum(r, 1e-3)
e = np.clip((lum - box(lum, 10) - 0.06) / 0.12, 0, 1) * np.clip((warm - 0.2) / 0.15, 0, 1) * np.clip((r - 0.25) / 0.15, 0, 1)
skin = ((r > 0.6) & (g > 0.45)).astype(float)
e = np.clip(box(e, 1) * ~(box((box(skin, 5) > 0.6).astype(float), 7) > 0.001) * 1.6, 0, 1)
glow = bpy.data.images.new('rune_glow', img.size[0], img.size[1]); a = np.ones((*e.shape, 4), np.float32); a[..., 0] = a[..., 1] = a[..., 2] = e
glow.pixels.foreach_set(a.ravel()); glow.scale(1024, 1024)
tn = me.active_material.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = glow
me.active_material.node_tree.links.new(tn.outputs['Color'], bsdf.inputs['Emission Color'])
for im in bpy.data.images:
    if im is not img and im is not glow and im.size[0] > 1024: im.scale(1024, 1024)  # normal and metal/roughness

bpy.ops.object.select_all(action='DESELECT'); me.select_set(True); rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=86,
                          export_skins=True, export_animations=False, export_morph=False, export_yup=True)
