"""STEP 2  Solve the camera from tracks: lens, path and a 3D point cloud, up to scale.
  python3 solve.py tracks.npz --pitch 43 [--lens 32] --move forward --out raw_solve.npz
--pitch  rough degrees the camera looks BELOW the horizon (0 level, 90 straight down). Within about 10 is enough.
--lens   rough 35 mm equivalent focal length; several are tried if you leave it out.
--hold   keep the lens exactly at --lens. For a camera that travels straight without turning: read the lens with lens.py first, then solve again with --lens L --hold.
--move   forward | back | left | right | up | down, whichever dominates. Needed because a camera that only rotates carries no depth.
The path is modelled as a cubic in time: real crane, drone and dolly moves are smooth, and this rejects cars, people and steam."""
import argparse, numpy as np
from scipy.optimize import least_squares
from scipy.sparse import lil_matrix
from scipy.spatial.transform import Rotation as Rn
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('tracks'); p.add_argument('--pitch', type=float, required=True); p.add_argument('--lens', type=float); p.add_argument('--hold', action='store_true'); p.add_argument('--move', default='forward'); p.add_argument('--step', type=int, default=3); p.add_argument('--degree', type=int, default=3); p.add_argument('--out', default='raw_solve.npz'); A = p.parse_args()
if A.hold and not A.lens: raise SystemExit('--hold needs --lens')
z = np.load(A.tracks); o, W, H, n = z['obs'], int(z['W']), int(z['H']), int(z['n']); ks = np.arange(0, n, A.step); o = o[np.isin(o[:, 0], ks)]; nc = len(ks); T = ks/ks[-1]; D = A.degree+1; B = np.stack([T**k for k in range(D)], 1); ctr = np.array([W/2, H/2])
a = np.radians(A.pitch); R0 = np.array([[1, 0, 0], [0, -np.sin(a), -np.cos(a)], [0, np.cos(a), -np.sin(a)]])          # world->camera rows: right, down, forward (looks along +Y, pitched down)
mv = {'forward': (0, 1, 0), 'back': (0, -1, 0), 'left': (-1, 0, 0), 'right': (1, 0, 0), 'up': (0, 0, 1), 'down': (0, 0, -1)}[A.move]; ax = int(np.argmax(np.abs(mv))); SPAN = 30.*mv[ax]; HT = 150.
ids, c = np.unique(o[:, 1], return_counts=True); good0 = ids[c >= 4]
def run(good, x, rounds, nfev=25):
    q = o[np.isin(o[:, 1], good)]; ci = np.searchsorted(ks, q[:, 0].astype(int)); pi = np.searchsorted(good, q[:, 1]); uv = q[:, 2:]; N = len(good); m = 2*len(q); S = lil_matrix((m+7, 1+6*D+3*N), dtype=np.uint8); i = np.arange(len(q)); S[:, :1+6*D] = 1
    for k in (0, 1):
        for j in range(3): S[2*i+k, 1+6*D+3*pi+j] = 1
    part = lambda x: (A.lens/36*W/1000 if A.hold else x[0], B @ x[1:1+6*D].reshape(D, 6), x[1+6*D:].reshape(-1, 3))
    def proj(x):
        f, C, P = part(x); R = Rn.from_rotvec(C[:, :3]).as_matrix() @ R0; v = np.einsum('nij,nj->ni', R[ci], P[pi]-C[ci, 3:]); return v[:, :2]/np.maximum(v[:, 2:], 1)*f*1000+ctr
    for _ in range(rounds):
        e = np.hypot(*(proj(x)-uv).T); s = max(np.median(e), .3); w = np.repeat(1/np.sqrt(1+(e/s)**2), 2)
        def res(x): f, C, P = part(x); return np.r_[(proj(x)-uv).ravel()*w, (C[0]-[0, 0, 0, 0, 0, HT])*np.array([1e4, 1e4, 1e4, 1e2, 1e2, 1e2]), (C[-1, 3+ax]-(HT if ax == 2 else 0)-SPAN)*1e2]
        x = least_squares(res, x, jac_sparsity=S, x_scale='jac', max_nfev=nfev, tr_solver='lsmr').x
    e = np.hypot(*(proj(x)-uv).T); return x, np.array([np.median(e[pi == j]) for j in range(N)]), part(x), float(np.median(e)), (q, ci, pi)
def init(good, lens, far=.8):
    f = lens/36*W; q = o[np.isin(o[:, 1], good)]; pi = np.searchsorted(good, q[:, 1]); first = np.array([np.where(pi == j)[0][0] for j in range(len(good))]); d = np.c_[(q[first, 2:]-ctr)/f, np.ones(len(good))] @ R0
    dist = HT*far/np.maximum(-d[:, 2]/np.linalg.norm(d, axis=1), .25); P = np.array([0, 0, HT])+d/np.linalg.norm(d, axis=1, keepdims=True)*dist[:, None]; C = np.zeros((D, 6)); C[0, 5] = HT; C[1, 3+ax] = SPAN; return np.r_[f/1000, C.ravel(), P.ravel()]
best = None; rng = np.random.default_rng(0); sub = np.sort(rng.choice(good0, min(len(good0), 220), replace=False))
for lens, far in ([(A.lens, k) for k in (.8, .4, 1.6)] if A.hold else [(A.lens, .8)] if A.lens else [(k, .8) for k in (20, 28, 40, 60, 85)]):          # several starts, because one can end in a false answer
    try: r = run(sub, init(sub, lens, far), 4)
    except Exception as ex: print('lens', lens, 'failed', ex); continue
    print(f'start lens {lens:g} mm -> solved {r[2][0]*1000/W*36:.1f} mm, median error {r[3]:.2f} px')
    if r[2][0] > 0 and (best is None or r[3] < best[1]): best = (r[0][:1+6*D], r[3])
x = init(good0, best[0][0]*1000/W*36); x[:1+6*D] = best[0]; good = good0; x, pe, (f, C, P), med, _ = run(good, x, 4)
for thr in (8, 4, 2.5, 1.5, 1.0, .8):
    k = pe < max(thr, np.percentile(pe, 35)); good = good[k]; x = np.r_[x[:1+6*D], P[k].ravel()]; x, pe, (f, C, P), med, (q, ci, pi) = run(good, x, 3)
    print(f'{len(good):4d} points kept, median error {med:.3f} px, lens {f*1000/W*36:.2f} mm')
first = np.array([np.where(pi == j)[0][0] for j in range(len(good))]); poly = x[1:1+6*D].reshape(D, 6)
np.savez(A.out, f=f*1000, rot=poly[:, :3], pos=poly[:, 3:], base=R0, P=P, uv=q[first, 2:], frame=ks[ci[first]], W=W, H=H, t0=float(z['start']), t1=float(z['start'])+ks[-1]/float(z['fps']))
turn = np.degrees(np.linalg.norm(C[:, :3]-C[0, :3], axis=1).max())
if turn < 4 and not A.hold: print(f'LENS NOT KNOWN: the camera turns only {turn:.1f} deg, and tracks from a straight move fit almost any lens. A small error proves nothing here. Read the lens with lens.py, then solve again with --lens L --hold')
print('GOOD SOLVE' if med < .8 else 'WEAK SOLVE: track a longer piece, try another --pitch, or check that the camera really translates', f'({med:.2f} px) -> {A.out}')
