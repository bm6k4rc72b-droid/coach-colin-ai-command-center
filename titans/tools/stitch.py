# Stitchfall. Super Colin is Coach Colin's own character, built from their design sheets; every foe, townsperson and building here is an original design.
#   MH=/path/to/makehuman/data blender -b --factory-startup --python tools/models.py -- assets/stitch-colin.bin '' s_colin,s_katana
AR = lambda *a: np.array(a, float)
def nrm(v): v = np.array(v, float); return v / (np.linalg.norm(v) or 1)
MARB = dict(metal=.3, rough=.26, paint=.05, edge=.10, flat=24); GILT = dict(metal=.92, rough=.30, paint=.08, edge=.35, flat=30); CARV = dict(metal=.8, rough=.34, paint=.08, edge=.4, flat=30); CABL = dict(metal=.35, rough=.42, paint=.10, edge=.35, flat=50); CARB = dict(metal=.35, rough=.55, paint=.12, edge=.30, flat=30)
IV, GD, BK2, GM = 0xe9e3d6, 0xc08a2a, 0x131417, 0x26282d
def patch(b, a, c, poly, off, col, bulge=0, bind=None, front=(0, 0, 1), rim=None, rimw=.006, cham=.80, mir=1, back=0, n=44, reach=.34, mat=None, rmat=None, seat=0):
    """An armour plate laid on the body. a, c: the line it goes round; poly: [(angle, t)], angle from the front in degrees (positive to the body's left), t along the line; off: how far it stands off the skin."""
    a, c = AR(*a), AR(*c); d = nrm(c - a); f = nrm(AR(*front) - d * (AR(*front) @ d)); s = nrm(np.cross(d, f)) * (1 if np.cross(d, f)[0] > 0 else -1); P = [AR(math.radians(q[0]) * mir, q[1]) for q in poly]
    if mir < 0: P = P[::-1]
    R = []; L = [np.linalg.norm((P[(i + 1) % len(P)] - P[i]) * [.10, np.linalg.norm(c - a)]) for i in range(len(P))]; tot = sum(L)
    for i, p in enumerate(P): k = max(2, round(n * L[i] / tot)); q = P[(i + 1) % len(P)]; R += [p + (q - p) * j / k for j in range(k)]
    R = np.array(R); m = R.mean(0); N = len(R)
    def on(q, o):
        e = a + (c - a) * q[1]; w = f * math.cos(q[0]) + s * math.sin(q[0]); h = b.bv.ray_cast(Vector(e), Vector(w), reach); r = h[3] if h[0] is not None else .07; return e + w * (r + o)
    lv = [(.0, off + bulge), (.35, off + bulge * .9), (.62, off + bulge * .55), (cham, off + bulge * .12), (1.0, off * .42 + seat), (1.0, -.004)]; v = [on(m, lv[0][1])]; F = []
    for k, (r, o) in enumerate(lv[1:]): v += [on(m + (q - m) * r, o) for q in R]
    F += [[0, 1 + i, 1 + (i + 1) % N] for i in range(N)]
    for k in range(len(lv) - 2): F += [[1 + k * N + i, 1 + (k + 1) * N + i, 1 + (k + 1) * N + (i + 1) % N, 1 + k * N + (i + 1) % N] for i in range(N)]
    v = np.array(v); cen = np.array([on(m, -.03)])[0]; q = F[0]; nn = np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]])
    if nn @ (v[0] - cen) < 0: F = [x[::-1] for x in F]
    b.add(v, F, col, bind=bind or 'skin', **(mat or MARB))
    if rim: e = [on(m + (q - m) * (1 + rimw * 2.4), off * .40 + seat) for q in R]; e.append(e[0]); b.tube([(*q, rimw) for q in e], rim, 6, bind=bind or 'skin', cap=False, **(rmat or GILT))
def cable(b, P, r=.0065, col=BK2, bind='skin', ends=None, n=6, **k): b.tube([(*p, r) for p in P], col, n, bind=bind, **{**CABL, **k}); [b.tube([(*P[i], r * 1.5), (*(AR(*P[i]) + (AR(*P[j]) - AR(*P[i])) * .35), r * 1.4)], ends, 7, bind=bind, **GILT) for i, j in ((0, 1), (-1, -2)) if ends]
def bolt(b, p, n, r, col=GD, bind=None, d=.010, ringed=None):
    p, n = AR(*p), nrm(n); b.tube([(*(p - n * d), r), (*(p + n * d * .7), r), (*(p + n * d), r * .82), (*(p + n * d), r * .60), (*(p + n * d * .2), r * .55)], col, 18, bind=bind, **GILT)
    if ringed: b.tube([(*(p + n * d * .1), r * .52), (*(p + n * d * 1.1), r * .40), (*(p + n * d * 1.2), r * .12)], ringed, 12, bind=bind, **CABL)
def s_colin():
    global HAI; HAI = {**HAI, 'edge': .06}
    b = Body('s_colin', 'male', CA, 1.0, .30, [HF('square', .8), ('chin/chin-width-incr', .35), ('nose/nose-scale-horiz-incr', .15)], .75, (1.12, 1.06), cape=True, head='grim'); y = b.fc[:, 1]; e = b.em; W = b.w; J = b.J; fr = b.fc[:, 2] > e[2] - .09
    c = b.fc - e; az = np.arctan2(np.abs(c[:, 0]), c[:, 2] + .085); face = (W('head', 'neck') > .55) & (y > e[1] - .165)
    # ---- the man: warm skin, slicked black hair, a full black beard, one red eye
    def scar(P, N, c): return c
    b.skin(0xa9745a, 0x7a4038, 0x3a2416, sel=face, brow=0x0c0a09, browt=1.7, stub=.8); h = b.hairline(.060, .012, -.075); b.hair(0x0a090a, h, 620, .105, (0, -.12, -1), .0016, .0044, base=.0050, drop=.95, seed=5); b.beard(0x0b0a0a, 420, .022, -.150, .0026, .95, top=-.060); c_ = b.fc - b.em; az_ = np.arctan2(np.abs(c_[:, 0]), c_[:, 2] + .085); lp_ = np.array([b.lip[f].mean() for f in b.F]); b.cut((b.w('head', 'neck') > .7) & (c_[:, 1] < np.interp(az_, [0, .25, .5, .9, 1.3], [-.0815, -.0790, -.058, -.036, -.002])) & (c_[:, 1] > -.152) & (az_ < 1.30) & (lp_ < .10) & (c_[:, 2] > -.11), 0x0a090a, off=.0042, thick=.002, smooth=2, bind='head', **HAI); s_ = b.b; n0 = len(b.parts)
    Rb = np.random.default_rng(4); bc = b.fc - e; ba = np.arctan2(np.abs(bc[:, 0]), bc[:, 2] + .085); lp = np.array([b.lip[f].mean() for f in b.F]); bs = np.nonzero((W('head') > .6) & (bc[:, 1] < np.interp(ba, [0, .25, .5, .9, 1.25], [-.088, -.082, -.060, -.045, -.012])) & (bc[:, 1] > -.138) & (ba < 1.28) & (lp < .10) & (bc[:, 2] > -.09))[0]
    for i in Rb.choice(bs, 700): p = b.fc[i] + Rb.uniform(-.004, .004, 3); f_ = np.array(b.N[b.F[i]]).mean(0); d_ = nrm(f_ * .22 + AR(p[0] * 1.2, -1, .10)); L_ = Rb.uniform(.014, .026); b.tube([(*(p + f_ * .0015 + d_ * L_ * t), .0021 * (1 - t ** 2) + .0003) for t in (0, .4, .75, 1)], 0x0d0b0b, 4, sq=.6, bind='head', **{**HAI, 'edge': 0})
    [b.tube([(*(b.at(g * x, e[1] - .0575 - .0035 * (x / .02) ** 2, off=.0035)), .0052 * (1 - .6 * (x / .036))) for x in np.linspace(.002, .036, 7)], 0x0e0c0c, 6, sq=.7, bind='head', **HAI) for g in (1, -1)]
    # ---- everything under the plates: black cabling over a dark frame
    b.cut((W('head') < .35) & ~face & (y < e[1] - .13), BK2, off=.004, smooth=2, hem=False, **CARB)
    T = lambda y0, y1: ((0, y0, J('spine')[2] + .005), (0, y1, J('chest')[2] + .005))
    for g in (1, -1):   # cords down the neck, across the ribs and along the flanks
        for i, a in enumerate((18, 42, 66, 92, 118, 146)):
            P = []
            for t in np.linspace(0, 1, 8): yy = e[1] - .135 - .115 * t; q = b.around(yy, 2, .006 + .007 * math.sin(t * pi), c=(0, yy, J('neck')[2] + .012), a0=math.radians(a) * g, a1=math.radians(a) * g + .01)[0]; P.append(q)
            cable(b, P, .0075 if i % 2 else .0058, BK2 if i % 3 else 0x2c2a28, ends=GD)
        for i in range(7):
            P = [b.around(1.245 - .017 * i - .05 * t, 2, .012, a0=g * (.62 + 1.25 * t), a1=g * (.62 + 1.25 * t) + .01)[0] for t in np.linspace(0, 1, 9)]; cable(b, P, .0062, BK2 if i % 3 else 0x3a2c14, ends=GD if i % 2 else None)
    A, C = T(1.0, 1.5)
    # ---- the abdomen: dark ribbed plates in two columns
    for k in range(5):
        t0 = .30 - .085 * k; w = 25 - 1.5 * k
        for g in (1, -1): patch(b, A, C, [(3, t0), (w, t0 + .012), (w + 4, t0 - .030), (w - 2, t0 - .066), (3, t0 - .078)], .016, GM, .006, mir=g, mat=CARB, n=26); patch(b, A, C, [(w + 8, t0 + .012), (w + 26, t0 + .035), (w + 24, t0 - .02), (w + 6, t0 - .048)], .010, 0x1b1c20, .004, mir=g, mat=CARB, n=22)
    # ---- the breastplate, in big faceted slabs with gold behind the edges
    for g in (1, -1):
        patch(b, A, C, [(2, .845), (26, .905), (62, .865), (76, .70), (58, .50), (30, .435), (2, .455)], .040, IV, .020, mir=g, rim=GD, rimw=.0052, n=56, cham=.84)
        patch(b, A, C, [(10, .415), (34, .400), (52, .455), (48, .375), (26, .330), (10, .345)], .026, IV, .006, mir=g, rim=GD, rimw=.0035, n=30); patch(b, A, C, [(57, .46), (78, .56), (84, .46), (66, .385)], .022, IV, .006, mir=g, rim=GD, rimw=.0035, n=26)
        patch(b, A, C, [(60, .365), (86, .43), (92, .345), (70, .28)], .020, GD, .004, mir=g, mat=CARV, n=24); patch(b, A, C, [(3, .955), (30, .985), (40, .925), (22, .895), (3, .875)], .034, IV, .004, mir=g, rim=GD, rimw=.0038, n=28)
    Z = b.at(0, 1.355, off=.066); hx = lambda r, a0=0: [(r * math.cos(pi / 3 * i + a0), r * math.sin(pi / 3 * i + a0)) for i in range(6)]   # the C: gold light in a six-sided frame
    for r, z0, z1, col, m in ((.082, -.030, .010, GD, GILT), (.070, .008, .014, 0x1a1712, CARB)): O = hx(r); n = 6; v = [(x, Z[1] + y_, Z[2] + z0) for x, y_ in O] + [(x * .97, Z[1] + y_ * .97, Z[2] + z1) for x, y_ in O]; b.add(v, [[i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i] for i in range(6)] + [[6 + i for i in range(6)]], col, bind='chest', **m)
    C_ = [(.043 * math.cos(a), .046 * math.sin(a)) for a in np.linspace(math.radians(42), math.radians(318), 26)]; b.tube([(x, Z[1] + y_, Z[2] + .018, .0125) for x, y_ in C_], 0xffb53a, 6, sq=.75, bind='chest', glow=2.6, rough=.4, paint=0, edge=0, ao=0); [b.tube([(x * k, Z[1] + y_ * k, Z[2] + .016, .0028) for x, y_ in C_], GD, 6, bind='chest', **GILT) for k in (.62, 1.36)]
    # ---- collar, shoulders
    for g, S in ((1, 'L'), (-1, 'R')):
        ua, fa, hd, th, sh, ft = [q + S for q in ('ua', 'fa', 'hd', 'th', 'sh', 'ft')]; nb = J('neck')
        def col(u, v, g=g): a = math.radians(38 + 132 * u); r = .088 + .062 * v + .012 * math.sin(u * pi); return (g * math.sin(a) * r * 1.12, 1.560 - .058 * v + .020 * u - .012 * (1 - u) * (1 - v), nb[2] + .010 + math.cos(a) * r * .98)
        b.sheet(col, 14, 4, IV, thick=.010 * g, bind='chest', **MARB); b.tube([(*(AR(*col(u, 0)) + [0, .003, 0]), .0052) for u in np.linspace(0, 1, 14)], GD, 6, bind='chest', cap=False, **GILT)
        p0 = J(ua) + [g * .008, .030, 0]; X = np.array([[g * .90, .42, 0], [-g * .42, .90, 0], [0, 0, 1]])   # pauldron: three overlapping faceted caps
        def cap(cen, R, tilt, th0, th1, ph, colr, m, rim=1):
            O = p0 + AR(*cen) * [g, 1, 1]; ang = math.radians(tilt) * g; out = AR(math.cos(ang) * g * (1 if g > 0 else 1), math.sin(abs(ang)), 0); out = nrm([g * math.cos(math.radians(tilt)), math.sin(math.radians(tilt)), 0]); up = nrm([-g * math.sin(math.radians(tilt)), math.cos(math.radians(tilt)), 0]); z = AR(0, 0, 1); N = 9
            lv = [(0, 1), (.42, 1.02), (.78, .93), (1, .80), (1.06, .70)]; v, f = [tuple(O + out * R[0])], []
            pol = [(-1, .55), (-.62, 1), (.62, 1), (1, .55), (1, -.45), (.70, -1), (-.70, -1), (-1, -.45)]; M = len(pol)
            for q, h in lv[1:]: v += [tuple(O + out * R[0] * h * (1 - .20 * q * q) + up * R[1] * q * b_ * (1.0) + z * R[2] * q * a_ - out * .035 * q * q) for a_, b_ in pol]
            f += [[0, 1 + i, 1 + (i + 1) % M] for i in range(M)]
            for k in range(3): f += [[1 + k * M + i, 1 + (k + 1) * M + i, 1 + (k + 1) * M + (i + 1) % M, 1 + k * M + (i + 1) % M] for i in range(M)]
            if (np.cross(AR(*v[1]) - AR(*v[0]), AR(*v[2]) - AR(*v[0])) @ out) < 0: f = [x[::-1] for x in f]
            b.add(v, f, colr, bind=ua, **m); E = [AR(*q) for q in v[1 + 3 * M:1 + 4 * M]]
            if rim: b.tube([(*q, .0052) for q in E + E[:1]], GD, 6, bind=ua, cap=False, **GILT)
        cap((.030, .035, 0), (.082, .078, .098), 48, 0, 1, 0, IV, MARB); cap((.062, -.040, 0), (.064, .072, .088), 12, 0, 1, 0, IV, MARB); cap((.062, -.112, 0), (.052, .050, .070), 0, 0, 1, 0, IV, MARB); b.box((.012, .030, .055), tuple(p0 + [g * .128, -.028, 0]), GM, bevel=.004, bind=ua, **CARB); b.box((.010, .006, .030), tuple(p0 + [g * .132, -.028, 0]), 0xff9a2a, bevel=.002, bind=ua, glow=1.2, paint=0)
        # upper arm: a plate outside, cords inside; the forearm in long plates; black hands
        a_, c_ = J(ua), J(fa); [patch(b, a_, c_, P, .020, IV, .010, mir=g, bind=ua, rim=GD, rimw=.0034, n=30) for P in ([(28, .50), (62, .46), (120, .50), (132, .72), (96, .94), (48, .90)],)]
        for i, a in enumerate((-60, -30, 0, 160, 190, 220)): cable(b, [AR(*q) for q in [L3(a_, c_, t) + (AR(math.sin(math.radians(a)) * g, 0, math.cos(math.radians(a)))) * (.050 + .012 * math.sin(t * pi)) for t in np.linspace(.22, .98, 7)]], .0080 if i % 2 else .006, bind=ua, ends=GD if i % 2 else None)
        b.ico((.036, .036, .036), tuple(c_), GM, 3, bind=fa, **CARB); bolt(b, c_ + [g * .040, 0, 0], (g, .1, 0), .024, bind=fa, ringed=GM)
        a_, c_ = J(fa), J(hd); [patch(b, a_, c_, P, .017, IV, .010, mir=g, bind=fa, rim=GD, rimw=.0034, n=n_) for P, n_ in (([(20, .10), (70, -.02), (128, .10), (140, .55), (112, .93), (52, .93), (14, .60)], 40), ([(-24, .18), (-62, .10), (-96, .22), (-100, .62), (-70, .86), (-34, .80)], 30))]
        for i, a in enumerate((0, -12, 158, 176)): cable(b, [L3(a_, c_, t) + AR(math.sin(math.radians(a)) * g, 0, math.cos(math.radians(a))) * (.040 - .010 * t) for t in np.linspace(.10, .95, 6)], .006, bind=fa, ends=GD)
        b.cuff(fa, hd, .90, 1.02, .04, IV, prof=[.040, .043, .041, .036], n=12, bind=fa, **MARB); b.cuff(fa, hd, .885, .90, .04, GD, prof=[.043, .044], n=16, bind=fa, **GILT)
        b.cut(W(hd) > .45, 0x17181b, off=.0045, hem=False, **CARB); hv = b.SB[b.sw[:, b.b.index(hd)] > .6]; hc = hv.mean(0); hd0 = J(hd); dn = nrm(hc - hd0); b.ico((.016, .038, .034), tuple(hd0 + dn * .062 + [g * .020, 0, 0]), IV, 2, bind=hd, **MARB); [b.ico((.011, .011, .011), tuple(hd0 + dn * .105 + [g * .016, 0, .030 - .020 * i]), IV, 2, bind=hd, **MARB) for i in range(4)]
        b.lathe([(.0165, .0), (.020, .004), (.018, .009), (.010, .006), (.001, .005)], tuple(hd0 + dn * .060 - [g * .026, 0, 0]), GD, 16, rot=(0, 0, g * pi / 2), bind=hd, **GILT); b.ico((.004, .010, .010), tuple(hd0 + dn * .060 - [g * .032, 0, 0]), 0x8fd0ff, 2, bind=hd, glow=1.6, paint=0, ao=0)   # the jet in the palm
        # hips and legs
        hp, kn, an = J(th), J(sh), J(ft); AH, CH = (0, .86, .0), (0, 1.06, .0)
        patch(b, AH, CH, [(16, .92), (58, 1.06), (92, .98), (88, .74), (58, .62), (30, .68), (14, .78)], .030, IV, .008, mir=g, bind='hips', rim=GD, rimw=.0042, n=40); patch(b, AH, CH, [(98, 1.02), (150, 1.06), (166, .92), (150, .70), (104, .74)], .026, IV, .008, mir=g, bind='hips', rim=GD, rimw=.0042, n=34)
        a_, c_ = hp + [0, .02, 0], kn
        patch(b, a_, c_, [(-8, .20), (24, .12), (78, .16), (100, .40), (92, .74), (58, .90), (18, .84), (-14, .60)], .026, IV, .014, mir=g, bind=th, rim=GD, rimw=.0046, n=54, cham=.86); patch(b, a_, c_, [(106, .22), (150, .14), (186, .22), (190, .58), (160, .80), (112, .70)], .022, IV, .012, mir=g, bind=th, rim=GD, rimw=.0040, n=40)
        patch(b, a_, c_, [(-20, .70), (6, .92), (34, .955), (-8, 1.0), (-36, .92)], .024, IV, .004, mir=g, bind=th, rim=GD, rimw=.0034, n=26)
        for i in range(6): cable(b, [L3(a_, c_, t) + (lambda a: AR(math.sin(a) * g, 0, math.cos(a)))(math.radians(-30 - 26 * i)) * (.092 - .030 * t + .004 * math.sin(t * 9 + i)) for t in np.linspace(.10, .92, 9)], .0088 if i % 2 else .0064, bind='skin', ends=GD if i % 2 else None)
        for q in (1, -1): bolt(b, kn + [q * .062, 0, .004], (q, 0, 0), .034, bind=sh, ringed=GM, d=.014)
        for k in range(4): b.box((.070, .017, .030), tuple(kn + [0, .045 - .028 * k, -.052]), GM if k % 2 else 0x3a3d43, bevel=.005, bind=sh, **CARB)
        a_, c_ = kn, an; patch(b, a_, c_, [(-34, -.10), (0, -.20), (34, -.10), (40, .02), (0, .10), (-40, .02)], .036, IV, .010, mir=g, bind=sh, rim=GD, rimw=.0040, n=30); patch(b, a_, c_, [(-46, .14), (0, .10), (46, .14), (62, .40), (44, .78), (22, .96), (-22, .96), (-44, .78), (-62, .40)], .026, IV, .014, mir=g, bind=sh, rim=GD, rimw=.0044, n=54, cham=.84)
        patch(b, a_, c_, [(120, .12), (180, .06), (240, .12), (246, .40), (180, .58), (114, .40)], .020, IV, .010, mir=g, bind=sh, rim=GD, rimw=.0038, n=36); [cable(b, [L3(a_, c_, t) + AR(math.sin(math.radians(a)) * g, 0, math.cos(math.radians(a))) * (.060 - .018 * t) for t in np.linspace(.12, .96, 7)], .0072, bind=sh, ends=GD if a % 20 else None) for a in (84, 100, -84, -100, 170, 190)]
        # armoured trainers with straps and a glow under the sole
        fv = b.SB[b.sw[:, b.b.index(ft)] > .5]; lo, hi = fv.min(0), fv.max(0); x, z0, Lf = (lo[0] + hi[0]) / 2, lo[2], hi[2] - lo[2]; b.tube([(x, .070, z0 - .016, .044), (x, .074, z0 + .02, .056), (x, .080, z0 + Lf * .32, .061), (x, .068, z0 + Lf * .56, .058), (x, .058, z0 + Lf * .80, .056), (x, .050, z0 + Lf * .98, .048), (x, .046, z0 + Lf * 1.04, .032)], BK2, 14, bind=ft, **CARB)
        def shell(u0, u1, h, out, colr=IV):   # one band of the shoe
            def fn(u, v): t = u0 + (u1 - u0) * v; a = (u - .5) * pi * 1.12; r = np.interp(t, [0, .3, .56, .8, 1.04], [.058, .064, .063, .061, .040]) + out + .006 * math.sin(v * pi); return (x + math.sin(a) * r * 1.02, max(.026, .034 + (math.cos(a) * .5 + .5) * (h - .034 + r * .30)), z0 + Lf * t)
            b.sheet(fn, 12, 4, colr, thick=.007, bind=ft, **MARB)
        shell(-.06, .24, .128, .010); shell(.40, .60, .112, .010); shell(.74, 1.07, .080, .012); b.tube([(x - .066, .062, z0 + Lf * .66, .008), (x - .02, .106, z0 + Lf * .68, .008), (x + .02, .106, z0 + Lf * .68, .008), (x + .066, .062, z0 + Lf * .66, .008)], IV, 6, sq=1.6, bind=ft, **MARB); bolt(b, (x + g * .068, .070, z0 + Lf * .26), (g, 0, 0), .020, bind=ft, ringed=GM); b.cuff(sh, ft, .82, 1.02, .05, GM, prof=[.046, .050, .054, .058], n=14, bind=ft, **CARB)
        P = [(x + math.sin(a) * .055 * (1 + .08 * math.cos(a)), .030, z0 + Lf * .5 + math.cos(a) * (Lf * .5 + .016)) for a in np.linspace(0, 2 * pi, 33)]; b.tube([(x, .016, z0 - .020, .030), (x, .016, z0 + .02, .050), (x, .016, z0 + Lf * .4, .049), (x, .016, z0 + Lf * .75, .055), (x, .016, z0 + Lf * .96, .044), (x, .018, z0 + Lf * 1.05, .020)], 0xd8d2c4, 14, sq=.42, bind=ft, rough=.7); b.tube([(*q, .0055) for q in P], GD, 6, bind=ft, cap=False, **GILT); [b.lathe([(.017, 0), (.021, -.004), (.014, -.006), (.001, -.003)], (x, .004, z0 + Lf * t), 0x8fd0ff, 14, bind=ft, glow=1.4, paint=0, ao=0) for t in (.22, .74)]
        # back: marble over the shoulder blades, gold vents, a dark spine
        patch(b, A, C, [(126, .93), (164, .96), (166, .60), (150, .50), (138, .62), (118, .80)], .030, IV, .008, mir=g, rim=GD, rimw=.0040, n=40); patch(b, A, C, [(148, .46), (166, .54), (168, .20), (158, .10), (146, .26)], .020, IV, .006, mir=g, rim=GD, rimw=.0034, n=30); patch(b, A, C, [(98, .50), (128, .56), (142, .40), (128, .24), (104, .34)], .020, IV, .008, mir=g, rim=GD, rimw=.0034, n=28)
        for i in range(5): p = b.around(1.415 - .030 * i, 2, .034, a0=g * math.radians(124 - 3 * i), a1=9)[0]; q = b.around(1.345 - .030 * i, 2, .034, a0=g * math.radians(148 - 3 * i), a1=9)[0]; b.tube([(*p, .007), (*((p + q) / 2 + [0, 0, -.012]), .0095), (*q, .006)], GD, 7, sq=.7, bind='chest', **GILT)
        patch(b, (0, 1.40, -.02), (0, 1.52, -.02), [(60, .55), (100, .95), (150, 1.02), (160, .70), (120, .52)], .032, IV, .006, mir=g, bind='chest', rim=GD, rimw=.0038, n=28)
        # the gold frame of the jaw, and the plate behind the temple
        pj = [e + AR(g * x_, y_, z_) for x_, y_, z_ in ((.080, .020, -.075), (.083, -.022, -.068), (.079, -.062, -.052), (.066, -.098, -.024), (.044, -.124, .006), (.020, -.136, .022), (.0, -.138, .026))]; pj = [AR(*b.bv.find_nearest(Vector(q))[0]) + nrm(AR(*b.bv.find_nearest(Vector(q))[1])) * .009 for q in pj]
        b.tube([(*q, r) for q, r in zip(pj, (.010, .013, .013, .012, .011, .010, .010))], GD, 7, sq=.55, bind='head', **CARV); [bolt(b, pj[i] + (pj[i] - e) * .06, pj[i] - e + [0, .06, .06], .0085, bind='head', d=.004) for i in (1, 3, 5)]; cable(b, [q + AR(0, -.012, -.006) for q in pj[:6]], .0042, bind='head')
        q0 = [e + AR(g * x_, y_, z_) for x_, y_, z_ in ((.074, .038, -.050), (.079, .044, -.085), (.076, .036, -.125), (.080, .002, -.118))]; [b.tube([(*(AR(*b.bv.find_nearest(Vector(L3(q0[i], q0[i + 1], t)))[0]) + AR(g * .006, 0, 0)), .0085) for t in np.linspace(.05, .92, 4)], (GD, GM, IV)[i], 6, sq=.5, bind='head', **((CARV, CABL, MARB)[i])) for i in range(3)]
        cable(b, [e + AR(g * .080, -.02, -.130), e + AR(g * .098, -.09, -.150), e + AR(g * .100, -.17, -.140), AR(g * .10, 1.50, -.09)], .0052, bind='skin', ends=GD)
    eR = b.eye['R']; b.ico((.0082, .0082, .0036), tuple(eR + [0, 0, .0140]), 0xff1a10, 2, bind='head', glow=3.2, paint=0, edge=0, ao=0)
    for i, a in enumerate((.5, 1.5, 2.7, 3.6)): q = [AR(*b.bv.find_nearest(Vector(eR + AR(-math.cos(a) * r - .006, math.sin(a) * r, .01)))[0]) + [0, 0, .0009] for r in (.022, .032, .046)]; b.tube([(*p, .00085) for p in q], GD, 5, bind='head', **GILT)
    for k in range(9): yy = 1.505 - .056 * k; p = b.at(0, yy, back=True, off=.012); b.box((.036 - .001 * k, .044, .024), tuple(p), GM, bevel=.007, bind='skin', **CARB); b.box((.010, .030, .010), tuple(p - [0, 0, .014]), GD, bevel=.003, bind='skin', **GILT)
    for k in range(5): p = AR(0, e[1] - .075 - .024 * k, e[2] - .160 + .012 * k); b.box((.030, .018, .018), tuple(p), GM, bevel=.005, bind='neck', **CARB)
    b.belt(1.020, 0x1a1b1f, off=.020, h=.040); patch(b, (0, .86, 0), (0, 1.06, 0), [(-13, .86), (0, .94), (13, .86), (11, .40), (0, .22), (-11, .40)], .034, IV, .008, bind='hips', rim=GD, rimw=.0040, n=30); patch(b, (0, .86, 0), (0, 1.06, 0), [(162, 1.0), (180, 1.05), (198, 1.0), (192, .80), (168, .80)], .030, IV, .004, bind='hips', rim=GD, rimw=.0036, n=22)
    # ---- the long tail of black cloth
    zb = b.at(0, 1.02, back=True, off=.030)[2]; tail = lambda u, v: ((u - .5) * (.150 + .040 * v) * (1 if v < .84 else (1 - v) / .16 + .02), 1.015 - .680 * v, zb - .030 * v - .045 * v * v + .010 * math.sin(u * 9.4) * v); b.sheet(tail, 12, 22, 0x0f0f13, thick=.005, bind=['cp1', 'cp2', 'cp3'], **CLO)
    for u in (0, 1): b.tube([(*(AR(*tail(u, v)) - [0, 0, .003]), .0036) for v in np.linspace(0, .99, 20)], GD, 6, bind=['cp1', 'cp2', 'cp3'], **GILT)
    for q in (((.05, .52), (.45, .66), (.95, .60)), ((.05, .86), (.5, .78), (.95, .87))): b.tube([(*(AR(*tail(u, v)) - [0, 0, .007]), .0028) for u, v in q], GD, 5, bind=['cp1', 'cp2', 'cp3'], **GILT)
    # ---- the scabbard, high on the right shoulder to the left hip
    p0, p1 = AR(-.215, 1.600, -.185), AR(.235, .905, -.195); b.tube([(*L3(p0, p1, t), .021 if .03 < t < .97 else .018) for t in np.linspace(0, 1, 9)], 0x111216, 10, sq=1.45, bind='chest', metal=.35, rough=.22, paint=.05); [b.tube([(*L3(p0, p1, t), .0245), (*L3(p0, p1, t + w), .0245)], GD, 10, sq=1.45, bind='chest', **CARV) for t, w in ((0, .055), (.22, .02), (.52, .02), (.93, .07))]; cable(b, [b.at(-.12, 1.44, back=True, off=.03), L3(p0, p1, .23)], .008, bind='chest'); cable(b, [b.at(.10, 1.16, back=True, off=.02), L3(p0, p1, .54)], .008, bind='chest')
def s_katana():   # the lightning katana: gold hilt, a carved guard, a blade that is half steel and half storm
    m = Mdl('s_katana'); m.tube([(0, -.13 + .26 * t, .006 * math.sin(t * pi), .0155 - .0015 * math.sin(t * pi)) for t in np.linspace(0, 1, 9)], 0x1a1512, 10, sq=1.35, **CABL)
    for i in range(9): y_ = -.115 + .027 * i; [m.tube([(math.sin(a) * .0175, y_ + g * .0125 * (a / pi - .5), math.cos(a) * .0225, .0028) for a in np.linspace(0, pi, 7)], GD, 5, **GILT) for g in (1, -1)]; [m.tube([(-math.sin(a) * .0175, y_ + g * .0125 * (a / pi - .5), math.cos(a) * .0225, .0028) for a in np.linspace(0, pi, 7)], GD, 5, **GILT) for g in (1, -1)]
    m.lathe([(.001, -.150), (.017, -.148), (.020, -.138), (.018, -.126)], (0, 0, 0), GD, 14, sq=1.3, **CARV); m.lathe([(.018, .128), (.044, .134), (.052, .140), (.050, .147), (.036, .149), (.020, .156)], (0, 0, 0), GD, 8, sq=1.12, **CARV); m.lathe([(.020, .154), (.022, .175), (.017, .210), (.012, .232)], (0, 0, 0), GD, 8, sq=1.5, **CARV); N = 26; v, f, vg, fg = [], [], [], []; Lb = .98
    for i in range(N + 1):
        t = i / N; yy = .20 + Lb * t; bow = -.055 * t * t; w = .0175 * (1 - .22 * t) * (1 if t < .93 else max(.02, 1 - ((t - .93) / .07) ** 1.6)); zc = bow; sp = zc - w; ed = zc + w; v += [(0, yy, sp), (.0040, yy, sp + .005), (.0044, yy, zc + .002), (0, yy, ed), (-.0044, yy, zc + .002), (-.0040, yy, sp + .005)]; vg += [(.0024, yy, zc + .004), (0, yy, ed + .0040), (-.0024, yy, zc + .004)]
    for i in range(N): f += [[i * 6 + j, (i + 1) * 6 + j, (i + 1) * 6 + (j + 1) % 6, i * 6 + (j + 1) % 6][::-1] for j in range(6)]; fg += [[i * 3 + j, i * 3 + (j + 1) % 3, (i + 1) * 3 + (j + 1) % 3, (i + 1) * 3 + j] for j in range(3)]
    m.add(v, f, 0xc9d6e6, metal=.9, rough=.16, paint=0, edge=.2, flat=20); m.add(vg, fg, 0x6fb4ff, glow=2.4, paint=0, edge=0, ao=0)
# ---------------------------------------------------------------- the Tailor's people
IRN = dict(metal=.9, rough=.44, paint=.16, edge=.55, flat=30); AMB, CY, MG = 0xffa53a, 0x2fe6ff, 0xff3fa8
def s_guard():   # a Thread Guard: iron hoops like a spool, a drum of a helm with one lit slit, an oxblood tabard sewn from other people's flags
    b = Body('s_guard', 'male', CA, .8, .2, [], 1.1, (1.10, 1.08)); y = b.fc[:, 1]; e = b.em; arm = b.w('uaL', 'uaR', 'faL', 'faR', 'hdL', 'hdR'); I1, OX = 0x3b3f48, 0x6a1c22
    b.cut((b.w('head') < .4) & (b.w('ftL', 'ftR') < .5), 0x23212a, off=.012, fold=.008, smooth=3, hem=False, **CLO); b.boots(0x1d1a18, .40, off=.016); boot(b, 0x1d1a18)
    for i in range(6): yy = 1.40 - .062 * i; b.ring(yy, .021, I1, off=.026 + .004 * math.sin(i), n=30, sq=1.1, **IRN)
    b.coat(OX, 1.03, .46, flare=1.35, open_=(pi / 2, .5), folds=.06, off=.03, rag=.05, trim=0xa87a34); b.belt(1.055, 0x2a2018, 0xa87a34, off=.036, h=.06)
    for g, S in ((1, 'L'), (-1, 'R')):
        ua, fa, hd, sh, ft = [q + S for q in ('ua', 'fa', 'hd', 'sh', 'ft')]; [b.cuff(ua, fa, -.22 + .16 * k, .02 + .16 * k, .1, I1, prof=[.055 if k == 0 else .098, .112 - .008 * k, .116 - .010 * k], n=16, bind=ua, **IRN) for k in range(3)]; b.cuff(fa, hd, .10, .95, .06, I1, prof=[.056, .066, .062, .052, .056], n=14, bind=fa, **IRN); b.cuff(sh, ft, -.12, .80, .08, I1, prof=[.066, .088, .084, .074, .068], n=14, bind=sh, **IRN)
    b.cut(b.w('hdL', 'hdR') > .35, 0x1c1a1a, off=.006, thick=.002, **LEAT); z = e[2] - .085; b.lathe([(.108, -.150), (.128, -.140), (.128, -.128), (.114, -.120), (.114, .070), (.130, .078), (.130, .092), (.110, .104), (.060, .128), (.001, .134)], (0, e[1] - .0, z), I1, 22, sq=1.08, bind='head', **IRN); b.sheet(lambda u, v: (.0305 * (u - .5), e[1] + .055 - .125 * v, z + .1255 - .0005), 2, 6, AMB, thick=.002, bind='head', glow=2.4, paint=0, ao=0)
    for a in np.linspace(.5, 5.8, 9): b.tube([(math.sin(a) * .118, e[1] - .12, z + math.cos(a) * .126, .0035), (math.sin(a) * .118, e[1] + .072, z + math.cos(a) * .126, .0035)], 0xb8a070, 5, bind='head', **MET)
    [b.tube([(*p, .024) for p in nk(b, y_, k_)], OX, 8, bind='chest', cap=False, jit=.05, **CLO) for y_, k_ in ((1.475, 1.2), (1.51, 1.1))]; b.sheet(lambda u, v: ((u - .5) * .26, 1.38 - .30 * v, b.at(0, 1.36 - .28 * v, off=.05)[2] - .06 * (2 * u - 1) ** 2), 8, 5, OX, thick=.006, bind='chest', **CLO); b.lathe([(.001, .008), (.034, .006), (.042, 0)], (0, 1.30, b.at(0, 1.30, off=.062)[2]), 0xb88a3a, 8, rot=(pi / 2, 0, 0), bind='chest', **ENG)
def s_volt():   # a Voltjack: neon-side enforcer, a smooth ring where a face would be
    b = Body('s_volt', 'female', EA, .55, .1, [], 1.0, (1.06, 1.04)); y = b.fc[:, 1]; e = b.em; D1, D2 = 0x14161d, 0x2b303c
    b.cut((b.w('ftL', 'ftR') < .5) & (b.w('head') < .8), D1, off=.006, smooth=2, hem=False, **{**LEAT, 'rough': .45}); boot(b, D2, 0x0c0d10); arm = b.w('uaL', 'uaR', 'faL', 'faR', 'hdL', 'hdR'); b.cut((y > 1.02) & (y < 1.46) & (arm < .3), D2, off=.024, smooth=7, thick=.010, **POL); b.cut(b.w('hdL', 'hdR') > .35, D1, off=.006, **LEAT)
    for g, S in ((1, 'L'), (-1, 'R')):
        ua, fa, hd, th, sh, ft = [q + S for q in ('ua', 'fa', 'hd', 'th', 'sh', 'ft')]; b.cuff(ua, fa, -.20, .34, .09, D2, prof=[.03, .078, .092, .090, .078], n=14, bind=ua, **POL); b.cuff(fa, hd, .12, .92, .05, D2, prof=[.050, .058, .056, .046, .048], n=12, bind=fa, **POL); b.cuff(sh, ft, -.10, .86, .07, D2, prof=[.055, .076, .074, .062, .058], n=12, bind=sh, **POL); b.cuff(th, sh, .30, .82, .08, D2, prof=[.090, .094, .080], n=12, bind=th, **POL)
        [b.tube([(*q, .0052) for q in P], CY if g > 0 else MG, 5, bind=B, glow=2.4, paint=0, ao=0) for P, B in (([b.limb(fa, hd, t) + [g * .056, 0, 0] for t in (.2, .85)], fa), ([b.limb(sh, ft, t) + [g * .072, 0, .01] for t in (.05, .8)], sh), ([b.limb(ua, fa, t) + [g * .092, .01, 0] for t in (.0, .30)], ua), ([b.at(g * (.03 + .05 * t), 1.40 - .30 * t, off=.036) for t in np.linspace(0, 1, 6)], 'chest'))]
    z = e[2] - .085; b.ico((.108, .138, .128), (0, e[1] + .006, z), D1, 4, bind='head', metal=.35, rough=.12, paint=0); b.tube([(math.sin(a) * .058, e[1] - .005 + math.cos(a) * .070, z + .122 - .030 * abs(math.sin(a)) ** 2, .0065) for a in np.linspace(0, 2 * pi, 33)], CY, 6, bind='head', glow=3, paint=0, ao=0, cap=False); b.sheet(lambda u, v: ((u - .5) * .10 * (1 - .5 * v), e[1] + .10 - .32 * v, z - .10 - .05 * math.sin(v * 2)), 5, 8, MG, thick=.008, bind=['head', 'neck'], glow=.5, **CLO)
def s_brute():   # a Loom Brute: the machine it carries on its back does the thinking
    b = Body('s_brute', 'male', AF, 1, .8, [], 1.0, (1.36, 1.34)); y = b.fc[:, 1]; e = b.em; I1, BR = 0x4a4038, 0xa4722c; PL = dict(metal=.8, rough=.46, paint=.22, edge=.8, flat=30)
    b.cut((b.w('head') < .5) & (b.w('ftL', 'ftR') < .5), 0x2b2320, off=.012, fold=.010, smooth=3, hem=False, **LEAT); boot(b, 0x231c18, k=1.25); arm = b.w('uaL', 'uaR', 'faL', 'faR', 'hdL', 'hdR'); b.cut((y > 1.10) & (y < 1.46) & (arm < .3), I1, off=.05, smooth=8, thick=.02, **PL); b.cut(b.w('hdL', 'hdR') > .35, 0x1c1614, off=.012, **LEAT); b.coat(0x3a2a22, 1.06, .56, flare=1.25, off=.05, rag=.08, folds=.05); b.belt(1.09, 0x1c1512, BR, off=.06, h=.09)
    for g, S in ((1, 'L'), (-1, 'R')):
        ua, fa, hd, sh, ft = [q + S for q in ('ua', 'fa', 'hd', 'sh', 'ft')]; b.cuff(ua, fa, -.30, .50, .15, I1, prof=[.05, .150, .178, .170, .140], n=16, bind=ua, **PL); b.cuff(fa, hd, .0, 1.0, .1, I1, prof=[.080, .108, .112, .100, .104], n=14, bind=fa, **PL); b.cuff(sh, ft, -.14, .9, .1, I1, prof=[.08, .122, .118, .100, .094], n=14, bind=sh, **PL); [b.tube([(*(b.limb(ua, fa, .1) + [g * .14, .10 - .05 * k, .05 - .05 * k]), .016), (*(b.limb(ua, fa, .1) + [g * .26, .20 - .05 * k, .02 - .08 * k]), .002)], BR, 6, bind=ua, **MET) for k in range(3)]
    zb = b.at(0, 1.30, back=True, off=.12)[2]; b.box((.50, .52, .16), (0, 1.34, zb), 0x2f2822, bevel=.03, bind='chest', **PL); [b.lathe([(.001, -.20), (.050, -.20), (.050, -.18), (.030, -.17), (.030, .17), (.050, .18), (.050, .20), (.001, .20)], (x, 1.36, zb - .11), c, 12, bind='chest', **k) for x, c, k in ((-.17, 0xa83238, CLO), (-.06, 0x3a7a8c, CLO), (.06, 0xc8a24a, CLO), (.17, 0x5a4a8c, CLO))]; [b.tube([(g * .22, 1.60, zb, .022), (g * .24, 1.86, zb - .04, .020), (g * .23, 1.90, zb - .04, .030)], 0x2a2522, 10, bind='chest', **PL) for g in (1, -1)]
    z = e[2] - .085; b.lathe([(.12, -.16), (.150, -.12), (.150, .02), (.130, .10), (.07, .15), (.001, .16)], (0, e[1], z), I1, 8, sq=1.1, bind='head', **PL); [b.ico((.017, .017, .010), (x, e[1] + dy, z + .160), AMB, 2, bind='head', glow=2.8, paint=0) for x, dy in ((-.045, .02), (.045, .02), (0, -.035))]
def s_tailor():   # Ozmund Veil, the Tailor King: robes cut from every realm he took, a collar of needles, a cracked porcelain half-mask
    b = Body('s_tailor', 'male', CA, .7, .0, [], 1.0, (1.10, 1.02), cape=True); y = b.fc[:, 1]; e = b.em; NV, GO = 0x1d1830, 0xb98a34; arm = b.w('uaL', 'uaR', 'faL', 'faR', 'hdL', 'hdR')
    b.skin(0xb09a94, 0x6a4a50, 0xd8c8ff, sel=(b.w('head', 'neck') > .4), brow=0xe8e4ee, browt=1.2, glow=1.8); h = b.hairline(.06, .02, -.05); b.hair(0xe6e2ee, h, 420, .22, (0, .0, -1), .014, .0042, base=.006, drop=.8)
    b.cut((b.w('head') < .3) & (b.w('ftL', 'ftR') < .5), NV, off=.016, fold=.012, smooth=4, hem=False, **CLO); boot(b, 0x15121c); b.cut(b.w('hdL', 'hdR') > .35, 0x15121c, off=.006, **LEAT)
    Q = [0x6a1c22, 0x1f4a56, 0x8a6a2c, 0x3a2a5c, 0x2c4a2c, 0xa8a092, 0x7a3a5a, 0x20304a]
    for i in range(8): a0, a1 = pi / 2 + .28 + (2 * pi - .56) * i / 8, pi / 2 + .28 + (2 * pi - .56) * (i + 1) / 8; b.sheet(lambda u, v, a0=a0, a1=a1, i=i: (math.cos(a0 + (a1 - a0) * u) * (.170 + .26 * v ** .9), 1.04 - .94 * v + .04 * ((i * 5) % 3) * v, math.sin(a0 + (a1 - a0) * u) * (.135 + .27 * v ** .9) + J0), 5, 8, Q[i], thick=.008, bind='skirt', **CLO) if (J0 := b.J('hips')[2]) is not None else 0; b.tube([(math.cos(a0) * (.175 + .26 * t ** .9), 1.04 - .94 * t, math.sin(a0) * (.140 + .27 * t ** .9) + J0, .006) for t in np.linspace(0, 1, 8)], GO, 5, bind='skirt', **GILT)
    for g, S in ((1, 'L'), (-1, 'R')): b.cuff('ua' + S, 'fa' + S, -.24, .30, .1, GO, prof=[.03, .092, .108, .104], n=14, bind='ua' + S, **ENG); b.cuff('fa' + S, 'hd' + S, .30, 1.04, .07, Q[3 if g > 0 else 0], prof=[.060, .074, .096, .118], n=16, bind='fa' + S, **CLO)
    for a in np.linspace(-2.2, 2.2, 15): d = AR(math.sin(a), 0, -math.cos(a)); p = AR(0, 1.50, b.J('neck')[2]) + d * .11; b.tube([(*p, .007), (*(p + d * .10 + [0, .20 + .10 * math.cos(a), 0]), .004), (*(p + d * .16 + [0, .34 + .16 * math.cos(a), 0]), .0006)], 0xcfd4de, 6, bind='chest', **MET)
    b.cut((b.w('head') > .6) & (b.fc[:, 0] > .004) & (y < e[1] + .055) & (y > e[1] - .125) & (np.arctan2(np.abs(b.fc[:, 0]), b.fc[:, 2] - e[2] + .085) < 1.0) & (np.hypot(b.fc[:, 0] - b.eye['L'][0], y - b.eye['L'][1]) > .015), 0xf0ebe2, off=.006, thick=.003, smooth=1, bind='head', rough=.16, metal=0); b.belt(1.06, 0x15121c, GO, off=.030, h=.06)
    jag = np.random.default_rng(3).uniform(0, .14, 40); b.sheet(lambda u, w: (math.sin((u - .5) * (2.1 + .5 * w)) * (.18 + .20 * w) * 1.4, 1.475 - 1.30 * w + jag[int(u * 38)] * w ** 6, -.07 - math.cos((u - .5) * (2.1 + .5 * w)) * (.18 + .20 * w) * .75 - .06 * w), 30, 14, NV, thick=.010, bind=['cp1', 'cp2', 'cp3'], **CLO)
def tfolk(n, sex, eth, skin, top, bot, hood_):
    b = Body(n, sex, eth, .5, .3, [], 1.0); y = b.fc[:, 1]; b.skin(skin, sel=(b.w('head', 'neck') > .4) | (b.w('hdL', 'hdR') > .3)); b.cut((b.w('head', 'neck') < .5) & (b.w('hdL', 'hdR') < .35) & (y > .85), top, off=.016, fold=.012, smooth=3, hem=False, **CLO); b.cut((y < .95) & (b.w('ftL', 'ftR') < .5), 0x2a2622, off=.012, smooth=2, hem=False, **CLO); boot(b, 0x2a211a); b.coat(bot, 1.02, .34 if sex == 'female' else .62, flare=1.45, folds=.07, off=.026); b.belt(1.04, 0x3a2a1c, off=.03, h=.045); h = b.hairline(); b.cut(h, 0x241a14, off=.008, smooth=1, **HAI)
    if hood_: b.sheet(lambda u, v: (math.sin((u - .5) * 5.0) * (.118 + .05 * v ** 3), b.em[1] + .135 - .34 * v + .02 * math.cos((u - .5) * 5), b.em[2] - .085 - math.cos((u - .5) * 5.0 + pi) * -(.128 + .06 * v ** 3) * -1), 20, 9, hood_, thick=.008, bind=['head', 'chest'], **CLO)
    [b.tube([(*p, .020) for p in nk(b, 1.49, 1.12)], bot, 7, bind='chest', cap=False, **CLO)]
def s_folk1(): tfolk('s_folk1', 'male', CA, 0xb98a6c, 0x5c6a72, 0x7a4a34, None)
def s_folk2(): tfolk('s_folk2', 'female', AF, 0x7a5238, 0x8a5a6a, 0x3a4a6a, None)
def s_arms():
    m = Mdl('s_shears'); m.tube([(0, -.75, 0, .016), (0, .70, 0, .018)], 0x3a2a1e, 8, **LEAT)   # half a pair of giant shears on a pole
    m.lathe([(.020, .66), (.036, .70), (.030, .80), (.018, .84)], (0, 0, 0), 0xa87a34, 10, **ENG); fin(m, [(0, .80, -.05), (0, .84, .07), (0, 1.15, .115), (0, 1.52, .02), (0, 1.20, .0)], .016, 0xb8c0cc, metal=.9, rough=.24, paint=.04, edge=.6, flat=20); m.lathe([(.001, -.80), (.018, -.77), (.018, -.70)], (0, 0, 0), 0xa87a34, 8, **ENG)
    m = Mdl('s_baton'); m.tube([(0, -.10, 0, .014), (0, .12, 0, .016)], 0x14161d, 8, **CABL); fin(m, [(0, .12, -.016), (0, .12, .022), (0, .70, .030), (0, .80, -.012)], .010, 0x2b303c, metal=.9, rough=.3); fin(m, [(0, .14, .022), (0, .14, .032), (0, .71, .040), (0, .71, .030)], .006, CY, glow=3, paint=0, ao=0)
    m = Mdl('s_mallet'); m.tube([(0, -.55, 0, .028), (0, .85, 0, .032)], 0x3a2a1e, 8, **LEAT); m.box((.30, .30, .62), (0, .95, 0), 0x4a4038, bevel=.04, metal=.8, rough=.45, paint=.2, edge=.8); [m.box((.34, .34, .07), (0, .95, z_), 0xa4722c, bevel=.015, **ENG) for z_ in (-.27, .27)]
    m = Mdl('s_needle'); m.tube([(0, -.30, 0, .010), (0, -.05, 0, .015), (0, .10, 0, .014), (0, 1.35, 0, .009), (0, 1.75, 0, .0008)], 0xd8dce6, 10, **MET); m.tube([(0, -.30 - .07 * math.cos(a) - .05, .028 * math.sin(a), .007) for a in np.linspace(0, 2 * pi, 15)], 0xb98a34, 6, cap=False, **GILT); m.tube([(math.sin(t * 40) * .020, -.02 + .16 * t, math.cos(t * 40) * .020, .004) for t in np.linspace(0, 1, 60)], 0xa83238, 5, **CLO)
CAST.update(s_guard=s_guard, s_volt=s_volt, s_brute=s_brute, s_tailor=s_tailor, s_folk1=s_folk1, s_folk2=s_folk2, s_arms=s_arms)
CAST.update(s_colin=s_colin, s_katana=s_katana)
