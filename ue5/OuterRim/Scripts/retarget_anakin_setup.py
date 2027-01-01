import unreal
def log(m):
    unreal.log("ANAKIN_RT: " + str(m))

EAL = unreal.EditorAssetLibrary
folder = "/Game/Imported/Anakin/Rigs"
manny = unreal.load_asset("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple")
anakin = unreal.load_asset("/Game/Imported/Anakin/anakin_ue")

def make_rig(name, mesh):
    path = folder + "/" + name
    if EAL.does_asset_exist(path):
        rig = unreal.load_asset(path)
    else:
        rig = unreal.IKRigDefinitionFactory.create_new_ik_rig_asset(folder, name)
    ctrl = unreal.IKRigController.get_controller(rig)
    log(name + " set mesh " + str(ctrl.set_skeletal_mesh(mesh)))
    ok = ctrl.apply_auto_generated_retarget_definition()
    log(name + " auto def " + str(ok) + " root " + str(ctrl.get_retarget_root()))
    for ch in ctrl.get_retarget_chains():
        log(name + " chain %s %s -> %s goal %s" % (ch.get_editor_property("chain_name"), ctrl.get_retarget_chain_start_bone(ch.get_editor_property("chain_name")), ctrl.get_retarget_chain_end_bone(ch.get_editor_property("chain_name")), ctrl.get_retarget_chain_goal(ch.get_editor_property("chain_name"))))
    EAL.save_asset(path)
    return rig

src = make_rig("IK_Manny", manny)
tgt = make_rig("IK_Anakin", anakin)

rt_path = folder + "/RTG_Manny_Anakin"
if EAL.does_asset_exist(rt_path):
    rt = unreal.load_asset(rt_path)
else:
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    rt = tools.create_asset("RTG_Manny_Anakin", folder, unreal.IKRetargeter, unreal.IKRetargetFactory())
rc = unreal.IKRetargeterController.get_controller(rt)
S = unreal.RetargetSourceOrTarget
rc.set_ik_rig(S.SOURCE, src)
rc.set_ik_rig(S.TARGET, tgt)
rc.set_preview_mesh(S.SOURCE, manny)
rc.set_preview_mesh(S.TARGET, anakin)
rc.add_default_ops()
log("ops " + str(rc.get_num_retarget_ops()))
rc.auto_map_chains(unreal.AutoMapChainType.FUZZY, True)
for i in range(rc.get_num_retarget_ops()):
    log("op %d %s" % (i, rc.get_op_name(i)))
EAL.save_asset(rt_path)
log("saved retargeter")
