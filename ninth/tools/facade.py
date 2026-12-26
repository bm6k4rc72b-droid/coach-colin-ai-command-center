# The parts that turn a flat wall into a New York front, modelled in Blender: run by kit.py (blender -b --factory-startup --python tools/kit.py -- front assets/front.bin).
# x runs along the wall, -y sticks out over the pavement, z is up. Paint 'fc_tint' takes the building's own colour.
put('fc_tint', (.5, .5, .5), .78, 0, 0, 21); put('fc_tint_sm', (.5, .5, .5), .42, .1, 0, 21); put('fc_dark', (.03, .032, .034), .55, .3); put('fc_iron', (.022, .023, .025), .5, .5); put('fc_ac', (.52, .50, .45), .55, .2); put('fc_acd', (.20, .195, .18), .7); put('fc_brass', (.55, .38, .14), .3, .8)
put('fc_galv', (.34, .35, .35), .45, .6); put('fc_ply', (.045, .13, .075), .7); put('fc_wood', (.17, .085, .04), .5); put('fc_glass', (.02, .03, .035), .06, 0, 0, 6); put('fc_warm', (1, .72, .40), .3, 0, .55, 9); put('fc_green', (.10, .85, .35), .3, 0, .30, 9); put('fc_red', (.40, .03, .02), .45, .2); put('fc_soil', (.05, .035, .022), .95); put('fc_step', (.30, .20, .15), .85); put('fc_white', (.62, .61, .57), .6); put('fc_black', (.004, .004, .005), .95)
class Part:
    def __init__(s): s.V, s.F, s.M, s.N = [], [], [], []
    def m(s, n):
        if n not in s.N: s.N.append(n)
        return s.N.index(n)
    def box(s, x0, x1, y0, y1, z0, z1, mt, b=0):   # b shaves the outer edges, so they catch light
        b = min(b, (x1 - x0) * .4, (y1 - y0) * .4, (z1 - z0) * .4); o = len(s.V); k = s.m(mt)
        if b <= 0:
            s.V += [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; s.F += [[o + q for q in f] for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]; s.M += [k] * 6; return
        R = lambda i: ((x0 + i, y0 + i), (x1 - i, y0 + i), (x1 - i, y1 - i), (x0 + i, y1 - i))
        for z, i in ((z0, b), (z0 + b, 0), (z1 - b, 0), (z1, b)): s.V += [(x, y, z) for x, y in R(i)]
        s.F += [[o + 3, o + 2, o + 1, o], [o + 12, o + 13, o + 14, o + 15]]; s.M += [k] * 2
        for r in range(3):
            for q in range(4): s.F.append([o + r * 4 + q, o + r * 4 + (q + 1) % 4, o + r * 4 + 4 + (q + 1) % 4, o + r * 4 + 4 + q]); s.M.append(k)
    def run(s, P, x0, x1, mt):   # a moulding: an outline in (out, up) pulled along the wall
        o = len(s.V); n = len(P); k = s.m(mt); s.V += [(x, -y, z) for x in (x0, x1) for y, z in P]; s.F += [[o + i, o + n + i, o + n + (i + 1) % n, o + (i + 1) % n] for i in range(n)] + [[o + i for i in range(n)], [o + n + i for i in reversed(range(n))]]; s.M += [k] * (n + 2)
    def side(s, P, x0, x1, mt): s.run(P, x0, x1, mt)
    def pole(s, a, b, r, mt, n=6, r2=None):
        a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [.31, .17, .93] if abs(d[2]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u); o = len(s.V); k = s.m(mt); r2 = r if r2 is None else r2
        for c, q in ((a, r), (b, r2)): s.V += [tuple(c + q * (math.cos(t) * u + math.sin(t) * v)) for t in np.arange(n) * 2 * math.pi / n]
        s.F += [[o + i, o + (i + 1) % n, o + n + (i + 1) % n, o + n + i] for i in range(n)] + [[o + i for i in reversed(range(n))], [o + n + i for i in range(n)]]; s.M += [k] * (n + 2)
    def lathe(s, c, P, mt, n=10):
        o = len(s.V); k = s.m(mt); s.V += [(c[0] + r * math.cos(t), c[1] + r * math.sin(t), c[2] + z) for r, z in P for t in np.arange(n) * 2 * math.pi / n]
        for j in range(len(P) - 1): s.F += [[o + j * n + i, o + j * n + (i + 1) % n, o + (j + 1) * n + (i + 1) % n, o + (j + 1) * n + i] for i in range(n)]; s.M += [k] * n
    def done(s, name, smooth=0):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in s.V], [], s.F); [me.materials.append(bpy.data.materials.get(n) or bpy.data.materials.new(n)) for n in s.N]; me.polygons.foreach_set('material_index', s.M)
        if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.use_auto_smooth = True; me.auto_smooth_angle = .7
        me.update(); add('f_' + name, me, PROP)
TI, SM = 'fc_tint', 'fc_tint_sm'
scroll = lambda d, h: [(0, 0), (d * .16, 0), (d * .30, h * .10), (d * .30, h * .26), (d * .22, h * .40), (d * .34, h * .56), (d * .72, h * .70), (d, h * .80), (d, h), (0, h)]
# ---- round a window: one metre wide, stretched to fit
p = Part(); p.run([(0, 0), (.09, 0), (.11, .03), (.11, .09), (.13, .11), (.13, .14), (0, .16)], -.5, .5, TI); p.done('sill')
p = Part(); p.box(-.5, .5, -.05, 0, 0, .24, TI, .012); p.box(-.09, .09, -.085, 0, -.03, .30, TI, .015); p.done('lint')
p = Part(); p.box(-.46, .46, -.045, 0, -.02, .22, TI, .01); p.run([(0, .22), (.10, .22), (.13, .26), (.22, .28), (.26, .33), (.26, .37), (0, .43)], -.56, .56, TI)
for x in (-.48, .36): p.side([(y, z - .20) for y, z in scroll(.20, .42)], x, x + .12, TI)
p.done('hood')
p = Part(); n = 9   # a low brick arch with a keystone
for i in range(n):
    a0, a1 = [math.radians(-38 + 76 * (i + q) / n) for q in (.04, .96)]; R0, R1 = .80, 1.06 if i != 4 else 1.13; o = len(p.V); d = -.055 if i != 4 else -.10; k = p.m(TI)
    q = [(math.sin(a) * r, math.cos(a) * r - .80) for a, r in ((a0, R0), (a1, R0), (a1, R1), (a0, R1))]; p.V += [(x, y, z) for y in (d, 0) for x, z in q]; p.F += [[o + 3, o + 2, o + 1, o], [o, o + 1, o + 5, o + 4], [o + 2, o + 3, o + 7, o + 6], [o + 1, o + 2, o + 6, o + 5], [o + 3, o, o + 4, o + 7]]; p.M += [k] * 5
p.done('arch')
p = Part()   # a full moulded frame, one by one
for x in (-1, 1): a, b = sorted((x * .5, x * .60)); p.box(a, b, -.06, 0, 0, 1, TI, .015); a, b = sorted((x * .5, x * .535)); p.box(a, b, -.085, 0, 0, 1, TI, .008)
p.box(-.60, .60, -.07, 0, 1, 1.07, TI, .01); p.run([(0, 1.07), (.09, 1.07), (.16, 1.10), (.16, 1.125), (0, 1.14)], -.65, .65, TI); p.done('frame')
p = Part()   # the air conditioner in every third window
p.box(-.31, .31, -.36, .10, 0, .40, 'fc_ac', .02); p.box(-.28, .28, -.368, -.35, .03, .37, 'fc_acd')
for i in range(9): p.box(-.28, .28, -.378, -.36, .045 + i * .036, .057 + i * .036, 'fc_ac')
for i in range(6): p.box(-.318, -.30, -.30 + i * .045, -.28 + i * .045, .08, .32, 'fc_acd'); p.box(.30, .318, -.30 + i * .045, -.28 + i * .045, .08, .32, 'fc_acd')
for x in (-.22, .22): p.pole((x, -.32, 0), (x, 0, -.20), .012, 'fc_galv', 4)
p.done('ac')
# ---- under the cornice
p = Part(); p.side(scroll(.62, .95), -.09, .09, SM); p.side([(y * .92 + .02, z) for y, z in scroll(.62, .95)], -.055, .055, SM); p.box(-.12, .12, -.68, 0, .95, 1.0, SM, .01); p.done('brk')
p = Part(); [p.box(-.45 + i * .18, -.45 + i * .18 + .10, -.20, 0, 0, .16, SM, .01) for i in range(6)]; p.run([(0, .16), (.24, .16), (.28, .20), (0, .22)], -.5, .5, SM); p.run([(0, -.10), (.06, -.08), (.10, -.02), (.10, 0), (0, 0)], -.5, .5, SM); p.done('dent')
p = Part(); p.box(-.34, .34, -.05, 0, 0, .55, SM, .02); p.box(-.24, .24, -.075, 0, .08, .47, SM, .02); p.lathe((0, -.07, .275), [(.15, -.0), (.13, .0)], SM, 8); p.done('panel')
# ---- cast iron: a fluted column on a plinth with a leafed head, one storey tall
p = Part(); p.box(-.20, .20, -.30, .02, 0, .42, SM, .02); p.box(-.22, .22, -.32, .02, .42, .48, SM, .01)
c = (0, -.14, 0); p.lathe(c, [(.17, .48), (.19, .52), (.17, .57), (.145, .60), (.14, 1.2), (.135, 1.25), (.13, 2.95), (.15, 3.0), (.13, 3.04), (.145, 3.10), (.19, 3.28), (.22, 3.34)], SM, 12)
for t in np.arange(8) * math.pi / 4: p.pole((c[0] + .13 * math.cos(t), c[1] + .13 * math.sin(t), 3.06), (c[0] + .21 * math.cos(t), c[1] + .21 * math.sin(t), 3.27), .035, SM, 4, .02)
p.box(-.24, .24, -.38, .02, 3.34, 3.42, SM, .015); p.done('col', 1)
# ---- the way in
p = Part(); H = 1.1; n = 6   # six steps, cheek walls, iron rail
for i in range(n): p.box(-.80, .80, -1.55 + i * .235, .0, H * i / n, H * (i + 1) / n, 'fc_step', .012)
for x in (-1, 1):
    a, b = sorted((x * .80, x * .98)); p.side([(0, 0), (1.62, 0), (1.62, .34), (1.45, .40), (.20, H + .16), (0, H + .16)], a, b, 'fc_step'); X = x * .89
    p.pole((X, -1.50, .36), (X, -1.50, 1.24), .035, 'fc_iron'); p.lathe((X, -1.50, 1.24), [(.05, 0), (.07, .05), (.04, .11), (0, .13)], 'fc_iron', 8); p.pole((X, -1.50, 1.16), (X, -.16, H + 1.0), .025, 'fc_iron'); p.pole((X, -.16, H + .1), (X, -.16, H + 1.02), .03, 'fc_iron')
    for i in range(7): u = i / 7 + .07; p.pole((X, -1.50 + 1.34 * u, .36 + (H - .22) * u), (X, -1.50 + 1.34 * u, 1.16 + (H - .16) * u), .010, 'fc_iron', 4)
p.done('stoop')
p = Part()   # double doors under a light, 1.5 by 2.9
for x in (-1, 1):
    a, b = sorted((x * .03, x * .66)); p.box(a, b, .10, .16, .06, 2.15, 'fc_wood', .01); p.box(a + .10, b - .10, .085, .11, .95, 2.0, 'fc_glass'); p.box(a + .10, b - .10, .08, .11, .18, .78, 'fc_wood', .02); p.pole((x * .10, .03, .9), (x * .10, .03, 1.25), .014, 'fc_brass'); a, b = sorted((x * .70, x * .95)); p.box(a, b, -.10, .16, 0, 2.62, TI, .02); p.box(a - .02, b + .02, -.13, .16, 0, .22, TI, .015); p.side([(y + .10, z + 2.40) for y, z in scroll(.32, .42)], (a + b) / 2 - .08, (a + b) / 2 + .08, TI)
p.box(-.70, .70, .08, .16, 2.18, 2.24, TI); p.box(-.66, .66, .11, .14, 2.24, 2.62, 'fc_warm'); p.box(-.70, .70, -.06, .16, 2.62, 2.84, TI, .01); p.run([(-.1, 2.82), (.34, 2.82), (.40, 2.88), (.50, 2.92), (.50, 2.98), (-.1, 3.06)], -1.08, 1.08, TI); p.done('door')
p = Part()   # iron railing in front of the area, two metres
for z in (.12, .92): p.box(-1, 1, -.015, .015, z, z + .03, 'fc_iron')
for i in range(15): x = -.94 + i * .134; p.pole((x, 0, 0), (x, 0, 1.0), .010, 'fc_iron', 4); p.pole((x, 0, 1.0), (x, 0, 1.12), .024, 'fc_iron', 4, .001)
for x in (-1, 1): p.pole((x, 0, 0), (x, 0, 1.12), .03, 'fc_iron'); p.lathe((x, 0, 1.12), [(.03, 0), (.05, .04), (.03, .09), (0, .10)], 'fc_iron', 6)
p.done('fence')
# ---- cloth over the pavement
p = Part(); o = len(p.V); k = p.m(TI); q = 14
for i in range(q + 1): x = -.5 + i / q; p.V += [(x, 0, .95), (x, -.62, .52 + .012 * math.sin(i * 1.9)), (x, -1.25, .10), (x, -1.26, -.13 - .05 * abs(math.sin(i * math.pi / 2 + .001)))]
for i in range(q):
    for j in range(3): a = o + i * 4 + j; p.F.append([a, a + 1, a + 5, a + 4]); p.M.append(k if i % 2 or 1 else k)
for x in (-.5, .5): p.pole((x, 0, .12), (x, -1.24, .09), .014, 'fc_galv', 4); p.pole((x, -.02, .92), (x, -1.24, .10), .012, 'fc_galv', 4)
p.done('awn')
p = Part(); o = len(p.V); k = p.m(TI); q, r = 12, 7   # the half barrel over a good front door
for i in range(q + 1):
    a = math.pi * i / q
    for j in range(r + 1): t = j / r; R = .5 * math.sin(t * math.pi / 2) ** .8 if j else .02; p.V.append((-math.cos(a) * R, -1.0 * t, math.sin(a) * R * 1.1))
for i in range(q):
    for j in range(r): a = o + i * (r + 1) + j; p.F.append([a, a + 1, a + r + 2, a + r + 1]); p.M.append(k)
p.done('dome', 1)
p = Part(); W, L = 1.05, 4.6; o = len(p.V); k = p.m(TI); arc = [(-W, 2.55), (-W, 2.85), (-W * .8, 3.08), (-W * .4, 3.22), (0, 3.26), (W * .4, 3.22), (W * .8, 3.08), (W, 2.85), (W, 2.55)]   # the doorman's canopy out to the kerb
for y in (0, -L): p.V += [(x, y, z) for x, z in arc]
p.F += [[o + i, o + i + 1, o + 10 + i, o + 9 + i] for i in range(8)] + [[o + 9 + i for i in range(9)]]; p.M += [k] * 9
for x in (-W + .05, W - .05): p.pole((x, -L + .15, 0), (x, -L + .15, 2.6), .035, 'fc_brass', 8); p.lathe((x, -L + .15, 0), [(.11, 0), (.10, .05), (.05, .09), (.035, .14)], 'fc_brass', 8); p.pole((x, 0, 2.58), (x, -L, 2.58), .018, 'fc_brass', 5)
p.done('canopy')
# ---- the sidewalk shed: pipes, planks and green boards. Three metres of it
p = Part(); D = 3.3
for x in (-1.5, 1.5):
    for y in (-.25, -D): p.pole((x, y, 0), (x, y, 2.75), .045, 'fc_galv', 6); p.box(x - .13, x + .13, y - .13, y + .13, 0, .05, 'fc_wood')
    p.box(x - .06, x + .06, -D - .1, -.05, 2.72, 2.90, 'fc_galv')
p.pole((-1.5, -D, .35), (1.5, -D, 2.6), .02, 'fc_galv', 5); p.pole((-1.5, -.25, 2.6), (1.5, -.25, .35), .02, 'fc_galv', 5); p.pole((-1.5, -D, 2.55), (1.5, -D, 2.55), .022, 'fc_galv', 5)
for i in range(9): x = -1.33 + i * .333; p.box(x - .035, x + .035, -D - .1, -.05, 2.90, 3.0, 'fc_wood')
p.box(-1.5, 1.5, -D - .12, -.04, 3.0, 3.05, 'fc_wood')
for i in range(3): x = -1.5 + i; p.box(x + .01, x + .99, -D - .16, -D - .12, 2.62, 4.05, 'fc_ply'); p.box(x + .47, x + .53, -D - .12, -D - .07, 3.05, 4.0, 'fc_wood')
p.box(-.6, .6, -1.75, -1.65, 2.82, 2.88, 'fc_warm'); p.done('shed')
# ---- fire escape: one storey (3.1 m) of it
p = Part(); W, D = 2.25, 1.05
for i in range(8): y = -.06 - i * .135; p.box(-W, W, y - .035, y, 0, .025, 'fc_iron')
for x in (-W, -W / 3, W / 3, W): p.box(x - .025, x + .025, -D, 0, -.05, 0, 'fc_iron'); p.pole((x, -D + .05, -.03), (x, 0, -.62), .02, 'fc_iron', 4)
for z in (.35, .72, 1.0): p.pole((-W, -D, z), (W, -D, z), .014, 'fc_iron', 4); [p.pole((x, -D, z), (x, 0, z), .014, 'fc_iron', 4) for x in (-W, W)]
for i in range(19): x = -W + i * W / 9; p.pole((x, -D, 0), (x, -D, 1.0), .009, 'fc_iron', 4)
for y in (-.62, -.22):   # the slanted stair down to the next one
    p.box(0, 0, 0, 0, 0, 0, 'fc_iron') if 0 else None; p.pole((1.35, y, 0), (-.75, y, -3.08), .028, 'fc_iron', 4); p.pole((1.35, y, .85), (-.75, y, -2.23), .014, 'fc_iron', 4)
for i in range(1, 12): u = i / 12; x, z = 1.35 - 2.1 * u, -3.08 * u; p.box(x - .10, x + .10, -.62, -.22, z - .012, z + .012, 'fc_iron')
p.done('esc')
p = Part(); [p.pole((x, -.80, -2.2), (x, -.80, 1.0), .018, 'fc_iron', 4) for x in (-.2, .2)]; [p.pole((-.2, -.80, -2.1 + i * .3), (.2, -.80, -2.1 + i * .3), .012, 'fc_iron', 4) for i in range(10)]; p.done('drop')
# ---- small things people walk past
p = Part(); p.box(-.09, .09, -.05, 0, -.18, .18, 'fc_iron', .015); p.pole((0, 0, .05), (0, -.22, .16), .016, 'fc_iron', 5); p.lathe((0, -.22, -.20), [(.03, 0), (.09, .06), (.12, .30), (.08, .30), (.08, .06)], 'fc_warm', 8); p.lathe((0, -.22, .10), [(.14, 0), (.10, .08), (.02, .15), (0, .20)], 'fc_iron', 8); p.done('lamp')
p = Part(); p.box(-.16, .16, -.02, 0, .52, .98, 'fc_red', .01); p.pole((0, 0, .75), (0, -.10, .75), .07, 'fc_brass', 8)
for x in (-.1, .1): p.pole((x * .4, -.08, .75), (x, -.24, .69), .05, 'fc_brass', 8); p.pole((x, -.24, .69), (x * 1.1, -.29, .67), .062, 'fc_red', 8)
p.done('siam')
p = Part(); p.box(-.8, .8, -1.55, -.05, 0, .06, 'fc_galv', .01); p.box(-.72, -.02, -1.48, -.12, .06, .10, 'fc_dark', .015); p.box(.02, .72, -1.48, -.12, .06, .10, 'fc_dark', .015); [p.pole((x, -.8, .12), (x + .12, -.8, .12), .012, 'fc_galv', 4) for x in (-.24, .12)]; p.done('hatch')
p = Part(); p.box(-.62, .62, -.62, .62, .0, .03, 'fc_soil')   # tree pit and its guard
for x, y, a, b in ((-.7, -.7, 1.4, .06), (-.7, .64, 1.4, .06), (-.7, -.7, .06, 1.4), (.64, -.7, .06, 1.4)): p.box(x, x + a, y, y + b, 0, .07, 'fc_white', .01)
for s_ in (-1, 1):
    for z in (.18, .50): p.pole((s_ * .66, -.66, z), (s_ * .66, .66, z), .012, 'fc_iron', 4); p.pole((-.66, s_ * .66, z), (.66, s_ * .66, z), .012, 'fc_iron', 4)
    for i in range(7): t = -.66 + i * .22; p.pole((s_ * .66, t, 0), (s_ * .66, t, .56), .010, 'fc_iron', 4); p.pole((t, s_ * .66, 0), (t, s_ * .66, .56), .010, 'fc_iron', 4)
p.done('pit')
p = Part(); W, L = .95, 4.4   # stairs down to the trains, seen from the pavement
p.box(-W, W, -L / 2, L / 2, .0, .012, 'fc_black')
for i in range(7): p.box(-W, W, L / 2 - .30 * (i + 1), L / 2 - .30 * i - .12, .012, .018 + .0 * i, 'fc_white')
for x in (-1, 1):
    p.box(x * W - .09, x * W + .09, -L / 2, L / 2, 0, .30, 'fc_white', .02)
    for z in (.55, 1.12): p.pole((x * W, -L / 2, z), (x * W, L / 2, z), .022, 'fc_ply', 5)
    for i in range(23): y = -L / 2 + i * .2; p.pole((x * W, y, .3), (x * W, y, 1.12), .010, 'fc_ply', 4)
    p.pole((x * W, L / 2, 0), (x * W, L / 2, 2.35), .05, 'fc_ply', 8); p.lathe((x * W, L / 2, 2.35), [(.07, 0), (.09, .04), (.17, .12), (.20, .24), (.17, .36), (.09, .44), (0, .46)], 'fc_green', 10)
p.box(-W, W, -L / 2 - .09, -L / 2 + .09, 0, .30, 'fc_white', .02); [p.pole((-W + i * .19, -L / 2, .3), (-W + i * .19, -L / 2, 1.12), .010, 'fc_ply', 4) for i in range(11)]; p.pole((-W, -L / 2, 1.12), (W, -L / 2, 1.12), .022, 'fc_ply', 5); p.box(-W, W, L / 2 - .05, L / 2 + .05, 1.92, 2.30, 'fc_dark', .01); p.done('metro', 1)
p = Part(); p.pole((0, 0, 0), (0, 0, 2.95), .055, TI, 8); [p.box(-.075, .075, -.075, .075, z, z + .06, TI) for z in (.4, 1.9)]; p.done('pipe')

# a rooftop cooling unit: louvred ends, an access door, a duct and two fans under wire guards. Takes the place of the thinned one, which came out torn
p = Part(); L, W, H = 1.75, 1.0, 1.35; put('fc_unit', (.50, .51, .50), .5, .35)
p.box(-L, L, -W, W, .22, H, 'fc_unit', .03); [p.box(x - .06, x + .06, -W - .05, W + .05, 0, .22, 'fc_galv') for x in (-1.5, 0, 1.5)]
for s in (-1, 1):
    p.box(.15, L - .12, s * W - .012, s * W + .012, .36, H - .14, 'fc_acd'); [p.box(.17, L - .14, min(s * W, s * (W + .045)), max(s * W, s * (W + .045)), .40 + i * .092, .435 + i * .092, 'fc_unit') for i in range(9)]
    p.box(-L + .15, -.05, min(s * W, s * (W + .02)), max(s * W, s * (W + .02)), .36, H - .14, 'fc_unit', .008); p.box(-.24, -.18, min(s * W, s * (W + .06)), max(s * W, s * (W + .06)), .74, .90, 'fc_dark')
for x in (.38, 1.24):
    p.lathe((x, 0, H - .01), [(.40, 0), (.40, .16), (.36, .16), (.36, .02), (0, .02)], 'fc_galv', 18); p.lathe((x, 0, H + .02), [(.09, 0), (.09, .09), (0, .09)], 'fc_dark', 10)
    for k in range(5): t = k * 2 * math.pi / 5; p.pole((x + .07 * math.cos(t), .07 * math.sin(t), H + .06), (x + .33 * math.cos(t + .3), .33 * math.sin(t + .3), H + .08), .035, 'fc_dark', 4)
    for r in (.12, .21, .30, .38):
        for k in range(16): a, b = k * math.pi / 8, (k + 1) * math.pi / 8; p.pole((x + r * math.cos(a), r * math.sin(a), H + .17), (x + r * math.cos(b), r * math.sin(b), H + .17), .006, 'fc_galv', 3)
p.box(-L - .5, -L, -.42, .42, .36, 1.12, 'fc_galv', .02); p.box(-L - .5, -L - .06, -.36, .36, 0, .36, 'fc_galv', .01); p.box(-1.2, -.7, -.3, .3, H, H + .12, 'fc_unit', .02); p.done('unit')
