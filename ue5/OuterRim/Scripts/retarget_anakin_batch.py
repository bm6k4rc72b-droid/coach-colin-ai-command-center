import unreal
def log(m):
    unreal.log("ANAKIN_RT: " + str(m))
EAL = unreal.EditorAssetLibrary
rig = unreal.load_asset("/Game/Imported/Anakin/Rigs/IK_Anakin")
ctrl = unreal.IKRigController.get_controller(rig)
log("spine start set " + str(ctrl.set_retarget_chain_start_bone("Spine", "Spine02")))
log("spine now %s -> %s" % (ctrl.get_retarget_chain_start_bone("Spine"), ctrl.get_retarget_chain_end_bone("Spine")))
EAL.save_asset("/Game/Imported/Anakin/Rigs/IK_Anakin")

rt = unreal.load_asset("/Game/Imported/Anakin/Rigs/RTG_Manny_Anakin")
rc = unreal.IKRetargeterController.get_controller(rt)
rc.auto_map_chains(unreal.AutoMapChainType.FUZZY, True)
for ch in ctrl.get_retarget_chains():
    name = ch.get_editor_property("chain_name")
    try:
        log("map target %s <- source %s" % (name, rc.get_source_chain(name)))
    except Exception as e:
        log("map err " + repr(e))

abp = unreal.load_asset("/Game/Characters/Mannequins/Anims/Unarmed/ABP_Unarmed")
ad = unreal.AssetRegistryHelpers.get_asset_registry().get_asset_by_object_path(abp.get_path_name())
log("abp data " + str(ad.package_name))
inputs = unreal.IKRetargetBatchOperationInputs()
inputs.set_editor_property("assets_to_retarget", [ad])
inputs.set_editor_property("source_mesh", unreal.load_asset("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple"))
inputs.set_editor_property("target_mesh", unreal.load_asset("/Game/Imported/Anakin/anakin_ue"))
inputs.set_editor_property("ik_retarget_asset", rt)
inputs.set_editor_property("suffix", "_Anakin")
inputs.set_editor_property("target_path", "/Game/Imported/Anakin/Anims")
inputs.set_editor_property("include_referenced_assets", True)
inputs.set_editor_property("overwrite_existing_files", True)
out = unreal.IKRetargetBatchOperation.run_batch_retarget(inputs)
log("created %d" % len(out))
for a in out:
    log("out " + str(a.package_name) + " " + str(a.asset_class_path.asset_name))
EAL.save_directory("/Game/Imported/Anakin", True, True)
