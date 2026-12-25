"""Head-only GLB, Y-up glTF to metric Blender space. No source-project imports."""
import json
import math
import struct
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, Matrix

RES = 768
SPAN = .310


def coordinates(mesh):
    p = np.empty((len(mesh.vertices), 3), 'f')
    mesh.vertices.foreach_get('co', p.ravel())
    return p


def set_coordinates(mesh, points):
    mesh.vertices.foreach_set('co', np.ascontiguousarray(points, 'f').ravel())
    mesh.update()


def check_glb(path):
    # Reject external buffers/textures before passing an untrusted GLB to the importer.
    with path.open('rb') as f:
        magic, version, total, size, chunk = struct.unpack('<4sIII4s', f.read(20))
        if (magic, version, total, chunk) != (b'glTF', 2, path.stat().st_size, b'JSON') or size > 32 << 20:
            raise ValueError('Expected a self-contained GLB 2.0')
        doc = json.loads(f.read(size))
    for group in ('buffers', 'images'):
        if any('uri' in item for item in doc.get(group, [])):
            raise ValueError('Embed all textures and buffers in the GLB first')
    if doc.get('skins') or doc.get('animations') or any(p.get('targets') for m in doc['meshes'] for p in m['primitives']):
        raise ValueError('Provide a static base head, without animation, rig or shape keys')


def import_head(path, yaw, mesh_name=None):
    check_glb(path)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path), import_pack_images=True, merge_vertices=True)
    scene = bpy.context.scene
    meshes = [o for o in scene.objects if o.type == 'MESH' and len(o.data.polygons)]
    if not meshes:
        raise ValueError('The GLB contains no mesh')
    if mesh_name and mesh_name not in {o.name for o in meshes}:
        raise ValueError('Unknown mesh. Choices: ' + ', '.join(o.name for o in meshes))
    head = next((o for o in meshes if o.name == mesh_name), None) or max(meshes, key=lambda o: len(o.data.polygons))
    for o in meshes:
        world = o.matrix_world.copy()
        o.parent = None
        o.data = o.data.copy() if o.data.users > 1 else o.data
        o.data.transform(Matrix.Rotation(math.radians(yaw), 4, 'Z') @ world)
        o.matrix_world = Matrix.Identity(4)
    for o in list(scene.objects):
        if o.type != 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    points = coordinates(head.data)
    center = (points.min(0) + points.max(0)) / 2
    height = float(np.ptp(points[:, 2]))
    if height < 1e-6 or not np.isfinite(points).all():
        raise ValueError('Bad or degenerate head dimensions')
    for o in meshes:
        set_coordinates(o.data, (coordinates(o.data) - center) * (.273 / height))
    for o in meshes:
        o.select_set(o == head)
    bpy.context.view_layer.objects.active = head
    if any(len(f.vertices) != 3 for f in head.data.polygons):
        mod = head.modifiers.new('Triangulate', 'TRIANGULATE')
        bpy.ops.object.modifier_apply(modifier=mod.name)
    scene['head_mesh'] = head.name
    return head


def configure():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 5
    sc.cycles.max_bounces = 3
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.render.use_persistent_data = False
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.render.resolution_percentage = 100
    sc.render.resolution_x = sc.render.resolution_y = RES
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.world = bpy.data.worlds.new('White studio')
    sc.world.use_nodes = True
    nodes = sc.world.node_tree.nodes
    world = nodes.get('Background')
    world.inputs['Color'].default_value = (1, 1, 1, 1)
    ray = nodes.new('ShaderNodeLightPath')
    gain = nodes.new('ShaderNodeMath')
    gain.operation = 'MAXIMUM'
    gain.inputs[1].default_value = .58
    sc.world.node_tree.links.new(ray.outputs['Is Camera Ray'], gain.inputs[0])
    sc.world.node_tree.links.new(gain.outputs[0], world.inputs['Strength'])
    for name, pos, power, scale in [('Key', (-.38, -.55, .47), 3.1, .72),
                                     ('Fill', (.44, -.36, .12), 1.55, .65),
                                     ('Rim', (.14, .32, .43), 4., .42)]:
        data = bpy.data.lights.new(name, 'AREA')
        data.energy, data.shape, data.size = power, 'DISK', scale
        lamp = bpy.data.objects.new(name, data)
        sc.collection.objects.link(lamp)
        lamp.location = pos
        lamp.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    data = bpy.data.cameras.new('Orthographic')
    data.type, data.ortho_scale, data.clip_start = 'ORTHO', SPAN, .005
    cam = bpy.data.objects.new('Front', data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    camera(0)
    return sc


def camera(angle):
    cam = bpy.context.scene.camera
    a = math.radians(angle)
    cam.location = (math.sin(a), -math.cos(a), 0)
    cam.rotation_euler = (-cam.location).to_track_quat('-Z', 'Y').to_euler()


def render(path, size=RES, samples=5):
    sc = bpy.context.scene
    sc.render.filepath = str(path)
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.cycles.samples = samples
    bpy.context.view_layer.update()
    if 'FINISHED' not in bpy.ops.render.render(write_still=True):
        raise RuntimeError('Cycles did not render ' + str(path))


def save(path):
    sc = bpy.context.scene
    sc.render.filepath = '//renders/head.png'
    sc.cycles.samples = 32
    bpy.ops.file.pack_all()
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.region_3d.view_perspective = 'CAMERA'
            space.overlay.show_overlays = False
            space.shading.type = 'SOLID'
            space.shading.color_type = 'TEXTURE'
        if area.type == 'PROPERTIES':
            area.spaces.active.context = 'DATA'
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.preferences.filepaths.file_preview_type = 'NONE'
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True):
        raise RuntimeError('Could not write project')
