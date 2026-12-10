# Raven's Creed: prepare a generated static model (the summoned spirits): keep the biggest mesh, stand it on z = 0,
# scale it to 1 m tall (the game scales it), shrink textures to 1024 and export a GLB. Run: SRC=in.glb OUT=out.glb blender
# --background --python static_prep.py, then gltf-transform webp + meshopt as for char_rig.py.
import bpy, os
from mathutils import Vector
SRC, OUT = os.environ['SRC'], os.environ['OUT']
for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images):
    for d in list(coll): coll.remove(d)
bpy.ops.import_scene.gltf(filepath=SRC)
me = max([o for o in bpy.data.objects if o.type == 'MESH'], key=lambda o: len(o.data.vertices))
for o in list(bpy.data.objects):
    if o is not me: bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = me; me.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
vs = [v.co for v in me.data.vertices]
mn = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))); mx = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
c = (mn + mx) / 2; h = mx.z - mn.z
for v in me.data.vertices: v.co = (v.co - Vector((c.x, c.y, mn.z))) / h
for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, 1024)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=88)
