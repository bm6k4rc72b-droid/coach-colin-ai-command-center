# Build /Game/Maps/L_Geonosis for Clone Wars Squad.
# Run from the editor: Tools > Execute Python Script, or:
#   UnrealEditor-Cmd.exe CloneWarsSquad.uproject -run=pythonscript -script=".../Content/Python/build_level.py"
#
# Places engine BasicShapes only. Gameplay actors are C++ classes, so compile first.

import math
import unreal

MAP_PATH = "/Game/Maps/L_Geonosis"
MAT_DIR = "/Game/Materials"


def log(msg):
    unreal.log("[CloneWars] " + str(msg))


def level_sub():
    return unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)


def actor_sub():
    return unreal.get_editor_subsystem(unreal.EditorActorSubsystem)


def load_mesh(path):
    return unreal.EditorAssetLibrary.load_asset(path)


CUBE = "/Engine/BasicShapes/Cube.Cube"
CYL = "/Engine/BasicShapes/Cylinder.Cylinder"
SPH = "/Engine/BasicShapes/Sphere.Sphere"
BASE_MAT = "/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"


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


def spawn_mesh(mesh_path, loc, rot, scale, material, label, tag):
    mesh = load_mesh(mesh_path)
    actor = actor_sub().spawn_actor_from_class(unreal.StaticMeshActor, loc, rot)
    if not actor:
        return None
    actor.set_actor_label(label)
    actor.tags = [tag, "CWBuilt"]
    smc = actor.static_mesh_component
    # Static meshes with unbuilt static lighting render black; keep everything dynamic.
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
        tags.append("CWBuilt")
        actor.tags = tags
    return actor


def spawn_light_and_fog():
    sun = actor_sub().spawn_actor_from_class(
        unreal.DirectionalLight, unreal.Vector(0, 0, 800), unreal.Rotator(roll=0.0, pitch=-42.0, yaw=35.0)
    )
    if sun:
        sun.set_actor_label("GeonosisSun")
        comp = sun.get_component_by_class(unreal.DirectionalLightComponent)
        if comp:
            # Movable: fully dynamic, so the level never needs a lighting build.
            comp.set_mobility(unreal.ComponentMobility.MOVABLE)
            comp.set_intensity(9.0)
            comp.set_light_color(unreal.LinearColor(1.0, 0.78, 0.52, 1.0))
            comp.set_editor_property("atmosphere_sun_light", True)
            comp.set_cast_shadows(True)

    sky = actor_sub().spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 400), unreal.Rotator())
    if sky:
        sky.set_actor_label("GeonosisSky")
        comp = sky.get_component_by_class(unreal.SkyLightComponent)
        if comp:
            # Real-time capture of the sky atmosphere gives ambient light without a build.
            comp.set_mobility(unreal.ComponentMobility.MOVABLE)
            comp.set_editor_property("real_time_capture", True)
            comp.set_intensity(1.1)
            comp.set_editor_property("lower_hemisphere_is_black", False)

    atm = actor_sub().spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator())
    if atm:
        atm.set_actor_label("GeonosisAtmosphere")

    fog = actor_sub().spawn_actor_from_class(
        unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator()
    )
    if fog:
        fog.set_actor_label("GeonosisHaze")
        comp = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
        if comp:
            comp.set_editor_property("fog_density", 0.028)
            comp.set_editor_property("fog_height_falloff", 0.12)

    pp = actor_sub().spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator())
    if pp:
        pp.set_actor_label("GeonosisLook")
        pp.set_editor_property("unbound", True)
        settings = pp.get_editor_property("settings")
        settings.set_editor_property("bloom_intensity", 0.85)
        settings.set_editor_property("override_bloom_intensity", True)
        settings.set_editor_property("vignette_intensity", 0.38)
        settings.set_editor_property("override_vignette_intensity", True)
        settings.set_editor_property("motion_blur_amount", 0.0)
        settings.set_editor_property("override_motion_blur_amount", True)
        settings.set_editor_property("film_grain_intensity", 0.18)
        settings.set_editor_property("override_film_grain_intensity", True)
        pp.set_editor_property("settings", settings)

    start = actor_sub().spawn_actor_from_class(
        unreal.PlayerStart, unreal.Vector(-6200, 0, 140), unreal.Rotator(0, 0, 0)
    )
    if start:
        start.set_actor_label("RepublicStart")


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

    sand = make_tint("MI_GeonosisSand", (0.62, 0.32, 0.14))
    rock = make_tint("MI_GeonosisRock", (0.40, 0.21, 0.11))
    iron = make_tint("MI_FoundryIron", (0.16, 0.14, 0.13))
    molten = make_tint("MI_Molten", (1.0, 0.35, 0.05))

    spawn_mesh(CUBE, unreal.Vector(0, 0, -50), unreal.Rotator(), unreal.Vector(180, 180, 1), sand, "DesertFloor", "CWDesert")

    mesas = [
        (-2000, 4200, 400, 12, 9, 8),
        (5200, 3800, 520, 14, 10, 10),
        (-4800, -3600, 360, 11, 8, 7),
        (7000, -800, 480, 13, 11, 9),
        (-800, -5200, 300, 10, 8, 6),
        (1800, 5600, 440, 12, 9, 8),
    ]
    for i, m in enumerate(mesas):
        spawn_mesh(
            CYL,
            unreal.Vector(m[0], m[1], m[2]),
            unreal.Rotator(),
            unreal.Vector(m[3], m[4], m[5]),
            rock,
            "Mesa_%d" % i,
            "CWMesa",
        )

    for i in range(28):
        ang = i * 0.73
        x = math.sin(ang * 1.7) * 3200.0
        y = math.cos(ang * 1.3) * 2600.0
        spawn_mesh(
            CUBE if i % 2 == 0 else SPH,
            unreal.Vector(x, y, 50),
            unreal.Rotator(roll=0.0, pitch=0.0, yaw=i * 17.0),
            unreal.Vector(1.4 + (i % 3) * 0.5, 1.2 + (i % 2) * 0.6, 1.0 + (i % 4) * 0.3),
            rock,
            "Cover_%d" % i,
            "CWCover",
        )

    spawn_mesh(CUBE, unreal.Vector(-5600, -280, 80), unreal.Rotator(), unreal.Vector(3.2, 1.4, 1.8), rock, "StagingCoverL", "CWCover")
    spawn_mesh(CUBE, unreal.Vector(-5600, 280, 80), unreal.Rotator(), unreal.Vector(3.2, 1.4, 1.8), rock, "StagingCoverR", "CWCover")

    foundry = unreal.Vector(4600, -2800, 40)
    spawn_mesh(CUBE, foundry, unreal.Rotator(), unreal.Vector(28, 22, 0.4), iron, "FoundryFloor", "CWFoundry")
    spawn_mesh(CUBE, unreal.Vector(4600, -2800, 260), unreal.Rotator(), unreal.Vector(18, 2.2, 0.18), iron, "CatwalkAlpha", "CWCatwalk")
    spawn_mesh(CUBE, unreal.Vector(5000, -2200, 260), unreal.Rotator(roll=0.0, pitch=0.0, yaw=90.0), unreal.Vector(12, 2.0, 0.18), iron, "CatwalkBeta", "CWCatwalk")
    spawn_mesh(CUBE, unreal.Vector(4400, -2800, 80), unreal.Rotator(), unreal.Vector(6, 4, 0.2), molten, "MoltenPool", "CWMolten")
    spawn_mesh(CYL, unreal.Vector(3900, -3200, 300), unreal.Rotator(), unreal.Vector(2.4, 2.4, 5.2), iron, "FoundryStackA", "CWFoundry")
    spawn_mesh(CYL, unreal.Vector(5400, -2600, 340), unreal.Rotator(), unreal.Vector(1.8, 1.8, 6.0), iron, "FoundryStackB", "CWFoundry")

    spawn_class("/Script/CloneWarsSquad.CWDroidTower", unreal.Vector(2800, 200, 900), unreal.Rotator(), "DroidTower")
    spawn_class("/Script/CloneWarsSquad.CWHackTerminal", unreal.Vector(4200, -2600, 80), unreal.Rotator(roll=0.0, pitch=0.0, yaw=40.0), "AssemblyTerminal")
    spawn_class("/Script/CloneWarsSquad.CWTurret", unreal.Vector(2100, 700, 80), unreal.Rotator(), "TowerTurret")
    spawn_class("/Script/CloneWarsSquad.CWGunship", unreal.Vector(-1000, 2400, 1600), unreal.Rotator(), "LAATHunter")

    nav = actor_sub().spawn_actor_from_class(
        unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 200), unreal.Rotator()
    )
    if nav:
        nav.set_actor_label("GeonosisNav")
        nav.set_actor_scale3d(unreal.Vector(90, 90, 20))

    spawn_light_and_fog()
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    if not unreal.EditorLoadingAndSavingUtils.save_map(world, MAP_PATH):
        raise RuntimeError("Failed to save " + MAP_PATH)
    log("Saved " + MAP_PATH)
    log("If C++ classes were missing, compile CloneWarsSquadEditor and run this script again.")


build()
