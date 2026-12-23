# Turns the uncompressed outputs of solkit.py and people.py into FBX files for Unreal Engine.
#   blender -b --factory-startup --python to_unreal.py -- solkit.glb people.glb out-dir
# One static mesh per kit piece (SM_*.fbx, one material slot per group: paint, glass, solid...) and one skinned mesh with
# its own 17-bone skeleton per person (SK_*.fbx). Colour is in the vertices (linear); UV0 holds roughness and metalness
# for the kit, and slot / roughness for people. V is stored flipped because Unreal's FBX importer flips it back.
import bpy, sys, json, struct, os
import numpy as np
KIT, PPL, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
PARENT = dict(spine='hips', chest='spine', neck='chest', head='neck', uaL='chest', faL='uaL', hdL='faL', uaR='chest', faR='uaR', hdR='faR',
              thL='hips', shL='thL', ftL='shL', thR='hips', shR='thR', ftR='shR')
NEXT = dict(hips='spine', spine='chest', chest='neck', neck='head', uaL='faL', faL='hdL', uaR='faR', faR='hdR', thL='shL', shL='ftL', thR='shR', shR='ftR')
SLOT = ['fixed', 'skin', 'top', 'bottoms', 'shoes', 'hair', 'top2']

def glb(path):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5123: 'u2', 5121: 'u1', 5125: 'u4'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        x = np.frombuffer(b, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
        return x / np.iinfo(x.dtype).max if a.get('normalized') else x
    for nd in j['nodes']:
        p = j['meshes'][nd['mesh']]['primitives'][0]; yield nd['name'], {k: acc(i) for k, i in p['attributes'].items()}, acc(p['indices']).reshape(-1, 3), nd.get('extras')

world = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)   # game frame (y up, z forward) to Blender's
mats = {}
def mat(n): mats[n] = mats.get(n) or bpy.data.materials.new('MI_' + n); return mats[n]

def build(name, parts):   # parts: [(attributes, triangles, material name per triangle)]
    P, N, C, U, F, MI, names, o = [], [], [], [], [], [], [], 0
    for a, f, mn in parts:
        P.append(world(a['POSITION']) * 100); N.append(world(a['NORMAL'])); c = a['COLOR_0'].astype(float); C.append(np.c_[c[:, :3], np.ones(len(c))]); u = a['TEXCOORD_0'].astype(float); U.append(np.c_[u[:, 0], 1 - u[:, 1]])
        F.append(f.astype(int) + o); o += len(P[-1])
        for x in dict.fromkeys(mn): names.append(x) if x not in names else None
        MI.append([names.index(x) for x in mn])
    P, N, C, U, F, MI = map(np.concatenate, (P, N, C, U, F, MI)); me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], F.tolist())
    assert len(me.polygons) == len(F); li = F.reshape(-1)
    me.uv_layers.new(name='UV0').data.foreach_set('uv', U[li].reshape(-1)); me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', C[li].reshape(-1))
    for x in names: me.materials.append(mat(x))
    me.polygons.foreach_set('material_index', MI); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.use_auto_smooth = True; me.normals_split_custom_set_from_vertices(N.tolist())
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def save(path, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.export_scene.fbx(filepath=path, use_selection=True, object_types={'MESH', 'ARMATURE'}, colors_type='LINEAR', mesh_smooth_type='FACE', add_leaf_bones=False, bake_anim=False, use_armature_deform_only=False)

bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.unit_settings.scale_length = .01
import addon_utils; addon_utils.enable('io_scene_fbx')
os.makedirs(OUT + '/Kit', exist_ok=True); os.makedirs(OUT + '/People', exist_ok=True)
kit = {}
for name, a, f, _ in glb(KIT): k, g = name.rsplit('-', 1); kit.setdefault(k, []).append((a, f, [g] * len(f)))
for k, parts in kit.items(): save(f'{OUT}/Kit/SM_{k}.fbx', [build('SM_' + k, parts)])
n = 0
for name, a, f, ex in glb(PPL):
    s = np.rint(a['TEXCOORD_0'][f[:, 0], 0] * 8).astype(int); ob = build('SK_' + name, [(a, f, ['p_' + SLOT[i] for i in s])])
    ar = bpy.data.armatures.new('Rig_' + name); ro = bpy.data.objects.new('Rig_' + name, ar); bpy.context.scene.collection.objects.link(ro); bpy.context.view_layer.objects.active = ro; bpy.ops.object.mode_set(mode='EDIT')
    J = {k: world(np.array([v], float))[0] * 100 for k, v in ex['P'].items()}
    for b in ex['bones']:
        e = ar.edit_bones.new(b); e.head = J[b]; e.tail = J[NEXT[b]] if b in NEXT else J[b] + ([0, -12, 0] if b[:2] == 'ft' else (J[b] - J[PARENT[b]]) * .35 if b[:2] == 'hd' else [0, 0, 14])
    for b, q in PARENT.items(): ar.edit_bones[b].parent = ar.edit_bones[q]
    bpy.ops.object.mode_set(mode='OBJECT'); ob.parent = ro; ob.modifiers.new('rig', 'ARMATURE').object = ro; G = [ob.vertex_groups.new(name=b) for b in ex['bones']]
    for vi, (jj, ww) in enumerate(zip(a['JOINTS_0'], a['WEIGHTS_0'])):
        for q, w in zip(jj, ww):
            if w > 0: G[int(q)].add([vi], float(w), 'ADD')
    save(f'{OUT}/People/SK_{name}.fbx', [ro, ob]); n += 1
print('UNREAL', len(kit), 'kit pieces', n, 'people')
