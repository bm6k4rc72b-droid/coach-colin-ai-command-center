# Throwing and catching for the players' 16 bones: python -I clips.py <folder of takes> <player.bin> <out.bin> [strips.png name,name]
# The moves come from our own written descriptions (moves.txt), made by NVIDIA Kimodo (SOMA RP v1.1, NVIDIA Open Model License) on a plain CPU through kimodo.cpp; how to run it: titans/tools/motion/README.md.
# cuts.json names the take, the rows to keep, the row where the ball leaves or meets the hands, and which way he should be facing then.
import sys, os, json, gzip, struct, numpy as np
D, PL, OUT = sys.argv[1:4]; here = os.path.dirname(os.path.abspath(__file__)); K = json.load(open(here + '/cuts.json'))
PAR = [-1, 0, 1, 2, 3, 4, 5, 6, 6, 6, 3, 10, 11, 12, 13, 13, 3, 16, 17, 18, 19, 19, 0, 22, 23, 24, 0, 26, 27, 28]
FROM = [('hips', 0), ('spine', 2), ('chest', 3), ('head', 6), ('uaL', 11), ('faL', 12), ('hdL', 13), ('thL', 22), ('shL', 23), ('ftL', 24), ('uaR', 17), ('faR', 18), ('hdR', 19), ('thR', 26), ('shR', 27), ('ftR', 28)]; UP = [-1, 0, 1, 2, 2, 4, 5, 0, 7, 8, 2, 10, 11, 0, 13, 14]
b = gzip.open(PL).read(); n = struct.unpack('<I', b[:4])[0]; B = json.loads(b[4:4 + n])['skill']['bones']; P0 = np.array([x[1:4] for x in B]); P1 = np.array([x[4:7] for x in B]); STAND = P0[0][1]
nz = lambda v: v / np.linalg.norm(v)
def frame(a, z): a = nz(np.array(a, float)); z = nz(np.array(z, float) - a * np.dot(a, z)); return np.stack([np.cross(a, z), a, z], -1)
def fit(i):
    k = B[i][0]
    if i < 4 or k[:2] == 'ft': return np.eye(3)
    d = P1[i] - P0[i]; return frame({'L': [1, 0, 0], 'R': [-1, 0, 0]}[k[2]] if k[0] in 'ufh' else [0, -1, 0], [0, 0, 1]) @ frame(d, [0, 0, 1]).T
def mat(q): x, y, z, w = np.moveaxis(q, -1, 0); return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(q.shape[:-1] + (3, 3))
def quat(R):
    q = np.empty((len(R), 4))
    for i, m in enumerate(R):
        k = np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3
        v = np.linalg.eigh(k)[1][:, 3]; q[i] = v * (1 if i == 0 or v @ q[i - 1] >= 0 else -1)
    return q
def yaw(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def load(src):
    p = D + '/' + src; L = mat(np.fromfile(p + '/local_rotations_xyzw.f32', '<f4').reshape(-1, 30, 4).astype(float)); root = np.fromfile(p + '/root_positions.f32', '<f4').reshape(-1, 3).astype(float); G = np.empty_like(L)
    for j, q in enumerate(PAR): G[:, j] = L[:, j] if q < 0 else G[:, q] @ L[:, j]
    return np.stack([G[:, j] @ fit(i) for i, (_, j) in enumerate(FROM)], 1), root * (STAND / np.median(root[:, 1]) if 0 else .98)
def fk(W, root):
    P = np.zeros((len(W), 17, 3)); P[:, 0] = root
    for i in range(1, 16): P[:, i] = P[:, UP[i]] + np.einsum('tij,j->ti', W[:, UP[i]], P0[i] - P0[UP[i]])
    P[:, 16] = P[:, 3] + np.einsum('tij,j->ti', W[:, 3], P1[3] - P0[3]); return P
if len(sys.argv) > 5:
    from PIL import Image, ImageDraw
    N = sys.argv[5].split(','); im = Image.new('RGB', (1540, 230 * len(N)), 'white'); dr = ImageDraw.Draw(im); BO = [(0, 1), (1, 2), (2, 3), (3, 16), (2, 4), (4, 5), (5, 6), (2, 10), (10, 11), (11, 12), (0, 7), (7, 8), (8, 9), (0, 13), (13, 14), (14, 15)]
    for r, nm in enumerate(N):
        W, root = load(nm); P = fk(W, root); hv = np.linalg.norm(np.gradient(P[:, 12] - P[:, 0], axis=0), axis=1) * 30; dr.text((4, 230 * r + 2), f'{nm} hand top speed {hv.max():.1f} at {hv.argmax()}; walks {root[-1, 0] - root[0, 0]:.2f} {root[-1, 2] - root[0, 2]:.2f}', 'black')
        for c in range(20):
            t = min(len(W) - 1, int(c * len(W) / 20)); q = P[t] - P[t][0] * [1, 0, 1]
            for row, (ax, ay) in enumerate((([0, 0, 1], 0), ([1, 0, 0], 0))):
                X = 30 + c * 76 + (0 if row == 0 else 0); Y = 230 * r + 112 + row * 108
                for i, j in BO: col = (200, 40, 30) if i in (10, 11) or j in (10,) else (30, 80, 200) if i in (4, 5) or j == 4 else (170, 90, 20) if i in (13, 14) else (60, 60, 60); dr.line([X + q[i] @ ax * 48, Y - q[i][1] * 48, X + q[j] @ ax * 48, Y - q[j][1] * 48], fill=col, width=3)
                dr.text((X - 8, Y - 100), str(t), (120, 120, 120))
    im.save(sys.argv[4]); sys.exit()
rows, C, at = [], {}, 0
for name, c in K.items():
    W, root = load(c['src']); a, e, k = c['cut'][0], c['cut'][1], c['key']; h = W[k][2] @ [0, 0, 1]; F = yaw(np.radians(c.get('face', 0)) - np.arctan2(h[0], h[2])); W = (F @ W)[a:e]; r = ((root - root[k] * [1, 0, 1]) @ F.T)[a:e]
    Q = np.stack([quat(W[:, i]) for i in range(16)], 1).reshape(len(W), -1); r[:, 1] -= P0[0][1]; rows.append(np.concatenate([Q, r / 4], 1)); C[name] = dict(s=at, l=len(W), k=k - a, r=c.get('rate', 1)); at += len(W); P = fk(W, r + [0, P0[0][1], 0]); print(name, c['src'], len(W), 'hands at key L %s R %s' % (P[k - a, 6].round(2), P[k - a, 12].round(2)), 'lowest foot', P[:, [9, 15], 1].min().round(3))
A = np.concatenate(rows); h = json.dumps(dict(n=at, clips=C), separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); open(OUT, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + np.clip(np.round(A * 32767), -32767, 32767).astype('<i2').tobytes(), 9)); print(A.shape, os.path.getsize(OUT))
