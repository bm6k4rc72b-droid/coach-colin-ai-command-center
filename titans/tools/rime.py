# ---------------------------------------------------------------- Rimebrand: the Cold March. All original designs.
FR = dict(metal=.9, rough=.42, paint=.16, edge=.6); FRE = dict(metal=.8, rough=.4, paint=.14, edge=.6)
def pose(m, R):   # bake a pose into a still model: the same turns the game uses (Y, X, Z)
    finish(m); o = m.o; M = {}; loc = {}
    def rot(a): x, y, z = a; return (Matrix.Rotation(y, 4, 'Y') @ Matrix.Rotation(x, 4, 'X') @ Matrix.Rotation(z, 4, 'Z'))
    for b in m.b:
        p = m.par[b]; q = m.J(p) if p else np.zeros(3); M[b] = (M[p] if p else Matrix.Identity(4)) @ Matrix.Translation(Vector(m.J(b) - q)) @ rot(R.get(b, (0, 0, 0)))
    A = np.array([np.array(M[b] @ Matrix.Translation(-Vector(m.J(b)))) for b in m.b]); P = np.c_[o['p'], np.ones(len(o['p']))]; w = o['w'][:, None]
    f = lambda V, k: (np.einsum('nij,nj->ni', A[o['i'][:, 0]][:, :3, :k], V[:, :k]) * w + np.einsum('nij,nj->ni', A[o['i'][:, 1]][:, :3, :k], V[:, :k]) * (1 - w))
    o['p'] = f(P, 4); n = f(o['n'], 3); o['n'] = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9); m.M = M; m.rig = None; m.done = True
def fuzz(b, P, r, col, n, bind, ln=.06, seed=2, down=-.55):   # a rope of fur tufts along points
    R = np.random.default_rng(seed); P = np.asarray(P, float); d = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.r_[0, np.cumsum(d)]
    for i in range(n):
        t = R.uniform(0, s[-1]); k = min(len(d) - 1, np.searchsorted(s, t, 'right') - 1); c = P[k] + (P[k + 1] - P[k]) * (t - s[k]) / d[k]; a = R.normal(size=3); a /= np.linalg.norm(a); a[1] = abs(a[1]) * .7 - .1; p = c + a * r * .8; g = a * .8 + np.array([R.uniform(-.3, .3), down, R.uniform(-.2, .3)]); g /= np.linalg.norm(g); L = ln * R.uniform(.6, 1.3); q = p + g * L * .55 + a * .008; e = p + g * L + np.array([0, -.012, 0])
        cc = hexc(col) * R.uniform(.6, 1.25); b.tube([(*p, ln * .16), (*q, ln * .14), (*e, .001)], 0, 4, bind=bind, cap=False, **HAI); b.parts[-1]['col'] = cc
def ragcape(b, col, w0=.24, w1=.46, y1=.22, z=.02, rag=.22, seed=1, trim=None):
    R = np.random.default_rng(seed); teeth = R.uniform(0, 1, 40)
    def fn(u, v):
        a = (u - .5) * 2; k = np.interp(u * 39, np.arange(40), teeth); y = 1.50 + (y1 - 1.5) * v; ww = w0 + (w1 - w0) * v ** .8; wrap = .15 * (1 - v) * a * a; fold = (.012 + .034 * v) * math.sin(a * 13 + v * 1.5) + .012 * v * math.sin(a * 31); return (a * ww, y + rag * v ** 3 * k - .04 * a * a * (1 - v), -.165 - z - .13 * v + wrap + fold)
    b.sheet(fn, 38, 18, col, bind=['cp1', 'cp2', 'cp3'], thick=.008, **CLO)
    if trim: b.sheet(lambda u, v: tuple(np.array(fn(u, .02 + .05 * v)) + [0, 0, -.012]), 38, 1, trim, thick=.012, bind='cp1', **ENG)
def plates(b, col, trim, E=FRE, P=FR, off=.036, lames=3, sp=1.0):
    y = b.fc[:, 1]; noarm = b.w('uaL', 'uaR', 'faL', 'faR', 'hdL', 'hdR') < .2
    b.cut((y > 1.16) & (y < 1.475) & noarm, col, off=lambda v: off + .012 * np.exp(-(v[:, 0] / .035) ** 2) * (v[:, 2] > 0), smooth=8, thick=.014, **P); b.cut((y > 1.02) & (y < 1.19) & noarm, col, off=off - .010, smooth=7, thick=.012, **P)
    for i in range(3): b.ring(1.17 - i * .055, .006, trim, off=off - .002 + (.008 if i == 0 else 0), n=40, **E)
    b.tube([(*(p + [0, .012, 0]), .021) for p in b.around(1.475, 28, .046)], trim, 10, bind='chest', cap=False, **E)
    for S, g in (('L', 1), ('R', -1)):
        for k in range(lames): b.cuff('ua' + S, 'fa' + S, -.26 + k * .16, .06 + k * .16, .13, col, prof=[.03 if k == 0 else .11, .128 - .007 * k, .144 - .010 * k, .150 - .012 * k], n=22, bind='ua' + S, **P); b.cuff('ua' + S, 'fa' + S, .035 + k * .16, .062 + k * .16, .15, trim, prof=[.152 - .012 * k, .154 - .012 * k], n=22, bind='ua' + S, **E)
        b.cuff('ua' + S, 'fa' + S, .82, 1.13, .075, col, prof=[.064, .080, .086, .084, .068], n=18, bind='fa' + S, **P); c = b.limb('ua' + S, 'fa' + S, 1.0); b.lathe([(.001, .05), (.018, .03), (.030, 0)], tuple(c + [g * .070, 0, -.03]), trim, 8, rot=(0, 0, -g * 1.5), bind='fa' + S, **P)
        b.cuff('fa' + S, 'hd' + S, .10, .95, .07, col, prof=[.074, .078, .070, .060, .056, .074], n=18, **P); b.cuff('fa' + S, 'hd' + S, .88, .97, .07, trim, prof=[.070, .078], n=18, **E)
        b.cuff('th' + S, 'sh' + S, .08, .88, .1, col, prof=[.112, .118, .110, .098, .086], n=20, **P); b.cuff('sh' + S, 'ft' + S, -.12, .10, .08, trim, prof=[.05, .086, .094, .086, .05], n=16, bind='sh' + S, **P); b.cuff('sh' + S, 'ft' + S, .08, .95, .08, col, prof=[.080, .088, .084, .070, .064, .072], n=18, **P)
def helm(b, col, trim, eye, horns=0, crest=True, **k):
    e = b.em; y = e[1]; z = e[2] - .082; P = FR; N = 26; v, f = [], []; prof = [(-.158, .074), (-.120, .096), (-.060, .112), (0, .119), (.046, .119), (.088, .104), (.122, .078), (.146, .046), (.164, .010)]
    for h, r in prof:
        for i in range(N): a = i / N * 2 * pi; s = math.sin(a); c = math.cos(a); beak = .030 * max(0, c) ** 6 * (1 - max(0, h) * 5 if h > 0 else 1 + h * 1.5); v.append((s * r * .94, y + h, z + c * (r * 1.10 + beak)))
    for j in range(len(prof) - 1): f += [[j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i] for i in range(N)]
    b.add(v, f, col, bind='head', **P); F = lambda x, h: z + math.sqrt(max(0, 1 - (x / .112) ** 2)) * .130 + .030 * max(0, 1 - abs(x) / .05)
    for g in (1, -1): b.tube([(g * .014, y - .004, F(.014, 0) + .002 + .006, .0095), (g * .040, y + .002, F(.040, 0) + .006, .0115), (g * .070, y + .010, F(.070, 0) + .003, .007)], 0x05070a, 8, bind='head', sq=.8, rough=.9); b.tube([(g * .018, y - .003, F(.018, 0) + .0135, .0045), (g * .042, y + .002, F(.042, 0) + .0145, .0058), (g * .064, y + .009, F(.064, 0) + .009, .0025)], eye, 6, bind='head', glow=3.2, paint=0, edge=0, ao=0); b.tube([(g * .006, y + .024, F(.006, 0) + .008, .008), (g * .045, y + .026, F(.045, 0) + .006, .009), (g * .095, y + .044, F(.095, 0) + .004, .006)], trim, 8, bind='head', **FRE)
    b.tube([(0, y - .145, z + .118, .007), (0, y - .06, z + .156, .010), (0, y + .02, z + .160, .011), (0, y + .085, z + .118, .010), (0, y + .145, z + .040, .009), (0, y + .150, z - .04, .008), (0, y + .06, z - .125, .007)], trim, 8, bind='head', **FRE)
    for i in range(5): b.box((.004, .040, .006), ((i - 2) * .020, y - .085, F((i - 2) * .02, 0) + .000), 0x05070a, bevel=.001, bind='head', rough=.9)
    # built up like a real one: a riveted brow band, cheek plates standing off the face, a comb along the skull, lames down the neck and mail under them
    IRN = dict(metal=.9, rough=.36, paint=.18, edge=.75); X = lambda a, h, o=0: (math.sin(a) * (.119 * .94 + o), y + h, z + math.cos(a) * (.119 * 1.10 + o) + .030 * max(0, math.cos(a)) ** 6)
    b.sheet(lambda u, v: X((u - .5) * 2 * pi * .998, .066 - .034 * v + .012 * math.cos((u - .5) * 2 * pi), .005 + .003 * math.sin(v * pi)), 48, 4, trim, thick=.005, bind='head', **FRE)
    for i in range(14): a = (i + .5) / 14 * 2 * pi; q = X(a, .049 + .012 * math.cos(a), .012); b.lathe([(.001, .005), (.005, .003), (.0065, 0)], q, 0xb9b2a0, 7, rot=(pi / 2, 0, 0) if abs(math.cos(a)) > .7 else (0, math.copysign(pi / 2, math.sin(a)), 0), bind='head', **FR)
    for g in (1, -1):
        def cheek(u, v, g=g): a = g * (.42 + 1.15 * u); lo = .150 - .045 * u + .020 * math.sin(u * pi); h = -.022 + .030 * u - (lo - .022 + .030 * u) * v; k = 1 - .20 * v ** 1.7; q = X(a, h, .007 + .006 * math.sin(v * pi)); return (q[0] * k, q[1], z + (q[2] - z) * (1 - .10 * v ** 2))
        b.sheet(cheek, 14, 10, col, thick=.006, bind='head', **IRN); b.tube([(*(np.array(cheek(u, 0)) + [0, .001, 0]), .0036) for u in np.linspace(0, 1, 10)] + [(*cheek(1, v), .0036) for v in np.linspace(.1, 1, 7)] + [(*cheek(u, 1), .0036) for u in np.linspace(.92, 0, 9)] + [(*cheek(0, v), .0036) for v in np.linspace(.92, .02, 8)], trim, 6, bind='head', **FRE)
        q = X(g * 1.62, .012, .010); b.lathe([(.001, .012), (.010, .010), (.017, .005), (.020, 0)], q, trim, 14, rot=(0, g * pi / 2, 0), bind='head', **FRE)
    b.sheet(lambda u, v: ((v - .5) * .010 * (1 - .6 * math.sin(u * pi)), y + .157 * math.cos((u * 1.30 - .52) * pi / 2 * 1.25) + (.010 + .020 * math.sin(u * pi)) * (1 - abs(2 * v - 1)), z - .002 + .122 * -math.sin((u * 1.30 - .52) * pi / 2 * 1.25)), 26, 3, trim, thick=.010, bind='head', **FRE)
    for i in range(3): b.sheet(lambda u, v, i=i: (lambda a, r: (math.sin(a) * r * .98, y - .086 - .034 * i - .046 * v, z - .006 + math.cos(a) * r * 1.06))(pi + (u - .5) * 3.3, .116 + .012 * i + .030 * v ** 1.5), 26, 4, col, thick=.005, bind='head' if i < 2 else 'neck', **IRN)
    b.sheet(lambda u, v: (lambda a, r: (math.sin(a) * r, y - .135 - .10 * v - .006 * abs(math.sin(a * 9)) * v, z + .006 + math.cos(a) * r))(u * 2 * pi, .088 + .062 * v ** 1.2), 44, 8, 0x4c545c, thick=.006, bind='neck', metal=.9, rough=.55, paint=.3, edge=.3)
    if horns:
        for g in (1, -1): b.tube([(g * (.095 + .15 * math.sin(t * 1.5) * horns), y + .07 + .24 * t * t * horns, z - .01 - .10 * math.sin(t * 2.4) + .09 * t * t, .038 * (1 - t * .94)) for t in np.linspace(0, 1, 12)], 0xb8a888, 10, bind='head', rough=.6, edge=.5, jit=.05)
    return y, z
def under(b): y = b.fc[:, 1]; return (b.w('ftL', 'ftR') < .5) & (b.w('head') < .3) & ~((y > 1.06) & (y < 1.42) & (b.w('uaL', 'uaR', 'faL', 'faR') < .1))
def r_guard():   # a March guard: hoarfrost iron, wolf mantle, torn oxblood cloak
    b = Body('r_guard', 'male', CA, .8, .1, [], 1.25, (1.10, 1.08), cape=True); y = b.fc[:, 1]; b.cut(under(b), 0x2b2d33, off=.010, fold=.006, smooth=2, hem=False, **CLO); plates(b, 0x6f7a86, 0x8a6a3c); helm(b, 0x77828e, 0x8a6a3c, 0x7fd8ff)
    P = []
    for t in np.linspace(0, 1, 44): a = t * 2 * pi; xx = -.155 * math.cos(a); yy = 1.23 + .19 * math.cos(a); q = b.at(xx, yy, back=math.sin(a) < 0, off=.062) if abs(math.sin(a)) > .24 else np.array([xx * 1.26, yy, .11 * math.sin(a)]); P.append((*q, .021))
    b.tube(P, 0x33211a, 8, sq=.34, bind='skin', **LEAT)
    for t in np.linspace(.07, .43, 9): a = t * 2 * pi; q = b.at(-.155 * math.cos(a), 1.23 + .19 * math.cos(a), off=.070); b.lathe([(.001, .006), (.006, .004), (.0085, 0)], tuple(q), 0xa8854a, 8, rot=(pi / 2, 0, 0), bind='skin', **FRE)
    b.belt(1.0, 0x3a2418, 0xa8854a, off=.040, h=.075); b.coat(0x4a1f22, .98, .50, 1.5, (pi / 2, .42), .06, .036, rag=.10); b.sheet(lambda u, v: ((u - .5) * (.20 + .05 * v), .95 - .42 * v - .05 * abs(math.sin(u * 9)) * v ** 4, .19 + .05 * v - .05 * (2 * u - 1) ** 2), 14, 10, 0x5e2527, thick=.01, bind='apron', **CLO); clogs(b, 0x5e6872, 0x1a1512)
    ragcape(b, 0x5a2024); fuzz(b, [(.25, 1.44, -.02), (.19, 1.50, .06), (.08, 1.485, .125), (0, 1.47, .145), (-.08, 1.485, .125), (-.19, 1.50, .06), (-.25, 1.44, -.02), (-.16, 1.52, -.12), (0, 1.54, -.15), (.16, 1.52, -.12), (.25, 1.44, -.02)], .055, 0x8a8378, 300, 'chest', .085)
def r_captain():   # the Bridge-warden: taller, crowned in ram horn, gold gone green with cold
    b = Body('r_captain', 'male', CA, 1, .2, [], 1.25, (1.22, 1.18), cape=True); b.cut(under(b), 0x1e2026, off=.012, fold=.006, smooth=2, hem=False, **CLO); plates(b, 0x30363f, 0xb08a48, off=.044, lames=4); helm(b, 0x353b45, 0xb08a48, 0xff9a3c, horns=1.0)
    b.belt(1.0, 0x2a1b14, 0xc9a24a, off=.05, h=.09); b.coat(0x23303e, .98, .36, 1.5, (pi / 2, .40), .06, .044, rag=.14, trim=0xb08a48); b.sheet(lambda u, v: ((u - .5) * (.24 + .05 * v), .95 - .55 * v - .06 * abs(math.sin(u * 9)) * v ** 4, .215 + .05 * v - .05 * (2 * u - 1) ** 2), 14, 10, 0x2c3e52, thick=.01, bind='apron', **CLO); clogs(b, 0x30363f, 0x1a1512)
    ragcape(b, 0x1f2c3a, .28, .54, .12, .04, .3, 5, 0xb08a48); fuzz(b, [(.32, 1.45, -.02), (.24, 1.53, .06), (.10, 1.51, .15), (0, 1.48, .175), (-.10, 1.51, .15), (-.24, 1.53, .06), (-.32, 1.45, -.02), (-.2, 1.56, -.15), (0, 1.58, -.18), (.2, 1.56, -.15), (.32, 1.45, -.02)], .07, 0xd8d2c4, 420, 'chest', .11)
    for S, g in (('L', 1), ('R', -1)):
        for i in range(3): b.tube([(g * (.27 + .05 * i), 1.52 - .03 * i, -.04 + .02 * i, .020), (g * (.32 + .07 * i), 1.60 - .02 * i, -.06, .014), (g * (.35 + .09 * i), 1.70 - .05 * i, -.10, .001)], 0xb8a888, 8, bind='ua' + S, rough=.6)
def r_caller():   # a Rime-caller: hood, blind silver mask, ice grown through the sleeves
    b = Body('r_caller', 'female', CA, .1, -.4, [], .5, (1.02, 1.02), cape=True); y = b.fc[:, 1]; e = b.em; b.cut(b.w('ftL', 'ftR') < .5, 0x9aa8b4, off=.010, fold=.012, smooth=3, hem=False, **CLO); b.coat(0xaab8c4, 1.02, .06, 1.75, (pi / 2, .16), .08, .026, rag=.12, trim=0x4f7f96); b.cut((y > 1.0) & (y < 1.47) & (b.w('faL', 'faR') < .3), 0x5f7384, off=.050, smooth=16, thick=.01, fold=.004, **LEAT); b.belt(1.03, 0x3a4450, 0xc6d6de, off=.034, h=.10)
    b.lathe([(.001, .012), (.030, .008), (.060, -.002), (.072, -.030)], (0, e[1] - .012, e[2] + .040), 0xc6d6de, 20, rot=(pi / 2, 0, 0), sq=1.35, bind='head', **FR); b.tube([(0, e[1] + .07, e[2] + .038, .003), (0, e[1] - .02, e[2] + .052, .004), (0, e[1] - .09, e[2] + .038, .005)], 0x8fe4ff, 6, bind='head', glow=3)
    def hood(u, v): a = (u - .5) * 4.6; t = .10 + v * 1.9; r = .148 * math.sin(min(t, pi / 2)) + .05 * max(0, t - pi / 2) + .004 * math.sin(a * 9) * v; k = abs(u - .5) * 2; return (math.sin(a) * r, e[1] + .02 + .155 * math.cos(min(t, 2.4)) - .06 * max(0, t - 1.3) + .035 * k * (1 - v), e[2] - .075 - math.cos(a) * r * 1.12 + .055 * k ** 3 * (1 - v * .5))
    b.sheet(hood, 34, 14, 0x74879a, thick=.012, bind='head', **CLO); fuzz(b, [hood(0.02 + 0 * t, t) for t in np.linspace(.1, 1, 8)] + [hood(.98, t) for t in np.linspace(1, .1, 8)], .02, 0xe6ecf0, 130, 'head', .06)
    b.sheet(lambda u, v: (lambda a: (math.sin(a) * (.11 + .17 * v + .012 * math.sin(a * 9) * v), 1.53 - .20 * v - .05 * v * v - .03 * abs(math.sin(a * 5)) * v ** 3, -.02 + math.cos(a) * (.09 + .115 * v)))(u * 2 * pi), 48, 8, 0x74879a, thick=.010, bind='chest', **CLO)
    ragcape(b, 0x74879a, .22, .44, .14, .0, .3, 9); R = np.random.default_rng(3)
    for S, g in (('L', 1), ('R', -1)):
        b.sheet(lambda u, v: tuple(b.limb('fa' + S, 'hd' + S, .1 + .85 * v) + np.array([math.cos(u * 2 * pi), -(.10 + .30 * v) * max(0, -math.sin(u * 2 * pi)) * 1.2, math.sin(u * 2 * pi)]) * (.055 + .06 * v)), 22, 8, 0xaab8c4, thick=.008, bind=['fa' + S, 'hd' + S], **CLO)
        for i in range(9): t = R.uniform(-.1, .7); p = b.limb('ua' + S, 'fa' + S, t) + np.array([g * .04, .03, R.uniform(-.05, .05)]); d = np.array([g * R.uniform(.3, 1), R.uniform(.3, 1), R.uniform(-.5, .5)]); d = d / np.linalg.norm(d) * R.uniform(.08, .22); b.tube([(*p, .017), (*(p + d * .6), .012), (*(p + d), .0005)], 0xbfeaff, 5, bind='ua' + S, rough=.08, glow=.35, flat=10)
def r_hero():   # the Lampwarden: quilted wool, a laced leather cuirass in plates, one iron shoulder, the hood thrown back
    b = Body('r_hero', 'male', CA, .74, -.12, [], 1.1, (1.07, 1.04), cape=True); y = b.fc[:, 1]; e = b.em; W = b.w; arm = W('uaL', 'uaR', 'faL', 'faR'); IR = dict(metal=.9, rough=.38, paint=.18, edge=.7); BR = dict(metal=.95, rough=.34, paint=.14, edge=.6)
    b.skin(0xb98262, sel=W('head', 'neck') > .5, lip=0x8a5646, eye=0x3f6f7c, brow=0x2a1c14, browt=1.15, stub=.5)
    # hair: near black, going grey with frost, swept back off the brow and tied behind
    h = b.hairline(.060, .040, -.030); b.cut(b.hairline(.058, .020, -.050), 0x1c1410, off=.0025, **HAI); b.hair(0x2e2119, h, 560, .115, (.06, .10, -1), .022, .0042, wave=.004, drop=.45, base=.009, seed=21); R = np.random.default_rng(8)
    b.tube([(math.cos(t) * .022, e[1] + .030 + math.sin(t) * .024, e[2] - .184, .006) for t in np.linspace(0, 2 * pi, 14)], 0x8a6a3c, 6, bind='head', **BR)
    for i in range(18): a = R.uniform(-1, 1); q = R.uniform(.12, .22); b.tube([(a * .016, e[1] + .030 + R.uniform(-.012, .02), e[2] - .186, .007), (a * .032, e[1] + .010, e[2] - .186 - q * .35, .007), (a * .045, e[1] - q * .45, e[2] - .19 - q * .45, .005), (a * .050, e[1] - q * .95, e[2] - .19 - q * .42, .001)], 0x33251c, 5, bind='head', **HAI)
    for g in (1, -1):
        for i in range(3): b.tube([(g * (.052 + .006 * i), e[1] + .070 - .004 * i, e[2] - .004 - .012 * i, .0045), (g * (.074 + .004 * i), e[1] + .036, e[2] + .004 - .014 * i, .0045), (g * (.080 + .003 * i), e[1] - .02 - .02 * i, e[2] - .002 - .016 * i, .0032), (g * .076, e[1] - .062 - .014 * i, e[2] - .002 - .014 * i, .0008)], 0x33251c, 5, bind='head', **HAI)
    b.beard(0x2a1c14, 420, .020, -.118, .0026, 1.0)
    # quilted gambeson under everything, stitched in rows
    b.cut((W('ftL', 'ftR') < .5) & (W('head') < .3) & (y < 1.0), 0x2b2b2c, off=.012, fold=.012, smooth=3, hem=False, **CLO)
    b.cut((arm > .25) & (W('hdL', 'hdR') < .5) | ((y > .98) & (y < 1.49) & (arm <= .25) & (W('head') < .3)), 0x39424c, off=lambda v: .016 + .0045 * np.abs(np.sin(v[:, 1] * 62 + np.abs(v[:, 0]) * 30)), smooth=2, thick=.008, hem=False, **CLO)
    # the cuirass: breast, belly lames and back in boiled leather, each edge bound and riveted
    noarm = W('uaL', 'uaR', 'faL', 'faR', 'hdL', 'hdR') < .16; b.cut((y > 1.17) & (y < 1.44) & noarm, 0x382016, off=lambda v: .034 + .010 * np.exp(-(v[:, 0] / .03) ** 2) * (v[:, 2] > 0), smooth=8, thick=.014, **LEAT)
    for k in range(3): b.cut((y > 1.015 + .055 * k) & (y < 1.082 + .055 * k) & noarm, (0x2c1a12, 0x321d14, 0x382016)[k], off=.028 + .003 * k, smooth=5, thick=.012, **LEAT); b.ring(1.082 + .055 * k, .0050, 0x2a1a12, off=.041 + .003 * k, n=40, **LEAT)
    b.tube([(*(p + [0, .004, 0]), .015) for p in b.around(1.462, 30, .036)], 0x3a2418, 10, bind='chest', cap=False, sq=.8, **LEAT)
    for g in (1, -1):   # piping that follows the ribs, with rivets on it
        P = [b.at(g * (.030 + .115 * t ** .8), 1.425 - .225 * t ** 1.5, off=.058) for t in np.linspace(0, 1, 14)]; b.tube([(*p, .0048) for p in P], 0xa8854a, 6, bind='skin', **BR)
        for t in (.12, .36, .6, .84): p = b.at(g * (.052 + .110 * t), 1.40 - .225 * t ** 1.5, off=.054); b.lathe([(.001, .006), (.007, .004), (.009, 0)], tuple(p), 0xa8854a, 8, rot=(pi / 2, 0, 0), bind='skin', **BR)
    for i in range(6):   # laced up the front
        yy = 1.405 - i * .026; a, c = b.at(-.017, yy, off=.063), b.at(.017, yy - .022, off=.063); d, f = b.at(.017, yy, off=.063), b.at(-.017, yy - .022, off=.063); b.tube([(*a, .0032), (*c, .0032)], 0xb59a6c, 5, bind='chest', **CLO); b.tube([(*d, .0032), (*f, .0032)], 0xb59a6c, 5, bind='chest', **CLO)
    # one broad baldric that lies on the chest and goes round the back, a buckle, and the lamp-lens it is named for
    P = []
    for t in np.linspace(0, 1, 50): a = t * 2 * pi; xx = .150 * math.cos(a); yy = 1.235 + .185 * math.cos(a); q = b.at(xx, yy, back=math.sin(a) < 0, off=.056) if abs(math.sin(a)) > .24 else np.array([xx * 1.24, yy, .11 * math.sin(a)]); P.append((*q, .023))
    b.tube(P, 0x2e1c12, 8, sq=.32, bind='skin', **LEAT); b.box((.066, .054, .014), tuple(b.at(.052, 1.300, off=.070)), 0xa8854a, rot=(0, 0, -.85), bevel=.006, bind='chest', **BR)
    q = b.at(-.052, 1.172, off=.066); b.lathe([(.001, .010), (.016, .010), (.020, .014), (.026, .010), (.028, 0)], tuple(q), 0xa8854a, 20, rot=(pi / 2, 0, 0), bind='spine', **BR); b.lathe([(.001, .015), (.010, .013), (.016, .009)], tuple(q), 0x8fe4ff, 14, rot=(pi / 2, 0, 0), bind='spine', glow=2.2, paint=0, edge=0, ao=0)
    # iron shoulder on the left, a leather one on the right
    for k in range(4): b.cuff('uaL', 'faL', -.26 + k * .145, .05 + k * .15, .13, 0x67727d, prof=[.03 if k == 0 else .104, .122 - .007 * k, .137 - .010 * k, .142 - .012 * k], n=28, bind='uaL', **IR); b.cuff('uaL', 'faL', .024 + k * .15, .050 + k * .15, .15, 0xa8854a, prof=[.144 - .012 * k, .146 - .012 * k], n=28, bind='uaL', **BR)
    for k in range(2): b.cuff('uaR', 'faR', -.22 + k * .16, .10 + k * .17, .11, 0x4a2d1d, prof=[.03 if k == 0 else .094, .104, .114 - .006 * k, .116 - .010 * k], n=26, bind='uaR', **LEAT); b.cuff('uaR', 'faR', .085 + k * .17, .110 + k * .17, .11, 0x8a6a3c, prof=[.116 - .010 * k, .118 - .010 * k], n=26, bind='uaR', **BR)
    for S, g in (('L', 1), ('R', -1)):
        b.cuff('ua' + S, 'fa' + S, .84, 1.10, .07, 0x67727d if S == 'L' else 0x4a2d1d, prof=[.058, .073, .080, .076, .060], n=18, bind='fa' + S, **(IR if S == 'L' else LEAT))
        b.cuff('fa' + S, 'hd' + S, .16, .92, .06, 0x5c6771, prof=[.069, .070, .064, .057, .053, .058], n=26, **IR); [b.cuff('fa' + S, 'hd' + S, t, t + .05, .06, 0xa8854a, prof=[r, r + .003, r], n=26, **BR) for t, r in ((.15, .071), (.88, .059))]; [b.cuff('fa' + S, 'hd' + S, t, t + .06, .06, 0x2e1c12, prof=[r, r + .002, r], n=22, **LEAT) for t, r in ((.36, .070), (.62, .062))]
        b.cuff('th' + S, 'sh' + S, .30, .74, .1, 0x4a2d1d, prof=[.100, .106, .100, .092], n=22, **LEAT); [b.cuff('th' + S, 'sh' + S, t, t + .05, .1, 0x2e1c12, prof=[r, r + .003, r], n=22, **LEAT) for t, r in ((.38, .108), (.60, .101))]
        b.cuff('sh' + S, 'ft' + S, .02, .95, .08, 0x33241a, prof=[.082, .084, .076, .066, .062, .070], n=22, **LEAT); [b.cuff('sh' + S, 'ft' + S, t, t + .045, .08, 0x1f140d, prof=[r, r + .003, r], n=20, **LEAT) for t, r in ((.22, .086), (.44, .078), (.66, .068))]; b.cuff('sh' + S, 'ft' + S, -.12, .10, .08, 0x5c6771, prof=[.05, .086, .094, .086, .05], n=20, bind='sh' + S, **IR)
    # skirts, two belts, pouches, a rolled map, the sash end
    b.coat(0x27303a, 1.02, .40, 1.5, (pi / 2, .34), .07, .034, rag=.08, trim=0x8a6a3c); b.belt(1.03, 0x2a1a12, 0xa8854a, off=.056, h=.062); b.belt(.965, 0x3a2418, None, off=.078, h=.030)
    b.box((.085, .105, .055), (.215, .905, .060), 0x4a2f1f, rot=(0, .7, 0), bevel=.014, bind='hips', **LEAT); b.box((.090, .040, .062), (.217, .945, .062), 0x3a2418, rot=(0, .7, 0), bevel=.010, bind='hips', **LEAT); b.box((.070, .080, .045), (-.212, .915, .064), 0x3a2418, rot=(0, -.7, 0), bevel=.012, bind='hips', **LEAT); b.tube([(-.10, .955, -.195, .022), (.09, .940, -.195, .022)], 0xb9a27c, 12, bind='hips', **CLO)
    b.sheet(lambda u, v: ((u - .5) * (.13 + .05 * v) - .02, .985 - .44 * v - .05 * abs(math.sin(u * 7)) * v ** 4, .185 + .06 * v - .03 * (2 * u - 1) ** 2 + .008 * math.sin(u * 14)), 14, 12, 0x5e2a2a, thick=.008, bind='apron', **CLO)
    clogs(b, 0x33241a, 0x1a1512); ragcape(b, 0x2b2733, .23, .45, .24, .0, .2, 14, 0x8a6a3c); fuzz(b, [(.25, 1.45, -.02), (.17, 1.515, .05), (.09, 1.505, .105), (-.09, 1.505, .105), (-.17, 1.515, .05), (-.25, 1.45, -.02), (-.13, 1.53, -.13), (.13, 1.53, -.13), (.25, 1.45, -.02)], .045, 0x7a6a58, 420, 'chest', .075)
    # the hood, thrown back: two heavy rolls round the neck and a soft bag behind
    for i, (yy, r, of, c) in enumerate(((1.488, .030, .040, 0x2f2a38), (1.512, .024, .030, 0x37313f))): b.tube([(*(p + [0, .008 * math.sin(k * .8 + i * 2) + .020 * max(0, -math.cos(k / 30 * 2 * pi)) * 0, 0]), r * (1 + .16 * math.sin(k * 1.7 + i))) for k, p in enumerate(b.around(yy, 30, of))], c, 10, bind='chest', cap=False, sq=.9, jit=.05, **CLO)
    b.sheet(lambda u, v: ((u - .5) * 2 * (.135 - .075 * v ** 1.6), 1.530 - .26 * v - .02 * math.cos((u - .5) * 6), -.150 - .085 * math.sin(v * pi) * (1 - ((u - .5) * 2) ** 2) - .012 * math.sin(u * 15 + v * 4) - .045 * v), 22, 14, 0x2f2a38, thick=.010, bind='chest', **CLO)
def r_arms():
    m = Mdl('r_axe'); m.tube([(0, y, .004 * math.sin(y * 9), .018 - .002 * abs(y)) for y in np.linspace(-.55, .95, 12)], 0x4a3324, 10, **LEAT); [m.lathe([(.022, -.02), (.026, 0), (.022, .02)], (0, y, 0), 0x8a6a3c, 10, **MET) for y in (-.54, -.1, .25, .66)]
    for g in (1, -1):
        def bl(u, v, g=g): a = (v - .5) * 1.7; r = .05 + (.27 if g > 0 else .17) * u; return (0, .80 + math.sin(a) * r * (.45 + .75 * u), g * math.cos(a) * r)
        m.sheet(lambda u, v: tuple(np.array(bl(u, v)) + [.017 * (1 - u) + .001, 0, 0]), 10, 14, 0x8f9aa4, thick=.003, **ENG); m.sheet(lambda u, v: tuple(np.array(bl(u, v)) - [.017 * (1 - u) + .001, 0, 0]), 10, 14, 0x8f9aa4, thick=.003, **ENG); m.sheet(lambda u, v: bl(.94 + .08 * u, v), 1, 14, 0xe6eef4, thick=.004, **MET)
    m.tube([(0, .94, 0, .022), (0, 1.14, 0, .001)], 0xb9c4cc, 6, **MET); m.box((.05, .16, .07), (0, .80, 0), 0x5e6872, bevel=.01, **MET)
    m = Mdl('r_blade'); L = 1.02; m.add([(sx * w, y, sz * t) for y, w, t in ((.14, .030, .010), (.5, .027, .009), (.95, .022, .007), (L + .12, .0005, .001)) for sx, sz in ((1, 0), (.35, 1), (-.35, 1), (-1, 0), (-.35, -1), (.35, -1))], [[j * 6 + i, j * 6 + (i + 1) % 6, (j + 1) * 6 + (i + 1) % 6, (j + 1) * 6 + i] for j in range(3) for i in range(6)], 0xaebbc6, flat=20, **MET); m.tube([(-.13, .165, 0, .010), (-.08, .135, 0, .015), (0, .125, 0, .02), (.08, .135, 0, .015), (.13, .165, 0, .010)], 0x8a6a3c, 8, **ENG); m.tube([(0, -.12, 0, .015), (0, .12, 0, .017)], 0x3a2418, 10, twist=.4, **LEAT); m.ico(.03, (0, -.14, 0), 0x8a6a3c, 2, **MET)
    m = Mdl('r_shield'); m.lathe([(.001, .085), (.07, .078), (.09, .05), (.30, .030), (.42, -.006), (.44, -.02), (.42, -.03), (.001, 0)], (0, 0, 0), 0x5a4030, 36, rot=(pi / 2, 0, 0), **{**LEAT, 'rough': .75}); m.lathe([(.001, .098), (.05, .092), (.085, .068), (.10, .050)], (0, 0, 0), 0x8f9aa4, 20, rot=(pi / 2, 0, 0), **ENG); m.tube([(math.cos(a) * .43, math.sin(a) * .43, -.006, .017) for a in np.linspace(0, 2 * pi, 40)], 0x77828e, 8, cap=False, **MET)
    for i in range(8): a = i / 8 * 2 * pi; m.box((.30, .026, .012), (math.cos(a) * .26, math.sin(a) * .26, .036), 0x77828e, rot=(0, 0, a), bevel=.004, **MET)
    m = Mdl('r_maul'); m.tube([(0, -.75, 0, .024), (0, .85, 0, .024)], 0x3a2a20, 10, **LEAT); m.box((.24, .30, .46), (0, .92, 0), 0x474f59, bevel=.035, **FR); [m.box((.27, .05, .10), (0, .92 + y, z), 0xb08a48, bevel=.01, **ENG) for y in (-.10, .10) for z in (-.17, .17)]; m.tube([(0, 1.05, 0, .04), (0, 1.24, 0, .001)], 0xb08a48, 6, **MET)
    m = Mdl('r_staff'); m.tube([(.012 * math.sin(y * 7), y, .012 * math.cos(y * 5), .017) for y in np.linspace(-.85, .85, 20)], 0x8fa0ac, 8, rough=.5); R = np.random.default_rng(4)
    for i in range(9): a = i * 2.4; m.tube([(0, .80, 0, .02), (math.cos(a) * .06, .92 + .02 * i, math.sin(a) * .06, .016), (math.cos(a) * .03, 1.05 + .03 * i, math.sin(a) * .03, .0005)], 0xaee6ff, 5, rough=.08, glow=.9, flat=10)
WTS = PE['WT']
def hand(name, S, curl, thumb=0):   # one forearm and hand, wrist to elbow along +z, thumb side up, palm inward; the grip lies on the y axis
    b = Body(name, 'male', CA, .5, 0, [], curl); g = 1 if S == 'L' else -1; J = {q: b.J(q + S) for q in ('fa', 'hd')}; ix = lambda n: np.array([int(a) for a, w in WTS.get(n + '.' + S, []) if a < NBV and w > .5], int); fg = [np.concatenate([ix(f'finger{i}-{q}') for q in (1, 2, 3)]) for i in range(1, 6)]; V = b.SB; k2 = V[ix('finger2-1')].mean(0); k5 = V[ix('finger5-1')].mean(0)
    z = J['fa'] - J['hd']; z /= np.linalg.norm(z); up = k2 - k5; up -= z * (up @ z); up /= np.linalg.norm(up); x = np.cross(up, z); c = V[np.concatenate([ix(f'finger{i}-2') for i in (2, 3, 4, 5)])].mean(0) * .5 + V[np.concatenate([ix(f'finger{i}-1') for i in (2, 3, 4, 5)])].mean(0) * .2 + V[np.concatenate([ix(f'finger{i}-3') for i in (2, 3, 4, 5)])].mean(0) * .3 if curl > 1 else J['hd']; Rm = np.stack([x, up, z])
    arm = b.w('fa' + S, 'hd' + S) > .5; hnd = b.w('hd' + S) > .45; tipf = np.zeros(NBV, bool); [tipf.__setitem__(ix(f'finger{i}-3'), True) for i in range(1, 6)]; tf = np.array([tipf[f].mean() > .5 for f in b.F]); t2 = np.zeros(NBV, bool); [t2.__setitem__(ix(f'finger{i}-2'), True) for i in range(1, 6)]; tf2 = tf | np.array([t2[f].mean() > .7 for f in b.F])
    b.skin(0xb98262, sel=arm & hnd, brow=0, browt=0); b.parts = b.parts[:1]; b.cut(hnd & ~tf2, 0x2c211b, off=.0045, thick=.002, fold=.0015, **{**LEAT, 'rough': .55}); along = (b.fc - J['hd']) @ z
    b.cut(arm & (along > .035), 0x3a4048, off=.013, fold=.006, smooth=2, thick=.004, **CLO); L = np.linalg.norm(J['fa'] - J['hd']); fa, hd = 'fa' + S, 'hd' + S
    b.cuff(fa, hd, .18, .92, .05, 0x59636e, prof=[.066, .064, .058, .051, .047, .052], n=26, **FR); b.cuff(fa, hd, .86, .93, .05, 0xa8854a, prof=[.053, .056, .055], n=26, **FRE); b.cuff(fa, hd, .18, .23, .06, 0xa8854a, prof=[.068, .071, .069], n=26, **FRE); [b.cuff(fa, hd, t, t + .035, .06, 0x3a2418, prof=[.064 - (t - .3) * .03, .066 - (t - .3) * .03], n=22, **LEAT) for t in (.36, .58)]
    for t in np.linspace(.28, .80, 6): p = b.limb(fa, hd, t); b.lathe([(.001, .012), (.007, .009), (.010, 0)], tuple(p + (up * .3 - x * g * 0 + np.cross(z, up) * 0) * 0 + up * (.066 - .02 * t)), 0xa8854a, 8, **MET)
    bk = np.cross(up, z) * (1 if S == 'L' else -1); T = b.bv
    def onback(a, c_, off=.006):   # a point on the back of the hand: a toward the fingers, c_ toward the thumb
        q = J['hd'] - z * a + up * c_; best = None
        for s in (1, -1):
            h = T.ray_cast(Vector(q + x * s * .12), Vector(-x * s), .2)
            if h[0] is not None and s == BACK[S]: best = np.array(h[0]) + np.array(h[1]) * off
        return best if best is not None else q
    kn = [V[ix(f'finger{i}-1')].mean(0) for i in (2, 3, 4, 5)]
    for i, p in enumerate(kn): d = p - J['hd']; q = onback(-(d @ z) - .012, d @ up, .004); b.lathe([(.001, .010), (.009, .007), (.012, 0)], tuple(q), 0x59636e, 8, rot=(0, 0, 0), **FR)
    lines = Mdl(name + 'g')
    if curl < 1:   # the lines the crystal writes on the back of the glove: a branching frost figure
        ln = lambda P, r=.0016: lines.tube([(*onback(a, c_, .0065), r) for a, c_ in P], 0xffffff, 5, glow=4, paint=0, edge=0, ao=0)
        ln([(.0 + .013 * math.cos(t), .013 * math.sin(t)) for t in np.linspace(0, 2 * pi, 20)]); ln([(.022 * math.cos(t), .022 * math.sin(t)) for t in np.linspace(.6, 2 * pi - .6, 22)], .0011)
        for i, p in enumerate(kn): d = p - J['hd']; A = -(d @ z); C = d @ up; ln([(.013, C * .2), (A * .45, C * .55), (A * .97, C)]); ln([(A * .45, C * .55), (A * .62, C * .55 + .010), (A * .78, C * .75 + .009)], .001); ln([(A * .6, C * .68), (A * .72, C * .68 - .009)], .001)
        ln([(-.013, 0), (-.05, 0)], .002)
    for q in ([b] if curl > 1 else [b, lines]):
        for p in q.parts: p['v'] = (np.asarray(p['v']) - c) @ Rm.T
        q.rig = None
    if curl > 1: MODELS.pop(name + 'g')
BACK = {'L': 1, 'R': -1}
def r_hands(): hand('r_fist', 'R', 1.75); hand('r_palm', 'L', .12); hand('r_claw', 'L', .62); MODELS.pop('r_clawg')
def stone_(m):
    for p in m.parts: p['col'] = np.array([.62, .62, .62]); p['paint'] = .05; p['edge'] = .25; p['mat'] = (.9, 0, 0, 0)
def r_statue():   # the Standing Kings: robed, blindfolded, resting on their swords
    b = Body('r_statue', 'male', CA, .9, .3, [], 1.5, (1.18, 1.16), cape=True); y = b.fc[:, 1]; e = b.em; b.cut(y > .98, 0x999999, off=.004, hem=False); b.cut((y > .95) & (b.w('hdL', 'hdR') < .3) & (y < 1.5), 0x999999, off=.03, fold=.02, smooth=5, thick=.012); b.coat(0x999999, 1.05, .02, 1.35, (pi / 2, .02), .09, .034, thick=.02); b.belt(1.04, 0x999999, 0x999999, off=.05, h=.09)
    for S in 'LR': b.cuff('ua' + S, 'fa' + S, -.24, .22, .13, 0, prof=[.03, .11, .14, .15, .13]); b.cuff('fa' + S, 'hd' + S, .2, .95, .07, 0, prof=[.075, .080, .070, .062, .070])
    b.tube([(*(p + [0, .03, 0]), .034) for p in b.around(1.47, 28, .03)], 0, 8, bind='chest', cap=False)
    b.beard(0, 150, .22, -.14, .011, 1.0); b.hair(0, b.hairline(), 130, .20, (0, .0, -1), .02, .010, drop=.85, base=.012); b.tube([(math.sin(a) * .088, e[1] + .002, e[2] - .078 + math.cos(a) * .102, .017) for a in np.linspace(0, 2 * pi, 30)], 0, 8, bind='head', cap=False, sq=.5)
    for i in range(9): a = (i - 4) * .36; hh = .15 - .05 * abs(i - 4) / 4; b.box((.030, hh, .022), (math.sin(a) * .098, e[1] + .075 + hh / 2, e[2] - .085 + math.cos(a) * .108), 0, rot=(0, a, 0), taper=(.3, .5), bevel=.004, bind='head')
    b.tube([(math.sin(a) * .098, e[1] + .075, e[2] - .085 + math.cos(a) * .108, .018) for a in np.linspace(0, 2 * pi, 30)], 0, 8, bind='head', cap=False); b.cloak = cloak(b, 0x999999, .04, .26, .42, collar=False, z=.03); stone_(b)
    def reach(a, c):   # where the left hand ends up
        A = np.array(Matrix.Rotation(a[1], 3, 'Y') @ Matrix.Rotation(a[0], 3, 'X')); C = A @ np.array(Matrix.Rotation(c[1], 3, 'Y') @ Matrix.Rotation(c[0], 3, 'X')); return b.J('uaL') + A @ (b.J('faL') - b.J('uaL')) + C @ (b.J('hdL') - b.J('faL'))
    goal = np.array([.055, 1.22, .36]); best = min(((np.linalg.norm(reach((ax, ay), (cx, cy)) - goal), ax, ay, cx, cy) for ax in np.linspace(-1.2, .1, 14) for ay in np.linspace(-1.2, .8, 14) for cx in np.linspace(-1.8, -.2, 13) for cy in np.linspace(-1.4, .2, 9)), key=lambda q: q[0]); _, ax, ay, cx, cy = best; print('REACH', best)
    pose(b, dict(uaL=(ax, ay, 0), faL=(cx, cy, 0), uaR=(ax, -ay, 0), faR=(cx, -cy, 0), head=(.20, 0, 0)))
    s = Mdl('r_ssword'); s.box((.085, 1.02, .026), (0, .53, 0), 0, taper=(1, 1), bevel=.010); s.box((.34, .05, .055), (0, 1.06, 0), 0, bevel=.012); s.tube([(0, 1.05, 0, .022), (0, 1.27, 0, .02)], 0, 10); s.ico(.036, (0, 1.29, 0), 0, 2); stone_(s)
def r_props():
    m = Mdl('r_brazier'); m.lathe([(.05, -.02), (.30, .03), (.46, .16), (.52, .30), (.55, .31), (.53, .35), (.47, .33), (.40, .2), (.001, .14)], (0, 1.05, 0), 0x2f343b, 28, **FR); m.lathe([(.001, .24), (.40, .22), (.44, .27)], (0, 1.05, 0), 0xff7a2a, 16, glow=2.4)
    for i in range(3): a = i / 3 * 2 * pi; c, s = math.cos(a), math.sin(a); m.tube([(c * .34, 1.12, s * .34, .026), (c * .22, .72, s * .22, .022), (c * .30, .3, s * .30, .022), (c * .48, .02, s * .48, .026)], 0x2f343b, 8, **FR)
    m.tube([(math.cos(a) * .25, .55, math.sin(a) * .25, .016) for a in np.linspace(0, 2 * pi, 20)], 0x2f343b, 6, cap=False, **FR); R = np.random.default_rng(1); [m.rock((.16, .12, .15), (R.uniform(-.28, .28), 1.33, R.uniform(-.28, .28)), 0x1c1512, i, 6, glow=.25) for i in range(12)]; [m.tube([(math.cos(a) * .53, 1.38, math.sin(a) * .53, .02), (math.cos(a) * .62, 1.52, math.sin(a) * .62, .002)], 0x2f343b, 6, **FR) for a in np.linspace(0, 2 * pi, 9)[:-1]]
    m = Mdl('r_pine'); R = np.random.default_rng(7); m.tube([(0, -.6, 0, .30), (0, 2, 0, .22), (.04, 6, 0, .12), (0, 9.4, 0, .02)], 0x3a2a22, 6, rough=.95)
    def leafy(fn, nu, nv, col, **k): m.add([fn(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)], [[i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1] for i in range(nu) for j in range(nv)], col, sway=.12, **k)
    for j in range(10):
        y = 1.3 + j * .80; rr = 2.6 * (1 - j / 10.5) ** .85 + .15; n = 8 - j // 3
        for i in range(n):
            a = i / n * 2 * pi + j * 1.3 + R.uniform(-.2, .2); c, s = math.cos(a), math.sin(a); r = rr * R.uniform(.75, 1.15); W = r * .50; dp = (.55 + .3 * R.uniform()) * r * .5
            def nd(u, v, lift=0, k=1): w = (u - .5) * W * (math.sin(pi * (.12 + .84 * v)) + .16 * math.sin(v * 40)) * 1.6 * k; return (c * r * v - s * w, y + .3 - dp * v ** 1.4 - .30 * abs(u - .5) * (1 + v) + lift, s * r * v + c * w)
            leafy(lambda u, v: nd(u, v), 2, 5, 0x1d3a34 if (i + j) % 2 else 0x27483e, paint=.4, rough=.9); leafy(lambda u, v: nd(u, .14 + .74 * v, .05, .74), 2, 3, 0xe4edf4, rough=.6, paint=.05)
    m = Mdl('r_urn'); m.lathe([(.10, 0), (.16, .05), (.20, .22), (.17, .38), (.09, .46), (.12, .52), (.10, .53), (.06, .46)], (0, 0, 0), 0x8a5a3a, 16, rough=.5); m.lathe([(.203, .19), (.207, .22), (.203, .25)], (0, 0, 0), 0x3f6f86, 16, rough=.4)
    m = Mdl('r_chest'); m.box((1.0, .42, .60), (0, .23, 0), 0x4a3324, bevel=.03, **LEAT); m.sheet(lambda u, v: ((u - .5) * 1.0, .44 + .22 * math.sin(v * pi), (v - .5) * .60), 6, 10, 0x5a3e2a, thick=.03, **LEAT); [m.sheet(lambda u, v: (x + (u - .5) * .08, .45 + .235 * math.sin(v * pi), (v - .5) * .63), 1, 10, 0x77828e, thick=.02, **MET) for x in (-.36, 0, .36)]; [m.box((.09, .44, .63), (x, .23, 0), 0x77828e, bevel=.01, **MET) for x in (-.36, .36)]; m.box((.16, .18, .05), (0, .42, .31), 0xb08a48, bevel=.015, **ENG)
# ---- the drake
DR = dict(hips=(0, 3.0, -1.7), spine=(0, 3.35, .1), chest=(0, 3.6, 2.0), nk1=(0, 4.2, 3.5), nk2=(0, 5.15, 4.6), nk3=(0, 6.0, 5.6), head=(0, 6.55, 6.6), jaw=(0, 6.36, 6.95), tl1=(0, 2.85, -3.4), tl2=(0, 2.6, -5.4), tl3=(0, 2.4, -7.4), tl4=(0, 2.3, -9.4), tl5=(0, 2.25, -11.2))
DP = dict(hips=None, spine='hips', chest='spine', nk1='chest', nk2='nk1', nk3='nk2', head='nk3', jaw='head', tl1='hips', tl2='tl1', tl3='tl2', tl4='tl3', tl5='tl4')
for S_, g_ in (('L', 1), ('R', -1)):
    DR.update({'wa' + S_: (1.0 * g_, 4.1, 2.0), 'wf' + S_: (4.1 * g_, 4.8, .9), 'wh' + S_: (7.9 * g_, 5.0, 2.5), 'f1' + S_: (8.1 * g_, 5.0, 2.4), 'f2' + S_: (8.05 * g_, 5.0, 2.2), 'f3' + S_: (7.9 * g_, 5.0, 2.1), 'th' + S_: (.95 * g_, 2.9, -1.5), 'sh' + S_: (1.45 * g_, 1.75, -.55), 'ft' + S_: (1.45 * g_, .75, -1.65), 'to' + S_: (1.45 * g_, .12, -1.2)})
    DP.update({'wa' + S_: 'chest', 'wf' + S_: 'wa' + S_, 'wh' + S_: 'wf' + S_, 'f1' + S_: 'wh' + S_, 'f2' + S_: 'wh' + S_, 'f3' + S_: 'wh' + S_, 'th' + S_: 'hips', 'sh' + S_: 'th' + S_, 'ft' + S_: 'sh' + S_, 'to' + S_: 'ft' + S_})
FT = {'1': (15.2, 4.6, .2), '2': (13.6, 4.4, -4.6), '3': (10.2, 4.2, -7.0)}
def r_drake():
    m = Mdl('r_drake', DR, DP); R = np.random.default_rng(12); HI, LO, RB, HN, MB = (hexc(c) for c in (0x4d6274, 0xc9d3d6, 0x1f2c38, 0xd8cdb4, 0x7fa3b4)); SC = dict(metal=.5, rough=.5, paint=.10, edge=.25, flat=60)
    def hide(P, N): n = np.array([noise.noise(Vector(p * .9)) + .5 * noise.noise(Vector(p * 2.7)) for p in P]); t = np.clip(sm(.15, -.75, N[:, 1]) + n * .25, 0, 1)[:, None]; d = np.clip(sm(.55, .95, N[:, 1]) + n * .4, 0, 1)[:, None] * .75; return (HI * (1 - t) + LO * t) * (1 - d) + RB * d
    path = [(0, 2.2, -13.2, .02), (0, 2.22, -12.0, .13), (0, 2.25, -11.2, .20), (0, 2.3, -9.4, .32), (0, 2.4, -7.4, .47), (0, 2.6, -5.4, .66), (0, 2.85, -3.4, .92), (0, 3.0, -1.7, 1.22), (0, 3.28, 0, 1.32), (0, 3.55, 1.6, 1.42), (0, 3.85, 2.8, 1.12), (0, 4.3, 3.6, .82), (0, 5.15, 4.6, .62), (0, 6.0, 5.6, .54), (0, 6.42, 6.3, .52)]
    A = np.array(path); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A[:, :3], axis=0), axis=1))]; T = np.linspace(0, s[-1], 110)
    from mathutils import geometry
    cub = lambda t: np.array([np.interp(t, s, A[:, k]) for k in range(4)]); C = np.array([np.mean([cub(np.clip(t + d, 0, s[-1])) for d in (-.5, -.25, 0, .25, .5)], 0) if 1 < t < s[-1] - .3 else cub(t) for t in T]); n = 34; v, f = [], []; back = []
    for i, q in enumerate(C):
        d = C[min(i + 1, len(C) - 1), :3] - C[max(i - 1, 0), :3]; d /= np.linalg.norm(d); x = np.array([1., 0, 0]); u = np.cross(d, x); u *= np.sign(u[1]) or 1; r = q[3]
        for j in range(n):
            a = 2 * pi * j / n; cx, cy = math.cos(a), math.sin(a); k = 1 + .10 * max(0, cy) ** 3 - .06 * max(0, -cy) + (.028 * ((i * 1.0) % 2 - .5) * 2 if cy < -.55 and r > .3 else 0); mus = .05 * math.sin(a * 2 + 1.2) ** 2; v.append(q[:3] + x * cx * r * (.92 + mus) + u * cy * r * k * (1.05 if cy > 0 else 1.0))
        back.append((q[:3] + u * r * 1.05, u, d, r))
    f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(C) - 1) for j in range(n)]; m.add(v, f, 0, bind=['tl5', 'tl4', 'tl3', 'tl2', 'tl1', 'hips', 'spine', 'chest', 'nk1', 'nk2', 'nk3', 'head'], **SC); m.parts[-1]['col'] = hide; chain = m.parts[-1]['bind']
    for i in range(6, len(C) - 2, 2):   # the ridge
        p, u, d, r = back[i]; h = (.22 + .42 * min(1, r)) * (1.25 if i % 4 else .8) * (1 + .5 * sm(80, 100, i)); w = .10 + .10 * min(1, r); q = p - u * .1; m.add([q + d * w * 1.6, q - d * w * 1.6, q + np.array([w * .45, 0, 0]), q - np.array([w * .45, 0, 0]), p + u * h - d * h * .75], [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4]], HN * .75, bind=chain, rough=.55, flat=20)
    for g in (1, -1):
        for i in range(8, 100, 5): p, u, d, r = back[i]; c = C[i, :3]; q = c + np.array([g * r * .80, 0, 0]) + u * r * .55; e = q + (np.array([g * .8, 0, 0]) + u * .5 - d * 1.0) * (.14 + .20 * min(1, r)); m.tube([(*q, .05 + .05 * r), (*((q + e) / 2 + u * .03), .035 + .03 * r), (*e, .003)], HN * .8, 6, bind=chain, rough=.55)
    m.add([(0, 2.2, -12.6), (.75, 2.25, -13.7), (0, 2.3, -14.9), (-.75, 2.25, -13.7), (0, 2.5, -13.6), (0, 2.05, -13.6)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]], HN * .7, bind='tl5', rough=.5, flat=15)
    # skull: sections along the snout; w half width, t top, b bottom
    H0 = np.array(DR['head']); up = np.array([0, .97, .25]); fz = np.array([0, -.25, .97]); sec = [(-.75, .50, .46, -.48), (-.35, .60, .56, -.46), (.05, .64, .58, -.34), (.35, .56, .46, -.24), (.7, .44, .32, -.20), (1.1, .37, .27, -.18), (1.5, .33, .27, -.17), (1.8, .27, .24, -.16), (1.98, .12, .12, -.10)]; v, f = [], []; n = 26
    Z = np.linspace(-.75, 1.98, 24); prof = lambda k, z: np.interp(z, [q[0] for q in sec], [q[k] for q in sec])
    for z in Z:
        w, t, b = prof(1, z), prof(2, z), prof(3, z)
        for j in range(n): a = 2 * pi * j / n; cx, cy = math.cos(a), math.sin(a); X = w * math.copysign(abs(cx) ** .8, cx); Y = (t if cy > 0 else -b) * math.copysign(abs(cy) ** .85, cy); Y += .10 * math.exp(-((z - .25) / .22) ** 2) * math.exp(-((abs(X) - .36) / .12) ** 2) + .05 * math.exp(-((z - 1.72) / .12) ** 2) * math.exp(-((abs(X) - .15) / .07) ** 2); v.append(H0 + np.array([X, 0, 0]) + up * Y + fz * z)
    f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(Z) - 1) for j in range(n)] + [[(len(Z) - 1) * n + j for j in range(n)]]; m.add(v, f, 0, bind='head', **SC); m.parts[-1]['col'] = hide; at = lambda x, y, z: H0 + np.array([x, 0, 0]) + up * y + fz * z
    J0 = np.array(DR['jaw']); v, f = [], []; js = [(-.45, .46, -.02, -.40), (0, .46, -.02, -.32), (.5, .36, -.02, -.22), (1.0, .30, .0, -.17), (1.4, .24, .03, -.14), (1.58, .10, .05, -.04)]; Zj = np.linspace(-.45, 1.58, 18); pj = lambda k, z: np.interp(z, [q[0] for q in js], [q[k] for q in js])
    for z in Zj:
        for j in range(n): a = 2 * pi * j / n; cx, cy = math.cos(a), math.sin(a); v.append(J0 + np.array([pj(1, z) * cx, 0, 0]) + up * ((pj(2, z) if cy > 0 else -pj(3, z)) * cy - .02) + fz * z)
    f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(Zj) - 1) for j in range(n)] + [[(len(Zj) - 1) * n + j for j in range(n)]]; m.add(v, f, 0, bind='jaw', **SC); m.parts[-1]['col'] = hide; aj = lambda x, y, z: J0 + np.array([x, 0, 0]) + up * y + fz * z
    m.tube([(*aj(0, .03, z), .17 * (1 - abs(z - .3) * .5)) for z in np.linspace(-.3, 1.15, 8)], 0x7a3a44, 8, bind='jaw', sq=.4, rough=.3); m.tube([(*at(0, -.12, z), .20 * (1 - z * .3)) for z in np.linspace(-.1, 1.5, 8)], 0x4a1f2a, 8, bind='head', sq=.5, rough=.4)
    for g in (1, -1):
        for i, z in enumerate(np.linspace(.45, 1.86, 12)): l = (.17 + .10 * (i % 3 == 0) + (.16 if i == 10 else 0)); x = prof(1, z) * .84 * g; m.tube([(*at(x, prof(3, z) * .72, z), .038), (*at(x * .97, prof(3, z) * .72 - l * .6, z + .01), .024), (*at(x * .92, prof(3, z) * .72 - l, z - .03), .001)], HN, 6, bind='head', rough=.25)
        for i, z in enumerate(np.linspace(.25, 1.48, 11)): l = .14 + .10 * (i % 3 == 1) + (.12 if i == 10 else 0); x = pj(1, z) * .84 * g; m.tube([(*aj(x, -.03, z), .034), (*aj(x, l * .6, z), .022), (*aj(x * .96, l, z - .03), .001)], HN, 6, bind='jaw', rough=.25)
        m.ico((.085, .10, .13), tuple(at(g * .50, .24, .38)), 0x0a0d10, 2, bind='head', rough=.2); m.ico((.055, .065, .095), tuple(at(g * .535, .245, .40)), 0x9fe8ff, 2, bind='head', glow=3.4, paint=0, edge=0, ao=0); m.ico((.05, .035, .07), tuple(at(g * .15, .26, 1.80)), 0x06080a, 1, bind='head')
        m.tube([(*at(g * .28, .50, .62), .06), (*at(g * .44, .48, .40), .095), (*at(g * .56, .44, .10), .10), (*at(g * .60, .50, -.25), .04)], RB * 1.3, 8, bind='head', rough=.55)
        for (x, y, z), L, r, (dx, dy, dz) in (((.34, .45, -.25), 2.5, .16, (.55, .75, -1.35)), ((.52, .15, -.35), 1.3, .11, (.85, .25, -1.1)), ((.50, -.22, -.35), .85, .08, (.85, -.25, -.9)), ((.20, .52, -.05), .8, .07, (.2, .9, -.7))):
            D = np.array([dx * g, dy, dz]); D /= np.linalg.norm(D); P = []
            for t in np.linspace(0, 1, 13): b_ = np.array([g * .16 * math.sin(t * 3), .32 * t * t, .10 * t]) * L * .5; P.append((*(at(x * g, y, z) + D * L * t + b_), r * (1 - t) ** .8 * (1 + .10 * math.sin(t * 40)) + .003))
            m.tube(P, HN * (.95 if L > 1 else .8), 9, bind='head', rough=.45, edge=.4)
        for i in range(6): a = -.5 + i * .34; m.tube([(*at(g * .52, .30 - i * .11, -.40), .035), (*at(g * (.82 + .05 * math.sin(i)), .42 - i * .16, -.86 - .1 * (i % 2)), .003)], HN * .8, 5, bind='head', rough=.5)
    for i in range(5): m.tube([(*aj(0, -.30 + .03 * i, .2 + i * .24), .05), (*aj(0, -.62 + .07 * i, .05 + i * .24), .003)], HN * .8, 6, bind='jaw', rough=.5)
    for S, g in (('L', 1), ('R', -1)):
        P = {k: np.array(DR[k + S], float) for k in ('wa', 'wf', 'wh', 'th', 'sh', 'ft', 'to')}; tip = {k: np.array([q[0] * g, q[1], q[2]]) for k, q in FT.items()}; lim = lambda a, b, R0, bind, n=14, bulge=.0, c=None: (m.tube([(*(a + (b - a) * t), (np.interp(t, np.linspace(0, 1, len(R0)), R0))) for t in np.linspace(0, 1, 9)], 0, n, bind=bind, **SC), m.parts[-1].__setitem__('col', hide))
        lim(P['wa'] - [g * .5, .1, 0], P['wf'], [.62, .60, .46, .34, .30], ['chest', 'wa' + S, 'wf' + S]); lim(P['wf'], P['wh'], [.31, .33, .26, .20, .19], ['wa' + S, 'wf' + S, 'wh' + S]); m.ico((.34, .30, .34), tuple(P['wf']), 0, 2, bind='wf' + S, **SC); m.parts[-1]['col'] = hide; m.tube([(*P['wf'], .16), (*(P['wf'] + [0, .25, -.7]), .09), (*(P['wf'] + [0, .5, -1.25]), .005)], HN * .8, 8, bind='wf' + S, rough=.5)
        for k, c0 in (('1', 2.4), ('2', 2.2), ('3', 2.1)): a = np.array(DR['f' + k + S], float); m.tube([(*(a + (tip[k] - a) * t + [0, .35 * math.sin(pi * t) * .8, 0]), .15 * (1 - t) ** .7 + .018) for t in np.linspace(0, 1, 12)], RB * 1.6, 8, bind='f' + k + S, rough=.5, edge=.4)
        m.tube([(*P['wh'], .17), (*(P['wh'] + [g * .15, .22, .55]), .12), (*(P['wh'] + [g * .2, .05, 1.0]), .06), (*(P['wh'] + [g * .2, -.35, 1.2]), .004)], HN, 8, bind='wh' + S, rough=.35)
        def arch(k, t): a = np.array(DR['f' + k + S], float); return a + (tip[k] - a) * t + [0, .35 * math.sin(pi * t) * .8, 0]
        def pane(A, B, ba, bb, nu=9, nv=16, sag=.5, scal=.16):
            def fn(u, v): p = A(v) * (1 - u) + B(v) * u; e = math.sin(pi * u); return p + np.array([0, -sag * e * math.sin(pi * min(1, v * 1.1)) * (.3 + .7 * v), 0]) + (np.array(p) * 0 + (P['wh'] - p) * scal * e * sm(.72, 1, v))
            def bind(P_, fn=fn):
                us = np.tile(np.repeat(np.linspace(0, 1, nu + 1), nv + 1), 2); vs = np.tile(np.tile(np.linspace(0, 1, nv + 1), nu + 1), 2); g_ = np.array([fn(a, b_) for a, b_ in zip(us[:len(us) // 2], vs[:len(vs) // 2])]); kd = KDTree(len(g_)); [kd.insert(Vector(q), i) for i, q in enumerate(g_)]; kd.balance(); I = np.zeros((len(P_), 2), int); W = np.zeros((len(P_), 2))
                for i, p in enumerate(P_): j = kd.find(Vector(p))[1]; bbn = bb(vs[j]) if callable(bb) else bb; I[i] = (m.b.index(ba), m.b.index(bbn)); w = sm(0, 1, us[j]); W[i] = (1 - w, w)
                return I, W
            m.sheet(fn, nu, nv, 0, thick=.02, bind=bind, rough=.55, metal=.15, paint=.1, edge=0, flat=80, ao=0)
            def mc(P_, N): d = np.linalg.norm(P_ - P['wh'], axis=1); q = np.array([noise.noise(Vector(p * 1.4)) for p in P_]); t = np.clip(sm(9, 1, d) * .75 + q * .35, 0, 1)[:, None]; return MB * (1 - t) + hexc(0x2f4354) * t
            m.parts[-1]['col'] = mc
        pane(lambda v: arch('1', v), lambda v: arch('2', v), 'f1' + S, 'f2' + S); pane(lambda v: arch('2', v), lambda v: arch('3', v), 'f2' + S, 'f3' + S)
        hipp = np.array([g * .95, 3.15, -2.9]); poly = [P['wh'], P['wf'], P['wa'] + [0, 0, -.6], hipp]; sp = [0, .34, .66, 1]
        pane(lambda v: arch('3', v), lambda v: np.array([np.interp(v, sp, [q[k] for q in poly]) for k in range(3)]), 'f3' + S, lambda v: 'wf' + S if v < .36 else 'wa' + S if v < .60 else 'hips', nu=12, sag=.7, scal=.05)
        m.sheet(lambda u, v: tuple((P['wa'] + [g * .1, .25, .5]) * (1 - v) * (1 - u) + (np.array([g * .5, 4.4, 3.4]) * (1 - v) + P['wh'] * v) * u + (P['wf'] * v * 2 if v < .5 else P['wf'] * (2 - 2 * v) + P['wh'] * (2 * v - 1)) * (1 - u) - (P['wa'] * 0 if v < .5 else 0) + ((P['wa'] + [g * .1, .25, .5]) * (-(1 - v) + max(0, 1 - 2 * v))) * (1 - u)), 6, 12, 0x5a7686, thick=.02, bind=['chest', 'wa' + S, 'wf' + S, 'wh' + S], rough=.55, metal=.15, edge=0, ao=0)
        lim(P['th'] + [-g * .1, .3, -.2], P['sh'], [.55, .78, .62, .42, .34], ['hips', 'th' + S, 'sh' + S], 16); lim(P['sh'], P['ft'], [.36, .36, .26, .21, .20], ['th' + S, 'sh' + S, 'ft' + S]); lim(P['ft'], P['to'], [.21, .20, .20, .22], ['sh' + S, 'ft' + S, 'to' + S]); m.tube([(*P['sh'], .12), (*(P['sh'] + [0, .15, .45]), .003)], HN * .8, 7, bind='sh' + S, rough=.5)
        for a, L in ((-.5, 1.05), (0, 1.25), (.5, 1.05), (3.0, .7)): d = np.array([math.sin(a) * g, 0, math.cos(a)]); q = P['to']; m.tube([(*(q + [0, .06, 0]), .19), (*(q + d * L * .4 + [0, .12, 0]), .15), (*(q + d * L * .75 + [0, .02, 0]), .12)], 0, 8, bind='to' + S, **SC); m.parts[-1]['col'] = hide; m.tube([(*(q + d * L * .7 + [0, .06, 0]), .10), (*(q + d * L * 1.0 + [0, .08, 0]), .06), (*(q + d * L * 1.3 + [0, -.10, 0]), .002)], HN, 7, bind='to' + S, rough=.3)
_bo2 = bones_of
def bones_of(m, V, bind): return bind(V) if callable(bind) else _bo2(m, V, bind)
_fin = finish
def finish(m): return None if getattr(m, 'done', False) else _fin(m)
CAST.update(r_hero=r_hero, r_guard=r_guard, r_captain=r_captain, r_caller=r_caller, r_arms=r_arms, r_hands=r_hands, r_statue=r_statue, r_props=r_props, r_drake=r_drake)
