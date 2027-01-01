import unreal
EAL = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
AT = unreal.AssetToolsHelpers.get_asset_tools()
ENV_MAT_PATH = "/Game/Env/Christophsis/Materials"
FX_DIR = "/Game/FX"
MAP_PATH = "/Game/Maps/L_Christophsis"

def rebuild_crystal_mat(name, base_col, emissive_col, strength):
    path = f"{ENV_MAT_PATH}/{name}"
    if EAL.does_asset_exist(path):
        EAL.delete_asset(path)
    mat = AT.create_asset(name, ENV_MAT_PATH, unreal.Material, unreal.MaterialFactoryNew())
    c = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -380, -200)
    c.constant = unreal.LinearColor(*base_col, 1.0)
    MEL.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    m = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, -40)
    m.r = 0.22
    MEL.connect_material_property(m, "", unreal.MaterialProperty.MP_METALLIC)
    r = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, 60)
    r.r = 0.08
    MEL.connect_material_property(r, "", unreal.MaterialProperty.MP_ROUGHNESS)
    # Crisp faceted Fresnel inner glow (opaque -> zero overdraw, fast Lumen, dramatic crystal shading!)
    e_col = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -580, 240)
    e_col.constant = unreal.LinearColor(emissive_col[0]*strength, emissive_col[1]*strength, emissive_col[2]*strength, 1.0)
    fres = MEL.create_material_expression(mat, unreal.MaterialExpressionFresnel, -580, 400)
    for k, v in (("exponent", 3.0), ("base_reflect_fraction", 0.15)):
        try:
            fres.set_editor_property(k, v)
        except Exception:
            pass
    add_b = MEL.create_material_expression(mat, unreal.MaterialExpressionAdd, -400, 400)
    bc = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -580, 500)
    bc.r = 0.22
    MEL.connect_material_expressions(fres, "", add_b, "A")
    MEL.connect_material_expressions(bc, "", add_b, "B")
    mul = MEL.create_material_expression(mat, unreal.MaterialExpressionMultiply, -220, 280)
    MEL.connect_material_expressions(e_col, "", mul, "A")
    MEL.connect_material_expressions(add_b, "", mul, "B")
    MEL.connect_material_property(mul, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    MEL.recompile_material(mat)
    EAL.save_asset(path)
    return mat

m_teal = rebuild_crystal_mat("M_Crystal_Teal", (0.04, 0.36, 0.44), (0.06, 0.78, 0.88), 1.65)
m_blue = rebuild_crystal_mat("M_Crystal_Blue", (0.05, 0.22, 0.58), (0.10, 0.48, 1.0), 1.85)

# Re-assign crystal materials to tall, small, rubble meshes
for sm_name in ("SM_CrystalCluster_Tall", "SM_CrystalCluster_Small", "SM_Rubble_Debris"):
    sm = EAL.load_asset(f"/Game/Env/Christophsis/{sm_name}")
    if sm:
        for i, slot in enumerate(sm.static_materials):
            sn = str(slot.material_slot_name).lower()
            if "teal" in sn:
                sm.set_material(i, m_teal)
            elif "blue" in sn:
                sm.set_material(i, m_blue)
        EAL.save_asset(sm.get_path_name())

# Replace NS_SaberHit & NS_RiftStrike with RadialBurst (clean sparks, no giant smoke clouds!)
radial = unreal.load_asset("/Niagara/DefaultAssets/Templates/Systems/RadialBurst.RadialBurst")
for fx_name in ("NS_SaberHit", "NS_RiftStrike"):
    dst = f"{FX_DIR}/{fx_name}"
    if EAL.does_asset_exist(dst):
        EAL.delete_asset(dst)
    if radial:
        dup = AT.duplicate_asset(fx_name, FX_DIR, radial)
        if dup:
            EAL.save_asset(dst)
            unreal.log(f"[ORPolish] Replaced {dst} with RadialBurst")

# Tune PostProcess bloom & fog in L_Christophsis
lvl_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
act_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
lvl_sub.load_level(MAP_PATH)
for a in act_sub.get_all_level_actors():
    if isinstance(a, unreal.PostProcessVolume):
        s = a.get_editor_property("settings")
        s.set_editor_property("override_bloom_intensity", True)
        s.set_editor_property("bloom_intensity", 0.92)
        s.set_editor_property("override_bloom_threshold", True)
        s.set_editor_property("bloom_threshold", 1.15)
        a.set_editor_property("settings", s)
world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
unreal.EditorLoadingAndSavingUtils.save_map(world, MAP_PATH)
unreal.log("[ORPolish] DONE")
