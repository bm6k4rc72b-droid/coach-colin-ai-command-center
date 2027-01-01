# Retarget Quaternius CC0 sword clips onto the Rimebrand 20-bone rig and write form clips.
# blender --background --python rimebrand-clonewars/tools/retarget_forms.py
import json, math, os
import bpy
from mathutils import Euler, Quaternion, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RIG = json.load(open('/tmp/cw-preview/rig.json'))
SRC = os.path.join(ROOT, 'assets', 'ual.glb')
OUT = os.path.join(ROOT, 'assets', 'forms.json')

MAP = {
    'hips': 'pelvis', 'spine': 'spine_01', 'chest': 'spine_03', 'neck': 'neck_01', 'head': 'Head',
    'uaL': 'upperarm_l', 'faL': 'lowerarm_l', 'hdL': 'hand_l',
    'uaR': 'upperarm_r', 'faR': 'lowerarm_r', 'hdR': 'hand_r',
    'thL': 'thigh_l', 'shL': 'calf_l', 'ftL': 'foot_l',
    'thR': 'thigh_r', 'shR': 'calf_r', 'ftR': 'foot_r',
}

def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()

def bone(arm, name):
    pb = arm.pose.bones.get(name)
    if pb: return pb
    # Blender glTF importer sometimes keeps names, sometimes prefixes
    for b in arm.pose.bones:
        if b.name.endswith(name) or b.name.split(':')[-1] == name:
            return b
    return None

def local_euler(pb):
    q = pb.rotation_quaternion.copy() if pb.rotation_mode == 'QUATERNION' else pb.matrix_basis.to_quaternion()
    e = q.to_euler('YXZ')
    return [round(e.x, 4), round(e.y, 4), round(e.z, 4)]

def sample(arm, action, frames):
    arm.animation_data_create()
    arm.animation_data.action = action
    rest = {}
    bpy.context.scene.frame_set(int(action.frame_range[0]))
    bpy.context.view_layer.update()
    for dst, src in MAP.items():
        pb = bone(arm, src)
        rest[dst] = pb.matrix_basis.to_quaternion().copy() if pb else Quaternion()
    keys = []
    start, end = action.frame_range
    for u in frames:
        f = start + (end - start) * u
        bpy.context.scene.frame_set(int(f), subframe=f - int(f))
        bpy.context.view_layer.update()
        pose = {}
        for dst, src in MAP.items():
            pb = bone(arm, src)
            if not pb: continue
            q = pb.matrix_basis.to_quaternion()
            dq = rest[dst].inverted() @ q
            e = dq.to_euler('YXZ')
            pose[dst] = [round(e.x, 4), round(e.y, 4), round(e.z, 4)]
        keys.append([round(u, 3), pose])
    return keys

def form_bias(keys, kind):
    out = []
    for u, pose in keys:
        p = {k: v[:] for k, v in pose.items()}
        if kind == 'djem':
            p.setdefault('chest', [0, 0, 0]); p['chest'][0] += .16
            p.setdefault('spine', [0, 0, 0]); p['spine'][0] += .08
            p.setdefault('uaR', [0, 0, 0]); p['uaR'][0] -= .12
        else:
            p.setdefault('hips', [0, 0, 0]); p['hips'][1] -= .18
            p.setdefault('uaR', [0, 0, 0]); p['uaR'][0] -= .35; p['uaR'][1] += .2
            p.setdefault('faR', [0, 0, 0]); p['faR'][0] -= .45
            p.setdefault('uaL', [0, 0, 0]); p['uaL'][0] -= .25
            p.setdefault('faL', [0, 0, 0]); p['faL'][0] -= .35
        out.append([u, p])
    return out

def main():
    clear()
    bpy.ops.import_scene.gltf(filepath=SRC)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    actions = {a.name: a for a in bpy.data.actions}
    print('actions', sorted(actions))
    attack = actions.get('Sword_Attack') or next(a for a in actions.values() if 'Sword' in a.name and 'Idle' not in a.name)
    idle = actions.get('Sword_Idle') or actions.get('Idle_Loop')
    frames = [0, .22, .4, .58, .78, 1]
    base = sample(arm, attack, frames)
    idle_keys = sample(arm, idle, [0, .5, 1]) if idle else []
    data = {
        'source': 'Quaternius Universal Animation Library, Sword_Attack and Sword_Idle, CC0',
        'djem': form_bias(base, 'djem'),
        'soresu': form_bias(base, 'soresu'),
        'djemIdle': form_bias(idle_keys, 'djem') if idle_keys else [],
        'soresuIdle': form_bias(idle_keys, 'soresu') if idle_keys else [],
    }
    json.dump(data, open(OUT, 'w'))
    print('wrote', OUT, 'attack', attack.name, 'frames', list(attack.frame_range))

if __name__ == '__main__':
    main()
