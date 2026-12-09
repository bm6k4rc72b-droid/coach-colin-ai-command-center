# Night stadium: a lone football under floodlights, volumetric haze, low dolly push. IMAX 1.43:1.
import bpy, math, sys
from mathutils import Vector
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0]; F0 = int(argv[1]); F1 = int(argv[2]); W = int(argv[3]) if len(argv) > 3 else 1920
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE"
e = sc.eevee
e.taa_render_samples = 20; e.use_bloom = True; e.bloom_intensity = 0.03; e.bloom_threshold = 0.9
e.use_volumetric_lights = True; e.volumetric_tile_size = "4"; e.volumetric_samples = 96; e.volumetric_end = 400
e.use_gtao = True; e.use_soft_shadows = True; e.shadow_cube_size = "2048"; e.use_motion_blur = True
sc.render.resolution_x = W; sc.render.resolution_y = round(W / 1.43); sc.render.fps = 24
sc.frame_start, sc.frame_end = 1, 240
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = -0.6
sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 95

def mat(name, base, rough=0.5, emit=None, strength=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*base, 1); b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = strength
    return m

# world: dark navy + volumetric haze
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
nt = w.node_tree; nt.nodes["Background"].inputs[0].default_value = (0.004, 0.006, 0.012, 1); nt.nodes["Background"].inputs[1].default_value = 1
vol = nt.nodes.new("ShaderNodeVolumePrincipled"); vol.inputs["Density"].default_value = 0.004; vol.inputs["Anisotropy"].default_value = 0.55
nt.links.new(vol.outputs[0], nt.nodes["World Output"].inputs["Volume"])

# field with mowing stripes and yard lines
bpy.ops.mesh.primitive_plane_add(size=1); fld = bpy.context.object; fld.scale = (120, 70, 1)
fm = bpy.data.materials.new("turf"); fm.use_nodes = True; n = fm.node_tree.nodes; L = fm.node_tree.links
bs = n["Principled BSDF"]; bs.inputs["Roughness"].default_value = 0.85
tc = n.new("ShaderNodeTexCoord"); sep = n.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sep.inputs[0])
m1 = n.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; m1.inputs[1].default_value = 12; L.new(sep.outputs[0], m1.inputs[0])
fr = n.new("ShaderNodeMath"); fr.operation = "FRACT"; L.new(m1.outputs[0], fr.inputs[0])
st = n.new("ShaderNodeMath"); st.operation = "GREATER_THAN"; st.inputs[1].default_value = 0.5; L.new(fr.outputs[0], st.inputs[0])
ramp = n.new("ShaderNodeMixRGB"); ramp.inputs[1].default_value = (0.012, 0.05, 0.012, 1); ramp.inputs[2].default_value = (0.02, 0.075, 0.02, 1); L.new(st.outputs[0], ramp.inputs[0])
ln = n.new("ShaderNodeMath"); ln.operation = "GREATER_THAN"; ln.inputs[1].default_value = 0.985; L.new(fr.outputs[0], ln.inputs[0])
mx = n.new("ShaderNodeMixRGB"); mx.inputs[2].default_value = (0.75, 0.75, 0.72, 1); L.new(ln.outputs[0], mx.inputs[0]); L.new(ramp.outputs[0], mx.inputs[1])
noise = n.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 900; bump = n.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.25
L.new(noise.outputs[0], bump.inputs["Height"]); L.new(bump.outputs[0], bs.inputs["Normal"]); L.new(mx.outputs[0], bs.inputs["Base Color"])
fld.data.materials.append(fm)

# football: stretched sphere, leather, white stripes, laces
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1, location=(0, 0, 0.0)); fb = bpy.context.object
fb.scale = (0.142, 0.085, 0.085); fb.location = (0, 0, 0.085); fb.rotation_euler = (0, 0, math.radians(-25))
bpy.ops.object.shade_smooth()
fb.data.materials.append(mat("leather", (0.11, 0.035, 0.012), 0.42))
for sx in (-0.09, 0.09):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.062, minor_radius=0.0065, location=(0, 0, 0)); r = bpy.context.object
    r.rotation_euler = (0, math.radians(90), 0); r.location = (sx * 0.95, 0, 0); r.scale = (1, 1.37, 1.37)
    r.data.materials.append(mat("stripe", (0.9, 0.88, 0.82), 0.5)); r.parent = fb; r.matrix_parent_inverse = fb.matrix_world.inverted()
    r.location = fb.matrix_world @ Vector((sx, 0, 0))
for i in range(8):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.045 + i * 0.013, 0, 0.0)); c = bpy.context.object
    pass; c.data.materials.append(mat("lace", (0.92, 0.9, 0.85), 0.6))
    c.parent = fb; c.location = ((-0.32 + i * 0.09), 0, 0.98); c.scale = (0.025, 0.3, 0.06)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.003)); tee = bpy.context.object; tee.scale = (0.05, 0.05, 0.006)
tee.data.materials.append(mat("tee", (0.6, 0.25, 0.04), 0.6))

# stadium bowl silhouettes + floodlight towers
bowl = mat("stands", (0.006, 0.006, 0.009), 0.9)
for k in range(28):
    a = k / 28 * 2 * math.pi
    bpy.ops.mesh.primitive_cube_add(size=1, location=(95 * math.cos(a), 62 * math.sin(a), 9)); s = bpy.context.object
    s.scale = (22, 4, 18); s.rotation_euler = (0, 0, a + math.pi / 2); s.data.materials.append(bowl)
import random; random.seed(4)
dotm = mat("crowdlight", (1, 1, 1), 0.5, emit=(1, 0.95, 0.9), strength=25)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.12); proto = bpy.context.object; proto.data.materials.append(dotm)
for _ in range(900):
    a = random.uniform(0, 2 * math.pi); rr = random.uniform(0.0, 1.0)
    d = bpy.data.objects.new("dot", proto.data); sc.collection.objects.link(d)
    d.location = ((84 - 2 + rr * 8) * math.cos(a), (51 + rr * 8) * math.sin(a), 2 + rr * 15)
proto.location = (0, 0, -50)
lampm = mat("lamp", (1, 1, 1), 0.2, emit=(1, 0.93, 0.82), strength=60)
for (x, y) in [(-70, 55), (-10, 62), (50, 58), (-60, -50), (20, -60)]:
    for r in range(3):
        for q in range(6):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x - 5 + q * 2, y, 31 + r * 1.6)); t = bpy.context.object; t.scale = (1.5, 0.4, 1.2); t.data.materials.append(lampm)
    bpy.ops.object.light_add(type="SPOT", location=(x, y, 32)); sp = bpy.context.object
    sp.data.energy = 110000; sp.data.spot_size = math.radians(24); sp.data.spot_blend = 0.35; sp.data.color = (1, 0.93, 0.82)
    sp.data.shadow_soft_size = 1.5; d = Vector((0, 0, 0)) - sp.location; sp.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
# key spot on the ball (the hero light) and a cool rim
bpy.ops.object.light_add(type="SPOT", location=(3, 6, 14)); k1 = bpy.context.object; k1.data.energy = 6000; k1.data.spot_size = math.radians(9)
k1.data.spot_blend = 0.6; k1.rotation_euler = (Vector((0, 0, 0)) - k1.location).to_track_quat("-Z", "Y").to_euler()
bpy.ops.object.light_add(type="AREA", location=(-1.5, -2.2, 0.6)); rim = bpy.context.object; rim.data.energy = 60; rim.data.color = (0.5, 0.7, 1.0)
rim.rotation_euler = (Vector((0, 0, 0.1)) - rim.location).to_track_quat("-Z", "Y").to_euler()

# camera: ground-level dolly push + slow rise, rack focus onto the ball
bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam
cam.data.lens = 35; cam.data.sensor_width = 70.4; cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = 1.6
tgt = bpy.data.objects.new("tgt", None); sc.collection.objects.link(tgt); tgt.location = (0, 0, 0.09)
tr = cam.constraints.new("TRACK_TO"); tr.target = tgt; tr.track_axis = "TRACK_NEGATIVE_Z"; tr.up_axis = "UP_Y"
cam.data.dof.focus_object = tgt
for f, loc, lens in [(1, (-9.5, -5.2, 1.1), 30), (150, (-2.8, -1.5, 0.45), 40), (240, (-0.8, -0.45, 0.2), 55)]:
    cam.location = loc; cam.keyframe_insert("location", frame=f); cam.data.lens = lens; cam.data.keyframe_insert("lens", frame=f)
tgt.location = (0.6, 0.3, 0.5); tgt.keyframe_insert("location", frame=1)
tgt.location = (0, 0, 0.09); tgt.keyframe_insert("location", frame=200)
for fc in list(cam.animation_data.action.fcurves) + list(tgt.animation_data.action.fcurves):
    for kp in fc.keyframe_points: kp.interpolation = "BEZIER"; kp.easing = "EASE_IN_OUT"

for f in range(F0, F1 + 1):
    sc.frame_set(f); sc.render.filepath = f"{OUT}/{f:04d}.jpg"; bpy.ops.render.render(write_still=True)
