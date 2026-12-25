# People dressed for a New York December: puffers, wool coats, scarves, knit hats and boots. All invented. KF (green) is the coat, KA (blue) the scarf and hat.
def cold(n, sex, eth, mu, wt, skin, face=(), wide=(1, 1), lip=0x8f5248, eye=0x3a2412, brow=0x1c120c, stub=0):   # skin only where it shows, so nothing pokes through when the model is thinned out
    b = Body(n, sex, eth, mu, wt, list(face) or [HF('oval', .3)], .55, wide); b.skin(skin, lip, eye, sel=(b.w('head', 'neck', 'hdL', 'hdR') > .35), brow=brow, stub=stub); return b
def boots(b, col): b.cut((b.fc[:, 1] < .27) & (b.w('ftL', 'ftR', 'shL', 'shR') > .5), col, off=.017, smooth=3, fold=.004, **LEAT); [b.ring(.262, .013, col, off=.018, c=np.array([*b.limb('sh' + S, 'ft' + S, .5)[[0]], .262, b.limb('sh' + S, 'ft' + S, .5)[2]]), n=20, bind='sh' + S, **CLO) for S in 'LR']; shoes(b, col, 0x1a1816)
def scarf(b, col, k=1.32, tail=.36, side=1):
    for i, (y, r) in enumerate(((1.462, .036), (1.500, .034), (1.532, .028))): b.tube([(*(p + [0, .010 * math.sin(a * 2 + i), .012 * max(0, math.cos(a))]), r * (1 + .12 * math.sin(a * 5 + i * 2))) for p, a in zip(nk(b, y, k - i * .05), np.linspace(0, 2 * pi, 30))], col, 9, sq=.8, bind='chest', cap=False, **CLO)
    p = b.at(side * .055, 1.42, off=.060)
    b.sheet(lambda u, v: (p[0] + (u - .5) * .115, p[1] - tail * v, b.at(side * .055, max(1.0, p[1] - tail * v), off=.055)[2] + .008 * math.sin(u * 9 + v * 3)), 6, 10, col, thick=.014, bind='chest', **CLO)
    for i in range(7): x = p[0] - .05 + i * .0167; z = b.at(side * .055, max(1.0, p[1] - tail), off=.055)[2]; b.tube([(x, p[1] - tail, z + .006, .004), (x, p[1] - tail - .045, z + .008, .002)], col, 5, bind='chest', **CLO)
def beanie(b, col, pom=None, up=.0):
    e = b.em; z = e[2] - .088; R_ = [(math.cos(t) * 1.0, math.sin(t)) for t in np.linspace(0, pi / 2, 9)]
    b.sheet(lambda u, v: (math.sin(u * 2 * pi) * .102 * max(.02, math.cos(v * pi / 2)) ** .55 * (1 + .012 * math.sin(u * 2 * pi * 26)), e[1] + .042 + up + .128 * math.sin(v * pi / 2), z + .002 + math.cos(u * 2 * pi) * .121 * max(.02, math.cos(v * pi / 2)) ** .55 * (1 + .012 * math.sin(u * 2 * pi * 26)) - .016 * v), 104, 10, col, thick=.006, bind='head', **CLO)
    b.tube([(math.sin(a) * .106, e[1] + .052 + up, z + .002 + math.cos(a) * .125, .024 + .0016 * (i % 2)) for i, a in enumerate(np.linspace(0, 2 * pi, 53))], col, 8, sq=.55, bind='head', cap=False, **CLO)
    if pom: b.ico((.036, .034, .036), (0, e[1] + .192 + up, z - .014), pom, 3, bind='head', **CLO)
def quilt(b, col, lo, off=.050):   # a puffer: one fat shell, then the stitched rolls
    top(b, col, lo=lo, off=off, fold=.012, thick=.012, rough=.55); ys = np.arange(lo + .035, 1.40, .072)
    for y in ys: b.tube([(*p, .024) for p in b.around(float(y), 34, off - .006)], col, 7, sq=1.3, bind='skin', cap=False, **{**CLO, 'rough': .5})
    for S in 'LR':
        for a, c, ts, r0 in (('ua', 'fa', (.28, .52, .76), .086), ('fa', 'hd', (.04, .30, .56, .80), .070)):
            for t in ts: p = b.limb(a + S, c + S, t); q = b.limb(a + S, c + S, min(1, t + .1)); d = (q - p) / (np.linalg.norm(q - p) + 1e-9); u = np.cross(d, [0, 0, 1]); u /= np.linalg.norm(u) + 1e-9; w = np.cross(d, u); r = r0 * (1 - .16 * t); b.tube([(*(p + (u * math.cos(h) + w * math.sin(h)) * r), .020) for h in np.linspace(0, 2 * pi, 17)], col, 6, bind=a + S, cap=False, **{**CLO, 'rough': .5})
def y_c1():   # red-nosed man in a puffer and a knit hat
    b = cold('y_c1', 'male', CA, .5, .25, 0xc98f74, [HF('oval', .3)], (1.03, 1.03), lip=0x9c5a50, stub=.35); trousers(b, 0x232a38, off=.016); quilt(b, KF, .90); z = b.at(0, 1.2, off=.075); b.tube([(*b.at(0, y, off=.072), .007) for y in np.linspace(.95, 1.44, 12)], 0x1a1a1c, 6, bind='chest', **MET); scarf(b, KA, 1.30, .20, -1); boots(b, 0x3a2618); beanie(b, KA, 0xe8e4da)
def y_c2():   # long wool coat, wrapped scarf, hair to the shoulder
    b = cold('y_c2', 'female', LAT, .4, -.1, 0xb88062, [HF('oval', .35), ('mouth/mouth-scale-horiz-incr', .12)], lip=0xa03a3c); trousers(b, 0x17161a, off=.008); top(b, KF, lo=.90, off=.030, fold=.012, thick=.010); b.coat(KF, 1.02, .52, 1.36, open_=(pi / 2, .02), folds=.05, off=.034, thick=.012); lapels(b, KF, 1.12, .042); b.belt(1.055, KF, off=.044, h=.045); buttons(b, .05, (1.10, 1.2, 1.3), 0x2a1c12, .040); buttons(b, -.05, (1.10, 1.2, 1.3), 0x2a1c12, .040); scarf(b, KA, 1.26, .30, 1); boots(b, 0x201612); longhair(b, 0x2a1a12, 300, 5)
def y_c3():   # overcoat to the knee over a suit, grey at the sides
    b = cold('y_c3', 'male', AF, .55, .15, 0x6e4733, [HF('square', .3)], (1.05, 1.03), lip=0x5c342e, stub=.35); trousers(b, 0x1d1e24, off=.016); top(b, KF, lo=.90, off=.034, fold=.010, thick=.012); b.coat(KF, 1.02, .50, 1.24, open_=(pi / 2, .03), folds=.03, off=.036, thick=.012); lapels(b, KF, 1.10, .046); buttons(b, .03, (1.02, 1.12, 1.22), 0x15130f, .044); scarf(b, KA, 1.28, .26, 1); shoes(b, 0x151212); b.hair(0x2c2a2a, b.hairline(.055), 420, .012, (0, .3, -.6), .004, .003, wave=.004, base=.003)
def y_c4():   # puffer to the hip, bobble hat, hair out of the sides
    b = cold('y_c4', 'female', EA, .35, 0, 0xd2a482, [HF('round', .35)], lip=0xb0605c); trousers(b, 0x2c3a52, off=.012); quilt(b, KF, .86, .044); b.tube([(*b.at(0, y, off=.066), .006) for y in np.linspace(.90, 1.44, 12)], 0xd8d4cc, 6, bind='chest', **MET); scarf(b, KA, 1.28, .26, 1); boots(b, 0x5a4030); longhair(b, 0x120e0e, 260, 7); beanie(b, KA, KA)
def y_c5():   # a big man in a parka, fur round the hood
    b = cold('y_c5', 'male', CA, .45, .75, 0xc88e74, [HF('round', .35)], (1.10, 1.10), lip=0x9c5a50, brow=0x8a8278, stub=.8); trousers(b, 0x3a352c, off=.018); top(b, KF, lo=.84, off=.046, fold=.022, thick=.012); b.tube([(*b.at(0, y, off=.062), .008) for y in np.linspace(.88, 1.44, 12)], 0x2a2620, 6, bind='chest', **LEAT); R = np.random.default_rng(3)
    b.tube([(*(p + [0, .03 * (1 - math.cos(a)) , -.03 * (1 - math.cos(a))]), .040 + .005 * R.random()) for p, a in zip(nk(b, 1.478, 1.34), np.linspace(0, 2 * pi, 44))], 0x8a6e50, 9, bind='chest', cap=False, **HAI)
    for g in (1, -1): b.box((.13, .13, .03), tuple(b.at(g * .12, .985, off=.070)), KF, bevel=.012, bind='hips', **CLO)
    boots(b, 0x2a2420); beanie(b, KA)
CAST.update({k: globals()[k] for k in ('y_c1', 'y_c2', 'y_c3', 'y_c4', 'y_c5')})
