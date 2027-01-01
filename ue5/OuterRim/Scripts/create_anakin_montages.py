import unreal
def log(m):
    unreal.log("ANAKIN_CB: " + str(m))
tools = unreal.AssetToolsHelpers.get_asset_tools()
skel = unreal.load_asset("/Game/Imported/Anakin/anakin_ue_Skeleton")
folder = "/Game/Imported/Anakin/Anims"
pairs = [
 ("AM_Anakin_Combo1", "MM_Attack_01_Anakin"),
 ("AM_Anakin_Combo2", "MM_Attack_02_Anakin"),
 ("AM_Anakin_Combo3", "MM_Attack_03_Anakin"),
 ("AM_Anakin_Heavy", "MM_ChargedAttack_Anakin"),
 ("AM_Anakin_Guard", "MM_Attack_01_Anakin"),
 ("AM_Anakin_Force", "MM_Attack_02_Anakin"),
 ("AM_Anakin_HitReact", "MM_HitReact_Front_Lgt_01_Anakin"),
 ("AM_Anakin_Death", "MM_Death_Front_01_Anakin"),
]
for mname, sname in pairs:
    path = folder + "/" + mname
    seq = unreal.load_asset(folder + "/" + sname)
    if unreal.EditorAssetLibrary.does_asset_exist(path):
        m = unreal.load_asset(path)
    else:
        fac = unreal.AnimMontageFactory()
        fac.set_editor_property("target_skeleton", skel)
        fac.set_editor_property("source_animation", seq)
        m = tools.create_asset(mname, folder, unreal.AnimMontage, fac)
    log("%s -> %s slots %s len %.2f" % (mname, m, [str(x) for x in unreal.AnimationLibrary.get_montage_slot_names(m)] if m else None, m.get_play_length() if m else -1))
    if m:
        unreal.EditorAssetLibrary.save_asset(path)
