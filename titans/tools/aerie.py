# Hald's Orchards: islands that hang over the gulf in Rimebrand and keep their own spring. Rock torn out by the roots, a cottage with its lamps lit, trees in blossom, and a small temple on a cliff. Drawn from nothing.
RKS = dict(metal=0, rough=.92, paint=.35, edge=.3, flat=30); OKW = dict(metal=0, rough=.85, paint=.4, edge=.35)
def ibase(m, R_, D, seed, top, nu, nv):   # skyhouse's island, with ledges cut deeper and the grass hanging over the lip
    isle(m, R_, D, seed=seed, nu=nu, nv=nv, top=top)
    G = np.random.default_rng(int(seed * 100))
    for i in range(int(R_ * 62)):   # turf that hangs over the lip, a strand at a time, in tufts
        a = G.random() * TAU; a += .035 * math.sin(a * 41 + seed); rim = R_ * (.90 + .22 * fn(math.cos(a) * 1.7 + seed, math.sin(a) * 1.7, 3.1, 3)); q = rim * (.95 + .055 * G.random()); x, z = math.sin(a) * q, math.cos(a) * q; y = top(x, z) - 1.7; L = (.5 + 2.6 * G.random() ** 3) * (.6 + .8 * fn(math.cos(a) * 9, math.sin(a) * 9, seed, 2)); w = .05 + .07 * G.random(); s = AR(math.cos(a), 0, -math.sin(a)) * w; o = AR(math.sin(a), 0, math.cos(a)); d = AR(G.normal() * .12, 0, G.normal() * .12); p = AR(x, y, z)
        m.add([tuple(p - s), tuple(p + s), tuple(p + s * .8 + o * .45 - AR(0, L * .35, 0)), tuple(p - s * .8 + o * .45 - AR(0, L * .35, 0)), tuple(p + d + o * .5 - AR(0, L, 0))], [[0, 1, 2, 3], [3, 2, 4]], (0x37591f, 0x48702a, 0x2c4a1c, 0x5b7a33)[i % 4], metal=0, rough=.95, paint=.4, sway=.05)
    for i in range(int(R_ * 1.1)):   # roots that never let go of the idea of ground
        a = G.random() * TAU; r0 = R_ * (.35 + .45 * G.random()); y0 = -D * (.18 + .35 * (1 - r0 / R_)); P = [(math.sin(a) * r0, y0, math.cos(a) * r0, .16 + .12 * G.random())]
        for k in range(6): p = P[-1]; P.append((p[0] + G.normal() * .55, p[1] - 1.1 - G.random() * 1.4, p[2] + G.normal() * .55, p[3] * .74))
        m.tube(P, 0x3b2c1f, 5, metal=0, rough=.95, paint=.4)
def lamp(m, x, y, z, h=3.0, face=0):   # a crook with a lantern on it
    c, s = math.sin(face), math.cos(face); m.tube([(x, y - .4, z, .09), (x, y + h * .8, z, .07), (x + c * .25, y + h, z + s * .25, .055), (x + c * .7, y + h * 1.02, z + s * .7, .045), (x + c * .85, y + h * .93, z + s * .85, .035)], 0x3a2b1f, 7, **OKW); X, Y, Z = x + c * .85, y + h * .93, z + s * .85
    m.lathe([(.02, 0), (.20, -.10), (.24, -.16), (.17, -.18)], (X, Y, Z), 0x2c2620, 8, metal=.6, rough=.5); m.lathe([(.15, -.18), (.17, -.36), (.14, -.52)], (X, Y, Z), 0xffb45c, 8, glow=3.2, **HOT); m.lathe([(.16, -.52), (.19, -.55), (.06, -.62), (.01, -.66)], (X, Y, Z), 0x2c2620, 8, metal=.6, rough=.5)
def rocks(m, G, n, R_, top, ok=lambda x, z: True):
    for i in range(n):
        for _ in range(20):
            a = G.random() * TAU; r = R_ * .84 * math.sqrt(G.random()); x, z = math.sin(a) * r, math.cos(a) * r
            if ok(x, z): break
        s = .25 + .9 * G.random() ** 2; P = []; k = G.random() * 50
        def f(u, v, s=s, k=k): a, b = u * TAU, v * pi; d = AR(math.sin(b) * math.cos(a), math.cos(b) * .72, math.sin(b) * math.sin(a)); q = s * (.75 + .6 * fn(d[0] * 1.6 + k, d[1] * 1.6, d[2] * 1.6, 3)); return (x + d[0] * q, top(x, z) + d[1] * q + s * .1, z + d[2] * q)
        m.sheet(f, 12, 8, rockcol, **RKS)
def cottage(m, x, y, z, face, k=1.0, seed=1):   # river stone below, plaster and oak above, a roof of thick straw that sags where it is tired
    G = np.random.default_rng(seed); c, s = math.cos(face), math.sin(face); W = lambda a, b, d: (x + (a * c + d * s) * k, y + b * k, z + (d * c - a * s) * k); RT = (0, face, 0); B = lambda sz, a, b, d, C, **o: m.box(tuple(q * k for q in sz), W(a, b, d), C, rot=RT, **o)
    B((7.2, 1.6, 5.2), 0, .3, 0, 0x6d675f, bevel=.1, **RKS); B((6.7, 2.7, 4.7), 0, 2.3, 0, 0xcdbd9c, bevel=.05, metal=0, rough=.95, paint=.3)
    for i in range(46):   # the stones of the foot, each its own
        e = G.integers(4); u = G.random() - .5; a, d = (u * 7.2, 2.62) if e == 0 else (u * 7.2, -2.62) if e == 1 else (3.62, u * 5.2) if e == 2 else (-3.62, u * 5.2); B((.5 + .5 * G.random(), .3 + .22 * G.random(), .34) if e < 2 else (.34, .3 + .22 * G.random(), .5 + .5 * G.random()), a, .1 + G.random() * .95, d, (0x7d766c, 0x5e5850, 0x8c8272)[i % 3], bevel=.1, **RKS)
    O = 0x3f2c1d
    for a in (-3.35, -1.1, 1.1, 3.35): [B((.24, 2.8, .24), a, 2.35, d, O, bevel=.03, **OKW) for d in (2.36, -2.36)]
    for d in (-2.35, 0, 2.35): [B((.24, 2.8, .24), a, 2.35, d, O, bevel=.03, **OKW) for a in (3.36, -3.36)]
    for yy in (1.05, 3.66): [B((7.0, .24, .26), 0, yy, d, O, bevel=.03, **OKW) for d in (2.36, -2.36)]; [B((.26, .24, 5.0), a, yy, 0, O, bevel=.03, **OKW) for a in (3.36, -3.36)]
    for g in (1, -1): m.tube([(*W(g * 1.2, 1.2, 2.4), .08 * k), (*W(g * 3.2, 3.6, 2.4), .08 * k)], O, 4, **OKW)
    H0, H1 = 3.4, 6.6   # the roof
    for g in (1, -1):
        def f(u, v, g=g): a = (u - .5) * 8.6; t = min(1, max(0, v)); sag = -.32 * math.sin(pi * u) * (1 - .3 * t); n = (fn(u * 9 + g * 4, v * 5, seed, 3) - .5) * .22; return W(a + (fn(v * 3, g, seed, 2) - .5) * .2, H0 - .55 + (H1 - H0 + .55) * max(0, t) ** .92 + sag + n, g * (3.55 * (1 - t) + .02))
        m.sheet(f, 40, 16, 0x8c6f3e, thick=.34 * k, metal=0, rough=.98, paint=.55, edge=.35)
    for i in range(420):   # straw
        g = 1 if G.random() < .5 else -1; u, v = G.random(), G.random(); f0 = lambda u, v: AR(*W((u - .5) * 8.6, H0 - .46 + (H1 - H0 + .55) * max(0, v) ** .92 - .32 * math.sin(pi * u) * (1 - .3 * v), g * (3.62 * (1 - v) + .04))); p, q = f0(u, v), f0(min(1, max(0, u + G.normal() * .006)), max(-.06, v - .12)); w = AR(c, 0, -s) * .035 * k; n = AR(0, .05 * k, 0); m.add([tuple(p - w), tuple(p + w), tuple(q + w + n), tuple(q - w + n)], [[0, 1, 2, 3]], (0xb8955a, 0x7d6234, 0xa08048)[i % 3], metal=0, rough=.98, paint=.3)
    m.tube([(*W((u - .5) * 8.7, H1 - .28 - .32 * math.sin(pi * u), 0), .24 * k) for u in np.linspace(0, 1, 14)], 0x6d5530, 8, metal=0, rough=.98, paint=.5)
    for g in (1, -1): m.add([W(g * 3.3, 3.5, 2.3), W(g * 3.3, 3.5, -2.3), W(g * 3.3, 6.2, 0)], [[0, 1, 2]], 0xc4b28e, metal=0, rough=.95, paint=.3); m.lathe([(.34 * k, .06), (.34 * k, 0), (.02, 0)], W(g * 3.36, 4.6, 0), 0xffb860, 14, rot=(0, face, -g * pi / 2), glow=1.8, **HOT)
    B((1.2, 2.3, .16), 0, 1.75, 2.42, 0x5b3b22, bevel=.05, **OKW); B((1.5, .2, .3), 0, 2.98, 2.42, O, bevel=.04, **OKW); m.ico(.06 * k, W(.42, 1.7, 2.55), 0xc09a4a, 1, metal=.9, rough=.3)
    for a in (-2.2, 2.2):
        for d in (2.38, -2.38): B((1.05, 1.15, .10), a, 2.4, d, 0xffb45a, bevel=.02, glow=1.7, **HOT); B((1.3, .14, .24), a, 1.76, d, O, bevel=.03, **OKW); B((1.3, .14, .2), a, 3.04, d, O, bevel=.03, **OKW); B((.07, 1.15, .16), a, 2.4, d, O, bevel=.01, **OKW); B((1.05, .07, .16), a, 2.4, d, O, bevel=.01, **OKW); [B((.42, 1.2, .07), a + g * .78, 2.4, d * 1.02, 0x3f5b4a, bevel=.02, **OKW) for g in (1, -1)]
    B((1.1, 5.2, 1.0), 3.5, 4.4, -1.0, 0x736b61, bevel=.12, **RKS); B((1.35, .3, 1.25), 3.5, 7.0, -1.0, 0x5e5850, bevel=.06, **RKS)
    for i in range(5): B((1.4 + G.random() * .4, .16, .62), G.normal() * .12, -.42 - i * .05, 3.2 + i * .8, 0x8d8678, bevel=.08, **RKS)
def fence(m, P, y):   # posts and two rails
    P = [AR(*p) for p in P]
    for i, p in enumerate(P): Y = y(p[0], p[1]); m.box((.16, 1.3, .16), (p[0], Y + .45, p[1]), 0x54402c, rot=(.04 * math.sin(i * 7), i, .05 * math.cos(i * 5)), bevel=.03, **OKW); i and [m.tube([(P[i - 1][0], y(*P[i - 1]) + h, P[i - 1][1], .05), (p[0], Y + h + .05 * math.sin(i * 3 + h), p[1], .05)], 0x6a5238, 5, **OKW) for h in (.45, .9)]
def blossom(m, s, seed, C, n0=5):   # a tree grown branch by branch, each fork carrying clouds of petals
    G = np.random.default_rng(seed); tips = []
    def grow(p, d, L, r, k):
        P = [(*p, r)]; q = AR(*p); d = AR(*d)
        for i in range(5): d = nrm(d + G.normal(size=3) * .20 + AR(0, .06 if k < 2 else -.05, 0)); q = q + d * L / 5; P.append((*q, r * (1 - .42 * (i + 1) / 5)))
        m.tube(P, 0x4a342a if k else 0x3f2d25, 9 if k == 0 else 6 if k < 3 else 4, metal=0, rough=.95, paint=.5, edge=.3, sway=.012 * k)
        if k >= 2: tips.append((q, L)); tips.append(((AR(*P[3][:3]) + q) / 2, L * .8))
        if k < 4:
            for i in range(3 if k else n0): u = nrm(np.cross(d, G.normal(size=3))); grow(tuple(q - d * L * .05 * i), tuple(nrm(d * (.75 if k else .55) + u * (.75 if k else 1.0) + AR(0, .15, 0))), L * (.74 if k else .66) * (.85 + .3 * G.random()), r * .54, k + 1) if not (k == 3 and i == 2) else None
    grow((0, -.6, 0), (.12, 1, .06), 3.1 * s, .42 * s, 0)
    for j, (q, L) in enumerate(tips):
        for i in range(5):
            d = nrm(G.normal(size=3) * (1, .7, 1)); p = q + d * L * .42 * G.random() ** .5 + AR(0, .1, 0); u = nrm(np.cross(d, G.normal(size=3))) * (.30 + .22 * G.random()) * s ** .5; w = nrm(np.cross(d, u)) * np.linalg.norm(u) * .8
            m.add([tuple(p - u), tuple(p - u * .3 + w), tuple(p + u + d * .10), tuple(p + u * .3 - w)], [[0, 1, 2, 3]], C[(i + j) % len(C)], metal=0, rough=.8, paint=.12, sway=.07, glow=.10)
def r_aerie():
    T1 = lambda x, z: 1.6 * math.exp(-((x + 6) ** 2 + (z + 5) ** 2) / 90) + .5 * math.sin(x * .3) * math.cos(z * .27); T2 = lambda x, z: .4 * math.sin(x * .5 + 1) * math.cos(z * .4); T3 = lambda x, z: 0 if x * x + z * z < 200 else -.02 * (x * x + z * z - 200) ** .5
    gy = lambda x, z: T1(x, z) + (fn(x * .09, z * .09, 1.3) - .5) * 1.2; G = np.random.default_rng(4)
    m = Mdl('a_isle'); ibase(m, 21, 30, 1.3, T1, 120, 72); cottage(m, -5.5, gy(-5.5, -4.5) + .1, -4.5, .55, 1.0, 3)
    for x, z, f in ((-1.2, 1.4, 2.0), (4.2, 6.0, -1.2), (9.4, 10.2, 2.6), (-12, 3.5, 1.2), (8, -9, -2)): lamp(m, x, gy(x, z), z, 3.0, f)
    for i in range(15): t = i / 14; x, z = -3.2 + 16 * t + 1.2 * math.sin(t * 6), -.6 + 14.5 * t; m.box((1.1 + .5 * G.random(), .16, .8 + .4 * G.random()), (x + G.normal() * .1, gy(x, z) + .03, z), (0x8d8678, 0x7a7468, 0x9a9182)[i % 3], rot=(0, G.random() * 3, 0), bevel=.08, **RKS)
    fence(m, [(-14 + 2.1 * i, 9.5 + 3.6 * math.sin(i * .55)) for i in range(8)], gy); fence(m, [(4 + 1.9 * i, -14.6 + .55 * i) for i in range(6)], gy); rocks(m, G, 16, 21, gy, lambda x, z: (x + 5.5) ** 2 + (z + 4.5) ** 2 > 45)
    m.lathe([(1.15, -.5), (1.15, .85), (.85, .85), (.85, .1)], (3.6, gy(3.6, -3.2), -3.2), 0x77705f, 14, **RKS); [m.box((.16, 2.3, .16), (3.6 + g * 1.0, gy(3.6, -3.2) + 1.6, -3.2), 0x54402c, bevel=.02, **OKW) for g in (1, -1)]; loft(m, [[(3.6 + a, gy(3.6, -3.2) + b, -3.2 + d) for a, b in ((-1.5, 2.6), (0, 3.5), (1.5, 2.6), (0, 3.3))] for d in (-1.1, 1.1)], 0x6a5238, **OKW)
    m = Mdl('a_isle2'); ibase(m, 10, 19, 4.4, T2, 84, 54); g2 = lambda x, z: T2(x, z) + (fn(x * .09, z * .09, 4.4) - .5) * 1.2; rocks(m, G, 9, 10, g2); lamp(m, 2.6, g2(2.6, 4), 4, 3.2, .4)
    for g in (1, -1): m.box((.95, 5.2, .95), (g * 2.1 - 2, 2.0, -1.5), 0x8c8579, rot=(0, .2 * g, .03 * g), bevel=.14, **RKS); m.box((1.3, .5, 1.3), (g * 2.1 - 2, 4.5, -1.5), 0x9a9284, bevel=.08, **RKS)
    m.tube([(-2 + 2.15 * math.cos(t), 4.7 + 1.7 * math.sin(t), -1.5, .5) for t in np.linspace(0, 2.45, 14)], 0x8c8579, 7, sq=1.2, **RKS)
    m = Mdl('a_isle3'); ibase(m, 5.5, 15, 9.1, lambda x, z: 0, 60, 44)
    # the Fane: a cliff on all sides, eight pillars and a dome, a stair, ivy
    A, GO, TT = 0xe2d8ca, 0xc9993f, 0xcfc4b4; m = Mdl('a_fane'); ibase(m, 24, 52, 6.2, T3, 140, 92); ibase(m, 4, 16, 3.3, lambda x, z: 0, 30, 20) if False else None
    for r, y, h in ((15, -1.2, 1.6), (13.6, .4, .5), (12.6, .9, .5), (11.6, 1.4, .5)): m.lathe([(r, 0), (r, h), (r - .2, h + .1), (.1, h + .1)], (0, y, 0), TT, 56, **MBL)
    for i in range(12): a = i * TAU / 12 + TAU / 24; column(m, math.cos(a) * 9.6, 2.0, math.sin(a) * 9.6, 11, .85, A, GO, 16)
    m.lathe([(10.7, 13), (10.7, 14), (10.4, 14.1), (10.4, 15), (11.3, 15.3), (11.4, 15.9), (9.8, 16.2)], (0, 0, 0), A, 60, **MBL); m.lathe([(10.52, 14.35), (10.62, 14.55), (10.52, 14.75)], (0, 0, 0), GO, 60, **GLD); dome(m, 0, 16.0, 0, 8.6, A, GO, 16); m.lathe([(8.6, 13.2), (8.6, 16.2)], (0, 0, 0), A, 40, **MBL)
    m.lathe([(2.2, 0), (2.2, .6), (1.6, .7), (.6, 1.2), (.5, 2.4), (1.5, 3.0), (1.7, 3.5), (1.4, 3.4), (.1, 3.1)], (0, 2.0, 0), GO, 24, **GLD); m.ico(.95, (0, 5.7, 0), 0xffd9a0, 3, glow=3.4, **HOT)
    for i in range(11): m.box((8.4 + i * .18, .44, 1.0), (0, 1.55 - i * .42, 12.6 + i * .92), TT, bevel=.04, **MBL)
    for g in (1, -1): statue(m, g * 7.0, -.9, 15.6, .72, A, GO, g * .2, 1 if g > 0 else 0); statue(m, g * 14.6, -.9, 4.5, .66, A, GO, g * 1.2, 0)
    for i in range(520):   # ivy down the plinth and the cliff
        a = G.random() * TAU; h = G.random() ** 1.5; r = 15.1 if h < .12 else 21.2 * (1 - .55 * (h - .12)) ; y = .2 - h * 26; k = .5 + .5 * math.sin(a * 7 + 2 * math.sin(a * 3)); 
        if G.random() > k: continue
        p = AR(math.sin(a) * r, y, math.cos(a) * r) + G.normal(size=3) * .5; q = .45 + .4 * G.random(); s = AR(math.cos(a), 0, -math.sin(a)) * q; o = AR(math.sin(a), 0, math.cos(a)) * .5; m.add([tuple(p - s + o), tuple(p + AR(0, q, 0) + o), tuple(p + s + o), tuple(p - AR(0, q * 1.3, 0) + o * 1.4)], [[0, 1, 2, 3]], (0x3c6a2a, 0x2a5020, 0x5a7a2c)[i % 3], metal=0, rough=.9, sway=.03)
    m = Mdl('a_tree'); blossom(m, 1.0, 5, [0xf2b6cc, 0xe88fb4, 0xffd9e4, 0xd977a6]); m = Mdl('a_tree2'); blossom(m, .8, 12, [0xf6e6f0, 0xe9c6ea, 0xc9a2e0, 0xffffff], 4)
    m = Mdl('a_tuft')
    for i in range(30): a = G.random() * TAU; r = .55 * G.random() ** .5; h = .35 + .45 * G.random(); p = AR(math.cos(a) * r, 0, math.sin(a) * r); d = AR(math.cos(a) * .25 + G.normal() * .1, 1, math.sin(a) * .25 + G.normal() * .1) * h; b = G.random() * TAU; s = AR(math.cos(b), 0, math.sin(b)) * .03; m.add([tuple(p - s), tuple(p + s), tuple(p + d * .6 + s * .7), tuple(p + d), tuple(p + d * .6 - s * .7)], [[0, 1, 2, 4], [4, 2, 3]], (0x3f6b24, 0x587f30, 0x2f521d, 0x86953f)[i % 4], metal=0, rough=.9, paint=.2, sway=.10)
    for i in range(5): a = i * 2.4; r = .4; p = AR(math.cos(a) * r, .5 + .1 * (i % 3), math.sin(a) * r); m.ico(.05, tuple(p), (0xffe9a8, 0xf2a6c6, 0xd9c2ff)[i % 3], 1, metal=0, rough=.7, glow=.15, sway=.10)
CAST['h_aerie'] = r_aerie
