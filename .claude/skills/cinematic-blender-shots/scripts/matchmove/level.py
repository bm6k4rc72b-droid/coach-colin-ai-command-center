"""STEP 3  Turn the raw solve into a real place: flat ground at z = 0, +Y along the street, 1 unit = 1 metre.
  python3 level.py raw_solve.npz --t 5 --ground 780,330,930,665 --vertical 91,435,154,669 --vertical 535,20,583,400 --vertical 1398,400,1335,600
                   --along 835,610,840,460 --known 870.2,582,870.5,608,4.9 --out solve.json
--t       clip time (seconds) of the frame you picked the pixels in
--ground  x0,y0,x1,y1  box that contains mostly ROAD or other flat ground (cars inside are fine, they get rejected)
--vertical u1,v1,u2,v2 two pixels on one VERTICAL building edge (top, then bottom). Give three or more, spread across the frame.
           This is what finds true 'up'. Road points alone are spoiled by moving cars, and a tilted plane ruins every height.
--along   u1,v1,u2,v2  two pixels on one straight ground line that runs away from you (lane line, kerb). Repeat it with parallel lines when the camera looks
          almost level: lines that meet at the horizon then fix the pitch better than upright edges alone
--known   u1,v1,u2,v2,metres  a real length LYING on the ground, both pixels on the ground: car 4.6-4.9 m, taxi 4.9 m, lane 3.0-3.4 m. Repeat it, the median wins
--tall    u1,v1,u2,v2,metres  a real height STANDING on the ground, foot first, then top: person 1.7 m, door 2.0-2.1 m, storey 3.3-4 m. Never give a height to --known"""
import argparse, json, numpy as np
from scipy.optimize import least_squares; from scipy.spatial.transform import Rotation as Rn
from common import Solve, miss
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('raw'); p.add_argument('--t', type=float, required=True); L = lambda s: [float(k) for k in s.split(',')]
p.add_argument('--ground', type=L, required=True); p.add_argument('--vertical', type=L, action='append', default=[]); p.add_argument('--along', type=L, action='append', required=True); p.add_argument('--known', type=L, action='append', default=[]); p.add_argument('--tall', type=L, action='append', default=[]); p.add_argument('--out', default='solve.json'); A = p.parse_args(); A.known or A.tall or p.error('give a ruler: --known or --tall, three or more'); z = np.load(A.raw); f, W, H = float(z['f']), int(z['W']), int(z['H'])
def cam(t): T = np.array([((t-z['t0'])/(z['t1']-z['t0']))**k for k in range(len(z['rot']))]); return Rn.from_rotvec(T @ z['rot']).as_matrix() @ z['base'], T @ z['pos']
def horizon(n):
    """turn 'up' a little until the upright edges AND the parallel level lines all aim at their vanishing points"""
    E = np.array(A.vertical+A.along)-[W/2, H/2, W/2, H/2]; ax = [2]*len(A.vertical)+[1]*len(A.along); u = R @ n; y = R[:, 1]-u*(R[:, 1] @ u); y /= np.linalg.norm(y); Q = Rn.from_matrix(np.stack([np.cross(y, u), y, u], 1)); M = lambda q: (Rn.from_rotvec(q)*Q).as_matrix()
    q = least_squares(lambda q: miss(E, M(q)[:, ax].T, f), np.zeros(3)); print('horizon from', len(A.along), 'parallel lines, misfit of each:', np.abs(q.fun[len(A.vertical):]).round(2), 'px'); return M(q.x)[:, 2] @ R
R, c = cam(A.t); P = z['P']; q = (P-c) @ R.T; u, v = q[:, 0]/q[:, 2]*f+W/2, q[:, 1]/q[:, 2]*f+H/2; x0, y0, x1, y1 = A.ground; G = P[(u > x0) & (u < x1) & (v > y0) & (v < y1) & (q[:, 2] > 0)]
if len(G) < 6: raise SystemExit(f'only {len(G)} solved points in --ground box; make it bigger')
depth = np.median(np.linalg.norm(G-c, axis=1)); tol = depth*.004
if len(A.vertical) >= 2:                                   # every vertical edge and the lens span a plane; "up" is the direction common to all of them
    K = [np.cross([(e[0]-W/2)/f, (e[1]-H/2)/f, 1], [(e[2]-W/2)/f, (e[3]-H/2)/f, 1]) for e in A.vertical]; K = np.array([k/np.linalg.norm(k) for k in K]); n = np.linalg.svd(K)[2][2] @ R; n *= np.sign(n[2])
    if len(A.along) > 1: n = horizon(n)                    # several parallel level lines: up must fit the horizon they meet on as well
    err = np.degrees(np.arcsin(np.abs(K @ (R @ n)))); print('up from', len(K), 'vertical edges, misfit of each:', err.round(2), 'deg', '(drop the worst one)' if err.max() > .8 else '')
    h = G @ n; best = max((np.abs(h-k) < tol for k in h), key=np.sum); o = G[best].mean(0)            # road level = the height most points agree on, cars and people sit above or drift
    print(f'road level agreed by {best.sum()} of {len(G)} points')
else:
    print('WARNING: no --vertical edges given, guessing "up" from road points only. Check the camera height it prints.'); rng = np.random.default_rng(0); best = None
    for _ in range(6000):
        a = G[rng.choice(len(G), 3, replace=False)]; n = np.cross(a[1]-a[0], a[2]-a[0]); l = np.linalg.norm(n)
        if l < 1e-6: continue
        n = n/l*np.sign(n[2] or 1)
        if n[2] < .93: continue
        k = np.abs((G-a[0]) @ n) < tol
        if best is None or k.sum() > best.sum(): best = k
    g = G[best]; o = g.mean(0); n = np.linalg.svd(g-o)[2][2]; n *= np.sign(n[2])
print(f'raw solve was tilted {np.degrees(np.arccos(min(1, n[2]))):.2f} deg, now corrected')
def hit(u, v): d = np.array([(u-W/2)/f, (v-H/2)/f, 1]) @ R; return c+d*(((o-c) @ n)/(d @ n))
tall = lambda k: np.linalg.lstsq(np.stack([n, -np.array([(k[2]-W/2)/f, (k[3]-H/2)/f, 1]) @ R], 1), c-hit(*k[:2]), rcond=None)[0][0]          # height of the upright line from the foot that passes the top pixel's ray
a, b = hit(*A.along[0][:2]), hit(*A.along[0][2:]); y = b-a; y /= np.linalg.norm(y); y = y if (y @ R[2]) > 0 else -y; x = np.cross(y, n); M = np.stack([x, y, n]); sc = [k[4]/np.linalg.norm(hit(*k[2:4])-hit(*k[:2])) for k in A.known]+[k[4]/tall(k) for k in A.tall]; min(sc) > 0 or p.error('--tall wants the foot first, then the top'); s = float(np.median(sc)); print('rulers agree within', f'{(max(sc)/min(sc)-1)*100:.1f} %' if len(sc) > 1 else '(only one given, use three or more)'); foot = c-n*((c-o) @ n)
# new = s * M (old - foot_of_camera_at_t)
pos = np.array(z['pos'], float).copy(); pos[0] -= foot; pos = s*pos @ M.T; json.dump(dict(width=W, height=H, focal_px=f, lens_mm=f/W*36, t0=float(z['t0']), t1=float(z['t1']), rotvec_poly=z['rot'].tolist(), pos_poly=pos.tolist(), base=(z['base'] @ M.T).tolist(), post=M.tolist(), points=(s*(P-foot) @ M.T).round(3).tolist()), open(A.out, 'w'))
# rotation polynomial acts on the old basis: R(t) = exp(rot(t)) * base, and base now maps the NEW world, so the same polynomial stays valid
S = Solve(A.out); r2, c2 = S.cam(A.t); p0, p1 = S.cam(S.t0)[1], S.cam(S.t1)[1]; np.set_printoptions(suppress=True)
print(f'camera height {c2[2]:.1f} m, pitch {np.degrees(-np.arcsin(r2[2, 2])):.1f} deg, lens {f/W*36:.1f} mm, travels {np.linalg.norm(p1-p0):.1f} m; path start {p0.round(1)} end {p1.round(1)} -> {A.out}')
print(f'for shot.json: "aspect": {W/H:.3f}, "clip_range": [{S.t0:g}, {S.t1:g}]')
