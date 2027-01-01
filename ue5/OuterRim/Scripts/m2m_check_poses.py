
import unreal
def log(m):
    unreal.log("M2M_CHK: " + str(m))
EAL = unreal.EditorAssetLibrary

for s in ["DA_Anakin","DA_ObiWan","DA_B1","DA_B2","DA_Commando","DA_Rex","DA_Cody","DA_Trooper501","DA_Trooper212","DA_Dooku","DA_Grievous","DA_Ventress","DA_Droideka"]:
    p = "/Game/Data/Slots/" + s
    if EAL.does_asset_exist(p):
        a = EAL.load_asset(p)
        log("SLOT %s mesh=%s anim=%s" % (s, a.get_editor_property("body_mesh"), a.get_editor_property("anim_class")))

def bones(mesh_path):
    m = EAL.load_asset(mesh_path)
    sk = m.get_editor_property("skeleton")
    # ref skeleton via animation library? use mesh
    try:
        names = [str(n) for n in m.get_editor_property("skeleton").get_editor_property("bone_tree")]
    except Exception as e:
        names = ["err " + str(e)]
    return sk.get_path_name()

for mp in ["/Game/Characters/OuterRim/Clone/SK_CloneTrooper_P2","/Game/Characters/OuterRim/B1/SK_B1_BattleDroid","/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple","/Game/Anims/M2M/SK_M2M"]:
    log("MESH %s skel %s" % (mp, bones(mp)))

def pose_report(anim_path, bone_names):
    a = EAL.load_asset(anim_path)
    if not a:
        log("MISSING " + anim_path)
        return
    sk = a.get_editor_property("skeleton")
    bits = []
    for b in bone_names:
        try:
            t = unreal.AnimationLibrary.get_bone_pose_for_time(a, b, 0.0, False)
            bits.append("%s pos=(%.1f,%.1f,%.1f) scale=(%.2f,%.2f,%.2f)" % (b, t.translation.x, t.translation.y, t.translation.z, t.scale3d.x, t.scale3d.y, t.scale3d.z))
        except Exception as e:
            bits.append("%s ERR %s" % (b, e))
    log("ANIM %s len=%.2f skel=%s | %s" % (anim_path, a.get_play_length(), sk.get_path_name() if sk else None, " ; ".join(bits)))

mb = ["root","pelvis","spine_01","head","hand_r","foot_l","thigh_l"]
for p in [
 "/Game/Anims/M2M/Clone/RifleIdle_Clone",
 "/Game/Anims/M2M/Clone/RifleRun_Clone",
 "/Game/Anims/M2M/Clone/RifleFire_Clone",
 "/Game/Anims/M2M/B1/DroidIdle_B1",
 "/Game/Anims/M2M/B1/DroidWalk_B1",
 "/Game/Characters/Mannequins/Anims/Unarmed/MM_Idle",
 "/Game/Anims/M2M/Raw/RifleIdle",
]:
    pose_report(p, mb)

pose_report("/Game/Anims/M2M/Anakin/IdleArmed_Anakin", ["root","Hips","Spine","Head","RightHand","LeftFoot"])
pose_report("/Game/Imported/Anakin/Anims/MM_Idle_Anakin", ["root","Hips","Spine","Head","RightHand","LeftFoot"])

# component space head height via get_bone_pose_for_time world? component space flag True
def cs(anim_path, bone, t=0.0):
    a = EAL.load_asset(anim_path)
    if not a:
        log("MISSING " + anim_path); return
    try:
        tr = unreal.AnimationLibrary.get_bone_pose_for_time(a, bone, t, True)
        log("CS %s %s t=%.2f pos=(%.1f,%.1f,%.1f)" % (anim_path, bone, t, tr.translation.x, tr.translation.y, tr.translation.z))
    except Exception as e:
        log("CS ERR %s %s %s" % (anim_path, bone, e))

for p in ["/Game/Anims/M2M/Clone/RifleIdle_Clone","/Game/Anims/M2M/Clone/RifleWalk_Clone","/Game/Anims/M2M/Clone/Death_Clone","/Game/Characters/Mannequins/Anims/Rifle/MF_Rifle_Idle_ADS","/Game/Anims/M2M/B1/DroidIdle_B1","/Game/Anims/M2M/B1/DroidWalk_B1"]:
    for b in ["pelvis","head","foot_l","hand_r"]:
        cs(p, b, 0.0)

# montage slots
for p in [
 "/Game/Anims/M2M/Anakin/AM_Anakin_Combo1",
 "/Game/Anims/M2M/Anakin/AM_Anakin_Guard",
 "/Game/Anims/M2M/Anakin/AM_Anakin_Dodge",
 "/Game/Anims/M2M/Clone/AM_Clone_Shoot",
 "/Game/Anims/M2M/B1/AM_B1_Shoot",
 "/Game/Imported/Anakin/Anims/AM_Anakin_Combo1",
]:
    m = EAL.load_asset(p)
    if not m:
        log("MISSING montage " + p); continue
    try:
        slots = [str(x) for x in unreal.AnimationLibrary.get_montage_slot_names(m)]
    except Exception as e:
        slots = ["err " + str(e)]
    log("MONTAGE %s len=%.3f slots=%s" % (p, m.get_play_length(), slots))

# blendspace samples
for p in ["/Game/Imported/Anakin/Anims/BS_Idle_Walk_Run_Anakin","/Game/Anims/M2M/Clone/BS_Idle_Walk_Run_Clone","/Game/Anims/M2M/B1/BS_Idle_Walk_Run_B1","/Game/Anims/M2M/B2/BS_Idle_Walk_Run_B2"]:
    bs = EAL.load_asset(p)
    samples = bs.get_editor_property("sample_data")
    desc = []
    for s in samples:
        an = s.get_editor_property("animation")
        v = s.get_editor_property("sample_value")
        desc.append("%s@(%.0f,%.0f)r%.2f" % (an.get_name() if an else None, v.x, v.y, s.get_editor_property("rate_scale")))
    log("BS %s: %s" % (p, ", ".join(desc)))

log("DONE")
