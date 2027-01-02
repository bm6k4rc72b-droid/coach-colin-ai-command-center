# Mortal Kombat vs Dragon Ball fighters for Last Assize.
# blender -b --factory-startup --python assets/characters/mk-vs-dbz/build_fighters.py
# Optional: ONLY=goku,scorpion blender ...
import bpy, bmesh, math, os, json
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))

BONES = [
    ("root", None, (0, 0, 0), (0, 0, 0.08)),
    ("pelvis", "root", (0, 0, 0.96), (0, 0, 1.06)),
    ("spine_01", "pelvis", (0, 0, 1.06), (0, 0, 1.18)),
    ("spine_02", "spine_01", (0, 0, 1.18), (0, 0, 1.32)),
    ("spine_03", "spine_02", (0, 0, 1.32), (0, 0, 1.48)),
    ("neck_01", "spine_03", (0, 0, 1.48), (0, 0, 1.58)),
    ("head", "neck_01", (0, 0, 1.58), (0, 0, 1.74)),
    ("clavicle_l", "spine_03", (0.04, 0, 1.46), (0.16, 0, 1.46)),
    ("upperarm_l", "clavicle_l", (0.16, 0, 1.46), (0.44, 0, 1.46)),
    ("lowerarm_l", "upperarm_l", (0.44, 0, 1.46), (0.70, 0, 1.46)),
    ("hand_l", "lowerarm_l", (0.70, 0, 1.46), (0.80, 0, 1.46)),
    ("clavicle_r", "spine_03", (-0.04, 0, 1.46), (-0.16, 0, 1.46)),
    ("upperarm_r", "clavicle_r", (-0.16, 0, 1.46), (-0.44, 0, 1.46)),
    ("lowerarm_r", "upperarm_r", (-0.44, 0, 1.46), (-0.70, 0, 1.46)),
    ("hand_r", "lowerarm_r", (-0.70, 0, 1.46), (-0.80, 0, 1.46)),
    ("thigh_l", "pelvis", (0.10, 0, 0.96), (0.10, 0, 0.52)),
    ("calf_l", "thigh_l", (0.10, 0, 0.52), (0.10, 0, 0.10)),
    ("foot_l", "calf_l", (0.10, 0, 0.10), (0.10, -0.14, 0.04)),
    ("ball_l", "foot_l", (0.10, -0.14, 0.04), (0.10, -0.22, 0.03)),
    ("thigh_r", "pelvis", (-0.10, 0, 0.96), (-0.10, 0, 0.52)),
    ("calf_r", "thigh_r", (-0.10, 0, 0.52), (-0.10, 0, 0.10)),
    ("foot_r", "calf_r", (-0.10, 0, 0.10), (-0.10, -0.14, 0.04)),
    ("ball_r", "foot_r", (-0.10, -0.14, 0.04), (-0.10, -0.22, 0.03)),
]
for side, sx in (("l", 1), ("r", -1)):
    BONES += [
        (f"thumb_01_{side}", f"hand_{side}", (sx * 0.74, -0.03, 1.44), (sx * 0.77, -0.07, 1.41)),
        (f"index_01_{side}", f"hand_{side}", (sx * 0.80, -0.02, 1.47), (sx * 0.86, -0.02, 1.47)),
        (f"middle_01_{side}", f"hand_{side}", (sx * 0.80, 0.00, 1.46), (sx * 0.87, 0.00, 1.46)),
        (f"ring_01_{side}", f"hand_{side}", (sx * 0.80, 0.02, 1.45), (sx * 0.86, 0.02, 1.45)),
        (f"pinky_01_{side}", f"hand_{side}", (sx * 0.79, 0.04, 1.44), (sx * 0.84, 0.04, 1.44)),
    ]

# Fan-project likenesses. Colours and silhouettes follow the source costumes.
CAST = {
    "scorpion": dict(skin=(0.55, 0.36, 0.24), cloth=(0.78, 0.58, 0.08), pants=(0.05, 0.05, 0.05), trim=(0.08, 0.07, 0.06), hair=(0.04, 0.03, 0.03), eye=(0.15, 0.1, 0.06), style="ninja", mask=1, hood=1, bulk=1.04, tall=1.00, muscle=1.12, hairk="none", shoulder=1),
    "subzero": dict(skin=(0.72, 0.56, 0.46), cloth=(0.12, 0.28, 0.62), pants=(0.08, 0.12, 0.22), trim=(0.55, 0.75, 0.9), hair=(0.08, 0.08, 0.1), eye=(0.25, 0.4, 0.55), style="ninja", mask=1, hood=1, bulk=1.06, tall=1.01, muscle=1.14, hairk="none", shoulder=1),
    "raiden": dict(skin=(0.78, 0.62, 0.48), cloth=(0.86, 0.88, 0.92), pants=(0.18, 0.28, 0.55), trim=(0.2, 0.35, 0.7), hair=(0.9, 0.9, 0.92), eye=(0.7, 0.85, 1.0), style="robe", mask=0, hood=0, bulk=1.08, tall=1.06, muscle=1.05, hairk="short", hat=1, cape=0, glow=1),
    "liukang": dict(skin=(0.76, 0.54, 0.36), cloth=(0.62, 0.08, 0.08), pants=(0.08, 0.07, 0.07), trim=(0.85, 0.7, 0.2), hair=(0.05, 0.04, 0.03), eye=(0.2, 0.12, 0.08), style="wrap", mask=0, hood=0, bulk=1.02, tall=1.00, muscle=1.16, hairk="short", band=1),
    "kitana": dict(skin=(0.8, 0.62, 0.5), cloth=(0.12, 0.22, 0.55), pants=(0.08, 0.1, 0.18), trim=(0.7, 0.75, 0.85), hair=(0.05, 0.04, 0.05), eye=(0.25, 0.18, 0.16), style="wrap", mask=1, hood=0, bulk=0.90, tall=0.98, muscle=0.95, hairk="pony"),
    "shaokahn": dict(skin=(0.5, 0.36, 0.26), cloth=(0.12, 0.1, 0.1), pants=(0.1, 0.08, 0.08), trim=(0.55, 0.42, 0.16), hair=(0.04, 0.03, 0.03), eye=(0.7, 0.15, 0.08), style="armor", mask=0, hood=0, bulk=1.28, tall=1.14, muscle=1.35, hairk="none", helm=1, cape=1),
    "goku": dict(skin=(0.86, 0.64, 0.44), cloth=(0.9, 0.38, 0.08), pants=(0.9, 0.38, 0.08), trim=(0.1, 0.22, 0.55), hair=(0.04, 0.03, 0.03), eye=(0.15, 0.1, 0.08), style="gi", mask=0, hood=0, bulk=1.10, tall=1.03, muscle=1.32, hairk="goku", undershirt=1),
    "vegeta": dict(skin=(0.84, 0.62, 0.42), cloth=(0.12, 0.22, 0.55), pants=(0.12, 0.22, 0.55), trim=(0.9, 0.9, 0.92), hair=(0.04, 0.03, 0.03), eye=(0.12, 0.1, 0.14), style="armor", mask=0, hood=0, bulk=1.08, tall=0.98, muscle=1.30, hairk="vegeta", gloves=1),
    "piccolo": dict(skin=(0.28, 0.52, 0.26), cloth=(0.42, 0.18, 0.5), pants=(0.42, 0.18, 0.5), trim=(0.85, 0.85, 0.88), hair=(0.22, 0.4, 0.2), eye=(0.08, 0.08, 0.06), style="gi", mask=0, hood=0, bulk=1.06, tall=1.10, muscle=1.16, hairk="none", antenna=1, cape=1, turban=1, ears=1),
    "gohan": dict(skin=(0.88, 0.66, 0.46), cloth=(0.88, 0.4, 0.1), pants=(0.88, 0.4, 0.1), trim=(0.12, 0.24, 0.55), hair=(0.05, 0.04, 0.03), eye=(0.16, 0.1, 0.08), style="gi", mask=0, hood=0, bulk=0.96, tall=0.94, muscle=1.12, hairk="gohan", undershirt=1),
    "frieza": dict(skin=(0.92, 0.9, 0.9), cloth=(0.55, 0.22, 0.62), pants=(0.92, 0.9, 0.9), trim=(0.45, 0.16, 0.55), hair=(0.55, 0.22, 0.62), eye=(0.7, 0.12, 0.16), style="bio", mask=0, hood=0, bulk=0.92, tall=0.96, muscle=0.92, hairk="none", frieza=1, tail=1),
    "cell": dict(skin=(0.42, 0.62, 0.28), cloth=(0.18, 0.32, 0.16), pants=(0.18, 0.32, 0.16), trim=(0.08, 0.08, 0.08), hair=(0.35, 0.5, 0.22), eye=(0.55, 0.12, 0.1), style="bio", mask=0, hood=0, bulk=1.14, tall=1.10, muscle=1.22, hairk="none", spots=1, crown=1, wings=1),
}


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.images):
        for b in list(block):
            block.remove(b)


def clamp(v):
    return 0.0 if v < 0 else 1.0 if v > 1 else v


def noise_image(name, base, amp, size=256, scale=0.11):
    img = bpy.data.images.new(name, size, size, alpha=False)
    px = [0.0] * (size * size * 4)
    for y in range(size):
        for x in range(size):
            n = math.sin(x * scale) * math.cos(y * scale * 0.8)
            n += 0.5 * math.sin((x + y) * scale * 1.7)
            n += 0.25 * math.sin(x * scale * 3.1 + y * scale * 2.4)
            i = (y * size + x) * 4
            px[i] = clamp(base[0] + n * amp)
            px[i + 1] = clamp(base[1] + n * amp * 0.85)
            px[i + 2] = clamp(base[2] + n * amp * 0.7)
            px[i + 3] = 1.0
    img.pixels = px
    img.pack()
    return img


def mat(name, color, rough=0.5, metal=0.0, amp=0.04, emit=0.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    n = nt.nodes["Principled BSDF"]
    n.inputs["Roughness"].default_value = rough
    n.inputs["Metallic"].default_value = metal
    img = noise_image(name + "Tex", color, amp)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nt.links.new(tex.outputs["Color"], n.inputs["Base Color"])
    if emit:
        n.inputs["Emission Color"].default_value = (*color, 1)
        n.inputs["Emission Strength"].default_value = emit
    return m


def add_armature(bulk, tall):
    arm = bpy.data.armatures.new("Armature")
    obj = bpy.data.objects.new("Armature", arm)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    made = {}
    sc = Vector((bulk, bulk, tall))
    for name, parent, head, tail in BONES:
        b = arm.edit_bones.new(name)
        b.head = Vector(head) * sc
        b.tail = Vector(tail) * sc
        if parent:
            b.parent = made[parent]
        made[name] = b
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def tube(bm, a, b, r0, r1, segs=18, rings=8, bulge=0.0):
    a, b = Vector(a), Vector(b)
    d = b - a
    z = d.normalized()
    x = z.cross(Vector((0, 0, 1)))
    if x.length < 0.1:
        x = z.cross(Vector((0, 1, 0)))
    x.normalize()
    y = z.cross(x).normalized()
    grid = []
    for i in range(rings + 1):
        t = i / rings
        c = a.lerp(b, t)
        r = (r0 + (r1 - r0) * t) * (1 + bulge * math.sin(t * math.pi))
        ring = []
        for k in range(segs):
            ang = k / segs * math.tau
            ring.append(bm.verts.new(c + (x * math.cos(ang) + y * math.sin(ang)) * r))
        grid.append(ring)
    for i in range(rings):
        for k in range(segs):
            bm.faces.new((grid[i][k], grid[i][(k + 1) % segs], grid[i + 1][(k + 1) % segs], grid[i + 1][k]))
    bm.faces.new(list(reversed(grid[0])))
    bm.faces.new(grid[-1])


def sphere(bm, c, r, u=16, v=12, scale=(1, 1, 1)):
    ret = bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    bmesh.ops.scale(bm, verts=ret["verts"], vec=Vector(scale))
    bmesh.ops.translate(bm, verts=ret["verts"], vec=Vector(c))
    return ret["verts"]


def mesh_obj(name, bm, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if material:
        ob.data.materials.append(material)
    return ob


def tris_of(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def build_body(spec):
    b, t, m = spec["bulk"], spec["tall"], spec["muscle"]
    bm = bmesh.new()
    # pelvis, waist, ribcage, chest
    tube(bm, (0, 0, 0.90 * t), (0, 0, 1.08 * t), 0.145 * b, 0.125 * b, 22, 7, 0.05)
    tube(bm, (0, 0, 1.06 * t), (0, 0, 1.28 * t), 0.125 * b, 0.155 * b * (0.9 + 0.1 * m), 22, 8, 0.04)
    tube(bm, (0, 0, 1.26 * t), (0, 0, 1.48 * t), 0.15 * b, 0.185 * b * m, 22, 8, 0.06 * m)
    tube(bm, (0, 0, 1.46 * t), (0, 0, 1.57 * t), 0.07 * b, 0.055 * b, 16, 4)
    # muscle masses
    for sx in (1, -1):
        sphere(bm, (sx * 0.075 * b, -0.07, 1.34 * t), 0.07 * m, 14, 10, (1.15, 0.7, 0.85))  # pec
        sphere(bm, (sx * 0.18 * b, 0.0, 1.46 * t), 0.07 * m, 12, 8, (1.1, 0.9, 0.9))  # delt
        sphere(bm, (sx * 0.11, 0.06, 0.98 * t), 0.07, 12, 8, (1, 0.8, 0.9))  # glute
        sphere(bm, (sx * 0.10, -0.02, 0.72 * t), 0.055 * m, 12, 8, (0.9, 0.8, 1.3))  # quad
        sphere(bm, (sx * 0.10, 0.03, 0.32 * t), 0.045, 10, 8, (0.85, 0.8, 1.2))  # calf
    for i, z in enumerate((1.22, 1.16, 1.10)):
        for sx in (1, -1):
            sphere(bm, (sx * 0.035, -0.09, z * t), 0.028, 10, 8, (1.1, 0.55, 0.7))  # abs
    sphere(bm, (0, 0.02, 1.50 * t), 0.06, 12, 8, (1.6, 0.7, 0.6))  # traps
    for sx in (1, -1):
        tube(bm, (sx * 0.18 * b, 0, 1.46 * t), (sx * 0.44 * b, 0, 1.46 * t), 0.062 * b * m, 0.05 * b, 16, 8, 0.16 * m)
        sphere(bm, (sx * 0.32 * b, -0.02, 1.46 * t), 0.05 * m, 12, 8, (1.3, 0.8, 0.8))  # biceps
        tube(bm, (sx * 0.44 * b, 0, 1.46 * t), (sx * 0.70 * b, 0, 1.46 * t), 0.048 * b, 0.036 * b, 14, 7, 0.08)
        sphere(bm, (sx * 0.76 * b, -0.01, 1.45 * t), 0.04 * b, 12, 8, (1.15, 0.65, 0.75))
        for fy in (-0.028, -0.01, 0.01, 0.028):
            tube(bm, (sx * 0.79 * b, fy, 1.45 * t), (sx * 0.90 * b, fy, 1.445 * t), 0.01, 0.007, 8, 3)
        tube(bm, (sx * 0.745 * b, -0.03, 1.44 * t), (sx * 0.80 * b, -0.07, 1.41 * t), 0.012, 0.008, 8, 3)
        tube(bm, (sx * 0.10, 0, 0.94 * t), (sx * 0.10, 0, 0.52 * t), 0.082 * b * m, 0.06 * b, 16, 8, 0.12 * m)
        tube(bm, (sx * 0.10, 0, 0.52 * t), (sx * 0.10, 0.01, 0.12), 0.056 * b, 0.042 * b, 14, 7, 0.1)
        tube(bm, (sx * 0.10, 0.02, 0.08), (sx * 0.10, -0.16, 0.035), 0.044, 0.034, 12, 4)
    body = mesh_obj("Body", bm, mat("Skin", spec["skin"], 0.48, 0.0, 0.035))
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    rem = body.modifiers.new("Remesh", "REMESH")
    rem.mode = "VOXEL"
    rem.voxel_size = 0.010
    bpy.ops.object.modifier_apply(modifier="Remesh")
    sm = body.modifiers.new("Smooth", "SMOOTH")
    sm.factor = 0.35
    sm.iterations = 2
    bpy.ops.object.modifier_apply(modifier="Smooth")
    bpy.ops.object.shade_smooth()
    return body


def sculpt_head(verts, tall, spec):
    hz = 1.665 * tall
    for v in verts:
        p = v.co
        lx, ly, lz = p.x, p.y + 0.005, p.z - hz
        # jaw and chin
        if lz < -0.02:
            p.x *= 0.84 + 0.1 * max(0.0, lz + 0.12)
        if abs(lx) < 0.04 and lz < -0.075 and ly < -0.02:
            p.y -= 0.016
            p.z -= 0.01
        if p.y < 0.02 and 1.54 * tall < p.z < 1.78 * tall:
            for sx in (1, -1):
                dx, dz = lx - sx * 0.038, lz - 0.012
                d = math.sqrt(dx * dx + dz * dz)
                if d < 0.032 and ly < -0.04:
                    p.y += (0.032 - d) * 0.85
            if abs(lx) < 0.022 and -0.01 < lz < 0.04 and ly < -0.05:
                p.y -= 0.038 * (1 - abs(lx) / 0.022)
            if abs(lx) < 0.02 and -0.05 < lz < -0.012 and ly < -0.06:
                p.y -= 0.02
                p.z -= 0.006
            if 0.018 < lz < 0.055 and abs(lx) < 0.075 and ly < -0.035:
                p.y -= 0.014
            if 0.028 < abs(lx) < 0.078 and -0.03 < lz < 0.025 and ly < -0.04:
                p.y -= 0.01
            if abs(lx) < 0.034 and -0.072 < lz < -0.04 and ly < -0.05:
                p.y -= 0.016
                if lz > -0.056:
                    p.z += 0.003
        if abs(lx) > 0.085 and -0.02 < lz < 0.045:
            p.x += math.copysign(0.02 if not spec.get("ears") else 0.034, lx)
            if spec.get("ears"):
                p.z += 0.012
        if spec.get("frieza") and lz > 0.04:
            p.z += 0.03
            p.x *= 0.9
        if spec.get("frieza") and abs(lx) < 0.03 and -0.06 < lz < -0.03 and ly < -0.05:
            p.y -= 0.006


def build_head(spec):
    t = spec["tall"]
    bm = bmesh.new()
    head = sphere(bm, (0, -0.005, 1.665 * t), 0.12, 36, 26, (0.94, 1.04, 1.14))
    sculpt_head(head, t, spec)
    for sx in (1, -1):
        sphere(bm, (sx * 0.108, 0.0, 1.658 * t), 0.028, 14, 10, (0.42, 0.7, 1.15))
        if spec.get("ears"):
            sphere(bm, (sx * 0.125, 0.0, 1.69 * t), 0.034, 12, 8, (0.32, 0.48, 1.55))
    if spec.get("frieza"):
        sphere(bm, (0, 0.02, 1.78 * t), 0.05, 12, 8, (0.7, 0.8, 1.3))
    if spec.get("crown"):
        for sx, zz in ((0, 1.82), (0.06, 1.78), (-0.06, 1.78)):
            sphere(bm, (sx, 0.0, zz * t), 0.035, 10, 8, (0.7, 0.7, 1.4))
    ob = mesh_obj("Head", bm, mat("SkinHead", spec["skin"], 0.42, 0.0, 0.03))
    bpy.context.view_layer.objects.active = ob
    sub = ob.modifiers.new("Sub", "SUBSURF")
    sub.levels = 1
    bpy.ops.object.modifier_apply(modifier="Sub")
    bpy.ops.object.shade_smooth()
    return ob


def cloth_body(src, name, material, drop, inflate=0.014, folds=0.005):
    bm = bmesh.new()
    bm.from_mesh(src.data)
    bm.normal_update()
    for v in bm.verts:
        n = v.normal.normalized() if v.normal.length > 1e-6 else Vector((0, 0, 1))
        v.co += n * (inflate + math.sin(v.co.z * 28 + v.co.x * 10) * folds)
    faces = [f for f in bm.faces if drop(f.calc_center_median())]
    if faces:
        bmesh.ops.delete(bm, geom=faces, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    if not bm.faces:
        bm.free()
        return None
    ob = mesh_obj(name, bm, material)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.shade_smooth()
    return ob


def cloth_tube(name, a, c, r0, r1, material, folds=0.0, segs=20):
    bm = bmesh.new()
    tube(bm, a, c, r0, r1, segs, 10, 0.02)
    if folds:
        for v in bm.verts:
            v.co.x += math.sin(v.co.z * 26 + v.co.y * 4) * folds
            v.co.y += math.cos(v.co.z * 20 + v.co.x * 6) * folds * 0.7
    ob = mesh_obj(name, bm, material)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.shade_smooth()
    return ob


def spike(name, loc, depth, radius, material, tilt=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=radius, radius2=0.006, depth=depth)
    ob = mesh_obj(name, bm, material)
    ob.location = loc
    ob.rotation_euler = tilt
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.shade_smooth()
    return ob


def build_costume(spec, body):
    b, t = spec["bulk"], spec["tall"]
    cloth = mat("Cloth", spec["cloth"], 0.7, 0.0, 0.05)
    pants_m = mat("Pants", spec.get("pants", spec["cloth"]), 0.68, 0.0, 0.045)
    trim = mat("Trim", spec["trim"], 0.4, 0.15 if spec["style"] == "armor" else 0.0, 0.03)
    under = mat("Under", spec["trim"], 0.55, 0.0, 0.03)
    boot_col = spec["skin"] if spec.get("frieza") else ((0.08, 0.16, 0.42) if spec["style"] == "gi" else (0.06, 0.05, 0.05))
    boot_m = mat("Boot", boot_col, 0.38, 0.04, 0.02)
    objs = []
    # One fitted suit copied from the sculpted body, open at the head and hands.
    suit_m = mat("Suit", spec["skin"], 0.46, 0.0, 0.03) if spec.get("frieza") else (cloth if spec["style"] != "armor" else mat("Suit", spec["cloth"], 0.55, 0.05, 0.03))
    bare_arms = spec["style"] in ("gi", "wrap") or spec.get("frieza")
    suit = cloth_body(body, "Suit", suit_m, lambda p: p.z > 1.52 * t or abs(p.x) > (0.34 * b if bare_arms else 0.74 * b) or p.z < 0.90 * t, 0.016, 0.005)
    if suit:
        objs.append(suit)
    if spec.get("undershirt"):
        u = cloth_body(body, "Undershirt", under, lambda p: not (1.32 * t < p.z < 1.52 * t and abs(p.x) < 0.16 * b), 0.02, 0.002)
        if u:
            objs.append(u)
        # short orange sleeves over the blue undershirt
        for sx in (1, -1):
            gs = cloth_tube("GiSleeve", (sx * 0.17 * b, 0, 1.46 * t), (sx * 0.32 * b, 0, 1.46 * t), 0.09 * b, 0.08 * b, cloth, 0.004)
            objs.append(gs)
    pants = cloth_body(body, "Pants", pants_m, lambda p: p.z > 1.06 * t or p.z < 0.28 or abs(p.x) > 0.30 * b, 0.02, 0.007)
    if pants:
        objs.append(pants)
    boots = cloth_body(body, "Boots", boot_m, lambda p: p.z > 0.32 or abs(p.x) > 0.28 * b, 0.018, 0.002)
    if boots:
        objs.append(boots)
    for sx in (1, -1):
        objs.append(cloth_tube("Wrist", (sx * 0.58 * b, 0, 1.46 * t), (sx * 0.70 * b, 0, 1.46 * t), 0.05 * b, 0.046 * b, trim))
        if spec.get("gloves"):
            objs.append(cloth_tube("Glove", (sx * 0.68 * b, 0, 1.46 * t), (sx * 0.82 * b, 0, 1.45 * t), 0.044, 0.036, trim))
    objs.append(cloth_tube("Belt", (0, 0, 0.98 * t), (0, 0, 1.08 * t), 0.19 * b, 0.185 * b, under if spec["style"] == "gi" else trim))
    if spec["style"] == "gi":
        # open gi front: two flaps
        for sx in (1, -1):
            bm = bmesh.new()
            bmesh.ops.create_grid(bm, x_segments=4, y_segments=8, size=1)
            for v in bm.verts:
                v.co.x = sx * (0.04 + (v.co.x + 0.5) * 0.12) * b
                v.co.y = -0.16 - abs(v.co.x) * 0.05
                v.co.z = 1.08 * t + (v.co.y and 0) + (v.co.z + 0.5) * 0.32 * t
                v.co.y += math.sin(v.co.z * 14) * 0.008
            objs.append(mesh_obj("GiFlap", bm, cloth))
    if spec["style"] == "armor" or spec.get("helm"):
        bm = bmesh.new()
        # chest plate, not a raw cube
        sphere(bm, (0, -0.06, 1.30 * t), 0.18, 16, 12, (1.45 * b, 0.75, 1.2))
        objs.append(mesh_obj("Armor", bm, mat("Armor", spec["trim"], 0.28, 0.55, 0.02)))
        for sx in (1, -1):
            bm = bmesh.new()
            sphere(bm, (sx * 0.20 * b, 0, 1.47 * t), 0.09, 14, 10, (1.15, 0.9, 0.8))
            objs.append(mesh_obj("Pauldron", bm, mat("Armor2", spec["trim"], 0.28, 0.5, 0.02)))
    if spec.get("shoulder"):
        for sx in (1, -1):
            bm = bmesh.new()
            sphere(bm, (sx * 0.18 * b, 0, 1.47 * t), 0.075, 12, 8)
            objs.append(mesh_obj("Pad", bm, cloth))
    if spec.get("hood"):
        bm = bmesh.new()
        sphere(bm, (0, 0.03, 1.70 * t), 0.13, 18, 12, (1.02, 1.08, 0.95))
        # open the face
        kill = [v for v in bm.verts if v.co.y < -0.04 and v.co.z < 1.72 * t]
        bmesh.ops.delete(bm, geom=kill, context="VERTS")
        objs.append(mesh_obj("Hood", bm, mat("Hood", spec["pants"], 0.65, 0.0, 0.03)))
    if spec.get("mask"):
        bm = bmesh.new()
        sphere(bm, (0, -0.07, 1.62 * t), 0.09, 14, 10, (1.05, 0.55, 0.7))
        objs.append(mesh_obj("Mask", bm, mat("Mask", spec["cloth"] if spec["style"] == "ninja" else (0.08, 0.08, 0.1), 0.55, 0.0, 0.02)))
    if spec.get("hat"):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.22, radius2=0.015, depth=0.18)
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, 0, 1.84 * t)))
        objs.append(mesh_obj("Hat", bm, trim))
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.24, radius2=0.24, depth=0.02)
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, 0, 1.75 * t)))
        objs.append(mesh_obj("HatBrim", bm, trim))
    if spec.get("helm"):
        bm = bmesh.new()
        sphere(bm, (0, 0.01, 1.72 * t), 0.145, 18, 12, (1.05, 1.1, 0.95))
        kill = [v for v in bm.verts if v.co.y < -0.06 and 1.60 * t < v.co.z < 1.70 * t]
        bmesh.ops.delete(bm, geom=kill, context="VERTS")
        objs.append(mesh_obj("Helm", bm, mat("Helm", (0.45, 0.42, 0.38), 0.3, 0.65, 0.02)))
        # skull brow
        bm = bmesh.new()
        sphere(bm, (0, -0.08, 1.74 * t), 0.06, 10, 8, (1.4, 0.5, 0.6))
        objs.append(mesh_obj("HelmBrow", bm, mat("Bone", (0.75, 0.7, 0.6), 0.4, 0.05, 0.02)))
    if spec.get("turban"):
        bm = bmesh.new()
        sphere(bm, (0, 0.01, 1.74 * t), 0.135, 16, 12, (1.08, 1.12, 0.72))
        objs.append(mesh_obj("Turban", bm, mat("Turban", (0.9, 0.9, 0.92), 0.55, 0.0, 0.02)))
    if spec.get("cape"):
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=10, y_segments=14, size=1)
        for v in bm.verts:
            v.co.x *= 0.26 * b
            v.co.z = 1.40 * t - (v.co.y + 0.5) * 0.7 * t
            v.co.y = 0.12 + math.sin(v.co.z * 8) * 0.02 + (v.co.x * v.co.x) * 0.15
        objs.append(mesh_obj("Cape", bm, cloth))
    if spec.get("band"):
        objs.append(cloth_tube("Band", (0, 0, 1.70 * t), (0, 0, 1.745 * t), 0.118, 0.118, trim))
        # trailing band tails
        objs.append(cloth_tube("BandTail", (0.02, 0.08, 1.70 * t), (0.04, 0.22, 1.52 * t), 0.02, 0.012, trim))
    if spec.get("frieza"):
        # purple bio-gems
        gem = mat("Gem", (0.48, 0.16, 0.58), 0.25, 0.2, 0.02)
        for loc, sc in (((0, -0.08, 1.28 * t), (1.2, 0.4, 0.8)), ((0.12, -0.02, 1.46 * t), (1, 0.6, 0.7)), ((-0.12, -0.02, 1.46 * t), (1, 0.6, 0.7)), ((0, -0.06, 1.72 * t), (1.1, 0.4, 0.6))):
            bm = bmesh.new()
            sphere(bm, loc, 0.05, 12, 8, sc)
            objs.append(mesh_obj("Gem", bm, gem))
    if spec.get("tail"):
        objs.append(cloth_tube("Tail", (0, 0.08, 0.95 * t), (0.05, 0.42, 0.55 * t), 0.035, 0.012, mat("Tail", spec["skin"], 0.4, 0.0, 0.02)))
    if spec.get("wings"):
        for sx in (1, -1):
            bm = bmesh.new()
            bmesh.ops.create_grid(bm, x_segments=4, y_segments=6, size=1)
            for v in bm.verts:
                v.co.x = sx * (0.08 + (v.co.x + 0.5) * 0.28)
                v.co.y = 0.1 + (v.co.y + 0.5) * 0.02
                v.co.z = 1.25 * t + v.co.z * 0.22
            objs.append(mesh_obj("Wing", bm, mat("Wing", (0.15, 0.12, 0.1), 0.45, 0.1, 0.02)))
    # eyes sit in the sockets
    eye_m = mat("Eye", (0.95, 0.95, 0.93), 0.12, 0.0, 0.0)
    iris_m = mat("Iris", spec["eye"], 0.18, 0.0, 0.0, emit=0.4 if spec.get("glow") else 0.0)
    pupil_m = mat("Pupil", (0.02, 0.02, 0.02), 0.2, 0.0, 0.0)
    for sx in (1, -1):
        bm = bmesh.new()
        sphere(bm, (sx * 0.037, -0.108, 1.676 * t), 0.02, 16, 12, (1.05, 0.72, 0.85))
        objs.append(mesh_obj("Eye", bm, eye_m))
        bm = bmesh.new()
        sphere(bm, (sx * 0.037, -0.122, 1.676 * t), 0.011, 12, 8)
        objs.append(mesh_obj("Iris", bm, iris_m))
        bm = bmesh.new()
        sphere(bm, (sx * 0.037, -0.13, 1.676 * t), 0.0055, 10, 8)
        objs.append(mesh_obj("Pupil", bm, pupil_m))
        # brow ridge
        bm = bmesh.new()
        sphere(bm, (sx * 0.038, -0.1, 1.702 * t), 0.016, 10, 6, (1.6, 0.45, 0.35))
        objs.append(mesh_obj("Brow", bm, mat("Brow", spec["hair"] if not spec.get("frieza") else (0.45, 0.16, 0.5), 0.45, 0.0, 0.01)))
    hairm = mat("Hair", spec["hair"], 0.38, 0.0, 0.03)
    hk = spec["hairk"]
    if hk != "none" and not spec.get("hood") and not spec.get("helm") and not spec.get("turban") and not spec.get("hat"):
        bm = bmesh.new()
        sphere(bm, (0, 0.02, 1.71 * t), 0.108, 16, 12, (1.02, 1.05, 0.78))
        objs.append(mesh_obj("Hair", bm, hairm))
    if hk in ("goku", "gohan", "spike"):
        spikes = [
            (0.00, 0.02, 1.82, 0.32, 0.07, (0.08, 0, 0)),
            (0.07, 0.00, 1.80, 0.28, 0.062, (0.16, 0.4, 0)),
            (-0.07, 0.00, 1.80, 0.28, 0.062, (0.16, -0.4, 0)),
            (0.035, -0.07, 1.78, 0.22, 0.05, (-0.55, 0.18, 0)),
            (-0.035, -0.07, 1.78, 0.22, 0.05, (-0.55, -0.18, 0)),
            (0.00, 0.09, 1.80, 0.28, 0.058, (0.55, 0, 0)),
            (0.10, 0.04, 1.74, 0.22, 0.05, (0.22, 0.85, 0)),
            (-0.10, 0.04, 1.74, 0.22, 0.05, (0.22, -0.85, 0)),
            (0.025, 0.05, 1.88, 0.24, 0.048, (0.05, 0.12, 0)),
            (-0.03, 0.05, 1.87, 0.23, 0.048, (0.05, -0.12, 0)),
            (0.055, -0.02, 1.86, 0.2, 0.042, (-0.2, 0.28, 0)),
            (-0.055, -0.02, 1.86, 0.2, 0.042, (-0.2, -0.28, 0)),
            (0.00, -0.04, 1.84, 0.18, 0.04, (-0.35, 0, 0)),
            (0.08, 0.08, 1.78, 0.18, 0.04, (0.4, 0.5, 0)),
            (-0.08, 0.08, 1.78, 0.18, 0.04, (0.4, -0.5, 0)),
        ]
        if hk == "gohan":
            spikes = spikes[:8]
        for i, (x, y, z, h, r, tilt) in enumerate(spikes):
            objs.append(spike("Hair", (x, y, z * t), h, r, hairm, tilt))
    if hk == "vegeta":
        bm = bmesh.new()
        sphere(bm, (0, 0.0, 1.74 * t), 0.1, 14, 10, (1.05, 0.9, 0.7))
        objs.append(mesh_obj("Hair", bm, hairm))
        for i, (x, y, z, h, tilt) in enumerate((
            (0.0, -0.04, 1.80, 0.16, (-0.7, 0, 0)),
            (0.04, 0.0, 1.82, 0.2, (0.1, 0.2, 0)),
            (-0.04, 0.0, 1.82, 0.2, (0.1, -0.2, 0)),
            (0.0, 0.04, 1.84, 0.18, (0.3, 0, 0)),
            (0.07, 0.02, 1.78, 0.14, (0.2, 0.6, 0)),
            (-0.07, 0.02, 1.78, 0.14, (0.2, -0.6, 0)),
            (0.0, -0.07, 1.74, 0.1, (-1.0, 0, 0)),
        )):
            objs.append(spike("Hair", (x, y, z * t), h, 0.032, hairm, tilt))
    if hk == "pony":
        objs.append(cloth_tube("Pony", (0, 0.08, 1.70 * t), (0, 0.12, 1.28 * t), 0.05, 0.028, hairm, 0.004))
        bm = bmesh.new()
        sphere(bm, (0, 0.02, 1.72 * t), 0.11, 14, 10, (1, 1.05, 0.8))
        objs.append(mesh_obj("Hair", bm, hairm))
    if hk == "short":
        bm = bmesh.new()
        sphere(bm, (0, 0.015, 1.71 * t), 0.11, 14, 10, (1, 1.02, 0.72))
        objs.append(mesh_obj("Hair", bm, hairm))
    if spec.get("antenna"):
        for sx in (1, -1):
            objs.append(cloth_tube("Antenna", (sx * 0.03, -0.02, 1.78 * t), (sx * 0.045, -0.05, 1.98 * t), 0.012, 0.007, mat("Ant", spec["skin"], 0.4, 0.0, 0.02)))
    if spec.get("spots"):
        bm = bmesh.new()
        for i in range(18):
            ang = i * 0.85
            sphere(bm, (math.sin(ang) * 0.14 * b, math.cos(ang) * 0.1, 1.05 * t + (i % 6) * 0.07), 0.024, 8, 6)
        objs.append(mesh_obj("Spots", bm, mat("Spot", (0.06, 0.07, 0.05), 0.5, 0.0, 0.01)))
    return objs


def unwrap(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    try:
        bpy.ops.uv.smart_project(angle_limit=66, island_margin=0.02)
    except Exception:
        pass
    bpy.ops.object.mode_set(mode="OBJECT")


def weight(arm, meshes):
    for m in meshes:
        unwrap(m)
        bpy.ops.object.select_all(action="DESELECT")
        m.select_set(True)
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        try:
            bpy.ops.object.parent_set(type="ARMATURE_AUTO")
        except Exception as e:
            print("weight fail", m.name, e)
            m.parent = arm


def fit_budget(meshes):
    total = sum(tris_of(m) for m in meshes)
    if total > 30000:
        ratio = 27000 / total
        for m in meshes:
            if tris_of(m) < 400:
                continue
            bpy.ops.object.select_all(action="DESELECT")
            m.select_set(True)
            bpy.context.view_layer.objects.active = m
            dec = m.modifiers.new("Dec", "DECIMATE")
            dec.ratio = max(0.18, ratio)
            bpy.ops.object.modifier_apply(modifier="Dec")
        total = sum(tris_of(m) for m in meshes)
        print("budget", total)
    if total < 15000:
        body = next(m for m in meshes if m.name == "Body")
        bpy.ops.object.select_all(action="DESELECT")
        body.select_set(True)
        bpy.context.view_layer.objects.active = body
        sub = body.modifiers.new("Sub", "SUBSURF")
        sub.levels = 1
        bpy.ops.object.modifier_apply(modifier="Sub")
        total = sum(tris_of(m) for m in meshes)
        if total > 30000:
            bpy.ops.object.select_all(action="DESELECT")
            body.select_set(True)
            bpy.context.view_layer.objects.active = body
            dec = body.modifiers.new("Dec", "DECIMATE")
            dec.ratio = 26000 / total
            bpy.ops.object.modifier_apply(modifier="Dec")
            total = sum(tris_of(m) for m in meshes)
    return total


def export(name, arm, meshes, folder):
    os.makedirs(folder, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=os.path.join(folder, f"{name}.glb"), export_format="GLB", use_selection=True, export_animations=False, export_skins=True)
    bpy.ops.export_scene.fbx(filepath=os.path.join(folder, f"{name}.fbx"), use_selection=True, object_types={"ARMATURE", "MESH"}, add_leaf_bones=False, bake_anim=False, axis_forward="-Z", axis_up="Y", path_mode="COPY", embed_textures=True)


def write_readme(name, spec, folder, tris):
    with open(os.path.join(folder, "README.md"), "w") as f:
        f.write(f"""# {name}

Fan-project fighter for Last Assize. Personal fan use. Not affiliated with the rights holders.

- Rig: UE Mannequin-compatible names, T-pose, metres.
- `{name}.glb` for the web, `{name}.fbx` for Unreal Engine 5.
- About {tris} triangles across body, head, costume, eyes and hair.
- Style: {spec['style']}, hair {spec['hairk']}.

Swap-in: replace this GLB with another skinned GLB that uses the same bone names. The game looks up `GLB[fighterId]`. A hero mesh dropped in as `{name}.glb` is picked up on the next `node build.mjs assize`.
""")


def build_one(name, spec):
    clear()
    arm = add_armature(spec["bulk"], spec["tall"])
    body = build_body(spec)
    head = build_head(spec)
    costume = build_costume(spec, body)
    meshes = [body, head] + costume
    tris = fit_budget(meshes)
    weight(arm, meshes)
    folder = os.path.join(ROOT, name)
    export(name, arm, meshes, folder)
    write_readme(name, spec, folder, tris)
    print("BUILT", name, "tris", tris, "meshes", len(meshes))


def main():
    only = os.environ.get("ONLY", "").strip()
    names = [n.strip() for n in only.split(",") if n.strip()] or list(CAST)
    for name in names:
        build_one(name, CAST[name])
    with open(os.path.join(ROOT, "index.json"), "w") as f:
        json.dump({
            "library": "mk-vs-dbz",
            "fighters": list(CAST),
            "swap": "Replace <id>/<id>.glb with a skinned GLB using the same bone names, then rebuild the game. Runtime hook: LA.swapBody(id, arrayBuffer).",
        }, f, indent=2)
    print("DONE", len(names))


if __name__ == "__main__":
    main()
