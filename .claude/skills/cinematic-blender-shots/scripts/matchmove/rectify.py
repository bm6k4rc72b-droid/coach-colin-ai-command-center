"""STEP 5  Unroll the footage into true-scale top-down plans. Trace footprints straight off the picture.
  python3 rectify.py clip.mp4 solve.json --t 2.0 --z 0 --area=-60,45,-85,130 --ppm 8 --out plan_ground.png [--crop w:h:x:y] [--gain 1.6]
--area x0,x1,y0,y1 in metres (use = because of the minus sign), --ppm pixels per metre. Thin lines every 10 m, red every 50 m.
Only things AT height z are in their true place. Everything taller leans away from you. Make one plan per roof level."""
import argparse, numpy as np
from scipy import ndimage as ni
from common import Solve, frames, save_rgb
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('clip'); p.add_argument('solve'); p.add_argument('--t', type=float, required=True); p.add_argument('--z', type=float, default=0); p.add_argument('--area', type=lambda s: [float(k) for k in s.split(',')], required=True); p.add_argument('--ppm', type=float, default=8); p.add_argument('--crop'); p.add_argument('--gain', type=float, default=1.5); p.add_argument('--out', default='plan.png'); A = p.parse_args()
S = Solve(A.solve); im = frames(A.clip, 24, A.t, A.t+.2, A.crop, S.W, gray=False)[0].astype(float); x0, x1, y0, y1 = A.area; s = A.ppm; X, Y = np.meshgrid(np.arange(x0, x1, 1/s), np.arange(y1, y0, -1/s)); uv, d = S.project(np.stack([X, Y, np.full_like(X, A.z)], -1), A.t)
o = np.stack([ni.map_coordinates(im[..., k], [uv[..., 1], uv[..., 0]], order=1, cval=0) for k in range(3)], -1); o[d < 1] = 0; o = (o/255)**(1/A.gain)*255
for st, col, w in ((10, (0, 230, 230), .5), (50, (255, 40, 40), 1.)):
    m = (np.abs(X/st-np.round(X/st))*st*s < w) | (np.abs(Y/st-np.round(Y/st))*st*s < w); o[m] = o[m]*.45+np.array(col)*.55
save_rgb(A.out, o); print(A.out, f'{o.shape[1]}x{o.shape[0]}  x = {x0} + px/{s:g}   y = {y1} - py/{s:g}')
