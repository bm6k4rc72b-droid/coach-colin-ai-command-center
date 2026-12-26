# The Patchwork, Faultborn's second world: armour sets, weapons, castles, temples, ships, the racer and the dragons. All drawn from nothing for this game.
# Armour hangs on bones: q_<set>_helm on the head, _sho on the upper arm, _chest and _back on the chest, _arm on the forearm, _leg on the shin. Left side only; the game mirrors it.
SHN = dict(metal=.92, rough=.26, paint=.12, edge=.7, flat=26); OLD = dict(metal=.88, rough=.46, paint=.26, edge=.6, flat=26); LAQ = dict(metal=.62, rough=.24, paint=.10, edge=.5, flat=26); BNE = dict(metal=0, rough=.62, paint=.22, edge=.5, flat=30); HOT = dict(paint=0, edge=0, ao=0)
STN = dict(metal=0, rough=.86, paint=.22, edge=.5, flat=28); CLT = dict(metal=.15, rough=.9, paint=.12, edge=.1); UP = np.array([0, 1., 0]); AR = lambda *a: np.array(a, float)
def out(v, f):   # turn a closed shape the right way out
    v = np.array(v, float); c = v.mean(0); t = 0
    for q in f:
        for i in range(1, len(q) - 1): t += np.dot(v[q[0]] - c, np.cross(v[q[i]] - c, v[q[i + 1]] - c))
    return f if t > 0 else [list(q)[::-1] for q in f]
def loft(m, S, col, cap=True, **k):
    n = len(S[0]); v = [p for s in S for p in s]; f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(S) - 1) for j in range(n)]
    if cap: f += [list(range(n))[::-1], [(len(S) - 1) * n + j for j in range(n)]]
    m.add(v, out(v, f), col, **k)
def nrm(v): v = np.array(v, float); return v / (np.linalg.norm(v) or 1)
def horn(m, p, d, L, r, bend=(0, 0, 0), col=0xd8cdb4, n=8, seg=9, tip=.08, sq=1, **k):   # a spike that leans as it goes
    p, d, b = AR(*p), nrm(d), AR(*bend); P = []; q = p.copy()
    for i in range(seg + 1): t = i / seg; P.append((*q, r * (1 - t) ** .8 + r * tip)); d = nrm(d + b * L / seg); q = q + d * L / seg
    m.tube(P, col, n, sq=sq, **k); return q
def shell(m, c, R, a, b, col, thick=.012, nu=16, nv=8, **k):   # a patch of an egg: a = around from +z, b = up from the middle
    f = lambda u, v: (c[0] + R[0] * math.sin(L1(a, u)) * math.cos(L1(b, v)), c[1] + R[1] * math.sin(L1(b, v)), c[2] + R[2] * math.cos(L1(a, u)) * math.cos(L1(b, v))); m.sheet(f, nu, nv, col, thick=thick, **k)
L1 = lambda q, t: q[0] + (q[1] - q[0]) * t
def hoop(m, c, r, t, col, n=28, rot=0, ax='y', a0=0, a1=2 * pi, sq=1, **k):
    P = []
    for a in np.linspace(a0, a1, n + 1): x, y = math.cos(a) * r, math.sin(a) * r; P.append((c[0] + x, c[1], c[2] + y, t) if ax == 'y' else (c[0] + x, c[1] + y, c[2], t) if ax == 'z' else (c[0], c[1] + x, c[2] + y, t))
    m.tube(P, col, 6, cap=a1 - a0 < 6.2, sq=sq, **k)
def fin(m, O, t, col, **k):   # a flat shape given as [(x, y, z)...] around its rim, thick t across its normal
    O = [AR(*q) for q in O]; n = nrm(np.cross(O[1] - O[0], O[len(O) // 2] - O[0])) * t / 2; loft(m, [[tuple(q - n) for q in O], [tuple(q + n) for q in O]], col, **k)
def gem(m, p, r, col, g=3, sub=1): m.ico(r, tuple(p), col, sub, glow=g, **HOT)
AD, FD, SD = nrm((.132, -.238, 0)), nrm((.148, -.303, .024)), nrm((.017, -.446, -.027))
def base_arm(m, col, trim, r0=.062, r1=.088, L=.27, t0=.06, k=SHN):   # a bracer down the forearm
    u = nrm(np.cross(FD, AR(0, 0, 1))); w = np.cross(FD, u); P = [FD * (t0 + (L - t0) * t) for t in np.linspace(0, 1, 7)]; R = [r1 + (r0 - r1) * t for t in np.linspace(0, 1, 7)]
    loft(m, [[tuple(p + (u * math.cos(a) + w * math.sin(a)) * r) for a in np.linspace(0, 2 * pi, 13)[:-1]] for p, r in zip(P, R)], col, **k)
    for p, r in ((P[0], R[0]), (P[-1], R[-1])): m.tube([(*(p + (u * math.cos(a) + w * math.sin(a)) * (r + .006)), .011) for a in np.linspace(0, 2 * pi, 17)], trim, 6, cap=False, **k)
    return u, w, P, R
def base_leg(m, col, trim, k=SHN, knee=True):
    P = [SD * t for t in (.06, .16, .28, .38, .43)]; R = (.092, .098, .082, .070, .076); loft(m, [[(p[0] + math.cos(a) * r, p[1], p[2] + math.sin(a) * r * 1.1) for a in np.linspace(0, 2 * pi, 13)[:-1]] for p, r in zip(P, R)], col, **k)
    hoop(m, P[0], .100, .012, trim, 18, **k); hoop(m, P[-1], .083, .011, trim, 18, **k)
    if knee: shell(m, (0, .01, .01), (.092, .10, .11), (-1.1, 1.1), (-.9, .9), col, .014, 10, 7, **k)
    m.box((.10, .05, .17), (.02, -.462, .05), col, bevel=.02, taper=(.8, .7), **k)
def base_chest(m, col, trim, k=SHN, wide=1.0):   # breast and back, open at the neck, over a broad body
    for z, s in ((1, 1), (-1, 1)): shell(m, (0, .10, .015), (.262 * wide, .34, .205), (-1.25 + (0 if z > 0 else pi), 1.25 + (0 if z > 0 else pi)), (-.72, .86), col, .016, 20, 10, **k)
    hoop(m, (0, -.13, .01), .235 * wide, .018, trim, 30, sq=1, **k); m.tube([(math.cos(a) * .15, .335 + .012 * math.sin(a), .015 + math.sin(a) * .13, .016) for a in np.linspace(0, 2 * pi, 25)], trim, 7, cap=False, **k)
def base_helm(m, col, trim, k=SHN, face=1.0):   # a skull cap that leaves the face open
    shell(m, (0, .085, .005), (.135, .165, .158), (face, 2 * pi - face), (-.62, 1.45), col, .013, 24, 9, **k); shell(m, (0, .10, .005), (.137, .150, .160), (-face, face), (.42, 1.45), col, .013, 14, 6, **k)
    m.tube([(math.sin(a) * .142, .158, .005 + math.cos(a) * .165, .012) for a in np.linspace(-face, face, 13)], trim, 6, **k)
# ---- 0: what the lost wore. Plain iron and hide
def set_iron():
    A, B = 0x59606a, 0x8a6a42; m = Mdl('q_iron_helm'); base_helm(m, A, B, OLD); m.box((.022, .10, .02), (0, .10, .168), A, bevel=.006, **OLD)
    m = Mdl('q_iron_sho'); [shell(m, (.05 + i * .035, .05 - i * .052, 0), (.125 - i * .008, .10, .125 - i * .006), (0, 2 * pi), (.12, 1.4), A, .012, 18, 5, **OLD) for i in range(3)]
    m = Mdl('q_iron_chest'); base_chest(m, A, B, OLD); m = Mdl('q_iron_arm'); base_arm(m, 0x4a3524, B, k=OLD); m = Mdl('q_iron_leg'); base_leg(m, A, B, OLD)
    m = Mdl('q_iron_back'); m.sheet(lambda u, v: ((u - .5) * (.42 + .22 * v), .26 - v * 1.05, -.19 - .13 * v - .025 * math.sin(u * 22) * v), 26, 12, 0x4a3b30, thick=.012, sway=.0, **CLT)
# ---- 1: the Sunken Choir. Organ pipes and coral, pearl lamps, a bell-shaped hood
def set_choir():
    A, B, C, L = 0x2c6f78, 0xe8c9a0, 0xd9776a, 0x8ff5e8; R = np.random.default_rng(4)
    m = Mdl('q_choir_helm'); base_helm(m, A, B, SHN, .8)
    for i in range(9): a = (i - 4) * .30; h = .34 - abs(i - 4) * .042; d = nrm((math.sin(a) * .7, 1, -.35)); p = AR(math.sin(a) * .13, .17 - abs(a) * .05, -.05 - .06 * math.cos(a)); e = p + d * h; m.tube([(*p, .016), (*(p + d * h * .5), .017), (*(e - d * .03), .017), (*e, .026)], B, 9, **SHN); gem(m, e, .013, L, 3.4)
    [horn(m, (g * .13, .10, -.02), (g, .1, -.5), .34, .026, (g * .2, 3.6, -.5), C, **BNE) for g in (1, -1)]
    m = Mdl('q_choir_sho'); [shell(m, (.05 + i * .035, .07 - i * .06, 0), (.17 - i * .022, .13, .165 - i * .018), (0, 2 * pi), (.05, 1.45), A if i % 2 == 0 else B, .013, 22, 6, **SHN) for i in range(3)]
    for i in range(7): z = (i - 3) * .045; h = .20 + .19 * (1 - abs(i - 3) / 3.6); d = nrm((.55, 1, (i - 3) * .06)); p = AR(.10, .15, z); m.tube([(*p, .017), (*(p + d * h * .9), .018), (*(p + d * h), .028)], B, 9, **SHN); gem(m, p + d * h, .014, L, 3.2)
    for i in range(9): horn(m, (.17, .05 + R.uniform(-.05, .05), R.uniform(-.13, .13)), (1, R.uniform(-.3, .7), R.uniform(-.6, .6)), R.uniform(.09, .20), .014, R.uniform(-3, 3, 3), C, 6, 6, **BNE)
    m = Mdl('q_choir_chest'); base_chest(m, A, B); [m.tube([(math.sin(a) * r * 1.2, .20 - r + math.cos(a) * r * .3, .235 - r * .35 - abs(math.sin(a)) * .055, .010) for a in np.linspace(-1.3, 1.3, 15)], B, 6, **SHN) for r in (.09, .15, .21, .27)]; gem(m, (0, .16, .232), .042, L, 3.4, 2); hoop(m, (0, .16, .228), .058, .012, B, 20, ax='z', **SHN)
    m = Mdl('q_choir_arm'); u, w, P, Q = base_arm(m, A, B); [horn(m, P[2] + u * (.075) + w * (i - 1.5) * .035, u + FD * -.8, .15 + .04 * (i % 2), .013, (0, 1.5, 0), C, 6, 6, **BNE) for i in range(4)]; gem(m, P[4] + u * -.07, .018, L)
    m = Mdl('q_choir_leg'); base_leg(m, A, B); [horn(m, (.09, .02 - i * .07, 0), (1, .9, -.3), .15 - i * .03, .014, (0, 2, 0), C, 6, 6, **BNE) for i in range(3)]; gem(m, (0, .01, .125), .02, L)
    m = Mdl('q_choir_back'); m.sheet(lambda u, v: ((u - .5) * (.46 + .62 * v), .28 - v * 1.12 + .05 * math.cos(u * 25) * v, -.20 - .16 * v - .035 * math.sin(u * 25) * v), 40, 14, lambda P, N: np.tile(hexc(0x1d5a66), (len(P), 1)) * (1 - np.clip((.0 - P[:, 1:2]) * .9, 0, .8)) + np.tile(hexc(0x7ce8d8), (len(P), 1)) * np.clip((-.35 - P[:, 1:2]) * 1.1, 0, 1), thick=.010, **CLT)
    for i in range(11): t = (i - 5) / 5; h = .62 - .30 * t * t; p = AR(t * .26, .30, -.23); d = nrm((t * .75, 1, -.22)); m.tube([(*p, .022), (*(p + d * h * .92), .023), (*(p + d * h), .036)], B if i % 2 else 0xb98a52, 10, **SHN); gem(m, p + d * h, .019, L, 3.6)
    m.tube([(t * .29, .33 + .02 * math.cos(t * 3), -.255, .018) for t in np.linspace(-1, 1, 13)], A, 7, **SHN)
# ---- 2: the Clockwork Regent. White lacquer, gold wheels, a dial for a halo
def cog(m, c, r, w, col, n=14, ax='z', rot=0, **k):
    O = []
    for i in range(n * 4): a = (i + .5) / (n * 4) * 2 * pi + rot; q = r * (1.0 if i % 4 in (1, 2) else .84); O.append((math.cos(a) * q, math.sin(a) * q))
    f = (lambda x, y, z: (c[0] + x, c[1] + y, c[2] + z)) if ax == 'z' else (lambda x, y, z: (c[0] + z, c[1] + y, c[2] + x)); inner = [(x * .62 / (1 if i % 4 in (1, 2) else .84), y * .62 / (1 if i % 4 in (1, 2) else .84)) for i, (x, y) in enumerate(O)]
    V = [f(*q, s) for s in (-w / 2, w / 2) for L in (O, inner) for q in L]; N = len(O); F = []
    for i in range(N): j = (i + 1) % N; F += [[i, N + i, N + j, j], [2 * N + i, 2 * N + j, 3 * N + j, 3 * N + i], [i, j, 2 * N + j, 2 * N + i], [N + i, 3 * N + i, 3 * N + j, N + j]]
    m.add(np.array(V), out(V, F), col, **k)
    for i in range(4): a = rot + i * pi / 4; m.tube([(*f(math.cos(a) * r * .66, math.sin(a) * r * .66, 0), w * .3), (*f(-math.cos(a) * r * .66, -math.sin(a) * r * .66, 0), w * .3)], col, 5, **k)
def set_clock():
    A, B, C, L = 0xf1ece2, 0xd8a23c, 0x7a2f5c, 0xffd98a
    m = Mdl('q_clock_helm'); base_helm(m, A, B, LAQ, .85)
    for i in range(7): a = (i - 3) * .36; h = .25 - abs(i - 3) * .035; horn(m, (math.sin(a) * .135, .17, .01 + math.cos(a) * .15), (math.sin(a) * .5, 1, .1), h, .020, (0, 0, -.6), B, 6, **SHN)
    for g in (1, -1): cog(m, (g * .148, .09, 0), .075, .02, B, 12, 'x', **SHN)
    gem(m, (0, .20, .165), .022, L)
    m = Mdl('q_clock_sho'); [shell(m, (.06 + i * .03, .07 - i * .055, 0), (.19 - i * .025, .15 - i * .01, .18 - i * .02), (0, 2 * pi), (.0, 1.45), A if i != 1 else C, .014, 24, 6, **LAQ) for i in range(3)]; cog(m, (.10, .22, 0), .19, .03, B, 16, **SHN); cog(m, (.17, .13, .10), .105, .024, 0xb9803a, 12, rot=.2, **SHN); hoop(m, (.06, .07, 0), .195, .012, B, 26, **SHN); horn(m, (.12, .24, -.02), (.6, 1, 0), .28, .024, (.5, 0, 0), B, 6, **SHN)
    m = Mdl('q_clock_chest'); base_chest(m, A, B, LAQ); m.lathe([(.001, .010), (.105, .010), (.115, .0), (.115, -.03)], (0, .10, .222), 0xfbf6ea, 32, rot=(pi / 2, 0, 0), **LAQ); hoop(m, (0, .10, .232), .115, .014, B, 32, ax='z', **SHN)
    for i in range(12): a = i * pi / 6; m.box((.008, .022 if i % 3 else .036, .006), (math.sin(a) * .092, .10 + math.cos(a) * .092, .236), 0x3a2430, rot=(0, 0, -a), bevel=.001, **HOT)
    m.box((.010, .075, .006), (.018, .13, .242), 0x3a2430, rot=(0, 0, -.55), bevel=.002, **HOT); m.box((.014, .05, .006), (-.018, .09, .242), 0x3a2430, rot=(0, 0, 2.1), bevel=.002, **HOT); gem(m, (0, .10, .246), .012, L)
    m = Mdl('q_clock_arm'); u, w, P, Q = base_arm(m, A, B, k=LAQ); cog(m, tuple(P[0] + AR(0, 0, .0)), .13, .02, B, 14, 'x', **SHN); hoop(m, tuple(P[3]), .10, .010, C, 20, **LAQ)
    m = Mdl('q_clock_leg'); base_leg(m, A, B, LAQ); cog(m, (0, .01, .12), .066, .018, B, 10, **SHN)
    m = Mdl('q_clock_back'); c = (0, .36, -.29)
    cog(m, c, .52, .03, B, 28, **SHN); hoop(m, c, .43, .013, A, 48, ax='z', **LAQ); hoop(m, c, .36, .008, B, 48, ax='z', **SHN); cog(m, (.30, .02, -.27), .17, .026, 0xb9803a, 14, rot=.1, **SHN); cog(m, (-.26, -.04, -.27), .13, .026, 0xb9803a, 12, **SHN)
    for i in range(12): a = i * pi / 6; m.box((.022, .09 if i % 3 == 0 else .055, .012), (c[0] + math.sin(a) * .395, c[1] + math.cos(a) * .395, c[2]), L, rot=(0, 0, -a), bevel=.004, glow=2.4, **HOT)
    fin(m, [(0, .36, -.30), (.030, .50, -.30), (0, .80, -.30), (-.030, .50, -.30)], .014, 0x3a2430, **LAQ); fin(m, [(0, .36, -.31), (-.10, .33, -.31), (-.26, .20, -.31), (-.09, .38, -.31)], .014, 0x3a2430, **LAQ)
    m.sheet(lambda u, v: ((u - .5) * (.36 + .34 * v), .10 - v * 1.05, -.20 - .15 * v - .02 * math.sin(u * 30) * v), 30, 12, C, thick=.012, **CLT)
# ---- 3: the Kiln. Burnt iron plates with the fire showing between them, and a chimney on each shoulder
def set_kiln():
    A, B, L = 0x221c1b, 0x6d5648, 0xff6a1c; R = np.random.default_rng(9)
    m = Mdl('q_kiln_helm'); base_helm(m, A, B, OLD, .78); [horn(m, (g * .11, .19, .02), (g * .9, .55, .15), .52, .046, (-g * .9, 3.2, .3), 0x3a2f2b, 8, **OLD) for g in (1, -1)]; [m.box((.012, .10, .012), (x, .035 - abs(x) * .4, .172 - abs(x) * .28), A, bevel=.004, **OLD) for x in (-.09, -.055, -.02, .02, .055, .09)]
    for i in range(6): a = (i - 2.5) * .16; m.box((.014, .05, .010), (math.sin(a) * .125, .235, .02 + math.cos(a) * .10), L, rot=(-.6, a, 0), bevel=.002, glow=3.4, **HOT)
    m = Mdl('q_kiln_sho'); O = [(.0, .24, -.17), (.19, .30, -.19), (.34, .16, -.13), (.30, -.03, -.10)]
    for i in range(4): s = 1 - i * .12; shell(m, (.05 + i * .045, .10 - i * .07, 0), (.20 * s, .15 * s, .20 * s), (0, 2 * pi), (.02 + i * .05, 1.3), A if i % 2 == 0 else B, .018, 14, 5, **OLD); hoop(m, (.055 + i * .045, .085 - i * .07, 0), .186 * s, .010, L, 18, glow=3.0, **HOT)
    m.lathe([(.070, 0), (.058, .10), (.060, .22), (.082, .25), (.082, .29), (.060, .29), (.050, .20)], (.10, .17, -.02), B, 12, rot=(0, 0, -.32), **OLD); m.lathe([(.001, .24), (.056, .24)], (.10, .17, -.02), L, 12, rot=(0, 0, -.32), glow=4, **HOT); [horn(m, (.20, .13 - i * .02, z), (1, .5, z * 2), .26, .034, (0, 1.5, 0), A, 6, **OLD) for i, z in enumerate((-.12, 0, .12))]
    m = Mdl('q_kiln_chest'); base_chest(m, A, B, OLD, 1.04); [m.box((.17 - abs(i) * .02, .016, .02), (g * .10, .10 + i * .055, .225 - abs(i) * .008), L, rot=(0, g * .35, g * .25), bevel=.003, glow=3.2, **HOT) for g in (1, -1) for i in (-2, -1, 0, 1, 2)]; [m.box((.20, .036, .03), (g * .10, .127 + i * .055, .232 - abs(i) * .008), B, rot=(0, g * .35, g * .25), bevel=.010, **OLD) for g in (1, -1) for i in (-2, -1, 0, 1)]
    m = Mdl('q_kiln_arm'); u, w, P, Q = base_arm(m, A, B, .068, .10, k=OLD); [hoop(m, tuple(P[i]), .094 - i * .006, .008, L, 16, glow=3, **HOT) for i in (2, 4)]; [horn(m, P[1] + u * .08 + w * z, u * 1 - FD * .5, .20, .026, (0, 1, 0), A, 6, **OLD) for z in (-.04, .04)]
    m = Mdl('q_kiln_leg'); base_leg(m, A, B, OLD); horn(m, (0, .03, .11), (0, .8, .7), .17, .034, (0, 1.4, 0), A, 6, **OLD); hoop(m, (.005, -.17, 0), .101, .008, L, 16, glow=3, **HOT)
    m = Mdl('q_kiln_back')
    for g in (1, -1):
        for i in range(4): a = .35 + i * .38; h = .95 - i * .16; p = AR(g * .10, .22 - i * .07, -.22); d = nrm((g * math.sin(a), math.cos(a), -.25)); e = horn(m, p, d, h, .048 - i * .005, (g * .25, -.1, 0), A, 7, 9, **OLD); q = p + d * h * .28; m.tube([(*q, .012), (*(q + d * h * .34), .007)], L, 5, glow=3, **HOT)
    m.sheet(lambda u, v: ((u - .5) * (.34 + .34 * v), .14 - v * (.88 + .15 * math.sin(u * 40)), -.20 - .15 * v), 44, 10, 0x2b1a16, thick=.012, **CLT)
# ---- 4: the Unmeasured. Black glass in pieces that never touch, and rings that go round
def set_quant():
    A, B, L, M = 0x0d1016, 0xb9c4d6, 0x7fb4ff, 0xd48bff; GL = dict(metal=.95, rough=.08, paint=0, edge=.25, flat=18); R = np.random.default_rng(2)
    def shard(m, p, d, L_, w, col=A, k=GL): p, d = AR(*p), nrm(d); s = nrm(np.cross(d, AR(.3, .2, 1))); t = np.cross(d, s); Q = [p + d * L_ * a + (s * math.cos(q) * w + t * math.sin(q) * w * .45) * b for a, b in ((0, .1), (.32, 1), (1, .04)) for q in np.linspace(0, 2 * pi, 6)[:-1]]; loft(m, [[tuple(q) for q in Q[i * 5:i * 5 + 5]] for i in range(3)], col, **k)
    m = Mdl('q_quant_helm'); base_helm(m, A, B, GL, .95); shell(m, (0, .085, .02), (.128, .16, .168), (-.95, .95), (-.18, .36), A, .008, 14, 5, **GL); m.box((.16, .010, .01), (0, .10, .192), L, bevel=.002, glow=4, **HOT)
    for i in range(9): a = (i - 4) * .42; shard(m, (math.sin(a) * .20, .23 + .05 * math.cos(a), -.04 - math.cos(a) * .10), (math.sin(a) * .8, 1, -.5), .20 + .06 * (i % 2), .030)
    hoop(m, (0, .30, -.03), .24, .006, M, 40, glow=3, **HOT)
    m = Mdl('q_quant_sho'); shell(m, (.05, .04, 0), (.13, .12, .13), (0, 2 * pi), (.1, 1.4), A, .012, 14, 5, **GL)
    for i in range(12): a = i * 2.4; r = .10 + .018 * i; shard(m, (.12 + .02 * (i % 3), .16 + math.sin(a) * r * .5, math.cos(a) * r), (.8, .8 + math.sin(a) * .6, math.cos(a) * .9), .16 + .02 * (i % 4), .038)
    hoop(m, (.13, .16, 0), .235, .007, L, 36, ax='x', glow=3.4, **HOT); hoop(m, (.13, .16, 0), .20, .005, M, 36, ax='z', glow=3, **HOT); gem(m, (.13, .17, 0), .045, L, 3, 2)
    m = Mdl('q_quant_chest'); base_chest(m, A, B, GL); gem(m, (0, .13, .235), .05, 0xdfeaff, 4, 2); [hoop(m, (0, .13, .235), r, .005, c, 32, ax='z', glow=3, **HOT) for r, c in ((.075, L), (.10, M))]; [shard(m, (g * .11, .10 + i * .07, .225 - i * .012), (g, .5, .15), .16, .03) for g in (1, -1) for i in (-1, 0, 1)]
    m = Mdl('q_quant_arm'); u, w, P, Q = base_arm(m, A, B, k=GL); [shard(m, P[i] + u * (.10 + .01 * i), u - FD * .9, .20, .026) for i in (0, 2, 4)]; hoop(m, tuple(P[3]), .13, .005, L, 28, glow=3.4, **HOT)
    m = Mdl('q_quant_leg'); base_leg(m, A, B, GL); [shard(m, (.02 * g, .0 - i * .10, .12), (g * .5, 1, .6), .18, .026) for i in (0, 1) for g in (1, -1)]; hoop(m, (.008, -.24, 0), .13, .005, M, 28, glow=3, **HOT)
    m = Mdl('q_quant_back')
    for g in (1, -1):
        for i in range(9): t = i / 8; a = .15 + t * 1.9; r = .30 + .42 * math.sin(t * 2.4 + .4); shard(m, (g * (.12 + math.sin(a) * r * .7), .24 + math.cos(a) * r * .8, -.25 - .05 * t), (g * math.sin(a), math.cos(a) + .25, -.25), .40 - .16 * t, .055 - .02 * t)
    for r, c, a in ((.36, L, 0), (.46, M, 1), (.56, L, 0)): hoop(m, (0, .22, -.30), r, .006, c, 56, ax='z', glow=3, **HOT)
# ---- 5: the Black Tide. A captain's salt-rotted coat, an anchor on one shoulder, crab shell and lanterns. The pirate set
def set_tide():
    A, B, C, L = 0x1d2a33, 0xb08a3e, 0x8d2f24, 0x9dff8a; R = np.random.default_rng(7)
    m = Mdl('q_tide_helm'); shell(m, (0, .105, .005), (.142, .155, .165), (0, 2 * pi), (.12, 1.45), 0x14191f, .013, 24, 7, **CLT)
    for s, h in ((1, .15), (-1, .17)): m.sheet(lambda u, v, s=s, h=h: ((u - .5) * (.40 + .24 * v), .13 + v * h * (1 - .5 * abs(2 * u - 1) ** 2) + .03 * abs(2 * u - 1), s * (.155 * math.cos((u - .5) * 2.3) + .03 * v) + .005), 28, 5, 0x161c23, thick=.012, **CLT)
    m.tube([((u - .5) * .64, .13 + .15 * (1 - .5 * abs(2 * u - 1) ** 2) + .03 * abs(2 * u - 1), .185 * math.cos((u - .5) * 2.3) + .005, .009) for u in np.linspace(0, 1, 21)], B, 6, **SHN); gem(m, (.06, .20, .185), .020, L, 3); [horn(m, (-.12, .22, -.04), (-.5, 1, -.6 - i * .3), .42 - i * .05, .020, (-.6, -1.4, -1.2), C if i % 2 else 0xc9b99a, 5, 9, sq=.3, **CLT) for i in range(3)]
    m = Mdl('q_tide_sho'); [shell(m, (.06 + i * .04, .08 - i * .06, 0), (.18 - i * .02, .13, .18 - i * .018), (0, 2 * pi), (.0, 1.4), C, .016, 16, 6, **LAQ) for i in range(3)]   # a crab let go of nothing
    for g in (1, -1): e = horn(m, (.14, .16, g * .09), (.8, .8, g * .7), .26, .045, (.4, 2.0, -g * 2), C, 8, **LAQ); [horn(m, e, (.2 * q, 1, -g * .5 + q * .3), .15, .032, (-q * 2, 0, -g * 2), C, 7, **LAQ) for q in (1, -1)]
    [m.ico(.016, (.06 + math.sin(a) * .17, .12, math.cos(a) * .17), 0xe0d4be, 1, **BNE) for a in np.linspace(0, 6.28, 14)[:-1]]
    m = Mdl('q_tide_chest'); base_chest(m, A, B, CLT); [m.sheet(lambda u, v, g=g: (g * (.045 + .16 * u), .32 - .44 * v, .232 - .10 * u * u + .012), 6, 10, 0x24343f, thick=.014, **CLT) for g in (1, -1)]; [m.lathe([(.001, .008), (.018, .006), (.020, 0)], (g * .055, .24 - i * .075, .25), B, 10, rot=(pi / 2, 0, 0), **SHN) for g in (1, -1) for i in range(5)]
    P = [(-.20 + .40 * t, .28 - .42 * t, .235 + .035 * math.sin(pi * t)) for t in np.linspace(0, 1, 15)]; [m.box((.036, .024, .014), P[i], 0x7a6a50, rot=(0 if i % 2 else 1.2, 0, -.8), bevel=.006, **OLD) for i in range(15)]
    m = Mdl('q_tide_arm'); u, w, P, Q = base_arm(m, A, B, .075, .115, k=CLT); hoop(m, tuple(P[0]), .12, .020, B, 20, **SHN); horn(m, P[5] + u * .05, FD + u * .2, .22, .024, tuple(-u * 9), 0xaab2b8, 7, 10, **SHN)
    m = Mdl('q_tide_leg'); base_leg(m, 0x2a1c14, B, dict(metal=.2, rough=.6, paint=.2, edge=.3)); m.lathe([(.128, .03), (.118, -.05), (.098, -.07), (.092, .02)], (0, .02, 0), 0x3a281c, 16, **CLT)
    m = Mdl('q_tide_back')
    m.sheet(lambda u, v: ((u - .5) * (.50 + .55 * v), .26 - v * (1.18 + .10 * math.sin(u * 37)), -.20 - .16 * v - .03 * math.sin(u * 21) * v), 50, 14, 0x18242d, thick=.014, **CLT)
    # the anchor he never dropped
    k = OLD; c = -.29; m.tube([(-.34, .72, c, .026), (.26, -.42, c, .030)], 0x3c464d, 9, **k); d = nrm((.60, -1.14, 0)); s = AR(-d[1], d[0], 0); e = AR(.26, -.42, c)
    m.tube([(*(e + s * math.sin(a) * .34 - d * (1 - math.cos(a)) * .34 + d * .02), .030 - .010 * abs(a)) for a in np.linspace(-1.35, 1.35, 21)], 0x3c464d, 9, **k); [fin(m, [e + s * g * .33 - d * .25, e + s * g * .24 - d * .30, e + s * g * .40 - d * .44, e + s * g * .43 - d * .22], .03, 0x3c464d, **k) for g in (1, -1)]
    t = AR(-.34, .72, c); m.tube([(*(t + d * .12 + s * x), .020) for x in (-.20, .20)], 0x5a4632, 8, **OLD); hoop(m, tuple(t - d * .06), .065, .014, 0x3c464d, 18, ax='z', **k); m.lathe([(.05, 0), (.065, .02), (.065, .13), (.03, .17)], (-.24, .02, -.33), B, 10, **OLD); m.ico(.052, (-.24, .09, -.33), L, 2, glow=3, **HOT)
# ---- 6: Dragonwake. Skulls, scale and a pair of folded wings
def set_wyrm():
    A, B, L = 0x3b1f2c, 0xe2d6bd, 0xff4f7a; SC = dict(metal=.55, rough=.38, paint=.3, edge=.6, flat=22); R = np.random.default_rng(5)
    def skull(m, c, s, yaw=0, g=1):
        cy, sy = math.cos(yaw), math.sin(yaw); T = lambda x, y, z: (c[0] + (x * cy + z * sy) * s, c[1] + y * s, c[2] + (-x * sy + z * cy) * s)
        loft(m, [[T(math.cos(a) * w, y + math.sin(a) * h, z) for a in np.linspace(0, 2 * pi, 11)[:-1]] for z, w, h, y in ((-.16, .06, .05, .06), (-.09, .13, .10, .06), (.02, .135, .10, .05), (.12, .085, .065, .025), (.26, .062, .048, .01), (.36, .045, .036, .0), (.40, .02, .018, -.005))], B, **BNE)
        for q in (1, -1): horn(m, T(q * .08, .13, -.08), (q * .5 * cy - .9 * sy, .5, -q * .5 * sy - .9 * cy), .42 * s, .036 * s, (0, 1.4 / s, 0), 0x5a4334, 7, **BNE); m.ico(.026 * s, T(q * .085, .085, .07), L, 1, glow=4, **HOT); [horn(m, T(q * (.075 - i * .007), -.025, .10 + i * .055), (0, -1, .15), .055 * s, .011 * s, (0, 0, 0), 0xf4ecd8, 5, 4, **BNE) for i in range(5)]
    m = Mdl('q_wyrm_helm'); base_helm(m, A, B, SC, .85); skull(m, (0, .20, .02), .86)
    m = Mdl('q_wyrm_sho'); [shell(m, (.05 + i * .035, .06 - i * .06, 0), (.16 - i * .018, .12, .16 - i * .016), (0, 2 * pi), (.02, 1.4), A, .014, 14, 6, **SC) for i in range(3)]; skull(m, (.15, .15, .02), .92, .55); [horn(m, (.10, .17, -.05 - i * .05), (.5, 1, -.6), .22 - i * .04, .024, (0, 0, -1), B, 6, **BNE) for i in range(3)]
    m = Mdl('q_wyrm_chest'); base_chest(m, A, B, SC); [m.tube([(g * (.02 + .20 * math.sin(t * 1.5)), .24 - i * .072 - .05 * t, .250 - .15 * t * t, .017 - .008 * t) for t in np.linspace(0, 1.1, 9)], B, 7, **BNE) for g in (1, -1) for i in range(5)]; [m.ico(.024, (0, .24 - i * .072, .25), B, 1, **BNE) for i in range(5)]; gem(m, (0, .10, .262), .022, L)
    m = Mdl('q_wyrm_arm'); u, w, P, Q = base_arm(m, A, B, k=SC); [horn(m, P[i] + u * .07, u - FD * 1.2, .17 - i * .015, .022, tuple(-FD * 2), B, 6, **BNE) for i in range(0, 6)]
    m = Mdl('q_wyrm_leg'); base_leg(m, A, B, SC); [horn(m, (0, .04 - i * .11, .10), (0, .9, .8), .15, .020, (0, 1, -1), B, 6, **BNE) for i in range(3)]
    m = Mdl('q_wyrm_back')
    for g in (1, -1):
        s = AR(g * .10, .22, -.22); e = AR(g * .46, .80, -.42); F = [AR(g * .92, .46, -.52), AR(g * .84, -.10, -.52), AR(g * .60, -.52, -.46), AR(g * .30, -.62, -.36)]; m.tube([(*s, .034), (*(s * .5 + e * .5 + AR(0, .03, -.03)), .030), (*e, .032)], A, 8, **SC); horn(m, e, (g * .3, 1, .2), .16, .026, (0, 0, 1), B, 6, **BNE)
        for f in F: m.tube([(*e, .022), (*(e * .5 + f * .5 + AR(0, .06, -.03)), .015), (*f, .006)], A, 6, **SC)
        Z = F + [AR(g * .12, -.30, -.26)]
        for a, b in zip(Z, Z[1:]): m.sheet(lambda u, v, a=a, b=b: tuple(e * (1 - v) + (a * (1 - u) + b * u) * v + AR(0, .06 * math.sin(pi * v) + (.16 * math.sin(pi * u)) * v * v, -.03 * math.sin(pi * v) - .02 * math.sin(pi * u))), 7, 8, lambda P, N: np.tile(hexc(0x8a2440), (len(P), 1)) * (.55 + .45 * np.clip(P[:, 1:2] + .4, 0, 1)), thick=.006, metal=.15, rough=.6, paint=.2, edge=.2)
def o_sets():
    for f in (set_iron, set_choir, set_clock, set_kiln, set_quant, set_tide, set_wyrm): f()
# ---- weapons. The hand is at the origin, the business end is up. The game draws them half again as big
def o_arms():
    haft = lambda m, a, b, r, col=0x33241a, **k: m.tube([(0, a, 0, r), (0, (a + b) / 2, 0, r * .92), (0, b, 0, r)], col, 10, **{**dict(metal=.2, rough=.6, paint=.2, edge=.3), **k})
    def edge(m, pts, t, col, k=SHN):   # a flat blade: [(y, front, back)], front and back in x, thin at both rims
        S = [[(b, y, 0), ((a + b) / 2, y, t), (a, y, 0), ((a + b) / 2, y, -t)] for y, a, b in pts]; loft(m, S, col, **k)
    m = Mdl('q_w_pipe'); haft(m, -.55, .62, .020, 0x2c6f78); [m.tube([(x, .55, 0, .020), (x, h - .06, 0, .022), (x, h, 0, .034)], 0xe8c9a0, 10, **SHN) for x, h in ((-.12, 1.00), (-.06, 1.18), (0, 1.38), (.06, 1.18), (.12, 1.00))]; [gem(m, (x, h + .005, 0), .020, 0x8ff5e8, 4) for x, h in ((-.12, 1.00), (-.06, 1.18), (0, 1.38), (.06, 1.18), (.12, 1.00))]; m.tube([(-.16, .60, 0, .022), (.16, .60, 0, .022)], 0x2c6f78, 8, **SHN); [horn(m, (g * .14, .60, 0), (g, .4, 0), .40, .030, (-g * .2, 3.4, 0), 0xd9776a, 7, **BNE) for g in (1, -1)]
    m = Mdl('q_w_bell'); haft(m, -.25, .60, .024, 0x3a5a5e); m.lathe([(.05, .20), (.10, .18), (.135, .10), (.15, 0), (.19, -.12), (.225, -.17), (.215, -.19), (.17, -.12)], (.02, .72, 0), 0x3f8c86, 22, rot=(0, 0, pi / 2), **OLD); m.ico(.075, (.22, .72, 0), 0x8ff5e8, 2, glow=3, **HOT); m.lathe([(.05, 0), (.07, .05), (.05, .14), (.02, .20)], (-.16, .72, 0), 0xe8c9a0, 12, rot=(0, 0, pi / 2), **SHN)
    m = Mdl('q_w_minute'); haft(m, -.22, .16, .020, 0x7a2f5c); m.lathe([(.001, -.26), (.034, -.24), (.034, -.20)], (0, 0, 0), 0xd8a23c, 12, **SHN); cog(m, (0, .22, 0), .13, .03, 0xd8a23c, 14, **SHN); gem(m, (0, .22, .0), .034, 0xffd98a, 3, 2); edge(m, [(.30, .030, -.030), (.50, .10, -.10), (.62, .035, -.035), (1.05, .075, -.075), (1.18, .13, -.13), (1.26, .05, -.05), (1.55, .001, -.001)], .018, 0xf1ece2, LAQ); m.box((.012, .8, .05), (0, .82, 0), 0xd8a23c, bevel=.004, **SHN)
    m = Mdl('q_w_pend'); haft(m, -.30, .74, .018, 0xd8a23c, **SHN); m.lathe([(.001, .05), (.20, .045), (.245, .004), (.245, -.004), (.20, -.045), (.001, -.05)], (0, .86, 0), 0xf1ece2, 36, rot=(pi / 2, 0, 0), **LAQ); [hoop(m, (0, .86, z), .20, .012, 0xd8a23c, 34, ax='z', **SHN) for z in (.044, -.044)]; [m.box((.014, .035, .11), (math.sin(a) * .16, .86 + math.cos(a) * .16, 0), 0x3a2430, rot=(0, 0, -a), bevel=.002, **HOT) for a in np.arange(12) * pi / 6]; gem(m, (0, .86, 0), .062, 0xffd98a, 3, 2)
    m = Mdl('q_w_kiln'); haft(m, -.24, .20, .022, 0x2b1a16); [m.tube([(x, .20, z, .020), (x * .8, .70, z * .8, .018), (x * .5, 1.15, z * .5, .012), (0, 1.52, 0, .004)], 0x221c1b, 6, **OLD) for x, z in ((.09, 0), (-.09, 0), (0, .05), (0, -.05))]; [hoop(m, (0, y, 0), r, .012, 0x6d5648, 14, sq=1, **OLD) for y, r in ((.24, .095), (.50, .085), (.76, .072), (1.0, .056))]; edge(m, [(.22, .05, -.05), (.6, .055, -.055), (1.1, .036, -.036), (1.48, .002, -.002)], .02, 0xff6a1c, dict(glow=3.6, **HOT)); m.box((.34, .05, .07), (0, .20, 0), 0x221c1b, bevel=.015, **OLD); [horn(m, (g * .15, .20, 0), (g, .3, 0), .16, .026, (0, 2, 0), 0x221c1b, 6, **OLD) for g in (1, -1)]
    m = Mdl('q_w_slag'); haft(m, -.32, .58, .026, 0x3a2a24); R = np.random.default_rng(3); m.rock((.36, .34, .32), (0, .76, 0), 0x2a2220, 4, bevel=.02, **STN); [m.ico(.05, tuple(AR(0, .76, 0) + nrm(R.normal(size=3)) * .15), 0xff6a1c, 1, glow=3.4, **HOT) for i in range(9)]; [horn(m, tuple(AR(0, .76, 0) + nrm(d) * .13), d, .16, .04, (0, 0, 0), 0x6d5648, 6, 5, **OLD) for d in ((1, .2, .2), (-1, .3, 0), (.1, 1, .1), (.2, .2, 1), (0, .2, -1), (.8, .8, -.4), (-.7, .8, .5))]
    m = Mdl('q_w_shard'); haft(m, -.22, .12, .018, 0x10141c, metal=.9, rough=.1); GL = dict(metal=.95, rough=.06, paint=0, edge=.3, flat=16); y = .18
    for i, (h, w) in enumerate(((.22, .10), (.26, .13), (.24, .11), (.22, .085), (.20, .055))): o = (.02, -.03, .025, -.015, 0)[i]; edge(m, [(y, w * .25 + o, -w * .55 + o), (y + h * .4, w + o, -w * .8 + o), (y + h, w * .5 + o, -w * .12 + o)], .022, 0x0d1016, GL); y += h + .035
    m.tube([(0, .12, 0, .006), (0, 1.50, 0, .003)], 0x7fb4ff, 6, glow=4.5, **HOT); [hoop(m, (0, y, 0), r, .006, c, 26, glow=3.4, **HOT) for y, r, c in ((.18, .13, 0x7fb4ff), (.72, .17, 0xd48bff), (1.18, .11, 0x7fb4ff))]
    m = Mdl('q_w_ring'); haft(m, -.60, .74, .017, 0xb9c4d6, metal=.9, rough=.2); [hoop(m, (0, 1.0, 0), r, t, c, 40, ax=a, **k) for r, t, c, a, k in ((.26, .024, 0x0d1016, 'z', GL), (.21, .008, 0x7fb4ff, 'x', dict(glow=3.6, **HOT)), (.17, .008, 0xd48bff, 'y', dict(glow=3.6, **HOT)))]; gem(m, (0, 1.0, 0), .062, 0xeaf2ff, 5, 2); [horn(m, (g * .24, 1.0, 0), (g, 1, 0), .24, .022, (-g, 2, 0), 0x0d1016, 6, **GL) for g in (1, -1)]
    m = Mdl('q_w_anchor'); K = 0x3c464d; m.tube([(0, -.30, 0, .024), (0, .60, 0, .026), (0, .98, 0, .036)], K, 9, **OLD); m.tube([(math.sin(a) * .34, .98 - (1 - math.cos(a)) * .34 * 1.15, 0, .046 - .018 * abs(a)) for a in np.linspace(-1.4, 1.4, 23)], K, 9, **OLD); [fin(m, [(g * .37, .80, 0), (g * .23, .70, 0), (g * .40, .44, 0), (g * .47, .74, 0)], .05, K, **OLD) for g in (1, -1)]; m.tube([(-.17, -.06, 0, .02), (.17, -.06, 0, .02)], 0x5a4632, 8, **OLD); [hoop(m, (.02 * (i % 2), -.36 - i * .075, 0), .042, .011, 0x7a6a50, 14, ax='z' if i % 2 else 'x', **OLD) for i in range(4)]; [m.ico(.02, (g * (.12 + i * .05), .96 - i * .035, .035), 0xd8d0bc, 1, **BNE) for g in (1, -1) for i in range(3)]
    m = Mdl('q_w_cutlass'); haft(m, -.10, .10, .020, 0x3a281c); m.tube([(math.sin(a) * .13 + .02, math.cos(a) * -.13 + .02, 0, .013) for a in np.linspace(.2, 2.9, 15)], 0xb08a3e, 8, sq=2.2, **SHN); edge(m, [(.12, .040, -.030), (.4, .075, -.025), (.75, .15, .02), (1.02, .27, .10), (1.12, .30, .22), (1.22, .33, .325)], .014, 0xa9b8bd, SHN); m.tube([(.0 + .14 * (t ** 2), .16 + t * .85, .0, .006) for t in np.linspace(0, 1, 11)], 0x9dff8a, 5, glow=3, **HOT)
    m = Mdl('q_w_nine'); m.lathe([(.001, -.02), (.12, 0), (.135, .06), (.115, .10), (.105, .5), (.088, .86), (.115, .90), (.12, .98), (.075, .98), (.070, .80)], (0, .30, 0), 0x38434a, 20, **OLD); [m.lathe([(.12, 0), (.13, .015), (.12, .03)], (0, y, 0), 0xb08a3e, 20, **SHN) for y in (.44, .78, 1.04)]; haft(m, -.34, .32, .030, 0x3a281c); m.lathe([(.001, 0), (.068, 0)], (0, 1.20, 0), 0xff9a3c, 14, glow=3, **HOT); [m.tube([(math.cos(a) * .128, .50, math.sin(a) * .128, .012), (math.cos(a + 2.6) * .105, 1.1, math.sin(a + 2.6) * .105, .012)], 0x6d5a40, 6, **OLD) for a in (0, 2.1, 4.2)]
    m = Mdl('q_w_jaw'); haft(m, -.36, .70, .024, 0x3b1f2c); BN = 0xe2d6bd; [m.tube([(g * (.03 + .30 * math.sin(t * 1.7)), .60 + .52 * t + .06 * math.sin(t * 3), 0, .046 - .026 * t) for t in np.linspace(0, 1, 11)], BN, 8, **BNE) for g in (1, -1)]; [horn(m, (g * (.05 + .27 * math.sin(t * 1.7)), .62 + .52 * t, 0), (-g, .5, 0), .12, .020, (0, 1, 0), 0xf4ecd8, 6, 5, **BNE) for g in (1, -1) for t in (.25, .42, .59, .76, .93)]; m.ico(.055, (0, .74, 0), 0xff4f7a, 2, glow=3.4, **HOT); [m.lathe([(.034, 0), (.045, .02), (.034, .04)], (0, y, 0), BN, 12, **BNE) for y in (-.30, -.1, .1, .3, .5)]
    m = Mdl('q_w_talon'); haft(m, -.80, .70, .019, 0x3b1f2c); [horn(m, (math.sin(a) * .035, .66, math.cos(a) * .035), (math.sin(a) * .9, 1, math.cos(a) * .9), .62, .036, (-math.sin(a) * 3.4, .4, -math.cos(a) * 3.4), 0xe2d6bd, 7, **BNE) for a in (0, 2.094, 4.189)]; m.ico(.05, (0, .92, 0), 0xff4f7a, 2, glow=4, **HOT); m.sheet(lambda u, v: (.02 + .22 * v, .55 - .5 * u - .1 * v, .02 * math.sin(u * 14)), 14, 4, 0x8a2440, thick=.006, **CLT)
CAST.update(o_sets=o_sets, o_arms=o_arms)
