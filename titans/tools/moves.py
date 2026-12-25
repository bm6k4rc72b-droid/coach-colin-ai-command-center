# Sword moves for the game's skeleton: python -I moves.py <folder of generated motions> out.bin
# The motions are made from written descriptions by NVIDIA Kimodo (SOMA RP v1.1, NVIDIA Open Model License) running on a plain CPU through kimodo.cpp; see tools/motion/README.md. Nothing here is taken from another game.
# Every row, 30 a second: a turn for each bone against its parent, then how far the hips have dropped, and where the body has walked to.
import sys, os, json, re, numpy as np
D, OUT = sys.argv[1], sys.argv[2]; here = os.path.dirname(os.path.abspath(__file__)); K = json.load(open(os.path.join(here, 'motion', 'cuts.json')))
PAR = [-1, 0, 1, 2, 3, 4, 5, 6, 6, 6, 3, 10, 11, 12, 13, 13, 3, 16, 17, 18, 19, 19, 0, 22, 23, 24, 0, 26, 27, 28]; FROM = dict(hips=0, spine=2, chest=3, neck=4, head=6, uaL=11, faL=12, hdL=13, uaR=17, faR=18, hdR=19, thL=22, shL=23, ftL=24, thR=26, shR=27, ftR=28)
REST = dict(thL=[.023, -.438, .009], shL=[.014, -.444, -.023], thR=[-.023, -.438, .009], shR=[-.014, -.444, -.023], uaL=[.11, -.237, 0], faL=[.123, -.303, .02], uaR=[-.11, -.237, 0], faR=[-.123, -.303, .02], hdL=[.123, -.303, .02], hdR=[-.123, -.303, .02])
UP = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck', thL='hips', shL='thL', ftL='shL', thR='hips', shR='thR', ftR='shR', uaL='chest', faL='uaL', hdL='faL', uaR='chest', faR='uaR', hdR='faR'); BONES = list(UP); LEG = .883 / .854; STAND = 1.011
nz = lambda v: v / np.linalg.norm(v); T = lambda R: np.swapaxes(R, -1, -2)
def frame(a, z): a = nz(np.array(a, float)); z = nz(np.array(z, float) - a * np.dot(a, z)); return np.stack([np.cross(a, z), a, z], -1)
def fit(b):   # what the donor calls straight out is hanging down for us
    if b not in REST: return np.eye(3)
    return frame({'L': [1, 0, 0], 'R': [-1, 0, 0]}[b[2]] if b[0] in 'ufh' else [0, -1, 0], [0, 0, 1]) @ frame(REST[b], [0, 0, 1]).T
def mat(q): x, y, z, w = np.moveaxis(q, -1, 0); return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(q.shape[:-1] + (3, 3))
def quat(R):
    q = np.empty((len(R), 4))
    for i, m in enumerate(R):
        k = np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3
        v = np.linalg.eigh(k)[1][:, 3]; q[i] = v * (1 if i == 0 or v @ q[i - 1] >= 0 else -1)
    return q
def yaw(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
rows, C, n = [], [], 0
for name, c in K.items():
    p = os.path.join(D, c['src']); L = mat(np.fromfile(p + '/local_rotations_xyzw.f32', '<f4').reshape(-1, 30, 4)); root = np.fromfile(p + '/root_positions.f32', '<f4').reshape(-1, 3).astype(float); G = np.empty_like(L)
    for j, q in enumerate(PAR): G[:, j] = L[:, j] if q < 0 else G[:, q] @ L[:, j]
    a, b = c.get('cut', [0, len(L)]); F = yaw(-np.radians(c.get('turn', 0))); W = {k: (F @ G[:, j] @ fit(k))[a:b] for k, j in FROM.items()}
    if c.get('mirror'):   # the same move from the other side
        M = np.diag([-1., 1, 1]); S = lambda k: k[:2] + {'L': 'R', 'R': 'L'}[k[2]] if k[:2] in ('ua', 'fa', 'hd', 'th', 'sh', 'ft') else k; W = {k: M @ W[S(k)] @ M for k in W}
    if 'point' in c:   # a thrust goes in point first: from row, to row, how many degrees above level
        p0, p1, up = c['point']; e = np.radians(up); H = np.array([[1, 0, 0], [0, np.cos(e), np.sin(e)], [0, -np.sin(e), np.cos(e)]])
        for z in range(b - a):
            w = np.clip(min((z + a - p0) / 5, (p1 - z - a) / 6, 1), 0, 1); w = w * w * (3 - 2 * w)
            if w > 0: q = quat(np.stack([W['hdR'][z], H])); q = q[0] * (1 - w) + q[1] * w; W['hdR'][z] = mat(q / np.linalg.norm(q))
    if 'kick' in c:   # a front kick made honest: knee up, leg straight out at chest height, knee back, down; rows [lift, hit, down]
        k0, kh, k1 = c['kick']; RX = lambda d: np.array([[1, 0, 0], [0, np.cos(np.radians(d)), np.sin(np.radians(d))], [0, -np.sin(np.radians(d)), np.cos(np.radians(d))]])
        for z in range(b - a):
            t = z + a; w = np.clip(min((t - k0) / 6, (k1 - t) / 9, 1), 0, 1); w = w * w * (3 - 2 * w)
            if w <= 0: continue
            x = np.clip(1 - abs(t - kh - 1) / 5.5, 0, 1); x = min(1, 1.35 * x * x * (3 - 2 * x))
            for k, d in (('thR', 80 + 16 * x), ('shR', 4 + 94 * x), ('ftR', 10 + 74 * x)): q = quat(np.stack([W[k][z], RX(d)])); q = q[0] * (1 - w) + q[1] * w; W[k][z] = mat(q / np.linalg.norm(q))
            for k in ('spine', 'chest', 'neck'): W[k][z] = RX(20 * w * (.4 + .6 * x)) @ W[k][z]
    if c.get('rev'): W = {k: W[k][::-1] for k in W}; root = root.copy(); root[a:b] = root[a:b][::-1]   # a step to the right, run backwards, is a step to the left
    P = ((root[a:b] - root[a] * [1, 0, 1]) @ F.T) * LEG; P[:, 1] -= STAND * LEG
    if c.get('mirror'): P[:, 0] *= -1
    Q = np.concatenate([quat(W[k] if UP[k] is None else T(W[UP[k]]) @ W[k]) for k in BONES], 1); rows.append(np.concatenate([Q, P[:, [1, 0, 2]] / 4], 1))
    go = 0
    if c.get('loop') == 1:   # the one stride that joins its own end best, starting as the left foot lands in front
        X = np.concatenate([W[k].reshape(b - a, 9) for k in ('hips', 'thL', 'shL', 'thR', 'shR', 'uaL', 'uaR')], 1); f = -W['thL'][:, 2, 1] * .44 - W['shL'][:, 2, 1] * .44; best = min(((np.linalg.norm(X[i] - X[i + m]) + np.linalg.norm(X[i + 1] - X[i + m + 1]), i, m) for i in range(4, b - a - 14) if f[i] == f[i - 4:i + 5].max() for m in range(c.get('stride', 16), min(30, b - a - i - 2))), key=lambda t: t[0]); _, i, m = best
        go = float(np.linalg.norm((P[i + m] - P[i])[[0, 2]])); R = rows.pop()[i:i + m + 5].copy(); print('   stride', i, m, 'fit %.2f' % best[0], 'speed %.1f' % (go / m * 30))
        for z in range(4): w = (z + .5) / 4; q0, q1 = R[z].copy(), R[m + z]; sg = np.sign((q0[:-3].reshape(-1, 4) * q1[:-3].reshape(-1, 4)).sum(1)); q1[:-3] *= np.repeat(sg, 4); R[z] = q0 * w + q1 * (1 - w); R[z][:-3] = (R[z][:-3].reshape(-1, 4) / np.linalg.norm(R[z][:-3].reshape(-1, 4), axis=1, keepdims=True)).ravel()
        R = R[:m]; R[:, -2:] = 0; rows.append(R[:, :]); C.append(dict(n=name, s=n, l=m, w=[], loop=1, r=1, go=round(go, 3))); n += m; continue
    sword = P * [1, 0, 1] + .95 * W['hdR'][:, :, 2] + sum(np.einsum('tij,j->ti', W[k], np.array(REST[k])) for k in ('uaR', 'faR')) + np.einsum('tij,j->ti', W['chest'], [-.17, .2, 0]); rel = sword - P * [1, 0, 1]; v = np.linalg.norm(np.gradient(sword, axis=0), axis=1) * 30; v = np.convolve(v, [.25, .5, .25], 'same')
    # the cut is the stretch where the point really crosses in front, not the quicker flick that raises it
    ok = (np.abs(np.degrees(np.arctan2(rel[:, 0], rel[:, 2]))) < 80) & (v > 4.5); best = (0, 0, 0); t = 0
    while t < len(v):
        if not ok[t]: t += 1; continue
        u = t
        while u + 1 < len(v) and ok[u + 1]: u += 1
        far = np.linalg.norm(rel[t:u + 1].max(0) - rel[t:u + 1].min(0)) * v[t:u + 1].mean(); best = max(best, (far, t, u)); t = u + 1
    _, w0, w1 = best; i = w0 + int(v[w0:w1 + 1].argmax())
    win = c.get('win') or [[int(w0), int(w1)]]; e = dict(n=name, s=n, l=b - a, w=win, loop=c.get('loop', 0), r=c.get('rate', 1)); e.update({'hit': c['hit']} if 'hit' in c else {}); C.append(e); n += b - a
    print('%-6s %-7s %3d rows, tip %4.1f m/s at %d, cuts %s, walks %.2f %.2f, hips %.2f..%.2f' % (name, c['src'], b - a, v[i], i, win, P[-1, 0], P[-1, 2], P[:, 1].min(), P[:, 1].max()))
A = np.concatenate(rows); head = json.dumps(dict(n=n, w=A.shape[1], bones=BONES, clips=C), separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 4) % 4); open(OUT, 'wb').write(len(head).to_bytes(4, 'little') + head + np.clip(np.round(A * 32767), -32767, 32767).astype('<i2').tobytes()); print(A.shape, os.path.getsize(OUT))
