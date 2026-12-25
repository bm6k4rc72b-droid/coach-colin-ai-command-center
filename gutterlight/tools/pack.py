# Writes the city for the browser: python -I pack.py <bake out folder> assets      (city.bin: shapes and corner light; light.webp: the light map)
import sys, os, json, gzip, struct, numpy as np
from PIL import Image
O, A = sys.argv[1:3]; m = np.load(O + '/mesh.npz'); C = json.load(open(O + '/city.json')); mt = json.load(open(O + '/metal.json')); far = int(m['far'])
MAXL = 7.0; enc = lambda L: np.round(255 * (np.clip(L, 0, MAXL) / MAXL) ** (1 / 2.4)).astype('u1')
L = np.zeros((len(m['SV']), 3), 'f4'); L[far:] = [.02, .05, .06]
if os.path.exists(O + '/bake.npz'):
    b = np.load(O + '/bake.npz'); L[:far] = b['c'][:far]; P = b['P']
    v = np.concatenate([np.round(m['SV'][:far], 3), np.round(m['SN'][:far], 1)], 1); u, inv = np.unique(v, axis=0, return_inverse=True); inv = inv.ravel(); s = np.stack([np.bincount(inv, L[:far, c]) for c in range(3)], 1) / np.bincount(inv)[:, None]; L[:far] = s[inv]   # the same corner, the same light
    k = np.array([1, 4, 6, 4, 1.]) / 16; w = (P.sum(2) > 0).astype('f4')[..., None]; Q = P * w
    for ax in (0, 1): Q = sum(np.roll(Q, i - 2, ax) * k[i] for i in range(5)); w = sum(np.roll(w, i - 2, ax) * k[i] for i in range(5))
    P = np.where(w > 1e-4, Q / np.maximum(w, 1e-4), 0)
else: P = np.full((2048, 2048, 3), .25, 'f4'); L[:far] = .25
Image.fromarray(enc(P)).save(A + '/light.webp', quality=88, method=5)
blob = b''; H = {}
def put(k, a):
    global blob; blob += b'\0' * (-len(blob) % 4); H[k] = [len(blob), int(a.size), a.dtype.str[1:]]; blob += a.tobytes()
for k, t in dict(BV='f4', BX='f4', BLm='f4', BLa='u1', BC='f4', BT='u2').items(): put(k, m[k].astype(t))
put('BN', np.round(m['BN'] * 127).astype('i1')); T = m['STr']; V = m['SV']; cz = V[T].mean(1); key = np.where(T[:, 0] >= far, 99, np.clip(np.floor((62 - cz[:, 2]) / 18), 0, 9).astype(int)); chunks = []
for q in np.unique(key):
    t = T[key == q]; u, inv = np.unique(t, return_inverse=True); v = V[u]; lo, hi = v.min(0), v.max(0); n = f'c{q}'; X = m['SX'][u]; f32 = q == 99; sl = m['SL'][u].astype(int)
    put(n + 'v', np.round((v - lo) / (hi - lo) * 65535).astype('u2')); put(n + 'n', np.pad(np.round(m['SN'][u] * 127).astype('i1'), ((0, 0), (0, 1)))); put(n + 'x', X.astype('f4') if f32 else np.round(np.clip(X, -15.9, 15.9) * 2048).astype('i2')); put(n + 'm', np.stack([sl, np.round(np.clip(m['ST'][u], 0, 1) * 255).astype(int), m['SK'][u], np.array([round(255 * mt[s - 100]) if s >= 100 else (150 if s in (10, 11, 12, 13, 15) else 0) for s in sl])], 1).astype('u1')); put(n + 'l', np.pad(enc(L[u]), ((0, 0), (0, 1)))); put(n + 't', inv.astype('u4')); chunks.append(dict(n=n, lo=lo.round(4).tolist(), hi=hi.round(4).tolist()))
C.pop('kd'); C.update(chunks=chunks, at=H, maxl=MAXL); h = json.dumps(C, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); open(A + '/city.bin', 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + blob, 9)); print('PACK', len(chunks), 'chunks', os.path.getsize(A + '/city.bin') >> 10, 'KB, light', os.path.getsize(A + '/light.webp') >> 10, 'KB')
