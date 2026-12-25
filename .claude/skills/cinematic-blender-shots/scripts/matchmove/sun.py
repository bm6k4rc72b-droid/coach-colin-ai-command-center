"""STEP 6  Read the sun out of the shadows.
  python3 sun.py solve.json --t 2.0 --shadow 974,672,992,691 --shadow 984,698,994,714 [--height 1.75]
--shadow u1,v1,u2,v2  FEET of a person (or foot of a pole), then the TIP of its shadow, both on flat ground. Use five or more, the median wins.
--pxscale 2.4  if you picked the pixels in an image that is 2.4 times larger than the solve (a 4K still shows people far better)
--height real height of the thing casting it (people 1.75 m).
Prints compass direction and elevation, plus ready-to-use Blender numbers."""
import argparse, math, numpy as np
from common import Solve
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('solve'); p.add_argument('--t', type=float, required=True); p.add_argument('--shadow', action='append', type=lambda s: [float(k) for k in s.split(',')], required=True); p.add_argument('--height', type=float, default=1.75); p.add_argument('--pxscale', type=float, default=1); A = p.parse_args(); S = Solve(A.solve); az, el = [], []
for a in A.shadow:
    a = [k/A.pxscale for k in a]
    d = (S.at_height(a[2], a[3], 0, A.t)-S.at_height(a[0], a[1], 0, A.t))[:2]; L = np.hypot(*d); az.append(math.atan2(d[1], d[0])); el.append(math.atan2(A.height, L)); print(f'shadow {L:5.2f} m  direction {math.degrees(az[-1]):7.1f} deg  -> sun elevation {math.degrees(el[-1]):4.1f} deg')
z = np.median(np.cos(az)), np.median(np.sin(az)); a = math.atan2(z[1], z[0]); e = float(np.median(el)); d = (math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), -math.sin(e)); print(f'\nSHADOWS FALL TOWARD {math.degrees(a):.1f} deg in XY, SUN ELEVATION {math.degrees(e):.1f} deg\nlight travel direction {tuple(round(k, 3) for k in d)}\nBlender: sun.rotation_euler = Vector({tuple(round(k, 4) for k in d)}).to_track_quat("-Z", "Y").to_euler()')
