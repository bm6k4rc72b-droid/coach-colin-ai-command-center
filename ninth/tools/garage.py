# The garage: cars that begin as curves in code and are finished in Blender. Runs inside kit.py:
#   blender -b --factory-startup --python tools/kit.py -- garage assets/garage.bin        (SHOW=<dir> also saves pictures, wires included)
# 1 code: two shells (body, cabin), each a stack of rounded plans steered by a handful of curves.  2 Blender: arches cut out, glass, lamps, grilles, shut lines and lettering laid on the skin, then thinned for the road.
import bmesh
from mathutils.geometry import delaunay_2d_cdt
from math import sin, cos, pi, hypot, radians, tan
put('g_paint', (.5, .5, .5), .24, .25, 0, 1); put('g_glass', (.012, .016, .020), .05, 0, 0, 6); put('g_black', (.012, .012, .013), .42, .1); put('g_gloss', (.010, .010, .011), .14, .2); put('g_carbon', (.022, .023, .025), .32, .35); put('g_gap', (.004, .004, .004), .9); put('g_chrome', (.62, .63, .65), .13, 1); put('g_steel', (.30, .31, .33), .32, .9)
put('g_white', (.78, .78, .75), .30); put('g_cream', (.70, .62, .47), .35); put('g_orange', (.85, .20, .012), .32); put('g_red', (.55, .02, .015), .35); put('g_gold', (.60, .40, .13), .28, .9); put('g_tyre', (.014, .014, .015), .85); put('g_wall', (.68, .66, .60), .7); put('g_leather', (.23, .085, .035), .6); put('g_well', (.006, .006, .007), .95)
put('g_head', (1, .96, .88), .08, 0, 0, 3); put('g_tail', (.5, .012, .008), .12, 0, 0, 2); put('g_il', (.8, .28, .02), .15, 0, 0, 4); put('g_ir', (.8, .28, .02), .15, 0, 0, 5); put('g_bar', (.75, .92, 1), .1, 0, .7, 9); put('g_plate', (.62, .60, .42), .5); put('g_canvas', (.09, .075, .06), .95)
sg = lambda a: -1 if a < 0 else 1
def curve(K):   # a smooth line through a few points that never overshoots them
    x = np.array([k[0] for k in K], float); y = np.array([k[1] for k in K], float)
    if len(x) < 2: return lambda q: y[0]
    h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0] = d[0]; m[-1] = d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0: a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    def f(q):
        if q <= x[0]: return y[0]
        if q >= x[-1]: return y[-1]
        i = int(np.searchsorted(x, q) - 1); t = (q - x[i]) / h[i]; return float((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])
    return f
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
class Shell:
    """nose(z), tail(z): where it ends at a height. half(x, z): how wide. lo(x), hi(x): bottom and shoulder. mid(x): height along the spine."""
    def __init__(s, nose, tail, half, lo, hi, mid, nf=4, nr=4, p=7, top=None): s.nose, s.tail, s.half, s.lo, s.hi, s.mid, s.nf, s.nr, s.p, s.top = nose, tail, half, lo, hi, mid, nf, nr, p, top
    def k(s, x, z):
        a, b = s.nose(z), s.tail(z); c = (a + b) / 2; return (abs((x - c) / (a - c)), s.nf) if x > c else (abs((x - c) / (b - c)), s.nr)
    def Y(s, x, z): q, n = s.k(x, z); return s.half(x, z) * max(0, 1 - min(1, q) ** n) ** (1 / n)
    def X(s, y, z, front=1):
        a, b = s.nose(z), s.tail(z); c = (a + b) / 2; lo, hi = c, a if front else b
        for _ in range(26):
            m = (lo + hi) / 2
            if s.Y(m, z) > abs(y): lo = m
            else: hi = m
        return lo
    def Z(s, x, y):
        h = s.hi(x); q, n = s.k(x, h); g = min(1, (min(1, q) ** n + min(1, abs(y) / max(.05, s.half(x, h))) ** n) ** (1 / n)); return h + (s.mid(x) - h) * (1 - g ** s.p) + (s.top(x, y) * (1 - g ** 10) if s.top else 0)
    def at(s, face, a, b, side=1):
        if face == 'side': return Vector((a, side * s.Y(a, b), b))
        if face == 'top': return Vector((a, b, s.Z(a, b)))
        return Vector((s.X(a, b, face == 'front'), a, b))
    def on(s, face, a, b, off=0, side=1):
        e = .012; p = s.at(face, a, b, side)
        if not off: return p
        n = (s.at(face, a + e, b, side) - s.at(face, a - e, b, side)).cross(s.at(face, a, b + e, side) - s.at(face, a, b - e, side))
        if n.length < 1e-9: return p
        n.normalize(); out = Vector((0, side, 0)) if face == 'side' else Vector((0, 0, 1)) if face == 'top' else Vector((1 if face == 'front' else -1, 0, 0)); return p + n * (off * sg(n.dot(out)))
class Build:
    def __init__(s): s.bm = bmesh.new(); s.mats = []; s.lay = 0
    def m(s, n):
        if n not in s.mats: s.mats.append(n)
        return s.mats.index(n)
    def face(s, vs, mat, flip=0):
        if len({tuple(round(c, 5) for c in v.co) for v in vs}) < 3: return
        try: f = s.bm.faces.new(vs[::-1] if flip else vs); f.material_index = s.m(mat); f.smooth = True; return f
        except ValueError: return
    def grid(s, P, mat, wrap=0, flip=0):   # rows of points
        V = [[s.bm.verts.new(p) for p in r] for r in P]; n = len(P[0])
        for i in range(len(P) - 1):
            for j in range(n if wrap else n - 1): s.face([V[i][j], V[i][(j + 1) % n], V[i + 1][(j + 1) % n], V[i + 1][j]], mat, flip)
        return V
    # a patch laid on the skin: a flat outline, filled, bent onto the shell and given a small lip
    def patch(s, sh, face, poly, mat, off=.006, side=1, step=.075, rnd=0, lip=.012):
        if rnd: poly = rounded(poly, rnd)
        q = []
        for i, a in enumerate(poly):
            b = poly[(i + 1) % len(poly)]; n = max(1, int(hypot(b[0] - a[0], b[1] - a[1]) / step)); q += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
        xs, ys = [p[0] for p in q], [p[1] for p in q]; I = []; x = min(xs) + step / 2; C = np.array(q)
        while x < max(xs):
            y = min(ys) + step / 2
            while y < max(ys):
                if inside(x, y, q) and np.min(np.hypot(C[:, 0] - x, C[:, 1] - y)) > step * .45: I.append((x, y))
                y += step
            x += step
        vs, _, fs, *_r = delaunay_2d_cdt([Vector(p) for p in q + I], [(i, (i + 1) % len(q)) for i in range(len(q))], [], 1, 1e-6); V = [s.bm.verts.new(sh.on(face, v.x, v.y, off, side)) for v in vs]; out = Vector((0, side, 0)) if face == 'side' else Vector((0, 0, 1)) if face == 'top' else Vector((1 if face == 'front' else -1, 0, 0))
        for f in fs: c = [V[i] for i in f]; n = (c[1].co - c[0].co).cross(c[2].co - c[0].co); s.face(c, mat, n.dot(out) < 0)
        if lip:
            a = [s.bm.verts.new(sh.on(face, x, y, off, side)) for x, y in q]; b = [s.bm.verts.new(sh.on(face, x, y, off - lip, side)) for x, y in q]; cw = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q))) > 0; fl = cw ^ (side < 0 if face == 'side' else 0) ^ (face in ('side', 'rear') and 1 or 0)
            for i in range(len(q)): s.face([a[i], a[(i + 1) % len(q)], b[(i + 1) % len(q)], b[i]], mat, fl)
    def both(s, sh, poly, mat, **k): [s.patch(sh, 'side', poly, mat, side=q, **k) for q in (1, -1)]
    def pair(s, sh, face, poly, mat, **k): s.patch(sh, face, poly, mat, **k); s.patch(sh, face, [(-a, b) if face != 'top' else (a, -b) for a, b in poly][::-1], mat, **k)
    def line(s, sh, face, pts, w=.007, mat='g_gap', off=.006, side=1, step=.06):   # shut lines
        q = []
        for a, b in zip(pts, pts[1:]): n = max(1, int(hypot(b[0] - a[0], b[1] - a[1]) / step)); q += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
        q.append(pts[-1]); A, B = [], []
        for i, p in enumerate(q): u, v = q[max(0, i - 1)], q[min(len(q) - 1, i + 1)]; d = hypot(v[0] - u[0], v[1] - u[1]) or 1; nx, ny = -(v[1] - u[1]) / d * w / 2, (v[0] - u[0]) / d * w / 2; A.append(sh.on(face, p[0] + nx, p[1] + ny, off, side)); B.append(sh.on(face, p[0] - nx, p[1] - ny, off, side))
        out = Vector((0, side, 0)) if face == 'side' else Vector((0, 0, 1)) if face == 'top' else Vector((1 if face == 'front' else -1, 0, 0)); s.grid([A, B], mat, 0, (A[1] - A[0]).cross(B[0] - A[0]).dot(out) < 0)
    def lines(s, sh, pts, **k): [s.line(sh, 'side', pts, side=q, **k) for q in (1, -1)]
    def text(s, sh, face, word, x, y, size, mat, side=1, off=.013, slant=0):
        c = bpy.data.curves.new('t', 'FONT'); c.body = word; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.shear = slant; c.resolution_u = 2; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = o.to_mesh(); f = -side if face == 'side' else 1 if face == 'front' else -1
        out = Vector((0, side, 0)) if face == 'side' else Vector((0, 0, 1)) if face == 'top' else Vector((1 if face == 'front' else -1, 0, 0)); V = [s.bm.verts.new(sh.on(face, x - v.co.y if face == 'top' else x + v.co.x * f, y - v.co.x if face == 'top' else y + v.co.y, off, side)) for v in me.vertices]
        for p in me.polygons: q = [V[i] for i in p.vertices]; s.face(q, mat, (q[1].co - q[0].co).cross(q[2].co - q[0].co).dot(out) < 0)
        bpy.data.objects.remove(o)
    def box(s, c, d, mat, rot=(0, 0, 0), bev=.012, taper=1):
        import mathutils; R = mathutils.Euler([radians(a) for a in rot]).to_matrix(); b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for v in b.verts: k = taper if v.co.z > 0 else 1; v.co = Vector((v.co.x * d[0] * k, v.co.y * d[1] * k, v.co.z * d[2]))
        if bev: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bev, min(d) * .45), segments=2, profile=.6, affect='EDGES')
        s.merge(b, mat, lambda v: R @ v + Vector(c))
    def merge(s, b, mat, f):
        V = {v: s.bm.verts.new(f(v.co)) for v in b.verts}
        for q in b.faces: s.face([V[v] for v in q.verts], mat)
        b.free()
    def twin(s, c, d, mat, rot=(0, 0, 0), **k): s.box(c, d, mat, rot, **k); s.box((c[0], -c[1], c[2]), d, mat, (-rot[0], rot[1], -rot[2]), **k)
    def tube(s, pts, r, mat, n=10, cap=1):
        P = [Vector(p) for p in pts]; R = []
        for i, p in enumerate(P): d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); w = d.cross(u); k = r[i] if isinstance(r, (list, tuple)) else r; R.append([p + (u * cos(a) + w * sin(a)) * k for a in (2 * pi * j / n for j in range(n))])
        V = s.grid(R, mat, 1, 0)
        if cap: s.face(V[0], mat, 0); s.face(V[-1], mat, 1)
    def twotube(s, pts, r, mat, **k): s.tube(pts, r, mat, **k); s.tube([(a, -b, c) for a, b, c in pts], r, mat, **k)
    def lathe(s, prof, mat, n=28, y0=0, c=(0, 0)):   # profile: (across y, radius)
        mats = mat if isinstance(mat, list) else [mat] * (len(prof) - 1); R = [[Vector((c[0] + r * cos(a), y0 + y, c[1] + r * sin(a))) for a in (2 * pi * j / n for j in range(n))] for y, r in prof]
        for i in range(len(prof) - 1): s.grid(R[i:i + 2], mats[i], 1, 1)
    def outward(s):   # every separate piece shows its face to the world: solids by their volume, open shells by where their middle is
        s.bm.normal_update(); todo = set(s.bm.faces)
        while todo:
            f0 = todo.pop(); isl, st = [f0], [f0]
            while st:
                for e in st.pop().edges:
                    for g in e.link_faces:
                        if g in todo: todo.discard(g); isl.append(g); st.append(g)
            if len(isl) < 5: continue
            shut = all(len(e.link_faces) == 2 for f in isl for e in f.edges); c = sum((f.calc_center_median() for f in isl), Vector()) / len(isl)
            if shut:
                bmesh.ops.recalc_face_normals(s.bm, faces=isl); v = sum(f.calc_center_median().dot(f.normal) * f.calc_area() for f in isl)
            elif max(v.co.z for f in isl for v in f.verts) - min(v.co.z for f in isl for v in f.verts) > .3 and max(v.co.y for f in isl for v in f.verts) > .35 and min(v.co.y for f in isl for v in f.verts) < -.35: bmesh.ops.recalc_face_normals(s.bm, faces=isl); v = sum((f.calc_center_median() - c).dot(f.normal) * f.calc_area() for f in isl)
            else: continue
            if v < 0: bmesh.ops.reverse_faces(s.bm, faces=isl)
    def mesh(s, name, smooth=38, out=1):
        bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts[:], dist=.00001); out and s.outward()
        bmesh.ops.remove_doubles(s.bm, verts=s.bm.verts[:], dist=.0004); me = bpy.data.meshes.new(name); s.bm.to_mesh(me); [me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m)) for m in s.mats]; me.use_auto_smooth = True; me.auto_smooth_angle = radians(smooth); return me
def inside(x, y, q):
    c = 0
    for i in range(len(q)):
        a, b = q[i], q[i - 1]
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]: c ^= 1
    return c
def rounded(P, r, n=4):
    o = []
    for i, p in enumerate(P):
        a, b = P[i - 1], P[(i + 1) % len(P)]; da, db = hypot(a[0] - p[0], a[1] - p[1]), hypot(b[0] - p[0], b[1] - p[1]); ra, rb = min(r, da * .45), min(r, db * .45); A = (p[0] + (a[0] - p[0]) / da * ra, p[1] + (a[1] - p[1]) / da * ra); B = (p[0] + (b[0] - p[0]) / db * rb, p[1] + (b[1] - p[1]) / db * rb)
        for k in range(n + 1): t = k / n; o.append(((1 - t) ** 2 * A[0] + 2 * t * (1 - t) * p[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * p[1] + t * t * B[1]))
    return o
def skin(B, sh, mat, S=112, R=13, C=5, bottom=1, spine=.55):   # the shell itself as a closed mesh
    loop = []
    def plan(n):   # even steps round the car, a little closer at the corners
        z = sh.hi(0); P = []
        for i in range(801): a = pi * i / 800; c, d = cos(a), sin(a); f = sh.nf if c > 0 else sh.nr; q = abs(c) ** (2 / f); P.append((q if c > 0 else -q, abs(d) ** (2 / f)))
        L = [0]
        for a, b in zip(P, P[1:]): L.append(L[-1] + hypot((b[0] - a[0]) * 2.3, b[1] - a[1]))
        return [P[min(800, int(np.searchsorted(L, L[-1] * i / n)))] for i in range(n + 1)]
    H = plan(S // 2); full = [(a, b, 1) for a, b in H] + [(a, b, -1) for a, b in H[-2:0:-1]]
    def pt(a, b, sd, t):
        x = 0; z = .5
        for _ in range(7): z = sh.lo(x) + (sh.hi(x) - sh.lo(x)) * t; f, r = sh.nose(z), sh.tail(z); c = (f + r) / 2; x = c + a * (f - c if a > 0 else c - r)
        return Vector((x, sd * (sh.Y(x, z) if b > .02 else 0), z))
    rows = [[pt(a, b, sd, i / R) for a, b, sd in full] for i in range(R + 1)]; E = rows[-1]; xs = [p.x for p in E]; f, r = max(xs), min(xs)
    for i in range(1, C + 1):
        q = 1 - (1 - i / C) ** 1.35; row = []
        for p in E: tx = max(r + (f - r) * (1 - spine) / 2, min(f - (f - r) * (1 - spine) / 2, p.x)); x = p.x + (tx - p.x) * q; y = p.y * (1 - q); row.append(Vector((x, y, sh.Z(x, y))))
        rows.append(row)
    V = B.grid(rows, mat, 1, 1)
    if bottom: B.face(V[0], 'g_well', 0)
    return V
def cut(me, cutters):   # Blender's own solid cut
    o = bpy.data.objects.new('body', me); bpy.context.scene.collection.objects.link(o)
    area = sum(p.area for p in me.polygons)
    for c in cutters:   # one at a time, and never trust a cut that eats the car
        k = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(k)
        for solver, me_ in (('EXACT', 0), ('EXACT', 1), ('FAST', 0)):
            m = o.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = solver; m.object = k; m.use_self = bool(me_); bpy.context.view_layer.update(); t = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); a = sum(p.area for p in t.polygons); o.modifiers.clear()
            if area * .8 < a < area * 1.4 and a != area: o.data = t; area = a; break
        else: print('CUT FAILED')
    bpy.context.view_layer.update(); r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); [bpy.data.objects.remove(q) for q in list(bpy.context.scene.collection.objects)]; return r
def drum(x, z, r, y0, y1, mat='g_well'): b = Build(); b.lathe([(y0, .001), (y0, r), (y1, r), (y1, .001)], mat, 40, 0, (x, z)); bmesh.ops.recalc_face_normals(b.bm, faces=b.bm.faces[:]); return b.mesh('cut')
def block(c, d, mat='g_well', bev=.05): b = Build(); b.box(c, d, mat, bev=bev); bmesh.ops.recalc_face_normals(b.bm, faces=b.bm.faces[:]); return b.mesh('cut')
def wheel(kind, r, w):   # outer face towards +y
    B = Build(); h = w / 2; rr = r * (.74 if kind in ('ten', 'mesh', 'blade', 'star') else .64 if kind in ('steel', 'wire', 'cap') else .60); t = 'g_tyre'
    white = kind in ('wire', 'cap'); B.lathe([(-h * .9, rr), (-h, r * .90), (-h * .82, r * .985), (-h * .3, r), (h * .3, r), (h * .82, r * .985), (h, r * .92), (h * 1.0, r * .82), (h * .92, rr)], [t, t, t, t, t, t, 'g_wall' if white else t, t], 30)
    rim = dict(ten='g_steel', mesh='g_gold', blade='g_gloss', star='g_chrome', steel='g_white', wire='g_chrome', cap='g_chrome', off='g_black')[kind]; B.lathe([(h * .92, rr), (h * .98, rr * .97), (h * .86, rr * .93), (-h * .55, rr * .88)], rim, 30); B.lathe([(-h * .5, rr * .9), (-h * .5, .001)], 'g_well', 20); B.lathe([(-h * .1, .02), (-h * .1, rr * .72), (-h * .2, rr * .72)], 'g_steel', 24)
    def spokes(n, w0, w1, y0, y1, mat, tw=0, r0=.12):
        for i in range(n):
            a = 2 * pi * i / n; P = []
            for q, ww, y in ((r0, w0, y0), (.55, (w0 + w1) / 2, (y0 + y1) / 2 + .1 * h), (.95, w1, y1)):
                aa = a + tw * q; c, d = cos(aa), sin(aa); R = rr * q; P.append([Vector((c * R - d * ww * k, h * yy, d * R + c * ww * k)) for k, yy in ((-1, y - .32), (-.8, y), (.8, y), (1, y - .32))])
            B.grid(P, mat, 0, 0)
    hub = lambda y, q, mat, m2=None: B.lathe([(h * (y - .3), rr * q), (h * y, rr * q * .92), (h * (y + .08), rr * q * .5), (h * (y + .08), .001)], [mat, mat, m2 or mat], 16)
    if kind == 'ten': spokes(10, .016, .013, .72, .84, rim); hub(.72, .2, rim, 'g_black')
    elif kind == 'star': spokes(5, .042, .028, .55, .80, rim); hub(.6, .24, rim, 'g_black')
    elif kind == 'mesh': spokes(9, .012, .010, .74, .84, rim, .28); spokes(9, .012, .010, .74, .84, rim, -.28); hub(.74, .22, rim, 'g_chrome')
    elif kind == 'blade': spokes(6, .052, .026, .80, .88, rim, .34); spokes(6, .010, .010, .82, .90, 'g_orange', .34); hub(.8, .2, rim, 'g_white')
    elif kind == 'wire': [spokes(14, .004, .004, .7, y, rim, k) for y, k in ((.7, .35), (.25, -.35))]; hub(.95, .2, rim)
    elif kind == 'cap': B.lathe([(h * .8, rr * .95), (h * .92, rr * .8), (h * .72, rr * .55), (h * .94, rr * .34), (h * 1.02, .001)], [rim, 'g_red', rim, rim], 24)
    elif kind == 'steel': B.lathe([(h * .55, rr * .95), (h * .72, rr * .62), (h * .5, rr * .4), (h * .8, rr * .22), (h * .84, .001)], rim, 24); [B.lathe([(h * .7, .001), (h * .7, .026)], 'g_well', 8, 0, (cos(a) * rr * .74, sin(a) * rr * .74)) for a in (2 * pi * i / 8 for i in range(8))]
    else: spokes(6, .040, .034, .5, .8, 'g_steel'); hub(.62, .3, 'g_black', 'g_red')
    if kind == 'off':
        for i in range(26): a = 2 * pi * i / 26; [B.box((cos(a) * r * .995, yy * h, sin(a) * r * .995), (.03, h * .62, .055), t, (0, -a * 180 / pi, 14 * sg(yy)), bev=0) for yy in (-.55, .55)]
    bmesh.ops.recalc_face_normals(B.bm, faces=[f for f in B.bm.faces if f.material_index == B.m(t)]); return B.mesh('wheel_' + kind, out=0)
def basic(q):   # the two shells of one car from its handful of numbers
    F, Rr, r, ar = q['F'], q['R'], q['r'], q['ar']; W = q['W'] / 2; wd, tb = curve(q['plan']), curve(q['tuck']); hi, lo = curve(q['hi']), curve(q['lo']); fl = q.get('flare', (.03, .03))
    def half(x, z):
        t = (z - lo(x)) / max(.05, hi(x) - lo(x)); v = W * wd(x) * tb(t)
        for w, k in ((F, fl[0]), (Rr, fl[1])): d = hypot(x - w, (z - r) * .92); v += k * ss(ar + q.get('spread', .30), ar + .03, d) * ss(-.2, .1, z - lo(x) + .1)
        cr = q.get('crease')
        if cr: v += cr[1] * math.exp(-((t - cr[0]) / .10) ** 2) * ss(-2.4, -1.2, x) * (1 - .55 * ss(.4, 1.9, x))
        return v
    hb = q.get('haunch', (.03, .03)); pw = q.get('power', 0)
    def top(x, y): a = abs(y) / W; return sum(k * math.exp(-((x - w) / .46) ** 2) * math.exp(-((a - .78) / .24) ** 2) for w, k in ((F, hb[0]), (Rr, hb[1]))) + pw * ss(.42, .30, a) * ss(q['C'][0] - .1, q['C'][0] + .25, x) * ss(q['L'] / 2 - .15, q['L'] / 2 - .75, x)
    B = Shell(curve(q['nose']), curve(q['tail']), half, lo, hi, curve(q['mid']), q.get('nf', 5), q.get('nr', 5), q.get('p', 7), top)
    wf0, wf1, rr1, rr0, z0, zr, w0, w1 = q['C']; a = lambda z: min(1, max(0, (z - z0) / (zr - z0))); bow = q.get('bow', .05); gy = lambda x, z: (w0 + (w1 - w0) * a(z) ** 1.15) * (1 - q.get('pinch', .10) * ss(0, 1, (((wf1 + rr1) / 2 - x) / max(.1, (wf1 + rr1) / 2 - rr0))))
    C = Shell(lambda z: wf0 + (wf1 - wf0) * a(z) + bow * sin(pi * a(z)), lambda z: rr0 + (rr1 - rr0) * a(z) - bow * q.get('tailbow', .8) * sin(pi * a(z)), gy, lambda x: z0 - .10, curve(q.get('eave', [(rr1, zr - .045), ((wf1 + rr1) / 2, zr - .012), (wf1, zr - .05)])), curve(q.get('roof', [(rr1 - .1, zr - .005), ((wf1 + rr1) / 2 + .1, zr + .035), (wf1 + .05, zr - .02)])), q.get('cnf', 7), q.get('cnr', 6), q.get('cp', 5)); return B, C
def shell(q, B, C, extra=(), cabin=1, S=112):
    b = Build(); skin(b, B, 'g_paint', S, q.get('rows', 13)); me = b.mesh('hull'); y = q['W'] / 2; me = cut(me, [drum(x, q['r'] + .01, q['ar'], s * (y - .36) if s > 0 else -(y + .3), y + .3 if s > 0 else -(y - .36)) for x in (q['F'], q['R']) for s in (1, -1)] + list(extra)); D = Build(); D.mats = [m.name for m in me.materials]; D.bm.from_mesh(me)
    for f in D.bm.faces: f.smooth = True
    if cabin: skin(D, C, 'g_paint', 88, 9, 4, 0, .45)
    for x in (q['F'], q['R']):   # brakes that can be seen through the wheel, and the lip of the arch
        for s in (1, -1): D.box((x - .10, s * (q['T'] - .02), q['r'] + .10), (.10, .07, .15), q.get('cal', 'g_red'), (0, 35, 0), bev=.015)
        if q.get('lip', 1):
            for s in (1, -1):
                P = []; g = math.asin(max(-1, min(1, (B.lo(x) - q['r'] + .012) / q['ar'])))
                for i in range(25): a = g + (pi - 2 * g) * i / 24; P.append([B.on('side', x + cos(a) * (q['ar'] + d), q['r'] + .01 + sin(a) * (q['ar'] + d), o, s) for d, o in ((.0, -.03), (.002, .010), (.026, .010), (.034, -.002))])
                D.grid(P, q.get('lipm', 'g_paint'), 0, s < 0)
    return D
def glasshouse(D, C, q, mat='g_glass', gap=.055, pil=(), rear=1, bot=None, rearlow=None):
    wf0, wf1, rr1, rr0, z0, zr, w0, w1 = q['C']; lo = bot or z0 + .055; up = zr - q.get('header', .085); g = lambda z: (z - z0) / (zr - z0); nose = lambda z: C.nose(z); tail = lambda z: C.tail(z); ap, cp = q.get('apil', .13), q.get('cpil', .22)
    top = lambda x: C.hi(x) - q.get('eaveg', .045)
    if q.get('sideglass'): poly = q['sideglass']
    else:
        n = 7; A = [(nose(lo + (up - lo) * i / n) - ap - .02, lo + (up - lo) * i / n) for i in range(n + 1)]; x1, x0 = A[-1][0], tail(up) + cp; T = [(x1 + (x0 - x1) * i / 8, min(up, top(x1 + (x0 - x1) * i / 8))) for i in range(1, 8)]; Rr = [(tail(up - (up - lo) * i / n) + cp, up - (up - lo) * i / n) for i in range(n + 1)]; poly = [(a, min(b, top(a))) for a, b in A] + T + Rr
    D.both(C, poly, mat, off=.009, lip=.014)
    for x, w, m in pil: D.lines(C, [(x + q.get('pilrake', .02), lo), (x, min(up, top(x)))], w=w, mat=m, off=.013)
    k = lambda z, m: (C.half(nose(z) - .2, z)) * m
    for face, on in (('front', 1), ('rear', rear)):
        if not on: continue
        hz = up + .005 if face == 'front' else up - q.get('rearhead', .02); lz = lo - .02 if face == 'front' else lo + (rearlow or q.get('rearlow', .02)); wm = .86 if face == 'front' else q.get('rearwide', .78); P = [(-k(lz, wm), lz), (k(lz, wm), lz), (k((lz + hz) / 2, wm), (lz + hz) / 2), (k(hz, wm), hz), (0, hz + .02), (-k(hz, wm), hz), (-k((lz + hz) / 2, wm), (lz + hz) / 2)]; D.patch(C, face, P, mat, off=.009, rnd=.05, lip=.014)
    for y in (-.05, .42): D.line(C, 'front', [(y, lo - .03), (y - .42, lo + .05)], w=.018, mat='g_black', off=.020)
def mirrors(D, C, q, mat='g_paint', x=None, z=None): wf0, _, _, _, z0, *_ = q['C']; x = x or wf0 - .28; z = z or z0 + .10; y = C.Y(x, z); D.twin((x + .02, y + .075, z + .03), (.10, .17, .10), mat, (0, 0, -8), bev=.035); D.twin((x - .032, y + .078, z + .03), (.012, .145, .078), 'g_chrome', (0, 0, -8), bev=.004); D.twin((x + .03, y + .01, z - .015), (.05, .09, .025), 'g_black', (25, 0, 0), bev=.008)
def plates(D, B, q, z=.52, zf=None): D.patch(B, 'rear', [(-.16, z - .05), (.16, z - .05), (.16, z + .05), (-.16, z + .05)], 'g_plate', off=.012, rnd=.012); D.text(B, 'rear', q['plate'], 0, z, .072, 'g_gap', off=.015); zf and (D.patch(B, 'front', [(-.16, zf - .05), (.16, zf - .05), (.16, zf + .05), (-.16, zf + .05)], 'g_plate', off=.012, rnd=.012), D.text(B, 'front', q['plate'], 0, zf, .072, 'g_gap', off=.015))
def bars(D, sh, face, y0, y1, z0, z1, n, mat, w=.010, off=.012, up=0):
    for i in range(n): t = (i + .5) / n; D.line(sh, face, [(y0 + (y1 - y0) * t, z0), (y0 + (y1 - y0) * t, z1)] if up else [(y0, z0 + (z1 - z0) * t), (y1, z0 + (z1 - z0) * t)], w=w, mat=mat, off=off)
def handles(D, B, xs, z, mat='g_chrome'): [D.both(B, [(x - .10, z - .013), (x + .10, z - .013), (x + .10, z + .013), (x - .10, z + .013)], mat, off=.016, rnd=.013) for x in xs]
def slab(D, P, z0, z1, mat, up=None):   # a flat plan with thickness: splitters, wings, floors
    n = len(P); f = up or (lambda x, y: 0); a = [D.bm.verts.new((x, y, z0 + f(x, y))) for x, y in P]; b = [D.bm.verts.new((x, y, z1 + f(x, y))) for x, y in P]; cw = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)) > 0; D.face(a, mat, cw); D.face(b, mat, not cw); [D.face([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], mat, not cw) for i in range(n)]
def splitter(D, B, z, out=.07, back=.5, mat='g_carbon', t=.018, wide=.96): P = []; w = B.half(B.nose(z) - back, z) * wide; [P.append((B.X(w * k, z + .02, 1) + out, w * k * 1.02)) for k in np.linspace(-1, 1, 21)]; x = B.nose(z) - back; slab(D, [(x, -w)] + P + [(x, w)], z - t, z, mat)
def skirts(D, B, q, z, mat='g_carbon', out=.035): a, b = q['F'] - q['ar'] - .04, q['R'] + q['ar'] + .04; [slab(D, [(a, s * (B.Y(a, z + .05) + out)), (b, s * (B.Y(b, z + .05) + out)), (b, s * (B.Y(b, z + .05) - .15)), (a, s * (B.Y(a, z + .05) - .15))], z - .02, z + .012, mat) for s in (1, -1)]
def wing(D, x, z, w, chord, mat='g_carbon', base=.9, ends=1, post='g_steel', tilt=9, py=.42):
    n = 9; sec = [(chord * (.5 - i / n), .10 * chord * (sin(pi * (i / n) ** .6)) - .02 * chord) for i in range(n + 1)] + [(chord * (-.5 + i / n), -.05 * chord * sin(pi * (1 - i / n) ** .7) - .02 * chord) for i in range(1, n)]; c, s = cos(radians(tilt)), sin(radians(tilt)); rows = [[Vector((x + a * c + e * s, y, z - a * s + e * c)) for a, e in sec] for y in np.linspace(-w / 2, w / 2, 7)]; V = D.grid(rows, mat, 1, 0); D.face(V[0], mat, 0); D.face(V[-1], mat, 1)
    if ends: [D.box((x - .02, k * w / 2, z - .01), (chord * 1.25, .014, chord * .62), mat, bev=.006) for k in (1, -1)]
    [D.box((x + .05, k * py, (z + base) / 2 - .01), (.13, .016, z - base + .02), post, (0, -10, 0), bev=.005) for k in (1, -1)]
def lamps(D, B, face, poly, mat, frame='g_gloss', grow=.018, off=.009, **k): c = (sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)); D.pair(B, face, [(p[0] + sg(p[0] - c[0]) * grow, p[1] + sg(p[1] - c[1]) * grow) for p in poly], frame, off=off, **k); D.pair(B, face, poly, mat, off=off + .006, **k)
def disc(cy, cz, r, n=16): return [(cy + r * cos(2 * pi * i / n), cz + r * sin(2 * pi * i / n)) for i in range(n)]
def sidelamps(D, B, face, poly, **k): D.patch(B, face, poly, 'g_il', off=.016, **k); D.patch(B, face, [(-a, b) for a, b in poly][::-1], 'g_ir', off=.016, **k)
exec(compile(open(os.path.join(HERE, 'lineup.py')).read(), 'lineup.py', 'exec'), globals())
