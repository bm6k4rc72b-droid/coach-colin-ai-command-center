# The machines of Brimstone, Ombra Protocol's night chase. Drawn from nothing: no maker, film or comic is meant. Nose at +z, sizes in metres.
OXB, IRN, BON2, AMB = 0x5a1712, 0x33383b, 0xb9ae98, 0xffa03a; PLT = dict(metal=.62, rough=.34, paint=.22, edge=.42, flat=24); RAW = dict(metal=.85, rough=.38, paint=.12, edge=.4, flat=24); RUB = dict(metal=0, rough=.88, paint=.1, edge=.1, ao=0)
def wheel_(n, r, w, hub, spokes=7, blocks=22):   # axle along x
    m = Mdl(n); m.lathe([(r * .60, -w / 2), (r * .93, -w / 2), (r, -w * .36), (r, w * .36), (r * .93, w / 2), (r * .60, w / 2)], (0, 0, 0), 0x101112, 40, rot=(0, 0, pi / 2), **RUB)
    for i in range(blocks):
        a = i / blocks * 2 * pi; [m.box((w * .27, .035, r * .15), (x, math.cos(a + o) * (r + .008), math.sin(a + o) * (r + .008)), 0x161718, rot=(a + o, s * .35, 0), bevel=.006, **RUB) for x, o, s in ((-w * .33, 0, 1), (0, .14, 0), (w * .33, 0, -1))]
    m.lathe([(.001, -.02), (r * .62, -.02), (r * .62, .03), (.001, .03)], (0, 0, 0), 0x141617, 30, rot=(0, 0, pi / 2), **RAW)
    for g in (1, -1):
        m.tube([(g * w * .50, math.sin(a) * r * .62, math.cos(a) * r * .60, .035) for a in np.linspace(0, 2 * pi, 36)], IRN, 8, cap=False, **RAW); m.lathe([(.001, .10), (.10, .09), (.15, .02), (.15, -.06)], (g * w * .49, 0, 0), hub, 18, rot=(0, 0, -g * pi / 2), **PLT)
        for i in range(spokes): a = i / spokes * 2 * pi; m.box((.05, r * .52, .085), (g * w * .51, math.cos(a) * r * .34, math.sin(a) * r * .34), IRN, rot=(a, 0, 0), taper=(1, .55), bevel=.012, **RAW)
def slab_(m, Q, t, col, **k):   # a plate between four corners, with thickness
    Q = [np.array(q, float) for q in Q]; n = np.cross(Q[1] - Q[0], Q[3] - Q[0]); n = n / np.linalg.norm(n) * t; loft(m, [[tuple(q) for q in Q], [tuple(q + n) for q in Q]], col, **k)
def o_chase():
    # ---- Brimstone: six wheels, the cab right over the front pair, a long bare engine deck, and eight straight pipes that stand off the tail like an organ. 5.9 m
    m = Mdl('u_brim'); SEC = lambda z, w, y0, y1, c, s=.62: [(-w * s, y1, z), (-w, y1 - c, z), (-w, y0 + c * .5, z), (-w * .8, y0, z), (w * .8, y0, z), (w, y0 + c * .5, z), (w, y1 - c, z), (w * s, y1, z)]
    loft(m, [SEC(z, w, a, b, c, s) for z, w, a, b, c, s in ((2.95, .62, .46, .62, .05, .8), (2.70, .84, .40, .80, .10, .75), (2.0, .92, .36, 1.02, .16, .7), (1.2, .92, .34, 1.16, .20, .66), (.1, .90, .34, 1.12, .2, .66), (-.7, .84, .36, .92, .14, .8), (-2.2, .78, .42, .86, .12, .8), (-2.75, .60, .52, .80, .08, .8))], IRN, **PLT)
    # the cab: a low helm, glass wrapped in one narrow band, a comb of steel along the roof
    loft(m, [SEC(z, w, .98, h, c, s) for z, w, h, c, s in ((1.95, .60, 1.04, .03, .8), (1.35, .74, 1.42, .22, .60), (.70, .78, 1.60, .30, .52), (.05, .74, 1.56, .28, .52), (-.75, .56, 1.12, .10, .7))], OXB, **PLT)
    loft(m, [SEC(z, w, y0, h, c, s) for z, w, y0, h, c, s in ((1.84, .615, 1.10, 1.17, .02, .82), (1.40, .765, 1.20, 1.43, .13, .72), (.70, .805, 1.26, 1.50, .14, .80), (.18, .775, 1.28, 1.47, .12, .80))], 0x0b0f12, metal=.9, rough=.05, paint=0, edge=0, ao=0)
    for i in range(7): z = 1.15 - i * .27; m.box((.05, .13 + .03 * math.sin(i * .5), .17), (0, 1.60 + .04 * math.sin(i * .52), z), BON2, taper=(.6, .5), bevel=.01, **RAW)
    # the brow: a ram of three bars, each lamp a slot of amber behind it
    for y, w, z in ((.50, 1.18, 3.02), (.68, 1.10, 2.96), (.86, .96, 2.78)): m.tube([(-w, y, z - .50, .055), (-w * .72, y, z - .06, .062), (0, y, z + .07, .066), (w * .72, y, z - .06, .062), (w, y, z - .50, .055)], BON2 if y < .6 else IRN, 10, **RAW)
    for g in (1, -1):
        m.box((.50, .030, .05), (g * .46, .775, 2.885), AMB, rot=(0, g * .22, 0), bevel=.005, glow=5, ao=0); m.box((.07, .46, .10), (g * .60, .68, 2.90), IRN, bevel=.02, **RAW)
        slab_(m, [(g * .30, 1.03, 2.05), (g * .92, .92, 2.05), (g * .80, .84, 2.78), (g * .24, .88, 2.84)][::g], .045, OXB, **PLT)
        # fender blades over each of the three wheels, all pointing back
        for z0, z1, y0, y1, x0, x1 in ((2.62, 1.12, .92, 1.20, .92, 1.42), (-.32, -1.52, .98, 1.22, .90, 1.46), (-1.62, -2.92, 1.00, 1.30, .88, 1.46)):
            slab_(m, [(g * x0, y0 + .05, z0), (g * x1, y0 - .10, z0 - .10), (g * (x1 + .02), y1 - .05, z1 + .30), (g * x0, y1 + .02, z1)][::g], .05, OXB, **PLT); slab_(m, [(g * x1, y0 - .10, z0 - .10), (g * (x1 + .02), y0 - .34, z0 - .02), (g * (x1 + .05), y1 - .34, z1 + .42), (g * (x1 + .02), y1 - .05, z1 + .30)][::g], .035, IRN, **PLT)
        m.box((.05, .035, .9), (g * 1.445, 1.14, -2.2), 0xff2412, rot=(-.06, 0, 0), bevel=.005, glow=2.4, ao=0)
        # flanks: a sill, a ladder of cooling slots, struts you can see
        m.box((.16, .30, 1.35), (g * .98, .50, .42), IRN, taper=(.7, .9), bevel=.03, **PLT); [m.box((.05, .24, .05), (g * 1.02, .80, .90 - i * .16), 0x0c0d0e if i % 2 else BON2, rot=(.5, 0, 0), bevel=.008, **RAW) for i in range(7)]
        for z in (1.86, -.92, -2.26): m.tube([(g * .55, .62, z + .30, .045), (g * 1.12, .50, z, .04)], IRN, 8, **RAW); m.tube([(g * .62, .92, z - .22, .06), (g * 1.05, .58, z - .02, .055)], 0xb8862e, 10, **POL); m.tube([(g * .55, .50, z - .30, .045), (g * 1.12, .50, z, .04)], IRN, 8, **RAW)
        # four straight pipes a side, off the heads and up into a fan
        for i in range(4):
            z = -.55 - i * .30; a = .20 + i * .17; L = 1.0 + .10 * i; m.tube([(g * .34, .98, z, .052), (g * .58, 1.12, z - .04, .056), (g * .70, 1.20, z - .22, .058), (g * (.66 - .04 * i), 1.26, -1.9, .060), (g * (.20 + .17 * i), 1.36 + .02 * (3 - i), -2.35, .062), (g * (.22 + .24 * i), 1.62 + .09 * (3 - i), -2.95 - .05 * (3 - i), .070)], 0x4b484c if i % 2 else 0x3a3e46, 12, metal=.95, rough=.24, paint=.2, edge=.6, flat=24)
            q = np.array([g * (.22 + .24 * i), 1.62 + .09 * (3 - i), -2.95 - .05 * (3 - i)]); m.ico(.052, tuple(q + [0, -.012, .03]), 0xff7a28, 1, glow=2.6, ao=0)
    # the engine, out in the open: block, two banks of heads, a scoop with three mouths
    m.box((.46, .34, 1.35), (0, .96, -1.0), 0x4a4e50, bevel=.03, **RAW); [m.box((.24, .17, 1.25), (g * .25, 1.10, -1.0), 0x7c1c12, rot=(0, 0, -g * .62), bevel=.03, **PLT) for g in (1, -1)]; [m.box((.26, .015, .03), (g * .30, 1.185, -.45 - i * .16), BON2, rot=(0, 0, -g * .62), bevel=.004, **RAW) for g in (1, -1) for i in range(8)]
    m.box((.40, .20, .80), (0, 1.32, -.95), IRN, taper=(.8, .75), bevel=.04, **PLT); [m.lathe([(.055, -.02), (.085, .10), (.075, .12), (.05, -.02)], (x, 1.36, -.56), BON2, 16, rot=(pi / 2, 0, 0), **RAW) for x in (-.13, 0, .13)]; [m.box((.72, .05, .06), (0, .92, -1.72 - i * .16), IRN, bevel=.01, **RAW) for i in range(6)]
    m.box((1.5, .16, .10), (0, .62, -2.86), IRN, bevel=.03, **PLT); [m.box((.05, .5, .05), (g * .52, .88, -2.62), IRN, rot=(.5, 0, 0), bevel=.01, **RAW) for g in (1, -1)]
    wheel_('u_wf', .50, .42, OXB); wheel_('u_wr', .58, .58, OXB, 7, 24)
    m = Mdl('u_gun')   # the roof mount: a rack that turns and lifts. +z is where it fires
    m.lathe([(.001, .10), (.17, .09), (.22, .0), (.22, -.05)], (0, 0, 0), IRN, 20, **PLT)
    for g in (1, -1): m.box((.10, .16, .46), (g * .15, .13, .08), OXB, bevel=.02, **PLT); m.tube([(g * .15, .13, .28, .045), (g * .15, .13, .92, .038), (g * .15, .13, .92, .052), (g * .15, .13, 1.05, .052)], 0x1c1e20, 12, **RAW)
    m = Mdl('u_hook'); m.tube([(0, 0, -.55, .03), (0, 0, .35, .035)], BON2, 8, **RAW); m.lathe([(.001, .42), (.07, .10), (.06, 0)], (0, 0, .28), IRN, 10, rot=(pi / 2, 0, 0), **RAW); [m.box((.03, .16, .22), (math.sin(a) * .10, math.cos(a) * .10, .14), OXB, rot=(-.7 * math.cos(a), .7 * math.sin(a), 0), bevel=.006, **PLT) for a in (0, 2.09, 4.19)]
    # ---- Lamprey: the pack that hunts you. Narrow, high tailed, one white eye
    m = Mdl('u_lamp'); PG = 0x23303a
    loft(m, [SEC(z, w, a, b, c, s) for z, w, a, b, c, s in ((2.35, .50, .36, .50, .04, .8), (2.1, .80, .30, .66, .08, .8), (1.2, .92, .26, .80, .14, .78), (0, .95, .26, .84, .14, .8), (-1.2, .96, .28, .92, .16, .78), (-2.1, .84, .36, .98, .12, .82), (-2.3, .74, .44, .94, .1, .85))], PG, **PLT)
    loft(m, [SEC(z, w, .76, h, c, s) for z, w, h, c, s in ((1.15, .66, .82, .02, .85), (.35, .70, 1.18, .16, .66), (-.55, .68, 1.24, .18, .62), (-1.5, .54, 1.00, .10, .7))], 0x0b0f12, metal=.9, rough=.06, paint=0, edge=0, ao=0); m.box((.50, .05, 1.0), (0, 1.235, -.35), PG, bevel=.02, **PLT)
    m.box((1.10, .05, .05), (0, .60, 2.20), 0xdfeaff, bevel=.01, glow=6, ao=0); m.box((1.5, .05, .05), (0, .84, -2.24), 0xff1c10, bevel=.01, glow=3.2, ao=0); m.box((1.7, .05, .34), (0, 1.28, -2.15), PG, rot=(.14, 0, 0), bevel=.012, **PLT); m.box((1.75, .06, .5), (0, .27, 2.1), 0x121618, bevel=.015, **PLT)
    for g in (1, -1):
        m.box((.05, .36, .14), (g * .6, 1.10, -2.12), PG, bevel=.01, **PLT); [m.tube([(g * (.98 + .05 * q), .36 + q * .06 + .32 * math.sin(a), zz + .44 * math.cos(a), .05) for a in np.linspace(.1, pi - .1, 12)], PG, 8, **PLT) for zz in (1.35, -1.45) for q in (0, 1)]; m.tube([(g * .45, .38, -2.2, .055), (g * .45, .38, -2.5, .06)], 0x5a5048, 12, **RAW); m.box((.03, .05, 1.9), (g * .985, .60, -.05), 0x4a8aa8, bevel=.005, glow=.5, ao=0)
    wheel_('u_wl', .36, .28, 0x4a5a64, 9, 18)
    # ---- Pelican: the armoured hauler you are chasing. A tractor with a jaw and a vault behind it on eight wheels
    m = Mdl('u_haul'); H1, H2 = 0x3c4238, 0x20241f; loft(m, [SEC(z, w, a, b, c, s) for z, w, a, b, c, s in ((4.1, 1.05, .62, 1.7, .12, .8), (3.7, 1.28, .55, 2.0, .20, .8), (2.5, 1.32, .55, 2.15, .2, .8), (2.2, 1.32, .55, 3.1, .3, .7), (.9, 1.32, .55, 3.3, .3, .7), (.1, 1.30, .60, 3.2, .3, .7))], H1, **PLT)
    m.box((2.2, .34, .06), (0, 2.62, 2.34), 0x0b0f12, rot=(-.10, 0, 0), bevel=.02, metal=.9, rough=.06, paint=0, edge=0, ao=0); [m.box((.10, .5, .12), (x, 2.62, 2.40), H2, rot=(-.1, 0, 0), bevel=.02, **RAW) for x in (-.55, 0, .55)]; [m.box((2.3 - .2 * i, .14, .16), (0, .75 + i * .26, 4.18 - i * .05), 0x5c5a50, bevel=.03, **RAW) for i in range(4)]
    for g in (1, -1): m.box((.36, .12, .05), (g * .86, 1.78, 4.02), 0xfff0d0, bevel=.01, glow=5, ao=0); m.tube([(g * 1.15, 1.6, .0, .11), (g * 1.15, 3.9, -.05, .11), (g * 1.15, 4.1, -.25, .11)], 0x7a7468, 14, **RAW); m.box((.12, .4, .5), (g * 1.42, 2.4, 2.3), H2, bevel=.03, **PLT); m.box((.05, .5, 1.6), (g * 1.36, 1.2, 1.5), 0xc49a28, bevel=.01, **PLT)
    m.lathe([(.001, .34), (.34, .30), (.50, .1), (.55, -.1)], (0, 3.36, 1.1), H2, 20, **PLT); m.tube([(0, 3.52, 1.4, .07), (0, 3.52, 2.9, .06)], 0x1c1e20, 12, **RAW)
    m = Mdl('u_vault'); m.box((2.7, 2.5, 8.6), (0, 2.25, 0), H1, bevel=.12, **PLT); m.box((2.2, .4, 8.4), (0, .92, 0), H2, bevel=.05, **RAW)
    for i in range(6): z = -3.7 + i * 1.48; [m.box((.16, 2.62, .22), (g * 1.36, 2.25, z), H2, bevel=.04, **RAW) for g in (1, -1)]; m.box((2.76, .16, .22), (0, 3.52, z), H2, bevel=.04, **RAW)
    [m.box((1.22, 2.2, .10), (g * .64, 2.2, -4.34), 0x4c5246, bevel=.03, **PLT) for g in (1, -1)]; [m.tube([(g * .2, 1.2, -4.45, .035), (g * .2, 3.2, -4.45, .035)], 0x7a7468, 8, **RAW) for g in (1, -1)]; [m.box((.4, .10, .04), (g * 1.05, 1.02, -4.40), 0xff1c10, bevel=.01, glow=4, ao=0) for g in (1, -1)]; m.box((2.5, .3, .05), (0, 3.3, -4.38), 0xc49a28, bevel=.01, **PLT)
    m = Mdl('u_tank')   # the coolant bottles on its flanks: the only soft place
    m.lathe([(.001, -.95), (.26, -.90), (.34, -.75), (.34, .75), (.26, .90), (.001, .95)], (0, 0, 0), 0x8fb8c0, 20, rot=(pi / 2, 0, 0), **POL); [m.tube([(math.sin(a) * .36, math.cos(a) * .36, z, .03) for a in np.linspace(0, 2 * pi, 20)], H2, 6, cap=False, **RAW) for z in (-.55, 0, .55)]; m.box((.06, .06, 1.2), (0, .36, 0), 0x6ae0ff, bevel=.01, glow=3.2, ao=0)
    wheel_('u_wh', .56, .40, 0x5c5a50, 6, 20)
    # ---- what gets in the way
    m = Mdl('u_barr'); loft(m, [[(-.42, 0, z), (-.42, .10, z), (-.16, .36, z), (-.10, .95, z), (.10, .95, z), (.16, .36, z), (.42, .10, z), (.42, 0, z)] for z in (-1.45, 1.45)], 0x8a867c, metal=0, rough=.9, paint=.3, edge=.3, flat=24); [m.box((.015, .16, .5), (x, .72, z), 0xd07020, rot=(.5, 0, 0), bevel=.003, metal=.1, rough=.5) for x in (-.135, .135) for z in (-1, 0, 1)]
    m = Mdl('u_drum'); m.lathe([(.001, 0), (.30, 0), (.29, .3), (.31, .32), (.28, .62), (.30, .64), (.26, .95), (.001, .97)], (0, 0, 0), 0xc85a18, 18, metal=0, rough=.55); m.lathe([(.292, .36), (.300, .36), (.292, .56), (.284, .56)], (0, 0, 0), 0xe8e4d8, 18, metal=.2, rough=.3); m.ico(.07, (0, 1.05, 0), 0xffa030, 1, glow=6, ao=0)
    m = Mdl('u_kiosk'); m.box((2.6, 2.4, 1.6), (0, 1.25, 0), 0x274038, bevel=.05, **PLT); m.box((3.0, .16, 2.1), (0, 2.55, .1), 0x18261f, bevel=.04, **PLT); m.box((2.2, 1.1, .06), (0, 1.6, .80), 0xffc070, bevel=.01, glow=1.4, ao=0); [m.box((.34, .46, .03), (-.9 + i * .36, 1.0, .84), (0xb03020, 0x2a6a8a, 0xd8c060, 0x7a3a7a, 0xe0dcd0, 0x2f7a4a)[i], bevel=.004, metal=0, rough=.6) for i in range(6)]
    m = Mdl('u_lamp0'); m.tube([(0, 0, 0, .13), (0, .8, 0, .10), (0, 6.6, 0, .065), (0, 7.4, .5, .06), (0, 7.55, 2.0, .05)], 0x2a2f30, 10, **PLT); m.box((.34, .12, .9), (0, 7.50, 2.2), 0x2a2f30, bevel=.03, **PLT); m.box((.24, .03, .7), (0, 7.42, 2.2), 0xffb060, bevel=.005, glow=6, ao=0)
    # ---- the street itself
    m = Mdl('u_car'); BD = lambda z, w, y0, y1, s: [(-w * s, y1, z), (-w, y1 - .16, z), (-w, y0, z), (w, y0, z), (w, y1 - .16, z), (w * s, y1, z)]; P1 = dict(metal=.35, rough=.28, paint=.05, edge=.1, flat=30)   # parked, seen by the hundred: few triangles
    loft(m, [BD(z, w, .30, h, .84) for z, w, h in ((2.30, .72, .62), (2.10, .88, .74), (.95, .92, .90), (-1.5, .92, .96), (-2.25, .82, .90))], 0xb8bcc0, **P1); loft(m, [BD(z, w, .86, h, .78) for z, w, h in ((1.05, .80, .90), (.30, .80, 1.42), (-1.0, .80, 1.44), (-1.75, .76, .98))], 0x0c1013, metal=.8, rough=.08, paint=0, edge=0, ao=0)
    for g in (1, -1):
        [m.lathe([(.001, .12), (.33, .10), (.33, -.10)], (g * .82, .33, z), 0x0d0e0f, 12, rot=(0, 0, -g * pi / 2), **RUB) for z in (1.42, -1.42)]; m.box((.26, .10, .04), (g * .62, .72, -2.24), 0x7a1410, bevel=0, rough=.2); m.box((.26, .10, .04), (g * .60, .62, 2.23), 0xc8ccd0, bevel=0, rough=.1)
    m = Mdl('u_hyd'); m.lathe([(.001, .78), (.10, .74), (.13, .64), (.11, .60), (.11, .14), (.17, .12), (.17, 0), (.001, 0)], (0, 0, 0), 0xb02a1c, 12, **POL); [m.lathe([(.001, .20), (.06, .19), (.06, 0)], (0, .46, 0), 0xc8a83a, 8, rot=(0, 0, g * pi / 2), **POL) for g in (1, -1)]
    m = Mdl('u_rail'); RI = 0x3a4440; RV = dict(metal=.55, rough=.55, paint=.4, edge=.5, flat=24)   # twenty metres of elevated railway
    for g in (1, -1):
        m.box((.44, 6.6, .44), (g * 6.2, 3.3, 0), RI, bevel=.03, **RV); m.box((.7, .5, .7), (g * 6.2, .25, 0), 0x6a665c, bevel=.05, metal=0, rough=.9); m.box((.62, .9, .62), (g * 6.2, 6.1, 0), RI, taper=(1.6, 1.6), bevel=.03, **RV); [m.box((.012, .34, .5), (g * 6.2 + q, 1.3, 0), 0xc49a28, bevel=0, **RV) for q in (-.226, .226)]
        for x in (g * 5.2, g * 1.7): m.box((.30, .9, 20), (x, 7.2, 0), RI, bevel=.02, **RV); m.box((.09, .14, 20), (x, 7.95, 0), 0x8a8a86, bevel=0, **STL)
        [m.tube([(g * 6.2, 5.2, 0, .10), (g * 4.4, 6.7, 0, .10)], RI, 6, **RV)]; m.box((.06, .06, 20), (g * 6.6, 8.9, 0), RI, bevel=0, **RV); [m.box((.05, 1.2, .05), (g * 6.6, 8.3, z), RI, bevel=0, **RV) for z in (-7.5, -2.5, 2.5, 7.5)]
    m.box((13.6, .8, .6), (0, 6.75, 0), RI, bevel=.03, **RV); [m.box((12.6, .16, .26), (0, 7.74, -9.6 + i * .8), 0x2c241c, bevel=0, metal=0, rough=.9) for i in range(25)]
    m = Mdl('u_train'); m.box((2.9, 2.7, 14.6), (0, 1.9, 0), 0x8a9298, bevel=.18, **PLT); m.box((2.5, .4, 14.2), (0, 3.35, 0), 0x5a6064, bevel=.1, **PLT); m.box((2.5, .5, 13.6), (0, .35, 0), 0x1a1c1d, bevel=.05, **RAW)
    for g in (1, -1): [m.box((.04, .85, 1.5), (g * 1.455, 2.3, -5.6 + i * 1.86), 0xffd9a0, bevel=.02, glow=.85, ao=0) for i in range(7)]; m.box((.03, .16, 14.4), (g * 1.46, 1.35, 0), 0xb8622a, bevel=0, **PLT); [m.box((.5, .22, .05), (g * .8, 1.2, z * 7.3), 0xfff0d8 if z > 0 else 0xff2010, bevel=.01, glow=4, ao=0) for z in (1, -1)]
    m = Mdl('u_scaf'); SC = 0x8a8478   # a scaffold over the pavement, ten metres
    for z in (-4.8, -1.6, 1.6, 4.8):
        [m.tube([(x, 0, z, .035), (x, 6.6, z, .035)], SC, 6, **STL) for x in (-1.5, 1.5)]; [m.tube([(-1.5, y, z, .03), (1.5, y, z, .03)], SC, 6, **STL) for y in (3.0, 6.3)]
    [m.tube([(x, y, -5.0, .03), (x, y, 5.0, .03)], SC, 6, **STL) for x in (-1.5, 1.5) for y in (1.1, 3.0, 4.1, 6.3)]; [m.box((3.2, .08, 10.2), (0, y, 0), c, bevel=.01, metal=0, rough=.8) for y, c in ((3.1, 0x2c4a3a), (6.4, 0x6a5238))]; m.box((.05, 1.0, 10.2), (-1.6, 3.7, 0), 0x2c4a3a, bevel=0, metal=0, rough=.8); m.box((.05, 1.0, 10.2), (1.6, 3.7, 0), 0x2c4a3a, bevel=0, metal=0, rough=.8)
    m = Mdl('u_ramp'); loft(m, [[(-2.4, 0, z), (-2.4, h, z), (2.4, h, z), (2.4, 0, z)] for z, h in ((-5.0, .02), (5.0, 1.85))], 0x5e625e, metal=.6, rough=.5, paint=.3, edge=.5, flat=24); [m.box((.4, .02, 1.4), (x, .95, 0), 0xd07020, rot=(-.183, a, 0), bevel=0, metal=.1, rough=.5) for x, a in ((-1.2, .5), (0, .5), (1.2, .5))]; m.ico(.09, (-2.3, 1.95, 4.9), 0xffa030, 1, glow=7, ao=0); m.ico(.09, (2.3, 1.95, 4.9), 0xffa030, 1, glow=7, ao=0)
    m = Mdl('u_bus'); m.box((2.55, 2.5, 11.6), (0, 1.75, 0), 0x2a4a58, bevel=.16, **P1); m.box((2.6, .22, 11.3), (0, 1.12, 0), 0xc8b070, bevel=.02, **P1); m.box((2.3, .24, 11.0), (0, 3.08, 0), 0x1c2c34, bevel=.05, **P1)
    for g in (1, -1): [m.box((.03, 1.0, 1.5), (g * 1.285, 2.2, -4.6 + i * 1.84), 0xffe2b0, bevel=.02, glow=.6, ao=0) for i in range(6)]; [m.lathe([(.001, .14), (.48, .12), (.48, -.12)], (g * 1.12, .48, z), 0x0d0e0f, 14, rot=(0, 0, -g * pi / 2), **RUB) for z in (3.7, -3.4)]; m.box((.4, .14, .04), (g * .9, .85, 5.82), 0xfff0d8, bevel=0, glow=5, ao=0); m.box((.3, .2, .04), (g * 1.0, .95, -5.82), 0xff1c10, bevel=0, glow=3, ao=0)
    m.box((2.2, 1.2, .04), (0, 2.0, 5.81), 0x0b0f12, bevel=.02, metal=.9, rough=.06, paint=0, edge=0, ao=0); m.box((1.7, .28, .05), (0, 2.85, 5.82), 0xffa030, bevel=0, glow=1.6, ao=0)
CAST.update(o_chase=o_chase)
