import unreal
def log(m):
    unreal.log("ANAKIN_CB: " + str(m))
names = ["MM_Attack_01_Anakin","MM_Attack_02_Anakin","MM_Attack_03_Anakin","MM_ChargedAttack_Anakin","MM_Death_Front_01_Anakin","MM_Death_Back_01_Anakin","MM_HitReact_Front_Lgt_01_Anakin","MM_HitReact_Front_Med_01_Anakin"]
for name in names:
    path = "/Game/Imported/Anakin/Anims/" + name
    a = unreal.load_asset(path)
    n = max(int(a.get_editor_property("number_of_sampled_keys")), 2)
    ctrl = a.get_editor_property("controller")
    pos, rots, scales = [], [], []
    for i in range(n):
        t = unreal.AnimationLibrary.get_bone_pose_for_frame(a, "root", i, False)
        pos.append(t.translation)
        rots.append(t.rotation)
        scales.append(unreal.Vector(100, 100, 100))
    ctrl.set_bone_track_keys("root", pos, rots, scales, False)
    pos, rots, scales = [], [], []
    for i in range(n):
        t = unreal.AnimationLibrary.get_bone_pose_for_frame(a, "Hips", i, False)
        p = t.translation
        if abs(p.z) > 5.0:
            p = unreal.Vector(p.x/100.0, p.y/100.0, p.z/100.0)
        pos.append(p)
        rots.append(t.rotation)
        scales.append(t.scale3d)
    ctrl.set_bone_track_keys("Hips", pos, rots, scales, False)
    unreal.EditorAssetLibrary.save_asset(path)
    r = unreal.AnimationLibrary.get_bone_pose_for_time(a, "root", 0.0, False)
    h = unreal.AnimationLibrary.get_bone_pose_for_time(a, "Hips", 0.0, False)
    log("%s len %.2f rootScale %s hips %s" % (name, a.get_play_length(), r.scale3d, h.translation))
