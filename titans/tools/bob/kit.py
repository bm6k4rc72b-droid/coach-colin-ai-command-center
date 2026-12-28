# Turn Bob scripts (github.com/Bndrwe/bob, MIT) into a model pack for the games: python kit.py out.bin kit.pipe [longest edge in metres, .5]
# Models over fourteen metres are split more coarsely, in step with their size.
# A part called booth__seat belongs to the model "booth". Bob builds it as clean closed solids; this splits long faces, works out how much sky each point sees, rubs the corners bright and writes the pack.
# Needs bpy (for its ray caster) and numpy. The material's name picks the shader: cloth_ and leather_ weave, gold_ carved gold, stone_ veined marble, glow_ light, leaf_ sways.
import sys, os, json, struct, subprocess, tempfile, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import bpy; from mathutils import Vector; from mathutils.bvhtree import BVHTree; from i3d import pack
OUT, PIPE = sys.argv[1:3]; LONG = float(sys.argv[3]) if len(sys.argv) > 3 else .5; BOB = os.environ.get('BOB', os.path.expanduser('~/.local/bin/bob'))
glb = tempfile.mktemp('.glb'); r = subprocess.run([BOB, 'eval', '-q', '--scene', '--out', glb, PIPE], capture_output=True, text=True); print((r.stdout + r.stderr).strip()[:3000])
if r.returncode: sys.exit(1)
b = open(glb, 'rb').read(); os.unlink(glb); n = struct.unpack('<I', b[12:16])[0]; G = json.loads(b[20:20 + n]); B = b[28 + n:]
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; T = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; w = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a['type']]; return np.frombuffer(B, T, a['count'] * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w)
def split(v, n, f, LONG):   # halve every edge longer than LONG until none is
    for _ in range(9):
        E = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); U, J = np.unique(E, axis=0, return_inverse=True); J = J.reshape(3, -1).T; long = np.linalg.norm(v[U[:, 0]] - v[U[:, 1]], axis=1) > LONG
        if not long.any(): break
        mid = np.full(len(U), -1); mid[long] = len(v) + np.arange(long.sum()); a, c = U[long].T; v = np.concatenate([v, (v[a] + v[c]) / 2]); m = n[a] + n[c]; n = np.concatenate([n, m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)]); out = []
        for (a, b, c), (p, q, r) in zip(f, mid[J]):
            k = (p >= 0) + 2 * (q >= 0) + 4 * (r >= 0)
            if k == 0: out.append((a, b, c))
            elif k == 7: out += [(a, p, r), (p, b, q), (r, q, c), (p, q, r)]
            else:
                while not (k in (1, 3)): a, b, c, p, q, r = b, c, a, q, r, p; k = (p >= 0) + 2 * (q >= 0) + 4 * (r >= 0)
                out += [(a, p, c), (p, b, c)] if k == 1 else [(p, b, q), (a, p, q), (a, q, c)]
        f = np.array(out)
    return v, n, f
def turn(node):
    if 'matrix' in node: return np.array(node['matrix']).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = node.get('rotation', (0, 0, 0, 1)); M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(node.get('scale', (1, 1, 1))); M[:3, 3] = node.get('translation', (0, 0, 0)); return M
SET = {}
def walk(i, M):
    e = G['nodes'][i]; M = M @ turn(e)
    if 'mesh' in e and '__' in e['name']:
        for p in G['meshes'][e['mesh']]['primitives']:
            m = G['materials'][p['material']]; q = m.get('pbrMetallicRoughness', {}); v = acc(p['attributes']['POSITION']) @ M[:3, :3].T + M[:3, 3]; w = acc(p['attributes']['NORMAL']) @ np.linalg.inv(M[:3, :3]); w = w / np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-9); SET.setdefault(e['name'].split('__')[0], []).append((v, w, acc(p['indices']).reshape(-1, 3).astype(int), m, q))
    for c in e.get('children', []): walk(c, M)
for i in G['scenes'][G.get('scene', 0)]['nodes']: walk(i, np.eye(4))
R = np.random.default_rng(4); D = R.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); PACK = {}; total = 0
for k, L in SET.items():
    big = np.ptp(np.concatenate([x[0] for x in L]), 0).max(); P = [split(*x[:3], LONG * max(1, big / 14)) for x in L]; V = np.concatenate([p[0] for p in P]); o = np.cumsum([0] + [len(p[0]) for p in P]); F = np.concatenate([p[2] + s for p, s in zip(P, o)]); N = np.concatenate([p[1] for p in P]); T = BVHTree.FromPolygons(V.tolist(), F.tolist()); size = np.ptp(V, 0).max(); far = min(1.6, max(.12, size * .45)); low = V[:, 1].min(); see = {}; S = np.zeros(len(V))
    for i, (p, w) in enumerate(zip(V, N)):
        q = tuple(np.round(np.concatenate([p, w * .5]), 3))
        if q not in see:
            s = t = 0.; p0 = Vector(p + w * max(.002, size * .002))
            for d in D:
                c = d @ w; d = d if c > 0 else -d; c = abs(c); h = T.ray_cast(p0, Vector(d), far); g = (p[1] - low + .02) / -d[1] if d[1] < -.05 else 9e9; r = min(h[3] if h[0] is not None else 9e9, g); s += c * min(1, r / far) ** .6; t += c
            see[q] = s / t
        S[i] = see[q]
    # corners: a point where the faces around it turn away from each other is rubbed
    A = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ar = np.linalg.norm(A, axis=1) / 2; key = np.unique(np.round(V * 2000).astype(int), axis=0, return_inverse=True)[1].reshape(-1); nb = np.zeros((key.max() + 1, 3)); cn = np.zeros(key.max() + 1); [(np.add.at(nb, key[F[:, i]], A), np.add.at(cn, key[F[:, i]], ar * 2)) for i in range(3)]; sharp = 1 - np.linalg.norm(nb, axis=1) / np.maximum(cn, 1e-12); mean = np.zeros_like(nb); num = np.zeros(len(nb))
    for a, c in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)): np.add.at(mean, key[F[:, a]], V[F[:, c]]); np.add.at(num, key[F[:, a]], 1)
    base = np.zeros_like(nb); base[key] = V; out = np.einsum('ij,ij->i', base - mean / np.maximum(num, 1)[:, None], nb); rub = (np.clip(sharp * 3, 0, 1) * (out > 0))[key]
    C = np.zeros((len(V), 3)); M = np.zeros((len(V), 4))
    for (v, w, f, m, q), a, z in zip(L, o, o[1:]):
        nm = m['name'].lower(); c = np.array(q.get('baseColorFactor', (.8, .8, .8, 1))[:3]) ** .4545 * 1.04; me = q.get('metallicFactor', 0); ro = q.get('roughnessFactor', .6); em = np.array(m.get('emissiveFactor', (0, 0, 0))); st = m.get('extensions', {}).get('KHR_materials_emissive_strength', {}).get('emissiveStrength', 1); s, u = S[a:z], rub[a:z]; glow = em.max() > .01
        col = np.tile(em / max(em.max(), 1e-6) if glow else c, (z - a, 1)); 
        if not glow: col = col * (.30 + .78 * s[:, None]); col = col + (np.clip(col * 1.5 + .05, 0, .85) - col) * (u * (.62 if me > .5 else .40))[:, None]
        code = 38 if nm.startswith(('cloth', 'fabric', 'leather')) else 204 if nm.startswith('gold') else 76 if nm.startswith('stone') else 240 if me > .5 else 0; M[a:z] = np.stack([np.clip((ro + (1 - s) * .15) * 255, 20, 250), np.full(z - a, code), np.full(z - a, min(255, st * 28) if glow else 0), np.full(z - a, 60 if nm.startswith('leaf') else 0)], 1); C[a:z] = col
    PACK[k] = (V, N, C, M, F); total += len(F); print(k, len(V), len(F), 'size', np.ptp(V, 0).round(2))
pack(OUT, PACK); print(total, 'triangles', os.path.getsize(OUT) >> 10, 'KB')
