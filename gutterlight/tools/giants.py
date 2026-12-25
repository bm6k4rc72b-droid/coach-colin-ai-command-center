# Gives the three standing giants bones, so their arms can reach: python -I giants.py ../titans/assets/raven assets/cast
import sys, gzip, struct, json, numpy as np
src, out = sys.argv[1:3]
def both(d): r = dict(d); [r.__setitem__(k[:-1] + 'R', ((-v[0][0], *v[0][1:]), v[1][:-1] + 'R' if v[1] in ('uaL', 'faL', 'thL', 'shL') else v[1], v[2])) for k, v in d.items() if k.endswith('L') and k[:-1] + 'R' not in d]; return r
J = {   # joint: where, parent, how thick the flesh is there
 'sumsurtr': both(dict(hips=((0, .53, -.01), None, .10), spine=((0, .60, -.01), 'hips', .10), chest=((0, .69, -.01), 'spine', .11), neck=((0, .82, 0), 'chest', .05), head=((0, .87, .02), 'neck', .07), uaL=((.175, .755, -.02), 'chest', .045), faL=((.24, .615, -.035), 'uaL', .04), hdL=((.285, .49, .03), 'faL', .03), thL=((.10, .50, 0), 'hips', .06), shL=((.14, .28, .01), 'thL', .05), ftL=((.17, .07, 0), 'shL', .05))),
 'sumskadi': both(dict(hips=((0, .50, .02), None, .16), spine=((0, .60, .02), 'hips', .09), chest=((0, .69, .02), 'spine', .08), neck=((0, .82, .07), 'chest', .04), head=((0, .86, .08), 'neck', .06), uaL=((.085, .745, .05), 'chest', .025), faL=((.145, .63, .10), 'uaL', .022), hdL=((.20, .54, .15), 'faL', .02))),
 'sumelder': both(dict(hips=((0, .50, 0), None, .14), spine=((0, .60, 0), 'hips', .10), chest=((0, .69, 0), 'spine', .10), neck=((0, .84, 0), 'chest', .05), head=((0, .88, .02), 'neck', .06), uaL=((.12, .78, 0), 'chest', .045), faL=((.19, .64, .03), 'uaL', .045), hdL=((.205, .53, .06), 'faL', .03), uaR=((-.12, .78, 0), 'chest', .045), faR=((-.185, .66, .05), 'uaR', .045), hdR=((-.207, .68, .135), 'faR', .03))) }
END = dict(hips=(0, .06, 0), head=(0, .09, .01), hdL=(-.01, -.09, .025), hdR=(.01, -.09, .025), ftL=(0, -.04, .07), ftR=(0, -.04, .07))
for k, R in J.items():
    b = gzip.open(f'{src}/{k}.bin').read(); n = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4 + n]); e = H[k]; body = b[4 + n:]
    P = np.frombuffer(body, '<u2', e['n'] * 3, e['oP']).reshape(-1, 3) / 65535 * (np.array(e['hi']) - e['lo']) + e['lo']; names = list(R); D = np.zeros((len(P), len(names)))
    for i, j in enumerate(names):
        a = np.array(R[j][0], float); kids = [q for q in names if R[q][1] == j and not q.startswith(('ua', 'th'))]; c = np.array(R[kids[0]][0], float) if kids else a + END.get(j, (0, .05, 0)); d = c - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); D[:, i] = np.maximum(np.linalg.norm(P - a - t[:, None] * d, axis=1) - R[j][2], 0)
        if j[-1] in 'LR' and len(j) == 3: D[(P[:, 0] * (1 if j[-1] == 'L' else -1)) < .01, i] = 9   # one side's bones never pull on the other
    W = 1 / (D + .012) ** 4
    if k == 'sumelder': staff = ((P[:, 0] < -.185) & (P[:, 2] > .10)) | ((P[:, 0] < -.165) & (P[:, 1] < .5) & (P[:, 2] > .055) & (P[:, 2] < .17) & (P[:, 0] < -.185)); W[staff] = 0; W[staff, names.index('hdR')] = 1
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    pad = lambda x: x + b'\0' * (-len(x) % 4); body = pad(body); e['oI'] = len(body); body = pad(body + o.astype('u1').tobytes()); e['oW'] = len(body); body = pad(body + q.astype('u1').tobytes()); e['rig'] = {j: [*map(float, R[j][0]), R[j][1]] for j in names}
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(f'{out}/{k}.bin', 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + body, 9)); print(k, len(P), 'points,', len(names), 'bones')
