# A storm tug, 21 m long, bow at +z, waterline at y 0. Original design: high flared bow, squat wheelhouse, one raked funnel, tyres down the sides, lamps everywhere.
def o_tug():
    HU, RB, WH, OC, BKK = 0x1d2a30, 0x5c2018, 0xb8b2a2, 0xa85a20, 0x15181a; m = Mdl('o_tug'); PT = dict(metal=.1, rough=.6, paint=.16, edge=.4, flat=30)
    n, k = 26, 11; ZZ = np.linspace(-10.2, 10.8, n); v = []; wl = []
    for z in ZZ:
        t = (z + 10.2) / 21; w = 3.25 * min(1, (.70 + 1.6 * t)) * (1 - max(0, (t - .55) / .45) ** 3.0 * .96); sheer = 1.45 + 2.3 * max(0, t - .45) ** 1.7 * 2.1 + .5 * max(0, .25 - t); keel = -2.2 + 2.6 * max(0, (t - .72) / .28) ** 2 + .9 * max(0, (.16 - t) / .16)
        for j in range(k):
            q = j / (k - 1); s = math.sin(q * pi / 2) ** .62; fl = 1 + .20 * max(0, t - .6) * q; v.append((w * s * fl, keel + (sheer - keel) * q ** 1.15, z + max(0, t - .8) * q * 3.2))
    N = n * k; v2 = [(-x, y, z) for x, y, z in v]; f = [[i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1] for i in range(n - 1) for j in range(k - 1)]
    lo = [q for q in f if max(v[a][1] for a in q) < .25]; hi = [q for q in f if max(v[a][1] for a in q) >= .25]
    for F, c in ((lo, RB), (hi, HU)): m.add(v, F, c, **PT); m.add(v2, [q[::-1] for q in F], c, **PT)
    m.add([v[j] for j in range(k)] + [v2[j] for j in range(k)], [[j, j + 1, k + j + 1, k + j] for j in range(k - 1)], HU, **PT)
    top = [v[i * k + k - 1] for i in range(n)]; dk = [(x * .97, y - .72, z) for x, y, z in top]; m.add(dk + [(-x, y, z) for x, y, z in dk], [[i, n + i, n + i + 1, i + 1] for i in range(n - 1)], 0x4c4438, rough=.85, paint=.2, flat=30)
    inn = [(x * .95, y, z) for x, y, z in top]; ib = [(x * .95, y - .75, z) for x, y, z in top]
    for g in (1, -1): m.add([(g * a, b, c) for a, b, c in inn + ib], [[i, i + 1, n + i + 1, n + i][::g] for i in range(n - 1)], WH, **PT); m.tube([(g * x * 1.0, y + .03, z, .085) for x, y, z in top], BKK, 8, **POL); m.tube([(g * (x * 1.03 + .05), y - .55, z, .11) for x, y, z in top[1:-2]], BKK, 8, **POL)
    for g in (1, -1):
        for i in range(2, 19, 3): x, y, z = top[i]; m.tube([(g * (x + .20), y - .95 + math.cos(a) * .42, z + math.sin(a) * .42, .15) for a in np.linspace(0, 2 * pi, 17)], 0x0e0f10, 9, cap=False, rough=.95)
    m.tube([(math.sin(a) * 1.25, 3.35 - abs(a) * .22, 11.55 - abs(a) ** 2 * .55, .30) for a in np.linspace(-1.5, 1.5, 15)], 0x0e0f10, 12, rough=.95)   # bow fender
    m.box((4.5, 2.2, 7.2), (0, 2.05, -.2), WH, bevel=.12, **PT); m.box((4.9, .14, 7.9), (0, 3.2, -.2), 0x3a3f40, bevel=.04, **PT); m.box((3.7, 2.1, 3.5), (0, 4.25, 1.4), WH, taper=(.95, .92), bevel=.14, **PT); m.box((4.3, .18, 4.2), (0, 5.38, 1.45), OC, bevel=.06, **PT)
    WA = dict(glow=2.6, rough=.2, ao=0); LC = 0xffb45a
    for x in (-1.2, -.4, .4, 1.2): m.box((.62, .78, .05), (x, 4.62, 3.06), LC, rot=(-.06, 0, 0), bevel=.02, **{**WA, 'glow': 1.7}); m.box((.05, .86, .09), (x + .4, 4.62, 3.09), BKK, bevel=.01, **POL)
    for g in (1, -1):
        for z in (.4, 1.4, 2.4): m.box((.05, .72, .72), (g * 1.80, 4.62, z), LC, bevel=.02, **{**WA, 'glow': 1.5})
        for z in (-2.9, -1.4, .1, 1.6): m.tube([(g * 2.22, 2.35, z, .23), (g * 2.29, 2.35, z, .23)], 0x6a5a34, 18, **STL); m.lathe([(.001, .01), (.17, 0)], (g * 2.30, 2.35, z), LC, 18, rot=(0, 0, -g * pi / 2), **WA)
        m.tube([(g * 2.35, 4.15, 3.4, .025), (g * 2.35, 4.15, -3.9, .025)], 0x8a8d88, 6, **STL); m.tube([(g * 2.35, 3.75, 3.4, .02), (g * 2.35, 3.75, -3.9, .02)], 0x8a8d88, 6, **STL); [m.tube([(g * 2.35, 3.25, z, .025), (g * 2.35, 4.15, z, .025)], 0x8a8d88, 6, **STL) for z in np.linspace(-3.9, 3.4, 8)]
        m.lathe([(.0, 0), (.36, 0), (.36, .1), (0, .1)], (g * 2.55, 3.72, -1.0), OC, 24, rot=(0, 0, pi / 2), **PT)
    m.tube([(0, 3.2, -2.2, .95), (0, 5.6, -2.55, .85), (0, 6.35, -2.66, .82), (0, 6.35, -2.66, .66), (0, 5.9, -2.6, .62)], OC, 26, cap=False, **PT); m.tube([(0, 5.35, -2.51, .875), (0, 5.85, -2.585, .865)], BKK, 26, cap=False, **PT); m.box((1.0, .8, 1.2), (0, 3.6, -3.4), 0x3a3f40, bevel=.08, **PT)
    m.tube([(0, 5.4, .7, .10), (0, 9.6, .3, .05)], 0x3a3f40, 10, **STL); m.tube([(-1.1, 8.0, .42, .035), (1.1, 8.0, .42, .035)], 0x3a3f40, 8, **STL); [m.tube([(g * 1.05, 8.0, .42, .012), (g * 2.2, 3.3, -3.5, .012)], 0x6a6d68, 5, **STL) for g in (1, -1)]; m.box((1.5, .10, .16), (0, 7.0, .75), WH, bevel=.03, **PT); m.ico(.12, (0, 9.7, .3), 0xffe6b8, 2, glow=6, ao=0); m.ico(.09, (-1.95, 5.15, 2.6), 0xff2a18, 2, glow=5, ao=0); m.ico(.09, (1.95, 5.15, 2.6), 0x24ff66, 2, glow=5, ao=0)
    for g in (1, -1): m.lathe([(.001, -.24), (.17, -.20), (.24, .05), (.24, .10)], (g * 1.2, 5.75, 3.0), BKK, 18, rot=(pi / 2, 0, 0), **GUN); m.lathe([(.001, .02), (.21, 0)], (g * 1.2, 5.75, 3.09), 0xffe0a8, 18, rot=(pi / 2, 0, 0), glow=7, rough=.2, ao=0); m.tube([(g * 1.2, 5.45, 2.9, .04), (g * 1.2, 5.62, 2.9, .04)], BKK, 8, **POL)
    m.lathe([(.001, .34), (.42, .34), (.42, .28), (.26, .24), (.26, -.24), (.42, -.28), (.42, -.34), (.001, -.34)], (0, 1.75, -5.4), 0x3a3f40, 22, rot=(0, 0, pi / 2), **STL); m.box((1.5, .5, 1.2), (0, 1.15, -5.4), 0x2a2d2e, bevel=.06, **PT); [m.tube([(math.sin(a) * r * .9, .92 + h, -8 + math.cos(a) * r, .055) for a in np.linspace(0, 2 * pi, 24)], 0x8a7a54, 7, cap=False, **CLO) for r, h in ((.75, .06), (.66, .16), (.72, .26), (.6, .36))]
    m.lathe([(.001, .4), (.30, .4), (.30, .32), (.18, .28), (.18, 0)], (.7, 1.5, 7.6), 0x2a2d2e, 16, **STL); m.lathe([(.001, .4), (.30, .4), (.30, .32), (.18, .28), (.18, 0)], (-.7, 1.5, 7.6), 0x2a2d2e, 16, **STL)
CAST['o_tug'] = o_tug
