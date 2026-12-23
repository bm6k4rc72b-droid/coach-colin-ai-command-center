# The cast. Last Assize: a court at the end of the world where cases are argued by hand. Faultborn: a mason whose temper cracks the land.
AF, EA, CA = ({'african': 1}, {'asian': 1}, {'caucasian': 1}); mixd = lambda a, b, k=.5: {**{q: v * (1 - k) for q, v in a.items()}, **{q: v * k for q, v in b.items()}}
HF = lambda n, k: ('head/head-' + n, k)
def arms(b, lo=.0, hi=1.): return b.w('uaL', 'uaR', 'faL', 'faR') > .5
def wrap(b, a, c, t0, t1, col, turns=6, r=.012, off=.006, **k):   # cloth wound round a limb
    p, q = b.limb(a, c, t0), b.limb(a, c, t1); d = (q - p) / np.linalg.norm(q - p); u = np.cross(d, [0, 0, 1]); u /= np.linalg.norm(u); w = np.cross(d, u); P = []
    for t in np.linspace(0, 1, turns * 14):
        o = L3(p, q, t); g = t * turns * 2 * pi; n = Vector(u * math.cos(g) + w * math.sin(g)); h = b.bv.ray_cast(Vector(o) + n * .16, -n, .16); rr = min(.078, max(.02, .16 - h[3])) if h[3] is not None else .045; P.append((*(o + np.array(n) * (rr + off)), r))
    b.tube(P, col, 6, sq=.45, bind='skin', **{**CLO, **k})
def tamsin():   # Tamsin Rook, bell-ringer: argues for a drowned town. Swings a bronze bell on a chain.
    b = Body('tamsin', 'female', CA, .75, -.15, [HF('rectangular', .35), ('nose/nose-scale-vert-incr', .2), ('mouth/mouth-scale-horiz-incr', .2)], .95)
    y = b.fc[:, 1]; b.skin(0xc99478, 0x9c4f48, 0x3f6d78, sel=(y > 1.28) | arms(b), brow=0x5a2413)
    h = b.hairline(); b.hair(0x7a2a14, h, 520, .15, (0, .15, -1), .016, .0045, drop=.25, base=.008)
    for i in range(3):   # one rope plait down the back
        P = [];
        for t in np.linspace(0, 1, 24): a = t * 26 + i * 2.09; r = .016 * (1 - t * .3); P.append((math.cos(a) * r, 1.66 - .52 * t, -.125 - .05 * math.sin(t * 3) + math.sin(a) * r, .013 * (1 - t * .5)))
        b.tube(P, 0x7a2a14, 6, bind=['head', 'cp1', 'cp2'], **HAI)
    b.lathe([(.018, 0), (.022, .012), (.02, .03), (.01, .036)], (0, 1.12, -.16), 0xc88a34, bind='cp2', **MET)
    b.cut((y > .93) & (y < 1.47) & (b.w('uaL', 'uaR', 'faL', 'faR') < .55), 0x24443f, off=.014, fold=.010, smooth=4, thick=.01, **CLO)
    b.cut((y > 1.02) & (y < 1.36) & (b.w('uaL', 'uaR', 'faL', 'faR') < .3), 0x4a2c1c, off=.026, smooth=6, thick=.01, **LEAT)
    for q in (1.33, 1.24, 1.15, 1.06): p = b.at(0, q, off=.03); b.box((.10, .022, .012), tuple(p), 0xb8792c, bevel=.004, bind='chest' if q > 1.2 else 'spine', **MET)
    b.cut((y < 1.0) & (y > .12) & (b.w('hips', 'spine', 'thL', 'thR', 'shL', 'shR') > .5), 0x2c2a2e, off=.012, fold=.008, smooth=3, **CLO); b.boots(0x3b2519, .46, trim=0xb8792c)
    b.coat(0x24443f, 1.0, .5, 1.55, (pi / 2, .75), .07, .03, rag=.05, trim=0xb8792c); b.belt(1.02, 0x3a2114, 0xc88a34, off=.034, h=.06)
    for S in 'LR': wrap(b, 'fa' + S, 'hd' + S, .30, .80, 0xc7b48f, 6); b.cuff('fa' + S, 'hd' + S, .12, .36, .052, 0x4a2c1c, **LEAT)
    b.tube([(*p, .024) for p in b.around(1.47, 24, .02)], 0xb23a26, 8, bind='chest', cap=False, **CLO); b.sheet(lambda u, v: (-.09 + .05 * u + .02 * math.sin(v * 5), 1.47 - .34 * v, .10 + .05 * math.sin(v * 2.2) + .008 * math.sin(u * 9)), 5, 12, 0xb23a26, bind='chest', **CLO)
    m = Mdl('w_bell'); m.lathe([(.02, .30), (.05, .295), (.085, .26), (.10, .20), (.115, .10), (.15, .02), (.165, 0), (.15, -.012), (.135, .02), (.10, .10), (.085, .2), (.02, .27)], (0, 0, 0), 0xb9782c, 28, **ENG)
    for q, r in ((.03, .152), (.17, .108), (.24, .096)): m.lathe([(r, q - .006), (r + .008, q), (r, q + .006)], (0, 0, 0), 0xe2b25a, 28, **MET)
    m.tube([(0, .24, 0, .012), (0, .04, 0, .012)], 0x3a3330, 8, **MET); m.ico(.04, (0, 0, 0), 0x3a3330, 2, **MET); m.tube([(math.cos(a) * .035, .33 + math.sin(a) * .035, 0, .011) for a in np.linspace(0, 6.3, 16)], 0xb9782c, 8, **MET)
    m = Mdl('link'); m.tube([(math.cos(a) * .022, math.sin(a) * .04, 0, .0075) for a in np.linspace(0, 2 * pi, 13)], 0x6d655c, 6, cap=False, **MET)
def ikelu():   # Ikelu of the Glass Coast: a free diver. Salt-glass spears that grow out of the air.
    b = Body('ikelu', 'male', AF, .95, -.35, [HF('oval', .3), ('chin/chin-jaw-drop-incr', .1)], .95, (1.04, 1.02)); y = b.fc[:, 1]; R = np.random.default_rng(4)
    def tide(P, N, c):   # white salt marks: tide lines
        q = np.sin(P[:, 1] * 95 + np.sin(P[:, 0] * 22) * 1.6); band = ((P[:, 1] > 1.30) & (P[:, 1] < 1.42) & (np.abs(P[:, 0]) < .19)) | ((np.abs(P[:, 0]) > .26) & (P[:, 1] > 1.26) & (P[:, 1] < 1.42)); k = (sm(.45, .75, q) * band)[:, None]; return c * (1 - k * .85) + np.array([.62, .72, .70]) * k * .85
    b.skin(0x5a3523, 0x4a2420, 0x2a1408, sel=(y > .92) | (y < .66) | arms(b), brow=0x0c0806, paint=tide)
    h = b.hairline(.066); b.cut(h, 0x120c0a, off=.005, **HAI); idx = np.nonzero(h)[0]
    for i in R.choice(idx, 150):   # short locks, tipped with sea glass
        p = b.fc[i]; n = p - (b.em + [0, .02, -.085]); n /= np.linalg.norm(n); d = n * .8 + np.array([0, .1, -.55]); P = []; q = p.copy()
        for t in np.linspace(0, 1, 6): P.append((*q, .0088 * (1 - t * .35))); q = q + d * .016; d = d * .72 + np.array([0, -.42, -.12])
        b.tube(P, 0x17100d, 6, bind='head', **HAI)
        if R.random() < .3: b.ico(.0095, tuple(q), 0x4fd0c0, 1, bind='head', rough=.15, glow=.35)
    b.cut((y > .60) & (y < 1.0) & (b.w('hips', 'thL', 'thR', 'spine') > .5), 0x1f3f56, off=.016, fold=.012, smooth=3, thick=.008, **CLO); b.belt(1.0, 0xb79b67, 0x67d9cc, off=.026, h=.07)
    b.coat(0x2f6d7d, .97, .46, 1.4, (0, 1.75), .08, .032, rag=.06, trim=0xe7dcc0)
    for S, g in (('L', 1), ('R', -1)): wrap(b, 'sh' + S, 'ft' + S, .30, .92, 0xd8cbb0, 7); wrap(b, 'fa' + S, 'hd' + S, .30, .80, 0xd8cbb0, 6); b.cuff('ua' + S, 'fa' + S, .30, .42, .068, 0x67d9cc, rough=.15, glow=.25, metal=0)
    P = b.around(1.47, 28, .014); b.tube([(*(p + [0, -.03 * max(0, math.cos(a)), 0]), .010) for p, a in zip(P, np.linspace(0, 2 * pi, 28))], 0xe7dcc0, 8, bind='chest', cap=False, **CLO)
    for i in range(7): a = (i - 3) * .24; p = b.at(math.sin(a) * .13, 1.40 + .035 * abs(i - 3) * .5, off=.012); b.box((.018, .055 - .004 * abs(i - 3), .010), tuple(p - [0, .02, 0]), 0x8fe9dc if i % 2 else 0xf0e8d4, bevel=.004, bind='chest', rough=.15, glow=.3 if i % 2 else 0)
    m = Mdl('w_glass'); R = np.random.default_rng(2)
    for i in range(7): a = i * 2.4; r = .0 if i == 0 else .035; L = 1.5 if i == 0 else R.uniform(.4, .9); m.tube([(math.cos(a) * r, 0, math.sin(a) * r, .02), (math.cos(a) * r * 1.3, L * .3, math.sin(a) * r * 1.3, .042 if i == 0 else .024), (math.cos(a) * r * .5, L, math.sin(a) * r * .5, .001)], 0x7fe6da, 5, rough=.08, glow=.5, flat=15, edge=.9)
def bram():   # Bram Hollis, lamplighter: furnace fists, a boiler on his back.
    b = Body('bram', 'male', CA, .9, .55, [HF('square', .5), HF('fat-incr', .15), ('nose/nose-scale-horiz-incr', .5)], 1.05, (1.16, 1.14)); y = b.fc[:, 1]
    b.skin(0xb97a5c, 0x8a4a40, 0x4a5a3a, sel=(y > 1.36) | arms(b), brow=0x3a2a20, browt=1.5); b.beard(0x4a3324, 620, .085, -.15, .0042)
    b.cut((y > 1.0) & (y < 1.46) & (b.w('uaL', 'uaR', 'faL', 'faR') < .45), 0x7d6a55, off=.014, fold=.012, smooth=3, thick=.01, **CLO)
    b.cut((y > .96) & (y < 1.34) & (b.fc[:, 2] > -.02) & (b.w('uaL', 'uaR', 'faL', 'faR') < .2), 0x3d2517, off=.034, smooth=6, thick=.014, **LEAT)
    b.cut((y < 1.04) & (y > .10) & (b.w('hips', 'spine', 'thL', 'thR', 'shL', 'shR') > .5), 0x3a3b42, off=.016, fold=.014, smooth=3, **CLO); b.boots(0x231a15, .36, trim=0x6a6d72)
    b.belt(1.03, 0x2b1a10, 0xa8743a, off=.045, h=.09)
    b.sheet(lambda u, v: ((u - .5) * (.34 + .06 * v), .98 - .42 * v, .20 + .05 * v - .16 * (2 * u - 1) ** 2 * .5 + .006 * math.sin(u * 14)), 14, 9, 0x3d2517, thick=.014, bind='apron', **LEAT)
    for S, g in (('L', 1), ('R', -1)):   # riveted stoves for hands
        d = b.J('hd' + S) - b.J('fa' + S); d /= np.linalg.norm(d); c = b.J('hd' + S) + d * .04; b.tube([(*(c + d * t), r) for t, r in ((-.27, .075), (-.25, .088), (-.10, .098), (-.06, .118), (.10, .125), (.14, .11), (.145, .04))], 0x41454c, 14, bind=['fa' + S, 'hd' + S], **ENG)
        for t, r in ((-.25, .093), (-.06, .124), (.10, .13)): b.tube([(*(c + d * (t - .012)), r), (*(c + d * (t + .012)), r)], 0xa8743a, 16, bind='hd' + S if t > -.1 else 'fa' + S, **MET)
        for i in range(4): z = -.066 + .044 * i; b.box((.028, .10, .028), tuple(c + d * .045 + [g * .118, 0, z]), 0xff7a20, bevel=.006, bind='hd' + S, glow=2.4, rough=.5)
        b.cuff('ua' + S, 'fa' + S, -.12, .30, .11, 0x565b63, prof=[.02, .085, .112, .118, .112, .10], bind='ua' + S, **ENG); b.tube([(-0 + g * .16, 1.42, -.24, .022), (g * .27, 1.40, -.20, .024), (g * .36, 1.25, -.13, .022), (*(b.J('fa' + S) + [0, 0, -.09]), .02)], 0x6b4a2c, 8, bind=['chest', 'ua' + S], **MET)
    b.lathe([(.05, -.21), (.13, -.20), (.15, -.16), (.15, .16), (.13, .20), (.05, .22), (.045, .30), (.06, .31), (.06, .33), (.03, .33)], (0, 1.24, -.27), 0x41454c, 22, bind='chest', **ENG)
    for q in (-.12, .12): b.lathe([(.152, q - .012), (.158, q), (.152, q + .012)], (0, 1.24, -.27), 0xa8743a, 22, bind='chest', **MET)
    b.box((.12, .09, .02), (0, 1.18, -.42), 0xff7a20, bevel=.008, bind='chest', glow=2.6)
    b.cut(b.w('head') > .7 if False else (b.hairline(.052, .0, -.06)), 0x4a3324, off=.004, **HAI); b.lathe([(.108, 0), (.118, .01), (.118, .045), (.108, .075), (.085, .10), (.045, .118), (.001, .122)], (0, b.em[1] + .035, b.em[2] - .085), 0x35302c, 24, sq=1.16, bind='head', **LEAT)
    b.lathe([(.119, .0), (.128, .008), (.119, .02)], (0, b.em[1] + .037, b.em[2] - .085), 0xa8743a, 24, sq=1.16, bind='head', **MET); b.lathe([(.001, .02), (.03, .018), (.034, 0)], (0, b.em[1] + .085, b.em[2] + .042), 0xffb050, 14, rot=(pi / 2, 0, 0), bind='head', glow=2.2)
def sable():   # Sable Quill, seamstress of shrouds: long needles, thread, a moth-wing cape.
    b = Body('sable', 'female', mixd(EA, CA, .25), .35, -.5, [HF('triangular', .35), ('eyes/l-eye-scale-incr', .15), ('eyes/r-eye-scale-incr', .15)], .7, (.98, 1)); y = b.fc[:, 1]
    b.skin(0xd9b79c, 0x4a1830, 0x5a2a5e, sel=(y > 1.40) | (b.w('faL', 'faR') > .5), brow=0x100c14, browt=.8)
    b.cut((y > .96) & (y < 1.50) & (b.w('hdL', 'hdR') < .3) & (b.w('faL', 'faR') < .6), 0x2a1d33, off=.010, fold=.004, smooth=2, thick=.006, **CLO)
    b.cut((y > 1.02) & (y < 1.34) & (b.w('uaL', 'uaR', 'faL', 'faR') < .2), 0x6d2148, off=.018, smooth=5, thick=.008, **CLO)
    for i in range(6): q = 1.30 - i * .048; a, c = b.at(-.035, q, off=.026), b.at(.035, q - .024, off=.026); b.tube([(*a, .004), (*c, .004)], 0xe6d9c4, 6, bind='chest' if q > 1.2 else 'spine', **CLO); a, c = b.at(.035, q, off=.026), b.at(-.035, q - .024, off=.026); b.tube([(*a, .004), (*c, .004)], 0xe6d9c4, 6, bind='chest' if q > 1.2 else 'spine', **CLO)
    b.cut((y < 1.0) & (y > .10) & (b.w('hips', 'spine', 'thL', 'thR', 'shL', 'shR') > .5), 0x1d1724, off=.009, fold=.003, smooth=2, **CLO); b.boots(0x3a1f2e, .50, trim=0xd8c39a)
    b.coat(0x2a1d33, .99, .34, 1.7, (pi / 2, 1.0), .09, .022, rag=.07, trim=0x6d2148); b.belt(1.0, 0x6d2148, 0xe6d9c4, off=.028, h=.05)
    h = b.hairline(.058); b.hair(0x14101a, h, 560, .13, (0, -.1, -1), .010, .004, drop=.2, base=.008); b.ico((.062, .058, .055), (0, b.em[1] + .085, b.em[2] - .20), 0x14101a, 3, .06, 5, bind='head', **HAI)
    for a in (-.5, .15, .8): d = np.array([math.sin(a), math.cos(a) * .75, 0]); c = np.array([0, b.em[1] + .085, b.em[2] - .20]); b.tube([(*(c - d * .10), .0008), (*(c + d * .10), .003), (*(c + d * .17), .0036)], 0xe6d9c4, 6, bind='head', **MET); b.ico(.009, tuple(c + d * .17), 0x9c2f60, 2, bind='head', rough=.2, glow=.3)
    def moth(g):
        def fn(u, v):
            a = (u - .15) * 1.2; r = .20 + .62 * v * (1 - .22 * abs(math.sin(u * 7))); return (g * (.05 + math.sin(a) * r * .72), 1.47 - r * math.cos(a) * 1.15 * v ** .6 * .95, -.15 - .10 * v + .03 * math.sin(u * 6))
        def cc(P, N): d = np.hypot(np.abs(P[:, 0]) - .27, P[:, 1] - 1.02); c = np.tile(hexc(0x8d7a66), (len(P), 1)); c[d < .115] = hexc(0x2a1d33); c[d < .075] = hexc(0xd88a3a); c[d < .035] = hexc(0x14101a); s = (np.sin(P[:, 1] * 60) > .75) & (d > .13); c[s] = hexc(0x5a4a44); return c
        b.sheet(fn, 22, 20, cc, thick=.006, bind=['cp1', 'cp2', 'cp3'], **CLO)
    moth(1); moth(-1); b.tube([(*(p + [0, .012, 0]), .03) for p in b.around(1.475, 26, .022)], 0xb7a48c, 9, bind='chest', cap=False, jit=.12, **HAI)
    for S in 'LR': wrap(b, 'fa' + S, 'hd' + S, .40, .80, 0x6d2148, 5, .009)
    m = Mdl('w_needle'); m.tube([(0, -.16, 0, .004), (0, -.12, 0, .011), (0, .1, 0, .010), (0, .62, 0, .007), (0, .78, 0, .0006)], 0xdad6d0, 8, **MET); m.tube([(math.cos(a) * .013, -.15 + math.sin(a) * .03, 0, .005) for a in np.linspace(0, 6.3, 14)], 0xdad6d0, 6, cap=False, **MET)
def assize():   # the Assize itself: a judge of black stone, a bronze balance where the face should be.
    b = Body('assize', 'male', CA, 1, .1, [], 1.0, (1.22, 1.16)); y = b.fc[:, 1]; b.cut((y > 1.3) | arms(b), 0x2b2a30, hem=False, **STO); b.cut((b.w('head', 'neck') > .6), 0x1a191d, off=.012, smooth=4, **STO)
    c = b.em + [0, .02, .05]; b.ico((.10, .135, .05), tuple(c - [0, .035, .008]), 0xb58b45, 3, bind='head', **ENG)
    for g in (1, -1): b.tube([(0, c[1] + .06, c[2] + .05, .010), (g * .09, c[1] + .055, c[2] + .035, .008), (g * .19, c[1] + .075, c[2] - .02, .006)], 0xe2c07a, 8, bind='head', **MET); b.lathe([(.001, -.02), (.035, -.014), (.05, 0), (.046, 0), (.03, -.01)], (g * .19, c[1] - .05, c[2] - .02), 0xe2c07a, 16, bind='head', **MET); [b.tube([(g * .19, c[1] + .075, c[2] - .02, .002), (g * .19 + math.cos(a) * .048, c[1] - .05, c[2] - .02 + math.sin(a) * .048, .002)], 0xe2c07a, 4, bind='head', **MET) for a in (0, 2.1, 4.2)]
    b.box((.012, .15, .02), tuple(c + [0, -.03, .044]), 0xfff0c0, bevel=.004, bind='head', glow=2.6)
    for i in range(11): a = (i - 5) * .28; b.box((.03, .15 + .05 * math.cos(a * 1.4), .018), (math.sin(a) * .135, c[1] + .15 + .03 * math.cos(a), c[2] - .13 + math.cos(a) * .07), 0xb58b45, rot=(0, a, 0), taper=(.3, .6), bevel=.005, bind='head', **ENG)
    b.cut((y > .95) & (y < 1.48) & (b.w('faL', 'faR') < .2), 0x3a0f16, off=.03, fold=.014, smooth=4, thick=.012, **CLO); b.coat(0x3a0f16, 1.02, .04, 1.6, (pi / 2, .28), .10, .045, trim=0xb58b45)
    b.cut((y < 1.0) & (b.w('thL', 'thR', 'shL', 'shR', 'ftL', 'ftR', 'hips') > .5), 0x1c1b20, off=.010, hem=False, **STO); b.belt(1.04, 0xb58b45, 0xe2c07a, off=.05, h=.09, **MET)
    for g in (1, -1):
        b.sheet(lambda u, v, g=g: (g * (.05 + .09 * u + .02 * v), 1.46 - .92 * v, (.175 if v < .5 else .17 + .12 * (v - .5)) - .03 * u), 4, 20, 0xe9dfc8, thick=.012, bind=['chest', 'spine', 'hips'], **CLO)
        S = 'L' if g > 0 else 'R'; b.cuff('ua' + S, 'fa' + S, -.18, .40, .13, 0xb58b45, prof=[.02, .10, .135, .145, .14, .125, .12], bind='ua' + S, **ENG); b.cuff('fa' + S, 'hd' + S, .25, .85, .07, 0xb58b45, prof=[.075, .072, .068, .064, .07], **ENG)
        b.sheet(lambda u, v, g=g: (g * (.36 + .12 * v) + .10 * math.cos(u * 2 * pi) * (1 + v), 1.18 - .42 * v, .10 * math.sin(u * 2 * pi) * (1 + v) - .02), 16, 6, 0x3a0f16, thick=.01, bind='fa' + S, **CLO)
    b.sheet(lambda u, v: ((u - .5) * (.5 + .55 * v), 1.46 - 1.32 * v, -.18 - .16 * v + .02 * math.sin(u * 20) * v), 26, 16, 0x24090d, thick=.012, bind=['cp1', 'cp2', 'cp3'], **CLO)
    m = Mdl('w_gavel'); m.tube([(0, -.25, 0, .022), (0, .2, 0, .02), (0, 1.0, 0, .024)], 0x2a1710, 10, **LEAT); m.lathe([(.05, -.30), (.13, -.29), (.14, -.25), (.115, -.2), (.105, -.1), (.12, 0), (.105, .1), (.115, .2), (.14, .25), (.13, .29), (.05, .30)], (0, 1.08, 0), 0x35333a, 22, rot=(pi / 2, 0, 0), **STO)
    for q in (-.25, 0, .25): m.lathe([(.12, -.014), (.148, 0), (.12, .014)], (0, 1.08, q), 0xe2c07a, 22, rot=(pi / 2, 0, 0), **MET)
# ---------------------------------------------------------------- Faultborn
def hesk():   # Hesk, last of the hill-masons. Quiet, huge; anger opens glowing faults across the skin.
    b = Body('hesk', 'male', mixd(AF, CA, .45), 1, .12, [HF('square', .4), ('nose/nose-scale-horiz-incr', .25), ('chin/chin-width-incr', .3)], .95, (1.13, 1.08)); y = b.fc[:, 1]; seams = np.random.default_rng(8)
    def dust(P, N, c): k = np.array([noise.noise(Vector(p * 9)) for p in P]); g = np.clip(sm(.5, .2, np.abs(P[:, 0])) * 0 + sm(.36, .48, np.abs(P[:, 0])) * .8 + k * .25, 0, .8)[:, None]; return c * (1 - g) + np.array([.34, .32, .33]) * g
    b.skin(0x8a5a42, 0x5f3530, 0x7a4a18, sel=(y > .95) | arms(b), paint=dust, brow=0x1c1412, browt=1.5, stub=.8, mat=dict(metal=.5, rough=.6, paint=.05, edge=.08, flat=80))
    h = b.hairline(.06, .045, -.03) & (np.abs(b.fc[:, 0]) < .062); b.cut(b.hairline(.06, .02, -.05), 0x241a18, off=.002, **HAI); b.hair(0x241a18, h, 330, .16, (0, .05, -1), .02, .006, drop=.15, base=.010)
    for k in range(3):   # three heavy braids with stone beads
        x0 = (k - 1) * .035
        for i in range(3):
            P = []
            for t in np.linspace(0, 1, 26): a = t * 22 + i * 2.09; r = .013; P.append((x0 * (1 + t) + math.cos(a) * r, 1.69 - .10 * t - .42 * t ** 1.4, -.10 - .11 * math.sin(min(1, t * 2) * pi / 2) + math.sin(a) * r, .0115 * (1 - t * .35)))
            b.tube(P, 0x241a18, 6, bind=['head', 'cp1', 'cp2'], **HAI)
        b.lathe([(.013, -.03), (.024, -.02), (.024, .02), (.013, .03)], (x0 * 2, 1.18, -.21), 0xc7bfae, 10, bind='cp1', rough=.6)
    b.cut((y > .12) & (y < 1.0) & (b.w('hips', 'thL', 'thR', 'shL', 'shR', 'spine') > .5), 0x4a4f63, off=lambda v: .018 + .02 * sm(.62, .40, v[:, 1]) * sm(.25, .36, v[:, 1]), fold=.016, smooth=3, thick=.01, **CLO); b.boots(0x3c2a22, .30, trim=0xc7bfae)
    b.belt(1.0, 0x5a3a26, 0xc7bfae, off=.03, h=.085); b.sheet(lambda u, v: ((u - .5) * (.30 + .05 * v), .97 - .52 * v, .185 + .06 * v - .05 * (2 * u - 1) ** 2 + .006 * math.sin(u * 13)), 14, 12, 0xa8552e, thick=.014, bind='apron', **LEAT); b.sheet(lambda u, v: ((u - .5) * .31, .56 - .03 * v, .235 - .05 * (2 * u - 1) ** 2), 14, 1, 0xe3d6bd, thick=.02, bind='apron', **CLO)
    for i, (x, col) in enumerate(((.17, 0x9aa0a8), (.205, 0x7a4f2c))): b.tube([(x, .96, .06, .012), (x + .01, .76, .08, .011)], 0x7a4f2c, 8, bind='hips', **LEAT); b.box((.03, .05, .09), (x + .012, .75, .08), col, bevel=.006, bind='hips', **MET)
    P = []   # one strap of plaited rope and a carved shoulder stone
    for t in np.linspace(0, 1, 40): a = t * 2 * pi; x = .165 * math.cos(a); yy = 1.23 + .21 * math.cos(a); q = b.at(x, yy, back=math.sin(a) < 0, off=.016) if abs(math.sin(a)) > .22 else np.array([x * 1.1, yy, .10 * math.sin(a)]); P.append((*q, .017))
    b.tube(P, 0xcdb88c, 7, twist=.5, bind='skin', **CLO)
    b.cuff('uaL', 'faL', -.20, .42, .13, 0x8d8a92, prof=[.03, .10, .128, .135, .128, .118, .105], bind='uaL', n=10, **{**STO, 'flat': 20})
    for i in range(3): b.cuff('uaL', 'faL', .02 + i * .14, .06 + i * .14, .139 - i * .006, 0xc7bfae, n=10, bind='uaL', rough=.6)
    for S in 'LR': wrap(b, 'fa' + S, 'hd' + S, .25, .82, 0xe3d6bd, 8, .013); b.cuff('fa' + S, 'hd' + S, .10, .24, .066, 0x5a3a26, **LEAT)
    m = Mdl('crown')   # basalt that grows when he breaks: brow and shoulder ridges, worn on head and arms
    for i in range(7): a = (i - 3) * .42; m.tube([(math.sin(a) * .095, .0, math.cos(a) * .10 - .02, .022), (math.sin(a) * .125, .07, math.cos(a) * .11 - .04, .016), (math.sin(a) * .15, .15 + .03 * math.cos(a * 2), math.cos(a) * .10 - .09, .002)], 0x2c2a30, 6, flat=15, **{q: v for q, v in STO.items() if q != 'flat'})
    m = Mdl('slab')
    for i in range(5): m.rock((.16, .09, .13), (.10 * math.cos(i * 1.3), .02 + .035 * i, .09 * math.sin(i * 1.3)), 0x34313a, i, 7, **{q: v for q, v in STO.items() if q not in ('flat', 'edge')})
def sael():   # Sael, kite-pilot and guide
    b = Body('sael', 'female', mixd(EA, AF, .4), .3, -.2, [HF('round', .3)], .6); y = b.fc[:, 1]; b.skin(0xa86c48, 0x8a4038, 0x3a200e, sel=(y > 1.38) | (b.w('faL', 'faR') > .4), brow=0x15100c)
    h = b.hairline(); b.hair(0x1a1213, h, 420, .10, (0, -.35, -.9), .02, .005, wave=.004, drop=.8, base=.012); b.cut((y > .9) & (y < 1.49) & (b.w('faL', 'faR') < .4), 0xe0a13a, off=.018, fold=.012, smooth=3, thick=.01, **CLO); b.cut((y > 1.05) & (y < 1.40) & (b.w('uaL', 'uaR', 'faL', 'faR') < .2), 0x2f5b63, off=.032, smooth=5, thick=.012, **LEAT)
    b.cut((y < 1.0) & (y > .1) & (b.w('hips', 'spine', 'thL', 'thR', 'shL', 'shR') > .5), 0x3d3a4a, off=.014, fold=.010, smooth=3, **CLO); b.boots(0x5a3420, .40, trim=0xe3d6bd); b.belt(1.0, 0x5a3420, 0xc88a34, off=.034); b.coat(0xe0a13a, .98, .62, 1.4, (pi / 2, .6), .06, .034, trim=0x2f5b63)
    b.tube([(*p, .034) for p in b.around(1.475, 26, .03)], 0xc2432f, 9, bind='chest', cap=False, jit=.1, **CLO); e = b.em; b.tube([(*p, .012) for p in b.around(e[1] + .055, 26, .012, c=[0, e[1] + .055, e[2] - .085])], 0x5a3420, 8, bind='head', cap=False, **LEAT)
    for g in (1, -1): b.lathe([(.001, .012), (.024, .01), (.03, 0), (.03, -.012)], (g * .034, e[1] + .058, e[2] + .035), 0x7fc9c4, 16, rot=(pi / 2 - .15, g * .25, 0), bind='head', rough=.08); b.lathe([(.027, .004), (.034, 0), (.030, -.014)], (g * .034, e[1] + .058, e[2] + .035), 0xc88a34, 16, rot=(pi / 2 - .15, g * .25, 0), bind='head', **MET)
def tithe():   # a Tithe collector: the empty armour the Crown sends for taxes and mountains
    b = Body('tithe', 'male', CA, .6, -.2, [], .95, (1.06, 1.05)); y = b.fc[:, 1]; b.cut(np.ones(len(b.F), bool), 0x23202e, off=.004, hem=False, rough=.7, metal=.15, paint=.1); e = b.em
    b.lathe([(.075, -.14), (.105, -.10), (.112, 0), (.115, .06), (.09, .12), (.05, .16), (.02, .26), (.001, .30)], (0, e[1] - .01, e[2] - .08), 0xe6e2da, 20, sq=1.12, bind='head', metal=0, rough=.25, edge=.6); b.box((.15, .012, .05), (0, e[1], e[2] + .028), 0x7a5cff, bevel=.004, bind='head', glow=3)
    b.box((.01, .10, .04), (0, e[1] - .05, e[2] + .034), 0x7a5cff, bevel=.003, bind='head', glow=2.4)
    P = dict(metal=0, rough=.25, edge=.6, paint=.08); b.cut((y > 1.12) & (y < 1.46) & (b.w('uaL', 'uaR', 'faL', 'faR') < .2), 0xe6e2da, off=.035, smooth=8, thick=.014, **P); b.lathe([(.001, .02), (.03, .016), (.038, 0)], tuple(b.at(0, 1.33, off=.034)), 0x7a5cff, 6, rot=(pi / 2, 0, 0), bind='chest', glow=2.6)
    for S, g in (('L', 1), ('R', -1)): b.cuff('ua' + S, 'fa' + S, -.22, .34, .12, 0xe6e2da, prof=[.02, .09, .118, .126, .12, .11], bind='ua' + S, **P); b.cuff('fa' + S, 'hd' + S, .15, .9, .06, 0xe6e2da, prof=[.066, .068, .062, .056, .06], **P); b.cuff('th' + S, 'sh' + S, .2, .85, .1, 0xe6e2da, prof=[.11, .112, .10, .088], **P); b.cuff('sh' + S, 'ft' + S, .02, .85, .08, 0xe6e2da, prof=[.075, .082, .078, .066, .064], **P)
    b.boots(0xe6e2da, .14, sole=0x5a4a8a, rough=.25); b.belt(1.02, 0x5a4a8a, 0xe6e2da, off=.03, h=.07); b.coat(0x5a4a8a, 1.0, .58, 1.4, (pi / 2, .5), .05, .034, trim=0xc9a24a)
    m = Mdl('w_glaive'); m.tube([(0, -.9, 0, .016), (0, .7, 0, .016)], 0x3a3550, 10, **MET); m.sheet(lambda u, v: ((v - .3) * .16 * (1 - u) ** .5 + .05 * u * u, .68 + .62 * u, 0), 14, 4, 0xe6e2da, thick=.012, **MET); m.sheet(lambda u, v: ((.7 + .06 * v) * .16 * (1 - u) ** .5 + .05 * u * u, .68 + .62 * u, 0), 14, 1, 0x7a5cff, thick=.014, glow=2.6)
def folk(n, sex, eth, skin, hair, top, low, extra=0):
    b = Body(n, sex, eth, .1, .15 * extra, [HF('oval', .3)], .55); y = b.fc[:, 1]; b.skin(skin, None, 0x3a200e, sel=(y > 1.4) | (b.w('faL', 'faR') > .4)); h = b.hairline(); b.hair(hair, h, 320, .09 + .05 * (sex == 'female'), (0, -.3, -.9), .014, .005, drop=.7, base=.010)
    b.cut((y > .86) & (y < 1.5) & (b.w('faL', 'faR') < .5), top, off=.02, fold=.014, smooth=3, thick=.01, **CLO); b.cut((y < 1.0) & (y > .08) & (b.w('hips', 'spine', 'thL', 'thR', 'shL', 'shR') > .5), low, off=.016, fold=.012, smooth=3, **CLO); b.boots(0x4a3324, .28); b.belt(1.0, 0x5a3420, off=.036, h=.05); b.coat(top, .98, .30 if sex == 'female' else .66, 1.5, (pi / 2, .2), .07, .034, trim=0xe3d6bd)
    b.sheet(lambda u, v: ((u - .5) * (.42 + .16 * v), 1.50 - .22 * v - .06 * (2 * u - 1) ** 2, .15 - .10 * (2 * u - 1) ** 2 + .03 * v), 14, 5, 0xe3d6bd, thick=.012, bind='chest', **CLO); return b
def folk_a(): folk('folk_a', 'male', AF, 0x6a4230, 0x1a1210, 0x9a5b3a, 0x4a4238)
def folk_b(): folk('folk_b', 'female', EA, 0xc9966f, 0x1a1210, 0x4f7a7c, 0x3d3a4a)
def pim(): b = folk('pim', 'male', CA, 0xc99478, 0xd6d0c6, 0x6d5a7c, 0x4a4238, 1); b.beard(0xd6d0c6, 700, .13, -.15, .004)
K_ = lambda d, **o: {**d, **o}
def court():   # the drowned courthouse
    m = Mdl('pillar'); m.lathe([(.95, 0), (.95, .25), (.8, .35), (.82, .5), (.68, .62), (.62, .8), (.60, 6.6), (.66, 6.75), (.62, 6.85), (.8, 7.1), (.98, 7.3), (.98, 7.6)], (0, 0, 0), 0x57545c, 28, rough=.75, edge=.5)
    for i in range(14): a = i / 14 * 2 * pi; m.tube([(math.cos(a) * .6, .85, math.sin(a) * .6, .05), (math.cos(a) * .59, 6.6, math.sin(a) * .59, .045)], 0x6a6670, 6, rough=.7)
    m.lathe([(.64, 3.3), (.70, 3.35), (.70, 3.55), (.64, 3.6)], (0, 0, 0), 0xa8823f, 28, **ENG)
    m = Mdl('bench'); [m.box((3.2, .07, .42), (0, .5, 0), 0x3a2117, bevel=.02, rough=.5), m.box((3.2, .55, .06), (0, .86, -.2), 0x3a2117, rot=(-.12, 0, 0), bevel=.02, rough=.5)]; [m.box((.09, 1.2, .5), (x, .6, -.02), 0x2a1710, bevel=.02, rough=.5) for x in (-1.6, 0, 1.6)]; [m.box((.42, .34, .02), (-1.2 + i * .8 + (.4 if i > 1.5 else 0) * 0, .86, -.16), 0x4a2c1c, rot=(-.12, 0, 0), bevel=.02, rough=.5) for i in range(4)]
    m = Mdl('brazier'); [m.tube([(math.cos(a) * .42, 0, math.sin(a) * .42, .03), (math.cos(a) * .16, .7, math.sin(a) * .16, .025), (math.cos(a) * .36, 1.3, math.sin(a) * .36, .03)], 0x2b2a30, 8, **MET) for a in (0, 2.1, 4.2)]; m.lathe([(.08, 1.12), (.34, 1.2), (.46, 1.38), (.5, 1.42), (.44, 1.42), (.3, 1.26), (.02, 1.2)], (0, 0, 0), 0x8a6a34, 22, **ENG); R = np.random.default_rng(1); [m.rock((.17, .12, .17), (R.uniform(-.25, .25), 1.36, R.uniform(-.25, .25)), 0xff7a28, i, 6, glow=1.8) for i in range(9)]
    m = Mdl('scales'); m.lathe([(1.5, 0), (1.5, .4), (1.2, .5), (1.0, .9), (.5, 1.1), (.3, 1.6), (.22, 7.2), (.36, 7.4), (.18, 7.7), (.02, 8.1)], (0, 0, 0), 0x8a6a34, 26, **ENG)
    m = Mdl('beam'); m.ico((.26, .2, .2), (0, 0, 0), 0xa8823f, 2, **ENG); m.box((.05, 1.0, .05), (0, -.55, .2), 0xe2c07a, bevel=.01, **MET)
    for g in (1, -1): m.tube([(0, 0, 0, .16), (g * 1.6, .18, 0, .13), (g * 3.2, 0, 0, .08), (g * 3.3, .16, 0, .06), (g * 3.18, .2, 0, .02)], 0xa8823f, 10, **ENG)
    m = Mdl('pan'); m.lathe([(.02, -2.92), (.7, -2.86), (1.05, -2.6), (1.0, -2.6), (.6, -2.8), (.02, -2.84)], (0, 0, 0), 0x8a6a34, 28, **ENG); [m.tube([(0, 0, 0, .025), (math.cos(a) * 1.02, -2.6, math.sin(a) * 1.02, .025)], 0x6d655c, 5, **MET) for a in (0, 1.57, 3.14, 4.71)]
    m = Mdl('bier'); m.box((7, 1.1, 1.6), (0, .55, 0), 0x3a2117, bevel=.05, rough=.45); m.box((7.4, .14, 2.0), (0, 1.17, 0), 0x2a1710, bevel=.04, rough=.35); [m.box((1.05, .7, .06), (-2.7 + i * 1.35, .55, .81), 0x4a2c1c, bevel=.03, rough=.45) for i in range(5)]; [m.box((.12, 1.1, .1), (-3.38 + i * 1.35, .55, .83), 0xa8823f, bevel=.02, **ENG) for i in range(6)]
    m = Mdl('window')   # a tall leaded light
    for i in range(9): x = (i - 4) * .3; m.box((.05, 5.2 - .11 * (i - 4) ** 2, .10), (x, 2.6 - .055 * (i - 4) ** 2, 0), 0x2b2a30, bevel=.01, rough=.7)
    for j in range(9): m.box((2.5, .04, .09), (0, .3 + j * .52, 0), 0x2b2a30, bevel=.01, rough=.7)
    R = np.random.default_rng(5); pal = [0x3f7d86, 0x8f3a34, 0xb88a3c, 0x36506e, 0x6f8f86]
    for i in range(8):
        for j in range(8): m.box((.27, .48, .02), ((i - 3.5) * .3, .56 + j * .52, 0), pal[int(R.integers(5))], bevel=0, glow=.55, rough=.2) if .56 + j * .52 < 5.1 - .11 * (abs(i - 3.5) + .5) ** 2 else None
    m = Mdl('statue2'); m.box((1.6, .9, 1.6), (0, .45, 0), 0x4a4750, bevel=.05); m.lathe([(.55, .9), (.5, 1.4), (.38, 2.4), (.46, 3.1), (.40, 3.5), (.16, 3.75)], (0, 0, 0), 0x6a6670, 14, sq=.75, rough=.8); m.ico((.2, .26, .22), (0, 3.95, .05), 0x6a6670, 2, rough=.8); m.tube([(.42, 3.4, 0, .14), (.62, 2.8, .3, .11), (.15, 2.5, .62, .09)], 0x6a6670, 8, rough=.8); m.tube([(-.42, 3.4, 0, .14), (-.62, 2.8, .3, .11), (-.15, 2.5, .62, .09)], 0x6a6670, 8, rough=.8); m.box((.16, 2.4, .05), (0, 1.9, .66), 0x57545c, bevel=.02, taper=(1.2, 1))
    m = Mdl('stair'); [m.box((9, .22, 1.2 + .5 * (5 - i)), (0, .11 + i * .22, -.25 * (5 - i) * -1 - 1.2), 0x4a4750, bevel=.03, rough=.7) for i in range(6)]
    m = Mdl('plank'); m.box((.9, .06, .18), (0, 0, 0), 0x3a2117, bevel=.01, jit=.03, rough=.6)
    R = np.random.default_rng(3)
    for i in range(4): m = Mdl(f'chunk{i}'); m.rock((.3 + .1 * i, .25, .3), (0, .1, 0), 0x57545c, i + 20, 7, rough=.8)
def wilds():   # the Rookmarch: basalt, copper grass, slate roofs
    R = np.random.default_rng(12); nature(); keep = {k: MODELS[k] for k in ('rock0', 'rock1', 'rock2')}; [MODELS.pop(k) for k in list(MODELS) if k not in keep]
    m = Mdl('basalt')
    for i in range(16):
        a = R.uniform(0, 6.28); r = R.uniform(0, 2.2); h = 5.5 * (1 - r / 3.2) + R.uniform(-.6, .8); x, z = math.cos(a) * r, math.sin(a) * r; m.lathe([(.62, -1), (.6, h - .08), (.52, h)], (x, 0, z), 0x4a4a55, 6, rot=(0, R.uniform(0, 1), 0), rough=.8, edge=.8, flat=20)
    m = Mdl('needle'); m.tube([(0, -2, 0, 4.2), (.4, 5, .2, 3.1), (.1, 12, .5, 2.5), (.9, 19, .1, 1.6), (.6, 25, .2, .5)], 0x5a5058, 9, jit=.16, flat=18, rough=.85, edge=.9); [m.rock((R.uniform(1, 2.6),) * 3, (R.uniform(-4, 4), .3, R.uniform(-4, 4)), 0x4f4850, i, 9, rough=.85) for i in range(6)]
    m = Mdl('archrock'); m.tube([(9 * math.cos(a), 11 * math.sin(a) - 1, 1.2 * math.sin(a * 3), 2.6 - 1.0 * math.sin(a)) for a in np.linspace(-.1, pi + .1, 15)], 0x6a5a5c, 9, jit=.16, flat=18, rough=.85, edge=.9)
    for n, leaf, tr in (('emberpine', 0xb5482c, 0x3a2c2c), ('paleash', 0xd9b765, 0xb9b0a4)):
        m = Mdl(n); m.tube([(0, -.3, 0, .34), (.1, 2.2, 0, .22), (.0, 5, .1, .13), (.05, 7.4, .05, .03)], tr, 8, jit=.08, rough=.9)
        for i in range(10 if n == 'emberpine' else 13):
            if n == 'emberpine': yy = 1.7 + i * .62; w = 2.0 * (1 - i / 11.5); [m.sheet(lambda u, v, a=a: ((math.cos(a + (v - .5) * .9) * w * u), yy - .28 * u - .10 * math.sin(v * pi) * u * -2, (math.sin(a + (v - .5) * .9) * w * u)), 4, 3, leaf, thick=.03, sway=.5, rough=.85, edge=.8, paint=.35) for a in np.arange(6) * 1.047 + i * .5]
            else: a = i * 2.4; r = .5 + 1.1 * R.random(); yy = 3.4 + 4 * R.random(); m.ico((R.uniform(.7, 1.2), R.uniform(.45, .7), R.uniform(.7, 1.2)), (math.cos(a) * r, yy, math.sin(a) * r), leaf, 2, .5, 2.4, sway=.5, rough=.9, paint=.45, soft=np.array([0, 4.6, 0])); m.tube([(0, yy - 1.2, 0, .07), (math.cos(a) * r, yy, math.sin(a) * r, .03)], tr, 5, rough=.9)
    m = Mdl('hut')   # round stone house, slate cone, a lit window
    for j in range(8): N = 20; [m.box((.98, .40, .42), (math.cos(q) * 2.9, .2 + j * .4, math.sin(q) * 2.9), int(R.choice([0x8d8684, 0x7d7675, 0x9a918c])), rot=(0, -q + pi / 2, 0), bevel=.05, rough=.9) for i in range(N) for q in [(i + (j % 2) * .5) / N * 2 * pi] if not (j < 6 and abs((q - pi / 2 + pi) % (2 * pi) - pi) < .26)]
    for j in range(11): rr = 3.6 * (1 - j / 11.6); N = max(6, int(rr * 9)); [m.box((.46, .05, .62), (math.cos(q) * rr, 3.15 + j * .33, math.sin(q) * rr), int(R.choice([0x3f4a5e, 0x35405a, 0x4a566a])), rot=(-.78 * -1, -q + pi / 2, 0), bevel=.01, rough=.6) for i in range(N) for q in [(i + (j % 2) * .5) / N * 2 * pi]]
    m.lathe([(2.85, 3.0), (3.5, 3.05), (.05, 6.9)], (0, 0, 0), 0x2c3040, 20, rough=.9); m.box((1.35, 2.3, .12), (0, 1.15, 2.86), 0x5a3420, bevel=.03, rough=.6); m.box((1.7, .22, .5), (0, 2.42, 2.95), 0xa8a09a, bevel=.04); [m.box((.55, .7, .12), (math.cos(q) * 3.02, 1.8, math.sin(q) * 3.02), 0xffc26a, rot=(0, -q + pi / 2, 0), bevel=.02, glow=1.5) for q in (.55, 2.6)]; m.box((.6, 1.6, .6), (1.3, 5.6, -.9), 0x7d7675, bevel=.05)
    m = Mdl('kite'); m.tube([(0, 0, 0, .07), (0, 9, 0, .04)], 0x5a3420, 7); m.sheet(lambda u, v: ((u - .5) * 3 * (1 - abs(v - .35) * 1.1), 9.6 - 3 * v, .3 * math.sin(u * 3 + v * 2)), 10, 10, 0xc2432f, sway=1, **CLO); [m.sheet(lambda u, v, i=i: (.1 * u + .25 * math.sin(v * 5 + i), 6.6 - 1.6 * v, .1 * i + .2 * math.sin(v * 4)), 2, 10, 0xe0a13a, sway=1, **CLO) for i in range(3)]
    m = Mdl('spike')   # a Crown pylon that drinks the hills
    m.lathe([(3.4, -1), (3.2, .5), (2.2, 1.2), (1.3, 3), (.9, 8), (1.4, 9), (.7, 10.5), (.35, 16), (.02, 20)], (0, 0, 0), 0xe6e2da, 8, rough=.25, flat=20, edge=.7); [m.lathe([(r, y - .12), (r + .16, y), (r, y + .12)], (0, 0, 0), 0x7a5cff, 24, glow=2.6) for r, y in ((1.5, 2.6), (1.02, 7), (1.45, 9), (.52, 13))]
    for i in range(4): a = i * pi / 2 + .4; m.tube([(math.cos(a) * 1.4, 2.4, math.sin(a) * 1.4, .3), (math.cos(a) * 4.4, 3.4, math.sin(a) * 4.4, .26), (math.cos(a) * 5.6, -1, math.sin(a) * 5.6, .12)], 0x5a4a8a, 7, **ENG)
    m = Mdl('shrine'); [m.rock((1.5 - .22 * i, .55, 1.4 - .2 * i), (0, .3 + i * .5, 0), 0x8d8684, i + 40, 8, rough=.85) for i in range(5)]; m.box((.5, .06, .02), (0, 1.2, .56), 0xff8a4a, glow=2.4, bevel=.01); m.box((.06, .7, .02), (0, 1.2, .56), 0xff8a4a, glow=2.4, bevel=.01)
    m = Mdl('wallrun'); [m.rock((.8 + .3 * R.random(), .5, .6), (-3 + i * .62, .25 + .42 * (j), 0), 0x7d7675, i * 3 + j, 7, rough=.9) for i in range(10) for j in range(2 if i % 4 else 3)]
    m = Mdl('shard2'); m.rock((.5, .42, .5), (0, 0, 0), 0x5a5058, 3, 9, rough=.85)
    m = Mdl('gem'); m.tube([(0, -.5, 0, .02), (0, 0, 0, .26), (0, .5, 0, .02)], 0xff8a4a, 6, flat=10, glow=1.8, edge=1)
