
import unreal, os
def log(m):
    unreal.log("M2M_EXP: " + str(m))
EAL = unreal.EditorAssetLibrary
out_dir = os.environ.get("OUTERRIM_M2M_EXPORT") or os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "Saved", "m2m-export")
)
os.makedirs(out_dir, exist_ok=True)

jobs = [
 ("/Game/Characters/OuterRim/Clone/SK_CloneTrooper_P2", "/Game/Anims/M2M/Clone/RifleIdle_Clone", "clone_rifleidle"),
 ("/Game/Characters/OuterRim/Clone/SK_CloneTrooper_P2", "/Game/Anims/M2M/Clone/RifleRun_Clone", "clone_riflerun"),
 ("/Game/Characters/OuterRim/Clone/SK_CloneTrooper_P2", "/Game/Anims/M2M/Clone/RifleFire_Clone", "clone_riflefire"),
 ("/Game/Characters/OuterRim/B1/SK_B1_BattleDroid", "/Game/Anims/M2M/B1/DroidWalk_B1", "b1_walk"),
 ("/Game/Characters/OuterRim/B1/SK_B1_BattleDroid", "/Game/Anims/M2M/B1/DroidShoot_B1", "b1_shoot"),
 ("/Game/Characters/OuterRim/B2/SK_B2_SuperBattleDroid", "/Game/Anims/M2M/B2/DroidWalk_B2", "b2_walk"),
 ("/Game/Imported/Anakin/anakin_ue", "/Game/Anims/M2M/Anakin/RunArmed_Anakin", "anakin_run"),
 ("/Game/Imported/Anakin/anakin_ue", "/Game/Anims/M2M/Anakin/Light1_Anakin", "anakin_light1"),
 ("/Game/Imported/Anakin/anakin_ue", "/Game/Anims/M2M/Anakin/Guard_Anakin", "anakin_guard"),
 ("/Game/Imported/Anakin/anakin_ue", "/Game/Anims/M2M/Anakin/Dodge_Anakin", "anakin_dodge"),
 ("/Game/Imported/Anakin/anakin_ue", "/Game/Imported/Anakin/Anims/MM_Idle_Anakin", "anakin_oldidle"),
]
# Export anim sequence to FBX
for mesh_path, anim_path, name in jobs:
    anim = EAL.load_asset(anim_path)
    if not anim:
        log("missing " + anim_path)
        continue
    task = unreal.AssetExportTask()
    task.object = anim
    task.filename = os.path.join(out_dir, name + ".fbx")
    task.automated = True
    task.replace_identical = True
    task.prompt = False
    task.exporter = unreal.AnimSequenceExporterFBX()
    ok = unreal.Exporter.run_asset_export_task(task)
    log("export %s ok=%s exists=%s" % (name, ok, os.path.exists(task.filename)))

for mesh_path, name in [
 ("/Game/Characters/OuterRim/Clone/SK_CloneTrooper_P2", "clone_mesh"),
 ("/Game/Characters/OuterRim/B1/SK_B1_BattleDroid", "b1_mesh"),
 ("/Game/Characters/OuterRim/B2/SK_B2_SuperBattleDroid", "b2_mesh"),
 ("/Game/Imported/Anakin/anakin_ue", "anakin_mesh"),
]:
    mesh = EAL.load_asset(mesh_path)
    task = unreal.AssetExportTask()
    task.object = mesh
    task.filename = os.path.join(out_dir, name + ".fbx")
    task.automated = True
    task.replace_identical = True
    task.prompt = False
    ok = unreal.Exporter.run_asset_export_task(task)
    log("mesh %s ok=%s exists=%s" % (name, ok, os.path.exists(task.filename)))
log("DONE")
