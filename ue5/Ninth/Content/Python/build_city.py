# Build /Game/Maps/L_Ninth from Content/Data/city_layout.json.
# Layout comes from the web game: ninth/src/map.js and ninth/src/real.js.
# Run from the editor: Tools > Execute Python Script, or:
#   UnrealEditor-Cmd.exe Ninth.uproject -run=pythonscript -script=".../Content/Python/build_city.py"
#
# Places engine BasicShapes only. Gameplay actors are C++ classes, so compile first.

import json
import os
import unreal

MAP_PATH = "/Game/Maps/L_Ninth"
MAT_DIR = "/Game/Materials"
HERE = os.path.dirname(os.path.abspath(__file__))
LAYOUT = os.path.normpath(os.path.join(HERE, "..", "Data", "city_layout.json"))

CUBE = "/Engine/BasicShapes/Cube.Cube"
CYL = "/Engine/BasicShapes/Cylinder.Cylinder"
SPH = "/Engine/BasicShapes/Sphere.Sphere"
BASE_MAT = "/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"


def log(msg):
    unreal.log("[Ninth] " + str(msg))


def level_sub():
    return unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)


def actor_sub():
    return unreal.get_editor_subsystem(unreal.EditorActorSubsystem)


def load_mesh(path):
    return unreal.EditorAssetLibrary.load_asset(path)


def ensure_dir(path):
    if not unreal.EditorAssetLibrary.does_directory_exist(path):
        unreal.EditorAssetLibrary.make_directory(path)


def make_tint(name, color):
    ensure_dir(MAT_DIR)
    asset_path = MAT_DIR + "/" + name
    if unreal.EditorAssetLibrary.does_asset_exist(asset_path):
        return unreal.EditorAssetLibrary.load_asset(asset_path)
    factory = unreal.MaterialInstanceConstantFactoryNew()
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    mic = tools.create_asset(name, MAT_DIR, unreal.MaterialInstanceConstant, factory)
    parent = unreal.EditorAssetLibrary.load_asset(BASE_MAT)
    if mic and parent:
        unreal.MaterialEditingLibrary.set_material_instance_parent(mic, parent)
        unreal.MaterialEditingLibrary.set_material_instance_vector_parameter_value(
            mic, "Color", unreal.LinearColor(color[0], color[1], color[2], 1.0)
        )
        unreal.EditorAssetLibrary.save_asset(asset_path)
    return mic


def ue(x, z, y=0.0):
    return unreal.Vector(x * 100.0, z * 100.0, y * 100.0)


def spawn_mesh(mesh_path, loc, rot, scale, material, label, tag):
    mesh = load_mesh(mesh_path)
    actor = actor_sub().spawn_actor_from_class(unreal.StaticMeshActor, loc, rot)
    if not actor:
        return None
    actor.set_actor_label(label)
    actor.tags = [tag, "N9Built"]
    smc = actor.static_mesh_component
    smc.set_mobility(unreal.ComponentMobility.MOVABLE)
    if mesh:
        smc.set_static_mesh(mesh)
    actor.set_actor_scale3d(scale)
    if material:
        smc.set_material(0, material)
    smc.set_collision_enabled(unreal.CollisionEnabled.QUERY_AND_PHYSICS)
    return actor


def spawn_class(script_path, loc, rot, label):
    cls = unreal.load_class(None, script_path)
    if not cls:
        log("Missing class " + script_path + " (compile the editor target first)")
        return None
    actor = actor_sub().spawn_actor_from_class(cls, loc, rot)
    if actor:
        actor.set_actor_label(label)
        tags = list(actor.tags) if actor.tags else []
        tags.append("N9Built")
        actor.tags = tags
    return actor


def spawn_light_and_fog():
    sun = actor_sub().spawn_actor_from_class(
        unreal.DirectionalLight, unreal.Vector(0, 0, 8000), unreal.Rotator(roll=0.0, pitch=-42.0, yaw=35.0)
    )
    if sun:
        sun.set_actor_label("NinthSun")
        comp = sun.get_component_by_class(unreal.DirectionalLightComponent)
        if comp:
            comp.set_mobility(unreal.ComponentMobility.MOVABLE)
        if comp:
            comp.set_intensity(8.0)
            comp.set_light_color(unreal.LinearColor(1.0, 0.92, 0.78, 1.0))
            comp.set_editor_property("atmosphere_sun_light", True)
            comp.set_editor_property("cast_shadows", True)

    sky = actor_sub().spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 4000), unreal.Rotator())
    if sky:
        sky.set_actor_label("NinthSky")
        sky_comp_m = sky.get_component_by_class(unreal.SkyLightComponent)
        if sky_comp_m:
            sky_comp_m.set_mobility(unreal.ComponentMobility.MOVABLE)
        sky_comp = sky.get_component_by_class(unreal.SkyLightComponent)
        if sky_comp:
            # Real-time capture lights the city without a lighting build.
            sky_comp.set_editor_property("real_time_capture", True)
            sky_comp.set_editor_property("lower_hemisphere_is_black", False)
            sky_comp.set_intensity(1.1)

    atm = actor_sub().spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator())
    if atm:
        atm.set_actor_label("NinthAtmosphere")

    fog = actor_sub().spawn_actor_from_class(
        unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator()
    )
    if fog:
        fog.set_actor_label("NinthHaze")
        comp = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
        if comp:
            comp.set_editor_property("fog_density", 0.018)
            comp.set_editor_property("fog_height_falloff", 0.12)

    pp = actor_sub().spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator())
    if pp:
        pp.set_actor_label("NinthLook")
        pp.set_editor_property("unbound", True)
        settings = pp.get_editor_property("settings")
        settings.set_editor_property("bloom_intensity", 0.55)
        settings.set_editor_property("override_bloom_intensity", True)
        settings.set_editor_property("motion_blur_amount", 0.0)
        settings.set_editor_property("override_motion_blur_amount", True)
        pp.set_editor_property("settings", settings)


def build():
    log("Creating " + MAP_PATH)
    ensure_dir("/Game/Maps")
    # new_level refuses to overwrite an existing map, which left re-runs building into an
    # unsaved untitled level. Rebuild inside the existing map instead.
    if unreal.EditorAssetLibrary.does_asset_exist(MAP_PATH):
        level_sub().load_level(MAP_PATH)
        for actor in actor_sub().get_all_level_actors():
            actor_sub().destroy_actor(actor)
        level_sub().save_current_level()
    elif not level_sub().new_level(MAP_PATH):
        raise RuntimeError("Could not create " + MAP_PATH)

    with open(LAYOUT, "r", encoding="utf-8") as f:
        data = json.load(f)

    asphalt = make_tint("MI_Asphalt", (0.08, 0.08, 0.09))
    ground = make_tint("MI_Ground", (0.14, 0.14, 0.15))
    water = make_tint("MI_Water", (0.05, 0.12, 0.18))
    park = make_tint("MI_Park", (0.12, 0.28, 0.14))
    brick = make_tint("MI_Brick", (0.42, 0.22, 0.16))
    glass = make_tint("MI_Glass", (0.12, 0.18, 0.22))
    stone = make_tint("MI_Stone", (0.48, 0.46, 0.42))
    vale = make_tint("MI_Vale", (0.07, 0.10, 0.13))
    lamp = make_tint("MI_Lamp", (0.22, 0.22, 0.24))
    shop = make_tint("MI_Shop", (0.9, 0.72, 0.28))

    spawn_mesh(CUBE, ue(0, 20, -0.5), unreal.Rotator(), unreal.Vector(760, 870, 1), ground, "IslandGround", "N9Ground")
    spawn_mesh(CUBE, ue(0, 20, -2.2), unreal.Rotator(), unreal.Vector(1200, 1400, 0.4), water, "HarborWater", "N9Water")

    for i, x in enumerate(data["avenues"]):
        spawn_mesh(CUBE, ue(x, 17, 0.02), unreal.Rotator(), unreal.Vector(18, 860, 0.04), asphalt, "Avenue_%d" % i, "N9Road")
    for j, z in enumerate(data["streets"]):
        spawn_mesh(CUBE, ue(0, z, 0.03), unreal.Rotator(), unreal.Vector(760, 11.6, 0.04), asphalt, "Street_%d" % j, "N9Road")

    p = data["park"]
    spawn_mesh(
        CUBE,
        ue((p["x0"] + p["x1"]) * 0.5, (p["z0"] + p["z1"]) * 0.5, 0.05),
        unreal.Rotator(),
        unreal.Vector(p["x1"] - p["x0"], p["z1"] - p["z0"], 0.08),
        park,
        "TheMeadow",
        "N9Park",
    )
    lake = data["lake"]
    spawn_mesh(CUBE, ue(lake["x"], lake["z"], 0.04), unreal.Rotator(), unreal.Vector(lake["rx"] * 2, lake["rz"] * 2, 0.06), water, "MeadowLake", "N9Lake")

    for i, b in enumerate(data["buildings"]):
        mat = glass if b.get("mat") == 2 else stone if b.get("mat") == 3 else brick
        spawn_mesh(
            CUBE,
            ue(b["x"], b["z"], b["h"] * 0.5),
            unreal.Rotator(),
            unreal.Vector(b["w"], b["d"], b["h"]),
            mat,
            "Building_%d" % i,
            "N9Building",
        )

    vt = data["valeTower"]
    spawn_mesh(CUBE, ue(vt["x"], vt["z"], 51), unreal.Rotator(), unreal.Vector(52, 38, 82), vale, "ValeTowerLow", "N9Vale")
    spawn_mesh(CUBE, ue(vt["x"], vt["z"], 132), unreal.Rotator(), unreal.Vector(42, 30, 80), vale, "ValeTowerMid", "N9Vale")
    spawn_mesh(CUBE, ue(vt["x"], vt["z"], 204), unreal.Rotator(), unreal.Vector(30, 22, 64), vale, "ValeTowerHigh", "N9Vale")

    for i, pier in enumerate(data["piers"]):
        spawn_mesh(
            CUBE,
            ue((pier["x0"] + pier["x1"]) * 0.5, (pier["z0"] + pier["z1"]) * 0.5, 0.4),
            unreal.Rotator(),
            unreal.Vector(pier["x1"] - pier["x0"], pier["z1"] - pier["z0"], 0.8),
            ground,
            "Pier_%d" % i,
            "N9Pier",
        )

    for i, s in enumerate(data["shops"]):
        spawn_mesh(CUBE, ue(s["x"], s["z"], 2.3), unreal.Rotator(), unreal.Vector(8, 6, 4.6), shop, "Shop_%d" % i, "N9Shop")

    n = 0
    for x in data["avenues"]:
        for z in data["streets"]:
            if n % 2 == 0:
                spawn_mesh(CYL, ue(x + 10, z + 12, 3), unreal.Rotator(), unreal.Vector(0.12, 0.12, 6), lamp, "Lamp_%d" % n, "N9Lamp")
            n += 1

    home = data["places"]["nellHome"]
    start = actor_sub().spawn_actor_from_class(unreal.PlayerStart, ue(home["x"], home["z"], 1.2), unreal.Rotator(roll=0.0, pitch=0.0, yaw=90.0))
    if start:
        start.set_actor_label("AbaraYardStart")

    spawn_class("/Script/Ninth.N9CityBuilder", unreal.Vector(0, 0, 0), unreal.Rotator(), "CityBuilder")
    spawn_class("/Script/Ninth.N9DayNight", unreal.Vector(0, 0, 0), unreal.Rotator(), "DayNight")
    spawn_class("/Script/Ninth.N9MissionDirector", unreal.Vector(0, 0, 0), unreal.Rotator(), "MissionDirector")

    nav = actor_sub().spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 400), unreal.Rotator())
    if nav:
        nav.set_actor_label("NinthNav")
        nav.set_actor_scale3d(unreal.Vector(400, 450, 40))

    spawn_light_and_fog()
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    if not unreal.EditorLoadingAndSavingUtils.save_map(world, MAP_PATH):
        raise RuntimeError("Could not save " + MAP_PATH)
    log("Saved " + MAP_PATH + " buildings=" + str(len(data["buildings"])))
    log("If C++ classes were missing, compile NinthEditor and run this script again.")


build()
