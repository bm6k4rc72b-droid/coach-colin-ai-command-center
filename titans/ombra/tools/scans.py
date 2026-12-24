# Packs photo-scanned models for the game: blender -b --factory-startup --python ombra/tools/scans.py -- indir outdir name=folder:tris:size[:axis] ...
# indir/folder holds one .gltf or .glb. size is the longest side in metres (0 keeps the real size). Output per name: name.bin (gzip: header, position, normal, uv, index) and colour, normal and roughness/metal pictures.
import bpy, bmesh, sys, os, glob, json, gzip, struct, math, numpy as np
from mathutils import Matrix
A = sys.argv[sys.argv.index('--') + 1:]; IN, OUT = A[:2]; os.makedirs(OUT, exist_ok=True)
def img_of(mat, sock):   # follow the socket back to its picture
    n = next((x for x in mat.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None); s = n and n.inputs.get(sock); seen = 0
    while s and s.is_linked and seen < 6:
        q = s.links[0].from_node; seen += 1
        if q.type == 'TEX_IMAGE': return q.image
        s = next((i for i in q.inputs if i.is_linked), None)
def save(im, path, px, q):
    from tempfile import mkdtemp; import subprocess
    t = mkdtemp() + '/a.png'; im = im.copy(); w, h = im.size; k = min(1, px / max(w, h)); im.scale(max(1, int(w * k)), max(1, int(h * k))); im.file_format = 'PNG'; im.filepath_raw = t; im.save()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t, '-pix_fmt', 'yuv420p', '-c:v', 'libwebp', '-quality', str(q), path], check=True)
for a in A[2:]:
    name, r = a.split('='); fo, tris, size, *_ = r.split(':'); tris = int(tris); size = float(size); bpy.ops.wm.read_factory_settings(use_empty=True)
    f = sorted(glob.glob(f'{IN}/{fo}/*.gltf') + glob.glob(f'{IN}/{fo}/*.glb'))[0]; bpy.ops.import_scene.gltf(filepath=f); O = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    mats = {m for o in O for m in o.data.materials if m}
    if len(mats) > 1:   # keep the main surface; glass and flames are left to the game
        big_ = max(O, key=lambda o: len(o.data.polygons)); mats = {max((m for m in big_.data.materials if m), key=lambda m: sum(p.material_index == big_.data.materials.find(m.name) for p in big_.data.polygons))} if fo not in ('wooden_barrels_01', 'brass_candleholders') else mats
        for o in O:
            bm = bmesh.new(); bm.from_mesh(o.data); bad = [x for x in bm.faces if o.data.materials[x.material_index] not in mats]; bmesh.ops.delete(bm, geom=bad, context='FACES'); bm.to_mesh(o.data); bm.free()
        O = [o for o in O if len(o.data.polygons)]
    if len(mats) != 1: print('SKIP', name, 'materials', len(mats), [m.name for m in mats], [o.name for o in O][:12]); continue
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in O]; bpy.context.view_layer.objects.active = O[0]
    if len(O) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    n0 = len(o.data.polygons)
    if n0 > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n0; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; me.shade_smooth(); me.calc_loop_triangles(); L = len(me.loops); vi = np.zeros(L, int); me.loops.foreach_get('vertex_index', vi); co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); hasattr(me, 'calc_normals_split') and me.calc_normals_split(); nr = np.zeros(L * 3); me.loops.foreach_get('normal', nr); nr = nr.reshape(-1, 3); uv = np.zeros(L * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    P = co[vi][:, [0, 2, 1]] * [1, 1, -1]; N = nr[:, [0, 2, 1]] * [1, 1, -1]; lo, hi = P.min(0), P.max(0); s = size / (hi - lo).max() if size else 1; P = (P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * s; lo, hi = P.min(0), P.max(0)
    T = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', T); ul, uh = uv.min(0), uv.max(0); sp = np.maximum(uh - ul, 1e-6)
    K = np.concatenate([np.round((P - lo) / np.maximum(hi - lo, 1e-9) * 65535), np.round(np.clip(N, -1, 1) * 127), np.round((uv - ul) / sp * 65535)], 1).astype(int); U, inv = np.unique(K, axis=0, return_inverse=True); I = inv.reshape(-1)[T]; w = len(U) > 65535
    pad = lambda b: b + b'\0' * (-len(b) & 3); B = pad(U[:, :3].astype('<u2').tobytes()) + pad(U[:, 3:6].astype('i1').tobytes()) + pad(U[:, 6:].astype('<u2').tobytes()) + pad(I.astype('<u4' if w else '<u2').tobytes())
    H = json.dumps(dict(n=len(U), t=len(I) // 3, wide=int(w), lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi], ul=[float(x) for x in ul], uh=[float(x) for x in uh])).encode(); H += b' ' * (-len(H) & 3); open(f'{OUT}/{name}.bin', 'wb').write(gzip.compress(struct.pack('<I', len(H)) + H + B, 9, mtime=0))
    m = mats.pop(); big = 1024 if tris > 4000 else 768
    for so, k, px, q in (('Base Color', 'c', big, 80), ('Normal', 'n', big, 82), ('Roughness', 'r', 512, 72)):
        im = img_of(m, so)
        if im: save(im, f'{OUT}/{name}.{k}.webp', px, q)
    print('OK', name, n0, '->', len(I) // 3, 'tris', [round(float(x), 2) for x in hi - lo], 'KB', sum(os.path.getsize(x) for x in glob.glob(f'{OUT}/{name}.*')) // 1024)
