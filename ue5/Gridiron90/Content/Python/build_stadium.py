# Build /Game/Maps/L_Gridiron90 for Gridiron 90.
# Run from the editor: Tools > Execute Python Script, or:
#   UnrealEditor-Cmd.exe Gridiron90.uproject -run=pythonscript -script=".../Content/Python/build_stadium.py"
#
# Places engine BasicShapes only. Gameplay actors are C++ classes, so compile first.
# Default bowl is Candlestick Park. C++ rebuilds Mile High Stadium when Denver is the home team.

import math
import unreal

MAP_PATH = "/Game/Maps/L_Gridiron90"
MAT_DIR = "/Game/Materials"
YD = 91.44
HALF_W = 26.6665 * YD

CUBE = "/Engine/BasicShapes/Cube.Cube"
CYL = "/Engine/BasicShapes/Cylinder.Cylinder"
SPH = "/Engine/BasicShapes/Sphere.Sphere"
CONE = "/Engine/BasicShapes/Cone.Cone"
BASE_MAT = "/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"


def log(msg):
    unreal.log("[Gridiron90] " + str(msg))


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


def spawn_mesh(mesh_path, loc, rot, scale, material, label, tag):
    mesh = load_mesh(mesh_path)
    actor = actor_sub().spawn_actor_from_class(unreal.StaticMeshActor, loc, rot)
    if not actor:
        return None
    actor.set_actor_label(label)
    actor.tags = [tag, "G90Built"]
    smc = actor.static_mesh_component
    # Static meshes lit by unbuilt stationary lights render black; keep everything dynamic.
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
        tags.append("G90Built")
        actor.tags = tags
    return actor


def spawn_crowd(seat_mat, skin_mat):
    body_mesh = load_mesh(CYL)
    head_mesh = load_mesh(SPH)
    holder = actor_sub().spawn_actor_from_class(unreal.Actor, unreal.Vector(0, 0, 0), unreal.Rotator())
    if not holder:
        return
    holder.set_actor_label("CandlestickCrowd")
    holder.tags = ["G90Crowd", "G90Built"]
    bodies = unreal.InstancedStaticMeshComponent()
    # Fallback: spawn a dense ring of simple spectator markers if ISM authoring is awkward in this editor build.
    rows = 6
    seats = 42
    inner = 6200.0
    count = 0
    for ring in range(rows):
        radius = inner + ring * 280.0
        height = 180.0 + ring * 160.0
        for s in range(seats):
            if (s + ring) % 2 == 0:
                continue
            ang = (2.0 * math.pi * s) / seats + ring * 0.04
            x = math.cos(ang) * radius
            y = math.sin(ang) * radius * 0.72
            spawn_mesh(
                CYL,
                unreal.Vector(x, y, height),
                unreal.Rotator(roll=0.0, pitch=0.0, yaw=math.degrees(ang) + 180.0),
                unreal.Vector(0.28, 0.22, 0.55),
                seat_mat,
                "Fan_%d" % count,
                "G90Fan",
            )
            spawn_mesh(
                SPH,
                unreal.Vector(x, y, height + 62.0),
                unreal.Rotator(),
                unreal.Vector(0.22, 0.22, 0.22),
                skin_mat,
                "FanHead_%d" % count,
                "G90Fan",
            )
            count += 1
    log("Placed %d crowd markers; C++ AG90Crowd adds the animated instanced bowl at play." % count)


def spawn_light_and_fog():
    sun = actor_sub().spawn_actor_from_class(
        unreal.DirectionalLight, unreal.Vector(0, 0, 800), unreal.Rotator(roll=0.0, pitch=-48.0, yaw=35.0)
    )
    if sun:
        sun.set_actor_label("CandlestickSun")
        sun.tags = ["G90Built"]
        comp = sun.get_component_by_class(unreal.DirectionalLightComponent)
        if comp:
            # Movable: fully dynamic, so the level never needs a lighting build.
            comp.set_mobility(unreal.ComponentMobility.MOVABLE)
            comp.set_intensity(8.5)
            comp.set_light_color(unreal.LinearColor(0.92, 0.94, 1.0, 1.0))
            comp.set_editor_property("atmosphere_sun_light", True)
            comp.set_cast_shadows(True)

    sky = actor_sub().spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 400), unreal.Rotator())
    if sky:
        sky.set_actor_label("CandlestickSky")
        sky.tags = ["G90Built"]
        comp = sky.get_component_by_class(unreal.SkyLightComponent)
        if comp:
            # Real-time capture of the sky gives ambient light without a lighting build.
            comp.set_mobility(unreal.ComponentMobility.MOVABLE)
            comp.set_editor_property("real_time_capture", True)
            comp.set_intensity(1.1)
            comp.set_editor_property("lower_hemisphere_is_black", False)

    atm = actor_sub().spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator())
    if atm:
        atm.set_actor_label("BayAtmosphere")
        atm.tags = ["G90Built"]

    fog = actor_sub().spawn_actor_from_class(
        unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator()
    )
    if fog:
        fog.set_actor_label("BayHaze")
        fog.tags = ["G90Built"]
        comp = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
        if comp:
            comp.set_editor_property("fog_density", 0.02)
            comp.set_editor_property("fog_height_falloff", 0.12)

    pp = actor_sub().spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator())
    if pp:
        pp.set_actor_label("GridironLook")
        pp.tags = ["G90Built"]
        pp.set_editor_property("unbound", True)
        settings = pp.get_editor_property("settings")
        settings.set_editor_property("bloom_intensity", 0.55)
        settings.set_editor_property("override_bloom_intensity", True)
        settings.set_editor_property("motion_blur_amount", 0.0)
        settings.set_editor_property("override_motion_blur_amount", True)
        pp.set_editor_property("settings", settings)

    start = actor_sub().spawn_actor_from_class(
        unreal.PlayerStart, unreal.Vector(-1800, 0, 1450), unreal.Rotator(roll=0.0, pitch=-28.0, yaw=0.0)
    )
    if start:
        start.set_actor_label("BroadcastStart")
        start.tags = ["G90Built"]

    cam = actor_sub().spawn_actor_from_class(
        unreal.CameraActor, unreal.Vector(-1800, 0, 1450), unreal.Rotator(roll=0.0, pitch=-28.0, yaw=0.0)
    )
    if cam:
        cam.set_actor_label("BroadcastCamera")
        cam.tags = ["G90Camera", "G90Built"]


def build():
    log("Creating " + MAP_PATH)
    ensure_dir("/Game/Maps")
    ensure_dir("/Game/Art")
    # new_level refuses to overwrite an existing map, which left re-runs building into an
    # unsaved untitled level. Rebuild inside the existing map instead.
    if unreal.EditorAssetLibrary.does_asset_exist(MAP_PATH):
        level_sub().load_level(MAP_PATH)
        for actor in actor_sub().get_all_level_actors():
            actor_sub().destroy_actor(actor)
        level_sub().save_current_level()
    elif not level_sub().new_level(MAP_PATH):
        raise RuntimeError("Could not create " + MAP_PATH)

    turf = make_tint("MI_Turf", (0.13, 0.36, 0.14))
    paint = make_tint("MI_Paint", (0.95, 0.94, 0.90))
    scarlet = make_tint("MI_NinerRed", (0.55, 0.08, 0.08))
    gold = make_tint("MI_NinerGold", (0.70, 0.60, 0.36))
    seat_a = make_tint("MI_SeatRed", (0.56, 0.11, 0.11))
    seat_b = make_tint("MI_SeatGold", (0.77, 0.71, 0.54))
    wall = make_tint("MI_Concrete", (0.72, 0.69, 0.65))
    water = make_tint("MI_Bay", (0.44, 0.56, 0.64))
    steel = make_tint("MI_Steel", (0.45, 0.45, 0.48))
    lamp = make_tint("MI_Lamp", (1.0, 0.96, 0.85))
    skin = make_tint("MI_CrowdSkin", (0.62, 0.46, 0.34))

    spawn_mesh(CUBE, unreal.Vector(0, 0, -20), unreal.Rotator(), unreal.Vector(120.0 * YD / 100.0, (HALF_W * 2.0 + 800.0) / 100.0, 0.4), turf, "Field", "G90Field")
    spawn_mesh(CUBE, unreal.Vector(-50 * YD - 5 * YD, 0, 2), unreal.Rotator(), unreal.Vector(10.0 * YD / 100.0, HALF_W * 2.0 / 100.0, 0.08), scarlet, "EndZoneL", "G90End")
    spawn_mesh(CUBE, unreal.Vector(50 * YD + 5 * YD, 0, 2), unreal.Rotator(), unreal.Vector(10.0 * YD / 100.0, HALF_W * 2.0 / 100.0, 0.08), scarlet, "EndZoneR", "G90End")

    for yard in range(-50, 51, 5):
        spawn_mesh(CUBE, unreal.Vector(yard * YD, 0, 4), unreal.Rotator(), unreal.Vector(0.08, HALF_W * 2.0 / 100.0, 0.04), paint, "Yard_%d" % yard, "G90Yard")
    for yard in range(-49, 50):
        if yard % 5 == 0:
            continue
        spawn_mesh(CUBE, unreal.Vector(yard * YD, HALF_W - 40.0, 4), unreal.Rotator(), unreal.Vector(0.04, 0.18, 0.03), paint, "HashN_%d" % yard, "G90Hash")
        spawn_mesh(CUBE, unreal.Vector(yard * YD, -HALF_W + 40.0, 4), unreal.Rotator(), unreal.Vector(0.04, 0.18, 0.03), paint, "HashS_%d" % yard, "G90Hash")

    spawn_mesh(CUBE, unreal.Vector(0, HALF_W, 6), unreal.Rotator(), unreal.Vector(100.0 * YD / 100.0, 0.12, 0.05), paint, "SidelineN", "G90Sideline")
    spawn_mesh(CUBE, unreal.Vector(0, -HALF_W, 6), unreal.Rotator(), unreal.Vector(100.0 * YD / 100.0, 0.12, 0.05), paint, "SidelineS", "G90Sideline")
    spawn_mesh(CYL, unreal.Vector(0, 0, 8), unreal.Rotator(), unreal.Vector(4.2, 2.6, 0.06), gold, "Midfield", "G90Mid")
    spawn_mesh(CUBE, unreal.Vector(-50 * YD, 0, 180), unreal.Rotator(), unreal.Vector(0.12, 0.12, 3.6), paint, "PostL", "G90Post")
    spawn_mesh(CUBE, unreal.Vector(50 * YD, 0, 180), unreal.Rotator(), unreal.Vector(0.12, 0.12, 3.6), paint, "PostR", "G90Post")

    # The stands and bowl wall used to be solid cylinders centred on the field, which buried the
    # field and put the broadcast camera inside them. Build them as rings of blocks instead.
    segments = 48
    for ring in range(3):
        radius = 6400.0 + ring * 700.0
        height = 220.0 + ring * 520.0
        rx = radius + 350.0
        ry = radius * 0.72 + 350.0
        seg_len = (2.0 * math.pi * max(rx, ry) / segments) * 1.15
        for s in range(segments):
            ang = (2.0 * math.pi * s) / segments
            spawn_mesh(
                CUBE,
                unreal.Vector(math.cos(ang) * rx, math.sin(ang) * ry, height),
                unreal.Rotator(roll=0.0, pitch=0.0, yaw=math.degrees(ang)),
                unreal.Vector(7.0, seg_len / 100.0, 5.2),
                seat_a if ring % 2 == 0 else seat_b,
                "Stand_%d_%d" % (ring, s),
                "G90Stand",
            )
    wall_rx = 6400.0 + 2 * 700.0 + 800.0
    wall_ry = (6400.0 + 2 * 700.0) * 0.72 + 800.0
    wall_len = (2.0 * math.pi * wall_rx / segments) * 1.15
    for s in range(segments):
        ang = (2.0 * math.pi * s) / segments
        spawn_mesh(
            CUBE,
            unreal.Vector(math.cos(ang) * wall_rx, math.sin(ang) * wall_ry, 900.0),
            unreal.Rotator(roll=0.0, pitch=0.0, yaw=math.degrees(ang)),
            unreal.Vector(2.0, wall_len / 100.0, 16.0),
            wall,
            "BowlWall_%d" % s,
            "G90Wall",
        )
    spawn_mesh(CYL, unreal.Vector(0, -16000, -80), unreal.Rotator(), unreal.Vector(220.0, 80.0, 0.4), water, "Bay", "G90Bay")

    towers = [(-6400, -4400), (6400, -4400), (-6400, 4400), (6400, 4400)]
    for i, t in enumerate(towers):
        spawn_mesh(CYL, unreal.Vector(t[0], t[1], 1400), unreal.Rotator(), unreal.Vector(0.4, 0.4, 28.0), steel, "LightPole_%d" % i, "G90Light")
        spawn_mesh(CUBE, unreal.Vector(t[0], t[1], 2800), unreal.Rotator(), unreal.Vector(4.2, 1.4, 0.6), lamp, "LightBank_%d" % i, "G90Lamp")

    spawn_crowd(seat_a, skin)
    spawn_class("/Script/Gridiron90.G90Crowd", unreal.Vector(0, 0, 0), unreal.Rotator(), "AnimatedCrowd")
    spawn_class("/Script/Gridiron90.G90StadiumBuilder", unreal.Vector(0, 0, 0), unreal.Rotator(), "StadiumBuilder")

    nav = actor_sub().spawn_actor_from_class(
        unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 200), unreal.Rotator()
    )
    if nav:
        nav.set_actor_label("FieldNav")
        nav.tags = ["G90Built"]
        nav.set_actor_scale3d(unreal.Vector(140, 90, 20))

    spawn_light_and_fog()
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    if not unreal.EditorLoadingAndSavingUtils.save_map(world, MAP_PATH):
        raise RuntimeError("Failed to save " + MAP_PATH)
    log("Saved " + MAP_PATH)
    log("If C++ classes were missing, compile Gridiron90Editor and run this script again.")
    log("Drop logo PNGs into Content/Art using the names in Content/Art/README.md.")


build()
