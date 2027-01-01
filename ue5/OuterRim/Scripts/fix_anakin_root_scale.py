import unreal
def log(m):
    unreal.log("ANAKIN_RT: " + str(m))
folder = "/Game/Imported/Anakin/Anims"
assets = unreal.EditorAssetLibrary.list_assets(folder, True, False)
fixed = 0
for path in assets:
    a = unreal.load_asset(path)
    if not isinstance(a, unreal.AnimSequence):
        continue
    ctrl = a.get_editor_property("controller")
    n = a.get_editor_property("number_of_sampled_keys") if True else 2
    try:
        n = int(a.get_editor_property("number_of_sampled_keys"))
    except Exception:
        n = 2
    n = max(n, 2)
    pos = [unreal.Vector(0, 0, 0) for _ in range(n)]
    # keep existing root rotation if possible
    rots = []
    scales = []
    for i in range(n):
        t = unreal.AnimationLibrary.get_bone_pose_for_frame(a, "root", i, False)
        pos[i] = t.translation
        rots.append(t.rotation)
        scales.append(unreal.Vector(100, 100, 100))
    ok = ctrl.set_bone_track_keys("root", pos, rots, scales, False)
    unreal.EditorAssetLibrary.save_asset(path)
    t = unreal.AnimationLibrary.get_bone_pose_for_time(a, "root", 0.0, False)
    log("%s keys %d set %s root scale %s" % (path, n, ok, t.scale3d))
    fixed += 1
log("fixed %d" % fixed)
slot = unreal.load_asset("/Game/Data/Slots/DA_Anakin")
log("slot anim now " + str(slot.get_editor_property("anim_class")))
