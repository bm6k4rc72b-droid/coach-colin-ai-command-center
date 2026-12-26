# The High House: a domed temple on an island that hangs in the air. Used by Faultborn and Rimebrand. Everything here is drawn from nothing.
def hv(a, b, c): q = math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return q - math.floor(q)
def ns(x, y, z):
    i, j, k = math.floor(x), math.floor(y), math.floor(z); u, v, w = x - i, y - j, z - k; u, v, w = (t * t * (3 - 2 * t) for t in (u, v, w)); l = lambda a, b, t: a + (b - a) * t
    return l(l(l(hv(i, j, k), hv(i + 1, j, k), u), l(hv(i, j + 1, k), hv(i + 1, j + 1, k), u), v), l(l(hv(i, j, k + 1), hv(i + 1, j, k + 1), u), l(hv(i, j + 1, k + 1), hv(i + 1, j + 1, k + 1), u), v), w)
def fn(x, y, z, o=4): s, a, n = 0, .5, 0; return sum((.5 ** (i + 1)) * ns(x * 2.03 ** i + i * 7.1, y * 2.03 ** i, z * 2.03 ** i + i * 3.3) for i in range(o)) / (1 - .5 ** o)
MBL = dict(metal=0, rough=.42, paint=.10, edge=.35, flat=24); GLD = dict(metal=.95, rough=.24, paint=.08, edge=.6, flat=24)
def rockcol(P, N):   # strata, moss where it faces up
    P, N = np.asarray(P), np.asarray(N); b = .5 + .5 * np.sin(P[:, 1] * .55 + 2.5 * np.sin(P[:, 0] * .07) + 2 * np.sin(P[:, 2] * .09)); a, c = np.array([.36, .33, .30]), np.array([.17, .155, .15]); C = c + (a - c) * b[:, None]; up = np.clip((N[:, 1] - .45) / .3, 0, 1)[:, None]; return C * (1 - up) + np.array([.13, .22, .06]) * up
def isle(m, R, D, low=0, seed=0, nu=110, nv=64, top=lambda x, z: 0):   # an island torn out of the ground, roots and all
    def f(u, v):
        a = u * TAU; ca, sa = math.cos(a), math.sin(a); rim = R * (.90 + .22 * fn(ca * 1.7 + seed, sa * 1.7, 3.1, 3))
        if v < .30: r = rim * v / .30; x, z = sa * r, ca * r; return (x, top(x, z) + (1 - (v / .3) ** 6) * 0 + (fn(x * .09, z * .09, seed) - .5) * 1.2 - 2.2 * (v / .3) ** 8, z)
        t = (v - .30) / .70; x0, z0 = sa * rim, ca * rim; h = top(x0, z0) - 2.2; k = (1 - t) ** (.55 + .5 * fn(ca * 3 + seed, sa * 3, 9)); n = fn(ca * 5 + seed, t * 7, sa * 5, 5); rid = abs(2 * ns(ca * 6 + seed, t * 3, sa * 6) - 1); r = rim * (k + (n - .5) * .34 * min(1, t * 6 + .2) * (1 - t * .6) + .05 * math.floor(t * 9 + n * 2) / 9) * (1 - .10 * rid)
        spike = max(0, ns(ca * 4.2 + seed, sa * 4.2, 5) - .45) * 1.5; return (sa * r, h - t * D * (.62 + .55 * spike) - n * 5 * t, ca * r)
    m.sheet(f, nu, nv, rockcol, metal=0, rough=.95, paint=.18, edge=.3)
def column(m, x, y, z, h, r, A, G, n=20):   # fluted, with a leafed head
    k = [1, .90] * (n // 2); loft(m, [[(x + math.cos(a) * r * s * q, y + h * t, z + math.sin(a) * r * s * q) for a, q in zip(np.linspace(0, TAU, n + 1)[:-1], k)] for t, s in ((.05, 1), (.4, .97), (.9, .84))], A, **MBL)
    m.lathe([(r * 1.4, 0), (r * 1.4, h * .02), (r * 1.15, h * .035), (r * 1.25, h * .05)], (x, y, z), A, 16, **MBL); m.lathe([(r * .86, h * .89), (r * 1.0, h * .90), (r * .92, h * .915), (r * 1.35, h * .965)], (x, y, z), A, 14, **MBL); m.box((r * 2.9, h * .03, r * 2.9), (x, y + h * .985, z), A, bevel=.04, **MBL); m.lathe([(r * .90, h * .895), (r * 1.08, h * .902), (r * .9, h * .91)], (x, y, z), G, 14, **GLD)
def entab(m, x0, x1, z0, z1, y, A, G, h=2.4):   # beam, frieze and cornice around a rectangle, with teeth
    cx, cz, w, d = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0; m.box((w, h * .38, d), (cx, y + h * .19, cz), A, bevel=.05, **MBL); m.box((w - .3, h * .34, d - .3), (cx, y + h * .55, cz), A, bevel=.03, **MBL); m.box((w + 1.2, h * .2, d + 1.2), (cx, y + h * .88, cz), A, bevel=.08, **MBL); m.box((w + .1, h * .05, d + .1), (cx, y + h * .39, cz), G, bevel=.01, **GLD)
    for i in range(int(w / .9)): q = x0 + (i + .5) * w / int(w / .9); [m.box((.42, .34, .5), (q, y + h * .74, z), A, bevel=.03, **MBL) for z in (z0 - .2, z1 + .2)]
    for i in range(int(d / .9)): q = z0 + (i + .5) * d / int(d / .9); [m.box((.5, .34, .42), (x, y + h * .74, q), A, bevel=.03, **MBL) for x in (x0 - .2, x1 + .2)]
def statue(m, x, y, z, s, A, G, face=0, arm=1):   # somebody in a long cloth holding up a light
    c, q = math.cos(face), math.sin(face); W = lambda a, b, d: (x + (a * c + d * q) * s, y + b * s, z + (d * c - a * q) * s); m.box((2.0 * s, 1.5 * s, 2.0 * s), (x, y + .75 * s, z), A, bevel=.08, rot=(0, face, 0), **MBL); m.box((2.3 * s, .22 * s, 2.3 * s), (x, y + 1.5 * s, z), A, bevel=.05, rot=(0, face, 0), **MBL)
    S = []; 
    for t, r in ((0, .72), (.12, .66), (.3, .54), (.5, .47), (.62, .40), (.75, .46), (.84, .40), (.88, .17), (.90, .15)): S.append([W(math.cos(a) * r * (1 + .13 * math.sin(a * 9 + t * 3) * (1 - t)), 1.6 + t * 4.0, math.sin(a) * r * .72 * (1 + .13 * math.sin(a * 9 + t * 3) * (1 - t))) for a in np.linspace(0, TAU, 31)[:-1]])
    loft(m, S, A, **MBL); m.ico(.27 * s, W(0, 5.46, .04), A, 2, **MBL); m.tube([(*W(math.cos(a) * .27, 5.56, .04 + math.sin(a) * .29), .035 * s) for a in np.linspace(0, TAU, 17)], G, 5, cap=False, **GLD)
    m.tube([(*W(.42, 4.85, 0), .15 * s), (*W(.72, 5.3, .15), .12 * s), (*W(.72, 6.3, .22), .08 * s)] if arm else [(*W(.42, 4.85, 0), .15 * s), (*W(.62, 4.0, .15), .12 * s), (*W(.35, 3.5, .5), .08 * s)], A, 8, **MBL); m.tube([(*W(-.42, 4.85, 0), .15 * s), (*W(-.68, 4.0, .1), .12 * s), (*W(-.3, 3.6, .52), .08 * s)], A, 8, **MBL)
    if arm: m.ico(.26 * s, W(.72, 6.62, .22), 0xfff0c8, 1, glow=3, **HOT); [m.tube([(*W(.72 + math.cos(a) * .42, 6.62 + math.sin(a) * .42, .22), .03 * s) for a in np.linspace(0, TAU, 21)], G, 5, cap=False, **GLD)]
def dome(m, x, y, z, r, A, G, n=16, win=True):   # a drum of arches, a coffered dome with gold ribs, a lantern and a finial
    h = r * .55; m.lathe([(r * 1.08, 0), (r * 1.08, h * .12), (r * .98, h * .16), (r * .98, h * .92), (r * 1.1, h * .95), (r * 1.12, h * 1.05), (r * 1.0, h * 1.1)], (x, y, z), A, 48, **MBL)
    for i in range(n):
        a = i * TAU / n; ca, sa = math.cos(a), math.sin(a)
        if win: w = r * .10; m.sheet(lambda u, v: (x + sa * (r * 1.0) + ca * (u - .5) * 2 * w * (1 if v < .7 else math.sqrt(max(0, 1 - ((v - .7) / .3) ** 2))), y + h * (.22 + v * .60), z + ca * (r * 1.0) - sa * (u - .5) * 2 * w * (1 if v < .7 else math.sqrt(max(0, 1 - ((v - .7) / .3) ** 2)))), 6, 10, 0x2a2620, thick=.05, metal=0, rough=.3)
        b = a + TAU / n / 2; m.lathe([(r * .055, h * .16), (r * .045, h * .2), (r * .042, h * .82), (r * .07, h * .9)], (x + math.sin(b) * r * 1.04, y, z + math.cos(b) * r * 1.04), A, 10, **MBL)
        P = [(x + math.sin(b) * r * math.cos(t) * 1.012, y + h * 1.08 + r * 1.02 * math.sin(t), z + math.cos(b) * r * math.cos(t) * 1.012, r * .022) for t in np.linspace(0, 1.42, 16)]; m.tube(P, G, 6, **GLD)
        for t0, t1 in ((.10, .32), (.38, .60), (.66, .86), (.92, 1.08)):   # sunk panels
            m.sheet(lambda u, v: (x + math.sin(a + (u - .5) * TAU / n * .62) * r * 1.006 * math.cos(t0 + (t1 - t0) * v), y + h * 1.08 + r * 1.006 * math.sin(t0 + (t1 - t0) * v), z + math.cos(a + (u - .5) * TAU / n * .62) * r * 1.006 * math.cos(t0 + (t1 - t0) * v)), 3, 3, 0x9f9484, thick=.03, metal=0, rough=.6)
    m.lathe([(r * math.cos(t), h * 1.08 + r * math.sin(t)) for t in np.linspace(0, 1.45, 18)], (x, y, z), A, 48, **MBL); Y = y + h * 1.08 + r; m.lathe([(r * .16, -r * .03), (r * .17, r * .02), (r * .11, r * .03), (r * .11, r * .16), (r * .15, r * .18), (r * .09, r * .25), (r * .02, r * .33), (.05, r * .52), (.01, r * .56)], (x, Y, z), G, 20, **GLD)
def arch_wall(m, x, y, z, w, h, A): m.box((w, h, .8), (x, y + h / 2, z), A, bevel=.05, **MBL)
def r_highhouse():
    A, G, T = 0xe9e2d4, 0xc9993f, 0xd8cfbe; TOP = lambda x, z: -9.7 if z > 22 else -.6 if z < 4 else -.6 - 9.1 * (z - 4) / 18
    m = Mdl('h_isle'); isle(m, 62, 74, seed=2.3, top=TOP, nu=150, nv=84)
    m = Mdl('h_isle2'); isle(m, 16, 22, seed=7.7, nu=60, nv=36)
    m = Mdl('h_temple'); m.box((46, 1.2, 40), (0, -.4, -14), T, bevel=.12, **MBL); m.box((43, .7, 37), (0, .5, -14), T, bevel=.1, **MBL); m.box((41, .5, 35.5), (0, 1.1, -14), T, bevel=.08, **MBL); y = 1.35; H = 15
    for x in np.linspace(-17.5, 17.5, 8): column(m, x, y, 1.6, H, 1.15, A, G)
    for x in (-17.5, -12.5, 12.5, 17.5): column(m, x, y, -3.4, H, 1.1, A, G, 16)
    for z in np.linspace(-8.4, -28.4, 5): [column(m, g * 18.6, y, z, H, 1.05, A, G, 16) for g in (1, -1)]
    m.box((31, H, 24), (0, y + H / 2, -17.5), A, bevel=.1, **MBL); entab(m, -20, 20, -30.5, 3.4, y + H, A, G, 3.0); Y = y + H + 3.0
    loft(m, [[(-21, Y, z), (21, Y, z), (0, Y + 7.6, z)] for z in (-31, 4.0)], A, **MBL); loft(m, [[(-18.6, Y + .5, z), (18.6, Y + .5, z), (0, Y + 6.7, z)] for z in (3.9, 4.12)], 0xcfc4b0, **MBL)
    for g in (1, -1): m.tube([(0, Y + 7.9, 4.3, .34), (g * 21.4, Y + .15, 4.3, .34)], G, 6, **GLD); m.tube([(0, Y + 7.9, -31.2, .3), (g * 21.4, Y + .15, -31.2, .3)], A, 6, **MBL)
    for i in range(15): a = -1.35 + i * 2.7 / 14; m.tube([(math.sin(a) * 1.3, Y + 1.4 + math.cos(a) * 1.3, 4.25, .10), (math.sin(a) * (3.2 if i % 2 else 4.0), Y + 1.4 + math.cos(a) * (3.2 if i % 2 else 4.0), 4.25, .03)], G, 5, **GLD)
    m.lathe([(.01, .3), (1.2, .2), (1.2, 0)], (0, Y + 1.5, 4.2), G, 24, rot=(pi / 2, 0, 0), **GLD)
    for g in (1, -1):   # curls of vine toward the corners
        for x0, r0 in ((6.2, 1.5), (9.8, 1.1), (12.9, .75)): m.tube([(g * (x0 + math.cos(t) * r0 * (1 - t / 13)), Y + 1.0 + r0 + math.sin(t) * r0 * (1 - t / 13) - .2, 4.25, .09) for t in np.linspace(-1.5, 9, 34)], G, 5, **GLD)
    for x, h, w in ((0, 11.5, 5.2), (-9.5, 8.5, 3.2), (9.5, 8.5, 3.2)): m.box((w, h, .5), (x, y + h / 2, -5.4), 0x5a4128, bevel=.05, metal=.1, rough=.5); m.lathe([(w / 2, .2), (w / 2 + .5, .2), (w / 2 + .5, -.3)], (x, y + h, -5.3), G, 24, rot=(pi / 2, 0, 0), **GLD); [m.box((.5, h, .8), (x + g * w / 2, y + h / 2, -5.3), G, bevel=.05, **GLD) for g in (1, -1)]; m.box((w * .8, h * .86, .1), (x, y + h * .45, -5.1), 0xffcf80, bevel=.02, glow=.7, **HOT)
    m.box((25, 3.2, 25), (0, Y + 4.4, -15.5), A, bevel=.12, **MBL); dome(m, 0, Y + 6, -15.5, 11.5, A, G, 20)
    for g in (1, -1):   # wings: a walk of pillars out to a small dome
        for i in range(6): column(m, g * (26.5 + i * 3.6), .2, -6 - i * .9, 8, .55, A, G, 12); column(m, g * (26.5 + i * 3.6), .2, -11 - i * .9, 8, .55, A, G, 12)
        loft(m, [[(g * 24, 8.2 + b, -4.7 + d), (g * 24, 8.2 + b, -12.3 - d), (g * 46.5, 8.2 + b, -17.9 - d), (g * 46.5, 8.2 + b, -10.3 + d)] for b, d in ((0, 0), (.9, 0), (1.0, .5), (1.5, .5))], A, **MBL); x, z = g * 49, -14.5; m.lathe([(7, -.6), (7, .5), (6.4, .5), (6.4, 1), (0.1, 1)], (x, 0, z), T, 32, **MBL)
        for i in range(10): a = i * TAU / 10; column(m, x + math.cos(a) * 5.2, 1, z + math.sin(a) * 5.2, 8.6, .5, A, G, 12)
        m.lathe([(6.0, 9.6), (6.0, 11), (6.5, 11.2), (6.5, 11.7), (5.4, 11.9)], (x, 0, z), A, 32, **MBL); dome(m, x, 11.6, z, 4.7, A, G, 12, False)
    m = Mdl('h_terrace')   # the great stair, the lower court, its pool, and people in stone
    for i in range(24): m.box((24 - 0 * i, .42, 1.1), (0, .6 - i * .43, 5.2 + i * .95), T, bevel=.03, **MBL)
    for g in (1, -1):
        for i in range(4): m.box((2.2, 4.4, 6.2), (g * 13.3, -.6 - i * 2.4, 6.6 + i * 6), A, bevel=.08, **MBL); m.box((2.6, .4, 6.4), (g * 13.3, 1.75 - i * 2.4, 6.6 + i * 6), T, bevel=.05, **MBL); statue(m, g * 13.3, 1.9 - i * 2.4, 6.6 + i * 6, .72, A, G, 0 if i < 3 else g * .4, i % 2)
        for k in range(14): m.lathe([(.22, 0), (.12, .15), (.24, .5), (.12, 1), (.2, 1.15)], (g * (17 + k * 2.0), -9.4, 29.2 + .3 * k), A, 8, **MBL)
        m.tube([(g * 16, -8.15, 29.0, .22), (g * 44, -8.15, 33.3, .22)], T, 6, sq=1.6, **MBL)
        m.box((1.6, 1.4, 27), (g * 8.6, -9.2, 42), A, bevel=.08, **MBL); m.box((1.9, .3, 27), (g * 8.6, -8.4, 42), T, bevel=.05, **MBL)
        for z in (32, 40, 48): m.lathe([(.7, 0), (.5, .3), (.28, .9), (.9, 1.6), (1.0, 1.9), (.8, 1.8)], (g * 8.6, -8.3, z), G, 16, **GLD); m.ico(.5, (g * 8.6, -6.3, z), 0xffd890, 1, glow=2.4, **HOT)
    m.box((36, .8, 30), (0, -9.9, 42), T, bevel=.1, **MBL); m.box((15.6, .2, 27), (0, -9.55, 42), 0x2a8f98, bevel=.02, metal=0, rough=.08); m.lathe([(3.4, 0), (3.2, .9), (3.6, 1.1), (3.0, 1.0), (.6, .8), (.45, 3.0), (2.0, 3.6), (2.2, 3.9), (1.6, 3.7), (.3, 3.6), (.25, 5.0), (.9, 5.4), (.2, 5.4), (.01, 6)], (0, -9.6, 40), A, 28, **MBL)
    m = Mdl('h_green'); R = np.random.default_rng(8)
    def cyp(x, y, z, h): 
        m.tube([(x, y, z, .22), (x, y + h * .2, z, .16)], 0x4a3826, 6, metal=0, rough=.9)
        for k in range(3): o = k * 2.1; m.lathe([(h * .035, 0), (h * (.11 - k * .012), h * .16), (h * (.105 - k * .01), h * .4), (h * .06, h * .74), (.02, h * (1 - k * .06))], (x + math.cos(o) * h * .02, y + h * .08, z + math.sin(o) * h * .02), (0x24401f, 0x2f5226, 0x1c3519)[k], 9, metal=0, rough=.95, paint=.4, sway=.05)
        for i in range(70): t = R.random() ** .8; a = R.random() * TAU; r = h * .112 * (1 - t) ** .6 * (.5 + min(1, t * 4) * .5); p = AR(x + math.cos(a) * r, y + h * (.1 + .86 * t), z + math.sin(a) * r); e = p + AR(math.cos(a) * .22, .75, math.sin(a) * .22) * h * .06; s = AR(-math.sin(a), 0, math.cos(a)) * h * .016; m.add([tuple(p - s), tuple(p + s), tuple(e)], [[0, 1, 2]], (0x35602a, 0x274a20)[i % 2], metal=0, rough=.9, sway=.05)
    def bloom(x, y, z, s, C):
        m.tube([(x, y, z, .3 * s), (x + .2 * s, y + 1.6 * s, z, .22 * s), (x, y + 3 * s, z + .2 * s, .14 * s)], 0x57402f, 7, metal=0, rough=.9)
        for i in range(int(170)): d = nrm(R.normal(size=3) * (1, .72, 1)); p = AR(x, y + 4.2 * s, z) + d * s * 2.2 * (.62 + .4 * R.random()) * (1, .7, 1); u = nrm(np.cross(d, R.normal(size=3))) * s * .52; w = nrm(np.cross(d, u)) * s * .42; m.add([tuple(p - u), tuple(p + w), tuple(p + u + d * .12 * s), tuple(p - w)], [[0, 1, 2, 3]], C[i % len(C)], metal=0, rough=.85, sway=.06, glow=.05)
    for g in (1, -1):
        for x, z, h in ((24, 3, 11), (29, 0, 9), (22, 14, 10), (18, 24, 9), (40, -2, 8), (24, 33, 7), (33, -26, 12), (26, -33, 13)): cyp(g * x, TOP(0, z) - .4, z + g * .8, h)
        for x, z, s in ((31, 34, 1.3), (22, 47, 1.0), (38, 22, 1.5), (44, 6, 1.2)): bloom(g * x, TOP(0, z) - .3, z, s, (0xd98cb0, 0xf0b6cc, 0xb8628c) if (x + (g > 0)) % 2 else (0x9a6ab8, 0xc79ad8, 0x7a4c98))
        for z, c in ((9, 0xb8476a), (17, 0x3a8f8a), (25, 0xb8476a)): m.tube([(g * 17, TOP(0, z) - .5, z, .12), (g * 17, TOP(0, z) + 7, z, .09)], G, 6, **GLD); m.tube([(g * 17, TOP(0, z) + 6.8, z, .07), (g * 19.2, TOP(0, z) + 6.8, z, .07)], G, 5, **GLD); m.sheet(lambda u, v: (g * (17.2 + u * 1.9), TOP(0, z) + 6.7 - v * 5 + (.5 if abs(u - .5) < .25 else 0) * (v > .99), z + .25 * math.sin(u * 5 + v * 4) * v), 6, 12, c, thick=.02, metal=0, rough=.8, sway=.12)
    for i in range(150):   # ivy over the edge
        a = R.random() * TAU; rr = 58 + R.random() * 6; x, z = math.sin(a) * rr, math.cos(a) * rr
        if abs(x) < 10 and z > 0: continue
        y = TOP(x, z) - 1.5; L_ = 3 + R.random() * 12
        for k in range(int(L_ * 1.6)): p = AR(x * (1 - .004 * k) + R.normal() * .5, y - k * .62, z * (1 - .004 * k) + R.normal() * .5); q = .38 + .3 * R.random(); s = nrm(AR(math.cos(a), 0, -math.sin(a))) * q; o = AR(math.sin(a), 0, math.cos(a)) * .35; m.add([tuple(p - s + o), tuple(p + AR(0, q, 0) + o), tuple(p + s + o), tuple(p - AR(0, q * 1.2, 0) + o)], [[0, 1, 2, 3]], (0x3c6a2a, 0x2a5020, 0x587f34)[k % 3], metal=0, rough=.9, sway=.08)
CAST['r_highhouse'] = r_highhouse
