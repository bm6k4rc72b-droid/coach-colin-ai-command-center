# Original heads: samples people who do not exist from Google's GNM Head model and keeps how each differs from the average face.
#   python tools/heads.py tools/heads.npz [sheet.png]     (needs google/GNM installed; Apache 2.0). No photo or drawing goes in: only traits such as "lean, long jaw".
import sys, numpy as np
from gnm.shape import gnm_numpy as G, semantic_sampler as ss
g = G.GNM.from_local(version=G.GNMMajorVersion.V3, variant=G.GNMVariant.HEAD); S = ss.IdentitySampler.from_local(version=G.GNMMajorVersion.V3); L, R = g.vertex_group_indices('left_eye'), g.vertex_group_indices('right_eye'); M0 = np.asarray(g()); skin = g.vertex_group_indices('skin_exterior'); T = np.asarray(g.triangles)
def level(V):   # eyes at the same place and the same distance apart
    a, b = V[L].mean(0), V[R].mean(0); return (V - (a + b) / 2) * (EX / abs(a[0] - b[0]) * 2)
EX = abs(M0[L].mean(0)[0]); M = level(M0); P = M[skin]; near = lambda x, y, k=8: np.argsort(np.where(P[:, 2] > -.10, np.hypot(np.abs(P[:, 0]) - x, P[:, 1] - y), 9))[:k]
rng = np.random.default_rng(41); I = np.concatenate([np.asarray(S.sample_identity(ss.Gender.MALE, e, n, rng=rng)) for e, n in ((ss.Ethnicity.WHITE, 260), (ss.Ethnicity.MIDDLE_EASTERN, 60))]); D = []
for k in range(0, len(I), 40): D += [level(v) - M for v in np.asarray(g(identity=I[k:k + 40]))]
D = np.array(D); E = D[:, skin]; reg = lambda n: np.intersect1d(skin, g.vertex_group_indices(n)); mean = lambda n, a: D[:, reg(n), a].mean(1); wid = lambda n: (D[:, reg(n)] * np.sign(M[reg(n), 0])[None, :, None])[:, :, 0].mean(1)
F = dict(jaw=wid('left_parotid_region') + wid('right_parotid_region'), cheek=wid('left_cheek_region') + wid('right_cheek_region'), chin=-mean('chin_region', 1), chinz=mean('chin_region', 2), nose=mean('nose_region', 2), brow=mean('middle_brow_region', 2), bone=wid('left_zygomatic_region') + wid('right_zygomatic_region')); F = {k: (v - v.mean()) / v.std() for k, v in F.items()}; odd = np.sqrt((E ** 2).sum(2).mean(1)); odd = (odd - odd.mean()) / odd.std()
WANT = dict(spur=dict(cheek=-1, chin=1, nose=.9, bone=.4, jaw=-.2, chinz=.5), wolf=dict(jaw=1, cheek=-.7, chinz=1, brow=.9, bone=.7, chin=.4), grim=dict(jaw=1.2, chin=.6, chinz=1, cheek=.1, brow=.5)); out, used = {}, set()
for n, w in WANT.items():
    sc = sum(F[k] * v for k, v in w.items()) - .5 * np.maximum(0, odd - 1) ** 2; o = [i for i in np.argsort(-sc) if i not in used][:3]; used |= set(o); d = E[o].mean(0); d = (d + 0) * 1.15; print(n, o, {k: round(float(F[k][o].mean()), 1) for k in w}, 'moves up to %.1f mm' % (np.linalg.norm(d[P[:, 2] > -.08], axis=1).max() * 1000)); out[n] = d.astype(np.float16)
keep = (P[:, 1] > -.17) & (P[:, 1] < .19); np.savez_compressed(sys.argv[1], ex=EX, pts=P[keep].astype(np.float32), **{k: v[keep] for k, v in out.items()}); print(keep.sum(), 'points')
