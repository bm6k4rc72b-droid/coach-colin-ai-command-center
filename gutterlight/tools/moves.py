# Every move in Gutterlight, from recordings of real people: python -I moves.py <folder of cmu bvh> <universal animation library .gltf> <old acts.bin> out.bin
# Carnegie Mellon motion capture database (mocap.cs.cmu.edu), BVH conversion by Bruce Hahne: free to use. Universal Animation Library by Quaternius: CC0.
# One row is 1/30 s: a turn for each of 13 bones, then where the hips are (x, y, z) from where the move began.
import sys, os, json, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); T8 = here + '/../../titans/ombra/tools/'; D, GL, OLD, OUT = sys.argv[1:5]; sys.argv[1:] = [D, OUT]
exec(open(T8 + 'motion.py').read().split('rows, C = [], []')[0]); s = open(T8 + 'acts.py').read(); exec(s[s.index('def quat(R)'):s.index('P = dict(hips')])
P = dict(hips=None, spine='hips', chest='spine', thL='hips', shL='thL', ftL='shL', thR='hips', shR='thR', ftR='shR', uaL='chest', faL='uaL', uaR='chest', faR='uaR'); rows, C, n = [], [], 0
AIM = dict(jab='Hand', cross='Hand', hook='Hand', lunge='Hand', drive='Hand', front='Foot', round='Foot', roundr='Foot', push='Foot', spin='Foot', aerial='Foot', swing='Hand', chop='Hand', sweep='Hand', low='Hand', slash='Hand')
def put(name, W, a, b, tf, loop, ground, sm=1.0):   # joints in metres at 30 a second -> rows
    global n
    W = {j: smooth(p, sm) for j, p in W.items()}; hx = nz(W['LeftUpLeg'] - W['RightUpLeg']); root = (W['LeftUpLeg'] + W['RightUpLeg']) / 2; H = frame(W['Spine1'] - root, hx); Cx = nz(W['LeftArm'] - W['RightArm']); Ch = frame(W['Neck1'] - W['Spine1'], Cx)
    c = np.cross(hx[max(0, tf - 3):tf + 4].mean(0), [0, 1, 0]); hit = 0; limb = ''
    if name in AIM:   # forward is where the blow lands
        d = {S: (W[S + AIM[name]] - root)[a:b] * [1, 0, 1] for S in ('Left', 'Right')}; limb = max(d, key=lambda S: np.linalg.norm(d[S], axis=1).max()); i = int(np.linalg.norm(d[limb], axis=1).argmax()); limb, i = dict(drive=('Left', 24), push=('Right', 11), chop=('Right', 39), swing=('Right', 17), sweep=('Right', 20)).get(name, (limb, i)); hit = i; c = d[limb][i] if name not in ('chop', 'sweep', 'swing', 'slash') else c
    ya = np.full(len(root), np.arctan2(c[0], c[2])); F = rot('y', ya); q = lambda x: np.einsum('nij,nj->ni', T(F), x)
    G = {'hips': T(F) @ H, 'chest': T(F) @ Ch, 'spine': T(F) @ frame(nz(W['Spine1'] - root) + nz(W['Neck1'] - W['Spine1']), hx + Cx)}
    for S, N in (('L', 'Left'), ('R', 'Right')):
        for bn, p0, e, xh in (('th', 'UpLeg', 'Leg', H[:, :, 0]), ('sh', 'Leg', 'Foot', None), ('ua', 'Arm', 'ForeArm', Ch[:, :, 0]), ('fa', 'ForeArm', 'Hand', None)):
            x = q(xh) if xh is not None else G[('th' if bn == 'sh' else 'ua') + S] @ np.array([1., 0, 0]); G[bn + S] = frame(q(W[N + p0] - W[N + e]), x) @ REST[bn + S].T
        toe = q(W[N + 'ToeBase'] - W[N + 'Foot']); G['ft' + S] = frame(np.cross(nz(toe), G['sh' + S][:, :, 0]), G['sh' + S][:, :, 0]); fl = np.radians(16); G['ft' + S] = G['ft' + S] @ np.array([[1, 0, 0], [0, np.cos(fl), np.sin(fl)], [0, -np.sin(fl), np.cos(fl)]])
    Q = np.concatenate([quat((G[bn] if P[bn] is None else T(G[P[bn]]) @ G[bn])[a:b]) for bn in BONES], 1); r = q(root - root[a]); r[:, 1] = root[:, 1] - ground; rows.append(np.concatenate([Q, r[a:b]], 1)); C.append([name, n, b - a, loop, hit, limb[:1] + AIM.get(name, '')]); n += b - a
    print('%-11s %3d frames  hips %.2f..%.2f  travels %.2f %.2f' % (name + ' ' + limb[:1] + str(hit), b - a, r[a:b, 1].min(), r[a:b, 1].max(), r[b - 1, 0], r[b - 1, 2]))
#        name     file     from   to     loop
CMU = [('jab', '80_10', 1.12, 1.72, 0), ('cross', '80_10', 2.52, 3.10, 0), ('hook', '13_18', .62, 1.40, 0), ('lunge', '111_19', .92, 1.86, 0), ('drive', '135_09', 3.95, 4.95, 0), ('front', '113_13', 7.60, 8.75, 0), ('round', '135_07', 9.02, 10.0, 0), ('roundr', '135_07', .55, 1.65, 0),
       ('push', '141_14', 2.12, 2.75, 0), ('spin', '90_05', 1.70, 2.95, 0), ('aerial', '88_06', .24, 1.02, 0), ('swing', '124_07', 2.35, 3.95, 0), ('chop', '02_07', .30, 2.05, 0), ('sweep', '02_08', 1.35, 2.75, 0), ('low', '02_05', 9.55, 10.6, 0),
       ('flat', '90_18', .62, 1.75, 0), ('flip', '90_12', 3.95, 5.25, 0), ('face', '90_16', 2.75, 4.15, 0), ('guard', '13_17', 13.2, 15.4, 2), ('guard2', '14_01', 3.0, 6.0, 2)]
for name, f, t0, t1, loop in CMU:
    J, par, off, M = bvh(os.path.join(D, f + '.bvh')); M = M[2:]; W = world(J, par, off, M); leg = np.linalg.norm(W['LeftUpLeg'] - W['LeftLeg'], axis=1).mean() + np.linalg.norm(W['LeftLeg'] - W['LeftFoot'], axis=1).mean(); k = .883 / leg
    W = {j: smooth(p * k, 1.6)[::4] for j, p in W.items()}; g = np.percentile(np.minimum(W['LeftToeBase'][:, 1], W['RightToeBase'][:, 1]), 4); a, b = int(t0 * 30), min(int(t1 * 30), len(W['Hips'])); put(name, W, a, b, a, loop, g, .6)
# ---- the hand-keyed library, played on its own skeleton first
j = json.load(open(GL)); B = open(os.path.join(os.path.dirname(GL), j['buffers'][0]['uri']), 'rb').read()
def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; return np.frombuffer(B, '<f4', a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
def qm(q): x, y, z, w = q.T; return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(-1, 3, 3)
par = {c: i for i, nd in enumerate(j['nodes']) for c in nd.get('children', [])}; nm = {nd.get('name'): i for i, nd in enumerate(j['nodes'])}; A = {a['name']: a for a in j['animations']}
MAP = {'Hips': 'DEF-hips', 'Spine1': 'DEF-spine.002', 'Neck1': 'DEF-neck', **{S + b: 'DEF-' + c + e for S, e in (('Left', '.L'), ('Right', '.R')) for b, c in (('UpLeg', 'thigh'), ('Leg', 'shin'), ('Foot', 'foot'), ('ToeBase', 'toe'), ('Arm', 'upper_arm'), ('ForeArm', 'forearm'), ('Hand', 'hand'))}}
def ual(name, src, loop, a=0, b=None):
    an = A[src]; ch = {(c['target']['node'], c['target']['path']): an['samplers'][c['sampler']] for c in an['channels']}; end = max(acc(s['input'])[-1, 0] for s in an['samplers']); t = np.arange(0, end + 1e-4, 1 / 30); X = {}
    def track(i, path, d):
        s = ch.get((i, path))
        if not s: return np.tile(np.array(d, float), (len(t), 1))
        k, v = acc(s['input'])[:, 0], acc(s['output']).astype(float).copy()
        if path == 'rotation':
            for q in range(1, len(v)): v[q] *= 1 if v[q] @ v[q - 1] >= 0 else -1
        o = np.stack([np.interp(t, k, v[:, c]) for c in range(v.shape[1])], 1); return nz(o) if path == 'rotation' else o
    def gl(i):
        if i not in X:
            nd = j['nodes'][i]; R = qm(track(i, 'rotation', nd.get('rotation', [0, 0, 0, 1]))); p = track(i, 'translation', nd.get('translation', [0, 0, 0]))
            if i in par: PR, pp = gl(par[i]); X[i] = (PR @ R, pp + np.einsum('nij,nj->ni', PR, p))
            else: X[i] = (R, p)
        return X[i]
    W = {k: gl(nm[v])[1] for k, v in MAP.items()}; leg = np.linalg.norm(W['LeftUpLeg'] - W['LeftLeg'], axis=1).mean() + np.linalg.norm(W['LeftLeg'] - W['LeftFoot'], axis=1).mean(); W = {k: p * .883 / leg for k, p in W.items()}
    put(name, W, int(a * 30), len(t) if b is None else int(b * 30), 0, loop, -.02, .01)
for a in (('idle', 'Idle_Loop', 1), ('walk', 'Walk_Loop', 1), ('jog', 'Jog_Fwd_Loop', 1), ('sprint', 'Sprint_Loop', 1), ('sneak', 'Crouch_Fwd_Loop', 1), ('crouch', 'Crouch_Idle_Loop', 1), ('jump', 'Jump_Start', 0), ('air', 'Jump_Loop', 1), ('land', 'Jump_Land', 0), ('hitc', 'Hit_Chest', 0), ('hith', 'Hit_Head', 0), ('death', 'Death01', 0), ('tumble', 'Roll_RM', 0), ('slash', 'Sword_Attack', 0), ('ready', 'Sword_Idle', 1), ('cast', 'Spell_Simple_Shoot', 0), ('hold', 'Spell_Simple_Idle_Loop', 1), ('aim', 'Pistol_Idle_Loop', 1), ('talk', 'Idle_Talking_Loop', 1), ('stroll', 'Walk_Formal_Loop', 1), ('hold2', 'Push_Loop', 1)): ual(*a)
# ---- rolls and getting up, already worked out for another game here
b = open(OLD, 'rb').read(); hl = int.from_bytes(b[:4], 'little'); h = json.loads(b[4:4 + hl]); X = np.frombuffer(b, '<i2', offset=4 + hl).reshape(-1, h['w']) / 32767
for nm_, s, l, lp, up in h['acts']:
    if nm_ in ('up1', 'up2', 'upback', 'kneel', 'dive'): x = X[s:s + l]; rows.append(np.concatenate([x[:, :52], np.zeros((l, 1)), x[:, 52:53], np.zeros((l, 1))], 1)); C.append([nm_, n, l, lp, 0, '']); n += l
R = np.concatenate(rows); R[:, 52:] /= 4; head = json.dumps(dict(n=n, w=55, acts=C, bones=BONES)).encode(); head += b' ' * (-(len(head) + 4) % 4); open(OUT, 'wb').write(len(head).to_bytes(4, 'little') + head + np.clip(np.round(R * 32767), -32767, 32767).astype('<i2').tobytes()); print(R.shape, os.path.getsize(OUT))
