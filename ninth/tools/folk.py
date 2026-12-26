# Dresses the sixteen people that tools/mpfb_people.py made, and writes each one three times: near, middle and far. All clothes are original.
#   MH=/path/to/makehuman/makehuman/data blender -b --factory-startup --python tools/folk.py -- assets/crowd.bin people.npz [picture.png]
import sys, os
A_ = sys.argv[sys.argv.index('--') + 1:]; OUT_, NPZ, PIC = A_[0], A_[1], (A_ + [''])[2]; HERE_ = os.path.dirname(os.path.abspath(__file__)); FILE_ = __file__; ALL_ = sys.argv; __file__ = HERE_ + '/../../titans/tools/models.py'; sys.argv = ['x', '--', OUT_, '', 'none']
SRC_ = open(__file__).read(); exec(compile(SRC_[:SRC_.index("exec(open(HERE + '/cast.py').read())")], 'models', 'exec'))
HF = lambda n, k: ('head/head-' + n, k)
O_ = open(HERE + '/ombra.py').read(); exec(O_[O_.index('def nk('):O_.index('def fatigues(')]); S_ = open(HERE + '/strip.py').read(); exec(S_[S_.index('def shoes('):S_.index('def buttons(')])
MODELS.clear(); Z = np.load(NPZ); SKIN_, HAIR_, OUT1, SHIRT, BOT, ACC, SHOE = range(10, 17); W1 = np.ones(3); now = [0]
def on(flag, f, *a, **k):   # everything f makes is painted from the palette under that number
    n = len(B.parts); f(*a, **k)
    for p in B.parts[n:]: p['flag'] = flag; p['col'] = W1 * .78 if flag else p['col']
def make(i):
    global B
    V = Z['p%d' % i].astype(float); PE['BV'] = V * 10; PE['target'] = lambda p: (np.zeros(0, int), np.zeros((0, 3))); B = Body('ped%d' % i, 'male', {}, 0, 0, [], .75); return float(np.ptp(V[:13380, 1]))
def skin(bare, leg=.72):
    y = B.fc[:, 1]; s = (B.w('head', 'neck') > .3) | (B.w('hdL', 'hdR') > .3) | ((B.fc[:, 1] > 1.40) & (np.abs(B.fc[:, 0]) < .13))
    if 'arm' in bare: s |= B.w('faL', 'faR', 'uaL', 'uaR') > .3
    if 'leg' in bare: s |= (B.w('shL', 'shR', 'thL', 'thR', 'ftL', 'ftR') > .3) & (y < leg)
    e = B.eye; em = B.em; hd = B.kd
    def col(P, N):
        c = np.full((len(P), 3), .92); q = P - em; h = q[:, 1] > -.16; lip = np.array([B.lip[hd.find(Vector(p))[1]] if a and abs(p[0]) < .05 and -.10 < p[1] - em[1] < -.04 else 0 for p, a in zip(P, h)]); c = c * (1 - np.clip(lip * 1.6, 0, 1)[:, None] * [.18, .46, .42])
        sh = sum(gauss(P, e[k] + [0, .002, .012], .020) for k in 'LR'); c = c * (1 - .34 * sh[:, None]); red = sum(gauss(P, e[k] + [g * .018, -.040, .01], .026) for k, g in (('L', 1), ('R', -1))); c = c * (1 + red[:, None] * [.05, -.10, -.10])
        br = sum(np.exp(-((q[:, 0] - g * .034) / .017) ** 4 - ((q[:, 1] - .024 + .05 * np.abs(q[:, 0] - g * .030) ** 1.2) / .0052) ** 2) for g in (1, -1)) * (q[:, 2] > -.03); return c * (1 - .80 * np.clip(br, 0, 1)[:, None])
    col0 = col
    def col(P, N): c = col0(P, N); d = np.array([B.rim.find(Vector(p))[2] if p[1] > em[1] - .10 else 1 for p in P]) if getattr(B, 'rim', None) else np.ones(len(P)); return c * (1 - .62 * np.exp(-(d / .009) ** 2))[:, None]
    B.cut(s, W1, hem=False, **SKN); B.parts[-1]['flag'] = SKIN_; B.parts[-1]['col'] = col
    for k in 'LR':
        c = e[k]
        def ec(P, N, c=c): d = P - c; a = np.arctan2(np.hypot(d[:, 0], d[:, 1]), d[:, 2]); o = np.tile([.62, .58, .54], (len(P), 1)); o[a < .55] = [.05, .03, .02]; return o
        B.ico(.0149, tuple(c), 0x808080, 2, bind='head', rough=.15, paint=0, edge=0, ao=0); B.parts[-1].update(col=ec, flag=0, eye=1)
def hair(kind):
    if kind == 'bald': return
    f = dict(crop=(.058, .009, 0), short=(.060, .017, .006), curly=(.060, .030, .014), fade=(.064, .007, 0), long=(.058, .017, .004), bob=(.056, .020, .004), bun=(.060, .012, .002), tail=(.060, .012, .002), afro=(.056, .058, .012), grey=(.066, .012, .004))[kind]; sel = B.hairline(f[0], .024 if kind in ('long', 'bob', 'afro') else .018, -.075 if kind in ('long', 'bob') else -.055); t = B.em[1]; rm = sorted({a for e in PE['rim']([B.F[q] for q in np.nonzero(sel)[0]]) for a in e}); kd = KDTree(len(rm)); [kd.insert(Vector(B.SB[a]), a) for a in rm]; kd.balance(); edge = lambda v: sm(0, .034, np.array([kd.find(Vector(p))[2] for p in v]))   # thin at the hairline, full on top
    B.rim = kd; on(HAIR_, B.cut, sel, W1, off=lambda v: .0015 + (f[1] * .4 + f[1] * .8 * sm(-.02, .075, v[:, 1] - t) + (f[1] * .5 if kind in ('long', 'bob', 'afro', 'curly') else 0)) * edge(v) + f[2] * edge(v) * np.array([noise.noise(Vector(p * (26 if kind in ('curly', 'afro') else 14))) for p in v]), smooth=2, **HAI); z = B.em[2]; J = B.J('neck')
    if kind in ('long', 'bob'):   # a fall of hair behind and beside the face
        L = .30 if kind == 'long' else .125; v, F = [], []; n, m = 25, 8
        for j in range(m):
            for q in range(n): a = pi * .5 + (pi * 1.06) * (q / (n - 1) - .5) * 2 * .78 + pi; u = j / (m - 1); w = 1 + .10 * math.sin(q * 2.1) * u; r = (.088 + .012 * math.sin(u * 2.4)) * w; b = B.J('head')[2]; y = t + .040 - (L + .012 * math.sin(q * 1.7)) * u; zz = z - .085 + math.sin(a) * r * 1.12 - .035 * u ** 2; v.append((math.cos(a) * r * (1 - .10 * u), y, zz))
        F = [[j * n + q, j * n + q + 1, (j + 1) * n + q + 1, (j + 1) * n + q] for j in range(m - 1) for q in range(n - 1)]; v = np.array(v); N = PE['normals'](v, F); c = np.array([0, 0, z - .085]); s_ = np.sign(((v - c) * N * [1, 0, 1]).sum()); F = F if s_ > 0 else [f[::-1] for f in F]; K = len(v); v2 = np.vstack([v, v - np.sign(s_) * N * .012]); F = F + [[a + K for a in f][::-1] for f in F]; on(HAIR_, B.add, v2, F, W1, bind='head' if kind == 'bob' else 'skin', **HAI)
    if kind == 'bun': on(HAIR_, B.ico, (.040, .038, .036), (0, t + .055, z - .195), 0xffffff, 2, bind='head', **HAI)
    if kind == 'tail': on(HAIR_, B.tube, [(0, t + .03, z - .178, .018), (0, t + .035, z - .215, .024), (0, t - .03, z - .235, .024), (0, t - .13, z - .225, .018), (0, t - .20, z - .215, .004)], 0xffffff, 8, bind='head', **HAI)
def jacket(lo=.90, open_=.05, coat=0, hood=0):
    y = B.fc[:, 1]; c = B.fc; front = (np.abs(c[:, 0]) < open_ * np.interp(y, [lo, 1.45], [.7, 1.3])) & (c[:, 2] > 0) & (y > lo); on(OUT1, B.cut, (y > lo) & nkfree(B, 1.12) & (B.w('hdL', 'hdR') < .35) & ~front, W1, off=.030, fold=.010, smooth=4, thick=.008, **CLO)
    if coat: on(OUT1, B.coat, W1, .97, coat, 1.16, open_=(pi / 2, .12), folds=.03, off=.034)
    if hood: on(OUT1, B.tube, [(*p, .030) for p in nk(B, 1.49, 1.16, dz=-.018)], W1, 8, sq=.8, bind='chest', cap=False, **CLO)
    else: on(OUT1, lapels, B, W1)
def skirt(y1, fl=1.2): on(BOT, B.coat, W1, 1.03, y1, fl, open_=(pi / 2, .003), folds=.05, off=.016)
def bag(): on(ACC, B.box, (.27, .22, .09), (-.27, .93, -.02), W1, rot=(0, .1, 0), bevel=.02, bind='hips', **LEAT); on(ACC, B.tube, [(-.26, 1.03, .0, .008), (-.06, 1.30, .172, .008), (.10, 1.505, .05, .008), (.06, 1.48, -.11, .008), (-.10, 1.25, -.185, .008), (-.26, 1.03, -.04, .008)], W1, 6, bind='skin', **LEAT)
def pack(): on(ACC, B.box, (.29, .40, .15), (0, 1.24, -.215), W1, taper=(.8, .8), bevel=.04, bind='chest', **LEAT); [on(ACC, B.tube, [(g * .10, 1.40, -.15, .014), (g * .115, 1.515, -.03, .014), (*(B.at(g * .11, 1.38, off=.046)), .014), (*(B.at(g * .13, 1.16, off=.046)), .012)], W1, 6, sq=.5, bind='chest', **LEAT) for g in (1, -1)]
def cap(): t = B.em[1]; on(ACC, B.cut, B.hairline(.050, .040, .010), W1, off=lambda v: .016 + .010 * sm(.0, .08, v[:, 1] - t), smooth=4, **CLO); on(ACC, B.box, (.150, .010, .10), (0, t + .055, B.em[2] + .062), W1, rot=(.16, 0, 0), bevel=.02, bind='head', **CLO)
def scarf(): on(ACC, B.tube, [(*p, .026) for p in nk(B, 1.505, 1.10)], W1, 8, bind='chest', cap=False, **CLO); on(ACC, B.tube, [(*B.at(.05, 1.46, off=.045), .024), (*B.at(.055, 1.32, off=.050), .026), (*B.at(.05, 1.18, off=.045), .022)], W1, 8, sq=.4, bind='chest', **CLO)
def beard(): t = B.em; c = B.fc - t; az = np.arctan2(np.abs(c[:, 0]), c[:, 2] + .085); lp = np.array([B.lip[f].mean() for f in B.F]); on(HAIR_, B.cut, (B.w('head', 'neck') > .7) & (c[:, 1] < np.interp(az, [0, .5, .9, 1.3], [-.060, -.052, -.035, -.005])) & (c[:, 1] > -.13) & (az < 1.3) & (lp < .12), W1, off=.006, smooth=1, **HAI)
T_ = lambda arm='long', lo=None, off=.011, f=SHIRT: on(f, top, B, W1, lo=lo or (1.0 if off < .015 else .93), arm=arm, off=off); P_n = lambda lo=.09, off=.017: on(BOT, trousers, B, W1, lo=lo, off=off); SH = lambda h=.115: on(SHOE, shoes, B, W1, W1, h)
LOOK = [   # man?, skin tones to pick from, hair, clothes
 lambda: (hair('short'), skin(''), P_n(), T_(), jacket(coat=.52), SH(), scarf()), lambda: (hair('fade'), skin(''), P_n(), T_(off=.018, f=OUT1), jacket(hood=1), SH(.13)), lambda: (hair('short'), skin(''), P_n(), T_(), jacket(), SH(), pack()), lambda: (hair('grey'), skin(''), P_n(), T_(), jacket(lo=.86), SH(), cap()),
 lambda: (hair('crop'), skin('arm'), beard(), P_n(), T_('short', off=.026, f=OUT1), SH(), bag()), lambda: (hair('curly'), skin('arm leg', .60), P_n(.52, .024), T_('short', off=.022, f=OUT1), SH()), lambda: (hair('crop'), skin(''), beard(), P_n(), T_(off=.020, f=OUT1), SH(.2), cap()), lambda: (hair('grey'), skin(''), beard(), P_n(), T_(), jacket(coat=.60), SH()),
 lambda: (hair('long'), skin('leg', .66), skirt(.60), T_(), jacket(lo=.98), SH(.09), bag()), lambda: (hair('afro'), skin(''), P_n(off=.010), T_(off=.012), jacket(lo=.98, open_=.07), SH(.2)), lambda: (hair('bob'), skin(''), P_n(off=.012), T_(), jacket(coat=.44), SH(.2), scarf()), lambda: (hair('bun'), skin('leg', .48), skirt(.42, 1.3), T_(off=.016, f=OUT1), SH(.09), bag()),
 lambda: (hair('tail'), skin('arm'), P_n(off=.007), T_('short', off=.010, f=OUT1), SH()), lambda: (hair('curly'), skin('leg', .56), skirt(.50, 1.28), T_(off=.016, f=OUT1), scarf(), SH(.09), bag()), lambda: (hair('tail'), skin(''), P_n(off=.012), T_(off=.022, f=OUT1), SH(), pack()), lambda: (hair('long'), skin(''), P_n(off=.020), T_(), jacket(coat=.70), SH(.13), bag())]
TONE = [(0, 1), (4, 5), (0, 2), (0, 1), (1, 3), (3, 4), (1, 3), (4, 5), (0, 1), (4, 5), (0, 2), (0, 1), (2, 4), (3, 5), (1, 2), (1, 3)]; GREY = (3, 7, 11)
def thin(v, f, k):   # fewer triangles, same shape
    if k > .98 or len(f) < 30: return v, f
    M = bpy.data.meshes.new('t'); M.from_pydata([tuple(map(float, q)) for q in v], [], f); M.validate(); O = bpy.data.objects.new('t', M); bpy.context.scene.collection.objects.link(O); d = O.modifiers.new('d', 'DECIMATE'); d.ratio = k; d.use_collapse_triangulate = True; E = O.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); r = np.empty(len(E.vertices) * 3); E.vertices.foreach_get('co', r); g = [list(q.vertices) for q in E.polygons]; bpy.data.objects.remove(O); bpy.data.meshes.remove(M); return r.reshape(-1, 3), g
JB = ['hips', 'spine', 'chest', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'uaR', 'faR']; TO = dict(neck='chest', head='chest', hdL='faL', hdR='faR', cp1='chest', cp2='hips', cp3='hips'); blob = b''; head = {}; al = lambda b: b + b'\0' * (-len(b) % 4); SHOW = []
import re; only = os.environ.get('ONLY'); LOD = ((5200, 'a'), (1700, 'b'), (460, 'c'))
for i in (map(int, only.split(',')) if only else range(16)):
    tall = make(i); LOOK[i](); parts = B.parts; nt = lambda f: sum(len(q) - 2 for q in f)
    for goal, tag in LOD:
        m = Mdl('ped%d%s' % (i, tag), B.rig, HPAR); m.kd, m.sw = B.kd, B.sw; wt = [nt(p['f']) * (0 if p.get('eye') and tag != 'a' else 1) for p in parts]; area = [max(1e-5, sum(np.linalg.norm(np.cross(p['v'][q[1]] - p['v'][q[0]], p['v'][q[2]] - p['v'][q[0]])) for q in p['f'])) ** .75 * (3.2 if p.get('flag') == SKIN_ else 1.4 if p.get('flag') == HAIR_ else 1) if w else 0 for p, w in zip(parts, wt)]; s = sum(area)
        for p, w, a in zip(parts, wt, area):
            if not w: continue
            v, f = thin(p['v'], p['f'], min(1, goal * a / s / w)); q = {**p, 'v': v, 'f': f, 'mat': (p['mat'][0], p.get('flag', 0) / 31, 0, 0), 'edge': 0, 'paint': .06, 'flat': 80, 'ao': 1 if tag != 'c' else 0}; m.parts.append(q)
        finish(m); o = m.o; fl = np.round(o['m'][:, 1] * 31); o['m'][:, 1] = 0; o['m'][:, 3] = fl * 8 / 255; o['i'] = np.array([JB.index(TO.get(b, b)) for b in B.b])[o['i']]; lo, hi = o['p'].min(0), o['p'].max(0); n = len(o['p']); e = dict(o=len(blob), n=n, t=len(m.t), lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), wide=False)
        blob += al(np.round((o['p'] - lo) / np.maximum(hi - lo, 1e-6) * 65535).astype('<u2').tobytes()) + al(np.round(o['n'] * 127).astype('i1').tobytes()) + al(np.round(o['c'] ** (1 / 2.2) * 255).astype('u1').tobytes()) + al(np.round(np.clip(o['m'], 0, 1) * 255).astype('u1').tobytes()); e['rig'] = {b: [*np.round(B.rig[b], 4).tolist(), HPAR[b]] for b in JB}; e.update(tall=round(min(1.92, max(1.52, tall)) / 1.78, 3), fem=int(i > 7), tone=TONE[i], grey=int(i in GREY))
        blob += al(o['i'].astype('u1').tobytes()) + al(np.round(o['w'] * 255).astype('u1').tobytes()) + al(m.t.astype('<u2').tobytes()); head[m.name] = e; SHOW.append((o, m.t, fl)); print(m.name, len(m.t), n, flush=True)
h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4); open(OUT_, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + blob, 9)); print('wrote', os.path.getsize(OUT_))
