# Whole-body moves from real recordings: python -I acts.py <folder of bvh> out.bin
# Carnegie Mellon motion capture database (mocap.cs.cmu.edu), BVH conversion by Bruce Hahne; free to use. Same maths as motion.py, but every bone keeps its full turn, because a body in a roll goes all the way round.
import sys, os, json, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); D, OUT = sys.argv[1], sys.argv[2]; exec(open(os.path.join(here, 'motion.py')).read().split('rows, C = [], []')[0]); D, OUT = sys.argv[1], sys.argv[2]
#       name    file      from   to   loop  which moment says where forward is, upper body only
ACTS = [('dive', '127_24', .30, .74, 0, .3, 0), ('roll1', '127_24', .84, 2.05, 0, .3, 0), ('roll2', '127_23', .84, 1.98, 0, .3, 0), ('roll3', '128_11', .78, 1.85, 0, .3, 0), ('up1', '140_01', 1.9, 4.7, 0, 5.5, 0), ('up2', '140_02', 2.3, 5.1, 0, 6, 0), ('upback', '140_08', 2.9, 6.0, 0, 6.5, 0),
        ('kneel', '23_03', 1.7, 4.0, 2, 3, 0), ('low', '139_09', 5.3, 6.8, 2, 6, 0), ('crawl', '133_01', 5.4, 8.0, 1, 7, 0), ('talk1', '18_08', 0, 10, 2, 3, 1), ('talk2', '19_08', 0, 10, 2, 3, 1), ('talk3', '18_10', 0, 9, 2, 3, 1), ('talk4', '19_10', 0, 9, 2, 3, 1)]
def quat(R):
    q = np.empty((len(R), 4))
    for i, m in enumerate(R):
        K = np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3
        w, v = np.linalg.eigh(K); q[i] = v[:, 3] * (1 if i == 0 or v[:, 3] @ q[i - 1] >= 0 else -1)
    return q
P = dict(hips=None, spine='hips', chest='spine', thL='hips', shL='thL', ftL='shL', thR='hips', shR='thR', ftR='shR', uaL='chest', faL='uaL', uaR='chest', faR='uaR'); rows, C, n = [], [], 0
for name, f, t0, t1, loop, tf, up in ACTS:
    J, par, off, M = bvh(os.path.join(D, f + '.bvh')); M = M[2:]; W = world(J, par, off, M); leg = np.linalg.norm(W['LeftUpLeg'] - W['LeftLeg'], axis=1).mean() + np.linalg.norm(W['LeftLeg'] - W['LeftFoot'], axis=1).mean(); k = .883 / leg
    W = {j: smooth(p * k, 1.6)[::4] for j, p in W.items()}; ground = np.percentile(np.minimum(W['LeftToeBase'][:, 1], W['RightToeBase'][:, 1]), 4); hx = nz(W['LeftUpLeg'] - W['RightUpLeg']); root = (W['LeftUpLeg'] + W['RightUpLeg']) / 2; H = frame(W['Spine1'] - root, hx); Cx = nz(W['LeftArm'] - W['RightArm']); Ch = frame(W['Neck1'] - W['Spine1'], Cx)
    if up:   # the ten liveliest seconds of the hands
        v = sum(np.linalg.norm(np.gradient(W[h] - root, axis=0), axis=1) for h in ('LeftHand', 'RightHand')); L = int(t1 * 30); s = np.convolve(v, np.ones(L), 'valid'); a = int(s.argmax()); b = a + L; tf = a / 30 + 3
    else: a, b = int(t0 * 30), int(t1 * 30)
    c = np.cross((Cx if up else hx)[max(0, int(tf * 30) - 8):int(tf * 30) + 8].mean(0), [0, 1, 0]); ya = np.full(len(root), np.arctan2(c[0], c[2])); F = rot('y', ya); q = lambda x: np.einsum('nij,nj->ni', T(F), x)
    G = {'hips': T(F) @ H, 'chest': T(F) @ Ch, 'spine': T(F) @ frame(nz(W['Spine1'] - root) + nz(W['Neck1'] - W['Spine1']), hx + Cx)}
    for S, N in (('L', 'Left'), ('R', 'Right')):
        for bn, p0, e, xh in (('th', 'UpLeg', 'Leg', H[:, :, 0]), ('sh', 'Leg', 'Foot', None), ('ua', 'Arm', 'ForeArm', Ch[:, :, 0]), ('fa', 'ForeArm', 'Hand', None)):
            x = q(xh) if xh is not None else G[('th' if bn == 'sh' else 'ua') + S] @ np.array([1., 0, 0]); G[bn + S] = frame(q(W[N + p0] - W[N + e]), x) @ REST[bn + S].T
        toe = q(W[N + 'ToeBase'] - W[N + 'Foot']); G['ft' + S] = frame(np.cross(nz(toe), G['sh' + S][:, :, 0]), G['sh' + S][:, :, 0]); fl = np.radians(16); G['ft' + S] = G['ft' + S] @ np.array([[1, 0, 0], [0, np.cos(fl), np.sin(fl)], [0, -np.sin(fl), np.cos(fl)]])
    Q = np.concatenate([quat((G[bn] if P[bn] is None else T(G[P[bn]]) @ G[bn])[a:b]) for bn in BONES], 1); rows.append(np.concatenate([Q, (root[a:b, 1:2] - ground)], 1)); C.append([name, n, b - a, loop, up]); n += b - a; print(name, b - a, 'hip %.2f..%.2f' % (rows[-1][:, -1].min(), rows[-1][:, -1].max()))
A = np.concatenate(rows); head = json.dumps(dict(n=n, w=A.shape[1], acts=C)).encode(); head += b' ' * (-(len(head) + 4) % 4); open(OUT, 'wb').write(len(head).to_bytes(4, 'little') + head + np.clip(np.round(A * 32767 / [1] * 1), -32767, 32767).astype('<i2').tobytes()); print(A.shape, os.path.getsize(OUT))
