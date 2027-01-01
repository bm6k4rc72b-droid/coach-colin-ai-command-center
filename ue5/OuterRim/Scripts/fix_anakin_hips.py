import unreal
def log(m):
    unreal.log("ANAKIN_RT: " + str(m))
folder = "/Game/Imported/Anakin/Anims"
for path in unreal.EditorAssetLibrary.list_assets(folder, True, False):
    a = unreal.load_asset(path)
    if not isinstance(a, unreal.AnimSequence):
        continue
    try:
        n = int(a.get_editor_property("number_of_sampled_keys"))
    except Exception:
        n = 2
    n = max(n, 2)
    pos, rots, scales = [], [], []
    for i in range(n):
        t = unreal.AnimationLibrary.get_bone_pose_for_frame(a, "Hips", i, False)
        p = t.translation
        # Retarget wrote pelvis translation in centimeters; root scale 100 expects meters.
        if abs(p.z) > 5.0:
            p = unreal.Vector(p.x / 100.0, p.y / 100.0, p.z / 100.0)
        pos.append(p)
        rots.append(t.rotation)
        scales.append(t.scale3d)
    ctrl = a.get_editor_property("controller")
    ok = ctrl.set_bone_track_keys("Hips", pos, rots, scales, False)
    unreal.EditorAssetLibrary.save_asset(path)
    t = unreal.AnimationLibrary.get_bone_pose_for_time(a, "Hips", 0.0, False)
    r = unreal.AnimationLibrary.get_bone_pose_for_time(a, "root", 0.0, False)
    log("%s hips %s rootScale %s set %s" % (path.split('/')[-1], t.translation, r.scale3d, ok))
