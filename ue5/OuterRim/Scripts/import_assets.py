# Wire Fab, MetaHuman, Mixamo and mannequin assets into Outer Rim character slots.
# Looks under Content/Fab, Content/MetaHumans, Content/Characters, Content/Mixamo.
# Safe to re-run. Missing assets leave the C++ mannequin / primitive fallbacks in place.

import unreal

SLOT_DIR = "/Game/Data/Slots"
SEARCH_ROOTS = [
    "/Game/Imported",
    "/Game/Fab",
    "/Game/MetaHumans",
    "/Game/Characters",
    "/Game/Mixamo",
    "/Game/Animations",
]

SLOTS = {
    "Anakin": {"needles": ["anakin", "skywalker"], "quinn": False, "form": "DjemSo"},
    "ObiWan": {"needles": ["obiwan", "obi-wan", "kenobi", "obi_wan"], "quinn": False, "form": "Soresu"},
    "Rex": {"needles": ["rex", "captainrex"], "quinn": False, "form": "DjemSo"},
    "Cody": {"needles": ["cody"], "quinn": False, "form": "DjemSo"},
    "Trooper501": {"needles": ["501", "clone"], "quinn": False, "form": "DjemSo"},
    "Trooper212": {"needles": ["212", "clone"], "quinn": False, "form": "DjemSo"},
    "B1": {"needles": ["b1", "battledroid", "battle_droid", "b1droid"], "quinn": False, "form": "DjemSo"},
    "B2": {"needles": ["b2", "superbattledroid", "super_battle"], "quinn": False, "form": "DjemSo"},
    "Droideka": {"needles": ["droideka", "destroyer"], "quinn": False, "form": "DjemSo"},
    "Commando": {"needles": ["commando"], "quinn": False, "form": "DjemSo"},
    "Ventress": {"needles": ["ventress", "asajj"], "quinn": True, "form": "DjemSo"},
    "Dooku": {"needles": ["dooku", "tyranus"], "quinn": False, "form": "Soresu"},
    "Grievous": {"needles": ["grievous"], "quinn": False, "form": "DjemSo"},
}


def log(msg):
    unreal.log("[OuterRimImport] " + str(msg))


def ensure_dir(path):
    if not unreal.EditorAssetLibrary.does_directory_exist(path):
        unreal.EditorAssetLibrary.make_directory(path)


def list_assets(root):
    if not unreal.EditorAssetLibrary.does_directory_exist(root):
        return []
    return list(unreal.EditorAssetLibrary.list_assets(root, True, False))


def all_assets():
    found = []
    for root in SEARCH_ROOTS:
        found.extend(list_assets(root))
    return found


def score_mesh(path, needles):
    lower = path.lower()
    if "skeleton" in lower and "skm_" not in lower and "sk_" not in lower:
        return -1
    hit = 0
    for needle in needles:
        if needle in lower:
            hit += 2
    if hit == 0:
        return 0
    if "skm_" in lower or "/sk_" in lower or lower.endswith("_mesh"):
        hit += 1
    if "mannequin" in lower or "manny" in lower or "quinn" in lower:
        hit += 0
    return hit


def find_mesh(needles, assets):
    best = None
    best_score = 0
    for path in assets:
        asset = unreal.EditorAssetLibrary.load_asset(path)
        if not isinstance(asset, unreal.SkeletalMesh):
            continue
        score = score_mesh(path, needles)
        if score > best_score:
            best_score = score
            best = asset
    return best


def find_anim_class(assets):
    for path in assets:
        lower = path.lower()
        if "anakin" in lower:
            continue
        if "abp_" in lower or "animblueprint" in lower or lower.endswith("_c"):
            asset = unreal.EditorAssetLibrary.load_asset(path)
            if asset:
                return asset
    manny = "/Game/Characters/Mannequins/Anims/Unarmed/ABP_Unarmed"
    if unreal.EditorAssetLibrary.does_asset_exist(manny):
        return unreal.EditorAssetLibrary.load_asset(manny)
    return None


def find_materials(mesh, assets):
    mats = []
    if not mesh:
        return mats
    try:
        for i in range(mesh.get_num_sections(0) if hasattr(mesh, "get_num_sections") else 0):
            pass
    except Exception:
        pass
    needle = mesh.get_name().lower().replace("skm_", "").replace("sk_", "")
    for path in assets:
        asset = unreal.EditorAssetLibrary.load_asset(path)
        if isinstance(asset, unreal.MaterialInterface) and needle[:6] in path.lower():
            mats.append(asset)
    return mats[:8]


def write_slot(slot_id, mesh, anim, materials, quinn):
    ensure_dir(SLOT_DIR)
    name = "DA_" + slot_id
    path = SLOT_DIR + "/" + name
    factory = unreal.DataAssetFactory()
    try:
        factory.set_editor_property("data_asset_class", unreal.ORCharacterSlot)
    except Exception:
        pass
    if unreal.EditorAssetLibrary.does_asset_exist(path):
        slot = unreal.EditorAssetLibrary.load_asset(path)
    else:
        slot = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
            name, SLOT_DIR, unreal.ORCharacterSlot, factory
        )
    if not slot:
        log("Could not create " + path)
        return
    slot.set_editor_property("character_id", slot_id)
    slot.set_editor_property("display_name", slot_id)
    slot.set_editor_property("use_quinn", quinn)
    if mesh:
        slot.set_editor_property("body_mesh", mesh)
        log("%s mesh -> %s" % (slot_id, mesh.get_path_name()))
    if slot_id == "Anakin":
        anakin_abp = "/Game/Imported/Anakin/Anims/ABP_Unarmed_Anakin"
        if unreal.EditorAssetLibrary.does_asset_exist(anakin_abp):
            anim = unreal.EditorAssetLibrary.load_asset(anakin_abp)
    if anim:
        try:
            slot.set_editor_property("anim_class", anim)
        except Exception:
            pass
    if materials:
        slot.set_editor_property("body_materials", materials)
    unreal.EditorAssetLibrary.save_asset(path)


def try_ik_rig():
    manny = None
    for path in (
        "/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple",
        "/Game/Characters/Mannequins/Meshes/SKM_Manny",
    ):
        if unreal.EditorAssetLibrary.does_asset_exist(path):
            manny = unreal.EditorAssetLibrary.load_asset(path)
            break
    if not manny:
        log("Manny mesh not in Content yet. Copy Templates/TP_ThirdPerson/Content/Characters or run setup_and_build.ps1.")
        return
    ensure_dir("/Game/Rigs")
    log("IK Retargeter: create IK_Mannequin from %s in the editor (IK Rig plugin is enabled). Fab packs on the UE5 mannequin skeleton retarget with IK_Mannequin -> MetaHuman." % manny.get_name())


def run():
    assets = all_assets()
    log("Scanning %d assets" % len(assets))
    anim = find_anim_class(assets)
    for slot_id, info in SLOTS.items():
        mesh = find_mesh(info["needles"], assets)
        mats = find_materials(mesh, assets) if mesh else []
        write_slot(slot_id, mesh, anim, mats, info["quinn"])
    try_ik_rig()
    log("Import pass finished. Empty slots keep Manny/Quinn or primitive fallbacks.")


run()
