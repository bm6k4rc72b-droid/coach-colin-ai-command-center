"""Magnifier for picking pixels. Enlarges a box and prints the real pixel coordinates on the grid, so you can read a corner to about half a pixel.
  python3 zoom.py clip.mp4 --t 5 --box 120,410,160,260 --scale 5 --out zoom.png [--crop w:h:x:y] [--width 1600] [--gain 1.3]
--box x,y,w,h in the SAME pixels that track.py used (same --crop and --width). Works on a still too: use --t 0 --width 0 for its native pixels."""
import argparse, numpy as np
from scipy import ndimage as ni
from common import frames, save_rgb
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('clip'); p.add_argument('--t', type=float, required=True); p.add_argument('--box', type=lambda s: [int(k) for k in s.split(',')], required=True); p.add_argument('--scale', type=int, default=5); p.add_argument('--crop'); p.add_argument('--width', type=int, default=1600); p.add_argument('--gain', type=float, default=1.2); p.add_argument('--out', default='zoom.png'); A = p.parse_args()
G = dict(zip('0123456789', ('75557', '26227', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717')))          # tiny 3x5 digits
im = frames(A.clip, 24, A.t, A.t+.2, A.crop, A.width or None, gray=False)[0].astype(float); x, y, w, h = A.box; s = A.scale; c = im[y:y+h, x:x+w]; o = np.stack([ni.zoom(c[..., k], s, order=3) for k in range(3)], -1); o = (np.clip(o, 0, 255)/255)**(1/A.gain)*255; step = 20 if s < 8 else 10
def text(n, px, py, m=2):
    for i, ch in enumerate(str(n)):
        for r, row in enumerate(G[ch]):
            for b in range(3):
                if int(row) >> (2-b) & 1:
                    a = o[py+r*m:py+(r+1)*m, px+(i*4+b)*m:px+(i*4+b+1)*m]; a[:] = (255, 255, 0)
for X in range((x+step-1)//step*step, x+w, step): k = (X-x)*s; o[:, k:k+1] = o[:, k:k+1]*.5+np.array([0, 230, 230])*.5; o[0:14, k+1:k+30] *= .35; text(X, k+3, 2)
for Y in range((y+step-1)//step*step, y+h, step): k = (Y-y)*s; o[k:k+1] = o[k:k+1]*.5+np.array([0, 230, 230])*.5; o[k+1:k+15, 0:28] *= .35; text(Y, 2, k+3) if k+14 < o.shape[0] else None
save_rgb(A.out, o); print(A.out, f'{o.shape[1]}x{o.shape[0]}; image pixel = {x} + px/{s}, {y} + py/{s}')
