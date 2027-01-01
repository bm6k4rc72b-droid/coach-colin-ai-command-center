import unreal

def log(m):
    unreal.log("[AnakinFix] " + str(m))

mat = unreal.EditorAssetLibrary.load_asset("/Game/Imported/Anakin/M_Anakin")
mesh = unreal.EditorAssetLibrary.load_asset("/Game/Imported/Anakin/anakin_ue")
rough = unreal.EditorAssetLibrary.load_asset("/Game/Imported/Anakin/Textures/anakin_roughness")
metal = unreal.EditorAssetLibrary.load_asset("/Game/Imported/Anakin/Textures/anakin_metallic")

for t in (rough, metal):
    if t:
        t.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_MASKS)
        t.set_editor_property("srgb", False)
        unreal.EditorAssetLibrary.save_asset(t.get_path_name())

try:
    mat.set_editor_property("used_with_skeletal_mesh", True)
except Exception as e:
    log("usage flag: %s" % e)

exprs = unreal.MaterialEditingLibrary.get_material_expressions(mat)
for n in exprs:
    if isinstance(n, unreal.MaterialExpressionTextureSample):
        tex = n.get_editor_property("texture")
        name = tex.get_name() if tex else ""
        log("sample %s sampler %s" % (name, n.get_editor_property("sampler_type")))
        if "roughness" in name or "metallic" in name:
            n.set_editor_property("sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_MASKS)
            log("set masks for %s" % name)

unreal.MaterialEditingLibrary.recompile_material(mat)
unreal.EditorAssetLibrary.save_asset("/Game/Imported/Anakin/M_Anakin")

# mesh info
try:
    log("num lods %s" % mesh.get_num_lods())
except Exception as e:
    log("lods %s" % e)
try:
    sk = mesh.get_editor_property("skeleton")
    bones = []
    # bone names via skeleton
    log("skeleton %s" % sk.get_path_name())
except Exception as e:
    log("skel %s" % e)

# list sockets / bones
try:
    names = unreal.SkeletalMeshEditorSubsystem
except Exception:
    pass
try:
    ref = mesh.get_editor_property("skeleton")
    log("bone count via get_editor_property done")
except Exception as e:
    log(str(e))

slot = unreal.EditorAssetLibrary.load_asset("/Game/Data/Slots/DA_Anakin")
log("slot mesh %s" % slot.get_editor_property("body_mesh"))
try:
    log("slot anim %s" % slot.get_editor_property("anim_class"))
except Exception as e:
    log("anim %s" % e)
log("scale %s" % slot.get_editor_property("mesh_scale"))
log("done")
