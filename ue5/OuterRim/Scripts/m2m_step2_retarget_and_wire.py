import unreal

def log(m):
    unreal.log("M2M_STEP2: " + str(m))

EAL = unreal.EditorAssetLibrary
reg = unreal.AssetRegistryHelpers.get_asset_registry()
tools = unreal.AssetToolsHelpers.get_asset_tools()

skm_m2m    = EAL.load_asset("/Game/Anims/M2M/SK_M2M")
skm_manny  = EAL.load_asset("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple")
skm_anakin = EAL.load_asset("/Game/Imported/Anakin/anakin_ue")
skm_b1     = EAL.load_asset("/Game/Characters/OuterRim/B1/SK_B1_BattleDroid")
skm_b2     = EAL.load_asset("/Game/Characters/OuterRim/B2/SK_B2_SuperBattleDroid")
skm_clone  = EAL.load_asset("/Game/Characters/OuterRim/Clone/SK_CloneTrooper_P2")

rtg_m2m_anakin = EAL.load_asset("/Game/Anims/M2M/Rigs/RTG_M2M_Anakin")
rtg_m2m_manny  = EAL.load_asset("/Game/Anims/M2M/Rigs/RTG_M2M_Manny")
rtg_m2m_b1     = EAL.load_asset("/Game/Anims/M2M/Rigs/RTG_M2M_B1")
rtg_m2m_b2     = EAL.load_asset("/Game/Anims/M2M/Rigs/RTG_M2M_B2")
rtg_m2m_clone  = EAL.load_asset("/Game/Anims/M2M/Rigs/RTG_M2M_Clone")

rtg_manny_b1    = EAL.load_asset("/Game/Anims/M2M/Rigs/RTG_Manny_B1")
rtg_manny_b2    = EAL.load_asset("/Game/Anims/M2M/Rigs/RTG_Manny_B2")
rtg_manny_clone = EAL.load_asset("/Game/Anims/M2M/Rigs/RTG_Manny_Clone")

def batch_retarget(asset_paths, src_mesh, tgt_mesh, rtg, target_folder, suffix, include_refs=False):
    ads = []
    for p in asset_paths:
        a = EAL.load_asset(p)
        if a:
            ads.append(reg.get_asset_by_object_path(a.get_path_name()))
        else:
            log("WARN missing source asset: " + p)
    if not ads:
        return []
    inputs = unreal.IKRetargetBatchOperationInputs()
    inputs.set_editor_property("assets_to_retarget", ads)
    inputs.set_editor_property("source_mesh", src_mesh)
    inputs.set_editor_property("target_mesh", tgt_mesh)
    inputs.set_editor_property("ik_retarget_asset", rtg)
    inputs.set_editor_property("suffix", suffix)
    inputs.set_editor_property("target_path", target_folder)
    inputs.set_editor_property("include_referenced_assets", include_refs)
    inputs.set_editor_property("overwrite_existing_files", True)
    out = unreal.IKRetargetBatchOperation.run_batch_retarget(inputs)
    log("Batch -> %s (%s): %d assets" % (target_folder, suffix, len(out)))
    for a in out:
        obj = EAL.load_asset(str(a.package_name))
        if obj:
            EAL.save_loaded_asset(obj, False)
    return [str(a.package_name) for a in out]

def fix_anakin_scale(anim_path):
    a = EAL.load_asset(anim_path)
    if not isinstance(a, unreal.AnimSequence):
        return
    n = max(int(a.get_editor_property("number_of_sampled_keys")), 2)
    ctrl = a.get_editor_property("controller")
    pos, rots, scales = [], [], []
    for i in range(n):
        t = unreal.AnimationLibrary.get_bone_pose_for_frame(a, "root", i, False)
        pos.append(t.translation)
        rots.append(t.rotation)
        scales.append(unreal.Vector(100.0, 100.0, 100.0))
    ctrl.set_bone_track_keys("root", pos, rots, scales, False)
    pos, rots, scales = [], [], []
    for i in range(n):
        t = unreal.AnimationLibrary.get_bone_pose_for_frame(a, "Hips", i, False)
        p = t.translation
        if abs(p.z) > 5.0 or abs(p.x) > 5.0 or abs(p.y) > 5.0:
            p = unreal.Vector(p.x / 100.0, p.y / 100.0, p.z / 100.0)
        pos.append(p)
        rots.append(t.rotation)
        scales.append(t.scale3d)
    ctrl.set_bone_track_keys("Hips", pos, rots, scales, False)
    EAL.save_asset(anim_path)

def make_montage(folder, mname, seq_path, skel):
    mpath = folder + "/" + mname
    seq = EAL.load_asset(seq_path)
    if not seq:
        log("WARN missing seq for montage %s: %s" % (mname, seq_path))
        return None
    if EAL.does_asset_exist(mpath):
        EAL.delete_asset(mpath)
    fac = unreal.AnimMontageFactory()
    fac.set_editor_property("target_skeleton", skel)
    fac.set_editor_property("source_animation", seq)
    m = tools.create_asset(mname, folder, unreal.AnimMontage, fac)
    if m:
        EAL.save_asset(mpath)
        log("Montage %s -> %s (len=%.3fs)" % (mpath, seq.get_name(), m.get_play_length()))
    return m

def update_blendspace(bs_path, idle_seq, walk_fwd, walk_left, walk_right, walk_bwd, run_fwd, run_left=None, run_right=None, run_bwd=None, walk_rate=1.0, run_rate=1.0):
    bs = EAL.load_asset(bs_path)
    if not bs:
        log("WARN missing blendspace: " + bs_path)
        return
    samples = list(bs.get_editor_property("sample_data"))
    new_samples = []
    for s in samples:
        v = s.get_editor_property("sample_value")
        x, y = float(v.x), float(v.y)
        rate = 1.0
        if y < 10.0:
            seq = idle_seq
        elif y < 450.0:
            rate = walk_rate
            if abs(x) <= 50.0:
                seq = walk_fwd
            elif x <= -80.0 and x >= -100.0:
                seq = walk_left or walk_fwd
            elif x >= 80.0 and x <= 100.0:
                seq = walk_right or walk_fwd
            else:
                seq = walk_bwd or walk_fwd
        else:
            rate = run_rate
            if abs(x) <= 50.0:
                seq = run_fwd
            elif x <= -80.0 and x >= -100.0:
                seq = run_left or walk_left or run_fwd
                if run_left is None and walk_left is not None:
                    rate = max(run_rate, 1.35)
            elif x >= 80.0 and x <= 100.0:
                seq = run_right or walk_right or run_fwd
                if run_right is None and walk_right is not None:
                    rate = max(run_rate, 1.35)
            else:
                seq = run_bwd or walk_bwd or run_fwd
                if run_bwd is None and walk_bwd is not None:
                    rate = max(run_rate, 1.35)
        if seq:
            s.set_editor_property("animation", seq)
            s.set_editor_property("rate_scale", float(rate))
        new_samples.append(s)
    bs.set_editor_property("sample_data", new_samples)
    EAL.save_asset(bs_path)
    log("Updated BlendSpace %s (%d samples)" % (bs_path, len(new_samples)))

# ==========================================================
# 1. ANAKIN
# ==========================================================
anakin_clips = [
    "Idle", "IdleArmed", "Walk", "WalkArmed", "Run", "RunArmed", "Sprint",
    "StrafeLeft", "StrafeRight", "WalkBack", "Jump", "Fall", "Land",
    "Light1", "Light2", "Light3", "Heavy", "Guard", "GuardHigh", "GuardHit", "Parry",
    "ForcePush", "ForcePushTwoHand", "HitReact", "Death", "Dodge", "DodgeLeft", "DodgeRight"
]
anakin_raw = ["/Game/Anims/M2M/Raw/" + c for c in anakin_clips]
anakin_out = batch_retarget(anakin_raw, skm_m2m, skm_anakin, rtg_m2m_anakin, "/Game/Anims/M2M/Anakin", "_Anakin", False)

log("Applying Anakin root-scale 100 + Hips/100 fix to %d clips..." % len(anakin_out))
for p in anakin_out:
    fix_anakin_scale(p)

# Verify Anakin sample bone transforms
idle_a = EAL.load_asset("/Game/Anims/M2M/Anakin/IdleArmed_Anakin")
if idle_a:
    r = unreal.AnimationLibrary.get_bone_pose_for_time(idle_a, "root", 0.0, False)
    h = unreal.AnimationLibrary.get_bone_pose_for_time(idle_a, "Hips", 0.0, False)
    log("CHECK IdleArmed_Anakin: len=%.3fs rootScale=%s hips=%s" % (idle_a.get_play_length(), r.scale3d, h.translation))

# Rebuild Anakin BlendSpace (using Armed idle/walk/run so saber stance is active!)
update_blendspace(
    "/Game/Imported/Anakin/Anims/BS_Idle_Walk_Run_Anakin",
    idle_seq   = EAL.load_asset("/Game/Anims/M2M/Anakin/IdleArmed_Anakin"),
    walk_fwd   = EAL.load_asset("/Game/Anims/M2M/Anakin/WalkArmed_Anakin"),
    walk_left  = EAL.load_asset("/Game/Anims/M2M/Anakin/StrafeLeft_Anakin"),
    walk_right = EAL.load_asset("/Game/Anims/M2M/Anakin/StrafeRight_Anakin"),
    walk_bwd   = EAL.load_asset("/Game/Anims/M2M/Anakin/WalkBack_Anakin"),
    run_fwd    = EAL.load_asset("/Game/Anims/M2M/Anakin/RunArmed_Anakin"),
)

# Rebuild Anakin Montages
anakin_skel = EAL.load_asset("/Game/Imported/Anakin/anakin_ue_Skeleton")
anakin_montages = [
    ("AM_Anakin_Combo1",       "/Game/Anims/M2M/Anakin/Light1_Anakin"),
    ("AM_Anakin_Combo2",       "/Game/Anims/M2M/Anakin/Light2_Anakin"),
    ("AM_Anakin_Combo3",       "/Game/Anims/M2M/Anakin/Light3_Anakin"),
    ("AM_Anakin_Heavy",        "/Game/Anims/M2M/Anakin/Heavy_Anakin"),
    ("AM_Anakin_Guard",        "/Game/Anims/M2M/Anakin/Guard_Anakin"),
    ("AM_Anakin_GuardHit",     "/Game/Anims/M2M/Anakin/GuardHit_Anakin"),
    ("AM_Anakin_Parry",        "/Game/Anims/M2M/Anakin/Parry_Anakin"),
    ("AM_Anakin_Force",        "/Game/Anims/M2M/Anakin/ForcePush_Anakin"),
    ("AM_Anakin_ForceTwoHand", "/Game/Anims/M2M/Anakin/ForcePushTwoHand_Anakin"),
    ("AM_Anakin_HitReact",     "/Game/Anims/M2M/Anakin/HitReact_Anakin"),
    ("AM_Anakin_Death",        "/Game/Anims/M2M/Anakin/Death_Anakin"),
    ("AM_Anakin_Dodge",        "/Game/Anims/M2M/Anakin/Dodge_Anakin"),
]
for mname, spath in anakin_montages:
    make_montage("/Game/Imported/Anakin/Anims", mname, spath, anakin_skel)

# ==========================================================
# 2. CLONES (SK_CloneTrooper_P2)
# ==========================================================
abp_unarmed = "/Game/Characters/Mannequins/Anims/Unarmed/ABP_Unarmed"
clone_abp_out = batch_retarget([abp_unarmed], skm_manny, skm_clone, rtg_manny_clone, "/Game/Anims/M2M/Clone", "_Clone", True)
clone_clips = ["RifleIdle", "RifleWalk", "RifleRun", "RifleFire", "HitReact", "Death"]
batch_retarget(["/Game/Anims/M2M/Raw/" + c for c in clone_clips], skm_m2m, skm_clone, rtg_m2m_clone, "/Game/Anims/M2M/Clone", "_Clone", False)

# Find the retargeted BlendSpace for Clone
clone_bs = next((p for p in clone_abp_out if "BS_Idle_Walk_Run" in p), "/Game/Anims/M2M/Clone/BS_Idle_Walk_Run_Clone")
update_blendspace(
    clone_bs,
    idle_seq   = EAL.load_asset("/Game/Anims/M2M/Clone/RifleIdle_Clone"),
    walk_fwd   = EAL.load_asset("/Game/Anims/M2M/Clone/RifleWalk_Clone"),
    walk_left  = EAL.load_asset("/Game/Anims/M2M/Clone/RifleWalk_Clone"),
    walk_right = EAL.load_asset("/Game/Anims/M2M/Clone/RifleWalk_Clone"),
    walk_bwd   = EAL.load_asset("/Game/Anims/M2M/Clone/RifleWalk_Clone"),
    run_fwd    = EAL.load_asset("/Game/Anims/M2M/Clone/RifleRun_Clone"),
)
clone_skel = skm_clone.get_editor_property("skeleton")
make_montage("/Game/Anims/M2M/Clone", "AM_Clone_Shoot",    "/Game/Anims/M2M/Clone/RifleFire_Clone", clone_skel)
make_montage("/Game/Anims/M2M/Clone", "AM_Clone_HitReact", "/Game/Anims/M2M/Clone/HitReact_Clone",  clone_skel)
make_montage("/Game/Anims/M2M/Clone", "AM_Clone_Death",    "/Game/Anims/M2M/Clone/Death_Clone",     clone_skel)

clone_abp_path = next((p for p in clone_abp_out if "ABP_Unarmed" in p), "/Game/Anims/M2M/Clone/ABP_Unarmed_Clone")
clone_abp = EAL.load_asset(clone_abp_path)
if clone_abp:
    gen = clone_abp.generated_class()
    for slot_name in ["DA_Rex", "DA_Cody", "DA_Trooper501", "DA_Trooper212"]:
        sp = "/Game/Data/Slots/" + slot_name
        slot = EAL.load_asset(sp)
        if slot:
            slot.set_editor_property("anim_class", gen)
            EAL.save_asset(sp)
            log("Wired %s -> %s" % (slot_name, gen))

# ==========================================================
# 3. B1 DROIDS (SK_B1_BattleDroid)
# ==========================================================
b1_abp_out = batch_retarget([abp_unarmed], skm_manny, skm_b1, rtg_manny_b1, "/Game/Anims/M2M/B1", "_B1", True)
b1_clips = ["DroidIdle", "DroidWalk", "DroidShoot", "HitReact", "Death"]
batch_retarget(["/Game/Anims/M2M/Raw/" + c for c in b1_clips], skm_m2m, skm_b1, rtg_m2m_b1, "/Game/Anims/M2M/B1", "_B1", False)

b1_bs = next((p for p in b1_abp_out if "BS_Idle_Walk_Run" in p), "/Game/Anims/M2M/B1/BS_Idle_Walk_Run_B1")
update_blendspace(
    b1_bs,
    idle_seq   = EAL.load_asset("/Game/Anims/M2M/B1/DroidIdle_B1"),
    walk_fwd   = EAL.load_asset("/Game/Anims/M2M/B1/DroidWalk_B1"),
    walk_left  = EAL.load_asset("/Game/Anims/M2M/B1/DroidWalk_B1"),
    walk_right = EAL.load_asset("/Game/Anims/M2M/B1/DroidWalk_B1"),
    walk_bwd   = EAL.load_asset("/Game/Anims/M2M/B1/DroidWalk_B1"),
    run_fwd    = EAL.load_asset("/Game/Anims/M2M/B1/DroidWalk_B1"),
    walk_rate  = 0.85,
    run_rate   = 1.05,
)
b1_skel = skm_b1.get_editor_property("skeleton")
make_montage("/Game/Anims/M2M/B1", "AM_B1_Shoot",    "/Game/Anims/M2M/B1/DroidShoot_B1", b1_skel)
make_montage("/Game/Anims/M2M/B1", "AM_B1_HitReact", "/Game/Anims/M2M/B1/HitReact_B1",   b1_skel)
make_montage("/Game/Anims/M2M/B1", "AM_B1_Death",    "/Game/Anims/M2M/B1/Death_B1",      b1_skel)

b1_abp_path = next((p for p in b1_abp_out if "ABP_Unarmed" in p), "/Game/Anims/M2M/B1/ABP_Unarmed_B1")
b1_abp = EAL.load_asset(b1_abp_path)
if b1_abp:
    gen = b1_abp.generated_class()
    for slot_name in ["DA_B1", "DA_Commando"]:
        sp = "/Game/Data/Slots/" + slot_name
        slot = EAL.load_asset(sp)
        if slot:
            slot.set_editor_property("anim_class", gen)
            EAL.save_asset(sp)
            log("Wired %s -> %s" % (slot_name, gen))

# ==========================================================
# 4. B2 SUPER BATTLE DROIDS (SK_B2_SuperBattleDroid)
# ==========================================================
b2_abp_out = batch_retarget([abp_unarmed], skm_manny, skm_b2, rtg_manny_b2, "/Game/Anims/M2M/B2", "_B2", True)
b2_clips = ["DroidIdle", "DroidWalk", "DroidShoot", "HitReact", "DeathB"]
batch_retarget(["/Game/Anims/M2M/Raw/" + c for c in b2_clips], skm_m2m, skm_b2, rtg_m2m_b2, "/Game/Anims/M2M/B2", "_B2", False)

b2_bs = next((p for p in b2_abp_out if "BS_Idle_Walk_Run" in p), "/Game/Anims/M2M/B2/BS_Idle_Walk_Run_B2")
update_blendspace(
    b2_bs,
    idle_seq   = EAL.load_asset("/Game/Anims/M2M/B2/DroidIdle_B2"),
    walk_fwd   = EAL.load_asset("/Game/Anims/M2M/B2/DroidWalk_B2"),
    walk_left  = EAL.load_asset("/Game/Anims/M2M/B2/DroidWalk_B2"),
    walk_right = EAL.load_asset("/Game/Anims/M2M/B2/DroidWalk_B2"),
    walk_bwd   = EAL.load_asset("/Game/Anims/M2M/B2/DroidWalk_B2"),
    run_fwd    = EAL.load_asset("/Game/Anims/M2M/B2/DroidWalk_B2"),
    walk_rate  = 0.95,
    run_rate   = 1.15,
)
b2_skel = skm_b2.get_editor_property("skeleton")
make_montage("/Game/Anims/M2M/B2", "AM_B2_Shoot",    "/Game/Anims/M2M/B2/DroidShoot_B2", b2_skel)
make_montage("/Game/Anims/M2M/B2", "AM_B2_HitReact", "/Game/Anims/M2M/B2/HitReact_B2",   b2_skel)
make_montage("/Game/Anims/M2M/B2", "AM_B2_Death",    "/Game/Anims/M2M/B2/DeathB_B2",     b2_skel)

b2_abp_path = next((p for p in b2_abp_out if "ABP_Unarmed" in p), "/Game/Anims/M2M/B2/ABP_Unarmed_B2")
b2_abp = EAL.load_asset(b2_abp_path)
if b2_abp:
    gen = b2_abp.generated_class()
    sp = "/Game/Data/Slots/DA_B2"
    slot = EAL.load_asset(sp)
    if slot:
        slot.set_editor_property("anim_class", gen)
        EAL.save_asset(sp)
        log("Wired DA_B2 -> %s" % gen)

# ==========================================================
# 5. MANNY FALLBACK (Obi-Wan & Bosses: Dooku, Grievous, Ventress)
# ==========================================================
manny_clips = ["IdleArmed", "WalkArmed", "RunArmed", "Light1", "Light2", "Light3", "Heavy", "Guard", "ForcePush", "HitReact", "Death"]
batch_retarget(["/Game/Anims/M2M/Raw/" + c for c in manny_clips], skm_m2m, skm_manny, rtg_m2m_manny, "/Game/Anims/M2M/Manny", "_Manny", False)

# Save everything!
EAL.save_directory("/Game/Anims/M2M", False, True)
EAL.save_directory("/Game/Imported/Anakin", False, True)
EAL.save_directory("/Game/Data/Slots", False, True)
log("ALL_RETARGET_AND_WIRE_DONE")
