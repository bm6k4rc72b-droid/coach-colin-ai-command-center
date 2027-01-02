# Decimate the Hunyuan hero meshes for the web, split Goku's hair for the Super Saiyan swap,
# and keep the Mixamo-style skeleton. blender -b --factory-startup --python prepare_heroes.py
import bpy, os, shutil
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = "/cursor/stores/bot/mk-vs-dbz-heroes"
TARGET = 26000


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials, bpy.data.images):
        for b in list(block):
            block.remove(b)


def tris(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def sample(px, w, h, u, v):
    x = min(w - 1, max(0, int(u * w)))
    y = min(h - 1, max(0, int(v * h)))
    i = (y * w + x) * 4
    return px[i], px[i + 1], px[i + 2]


def split_hair(mesh, img):
    me = mesh.data
    if not me.uv_layers:
        return 0
    uv = me.uv_layers.active.data
    w, h = img.size
    px = list(img.pixels)
    hair = me.materials.new if False else None
    mat = bpy.data.materials.new("Hair")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.02, 0.015, 0.012, 1)
    bsdf.inputs["Roughness"].default_value = 0.42
    me.materials.append(mat)
    hair_index = len(me.materials) - 1
    # height in Blender is Z after glTF import
    zs = [v.co.z for v in me.vertices]
    zmax = max(zs)
    chosen = set()
    for poly in me.polygons:
        cols = []
        high = 0
        for li in poly.loop_indices:
            u, v = uv[li].uv
            cols.append(sample(px, w, h, u, v))
            if me.vertices[me.loops[li].vertex_index].co.z > zmax - 0.42:
                high += 1
        if high < len(poly.loop_indices) * 0.6:
            continue
        r = sum(c[0] for c in cols) / len(cols)
        g = sum(c[1] for c in cols) / len(cols)
        b = sum(c[2] for c in cols) / len(cols)
        if r < 0.18 and g < 0.16 and b < 0.16 and max(r, g, b) - min(r, g, b) < 0.08:
            poly.material_index = hair_index
            chosen.add(poly.index)
    return len(chosen)


def prepare(name):
    clear()
    src = os.path.join(SRC, name, f"{name}_web.glb")
    bpy.ops.import_scene.gltf(filepath=src)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    arms = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    if not meshes or not arms:
        raise RuntimeError("missing mesh or armature for " + name)
    mesh = max(meshes, key=lambda o: len(o.data.vertices))
    before = tris(mesh)
    if name == "goku":
        img = None
        for im in bpy.data.images:
            if im.size[0] >= 512 and "normal" not in im.name.lower() and "metal" not in im.name.lower() and "rough" not in im.name.lower():
                img = im
                break
        if img is None and bpy.data.images:
            img = bpy.data.images[0]
        n = split_hair(mesh, img) if img else 0
        print(name, "hair faces", n, "image", img.name if img else None)
    ratio = min(1.0, TARGET / max(1, before))
    bpy.ops.object.select_all(action="DESELECT")
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = mesh
    dec = mesh.modifiers.new("Dec", "DECIMATE")
    dec.ratio = ratio
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier="Dec")
    after = tris(mesh)
    # keep skin weights; decimate preserves groups
    folder = os.path.join(ROOT, name)
    os.makedirs(folder, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes + arms:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arms[0]
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(folder, f"{name}.glb"),
        export_format="GLB",
        use_selection=True,
        export_animations=False,
        export_skins=True,
        export_materials="EXPORT",
    )
    # Unreal copies: original FBX plus 4K maps, skeleton unchanged.
    shutil.copy2(os.path.join(SRC, name, f"{name}_ue.fbx"), os.path.join(folder, f"{name}.fbx"))
    tex_src = os.path.join(SRC, name, f"{name}_ue_textures")
    tex_dst = os.path.join(folder, "ue_textures")
    os.makedirs(tex_dst, exist_ok=True)
    for fn in os.listdir(tex_src):
        shutil.copy2(os.path.join(tex_src, fn), os.path.join(tex_dst, fn))
    bones = [b.name for b in arms[0].data.bones]
    print("HERO", name, "tris", before, "->", after, "bones", len(bones), bones[:6])
    with open(os.path.join(folder, "README.md"), "w") as f:
        f.write(f"""# {name}

Hero mesh for Last Assize. Personal fan use. Not affiliated with the rights holders.

- Web: `{name}.glb`, about {after} triangles, Mixamo-style skeleton (`Hips`, `Spine`, `Head`, `LeftArm`...).
- Unreal: `{name}.fbx` with 4K maps in `ue_textures/`.
- Source: Hunyuan 3D hero rig supplied for this fan project, decimated for the browser.
- The game retargets its fighting poses onto this skeleton at runtime.
""")


if __name__ == "__main__":
    for n in ("goku", "scorpion"):
        prepare(n)
