# Walking, running, starting, stopping and turning, cut from recordings of real people and measured so a game can look up the best next step.
#   python -I tools/stride.py <folder of cmu bvh> <a game's moves.bin with walk, jog and sprint loops> out.bin
# Carnegie Mellon motion capture database (mocap.cs.cmu.edu), subjects 16 and 69, free to use. The search it feeds is in shared/33-stride.js.
import sys, os, json, numpy as np
D, LOOPS, OUT = sys.argv[1:4]; T8 = os.path.dirname(os.path.abspath(__file__)) + '/../ombra/tools/'; sys.argv[1:] = [D, OUT]
exec(open(T8 + 'motion.py').read().split('rows, C = [], []')[0]); s = open(T8 + 'acts.py').read(); exec(s[s.index('def quat(R)'):s.index('P = dict(hips')])
P = dict(hips=None, spine='hips', chest='spine', thL='hips', shL='thL', ftL='shL', thR='hips', shR='thR', ftR='shR', uaL='chest', faL='uaL', uaR='chest', faR='uaR')
AT = (6, 12, 21); rows, F, C, n = [], [], [], 0
def smo(x, k): p = int(k * 4); return smooth(np.concatenate([np.repeat(x[:1], p, 0), x, np.repeat(x[-1:], p, 0)]), k)[p:-p]
def feats(fl, fr, ry, vel, yr, loop):   # what the search compares: where the feet are and are going, how the hips move, and the path ahead
    L = len(vel); d = lambda x: (np.roll(x, -1, 0) - np.roll(x, 1, 0)) * 15 if loop else np.gradient(x, axis=0) * 30; o = [fl, fr, d(fl), d(fr), np.stack([vel[:, 0], d(ry[:, None])[:, 0], vel[:, 1]], 1)]
    for a in AT:
        p = np.zeros((L, 2)); y = np.zeros(L)
        for i in range(a):
            j = (np.arange(L) + i) % L if loop else np.minimum(np.arange(L) + i, L - 1); c, q = np.cos(y), np.sin(y); p += np.stack([vel[j, 0] * c + vel[j, 1] * q, -vel[j, 0] * q + vel[j, 1] * c], 1) / 30; y += yr[j] / 30
        o += [p, np.stack([np.sin(y), np.cos(y)], 1)]
    return np.concatenate(o, 1)
def put(name, f, t0=.2, t1=None):
    global n
    J, par, off, M = bvh(os.path.join(D, f + '.bvh')); M = M[2:]; W = world(J, par, off, M); leg = np.linalg.norm(W['LeftUpLeg'] - W['LeftLeg'], axis=1).mean() + np.linalg.norm(W['LeftLeg'] - W['LeftFoot'], axis=1).mean(); k = .883 / leg
    W = {j: smo(p * k, 1.6)[::4] for j, p in W.items()}; g = np.percentile(np.minimum(W['LeftToeBase'][:, 1], W['RightToeBase'][:, 1]), 4); hx = nz(W['LeftUpLeg'] - W['RightUpLeg']); root = (W['LeftUpLeg'] + W['RightUpLeg']) / 2; H = frame(W['Spine1'] - root, hx); Cx = nz(W['LeftArm'] - W['RightArm']); Ch = frame(W['Neck1'] - W['Spine1'], Cx)
    c = np.cross(smo(hx + Cx * .5, 5), [0, 1, 0]); ya = smo(np.unwrap(np.arctan2(c[:, 0], c[:, 2]))[:, None], 4)[:, 0]; R0 = rot('y', ya); q = lambda x: np.einsum('nij,nj->ni', T(R0), x); G = {'hips': T(R0) @ H, 'chest': T(R0) @ Ch, 'spine': T(R0) @ frame(nz(W['Spine1'] - root) + nz(W['Neck1'] - W['Spine1']), hx + Cx)}
    for S, N in (('L', 'Left'), ('R', 'Right')):
        for bn, p0, e, xh in (('th', 'UpLeg', 'Leg', H[:, :, 0]), ('sh', 'Leg', 'Foot', None), ('ua', 'Arm', 'ForeArm', Ch[:, :, 0]), ('fa', 'ForeArm', 'Hand', None)):
            x = q(xh) if xh is not None else G[('th' if bn == 'sh' else 'ua') + S] @ np.array([1., 0, 0]); G[bn + S] = frame(q(W[N + p0] - W[N + e]), x) @ REST[bn + S].T
        toe = q(W[N + 'ToeBase'] - W[N + 'Foot']); G['ft' + S] = frame(np.cross(nz(toe), G['sh' + S][:, :, 0]), G['sh' + S][:, :, 0]); fl = np.radians(16); G['ft' + S] = G['ft' + S] @ np.array([[1, 0, 0], [0, np.cos(fl), np.sin(fl)], [0, -np.sin(fl), np.cos(fl)]])
    Q = np.concatenate([quat(G[bn] if P[bn] is None else T(G[P[bn]]) @ G[bn]) for bn in BONES], 1); rs = smo(root, 5); v = q(np.gradient(rs, axis=0) * 30)[:, [0, 2]]; yr = np.gradient(ya) * 30; ry = root[:, 1] - g; mid = root * [1, 0, 1] + [0, g, 0]
    X = feats(q(W['LeftFoot'] - mid), q(W['RightFoot'] - mid), ry, v, yr, 0); a, b = int(t0 * 30), min(int((t1 or 1e3) * 30), len(Q) - 6); rows.append(np.concatenate([Q, ry[:, None] / 4, v / 8, yr[:, None] / 8], 1)[a:b]); F.append(X[a:b]); C.append([name, n, b - a, 0]); n += b - a; print('%-6s %4d frames  speed %.1f..%.1f  turns %4.0f' % (name, b - a, np.hypot(*v[a:b].T).min(), np.hypot(*v[a:b].T).max(), np.degrees(ya[b - 1] - ya[a])))
for i in (11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 34, 35, 37, 39, 41, 42, 43, 44, 45, 48, 50, 51, 53, 55, 57, 8): put('w%02d' % i, '16_%02d' % i)
for nme, f, a, b in (('spinL', '69_17', .8, 5.2), ('spinR', '69_19', .8, 5.2), ('go1', '69_01', .1, 2.6), ('go2', '69_03', .1, 2.6), ('arc1', '69_07', 3, 9), ('arc2', '69_11', 3, 9)): put(nme, f, a, b)
# the loops the games already use, for steady going
b = open(LOOPS, 'rb').read(); hl = int.from_bytes(b[:4], 'little'); h = json.loads(b[4:4 + hl]); X = np.frombuffer(b, '<i2', offset=4 + hl).reshape(-1, h['w']) / 32767.; mats = lambda q: np.stack([1 - 2 * (q[:, 1] ** 2 + q[:, 2] ** 2), 2 * (q[:, 0] * q[:, 1] - q[:, 2] * q[:, 3]), 2 * (q[:, 0] * q[:, 2] + q[:, 1] * q[:, 3]), 2 * (q[:, 0] * q[:, 1] + q[:, 2] * q[:, 3]), 1 - 2 * (q[:, 0] ** 2 + q[:, 2] ** 2), 2 * (q[:, 1] * q[:, 2] - q[:, 0] * q[:, 3]), 2 * (q[:, 0] * q[:, 2] - q[:, 1] * q[:, 3]), 2 * (q[:, 1] * q[:, 2] + q[:, 0] * q[:, 3]), 1 - 2 * (q[:, 0] ** 2 + q[:, 1] ** 2)], -1).reshape(-1, 3, 3)
def loop(x, nme):   # a steady loop: how fast it really goes is how fast the standing foot moves back
    global n
    L = len(x); q = {bn: mats(x[:, i * 4:i * 4 + 4]) for i, bn in enumerate(BONES)}; y = x[:, 53] * 4; fk = {}
    for S, g in (('L', 1), ('R', -1)): H = q['hips']; A = H @ q['th' + S]; B = A @ q['sh' + S]; fk[S] = np.einsum('nij,j->ni', H, [g * .09, 0, 0]) + np.einsum('nij,j->ni', A, [g * .02, -.44, 0]) + np.einsum('nij,j->ni', B, [g * .012, -.44, -.02]) + np.stack([0 * y, y, 0 * y], 1)
    d = np.concatenate([-(np.roll(f[:, 2], -1) - np.roll(f[:, 2], 1))[f[:, 1] < f[:, 1].min() + .05] * 15 for f in fk.values()]); sp = float(np.median(d)); print('%-7s %3d frames  goes %.2f m/s' % (nme, L, sp))
    v = np.tile([0, sp], (L, 1)); rows.append(np.concatenate([x[:, :52], y[:, None] / 4, v / 8, 0 * y[:, None]], 1)); F.append(feats(fk['L'], fk['R'], y, v, 0 * y, 1)); C.append([nme, n, L, 1]); n += L
def at(x, L):   # the same loop in L frames
    t = np.arange(L) * len(x) / L; i = t.astype(int); u = (t - i)[:, None]; a, b = x[i], x[(i + 1) % len(x)].copy()
    for k in range(13): b[:, k * 4:k * 4 + 4] *= np.where((a[:, k * 4:k * 4 + 4] * b[:, k * 4:k * 4 + 4]).sum(1, keepdims=True) < 0, -1, 1)
    o = a * (1 - u) + b * u
    for k in range(13): o[:, k * 4:k * 4 + 4] /= np.linalg.norm(o[:, k * 4:k * 4 + 4], axis=1, keepdims=True)
    return o
def half(a, b, w):
    L = round(len(a) * (1 - w) + len(b) * w); a, b = at(a, L), at(b, L).copy()
    for k in range(13): b[:, k * 4:k * 4 + 4] *= np.where((a[:, k * 4:k * 4 + 4] * b[:, k * 4:k * 4 + 4]).sum(1, keepdims=True) < 0, -1, 1)
    return at(a * (1 - w) + b * w, L)
LP = {nme: X[a[1]:a[1] + a[2] - 1] for a in h['acts'] for nme in [a[0]] if nme in ('walk', 'jog', 'sprint')}; loop(LP['walk'], 'walk'); loop(half(LP['walk'], LP['jog'], .5), 'trot'); loop(LP['jog'], 'jog'); loop(half(LP['jog'], LP['sprint'], .35), 'run'); loop(half(LP['jog'], LP['sprint'], .7), 'fast'); loop(LP['sprint'], 'sprint')
R = np.concatenate(rows); F = np.concatenate(F); w = np.array([.8] * 6 + [1] * 6 + [1, .4, 1.4] + [1.1, 1.1, 1.2, .5] * 3); mean = F.mean(0); g = np.concatenate([np.full(3, F[:, i:i + 3].std(0).mean()) for i in (0, 3, 6, 9, 12)] + [np.repeat([F[:, i:i + 2].std(0).mean(), F[:, i + 2:i + 4].std(0).mean()], 2) for i in (15, 19, 23)]); k = w / g; N = np.clip(np.round((F - mean) * k * 24), -127, 127).astype(np.int8)
head = json.dumps(dict(n=n, w=56, k=27, acts=C, mean=mean.round(4).tolist(), scale=(k * 24).round(4).tolist(), at=[a / 30 for a in AT])).encode(); head += b' ' * (-(len(head) + 4) % 4); open(OUT, 'wb').write(len(head).to_bytes(4, 'little') + head + np.clip(np.round(R * 32767), -32767, 32767).astype('<i2').tobytes() + N.tobytes()); print(R.shape, os.path.getsize(OUT))
