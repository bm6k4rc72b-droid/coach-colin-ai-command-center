import os, glob, unreal

def log(m):
    unreal.log("M2M_STEP1: " + str(m))

EAL = unreal.EditorAssetLibrary
tools = unreal.AssetToolsHelpers.get_asset_tools()

# Inspect BS_Idle_Walk_Run_Anakin BlendSample properties
bs = EAL.load_asset("/Game/Imported/Anakin/Anims/BS_Idle_Walk_Run_Anakin")
if bs:
    samples = bs.get_editor_property("sample_data")
    log("BS samples count=%d" % len(samples))
    if len(samples) > 0:
        s0 = samples[0]
        log("BlendSample attrs: " + str([x for x in dir(s0) if not x.startswith("_")]))
        for i, s in enumerate(samples):
            try:
                log("  sample %d: anim=%s val=%s rate=%s" % (i, s.get_editor_property("animation").get_name() if s.get_editor_property("animation") else None, s.get_editor_property("sample_value"), s.get_editor_property("rate_scale")))
            except Exception as e:
                log("  sample %d err: %s" % (i, e))

# 1. Import SK_M2M skeletal mesh from Idle.fbx
fbx_dir = os.environ.get("OUTERRIM_M2M_FBX") or os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "Saved", "m2m_fbx")
)
fbx_files = sorted(glob.glob(os.path.join(fbx_dir, "**", "*.fbx"), recursive=True))
log("Found %d FBX files" % len(fbx_files))

idle_fbx = next((f for f in fbx_files if os.path.basename(f).lower() == "idle.fbx"), fbx_files[0])

m2m_root = "/Game/Anims/M2M"
raw_folder = m2m_root + "/Raw"
rig_folder = m2m_root + "/Rigs"

skm_path = m2m_root + "/SK_M2M"
if not EAL.does_asset_exist(skm_path):
    task = unreal.AssetImportTask()
    task.filename = idle_fbx
    task.destination_path = m2m_root
    task.destination_name = "SK_M2M"
    task.automated = True
    task.replace_existing = True
    task.save = True
    opts = unreal.FbxImportUI()
    opts.import_mesh = True
    opts.import_as_skeletal = True
    opts.import_animations = False
    opts.import_materials = False
    opts.import_textures = False
    opts.mesh_type_to_import = unreal.FBXImportType.FBXIT_SKELETAL_MESH
    task.options = opts
    tools.import_asset_tasks([task])
    log("Imported SK_M2M -> " + str(task.imported_object_paths))

skm_m2m = EAL.load_asset(skm_path)
skel_m2m = skm_m2m.get_editor_property("skeleton") if skm_m2m else None
log("SK_M2M=%s skeleton=%s" % (skm_m2m, skel_m2m.get_path_name() if skel_m2m else None))

# 2. Import all 59 FBXs as AnimSequences onto SK_M2M_Skeleton
tasks = []
for f in fbx_files:
    name = os.path.splitext(os.path.basename(f))[0]
    dest_asset = raw_folder + "/" + name
    if EAL.does_asset_exist(dest_asset):
        continue
    task = unreal.AssetImportTask()
    task.filename = f
    task.destination_path = raw_folder
    task.destination_name = name
    task.automated = True
    task.replace_existing = True
    task.save = False
    opts = unreal.FbxImportUI()
    opts.import_mesh = False
    opts.import_as_skeletal = True
    opts.import_animations = True
    opts.import_materials = False
    opts.import_textures = False
    opts.skeleton = skel_m2m
    opts.mesh_type_to_import = unreal.FBXImportType.FBXIT_ANIMATION
    task.options = opts
    tasks.append(task)

if tasks:
    log("Importing %d anim sequences..." % len(tasks))
    tools.import_asset_tasks(tasks)
    log("Done importing anim sequences")

raw_assets = EAL.list_assets(raw_folder, recursive=False)
log("Raw anim count: %d" % len(raw_assets))
for p in raw_assets[:8]:
    a = EAL.load_asset(p)
    if isinstance(a, unreal.AnimSequence):
        log("  Sample %s: len=%.3fs" % (a.get_name(), a.get_play_length()))

# 3. Create IK Rigs for M2M, B1, B2, Clone
def make_ik_rig(name, mesh_path):
    mesh = EAL.load_asset(mesh_path)
    p = rig_folder + "/" + name
    if EAL.does_asset_exist(p):
        rig = EAL.load_asset(p)
    else:
        rig = unreal.IKRigDefinitionFactory.create_new_ik_rig_asset(rig_folder, name)
    ctrl = unreal.IKRigController.get_controller(rig)
    ctrl.set_skeletal_mesh(mesh)
    ok = ctrl.apply_auto_generated_retarget_definition()
    chains = [str(ch.get_editor_property("chain_name")) for ch in ctrl.get_retarget_chains()]
    log("%s auto_def=%s root=%s chains=%s" % (name, ok, ctrl.get_retarget_root(), chains))
    EAL.save_asset(p)
    return rig, mesh

ik_m2m, _ = make_ik_rig("IK_M2M", skm_path)
ik_b1, skm_b1 = make_ik_rig("IK_B1", "/Game/Characters/OuterRim/B1/SK_B1_BattleDroid")
ik_b2, skm_b2 = make_ik_rig("IK_B2", "/Game/Characters/OuterRim/B2/SK_B2_SuperBattleDroid")
ik_clone, skm_clone = make_ik_rig("IK_Clone", "/Game/Characters/OuterRim/Clone/SK_CloneTrooper_P2")

ik_manny = EAL.load_asset("/Game/Imported/Anakin/Rigs/IK_Manny")
ik_anakin = EAL.load_asset("/Game/Imported/Anakin/Rigs/IK_Anakin")
skm_manny = EAL.load_asset("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple")
skm_anakin = EAL.load_asset("/Game/Imported/Anakin/anakin_ue")

def make_rtg(name, src_rig, src_mesh, tgt_rig, tgt_mesh, auto_align=True):
    p = rig_folder + "/" + name
    if EAL.does_asset_exist(p):
        rt = EAL.load_asset(p)
    else:
        rt = tools.create_asset(name, rig_folder, unreal.IKRetargeter, unreal.IKRetargetFactory())
    rc = unreal.IKRetargeterController.get_controller(rt)
    S = unreal.RetargetSourceOrTarget
    rc.set_ik_rig(S.SOURCE, src_rig)
    rc.set_ik_rig(S.TARGET, tgt_rig)
    rc.set_preview_mesh(S.SOURCE, src_mesh)
    rc.set_preview_mesh(S.TARGET, tgt_mesh)
    if rc.get_num_retarget_ops() == 0:
        rc.add_default_ops()
    rc.auto_map_chains(unreal.AutoMapChainType.FUZZY, True)
    if auto_align:
        try:
            rc.auto_align_all_bones(S.TARGET)
            log(name + " auto_align_all_bones(TARGET) OK")
        except Exception as e:
            log(name + " auto_align note: " + str(e))
    log(name + " ops=" + str([str(rc.get_op_name(i)) for i in range(rc.get_num_retarget_ops())]))
    EAL.save_asset(p)
    return rt

make_rtg("RTG_M2M_Manny", ik_m2m, skm_m2m, ik_manny, skm_manny, auto_align=True)
make_rtg("RTG_M2M_Anakin", ik_m2m, skm_m2m, ik_anakin, skm_anakin, auto_align=True)
make_rtg("RTG_M2M_B1", ik_m2m, skm_m2m, ik_b1, skm_b1, auto_align=True)
make_rtg("RTG_M2M_B2", ik_m2m, skm_m2m, ik_b2, skm_b2, auto_align=True)
make_rtg("RTG_M2M_Clone", ik_m2m, skm_m2m, ik_clone, skm_clone, auto_align=True)
# Also Manny -> B1/B2/Clone so we can retarget ABP_Unarmed cleanly!
make_rtg("RTG_Manny_B1", ik_manny, skm_manny, ik_b1, skm_b1, auto_align=True)
make_rtg("RTG_Manny_B2", ik_manny, skm_manny, ik_b2, skm_b2, auto_align=True)
make_rtg("RTG_Manny_Clone", ik_manny, skm_manny, ik_clone, skm_clone, auto_align=True)

EAL.save_directory(m2m_root, False, True)
log("ALL_DONE")
