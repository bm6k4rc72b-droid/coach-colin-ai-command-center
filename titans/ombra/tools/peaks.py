# Bakes the flight course of Skyburner: python peaks.py <scratch folder>. Writes assets/map/peaks.bin: a JSON head, then heights, sunlight, sky and running water, packed with gzip.
import sys, os, json, gzip, struct, subprocess, numpy as np
T = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__)); W, D, C = 640, 1536, 14
P = np.array([(0, -600, 530, 330), (0, 0, 520, 320), (60, 1400, 500, 290), (-620, 2900, 465, 230), (-950, 4200, 430, 170), (-150, 5500, 390, 200), (950, 6700, 350, 165), (1050, 7900, 315, 135), (150, 9100, 280, 165), (-950, 10200, 240, 135), (-1150, 11300, 205, 125), (-250, 12400, 170, 130), (150, 13300, 150, 105), (160, 14200, 120, 190), (40, 15400, 62, 760), (0, 17000, 24, 1700), (0, 18600, 10, 2500), (0, 20200, 0, 3200), (0, 21600, -30, 3600)], float)
def cr(P, n):
    o = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n): t = k / n; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o + [P[-2]])
S = cr(P, 26); S.astype('<f4').tofile(T + '/course.f32'); subprocess.run(['gcc', '-O3', '-march=native', '-fopenmp', '-ffast-math', '-o', T + '/peaks', here + '/peaks.c', '-lm'], check=True); subprocess.run([T + '/peaks', T + '/course.f32', str(len(S)), T + '/peaks.raw'], check=True)
h, sh, ao, fl = np.fromfile(T + '/peaks.raw', '<f4').reshape(4, D, W); q = np.round((h + 200) * 8).clip(0, 65535).astype(np.int32); lo = q.copy(); lo[:, 1:] -= q[:, :-1]; lo[1:, 0] -= q[:-1, 0]; d = (lo & 65535).astype('<u2').tobytes(); d = np.frombuffer(d, 'u1').reshape(-1, 2).T.tobytes()
f = np.log1p(fl); f = f / np.percentile(f, 99.6); by = lambda a, s=1: (np.round(a.clip(0, 1) * 255 / s) * s).astype('u1').tobytes()
H = json.dumps(dict(w=W, d=D, c=C, C=[[round(float(v), 1) for v in r] for r in S[::1]])).encode(); H += b' ' * (-(len(H)) % 4); o = here + '/../assets/map/peaks.bin'; b = gzip.compress(struct.pack('<I', len(H)) + H + d + by(sh, 8) + by(ao, 4) + by(f, 4), 9); open(o, 'wb').write(b); print(len(b) / 1e6, 'MB', h.min(), h.max(), len(S))
from PIL import Image
gy, gx = np.gradient(h, C); n = 1 / np.sqrt(gx * gx + gy * gy + 1); L = ((gx * .52 + gy * -.8 + .3) * n).clip(0, 1) * sh; I = (L * .8 + ao * .35) * 255; Image.fromarray(np.stack([I, I * .95, I * .85 + f * 40], 2).clip(0, 255).astype('u1')[::-1]).save(T + '/peaks.png')
