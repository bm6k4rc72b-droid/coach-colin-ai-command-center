# Turns motion capture into the game's movement library: python -I motion.py <cmu-mocap/data> out.bin
# Recordings: Carnegie Mellon motion capture database (mocap.cs.cmu.edu), BVH conversion by Bruce Hahne; free to use.
# Every row, 30 a second, is one moment of a real person walking, running, turning, stopping or creeping, seen from where they are heading.
import sys, os, json, numpy as np
D, OUT = sys.argv[1], sys.argv[2]
STAND = '07_12 16_08 16_11 16_13 16_17 16_19 16_31 16_33 16_35 16_37 16_39 16_41 16_43 16_45 16_49 16_51 16_53 16_57 35_01 35_17 09_01 09_03 09_05 38_03 69_06:2600 69_12:2600 78_06 78_07 78_08 78_09 78_10 91_17 104_06 104_09 104_19 104_37 102_05'.split()
CREEP = '77_10 77_12 77_13 77_29 77_30 77_32 77_34'.split()
def bvh(p):
    J, par, off, stack, it = [], [], [], [], iter(open(p).read().split('\n'))
    for l in it:
        w = l.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): J.append(w[1]); par.append(stack[-1] if stack else -1); stack.append(len(J) - 1)
        elif w[0] == 'End': J.append(J[stack[-1]] + 'End'); par.append(stack[-1]); stack.append(len(J) - 1)
        elif w[0] == 'OFFSET': off.append([float(v) for v in w[1:4]])
        elif w[0] == '}': stack.pop()
        elif w[0] == 'MOTION': break
    next(it); next(it); return J, par, np.array(off), np.array([[float(v) for v in l.split()] for l in it if l.strip()])
def rot(ax, a):
    c, s, o, z = np.cos(a), np.sin(a), np.ones_like(a), np.zeros_like(a)
    m = {'x': [o, z, z, z, c, -s, z, s, c], 'y': [c, z, s, z, o, z, -s, z, c], 'z': [c, -s, z, s, c, z, z, z, o]}[ax]; return np.stack(m, -1).reshape(a.shape + (3, 3))
def world(J, par, off, M):
    P, R, c = [None] * len(J), [None] * len(J), 3
    for i, n in enumerate(J):
        if n.endswith('End'): L = np.broadcast_to(np.eye(3), (len(M), 3, 3))
        else: a = np.radians(M[:, c:c + 3]); c += 3; L = rot('z', a[:, 0]) @ rot('y', a[:, 1]) @ rot('x', a[:, 2])
        if par[i] < 0: P[i], R[i] = M[:, :3], L
        else: P[i] = P[par[i]] + np.einsum('nij,j->ni', R[par[i]], off[i]); R[i] = R[par[i]] @ L
    return {n: P[i] for i, n in enumerate(J)}
nz = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6)
def frame(y, x): y = nz(y); x = nz(x - y * (x * y).sum(-1, keepdims=True)); return np.stack([x, y, np.cross(x, y)], -1)
def smooth(a, s):
    k = np.exp(-.5 * (np.arange(-int(3 * s), int(3 * s) + 1) / s) ** 2); k /= k.sum(); q = np.pad(a, [(len(k) // 2,) * 2] + [(0, 0)] * (a.ndim - 1), mode='edge'); return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, q)
def euler(R):   # Y-X-Z, as the game's bones use; of the two ways to write a turn, the one that bends like a hinge, so a knee can close past a right angle
    a = np.stack([np.arcsin(np.clip(-R[:, 1, 2], -1, 1)), np.arctan2(R[:, 0, 2], R[:, 2, 2]), np.arctan2(R[:, 1, 0], R[:, 1, 1])], -1); w = lambda v: (v + np.pi) % (2 * np.pi) - np.pi
    b = np.stack([w(np.pi - a[:, 0]), w(a[:, 1] + np.pi), w(a[:, 2] + np.pi)], -1); return np.where((np.abs(a[:, 1:]).sum(1) <= np.abs(b[:, 1:]).sum(1))[:, None], a, b)
X = np.array([[1., 0, 0]]); REST = {k: frame(-np.array([v]), X)[0] for k, v in dict(thL=[.023, -.438, .009], shL=[.014, -.444, -.023], thR=[-.023, -.438, .009], shR=[-.014, -.444, -.023], uaL=[.11, -.237, 0], faL=[.123, -.303, .02], uaR=[-.11, -.237, 0], faR=[-.123, -.303, .02]).items()}
BONES = 'hips spine chest thL shL ftL thR shR ftR uaL faL uaR faR'.split(); T = lambda R: np.swapaxes(R, 1, 2)
def clip(name):
    name, _, cut = name.partition(':'); s, _ = name.split('_'); J, par, off, M = bvh(os.path.join(D, '%03d' % int(s), name + '.bvh')); M = M[2:int(cut) if cut else None]; W = world(J, par, off, M)
    leg = np.linalg.norm(W['LeftUpLeg'] - W['LeftLeg'], axis=1).mean() + np.linalg.norm(W['LeftLeg'] - W['LeftFoot'], axis=1).mean(); k = .883 / leg
    W = {n: smooth(p * k, 1.6)[::4] for n, p in W.items()}; hx = nz(W['LeftUpLeg'] - W['RightUpLeg']); up = W['Spine1'] - (W['LeftUpLeg'] + W['RightUpLeg']) / 2; H = frame(up, hx); Cx = nz(W['LeftArm'] - W['RightArm']); C = frame(W['Neck1'] - W['Spine1'], Cx)
    root = (W['LeftUpLeg'] + W['RightUpLeg']) / 2; ground = np.percentile(np.minimum(W['LeftToeBase'][:, 1], W['RightToeBase'][:, 1]), 4)
    fw = np.cross(hx, [0, 1, 0]) * [1, 0, 1]; fw = nz(smooth(fw, 9)); v = np.gradient(smooth(root, 5), axis=0) * 30; vh = v * [1, 0, 1]; sp = np.linalg.norm(vh, axis=1); w = np.clip((sp - .35) / .5, 0, 1)[:, None]
    ok = (fw * nz(vh)).sum(1) > .55; ok |= sp < .5; face = nz(fw * (1 - w) + nz(vh) * w * ok[:, None] + fw * w * ~ok[:, None]); face = nz(smooth(face, 3)); ya = np.unwrap(np.arctan2(face[:, 0], face[:, 2])); F = rot('y', ya)
    G = {'hips': T(F) @ H, 'chest': T(F) @ C}; sx = T(F) @ frame((nz(up) + nz(W['Neck1'] - W['Spine1'])), hx + Cx); G['spine'] = sx; q = lambda a: np.einsum('nij,nj->ni', T(F), a)
    for S, N in (('L', 'Left'), ('R', 'Right')):
        for b, a, e, xh in (('th', 'UpLeg', 'Leg', H[:, :, 0]), ('sh', 'Leg', 'Foot', None), ('ua', 'Arm', 'ForeArm', C[:, :, 0]), ('fa', 'ForeArm', 'Hand', None)):
            x = q(xh) if xh is not None else G[('th' if b == 'sh' else 'ua') + S] @ np.array([1., 0, 0]); G[b + S] = frame(q(W[N + a] - W[N + e]), x) @ REST[b + S].T
        toe = q(W[N + 'ToeBase'] - W[N + 'Foot']); fv = np.linalg.norm(np.gradient(W[N + 'ToeBase'], axis=0), axis=1) * 30; pit = np.arctan2(toe[:, 1], np.hypot(toe[:, 0], toe[:, 2])); flat = np.median(pit[fv < .25]) if (fv < .25).sum() > 3 else np.percentile(pit, 60)
        a, y = -(pit - flat), np.arctan2(toe[:, 0], toe[:, 2]); G['ft' + S] = rot('y', y) @ rot('x', a)
    P = dict(hips=None, spine='hips', chest='spine', thL='hips', shL='thL', ftL='shL', thR='hips', shR='thR', ftR='shR', uaL='chest', faL='uaL', uaR='chest', faR='uaR'); E = np.concatenate([euler(G[b] if P[b] is None else T(G[P[b]]) @ G[b]) for b in BONES], 1)
    feet = np.concatenate([q(W[n + 'Foot'] - root * [1, 0, 1]) - [0, ground, 0] for n in ('Left', 'Right')], 1); lv = q(vh); turn = np.gradient(ya) * 30
    row = np.concatenate([E, (root[:, 1:2] - ground), feet, lv[:, [0, 2]], turn[:, None]], 1); good = np.where(ok)[0]; a, b = good[0], good[-1] + 1
    print(name, len(row), 'speed %.1f-%.1f' % (np.percentile(sp, 5), np.percentile(sp, 95)), 'hips %.2f' % np.median(root[:, 1] - ground), 'max turn %.1f' % np.abs(turn).max(), 'bad', int((~ok).sum()), 'knee %.2f..%.2f' % (E[:, 12].min(), E[:, 12].max()), flush=True); return row[a:b].astype(np.float32)
rows, C = [], []
for kind, names in ((0, STAND), (1, CREEP)):
    for n in names: r = clip(n); C.append([sum(map(len, rows)), len(r), kind]); rows.append(r)
A = np.concatenate(rows); A = np.nan_to_num(A); st = np.concatenate([np.full(c[1], c[2] == 0) for c in C]) & (A[:, 47] > .6) & (A[:, 47] < 1.4); A[:, [0, 3, 6]] -= np.median(A[st][:, [0, 3, 6]], 0) - [.0, .03, .04];  # an easy walk stands up straight in our skeleton too
sc = 1 / 5000; head = json.dumps(dict(n=len(A), w=A.shape[1], sc=sc, clips=C, bones=BONES)).encode(); head += b' ' * (-(len(head) + 4) % 4)
open(OUT, 'wb').write(len(head).to_bytes(4, 'little') + head + np.clip(np.round(A / sc), -32767, 32767).astype('<i2').tobytes()); print(A.shape, os.path.getsize(OUT))
