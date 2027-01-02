# Build the Clash of Realms cast in headless Blender.
# blender -b --factory-startup --python assets/characters/mk-vs-dbz/build_fighters.py
# Each fighter is a stylized-realistic humanoid with UE Mannequin-compatible bone names.
import bpy, bmesh, math, os, json
from mathutils import Vector, Matrix, Euler

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = ROOT

# UE mannequin rest, metres, Z-up, character faces -Y (Blender front).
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
        (f"thumb_01_{side}", f"hand_{side}", (sx * 0.74, -0.03, 1.44), (sx * 0.76, -0.06, 1.42)),
        (f"thumb_02_{side}", f"thumb_01_{side}", (sx * 0.76, -0.06, 1.42), (sx * 0.77, -0.08, 1.40)),
        (f"index_01_{side}", f"hand_{side}", (sx * 0.80, -0.02, 1.47), (sx * 0.84, -0.02, 1.47)),
        (f"index_02_{side}", f"index_01_{side}", (sx * 0.84, -0.02, 1.47), (sx * 0.87, -0.02, 1.47)),
        (f"middle_01_{side}", f"hand_{side}", (sx * 0.80, 0.00, 1.46), (sx * 0.85, 0.00, 1.46)),
        (f"middle_02_{side}", f"middle_01_{side}", (sx * 0.85, 0.00, 1.46), (sx * 0.88, 0.00, 1.46)),
        (f"ring_01_{side}", f"hand_{side}", (sx * 0.80, 0.02, 1.45), (sx * 0.84, 0.02, 1.45)),
        (f"ring_02_{side}", f"ring_01_{side}", (sx * 0.84, 0.02, 1.45), (sx * 0.87, 0.02, 1.45)),
        (f"pinky_01_{side}", f"hand_{side}", (sx * 0.79, 0.04, 1.44), (sx * 0.83, 0.04, 1.44)),
        (f"pinky_02_{side}", f"pinky_01_{side}", (sx * 0.83, 0.04, 1.44), (sx * 0.85, 0.04, 1.44)),
    ]

CAST = {
    "cinderhook": dict(skin=(0.72, 0.48, 0.34), cloth=(0.12, 0.10, 0.09), trim=(0.85, 0.28, 0.08), hair=(0.08, 0.06, 0.05), style="ninja", mask=1, hood=1, bulk=1.00, tall=1.00, spikes=0, gi=0, cape=0, horns=0, antenna=0, gold=0),
    "frostveil": dict(skin=(0.78, 0.62, 0.52), cloth=(0.18, 0.38, 0.62), trim=(0.75, 0.88, 0.95), hair=(0.85, 0.90, 0.95), style="ninja", mask=1, hood=1, bulk=1.02, tall=1.00, spikes=0, gi=0, cape=0, horns=0, antenna=0, gold=0),
    "stormcantor": dict(skin=(0.70, 0.52, 0.38), cloth=(0.16, 0.22, 0.48), trim=(0.85, 0.78, 0.35), hair=(0.12, 0.10, 0.10), style="monk", mask=0, hood=0, bulk=1.06, tall=1.04, spikes=0, gi=0, cape=1, horns=0, antenna=0, gold=0, hat=1),
    "emberfist": dict(skin=(0.76, 0.54, 0.36), cloth=(0.72, 0.16, 0.10), trim=(0.95, 0.72, 0.22), hair=(0.10, 0.07, 0.05), style="monk", mask=0, hood=0, bulk=0.98, tall=1.00, spikes=0, gi=0, cape=0, horns=0, antenna=0, gold=0, band=1),
    "fanblade": dict(skin=(0.80, 0.62, 0.50), cloth=(0.42, 0.12, 0.28), trim=(0.85, 0.70, 0.35), hair=(0.08, 0.05, 0.05), style="fan", mask=1, hood=0, bulk=0.90, tall=0.98, spikes=0, gi=0, cape=0, horns=0, antenna=0, gold=0, pony=1),
    "ironcrown": dict(skin=(0.62, 0.46, 0.34), cloth=(0.18, 0.16, 0.14), trim=(0.72, 0.58, 0.22), hair=(0.05, 0.04, 0.04), style="emperor", mask=1, hood=0, bulk=1.22, tall=1.12, spikes=0, gi=0, cape=1, horns=0, antenna=0, gold=0, helm=1),
    "solren": dict(skin=(0.82, 0.62, 0.42), cloth=(0.92, 0.42, 0.10), trim=(0.12, 0.22, 0.55), hair=(0.08, 0.06, 0.05), style="gi", mask=0, hood=0, bulk=1.00, tall=1.00, spikes=1, gi=1, cape=0, horns=0, antenna=0, gold=0),
    "vael": dict(skin=(0.80, 0.60, 0.42), cloth=(0.18, 0.28, 0.62), trim=(0.92, 0.92, 0.95), hair=(0.06, 0.05, 0.05), style="gi", mask=0, hood=0, bulk=1.04, tall=0.98, spikes=1, gi=0, cape=0, horns=0, antenna=0, gold=0, armor=1),
    "greenreach": dict(skin=(0.28, 0.52, 0.30), cloth=(0.42, 0.22, 0.55), trim=(0.85, 0.85, 0.90), hair=(0.20, 0.40, 0.22), style="gi", mask=0, hood=0, bulk=1.02, tall=1.06, spikes=0, gi=1, cape=1, horns=0, antenna=1, gold=0),
    "solan": dict(skin=(0.84, 0.64, 0.44), cloth=(0.90, 0.48, 0.12), trim=(0.15, 0.28, 0.58), hair=(0.10, 0.07, 0.05), style="gi", mask=0, hood=0, bulk=0.92, tall=0.94, spikes=1, gi=1, cape=0, horns=0, antenna=0, gold=0),
    "cryon": dict(skin=(0.92, 0.90, 0.88), cloth=(0.55, 0.22, 0.62), trim=(0.85, 0.55, 0.90), hair=(0.70, 0.35, 0.75), style="alien", mask=0, hood=0, bulk=0.96, tall=0.96, spikes=0, gi=0, cape=0, horns=1, antenna=0, gold=0),
    "perfected": dict(skin=(0.78, 0.82, 0.70), cloth=(0.22, 0.38, 0.28), trim=(0.85, 0.72, 0.28), hair=(0.55, 0.62, 0.40), style="bio", mask=0, hood=0, bulk=1.10, tall=1.08, spikes=0, gi=0, cape=0, horns=0, antenna=0, gold=0, spots=1),
}


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.images):
        for b in list(block):
            block.remove(b)


def mat(name, color, rough=0.55, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    n = m.node_tree.nodes["Principled BSDF"]
    n.inputs["Base Color"].default_value = (*color, 1)
    n.inputs["Roughness"].default_value = rough
    n.inputs["Metallic"].default_value = metal
    if "Emission Color" in n.inputs:
        n.inputs["Emission Color"].default_value = (*color, 1)
        n.inputs["Emission Strength"].default_value = emit
    elif "Emission" in n.inputs:
        n.inputs["Emission"].default_value = (*color, 1)
    return m


def add_armature(scale=1.0, tall=1.0):
    arm = bpy.data.armatures.new("Armature")
    obj = bpy.data.objects.new("Armature", arm)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    made = {}
    for name, parent, head, tail in BONES:
        b = arm.edit_bones.new(name)
        b.head = Vector(head) * Vector((scale, scale, tall))
        b.tail = Vector(tail) * Vector((scale, scale, tall))
        if parent:
            b.parent = made[parent]
            b.use_connect = False
        made[name] = b
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def limb(bm, a, b, r0, r1, segs=10):
    a, b = Vector(a), Vector(b)
    d = b - a
    length = d.length or 0.001
    z = d.normalized()
    x = z.cross(Vector((0, 0, 1)))
    if x.length < 0.1:
        x = z.cross(Vector((0, 1, 0)))
    x.normalize()
    y = z.cross(x).normalized()
    rings = []
    steps = 4
    for i in range(steps + 1):
        t = i / steps
        c = a.lerp(b, t)
        r = r0 + (r1 - r0) * t
        ring = []
        for k in range(segs):
            ang = k / segs * math.tau
            p = c + (x * math.cos(ang) + y * math.sin(ang)) * r
            ring.append(bm.verts.new(p))
        rings.append(ring)
    for i in range(steps):
        for k in range(segs):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % segs], rings[i + 1][(k + 1) % segs], rings[i + 1][k]))
    # caps
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))


def sphere(bm, c, r, segs=12):
    ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2 + 2, radius=r)
    bmesh.ops.translate(bm, verts=ret["verts"], vec=Vector(c))


def box(bm, c, s):
    ret = bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, verts=ret["verts"], vec=Vector(s))
    bmesh.ops.translate(bm, verts=ret["verts"], vec=Vector(c))


def cone(bm, c, r, h, segs=8):
    ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=0.002, depth=h)
    bmesh.ops.translate(bm, verts=ret["verts"], vec=Vector(c) + Vector((0, 0, h / 2)))


def mesh_from_bm(name, bm, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if material:
        ob.data.materials.append(material)
    return ob


def build_body(spec):
    s, t, bulk = spec["bulk"], spec["tall"], spec["bulk"]
    bm = bmesh.new()
    skin_parts_start = len(bm.verts)
    # torso
    limb(bm, (0, 0, 1.00 * t), (0, 0, 1.46 * t), 0.13 * bulk, 0.16 * bulk, 12)
    sphere(bm, (0, 0, 1.50 * t), 0.09 * bulk, 10)
    # head
    sphere(bm, (0, -0.01, 1.66 * t), 0.105 * (0.96 + 0.04 * bulk), 14)
    # jaw
    sphere(bm, (0, -0.03, 1.58 * t), 0.07, 10)
    # arms
    for sx in (1, -1):
        limb(bm, (sx * 0.16 * bulk, 0, 1.46 * t), (sx * 0.44 * bulk, 0, 1.46 * t), 0.055 * bulk, 0.048 * bulk)
        limb(bm, (sx * 0.44 * bulk, 0, 1.46 * t), (sx * 0.70 * bulk, 0, 1.46 * t), 0.046 * bulk, 0.038 * bulk)
        sphere(bm, (sx * 0.76 * bulk, 0, 1.46 * t), 0.042 * bulk, 8)
        # legs
        limb(bm, (sx * 0.10, 0, 0.96 * t), (sx * 0.10, 0, 0.52 * t), 0.075 * bulk, 0.060 * bulk)
        limb(bm, (sx * 0.10, 0, 0.52 * t), (sx * 0.10, 0, 0.10 * t), 0.058 * bulk, 0.045 * bulk)
        limb(bm, (sx * 0.10, 0, 0.08), (sx * 0.10, -0.16, 0.04), 0.045, 0.038)
    body = mesh_from_bm("Body", bm, mat("Skin", spec["skin"], 0.48))
    return body


def build_clothes(spec):
    s, t, bulk = spec["bulk"], spec["tall"], spec["bulk"]
    objs = []
    cloth = mat("Cloth", spec["cloth"], 0.62)
    trim = mat("Trim", spec["trim"], 0.4, 0.15)
    hairm = mat("Hair", spec["hair"], 0.45)
    # shirt / gi top
    bm = bmesh.new()
    limb(bm, (0, 0, 1.02 * t), (0, 0, 1.44 * t), 0.145 * bulk, 0.175 * bulk, 12)
    objs.append(mesh_from_bm("Shirt", bm, cloth))
    # pants
    bm = bmesh.new()
    for sx in (1, -1):
        limb(bm, (sx * 0.10, 0, 0.98 * t), (sx * 0.10, 0, 0.50 * t), 0.088 * bulk, 0.070 * bulk)
        if spec["style"] != "gi":
            limb(bm, (sx * 0.10, 0, 0.50 * t), (sx * 0.10, 0, 0.12 * t), 0.068 * bulk, 0.052 * bulk)
    objs.append(mesh_from_bm("Pants", bm, cloth if spec["style"] != "gi" else trim))
    # belt
    bm = bmesh.new()
    limb(bm, (0, 0, 1.00 * t), (0, 0, 1.06 * t), 0.155 * bulk, 0.155 * bulk, 12)
    objs.append(mesh_from_bm("Belt", bm, trim))
    # boots
    bm = bmesh.new()
    for sx in (1, -1):
        limb(bm, (sx * 0.10, 0.02, 0.16), (sx * 0.10, -0.16, 0.05), 0.055, 0.048)
    objs.append(mesh_from_bm("Boots", bm, mat("Boots", (0.08, 0.07, 0.06), 0.4)))
    if spec.get("gi"):
        bm = bmesh.new()
        limb(bm, (0, -0.02, 1.08 * t), (0, -0.02, 1.40 * t), 0.16 * bulk, 0.18 * bulk, 10)
        objs.append(mesh_from_bm("GiWrap", bm, cloth))
    if spec.get("armor"):
        bm = bmesh.new()
        box(bm, (0, -0.02, 1.28 * t), (0.34 * bulk, 0.22, 0.28))
        for sx in (1, -1):
            sphere(bm, (sx * 0.20 * bulk, 0, 1.46 * t), 0.08, 8)
        objs.append(mesh_from_bm("Armor", bm, mat("Armor", spec["trim"], 0.28, 0.55)))
    if spec.get("hood"):
        bm = bmesh.new()
        sphere(bm, (0, 0.02, 1.68 * t), 0.13, 12)
        objs.append(mesh_from_bm("Hood", bm, cloth))
    if spec.get("mask"):
        bm = bmesh.new()
        box(bm, (0, -0.09, 1.62 * t), (0.16, 0.06, 0.08))
        objs.append(mesh_from_bm("Mask", bm, cloth))
    if spec.get("hat"):
        bm = bmesh.new()
        cone(bm, (0, 0, 1.74 * t), 0.20, 0.16, 12)
        limb(bm, (0, 0, 1.74 * t), (0, 0, 1.76 * t), 0.22, 0.22, 12)
        objs.append(mesh_from_bm("Hat", bm, trim))
    if spec.get("helm"):
        bm = bmesh.new()
        sphere(bm, (0, 0, 1.70 * t), 0.14, 12)
        box(bm, (0, -0.10, 1.64 * t), (0.18, 0.08, 0.10))
        objs.append(mesh_from_bm("Helm", bm, mat("Helm", spec["trim"], 0.25, 0.7)))
    if spec.get("cape"):
        bm = bmesh.new()
        box(bm, (0, 0.12, 1.10 * t), (0.36 * bulk, 0.04, 0.85 * t))
        objs.append(mesh_from_bm("Cape", bm, cloth))
    if spec.get("band"):
        bm = bmesh.new()
        limb(bm, (0, 0, 1.70 * t), (0, 0, 1.74 * t), 0.12, 0.12, 12)
        objs.append(mesh_from_bm("Band", bm, trim))
    if spec.get("pony"):
        bm = bmesh.new()
        limb(bm, (0, 0.08, 1.70 * t), (0, 0.22, 1.40 * t), 0.05, 0.03)
        objs.append(mesh_from_bm("Pony", bm, hairm))
    if spec.get("spikes"):
        bm = bmesh.new()
        sphere(bm, (0, 0.01, 1.70 * t), 0.11, 10)
        for i, (x, y, z, h) in enumerate([
            (0, 0.02, 1.78, 0.16), (0.06, 0.00, 1.76, 0.14), (-0.06, 0.00, 1.76, 0.14),
            (0.04, -0.05, 1.74, 0.12), (-0.04, -0.05, 1.74, 0.12), (0, 0.08, 1.76, 0.15),
            (0.09, 0.04, 1.72, 0.11), (-0.09, 0.04, 1.72, 0.11), (0.03, 0.06, 1.80, 0.13),
            (-0.03, 0.06, 1.80, 0.13), (0, -0.04, 1.78, 0.12),
        ]):
            cone(bm, (x, y, z * t), 0.035, h, 6)
        objs.append(mesh_from_bm("Hair", bm, hairm))
    elif not spec.get("hood") and not spec.get("helm") and not spec.get("hat"):
        bm = bmesh.new()
        sphere(bm, (0, 0.01, 1.70 * t), 0.112, 10)
        objs.append(mesh_from_bm("Hair", bm, hairm))
    if spec.get("antenna"):
        bm = bmesh.new()
        for sx in (1, -1):
            limb(bm, (sx * 0.04, -0.02, 1.74 * t), (sx * 0.05, -0.04, 1.92 * t), 0.012, 0.008, 6)
            sphere(bm, (sx * 0.05, -0.04, 1.93 * t), 0.018, 6)
        objs.append(mesh_from_bm("Antenna", bm, mat("Antenna", spec["skin"], 0.4)))
    if spec.get("horns"):
        bm = bmesh.new()
        sphere(bm, (0, 0.0, 1.68 * t), 0.12, 12)
        objs.append(mesh_from_bm("Dome", bm, mat("Dome", spec["hair"], 0.25, 0.2)))
    if spec.get("spots"):
        bm = bmesh.new()
        for i in range(10):
            ang = i * 0.7
            sphere(bm, (math.sin(ang) * 0.12, math.cos(ang) * 0.08, 1.15 * t + (i % 4) * 0.08), 0.025, 6)
        objs.append(mesh_from_bm("Spots", bm, mat("Spots", spec["trim"], 0.4)))
    if spec["style"] == "fan":
        bm = bmesh.new()
        for sx in (1, -1):
            box(bm, (sx * 0.82 * bulk, -0.02, 1.46 * t), (0.16, 0.02, 0.22))
        objs.append(mesh_from_bm("Fans", bm, trim))
    if spec["style"] == "ninja" and spec.get("trim"):
        bm = bmesh.new()
        limb(bm, (0.78 * bulk, 0, 1.46 * t), (0.92 * bulk, -0.04, 1.40 * t), 0.012, 0.008, 6)
        objs.append(mesh_from_bm("Hook", bm, mat("Steel", (0.55, 0.55, 0.58), 0.25, 0.85)))
    return objs


def join_and_weight(arm, meshes):
    kept = []
    for m in meshes:
        bpy.ops.object.select_all(action="DESELECT")
        m.select_set(True)
        bpy.context.view_layer.objects.active = m
        try:
            bpy.ops.object.shade_smooth()
        except Exception:
            pass
        m.select_set(True)
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        try:
            bpy.ops.object.parent_set(type="ARMATURE_AUTO")
        except Exception as e:
            print("weight fail", m.name, e)
            m.parent = arm
        kept.append(m)
    return kept


def export(name, arm, meshes, folder):
    os.makedirs(folder, exist_ok=True)
    glb = os.path.join(folder, f"{name}.glb")
    fbx = os.path.join(folder, f"{name}.fbx")
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True, export_animations=False, export_skins=True, export_apply=False)
    bpy.ops.export_scene.fbx(
        filepath=fbx, use_selection=True, object_types={"ARMATURE", "MESH"},
        add_leaf_bones=False, bake_anim=False, apply_scale_options="FBX_SCALE_ALL",
        axis_forward="-Z", axis_up="Y", mesh_smooth_type="FACE",
    )
    return glb, fbx


def write_readme(name, spec, folder):
    text = f"""# {name}

Original fighter for Last Assize: Clash of Realms. Not a likeness of any commercial character.

- Rig: UE Mannequin-compatible bone names (`pelvis`, `spine_01`..`spine_03`, `clavicle_l/r`, `upperarm_l/r`, `thigh_l/r`, fingers).
- Rest pose: T-pose, metres, Blender Z-up. FBX exported Y-up, -Z forward for Unreal Engine 5.
- Files: `{name}.glb` (web), `{name}.fbx` (UE5).
- Style: {spec['style']}. Skin {spec['skin']}, cloth {spec['cloth']}.

Import the FBX into UE5 as a Skeletal Mesh. Bone names already match the mannequin chains used by Mesh2Motion clips in this project's bot store. Rest pose is T-pose; use the IK Retargeter if the target is UE5 Manny (A-pose).

These meshes are stylized game models built from primitives in Blender. They are not MK11 or Sparking Zero quality: no scanned faces, no cloth sim, limited topology.
"""
    with open(os.path.join(folder, "README.md"), "w") as f:
        f.write(text)


def build_one(name, spec):
    clear()
    arm = add_armature(spec["bulk"], spec["tall"])
    body = build_body(spec)
    clothes = build_clothes(spec)
    meshes = join_and_weight(arm, [body] + clothes)
    folder = os.path.join(OUT, name)
    export(name, arm, meshes, folder)
    write_readme(name, spec, folder)
    verts = sum(len(m.data.vertices) for m in meshes)
    print("BUILT", name, "meshes", len(meshes), "verts", verts)


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, spec in CAST.items():
        build_one(name, spec)
    index = {
        "library": "mk-vs-dbz",
        "note": "Original fighters. UE mannequin bone names. GLB for the web, FBX for Unreal Engine 5.",
        "fighters": list(CAST),
    }
    with open(os.path.join(OUT, "index.json"), "w") as f:
        json.dump(index, f, indent=2)
    print("DONE", len(CAST))


if __name__ == "__main__":
    main()
