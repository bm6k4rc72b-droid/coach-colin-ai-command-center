"""Imports the Solmar models into Unreal and lays out a first street. Run inside the editor:
Tools > Execute Python Script... > Tools/import_solmar.py. Safe to run again: it replaces what it made.

Not yet run in Unreal: it was written without an engine install. If a step fails, the Output Log names it."""
import glob
import os

import unreal

SRC = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), "Import", "Solmar")
DEST = "/Game/Solmar"
LEVEL = DEST + "/L_SolmarStreet"
MEL = unreal.MaterialEditingLibrary
EAL = unreal.EditorAssetLibrary
TOOLS = unreal.AssetToolsHelpers.get_asset_tools()

# car: (wheel radius, rear axle, front axle, half track in metres, wheel), the same numbers the browser game uses
CARS = {
    "sedan": (0.335, -1.42, 1.42, 0.791, "five"), "sport": (0.345, -1.32, 1.36, 0.808, "sport"), "super": (0.33, -1.36, 1.42, 0.851, "sport"),
    "muscle": (0.355, -1.38, 1.5, 0.826, "sport"), "suv": (0.395, -1.45, 1.5, 0.851, "five"), "pickup": (0.41, -1.75, 1.85, 0.86, "steel"),
    "van": (0.36, -1.75, 1.8, 0.86, "steel"), "cabrio": (0.34, -1.34, 1.38, 0.8, "sport"),
}
# material slot: (tint, glow, roughness override or None)
LOOK = {
    "paint": ((0.75, 0.05, 0.04), 0, None), "glass": ((1, 1, 1), 0, 0.05), "head": ((1, 1, 1), 4, None), "tail": ((1, 1, 1), 3, None),
    "neon": ((1, 1, 1), 6, None), "leaf": ((1, 1, 1), 0, None), "solid": ((1, 1, 1), 0, None),
}


def master(name, people):
    """Vertex colour x Tint; the kit reads roughness/metalness from UV0, people read roughness from V."""
    path = f"{DEST}/Materials/{name}"
    if EAL.does_asset_exist(path):
        return EAL.load_asset(path)
    m = TOOLS.create_asset(name, DEST + "/Materials", unreal.Material, unreal.MaterialFactoryNew())
    m.set_editor_property("two_sided", True)
    if people:
        MEL.set_material_usage(m, unreal.MaterialUsage.MATUSAGE_SKELETAL_MESH)
    node = lambda cls, x, y: MEL.create_material_expression(m, cls, x, y)
    link = MEL.connect_material_expressions
    P = unreal.MaterialProperty
    colour, tint, mul = node(unreal.MaterialExpressionVertexColor, -900, 0), node(unreal.MaterialExpressionVectorParameter, -900, 200), node(unreal.MaterialExpressionMultiply, -600, 50)
    tint.set_editor_property("parameter_name", "Tint")
    tint.set_editor_property("default_value", unreal.LinearColor(1, 1, 1, 1))
    link(colour, "", mul, "A")
    link(tint, "", mul, "B")
    MEL.connect_material_property(mul, "", P.MP_BASE_COLOR)
    glow, emit = node(unreal.MaterialExpressionScalarParameter, -900, 400), node(unreal.MaterialExpressionMultiply, -300, 300)
    glow.set_editor_property("parameter_name", "Glow")
    link(mul, "", emit, "A")
    link(glow, "", emit, "B")
    MEL.connect_material_property(emit, "", P.MP_EMISSIVE_COLOR)
    uv = node(unreal.MaterialExpressionTextureCoordinate, -900, 600)

    def channel(r, y):
        mask = node(unreal.MaterialExpressionComponentMask, -600, y)
        for c in "rgba":
            mask.set_editor_property(c, c == r)
        link(uv, "", mask, "")
        return mask

    rough, scale, out = channel("g" if people else "r", 600), node(unreal.MaterialExpressionScalarParameter, -600, 720), node(unreal.MaterialExpressionMultiply, -300, 620)
    scale.set_editor_property("parameter_name", "RoughnessScale")
    scale.set_editor_property("default_value", 1.0)
    link(rough, "", out, "A")
    link(scale, "", out, "B")
    MEL.connect_material_property(out, "", P.MP_ROUGHNESS)
    if not people:
        MEL.connect_material_property(channel("g", 850), "", P.MP_METALLIC)
    MEL.recompile_material(m)
    EAL.save_loaded_asset(m)
    return m


def instance(name, parent, tint=(1, 1, 1), glow=0.0, rough=None):
    path = f"{DEST}/Materials/{name}"
    mi = EAL.load_asset(path) if EAL.does_asset_exist(path) else TOOLS.create_asset(name, DEST + "/Materials", unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
    MEL.set_material_instance_parent(mi, parent)
    MEL.set_material_instance_vector_parameter_value(mi, "Tint", unreal.LinearColor(*tint, 1))
    MEL.set_material_instance_scalar_parameter_value(mi, "Glow", glow)
    if rough is not None:
        MEL.set_material_instance_scalar_parameter_value(mi, "RoughnessScale", rough)
    EAL.save_loaded_asset(mi)
    return mi


def bring_in(files, folder, skeletal):
    tasks = []
    for f in files:
        ui = unreal.FbxImportUI()
        for k, v in dict(import_mesh=True, import_as_skeletal=skeletal, import_materials=False, import_textures=False, import_animations=False, create_physics_asset=skeletal,
                         automated_import_should_detect_type=False, mesh_type_to_import=unreal.FBXImportType.FBXIT_SKELETAL_MESH if skeletal else unreal.FBXImportType.FBXIT_STATIC_MESH).items():
            ui.set_editor_property(k, v)
        data = ui.skeletal_mesh_import_data if skeletal else ui.static_mesh_import_data
        data.set_editor_property("vertex_color_import_option", unreal.VertexColorImportOption.REPLACE)
        data.set_editor_property("normal_import_method", unreal.FBXNormalImportMethod.FBXNIM_IMPORT_NORMALS)
        if not skeletal:
            data.set_editor_property("combine_meshes", True)
        t = unreal.AssetImportTask()
        for k, v in dict(filename=f, destination_path=f"{DEST}/{folder}", replace_existing=True, automated=True, save=True, options=ui).items():
            t.set_editor_property(k, v)
        tasks.append(t)
    TOOLS.import_asset_tasks(tasks)


def dress():
    kit, ppl = master("M_SolmarKit", False), master("M_SolmarPeople", True)
    slots = {k: instance("MI_" + k, kit, *v) for k, v in LOOK.items()}
    person = instance("MI_person", ppl)
    missing = []
    for f in glob.glob(SRC + "/Kit/*.fbx"):
        mesh = EAL.load_asset(f"{DEST}/Kit/{os.path.basename(f)[:-4]}")
        if not mesh:
            missing.append(f)
            continue
        for i, sm in enumerate(mesh.get_editor_property("static_materials")):
            mesh.set_material(i, slots.get(str(sm.get_editor_property("material_slot_name")).replace("MI_", ""), slots["solid"]))
        EAL.save_loaded_asset(mesh)
    for f in glob.glob(SRC + "/People/*.fbx"):
        mesh = EAL.load_asset(f"{DEST}/People/{os.path.basename(f)[:-4]}")
        if not isinstance(mesh, unreal.SkeletalMesh):
            missing.append(f)
            continue
        mats = mesh.get_editor_property("materials")
        for sm in mats:
            sm.set_editor_property("material_interface", person)
        mesh.set_editor_property("materials", mats)
        EAL.save_loaded_asset(mesh)
    return missing


def street():
    """One block of Ocean Drive, 120 m long: road, pavement, beach, stand-in hotels, palms, lamps, cars and the leads."""
    levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    if EAL.does_asset_exist(LEVEL):
        levels.load_level(LEVEL)
        for a in actors.get_all_level_actors():
            if a.actor_has_tag("Solmar"):
                actors.destroy_actor(a)
    else:
        levels.new_level(LEVEL)
    kit = master("M_SolmarKit", False)
    cube = EAL.load_asset("/Engine/BasicShapes/Cube")

    def add(actor, label):
        actor.set_actor_label(label)
        actor.tags = ["Solmar"]
        return actor

    def put(name, x, y, yaw=0, folder="Kit"):
        a = EAL.load_asset(f"{DEST}/{folder}/{name}")
        return add(actors.spawn_actor_from_object(a, unreal.Vector(x, y, 0), unreal.Rotator(roll=0, pitch=0, yaw=yaw)), name) if a else None

    def car(name, x, y, yaw):
        body = put("SM_" + name, x, y, yaw)
        r, rear, front, half, kind = CARS[name]
        for axle in (rear, front):
            for side in (-1, 1):
                w = put("SM_wheel_" + kind, x, y, yaw)
                if not (w and body):
                    continue
                w.set_actor_scale3d(unreal.Vector(r, r, r))
                w.attach_to_actor(body, "", unreal.AttachmentRule.KEEP_WORLD, unreal.AttachmentRule.KEEP_WORLD, unreal.AttachmentRule.KEEP_WORLD, False)
                # cars face +Y in their own space; the wheel's outer face is turned outwards on both sides
                w.set_actor_relative_location(unreal.Vector(side * half * 100, axle * 100, r * 100), False, False)
                w.set_actor_relative_rotation(unreal.Rotator(roll=0, pitch=0, yaw=0 if side > 0 else 180), False, False)

    def block(label, x, y, z, sx, sy, sz, tint):
        a = add(actors.spawn_actor_from_object(cube, unreal.Vector(x, y, z)), label)
        a.set_actor_scale3d(unreal.Vector(sx, sy, sz))
        a.static_mesh_component.set_material(0, instance("MI_" + label, kit, tint, 0, 1))

    block("Road", 0, 0, -10, 120, 14, 0.2, (0.03, 0.03, 0.035))
    block("Promenade", 0, 1500, -5, 120, 16, 0.3, (0.6, 0.35, 0.35))
    block("Pavement", 0, -950, -5, 120, 5, 0.3, (0.35, 0.35, 0.35))
    block("Beach", 0, 4300, -10, 120, 40, 0.2, (0.6, 0.48, 0.3))
    for i, c in enumerate([(0.8, 0.35, 0.3), (0.75, 0.85, 0.8), (0.85, 0.6, 0.7), (0.9, 0.85, 0.7)]):
        block(f"Hotel{i}", -4500 + i * 3000, -2200, 900, 26, 20, 18, c)
    for i in range(9):
        x = -5600 + i * 1400
        put("SM_palm_" + "abc"[i % 3], x, 900, i * 70)
        put("SM_lamp", x + 700, 800, 0)
        if i % 2:
            put("SM_bench", x + 350, 1500, 180)
    for i, name in enumerate(["sport", "sedan", "muscle", "suv", "cabrio", "super"]):
        car(name, -4000 + i * 1500, 340 if i % 2 else -340, 90 if i % 2 else -90)
    for i, who in enumerate(["marisol0", "dex0", "f1", "m1", "cop_m"]):
        put("SK_" + who, -300 + i * 160, 1300, 0, "People")
    sun = add(actors.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 3000), unreal.Rotator(roll=0, pitch=-14, yaw=-120)), "Sun")
    sun.light_component.set_editor_property("atmosphere_sun_light", True)
    sun.light_component.set_mobility(unreal.ComponentMobility.MOVABLE)
    add(actors.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0)), "Sky")
    sky = add(actors.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 1000)), "SkyLight")
    sky.light_component.set_mobility(unreal.ComponentMobility.MOVABLE)
    sky.light_component.set_editor_property("real_time_capture", True)
    add(actors.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(-600, 1900, 100), unreal.Rotator(roll=0, pitch=0, yaw=-45)), "Start")
    levels.save_current_level()


def main():
    kit, people = sorted(glob.glob(SRC + "/Kit/*.fbx")), sorted(glob.glob(SRC + "/People/*.fbx"))
    if not kit or not people:
        raise RuntimeError("No models found in " + SRC)
    bring_in(kit, "Kit", False)
    bring_in(people, "People", True)
    missing = dress()
    if missing:
        unreal.log_warning(f"Solmar: {len(missing)} files did not import: {missing}")
    street()
    unreal.log(f"Solmar: {len(kit) + len(people) - len(missing)} models ready. Level: {LEVEL}")


main()
