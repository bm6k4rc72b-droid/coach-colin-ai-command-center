# Faultborn in Lompoc. Davin Rook, his slab sword the Keel, his mantle of flint, and the street furniture the fight goes through. All original designs.
def f_rook():
    b = Body('f_rook', 'male', mixd(CA, EA, .2), .82, -.12, [HF('rectangular', .35), ('chin/chin-width-incr', .2), ('nose/nose-scale-horiz-decr', .2)], .95, (1.07, 1.04)); y = b.fc[:, 1]; e = b.em; x = b.fc[:, 0]; W = b.w
    def dust(P, N, c): k = np.array([noise.noise(Vector(p * 8)) for p in P]); g = np.clip(k * .5 - .05, 0, .4)[:, None]; return c * (1 - g) + np.array([.40, .30, .20]) * g
    b.skin(0xc08e6e, 0x8c5648, 0x4f7f86, sel=(y > 1.36) | arms(b), paint=dust, brow=0x5a4a38, browt=1.15, stub=.35)
    # hair: sun-bleached, shaved at the sides, swept back and tied
    h = b.hairline(.062, .055, -.02); b.cut(b.hairline(.058, .012, -.055), 0x6e5b44, off=.0025, **HAI); b.hair(0xcdb78c, h, 520, .125, (.10, .16, -1), .026, .0042, wave=.003, drop=.35, base=.010, seed=12); R = np.random.default_rng(4)
    for i in range(16): a = R.uniform(-1, 1); L = R.uniform(.10, .19); b.tube([(a * .018, e[1] + .045 + R.uniform(-.01, .02), e[2] - .185, .007), (a * .04, e[1] + .05, e[2] - .185 - L * .45, .007), (a * .06, e[1] + .02 - L * .25, e[2] - .19 - L * .7, .005), (a * .07, e[1] - L * .75, e[2] - .19 - L * .78, .001)], 0xc4ab7c, 5, bind='head', **HAI)
    b.tube([(math.cos(t) * .024, e[1] + .045 + math.sin(t) * .026, e[2] - .182, .006) for t in np.linspace(0, 2 * pi, 14)], 0x2f6f73, 6, bind='head', **LEAT)
    for i in range(9): a = (i - 4) * .011; b.tube([(a, e[1] + .078, e[2] + .012, .005), (a * 1.6 + .012, e[1] + .088, e[2] + .034, .0045), (a * 2.1 + .028, e[1] + .058 - .003 * abs(i - 4), e[2] + .046, .001)], 0xd6c194, 5, bind='head', **HAI)
    # quilted work vest in deep teal, open at the arms, over a faded shirt
    b.cut((y > .96) & (y < 1.47) & (W('uaL', 'uaR', 'faL', 'faR') < .22), 0x24474d, off=lambda v: .022 + .004 * np.sin(v[:, 1] * 95), smooth=4, thick=.012, **LEAT); b.sheet(lambda u, v: tuple(b.at((u - .5) * .07, 1.42 - .36 * v, off=.030)), 5, 16, 0xb9ab8c, thick=.004, bind='skin', **CLO)
    for i in range(6): p = b.at(.045, 1.38 - i * .058, off=.040); b.lathe([(.001, .006), (.009, .004), (.010, 0)], tuple(p), 0xb58a4a, 10, rot=(pi / 2, 0, 0), bind='skin', **MET)
    # one climbing harness: a wide strap over the right shoulder that carries the Keel
    P = []
    for t in np.linspace(0, 1, 46): a = t * 2 * pi; xx = -.165 * math.cos(a); yy = 1.24 + .20 * math.cos(a); q = b.at(xx, yy, back=math.sin(a) < 0, off=.036) if abs(math.sin(a)) > .22 else np.array([xx * 1.18, yy, .11 * math.sin(a)]); P.append((*q, .021))
    b.tube(P, 0x4a3222, 8, sq=.5, bind='skin', **LEAT); b.box((.075, .062, .02), tuple(b.at(-.03, 1.26, off=.056)), 0xb58a4a, rot=(0, 0, .8), bevel=.008, bind='chest', **ENG)
    # basalt pauldron on the right, grown out of him, with a hot seam
    b.cuff('uaR', 'faR', -.22, .34, .12, 0x2c2a30, prof=[.03, .088, .116, .124, .118, .108], bind='uaR', n=9, **{**STO, 'flat': 18}); o = b.J('uaR')
    for i in range(6): a = -1.2 + i * .5; p = np.array([o[0] - .05 - .035 * math.cos(a * .8), o[1] + .055 + .02 * math.cos(a), o[2] + .085 * math.sin(a)]); b.rock((.075, .05 + .02 * math.cos(a), .07), tuple(p), 0x34313a, 30 + i, 7, bind='uaR', **{q: v for q, v in STO.items() if q not in ('flat', 'edge')})
    # storm scarf: marigold, wound twice, two long tails that ride on the cape bones
    for i, (yy, r, of) in enumerate(((1.452, .034, .036), (1.478, .030, .030), (1.434, .026, .052))): b.tube([(*(p + [0, .008 * math.sin(k * .9 + i * 2), 0]), r * (1 + .16 * math.sin(k * 1.7 + i))) for k, p in enumerate(b.around(yy, 30, of))], (0xd88a1e, 0xc47714, 0xe09a30)[i], 10, bind='chest', cap=False, sq=.9, jit=.06, **CLO)
    for i, (x0, w, L, c) in enumerate(((-.05, .17, 1.02, 0xd88a1e), (.055, .13, .78, 0xc47714))): b.sheet(lambda u, v, x0=x0, w=w, L=L, i=i: (x0 + (u - .5) * w * (1 - .15 * v) + .05 * v * (1 if i else -1), 1.47 - L * v - (.05 * abs(math.sin(u * 17 + i)) * v ** 3), -.13 - .10 * math.sin(min(1, v * 1.6) * pi / 2) - .02 * i + .016 * math.sin(u * 9 + v * 5)), 12, 26, c, thick=.008, bind=['cp1', 'cp2', 'cp3'], **CLO)
    # canvas trousers with knee plates cut from old number-plate steel, wide belt, tool rolls
    b.cut((y > .12) & (y < 1.0) & (W('hips', 'thL', 'thR', 'shL', 'shR', 'spine') > .5), 0x4b4438, off=lambda v: .017 + .02 * sm(.62, .42, v[:, 1]) * sm(.28, .38, v[:, 1]), fold=.017, smooth=3, thick=.01, **CLO); b.boots(0x3a271b, .38, trim=0x8a6a42); b.belt(1.02, 0x3a271b, 0xb58a4a, off=.032, h=.07); b.belt(.955, 0x5a3b24, None, off=.040, h=.035)
    for S, g in (('L', 1), ('R', -1)):
        b.cuff('th' + S, 'sh' + S, .84, 1.0, .078, 0x6f7678, prof=[.076, .086, .088, .080], bind='sh' + S, sq=.9, **ENG)
        for i in range(4): c = b.limb('sh' + S, 'ft' + S, .30 + i * .17); b.ring(c[1], .007, 0x1c1410, off=.022, c=c, n=18, bind='sh' + S, **LEAT)
        wrap(b, 'fa' + S, 'hd' + S, .22, .92, 0xb9a47c if S == 'L' else 0x2f6f73, 9, .010); b.cuff('fa' + S, 'hd' + S, .08, .24, .056, 0x4a3222, **LEAT)
    b.coat(0x3a3a34, .96, .52, 1.34, (pi / 2, .95), .07, .044, rag=.10); b.box((.07, .10, .05), (.175, .92, .04), 0x5a3b24, bevel=.012, bind='hips', **LEAT); b.tube([(-.17, .97, .05, .013), (-.185, .80, .075, .011)], 0xb58a4a, 8, bind='hips', **MET)
    # the Keel: two metres of ship plate and rail around a core of fault-stone. Grip at 0, edge towards -x, blade along +y
    m = Mdl('f_keel'); ST = dict(metal=.9, rough=.34, paint=.22, edge=.7); OLD = dict(metal=.8, rough=.42, paint=.2, edge=.6)
    out = [(.055, .24), (-.115, .27), (-.150, .45), (-.158, .85), (-.166, 1.25), (-.178, 1.55), (-.150, 1.74), (-.02, 1.93), (.085, 1.88), (.030, 1.72), (.085, 1.58), (.085, 1.05), (.060, 1.00), (.060, .86), (.085, .82), (.085, .46), (.062, .42)]
    n = len(out); th = .021; v = [(px, py, th * s) for s in (1, -1) for px, py in out]; cx = -.03; inn = [(cx + (px - cx) * .80, .24 + (py - .24) * .985 + .008) for px, py in out]
    face = [(px, py, th * 1.0 * s) for s in (1, -1) for px, py in inn]
    edge = [(px, py, .003 * s if px < -.09 or py > 1.72 else th * s) for s in (1, -1) for px, py in out]
    m.add(edge + face, [[i, (i + 1) % n, 2 * n + (i + 1) % n, 2 * n + i] for i in range(n)] + [[n + (i + 1) % n, n + i, 3 * n + i, 3 * n + (i + 1) % n] for i in range(n)] + [[(i + 1) % n, i, n + i, n + (i + 1) % n] for i in range(n)], 0xaeb4b8, **{**ST, 'flat': 14})
    for s in (1, -1):   # faces in panels, leaving a slot where the stone shows
        for a, c, l, r in ((.26, .52, -.105, .045), (1.44, 1.70, -.135, .050)): m.box((r - l, c - a, .006), ((l + r) / 2, (a + c) / 2, s * (th + .001)), 0x5b6468, bevel=.004, **OLD)
        m.box((.052, .95, .006), (-.115, .98, s * (th + .001)), 0x7d868a, bevel=.003, **OLD); m.box((.040, .95, .006), (.045, .98, s * (th + .001)), 0x5b6468, bevel=.003, **OLD)
        for i in range(7): m.lathe([(.001, .007), (.008, .005), (.010, 0)], (.045, .56 + i * .14, s * (th + .004)), 0xb58a4a, 8, rot=(s * pi / 2, 0, 0), **MET)
        for i in range(5): m.rock((.050, .10, .012), (-.040 + .008 * (i % 2), .60 + i * .19, s * (th + .001)), 0x26242a, 60 + i, 7, metal=.5, rough=.8, paint=.1)
        m.tube([(-.040 + .012 * math.sin(i * 2.3), .52 + i * .092, s * (th + .010), .0045) for i in range(11)], 0xff7a2a, 5, glow=2.6)
    m.tube([(.075, .30 + i * .15, 0, .017 if i % 2 else .013) for i in range(9)], 0x4a4f52, 8, **OLD); m.box((.30, .055, .075), (-.02, .215, 0), 0x3a3f42, bevel=.014, **OLD); m.box((.10, .075, .09), (-.15, .20, 0), 0x2c2a30, bevel=.02, metal=.5, rough=.75)
    m.tube([(0, -.24, 0, .019), (0, -.1, 0, .0175), (0, .06, 0, .0175), (0, .19, 0, .020)], 0x2a1b12, 10, **LEAT); m.tube([(math.cos(t * 6) * .0195, -.20 + t * .055, math.sin(t * 6) * .0195, .0042) for t in np.linspace(0, 7, 90)], 0xc47714, 5, **CLO); m.lathe([(.001, -.31), (.026, -.295), (.034, -.265), (.026, -.24), (.019, -.235)], (0, 0, 0), 0xb58a4a, 12, **ENG)
    for i in range(5):   # blades of flint for the mantle, longest last
        m = Mdl('f_flint%d' % i); L = .42 + .15 * i; w = .10 + .012 * i; prof = [(0, .0), (w * .55, .10), (w * .62, .38), (w * .40, .74), (0, 1.0), (-w * .36, .80), (-w * .50, .42), (-w * .40, .12)]; q = [(a, -c * L, 0) for a, c in prof]; k = len(q); mid = [(0, -.36 * L, .018), (0, -.36 * L, -.018)]
        m.add(q + mid, [[a, (a + 1) % k, k] for a in range(k)] + [[(a + 1) % k, a, k + 1] for a in range(k)], 0x4c5258, metal=.5, rough=.42, paint=.24, edge=.9, flat=10); m.tube([(.004 * math.sin(j), -.12 * L - j * .14 * L, .017 - .002 * j, .003) for j in range(5)], 0xff8a3a, 4, glow=1.6)
def f_town():
    WD = dict(metal=.0, rough=.85, paint=.2, edge=.4); PAI = dict(metal=.2, rough=.32, paint=.1, edge=.5); GLA = dict(metal=.3, rough=.06, paint=0, edge=0); RUB = dict(rough=.9, paint=.05)
    def car(name, col, L, Wd, hood, cab, tail, roof, van=0):   # invented saloon, pickup and van bodies
        m = Mdl(name); hw = Wd / 2; n = 13
        def fn(u, v):
            z = (u - .5) * L; a = v * pi; fr = abs(2 * u - 1); w = hw * (1 - .10 * fr ** 5); top = .80 - .10 * fr ** 6; s = math.sin(a) ** .32 * (1 if v not in (0, 1) else 0); return (-math.cos(a) * w * (1 if s > .3 else 1), .30 + (top - .30) * s, z)
        m.sheet(fn, 26, 14, col, thick=.02, **PAI); m.box((Wd * .92, .22, L * .97), (0, .34, 0), 0x17191b, bevel=.05, **RUB)
        for z, s in ((L / 2 - .03, 1), (-L / 2 + .03, -1)): m.box((Wd * .84, .34, .10), (0, .55, z), col, bevel=.05, **PAI); m.box((Wd * .88, .16, .14), (0, .38, z), 0x2a2d30, bevel=.04, **MET); [m.box((.32, .12, .06), (g * Wd * .33, .62, z + s * .03), 0xfff0d0 if s > 0 else 0xff2a18, bevel=.02, glow=1.1 if s > 0 else .7) for g in (1, -1)]
        z0, z1 = cab; h = roof - .78; m.box((Wd * .86, h, z1 - z0), (0, .78 + h / 2, (z0 + z1) / 2), 0x10181c, taper=(.84, .74 if not van else .95), bevel=.05, **GLA); m.box((Wd * .72, .05, (z1 - z0) * (.74 if not van else .95)), (0, roof, (z0 + z1) / 2), col, bevel=.02, **PAI)
        for g in (1, -1): [m.tube([(g * Wd * .425, .80, z, .035), (g * Wd * .36, roof - .01, (z0 + z1) / 2 + (z - (z0 + z1) / 2) * (.74 if not van else .95), .03)], col, 6, **PAI) for z in (z0 + .04, (z0 + z1) / 2, z1 - .04)]
        if tail: m.box((Wd * .84, .05, tail[1] - tail[0]), (0, .74, (tail[0] + tail[1]) / 2), 0x202326, bevel=.01, **RUB); [m.box((.08, .32, tail[1] - tail[0]), (g * Wd * .44, .86, (tail[0] + tail[1]) / 2), col, bevel=.02, **PAI) for g in (1, -1)]; m.box((Wd * .9, .32, .07), (0, .86, tail[0]), col, bevel=.02, **PAI)
        for g in (1, -1):
            for z in (L * .31, -L * .30): m.lathe([(.05, .10), (.20, .11), (.23, .07), (.33, .08), (.345, 0), (.33, -.11), (.2, -.11)], (g * hw * .93, .345, z), 0x121314, 18, rot=(0, 0, -g * pi / 2), **RUB); m.lathe([(.001, .13), (.06, .13), (.19, .09), (.22, .10)], (g * hw * .93, .345, z), 0x9aa0a4, 12, rot=(0, 0, -g * pi / 2), **MET)
    car('f_car', 0x9a4a30, 4.5, 1.8, 0, (-1.35, .95), None, 1.42); car('f_ute', 0x5c7a80, 5.3, 1.95, 0, (-.35, 1.25), (-2.55, -.45), 1.72); car('f_van', 0xc9bfa6, 5.0, 1.95, 0, (-2.35, 1.55), None, 2.05, 1)
    m = Mdl('f_lamp'); m.lathe([(.20, 0), (.20, .1), (.10, .3), (.075, 1.2), (.06, 6.4)], (0, 0, 0), 0x3a4a48, 12, **OLDM); m.tube([(0, 6.3, 0, .05), (0, 6.9, .4, .045), (0, 7.05, 1.5, .04)], 0x3a4a48, 8, **OLDM); m.box((.26, .10, .55), (0, 7.02, 1.7), 0x3a4a48, bevel=.03, **OLDM); m.box((.20, .03, .42), (0, 6.96, 1.7), 0xffc27a, bevel=.01, glow=3.2, ao=0)
    m = Mdl('f_pole'); m.tube([(0, -.3, 0, .17), (0, 5, 0, .15), (.02, 10.4, 0, .11)], 0x4a3a2a, 10, **WD); [m.box((2.4, .13, .11), (0, yy, .06), 0x4a3a2a, bevel=.02, **WD) for yy in (9.8, 8.9)]; [m.lathe([(.03, 0), (.06, .04), (.045, .09), (.06, .13), (.02, .2)], (x, yy + .06, .06), 0x7fa8a0, 9, rough=.15) for x in (-1.1, -.55, .55, 1.1) for yy in (9.8, 8.9)]; m.lathe([(.22, 0), (.26, .05), (.26, .85), (.2, .95), (.001, 1.0)], (.0, 7.4, .36), 0x8a9090, 14, **OLDM)
    m = Mdl('f_palm'); m.tube([(math.sin(i * .35) * .10, i * .95, math.cos(i * .3) * .08, .26 - .008 * i + (.03 if i % 2 else 0)) for i in range(11)], 0x5a4632, 11, jit=.05, **WD); R = np.random.default_rng(6)
    for i in range(26):
        a = i * 2.4; el = R.uniform(-.7, .95); L = R.uniform(1.7, 2.5); d = np.array([math.cos(a), 0, math.sin(a)]); P = [np.array([0, 9.5, 0]) + d * L * t * math.cos(el * (1 - t)) + np.array([0, 1, 0]) * (L * t * math.sin(el) - 1.3 * t * t) for t in np.linspace(0, 1, 7)]; sd = np.array([-d[2], 0, d[0]])
        m.sheet(lambda u, v, P=P, sd=sd: tuple(np.array([np.interp(v * 6, range(7), [p[k] for p in P]) for k in range(3)]) + sd * (u - .5) * .55 * math.sin(min(1, v * 1.25 + .12) * pi) ** .7 + np.array([0, -.16 * abs(2 * u - 1), 0])), 2, 9, (0x6d7a34, 0x87803a, 0x7a5a2a)[i % 3 if el > -.2 else 2], thick=.012, rough=.7, paint=.2)
    m = Mdl('f_oak'); m.tube([(0, -.2, 0, .42), (.1, 1.2, 0, .30), (.05, 2.4, .1, .26), (.2, 3.8, .1, .12)], 0x3a2f26, 10, jit=.06, **WD)
    for i in range(11): a = i * 2.4; r = .6 + .16 * i; p = (math.cos(a) * r, 3.4 + 1.5 * math.sin(i * 1.7) * .5 + (1.2 if i % 3 == 0 else .2), math.sin(a) * r); m.tube([(.05, 2.2, .1, .13), (p[0] * .5, 2.9, p[2] * .5, .09), (*p, .03)], 0x3a2f26, 6, **WD); m.rock((1.25, .85, 1.25), p, (0x4f5a2c, 0x5e6430, 0x6d6a34)[i % 3], i + 5, 15, rough=.95, paint=.4)
    m = Mdl('f_flower'); [m.tube([(math.cos(i * 2.4) * .13 * (i % 4), 0, math.sin(i * 2.4) * .13 * (i % 4), .012), (math.cos(i * 2.4) * .19 * (i % 4), .55 + .1 * (i % 3), math.sin(i * 2.4) * .19 * (i % 4), .010)], 0x4f6a2c, 4, rough=.8) for i in range(9)]; [m.ico((.075, .05, .075), (math.cos(i * 2.4) * .19 * (i % 4), .58 + .1 * (i % 3), math.sin(i * 2.4) * .19 * (i % 4)), 0xffffff, 1, rough=.7, paint=.15) for i in range(9)]
    m = Mdl('f_fence'); [m.box((.14, 1.7, .025), (-1.42 + i * .149, .85, 0), 0x8a7458, bevel=.004, jit=.004, **WD) for i in range(20)]; [m.box((3, .09, .05), (0, yy, -.04), 0x6a563e, bevel=.008, **WD) for yy in (.4, 1.35)]; m.box((.1, 1.85, .1), (-1.5, .92, -.05), 0x6a563e, bevel=.01, **WD)
    m = Mdl('f_tank'); m.lathe([(.001, 21.6), (2.0, 20.9), (3.6, 19.4), (3.7, 15.2), (3.2, 14.4), (.9, 13.4), (.7, 12.8), (.7, 0)], (0, 0, 0), 0xb7ab8e, 30, **OLDM); [m.tube([(math.cos(a) * 5, 0, math.sin(a) * 5, .19), (math.cos(a) * 3.4, 15, math.sin(a) * 3.4, .16)], 0x7a6f5a, 9, **OLDM) for a in np.arange(6) * pi / 3]; [m.lathe([(r, yy - .08), (r + .12, yy), (r, yy + .08)], (0, 0, 0), 0x7a6f5a, 30, **OLDM) for yy, r in ((5, 4.45), (10, 3.9), (15.2, 3.75))]
    m = Mdl('f_bus'); m.box((2.5, 2.35, 9.2), (0, 1.75, 0), 0xd08a22, bevel=.16, **PAI); [m.box((.04, .72, .92), (g * 1.25, 2.15, -3.9 + i * 1.12), 0x10181c, bevel=.03, **GLA) for g in (1, -1) for i in range(8)]; m.box((2.1, .95, .05), (0, 2.1, 4.6), 0x10181c, bevel=.03, **GLA); [m.box((.03, .10, 9), (g * 1.262, yy, 0), 0x17191b, bevel=.005, **RUB) for g in (1, -1) for yy in (1.1, 1.5)]; [m.lathe([(.05, .13), (.3, .14), (.47, .1), (.49, 0), (.47, -.14)], (g * 1.15, .49, z), 0x121314, 18, rot=(0, 0, -g * pi / 2), **RUB) for g in (1, -1) for z in (3.0, -2.6)]
    m = Mdl('f_gantry')   # a launch tower on the coast hills, seen from town
    for g in (1, -1):
        for h in (1, -1): m.box((.9, 66, .9), (g * 5, 33, h * 5), 0x8a3a24, bevel=.05, **OLDM)
    for i in range(11): yy = 3 + i * 6; [m.box((10, .5, .5), (0, yy, h * 5), 0x8a3a24, bevel=.03, **OLDM) for h in (1, -1)]; [m.box((.5, .5, 10), (g * 5, yy, 0), 0x8a3a24, bevel=.03, **OLDM) for g in (1, -1)]; [m.tube([(g * 5, yy, -5 * (1 if i % 2 else -1), .2), (g * 5, yy + 6, 5 * (1 if i % 2 else -1), .2)], 0x9a9488, 6, **OLDM) for g in (1, -1)]
    m.lathe([(.001, 58), (.9, 55), (1.9, 49), (1.9, 6), (2.3, 2), (1.4, 1)], (13, 0, 0), 0xd8d2c4, 26, **PAI); m.box((7, 1, 1.6), (7.5, 44, 0), 0x9a9488, bevel=.05, **OLDM); m.box((34, 3, 26), (4, -.6, 0), 0x6a655a, bevel=.3, rough=.9)
    # what walls and roofs break into
    BR = dict(rough=.9, paint=.25, edge=.6); R = np.random.default_rng(12)
    m = Mdl('f_wall0'); m.box((1.5, 1.1, .16), (0, 0, 0), 0xb8a68a, bevel=.02, jit=.07, **BR); [m.box((.05, 1.0, .10), (x, .02, -.10), 0x7a5f40, bevel=.006, jit=.01, **WD) for x in (-.5, 0, .5)]
    m = Mdl('f_wall1'); [m.box((.40, .19, .19), ((i - 1) * .41 + (.2 if j % 2 else 0) + R.uniform(-.02, .02), (j - 1.5) * .2, R.uniform(-.02, .02)), 0x9a8f7c, rot=(R.uniform(-.05, .05), 0, 0), bevel=.012, jit=.01, **BR) for j in range(4) for i in range(3) if R.random() > .18]
    m = Mdl('f_wall2'); m.rock((.62, .5, .24), (0, 0, 0), 0xa8977c, 3, 9, rough=.9)
    m = Mdl('f_roof0'); m.box((1.7, .07, 1.3), (0, 0, 0), 0x5a4030, bevel=.01, jit=.05, **BR); [m.box((.09, .16, 1.5), (x, -.10, 0), 0x7a5f40, bevel=.01, **WD) for x in (-.6, .1, .7)]
    m = Mdl('f_beam'); m.box((.14, .22, 2.6), (0, 0, 0), 0x7a5f40, bevel=.01, jit=.03, **WD)
    m = Mdl('f_glass'); m.add([(0, 0, 0), (.24, .05, 0), (.12, .30, 0), (0, 0, .008), (.24, .05, .008), (.12, .30, .008)], [[0, 2, 1], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], 0x9fc4c4, metal=.3, rough=.05)
OLDM = dict(metal=.7, rough=.5, paint=.3, edge=.7); CAST['f_rook'] = f_rook; CAST['f_town'] = f_town
