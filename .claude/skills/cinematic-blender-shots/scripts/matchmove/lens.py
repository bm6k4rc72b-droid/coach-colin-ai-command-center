"""STEP 2b  Read the lens from right angles in ONE frame. Needed when the camera travels straight without turning: tracks then fit any lens, and solve.py says LENS NOT KNOWN.
  python3 lens.py clip.mp4 --t 5 --vertical 91.4,321.3,95.1,375.7 --vertical 1071.7,292.9,1066.1,390 --along 646.7,414.3,677.9,533.9 --along 815,422.1,914.6,536 [--width 1600] [--crop w:h:x:y]
--vertical u1,v1,u2,v2  two pixels on one VERTICAL edge (lamp post, wall corner, side of a round tank). Two or more: long ones, far left AND far right.
--along    u1,v1,u2,v2  two pixels on one level line that runs AWAY from you. Two or more, all parallel in the real world (rails, kerbs, lane lines), far apart.
--across   u1,v1,u2,v2  optional: level lines at a right angle to the --along ones.
Read the pixels with zoom.py, same --t, --width and --crop as here. Each line is then slid onto the picture to about 0.1 px; one whose background changes too much along the way stays where you clicked it.
Afterwards solve again with that lens held, and give level.py the same lines (the last two lines printed are ready to paste)."""
import argparse, numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rn
from common import frames, miss, snap
L = lambda s: [float(k) for k in s.split(',')]
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('clip'); p.add_argument('--t', type=float, required=True); p.add_argument('--vertical', type=L, action='append', default=[]); p.add_argument('--along', type=L, action='append', default=[]); p.add_argument('--across', type=L, action='append', default=[]); p.add_argument('--crop'); p.add_argument('--width', type=int, default=1600); p.add_argument('--click', type=float, default=.3, help='how far off one end of a line may still be, pixels'); A = p.parse_args()
if len(A.vertical) < 2 or len(A.along) < 2: raise SystemExit('give two or more --vertical edges and two or more --along lines')
im = frames(A.clip, 24, A.t, A.t+.2, A.crop, A.width or None)[0]; H, W = im.shape; names = ['vertical']*len(A.vertical)+['along']*len(A.along)+['across']*len(A.across); ax = [{'vertical': 2, 'along': 1, 'across': 0}[k] for k in names]; E = []
for k, l in zip(names, A.vertical+A.along+A.across):
    q, like = snap(im, l); far = max(np.hypot(*(q[:2]-l[:2])), np.hypot(*(q[2:]-l[2:]))); ok = like > .8 and far < 2.5; E.append(q if ok else np.array(l)); print(f'{k:8s}', ','.join(f'{x:.2f}' for x in E[-1]), f'slid {far:.2f} px' if ok else 'kept as clicked')
C = np.array([W/2, H/2, W/2, H/2]); E = np.array(E)-C; fun = lambda x, E: miss(E, Rn.from_rotvec(x[1:]).as_matrix()[:, ax].T, np.exp(x[0])*W)
def solve(E, starts): return min((least_squares(fun, x, args=(E,)) for x in starts), key=lambda r: r.cost)
def start(mm, deg): a = np.radians(deg); return np.r_[np.log(mm/36), Rn.from_matrix([[1, 0, 0], [0, -np.sin(a), -np.cos(a)], [0, np.cos(a), -np.sin(a)]]).as_rotvec()]
r = solve(E, [start(mm, deg) for mm in (20, 35, 70) for deg in (8, 30, 60)]); mm = np.exp(r.x[0])*36; pitch = np.degrees(np.arcsin(-Rn.from_rotvec(r.x[1:]).as_matrix()[2, 2])); e = np.abs(r.fun); rng = np.random.default_rng(0)
t = np.exp([solve(E+rng.normal(0, A.click, E.shape), [r.x]).x[0] for _ in range(100)])*36; lo, hi = np.percentile(t, [16, 84])          # click again 100 times with a shaky hand: how far does the lens move?
print('misfit of each line:', e.round(2), 'px', '(one line is not what you think, drop the worst)' if e.max() > 1.5 else ''); print(f'\nLENS {mm:.1f} mm, probably between {lo:.1f} and {hi:.1f}. The camera looks {pitch:.1f} deg down', '' if (hi-lo)/mm < .12 else '\nTOO LOOSE: use longer lines, farther apart')
print(f'solve again:  python3 solve.py tracks.npz --pitch {pitch:.0f} --lens {mm:.1f} --hold --move forward --out raw.npz\nfor level.py: ', ' '.join(f'--{k} '+','.join(f'{x:.2f}' for x in l) for k, l in zip(names, E+C) if k != 'across'))
