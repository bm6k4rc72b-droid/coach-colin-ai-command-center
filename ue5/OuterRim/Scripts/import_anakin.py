import unreal
import os

SRC = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "Content", "Imported", "Anakin"))
DEST = "/Game/Imported/Anakin"
TEX = DEST + "/Textures"

def log(msg):
    unreal.log("[AnakinImport] " + str(msg))

def import_file(filename, dest, options=None):
    task = unreal.AssetImportTask()
    task.filename = filename
    task.destination_path = dest
    task.automated = True
    task.save = True
    task.replace_existing = True
    if options is not None:
        task.options = options
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    paths = list(task.imported_object_paths)
    log("imported %s -> %s" % (os.path.basename(filename), paths))
    return paths

opts = unreal.FbxImportUI()
opts.import_mesh = True
opts.import_as_skeletal = True
opts.import_animations = False
opts.import_materials = False
opts.import_textures = False
opts.mesh_type_to_import = unreal.FBXImportType.FBXIT_SKELETAL_MESH
opts.skeletal_mesh_import_data.set_editor_property("import_morph_targets", False)
opts.skeletal_mesh_import_data.set_editor_property("update_skeleton_reference_pose", False)
opts.skeletal_mesh_import_data.set_editor_property("use_t0_as_ref_pose", False)
opts.skeletal_mesh_import_data.set_editor_property("convert_scene", True)

import_file(os.path.join(SRC, "anakin_ue.fbx"), DEST, opts)

tex_files = {
    "anakin_basecolor": "basecolor",
    "anakin_normal": "normal",
    "anakin_roughness": "roughness",
    "anakin_metallic": "metallic",
}
for name in tex_files:
    import_file(os.path.join(SRC, "Textures", name + ".png"), TEX)

def load(path):
    if unreal.EditorAssetLibrary.does_asset_exist(path):
        return unreal.EditorAssetLibrary.load_asset(path)
    return None

base = load(TEX + "/anakin_basecolor")
normal = load(TEX + "/anakin_normal")
rough = load(TEX + "/anakin_roughness")
metal = load(TEX + "/anakin_metallic")
for t, srgb, comp in (
    (base, True, None),
    (normal, False, unreal.TextureCompressionSettings.TC_NORMALMAP),
    (rough, False, unreal.TextureCompressionSettings.TC_MASKS),
    (metal, False, unreal.TextureCompressionSettings.TC_MASKS),
):
    if not t:
        log("missing texture")
        continue
    t.set_editor_property("srgb", srgb)
    if comp is not None:
        t.set_editor_property("compression_settings", comp)
    unreal.EditorAssetLibrary.save_asset(t.get_path_name())

mat_path = DEST + "/M_Anakin"
if unreal.EditorAssetLibrary.does_asset_exist(mat_path):
    mat = unreal.EditorAssetLibrary.load_asset(mat_path)
else:
    mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
        "M_Anakin", DEST, unreal.Material, unreal.MaterialFactoryNew()
    )

def sample(texture, x, y, sampler):
    node = unreal.MaterialEditingLibrary.create_material_expression(mat, unreal.MaterialExpressionTextureSample, x, y)
    node.texture = texture
    node.sampler_type = sampler
    return node

# clear existing expressions if rerun
try:
    unreal.MaterialEditingLibrary.delete_all_material_expressions(mat)
except Exception as e:
    log("clear expressions: %s" % e)

if base:
    n = sample(base, -500, -200, unreal.MaterialSamplerType.SAMPLERTYPE_COLOR)
    unreal.MaterialEditingLibrary.connect_material_property(n, "RGB", unreal.MaterialProperty.MP_BASE_COLOR)
if normal:
    n = sample(normal, -500, 80, unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    unreal.MaterialEditingLibrary.connect_material_property(n, "RGB", unreal.MaterialProperty.MP_NORMAL)
if rough:
    n = sample(rough, -500, 340, unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    unreal.MaterialEditingLibrary.connect_material_property(n, "R", unreal.MaterialProperty.MP_ROUGHNESS)
if metal:
    n = sample(metal, -500, 560, unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    unreal.MaterialEditingLibrary.connect_material_property(n, "R", unreal.MaterialProperty.MP_METALLIC)
unreal.MaterialEditingLibrary.recompile_material(mat)
unreal.EditorAssetLibrary.save_asset(mat_path)
log("material saved")

mesh = None
skel = None
for path in unreal.EditorAssetLibrary.list_assets(DEST, True, False):
    asset = unreal.EditorAssetLibrary.load_asset(path)
    log("asset %s %s" % (path, type(asset).__name__))
    if isinstance(asset, unreal.SkeletalMesh):
        mesh = asset
    if isinstance(asset, unreal.Skeleton):
        skel = asset

if mesh and mat:
    mats = mesh.get_editor_property("materials")
    log("material slots %d" % len(mats))
    new_mats = []
    for slot in mats:
        slot.set_editor_property("material_interface", mat)
        new_mats.append(slot)
    mesh.set_editor_property("materials", new_mats)
    unreal.EditorAssetLibrary.save_asset(mesh.get_path_name())
    try:
        b = mesh.get_bounds()
        log("bounds origin %s extent %s" % (b.origin, b.box_extent))
    except Exception as e:
        log("bounds error %s" % e)
    skeleton = mesh.get_editor_property("skeleton")
    if skeleton:
        names = []
        try:
            ref = skeleton.get_editor_property("bone_tree")
        except Exception:
            ref = None
        log("skeleton %s" % skeleton.get_path_name())

slot_path = "/Game/Data/Slots/DA_Anakin"
if mesh and unreal.EditorAssetLibrary.does_asset_exist(slot_path):
    slot = unreal.EditorAssetLibrary.load_asset(slot_path)
    slot.set_editor_property("body_mesh", mesh)
    # Mannequin anim blueprint will not drive this skeleton. Leave the mesh in its reference pose.
    try:
        slot.set_editor_property("anim_class", None)
    except Exception as e:
        log("anim clear failed %s" % e)
    try:
        slot.set_editor_property("body_materials", [mat] if mat else [])
    except Exception as e:
        log("materials set failed %s" % e)
    unreal.EditorAssetLibrary.save_asset(slot_path)
    log("DA_Anakin body -> %s" % mesh.get_path_name())
else:
    log("slot or mesh missing")

unreal.EditorAssetLibrary.save_directory(DEST, True, True)
log("done")
