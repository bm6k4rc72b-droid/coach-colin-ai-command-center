# The wide ones: road cars turned into sliding, winged track cars. Runs inside lineup.py:
#   blender -b --factory-startup --python tools/kit.py -- wide assets/wide.bin        (SHOW=<dir> saves pictures, ONLY="formula0 works0" picks a few)
# Bodies, badges, numbers and paint jobs are drawn for this game. No real car, maker, team or sponsor is copied.
put('g_bronze', (.34, .19, .075), .30, .9); put('g_burnt', (.16, .13, .26), .22, .95); put('g_yellow', (.85, .55, .02), .35)
_wheel = wheel
def wheel(kind, r, w):   # a deep dish: the spokes sit far in, the lip comes all the way out
    if kind not in ('dish', 'fork'): return _wheel(kind, r, w)
    B = Build(); h = w / 2; rr = r * .76; t = 'g_tyre'; face, lip = ('g_bronze', 'g_chrome') if kind == 'dish' else ('g_gloss', 'g_steel')
    B.lathe([(-h * .9, rr), (-h, r * .90), (-h * .82, r * .985), (-h * .3, r), (h * .3, r), (h * .82, r * .985), (h, r * .93), (h, r * .84), (h * .93, rr)], t, 32)
    B.lathe([(h * .93, rr), (h * 1.0, rr * .985), (h * .95, rr * .955), (h * .34, rr * .90), (-h * .5, rr * .88)], [lip, lip, lip, 'g_steel'], 32); B.lathe([(-h * .5, rr * .9), (-h * .5, .001)], 'g_well', 20); B.lathe([(-h * .12, .02), (-h * .12, rr * .74), (-h * .22, rr * .74)], 'g_steel', 24)
    n = 7 if kind == 'dish' else 10
    for i in range(n):
        for tw in ((-.13, .13) if kind == 'dish' else (0,)):
            P = []
            for q, ww, y in ((.14, .022, .30), (.52, .016, .24), (.90, .014, .40)):
                a = 2 * pi * i / n + tw * (q - .1) / .8 * 1.4; c, d = cos(a), sin(a); R = rr * q; k0 = 1.5 if kind == 'fork' else 1; P.append([Vector((c * R - d * ww * k0 * k, h * yy, d * R + c * ww * k0 * k)) for k, yy in ((-1, y - .34), (-.75, y), (.75, y), (1, y - .34))])
            B.grid(P, face, 0, 0)
    B.lathe([(h * .05, rr * .24), (h * .34, rr * .22), (h * .40, rr * .13), (h * .40, rr * .11)], face, 18); B.lathe([(h * .38, rr * .11), (h * .62, rr * .085), (h * .62, .001)], 'g_red' if kind == 'dish' else 'g_yellow', 6)   # one big nut
    bmesh.ops.recalc_face_normals(B.bm, faces=[f for f in B.bm.faces if f.material_index == B.m(t)]); return B.mesh('wheel_' + kind, out=0)
def arches(D, B, q, mat='g_carbon', out=.032, wide=.095):   # bolted-on arches, every bolt showing
    for x in (q['F'], q['R']):
        for s in (1, -1):
            g = math.asin(max(-1, min(1, (B.lo(x) - q['r'] + .03) / q['ar']))); A = [g + (pi - 2 * g) * i / 26 for i in range(27)]; pt = lambda a, d, o: B.on('side', x + cos(a) * (q['ar'] + d), min(q['r'] + .01 + sin(a) * (q['ar'] + d), B.hi(x) - .015), o, s)
            D.grid([[pt(a, d, o) for d, o in ((-.004, -.05), (-.004, out + .012), (wide * .35, out + .008), (wide * .8, out * .55), (wide, .002))] for a in A], mat, 0, s < 0)
            for a in A[2:-1:3]: p = pt(a, wide * .74, out * .62 + .006); D.box(p, (.020, .012, .020), 'g_steel', bev=0)
def nose_kit(D, B, z=.16, out=.17, rods=1):   # splitter, fences, dive planes, tow hook
    splitter(D, B, z, out, .75, wide=1.03); x = B.X(.80, z + .04, 1)
    D.twin((x - .02, B.half(1.9, .4) * .99 + .015, z + .055), (.46, .012, .15), 'g_carbon', (0, 0, -9), bev=.004)
    for zz, dx, l in ((.36, .0, .34), (.50, -.05, .27)): xx = B.X(.84, zz, 1) - .12 + dx; D.twin((xx, B.Y(xx, zz) + .045, zz), (l, .15, .012), 'g_carbon', (6, -15, -7), bev=.003)
    if rods: D.twotube([(B.X(.36, .52, 1) - .02, .36, .50), (B.X(.36, z, 1) + out - .05, .36, z)], .008, 'g_steel', n=6)
    D.box((B.X(.60, .30, 1) + .03, -.60, .30), (.10, .016, .05), 'g_red', bev=.006)
def tail_kit(D, B, q, z=1.38, w=1.86, chord=.38, x=None, base=.98, pipes='mid', two=1, tilt=10):   # floor, fins, pipes and a wing hung from above
    X = B.X(0, .40, 0); x = X + .10 if x is None else x
    slab(D, [(X + .55, -.86), (X + .01, -.88), (X + .01, .88), (X + .55, .86)], .19, .205, 'g_carbon', lambda a, b: max(0, X + .40 - a) * .26)
    for y in (-.72, -.48, -.24, .24, .48, .72): D.box((X + .20, y, .265), (.40, .012, .15), 'g_carbon', (0, 6, 0), bev=.003)
    if pipes == 'mid': P = [(.085, .52)]
    elif pipes == 'wide': P = [(.56, .33)]
    else: P = [(.30, .33), (.44, .33)]
    for y, zz in P: a = B.X(y, max(zz, .36), 0); D.twotube([(a + .20, y, zz), (a - .02, y, zz), (a - .09, y, zz + .006)], [.054, .054, .058], 'g_burnt', n=14); D.twotube([(a - .094, y, zz + .006), (a - .02, y, zz + .004)], .048, 'g_well', n=12)
    wing(D, x, z, w, chord, base=z, ends=0, tilt=tilt, py=.40); [D.box((x - .06, k * w / 2, z + .005), (chord * 1.45, .014, .27), 'g_carbon', bev=.05) for k in (1, -1)]
    if two: wing(D, x - chord * .56, z + .085, w - .03, chord * .36, 'g_paint', base=z + .085, ends=0, tilt=30, py=.40)
    for s in (1, -1): D.tube([(x + chord * .95, s * .40, base - .03), (x + chord * .98, s * .40, z + .04), (x + chord * .62, s * .40, z + .125), (x + chord * .18, s * .40, z + .10), (x + chord * .05, s * .40, z + .03)], [.020, .017, .017, .016, .014], 'g_steel', n=8)
def vents(D, B, x0, x1, w0, w1, n=5):   # hot air out of the bonnet
    D.patch(B, 'top', [(x0, -w0), (x1, -w1), (x1, w1), (x0, w0)], 'g_well', rnd=.05, off=.005)
    for i in range(n): t = (i + .5) / n; x = x0 + (x1 - x0) * t; w = (w0 + (w1 - w0) * t) * .93; D.line(B, 'top', [(x, -w), (x, w)], w=.036, mat='g_carbon', off=.022)
def pins(D, B, x, y): [D.patch(B, 'top', [(x + cos(a) * .022, s * y + sin(a) * .022) for a in (2 * pi * i / 10 for i in range(10))], 'g_steel', off=.014) for s in (1, -1)]
def number(D, B, n, x, z, size=.36, ink='g_gap', plate='g_white'):
    for s in (1, -1):
        if plate: D.patch(B, 'side', [(x - size * .72, z - size * .55), (x + size * .72, z - size * .55), (x + size * .72, z + size * .55), (x - size * .72, z + size * .55)], plate, side=s, off=.009, lip=0, rnd=.05)
        D.text(B, 'side', n, x, z - .005, size, ink, s, off=.016, slant=.12)
def slash(D, B, x, w, z0, z1, rake, mat):
    for s in (1, -1): D.patch(B, 'side', [(x, z0), (x + rake, z1), (x + rake - w, z1), (x - w, z0)], mat, side=s, off=.009, lip=0)
def stripe(D, sh, a, b, y0, y1, mat):   # along the top
    for s in (1, -1): D.patch(sh, 'top', [(a, s * y0), (b, s * y0), (b, s * y1), (a, s * y1)][::-s], mat, off=.008, lip=0)
def ten(num, look_):   # the headline: a long-nosed coupe with ten cylinders and very little left of the road car
    q = dict(L=4.52, W=2.08, F=1.36, R=-1.24, T=.885, r=.345, ar=.392, wheel='dish' if look_ == 0 else 'fork', rw=.31, plate='TEN 11K', cal='g_yellow', lip=0, plan=[(-2.25, .86), (-1.25, .93), (0, .855), (1.3, .92), (2.2, .82)], tuck=[(0, .90), (.12, .95), (.45, 1.0), (.75, .985), (.92, .95), (1, .90)], crease=(.60, .016), flare=(.105, .125), spread=.23, haunch=(.075, .115), power=.03,
        hi=[(-2.2, .97), (-1.25, .96), (-.35, .83), (.6, .82), (1.4, .80), (1.95, .71), (2.25, .62)], lo=[(-2.25, .30), (-1.75, .19), (1.75, .16), (2.25, .20)], mid=[(-2.2, 1.04), (-1.3, 1.03), (.65, .92), (1.4, .86), (1.95, .75), (2.25, .64)], nose=[(.16, 2.16), (.34, 2.25), (.52, 2.24), (.70, 2.14)], tail=[(.2, -2.08), (.45, -2.20), (.78, -2.20), (1.0, -2.26)], nf=3.9, nr=5, C=(.74, .02, -.50, -1.66, .90, 1.265, .74, .54), cpil=.42, apil=.13, header=.07, pinch=.20, tailbow=.5, roof=[(-.6, 1.255), (-.22, 1.31), (.05, 1.25)])
    D, B, C = base(q); glasshouse(D, C, q); mirrors(D, C, q, 'g_carbon'); arches(D, B, q, 'g_carbon' if look_ == 0 else 'g_paint'); nose_kit(D, B); tail_kit(D, B, q, 1.42, 1.94, .40); skirts(D, B, q, .165, out=.07)
    D.patch(B, 'front', [(-.50, .23), (.50, .23), (.62, .47), (.24, .52), (-.24, .52), (-.62, .47)], 'g_well', rnd=.06); bars(D, B, 'front', -.52, .52, .25, .50, 5, 'g_steel', .006, .010); D.pair(B, 'front', [(.68, .25), (.88, .27), (.90, .46), (.70, .46)], 'g_well', rnd=.04); D.pair(B, 'front', [(.77, .26), (.79, .26), (.80, .46), (.78, .46)], 'g_carbon', off=.016)
    lamps(D, B, 'front', [(.46, .56), (.78, .595), (.90, .665), (.84, .69), (.58, .645)], 'g_gloss', rnd=.02); D.pair(B, 'front', [(.55, .59), (.85, .655), (.84, .672), (.56, .615)], 'g_head', off=.020); D.pair(B, 'front', disc(.70, .618, .024, 12), 'g_bar', off=.026); sidelamps(D, B, 'front', [(.80, .50), (.90, .50), (.90, .525), (.80, .525)])
    D.patch(B, 'rear', [(-.88, .73), (.88, .73), (.86, .875), (-.86, .875)], 'g_gloss', rnd=.05); D.pair(B, 'rear', [(.36, .80), (.84, .765), (.84, .785), (.50, .845), (.36, .845)], 'g_tail', off=.016, rnd=.01); sidelamps(D, B, 'rear', [(.52, .748), (.80, .742), (.80, .758), (.52, .766)]); D.patch(B, 'rear', [(-.80, .30), (.80, .30), (.88, .60), (-.88, .60)], 'g_carbon', rnd=.06); D.pair(B, 'rear', [(.50, .36), (.78, .36), (.80, .54), (.50, .54)], 'g_well', off=.012, rnd=.03); plates(D, B, q, .66)
    vents(D, B, 1.02, 1.56, .36, .27); D.pair(B, 'top', [(1.05, .56), (1.40, .60), (1.40, .72), (1.05, .74)], 'g_well', rnd=.03); [D.line(B, 'top', [(x, s * .58), (x, s * .72)], w=.026, mat='g_carbon', off=.018) for x in (1.12, 1.22, 1.32) for s in (1, -1)]; pins(D, B, 1.86, .48)
    D.both(B, [(-.46, .42), (-.72, .46), (-.70, .74), (-.52, .70)], 'g_well', rnd=.03, off=.016, step=.05); doors(D, B, [.62], .24, .82, .02); doors(D, B, [-.44], .28, .84, -.05); D.lines(B, [(.62, .24), (-.44, .28)]); handles(D, B, [-.30], .74, 'g_gap')
    for s in (1, -1): D.patch(B, 'side', [(.86, .34), (.66, .30), (.66, .66), (.80, .66)], 'g_well', side=s, rnd=.03); [D.line(B, 'side', [(.83, z), (.68, z + .02)], w=.018, mat='g_carbon', off=.014, side=s) for z in (.40, .47, .54, .61)]
    D.tube([(-.30, .0, 1.30), (-.36, .0, 1.42)], [.010, .003], 'g_black', n=6)
    if look_ == 0: number(D, B, num, .10, .54, .34); slash(D, B, -.26, .10, .27, .82, .16, 'g_red'); slash(D, B, -.39, .04, .27, .82, .16, 'g_white'); stripe(D, C, .0, -.50, .10, .34, 'g_gloss'); stripe(D, B, 2.05, 1.64, .06, .20, 'g_white')
    else: number(D, B, num, .10, .54, .40, 'g_white', None); D.lines(B, [(.56, .30), (-.42, .34)], w=.05, mat='g_yellow', off=.008); stripe(D, B, 2.08, 1.62, .0, .10, 'g_yellow'); stripe(D, C, .02, -.52, .0, .10, 'g_yellow')
    D.text(C, 'front', 'HASK TEN', 0, 1.195, .070, 'g_white', off=.012); return D, q
CARS.clear()
@car
def formula0(): return ten('20', 0)
@car
def formula1(): return ten('58', 1)
@car
def works0():   # a four-door that went to the track and never came home
    q = dict(L=4.62, W=2.00, F=1.40, R=-1.34, T=.845, r=.34, ar=.385, wheel='fork', rw=.29, plate='WORKS 4', cal='g_yellow', lip=0, plan=[(-2.3, .89), (-1.3, .93), (0, .87), (1.35, .92), (2.2, .86)], tuck=TUCK, crease=(.70, .014), flare=(.085, .095), spread=.20, haunch=(.03, .045), nf=6.5, nr=7, p=8,
        hi=[(-2.25, .97), (-1.3, .97), (0, .91), (1.35, .86), (2.2, .76)], lo=[(-2.3, .30), (-1.8, .19), (1.8, .17), (2.3, .21)], mid=[(-2.25, 1.03), (-1.3, 1.05), (.8, .96), (1.4, .91), (2.2, .78)], nose=[(.18, 2.20), (.40, 2.30), (.75, 2.24)], tail=[(.2, -2.18), (.5, -2.30), (1.0, -2.26)], C=(.98, .34, -.78, -1.56, .94, 1.375, .75, .60), cpil=.24, apil=.12, header=.07, pinch=.08, tailbow=.4)
    D, B, C = base(q); glasshouse(D, C, q, pil=[(-.24, .06, 'g_gloss')]); mirrors(D, C, q, 'g_carbon'); arches(D, B, q, 'g_paint'); nose_kit(D, B, .165, .13); tail_kit(D, B, q, 1.40, 1.78, .33, pipes='quad', base=1.0); skirts(D, B, q, .175, out=.05)
    D.patch(B, 'front', [(-.62, .24), (.62, .24), (.70, .50), (-.70, .50)], 'g_well', rnd=.06); bars(D, B, 'front', -.62, .62, .26, .48, 5, 'g_carbon', .010); D.patch(B, 'front', [(-.36, .585), (.36, .585), (.34, .70), (-.34, .70)], 'g_well', rnd=.03); bars(D, B, 'front', -.33, .33, .595, .69, 9, 'g_gloss', .012, .012, 1); lamps(D, B, 'front', [(.46, .60), (.90, .615), (.88, .71), (.48, .70)], 'g_gloss', rnd=.025); D.pair(B, 'front', disc(.59, .652, .036, 14), 'g_head', off=.020); D.pair(B, 'front', disc(.74, .66, .036, 14), 'g_head', off=.020); D.pair(B, 'front', [(.50, .612), (.86, .625), (.86, .636), (.50, .623)], 'g_bar', off=.020); sidelamps(D, B, 'front', [(.76, .52), (.90, .52), (.90, .55), (.76, .55)])
    D.pair(B, 'rear', [(.44, .74), (.88, .74), (.86, .88), (.44, .88)], 'g_gloss', rnd=.03); D.pair(B, 'rear', disc(.56, .81, .050, 16), 'g_tail', off=.016); D.pair(B, 'rear', disc(.73, .81, .050, 16), 'g_tail', off=.016); sidelamps(D, B, 'rear', [(.80, .75), (.86, .75), (.86, .87), (.80, .87)]); D.patch(B, 'rear', [(-.82, .28), (.82, .28), (.88, .46), (-.88, .46)], 'g_carbon', rnd=.04); plates(D, B, q, .62)
    vents(D, B, 1.16, 1.62, .30, .24, 4); pins(D, B, 1.96, .52); doors(D, B, [.84, -.22], .26, .90); doors(D, B, [-.98], .60, .94, .02); D.lines(B, [(.84, .26), (-.86, .28)]); handles(D, B, [-.08, -.86], .80, 'g_gap')
    number(D, B, '27', .30, .54, .32); slash(D, B, -.50, .12, .30, .86, .20, 'g_white'); slash(D, B, -.66, .05, .30, .86, .20, 'g_orange'); stripe(D, C, .30, -.76, .16, .30, 'g_white'); D.text(C, 'front', 'WORKS', 0, 1.30, .070, 'g_white', off=.012); return D, q
@car
def pocket0():   # a small hatch wearing arches two sizes too big
    q = dict(L=3.86, W=1.92, F=1.20, R=-1.18, T=.815, r=.325, ar=.370, wheel='dish', rw=.28, plate='POCKET', lip=0, plan=[(-1.9, .89), (-1.15, .92), (0, .85), (1.2, .91), (1.85, .84)], tuck=TUCK, crease=(.64, .014), flare=(.105, .115), spread=.18, haunch=(.03, .04), nf=5.5, nr=7, p=8,
        hi=[(-1.9, .95), (-1, .95), (.3, .90), (1.2, .85), (1.85, .74)], lo=[(-1.9, .30), (-1.5, .21), (1.5, .18), (1.9, .22)], mid=[(-1.9, .97), (.5, .97), (1.2, .92), (1.85, .77)], nose=[(.2, 1.82), (.42, 1.92), (.75, 1.83)], tail=[(.2, -1.80), (.5, -1.92), (.95, -1.87)], C=(.96, .32, -1.20, -1.80, .92, 1.42, .74, .60), cpil=.28, apil=.13, header=.08, pinch=.08, tailbow=.6)
    D, B, C = base(q); glasshouse(D, C, q, pil=[(-.38, .08, 'g_paint')], rearlow=.05); mirrors(D, C, q, 'g_carbon'); arches(D, B, q, 'g_carbon', .036, .10); nose_kit(D, B, .175, .12, 0); tail_kit(D, B, q, 1.55, 1.62, .27, x=-1.74, base=1.38, pipes='mid', two=0, tilt=6); skirts(D, B, q, .185, out=.055)
    D.patch(B, 'front', [(-.60, .25), (.60, .25), (.66, .50), (-.66, .50)], 'g_well', rnd=.08); bars(D, B, 'front', -.58, .58, .27, .49, 4, 'g_carbon', .012); D.pair(B, 'front', disc(.62, .635, .098, 20), 'g_gloss', off=.012); D.pair(B, 'front', disc(.62, .635, .070, 20), 'g_head', off=.022); D.patch(B, 'front', [(-.46, .60), (.46, .60), (.46, .68), (-.46, .68)], 'g_gloss', rnd=.02); sidelamps(D, B, 'front', [(.76, .52), (.86, .52), (.86, .55), (.76, .55)])
    D.pair(B, 'rear', [(.56, .66), (.82, .66), (.82, .88), (.62, .88)], 'g_gloss', rnd=.03); D.pair(B, 'rear', [(.60, .74), (.79, .74), (.79, .86), (.64, .86)], 'g_tail', off=.016, rnd=.02); sidelamps(D, B, 'rear', [(.59, .675), (.79, .675), (.79, .72), (.59, .72)]); D.patch(B, 'rear', [(-.78, .28), (.78, .28), (.82, .46), (-.82, .46)], 'g_carbon', rnd=.04); plates(D, B, q, .64)
    vents(D, B, 1.10, 1.42, .26, .22, 3); pins(D, B, 1.62, .46); doors(D, B, [.70, -.58], .26, .89); D.lines(B, [(.70, .26), (-.58, .28)]); handles(D, B, [-.40], .80, 'g_gap')
    number(D, B, '3', .24, .54, .36); slash(D, B, -.20, .10, .30, .86, .18, 'g_yellow'); stripe(D, C, .28, -1.16, .12, .26, 'g_yellow'); return D, q
@car
def estate0():   # room for the dog, and a wing
    q = dict(L=4.66, W=1.98, F=1.42, R=-1.36, T=.840, r=.34, ar=.385, wheel='dish', rw=.28, plate='HAULS', cal='g_yellow', lip=0, plan=[(-2.3, .91), (-1.3, .93), (0, .88), (1.35, .92), (2.2, .86)], tuck=TUCK, crease=(.72, .012), flare=(.080, .090), spread=.20, haunch=(.025, .02), nf=7, nr=9, p=9,
        hi=[(-2.3, .96), (-1.3, .95), (0, .92), (1.35, .87), (2.2, .78)], lo=[(-2.3, .30), (-1.8, .20), (1.8, .18), (2.3, .22)], mid=[(-2.3, .97), (.8, .97), (1.4, .92), (2.2, .80)], nose=[(.18, 2.22), (.40, 2.32), (.76, 2.26)], tail=[(.2, -2.20), (.5, -2.32), (.96, -2.28)], C=(1.00, .38, -1.76, -2.20, .94, 1.42, .76, .63), cpil=.16, apil=.12, header=.075, pinch=.04, tailbow=.6)
    D, B, C = base(q); glasshouse(D, C, q, pil=[(-.18, .05, 'g_gloss'), (-1.06, .07, 'g_gloss')], rearlow=.04); mirrors(D, C, q, 'g_carbon'); arches(D, B, q, 'g_carbon'); nose_kit(D, B, .175, .12, 0); tail_kit(D, B, q, 1.56, 1.66, .26, x=-2.14, base=1.40, pipes='wide', two=0, tilt=6); skirts(D, B, q, .185, out=.05)
    D.patch(B, 'front', [(-.66, .25), (.66, .25), (.72, .48), (-.72, .48)], 'g_well', rnd=.05); bars(D, B, 'front', -.64, .64, .27, .47, 4, 'g_carbon', .012); D.patch(B, 'front', [(-.86, .585), (.86, .585), (.85, .73), (-.85, .73)], 'g_gloss', rnd=.03); bars(D, B, 'front', -.36, .36, .60, .72, 3, 'g_steel', .008); D.pair(B, 'front', [(.46, .605), (.80, .605), (.80, .715), (.46, .715)], 'g_head', off=.016, rnd=.02); sidelamps(D, B, 'front', [(.76, .51), (.90, .51), (.90, .54), (.76, .54)])
    D.pair(B, 'rear', [(.60, .56), (.80, .56), (.80, .90), (.62, .90)], 'g_gloss', rnd=.02, step=.05); D.pair(B, 'rear', [(.63, .68), (.78, .68), (.78, .88), (.64, .88)], 'g_tail', off=.022, rnd=.015, step=.05); sidelamps(D, B, 'rear', [(.63, .585), (.78, .585), (.78, .66), (.63, .66)]); D.patch(B, 'rear', [(-.80, .28), (.80, .28), (.86, .44), (-.86, .44)], 'g_carbon', rnd=.04); plates(D, B, q, .66)
    vents(D, B, 1.18, 1.62, .28, .22, 4); pins(D, B, 1.96, .52); doors(D, B, [.86, -.16, -.94], .26, .90); D.lines(B, [(.86, .26), (-.88, .28)]); handles(D, B, [0, -.80], .80, 'g_gap'); number(D, B, '45', .34, .54, .32, 'g_white', 'g_gloss'); slash(D, B, -.46, .16, .30, .87, .16, 'g_red')
    for s in (1, -1): D.tube([(.22, s * .54, 1.475), (-1.72, s * .54, 1.475)], .016, 'g_black', n=8)
    return D, q
@car
def apex0():   # a round-backed coupe, all hips
    q = dict(L=4.40, W=2.04, F=1.30, R=-1.26, T=.860, r=.342, ar=.388, wheel='dish', rw=.31, plate='APEX', cal='g_red', lip=0, plan=[(-2.2, .85), (-1.25, .94), (0, .86), (1.3, .92), (2.1, .80)], tuck=[(0, .88), (.15, .94), (.5, 1.0), (.80, .97), (.94, .93), (1, .88)], crease=(.55, .012), flare=(.085, .125), spread=.22, haunch=(.13, .12), nf=3.3, nr=3.6, p=6,
        hi=[(-2.15, .86), (-1.25, .93), (-.3, .83), (.7, .80), (1.3, .78), (1.8, .69), (2.2, .58)], lo=[(-2.2, .30), (-1.7, .19), (1.7, .16), (2.2, .20)], mid=[(-2.15, .92), (-1.25, .98), (.7, .88), (1.3, .78), (1.8, .69), (2.2, .58)], nose=[(.16, 2.10), (.34, 2.19), (.55, 2.14), (.70, 2.02)], tail=[(.2, -2.05), (.45, -2.18), (.8, -2.14), (.95, -2.05)], C=(.80, .14, -.40, -1.86, .86, 1.27, .74, .55), cpil=.62, apil=.13, header=.07, pinch=.22, tailbow=1.1, bow=.07, eave=[(-1.86, .93), (-.9, 1.13), (-.40, 1.21), (-.1, 1.255), (.14, 1.22)], roof=[(-1.8, .95), (-.9, 1.18), (-.4, 1.27), (-.1, 1.30), (.15, 1.25)])
    D, B, C = base(q); glasshouse(D, C, q, rear=0); mirrors(D, C, q, 'g_carbon', x=.50, z=.96); D.patch(C, 'top', [(-.60, -.36), (-1.18, -.32), (-1.18, .32), (-.60, .36)], 'g_glass', off=.009, rnd=.05); arches(D, B, q, 'g_paint'); nose_kit(D, B, .155, .15); tail_kit(D, B, q, 1.36, 1.86, .37, pipes='mid', base=.92); skirts(D, B, q, .165, out=.06)
    D.patch(B, 'front', [(-.44, .22), (.44, .22), (.40, .38), (-.40, .38)], 'g_well', rnd=.04); D.pair(B, 'front', [(.52, .23), (.86, .26), (.86, .42), (.54, .39)], 'g_well', rnd=.04); bars(D, B, 'front', -.42, .42, .24, .37, 3, 'g_carbon', .010); lamps(D, B, 'front', disc(.72, .565, .074, 20), 'g_gloss'); [D.pair(B, 'front', disc(.72 + a, .565 + b, .021, 10), 'g_head', off=.022) for a in (-.027, .027) for b in (-.027, .027)]; sidelamps(D, B, 'front', [(.70, .44), (.84, .455), (.84, .475), (.70, .46)])
    D.patch(B, 'rear', [(-.86, .68), (.86, .68), (.84, .75), (-.84, .75)], 'g_gloss', rnd=.03); D.patch(B, 'rear', [(-.80, .70), (.80, .70), (.79, .73), (-.79, .73)], 'g_tail', off=.016, rnd=.012); sidelamps(D, B, 'rear', [(.60, .655), (.82, .655), (.82, .67), (.60, .67)]); D.patch(B, 'rear', [(-.82, .28), (.82, .28), (.88, .50), (-.88, .50)], 'g_carbon', rnd=.05); plates(D, B, q, .60)
    for i in range(5): x = -1.30 - i * .085; D.patch(C, 'top', [(x, -.30 + i * .012), (x - .05, -.30 + i * .012), (x - .05, .30 - i * .012), (x, .30 - i * .012)], 'g_gloss', rnd=.01, off=.012, lip=.016)
    D.pair(B, 'top', [(1.30, .24), (1.66, .20), (1.66, .40), (1.30, .44)], 'g_well', rnd=.04); D.both(B, [(-.50, .44), (-.78, .50), (-.76, .74), (-.56, .70)], 'g_well', rnd=.03, off=.016, step=.05); doors(D, B, [.66], .24, .80, .02); doors(D, B, [-.46], .28, .83, -.05); D.lines(B, [(.66, .24), (-.46, .28)]); handles(D, B, [-.32], .73, 'g_gap')
    number(D, B, '96', .12, .52, .36, 'g_gap'); slash(D, B, -.24, .06, .27, .80, .14, 'g_gloss'); stripe(D, B, 2.0, .92, .10, .22, 'g_white'); stripe(D, C, .10, -.38, .10, .22, 'g_white'); return D, q
SHOW_WIDE = dict(formula0=(.42, .43, .45), formula1=(.03, .05, .20), works0=(.02, .16, .42), pocket0=(.55, .03, .02), estate0=(.10, .22, .15), apex0=(.62, .22, .01))
