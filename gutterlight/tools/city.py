# The city of Carrow Deep: one street, two rows of roofs, a prison yard and its gate. Built from code, lit once in Blender Cycles, written as three files.
#   blender -b --factory-startup --python tools/city.py -- <kit folder> <texture folder> assets [samples] [preview.jpg]
# Game frame: x right, y up, z towards where you start (you walk to -z). Metres.
import bpy, sys, os, json, math, gzip, struct, numpy as np
from mathutils import Matrix, Euler, Vector
A = sys.argv[sys.argv.index('--') + 1:]; KIT, TEX, OUT = A[:3]; SPP = int(A[3]) if len(A) > 3 else 64; PREV = A[4] if len(A) > 4 else None
pi = math.pi; R = np.random.default_rng(77); U = R.uniform; pick = lambda a: a[int(R.integers(len(a)))]
LAYERS = ['concrete_wall_006', 'concrete_wall_008', 'dirty_concrete', 'dark_brick_wall', 'factory_brick', 'damaged_plaster', 'worn_plaster_wall', 'asphalt_02', 'concrete_pavement_02', 'grey_roof_01', 'rusty_metal_02', 'metal_plate', 'corrugated_iron_02', 'rust_coarse_01', 'cobblestone_floor_08', 'box_profile_metal_sheet']; LI = {n: i for i, n in enumerate(LAYERS)}
ALB = dict(concrete_wall_006=.24, concrete_wall_008=.22, dirty_concrete=.2, dark_brick_wall=.10, factory_brick=.14, damaged_plaster=.26, worn_plaster_wall=.28, asphalt_02=.06, concrete_pavement_02=.2, grey_roof_01=.12, rusty_metal_02=.13, metal_plate=.2, corrugated_iron_02=.22, rust_coarse_01=.12, cobblestone_floor_08=.13, box_profile_metal_sheet=.2)
TEAL, ORNG, PINK, WHIT, SODI = (.03, .72, .58), (1., .24, .028), (1., .05, .30), (.72, .86, 1.), (1., .43, .10)
# ---------------------------------------------------------------- two piles: big flat things with a light map, and everything else with light at its corners
BV, BUV, BL, BC, BLM = [], [], [], [], []; charts = []    # big: vertices by quad
SV, SN, SX, SL, ST, SK = [], [], [], [], [], []; sn = 0; TI = []   # small
COL, SIGN, LAMP, SPOT, STEAM, HOOK, NAVX = [], [], [], [], [], [], []
def chart(w, h): charts.append((w, h)); return len(charts) - 1
def bq(ch, o, u, v, r, lay, sc=2.4, tint=1.0, uv0=(0, 0)):   # one flat rectangle r=(u0,v0,u1,v1) on the plane o + u*a + v*b, facing u x v
    o, u, v = map(np.asarray, (o, u, v)); a, b, c, d = r; P = [o + u * a + v * b, o + u * c + v * b, o + u * c + v * d, o + u * a + v * d]; BV.extend(P); BUV.extend([((x + uv0[0]) / sc, (y + uv0[1]) / sc) for x, y in ((a, b), (c, b), (c, d), (a, d))]); BLM.extend([(ch, a, b), (ch, c, b), (ch, c, d), (ch, a, d)]); BL.append(lay if isinstance(lay, int) else LI[lay]); BC.append(tint)
def flat(o, u, v, w, h, lay, sc=2.4, tint=1.0, cut=9): # a big rectangle, cut so the light stays right
    ch = chart(w, h); n, m = max(1, int(w // cut)), max(1, int(h // cut))
    for i in range(n):
        for j in range(m): bq(ch, o, u, v, (w * i / n, h * j / m, w * (i + 1) / n, h * (j + 1) / m), lay, sc, tint)
def small(v, n, x, t, lay, tint=1.0, kind=0):   # lay: 100+ are the kit's own pictures
    global sn; v = np.asarray(v, 'f4'); SV.append(v); SN.append(np.asarray(n, 'f4')); SX.append(np.asarray(x, 'f4')); SL.append(np.full(len(v), lay) if np.isscalar(lay) else np.asarray(lay)); ST.append(np.full(len(v), tint, 'f4') if np.isscalar(tint) else np.asarray(tint, 'f4')); SK.append(np.full(len(v), kind) if np.isscalar(kind) else np.asarray(kind)); TI.append(np.asarray(t, 'i4').reshape(-1, 3) + sn); sn += len(v)
def box(c, s, lay, rot=0, sc=1.6, tint=1.0, tilt=0, seg=1.6, kind=0, faces='xXyYzZ'):
    c = np.asarray(c, float); h = np.asarray(s, float) / 2; M = np.array((Matrix.Rotation(rot, 3, 'Y') @ Matrix.Rotation(tilt, 3, 'X'))); lay = LI[lay] if isinstance(lay, str) else lay; V, N, X, T = [], [], [], []
    for q, (ax, sg) in dict(x=(0, -1), X=(0, 1), y=(1, -1), Y=(1, 1), z=(2, -1), Z=(2, 1)).items():
        if q not in faces: continue
        a, b = [(2, 1), (0, 2), (0, 1)][ax]; na, nb = [max(1, min(24, int(round(2 * h[k] / seg)))) for k in (a, b)]; n = np.zeros(3); n[ax] = sg; k0 = len(V)
        for i in range(na + 1):
            for j in range(nb + 1): p = np.zeros(3); p[ax] = sg * h[ax]; p[a] = h[a] * (2 * i / na - 1); p[b] = h[b] * (2 * j / nb - 1); V.append(c + M @ p); N.append(M @ n); X.append(((p[a] + c[a] * .7) / sc, (p[b] + c[b] * .7) / sc))
        ea, eb = np.zeros(3), np.zeros(3); ea[a] = 1; eb[b] = 1; f = np.dot(np.cross(ea, eb), n) > 0
        for i in range(na):
            for j in range(nb): A_, B_, C_, D_ = [k0 + (i + di) * (nb + 1) + j + dj for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1))]; T += [(A_, B_, C_), (A_, C_, D_)] if f else [(A_, C_, B_), (A_, D_, C_)]
    small(V, N, X, T, lay, tint, kind)
def tube(P, r, lay, n=6, sc=.8, tint=1.0, caps=False):
    P = np.asarray(P, float); lay = LI[lay] if isinstance(lay, str) else lay; m = len(P); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; u = np.cross(d[0], [0, 1, 0] if abs(d[0][1]) < .9 else [1, 0, 0]); V, N, X, L = [], [], [], 0
    for i in range(m):
        u = u - d[i] * (u @ d[i]); u /= np.linalg.norm(u) + 1e-9; w = np.cross(d[i], u); L += np.linalg.norm(P[i] - P[i - 1]) if i else 0
        for j in range(n + 1): a = 2 * pi * j / n; k = u * math.cos(a) + w * math.sin(a); V.append(P[i] + k * (r if np.isscalar(r) else r[i])); N.append(k); X.append((j / n * max(.25, 2 * pi * (r if np.isscalar(r) else r[i]) / sc), L / sc))
    T = [];
    for i in range(m - 1):
        for j in range(n): a = i * (n + 1) + j; b = a + n + 1; T += [(a, a + 1, b + 1), (a, b + 1, b)]
    small(V, N, X, T, lay, tint)
def lathe(c, prof, lay, n=14, sc=1.6, tint=1.0):
    c = np.asarray(c, float); V, N, X, T = [], [], [], []; pr = np.asarray(prof, float); d = np.gradient(pr, axis=0); lay = LI[lay] if isinstance(lay, str) else lay; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
    for i, (r, y) in enumerate(pr):
        for j in range(n + 1): a = 2 * pi * j / n; k = np.array([math.cos(a), 0, math.sin(a)]); V.append(c + k * r + [0, y, 0]); q = k * d[i][1] + np.array([0, -d[i][0], 0]); N.append(q / (np.linalg.norm(q) + 1e-9)); X.append((j / n * round(max(1, 2 * pi * max(pr[:, 0]) / sc)), L[i] / sc))
    for i in range(len(pr) - 1):
        for j in range(n): a = i * (n + 1) + j; b = a + n + 1; T += [(a, b, b + 1), (a, b + 1, a + 1)]
    small(V, N, X, T, lay, tint)
# ---- the kit
K, KL, kind_of = {}, [], []
for i in range(4):
    z = np.load(f'{KIT}/kit{i}.npz'); l = json.load(open(f'{KIT}/lay/l{i}.json')); mp = []
    for q in l:
        j = next((j for j, k in enumerate(KL) if k['key'] == q['key']), None)
        if j is None: j = len(KL); KL.append(q)
        mp.append(j)
    for k in z.files:
        if k.endswith('/v'): v = z[k].copy(); v[:, 8] = np.array(mp)[v[:, 8].astype(int)]; K[k[:-2]] = (v, z[k[:-1] + 't'])
def put(name, p, ry=0, s=1.0, tint=1.0, col=None, lit=0, rx=0, rz=0, glass=1):   # col: None or a tag for a solid box round it
    v, t = K[name]; M = np.array(Euler((rx, ry, rz), 'YXZ').to_matrix()); s = np.asarray(s, float) * np.ones(3); V = (v[:, :3] * s) @ M.T + np.asarray(p, float); N = (v[:, 3:6] / s) @ M.T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; li = v[:, 8].astype(int); kd = np.array([4 if KL[i]['bulb'] else (glass if KL[i]['glass'] else 0) for i in li])
    small(V, N, v[:, 6:8], t, li + 100, tint, kd)
    if col is not None: lo, hi = (v[:, :3] * s).min(0), (v[:, :3] * s).max(0); c = M @ ((lo + hi) / 2) + np.asarray(p, float); COL.append([*c.round(3).tolist(), *((hi - lo) / 2).round(3).tolist(), round(ry, 4), col])
def solid(c, s, tag=0, ry=0): COL.append([*np.round(c, 3).tolist(), *(np.asarray(s, float) / 2).round(3).tolist(), round(ry, 4), tag])
def lamp(p, col, power, size=.3, d=None, name=None): LAMP.append(dict(p=[round(float(q), 2) for q in p], c=col, w=power, s=size, d=d, n=name))
def sign(text, p, ry, w, h, col, style='tube', draw=1, sub='', vert=0, power=None):   # faces +z before turning by ry
    n = np.array([math.sin(ry), 0, math.cos(ry)]); p = np.asarray(p, float); box(p - n * .09, (w + .16, h + .16, .16), 'metal_plate', ry, tint=.35, seg=9); SIGN.append(dict(t=text, p=p.round(3).tolist(), r=round(ry, 4), w=w, h=h, c=col, st=style, dr=draw, sub=sub, v=vert)); LAMP.append(dict(p=(p + n * .12).round(3).tolist(), c=col, w=(power or 16) * w * h, s=(w, h), ry=ry, n='sign%d' % (len(SIGN) - 1)))
# ---------------------------------------------------------------- facades
WIN = dict(winl=(2.22, 1.74), winm=(1.4, 1.62), wint=(2.84, 2.02), wind=(2.41, 1.74), uwin=(2.1, 2.3), uwins=(1.1, 2.3)); DOR = dict(dorr=(1.3, 2.74), dorc=(1.8, 2.3), udor=(2.1, 2.8)); LITC = [(1, .5, .16), (1, .62, .28), (.35, .8, .85), (.95, .3, .1)]
def facade(o, u, W, H, wall, trim, plan, floors, base=3.7, fh=3.25, tint=1.0, lit=.2, bay=3.0, ledge=True):
    # o: bottom left seen from outside, u: to the right along the wall; plan: what the bays of the ground floor hold
    o, u = np.asarray(o, float), np.asarray(u, float); up = np.array([0, 1., 0]); n = np.cross(u, up); ry = math.atan2(n[0], n[2]); nb = max(1, int(round(W / bay))); bw = W / nb; ch = chart(W, H); P = lambda a, b, d=0: o + u * a + up * b + n * d; hole = []
    for f in range(floors):
        y0 = 0 if f == 0 else base + (f - 1) * fh; hh = base if f == 0 else fh
        for i in range(nb):
            x0 = i * bw; what = (plan[i % len(plan)] if f == 0 else (pick(plan[-1]) if isinstance(plan[-1], (list, tuple)) else 'winl')); r = None; yb = y0
            if y0 + hh > H + .3: what = None
            if f == 0 and isinstance(what, (list, tuple)): what = None
            if what in WIN: w, h = WIN[what]; yb = y0 + (1.0 if f == 0 else .75); r = (w, h)
            elif what in DOR: r = DOR[what]
            elif what in ('shut', 'shutg'): r = (bw - .7, 2.7)
            elif what == 'dorg': r = (3.3, 2.74)
            elif what in ('shw', 'shwg'): r = (2.1, 1.85); yb = y0 + .9
            if r and (r[0] > bw - .2 or yb + r[1] > H - .3): r = None if r[0] > bw + .4 else (min(r[0], bw - .24), r[1])
            y1 = min(H, y0 + hh)
            if r is None: bq(ch, o, u, up, (x0, y0, x0 + bw, y1), wall, 2.6, tint); continue
            w, h = r; a, b = x0 + (bw - w) / 2, x0 + (bw + w) / 2; t = yb + h
            for q in ((x0, y0, a, y1), (b, y0, x0 + bw, y1), (a, y0, b, yb), (a, t, b, y1)):
                if q[2] - q[0] > .01 and q[3] - q[1] > .01: bq(ch, o, u, up, q, wall, 2.6, tint)
            D = .32; tr = LI[trim]
            for (pa, pb, nn) in ((P(a, yb), P(a, t), u), (P(b, t), P(b, yb), -u), (P(a, t), P(b, t), -up), (P(b, yb), P(a, yb), up)):
                small([pa, pb, pb - n * D, pa - n * D], [nn] * 4, [(0, 0), (np.linalg.norm(pb - pa) / 2, 0), (np.linalg.norm(pb - pa) / 2, .2), (0, .2)], [(0, 1, 2), (0, 2, 3)], tr, .8 * tint)
            c = P((a + b) / 2, yb, -.24); s = np.array([w / (K[what][0][:, 0].max() - K[what][0][:, 0].min()), h / (K[what][0][:, 1].max()), 1]); on = R.random() < (lit if f else lit * .5) and what in WIN
            put(what, c, ry, s, tint=U(.55, .95), glass=1)
            q = [P(a, yb, -D), P(b, yb, -D), P(b, t, -D), P(a, t, -D)]; lc = pick(LITC); small(q, [n] * 4, [(0, 0), (w, 0), (w, h), (0, h)], [(0, 1, 2), (0, 2, 3)], LI['metal_plate'], .12 if not on else 1, (10 + LITC.index(lc)) if on else 0)
            if on: lamp(P((a + b) / 2, yb + h / 2, .1), lc, 9 * U(.6, 1.4), (w * .8, h * .8)); LAMP[-1]['ry'] = ry
            if what in WIN: box(P((a + b) / 2, yb - .05, .07), (w + .3, .1, .26), trim, ry, tint=.8 * tint)
        if ledge and f < floors: yy = min(H, y0 + hh); box(P(W / 2, yy - .12, .09), (W, .24, .26), trim, ry, tint=.85 * tint)
    top = base + (floors - 1) * fh
    if top < H - .02: bq(ch, o, u, up, (0, top, W, H), wall, 2.6, tint)
    if ledge:
        for i in range(nb + 1): box(P(min(W - .16, max(.16, i * bw)), H / 2, .06), (.34, H, .2), trim, ry, tint=.92 * tint)
    return P, n, ry, bw, nb
def ac(P, a, b, ry, d=.02): put(pick(['ac', 'acr']), P(a, b, d), ry, 1.0, U(.6, 1))
def pipe(P, a, y0, y1, d=.16, r=.07, lay='rusty_metal_02', tint=.8):
    tube([P(a, y, d) for y in np.linspace(y0, y1, max(2, int((y1 - y0) / 1.5)))], r, lay, 7, tint=tint)
    for y in np.arange(y0 + .5, y1, 2.2): box(P(a, y, d * .5), (.24, .06, d + .1), 'metal_plate', 0 if abs(P(1, 0)[0] - P(0, 0)[0]) > .5 else pi / 2, tint=.5, seg=9)
def wire(a, b, sag=.8, r=.018, n=14): a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, n)[:, None]; P = a * (1 - t) + b * t; P[:, 1] -= sag * 4 * (t * (1 - t))[:, 0]; tube(P, r, 'metal_plate', 4, tint=.12)
def barbs(a, b, r=.22, y=.25):
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); d = (b - a) / L; s = np.cross(d, [0, 1, 0]); m = int(L * 2.6 * 9); t = np.linspace(0, 1, m); w = t * L * 2.6 * 2 * pi; tube(a + (b - a) * t[:, None] + np.outer(np.cos(w) * r + y, [0, 1, 0]) + np.outer(np.sin(w) * r, s), .008, 'metal_plate', 3, tint=.7)
    for i in np.arange(0, L, 2.0): p = a + d * i; tube([p, p + [0, .5, 0], p + [0, .62, 0] + s * .12], .02, 'rusty_metal_02', 5)
def fire(P, a, y, ry):   # two landings, a stair between, a ladder down
    for k in range(2): c = P(a, y + 3.02 * k, .0); put('feplat', c, ry, tint=.8); put('ferail', c + [0, .1, 0], ry, tint=.8); q = P(a, y + 3.02 * k + .02, .72); solid(q, (4.7, .12, 1.3) if abs(math.cos(ry)) > .5 else (1.3, .12, 4.7), 1); HOOK.append(P(a, y + 3.02 * k + .15, 1.35).round(2).tolist())
    put('festair', P(a, y + .1, .1), ry, (1, .78, 1), tint=.8); put('felad', P(a - 2.1, y - 2.4, .55), ry, (1, .42, 1), tint=.8)
# ---------------------------------------------------------------- the street
S = 7.0; Z0, Z1 = 62., -58.
flat((-S, 0, Z0), (1, 0, 0), (0, 0, -1), 2 * S, Z0 - Z1, 'asphalt_02', 3.2, 1.0, 7)
for g in (-1, 1):
    x = g * (S - 1.1); flat((x - 1.1, .16, Z0), (1, 0, 0), (0, 0, -1), 2.2, Z0 - Z1, 'concrete_pavement_02', 2.2, .9, 6); box((g * (S - 2.2) - g * .09, .08, (Z0 + Z1) / 2), (.2, .165, Z0 - Z1), 'dirty_concrete', tint=.8, seg=3); solid((x, .06, (Z0 + Z1) / 2), (2.24, .2, Z0 - Z1), 0)
solid((0, -1, -20), (90, 2, 190), 0)
LOTS = [  # side, z near you, z far, height, wall, trim, ground plan, upper windows, tint, share of lit windows
    (-1, 60, 38, 12.2, 'concrete_wall_006', 'dirty_concrete', ['shut', 'winl', 'dorr', 'shutg', 'shw', None, 'dorg'], ['winl', 'winl', 'wind', None], .9, .2),
    (-1, 34.6, 14, 9.4, 'dark_brick_wall', 'concrete_wall_008', ['shw', 'dorc', 'shutg', 'shut', 'dorr', 'shwg'], ['winm', 'winl'], 1.0, .3),
    (-1, 14, -8, 12.7, 'concrete_wall_008', 'dirty_concrete', ['dorg', 'shut', None, 'dorr', 'shutg', 'shw'], ['wint', 'wind', 'winl', None], .85, .22),
    (-1, -11.4, -32, 9.8, 'damaged_plaster', 'concrete_wall_006', ['shutg', 'dorr', 'shw', 'shut', 'dorc'], ['uwin', 'uwins', 'uwin'], .8, .3),
    (-1, -32, -58, 13.0, 'factory_brick', 'concrete_wall_008', ['dorg', None, 'shut', 'dorr', 'shw', 'winl', 'shutg'], ['wint', 'wint', 'winl'], 1.0, .18),
    (1, 60, 44, 9.8, 'factory_brick', 'concrete_wall_006', ['dorr', 'shutg', 'shw', 'dorg'], ['wint', 'winl'], .95, .25),
    (1, 44, 22, 12.9, 'concrete_wall_006', 'concrete_wall_008', ['shut', 'shwg', 'dorc', 'shut', None, 'dorr'], ['winl', 'wind', None], .9, .24),
    (1, 18.6, -2, 10.3, 'worn_plaster_wall', 'dirty_concrete', ['shw', 'dorg', 'shut', 'dorr', 'shwg'], ['uwin', 'uwins'], .62, .32),
    (1, -2, -22, 8.0, 'dark_brick_wall', 'dirty_concrete', ['shutg', 'dorr', 'shut', 'shw', None], ['winm', 'winl'], 1.0, .26),
    (1, -25.4, -42, 11.6, 'concrete_wall_008', 'dirty_concrete', ['dorr', 'shut', 'shwg', 'dorc'], ['wind', 'winl', None], .85, .22),
    (1, -42, -58, 9.2, 'damaged_plaster', 'concrete_wall_006', ['shut', 'shw', 'dorr'], ['uwin', 'uwins'], .75, .28)]
DP = 13.; F, ROOF = [], []
for li, (g, za, zb, H, wall, trim, plan, up, tint, lit) in enumerate(LOTS):
    L = za - zb; fl = 1 + int((H - 3.7 + .4) // 3.25); X = g * S
    o, u = ((X, 0, za), (0, 0, -1)) if g < 0 else ((X, 0, zb), (0, 0, 1)); F.append(facade(o, u, L, H, wall, trim, plan + [up], fl, tint=tint, lit=lit) + (L, H, g, za, zb))
    for (zz, d) in ((za, 1), (zb, -1)):   # the ends, seen from the alleys
        nx = [q for q in LOTS if q[0] == g and abs((q[2] if d > 0 else q[1]) - zz) < .5]; low = nx[0][3] if nx else 0
        if low < H - .2 and abs(zz) != 60 and zz != -58: q = (min(X, X + g * DP), low, zz); (flat(q if d > 0 else (max(X, X + g * DP), low, zz), (d, 0, 0), (0, 1, 0), DP, H - low, wall, 2.6, tint * .9, 6))
        if zz == -58: flat((max(X, X + g * DP), 0, zz), (-1, 0, 0), (0, 1, 0), DP, H, wall, 2.6, tint * .9, 6)
    x0 = min(X, X + g * DP); flat((x0, H, za), (1, 0, 0), (0, 0, -1), DP, L, 'grey_roof_01', 3.4, .9, 6); solid((X + g * DP / 2, H / 2, (za + zb) / 2), (DP, H, L), 0); ROOF.append(dict(x0=x0, x1=x0 + DP, z0=zb, z1=za, y=H, g=g))
    ph = .5   # the low wall round a roof
    for c, s in (((X - g * -.14, H + ph / 2, (za + zb) / 2), (.28, ph, L)), ((X + g * (DP - .14), H + ph / 2, (za + zb) / 2), (.28, ph, L)), ((X + g * DP / 2, H + ph / 2, za - .14), (DP - .56, ph, .28)), ((X + g * DP / 2, H + ph / 2, zb + .14), (DP - .56, ph, .28))): box(c, s, trim, tint=.85, sc=2); solid(c, s, 2)
    box((X - g * .04, H + ph + .04, (za + zb) / 2), (.46, .1, L), 'concrete_wall_006', tint=1.0)
    HOOK += [[round(X - g * .1, 2), H + .5, round(z, 2)] for z in np.arange(zb + 1.6, za - 1, 3.2)]
# street face dressing
for (P, n, ry, bw, nb, L, H, g, za, zb) in F:
    for i in range(nb + 1):
        a = i * L / nb; a = min(L - .45, max(.45, a)) + .28
        if R.random() < .55: pipe(P, a, .2, H + .4, r=pick([.05, .07, .09]), lay=pick(['rusty_metal_02', 'metal_plate', 'rust_coarse_01']), tint=pick([.35, .6, .9]))
    for i in range(nb):
        c = (i + .5) * bw
        if R.random() < .42: ac(P, c + U(-.5, .5), 3.7 + 3.25 * int(R.integers(0, max(1, int((H - 4) // 3.25)))) - .35, ry, .16)
        if R.random() < .22: put(pick(['cam', 'camb']), P(c + bw * .42, U(3.0, 3.5), .1), ry + U(-.5, .5), 1.5)
        if R.random() < .3: put('pbox', P(c + bw * .46, 1.3, .1), ry, 1.2, .8)
        if R.random() < .5: q = P(c, 3.3, .3); put('wlamp', P(c - bw * .3, 2.95, .1), ry, 1.1); lamp(P(c - bw * .3, 2.95, .45), pick([SODI, SODI, WHIT]), 14, .12)
    if L > 19: k = (nb // 2 + .5) * bw; fire(P, min(L - 3, max(3, k)), 3.75, ry)
def canopy(P, a, w, y, d, ry, lay='corrugated_iron_02', tint=.6):   # a tin roof over a door
    c = P(a, y, d / 2 - .05); box(c, (w, .05, d + .1), lay, ry, sc=1.4, tint=tint, tilt=.16, seg=1.0); solid(c, (w, .16, d) if abs(math.cos(ry)) > .5 else (d, .16, w), 1); HOOK.append(P(a, y + .1, d - .1).round(2).tolist())
    for s in (-1, 1): tube([P(a + s * w * .46, y + .75, .05), P(a + s * w * .46, y - .08, d - .1)], .02, 'rusty_metal_02', 5)
Lf = lambda i: F[i]
def at(i, a, y, d=.0): return F[i][0](a, y, d)
for i, a, w, y, d in ((0, 7.8, 5.6, 3.35, 1.9), (1, 4.6, 5.0, 3.2, 1.7), (2, 13.6, 5.8, 3.4, 2.0), (3, 8.4, 5.2, 3.3, 1.8), (4, 6, 5.5, 3.4, 1.9), (5, 6.0, 5.5, 3.3, 1.8), (6, 10, 5.6, 3.4, 1.9), (7, 9.5, 6.0, 3.3, 2.0), (8, 7.5, 5.0, 3.3, 1.7), (9, 6.0, 5.2, 3.4, 1.8), (10, 9, 5.0, 3.3, 1.8)): canopy(F[i][0], a, w, y, d, F[i][2])
# ---- names in light (all of them made up)
def wsign(i, a, y, w, h, t, col, d=.32, **k): sign(t, at(i, a, y, d), F[i][2], w, h, col, **k)
def blade(i, a, y, w, h, t, col, **k):   # stands out from the wall, read along the street
    p = at(i, a, y, .35 + w / 2); sign(t, p + np.array([0, 0, .1]), 0, w, h, col, vert=1, **k); sign(t, p - np.array([0, 0, .1]), pi, w, h, col, vert=1, draw=0, **{**k, 'power': 9})
    for yy in (-.38, .38): b = p + np.array([0, h * yy, 0]); q = at(i, a, y + h * yy, 0); tube([q, b], .035, 'rusty_metal_02', 5)
blade(0, 3.2, 7.4, 1.25, 5.2, 'TIDE HOTEL', TEAL); wsign(0, 7.8, 4.35, 5.0, .95, 'EELS & BROTH', ORNG, sub='ALL NIGHT', d=1.75); wsign(0, 17, 4.6, 3.4, .8, 'LOCKSMITH', TEAL)
wsign(1, 4.6, 4.15, 4.4, .85, 'MERCY PAWN', ORNG, d=1.5); blade(1, 14.2, 6.3, 1.0, 3.6, 'NINE KEYS', PINK); wsign(2, 13.6, 4.45, 5.2, 1.0, 'RAIN CHECK BAR', TEAL, d=1.85); blade(2, 3.4, 8.2, 1.3, 5.6, 'BATHS', ORNG)
wsign(3, 8.4, 4.3, 4.6, .9, 'DRY BEDS 9/HR', ORNG, d=1.65); blade(3, 17.6, 6.4, 1.0, 4.0, 'PHARMACY', TEAL); wsign(4, 6, 4.4, 4.8, .9, 'WARDEN SUPPLY', WHIT, d=1.75); blade(4, 17, 8.8, 1.3, 5.2, 'ARCADE', PINK)
wsign(5, 6, 4.3, 4.6, .9, 'LAMP OIL CO.', TEAL, d=1.65); blade(6, 4, 8.4, 1.25, 5.6, 'NOODLE 88', TEAL); wsign(6, 10, 4.45, 5.0, .95, 'HOT BREAD', ORNG, sub='OPEN', d=1.75); wsign(7, 9.5, 4.35, 5.4, 1.0, 'THE DROWNED BELL', ORNG, d=1.85); blade(7, 17.6, 6.6, 1.1, 4.2, 'TATTOO', PINK)
wsign(8, 7.5, 4.2, 4.2, .85, 'UMBRELLA MENDER', TEAL, d=1.55); blade(8, 15.5, 5.6, .95, 3.4, 'EXIT?', ORNG); wsign(9, 6, 4.4, 4.6, .9, 'CLOCKS & TEETH', PINK, d=1.65); blade(9, 13.6, 7.8, 1.2, 4.8, 'SLEEP', TEAL); wsign(10, 9, 4.3, 4.4, .9, 'LAST KETTLE', ORNG, d=1.65)
# lamp posts, carts, rubbish
for i, z in enumerate(np.arange(54, -56, -13.)):
    g = -1 if i % 2 else 1; p = (g * (S - 1.95), .16, z); put('lamp', p, pi / 2, 1.12, .7); solid((p[0], 2.2, z), (.24, 4.4, .24), 4); lamp((p[0], 4.05, z), SODI, 85, .22, name='post')
def heap(x, z, k=5):
    for _ in range(k): put(pick(['bag', 'bag', 'carton', 'crate', 'crateb', 'tyre', 'gas', 'canr', 'bag']), (x + U(-1, 1), .16, z + U(-1, 1)), U(0, 6.28), U(.9, 1.2), U(.5, 1))
for x, z in ((-6.1, 50), (6.0, 36), (-6.1, 24.5), (6.1, 8), (-6, -3), (6.1, -15), (-6.1, -20), (6.0, -36), (-6.1, -46), (6.1, 53)): heap(x, z, 5)
for z0, g in ((36.3, -1), (20.3, 1), (-9.7, -1), (-23.7, 1)):   # alleys
    x0, x1 = sorted((g * S, g * (S + DP))); flat((x0, 0, z0 + 1.75), (1, 0, 0), (0, 0, -1), DP, 3.5, 'cobblestone_floor_08', 2.0, .9, 6); bx = g * (S + DP); flat((bx, 0, z0 - 1.8) if g > 0 else (bx, 0, z0 + 1.8), (0, 0, 1) if g < 0 and 0 else (0, 0, 1 if g > 0 else -1), (0, 1, 0), 3.6, 13, 'dark_brick_wall', 2.6, .9); solid((bx + g * .3, 6.5, z0), (.6, 13, 3.6), 0)
    for k in range(4): heap(g * (S + 3 + k * 2.6), z0 + U(-.7, .7), 2)
    p = (g * (S + 6), 3.4, z0 + 1.6); lamp((p[0], 3.4, z0 + .9), pick([TEAL, SODI]), 40, .2); wire((g * (S + 2), 7, z0 - 1.6), (g * (S + 6), 6.6, z0 + 1.6)); wire((g * (S + 5), 8, z0 + 1.6), (g * (S + 9), 7.6, z0 - 1.6))
for n_, x, z, r in (('cart', -5.6, 47.6, 1.6), ('car', 3.6, 31, .12), ('uboxg', 6.4, 27, -pi / 2), ('ubox', -6.5, 17.6, pi / 2), ('phone', 0, 0, 0), ('car', -3.5, -14.5, pi + .1), ('hydrant', 5.1, 16.5, 0), ('hydrant', -5.1, -34, 0), ('uboxg', -6.4, -40, pi / 2), ('jersey', 1.8, -52, .1), ('jersey', -1.6, -52.4, -.12), ('jerseyb', 4.0, -51.6, .3), ('jerseyb', -4.0, -51.9, 1.2), ('wet', 2.2, 46, .5), ('cart', 5.5, -5.4, -1.5), ('drum', -4.9, 5.3, 0), ('drumb', -5.2, 6.1, 2), ('chair', 5.9, 40.6, -1.4), ('stool', 5.7, 41.6, 0), ('can', -5.2, 30.6, 0), ('can', 5.2, -28, 1), ('chest', 6.0, 12.4, 1.5)):
    if n_ != 'phone': put(n_, (x, .16 if abs(x) > S - 2.2 else 0, z), r, 1, U(.6, .95), col=3)
for z in (43, 19.5, -4, -29.5): put('manhole', (U(-2, 2), .005, z), U(0, 6), 1.1, .5); STEAM.append([round(SV[-1][:, 0].mean().item(), 2), .1, z, 1.0])
STEAM += [[-6.4, .3, 39.5, .8], [6.3, .3, 21.5, .8], [-6.3, 3.6, 52, .5], [6.3, .3, 4, .7], [-6.4, .3, -24, .7], [6.4, .3, -40, .8], [-5.6, 1.7, 47.6, .5]]
for z in np.arange(56, -56, -7.3): a = U(-.8, .8); wire((-S, U(6.4, 9), z), (S, U(6.2, 8), z + a * 3), U(.5, 1.3)); 
for z in (31, 6, -20, -44): # washing and a string of bulbs
    P0, P1 = np.array([-S, 6.6, z]), np.array([S, 6.9, z + 1]); wire(P0, P1, 1.0)
    for t in np.linspace(.12, .88, 6): p = P0 * (1 - t) + P1 * t - np.array([0, 1.0 * 4 * t * (1 - t) + .1, 0]); lathe(p, [(.001, .07), (.05, .03), (.055, -.03), (.001, -.09)], 'metal_plate', 6, tint=1); SK[-1][:] = 11; lamp(p, (1, .55, .2), 2.4, .08)
# two ways over the street
def bridge(z, y, w=2.0):
    box((0, y - .1, z), (2 * S + .4, .18, w), 'metal_plate', sc=1.2, tint=.7); solid((0, y - .1, z), (2 * S + .4, .2, w), 1); HOOK.append([0, round(y, 2), z + w / 2]); HOOK.append([0, round(y, 2), z - w / 2]); HOOK.append([-4, round(y, 2), z + w / 2]); HOOK.append([4, round(y, 2), z + w / 2])
    for g in (-1, 1):
        box((0, y - .35, z + g * (w / 2 - .06)), (2 * S + .4, .34, .1), 'rusty_metal_02', tint=.8)
        for h in (.5, 1.0): tube([(-S, y + h, z + g * w / 2), (S, y + h, z + g * w / 2)], .025, 'rusty_metal_02', 5)
        for x in np.arange(-S, S + .1, 1.75): tube([(x, y, z + g * w / 2), (x, y + 1, z + g * w / 2)], .025, 'rusty_metal_02', 5)
bridge(4, 10.35); bridge(-36, 9.9)
tube([(-S - 1, 8.7, -17), (S + 1, 8.7, -17)], .42, 'rusty_metal_02', 14, 1.6, .8); solid((0, 8.7, -17), (2 * S + 2, .74, .74), 1); HOOK += [[x, 9.1, -17] for x in (-4, 0, 4)]
# ---------------------------------------------------------------- roofs
def tank(x, y, z, r=1.5, h=2.6):
    for a in range(4): q = a * pi / 2 + .78; tube([(x + math.cos(q) * r * .8, y, z + math.sin(q) * r * .8), (x + math.cos(q) * r * .7, y + 1.7, z + math.sin(q) * r * .7)], .07, 'rusty_metal_02', 6)
    lathe((x, y + 1.7, z), [(0.01, 0), (r, .02), (r, h), (r * 1.06, h + .02), (0.02, h + .8)], 'corrugated_iron_02', 18, 1.6, .55); lathe((x, y + 1.7, z), [(r + .02, .6), (r + .05, .64), (r + .02, .7)], 'rusty_metal_02', 18); solid((x, y + 1.7 + h / 2, z), (r * 1.7, h + .3, r * 1.7), 4); HOOK.append([x, round(y + 1.7 + h, 2), z])
def mast(x, y, z, h=5):
    tube([(x, y, z), (x, y + h, z)], .05, 'rusty_metal_02', 6)
    for k in range(4): yy = y + h * (.6 + .1 * k); w = .9 - .16 * k; tube([(x - w, yy, z), (x + w, yy, z)], .015, 'metal_plate', 4, tint=.5)
    lathe((x, y + h, z), [(.001, .08), (.05, .04), (.001, 0)], 'metal_plate', 6); SK[-1][:] = 14; wire((x, y + h, z), (x + 2.4, y, z + 1), .1); wire((x, y + h, z), (x - 2, y, z - 1.4), .1)
def shed(x, y, z, w=3.2, h=2.5, d=3.0, ry=0):   # the stairhead
    box((x, y + h / 2, z), (w, h, d), 'concrete_wall_008', tint=.8, sc=2.4, seg=1); box((x, y + h + .06, z), (w + .3, .14, d + .3), 'dirty_concrete', tint=.8); solid((x, y + h / 2, z), (w, h + .2, d), 0); put('dorc', (x, y, z + d / 2 + .0), 0, (1, 1, .5), .6); put('wlamp', (x + 1.2, y + 1.9, z + d / 2), 0, 1.1); lamp((x + 1.2, y + 1.95, z + d / 2 + .35), SODI, 34, .14)
def board(x, y, z, w, h, t, col, ry=0, **k):   # a hoarding on a frame
    n = np.array([math.sin(ry), 0, math.cos(ry)]); u = np.array([math.cos(ry), 0, -math.sin(ry)]); c = np.array([x, y, z], float)
    for s in np.linspace(-.46, .46, 5): p = c + u * w * s; tube([p, p + [0, 1.4 + h, 0]], .06, 'rusty_metal_02', 6); tube([p - n * 1.5, p + [0, 1.2 + h * .6, 0]], .04, 'rusty_metal_02', 5)
    box(c + [0, 1.4 + h / 2, 0] - n * .02, (w, h, .1), 'box_profile_metal_sheet', ry, tint=.35, sc=2); sign(t, c + [0, 1.4 + h / 2, 0] + n * .18, ry, w * .94, h * .82, col, **k); solid(c + [0, 1.4 + h / 2, 0], (w, h, .3) if abs(math.cos(ry)) > .5 else (.3, h, w), 1); HOOK.append((c + [0, 1.5 + h, 0]).round(2).tolist())
def vent(x, y, z): lathe((x, y, z), [(.3, 0), (.3, .7), (.42, .74), (.46, 1.0), (.3, 1.16), (.02, 1.2)], 'corrugated_iron_02', 12, .8, .6); solid((x, y + .6, z), (.7, 1.2, .7), 4); STEAM.append([x, y + 1.2, z, .7])
def ducts(x, y, z, n=3, ry=0):
    for i in range(n): put('duct', (x + math.sin(ry) * 1.8 * i, y + .25, z + math.cos(ry) * 1.8 * i), ry, 1, .55)
    q = 1.8 * (n - 1) / 2; solid((x + math.sin(ry) * q, y + .5, z + math.cos(ry) * q), (.7, .6, 1.8 * n) if abs(math.cos(ry)) > .5 else (1.8 * n, .6, .7), 3)
r = ROOF
tank(-16, r[0]['y'], 42.5); shed(-16.5, r[0]['y'], 55); ducts(-10.6, r[0]['y'], 40.5, 2); mast(-19, r[0]['y'], 48, 6); vent(-9.4, r[0]['y'], 57); board(-19.2, r[0]['y'], 49.5, 7, 3.4, 'STAY IN. STAY DRY.', ORNG, pi / 2, st='board') if 0 else board(-19.2, r[0]['y'], 49.5, 7, 3.4, 'STAY IN. STAY DRY.', ORNG, pi / 2)
shed(-17, r[1]['y'], 30); vent(-10, r[1]['y'], 18.5); ducts(-13, r[1]['y'], 20, 3); mast(-9, r[1]['y'], 32, 5); put('statue', (-7.9, r[1]['y'] + .55, 15.4), pi / 2, 1.2, .6, col=4)
tank(-17, r[2]['y'], 9, 1.7); shed(-16, r[2]['y'], -4.6); vent(-10.5, r[2]['y'], 11); ducts(-12, r[2]['y'], -1.5, 3, pi / 2 * 0); mast(-18.5, r[2]['y'], 2, 7); board(-12, r[2]['y'], -6.8, 6.4, 3.0, 'CARROW DEEP', TEAL, 0)
shed(-16.8, r[3]['y'], -15.5); vent(-9.8, r[3]['y'], -28); ducts(-11, r[3]['y'], -20.5, 2); mast(-18, r[3]['y'], -29, 5)
tank(-16.5, r[4]['y'], -37); shed(-16.5, r[4]['y'], -53); vent(-10, r[4]['y'], -44); mast(-19, r[4]['y'], -46, 7); ducts(-11.5, r[4]['y'], -54, 2)
shed(16.6, r[5]['y'], 57); vent(10, r[5]['y'], 47); ducts(13, r[5]['y'], 50, 2); mast(18.8, r[5]['y'], 50, 5)
tank(16.8, r[6]['y'], 39.6); shed(16.5, r[6]['y'], 27); vent(9.6, r[6]['y'], 42); ducts(12, r[6]['y'], 31, 3); mast(19, r[6]['y'], 33, 6); board(19.2, r[6]['y'], 34, 7, 3.2, 'GOOD PEOPLE SLEEP', PINK, -pi / 2)
shed(16.8, r[7]['y'], 1.4); vent(10, r[7]['y'], 16.6); ducts(12.6, r[7]['y'], 9, 2); mast(18.6, r[7]['y'], 14, 5)
tank(17, r[8]['y'], -6, 1.4, 2.2); vent(9.4, r[8]['y'], -20); shed(16.8, r[8]['y'], -18.6); ducts(12, r[8]['y'], -13, 2)
shed(16.8, r[9]['y'], -28.6); vent(9.8, r[9]['y'], -40); mast(18.8, r[9]['y'], -36, 6); ducts(12, r[9]['y'], -34, 2); tank(16.8, r[10]['y'], -46.5, 1.5, 2.4); vent(10, r[10]['y'], -56); ducts(12.4, r[10]['y'], -51.5, 2)
for q in r:
    for _ in range(4): put(pick(['acr', 'crateb', 'tyre', 'bag', 'drum', 'canr']), (U(q['x0'] + 2, q['x1'] - 2), q['y'], U(q['z0'] + 1.5, q['z1'] - 1.5)), U(0, 6), 1, U(.5, .9))
# ---------------------------------------------------------------- the prison yard
YZ, YW, YE, WH = -58., 24., -104., 16.
flat((-YW, 0, YZ), (1, 0, 0), (0, 0, -1), 2 * YW, YZ - YE, 'asphalt_02', 3.2, 1.05, 8)
for g in (-1, 1):
    x = g * YW; flat((x, 0, YZ) if g < 0 else (x, 0, YE), (0, 0, -1) if g < 0 else (0, 0, 1), (0, 1, 0), YZ - YE, WH, 'concrete_wall_006', 3.2, .8, 6); solid((x + g, WH / 2, (YZ + YE) / 2), (2, WH, YZ - YE), 0)
    for z in np.arange(YZ - 4, YE, -8.): box((x - g * .5, WH / 2, z), (1.0, WH, 1.5), 'concrete_wall_008', tint=.8, sc=2.6); solid((x - g * .5, WH / 2, z), (1, WH, 1.5), 0); lamp((x - g * 1.2, 7.4, z), SODI if int(z) % 3 else TEAL, 46, .3); put('wlamp', (x - g * 1.0, 7.2, z), -g * pi / 2, 2.2); put('lampw', (x - g * 1, 5.4, z - 3.6), -g * pi / 2, 1.3)
    barbs((x + g * .2, WH, YZ), (x + g * .2, WH, YE)); flat((g * (S + DP), 0, YZ) if g > 0 else (-YW, 0, YZ), (1, 0, 0), (0, 1, 0), YW - S - DP, WH, 'concrete_wall_006', 3, .7) if 0 else None
    solid((g * (YW + S + DP) / 2, 8, YZ + .6), (YW - S - DP, 16, 1.2), 0); q = (S + DP, 0, YZ) if g > 0 else (-YW, 0, YZ); flat((q[0] + (YW - S - DP), 0, YZ), (-1, 0, 0), (0, 1, 0), YW - S - DP, WH, 'concrete_wall_006', 3, .7)
GW, GH = 6.0, 11.0   # the gate
for x0, w in ((-YW, YW - GW - 2), (GW + 2, YW - GW - 2)): flat((x0, 0, YE), (1, 0, 0), (0, 1, 0), w, WH, 'concrete_wall_006', 3.2, .8, 6)
solid((0, WH / 2, YE - 1.6), (2 * YW, WH, 2), 0); flat((-GW - 2, GH + 2, YE), (1, 0, 0), (0, 1, 0), 2 * GW + 4, WH - GH - 2, 'concrete_wall_006', 3.2, .8)
for g in (-1, 1): box((g * (GW + 1), GH / 2 + 1, YE + .5), (2, GH + 2, 2.4), 'concrete_wall_008', sc=2.6, tint=.75); box((g * (GW + 1), GH + 2.6, YE + .6), (2.5, 1.2, 2.8), 'dirty_concrete', sc=2.6, tint=.7); solid((g * (GW + 1), 7, YE + .5), (2, 14, 2.4), 0); put('statue', (g * (GW + 1), GH + 3.2, YE + .8), 0, 1.7, .6); lamp((g * (GW + 1), 6.4, YE + 2.6), ORNG, 90, .4, name='gate'); lathe((g * (GW + 1), 5.6, YE + 2.2), [(.02, 0), (.34, .1), (.4, .5), (.3, .9), (.02, 1.0)], 'metal_plate', 10); SK[-1][:] = 10
box((0, GH + 1, YE + .5), (2 * GW, 2, 2.2), 'concrete_wall_008', sc=2.6, tint=.75); solid((0, GH + 1, YE + .5), (2 * GW, 2, 2.2), 0); sign('LIGHTS OUT', (0, GH + 1.0, YE + 1.82), 0, 7.4, 1.4, ORNG, draw=0, power=12)
barbs((-YW, WH, YE), (YW, WH, YE), .28)
for x, z, r_ in ((-13, -70, .2), (12, -74, -.3), (-15, -88, 1.5), (15, -91, 1.4), (-9, -97, .1), (9.4, -97, -.1)): put(pick(['jersey', 'jerseyb']), (x, 0, z), r_, 1.2, .8, col=3)
for x, z in ((-19, -64), (19, -63), (-20, -82), (20, -80), (-18, -99), (18, -100)): heap(x, z, 4); put('drum', (x + 1.2, 0, z - 1), U(0, 6), 1, .8, col=3)
for x, z in ((-11, -66), (11, -66), (-11, -92), (11, -92)): put('lamp', (x, 0, z), 0, 1.35, .7); solid((x, 2.6, z), (.26, 5.2, .26), 4); lamp((x, 4.95, z), SODI, 150, .28, name='post')
for x, z in ((-6, -76), (5, -84), (0, -92)): put('manhole', (x, .005, z), U(0, 6), 1.2, .5); STEAM.append([x, .1, z, 1.2])
# the near end: a wall of the city, and you cannot go back
flat((S, 0, Z0 - 2), (-1, 0, 0), (0, 1, 0), 2 * S, 15, 'concrete_wall_008', 3, .8, 5); solid((0, 14, Z0 - 1.4), (2 * (S + DP), 28, 1.2), 0); sign('SECTOR 4', (0, 6.5, Z0 - 2.3), pi, 6, 1.3, TEAL, draw=0); put('irongate', (0, 0, Z0 - 2.1), pi, 1.4, .5)
# tall dark blocks behind the rooftops: only their windows show. kind 3: windows are drawn by the game
def tower(x0, x1, z0, z1, y0, y1):
    for o, u, w in (((x0, y0, z1), (1, 0, 0), x1 - x0), ((x1, y0, z0), (-1, 0, 0), x1 - x0), ((x1, y0, z1), (0, 0, -1), z1 - z0), ((x0, y0, z0), (0, 0, 1), z1 - z0)):
        o, u = np.array(o, float), np.array(u, float); n = np.cross(u, [0, 1, 0]); s = U(0, 90); m = 4
        for j in range(m): a, b = (y1 - y0) * j / m, (y1 - y0) * (j + 1) / m; small([o + [0, a, 0], o + u * w + [0, a, 0], o + u * w + [0, b, 0], o + [0, b, 0]], [n] * 4, [(s, a), (s + w, a), (s + w, b), (s, b)], [(0, 1, 2), (0, 2, 3)], LI['dirty_concrete'], .7, 3)
    box(((x0 + x1) / 2, y1 + .3, (z0 + z1) / 2), (x1 - x0 + .8, .8, z1 - z0 + .8), 'dirty_concrete', tint=.5, seg=9)
T0 = len(SV)
for g in (-1, 1):
    z = 66.
    while z > -62: w = U(9, 17); h = U(20, 40); d = U(9, 15); x = g * (S + DP + .6); tower(*sorted((x, x + g * d)), z - w, z - .6, 0, h); (mast(x + g * d / 2, h, z - w / 2, U(6, 12)) if R.random() < .7 else None); z -= w
    solid((g * (S + DP + 1.2), 22, 0), (1.2, 44, 124), 0)
for x in (-16, -5, 7, 17): tower(x - 6, x + 5, 62, 72, 0, U(24, 38))
json_sky = []
for ring, (a, b, h0, h1, n) in enumerate(((44, 80, 26, 60, 46), (90, 170, 40, 105, 60))):   # the city beyond
    for i in range(n):
        t = U(0, 2 * pi); d = U(a, b); x, z = math.cos(t) * d * 1.05, -20 + math.sin(t) * (d + 52); w = U(9, 22); h = U(h0, h1) * (.7 if abs(x) < 26 and z < 0 else 1)
        if abs(x) < 16 and z < 0: continue
        if abs(x) < 38 and -118 < z < 84: continue
        tower(x - w / 2, x + w / 2, z - w / 2, z + w / 2, 0, h)
        if ring and R.random() < .3: lathe((x, h, z), [(w * .16, 0), (w * .12, U(14, 30))], 'dirty_concrete', 10, 4, .5)   # stacks
# the Beacon: a dead lighthouse behind the gate
BX, BZ = 0, -142.
lathe((BX, 0, BZ), [(11, 0), (10.6, 6), (8.2, 7), (7.4, 30), (6.2, 52), (7.6, 54), (7.6, 57), (5.6, 58), (5.4, 60)], 'concrete_wall_008', 24, 5, .7); lathe((BX, 60, BZ), [(4.6, 0), (4.6, 7), (5.4, 7.4), (3.2, 10), (.6, 12), (.2, 19)], 'metal_plate', 16, 4, .4)
for i in range(12): a = i * pi / 6; box((BX + math.cos(a) * 7.7, 27, BZ + math.sin(a) * 7.7), (.9, 50, 1.6), 'dirty_concrete', -a, sc=4, tint=.6, seg=8)
SKYFROM = T0
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bake.py')).read())
