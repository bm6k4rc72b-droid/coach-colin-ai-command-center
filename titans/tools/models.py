# Fighters and folk of Last Assize and Faultborn: original designs. Bodies and faces start from the MakeHuman base mesh and
# targets (CC0); every garment, plate, hair strand and prop is built here in headless Blender.
#   MH=/path/to/makehuman/makehuman/data blender -b --factory-startup --python tools/models.py -- assets/x.bin '' name,name
import sys, os, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../'
SRC = open(ROOT + 'cinderwild/tools/models.py').read()
SRC = SRC.replace("c = np.tile(p['col'], (len(P), 1))", "c = np.asarray(p['col'](P, N), float) if callable(p['col']) else np.tile(p['col'], (len(P), 1))").replace("col=hexc(col) if isinstance(col, int) else np.asarray(col, float)", "col=hexc(col) if isinstance(col, int) else col if callable(col) else np.asarray(col, float)")
exec(compile(SRC[:SRC.index('heroW();')], 'cw', 'exec')); TAIL = SRC[SRC.index("blob = b''"):]; TAIL = TAIL[:TAIL.index('if PREV:')]
P_ = open(ROOT + 'tools/mifblender/models/people.py').read(); PE = {}; exec(compile(P_[:P_.index('class M:')], 'pe', 'exec'), PE); exec(compile(P_[P_.index('def normals('):P_.index('def to_bm')], 'pe', 'exec'), PE)
from mathutils.kdtree import KDTree
pbones = PE['BONES']; NBV = PE['NB']; L3 = lambda a, b, t: np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t
_bo = bones_of
def bones_of(m, V, bind):
    if bind != 'skin': return _bo(m, V, bind)
    I = np.zeros((len(V), 2), int); W = np.zeros((len(V), 2))
    for i, p in enumerate(V):
        near = m.kd.find_n(Vector(p), 4); k = np.array([1 / (d + 1e-4) for _, _, d in near]); w = (m.sw[[q for _, q, _ in near]] * (k / k.sum())[:, None]).sum(0); a = np.argsort(-w)[:2]; I[i] = a; W[i] = w[a] / (w[a].sum() + 1e-9)
    return I, W
# metal marks the shader knows: .1 skin, .15 cloth, .2 hair, .5 cracked stone that burns with anger, .8 engraved metal, .9 plain metal
SKN = dict(metal=.1, rough=.55, paint=.04, edge=.06, flat=80); CLO = dict(metal=.15, rough=.9, paint=.12, edge=.25, flat=70); HAI = dict(metal=.2, rough=.55, paint=.12, edge=.4, flat=80); LEAT = dict(rough=.62, paint=.18, edge=.6, flat=60)
MET = dict(metal=.9, rough=.3, paint=.1, edge=.5); ENG = dict(metal=.8, rough=.36, paint=.1, edge=.5); STO = dict(metal=.5, rough=.75, paint=.12, edge=.4, flat=70)
def gauss(v, c, s): return np.exp(-(np.linalg.norm(v - c, axis=1) / s) ** 2)
class Body(Mdl):
    def __init__(s, name, sex, eth, muscle, weight, face=(), curl=.9, wide=(1, 1), cape=False, head=None):
        V, P = PE['body'](sex, eth, muscle, weight, 0, face, curl); W = PE['W'].copy(); W[:, pbones.index('hdL')] = W[:, pbones.index('faL')] * PE['HAND']; W[:, pbones.index('hdR')] = W[:, pbones.index('faR')] * PE['HAND']; W[:, pbones.index('faL')] *= 1 - PE['HAND']; W[:, pbones.index('faR')] *= 1 - PE['HAND']; W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
        B, J = PE['SK']['bones'], None; w = lambda b: W[:, pbones.index(b)]
        # turn the arms and legs down to the rest pose every clip was written for
        for S, g in (('L', 1), ('R', -1)):
            for chain, dirs in ((('ua', 'fa', 'hd'), ((.42, -.95, .0), (.36, -.93, .06))), (('th', 'sh', 'ft'), ((.05, -1, .02), (.03, -1, -.05)))):
                a, b, c = [q + S for q in chain]
                for j, k, d, move in ((a, b, dirs[0], (a, b, c)), (b, c, dirs[1], (b, c))):
                    d = np.array([d[0] * g, d[1], d[2]]); d /= np.linalg.norm(d); u = P[k] - P[j]; u = u / np.linalg.norm(u); ax = np.cross(u, d); n = np.linalg.norm(ax)
                    if n < 1e-5: continue
                    R = PE['rot'](ax, math.asin(min(1, n))); wt = sum(w(q) for q in move)[:, None]; o = P[j]; V = V + (((V - o) @ R.T + o) - V) * np.clip(wt, 0, 1)
                    for q in move[1:]: P[q] = (P[q] - o) @ R.T + o
        lo = V[:NBV, 1].min(); V[:, 1] -= lo; P = {k: v - [0, lo, 0] for k, v in P.items()}; sc = np.array([wide[0], 1, wide[1]]); V = V * sc; P = {k: v * sc for k, v in P.items()}
        if head:   # an original head from tools/heads.py: the bones move, the eyes stay
            H = np.load(HERE + '/heads.npz'); eL, eR = V[14598:14670].mean(0), V[14670:14742].mean(0); em = (eL + eR) / 2; k_ = abs(eL[0] - eR[0]) / 2 / float(H['ex']); D = H[head].astype(float); D = D * k_; kd = KDTree(len(D)); [kd.insert(Vector(p * k_), i) for i, p in enumerate(H['pts'])]; kd.balance()
            for i in np.nonzero((V[:, 1] > em[1] - .20) & (np.abs(V[:, 0]) < .14))[0]:
                q = V[i] - em; n_ = kd.find_n(Vector(q), 14); w_ = np.exp(-np.array([(a[2] - n_[0][2]) / .006 for a in n_]) ** 2); d = (D[[a[1] for a in n_]] * w_[:, None]).sum(0) / w_.sum(); near = min(np.linalg.norm(V[i] - eL), np.linalg.norm(V[i] - eR)); V[i] = V[i] + d * sm(.0150, .030, near) * sm(-.195, -.125, q[1])
        r = {b: P[b] for b in pbones}; r['hips'] = r['hips'] * [0, 1, 1]
        for b, y, z in (('cp1', r['chest'][1] + .12, -.15), ('cp2', 1.0, -.22), ('cp3', .6, -.26)): r[b] = np.array([0, y, z * wide[1]])
        r = {k: r[k] for k in HUM}; super().__init__(name, r, HPAR); s.V = V; s.SB = V[:NBV]; s.F = PE['BODY']; s.sw = np.zeros((NBV, len(s.b))); [s.sw.__setitem__((slice(None), s.b.index(b)), W[:NBV, pbones.index(b)]) for b in pbones]
        s.kd = KDTree(NBV); [s.kd.insert(Vector(p), i) for i, p in enumerate(s.SB)]; s.kd.balance(); s.N = PE['normals'](s.SB, s.F); s.bv = BVHTree.FromPolygons([tuple(q) for q in s.SB], s.F)
        s.eye = {'L': V[14598:14670].mean(0), 'R': V[14670:14742].mean(0)}; s.em = (s.eye['L'] + s.eye['R']) / 2; s.top = s.SB[:, 1].max(); s.fc = np.array([s.SB[f].mean(0) for f in s.F]); s.fw = np.array([s.sw[f].mean(0) for f in s.F]); s.lip = PE['LIP'][:NBV]
    HI = {'o_spur', 'o_wolf', 'o_fang', 'o_grim', 'o_echo', 'o_raptor', 'o_lock', 'o_drift', 'o_cmd'}   # those seen up close get twice the mesh, and cloth that creases where it bends
    def add(s, v, f, col, bind=None, rough=.8, metal=0, **k):
        cloth = metal == .15 and rough >= .88; plate_ = metal in (.35, .8) or (metal == 0 and .55 < rough < .75)
        if s.name in s.HI and (cloth or plate_) and 60 <= len(f) < 12000 and not k.get('glow') and not callable(col) and np.ndim(col) < 2:
            M = bpy.data.meshes.new('t'); M.from_pydata([tuple(map(float, q)) for q in v], [], [list(map(int, q)) for q in f]); M.validate(); O = bpy.data.objects.new('t', M); bpy.context.scene.collection.objects.link(O); O.modifiers.new('s', 'SUBSURF').levels = 1; E = O.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); E.update()
            v = np.empty(len(E.vertices) * 3); E.vertices.foreach_get('co', v); v = v.reshape(-1, 3); n = np.empty(len(E.vertices) * 3); E.vertices.foreach_get('normal', n); n = n.reshape(-1, 3); f = [list(q.vertices) for q in E.polygons]; bpy.data.objects.remove(O); bpy.data.meshes.remove(M)
            if cloth: v = v + n * s.crease(v, 'skirt' if bind == 'skirt' or isinstance(bind, list) else 'body', (.45 if rough == .88 else 1) * (.35 if len(v) < 1400 else 1))[:, None]
        return super().add(v, f, col, bind=bind, rough=rough, metal=metal, **k)
    def crease(s, v, kind, k):
        J = [(s.J(b), r) for b, r in (('faL', .10), ('faR', .10), ('shL', .13), ('shR', .13), ('uaL', .11), ('uaR', .11), ('thL', .15), ('thR', .15), ('ftL', .13), ('ftR', .13), ('spine', .13), ('hdL', .07), ('hdR', .07))]; near = np.zeros(len(v))
        for c, r in J: near = np.maximum(near, np.exp(-(np.linalg.norm(v - np.asarray(c, float), axis=1) / r) ** 2))
        o = np.zeros(len(v)); F = (24, 2.6, 24) if kind == 'skirt' else (8, 27, 8)
        for i, p in enumerate(v):
            a = noise.noise(Vector((p[0] * 6, p[1] * 5, p[2] * 6 + 9))); q = Vector((p[0] * F[0] + a * 1.2, p[1] * F[1] + (p[0] * 16 if kind == 'body' else 0) + a * 2.4, p[2] * F[2])); r = 1 - abs(noise.noise(q)) * 2.2; o[i] = max(0, r) ** 2.2 - .35
        return o * k * (.0030 + (.0085 if kind == 'body' else .003) * near)
    def w(s, *b): return sum(s.fw[:, s.b.index(q)] for q in b)
    def cut(s, sel, col, off=0, fold=0, thick=0, smooth=0, bind='skin', hem=True, **k):   # a shell cut from the body, eased off the skin
        f = [s.F[i] for i in np.nonzero(sel)[0]]
        if not f: return
        u = sorted({e for q in f for e in q}); ix = {e: i for i, e in enumerate(u)}; v = s.SB[u].copy(); n = s.N[u]; f = [[ix[e] for e in q] for q in f]
        if smooth: v = PE['lap'](v, f, smooth, .5); n = PE['normals'](v, f)
        o = off(v) if callable(off) else off; o = np.asarray(o) if np.ndim(o) else np.full(len(v), o)
        if fold: o = o + fold * np.array([noise.noise(Vector((p[0] * 7, p[1] * 26 + p[0] * 14, p[2] * 7))) for p in v])
        v = v + n * o[:, None]
        for _ in range(10 if hem else 0):   # iron the cut edge
            r = PE['rim'](f); nb = {}; [(nb.setdefault(a, []).append(b), nb.setdefault(b, []).append(a)) for a, b in r]
            if not nb: break
            i = np.array(list(nb)); v[i] = v[i] * .4 + np.array([v[nb[q]].mean(0) for q in i]) * .6
        if thick: r = PE['rim'](f); m = len(v); v = np.vstack([v, v - n * thick]); f = f + [[a, a + m, b + m, b][::-1] for a, b in r]
        s.add(v, f, col, bind=bind, **k)
    def at(s, x, y, back=False, off=.0):   # the point on the skin seen from the front or the back
        d = -1 if not back else 1; h = s.bv.ray_cast(Vector((x, y, -d * 2)), Vector((0, 0, d)))
        if h[0] is None: h = s.bv.find_nearest(Vector((x, y, -d * .12)))
        return np.array(h[0]) + np.array(h[1]) * off
    def around(s, y, n=28, off=.01, bone=None, c=None, a0=0, a1=2 * pi):   # a loop of points on the skin at height y
        c = np.array([0, y, s.J(bone)[2] if bone else 0]) if c is None else np.asarray(c, float); P = []
        for a in np.linspace(a0, a1, n):
            d = Vector((math.sin(a), 0, math.cos(a))); h = s.bv.ray_cast(Vector(c), d, .6); P.append((np.array(h[0]) if h[0] is not None else c + np.array(d) * .12) + np.array(d) * off)
        return np.array(P)
    def ring(s, y, r, col, off=.008, c=None, bind='skin', n=32, sq=1, **k): P = s.around(y, n, off, c=c); s.tube([(*p, r) for p in P], col, 8, bind=bind, cap=False, sq=sq, **k)
    def limb(s, a, b, t): return L3(s.J(a), s.J(b), t)
    def cuff(s, a, b, t0, t1, r, col, n=18, flare=(1, 1), bulge=0, prof=None, sq=1, bind=None, **k):   # a round plate about a limb
        p, q = s.limb(a, b, t0), s.limb(a, b, t1); N = 9 if not prof else len(prof); s.tube([(*L3(p, q, i / (N - 1)), (prof[i] if prof else r * (flare[0] + (flare[1] - flare[0]) * i / (N - 1) + bulge * math.sin(pi * i / (N - 1))))) for i in range(N)], col, n, sq=sq, bind=bind or a, **k)
    # ---- skin, eyes, brows, lips
    def skin(s, base, lip=None, eye=0x4a2a12, sel=None, paint=None, brow=0x15100c, browt=1.0, glow=0, stub=0, mat=None):
        base = hexc(base); lipc = hexc(lip) if lip else base * [.80, .50, .48]; e = s.eye; hd = s.kd; lipw = s.lip; em = s.em
        def col(P, N):
            c = np.tile(base, (len(P), 1)); y = P[:, 1] - em[1]; z = P[:, 2] - em[2]; head = (P[:, 1] > em[1] - .16); lw = np.array([lipw[hd.find(Vector(p))[1]] if (h and abs(p[0]) < .05 and -.10 < p[1] - em[1] < -.04) else 0 for p, h in zip(P, head)])
            red = sum(gauss(P, e[q] + [g * .018, -.040, .01], .026) for q, g in (('L', 1), ('R', -1))) + gauss(P, em + [0, -.036, .045], .022); c = c * (1 + red[:, None] * [.10, -.10, -.10]); sh = sum(gauss(P, e[q] + [0, .002, .012], .022) for q in 'LR'); c = c * (1 - .30 * sh[:, None])
            lw = np.clip((lw - .50) * 5.0, 0, 1); ax_ = np.abs(P[:, 0]) / .025; lw = lw * np.clip((-.0610 - .0045 * ax_ ** 2 - y) / .0030, 0, 1); c = c * (1 - lw[:, None]) + lipc * lw[:, None]
            if stub: b = np.clip(1.4 * np.exp(-((y + .088) / .04) ** 2) * (z > -.07) * (N[:, 2] > -.6) - lw * 3, 0, 1) * head; c = c * (1 - stub * b[:, None] * [.55, .5, .42])
            return paint(P, N, c) if paint else c
        s.cut(np.ones(len(s.F), bool) if sel is None else sel, col, hem=False, **(mat or SKN)); s.skp = s.parts[-1]; s.lipat = lambda P: np.array([lipw[hd.find(Vector(p))[1]] if abs(p[0]) < .05 and -.10 < p[1] - em[1] < -.04 else 0 for p in P])
        for q, g in (('L', 1), ('R', -1)):
            c = e[q]; r = .0148
            def ec(P, N, c=c, g=g):
                d = P - c; a = np.arctan2(np.hypot(d[:, 0] - 0, d[:, 1] + .0006), d[:, 2]); o = np.tile(hexc(0xd6ccc2), (len(P), 1)); o[a < .47] = hexc(eye); o[(a < .47) & (a > .40)] *= .35; o[a < .20] = [.004, .004, .004]; return o
            bmx = s.ico(r, tuple(c), 0, 4, bind='head', rough=.08, paint=0, edge=0, ao=0, glow=0); s.parts[-1]['col'] = ec
            if glow: s.ico((.0066, .0066, .003), tuple(c + [0, 0, r * .92]), eye, 2, bind='head', glow=glow, paint=0, edge=0, ao=0)
            if browt:
                for i in range(130):
                    t = rng.uniform(0, 1); x = -.016 + .049 * t; y = .0165 + .0085 * math.sin(min(1, t * 1.25) * 2.0) - .004 * t + rng.uniform(-.0036, .0032) * browt * (1 - .55 * t); p = s.at(c[0] + g * x, c[1] + y, off=.0004); d = np.array([g * .008, .0035 * (1 - 1.6 * t), 0]); p2 = s.at(*(p + d)[:2], off=.0016); 
                    if np.linalg.norm(p2 - p) > .02: continue
                    s.tube([(*p, .00055 * browt), (*((p + p2) / 2 + [0, 0, .0009]), .00068 * browt), (*p2, .0002)], brow, 4, bind='head', **HAI)
            for g2 in ('helper-%s-eyelashes-%d' % (q.lower(), k) for k in (1, 2)):
                f = PE['BF'].get(g2, []); 
                if f and browt: u = sorted({i for a in f for i in a}); ix = {a: i for i, a in enumerate(u)}; s.add(s.V[u], [[ix[a] for a in w] for w in f], 0x0c0806, bind='head', **HAI)
    def hairline(s, front=.062, side=.02, nape=-.055):   # which faces of the head carry hair
        c = s.fc - s.em; az = np.arctan2(np.abs(c[:, 0]), c[:, 2] + .085); line = np.interp(az, [0, .7, 1.15, 1.45, 1.75, 2.2, pi], [front, front + .004, front - .012, side, side - .012, nape + .02, nape]); return (s.w('head', 'neck') > .7) & (c[:, 1] > line)
    def hair(s, col, sel, n=420, ln=.12, flow=(0, .3, -1), lift=.012, r=.0042, wave=.0, base=.006, drop=.6, seed=3, stick=1.0):   # tufts laid along the skull, falling at the ends
        s.cut(sel, col, off=base, smooth=1, **HAI); R = np.random.default_rng(seed); idx = np.nonzero(sel)[0]; fl = np.array(flow, float); cen = s.em + [0, .03, -.085]
        for i in R.choice(idx, n, replace=n > len(idx)):
            p = s.fc[i] + R.uniform(-.004, .004, 3); m = (p - cen); m /= np.linalg.norm(m); d = fl - m * (fl @ m); d /= np.linalg.norm(d) + 1e-6; q = p + m * base * .5; P = []; L = ln * R.uniform(.75, 1.2); ph = R.uniform(0, 6)
            for t in np.linspace(0, 1, 7):
                P.append((*(q + m * lift * math.sin(min(1, t * 1.2) * pi * .75)), r * R.uniform(.9, 1.1) * (1 - t ** 2.2) + .0005)); q = q + d * L / 6 + np.array([math.sin(ph + t * 7) * wave, 0, math.cos(ph + t * 6) * wave]); h = s.bv.find_nearest(Vector(q))
                if h[3] is not None and stick:
                    out = (q - np.array(h[0])) @ np.array(h[1])
                    if out < base * .8: q = np.array(h[0]) + np.array(h[1]) * base
                m2 = q - cen; m2 /= np.linalg.norm(m2); m = m2; d = d * (1 - .16 * drop) + np.array([0, -1, 0]) * .16 * drop * t * 2; k_ = d @ m; d -= m * k_ * (.7 if k_ < 0 else .92); d /= np.linalg.norm(d)
            if ln > .12:   # long hair parts round the face
                sd = 1 if (s.fc[i][0] or .001) > 0 else -1; P = [(x if not (z - s.em[2] > -.045 and y - s.em[1] < .052) else x + (sd * max(abs(x), .074 + .012 * abs(math.sin(y * 40))) - x) * sm(.052, .020, y - s.em[1]), y, z if not (z - s.em[2] > -.045 and y - s.em[1] < .052) else z - .030 * sm(.052, .0, y - s.em[1]), w) for x, y, z, w in P]
            s.tube(P, col, 5, sq=.6, bind='head' if ln < .2 else 'skin', **HAI)
    def beard(s, col, n=360, ln=.05, low=-.13, r=.003, wide=1.0, top=-.062):
        R = np.random.default_rng(9); c = s.fc - s.em; az = np.arctan2(np.abs(c[:, 0]), c[:, 2] + .085); lp = np.array([s.lip[f].mean() for f in s.F]); up = np.interp(az, [0, .25, .5, .9, 1.3], [top, top, -.052, -.035, -.005]); sel = (s.w('head', 'neck') > .7) & (c[:, 1] < up) & (c[:, 1] > low) & (az < 1.35 * wide) & (lp < .12) & (c[:, 2] > -.11)
        if ln < .03 and getattr(s, 'skp', None):   # a short beard is a shadow in the skin with fine hairs standing in it, never a shell
            old, em, hc = s.skp['col'], s.em, hexc(col)
            def shade(P, N):
                c = old(P, N) if callable(old) else np.tile(hexc(old), (len(P), 1)); q = P - em; a = np.arctan2(np.abs(q[:, 0]), q[:, 2] + .085); line = np.interp(a, [0, .25, .5, .9, 1.3], [-.050, -.050, -.052, -.035, -.005]); e = np.array([noise.noise(Vector((p[0] * 95, p[1] * 95, p[2] * 95))) for p in P]); k = lambda lo, hi, x: np.clip((x - lo) / (hi - lo), 0, 1); m = k(0, .012, line + e * .006 - q[:, 1]) * k(0, .02, q[:, 1] - low + e * .008) * k(1.35 * max(wide, .8), 1.2 * max(wide, .8), a) * (q[:, 2] > -.11) * (N[:, 1] < .75)
                m = m * (1 - np.clip(s.lipat(P) * 3, 0, 1)) * (.62 + .30 * e); m = np.clip(m, 0, 1)[:, None] * .97; return c * (1 - m) + (hc * .8 + c * .12) * m
            s.skp['col'] = shade; sk_ = np.asarray(old(np.array([em + [0, -.045, .06]]), np.array([[0, 0, 1.]]))[0]) if callable(old) else hexc(old); col = hc * .45 + sk_ * .30; idx = np.nonzero(sel)[0]; r = min(r, .00036); ln *= .34; n = int(n * 1.3)
        else: s.cut(sel, col, off=.003, smooth=1, **HAI); idx = np.nonzero(sel)[0]
        for i in R.choice(idx, n): p = s.fc[i]; p = np.array(s.bv.find_nearest(Vector(p + R.uniform(-.006, .006, 3)))[0]) if ln < .02 else p; f = np.array(s.N[s.F[i]]).mean(0); d = f * .5 + np.array([p[0] * 2, -1, .25]); d /= np.linalg.norm(d); L = ln * R.uniform(.6, 1.2); s.tube([(*(p + d * L * t + f * .004 * math.sin(t * pi) + [0, 0, .004 * t * t]), r * (1 - t ** 1.7) + .0004) for t in np.linspace(0, 1, 5)], col, 5, sq=.7, bind='head', **(HAI if ln > .02 else {**HAI, 'ao': 0, 'edge': 0}))
    def boots(s, col, y=.42, sole=0x1a1512, off=.012, trim=None, **k):
        k = {**LEAT, **k}; s.cut((s.fc[:, 1] < y) & (s.w('shL', 'shR', 'ftL', 'ftR') > .5), col, off=lambda v: off + .012 * sm(.10, .03, v[:, 1]), smooth=3, fold=.003, **k)
        for S, g in (('L', 1), ('R', -1)):
            f = s.J('ft' + S); v = s.SB[(s.sw[:, s.b.index('ft' + S)] > .5)]; lo, hi = v.min(0), v.max(0); s.box((hi[0] - lo[0] + .035, .035, hi[2] - lo[2] + .045), ((lo[0] + hi[0]) / 2, .012, (lo[2] + hi[2]) / 2), sole, bevel=.012, bind='ft' + S, rough=.8)
            if trim: c = s.limb('sh' + S, 'ft' + S, .5); c[1] = y; s.ring(y - .005, .012, trim, off=off + .004, c=c, n=20, bind='sh' + S, **(MET if trim != col else LEAT))
    def belt(s, y, col, buckle=None, off=.014, h=.05, r=.010, **k):
        P = s.around(y, 40, off); Q = s.around(y - h, 40, off + .002); v = np.vstack([P, Q, Q * [.97, 1, .97], P * [.97, 1, .97]]); n = 40; f = [[a * n + i, a * n + i + 1, b * n + i + 1, b * n + i] for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)) for i in range(n - 1)]; s.add(v, f, col, bind='skin', **{**LEAT, **k})
        if buckle: p = P[0] if abs(P[0][0]) < .02 else s.at(0, y); s.box((.085, .07, .02), (0, y - h / 2, P[0][2] + .012), buckle, bevel=.008, bind='hips', **ENG); s.box((.045, .034, .014), (0, y - h / 2, P[0][2] + .024), buckle, bevel=.005, bind='hips', **MET)
    def coat(s, col, y0, y1, flare=1.35, open_=(pi / 2, .35), folds=.05, off=.02, rag=0, thick=.01, trim=None, **k):   # skirts of a coat; angle pi/2 is the front
        a0, w = open_; A = np.linspace(a0 + w, a0 + 2 * pi - w, 44); T = s.around(y0, 120, off); Ta = np.unwrap(np.arctan2(T[:, 2], T[:, 0]))
        def fn(u, v):
            a = a0 + w + (2 * pi - 2 * w) * u; d = np.array([math.cos(a), 0, math.sin(a)]); i = np.argmin(np.abs(np.angle(np.exp(1j * (Ta - a))))); rr = np.hypot(T[i, 0], T[i, 2]) * (1 + (flare - 1) * v ** .85) * (1 + folds * v * math.sin(a * 9 + 1)); return (d[0] * rr, y0 + (y1 - y0) * v + (rag * v * abs(math.sin(a * 6 + 1)) if rag else 0), d[2] * rr)
        s.sheet(fn, 44, 9, col, thick=thick, bind='skirt', **{**CLO, **k})
        if trim: s.sheet(lambda u, v: tuple(np.array(fn(u, .93 + .07 * v)) * [1.012, 1, 1.012]), 44, 1, trim, thick=thick + .004, bind='skirt', **ENG)
exec(open(HERE + '/cast.py').read())
CAST = dict(tamsin=tamsin, ikelu=ikelu, bram=bram, sable=sable, assize=assize, oona=oona, bassa=bassa, isaura=isaura, garrow=garrow, ansa=ansa, suit_reef=suit_reef, suit_kiln=suit_kiln, hesk=hesk, sael=sael, tithe=tithe, folk_a=folk_a, folk_b=folk_b, pim=pim, court=court, wilds=wilds); exec(open(HERE + '/rime.py').read()); exec(open(HERE + '/ombra.py').read()); exec(open(HERE + '/arms.py').read()); exec(open(HERE + '/arms2.py').read()); exec(open(HERE + '/strip.py').read()); exec(open(HERE + '/house.py').read()); exec(open(HERE + '/winter.py').read(), dict(globals())); exec(open(HERE + '/parade.py').read(), dict(globals())); exec(open(HERE + '/war.py').read()); exec(open(HERE + '/tug.py').read()); exec(open(HERE + '/sky.py').read()); exec(open(HERE + '/lompoc_cast.py').read()); exec(open(HERE + '/fimbul.py').read()); exec(open(HERE + '/navy.py').read()); exec(open(HERE + '/wings.py').read()); exec(open(HERE + '/chase.py').read()); exec(open(HERE + '/quilt.py').read() + chr(10) + open(HERE + '/quilt2.py').read() + chr(10) + open(HERE + '/skyhouse.py').read() + chr(10) + open(HERE + '/aerie.py').read() + chr(10) + open(HERE + '/isles.py').read(), dict(globals())); MODELS.clear()
exec(open(HERE + '/gild.py').read(), dict(globals())); exec(open(HERE + '/night.py').read()); exec(open(HERE + '/marrow.py').read()); exec(open(HERE + '/stitch.py').read()); exec(open(HERE + '/stitch_kit.py').read())
for k in (ONLY or [k for k in CAST if not k.startswith(('r_', 'o_', 'f_', 'h_', 'm_', 's_'))]): CAST[k]()
exec(compile(TAIL, 'tail', 'exec')) if True else None
