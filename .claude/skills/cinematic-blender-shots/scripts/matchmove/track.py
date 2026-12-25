"""STEP 1  Track a few hundred features through a clip.
  python3 track.py clip.mp4 --fps 10 [--start 0 --end 6] [--crop w:h:x:y] [--width 1600] --out tracks.npz
Pyramidal Lucas-Kanade with forward/backward and correlation checks. Crop letterbox bars, player UI and watermarks away first."""
import argparse, numpy as np
from scipy import ndimage as ni
from common import frames
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('clip'); p.add_argument('--fps', type=float, default=10); p.add_argument('--start', type=float, default=0); p.add_argument('--end', type=float); p.add_argument('--crop'); p.add_argument('--width', type=int, default=1600); p.add_argument('--out', default='tracks.npz'); A = p.parse_args()
V = frames(A.clip, A.fps, A.start, A.end, A.crop, A.width); n, H, W = V.shape; print(f'{n} frames {W}x{H}')
cut = [i for i in range(1, n) if np.abs(V[i].astype(float)-V[i-1]).mean() > 28]
if cut: n = cut[0]; print('hard cut found, using frames 0 to', n-1)
I = [np.sqrt(v.astype(np.float32))*16 for v in V[:n]]
def pyr(a, L=5):
    o = [a]
    for _ in range(L-1): o.append(ni.gaussian_filter(o[-1], 1)[::2, ::2])
    return o
P = [pyr(ni.gaussian_filter(i, .8)) for i in I]; w = 10; gy, gx = np.mgrid[-w:w+1, -w:w+1].astype(np.float32); S = lambda a, y, x: ni.map_coordinates(a, [y, x], order=1, mode='nearest')
def lk(A_, B_, p_, g):
    d = np.zeros_like(p_)+g/2**(len(A_)-1)
    for l in range(len(A_)-1, -1, -1):
        s = 2**l; Y = p_[:, 1, None, None]/s+gy; X = p_[:, 0, None, None]/s+gx; T = S(A_[l], Y, X); Ix = (S(A_[l], Y, X+1)-S(A_[l], Y, X-1))/2; Iy = (S(A_[l], Y+1, X)-S(A_[l], Y-1, X))/2
        a = (Ix*Ix).sum((1, 2))+1; b = (Ix*Iy).sum((1, 2)); c = (Iy*Iy).sum((1, 2))+1; D = a*c-b*b
        for _ in range(12):
            e = T-S(B_[l], Y+d[:, 1, None, None], X+d[:, 0, None, None]); u = (Ix*e).sum((1, 2)); v = (Iy*e).sum((1, 2)); d = d+np.stack([(c*u-b*v)/D, (a*v-b*u)/D], 1)
        if l: d = d*2
    e = T-S(B_[0], Y+d[:, 1, None, None], X+d[:, 0, None, None]); tz = T-T.mean((1, 2), keepdims=True); ez = e-e.mean((1, 2), keepdims=True); return p_+d, 1-(ez**2).sum((1, 2))/((tz**2).sum((1, 2))+1)
def feats(a, k, old):
    a = ni.gaussian_filter(a, 1); y_, x_ = np.gradient(a); g = lambda z: ni.gaussian_filter(z, 4); a_, b, c = g(x_**2), g(x_*y_), g(y_**2); s = (a_+c)/2-np.sqrt(((a_-c)/2)**2+b*b); s[:30] = s[-30:] = 0; s[:, :30] = s[:, -30:] = 0; m = np.where(s == ni.maximum_filter(s, 31), s, 0); out = []
    for i in range(6):                                   # spread features over a grid so one busy area cannot dominate
        for j in range(10):
            q = m[i*H//6:(i+1)*H//6, j*W//10:(j+1)*W//10]
            for h in np.argsort(q.ravel())[::-1][:k]:
                yy, xx = divmod(h, q.shape[1]); z = (xx+j*W//10, yy+i*H//6)
                if q.ravel()[h] > 6 and (len(old) == 0 or np.min(np.hypot(old[:, 0]-z[0], old[:, 1]-z[1])) > 18): out.append(z)
    return np.array(out, float).reshape(-1, 2)
obs = []; live = np.zeros((0, 2)); ids = np.zeros(0, int); nid = 0; vel = np.zeros((0, 2))
for t in range(n):
    if t and len(live):
        q, c = lk(P[t-1], P[t], live, vel); r, _ = lk(P[t], P[t-1], q, live-q); ok = (c > .75) & (np.hypot(*(r-live).T) < .6) & (q[:, 0] > 12) & (q[:, 0] < W-12) & (q[:, 1] > 12) & (q[:, 1] < H-12); vel = (q-live)[ok]; live = q[ok]; ids = ids[ok]
    if t % 6 == 0: f = feats(I[t], 8, live); live = np.vstack([live, f]); vel = np.vstack([vel, np.zeros_like(f)]); ids = np.r_[ids, np.arange(nid, nid+len(f))]; nid += len(f)
    obs += [(t, i, *z) for i, z in zip(ids, live)]
obs = np.array(obs); np.savez(A.out, obs=obs, W=W, H=H, fps=A.fps, start=A.start, n=n); L = np.bincount(obs[:, 1].astype(int)); print(f'{len(L)} features, median track length {int(np.median(L))} frames, {int((L >= 10).sum())} tracks of 10+ frames -> {A.out}')
