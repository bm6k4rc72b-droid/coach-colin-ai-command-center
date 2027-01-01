# Build /Game/Maps/L_Christophsis and stub campaign maps for Outer Rim.
# Also authors saber, Force, parry, dissolve and LUT materials ported from csdjk/gamedev-ai.
# Run from the editor: Tools > Execute Python Script, or UnrealEditor-Cmd with -run=pythonscript.

import math
import os
import struct
import zlib
import unreal

MAP_PATH = "/Game/Maps/L_Christophsis"
MAT_DIR = "/Game/Materials"
FX_DIR = "/Game/FX"
DATA_DIR = "/Game/Data/Slots"


def log(msg):
    unreal.log("[OuterRim] " + str(msg))


def level_sub():
    return unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)


def actor_sub():
    return unreal.get_editor_subsystem(unreal.EditorActorSubsystem)


def ensure_dir(path):
    if not unreal.EditorAssetLibrary.does_directory_exist(path):
        unreal.EditorAssetLibrary.make_directory(path)


def load_mesh(path):
    return unreal.EditorAssetLibrary.load_asset(path)


CUBE = "/Engine/BasicShapes/Cube.Cube"
CYL = "/Engine/BasicShapes/Cylinder.Cylinder"
SPH = "/Engine/BasicShapes/Sphere.Sphere"
BASE_MAT = "/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"


def make_tint(name, color):
    ensure_dir(MAT_DIR)
    asset_path = MAT_DIR + "/" + name
    if unreal.EditorAssetLibrary.does_asset_exist(asset_path):
        existing = unreal.EditorAssetLibrary.load_asset(asset_path)
        if existing:
            unreal.MaterialEditingLibrary.set_material_instance_vector_parameter_value(
                existing, "Color", unreal.LinearColor(color[0], color[1], color[2], 1.0)
            )
            unreal.EditorAssetLibrary.save_asset(asset_path)
        return existing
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


def make_custom_material(name, code, additive=True):
    ensure_dir(MAT_DIR)
    asset_path = MAT_DIR + "/" + name
    if unreal.EditorAssetLibrary.does_asset_exist(asset_path):
        return unreal.EditorAssetLibrary.load_asset(asset_path)
    try:
        factory = unreal.MaterialFactoryNew()
        mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
            name, MAT_DIR, unreal.Material, factory
        )
        if not mat:
            return make_tint(name, (0.2, 0.55, 1.0))
        if additive:
            mat.set_editor_property("blend_mode", unreal.BlendMode.BLEND_ADDITIVE)
            mat.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
            mat.set_editor_property("two_sided", True)
        custom = unreal.MaterialEditingLibrary.create_material_expression(
            mat, unreal.MaterialExpressionCustom, -360, 0
        )
        custom.set_editor_property("code", code)
        custom.set_editor_property("output_type", unreal.CustomMaterialOutputType.CMOT_FLOAT3)
        custom.set_editor_property("description", name)
        unreal.MaterialEditingLibrary.connect_material_property(
            custom, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR
        )
        if additive:
            unreal.MaterialEditingLibrary.connect_material_property(
                custom, "", unreal.MaterialProperty.MP_OPACITY
            )
        unreal.MaterialEditingLibrary.recompile_material(mat)
        unreal.EditorAssetLibrary.save_asset(asset_path)
        return mat
    except Exception as exc:
        log("Material %s fell back to tint (%s)" % (name, exc))
        return make_tint(name, (0.18, 0.52, 1.0))


def write_png(path, width, height, rgba_bytes):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = b""
    stride = width * 4
    for y in range(height):
        raw += b"\x00" + rgba_bytes[y * stride : (y + 1) * stride]
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as handle:
        handle.write(png)


def build_lut_png():
    # 16^3 LUT unwrapped as a 256x16 strip, cool Christophsis grade from gamedev-ai color-grading-lut / ink-slash studio-lut.
    res = 16
    width, height = res * res, res
    pixels = bytearray(width * height * 4)
    for b in range(res):
        for g in range(res):
            for r in range(res):
                rf = r / (res - 1)
                gf = g / (res - 1)
                bf = b / (res - 1)
                y = 0.2126 * rf + 0.7152 * gf + 0.0722 * bf
                toe = 0.02 * math.exp(-2.0 * y)
                out_r = 0.76 * rf + 0.09 * gf + 0.02 * bf + toe * 0.30
                out_g = 1.04 * gf + 0.055 * bf + toe * 0.85
                out_b = 1.14 * bf + 0.10 * gf + toe
                x = b * res + r
                i = (g * width + x) * 4
                pixels[i] = max(0, min(255, int(out_r * 255)))
                pixels[i + 1] = max(0, min(255, int(out_g * 255)))
                pixels[i + 2] = max(0, min(255, int(out_b * 255)))
                pixels[i + 3] = 255
    project = unreal.Paths.project_content_dir()
    png_path = os.path.join(project, "Art", "T_OuterRimLUT.png")
    write_png(png_path, width, height, pixels)
    return png_path


def import_lut():
    png = build_lut_png()
    ensure_dir("/Game/Art")
    dest = "/Game/Art/T_OuterRimLUT"
    if unreal.EditorAssetLibrary.does_asset_exist(dest):
        return unreal.EditorAssetLibrary.load_asset(dest)
    task = unreal.AssetImportTask()
    task.filename = png
    task.destination_path = "/Game/Art"
    task.destination_name = "T_OuterRimLUT"
    task.automated = True
    task.save = True
    task.replace_existing = True
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    if unreal.EditorAssetLibrary.does_asset_exist(dest):
        return unreal.EditorAssetLibrary.load_asset(dest)
    return None


SABER_HLSL = """
float3 n = Parameters.WorldNormal;
float3 v = Parameters.CameraVector;
float fres = pow(1.0 - saturate(dot(normalize(n), normalize(v))), 1.6);
float core = saturate(1.0 - fres);
float3 blade = float3(0.18, 0.55, 1.0);
return blade * (8.0 + 18.0 * core) + float3(0.7, 0.85, 1.0) * core * 6.0;
"""

PARRY_HLSL = """
float2 uv = Parameters.UV;
float2 p = uv * 2.0 - 1.0;
float r = length(p);
float ring = saturate(1.0 - abs(r - 0.62) * 8.0);
float spark = saturate(1.0 - r * 1.4);
float3 gold = float3(1.0, 0.92, 0.55);
return gold * (ring * 6.0 + spark * 2.0);
"""

RIFT_HLSL = """
float2 uv = Parameters.UV;
float cut = abs(uv.y - 0.5 - 0.08 * sin(uv.x * 18.0));
float slit = saturate(1.0 - cut * 22.0);
float edge = saturate(1.0 - abs(cut - 0.04) * 40.0);
float3 violet = float3(0.45, 0.35, 1.4);
float3 cyan = float3(0.2, 0.7, 1.6);
return lerp(cyan, violet, uv.x) * (slit * 10.0 + edge * 4.0);
"""

INK_HLSL = """
float2 uv = Parameters.UV;
float stroke = saturate(1.0 - abs(uv.y - 0.5) * 6.0) * saturate(sin(uv.x * 3.1415));
float wash = saturate(0.4 + 0.6 * sin(uv.x * 20.0 + uv.y * 8.0));
return float3(0.15, 0.4, 1.2) * stroke * (4.0 + wash * 3.0);
"""

PRISM_HLSL = """
float2 uv = Parameters.UV;
float2 p = uv * 2.0 - 1.0;
float r = length(p);
float wave = saturate(1.0 - abs(r - 0.55) * 6.0);
float3 prism = float3(0.4 + 0.6 * uv.x, 0.7, 1.0 - 0.3 * uv.y);
return prism * wave * 8.0;
"""

FRESNEL_HLSL = """
float3 n = normalize(Parameters.WorldNormal);
float3 v = normalize(Parameters.CameraVector);
float rim = pow(1.0 - saturate(dot(n, v)), 2.8);
return float3(0.33, 0.92, 1.0) * rim * 1.3;
"""

DISSOLVE_HLSL = """
float2 uv = Parameters.UV;
float n = frac(sin(dot(floor(uv * 48.0), float2(12.9, 78.2))) * 43758.5);
float threshold = 0.45;
clip(n - threshold);
float edge = saturate(1.0 - (n - threshold) / 0.1);
float3 base = float3(0.35, 0.4, 0.45);
float3 burn = float3(0.3, 0.7, 1.4);
return lerp(base, burn * 2.2, edge);
"""


def build_materials():
    make_custom_material("M_SaberBlade", SABER_HLSL, True)
    make_custom_material("M_PerfectParry", PARRY_HLSL, True)
    make_custom_material("M_RiftStrike", RIFT_HLSL, True)
    make_custom_material("M_InkSlash", INK_HLSL, True)
    make_custom_material("M_PrismShockwave", PRISM_HLSL, True)
    make_custom_material("M_FresnelRim", FRESNEL_HLSL, True)
    make_custom_material("M_NoiseDissolve", DISSOLVE_HLSL, False)
    import_lut()
    ensure_dir(FX_DIR)
    # Niagara graphs cannot be authored reliably from a commandlet. C++ falls back to
    # engine RadialBurst plus these materials when /Game/FX/NS_* assets are absent.
    log("Materials ready. Niagara swing trail uses C++ fallback until NS_SaberTrail is authored.")


def spawn_mesh(mesh_path, loc, rot, scale, material, label, tag):
    mesh = load_mesh(mesh_path)
    actor = actor_sub().spawn_actor_from_class(unreal.StaticMeshActor, loc, rot)
    if not actor:
        return None
    actor.set_actor_label(label)
    actor.tags = [tag, "ORBuilt"]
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
        tags.append("ORBuilt")
        actor.tags = tags
    return actor


def spawn_light_and_fog(lut):
    sun = actor_sub().spawn_actor_from_class(
        unreal.DirectionalLight, unreal.Vector(0, 0, 800), unreal.Rotator(roll=0.0, pitch=-42.0, yaw=35.0)
    )
    if sun:
        sun.set_actor_label("ChristophsisSun")
        sun.tags = ["ORBuilt"]
        comp = sun.get_component_by_class(unreal.DirectionalLightComponent)
        if comp:
            comp.set_mobility(unreal.ComponentMobility.MOVABLE)
            comp.set_intensity(5.0)
            comp.set_light_color(unreal.LinearColor(1.0, 0.96, 0.88, 1.0))
            comp.set_editor_property("atmosphere_sun_light", True)
            comp.set_cast_shadows(True)

    sky = actor_sub().spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 400), unreal.Rotator())
    if sky:
        sky.set_actor_label("ChristophsisSky")
        sky.tags = ["ORBuilt"]
        comp = sky.get_component_by_class(unreal.SkyLightComponent)
        if comp:
            comp.set_mobility(unreal.ComponentMobility.MOVABLE)
            comp.set_editor_property("real_time_capture", True)
            comp.set_intensity(0.8)

    atm = actor_sub().spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator())
    if atm:
        atm.set_actor_label("ChristophsisAtmosphere")
        atm.tags = ["ORBuilt"]

    fog = actor_sub().spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator())
    if fog:
        fog.set_actor_label("ChristophsisFog")
        fog.tags = ["ORBuilt"]
        comp = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
        if comp:
            comp.set_editor_property("fog_density", 0.006)
            comp.set_editor_property("fog_height_falloff", 0.12)

    pp = actor_sub().spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator())
    if pp:
        pp.set_actor_label("OuterRimLook")
        pp.tags = ["ORBuilt"]
        pp.set_editor_property("unbound", True)
        settings = pp.get_editor_property("settings")
        settings.set_editor_property("bloom_intensity", 0.95)
        settings.set_editor_property("override_bloom_intensity", True)
        settings.set_editor_property("vignette_intensity", 0.22)
        settings.set_editor_property("override_vignette_intensity", True)
        settings.set_editor_property("motion_blur_amount", 0.0)
        settings.set_editor_property("override_motion_blur_amount", True)
        if lut:
            try:
                settings.set_editor_property("color_grading_lut", lut)
                settings.set_editor_property("override_color_grading_lut", True)
                settings.set_editor_property("color_grading_intensity", 0.12)
                settings.set_editor_property("override_color_grading_intensity", True)
            except Exception as exc:
                log("LUT property skipped: %s" % exc)
        pp.set_editor_property("settings", settings)

    start = actor_sub().spawn_actor_from_class(
        unreal.PlayerStart, unreal.Vector(-5600, 0, 140), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0)
    )
    if start:
        start.set_actor_label("RepublicStart")
        start.tags = ["ORBuilt"]


def open_or_create(path):
    ensure_dir("/Game/Maps")
    if unreal.EditorAssetLibrary.does_asset_exist(path):
        level_sub().load_level(path)
        for actor in list(actor_sub().get_all_level_actors()):
            actor_sub().destroy_actor(actor)
        level_sub().save_current_level()
        return
    if not level_sub().new_level(path):
        # Re-run safety: if new_level fails because the asset exists under another state, load it.
        if unreal.EditorAssetLibrary.does_asset_exist(path):
            level_sub().load_level(path)
            for actor in list(actor_sub().get_all_level_actors()):
                actor_sub().destroy_actor(actor)
            return
        raise RuntimeError("Could not create " + path)


def build_christophsis():
    log("Creating " + MAP_PATH)
    open_or_create(MAP_PATH)
    crystal = make_tint("MI_Crystal", (0.38, 0.52, 0.48))
    pale = make_tint("MI_PaleGround", (0.52, 0.45, 0.35))
    navy = make_tint("MI_Navy", (0.22, 0.20, 0.17))
    steel = make_tint("MI_Steel", (0.22, 0.24, 0.28))
    gold = make_tint("MI_MutedGold", (0.42, 0.34, 0.16))
    leather = make_tint("MI_Leather", (0.12, 0.08, 0.05))

    spawn_mesh(CUBE, unreal.Vector(0, 0, -50), unreal.Rotator(), unreal.Vector(220, 80, 1), pale, "ChristophsisFloor", "ORGround")
    spawn_mesh(CUBE, unreal.Vector(0, 0, 40), unreal.Rotator(), unreal.Vector(18, 6, 0.4), crystal, "CrystalSpan", "ORSpan")
    for i in range(10):
        x = -4000.0 + i * 900.0
        spawn_mesh(CUBE, unreal.Vector(x, -1800, 400 + (i % 3) * 80), unreal.Rotator(roll=0.0, pitch=0.0, yaw=12.0 * i), unreal.Vector(3.2, 2.4, 8 + (i % 4)), crystal, "CrystalL_%d" % i, "ORCrystal")
        spawn_mesh(CUBE, unreal.Vector(x + 200, 1800, 360), unreal.Rotator(roll=0.0, pitch=0.0, yaw=-8.0 * i), unreal.Vector(2.8, 2.2, 7), crystal, "CrystalR_%d" % i, "ORCrystal")
    for i in range(16):
        x = -3500.0 + i * 480.0
        spawn_mesh(CUBE if i % 2 else CYL, unreal.Vector(x, 420 if i % 2 else -420, 50), unreal.Rotator(), unreal.Vector(1.4, 1.2, 1.1), steel, "Cover_%d" % i, "ORCover")
    # Open passageway so the spawn looks straight down the level.
    spawn_mesh(CUBE, unreal.Vector(-5200, -750, 200), unreal.Rotator(), unreal.Vector(8, 1, 4), navy, "CrystalTunnel", "ORTunnel")
    spawn_mesh(CUBE, unreal.Vector(-5200, 750, 200), unreal.Rotator(), unreal.Vector(8, 1, 4), navy, "CrystalTunnelRight", "ORTunnel")
    spawn_mesh(CUBE, unreal.Vector(-4800, 560, 40), unreal.Rotator(), unreal.Vector(3, 2.6, 1.6), steel, "CaveIn", "ORCaveIn")
    spawn_mesh(CUBE, unreal.Vector(6200, 0, 120), unreal.Rotator(), unreal.Vector(10, 12, 3.2), steel, "CommandPost", "ORCommand")
    spawn_mesh(CYL, unreal.Vector(6800, -400, 420), unreal.Rotator(), unreal.Vector(1.4, 1.4, 8), gold, "NorthTower", "ORTower")
    spawn_mesh(CUBE, unreal.Vector(-5900, 350, 30), unreal.Rotator(), unreal.Vector(2.2, 1.4, 0.6), leather, "LoadoutCrate", "ORCover")

    spawn_class("/Script/OuterRim.ORMissionDirector", unreal.Vector(0, 0, 0), unreal.Rotator(), "MissionDirector")
    nav = actor_sub().spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 200), unreal.Rotator())
    if nav:
        nav.set_actor_label("ChristophsisNav")
        nav.set_actor_scale3d(unreal.Vector(120, 50, 20))
        nav.tags = ["ORBuilt"]

    lut = None
    if unreal.EditorAssetLibrary.does_asset_exist("/Game/Art/T_OuterRimLUT"):
        lut = unreal.EditorAssetLibrary.load_asset("/Game/Art/T_OuterRimLUT")
    spawn_light_and_fog(lut)
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    if not unreal.EditorLoadingAndSavingUtils.save_map(world, MAP_PATH):
        raise RuntimeError("Failed to save " + MAP_PATH)
    log("Saved " + MAP_PATH)


def build_stub(index, title, ground):
    path = "/Game/Maps/L_Battle%d" % index
    log("Creating stub " + path)
    open_or_create(path)
    spawn_mesh(CUBE, unreal.Vector(0, 0, -50), unreal.Rotator(), unreal.Vector(80, 80, 1), ground, title + "Floor", "ORGround")
    spawn_mesh(CUBE, unreal.Vector(0, 0, 80), unreal.Rotator(), unreal.Vector(6, 6, 2), ground, title + "Landmark", "ORCover")
    start = actor_sub().spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(-1200, 0, 140), unreal.Rotator())
    if start:
        start.set_actor_label(title + "Start")
        start.tags = ["ORBuilt"]
    spawn_class("/Script/OuterRim.ORMissionDirector", unreal.Vector(0, 0, 0), unreal.Rotator(), "MissionDirector")
    lut = None
    if unreal.EditorAssetLibrary.does_asset_exist("/Game/Art/T_OuterRimLUT"):
        lut = unreal.EditorAssetLibrary.load_asset("/Game/Art/T_OuterRimLUT")
    spawn_light_and_fog(lut)
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    if not unreal.EditorLoadingAndSavingUtils.save_map(world, path):
        raise RuntimeError("Failed to save " + path)


def build():
    build_materials()
    build_christophsis()
    sand = make_tint("MI_GeonosisSand", (0.62, 0.32, 0.14))
    jungle = make_tint("MI_Felucia", (0.12, 0.28, 0.22))
    sea = make_tint("MI_Kamino", (0.16, 0.28, 0.36))
    deck = make_tint("MI_Ringo", (0.18, 0.16, 0.2))
    dock = make_tint("MI_SkyDock", (0.35, 0.42, 0.5))
    gold = make_tint("MI_Cato", (0.42, 0.34, 0.16))
    stubs = [
        (0, "Geonosis", sand),
        (1, "Felucia", jungle),
        (2, "Kamino", sea),
        (3, "RingoVinda", deck),
        (4, "SkyDock", dock),
        (5, "CatoNeimoidia", gold),
    ]
    for index, title, ground in stubs:
        build_stub(index, title, ground)
    log("If C++ classes were missing, compile OuterRimEditor and run this script again.")


build()
