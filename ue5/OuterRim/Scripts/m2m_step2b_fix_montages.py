import unreal

def log(m):
    unreal.log("M2M_FIX: " + str(m))

EAL = unreal.EditorAssetLibrary
tools = unreal.AssetToolsHelpers.get_asset_tools()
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

# Also check if any old ones still exist; if they do, create M2M-named ones or recreate after verifying
for mname, spath in anakin_montages:
    mpath = "/Game/Imported/Anakin/Anims/" + mname
    seq = EAL.load_asset(spath)
    exists = EAL.does_asset_exist(mpath)
    if exists:
        m = EAL.load_asset(mpath)
        log("EXISTS %s: len=%.3fs" % (mname, m.get_play_length() if m else -1))
    else:
        fac = unreal.AnimMontageFactory()
        fac.set_editor_property("target_skeleton", anakin_skel)
        fac.set_editor_property("source_animation", seq)
        m = tools.create_asset(mname, "/Game/Imported/Anakin/Anims", unreal.AnimMontage, fac)
        if m:
            EAL.save_asset(mpath)
            log("CREATED %s -> %s (len=%.3fs)" % (mname, seq.get_name(), m.get_play_length()))
        else:
            log("FAILED %s" % mname)

# Also create M2M-named montages under /Game/Anims/M2M/Anakin/ so there is zero chance of stale references!
for mname, spath in anakin_montages:
    mpath = "/Game/Anims/M2M/Anakin/" + mname
    seq = EAL.load_asset(spath)
    if not EAL.does_asset_exist(mpath):
        fac = unreal.AnimMontageFactory()
        fac.set_editor_property("target_skeleton", anakin_skel)
        fac.set_editor_property("source_animation", seq)
        m = tools.create_asset(mname, "/Game/Anims/M2M/Anakin", unreal.AnimMontage, fac)
        if m:
            EAL.save_asset(mpath)
            log("CREATED_M2M %s -> %s (len=%.3fs)" % (mpath, seq.get_name(), m.get_play_length()))

# Also verify Idle/Walk/Run/Jump on Anakin, Clone, B1, B2
for p in [
    "/Game/Imported/Anakin/Anims/BS_Idle_Walk_Run_Anakin",
    "/Game/Anims/M2M/Clone/BS_Idle_Walk_Run_Clone",
    "/Game/Anims/M2M/B1/BS_Idle_Walk_Run_B1",
    "/Game/Anims/M2M/B2/BS_Idle_Walk_Run_B2",
]:
    bs = EAL.load_asset(p)
    if bs:
        samples = bs.get_editor_property("sample_data")
        names = sorted(set(s.get_editor_property("animation").get_name() for s in samples if s.get_editor_property("animation")))
        log("BS %s -> %s" % (p, names))

# Check Manny BlendSpace too for Obi-Wan / Bosses
manny_bs = EAL.load_asset("/Game/Characters/Mannequins/Anims/Unarmed/BS_Idle_Walk_Run")
if manny_bs:
    log("Manny BS exists: " + manny_bs.get_path_name())

EAL.save_directory("/Game/Imported/Anakin", False, True)
EAL.save_directory("/Game/Anims/M2M", False, True)
log("FIX_DONE")
