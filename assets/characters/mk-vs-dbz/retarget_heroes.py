# Retarget Mesh2Motion UE-mannequin clips onto the hero Mixamo-style skeleton.
# blender -b --factory-startup --python retarget_heroes.py
import bpy, os
from mathutils import Quaternion

ROOT = os.path.dirname(os.path.abspath(__file__))
CLIPS = "/cursor/stores/bot/mesh2motion/ue_mannequin"
MAP = {
    "pelvis": "Hips",
    "spine_01": "Spine02",
    "spine_02": "Spine01",
    "spine_03": "Spine",
    "neck_01": "neck",
    "head": "Head",
    "upperarm_l": "LeftArm",
    "lowerarm_l": "LeftForeArm",
    "hand_l": "LeftHand",
    "upperarm_r": "RightArm",
    "lowerarm_r": "RightForeArm",
    "hand_r": "RightHand",
    "thigh_l": "LeftUpLeg",
    "calf_l": "LeftLeg",
    "foot_l": "LeftFoot",
    "ball_l": "LeftToeBase",
    "thigh_r": "RightUpLeg",
    "calf_r": "RightLeg",
    "foot_r": "RightFoot",
    "ball_r": "RightToeBase",
}
USE = ["Idle", "Walk", "WalkBack", "Run", "Jump", "Fall", "Land", "HitReact", "HitKnockback", "Guard", "Light1", "Heavy"]


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)


def world_rot(arm, bone):
    pb = arm.pose.bones[bone]
    return (arm.matrix_world @ pb.matrix).to_quaternion()


def rest_rot(arm, bone):
    # Bind pose, not the first animated frame. Walk and idle already differ from rest.
    return (arm.matrix_world @ arm.data.bones[bone].matrix_local).to_quaternion()


def retarget(hero_name):
    clear()
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, hero_name, f"{hero_name}.glb"))
    hero = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
    hero.name = "Hero"
    # rest rotations
    bpy.context.view_layer.update()
    hero_rest = {b.name: rest_rot(hero, b.name) for b in hero.pose.bones}
    baked = []
    for clip in USE:
        path = os.path.join(CLIPS, clip + ".fbx")
        if not os.path.isfile(path):
            print("missing", clip)
            continue
        before = set(bpy.context.scene.objects)
        bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=False)
        added = [o for o in bpy.context.scene.objects if o not in before]
        src = next(o for o in added if o.type == "ARMATURE")
        act = src.animation_data.action if src.animation_data else None
        if not act:
            print("no action", clip)
            continue
        start, end = int(act.frame_range[0]), int(act.frame_range[1])
        src_rest = {}
        for sb in MAP:
            if sb in src.pose.bones:
                src_rest[sb] = rest_rot(src, sb)
        if not hero.animation_data:
            hero.animation_data_create()
        action = bpy.data.actions.new(clip)
        hero.animation_data.action = action
        for fr in range(start, end + 1):
            bpy.context.scene.frame_set(fr)
            bpy.context.view_layer.update()
            for sb, tb in MAP.items():
                if sb not in src.pose.bones or tb not in hero.pose.bones or sb not in src_rest:
                    continue
                delta = world_rot(src, sb) @ src_rest[sb].inverted()
                desired = delta @ hero_rest[tb]
                pb = hero.pose.bones[tb]
                # world desired -> local
                parent = pb.parent
                if parent:
                    parent_world = (hero.matrix_world @ parent.matrix).to_quaternion()
                    local = parent_world.inverted() @ desired
                else:
                    local = hero.matrix_world.to_quaternion().inverted() @ desired
                # pose bone rotation is relative to rest
                rest_local = pb.bone.matrix_local.to_quaternion()
                if parent:
                    rest_local = parent.bone.matrix_local.to_quaternion().inverted() @ pb.bone.matrix_local.to_quaternion()
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = rest_local.inverted() @ local
                pb.keyframe_insert("rotation_quaternion", frame=fr - start)
        action.name = clip
        baked.append(clip)
        for o in added:
            bpy.data.objects.remove(o, do_unlink=True)
        print(hero_name, clip, "frames", end - start + 1)
    # push actions to NLA so glTF export writes every clip
    hero.animation_data.action = None
    for clip in baked:
        track = hero.animation_data.nla_tracks.new()
        track.name = clip
        track.strips.new(clip, 0, bpy.data.actions[clip])
    out = os.path.join(ROOT, hero_name, f"{hero_name}_clips.glb")
    for o in list(bpy.context.scene.objects):
        if o.type == "MESH" and "icosphere" in o.name.lower():
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action="DESELECT")
    hero.select_set(True)
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            o.select_set(True)
    bpy.context.view_layer.objects.active = hero
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_animations=True, export_skins=True, export_nla_strips=True)
    print("CLIPS", hero_name, baked, out)


if __name__ == "__main__":
    for n in ("goku", "scorpion"):
        retarget(n)
