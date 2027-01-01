import unreal
def log(m):
    unreal.log("ANAKIN_RT: " + str(m))

# retarget attack sequences too
rt = unreal.load_asset("/Game/Imported/Anakin/Rigs/RTG_Manny_Anakin")
reg = unreal.AssetRegistryHelpers.get_asset_registry()
paths = [
 "/Game/Characters/Mannequins/Anims/Unarmed/Attack/MM_Attack_01",
 "/Game/Characters/Mannequins/Anims/Unarmed/Attack/MM_Attack_02",
 "/Game/Characters/Mannequins/Anims/Unarmed/Attack/MM_Attack_03",
 "/Game/Characters/Mannequins/Anims/Unarmed/Attack/MM_ChargedAttack",
 "/Game/Characters/Mannequins/Anims/Death/MM_Death_Front_01",
]
ads = []
for p in paths:
    a = unreal.load_asset(p)
    if a:
        ads.append(reg.get_asset_by_object_path(a.get_path_name()))
        log("queued " + p)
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

slot = unreal.load_asset("/Game/Data/Slots/DA_Anakin")
abp = unreal.load_asset("/Game/Imported/Anakin/Anims/ABP_Unarmed_Anakin")
gen = abp.generated_class()
log("abp class " + str(gen))
slot.set_editor_property("anim_class", gen)
unreal.EditorAssetLibrary.save_asset("/Game/Data/Slots/DA_Anakin")
log("slot anim " + str(slot.get_editor_property("anim_class")))
log("slot mesh " + str(slot.get_editor_property("body_mesh")))

# skeleton of retargeted idle
idle = unreal.load_asset("/Game/Imported/Anakin/Anims/MM_Idle_Anakin")
log("idle skeleton " + str(idle.get_editor_property("skeleton").get_path_name()))
log("idle length " + str(idle.get_play_length()))
abp_skel = abp.get_editor_property("target_skeleton")
log("abp skeleton " + str(abp_skel.get_path_name()) if abp_skel else "none")
