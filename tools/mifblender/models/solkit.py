# The Solmar city kit: cars, wheels, a speedboat, palms, street furniture, shop and roof details and guns, modelled
# headless in Blender. Original designs of generic vehicle and object types, with no real brands.
#   blender -b --factory-startup --python solkit.py -- /tmp/solkit.glb [preview-dir [piece,piece]]
#   npx gltf-transform meshopt /tmp/solkit.glb ../../../ravens-creed-web/assets/solkit.glb
# Authored in the game's frame (x right, y up, z forward, metres), rotated into Blender's frame just before export.
# Every vertex carries colour x ambient occlusion (baked with Cycles) in COLOR_0 and roughness/metalness in its UV, so
# the game draws a whole piece with one material. Objects are named "<piece>-<group>": paint (tinted per car), glass,
# head and tail (lamps), neon (glows at night), leaf (sways) or solid (everything else).
import bpy, bmesh, sys, math, random
from mathutils import Matrix, Vector
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/solkit.glb'
PREV = argv[1] if len(argv) > 1 else None
ONLY = argv[2].split(',') if len(argv) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(7)
pi = math.pi

# slot: colour (linear), roughness, metalness, group
SLOTS = {
    'paint': ((.8, .8, .8), .28, .35, 'paint'), 'glass': ((.03, .04, .05), .06, .3, 'glass'),
    'head': ((.95, .95, .9), .15, .1, 'head'), 'tail': ((.75, .02, .02), .2, .1, 'tail'), 'neon': ((1, 1, 1), .5, 0, 'neon'),
    'trim': ((.018, .018, .02), .55, .1, 'solid'), 'gloss': ((.012, .012, .014), .18, .3, 'solid'), 'chrome': ((.75, .76, .78), .16, 1, 'solid'),
    'int': ((.06, .05, .045), .85, 0, 'solid'), 'tan': ((.36, .2, .1), .7, 0, 'solid'), 'tyre': ((.014, .014, .015), .9, 0, 'solid'),
    'rim': ((.42, .43, .45), .3, .9, 'solid'), 'dark': ((.05, .052, .056), .6, .5, 'solid'), 'steel': ((.3, .31, .33), .42, .85, 'solid'),
    'white': ((.78, .78, .76), .5, 0, 'solid'), 'red': ((.55, .03, .025), .42, .05, 'solid'), 'yellow': ((.8, .42, .03), .45, .05, 'solid'),
    'blue': ((.03, .14, .42), .42, .05, 'solid'), 'teal': ((.05, .42, .42), .5, 0, 'solid'), 'pink': ((.8, .2, .34), .5, 0, 'solid'),
    'orange': ((.8, .2, .03), .5, 0, 'solid'), 'green': ((.03, .2, .08), .5, 0, 'solid'), 'wood': ((.26, .13, .06), .75, 0, 'solid'),
    'pale': ((.55, .44, .3), .8, 0, 'solid'), 'conc': ((.42, .41, .39), .9, 0, 'solid'), 'trunk': ((.47, .4, .32), .95, 0, 'solid'),
    'crown': ((.2, .3, .07), .6, 0, 'solid'), 'leaf': ((.075, .2, .035), .55, 0, 'leaf'), 'leafd': ((.2, .15, .06), .8, 0, 'leaf'), 'poly': ((.025, .026, .028), .6, .05, 'solid'),
    'gun': ((.05, .052, .058), .32, .8, 'solid'), 'cloth': ((.7, .66, .58), .95, 0, 'solid'), 'plate': ((.8, .78, .6), .5, 0, 'solid'),
}
NAMES = list(SLOTS); MATS = []
for n in NAMES:
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c, r, me, g = SLOTS[n]
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
    if g in ('head', 'tail', 'neon'): b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = .6
    MATS.append(m)
IX = {n: i for i, n in enumerate(NAMES)}
PIECES = {}


def obj(piece, slot, bm, bevel=0, seg=2, sub=0, angle=35):
    me = bpy.data.meshes.new(piece); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if slot is not None:
        for f in bm.faces: f.material_index = IX[slot]
    bm.to_mesh(me); bm.free()
    for m in MATS: me.materials.append(m)
    ob = bpy.data.objects.new(piece, me); bpy.context.scene.collection.objects.link(ob)
    if sub: q = ob.modifiers.new('ss', 'SUBSURF'); q.levels = q.render_levels = sub
    if bevel: q = ob.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = seg; q.limit_method = 'ANGLE'; q.angle_limit = math.radians(angle)
    PIECES.setdefault(piece, []).append(ob); return ob


def xf(bm, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
    M = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((*size, 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)


def box(p, s, size, loc, rot=(0, 0, 0), bevel=.01, seg=2, taper=(1, 1), sub=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if v.co.y > 0: v.co.x *= taper[0]; v.co.z *= taper[1]
    xf(bm, size, loc, rot); return obj(p, s, bm, min(bevel, min(size) * .45), seg, sub)


def cyl(p, s, r, h, loc, rot=(0, 0, 0), taper=1.0, bevel=.004, n=20, rz=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r * taper, depth=h)
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(-pi / 2, 4, 'X'), verts=bm.verts)
    if rz: bmesh.ops.scale(bm, vec=(1, 1, rz / r), verts=bm.verts)
    xf(bm, loc=loc, rot=rot); return obj(p, s, bm, bevel, 2)


def ell(p, s, r, loc, rot=(0, 0, 0), keep=None, u=20, v=12):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1)
    if keep: bmesh.ops.delete(bm, geom=[q for q in bm.verts if not keep(*q.co)], context='VERTS')
    xf(bm, r, loc, rot); return obj(p, s, bm)


def lathe(p, s, prof, loc=(0, 0, 0), rot=(0, 0, 0), n=32, bevel=0):
    """prof = [(radius, height)], turned about y; s may be a slot per span."""
    bm = bmesh.new(); rings = [[bm.verts.new((r * math.cos(2 * pi * i / n), y, r * math.sin(2 * pi * i / n))) for i in range(n)] for r, y in prof]
    for k in range(len(prof) - 1):
        for i in range(n):
            f = bm.faces.new((rings[k][i], rings[k][(i + 1) % n], rings[k + 1][(i + 1) % n], rings[k + 1][i])); f.material_index = IX[s[k] if isinstance(s, (list, tuple)) else s]
    xf(bm, loc=loc, rot=rot); return obj(p, None, bm, bevel)


def tube(p, s, pts, r, n=8, r1=None):
    """a round bar along a polyline."""
    bm = bmesh.new(); P = [Vector(q) for q in pts]; rings = []
    for i, q in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = Vector((0, 1, 0)) if abs(d.y) < .95 else Vector((1, 0, 0)); u = d.cross(a).normalized(); w = d.cross(u)
        rr = r if r1 is None else r + (r1 - r) * i / (len(P) - 1)
        rings.append([bm.verts.new(q + (u * math.cos(2 * pi * k / n) + w * math.sin(2 * pi * k / n)) * rr) for k in range(n)])
    for A, B in zip(rings, rings[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return obj(p, s, bm)


def loft(p, half, slot, cap=True):
    """half = [[(x, y, z)...]...]: right-hand half sections from bottom centre to top centre; mirrored and closed."""
    bm = bmesh.new(); rows = []
    for S in half:
        R = [bm.verts.new(q) for q in S]; Lft = [bm.verts.new((-q[0], q[1], q[2])) if abs(q[0]) > 1e-6 else R[i] for i, q in enumerate(S)]
        rows.append((R, Lft))
    for i in range(len(rows) - 1):
        for j in range(len(half[0]) - 1):
            for side in (0, 1):
                a, b, c, d = rows[i][side][j], rows[i][side][j + 1], rows[i + 1][side][j + 1], rows[i + 1][side][j]
                q = []
                for v in (a, b, c, d):
                    if v not in q: q.append(v)
                if len(q) > 2:
                    try: f = bm.faces.new(q); f.material_index = IX[slot(i, j)]
                    except ValueError: pass
    if cap:
        for R, Lft in (rows[0], rows[-1]):
            ring = []
            for v in R + Lft[::-1]:
                if v not in ring: ring.append(v)
            f = bm.faces.new(ring); f.material_index = IX[slot(0, 1)]
    ob = obj(p, None, bm); me = ob.data   # an open shell can come out of the normal pass inside out: turn it back
    c = sum((f.center for f in me.polygons), Vector()) / len(me.polygons)
    if sum((f.center - c).dot(f.normal) * f.area for f in me.polygons) < 0: me.flip_normals()
    return ob


def interp(pts, z):
    if z <= pts[0][0]: return pts[0][1]
    for (a, p), (b, q) in zip(pts, pts[1:]):
        if z <= b: t = (z - a) / (b - a); return p + (q - p) * (t * t * (3 - 2 * t) * .6 + t * .4)
    return pts[-1][1]


def cut(ob, cutters):
    for c in cutters:
        m = ob.modifiers.new('cut', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    for c in cutters:
        for L in PIECES.values():
            if c in L: L.remove(c)
        bpy.data.objects.remove(c)


# ------------------------------------------------------------------ cars
def car(p, L, W, deck, roof, wh, gc=.2, cab=.84, open_top=False, bed=None, vanish=False, clad=False, lamp='slim', seats=2, nose=.86, spoiler=0, stripe=False, scoop=False, grille=(.6, .12, .42), side_glass=None):
    """deck: [(z, height)] of the body's top line; roof: (rear base z, rear roof z, front roof z, cowl z, roof height rear, front); wh: (rear z, front z, radius)."""
    h = L / 2; zr, zf, r = wh; hw = lambda z: W * (1 - .035 * abs(z / h) ** 2 - (1 - nose) * .55 * max(0, (abs(z) / h - .78) / .22) ** 2)
    top = lambda z: interp(deck, z)
    low = lambda z: gc + .1 * max(0, (z / h - .72) / .28) ** 2 + .14 * max(0, (-z / h - .74) / .26) ** 2
    zs = sorted(set([-h, -h + .025, -h + .07, -h + .14] + [-h + .14 + (L - .28) * i / 34 for i in range(35)] + [h - .14, h - .07, h - .025, h]))
    secs = []
    fend = lambda z: max([0] + [r * 2.3 * min(1, 1.25 * (1 - ((z - q) / (r * 2.2)) ** 2)) for q in (zr, zf) if abs(z - q) < r * 2.2])
    for z in zs:
        e = max(0, 1 - (h - abs(z)) / .14); k = e * e; w = hw(z) * (1 - .06 * k); t = top(z) - .07 * k; ts = max(t, fend(z)); b = low(z) + .05 * k; H = t - b
        secs.append([(0, b, z), (w * .8, b, z), (w * .955, b + .05, z), (w * .985, b + H * .28, z), (w * .97, b + H * .5, z), (w, b + H * .72, z), (w * .985, ts - .06, z), (w * .95, ts - .018, z), (w * .86, max(t, ts - .012), z), (w * (.45 if ts == t else .64), t + .02, z), (0, t + .026, z)])
    body = loft(p, secs, lambda i, j: 'trim' if j < 1 else 'trim' if clad and j < 2 else 'paint')
    cuts = []
    for z in (zr, zf):
        for s in (-1, 1): cuts.append(cyl('_c', 'trim', r * 1.17, W * .62, (s * W * .83, r * 1.02, z), rot=(0, 0, pi / 2), bevel=0, n=36))
    if bed: cuts.append(box('_c', 'trim', (W * 1.62, .5, bed[1] - bed[0]), (0, top(bed[0]) - .5 + .25 + .1, (bed[0] + bed[1]) / 2), bevel=0))
    if open_top: cuts.append(box('_c', 'int', (W * 1.62, .6, open_top[1] - open_top[0]), (0, top(0) + .3 - .42, (open_top[0] + open_top[1]) / 2), bevel=0))
    cut(body, cuts)
    # wheel arch lips
    for z in (zr, zf):
        for s in (-1, 1):
            pts = [(s * (hw(z) * .99 + (.012 if clad else .002)), r * 1.02 + math.sin(a) * r * 1.19, z + math.cos(a) * r * 1.19) for a in [(-.03 + 1.06 * i / 18) * pi for i in range(19)]]
            tube(p, 'trim' if clad else 'paint', pts, .038 if clad else .016, 6)
    # the cabin
    rb, rt, ft, fb, hr, hf = roof
    if not open_top:
        zs2 = sorted(set([rb, rt, ft, fb] + [rb + (rt - rb) * i / 5 for i in range(6)] + [rt + (ft - rt) * i / 8 for i in range(9)] + [ft + (fb - ft) * i / 6 for i in range(7)] + [(rt + ft) / 2 - .16, (rt + ft) / 2 - .06]))
        def rh(z):
            if z <= rt: t = (z - rb) / max(.001, rt - rb); return top(rb) + (hr - top(rb)) * (t + .1 * math.sin(pi * t))
            if z >= ft: t = (fb - z) / max(.001, fb - ft); return top(fb) + (hf - top(fb)) * (t + .08 * math.sin(pi * t))
            t = (z - rt) / (ft - rt); return hr + (hf - hr) * t + .035 * math.sin(pi * t)
        G = []; wb = W * .9; wt = W * cab
        for z in zs2:
            H = rh(z); b = min(top(z) - .03, H); f = lambda y: wb - (wb - wt * .86) * max(0, min(1, (y - top(0)) / (max(hr, hf) - top(0)))); m = b + (H - b) * .55
            y3 = max(b, H - .055); G.append([(0, b, z), (f(b), b, z), (f(m), m, z), (f(y3), y3, z), (max(.05, f(y3) - .062), max(b, H - .008), z), (f(y3) * .55, H + .008, z), (0, H + .012, z)])
        bp = (rt + ft) / 2
        def gs(i, j):
            z = (zs2[i] + zs2[i + 1]) / 2
            if j in (1, 2):
                if side_glass and z < side_glass: return 'paint'
                return 'gloss' if abs(z - bp + .11) < .06 else 'glass'
            if j >= 4 and (z > ft or z < rt) and not (vanish and z < rt): return 'glass'
            return 'paint'
        loft(p, G, gs)
        tube(p, 'gloss' if lamp == 'slim' else 'chrome', [(hw(z) * .925 * 1.0, top(z) + .004, z) for z in [rb + .1 + (fb - rb - .3) * i / 14 for i in range(15)]], .012, 5)
        tube(p, 'gloss' if lamp == 'slim' else 'chrome', [(-hw(z) * .925, top(z) + .004, z) for z in [rb + .1 + (fb - rb - .3) * i / 14 for i in range(15)]], .012, 5)
    else:
        # a raked screen in a slim frame, and a tonneau behind the seats
        for s in (-1, 1): tube(p, 'gloss', [(s * W * .8, top(fb), fb), (s * W * .7, hf, ft)], .024, 8)
        tube(p, 'gloss', [(-W * .7, hf, ft), (0, hf + .02, ft + .02), (W * .7, hf, ft)], .022, 8)
        bm = bmesh.new(); vs = [bm.verts.new(q) for q in ((-W * .78, top(fb), fb), (W * .78, top(fb), fb), (W * .69, hf, ft), (-W * .69, hf, ft))]; bm.faces.new(vs); obj(p, 'glass', bm)
        for s in (-.38, .38): tube(p, 'chrome', [(W * s - .16, top(rb) - .05, rb + .25), (W * s - .14, top(rb) + .28, rb + .2), (W * s + .14, top(rb) + .28, rb + .2), (W * s + .16, top(rb) - .05, rb + .25)], .02, 8)
    # inside: seats, dash and a wheel
    y0 = top(0) - .4 if open_top else min(top(0) - .3, hr - .74); ic = 'tan' if open_top else 'int'
    for k in range(seats):
        z = (ft + rt) / 2 - .02 - k * .85 if not open_top else open_top[1] - .95 - k * .8
        if k and z < rb + .2: break
        for s in (-1, 1): box(p, ic, (.44, .5, .14), (s * W * .42, y0 + .2, z - .2), rot=(-.22, 0, 0), bevel=.05, seg=3); box(p, ic, (.24, .16, .09), (s * W * .42, y0 + .5, z - .27), bevel=.03); (box(p, ic, (.46, .14, .5), (s * W * .42, y0 - .02, z + .06), bevel=.05) if open_top else None)
    if open_top: box(p, 'int', (W * 1.55, .2, .3), (0, top(0) - .1, open_top[1] - .1), bevel=.05)
    zst = (ft + fb) / 2 - (.32 if not open_top else .5)
    lathe(p, 'trim', [(.17, -.012), (.185, 0), (.17, .012), (.155, 0), (.17, -.012)], (W * .42, top(0) + .1, zst), rot=(-1.15, 0, 0), n=18)
    # door cuts, handles, mirrors
    def seam(z, z1=None):
        for s in (-1, 1):
            t, b = top(z), low(z); H = t - b; w = hw(z)
            tube(p, 'trim', [(s * w * a, b + H * y, z + (z1 - z if z1 else 0) * y) for a, y in ((.962, .08), (.987, .28), (.973, .5), (1.001, .72), (.988, .93))], .0065, 4)
    bp = (rt + ft) / 2 - .11; fd = min(zf - r * 1.3, fb - .02)
    if not open_top: seam(bp)
    seam(fd, fd + .05)
    if seats > 1 and not bed: seam(max(zr + r * 1.05, rb + .1), max(zr + r * 1.05, rb + .1) - .12)
    elif open_top or bed: seam(bp - (.35 if open_top else 0))
    for s in (-1, 1):
        for z in ([bp + .12, max(zr + r * 1.1, rb + .15) + .12] if seats > 1 else [bp + .12]): box(p, 'chrome' if lamp == 'round' else 'paint', (.03, .028, .17), (s * (hw(z) + .008), low(z) + (top(z) - low(z)) * .8, z), bevel=.01)
        zm = fb - .28 if not open_top else fb - .1; box(p, 'trim', (.16, .03, .05), (s * (W * .93), top(zm) + .06, zm), bevel=.01); box(p, 'paint', (.2, .14, .11), (s * (W + .1), top(zm) + .12, zm), bevel=.04, seg=3); box(p, 'chrome', (.16, .1, .01), (s * (W + .1), top(zm) + .12, zm - .056), bevel=.003)
    # bonnet seam and creases
    for s in (-1, 1): tube(p, 'trim', [(s * hw(z) * .84, top(z) + .002, z) for z in [fb + .02 + (h - .2 - fb) * i / 8 for i in range(9)]], .006, 4)
    zfr, zbk = h * .998, -h * .998; wN = hw(h) * .94; fy, by = top(h) - .07, top(-h) - .07
    gw, gh, gy = grille; yl = low(h) + .05
    box(p, 'trim', (W * 2 * gw, gh, .06), (0, yl + (fy - yl) * gy, zfr - .012), bevel=.02, seg=3)
    for k in range(4): box(p, 'gloss', (W * 2 * gw * .96, .008, .05), (0, yl + (fy - yl) * gy - gh * .36 + k * gh * .24, zfr + .006), bevel=.002)
    box(p, 'trim', (wN * 1.86, .1, .16), (0, yl + .03, zfr - .05), bevel=.03, seg=3); box(p, 'trim', (wN * 1.8, .12, .14), (0, low(-h) + .1, zbk + .05), bevel=.03, seg=3)
    # lamps
    for s in (-1, 1):
        if lamp == 'slim':
            box(p, 'gloss', (.5, .125, .22), (s * wN * .74, fy - .035, zfr - .1), rot=(0, s * .28, s * -.06), bevel=.03, seg=3); box(p, 'head', (.42, .05, .18), (s * wN * .74, fy - .02, zfr - .068), rot=(0, s * .28, s * -.06), bevel=.012)
        elif lamp == 'box':
            box(p, 'gloss', (.34, .2, .16), (s * wN * .78, fy - .11, zfr - .07), rot=(0, s * .16, 0), bevel=.03, seg=3); box(p, 'head', (.27, .13, .15), (s * wN * .78, fy - .11, zfr - .05), rot=(0, s * .16, 0), bevel=.02)
        else:
            cyl(p, 'chrome', .115, .1, (s * wN * .74, fy - .1, zfr - .02), rot=(pi / 2, 0, 0), n=24); cyl(p, 'head', .092, .1, (s * wN * .74, fy - .1, zfr + .006), rot=(pi / 2, 0, 0), n=24)
        if bed or lamp == 'box': box(p, 'tail', (.13, .34, .1), (s * wN * .93, by - .2, zbk + .03), bevel=.02)
        else: box(p, 'gloss', (.5, .13, .12), (s * wN * .7, by - .05, zbk + .04), rot=(0, s * -.16, 0), bevel=.03); box(p, 'tail', (.42, .07, .1), (s * wN * .7, by - .045, zbk + .012), rot=(0, s * -.16, 0), bevel=.016)
        cyl(p, 'chrome', .042, .16, (s * W * .55, low(-h) + .07, zbk - .01), rot=(pi / 2, 0, 0), n=14)
    if lamp == 'slim': box(p, 'tail', (wN * .9, .026, .06), (0, by - .035, zbk + .006), bevel=.006)
    for z, y in ((zfr + .03, yl + .12), (zbk - .012, (by + low(-h)) / 2 + .02)): box(p, 'plate', (.34, .12, .015), (0, y, z), bevel=.004)
    if spoiler:
        for s in (-1, 1): box(p, 'gloss', (.03, spoiler, .16), (s * W * .62, top(-h) + spoiler / 2 - .02, -h + .22), bevel=.008)
        box(p, 'gloss', (W * 1.8, .03, .28), (0, top(-h) + spoiler, -h + .19), rot=(-.08, 0, 0), bevel=.012)
    if scoop: box(p, 'gloss', (.5, .07, .5), (0, top(zf) + .05, zf - .1), bevel=.03, seg=3, taper=(.8, .7))
    if stripe:
        for s in (-1, 1):
            q = [z for z in zs if z > fb + .02 and z < h - .08]; bm = bmesh.new(); V = [[bm.verts.new((s * .1 + d, top(z) + .029, z)) for d in (-.07, .07)] for z in q]
            for a, b in zip(V, V[1:]): bm.faces.new((a[0], a[1], b[1], b[0]))
            obj(p, 'gloss', bm)
    for s in (-1, 1): tube(p, 'trim', [(s * .1, top(fb) + .015, fb + .03), (s * .1 + .5, top(fb) + .06, fb - .02)], .008, 4)
    CARS[p] = dict(len=L, w=W, r=r, zr=zr, zf=zf, top=max(hr, hf), track=W * .86)


CARS = {}
car('sedan', 4.75, .92, [(-2.37, .92), (-1.9, 1.0), (-1.2, 1.0), (0, .96), (1.0, .95), (1.7, .84), (2.37, .7)], (-1.62, -.88, .42, 1.18, 1.44, 1.45), (-1.42, 1.42, .335), seats=2)
car('sport', 4.45, .94, [(-2.22, .95), (-1.7, .98), (-1.0, .95), (0, .88), (.9, .87), (1.5, .8), (2.22, .6)], (-1.75, -.6, .1, 1.0, 1.24, 1.27), (-1.32, 1.36, .345), gc=.15, seats=1, spoiler=0, cab=.8)
car('super', 4.55, .99, [(-2.27, .9), (-1.6, .93), (-.8, .88), (0, .8), (.8, .8), (1.45, .77), (2.27, .52)], (-1.75, -.35, .05, 1.3, 1.1, 1.13), (-1.36, 1.42, .33), gc=.12, seats=1, spoiler=.2, cab=.72, nose=.8, vanish=True, grille=(.72, .13, .2))
car('muscle', 4.85, .96, [(-2.42, .98), (-1.9, 1.02), (-1.0, .98), (0, .94), (.7, .96), (1.6, .93), (2.42, .82)], (-1.75, -.8, .0, .72, 1.32, 1.36), (-1.38, 1.5, .355), gc=.17, seats=1, lamp='round', stripe=True, scoop=True, grille=(.62, .16, .62), cab=.82)
car('suv', 4.95, .99, [(-2.47, 1.12), (-1.6, 1.14), (0, 1.12), (1.1, 1.12), (1.8, 1.06), (2.47, .94)], (-2.36, -2.05, .55, 1.25, 1.8, 1.82), (-1.45, 1.5, .395), gc=.27, seats=2, clad=True, lamp='box', grille=(.5, .22, .6), cab=.9)
car('pickup', 5.6, 1.0, [(-2.8, 1.12), (-1.0, 1.12), (0, 1.1), (1.3, 1.12), (2.0, 1.1), (2.8, 1.0)], (-.78, -.52, .85, 1.5, 1.8, 1.83), (-1.75, 1.85, .41), gc=.32, seats=2, clad=True, lamp='box', bed=(-2.62, -.9), grille=(.6, .28, .62), cab=.9)
car('van', 5.4, 1.0, [(-2.7, 1.15), (0, 1.15), (1.7, 1.15), (2.2, 1.06), (2.7, .9)], (-2.64, -2.56, 1.0, 1.95, 2.18, 2.18), (-1.75, 1.8, .36), gc=.24, seats=1, clad=True, lamp='box', grille=(.6, .16, .6), cab=.98, side_glass=.55)
car('cabrio', 4.5, .93, [(-2.25, .92), (-1.7, .97), (-1.0, .94), (0, .9), (.9, .9), (1.5, .84), (2.25, .66)], (-1.25, -1.2, .32, .95, 1.3, 1.32), (-1.34, 1.38, .34), gc=.16, seats=2, open_top=(-1.15, .78))
for s in (-1, 1): box('pickup', 'trim', (.05, .05, 1.8), (s * .94, 1.17, -1.75), bevel=.01)
for s in (-1, 1): tube('suv', 'chrome', [(s * .74, 1.83, -1.7), (s * .74, 1.9, -1.55), (s * .74, 1.91, .2), (s * .74, 1.85, .4)], .02, 8)
# police and taxi kits, placed on the sedan's or SUV's roof
box('lightbar', 'gloss', (1.12, .05, .26), (0, .03, 0), bevel=.015)
for s, c in ((-1, 'red'), (1, 'blue')): box('lightbar', c, (.44, .09, .22), (s * .3, .09, 0), bevel=.03, seg=3)
box('lightbar', 'white', (.14, .08, .2), (0, .085, 0), bevel=.02)
for s in (-.36, .36): tube('bullbar', 'gloss', [(s, .3, .02), (s, .74, .06), (s, .8, .02)], .035, 8)
for y in (.42, .66): tube('bullbar', 'gloss', [(-.62, y, -.06), (-.36, y, .06), (.36, y, .06), (.62, y, -.06)], .03, 8)
box('taxisign', 'yellow', (.5, .16, .2), (0, .09, 0), bevel=.04, seg=3, taper=(.8, .7))


def wheel(p, spokes, steel=False, w=.24, R=1.0):
    """radius 1, axis x, outer face +x: the game scales it to each car."""
    t = w / .345
    q = [(.66, -t / 2), (.93, -t / 2), (.985, -t * .4), (1, -t * .3), (1, t * .3), (.985, t * .4), (.93, t / 2), (.7, t / 2 + .015), (.665, t / 2 - .02)]
    lathe(p, 'tyre', q, rot=(0, 0, -pi / 2), n=36); lathe(p, ['rim', 'rim', 'dark', 'dark'], [(.68, t / 2 - .01), (.63, t / 2), (.6, t / 2 - .1), (.58, -t * .3), (.0, -t * .3)], rot=(0, 0, -pi / 2), n=36)
    cyl(p, 'steel', .4, .05, (0, 0, 0), rot=(0, 0, pi / 2), n=28)
    if steel: cyl(p, 'rim', .56, .1, (t * .3, 0, 0), rot=(0, 0, pi / 2), taper=1, n=28, bevel=.03)
    for k in range(spokes):
        a = 2 * pi * k / spokes; box(p, 'rim' if not steel else 'dark', (.09 if not steel else .03, .54 if not steel else .14, .13 if not steel else .1), (t * .36 if not steel else t * .39, math.cos(a) * .36, math.sin(a) * .36), rot=(a, 0, 0), bevel=.025, taper=(1, .62))
    cyl(p, 'chrome', .1, .1, (t * .4, 0, 0), rot=(0, 0, pi / 2), n=16, bevel=.02)


wheel('wheel_sport', 10); wheel('wheel_five', 5); wheel('wheel_steel', 8, steel=True)

# ------------------------------------------------------------------ the speedboat, 7.4 m, bow at +z
hs = []
for i in range(25):
    t = i / 24; z = -3.7 + 7.4 * t; w = 1.25 * (1 - max(0, (t - .45) / .55) ** 2.4) * (.93 + .07 * min(1, t * 4)); k = -.35 + .75 * max(0, (t - .55) / .45) ** 2; g = .72 + .28 * t * t
    w = max(w, .012); hs.append([(0, k, z), (w * .62, k + .22, z), (w * .86, k + .3 + .1 * t, z), (w * .97, (k + g) / 2 + .12, z), (w, g - .05, z), (w * .97, g, z), (w * .8, g + .02, z), (0, g + .03 + .04 * t, z)])
b = loft('boat', hs, lambda i, j: 'paint' if j in (2, 3) else 'white')
cut(b, [box('_c', 'cloth', (1.8, .9, 3.0), (0, .75, -1.75), bevel=0), box('_c', 'cloth', (1.2, .5, 1.1), (0, .95, 1.2), bevel=0)])
for s in (-1, 1): tube('boat', 'chrome', [(s * 1.15, .84, .2), (s * .98, 1.1, 1.2), (s * .6, 1.22, 2.6), (s * .06, 1.28, 3.45)], .02, 8); box('boat', 'gloss', (.02, .05, 5.2), (s * 1.24, .52, -.6), bevel=.005)
box('boat', 'white', (1.5, .5, .5), (0, .75, -.15), bevel=.08, seg=3); bm = bmesh.new(); vs = [bm.verts.new(q) for q in ((-.86, .92, .1), (.86, .92, .1), (.7, 1.42, -.22), (-.7, 1.42, -.22))]; bm.faces.new(vs); obj('boat', 'glass', bm); tube('boat', 'chrome', [(-.86, .92, .1), (-.7, 1.42, -.22), (.7, 1.42, -.22), (.86, .92, .1)], .018, 8)
for s in (-.45, .45): box('boat', 'white', (.5, .2, .5), (s, .55, -1.05), bevel=.06, seg=3); box('boat', 'white', (.5, .55, .14), (s, .85, -1.32), rot=(-.15, 0, 0), bevel=.05, seg=3)
box('boat', 'white', (1.7, .3, .55), (0, .5, -2.9), bevel=.08, seg=3); box('boat', 'white', (1.7, .4, .14), (0, .8, -3.2), bevel=.05, seg=3)
lathe('boat', 'trim', [(.16, -.012), (.175, 0), (.16, .012), (.145, 0), (.16, -.012)], (.45, 1.0, -.5), rot=(-.9, 0, 0), n=18)
for s in (-.42, .42): box('boat', 'gloss', (.42, .6, .62), (s, .95, -3.95), bevel=.12, seg=4, taper=(.8, .85)); box('boat', 'gloss', (.14, .9, .3), (s, .2, -3.92), bevel=.04); cyl('boat', 'steel', .17, .1, (s, -.25, -4.1), rot=(pi / 2, 0, 0), n=12)

# ------------------------------------------------------------------ palms
def palm(p, h, lean, n, ln, leaves, droop=.9, coco=True, rings=16, seg=9, wide=.36):
    P = lambda t: Vector((lean * t * t, h * t, 0)); bm = bmesh.new(); R = []
    for i in range(rings * 2 + 1):
        t = i / (rings * 2); r = (.2 - .075 * t + .1 * max(0, 1 - t * 9)) * (1.07 if i % 2 else .96); c = P(t); R.append([bm.verts.new((c.x + r * math.cos(2 * pi * k / seg), c.y, r * math.sin(2 * pi * k / seg))) for k in range(seg)])
    for A, B in zip(R, R[1:]):
        for k in range(seg): bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]))
    obj(p, 'trunk', bm); c = P(1); cyl(p, 'crown', .135, .8, (c.x, c.y + .32, 0), taper=.55, n=seg, bevel=0)
    if coco:
        for k in range(5): ell(p, 'wood', (.1, .12, .1), (c.x + math.cos(k * 1.3) * .2, c.y + .12, math.sin(k * 1.3) * .2), u=8, v=6)
    for k in range(n):
        a = k * 2.39996; tier = k / n; up = 1.25 - tier * 1.35; dead = tier > .9; bm = bmesh.new(); L = ln * (.85 + .3 * random.random()); m = leaves
        d = Vector((math.cos(a), 0, math.sin(a))); side = Vector((-math.sin(a), 0, math.cos(a))); pos = Vector((c.x, c.y + .62 - tier * .15, 0)); pts = []; ang = up
        for i in range(m + 1): pts.append((pos.copy(), ang)); pos = pos + (d * math.cos(ang) + Vector((0, math.sin(ang), 0))) * (L / m); ang -= droop * (1.6 / m) * (.5 + 1.2 * i / m)
        for i in range(m):   # the stem, then a leaflet a side per step, hanging and swept to the tip
            q0, a0 = pts[i]; q1, _ = pts[i + 1]; w = .025 * (1 - i / m) + .006; upv = Vector((0, 1, 0)); bm.faces.new([bm.verts.new(v) for v in (q0 - side * w, q0 + side * w, q1 + side * w * .8, q1 - side * w * .8)])
            t = (i + .5) / m
            if t < .1: continue
            wl = wide * 2.3 * math.sin(pi * min(1, .16 + t * .86)) ** .7 * (ln / 3.2); fw = (q1 - q0).normalized()
            for s in (-1, 1):
                o = q0.lerp(q1, .5); tip = o + side * s * wl * .86 + fw * wl * .55 - upv * wl * (.34 + .3 * t); mid = o.lerp(tip, .45) + upv * wl * .07; b = fw * (L / m) * .62
                v = [bm.verts.new(x) for x in (o - b * .6, o + b * .6, mid + b * .75, tip, mid - b * .55)]; bm.faces.new((v[0], v[1], v[2], v[4])); bm.faces.new((v[4], v[2], v[3]))
        me = obj(p, 'leafd' if dead else 'leaf', bm)


palm('palm_a', 9.5, .9, 17, 3.3, 15); palm('palm_b', 7.0, 1.7, 15, 3.1, 14, coco=True); palm('palm_c', 12.5, .35, 18, 3.0, 14, coco=False)
palm('palmlo_a', 9.5, .9, 10, 3.4, 5, coco=False, rings=2, seg=5, wide=.7); palm('palmlo_b', 7.0, 1.7, 10, 3.2, 5, coco=False, rings=3, seg=5, wide=.7); palm('palmlo_c', 12.5, .35, 10, 3.1, 5, coco=False, rings=2, seg=5, wide=.7)
# a round tropical shrub and a hedge block
for k in range(46):
    a = random.random() * 2 * pi; e = random.random() ** .6 * 1.45; L = .55 + .25 * random.random(); bm = bmesh.new(); d = Vector((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))); s = Vector((-math.sin(a), 0, math.cos(a))) * .085; q = [d * .05, d * L * .55, d * L + Vector((0, -.12, 0))]
    v = [bm.verts.new(x) for x in (q[0], q[1] + s, q[2], q[1] - s)]; bm.faces.new((v[0], v[1], v[3])); bm.faces.new((v[1], v[2], v[3])); obj('shrub', 'leaf', bm)

# ------------------------------------------------------------------ the street
S = 'lamp'; cyl(S, 'dark', .16, .5, (0, .25, 0), taper=.8, bevel=.02); tube(S, 'dark', [(0, 0, 0), (0, 3, 0), (0, 6.6, 0), (.25, 7.3, 0), (.9, 7.7, 0), (1.9, 7.8, 0)], .085, 10, .05); box(S, 'dark', (.95, .09, .32), (2.1, 7.8, 0), bevel=.035, seg=3); box(S, 'neon', (.7, .03, .22), (2.14, 7.752, 0), bevel=.008); box(S, 'teal', (.02, 1.3, .5), (.0, 4.6, .34), bevel=.005); tube(S, 'dark', [(0, 5.3, 0), (0, 5.3, .62)], .018, 6)
S = 'signal'; cyl(S, 'dark', .19, .5, (0, .25, 0), taper=.8, bevel=.02); tube(S, 'dark', [(0, 0, 0), (0, 6.1, 0)], .11, 10, .085); tube(S, 'dark', [(0, 5.8, 0), (2.5, 6.15, 0), (6.4, 6.3, 0)], .085, 8, .05)
for x in (3.3, 6.0): box(S, 'gloss', (.4, 1.12, .24), (x, 6.2, .06), bevel=.03); box(S, 'gloss', (.56, 1.28, .02), (x, 6.2, -.04), bevel=.004)
for x in (3.3, 6.0):
    for k in range(3): lathe(S, 'gloss', [(.15, 0), (.155, .16), (.14, .16), (.135, 0)], (x, 6.54 - k * .34, .18), rot=(pi / 2, 0, 0), n=14)
box(S, 'gloss', (.36, .4, .2), (0, 2.7, .17), bevel=.03); box(S, 'yellow', (.1, .22, .1), (0, 1.15, .13), bevel=.02); cyl('siglens', 'neon', .13, .03, (0, 0, 0), rot=(pi / 2, 0, 0), n=16)
S = 'hydrant'; lathe(S, 'red', [(0, 0), (.17, 0), (.17, .06), (.115, .08), (.11, .5), (.14, .52), (.14, .57), (.1, .6), (.08, .7), (.03, .75), (0, .76)], n=18); cyl(S, 'steel', .07, .4, (0, .42, 0), rot=(0, 0, pi / 2), n=12); cyl(S, 'steel', .085, .2, (0, .4, .1), rot=(pi / 2, 0, 0), n=12); cyl(S, 'red', .035, .08, (0, .79, 0), n=6)
S = 'bench'
for k in range(4): box(S, 'wood', (1.8, .035, .1), (0, .46, -.17 + k * .12), bevel=.008)
for k in range(3): box(S, 'wood', (1.8, .1, .03), (0, .6 + k * .13, -.27 - k * .03), rot=(-.2, 0, 0), bevel=.008)
for s in (-.75, .75): tube(S, 'dark', [(s, 0, .2), (s, .43, .22), (s, .43, -.22), (s, .9, -.36)], .025, 8); tube(S, 'dark', [(s, .43, -.18), (s, 0, -.3)], .025, 8)
S = 'bin'; lathe(S, 'green', [(0, .05), (.24, .05), (.27, .85), (.3, .88), (.29, .95), (.2, 1.02), (.12, 1.03)], n=20)
for k in range(16): a = k / 16 * 2 * pi; box(S, 'dark', (.02, .76, .02), (math.cos(a) * .275, .47, math.sin(a) * .275), bevel=0)
S = 'meter'; cyl(S, 'steel', .035, 1.1, (0, .55, 0), n=10); box(S, 'dark', (.17, .3, .13), (0, 1.24, 0), bevel=.05, seg=3); box(S, 'glass', (.1, .08, .02), (0, 1.31, .062), bevel=.004)
S = 'mailbox'; box(S, 'blue', (.55, .85, .5), (0, .68, 0), bevel=.05, seg=3); cyl(S, 'blue', .25, .55, (0, 1.1, 0), rot=(0, 0, pi / 2), n=20)
for x in (-.22, .22):
    for z in (-.19, .19): box(S, 'dark', (.05, .28, .05), (x, .14, z), bevel=.005)
box(S, 'white', (.3, .05, .02), (0, 1.03, .255), bevel=.004)
S = 'newsbox'; box(S, 'red', (.45, .62, .4), (0, .82, 0), bevel=.03, taper=(1, .8)); box(S, 'glass', (.34, .28, .02), (0, .93, .185), rot=(-.12, 0, 0), bevel=.004); tube(S, 'dark', [(0, 0, 0), (0, .52, 0)], .05, 8); box(S, 'dark', (.4, .04, .36), (0, .02, 0), bevel=.01)
S = 'shelter'
for x in (-1.9, 1.9): box(S, 'dark', (.09, 2.5, .09), (x, 1.25, -.62), bevel=.01); box(S, 'dark', (.09, 2.5, .09), (x, 1.25, .55), bevel=.01); box(S, 'glass', (.02, 1.9, 1.0), (x, 1.3, -.04), bevel=0)
box(S, 'white', (4.3, .1, 1.7), (0, 2.55, 0), bevel=.03); box(S, 'glass', (3.7, 1.9, .02), (0, 1.3, -.62), bevel=0); box(S, 'wood', (2.6, .06, .4), (-.3, .5, -.35), bevel=.012); box(S, 'neon', (.06, 1.7, 1.0), (1.97, 1.3, -.04), bevel=.01); box(S, 'neon', (3.6, .03, .06), (0, 2.49, .3), bevel=0)
for x in (-1.3, .7): box(S, 'dark', (.06, .5, .35), (x, .25, -.35), bevel=.01)
S = 'planter'; box(S, 'conc', (1.6, .55, .7), (0, .275, 0), bevel=.05, seg=3, taper=(1.04, 1.06)); box(S, 'int', (1.45, .04, .56), (0, .54, 0), bevel=0)
S = 'umbrella'; tube(S, 'white', [(0, 0, 0), (0, 2.5, 0)], .028, 8)
bm = bmesh.new(); t = bm.verts.new((0, 2.62, 0)); ring = [bm.verts.new((1.5 * math.cos(k * pi / 8), 2.12 - (.06 if k % 2 == 0 else 0), 1.5 * math.sin(k * pi / 8))) for k in range(16)]; mid = [bm.verts.new((.8 * math.cos(k * pi / 8), 2.46, .8 * math.sin(k * pi / 8))) for k in range(16)]; low_ = [bm.verts.new((v.co.x * 1.0, v.co.y - .16, v.co.z * 1.0)) for v in ring]
for k in range(16):
    s_ = 'paint' if (k // 2) % 2 else 'white'; j = (k + 1) % 16
    for q in ((t, mid[j], mid[k]), (mid[k], mid[j], ring[j], ring[k]), (ring[k], ring[j], low_[j], low_[k])): bm.faces.new(q).material_index = IX[s_]
obj('umbrella', None, bm)
S = 'lounger'; box(S, 'cloth', (.62, .06, 1.25), (0, .34, .3), bevel=.02); box(S, 'cloth', (.62, .06, .75), (0, .56, -.62), rot=(.62, 0, 0), bevel=.02); box(S, 'paint', (.58, .04, .5), (0, .39, .55), bevel=.015)
for x in (-.33, .33): tube(S, 'white', [(x, .02, .85), (x, .31, .9), (x, .31, -.35), (x, .75, -.92)], .02, 6); tube(S, 'white', [(x, .3, -.3), (x, .02, -.4)], .02, 6)
S = 'cafe'; cyl(S, 'white', .42, .03, (0, .74, 0), n=24, bevel=.01); cyl(S, 'dark', .03, .72, (0, .37, 0), n=8); cyl(S, 'dark', .24, .03, (0, .02, 0), n=18)
for a in (0, pi):
    c, s = math.cos(a), math.sin(a); box(S, 'teal', (.42, .04, .42), (s * .75, .45, c * .75), rot=(0, a, 0), bevel=.015); box(S, 'teal', (.42, .38, .035), (s * .97, .7, c * .97), rot=(0, a, 0), bevel=.015)
    for u, w in ((-.18, .56), (.18, .56), (-.18, .94), (.18, .94)): tube(S, 'dark', [(s * w + c * u, 0, c * w - s * u), (s * w + c * u, .44, c * w - s * u)], .014, 5)
S = 'dumpster'; box(S, 'green', (1.9, 1.1, 1.1), (0, .72, 0), bevel=.03, taper=(1, 1.18)); box(S, 'gloss', (1.92, .06, 1.32), (0, 1.3, 0), rot=(.05, 0, 0), bevel=.02)
for x in (-.8, .8):
    for z in (-.4, .4): cyl(S, 'tyre', .08, .06, (x, .08, z), rot=(0, 0, pi / 2), n=12)
for x in (-.6, 0, .6): box(S, 'green', (.07, 1.0, .06), (x, .75, .62), rot=(.09, 0, 0), bevel=.01)
S = 'cone'; cyl(S, 'orange', .15, .62, (0, .34, 0), taper=.18, n=16); box(S, 'orange', (.38, .04, .38), (0, .02, 0), bevel=.01); cyl(S, 'white', .105, .12, (0, .42, 0), taper=.8, n=16)
S = 'barrier'; box(S, 'conc', (2.4, .85, .55), (0, .42, 0), bevel=.03, taper=(1, .35))
# lifeguard tower, facing the sea at +x
S = 'lifeguard'
for x in (-1.3, 1.3):
    for z in (-1.3, 1.3): box(S, 'white', (.14, 1.7, .14), (x, .85, z), bevel=.01)
for a in (-1, 1): tube(S, 'white', [(-1.3, .15, a * 1.3), (1.3, 1.55, a * 1.3)], .04, 6)
box(S, 'white', (3.9, .12, 3.6), (.3, 1.76, 0), bevel=.02); box(S, 'paint', (2.5, 2.1, 2.6), (-.2, 2.87, 0), bevel=.03); box(S, 'glass', (.04, .9, 1.7), (1.06, 3.05, 0), bevel=0); box(S, 'glass', (1.4, .8, 2.64), (-.1, 3.05, 0), bevel=0)
for k in range(9): box(S, 'white', (.02, 2.0, .04), (-1.46, 2.87, -1.2 + k * .3), bevel=0)
box(S, 'orange', (4.0, .1, 3.5), (.1, 4.08, 0), rot=(0, 0, -.1), bevel=.02); box(S, 'white', (4.05, .16, .1), (.1, 4.08, 1.74), rot=(0, 0, -.1), bevel=.01); box(S, 'white', (4.05, .16, .1), (.1, 4.08, -1.74), rot=(0, 0, -.1), bevel=.01)
for z in (-1.75, 1.75): tube(S, 'white', [(2.2, 2.7, z), (-1.5, 2.7, z)], .03, 6); [tube(S, 'white', [(x, 1.8, z), (x, 2.7, z)], .025, 6) for x in (2.2, 1.2, 0, -1.2)]
tube(S, 'white', [(2.2, 2.7, -1.75), (2.2, 2.7, 1.75)], .03, 6); box(S, 'white', (3.4, .08, 1.0), (-3.0, .9, 0), rot=(0, 0, .5), bevel=.01); tube(S, 'white', [(-1.4, 4.2, 1.5), (-1.4, 5.6, 1.5)], .025, 6); box(S, 'red', (.9, .5, .02), (-1.85, 5.3, 1.5), bevel=.004)
# food truck, hatch on +x
S = 'foodtruck'; box(S, 'paint', (2.2, 2.2, 4.6), (0, 1.65, -.5), bevel=.09, seg=3); box(S, 'paint', (2.1, 1.0, 1.5), (0, 1.05, 2.3), bevel=.12, seg=3); box(S, 'glass', (1.9, .8, .9), (0, 1.8, 1.95), rot=(.0, 0, 0), bevel=.1, seg=3, taper=(.92, .5)); box(S, 'trim', (2.24, .25, 6.1), (0, .5, .1), bevel=.04)
box(S, 'int', (.06, 1.0, 2.6), (1.09, 1.95, -.7), bevel=0); box(S, 'white', (.5, .06, 2.7), (1.3, 1.42, -.7), bevel=.01); box(S, 'neon', (.03, .06, 2.5), (1.1, 2.4, -.7), bevel=0)
for k in range(8): box(S, 'red' if k % 2 else 'white', (1.1, .03, .345), (1.55, 2.56, -1.9 + k * .345), rot=(0, 0, -.28), bevel=0)
for x in (-1.02, 1.02):
    for z in (-1.7, 2.0): cyl(S, 'tyre', .4, .24, (x, .4, z), rot=(0, 0, pi / 2), n=20, bevel=.03); cyl(S, 'rim', .22, .26, (x, .4, z), rot=(0, 0, pi / 2), n=16)
for s in (-1, 1): box(S, 'head', (.3, .16, .06), (s * .75, 1.05, 3.05), bevel=.02); box(S, 'tail', (.12, .3, .05), (s * .95, 1.2, -2.81), bevel=.01)
box(S, 'steel', (.7, .3, .7), (-.3, 2.9, -1.5), bevel=.03)

# ------------------------------------------------------------------ roofs and walls
S = 'roofac'; box(S, 'steel', (2.4, 1.3, 1.6), (0, .8, 0), bevel=.04); [box(S, 'dark', (2.2, .05, .03), (0, .4 + k * .14, .81), bevel=0) for k in range(7)]; cyl(S, 'dark', .55, .12, (-.5, 1.5, 0), n=24); cyl(S, 'dark', .4, .12, (.6, 1.5, 0), n=20); [box(S, 'dark', (.12, .16, 1.5), (x, .08, 0), bevel=0) for x in (-1, 1)]
S = 'watertank'; cyl(S, 'wood', 1.5, 2.6, (0, 3.4, 0), n=24, bevel=.02); cyl(S, 'dark', 1.65, 1.0, (0, 5.2, 0), taper=.05, n=24); [lathe(S, 'dark', [(1.52, -.04), (1.54, -.04), (1.54, .04), (1.52, .04)], (0, 2.5 + k * .8, 0), n=24) for k in range(3)]
for x in (-1, 1):
    for z in (-1, 1): box(S, 'dark', (.15, 2.1, .15), (x, 1.05, z), bevel=.01)
S = 'dish'; ell(S, 'white', (.8, .8, .35), (0, 1.3, .2), rot=(-.6, 0, 0), keep=lambda x, y, z: z < .05, u=20, v=10); tube(S, 'dark', [(0, 0, 0), (0, 1.1, 0)], .06, 8); tube(S, 'dark', [(0, 1.1, 0), (0, 1.75, .75)], .02, 6)
S = 'vent'; cyl(S, 'steel', .18, .9, (0, .45, 0), n=14); lathe(S, 'steel', [(.18, .85), (.32, .95), (.32, 1.15), (.05, 1.3)], n=14)
S = 'balcony'; box(S, 'white', (3.0, .14, 1.2), (0, 0, .6), bevel=.025); box(S, 'glass', (2.86, .86, .025), (0, .56, 1.14), bevel=0); box(S, 'steel', (3.0, .05, .07), (0, 1.02, 1.14), bevel=.012)
for s in (-1, 1): box(S, 'glass', (.025, .86, 1.05), (s * 1.44, .56, .6), bevel=0); box(S, 'steel', (.06, .05, 1.16), (s * 1.46, 1.02, .58), bevel=.012); box(S, 'steel', (.05, 1.0, .05), (s * 1.46, .52, 1.14), bevel=.01)
S = 'eyebrow'; box(S, 'white', (4.0, .13, .62), (0, 0, .3), bevel=.05, seg=3)
S = 'awning'
for k in range(10):
    s_ = 'paint' if k % 2 else 'white'; box(S, s_, (.4, .03, 1.45), (-1.8 + k * .4, 2.95, .66), rot=(.42, 0, 0), bevel=0); box(S, s_, (.4, .24, .02), (-1.8 + k * .4, 2.55, 1.32), bevel=0)
S = 'fin'; box(S, 'white', (.55, 1, 1.5), (0, .5, .5), bevel=.12, seg=4)
S = 'pool'; box(S, 'white', (8, .5, 5), (0, .25, 0), bevel=.05); box(S, 'neon', (7.2, .04, 4.2), (0, .5, 0), bevel=0)
S = 'billboard'
for x in (-3, 3): tube(S, 'dark', [(x, 0, 0), (x, 6, 0)], .16, 10)
box(S, 'dark', (10.4, 4.6, .3), (0, 6.2, 0), bevel=.03); box(S, 'dark', (10, .08, .8), (0, 3.85, .5), bevel=.01)
for x in (-3.5, 0, 3.5): tube(S, 'dark', [(x, 3.85, .8), (x, 4.05, 1.3)], .03, 6); box(S, 'neon', (.7, .06, .14), (x, 4.08, 1.32), bevel=.01)

# ------------------------------------------------------------------ guns: grip at the origin, muzzle toward +z
G = 'gun_pistol'; box(G, 'gun', (.03, .034, .19), (0, .062, .055), bevel=.006, seg=3); box(G, 'poly', (.028, .022, .17), (0, .036, .055), bevel=.005); box(G, 'poly', (.03, .11, .05), (0, -.022, -.01), rot=(.22, 0, 0), bevel=.01, seg=3); cyl(G, 'gun', .0075, .02, (0, .062, .156), rot=(pi / 2, 0, 0), n=12); tube(G, 'poly', [(0, .026, .07), (0, -.002, .066), (0, -.004, .036), (0, .012, .024)], .004, 6); box(G, 'gun', (.005, .012, .02), (0, .012, .046), bevel=.002); [box(G, 'trim', (.032, .02, .003), (0, .064, -.022 + k * .007), bevel=0) for k in range(5)]; box(G, 'trim', (.004, .008, .008), (0, .082, .14), bevel=0)
G = 'gun_smg'; box(G, 'gun', (.042, .06, .3), (0, .06, .06), bevel=.01, seg=3); box(G, 'poly', (.034, .11, .05), (0, -.02, -.01), rot=(.2, 0, 0), bevel=.01); box(G, 'gun', (.028, .2, .045), (0, -.06, .13), rot=(-.1, 0, 0), bevel=.006); cyl(G, 'gun', .014, .14, (0, .066, .27), rot=(pi / 2, 0, 0), n=12); cyl(G, 'trim', .02, .09, (0, .066, .33), rot=(pi / 2, 0, 0), n=12); tube(G, 'gun', [(.016, .07, -.09), (.016, .07, -.3)], .006, 6); tube(G, 'gun', [(-.016, .07, -.09), (-.016, .07, -.3)], .006, 6); box(G, 'poly', (.04, .12, .02), (0, .04, -.3), bevel=.006); box(G, 'gun', (.02, .03, .05), (0, .105, .1), bevel=.006)
G = 'gun_rifle'; box(G, 'gun', (.045, .07, .26), (0, .06, .05), bevel=.008, seg=3); box(G, 'poly', (.034, .11, .045), (0, -.03, -.03), rot=(.3, 0, 0), bevel=.01); box(G, 'gun', (.026, .19, .06), (0, -.065, .105), rot=(-.18, 0, 0), bevel=.006); box(G, 'poly', (.05, .055, .27), (0, .066, .31), bevel=.012, seg=3); cyl(G, 'gun', .0105, .3, (0, .07, .57), rot=(pi / 2, 0, 0), n=12); cyl(G, 'gun', .017, .06, (0, .07, .72), rot=(pi / 2, 0, 0), n=12); box(G, 'gun', (.026, .04, .2), (0, .06, -.17), bevel=.008); box(G, 'poly', (.04, .13, .15), (0, .035, -.3), bevel=.015, seg=3, taper=(1, .8)); [box(G, 'trim', (.024, .012, .014), (0, .102, -.06 + k * .024), bevel=0) for k in range(20)]; cyl(G, 'gun', .024, .11, (0, .138, .06), rot=(pi / 2, 0, 0), n=16); cyl(G, 'glass', .021, .112, (0, .138, .06), rot=(pi / 2, 0, 0), n=16); box(G, 'gun', (.02, .035, .05), (0, .115, .06), bevel=.004)
G = 'gun_shotgun'; box(G, 'gun', (.042, .066, .24), (0, .055, .04), bevel=.01, seg=3); cyl(G, 'gun', .014, .5, (0, .075, .4), rot=(pi / 2, 0, 0), n=14); cyl(G, 'gun', .0135, .42, (0, .043, .36), rot=(pi / 2, 0, 0), n=14); box(G, 'wood', (.05, .05, .18), (0, .045, .33), bevel=.016, seg=3); box(G, 'wood', (.036, .1, .05), (0, .0, -.09), rot=(.7, 0, 0), bevel=.014, seg=3); box(G, 'wood', (.04, .11, .26), (0, .01, -.24), rot=(.12, 0, 0), bevel=.016, seg=3, taper=(1, .92)); tube(G, 'gun', [(0, .022, .06), (0, -.012, .05), (0, -.012, .01), (0, .02, -.01)], .004, 6); box(G, 'trim', (.004, .01, .01), (0, .094, .64), bevel=0)
G = 'gun_launcher'; cyl(G, 'green', .058, .95, (0, .1, .1), rot=(pi / 2, 0, 0), n=20, bevel=.006); lathe(G, 'green', [(.058, 0), (.085, .12), (.078, .12), (.05, 0)], (0, .1, -.36), rot=(-pi / 2, 0, 0), n=20); cyl(G, 'trim', .064, .05, (0, .1, .55), rot=(pi / 2, 0, 0), n=20); box(G, 'poly', (.034, .11, .045), (0, -.005, 0), rot=(.2, 0, 0), bevel=.01); box(G, 'poly', (.034, .09, .04), (0, .0, .24), bevel=.01); box(G, 'gun', (.03, .1, .1), (-.07, .17, .12), bevel=.01); lathe(G, 'red', [(.0, .2), (.03, .1), (.045, 0), (.03, -.05)], (0, .1, .6), rot=(pi / 2, 0, 0), n=16)
G = 'gun_bat'; lathe(G, 'wood', [(0, -.1), (.02, -.1), (.022, -.085), (.013, -.07), (.013, .15), (.022, .4), (.032, .6), (.031, .72), (.018, .75), (0, .75)], rot=(pi / 2, 0, 0), n=14)
# a phone for calls and pictures
box('phone', 'gloss', (.075, .155, .009), (0, 0, 0), bevel=.004, seg=3); box('phone', 'neon', (.069, .148, .002), (0, 0, .005), bevel=0)

# ------------------------------------------------------------------ merge, AO bake, split by group, export
toY = Matrix.Rotation(pi / 2, 4, 'X')
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 1.2
NOAO = {'siglens', 'phone'}; whole = {}
for piece, obs in PIECES.items():
    if ONLY and piece not in ONLY: continue
    if piece == '_c' or not obs: continue
    bpy.ops.object.select_all(action='DESELECT')
    for ob in obs: ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH')
    if len(obs) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = piece; me = ob.data; me.transform(toY)
    for p in me.polygons: p.use_smooth = True
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(38); whole[piece] = ob
for ob in bpy.data.objects: ob.hide_render = True
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); floor = bpy.context.object; floor.name = '_floor'
for piece, ob in whole.items():
    me = ob.data; ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ao
    base = piece.split('_')[0]; lowest = min(v.co.z for v in me.vertices); floor.location.z = 0 if piece in CARS else lowest - .001; floor.hide_render = base in ('gun', 'phone', 'wheel', 'balcony', 'eyebrow', 'awning', 'boat', 'lightbar')
    vals = [1.0] * len(me.vertices)
    if piece not in NOAO:
        ob.hide_render = False; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        w.light_settings.distance = .06 if base == 'gun' else .3 if base == 'wheel' else 1.0
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); ob.hide_render = True; vals = [d.color[0] for d in me.color_attributes['AO'].data]
    me.color_attributes.remove(me.color_attributes['AO'])
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        c, r, m, g = SLOTS[NAMES[p.material_index]]; k = 1 if g in ('head', 'tail', 'neon') else 0
        for li in p.loop_indices:
            a = 1 if k else .22 + .78 * min(1, vals[me.loops[li].vertex_index]) ** 1.15; col.data[li].color = (c[0] * a, c[1] * a, c[2] * a, 1); uv.data[li].uv = (r, 1 - m)
if PREV:   # studio previews of the finished meshes
    import os
    os.makedirs(PREV, exist_ok=True); nt = w; w.use_nodes = True; sk = w.node_tree.nodes.new('ShaderNodeTexSky'); sk.sun_elevation = .5; sk.sun_rotation = 2.4; sk.sun_intensity = .35; w.node_tree.links.new(sk.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = .13
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60; sc.render.resolution_x, sc.render.resolution_y = 420, 300; sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Filmic'; floor.hide_render = False
    MATS[IX['paint']].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.55, .05, .1, 1)
    for piece, ob in whole.items():
        me = ob.data; vs = [v.co for v in me.vertices]; lo = Vector([min(v[i] for v in vs) for i in range(3)]); hi = Vector([max(v[i] for v in vs) for i in range(3)]); c = (lo + hi) / 2; R = (hi - lo).length / 2; floor.location.z = 0 if piece in CARS else lo.z - .001; ob.hide_render = False
        shown = [ob]
        if piece in CARS:
            K = CARS[piece]
            for z in (K['zr'], K['zf']):
                for s in (-1, 1):
                    q = whole.get('wheel_five')
                    if q: d = q.copy(); sc.collection.objects.link(d); d.hide_render = False; d.scale = (K['r'],) * 3; d.location = (s * K['track'], -z, K['r']); d.rotation_euler = (0, 0, 0 if s > 0 else pi); shown.append(d)
        for tag, dr in (('', Vector((.75, -.85, .36))),) + ((('_b', Vector((-.8, .8, .4))),) if piece in CARS else ()):
            dr = dr.normalized(); cam.location = c + dr * R * (4.6 if hi.z - lo.z > 5 else 3.3); cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.clip_end = 500; cam.data.clip_start = R * .02
            sc.render.filepath = os.path.join(PREV, piece + tag + '.png'); bpy.ops.render.render(write_still=True)
        for o in shown: o.hide_render = True
        for o in shown[1:]: bpy.data.objects.remove(o)
bpy.data.objects.remove(floor)
tris = {}
for piece, ob in whole.items():
    me = ob.data; groups = sorted({SLOTS[NAMES[p.material_index]][3] for p in me.polygons})
    for g in groups:
        d = ob.copy(); d.data = me.copy(); sc.collection.objects.link(d); d.name = d.data.name = piece + '-' + g; d.hide_render = False; bm = bmesh.new(); bm.from_mesh(d.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if SLOTS[NAMES[f.material_index]][3] != g], context='FACES'); bm.to_mesh(d.data); bm.free(); d.data.materials.clear(); tris[piece] = tris.get(piece, 0) + sum(len(p.vertices) - 2 for p in d.data.polygons)
for ob in list(bpy.data.objects):
    if '-' not in ob.name: bpy.data.objects.remove(ob)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_materials='NONE', export_normals=True, export_texcoords=True, export_colors=True, export_apply=True)
import json; print('SOLKIT', json.dumps(tris)); print('CARS', json.dumps(CARS)); print('SOLKIT total', sum(tris.values()))
