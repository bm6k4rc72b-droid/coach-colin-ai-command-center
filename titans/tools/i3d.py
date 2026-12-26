# Turn meshes made from pictures by TripoSR (tools/triposr/run.py) into a model pack for the games: python3 -I tools/i3d.py out.bin name=mesh.npz[:gold|bronze|stone|marble|own[:turn[:cut[:back]]]] ... (cut: share of the height taken off the bottom, .03; back: share of the depth to replace by the front)
# It stands them up, faces them forward, cuts off the slab of ground the picture's shadow leaves, smooths away the voxel steps and darkens the folds. Slim the result with tools/slim.mjs.
import sys, json, gzip, struct, numpy as np
MATS = dict(gold=((.86, .60, .24), 242, 78), bronze=((.52, .36, .20), 225, 105), stone=((.56, .54, .51), 0, 232), marble=((.80, .78, .73), 0, 140), own=(None, 0, 190))
def weld(v, f, c):
    u, i, j = np.unique(np.round(v * 4096).astype(np.int64), axis=0, return_index=True, return_inverse=True); f = j.reshape(-1)[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]; return v[i], f, c[i]
def keep(v, f, c, m):
    f = f[m[f].all(1)]; k = np.unique(f); r = np.zeros(len(v), int); r[k] = np.arange(len(k)); return v[k], r[f], c[k]
def biggest(v, f, c, least=.01):   # loose crumbs go
    p = np.arange(len(v)); 
    for _ in range(400):
        q = p.copy(); m = np.minimum(np.minimum(p[f[:, 0]], p[f[:, 1]]), p[f[:, 2]]); [np.minimum.at(q, f[:, i], m) for i in range(3)]; q = q[q]
        if (q == p).all(): break
        p = q
    n = np.bincount(p, minlength=len(v)); return keep(v, f, c, n[p] > least * len(v))
def mean(v, f, x):
    s = np.zeros_like(x, float); n = np.zeros(len(v))
    for a, b in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)): np.add.at(s, f[:, a], x[f[:, b]]); np.add.at(n, f[:, a], 1)
    return s / np.maximum(n, 1).reshape(-1, *[1] * (x.ndim - 1))
def normals(v, f):
    a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v); [np.add.at(n, f[:, i], a) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def pack(out, M):
    o, H, B = 0, {}, []
    def put(b):
        nonlocal o; B.append(b + b'\0' * (-len(b) % 4)); o += len(B[-1])
    for k, (v, n, c, m, f) in M.items():
        lo, hi = v.min(0), v.max(0); H[k] = dict(o=o, n=len(v), t=len(f), lo=[float(q) for q in lo], hi=[float(q) for q in hi], wide=len(v) > 65535); put(np.round((v - lo) / (hi - lo) * 65535).astype('<u2').tobytes()); put(np.round(n * 127).astype('i1').tobytes()); put((c.clip(0, 1) * 255).astype('u1').tobytes()); put(m.astype('u1').tobytes()); put(f.astype('<u4' if H[k]['wide'] else '<u2').tobytes())
    h = json.dumps(H).encode(); h += b' ' * (-len(h) % 4); open(out, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + b''.join(B), 9))
if __name__ == '__main__':
    M = {}
    for a in sys.argv[2:]:
        k, r = a.split('='); r = r.split(':'); z = np.load(r[0]); v, f, c = z['v'].astype(float), z['f'], z['c'] / 255.; mat = r[1] if len(r) > 1 else 'own'; turn = float(r[2]) if len(r) > 2 else 0; cut = float(r[3]) if len(r) > 3 else .03
        v = np.stack([v[:, 1], v[:, 2], v[:, 0]], 1) * (1, 1, 1); v, f, c = weld(v, f, c); v, f, c = biggest(v, f, c); h = np.ptp(v[:, 1]); v, f, c = keep(v, f, c, v[:, 1] > v[:, 1].min() + h * cut)
        for i in range(5): v = v + .55 * (mean(v, f, v) - v); v = v - .57 * (mean(v, f, v) - v)
        if turn: a_ = np.radians(turn); C, S = np.cos(a_), np.sin(a_); v = np.stack([v[:, 0] * C + v[:, 2] * S, v[:, 1], v[:, 2] * C - v[:, 0] * S], 1)
        if len(r) > 4:   # one picture says nothing about the back: keep the front and turn a copy of it round, so the statue faces both ways
            z0 = np.quantile(v[:, 2], float(r[4])); v = v.copy(); v[:, 2] = np.maximum(v[:, 2], z0); f = f[(v[f][:, :, 2] > z0).any(1)]; b = v * (1, 1, -1) + (0, 0, 2 * z0); f = np.concatenate([f, f[:, ::-1] + len(v)]); v, f, c = weld(np.concatenate([v, b]), f, np.concatenate([c, c])); v, f, c = biggest(v, f, c)
            for i in range(2): v = v + .5 * (mean(v, f, v) - v)
        v -= [(v[:, 0].min() + v[:, 0].max()) / 2, v[:, 1].min(), (v[:, 2].min() + v[:, 2].max()) / 2]; v /= v[:, 1].max(); n = normals(v, f)
        if (np.einsum('ij,ij->i', n, v - v.mean(0))).mean() < 0: f = f[:, ::-1]; n = -n
        w = v.copy()   # how deep in a fold each point lies: against the average of its surroundings
        for i in range(26): w = mean(v, f, w)
        fold = np.einsum('ij,ij->i', w - v, n); fold = fold / (np.abs(fold).std() * 2.2 + 1e-9); shade = np.clip(1 - .55 * np.clip(fold, 0, 1) + .22 * np.clip(-fold, 0, 1), .3, 1.25); L = c.mean(1); L = np.clip(L / np.median(L), .45, 1.5)
        base, me, ro = MATS[mat]; C = (c if base is None else np.array(base) * (.55 + .45 * L[:, None])) * shade[:, None]; m = np.zeros((len(v), 4)); m[:, 0] = np.clip(ro + 60 * np.clip(fold, 0, 1), 0, 250); m[:, 1] = me; M[k] = (v, n, C, m, f); print(k, len(v), len(f), 'size', np.ptp(v, 0).round(2))
    pack(sys.argv[1], M)
