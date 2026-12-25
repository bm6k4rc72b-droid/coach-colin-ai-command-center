"""STEP 4  Pixels to metres. Give any ONE fact about a pixel and get its 3D position.
  python3 pick.py solve.json --t 2.0 --px 1240,180 --z 66.5        you know the height   (roof edges, kerbs: z=0)
  python3 pick.py solve.json --t 2.0 --px 1230,335 --y 8.5         you know the facade it sits on (or --x): gives its height
  python3 pick.py solve.json --px 1240,180@2.0 --px 1262,150@4.5   same corner in two moments: true 3D by triangulation, no assumption at all
Triangulation is the truth. Assumed heights cost us a 25 m error on one roof that only showed up as sliding when the camera moved."""
import argparse, numpy as np
from common import Solve
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('solve'); p.add_argument('--t', type=float); p.add_argument('--px', action='append', required=True); p.add_argument('--z', type=float); p.add_argument('--x', type=float); p.add_argument('--y', type=float); A = p.parse_args(); S = Solve(A.solve)
px = [(float(a.split('@')[0].split(',')[0]), float(a.split('@')[0].split(',')[1]), float(a.split('@')[1]) if '@' in a else A.t) for a in A.px]
if len(px) > 1 and len({k[2] for k in px}) > 1:
    C, D = zip(*[S.ray(u, v, t) for u, v, t in px]); D = [d/np.linalg.norm(d) for d in D]; M = sum(np.eye(3)-np.outer(d, d) for d in D); X = np.linalg.solve(M, sum((np.eye(3)-np.outer(d, d)) @ c for c, d in zip(C, D))); gap = max(np.linalg.norm((np.eye(3)-np.outer(d, d)) @ (X-c)) for c, d in zip(C, D))
    print('triangulated', X.round(2), f'ray gap {gap:.2f} m', '(good)' if gap < .5 else '(check that both pixels are the same corner)')
    Q = np.linalg.inv(M); V = sum((.5/S.f*(d @ (X-c)))**2*Q @ (np.eye(3)-np.outer(d, d)) @ Q for c, d in zip(C, D)); w = np.linalg.eigvalsh(V)[2]**.5; print(f'clicks half a pixel off would move it by about {w:.1f} m, mostly nearer or farther', '(too loose: use moments farther apart, or its foot on the ground with --z 0)' if w > 2 else '')
else:
    for u, v, t in px: print((u, v), '->', (S.at_height(u, v, A.z, t) if A.z is not None else S.at_x(u, v, A.x, t) if A.x is not None else S.at_y(u, v, A.y, t)).round(2))
