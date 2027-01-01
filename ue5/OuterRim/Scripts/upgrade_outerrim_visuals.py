# Upgrade Outer Rim UE5 visuals: Christophsis environment kit, B1/B2/Clone characters,
# Christophsis lighting/sky/fog/post-process, and NS_SaberHit / NS_PerfectParry Niagara FX.
import os
import unreal

FBX_DIR = os.environ.get("OUTERRIM_UPGRADE_FBX") or os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "Saved", "upgrade-fbx")
)
ENV_PATH = "/Game/Env/Christophsis"
ENV_MAT_PATH = "/Game/Env/Christophsis/Materials"
CHAR_PATH = "/Game/Characters/OuterRim"
CHAR_MAT_PATH = "/Game/Characters/OuterRim/Materials"
FX_PATH = "/Game/FX"
MAP_PATH = "/Game/Maps/L_Christophsis"

EAL = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
AT = unreal.AssetToolsHelpers.get_asset_tools()

def log(msg):
    unreal.log("[OuterRimUpgrade] " + str(msg))

def set_fresnel(node, exp, brf):
    for k, v in (("exponent", exp), ("base_reflect_fraction", brf)):
        try:
            node.set_editor_property(k, v)
        except Exception:
            pass

def ensure_dir(path):
    if not EAL.does_directory_exist(path):
        EAL.make_directory(path)

def make_pbr_mat(name, folder, color, metallic=0.0, roughness=0.45, emissive=None, emissive_strength=0.0, translucent=False, opacity=0.8, fresnel_emissive=False):
    ensure_dir(folder)
    asset_path = f"{folder}/{name}"
    if EAL.does_asset_exist(asset_path):
        EAL.delete_asset(asset_path)
    mat = AT.create_asset(name, folder, unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        log(f"WARN: failed to create material {asset_path}")
        return None
    if translucent:
        mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_TRANSLUCENT)
        mat.set_editor_property("two_sided", True)
        try:
            mat.set_editor_property("translucency_lighting_mode", unreal.TranslucencyLightingMode.TLM_SURFACE)
        except Exception:
            pass

    c_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -380, -200)
    c_node.constant = unreal.LinearColor(color[0], color[1], color[2], 1.0)
    MEL.connect_material_property(c_node, "", unreal.MaterialProperty.MP_BASE_COLOR)

    m_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, -40)
    m_node.r = float(metallic)
    MEL.connect_material_property(m_node, "", unreal.MaterialProperty.MP_METALLIC)

    r_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, 60)
    r_node.r = float(roughness)
    MEL.connect_material_property(r_node, "", unreal.MaterialProperty.MP_ROUGHNESS)

    if translucent:
        o_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, 180)
        o_node.r = float(opacity)
        MEL.connect_material_property(o_node, "", unreal.MaterialProperty.MP_OPACITY)

    if emissive is not None and emissive_strength > 0.0:
        e_col = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -580, 260)
        e_col.constant = unreal.LinearColor(emissive[0] * emissive_strength, emissive[1] * emissive_strength, emissive[2] * emissive_strength, 1.0)
        if fresnel_emissive:
            fres = MEL.create_material_expression(mat, unreal.MaterialExpressionFresnel, -580, 420)
            set_fresnel(fres, 2.4, 0.28)
            add_base = MEL.create_material_expression(mat, unreal.MaterialExpressionAdd, -400, 420)
            b_const = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -580, 500)
            b_const.r = 0.35
            MEL.connect_material_expressions(fres, "", add_base, "A")
            MEL.connect_material_expressions(b_const, "", add_base, "B")
            mul = MEL.create_material_expression(mat, unreal.MaterialExpressionMultiply, -220, 300)
            MEL.connect_material_expressions(e_col, "", mul, "A")
            MEL.connect_material_expressions(add_base, "", mul, "B")
            MEL.connect_material_property(mul, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
        else:
            MEL.connect_material_property(e_col, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)

    MEL.recompile_material(mat)
    EAL.save_asset(asset_path)
    return mat

def make_plaza_mat(name, folder):
    """Christophsis tiled light blue-gray stone plaza floor using imported tile texture."""
    ensure_dir(folder)
    # Import plaza texture
    tex_file = os.path.join(FBX_DIR, "T_Christophsis_Plaza.png")
    tex_path = f"{folder}/T_Christophsis_Plaza"
    if os.path.exists(tex_file):
        t = unreal.AssetImportTask()
        t.filename = tex_file
        t.destination_path = folder
        t.destination_name = "T_Christophsis_Plaza"
        t.automated = True
        t.replace_existing = True
        t.save = True
        AT.import_asset_tasks([t])
    tex = EAL.load_asset(tex_path)
    asset_path = f"{folder}/{name}"
    if EAL.does_asset_exist(asset_path):
        EAL.delete_asset(asset_path)
    mat = AT.create_asset(name, folder, unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        return None
    if tex:
        tc = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureCoordinate, -760, -100)
        tc.set_editor_property("u_tiling", 55.0)
        tc.set_editor_property("v_tiling", 20.0)
        ts = MEL.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -480, -100)
        ts.texture = tex
        MEL.connect_material_expressions(tc, "", ts, "UVs")
        MEL.connect_material_property(ts, "", unreal.MaterialProperty.MP_BASE_COLOR)
    else:
        c = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -380, -100)
        c.constant = unreal.LinearColor(0.38, 0.46, 0.52, 1.0)
        MEL.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    r_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, 120)
    r_node.r = 0.54
    MEL.connect_material_property(r_node, "", unreal.MaterialProperty.MP_ROUGHNESS)
    m_node = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant, -380, 40)
    m_node.r = 0.10
    MEL.connect_material_property(m_node, "", unreal.MaterialProperty.MP_METALLIC)
    MEL.recompile_material(mat)
    EAL.save_asset(asset_path)
    return mat

def upgrade_saber_blade_mat():
    """Upgrade /Game/Materials/M_SaberBlade with blinding white-hot Fresnel core + outer glow for bloom."""
    folder = "/Game/Materials"
    name = "M_SaberBlade"
    asset_path = f"{folder}/{name}"
    if EAL.does_asset_exist(asset_path):
        EAL.delete_asset(asset_path)
    mat = AT.create_asset(name, folder, unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        return None
    mat.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    mat.set_editor_property("two_sided", True)

    col_param = MEL.create_material_expression(mat, unreal.MaterialExpressionVectorParameter, -720, -100)
    col_param.set_editor_property("parameter_name", "Color")
    col_param.set_editor_property("default_value", unreal.LinearColor(0.18, 0.55, 1.0, 1.0))

    em_param = MEL.create_material_expression(mat, unreal.MaterialExpressionScalarParameter, -720, 120)
    em_param.set_editor_property("parameter_name", "Emissive")
    em_param.set_editor_property("default_value", 18.0)

    # Fresnel: center (facing camera, fresnel ~ 0) = hot white core; edge (fresnel ~ 1) = saturated saber color
    fres = MEL.create_material_expression(mat, unreal.MaterialExpressionFresnel, -720, 260)
    set_fresnel(fres, 2.2, 0.04)

    white = MEL.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -720, -240)
    white.constant = unreal.LinearColor(1.0, 0.99, 1.0, 1.0)

    lerp = MEL.create_material_expression(mat, unreal.MaterialExpressionLinearInterpolate, -420, -80)
    MEL.connect_material_expressions(white, "", lerp, "A")
    MEL.connect_material_expressions(col_param, "", lerp, "B")
    MEL.connect_material_expressions(fres, "", lerp, "Alpha")

    mul = MEL.create_material_expression(mat, unreal.MaterialExpressionMultiply, -200, 0)
    MEL.connect_material_expressions(lerp, "", mul, "A")
    MEL.connect_material_expressions(em_param, "", mul, "B")
    MEL.connect_material_property(mul, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)

    MEL.recompile_material(mat)
    EAL.save_asset(asset_path)
    log("Upgraded M_SaberBlade with white-hot Fresnel core + bloom emissive")
    return mat

def import_static_mesh(fbx_name):
    fbx_file = os.path.join(FBX_DIR, f"{fbx_name}.fbx")
    if not os.path.exists(fbx_file):
        log(f"MISSING FBX: {fbx_file}")
        return None
    task = unreal.AssetImportTask()
    task.filename = fbx_file
    task.destination_path = ENV_PATH
    task.destination_name = fbx_name
    task.automated = True
    task.replace_existing = True
    task.save = True
    opts = unreal.FbxImportUI()
    opts.import_mesh = True
    opts.import_textures = False
    opts.import_materials = False
    opts.import_as_skeletal = False
    opts.static_mesh_import_data.combine_meshes = True
    opts.static_mesh_import_data.auto_generate_collision = True
    opts.static_mesh_import_data.generate_lightmap_u_vs = True
    task.options = opts
    AT.import_asset_tasks([task])
    sm = EAL.load_asset(f"{ENV_PATH}/{fbx_name}")
    log(f"IMPORT_ENV {fbx_name} ok={sm is not None}")
    return sm

def assign_mesh_materials(asset, mat_map, default_mat):
    if not asset:
        return
    if isinstance(asset, unreal.StaticMesh):
        slots = asset.static_materials
        for i, slot in enumerate(slots):
            sname = str(slot.material_slot_name)
            chosen = default_mat
            for key, m in mat_map.items():
                if key.lower() in sname.lower():
                    chosen = m
                    break
            if chosen:
                asset.set_material(i, chosen)
        EAL.save_asset(asset.get_path_name())
    elif isinstance(asset, unreal.SkeletalMesh):
        mats = list(asset.materials)
        changed = False
        for i, slot in enumerate(mats):
            sname = str(slot.material_slot_name)
            chosen = default_mat
            for key, m in mat_map.items():
                if key.lower() in sname.lower():
                    chosen = m
                    break
            if chosen:
                slot.material_interface = chosen
                changed = True
        if changed:
            asset.materials = mats
            EAL.save_asset(asset.get_path_name())

def import_skeletal_mesh(fbx_name, sub_dir, sk_manny):
    fbx_file = os.path.join(FBX_DIR, f"{fbx_name}.fbx")
    if not os.path.exists(fbx_file):
        log(f"MISSING CHAR FBX: {fbx_file}")
        return None
    dest = f"{CHAR_PATH}/{sub_dir}"
    ensure_dir(dest)
    for existing in list(EAL.list_assets(dest, True, False)):
        EAL.delete_asset(existing)
    task = unreal.AssetImportTask()
    task.filename = fbx_file
    task.destination_path = dest
    task.automated = True
    task.replace_existing = True
    task.save = True
    opts = unreal.FbxImportUI()
    opts.import_mesh = True
    opts.import_textures = False
    opts.import_materials = False
    opts.import_as_skeletal = True
    opts.import_animations = False
    opts.mesh_type_to_import = unreal.FBXImportType.FBXIT_SKELETAL_MESH
    opts.skeletal_mesh_import_data.set_editor_property("convert_scene", True)
    task.options = opts
    AT.import_asset_tasks([task])
    skm = None
    skel = None
    for p in EAL.list_assets(dest, True, False):
        a = EAL.load_asset(p)
        if isinstance(a, unreal.SkeletalMesh):
            skm = a
        elif isinstance(a, unreal.Skeleton):
            skel = a
    if skel and sk_manny:
        try:
            skel.add_compatible_skeleton(sk_manny)
            sk_manny.add_compatible_skeleton(skel)
            EAL.save_asset(skel.get_path_name())
            EAL.save_asset(sk_manny.get_path_name())
            log(f"COMPAT_LINKED {fbx_name}")
        except Exception as exc:
            log(f"COMPAT_NOTE {fbx_name}: {exc}")
    log(f"IMPORT_CHAR {fbx_name} ok={skm is not None} skel={skel.get_path_name() if skel else None}")
    return skm

def create_niagara_fx():
    ensure_dir(FX_PATH)
    # Find available Niagara system template in engine
    candidates = [
        "/Niagara/DefaultAssets/Templates/Systems/RadialBurst",
        "/Niagara/DefaultAssets/Templates/Systems/OmnidirectionalBurst",
        "/Niagara/DefaultAssets/Templates/Systems/Fountain",
    ]
    src = None
    for c in candidates:
        if EAL.does_asset_exist(c):
            src = c
            break
    log(f"NIAGARA_SRC={src}")
    for fx_name in ["NS_SaberHit", "NS_PerfectParry", "NS_PrismShockwave", "NS_RiftStrike", "NS_InkSlash", "NS_NoiseDissolve"]:
        dst = f"{FX_PATH}/{fx_name}"
        if EAL.does_asset_exist(dst):
            log(f"FX exists: {dst}")
            continue
        if src:
            ok = EAL.duplicate_asset(src, dst)
            if ok:
                EAL.save_asset(dst)
            log(f"FX_CREATED {dst} ok={ok}")

def run():
    ensure_dir(ENV_PATH)
    ensure_dir(ENV_MAT_PATH)
    ensure_dir(CHAR_PATH)
    ensure_dir(CHAR_MAT_PATH)

    # 1. Create Environment Materials
    m_cryst_teal = make_pbr_mat("M_Crystal_Teal", ENV_MAT_PATH, (0.06, 0.72, 0.80), metallic=0.1, roughness=0.10, emissive=(0.08, 0.85, 0.95), emissive_strength=3.6, translucent=True, opacity=0.84, fresnel_emissive=True)
    m_cryst_blue = make_pbr_mat("M_Crystal_Blue", ENV_MAT_PATH, (0.10, 0.48, 0.96), metallic=0.1, roughness=0.10, emissive=(0.14, 0.58, 1.0), emissive_strength=4.0, translucent=True, opacity=0.84, fresnel_emissive=True)
    m_stone      = make_pbr_mat("M_Christophsis_Stone", ENV_MAT_PATH, (0.34, 0.41, 0.46), metallic=0.08, roughness=0.72)
    m_glass      = make_pbr_mat("M_Christophsis_Glass", ENV_MAT_PATH, (0.08, 0.28, 0.40), metallic=0.68, roughness=0.12, emissive=(0.04, 0.18, 0.28), emissive_strength=0.6, fresnel_emissive=True)
    m_frame      = make_pbr_mat("M_Christophsis_Frame", ENV_MAT_PATH, (0.36, 0.44, 0.50), metallic=0.72, roughness=0.35)
    m_win_glow   = make_pbr_mat("M_Christophsis_WindowGlow", ENV_MAT_PATH, (0.35, 0.88, 1.0), metallic=0.1, roughness=0.2, emissive=(0.35, 0.90, 1.0), emissive_strength=5.5)
    m_rep_red    = make_pbr_mat("M_Republic_Red", ENV_MAT_PATH, (0.56, 0.08, 0.08), metallic=0.25, roughness=0.42)
    m_armor      = make_pbr_mat("M_Durasteel_Armor", ENV_MAT_PATH, (0.44, 0.48, 0.52), metallic=0.74, roughness=0.36)
    m_shield     = make_pbr_mat("M_Energy_Shield", ENV_MAT_PATH, (0.18, 0.82, 1.0), metallic=0.0, roughness=0.08, emissive=(0.20, 0.85, 1.0), emissive_strength=4.5, translucent=True, opacity=0.42, fresnel_emissive=True)
    m_plaza      = make_plaza_mat("M_Christophsis_Plaza", ENV_MAT_PATH)

    env_mat_map = {
        "Crystal_Teal": m_cryst_teal,
        "Crystal_Blue": m_cryst_blue,
        "Christophsis_Stone": m_stone,
        "Christophsis_Glass": m_glass,
        "Christophsis_Frame": m_frame,
        "Christophsis_WindowGlow": m_win_glow,
        "Republic_Red": m_rep_red,
        "Durasteel_Armor": m_armor,
        "Energy_Shield": m_shield,
    }

    # 2. Import Environment Static Meshes
    env_meshes = {}
    for name in [
        "SM_CrystalCluster_Tall", "SM_CrystalCluster_Small",
        "SM_Tower_Spire", "SM_Tower_TwinArch", "SM_CommandPost",
        "SM_TunnelWall", "SM_RepublicBarricade", "SM_Rubble_Debris", "SM_CrystalBridge"
    ]:
        sm = import_static_mesh(name)
        assign_mesh_materials(sm, env_mat_map, m_frame)
        env_meshes[name] = sm

    # 3. Create Character Materials & Import Characters rigged to SK_Mannequin
    m_b1_tan   = make_pbr_mat("M_B1_Tan", CHAR_MAT_PATH, (0.72, 0.58, 0.40), metallic=0.22, roughness=0.50)
    m_b1_joint = make_pbr_mat("M_B1_Joint", CHAR_MAT_PATH, (0.14, 0.13, 0.12), metallic=0.68, roughness=0.44)
    m_b2_armor = make_pbr_mat("M_B2_Gunmetal", CHAR_MAT_PATH, (0.18, 0.22, 0.29), metallic=0.82, roughness=0.32)
    m_b2_optic = make_pbr_mat("M_B2_Optic", CHAR_MAT_PATH, (1.0, 0.08, 0.05), metallic=0.1, roughness=0.2, emissive=(1.0, 0.12, 0.06), emissive_strength=12.0)
    m_cl_white = make_pbr_mat("M_Clone_Armor", CHAR_MAT_PATH, (0.86, 0.88, 0.90), metallic=0.12, roughness=0.28)
    m_cl_under = make_pbr_mat("M_Clone_Under", CHAR_MAT_PATH, (0.06, 0.06, 0.07), metallic=0.15, roughness=0.65)
    m_cl_visor = make_pbr_mat("M_Clone_Visor", CHAR_MAT_PATH, (0.02, 0.02, 0.03), metallic=0.88, roughness=0.08)
    m_cl_501   = make_pbr_mat("M_Clone_501stBlue", CHAR_MAT_PATH, (0.08, 0.28, 0.78), metallic=0.18, roughness=0.34)
    m_gun      = make_pbr_mat("M_Blaster_Metal", CHAR_MAT_PATH, (0.09, 0.09, 0.11), metallic=0.84, roughness=0.30)

    char_mat_map = {
        "B1_Tan": m_b1_tan,
        "B1_Joint": m_b1_joint,
        "B2_Gunmetal": m_b2_armor,
        "B2_Joint": m_b1_joint,
        "B2_Optic": m_b2_optic,
        "Clone_Armor": m_cl_white,
        "Clone_Under": m_cl_under,
        "Clone_Visor": m_cl_visor,
        "Clone_Accent": m_cl_501,
        "Blaster_Metal": m_gun,
    }

    sk_manny = EAL.load_asset("/Game/Characters/Mannequins/Meshes/SK_Mannequin")
    skm_b1 = import_skeletal_mesh("SK_B1_BattleDroid", "B1", sk_manny)
    skm_b2 = import_skeletal_mesh("SK_B2_SuperBattleDroid", "B2", sk_manny)
    skm_cl = import_skeletal_mesh("SK_CloneTrooper_P2", "Clone", sk_manny)
    assign_mesh_materials(skm_b1, char_mat_map, m_b1_tan)
    assign_mesh_materials(skm_b2, char_mat_map, m_b2_armor)
    assign_mesh_materials(skm_cl, char_mat_map, m_cl_white)

    # Wire Character DataAsset slots
    abp_unarmed = unreal.load_class(None, "/Game/Characters/Mannequins/Animations/ABP_Unarmed.ABP_Unarmed_C")
    slot_assignments = {
        "DA_B1": skm_b1,
        "DA_Commando": skm_b1,
        "DA_B2": skm_b2,
        "DA_Rex": skm_cl,
        "DA_Cody": skm_cl,
        "DA_Trooper501": skm_cl,
        "DA_Trooper212": skm_cl,
    }
    for slot_name, skm in slot_assignments.items():
        slot_path = f"/Game/Data/Slots/{slot_name}"
        if skm and EAL.does_asset_exist(slot_path):
            slot = EAL.load_asset(slot_path)
            if slot:
                slot.set_editor_property("body_mesh", skm)
                if abp_unarmed:
                    slot.set_editor_property("anim_class", abp_unarmed)
                EAL.save_asset(slot_path)
                log(f"SLOT_SET {slot_name} -> {skm.get_name()}")

    # 4. Upgrade M_SaberBlade & Create Niagara FX
    upgrade_saber_blade_mat()
    create_niagara_fx()

    # 5. Dress L_Christophsis.umap (preserving gameplay actors, collision & tags!)
    lvl_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    act_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    lvl_sub.load_level(MAP_PATH)

    # Remove previously added upgrade dressing if re-running
    for a in list(act_sub.get_all_level_actors()):
        if "ORUpgradeDecor" in [str(t) for t in a.tags]:
            act_sub.destroy_actor(a)

    def spawn_decor(mesh, loc, rot, scale, label, collision=True):
        if not mesh:
            return None
        a = act_sub.spawn_actor_from_class(unreal.StaticMeshActor, loc, rot)
        if not a:
            return None
        a.set_actor_label(label)
        a.tags = ["ORBuilt", "ORUpgradeDecor"]
        smc = a.static_mesh_component
        smc.set_mobility(unreal.ComponentMobility.MOVABLE)
        smc.set_static_mesh(mesh)
        a.set_actor_scale3d(scale)
        smc.set_collision_enabled(unreal.CollisionEnabled.QUERY_AND_PHYSICS if collision else unreal.CollisionEnabled.NO_COLLISION)
        return a

    for a in list(act_sub.get_all_level_actors()):
        label = a.get_actor_label()
        tags = [str(t) for t in a.tags]
        if isinstance(a, unreal.StaticMeshActor):
            smc = a.static_mesh_component
            if label == "ChristophsisFloor" or "ORGround" in tags:
                if m_plaza:
                    smc.set_material(0, m_plaza)
            elif label == "CrystalSpan" or "ORSpan" in tags:
                if env_meshes["SM_CrystalBridge"]:
                    smc.set_static_mesh(env_meshes["SM_CrystalBridge"])
                    a.set_actor_location(unreal.Vector(0, 0, 20), False, False)
                    a.set_actor_scale3d(unreal.Vector(1.0, 1.0, 1.0))
            elif label.startswith("CrystalL_") or label.startswith("CrystalR_"):
                if env_meshes["SM_CrystalCluster_Tall"]:
                    idx = int(label.split("_")[-1]) if "_" in label else 0
                    loc = a.get_actor_location()
                    smc.set_static_mesh(env_meshes["SM_CrystalCluster_Tall"])
                    a.set_actor_location(unreal.Vector(loc.x, loc.y, -5.0), False, False)
                    s = 1.35 + (idx % 3) * 0.35
                    a.set_actor_scale3d(unreal.Vector(s, s, s * 1.15))
            elif label.startswith("Cover_"):
                idx = int(label.split("_")[-1]) if "_" in label else 0
                loc = a.get_actor_location()
                if idx % 3 == 0 and env_meshes["SM_Rubble_Debris"]:
                    smc.set_static_mesh(env_meshes["SM_Rubble_Debris"])
                    a.set_actor_location(unreal.Vector(loc.x, loc.y, 0.0), False, False)
                    a.set_actor_rotation(unreal.Rotator(0, 0, idx * 47.0), False)
                    a.set_actor_scale3d(unreal.Vector(0.85, 0.85, 0.85))
                elif env_meshes["SM_RepublicBarricade"]:
                    smc.set_static_mesh(env_meshes["SM_RepublicBarricade"])
                    a.set_actor_location(unreal.Vector(loc.x, loc.y, 0.0), False, False)
                    yaw = 90.0 if loc.y > 0 else -90.0
                    a.set_actor_rotation(unreal.Rotator(0, 0, yaw + (idx % 3 - 1) * 10.0), False)
                    a.set_actor_scale3d(unreal.Vector(1.0, 1.0, 1.0))
            elif label in ("CrystalTunnel", "CrystalTunnelRight") or "ORTunnel" in tags:
                if env_meshes["SM_TunnelWall"]:
                    loc = a.get_actor_location()
                    smc.set_static_mesh(env_meshes["SM_TunnelWall"])
                    a.set_actor_location(unreal.Vector(loc.x, loc.y, 0.0), False, False)
                    a.set_actor_scale3d(unreal.Vector(1.1, 1.0, 1.1))
            elif label == "CaveIn" or "ORCaveIn" in tags:
                if env_meshes["SM_Rubble_Debris"]:
                    loc = a.get_actor_location()
                    smc.set_static_mesh(env_meshes["SM_Rubble_Debris"])
                    a.set_actor_location(unreal.Vector(loc.x, loc.y, 0.0), False, False)
                    a.set_actor_scale3d(unreal.Vector(1.25, 1.25, 1.25))
            elif label == "CommandPost" or "ORCommand" in tags:
                if env_meshes["SM_CommandPost"]:
                    loc = a.get_actor_location()
                    smc.set_static_mesh(env_meshes["SM_CommandPost"])
                    a.set_actor_location(unreal.Vector(loc.x, loc.y, 0.0), False, False)
                    a.set_actor_scale3d(unreal.Vector(1.0, 1.0, 1.0))
            elif label == "NorthTower" or "ORTower" in tags:
                if env_meshes["SM_Tower_Spire"]:
                    loc = a.get_actor_location()
                    smc.set_static_mesh(env_meshes["SM_Tower_Spire"])
                    a.set_actor_location(unreal.Vector(loc.x, loc.y, 0.0), False, False)
                    a.set_actor_scale3d(unreal.Vector(1.2, 1.2, 1.35))
        elif isinstance(a, unreal.DirectionalLight):
            comp = a.get_component_by_class(unreal.DirectionalLightComponent)
            if comp:
                comp.set_intensity(6.5)
                comp.set_light_color(unreal.LinearColor(0.94, 0.98, 1.0, 1.0))
                a.set_actor_rotation(unreal.Rotator(0.0, -34.0, 38.0), False)
        elif isinstance(a, unreal.SkyLight):
            comp = a.get_component_by_class(unreal.SkyLightComponent)
            if comp:
                comp.set_intensity(1.15)
                comp.set_editor_property("real_time_capture", True)
        elif isinstance(a, unreal.SkyAtmosphere):
            comp = a.get_component_by_class(unreal.SkyAtmosphereComponent)
            if comp:
                try:
                    comp.set_editor_property("rayleigh_scattering", unreal.LinearColor(0.08, 0.34, 0.72, 1.0))
                    comp.set_editor_property("mie_scattering_scale", 0.012)
                    comp.set_editor_property("mie_anisotropy", 0.82)
                except Exception as exc:
                    log(f"SkyAtmosphere tweak note: {exc}")
        elif isinstance(a, unreal.ExponentialHeightFog):
            comp = a.get_component_by_class(unreal.ExponentialHeightFogComponent)
            if comp:
                comp.set_editor_property("fog_density", 0.008)
                comp.set_editor_property("fog_height_falloff", 0.14)
                try:
                    comp.set_editor_property("fog_inscattering_luminance", unreal.LinearColor(0.32, 0.68, 0.90, 1.0))
                except Exception:
                    try:
                        comp.set_fog_inscattering_color(unreal.LinearColor(0.32, 0.68, 0.90, 1.0))
                    except Exception:
                        pass
        elif isinstance(a, unreal.PostProcessVolume):
            a.set_editor_property("unbound", True)
            s = a.get_editor_property("settings")
            s.set_editor_property("override_bloom_intensity", True)
            s.set_editor_property("bloom_intensity", 1.35)
            s.set_editor_property("override_bloom_threshold", True)
            s.set_editor_property("bloom_threshold", 0.85)
            s.set_editor_property("override_vignette_intensity", True)
            s.set_editor_property("vignette_intensity", 0.28)
            s.set_editor_property("override_motion_blur_amount", True)
            s.set_editor_property("motion_blur_amount", 0.0)
            s.set_editor_property("override_film_slope", True)
            s.set_editor_property("film_slope", 0.88)
            s.set_editor_property("override_film_toe", True)
            s.set_editor_property("film_toe", 0.55)
            s.set_editor_property("override_color_contrast", True)
            s.set_editor_property("color_contrast", unreal.Vector4(1.06, 1.07, 1.08, 1.0))
            s.set_editor_property("override_color_saturation", True)
            s.set_editor_property("color_saturation", unreal.Vector4(1.08, 1.08, 1.12, 1.0))
            try:
                s.set_editor_property("override_film_grain_intensity", True)
                s.set_editor_property("film_grain_intensity", 0.18)
            except Exception:
                pass
            a.set_editor_property("settings", s)

    # Add Christophsis Skyline Towers & Foreground Crystal Outcrops!
    spire = env_meshes["SM_Tower_Spire"]
    twin = env_meshes["SM_Tower_TwinArch"]
    c_small = env_meshes["SM_CrystalCluster_Small"]
    c_tall = env_meshes["SM_CrystalCluster_Tall"]
    rubble = env_meshes["SM_Rubble_Debris"]

    # Flanking crystal-glass skyscrapers along both sides of the avenue
    for i in range(9):
        x = -4600.0 + i * 1450.0
        mesh_l = spire if i % 2 == 0 else twin
        mesh_r = twin if i % 2 == 0 else spire
        spawn_decor(mesh_l, unreal.Vector(x, -2950.0 - (i % 2) * 450.0, 0.0), unreal.Rotator(0, 0, (i % 3) * 15.0), unreal.Vector(1.2, 1.2, 1.15 + (i % 3) * 0.25), f"SkyscraperL_{i}", False)
        spawn_decor(mesh_r, unreal.Vector(x + 400.0, 2950.0 + ((i + 1) % 2) * 450.0, 0.0), unreal.Rotator(0, 0, 180.0 - (i % 3) * 12.0), unreal.Vector(1.25, 1.25, 1.2 + ((i + 1) % 3) * 0.22), f"SkyscraperR_{i}", False)

    # Distant horizon silhouette towers beyond the command post
    for i, (tx, ty, ts) in enumerate([
        (9200.0, -2400.0, 1.8), (9800.0, 0.0, 2.1), (9400.0, 2600.0, 1.7),
        (8600.0, -4800.0, 1.6), (8800.0, 4800.0, 1.6),
    ]):
        spawn_decor(spire if i % 2 == 0 else twin, unreal.Vector(tx, ty, 0.0), unreal.Rotator(0, 0, i * 25.0), unreal.Vector(ts, ts, ts * 1.1), f"HorizonTower_{i}", False)

    # Hero crystal spire clusters near spawn & bridge approaches so crystals are immediately visible in frame
    hero_crystals = [
        (-4400.0, -980.0, 1.15, c_tall), (-4350.0, 980.0, 1.05, c_tall),
        (-3400.0, -1050.0, 1.25, c_tall), (-3200.0, 1080.0, 1.2, c_tall),
        (-1300.0, -680.0, 1.1, c_small), (-1300.0, 680.0, 1.1, c_small),
        (1300.0, -680.0, 1.15, c_small), (1300.0, 680.0, 1.15, c_small),
        (-4750.0, 640.0, 1.0, c_small),  # crystal jutting from CaveIn
    ]
    for i, (cx, cy, cs, cm) in enumerate(hero_crystals):
        spawn_decor(cm, unreal.Vector(cx, cy, -5.0), unreal.Rotator(0, 0, i * 37.0), unreal.Vector(cs, cs, cs), f"HeroCrystal_{i}", False)

    # Extra rubble scatter along the avenue edges
    for i in range(8):
        rx = -4200.0 + i * 1150.0
        ry = -820.0 if i % 2 == 0 else 820.0
        spawn_decor(rubble, unreal.Vector(rx, ry, 0.0), unreal.Rotator(0, 0, i * 53.0), unreal.Vector(0.9, 0.9, 0.9), f"BattleRubble_{i}", False)

    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    ok = unreal.EditorLoadingAndSavingUtils.save_map(world, MAP_PATH)
    log(f"SAVED_MAP={ok}")
    log("UPGRADE_SCRIPT_COMPLETE")

run()
