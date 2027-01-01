import unreal
def log(m):
    unreal.log("ANAKIN_CB: " + str(m))
rt = unreal.load_asset("/Game/Imported/Anakin/Rigs/RTG_Manny_Anakin")
reg = unreal.AssetRegistryHelpers.get_asset_registry()
paths = [
 "/Game/Characters/Mannequins/Anims/Unarmed/Attack/MM_Attack_01",
 "/Game/Characters/Mannequins/Anims/Unarmed/Attack/MM_Attack_02",
 "/Game/Characters/Mannequins/Anims/Unarmed/Attack/MM_Attack_03",
 "/Game/Characters/Mannequins/Anims/Unarmed/Attack/MM_ChargedAttack",
 "/Game/Characters/Mannequins/Anims/Death/MM_Death_Front_01",
 "/Game/Characters/Mannequins/Anims/Death/MM_Death_Back_01",
 "/Game/Characters/Mannequins/Anims/Rifle/HitReact/MM_HitReact_Front_Lgt_01",
 "/Game/Characters/Mannequins/Anims/Rifle/HitReact/MM_HitReact_Front_Med_01",
]
ads = []
for p in paths:
    a = unreal.load_asset(p)
    log("load %s %s" % (p, bool(a)))
    if a:
        ads.append(reg.get_asset_by_object_path(a.get_path_name()))
inputs = unreal.IKRetargetBatchOperationInputs()
inputs.set_editor_property("assets_to_retarget", ads)
inputs.set_editor_property("source_mesh", unreal.load_asset("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple"))
inputs.set_editor_property("target_mesh", unreal.load_asset("/Game/Imported/Anakin/anakin_ue"))
inputs.set_editor_property("ik_retarget_asset", rt)
inputs.set_editor_property("suffix", "_Anakin")
inputs.set_editor_property("target_path", "/Game/Imported/Anakin/Anims")
inputs.set_editor_property("include_referenced_assets", True)
inputs.set_editor_property("overwrite_existing_files", True)
out = unreal.IKRetargetBatchOperation.run_batch_retarget(inputs)
for a in out:
    log("out " + str(a.package_name))
    asset = unreal.load_asset(str(a.package_name))
    if asset:
        ok = unreal.EditorAssetLibrary.save_loaded_asset(asset, False)
        log("saved %s %s" % (a.package_name, ok))
unreal.EditorAssetLibrary.save_directory("/Game/Imported/Anakin", False, True)
log("dir saved")
log("montage factories " + ", ".join(n for n in dir(unreal) if "Montage" in n and "Factory" in n))
