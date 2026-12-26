# Soldiers' reactions for the game's recorded-move player: python tactics.py <folder of generated motions> <acts.bin in> <acts.bin out>
# Made from written descriptions by NVIDIA Kimodo (SOMA RP v1.1, NVIDIA Open Model License) running on a plain CPU; see titans/tools/motion/README.md.
import sys, os, json, numpy as np
D, IN, OUT = sys.argv[1:4]; here = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(here, '..', '..', 'tools', 'moves.py')).read().split('rows, C, n = [], [], 0')[0].replace("D, OUT = sys.argv[1], sys.argv[2]; here = os.path.dirname(os.path.abspath(__file__)); K = json.load(open(os.path.join(here, 'motion', 'cuts.json')))", ''); exec(src)
B13 = ['hips', 'spine', 'chest', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'uaR', 'faR']
#        name    folder  first, last row   upper body only
ACTS = [('hitL', 'ohA-1', 0, 46, 0), ('hitR', 'ohB-1', 0, 46, 0), ('hitC', 'ohC-1', 0, 48, 0), ('duck', 'odk-1', 0, 42, 0), ('scan', 'olk-1', 0, 118, 1), ('go', 'osg-1', 0, 54, 1), ('halt', 'osh-1', 0, 48, 1), ('blown', 'ofr-1', 0, 58, 0)]
b = open(IN, 'rb').read(); n0 = int.from_bytes(b[:4], 'little'); h = json.loads(b[4:4 + n0]); w = h['w']; old = np.frombuffer(b[4 + n0:], '<i2').reshape(-1, w); mine = {a[0] for a in ACTS}; keep = [a for a in h['acts'] if a[0] not in mine]; m = max(a[1] + a[2] for a in keep); rows, C = [old[:m]], keep
for name, d, a, z, up in ACTS:
    p = os.path.join(D, d)
    if not os.path.exists(p + '/root_positions.f32'): print('missing', d); continue
    L = mat(np.fromfile(p + '/local_rotations_xyzw.f32', '<f4').reshape(-1, 30, 4)); root = np.fromfile(p + '/root_positions.f32', '<f4').reshape(-1, 3).astype(float); G = np.empty_like(L)
    for j, q in enumerate(PAR): G[:, j] = L[:, j] if q < 0 else G[:, q] @ L[:, j]
    f = G[a, FROM['hips']] @ [0, 0, 1]; F = yaw(-np.arctan2(f[0], f[2])); W = {k: (F @ G[:, j] @ fit(k))[a:z] for k, j in FROM.items()}
    Q = np.concatenate([quat(W[k] if UP[k] is None else T(W[UP[k]]) @ W[k]) for k in B13], 1); hip = root[a:z, 1:2] * LEG - STAND * LEG + .90; rows.append(np.clip(np.round(np.concatenate([Q, hip], 1) * 32767), -32767, 32767).astype('<i2')); C.append([name, m, z - a, 0, up]); m += z - a; print(name, z - a, 'hip %.2f..%.2f' % (hip.min(), hip.max()))
A = np.concatenate(rows); head = json.dumps(dict(n=m, w=w, acts=C)).encode(); head += b' ' * (-(len(head) + 4) % 4); open(OUT, 'wb').write(len(head).to_bytes(4, 'little') + head + A.tobytes()); print(A.shape, os.path.getsize(OUT))
