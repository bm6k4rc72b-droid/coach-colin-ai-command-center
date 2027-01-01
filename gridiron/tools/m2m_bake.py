#!/usr/bin/env blender
"""Bake Mesh2Motion human clips onto Sunday 1990's 16-bone player rig.

  blender -b --python tools/m2m_bake.py -- [cache_dir]

Mesh2Motion (CC0) is Z-up and faces -Y, in a T-pose rest. The game is Y-up,
faces +Z, and the player mesh already rests with the arms down. Each baked
quaternion is the game-bone orientation that points that bone the same way
the Mesh2Motion bone points, expressed in the game's rest frame (identity at
the player rest pose).
"""
import bpy, json, math, os, struct, gzip, sys
from mathutils import Quaternion, Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
CACHE = ARGS[0] if ARGS else "/tmp/m2m-human"
OUT = os.path.join(ROOT, "assets", "m2m.bin")
FPS = 30

CLIPS = [
    ("idle", "idle-a", True),
    ("idle2", "idle-subtle", True),
    ("crouch", "crouch-idle", True),
    ("crouchwalk", "crouch-walk", True),
    ("walk", "walk", True),
    ("jog", "jog", True),
    ("sprint", "sprint", True),
    ("back", "walk-backwards", True),
    ("strafeL", "strafe-left", True),
    ("strafeR", "strafe-right", True),
    ("throw", "overhandthrow", False),
    ("throw2", "throw-ball", False),
    ("catch", "pick-up", False),
    ("push", "push", True),
    ("hit", "hit-knockback", False),
    ("hitchest", "hit-chest", False),
    ("fall", "death-a", False),
    ("fall2", "death-b", False),
    ("getup", "laytoidle", False),
    ("cheer", "victory-fist-pump", False),
    ("cheer2", "victory", False),
    ("dodgeL", "dodge-left", False),
    ("dodgeR", "dodge-right", False),
    ("fight", "fighting-idle", True),
    ("kneel", "kneel", False),
]
# game bone -> (source bone, source child used for direction)
MAP = {
    "hips": ("pelvis", "spine_01"),
    "spine": ("spine_01", "spine_03"),
    "chest": ("spine_03", "neck_01"),
    "head": ("head", "head_leaf"),
    "uaL": ("upperarm_l", "lowerarm_l"),
    "faL": ("lowerarm_l", "hand_l"),
    "hdL": ("hand_l", "middle_01_l"),
    "thL": ("thigh_l", "calf_l"),
    "shL": ("calf_l", "foot_l"),
    "ftL": ("foot_l", "ball_l"),
    "uaR": ("upperarm_r", "lowerarm_r"),
    "faR": ("lowerarm_r", "hand_r"),
    "hdR": ("hand_r", "middle_01_r"),
    "thR": ("thigh_r", "calf_r"),
    "shR": ("calf_r", "foot_r"),
    "ftR": ("foot_r", "ball_r"),
}
GAME = ["hips", "spine", "chest", "head", "uaL", "faL", "hdL", "thL", "shL", "ftL", "uaR", "faR", "hdR", "thR", "shR", "ftR"]
PARENT = {"hips": None, "spine": "hips", "chest": "spine", "head": "chest", "uaL": "chest", "faL": "uaL", "hdL": "faL", "thL": "hips", "shL": "thL", "ftL": "shL", "uaR": "chest", "faR": "uaR", "hdR": "faR", "thR": "hips", "shR": "thR", "ftR": "shR"}

# player rest bone ends, from assets/player.bin skill build (Y-up, faces +Z)
REST = {
    "hips": ((0.0, 1.032, 0.0068), (0.0, 1.1924, -0.0168)),
    "spine": ((0.0, 1.1924, -0.0168), (0.0, 1.4084, -0.0498)),
    "chest": ((0.0, 1.4084, -0.0498), (0.0, 1.6286, 0.0142)),
    "head": ((0.0, 1.6286, 0.0142), (0.0, 1.8877, 0.0142)),
    "uaL": ((0.2063, 1.5197, 0.0204), (0.3918, 1.3102, 0.022)),
    "faL": ((0.3918, 1.3102, 0.022), (0.5359, 1.1717, 0.2288)),
    "hdL": ((0.5359, 1.1717, 0.2288), (0.621, 1.0899, 0.3511)),
    "thL": ((0.1168, 1.0223, -0.0041), (0.1586, 0.5544, 0.0313)),
    "shL": ((0.1586, 0.5544, 0.0313), (0.2117, 0.0783, 0.0126)),
    "ftL": ((0.2117, 0.0783, 0.0126), (0.2085, 0.0312, 0.1709)),
    "uaR": ((-0.2063, 1.5197, 0.0204), (-0.3918, 1.3102, 0.022)),
    "faR": ((-0.3918, 1.3102, 0.022), (-0.5359, 1.1717, 0.2288)),
    "hdR": ((-0.5359, 1.1717, 0.2288), (-0.621, 1.0899, 0.3511)),
    "thR": ((-0.1168, 1.0223, -0.0041), (-0.1586, 0.5544, 0.0313)),
    "shR": ((-0.1586, 0.5544, 0.0313), (-0.2117, 0.0783, 0.0126)),
    "ftR": ((-0.2117, 0.0783, 0.0126), (-0.2085, 0.0312, 0.1709)),
}


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24


def import_glb(path):
    before = set(bpy.data.objects)
    acts_before = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    arm = [o for o in bpy.data.objects if o not in before and o.type == "ARMATURE"][0]
    acts = [a for a in bpy.data.actions if a not in acts_before]
    return arm, acts


def assign(arm, action):
    arm.animation_data_create()
    arm.animation_data.action = action
    if hasattr(arm.animation_data, "action_slot"):
        slots = getattr(action, "slots", None)
        if slots:
            arm.animation_data.action_slot = slots[0]


def to_game(v):
    # Blender import: Z-up, character faces -Y. Game: Y-up, faces +Z.
    return Vector((v.x, v.z, -v.y))


def bone_head(arm, name, posed):
    if posed:
        return to_game(arm.matrix_world @ arm.pose.bones[name].head)
    return to_game(arm.matrix_world @ arm.data.bones[name].head_local)


def direction(arm, a, b, posed):
    d = bone_head(arm, b, posed) - bone_head(arm, a, posed)
    if d.length < 1e-6:
        return Vector((0, 1, 0))
    return d.normalized()


def pole_for(name):
    if name.startswith("ft"):
        return Vector((0, 1, 0))
    if name.startswith("hd") or name.startswith("th") or name.startswith("sh"):
        return Vector((0, 0, 1))
    if name.startswith("ua") or name.startswith("fa"):
        return Vector((0, 0, -1))
    return Vector((0, 0, 1))


def basis(direction, pole):
    by = -direction.normalized()
    bz = pole - by * pole.dot(by)
    if bz.length < 1e-5:
        bz = Vector((0.01, 0.02, 1))
        bz = bz - by * bz.dot(by)
    bz.normalize()
    bx = by.cross(bz)
    m = Matrix((bx, by, bz)).transposed()
    return m.to_quaternion()


# rest orientation of each game bone, matching body.js
REST_Q = {}
REST_DIR = {}
for name, (a, b) in REST.items():
    d = (Vector(b) - Vector(a)).normalized()
    REST_DIR[name] = d
    REST_Q[name] = Quaternion() if name in ("hips", "spine", "chest", "head") else basis(d, pole_for(name))


def aim(name, desired):
    if name in ("hips", "spine", "chest", "head"):
        # swing the rest up-axis onto the posed direction
        return REST_DIR[name].rotation_difference(desired)
    q = basis(desired, pole_for(name))
    return q @ REST_Q[name].inverted()


def sample(stem):
    clear()
    arm, acts = import_glb(os.path.join(CACHE, stem + ".glb"))
    if acts:
        assign(arm, acts[0])
        f0, f1 = acts[0].frame_range
    else:
        f0, f1 = 1, 1
    dur = max(0, (f1 - f0) / 24.0)
    n = max(2, int(round(dur * FPS)) + 1)
    frames, lift = [], []
    rest_hip = bone_head(arm, "pelvis", False).y
    for i in range(n):
        src_f = f0 + (f1 - f0) * (i / (n - 1) if n > 1 else 0)
        bpy.context.scene.frame_set(int(math.floor(src_f)), subframe=src_f - math.floor(src_f))
        bpy.context.view_layer.update()
        pose = []
        for g in GAME:
            src, child = MAP[g]
            pose.append(aim(g, direction(arm, src, child, True)))
        frames.append(pose)
        lift.append(bone_head(arm, "pelvis", True).y - rest_hip)
    return frames, lift, dur


def main():
    header = {"fps": FPS, "bones": GAME, "clips": {}}
    packed, cursor = [], 0
    for name, stem, loop in CLIPS:
        frames, lift, dur = sample(stem)
        header["clips"][name] = {"s": cursor, "l": len(frames), "loop": loop, "src": stem, "dur": dur}
        packed.append((frames, lift))
        cursor += len(frames)
        q = frames[len(frames) // 2][GAME.index("uaL")]
        print(f"{name:10} {stem:22} {len(frames):3} frames  {dur:.2f}s  uaL {tuple(round(x, 2) for x in (q.x, q.y, q.z, q.w))}")
    raw = bytearray()
    for frames, lift in packed:
        for i, pose in enumerate(frames):
            for q in pose:
                for c in (q.x, q.y, q.z, q.w):
                    raw += struct.pack("<h", max(-32767, min(32767, int(round(c * 32767)))))
            raw += struct.pack("<h", max(-32767, min(32767, int(round(lift[i] * 1000)))))
    hj = json.dumps(header, separators=(",", ":")).encode()
    hj += b" " * ((2 - (4 + len(hj)) % 2) % 2)
    blob = struct.pack("<I", len(hj)) + hj + raw
    open(OUT, "wb").write(gzip.compress(blob, 9))
    print("wrote", OUT, os.path.getsize(OUT))


if __name__ == "__main__":
    main()
