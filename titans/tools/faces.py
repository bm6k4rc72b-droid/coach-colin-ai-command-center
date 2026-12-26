# Faces: turns Google's GNM Head expressions into the small map every person in these games shares.
#   python tools/faces.py shared/31-facemap.js      (needs google/GNM installed with its "predict" extra; Apache 2.0)
# For each expression it stores, on a grid laid flat over the right half of the face, how far the skin moves and how its surface turns.
import sys, base64, numpy as np
from gnm.shape import gnm_numpy as G
g = G.GNM.from_remote(version=G.GNMMajorVersion.V4, variant=G.GNMVariant.OPENXR_HEAD); N = list(g.expression_names); V = np.asarray(g()); T = np.asarray(g.triangles)
both = lambda **k: {f'{n}_{s}': v for n, v in k.items() for s in 'lr'}
lips = lambda n, v: {f'{n}_{q}': v for q in ('lb', 'lt', 'rb', 'rt')}
SETS = [('smile', {**both(lip_corner_puller=.85, cheek_raiser=.55, dimpler=.25), }), ('anger', both(brow_lowerer=1.0, nose_wrinkler=.45, lip_tightener=.5, lip_pressor=.4)), ('fear', both(inner_brow_raiser=1.0, outer_brow_raiser=.7, brow_lowerer=.25, lip_stretcher=.55)), ('pain', both(brow_lowerer=.8, nose_wrinkler=.9, cheek_raiser=.9, upper_lip_raiser=.55, lip_stretcher=.5)),
        ('grim', {**both(lip_corner_depressor=.9, inner_brow_raiser=.35), 'chin_raiser_b': .7}), ('oo', {**both(lip_pucker=.9), **lips('lip_funneler', .35)}), ('ee', both(lip_stretcher=.7, lip_corner_puller=.3, lower_lip_depressor=.3)), ('effort', {**both(brow_lowerer=.7, lip_pressor=.8, lip_stretcher=.35, cheek_raiser=.4), 'jaw_thrust': .3})]
eye = (V[g.vertex_group_indices('left_eye')].mean(0) + V[g.vertex_group_indices('right_eye')].mean(0)) / 2; ex = abs(V[g.vertex_group_indices('left_eye')].mean(0)[0]); eye[0] = 0
W, H, X1, Y0, Y1 = 32, 64, .080, -.125, .075; sk = np.zeros(len(V), bool); sk[g.vertex_group_indices('skin_exterior')] = 1; tri = T[sk[T].all(1)]
def normals(v): n = np.zeros_like(v); f = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]]); [np.add.at(n, tri[:, i], f) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
F = V - eye; N0 = normals(V)
# which triangle faces the front at every grid point
best = np.full((H, W), -1e9); who = np.zeros((H, W), int); bc = np.zeros((H, W, 3)); gx, gy = (np.arange(W)) / (W - 1) * X1, Y0 + np.arange(H) / (H - 1) * (Y1 - Y0)
for t, (a, b, c) in enumerate(tri):
    A, B, C = F[a], F[b], F[c]; lo, hi = np.minimum(np.minimum(A, B), C), np.maximum(np.maximum(A, B), C)
    if hi[0] < 0 or lo[0] > X1 or hi[1] < Y0 or lo[1] > Y1 or hi[2] < -.09: continue
    i0, i1 = np.searchsorted(gx, lo[0]), np.searchsorted(gx, hi[0], 'right'); j0, j1 = np.searchsorted(gy, lo[1]), np.searchsorted(gy, hi[1], 'right'); d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
    if abs(d) < 1e-14: continue
    for j in range(j0, j1):
        for i in range(i0, i1):
            u = ((B[1] - C[1]) * (gx[i] - C[0]) + (C[0] - B[0]) * (gy[j] - C[1])) / d; v = ((C[1] - A[1]) * (gx[i] - C[0]) + (A[0] - C[0]) * (gy[j] - C[1])) / d; w = 1 - u - v
            if min(u, v, w) < -1e-6: continue
            z = u * A[2] + v * B[2] + w * C[2]
            if z > best[j, i]: best[j, i] = z; who[j, i] = t; bc[j, i] = u, v, w
ok = best > -1e8; X, Y = np.meshgrid(gx, gy); s = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); keep = s(.0125, .0215, np.hypot(X - ex, Y)) * s(.080, .066, X) * s(-.125, -.108, Y) * s(.075, .060, Y)   # the lids have their own code; the rim fades to still
PM, NM = .016, 1.0; tiles = []
for name, k in SETS:
    w = np.zeros(len(N), np.float32)
    for q, v in k.items(): w[N.index(q)] = v
    P = np.asarray(g(expression=w)); D = P - V; DN = normals(P) - N0; at = lambda Z: (Z[tri[who]] * bc[..., None]).sum(2) * (ok * keep)[..., None]; d, n = at(D), at(DN); d[:, 0, 0] = 0; n[:, 0, 0] = 0
    print('%-7s moves up to %.1f mm, clipped %d' % (name, np.linalg.norm(d, axis=2).max() * 1000, (np.abs(d) > PM).sum())); tiles.append(np.concatenate([d / PM, n / NM], 2))
A = np.concatenate(tiles, 1); B = np.clip(np.round(A * 127), -127, 127).astype(np.int8); assert A.shape == (H, W * len(SETS), 6)
open(sys.argv[1], 'w').write('// made by tools/faces.py from Google\'s GNM Head model (Apache 2.0): how the skin moves and turns for each expression\nconst FMAP = { w: %d, h: %d, names: %s, d: "%s" };\n' % (W * len(SETS), H, [q for q, _ in SETS], base64.b64encode(B[..., :3].tobytes() + B[..., 3:].tobytes()).decode())); print(B.shape, 'covered', ok.mean().round(3))
