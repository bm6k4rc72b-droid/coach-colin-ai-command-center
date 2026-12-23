# Every model in Cinderwild, built from code in headless Blender: original designs in a chunky, painted storybook style.
#   blender -b --factory-startup --python tools/models.py -- assets/models.bin [preview-dir [names]]
#   blender -b --factory-startup --python tools/models.py -- assets/colin.bin '' colin,w_light
# Game frame: x right (left hand is +x), y up, z forward, metres. Colours, painted edges and shade are baked per vertex.
import bpy, bmesh, sys, math, json, struct, gzip, os
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils import noise
A = sys.argv[sys.argv.index('--') + 1:]; OUT = A[0]; PREV = A[1] if len(A) > 1 else None; ONLY = A[2].split(',') if len(A) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
pi = math.pi; rng = np.random.default_rng(11); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
hexc = lambda h: np.array([((h >> s) & 255) / 255 for s in (16, 8, 0)]) ** 2.2
# ---------------------------------------------------------------- rigs
HUM = dict(hips=(0, .95, 0), spine=(0, 1.1, 0), chest=(0, 1.3, 0), neck=(0, 1.54, -.01), head=(0, 1.63, 0), uaL=(.235, 1.47, -.01), faL=(.35, 1.21, -.01), hdL=(.455, .96, .02), uaR=(-.235, 1.47, -.01), faR=(-.35, 1.21, -.01), hdR=(-.455, .96, .02), thL=(.115, .93, 0), shL=(.135, .5, .01), ftL=(.145, .09, -.02), thR=(-.115, .93, 0), shR=(-.135, .5, .01), ftR=(-.145, .09, -.02), cp1=(0, 1.42, -.17), cp2=(0, 1.02, -.24), cp3=(0, .62, -.28))
HPAR = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck', uaL='chest', faL='uaL', hdL='faL', uaR='chest', faR='uaR', hdR='faR', thL='hips', shL='thL', ftL='shL', thR='hips', shR='thR', ftR='shR', cp1='chest', cp2='cp1', cp3='cp2')
QUA = dict(hips=(0, 1.0, -.55), spine=(0, 1.06, -.15), chest=(0, 1.04, .35), neck=(0, 1.15, .62), head=(0, 1.32, .92), jaw=(0, 1.24, .98), tl1=(0, 1.05, -.78), tl2=(0, .95, -1.1), f1L=(.17, .92, .4), f2L=(.18, .52, .36), f3L=(.18, .12, .42), f1R=(-.17, .92, .4), f2R=(-.18, .52, .36), f3R=(-.18, .12, .42), b1L=(.17, .95, -.55), b2L=(.18, .55, -.48), b3L=(.18, .14, -.62), b1R=(-.17, .95, -.55), b2R=(-.18, .55, -.48), b3R=(-.18, .14, -.62))
QPAR = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck', jaw='head', tl1='hips', tl2='tl1', f1L='chest', f2L='f1L', f3L='f2L', f1R='chest', f2R='f1R', f3R='f2R', b1L='hips', b2L='b1L', b3L='b2L', b1R='hips', b2R='b1R', b3R='b2R')
MODELS = {}
class Mdl:
    def __init__(s, name, rig=None, par=None): s.name, s.parts, s.rig, s.par = name, [], dict(rig) if rig else None, par; s.b = list(rig) if rig else []; MODELS[name] = s
    def J(s, k): return np.array(s.rig[k], float)
    # one part: v, f, colour, mat=(rough, metal, glow, sway), bind = bone | [chain of bones] | None
    def add(s, v, f, col, bind=None, rough=.8, metal=0, glow=0, sway=0, flat=35, edge=.35, paint=.16, soft=None, ao=1):
        v = np.asarray(v, float); s.parts.append(dict(v=v, f=[list(map(int, q)) for q in f], col=hexc(col) if isinstance(col, int) else np.asarray(col, float), bind=bind, mat=(rough, metal, glow, sway), flat=flat, edge=edge, paint=paint, soft=soft, ao=ao)); return s
    def bm(s, bm, col, bind=None, bevel=0, seg=2, M=None, **k):
        if M is not None: bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .5], offset=bevel, segments=seg, affect='EDGES', profile=.6)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.index_update(); v = [tuple(q.co) for q in bm.verts]; f = [[q.index for q in g.verts] for g in bm.faces]; bm.free(); return s.add(v, f, col, bind, **k)
    def box(s, size, loc, col, rot=(0, 0, 0), bevel=.02, taper=(1, 1), jit=0, **k):   # taper: x, z scale at the top
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for q in bm.verts:
            if q.co.y > 0: q.co.x *= taper[0]; q.co.z *= taper[1]
            if jit: q.co += Vector(rng.uniform(-jit, jit, 3))
        return s.bm(bm, col, bevel=min(bevel, min(size) * .4), M=TRS(size, loc, rot), **k)
    def ico(s, r, loc, col, sub=2, rough_=0, freq=2, rot=(0, 0, 0), keep=None, **k):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); o = Vector(rng.uniform(0, 50, 3))
        if rough_:
            for q in bm.verts: q.co *= 1 + rough_ * noise.noise(q.co * freq + o)
        if keep: bmesh.ops.delete(bm, geom=[q for q in bm.verts if not keep(q.co)], context='VERTS')
        return s.bm(bm, col, M=TRS(r if hasattr(r, '__len__') else (r,) * 3, loc, rot), **k)
    def rock(s, size, loc, col, seed=0, cuts=9, rot=(0, 0, 0), bevel=.03, **k):   # a boulder: a ball sliced by planes
        R = np.random.default_rng(seed + 5); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=.62)
        for i in range(cuts):
            n = Vector(R.normal(size=3)).normalized(); g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * R.uniform(.34, .5), plane_no=n, clear_outer=True)
            bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
        bmesh.ops.dissolve_limit(bm, angle_limit=.2, verts=bm.verts, edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces)
        k.setdefault('flat', 24); k.setdefault('edge', .6); return s.bm(bm, col, bevel=0, M=TRS(size, loc, rot), **k)
    def lathe(s, prof, loc, col, n=18, rot=(0, 0, 0), sq=1, **k):   # prof [(radius, height)]; sq squashes z
        v, f = [], []
        for r, y in prof: v += [(r * math.cos(2 * pi * i / n), y, r * sq * math.sin(2 * pi * i / n)) for i in range(n)]
        for j in range(len(prof) - 1): f += [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for i in range(n)]
        if prof[0][0] > 1e-3: f.append(list(range(n)))
        if prof[-1][0] > 1e-3: f.append([(len(prof) - 1) * n + i for i in range(n)][::-1])
        M = TRS((1, 1, 1), loc, rot); return s.add([M @ Vector(q) for q in v], f, col, **k)
    def tube(s, pts, col, n=8, sq=1, twist=0, cap=True, jit=0, **k):   # pts [(x, y, z, r)]
        P = [Vector(q[:3]) for q in pts]; v, f = [], []; u = None
        for i, q in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            if u is None: a = Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0)); u = a.cross(d).normalized()
            else: u = (u - d * u.dot(d)).normalized()
            w = d.cross(u); r = pts[i][3]
            for j in range(n): t = 2 * pi * j / n + twist * i; rr = r * (1 + (rng.uniform(-jit, jit) if jit else 0)); v.append(q + u * math.cos(t) * rr + w * math.sin(t) * rr * sq)
        for i in range(len(P) - 1): f += [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for j in range(n)]
        if cap: f += [list(range(n))[::-1], [(len(P) - 1) * n + j for j in range(n)]]
        return s.add(v, f, col, **k)
    def rings(s, R, col, n=20, open_=None, pw=2.4, **k):   # R [(y, rx, rz, cx, cz)] superellipse sections; open_ = (centre angle, half width) gap
        v, f = [], []; a0, a1 = (open_[0] + open_[1], open_[0] + 2 * pi - open_[1]) if open_ else (0, 2 * pi); m = n if not open_ else n + 1
        for q in R:
            y, rx, rz = q[:3]; cx, cz = (q[3:5] if len(q) > 3 else (0, 0))
            for i in range(m): t = a0 + (a1 - a0) * i / n; c, z = math.cos(t), math.sin(t); v.append((cx + rx * math.copysign(abs(c) ** (2 / pw), c), y, cz + rz * math.copysign(abs(z) ** (2 / pw), z)))
        for j in range(len(R) - 1): f += [[j * m + i, (j + 1) * m + i, (j + 1) * m + (i + 1) % m, j * m + (i + 1) % m] for i in range(n)]
        if not open_ and k.pop('cap', True): f += [list(range(n)), [(len(R) - 1) * n + i for i in range(n)][::-1]]
        k.pop('cap', None); return s.add(v, f, col, **k)
    def sheet(s, fn, nu, nv, col, thick=.012, **k):   # fn(u, v) → point; a cloth or metal sheet with thickness
        P = np.array([[fn(i / nu, j / nv) for j in range(nv + 1)] for i in range(nu + 1)], float); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
        v = np.concatenate([(P + N * thick).reshape(-1, 3), P.reshape(-1, 3)]); m = nv + 1; o = (nu + 1) * m; f = []
        for i in range(nu):
            for j in range(nv): a, b, c, d = i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1; f += [[a, b, c, d], [o + d, o + c, o + b, o + a]]
        B = [i * m for i in range(nu + 1)] + [nu * m + j for j in range(1, m)] + [i * m + nv for i in range(nu - 1, -1, -1)] + [j for j in range(nv - 1, 0, -1)]
        f += [[B[q], o + B[q], o + B[(q + 1) % len(B)], B[(q + 1) % len(B)]] for q in range(len(B))]; return s.add(v, f, col, **k)
    def both(s, fn):   # run once per side: fn(sign, 'L' | 'R')
        for sg, S in ((1, 'L'), (-1, 'R')): fn(sg, S)
        return s
def TRS(size, loc, rot): return Matrix.Translation(loc) @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Diagonal((*size, 1))
# ---------------------------------------------------------------- people
SKIN, GOLD, STEEL, IRON, LEA, FUR, WOOD, BONE = 0xc98a62, 0xd6a24a, 0x9fb0bf, 0x4c5562, 0x6b4126, 0x8a7056, 0x7a4f2c, 0xd9ccaa
def limbs(m, arm=.062, leg=.09, sleeve=SKIN, trouser=0x4b4038, hand=SKIN, boot=LEA, glove=None, b=1.0, foot=1.0):
    def side(g, S):
        u, f, h = m.J('ua' + S), m.J('fa' + S), m.J('hd' + S); L = lambda a, c, t: tuple(a + (c - a) * t); r = arm * b
        m.tube([(g * .07, u[1] - .035, u[2], r * 1.25), (u[0] - g * .055, u[1] - .015, u[2], r * 1.42), (*L(u, f, .16), r * 1.36), (*L(u, f, .45), r * 1.22), (*L(u, f, .85), r * .95), (*f, r * .9), (*L(f, h, .28), r * 1.08), (*L(f, h, .7), r * .84), (*L(f, h, .97), r * .72)], sleeve, 12, bind=['ua' + S, 'fa' + S, 'hd' + S])
        d = (h - f) / np.linalg.norm(h - f); c = h + d * .05; gl = glove or hand; k = b ** .7
        m.box((.05 * k, .115 * k, .1 * k), tuple(c), gl, rot=(0, 0, g * .38), bevel=.02, bind='hd' + S)
        for i in range(4): z = (-.036 + .024 * i) * k; p = c + d * .05 * k + [0, 0, z]; q = p + np.array([-g * .012, -.045, 0]) * k; e = q + np.array([-g * .035, -.028, 0]) * k; m.tube([(*p, .0135 * k), (*q, .013 * k), (*e, .009 * k)], gl, 6, bind='hd' + S)
        p = c + np.array([-g * .01, .015, .055 * k]); m.tube([(*p, .015 * k), (*(p + np.array([-g * .015, -.035, .025]) * k), .014 * k), (*(p + np.array([-g * .035, -.06, .02]) * k), .01 * k)], gl, 6, bind='hd' + S)
        t, s, q = m.J('th' + S), m.J('sh' + S), m.J('ft' + S); r = leg * b
        m.tube([(*L(t, s, -.1), r * 1.08), (*L(t, s, .15), r * 1.12), (*L(t, s, .6), r * .9), (*s, r * .74), (*L(s, q, .3), r * .82), (*L(s, q, .75), r * .6), (*L(s, q, 1.0), r * .52)], trouser, 14, bind=['th' + S, 'sh' + S, 'ft' + S])
        if boot:
            k = foot; m.rings([(.52, .085 * b, .09 * b, q[0], q[2] + .01), (.5, .09 * b, .095 * b, q[0], q[2] + .01), (.3, .075 * b, .085 * b, q[0], q[2]), (.12, .062 * k, .075 * k, q[0], q[2] + .005)], boot, 14, bind=['sh' + S, 'ft' + S])
            m.sheet_ = None; v = [(-.055, 0, -.085), (.055, 0, -.085), (.075, 0, .09), (.05, 0, .19), (-.05, 0, .19), (-.075, 0, .09)]; bm = bmesh.new(); lo = [bm.verts.new((x * k + q[0], 0.0, z * k + q[2] + .03)) for x, _, z in v]; hi = [bm.verts.new((x * k * .82 + q[0], y, z * k * .88 + q[2] + .025)) for (x, _, z), y in zip(v, (.17, .17, .135, .075, .075, .135))]
            bm.faces.new(lo); bm.faces.new(hi[::-1]); [bm.faces.new((lo[i], hi[i], hi[(i + 1) % 6], lo[(i + 1) % 6])) for i in range(6)]; m.bm(bm, boot, bind='ft' + S, bevel=.02, seg=3)
            m.box((.17 * k, .025, .3 * k), (q[0], .0125, q[2] + .075), 0x2c211a, bind='ft' + S, bevel=.008)
    m.both(side)
def torso(m, col, b=1.0, w=1.0, hem=.86, chest=1.0, **k):
    m.rings([(hem, .165 * w * b, .125 * b), (.95, .17 * w * b, .125 * b), (1.05, .15 * w * b, .112 * b), (1.16, .16 * w * b, .118 * b), (1.3, .2 * w * b, .135 * chest * b), (1.42, .215 * w * b, .135 * b), (1.49, .175 * w * b, .115 * b), (1.535, .09 * b, .085 * b)], col, 22, bind=['hips', 'spine', 'chest', 'neck'], **k)
def skirt(m, col, y1=.42, flare=1.5, y0=.99, b=1.0, open_=None, folds=.06, rag=0, **k):
    n = 36; R = []; v, f = [], []; a0, w = (open_ if open_ else (0, 0)); a = [a0 + w + (2 * pi - 2 * w) * i / n for i in range(n + 1)]; N = 7
    for j in range(N + 1):
        t = j / N; y = y0 + (y1 - y0) * t; g = 1 + (flare - 1) * t ** .8
        for i, q in enumerate(a): e = 1 + folds * t * math.sin(q * 9 + 1); yy = y + (rag * t * (abs(math.sin(q * 5.3 + 2)) + .6 * abs(math.sin(q * 13))) if rag else 0); v.append((.178 * b * g * e * math.cos(q), yy, .138 * b * g * e * 1.08 * math.sin(q)))
    m_ = n + 1; o = len(v); v += [(x * .95, y, z * .95) for x, y, z in v]
    for j in range(N): f += [[j * m_ + i, (j) * m_ + i + 1, (j + 1) * m_ + i + 1, (j + 1) * m_ + i] for i in range(n)]
    f = [q[::-1] for q in f]; f += [[o + c for c in q[::-1]] for q in f]; f += [[N * m_ + i, N * m_ + i + 1, o + N * m_ + i + 1, o + N * m_ + i] for i in range(n)]
    m.add(v, f, col, bind='skirt', **k)
def cloak(m, col, y1=.3, w0=.2, w1=.42, rag=0, collar=True, z=0, trim=None, **k):
    def fn(u, v):
        a = (u - .5) * 2; y = 1.5 + (y1 - 1.5) * v; ww = w0 + (w1 - w0) * v ** .8; wrap = .12 * (1 - v) * a * a; fold = .022 * v * math.sin(a * 11 + v * 2)
        return (a * ww, y + (rag * v * abs(math.sin(a * 8 + 1)) if rag else 0) - .05 * a * a * (1 - v), -.145 - z - .13 * v + wrap + fold)
    m.sheet(fn, 20, 14, col, bind=['cp1', 'cp2', 'cp3'], **k)
    if trim: m.sheet(lambda u, v: tuple(np.array(fn(u, .95 + .05 * v)) + [0, 0, -.012]), 20, 1, trim, thick=.02, bind='cp3')
    if collar: m.tube([(.21, 1.47, -.05, .03), (.15, 1.53, .06, .035), (0, 1.5, .125, .03), (-.15, 1.53, .06, .035), (-.21, 1.47, -.05, .03), (-.12, 1.53, -.12, .045), (0, 1.55, -.14, .045), (.12, 1.53, -.12, .045), (.21, 1.47, -.05, .03)], col, 8, bind='chest', **k)
def face(m, col=SKIN, hair=None, eye=0x2a5a6a, brow=0x3a2415, beard=None, b=1.0, glow=0, jaw=1.0, nose=1.0, ears=1.0):
    m.lathe([(.055, -.1), (.058, .03)], (0, 1.56, -.005), col, 12, bind=['neck', 'head'])
    H = lambda y, rx, rz, z=0: (1.63 + y * b, rx * b, rz * b, 0, z * b)
    m.rings([H(-.035, .045 * jaw, .05, .035), H(-.015, .07 * jaw, .08, .02), H(.035, .088, .1, .008), H(.09, .098, .112, 0), H(.15, .103, .118, -.005), H(.2, .095, .11, -.008), H(.24, .065, .078, -.01), H(.262, .025, .03, -.01)], col, 20, bind='head', pw=2.2)
    m.box((.026 * nose, .05 * nose, .035 * nose), (0, 1.63 + .075 * b, .118 * b), col, rot=(.28, 0, 0), taper=(.6, .5), bevel=.009, bind='head')
    m.box((.05, .009, .012), (0, 1.63 + .022 * b, .103 * b), 0x7c3e34, bevel=.004, bind='head')
    def side(g, S):
        m.ico((.0185, .0165, .012), (g * .037 * b, 1.63 + .108 * b, .1 * b), 0xf3efe6 if not glow else eye, 2, bind='head', rough=.3, glow=glow, paint=0, edge=0); m.ico((.009, .011, .006), (g * .036 * b, 1.63 + .107 * b, .1115 * b), eye, 1, bind='head', rough=.2, glow=max(glow, .15), paint=0, edge=0)
        m.box((.05, .014, .018), (g * .039 * b, 1.63 + .137 * b, .105 * b), brow, rot=(0, g * .25, -g * .12), bevel=.005, bind='head')
        m.ico((.012, .032 * ears, .022), (g * .101 * b, 1.63 + .1 * b, 0), col, 1, bind='head')
    m.both(side)
    if beard:
        for i in range(9): a = (i - 4) * .3; m.tube([(math.sin(a) * .075, 1.65, .05 + math.cos(a) * .045, .028), (math.sin(a) * .068, 1.59, .07 + math.cos(a) * .045, .025), (math.sin(a) * .035, 1.5 - .03 * math.cos(a), .085 + math.cos(a) * .03, .006)], beard, 6, bind='head')
    if hair:
        m.ico((.124, .128, .138), (0, 1.79, -.014), hair, 3, rough_=.12, freq=3, keep=lambda c: c.y > -.25 - max(0, -c.z) * .7 and not (c.z > .5 and c.y < .3), bind='head')
        for i in range(11): a = pi * (.62 + i * .076) * 1 + pi / 2 * 0; a = pi * .12 + i / 10 * pi * .76; x, z = math.cos(a) * .1, -math.sin(a) * .11; m.tube([(x, 1.79, z, .03), (x * 1.12, 1.7, z * 1.12, .034), (x * 1.05, 1.61, z * 1.1, .012)], hair, 6, bind='head')
def hood(m, col, y=0, point=.06, deep=.0, **k):
    def fn(u, v):
        a = (u - .5) * 2 * (2.3 + .84 * v ** 1.5); r = .14 + .025 * math.sin(v * pi); yy = 1.55 + .4 * math.sin(v * pi / 2) ** .9 + y; s = max(0, math.cos(v * pi / 2)) ** .45
        return (math.sin(a) * r * max(s, .02) * (1 + .1 * (1 - v)), yy, -math.cos(a) * (r + .015) * max(s, .02) - .012 - point * v * v + deep * abs(a / 2.3) ** 4)
    m.sheet(fn, 22, 10, col, thick=.014, bind='head', **k)
def pauldron(m, S, g, col, r=.12, metal=.8, rough=.4, trim=None, tilt=.35, layers=2, bind=None):
    p = m.J('ua' + S)
    for i in range(layers): m.ico((r * (1 - .1 * i), r * .72 * (1 - .08 * i), r * 1.05 * (1 - .1 * i)), (p[0] + g * (.015 + .03 * i), p[1] + .035 - .055 * i, p[2]), col, 3, keep=lambda c: c.y > -.12, rot=(0, 0, -g * (tilt + .2 * i)), bind=bind or 'ua' + S, metal=metal, rough=rough)
    if trim: m.tube([(p[0] + g * .015 + math.cos(a) * r * 1.02 * math.cos(tilt), p[1] + .03 - g * math.cos(a) * r * math.sin(tilt) * 1.0, p[2] + math.sin(a) * r * 1.07, .012) for a in np.linspace(0, 2 * pi, 19)], trim, 6, cap=False, bind=bind or 'ua' + S, metal=.9, rough=.35)
def guard(m, k0, k1, t0, t1, r, col, bind, metal=.8, rough=.4, n=12, flare=1.15):
    a, c = m.J(k0), m.J(k1); m.tube([(*(a + (c - a) * t), r * q) for t, q in ((t0, flare), (t0 + .04, flare * .96), ((t0 + t1) / 2, 1.0), (t1, .84))], col, n, bind=bind, metal=metal, rough=rough)
def belt(m, col=LEA, buckle=GOLD, y=.985, b=1.0, pouch=True):
    m.rings([(y - .03, .182 * b, .14 * b), (y + .03, .178 * b, .137 * b)], col, 22, bind='hips', cap=False); m.rings([(y + .03, .17 * b, .13 * b), (y - .03, .17 * b, .13 * b)], col, 22, bind='hips', cap=False); m.box((.075, .07, .025), (0, y, .142 * b), buckle, bevel=.012, bind='hips', metal=.9, rough=.35)
    if pouch: m.box((.075, .085, .05), (.13 * b, y - .045, .095 * b), col, rot=(0, .6, 0), bevel=.018, bind='hips'); m.box((.07, .07, .05), (-.15 * b, y - .04, .06 * b), 0x51331f, rot=(0, -.9, 0), bevel=.018, bind='hips')
def heroW():
    m = Mdl('warden', HUM, HPAR); teal = 0x1f7f86; limbs(m, sleeve=0x3e4a58, trouser=0x3b3f4a, glove=0x4b3222, boot=0x4b3222, b=1.12); torso(m, 0x3e4a58, 1.08); face(m, hair=0x6a3a1c, brow=0x4a2814)
    m.rings([(1.06, .172, .13), (1.14, .19, .15), (1.27, .232, .178, 0, .006), (1.38, .24, .172), (1.47, .19, .135), (1.5, .13, .11)], STEEL, 26, bind=['spine', 'chest'], metal=.85, rough=.36); m.box((.022, .28, .02), (0, 1.27, .183), GOLD, bevel=.008, bind='chest', metal=.9, rough=.3, rot=(-.04, 0, 0))
    m.ico((.045, .05, .02), (0, 1.33, .19), teal, 2, bind='chest', rough=.2, glow=.5)
    for i in range(3): m.rings([(1.03 - i * .045, .186 + i * .009, .146 + i * .008), (.975 - i * .045, .196 + i * .01, .156 + i * .009)], STEEL, 24, bind='hips', metal=.85, rough=.4, cap=False)
    skirt(m, 0x2a4f5c, .52, 1.42, .97, 1.06); m.sheet(lambda u, v: ((u - .5) * (.17 + .05 * v), .95 - .5 * v - .03 * abs(u - .5), .165 + .06 * v), 6, 8, teal, bind='tabard'); m.sheet(lambda u, v: ((u - .5) * (.15 + .04 * v) * .5, .8 - .16 * v * (1 - abs(u - .5)), .196 + .02 * v), 4, 3, GOLD, bind='tabard'); belt(m, b=1.13, y=.99)
    m.both(lambda g, S: (pauldron(m, S, g, STEEL, .135, trim=GOLD), guard(m, 'fa' + S, 'hd' + S, .12, .88, .078, STEEL, 'fa' + S), guard(m, 'sh' + S, 'ft' + S, -.02, .8, .098, STEEL, 'sh' + S), m.ico((.066, .075, .05), (g * .135, .52, .075), STEEL, 2, bind='sh' + S, metal=.85, rough=.36), m.tube([(g * .135, .52, .08, .02), (g * .135, .53, .13, .022), (g * .135, .53, .142, .004)], GOLD, 8, bind='sh' + S, metal=.9, rough=.35)))
    m.tube([(*q, .016) for q in ((.12, 1.77, .0), (.105, 1.81, .08), (0, 1.825, .125), (-.105, 1.81, .08), (-.12, 1.77, .0))], GOLD, 8, bind='head', metal=.9, rough=.3); cloak(m, teal, trim=GOLD)
def heroR():
    m = Mdl('reaver', HUM, HPAR); red = 0x9c2f24; limbs(m, sleeve=SKIN, trouser=0x4a3527, boot=0x3d291b, b=1.2); torso(m, SKIN, 1.12, 1.03); face(m, hair=0xb5551f, beard=0xb5551f, brow=0x8a3c14, jaw=1.12)
    m.rings([(1.04, .176, .134), (1.2, .186, .145), (1.3, .226, .158), (1.36, .232, .155)], 0x5b3a24, 24, bind=['spine', 'chest'], cap=False); m.both(lambda g, S: m.sheet(lambda u, v: (g * (.17 - .2 * v) + (u - .5) * .06, 1.5 - .42 * v, .128 + .05 * math.sin(v * pi)), 3, 10, 0x3f2717, bind=['spine', 'chest']))
    for i in range(46): a = i / 46 * 2 * pi; j = i % 3; r = .2 + .03 * j; x, z = math.cos(a) * r, math.sin(a) * r * .72 - .02; m.tube([(x * .78, 1.55 - .02 * j, z * .78, .045), (x * 1.05, 1.5 - .025 * j, z * 1.12, .042), (x * 1.22, 1.41 - .03 * j, z * 1.32, .006)], [0x7a6048, 0x95795a, 0x5e4934][j], 5, bind='chest')
    skirt(m, red, .55, 1.4, .97, 1.13, open_=(pi / 2, .28)); belt(m, 0x3f2717, b=1.2, y=.98); m.sheet(lambda u, v: ((u - .5) * .2, .96 - .4 * v - .05 * math.sin(u * pi), .17 + .05 * v), 5, 7, 0x5b3a24, bind='tabard')
    m.both(lambda g, S: (guard(m, 'fa' + S, 'hd' + S, .15, .85, .083, 0x4a2f1d, 'fa' + S, 0, .8), [guard(m, 'fa' + S, 'hd' + S, t, t + .08, .09, GOLD, 'fa' + S, .9, .35, flare=1) for t in (.2, .7)], m.rings([(.56, .1, .108, g * .14, -.01), (.5, .118, .122, g * .14, -.01), (.44, .1, .1, g * .14, -.01)], 0x95795a, 14, bind='sh' + S)))
    p = m.J('uaR'); m.rock((.3, .22, .3), (p[0] - .03, p[1] + .04, p[2]), BONE, 3, 7, bind='uaR'); [m.tube([(p[0] - .04 - .03 * i, p[1] + .1, p[2] - .08 + .08 * i, .028), (p[0] - .09 - .03 * i, p[1] + .19, p[2] - .1 + .1 * i, .016), (p[0] - .1 - .03 * i, p[1] + .25, p[2] - .1 + .1 * i, .003)], BONE, 7, bind='uaR') for i in range(3)]
    for y in (.09, .06): m.box((.012, .05, .006), (.045, 1.63 + y, .108), red, bevel=.002, bind='head')
    cloak(m, 0x6e2a20, .55, .18, .3, rag=.12, collar=False)
def heroS():
    m = Mdl('seer', HUM, HPAR); vio, dk = 0x5a3b8f, 0x2e2550; limbs(m, sleeve=dk, trouser=dk, boot=0x3a2a3f, b=.92, arm=.06); torso(m, vio, .97, .96); face(m, col=0xb87a58, hair=0xd8d6e4, brow=0xb8b4c8, eye=0x7a5cff, glow=.6)
    skirt(m, vio, .09, 1.95, .99, 1.0, open_=(pi / 2, .22)); skirt(m, dk, .12, 1.7, .98, .98); belt(m, 0x7a5a2a, b=1.04, y=1.0, pouch=False); m.sheet(lambda u, v: ((u - .5) * (.12 + .05 * v), .97 - .72 * v, .155 + .12 * v), 5, 10, 0xd9a53f, bind='tabard')
    m.both(lambda g, S: m.tube([(*(m.J('fa' + S) + (m.J('hd' + S) - m.J('fa' + S)) * t), r) for t, r in ((-.2, .07), (.2, .078), (.6, .105), (.95, .14))], vio, 14, bind=['ua' + S, 'fa' + S], cap=False)); m.both(lambda g, S: m.tube([(*(m.J('fa' + S) + (m.J('hd' + S) - m.J('fa' + S)) * t), r) for t, r in ((.95, .142), (.6, .1), (.3, .06))], dk, 14, bind='fa' + S, cap=False))
    for j in range(3):
        for i in range(20): a = i / 20 * 2 * pi + j * .16; r = .15 + .05 * j; x, z = math.cos(a) * r, math.sin(a) * r * .75 - .01; m.sheet(lambda u, v, x=x, z=z, j=j, a=a: (x * (1 + .32 * v) - math.sin(a) * (u - .5) * .075 * math.sin(pi * (.15 + .8 * v)) * 1.6, 1.56 - .045 * j - .13 * v, z * (1 + .32 * v) + math.cos(a) * (u - .5) * .075 * math.sin(pi * (.15 + .8 * v)) * 1.6), 2, 4, [dk, vio, 0x8a6bd0][j], thick=.006, bind='chest')
    hood(m, vio, 0, .1); m.ico(.028, (0, 1.42, .175), 0x9a7cff, 2, bind='chest', glow=1.2, rough=.2); cloak(m, dk, .16, .17, .4, collar=False, trim=0xd9a53f)
def husk(name, tint, helm=False):
    m = Mdl(name, HUM, HPAR); sk = 0x8b9a86
    if not helm: limbs(m, sleeve=sk, trouser=0x4a4338, hand=sk, boot=None, b=.8); m.both(lambda g, S: m.box((.09, .07, .22), (g * .145, .035, .045), sk, bevel=.025, bind='ft' + S)); torso(m, tint, .9, .95); face(m, col=sk, eye=0x6fffe0, glow=1.6, brow=0x4c5748, jaw=.8, nose=.7); hood(m, tint, 0, .03); skirt(m, tint, .48, 1.35, .99, .95, rag=.16); belt(m, 0x4a3524, 0x6d6a5e, b=1.0); m.sheet(lambda u, v: ((u - .5) * .34, 1.5 - .3 * v + .04 * abs(math.sin(u * 14)) * v, .125 + .02 * v), 12, 4, 0x6d5b45, bind='chest'); cloak(m, tint, .7, .16, .24, rag=.25, collar=False)
    else:
        rust, dk = 0x6e6a68, 0x33343c; limbs(m, sleeve=dk, trouser=dk, glove=rust, boot=rust, b=1.12); torso(m, dk, 1.08); m.rings([(1.04, .178, .135), (1.26, .24, .185), (1.4, .235, .17), (1.49, .15, .12)], rust, 24, bind=['spine', 'chest'], metal=.75, rough=.55)
        m.rings([(1.56, .1, .11), (1.6, .125, .14, 0, .005), (1.72, .128, .148, 0, .005), (1.82, .112, .13), (1.88, .06, .07), (1.9, .01, .01)], rust, 20, bind='head', metal=.75, rough=.5); m.box((.19, .022, .05), (0, 1.735, .13), 0x101014, bevel=.004, bind='head'); m.both(lambda g, S: m.ico((.016, .009, .01), (g * .045, 1.735, .152), 0x6fffe0, 1, bind='head', glow=2.5)); m.box((.02, .3, .02), (0, 1.74, .15), rust, bevel=.006, bind='head', metal=.7)
        for i in range(7): z = .1 - i * .045; m.tube([(0, 1.87 - abs(i - 2) * .012, z, .02), (0, 1.99 - i * .012, z - .06, .022), (0, 2.02 - i * .03, z - .15, .004)], tint, 6, bind='head')
        skirt(m, tint, .4, 1.5, .98, 1.1, rag=.14); belt(m, 0x3a2a20, 0x6d6a5e, b=1.16); m.both(lambda g, S: (pauldron(m, S, g, rust, .15, .75, .55, layers=3), guard(m, 'fa' + S, 'hd' + S, .1, .9, .082, rust, 'fa' + S, .75, .55), guard(m, 'sh' + S, 'ft' + S, 0, .85, .1, rust, 'sh' + S, .75, .55))); cloak(m, tint, .42, .2, .38, rag=.22, collar=False)
def mudling():
    R = dict(HUM); m = Mdl('mudling', R, HPAR); g1, g2 = 0x5f8f4a, 0xc9c27a; limbs(m, sleeve=g1, trouser=g1, hand=g1, boot=None, b=.92, arm=.055); m.both(lambda g, S: (m.box((.15, .05, .26), (g * .16, .03, .07), g1, bevel=.022, taper=(.7, .8), bind='ft' + S), [m.tube([(g * .16 + d * .05, .03, .17, .022), (g * .16 + d * .075, .02, .26, .014)], g1, 6, bind='ft' + S) for d in (-1, 0, 1)]))
    m.rings([(.84, .17, .16), (.95, .22, .22, 0, .02), (1.08, .235, .24, 0, .03), (1.25, .22, .2, 0, .015), (1.4, .2, .15), (1.52, .1, .1)], g1, 22, bind=['hips', 'spine', 'chest', 'neck']); m.ico((.17, .23, .08), (0, 1.1, .2), g2, 3, bind=['hips', 'spine', 'chest'])
    m.ico((.24, .155, .21), (0, 1.68, .03), g1, 3, rough_=.06, bind='head'); m.ico((.225, .07, .19), (0, 1.605, .05), g2, 3, bind='head'); m.tube([(math.sin(a) * .226, 1.632 + .02 * abs(a), .045 + math.cos(a) * .2, .012) for a in np.linspace(-1.25, 1.25, 13)], 0x34502a, 6, bind='head')
    m.both(lambda g, S: (m.ico(.066, (g * .13, 1.8, .08), g1, 3, bind='head'), m.ico(.052, (g * .135, 1.812, .104), 0xf2c840, 2, bind='head', rough=.2, glow=.35), m.box((.012, .06, .014), (g * .14, 1.812, .152), 0x14100a, bevel=.005, bind='head'), m.sheet(lambda u, v: (g * (.2 + .2 * v), 1.7 + (u - .5) * .16 * (1 - v * .8) + .05 * v, -.03 - .05 * v), 4, 5, 0x7fae5a, bind='head'))); skirt(m, 0x7a5a34, .6, 1.5, .93, 1.2, rag=.1); belt(m, 0x4a3524, 0x8a6a3a, y=.95, b=1.35)
    m.sheet(lambda u, v: (.2 - .42 * v, 1.48 - .4 * v + (u - .5) * .07, .13 + .13 * math.sin(v * pi)), 3, 10, 0x7a5a34, bind=['spine', 'chest']); m.ico((.26, .06, .24), (0, 1.83, -.02), 0xb2884a, 2, keep=lambda c: c.y > -.2, rough_=.1, bind='head'); m.lathe([(.12, .0), (.09, .09), (.012, .15)], (0, 1.84, -.03), 0xb2884a, 12, bind='head')
def golem():
    m = Mdl('golem', HUM, HPAR); st, ic = 0x7788a0, 0x7fe6ff; sd = 40
    def B(size, loc, b, rot=(0, 0, 0)): nonlocal sd; sd += 1; m.rock(size, loc, st, sd, 9, rot, bind=b, rough=.9)
    B((.56, .4, .44), (0, .95, 0), 'hips'); B((.46, .36, .38), (0, 1.13, 0), 'spine'); B((.84, .6, .6), (0, 1.38, -.02), 'chest'); B((.32, .3, .34), (0, 1.72, .1), 'head'); m.both(lambda g, S: (m.ico((.035, .018, .03), (g * .06, 1.74, .25), ic, 1, bind='head', glow=3), B((.44, .42, .44), (g * .33, 1.5, 0), 'ua' + S), B((.26, .36, .27), (g * .4, 1.28, 0), 'ua' + S), B((.36, .46, .38), (g * .47, 1.02, .01), 'fa' + S), B((.36, .3, .4), (g * .54, .8, .04), 'hd' + S), B((.32, .46, .34), (g * .16, .72, 0), 'th' + S), B((.34, .46, .36), (g * .18, .34, .01), 'sh' + S), B((.36, .2, .46), (g * .19, .09, .05), 'ft' + S)))
    for i in range(9): a = rng.uniform(-1, 1); m.tube([(a * .3, 1.55, -.15, .05), (a * .42, 1.75 + rng.uniform(0, .12), -.3 - rng.uniform(0, .1), .035), (a * .47, 1.9 + rng.uniform(0, .15), -.38, .002)], ic, 5, bind='chest', glow=.7, rough=.15, flat=5)
    m.ico((.12, .16, .08), (0, 1.36, .25), ic, 1, bind='chest', glow=2.4, rough=.2, flat=5)
def folk(name, top, bot, hair, skin=SKIN, dress=False, hat=None, beard=None, apron=None, b=1.0):
    m = Mdl(name, HUM, HPAR); limbs(m, sleeve=top if not dress else 0xe8dcc2, trouser=bot, hand=skin, boot=0x4b3222, b=b * .97); torso(m, top, b, .95 if dress else 1); face(m, col=skin, hair=hair, beard=beard, brow=hair)
    skirt(m, bot if dress else top, .16 if dress else .66, 1.9 if dress else 1.3, .99, 1.0 * b); belt(m, b=1.06 * b, pouch=not dress)
    if apron: m.sheet(lambda u, v: ((u - .5) * (.2 + .16 * min(1, v * 2)), 1.38 - .85 * v, .14 + .035 * math.sin(min(1, v * 2) * pi) + .09 * max(0, v - .45)), 8, 12, apron, bind='apron')
    if hat: m.lathe([(.24, .0), (.235, .015), (.115, .03), (.105, .12), (.06, .15), (.01, .155)], (0, 1.79, -.01), hat, 22, rot=(-.08, 0, 0), bind='head'); m.lathe([(.119, .035), (.112, .065)], (0, 1.79, -.01), 0x8b2f2a, 22, rot=(-.08, 0, 0), bind='head')
    m.tube([(math.cos(a) * .12, 1.51 + .015 * math.sin(a * 3), math.sin(a) * .11, .03) for a in np.linspace(0, 2 * pi, 15)], [0xb8442f, 0x2f7f7a, 0xd6a24a][len(name) % 3], 8, cap=False, bind='chest')
def widow():
    R = dict(HUM, wgL=(.08, 1.42, -.14), wgR=(-.08, 1.42, -.14)); P = dict(HPAR, wgL='chest', wgR='chest'); m = Mdl('widow', R, P); a, b2, gl = 0x3b2a55, 0x8f7ab8, 0xffc56a; limbs(m, sleeve=0x2a2036, trouser=0x2a2036, hand=0xcfc3d8, boot=None, b=.82, arm=.055); torso(m, a, .9, .88)
    skirt(m, a, .03, 2.5, 1.0, .9, folds=.1, rag=.05); skirt(m, b2, .5, 1.75, 1.01, .93, folds=.08, rag=.2); m.lathe([(.045, -.1), (.045, .03)], (0, 1.56, 0), 0xcfc3d8, 12, bind='neck')
    m.rings([(1.58, .035, .04, 0, .04), (1.64, .07, .07, 0, .035), (1.74, .1, .1, 0, .01), (1.84, .09, .1), (1.91, .03, .04)], 0xe9e2d2, 20, bind='head', rough=.35); m.both(lambda g, S: (m.ico((.034, .02, .012), (g * .043, 1.735, .102), gl, 2, rot=(0, 0, g * .35), bind='head', glow=3), m.tube([(g * .04, 1.86, .06, .012), (g * .1, 2.0, .12, .009), (g * .22, 2.1, .1, .006), (g * .33, 2.08, .02, .003)], a, 6, bind='head'), [m.tube([(g * (.04 + .057 * i), 1.86 + .043 * i + .04 * (i > 1), .06 + .02 * i, .004), (g * (.075 + .06 * i), 1.99 + .03 * i, .02, .002)], b2, 4, bind='head') for i in range(5)]))
    m.ico((.15, .13, .15), (0, 1.8, -.05), a, 3, rough_=.2, freq=4, keep=lambda c: c.z < .35, bind='head')
    for i in range(30): t = i / 30 * 2 * pi; m.tube([(math.cos(t) * .1, 1.56, math.sin(t) * .09, .035), (math.cos(t) * .2, 1.55, math.sin(t) * .16, .034), (math.cos(t) * .28, 1.47, math.sin(t) * .22, .004)], [0xd9cfe8, b2][i % 2], 5, bind='chest')
    def wing(g, S):
        def w(u, v, lo=0): L = u; return (g * (.06 + 1.25 * L * (1 - .1 * lo)), 1.45 + (.75 * L - (1.05 * v * math.sin(pi * min(1, .12 + L * .95)) ** .7)) * (1 if not lo else -.55) - lo * .1, -.16 - .22 * L - .06 * math.sin(v * pi))
        for lo in (0, 1): m.sheet(lambda u, v: w(u, v, lo), 14, 10, [b2, a][lo], thick=.008, bind='wg' + S, paint=.5); c = w(.58, .42, lo); m.ico((.15, .15, .03), (c[0], c[1], c[2] - .02), gl, 2, bind='wg' + S, glow=1.3); m.ico((.075, .075, .05), (c[0], c[1], c[2] - .02), 0x2a1c30, 2, bind='wg' + S); m.tube([(*w(t, 0, lo), .022 - .016 * t) for t in np.linspace(0, 1, 9)], 0xd9cfe8, 6, bind='wg' + S)
    m.both(wing)
def rime():
    m = Mdl('rime', HUM, HPAR); ic, blu, fur = 0x9fe8ff, 0x3a5874, 0xcfd6dc; limbs(m, sleeve=0x7fa0b4, trouser=0x2c3a4a, hand=0x7fa0b4, boot=0x3a3f4a, b=1.42, foot=1.2); torso(m, blu, 1.35, 1.0); face(m, col=0x7fa0b4, eye=0xaef4ff, glow=2, brow=fur, beard=fur, jaw=1.15); skirt(m, 0x3a3f4a, .5, 1.45, .98, 1.38, rag=.12); belt(m, 0x33241a, 0x8a94a0, b=1.44, y=1.0)
    for i in range(60): a = i / 60 * 2 * pi; j = i % 4; r = .23 + .04 * j; x, z = math.cos(a) * r, math.sin(a) * r * .72 - .03; m.tube([(x * .75, 1.58 - .02 * j, z * .8, .055), (x * 1.08, 1.54 - .03 * j, z * 1.12, .05), (x * 1.3, 1.4 - .03 * j, z * 1.36, .006)], [fur, 0x9aa6b2, 0xe8eef2, 0x7f8c9a][j], 5, bind='chest')
    for i in range(16): a = rng.uniform(-1, 1); s = 1 if a > 0 else -1; q = (s * (.22 + .16 * abs(a)), 1.5, rng.uniform(-.16, .08)); h = rng.uniform(.16, .42); m.tube([(*q, .06), (q[0] + s * h * .35, q[1] + h * .7, q[2] - h * .25, .042), (q[0] + s * h * .5, q[1] + h, q[2] - h * .35, .002)], ic, 5, bind='chest', glow=.45, rough=.12, flat=5)
    for i in range(9): t = (i - 4) * .4; h = .2 + .12 * math.cos(t); m.tube([(math.sin(t) * .1, 1.82, math.cos(t) * .1 - .01, .026), (math.sin(t) * .13, 1.84 + h * .6, math.cos(t) * .11 - .03, .018), (math.sin(t) * .15, 1.85 + h, math.cos(t) * .11 - .05, .002)], ic, 5, bind='head', glow=.8, rough=.12, flat=5)
    m.both(lambda g, S: (guard(m, 'fa' + S, 'hd' + S, .08, .9, .125, 0x59687a, 'fa' + S, .7, .5), guard(m, 'sh' + S, 'ft' + S, 0, .8, .15, 0x59687a, 'sh' + S, .7, .5), pauldron(m, S, g, 0x59687a, .2, .7, .5, layers=3))); cloak(m, 0x4a5a6e, .3, .26, .46, rag=.2, collar=False, z=.06)
def toller():
    m = Mdl('toller', HUM, HPAR); br, dk, gl = 0xa8743a, 0x241c22, 0xff8a3a; limbs(m, sleeve=0x4a4046, trouser=dk, hand=0x9a8c86, boot=None, b=1.0, arm=.058); torso(m, dk, 1.1, 1.05); skirt(m, dk, .02, 2.2, 1.0, 1.1, folds=.12, rag=.1); skirt(m, 0x5a2226, .34, 1.7, 1.01, 1.13, rag=.25)
    m.lathe([(.265, -.02), (.255, .03), (.205, .1), (.17, .22), (.155, .34), (.12, .42), (.05, .455), (.045, .5)], (0, 1.6, .02), br, 28, bind='head', metal=.85, rough=.42); m.lathe([(.03, .3), (.2, .1), (.235, .0)], (0, 1.6, .02), 0x140c08, 28, bind='head'); m.lathe([(.27, .02), (.272, .05)], (0, 1.6, .02), GOLD, 28, bind='head', metal=.9, rough=.35)
    m.ico(.075, (0, 1.63, .03), gl, 2, bind='head', glow=4); m.tube([(0, 1.7, .03, .018), (0, 1.92, .03, .018)], gl, 6, bind='head', glow=2); m.tube([(.0 + .02 * math.sin(i * 2.3), 1.62 + i * .042, .24 - i * .0125 - max(0, i - 4) * .004, .008) for i in range(9)], gl, 5, bind='head', glow=3.5)
    m.tube([(math.cos(a) * .055, 2.12 + math.sin(a) * .055, .02, .02) for a in np.linspace(0, 2 * pi, 13)], br, 7, cap=False, bind='head', metal=.85, rough=.4)
    m.rings([(1.08, .18, .14), (1.26, .24, .175), (1.42, .24, .165), (1.5, .16, .12)], br, 24, bind=['spine', 'chest'], metal=.8, rough=.45); m.both(lambda g, S: (pauldron(m, S, g, br, .17, .85, .42, trim=GOLD, layers=3), guard(m, 'fa' + S, 'hd' + S, .1, .9, .085, br, 'fa' + S, .8, .45)))
    for k in range(4):
        for i in range(12): t = i / 11; a = -.9 + k * .6; x = .26 * math.cos(t * pi); m.tube([(x + math.cos(q) * .024, 1.42 - .13 * k - .16 * math.sin(t * pi) + math.sin(q) * .032 * (i % 2 or .4), .19 + .03 * math.sin(t * pi) + math.sin(q) * .025 * (not i % 2), .008) for q in np.linspace(0, 2 * pi, 8)], 0x3c3a42, 4, cap=False, bind='chest' if k < 2 else 'spine', metal=.8, rough=.45)
    belt(m, 0x3a2a20, GOLD, b=1.22, y=1.0, pouch=False); cloak(m, 0x5a2226, .08, .24, .55, rag=.2, collar=True)
# ---------------------------------------------------------------- beasts
def beast(name, col, belly, leg=.075, body=1.0, headr=1.0, furcol=None, eye=0xffd060, snout=1.0, hoof=0x2a2220, neck=.16, tail=True, glow=1.5):
    m = Mdl(name, QUA, QPAR); m.tube([(0, 1.02, -.82, .1 * body), (0, 1.03, -.7, .19 * body), (0, 1.0, -.45, .235 * body), (0, 1.0, -.1, .235 * body), (0, .99, .25, .275 * body), (0, 1.03, .5, .25 * body), (0, 1.13, .66, .17 * body)], col, 20, bind=['hips', 'spine', 'chest', 'neck'], sq=1.12)
    m.tube([(0, 1.05, .5, neck * 1.25), (0, 1.17, .68, neck), (0, 1.29, .86, neck * .85)], col, 16, bind=['chest', 'neck', 'head']); h = headr
    m.tube([(0, 1.35, .84, .1 * h), (0, 1.36, .92, .135 * h), (0, 1.33, 1.04, .12 * h), (0, 1.29, 1.04 + .12 * snout, .085 * h), (0, 1.27, 1.04 + .24 * snout, .068 * h), (0, 1.265, 1.04 + .28 * snout, .04 * h)], col, 16, bind='head'); m.tube([(0, 1.235, .98, .06 * h), (0, 1.215, 1.03 + .12 * snout, .05 * h), (0, 1.215, 1.03 + .22 * snout, .03 * h)], belly, 12, bind='jaw'); m.ico((.035 * h, .026 * h, .025), (0, 1.29, 1.04 + .275 * snout), 0x1a1414, 2, bind='head', rough=.3)
    def side(g, S):
        m.ico((.02 * h, .022 * h, .024 * h), (g * .088 * h, 1.385, 1.02), eye, 1, bind='head', glow=glow); m.tube([(g * .085 * h, 1.45, .9, .035 * h), (g * .13 * h, 1.54, .87, .028 * h), (g * .15 * h, 1.61, .84, .004)], col, 7, bind='head', sq=.5)
        for a, z in (('f', 1), ('b', 1.25)):
            p, q, r = m.J(a + '1' + S), m.J(a + '2' + S), m.J(a + '3' + S); m.tube([(*(p + [0, .06, 0]), leg * 1.7 * z), (*(p + (q - p) * .4), leg * 1.45 * z), (*(p + (q - p) * .85), leg * .98), (*q, leg * .88), (*(q + (r - q) * .4), leg * .72), (*r, leg * .62), (*(r - [0, .06, 0]), leg * .7)], col, 12, bind=[a + '1' + S, a + '2' + S, a + '3' + S]); m.box((leg * 1.75, .09, leg * 2.2), (r[0], .045, r[2] + .025), hoof, bevel=.025, taper=(.75, .7), bind=a + '3' + S)
    m.both(side)
    if tail: m.tube([(0, 1.08, -.8, .06), (0, 1.05, -.95, .055), (0, .97, -1.12, .07), (0, .84, -1.28, .05), (0, .74, -1.36, .006)], furcol or col, 10, bind=['tl1', 'tl2'])
    return m
def tufts(m, col, n, ring, L, r, bind, down=.4, back=.5):   # locks of fur or spikes set round a centre line
    for i in range(n):
        a = rng.uniform(-.25, pi + .25); t = rng.uniform(0, 1); c = ring(t); d = np.array([math.cos(a), math.sin(a), 0]); p = np.array(c[:3]) + d * c[3] * .85; q = p + d * L * .5 + [0, 0, -L * back * .5]; e = q + d * L * .25 + [0, -L * down * .4, -L * back]
        m.tube([(*p, r), (*q, r * .85), (*e, .003)], col[i % len(col)] if isinstance(col, list) else col, 5, bind=bind)
def beasts():
    m = beast('hound', 0x3f4436, 0x6a6a50, leg=.058, body=.78, headr=.9, eye=0xff7a3a, snout=1.15); [m.tube([(x, 1.18 - abs(x), z, .03), (x * 1.6, 1.36, z - .05, .018), (x * 1.9, 1.5, z - .14, .002)], 0x6b3a2a, 5, bind=b) for z, b in ((-.6, 'hips'), (-.4, 'hips'), (-.2, 'spine'), (0, 'spine'), (.2, 'chest'), (.4, 'chest')) for x in (-.09, .0, .09)]; tufts(m, [0x55603a, 0x3f4436], 34, lambda t: (0, 1.06 + .16 * t, .35 + .36 * t, .17), .2, .04, 'chest'); m.both(lambda g, S: [m.tube([(g * .045, 1.25, 1.2 + .05 * i, .011), (g * .045, 1.2, 1.21 + .05 * i, .002)], BONE, 5, bind='head') for i in range(3)])
    m = beast('strider', 0xc7a878, 0xeadfc4, leg=.056, body=.86, headr=.78, eye=0x203040, snout=1.25, hoof=0x3a2c22, neck=.12, glow=0); tufts(m, [0xf3ead2, 0xe2cfa6], 60, lambda t: (0, 1.02 + .3 * t, .42 + .46 * t, .15), .2, .035, ['chest', 'neck', 'head'], .9)
    def ant(g, S): m.tube([(g * .05, 1.45, .9, .024), (g * .16, 1.66, .84, .021), (g * .27, 1.86, .86, .017), (g * .25, 2.05, .95, .005)], 0x8a6a48, 8, bind='head'); m.tube([(g * .17, 1.67, .84, .016), (g * .3, 1.7, .94, .012), (g * .36, 1.8, 1.02, .003)], 0x8a6a48, 7, bind='head'); m.tube([(g * .26, 1.84, .86, .014), (g * .4, 1.95, .82, .003)], 0x8a6a48, 7, bind='head'); m.tube([(g * .3, 1.7, .94, .004), (g * .3, 1.6, .94, .004)], GOLD, 5, bind='head'); m.lathe([(.01, -.06), (.035, -.05), (.04, 0), (.03, .04), (.008, .055)], (g * .3, 1.57, .94), 0x66e0ff, 10, bind='head', glow=2.5)
    m.both(ant); m.rings([(1.2, .21, .3, 0, -.12), (1.16, .285, .34, 0, -.12), (.9, .29, .33, 0, -.12)], 0x1f7f86, 24, bind='spine', cap=False); m.box((.26, .08, .46), (0, 1.29, -.12), LEA, bevel=.035, bind='spine'); m.box((.24, .13, .07), (0, 1.35, -.34), LEA, bevel=.03, bind='spine'); m.box((.12, .12, .07), (0, 1.35, .1), LEA, bevel=.03, bind='spine'); m.tube([(math.cos(a) * .245, 1.0 + math.sin(a) * .27, .33, .018) for a in np.linspace(0, 2 * pi, 17)], LEA, 6, cap=False, bind='chest')
    m = beast('marrow', 0x4a3830, 0x7a5a48, leg=.12, body=1.42, headr=1.5, eye=0xffa030, snout=1.1, neck=.25, hoof=0x1c1614, glow=3); tufts(m, [0x2c211d, 0x4a3830, 0x6a4c3a], 150, lambda t: (0, 1.05 + .3 * t, .1 + .75 * t, .33), .42, .07, ['spine', 'chest', 'neck', 'head'], .7)
    for i in range(13): z = -.75 + i * .115; h = .2 + .3 * math.sin(i / 12 * pi); [m.tube([(x, 1.27, z, .045), (x * 2.2, 1.35 + h * .6, z - .06, .034), (x * 2.6, 1.38 + h, z - .2, .003)], BONE, 6, bind='hips' if z < -.4 else 'spine' if z < .1 else 'chest', rough=.6) for x in (-.13, .13)]
    def tusk(g, S): m.tube([(g * .11, 1.23, 1.2, .045), (g * .24, 1.2, 1.36, .042), (g * .3, 1.34, 1.52, .032), (g * .25, 1.52, 1.58, .003)], BONE, 9, bind='head', rough=.5); m.tube([(g * .12, 1.55, .92, .07), (g * .34, 1.68, .86, .062), (g * .52, 1.86, .98, .045), (g * .5, 2.05, 1.12, .004)], 0xb09a70, 9, bind='head', rough=.6); [m.tube([(g * (.29 + .0 * i), 1.18 - .1 * i, .3 - .16 * k, .022), (g * .36, 1.0 - .02 * i, .3 - .16 * k, .024), (g * .28, .82, .3 - .16 * k, .012)], BONE, 6, bind='chest' if k < 2 else 'spine') for i in (0,) for k in range(5)]
    m.both(tusk); [m.ico((.03, .1, .03), (g * .335, 1.0, .22 - .16 * k), 0xff7a20, 1, bind='chest' if k < 1 else 'spine', glow=2) for g in (1, -1) for k in range(4)]
# ---------------------------------------------------------------- weapons: grip at the origin, blade along +y
def blade(m, L, w, y0, col=STEEL, t=.022, curve=0, glow=0, fuller=True, tip=.8):
    N = 12; v, f = [], []
    for i in range(N + 1): u = i / N; y = y0 + L * u; q = w * (1 - .12 * u) * (1 if u < tip else max(.03, 1 - ((u - tip) / (1 - tip)) ** 1.6)); x = curve * u * u; v += [(x + q, y, 0), (x + q * .35, y, t * .5), (x - q * .35, y, t * .5), (x - q, y, 0), (x - q * .35, y, -t * .5), (x + q * .35, y, -t * .5)]
    for i in range(N): f += [[i * 6 + j, i * 6 + (j + 1) % 6, (i + 1) * 6 + (j + 1) % 6, (i + 1) * 6 + j] for j in range(6)]
    m.add(v, [q[::-1] for q in f] + [list(range(6)), [N * 6 + j for j in range(6)][::-1]], col, metal=.9, rough=.28, flat=12, glow=glow, edge=.1)
def hilt(m, L=.2, col=LEA, g=GOLD, w=.13, pom=.028): m.tube([(0, -L * .5, 0, .015), (0, L * .5, 0, .017)], col, 8); m.ico(pom, (0, -L * .5 - .015, 0), g, 2, metal=.9, rough=.35); m.tube([(-w, L * .5 + .03, 0, .008), (-w * .6, L * .5 + .012, 0, .018), (0, L * .5 + .01, 0, .024), (w * .6, L * .5 + .012, 0, .018), (w, L * .5 + .03, 0, .008)], g, 8, metal=.9, rough=.35)
def weapons():
    m = Mdl('w_sword'); hilt(m); blade(m, .82, .034, .11); m.ico((.018, .025, .02), (0, .11, 0), 0x3fd0d8, 1, glow=1)
    m = Mdl('w_great'); hilt(m, .36, 0x4a2a1c, IRON, .19, .04); blade(m, 1.35, .072, .2, 0x8c97a4, .035, tip=.86); m.tube([(0, .24, .012, .012), (0, 1.1, .012, .006)], 0xff8a3a, 5, glow=1.2); m.tube([(0, .24, -.012, .012), (0, 1.1, -.012, .006)], 0xff8a3a, 5, glow=1.2)
    m = Mdl('w_staff'); m.tube([(0, -.75, 0, .018), (.01, -.3, 0, .02), (-.01, .2, .01, .019), (.01, .7, 0, .024), (0, .85, 0, .03)], WOOD, 8, jit=.08); [m.tube([(0, .84, 0, .02), (math.cos(a) * .1, .95, math.sin(a) * .1, .016), (math.cos(a + .5) * .11, 1.08, math.sin(a + .5) * .11, .011), (math.cos(a + 1) * .04, 1.2, math.sin(a + 1) * .04, .003)], WOOD, 6) for a in (0, 2.1, 4.2)]; m.ico((.06, .08, .06), (0, 1.03, 0), 0x9a7cff, 1, glow=2.2, flat=5); m.lathe([(.027, .7), (.032, .72), (.027, .74)], (0, 0, 0), GOLD, 10, metal=.9, rough=.35)
    m = Mdl('w_cleaver'); hilt(m, .16, 0x3a2a20, 0x5a564e, .05, .02); m.box((.12, .5, .014), (.035, .36, 0), 0x77736c, bevel=.006, taper=(1.25, 1), metal=.7, rough=.6)
    m = Mdl('w_spear'); m.tube([(0, -.8, 0, .014), (0, 1.0, 0, .016)], WOOD, 7); blade(m, .3, .042, 1.0, 0x9a958a, .02, tip=.3); m.tube([(0, .98, 0, .024), (0, 1.03, 0, .02)], 0xa8442f, 8)
    m = Mdl('w_bow'); m.tube([(0, -.55, -.12, .008), (0, -.42, .02, .014), (0, -.15, .05, .018), (0, .15, .05, .018), (0, .42, .02, .014), (0, .55, -.12, .008)], WOOD, 7); m.tube([(0, -.55, -.12, .003), (0, .55, -.12, .003)], 0xe8dcc2, 4)
    m = Mdl('w_scythe'); m.tube([(0, -.9, 0, .017), (.04, -.2, 0, .018), (-.02, .5, 0, .017), (.02, 1.05, 0, .02)], 0x2e2436, 8); N = 14; P = [(-1.0 * math.sin(t * 1.5), 1.02 + .3 * math.sin(t * pi * .9), .1 * (1 - t) ** .7 + .004) for t in np.linspace(0, 1, N)]; v = []; [v.extend([(x, y, 0), (x, y - w * .6, .012), (x, y - w * 1.6, 0), (x, y - w * .6, -.012)]) for x, y, w in P]; m.add(v, [[i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + (j + 1) % 4, i * 4 + (j + 1) % 4] for i in range(N - 1) for j in range(4)], 0xcfc3e8, metal=.8, rough=.25, flat=10); m.lathe([(.01, -.1), (.05, -.08), (.055, 0), (.04, .05), (.01, .07)], (.09, .9, 0), 0xffc56a, 10, glow=2.5); m.tube([(.02, 1.04, 0, .006), (.09, .98, 0, .006)], GOLD, 5)
    m = Mdl('w_maul'); m.tube([(0, -.5, 0, .024), (0, .95, 0, .026)], 0x4a3a30, 8); m.rock((.5, .42, .42), (0, 1.05, 0), 0x59687a, 77, 8); [m.tube([(x * .16, 1.05 + y * .1, z * .12, .07), (x * .32, 1.05 + y * .22, z * .22, .045), (x * .44, 1.05 + y * .3, z * .3, .003)], 0x9fe8ff, 5, glow=.5, rough=.12, flat=5) for x, y, z in ((1, .4, .2), (1, -.5, -.3), (-1, .3, -.4), (-1, -.4, .3), (.2, 1.2, .1), (.6, .8, -.8))]
    m = Mdl('w_toll'); m.tube([(0, -.55, 0, .022), (0, .95, 0, .024)], 0x3c2a22, 8); m.lathe([(.05, .9), (.17, .98), (.22, 1.1), (.19, 1.24), (.08, 1.34), (.03, 1.42)], (0, 0, 0), 0xa8743a, 18, metal=.85, rough=.4); m.lathe([(.226, 1.08), (.232, 1.1), (.226, 1.12)], (0, 0, 0), GOLD, 18, metal=.9, rough=.35); [m.tube([(math.cos(a) * .18, 1.0, math.sin(a) * .18, .008), (math.cos(a + .2) * .215, 1.14, math.sin(a + .2) * .215, .009), (math.cos(a) * .14, 1.3, math.sin(a) * .14, .004)], 0xff8a3a, 5, glow=3) for a in (0, 1.6, 3.1, 4.7)]
    m = Mdl('w_shield')
    def sh(u, v): a = (u - .5) * 2; y = .34 - .78 * v; w = .27 * (1 if v < .45 else math.cos((v - .45) / .55 * pi / 2) ** .7 + .02); return (a * w, y + .03 * (1 - a * a) * (1 - v), .05 - .07 * a * a)
    m.sheet(sh, 12, 14, 0x1f7f86, .02, metal=.2, rough=.5); E = [sh(u, 0) for u in np.linspace(0, 1, 9)] + [sh(1, v) for v in np.linspace(.08, 1, 12)] + [sh(0, v) for v in np.linspace(1, .0, 13)]; m.tube([(x, y, z + .01, .016) for x, y, z in E], GOLD, 7, cap=False, metal=.9, rough=.35); m.lathe([(.075, 0), (.06, .03), (.02, .05)], (0, 0, .06), GOLD, 14, rot=(pi / 2, 0, 0), metal=.9, rough=.35); [m.sheet(lambda u, v, a=a: (math.cos(a + (u - .5) * .3 * (1 - v)) * (.08 + .13 * v), math.sin(a + (u - .5) * .3 * (1 - v)) * (.08 + .13 * v) + .0, .075 - .02 * v), 2, 3, GOLD, .008, metal=.9, rough=.35) for a in np.arange(8) * pi / 4 + pi / 8]
# ---------------------------------------------------------------- the land
def canopy(m, C, cols, leaf=.34, dens=95, sway=.6, glow=0):   # C [(x, y, z, r)]: painted clumps with leaf tufts on their skins
    cen = np.mean([c[:3] for c in C], 0) - [0, .8, 0]
    for x, y, z, r in C: m.ico((r, r * .82, r), (x, y, z), cols[0], 2, rough_=.28, freq=1.7, sway=sway, soft=cen, paint=.55, edge=.2, glow=glow * .4, flat=180)
    v, f = [], []
    for x, y, z, r in C:
        for i in range(int(dens * r)):
            d = rng.normal(size=3); d /= np.linalg.norm(d); d[1] = d[1] * .8 + .12; p = np.array([x, y, z]) + d * [r, r * .82, r] * rng.uniform(.95, 1.12); a = np.cross(d, rng.normal(size=3)); a /= np.linalg.norm(a); b = np.cross(d, a); s = leaf * rng.uniform(.6, 1.2); t = a * .75 + d * .4 + [0, -.25, 0]; o = len(v)
            v += [tuple(p - a * s * .5), tuple(p + b * s * .32 + d * s * .08), tuple(p + t * s), tuple(p - b * s * .32 + d * s * .08)]; f += [[o, o + 1, o + 2, o + 3]]
    for i in range(len(cols)): sel = [q for j, q in enumerate(f) if j % len(cols) == i]; ids = sorted({a for q in sel for a in q}); mp = {a: k for k, a in enumerate(ids)}; m.add([v[a] for a in ids], [[mp[a] for a in q] for q in sel], cols[i], sway=sway, soft=cen, paint=.45, edge=0, glow=glow, ao=0)
def trunk(m, pts, col, n=9, roots=5, R=.5, **k):
    m.tube(pts, col, n, jit=.13, edge=.6, **k); x, y, z, r = pts[0]
    for i in range(roots): a = i / roots * 2 * pi + rng.uniform(-.2, .2); m.tube([(x + math.cos(a) * r * .5, y + r * 1.5, z + math.sin(a) * r * .5, r * .5), (x + math.cos(a) * r * 1.3, y + r * .45, z + math.sin(a) * r * 1.3, r * .36), (x + math.cos(a) * r * R * 5, y - .15, z + math.sin(a) * r * R * 5, r * .1)], col, 6, edge=.6)
def nature():
    for n, cols, s in (('oak', [0x5f9a2e, 0x86b93c, 0xb5cc48], 1), ('gold', [0xc77a1e, 0xe8a52e, 0xf4cb52], 2)):
        m = Mdl('t_' + n); R = np.random.default_rng(s); trunk(m, [(0, -.3, 0, .5), (.05, 1.0, .05, .36), (.2, 2.4, 0, .3), (.05, 3.9, .1, .24), (.1, 5.2, 0, .12)], 0x6b4a30); br = [(2.0, 4.6, .4), (-1.9, 4.9, .7), (.4, 5.0, -2.0), (-.5, 4.4, 1.9), (.1, 6.3, 0)]; [m.tube([(.1, 2.9 + .25 * i, .05, .17), (x * .5, 3.7 + .15 * i, z * .5, .13), (x * .9, y - .2, z * .9, .06)], 0x6b4a30, 7, edge=.6) for i, (x, y, z) in enumerate(br)]
        canopy(m, [(x * 1.05, y + .4, z * 1.05, 1.65) for x, y, z in br] + [(1.0, 5.9, 1.2, 1.4), (-1.1, 6.1, -.8, 1.45), (0, 5.2, 0, 1.7)], cols)
    m = Mdl('t_dusk'); trunk(m, [(0, -.3, 0, .55), (.35, 1.2, .1, .38), (-.2, 3.0, .25, .32), (.4, 5.0, -.1, .27), (.1, 7.2, .1, .22), (.5, 9.0, 0, .1)], 0x3d3452, roots=7, R=.7); br = [(2.6, 7.8, .5), (-2.3, 8.3, .8), (.6, 8.8, -2.5), (-.4, 7.6, 2.5), (.5, 9.9, 0)]; [m.tube([(.2, 5.6 + .5 * i, 0, .16), (x * .5, 7.0 + .3 * i, z * .5, .12), (x, y, z, .05)], 0x3d3452, 7) for i, (x, y, z) in enumerate(br)]; canopy(m, [(x, y + .2, z, 1.75) for x, y, z in br], [0x5b3f9a, 0x8a55b8, 0x3f6aa8], .42)
    for i in range(20): a = rng.uniform(0, 2 * pi); r = rng.uniform(1.2, 3.4); y = 7.2 + rng.uniform(-.4, .6); L = rng.uniform(1.2, 2.6); x, z = math.cos(a) * r, math.sin(a) * r; m.tube([(x, y, z, .02), (x + .1, y - L * .5, z, .016), (x, y - L, z, .01)], 0x5a4a80, 4, sway=.8); m.ico((.07, .1, .07), (x, y - L, z), 0x7fe8ff, 1, glow=2.2, sway=.8, flat=5)
    m = Mdl('t_pine'); trunk(m, [(0, -.3, 0, .36), (0, 2, 0, .26), (.05, 6, 0, .14), (0, 8.6, 0, .04)], 0x5a4234, roots=4)
    for j in range(8):
        y = 1.7 + j * .95; R = 2.25 * (1 - j / 9.2) + .15; n = 11 - j // 2
        for i in range(n):
            a = i / n * 2 * pi + j * .5; c, s_ = math.cos(a), math.sin(a); W = R * .4; m.sheet(lambda u, v: (c * R * v - s_ * (u - .5) * W * math.sin(pi * (.22 + .74 * v)) * 1.7, y + .55 - .8 * v ** 1.3 * (R / 2.2 + .35) - .1 * abs(u - .5), s_ * R * v + c * (u - .5) * W * math.sin(pi * (.22 + .74 * v)) * 1.7), 2, 4, 0x2f5f5a if j % 2 else 0x3a6f62, .05, sway=.3, paint=.4); m.sheet(lambda u, v: (c * R * (.12 + .74 * v) - s_ * (u - .5) * W * math.sin(pi * (.25 + .7 * v)) * 1.35, y + .64 - .8 * (.12 + .74 * v) ** 1.3 * (R / 2.2 + .35), s_ * R * (.12 + .74 * v) + c * (u - .5) * W * math.sin(pi * (.25 + .7 * v)) * 1.35), 2, 3, 0xe6f1f7, .06, sway=.3, rough=.5)
    for n, cl, tr, C in (('oak', 0x7fae38, 0x6b4a30, [(2, 5, .4, 1.8), (-1.9, 5.2, .7, 1.8), (.3, 5.4, -2, 1.8), (-.4, 4.9, 1.9, 1.8), (.1, 6.7, 0, 1.9)]), ('gold', 0xe0982a, 0x6b4a30, [(2, 5, .4, 1.8), (-1.9, 5.2, .7, 1.8), (.3, 5.4, -2, 1.8), (-.4, 4.9, 1.9, 1.8), (.1, 6.7, 0, 1.9)]), ('dusk', 0x6b4aa4, 0x3d3452, [(2.6, 8, .5, 1.9), (-2.3, 8.5, .8, 1.9), (.6, 9, -2.5, 1.9), (-.4, 7.8, 2.5, 1.9), (.5, 10.1, 0, 1.8)])):
        m = Mdl('l_' + n); m.tube([(0, -.3, 0, .45), (.1, C[0][1], 0, .2)], tr, 5); [m.ico((r, r * .85, r), (x, y, z), cl, 1, rough_=.25, soft=np.array([0, 5, 0]), paint=.7, flat=180, edge=0) for x, y, z, r in C]
    m = Mdl('l_pine'); m.tube([(0, -.3, 0, .3), (0, 2, 0, .22)], 0x5a4234, 5); [m.lathe([(2.3 * (1 - j / 5.4), 1.3 + j * 1.55), (1.5 * (1 - j / 5.4), 2.1 + j * 1.55), (.02, 3.9 + j * 1.45)], (0, 0, 0), 0xb9cdd2 if k else 0x3a6f62, 9, paint=.5) for j in range(5) for k in (0,)]; [m.lathe([(1.75 * (1 - j / 5.4), 2.0 + j * 1.55), (.03, 4.0 + j * 1.45)], (0, 0, 0), 0xdfeaf0, 9, paint=.3) for j in range(5)]
    for i, (S, col) in enumerate((((2.6, 2, 2.2), 0x8a8478), ((1.4, 1.1, 1.5), 0x968f80), ((3.4, 4.6, 2.8), 0x7d7a78))): m = Mdl(f'rock{i}'); m.rock(S, (0, S[1] * .3, 0), col, i + 3, 13); m.rock((S[0] * .5, S[1] * .5, S[2] * .55), (S[0] * .42, S[1] * .12, S[2] * .2), col, i + 13, 10)
    m = Mdl('crystal'); [m.tube([(x, -.2, z, .22 * h), (x * 1.5, .8 * h, z * 1.5, .25 * h), (x * 2, 1.9 * h, z * 2, .003)], 0x7fd8ff, 6, glow=.7, rough=.1, flat=5) for x, z, h in ((0, 0, 1), (.3, .1, .6), (-.28, .15, .7), (.05, -.3, .55), (-.1, .35, .4))]
    m = Mdl('shroom'); m.lathe([(.55, -.2), (.42, .3), (.32, 1.4), (.28, 2.8), (.36, 3.3)], (0, 0, 0), 0xcfc0d8, 14, paint=.4); m.lathe([(.3, 3.05), (1.7, 3.0), (2.05, 3.12), (1.9, 3.6), (1.35, 4.1), (.6, 4.4), (.01, 4.48)], (0, 0, 0), 0x3f8fa8, 22, paint=.5); m.lathe([(.4, 3.02), (1.68, 2.97), (1.75, 3.0)], (0, 0, 0), 0x9ff0ff, 22, glow=1.0); [m.ico((r, .06, r), (math.cos(a) * d, 4.42 - d * d * .28, math.sin(a) * d), 0xbff4ff, 1, glow=.8, rot=(math.sin(a) * d * .5, 0, -math.cos(a) * d * .5)) for a, d, r in ((0, .7, .2), (1.3, 1.1, .16), (2.4, .6, .15), (3.4, 1.2, .22), (4.6, .8, .18), (5.5, 1.25, .14))]
    m = Mdl('bush'); canopy(m, [(0, .45, 0, .7), (.55, .35, .2, .5), (-.5, .35, -.2, .52)], [0x4f8a34, 0x7ab044], .22, 34); m = Mdl('fern'); [m.sheet(lambda u, v, a=a: (math.cos(a) * v * .8 - math.sin(a) * (u - .5) * .26 * math.sin(pi * (.1 + .85 * v)), .75 * math.sin(v * 2.2) * .75, math.sin(a) * v * .8 + math.cos(a) * (u - .5) * .26 * math.sin(pi * (.1 + .85 * v))), 2, 5, 0x3f7f70, .006, sway=.7, paint=.5) for a in np.arange(9) * .7]
    for n, c in (('fl_a', 0xffd24a), ('fl_b', 0xc77aff), ('fl_c', 0xff6a5a)):
        m = Mdl(n)
        for i in range(6): x, z = rng.uniform(-.35, .35, 2); h = rng.uniform(.28, .5); m.tube([(x, -.05, z, .012), (x + .03, h, z, .008)], 0x4f8a34, 4, sway=1); [m.sheet(lambda u, v, a=a: (x + .03 + math.cos(a) * .1 * v - math.sin(a) * (u - .5) * .075, h + .05 * v, z + math.sin(a) * .1 * v + math.cos(a) * (u - .5) * .075), 1, 2, c, .004, sway=1, paint=.3) for a in np.arange(5) * 1.257]; m.ico(.028, (x + .03, h + .015, z), 0xfff0b0, 1, sway=1)
def bricks(m, w, h, d, loc, col, rows, per, rot=0, seed=0, miss=lambda x, y: False, jit=.03):   # laid stone, blocks missing where miss() says
    R = np.random.default_rng(seed); M = Matrix.Translation(loc) @ Matrix.Rotation(rot, 4, 'Y'); H = h / rows
    for j in range(rows):
        W = w / per
        for i in range(per + (j % 2)):
            x = -w / 2 + W * (i + .5 - (j % 2) * .5); ww = W * (.5 if j % 2 and i in (0, per) else 1); x += W * .25 * (1 if j % 2 and i == 0 else -1 if j % 2 and i == per else 0)
            if miss(x / w + .5, (j + .5) / rows): continue
            p = M @ Vector((x, H * (j + .5), 0)); c = hexc(col) * R.uniform(.82, 1.15); m.box((ww - .03, H - .03, d * R.uniform(.93, 1.05)), tuple(p), c, rot=(R.uniform(-jit, jit), rot + R.uniform(-jit, jit), R.uniform(-jit, jit) * .6), bevel=.05, edge=.6)
def roof(m, w, d, y, h, col, over=.5, sag=.22, rows=8, cols=9):   # hand-cut shingles on a sagging gable; ridge along x
    for g in (1, -1):
        for j in range(rows):
            for i in range(cols):
                u = (i + .5 + (j % 2) * .5) / cols; t = j / rows; X = (u - .5) * (w + over * 2); sg = sag * math.sin(u * pi); z = g * (d / 2 + over) * (1 - t); yy = y - over * h / (d / 2) + (h + over * h / (d / 2)) * t - sg * t; a = math.atan2(h, d / 2)
                if u < 1.02: m.box(((w + over * 2) / cols * 1.02, .09, (d / 2 + over) / math.cos(a) / rows * 1.4), (X, yy + .1, z - g * .1), hexc(col) * rng.uniform(.78, 1.18), rot=(g * (a - .12), rng.uniform(-.04, .04), 0), bevel=.025, edge=.6)
    m.tube([(x * (w / 2 + over), y + h - sag * (1 - x * x) + .12, 0, .13) for x in np.linspace(-1, 1, 7)], hexc(col) * .7, 7, edge=.6)
def village():
    for n, w, d, rc, pc in (('house_a', 6, 5, 0xb8502e, 0xe9d9b4), ('house_b', 5, 4.4, 0x3f6f86, 0xe2cfa6)):
        m = Mdl(n); h = 2.7; bricks(m, w + .3, .8, .5, (0, -.3, d / 2), 0x8f8a80, 2, 7, seed=1); bricks(m, w + .3, .8, .5, (0, -.3, -d / 2), 0x8f8a80, 2, 7, seed=2); bricks(m, d + .3, .8, .5, (w / 2, -.3, 0), 0x8f8a80, 2, 6, pi / 2, 3); bricks(m, d + .3, .8, .5, (-w / 2, -.3, 0), 0x8f8a80, 2, 6, pi / 2, 4)
        m.box((w, h, d), (0, .4 + h / 2, 0), pc, bevel=.04, taper=(1.06, 1.06), paint=.3, ao=0); G = [(-w / 2 * 1.06, .4 + h, d / 2 * 1.06), (-w / 2 * 1.06, .4 + h, -d / 2 * 1.06), (-w / 2 * 1.06, .4 + h + 2.5, 0)]; v = G + [(-x, y, z) for x, y, z in G]; m.add(v, [[0, 1, 2], [3, 5, 4]], pc, ao=0); wd = 0x5a3a22
        def beam(a, b, t=.2): a, b = Vector(a), Vector(b); D = b - a; q = Vector((0, 1, 0)).rotation_difference(D.normalized()).to_matrix().to_4x4(); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); m.bm(bm, wd, bevel=.035, M=Matrix.Translation((a + b) / 2) @ q @ Matrix.Diagonal((t, D.length, t, 1)), edge=.7)
        X, Z = w / 2, d / 2
        for sx in (-1, 1):
            for sz in (-1, 1): beam((sx * X, .3, sz * Z), (sx * X * 1.06, .4 + h, sz * Z * 1.06), .3)
        for sz in (-1, 1): beam((-X * 1.08, .4 + h, sz * Z * 1.07), (X * 1.08, .4 + h, sz * Z * 1.07), .26); beam((-X, .5, sz * Z), (X, .5, sz * Z), .2); beam((-X * .4, .5, sz * Z * 1.01), (-X * .42, 3, sz * Z * 1.06)); beam((X * .4, .5, sz * Z * 1.01), (X * .42, 3, sz * Z * 1.06)); beam((-X * .95, .6, sz * Z * 1.01), (-X * .45, 2.9, sz * Z * 1.06), .16); beam((X * .95, .6, sz * Z * 1.01), (X * .45, 2.9, sz * Z * 1.06), .16)
        for sx in (-1, 1): beam((sx * X * 1.07, .4 + h, -Z), (sx * X * 1.07, .4 + h, Z), .24); beam((sx * X * 1.07, .4 + h, 0), (sx * X * 1.08, 5.4, 0), .2); beam((sx * X * 1.01, .5, 0), (sx * X * 1.06, 3, 0)); beam((sx * X * 1.07, 3.2, Z * .9), (sx * X * 1.08, 5.4, .1), .18); beam((sx * X * 1.07, 3.2, -Z * .9), (sx * X * 1.08, 5.4, -.1), .18)
        roof(m, w * 1.06, d * 1.06, .4 + h, 2.5, rc); m.box((1.15, 2.0, .16), (0, 1.45, Z * 1.03), 0x6b3f22, bevel=.05, edge=.8); m.box((1.4, .16, .3), (0, 2.52, Z * 1.05), wd, bevel=.04); [m.box((.08, 1.9, .05), (x, 1.45, Z * 1.03 + .1), 0x3f2716, bevel=.01) for x in (-.3, 0, .3)]; m.ico(.05, (.4, 1.4, Z * 1.03 + .14), GOLD, 1, metal=.9); m.box((1.6, .25, .8), (0, .1, Z + .5), 0x9a948a, bevel=.06, edge=.6)
        for x in (-X * .68, X * .68): m.box((.85, .9, .12), (x, 1.9, Z * 1.04), 0xffc766, bevel=.02, glow=1.6, edge=0); m.box((.06, .9, .16), (x, 1.9, Z * 1.05), wd, bevel=.01); m.box((.85, .06, .16), (x, 1.9, Z * 1.05), wd, bevel=.01); [m.box((.36, .98, .07), (x + s * .62, 1.9, Z * 1.05 + .03), rc, bevel=.02) for s in (-1, 1)]; m.box((1.0, .18, .3), (x, 1.38, Z * 1.05 + .1), wd, bevel=.03); [m.ico(.1, (x + q, 1.53, Z * 1.05 + .15), c, 1, rough_=.3) for q, c in ((-.35, 0xff6a5a), (-.12, 0xffd24a), (.12, 0xff6a5a), (.35, 0xc77aff))]
        for j in range(7): m.box((.85 - .02 * j, .42, .85 - .02 * j), (X * .55, 3.9 + j * .4, -Z * .4), hexc(0x8f8a80) * rng.uniform(.85, 1.1), rot=(0, rng.uniform(-.06, .06), 0), bevel=.06, edge=.6)
    m = Mdl('well'); [m.box((.42, .3, .3), (math.cos(a + j * .2) * .95, .15 + j * .28, math.sin(a + j * .2) * .95), hexc(0x9a948a) * rng.uniform(.85, 1.12), rot=(0, -a - j * .2 + pi / 2, 0), bevel=.05, edge=.6) for j in range(3) for a in np.arange(13) * 2 * pi / 13]; m.lathe([(.8, .6), (.01, .6)], (0, 0, 0), 0x2f7f9a, 16, rough=.1); [m.box((.14, 2.2, .14), (x, 1.5, 0), WOOD, bevel=.03) for x in (-.95, .95)]; roof(m, 2.0, 1.6, 2.5, .7, 0xb8502e, .2, .05, 4, 5); m.tube([(-1, 2.1, 0, .06), (1, 2.1, 0, .06)], WOOD, 8)
    m = Mdl('fence'); [m.box((.14, 1.15, .14), (x, .5, 0), hexc(WOOD) * rng.uniform(.85, 1.15), rot=(rng.uniform(-.05, .05), 0, rng.uniform(-.06, .06)), bevel=.03, edge=.7) for x in (-1.4, 0, 1.4)]; [m.box((3.0, .13, .07), (0, y, .08), hexc(WOOD) * q, rot=(0, 0, r), bevel=.02, edge=.7) for y, r, q in ((.42, .02, 1.05), (.82, -.025, .92))]
    m = Mdl('barrel'); m.lathe([(.3, 0), (.36, .2), (.38, .45), (.36, .7), (.3, .9), (.27, .9), (.27, .86), (.01, .86)], (0, 0, 0), 0x8a5a30, 14, edge=.6); [m.lathe([(r, y - .03), (r, y + .03)], (0, 0, 0), IRON, 14, metal=.7) for r, y in ((.365, .18), (.365, .72))]
    m = Mdl('crate'); m.box((.8, .8, .8), (0, .4, 0), 0x8a5a30, bevel=.02); [m.box(s, (x * .39, .4 + y * .36, z * .39), 0x6b4322, bevel=.02, edge=.7) for s, x, y, z in [((.12, .86, .12), a, 0, b) for a in (-1, 1) for b in (-1, 1)] + [((.86, .12, .12), 0, a, b) for a in (-1, 1) for b in (-1, 1)] + [((.12, .12, .86), b, a, 0) for a in (-1, 1) for b in (-1, 1)]]
    m = Mdl('lamp'); m.tube([(0, -.2, 0, .1), (.03, 1.2, 0, .075), (0, 2.5, 0, .065), (.2, 2.95, 0, .05), (.6, 3.0, 0, .04)], WOOD, 8, jit=.08); m.tube([(.6, 3, 0, .01), (.6, 2.8, 0, .01)], IRON, 5); m.lathe([(.05, .4), (.17, .32), (.15, .28)], (.6, 2.4, 0), IRON, 8, metal=.7); m.lathe([(.12, 0), (.14, .28)], (.6, 2.4, 0), 0xffc766, 8, glow=2.6); m.lathe([(.15, -.04), (.13, 0)], (.6, 2.4, 0), IRON, 8, metal=.7)
    m = Mdl('stall'); [m.box((.12, 2.4, .12), (x, 1.2, z), WOOD, bevel=.03) for x in (-1.3, 1.3) for z in (-.8, .8)]; m.box((2.9, .12, 1.0), (0, .95, .6), 0x8a5a30, bevel=.03); m.box((2.8, .9, .08), (0, .5, 1.02), 0x6b4322, bevel=.02); [m.sheet(lambda u, v, i=i: (-1.6 + 3.2 * (i + u) / 8, 2.75 - .75 * abs(v * 2 - 1) ** 1.2 - .06 * math.sin(u * pi), -1.15 + 2.6 * v), 2, 8, [0xb8442f, 0xf0e2c0][i % 2], .02) for i in range(8)]; [m.ico(.11, (rng.uniform(-1.2, 1.2), 1.1, rng.uniform(.3, .95)), c, 1) for c in [0xff6a5a, 0xffb040, 0x8ac04a] * 8]
    m = Mdl('cart'); m.box((1.5, .12, 2.6), (0, .8, 0), 0x8a5a30, bevel=.03); [m.box((.08, .5, 2.6), (x, 1.05, 0), 0x7a4f2c, rot=(0, 0, -x * .15), bevel=.02) for x in (-.8, .8)]; [m.tube([(x * .98, .55 + math.sin(a) * .55, .1 + math.cos(a) * .55, .06) for a in np.linspace(0, 2 * pi, 19)], 0x5a3a22, 6, cap=False) for x in (-1, 1)]; [m.tube([(x * .98, .55, .1, .035), (x * .98, .55 + math.sin(a) * .53, .1 + math.cos(a) * .53, .03)], 0x5a3a22, 5) for x in (-1, 1) for a in np.arange(8) * pi / 4]; [m.tube([(x * .4, .78, 1.3, .045), (x * .45, .5, 2.8, .035)], 0x5a3a22, 6) for x in (-1, 1)]; m.ico((.75, .5, 1.1), (0, 1.05, -.1), 0xe0b84a, 2, rough_=.3, freq=4)
    m = Mdl('sign'); m.box((.16, 2.2, .16), (0, 1.0, 0), WOOD, bevel=.04, edge=.7); [m.box((1.2, .32, .07), (s * .35, y, .1), 0x9a6a3a, rot=(0, s * .25, .05 * s), bevel=.03, edge=.7) for s, y in ((1, 1.75), (-1, 1.3))]
def ruins():
    st = 0xa39c8c
    m = Mdl('column'); m.box((1.5, .4, 1.5), (0, .2, 0), st, bevel=.07, edge=.6); [m.lathe([(.55, 0), (.57, .1), (.55, .85), (.5, .95)], (rng.uniform(-.03, .03), .4 + i * .95, rng.uniform(-.03, .03)), hexc(st) * rng.uniform(.85, 1.1), 12, rot=(0, rng.uniform(0, 1), 0), edge=.6) for i in range(5)]; m.box((1.45, .4, 1.45), (0, 5.3, 0), st, bevel=.07, edge=.6)
    m = Mdl('column_b'); m.box((1.5, .4, 1.5), (0, .2, 0), st, bevel=.07, edge=.6); [m.lathe([(.55, 0), (.57, .1), (.55, .85), (.5, .95)], (rng.uniform(-.05, .05), .4 + i * .95, 0), hexc(st) * rng.uniform(.85, 1.1), 12, edge=.6) for i in range(2)]; m.lathe([(.55, 0), (.55, .9)], (1.4, .5, .8), st, 12, rot=(0, .6, pi / 2), edge=.6); m.rock((.9, .6, .8), (-1, .1, .7), st, 8)
    m = Mdl('wall'); bricks(m, 6, 4, .8, (0, -.3, 0), st, 7, 6, seed=5, miss=lambda x, y: y > .55 + .4 * math.sin(x * 5) or (.42 < x < .6 and .3 < y < .7)); [m.rock((.7, .5, .6), (rng.uniform(-3, 3), .1, rng.choice([-1, 1]) * rng.uniform(.6, 1.3)), st, 20 + i) for i in range(5)]
    m = Mdl('arch'); [bricks(m, 1.3, 4.2, 1.2, (s * 2.3, -.3, 0), st, 7, 2, seed=6 + s) for s in (-1, 1)]; [m.box((.78, .95, 1.25), (math.cos(a) * 2.3, 3.8 + math.sin(a) * 2.3, 0), hexc(st) * rng.uniform(.85, 1.1), rot=(0, 0, a - pi / 2), bevel=.07, edge=.6) for a in np.linspace(.12, pi - .12, 11)]; m.box((.9, 1.2, 1.4), (0, 6.2, 0), 0xb8a878, bevel=.08, taper=(1.25, 1), edge=.6); m.lathe([(.2, 0), (.18, .05), (.13, .2), (.09, .32), (.02, .36)], (0, 5.0, 0), 0xa8743a, 14, metal=.8, rough=.4)
    m = Mdl('tower'); [m.box((1.25, .62, .9), (math.cos(a + j * .16) * (3.2 - .03 * j), .3 + j * .62, math.sin(a + j * .16) * (3.2 - .03 * j)), hexc(st) * rng.uniform(.8, 1.12), rot=(0, -a - j * .16 + pi / 2, 0), bevel=.06, edge=.6) for j in range(16) for a in np.arange(16) * 2 * pi / 16 if not (j < 5 and abs((a + j * .16) % (2 * pi) - pi / 2) < .32) and j < 11 + 4.5 * math.sin(a * 1.0 + 1) and not (7 <= j <= 9 and abs((a + j * .16) % (2 * pi) - 4) < .2)]; [m.rock((1.3, .8, 1), (math.cos(a) * 4.6, .2, math.sin(a) * 4.6), st, 30 + i) for i, a in enumerate((.3, 2.4, 3.6, 5.2))]
    m = Mdl('tomb'); m.box((.8, 1.25, .22), (0, .5, 0), 0x8b8e90, rot=(-.06, 0, .05), bevel=.08, taper=(.82, 1), edge=.7); m.lathe([(.12, -.01), (.1, .02), (.06, .1), (.02, .14)], (0, .78, .12), 0xa8743a, 10, metal=.7); m.box((1.0, .16, .5), (0, .04, .05), 0x7d8082, bevel=.05, edge=.6)
    m = Mdl('statue'); m.box((2.2, 1.2, 2.2), (0, .5, 0), st, bevel=.1, edge=.6); m.rings([(1.1, .85, .7), (2.4, .65, .5), (3.8, .75, .5), (4.3, .6, .4), (4.6, .25, .25)], st, 18, edge=.5); m.ico((.36, .45, .4), (0, 4.95, .06), st, 2, rough_=.08); m.sheet(lambda u, v: (math.sin((u - .5) * 4.2) * (.5 + .4 * (1 - v)), 5.5 - 2.6 * (1 - v) * .55, -math.cos((u - .5) * 4.2) * .5 - .05), 14, 6, hexc(st) * .9, .1); [m.tube([(s * .6, 4.0, 0, .24), (s * .75, 3.3, .3, .2), (s * .1, 3.0, .75, .17)], st, 9) for s in (-1, 1)]; m.lathe([(.38, 0), (.34, .12), (.24, .4), (.12, .55), (.03, .6)], (0, 2.7, .85), 0xa8743a, 16, metal=.8, rough=.45)
    m = Mdl('vigil'); [m.rock((1.5 - .28 * i, .5, 1.4 - .27 * i), (rng.uniform(-.06, .06), .1 + .36 * i, 0), 0x8f8a86, 50 + i, 10) for i in range(4)]; m.tube([(-.5, .2, 0, .07), (-.62, 1.4, 0, .06), (-.35, 2.4, 0, .055), (.1, 2.75, 0, .045), (.32, 2.6, 0, .03)], 0x5a4234, 8, jit=.1); m.tube([(.3, 2.6, 0, .01), (.3, 2.42, 0, .01)], IRON, 5); m.lathe([(.17, 0), (.155, .05), (.11, .2), (.07, .3), (.02, .33)], (.3, 2.1, 0), 0xd6a24a, 16, metal=.85, rough=.35); [m.sheet(lambda u, v, a=a: (-.55 + math.cos(a) * (.04 + .25 * v) + .0, 2.0 - .5 * v + (u - .5) * .1, math.sin(a) * (.04 + .25 * v)), 2, 3, c, .006, sway=.6) for a, c in ((.5, 0x3fd0d8), (2.2, 0xf0e2c0), (4.4, 0xd9a53f))]
    m = Mdl('chest'); m.box((1.1, .5, .7), (0, .25, 0), 0x7a4a26, bevel=.03, edge=.6); [m.box((.09, .54, .74), (x, .26, 0), GOLD, bevel=.02, metal=.85, rough=.4) for x in (-.46, .46)]; m.box((.2, .22, .06), (0, .46, .37), GOLD, bevel=.03, metal=.85, rough=.4); m = Mdl('chest_lid'); m.add(*(lambda n: ([(x, .35 * math.sin(a), .35 + .35 * math.cos(a)) for x in (-.55, .55) for a in np.linspace(0, pi, n)], [[i, i + 1, n + i + 1, n + i] for i in range(n - 1)] + [list(range(n))[::-1], [n + i for i in range(n)], [0, n, 2 * n - 1, n - 1]]))(9), 0x8a5a30); [m.tube([(x, .37 * math.sin(a), .35 + .37 * math.cos(a), .045) for a in np.linspace(0, pi, 9)], GOLD, 6, metal=.85, rough=.4) for x in (-.46, 0, .46)]
    m = Mdl('banner'); m.tube([(0, -.2, 0, .07), (0, 4.4, 0, .05)], WOOD, 8); m.tube([(-.6, 4.1, 0, .035), (.6, 4.1, 0, .035)], WOOD, 6); m.sheet(lambda u, v: ((u - .5) * 1.05, 4.05 - 2.3 * v - .3 * abs(u - .5) * 2 * (v > .99), .06 + .07 * math.sin(v * 5 + u * 2)), 6, 12, 0x8b2f2a, .015, sway=.35); m.lathe([(.26, 0), (.24, .05), (.17, .25), (.1, .38), (.03, .42)], (0, 2.75, .12), GOLD, 14, sq=.15, sway=.35)
    m = Mdl('fire'); [m.tube([(math.cos(a) * .5, .05, math.sin(a) * .5, .08), (0, .35, 0, .06)], 0x4a3020, 6) for a in np.arange(5) * 1.257]; [m.rock((.3, .24, .3), (math.cos(a) * .72, .06, math.sin(a) * .72), 0x7d7a78, 60 + i, 8) for i, a in enumerate(np.arange(9) * .698)]; m.ico((.2, .1, .2), (0, .2, 0), 0xff7a20, 1, glow=3)
    m = Mdl('tent'); [m.sheet(lambda u, v, s=s: (s * 1.5 * v, 2.2 - 2.2 * v + .15 * math.sin(v * pi), (u - .5) * 3.2), 5, 6, 0x7a5a34, .03, paint=.3) for s in (-1, 1)]; [m.tube([(s * .15, 2.35, z, .04), (-s * 1.5, 0, z, .05)], WOOD, 6) for s in (-1, 1) for z in (-1.55, 1.55)]
    # the bell: 40 m tall, hung over the land, cracked down one side with a light still inside
    m = Mdl('bell'); n = 40; prof = [(17, 0), (17.6, 1), (16.4, 3), (13.6, 7), (11.6, 13), (10.6, 20), (9.4, 26), (6.8, 31), (3, 34), (2.2, 36)]; crack = lambda y: .32 * max(0, 1 - y / 24) ** .6 + .03 * math.sin(y * 2.1) + (.0 if y < 24 else -1)
    v, f = [], []
    for r, y in prof:
        c = max(.004, crack(y)); v += [(r * math.cos(a), y, r * math.sin(a)) for a in [pi / 2 + c + .12 * math.sin(y * .9) + (2 * pi - 2 * c) * i / n for i in range(n + 1)]]
    k = n + 1; o = len(v); v += [(x * .93, y, z * .93) for x, y, z in v]; q = [[j * k + i, (j + 1) * k + i, (j + 1) * k + i + 1, j * k + i + 1] for j in range(len(prof) - 1) for i in range(n)]; f = q + [[o + a for a in g[::-1]] for g in q] + [[i, i + 1, o + i + 1, o + i] for i in range(n)] + [[j * k + e, o + j * k + e, o + (j + 1) * k + e, (j + 1) * k + e][::1 if e else -1] for j in range(len(prof) - 1) for e in (0, n)]; m.add(v, f, 0x9a6c38, metal=.6, rough=.5, flat=40, edge=.2)
    for y, r in ((1, 17.8), (4.4, 15.9), (22, 10.5)): m.tube([(r * math.cos(a), y, r * math.sin(a), .35) for a in np.linspace(pi / 2 + max(.05, crack(y)) + .1, pi / 2 + 2 * pi - max(.05, crack(y)) + .05, 50)], 0xc9963f, 8, metal=.7, rough=.4)
    [m.sheet(lambda u, w, a=a: (math.cos(a + (u - .5) * .2 * (1 - w)) * (12.6 - 1.7 * w), 10 + 9 * w, math.sin(a + (u - .5) * .2 * (1 - w)) * (12.6 - 1.7 * w)), 3, 5, 0xc9963f, .35, metal=.7, rough=.4) for a in np.arange(12) * pi / 6 + .2]; m.tube([(0, 2, 0, 2.6), (0, 12, 0, 1.2), (0, 26, 0, .6)], 0xffc060, 12, glow=2.5); m.tube([(math.cos(a) * 3, 37.5 + math.sin(a) * 3, 0, .8) for a in np.linspace(0, 2 * pi, 17)], 0x9a6c38, 9, cap=False, metal=.6)
    m = Mdl('link'); m.tube([(math.cos(a) * 1.6 , math.sin(a) * 2.6, 0, .55) for a in np.linspace(0, 2 * pi, 17)], 0x5a5a66, 8, cap=False, metal=.6, rough=.6); m = Mdl('shard'); m.rock((.5, .9, .22), (0, .1, 0), 0xc9963f, 91, 9, metal=.8, rough=.35); m.ico(.12, (0, .1, 0), 0xffc060, 1, glow=3)
# ---------------------------------------------------------------- paint, shade, pack
# ---------------------------------------------------------------- Colin, the White Gold, drawn from Coach Colin's own character sheets: white marble armour mended with gold.
# Metal values here double as marks the game's fine material reads: .3 marble, .2 hair, .1 skin, .15 cloth, .8 engraved gold, .9 plain gold.
def colin():
    m = Mdl('colin', HUM, HPAR); MAR, GO, DK, HAIR, SK, CL_ = 0xc9c0b2, 0xcf9a3c, 0x6b4a1e, 0x100d0b, 0xa06a46, 0xc6beb0
    R0, L0 = m.rings, m.lathe; m.rings = lambda P, *a, **k: R0(P if P[-1][0] > P[0][0] else P[::-1], *a, **k); m.lathe = lambda P, *a, **k: L0(P if P[-1][1] > P[0][1] else P[::-1], *a, **k)
    mar = dict(metal=.3, rough=.22, paint=.05, edge=.25, flat=40); gold = dict(metal=.9, rough=.28, paint=.08); eng = dict(metal=.8, rough=.34, paint=.08); mech = dict(metal=.9, rough=.42, paint=.1); hairk = dict(metal=.2, rough=.5, paint=.1, edge=.5); skin = dict(metal=.1, rough=.55, paint=.05, edge=.08)
    L = lambda a, c, t: a + (c - a) * t
    # ---- head: one sculpted surface, split into flesh and plate
    Y0, YH = 1.612, .262; T = [0, .05, .12, .2, .35, .5, .65, .78, .88, .95, .985, 1]; RX = [.03, .05, .062, .069, .0755, .08, .083, .081, .069, .048, .028, .002]; RF = [.07, .084, .09, .0895, .09, .091, .096, .092, .076, .052, .03, .002]; RB = [.0, .02, .035, .055, .083, .1, .108, .106, .089, .06, .035, .002]
    g2 = lambda x, y, cx, cy, sx, sy: np.exp(-((x - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)
    def head(a, t, off=0):
        rx, rf, rb = (np.interp(t, T, q) + off for q in (RX, RF, RB)); s, c = math.sin(a), math.cos(a); p = 2 / 2.25; x = rx * math.copysign(abs(s) ** p, s); z = (rf if c > 0 else rb) * math.copysign(abs(c) ** p, c)
        if c > 0:
            ax, f = abs(x), min(1, c * 1.6); d = -.0135 * g2(ax, t, .032, .5, .0165, .05) + .0065 * g2(ax, t, .03, .585, .024, .03) + .005 * g2(ax, t, .054, .41, .017, .05) - .005 * g2(ax, t, .052, .25, .016, .07)
            w = .0085 + .007 * sm(.5, .32, t); d += (.006 + .021 * sm(.55, .315, t)) * math.exp(-(ax / w) ** 2) * sm(.585, .53, t) * sm(.265, .3, t) + .008 * g2(ax, t, .0145, .315, .006, .022)
            d += .0075 * g2(ax, t, 0, .205, .023, .02) + .008 * g2(ax, t, 0, .165, .02, .018) - .006 * g2(ax, t, 0, .185, .026, .007) + .007 * g2(ax, t, 0, .07, .022, .045); z += d * f
        return np.array([x, Y0 + t * YH, z - .004])
    nu, nv = 84, 64; ts = np.linspace(.012, .999, nv + 1); aa = [2 * pi * (i / nu) - pi for i in range(nu)]
    edge = lambda t: np.interp(t, [0, .2, .3, .4, .47, .55, .62, .72, .85, 1], [-.09, -.062, -.05, -.036, -.0085, -.0085, -.018, -.013, -.03, -.05])   # where flesh meets plate
    def patch(keep, off, col, **k):
        v = [tuple(head(a, t, off)) for t in ts for a in aa]; f = []
        for j in range(nv):
            for i in range(nu):
                q = [j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i]; c = np.mean([v[e] for e in q], 0)
                if keep(c, (c[1] - Y0) / YH): f.append(q)
        u = sorted({e for q in f for e in q}); ix = {e: i for i, e in enumerate(u)}; m.add([v[e] for e in u], [[ix[e] for e in q] for q in f], col, bind='head', **k)
    plate = lambda c, t: c[0] < edge(t) and c[2] > -.05 and t > .16
    patch(lambda c, t: not (c[0] < edge(t) - .006 and c[2] > -.045 and t > .19), 0, SK, **{**skin, 'flat': 80}); patch(plate, .0042, MAR, **{**mar, 'flat': 60})
    B = [head(math.atan2(edge(t), .085), t, .005) for t in np.linspace(.22, .84, 26)]; B = [np.array([edge(t), Y0 + t * YH, 0]) for t in np.linspace(.2, .86, 30)]
    def onhead(x, t, off=.004): best = min(((abs(head(a, t, off)[0] - x), a) for a in np.linspace(-pi / 2, pi / 2, 120)))[1]; return head(best, t, off)
    m.tube([(*onhead(edge(t), t, .0045), .0021) for t in np.linspace(.2, .84, 34)], GO, 6, bind='head', **gold)
    for x0, x1, t0, t1 in ((-.02, -.074, .69, .665), (-.022, -.077, .735, .72), (-.051, -.079, .505, .505), (-.05, -.079, .47, .455), (-.046, -.076, .435, .40), (-.052, -.058, .73, .84), (-.042, -.066, .395, .335)): m.tube([(*onhead(L(x0, x1, s), L(t0, t1, s), .005), .0016) for s in np.linspace(0, 1, 9)], GO, 5, bind='head', **gold)
    ey = Y0 + .5 * YH; eR, eL = np.array([-.032, ey, .078]), np.array([.032, ey, .0765])
    m.ico((.0132, .0092, .0105), tuple(eL), 0xb9b0a6, 2, bind='head', rough=.18, paint=0, edge=0, ao=0); m.ico((.0062, .0066, .004), tuple(eL + [-.001, 0, .0085]), 0x4a2a12, 2, bind='head', rough=.1, paint=0, edge=0, ao=0); m.ico((.003, .0032, .003), tuple(eL + [-.001, 0, .0112]), 0x060404, 1, bind='head', rough=.1, paint=0, edge=0, ao=0)
    m.tube([(L(-.0165, .017, s) + .032, ey + .0042 + .0024 * math.sin(s * pi) + .001 * s, .0785 + .0105 * math.sin(s * pi) ** .7, .0044) for s in np.linspace(0, 1, 9)], 0x8a5636, 6, bind='head', **skin); m.tube([(L(-.0155, .016, s) + .032, ey - .0046 - .0030 * math.sin(s * pi), .077 + .009 * math.sin(s * pi) ** .7, .0024) for s in np.linspace(0, 1, 9)], 0x96603e, 6, bind='head', **skin)
    m.ico((.0098, .0084, .008), tuple(eR), 0xff1206, 2, bind='head', glow=2.6, paint=0, edge=0, ao=0); m.ico((.0036, .0036, .004), tuple(eR + [0, 0, .0062]), 0xff9a80, 1, bind='head', glow=3, paint=0, edge=0, ao=0); [m.tube([(eR[0] + math.cos(a) * r, eR[1] + math.sin(a) * r * .82, eR[2] + z, w) for a in np.linspace(0, 2 * pi, 19)], c, 5, cap=False, bind='head', **gold) for r, z, w, c in ((.0122, .0074, .0022, GO), (.0158, .0066, .0018, DK), (.0192, .0058, .0013, GO))]
    for k_ in range(48): b0 = k_ // 3 / 15; row = k_ % 3; bx = L(.0085, .05, b0); by = Y0 + YH * (.548 + .034 * b0 - .02 * max(0, b0 - .75) / .25 + .0085 * (row - 1) * (1 - .45 * b0)); m.tube([(bx + .012 * q, by + .0028 * q * (1 - b0) - .001 * q, onhead(min(.064, bx + .012 * q), .57)[2] + .0006 + .0014 * math.sin(q * pi), .0027 * (1 - .45 * q) * (1 - .3 * b0)) for q in (0, .35, .7, 1)], HAIR, 5, bind='head', **hairk)
    m.box((.044, .011, .016), (-.036, Y0 + YH * .592, .0915), MAR, rot=(.1, -.3, -.2), bevel=.004, bind='head', **mar)
    for g in (1, -1): m.ico((.0085, .031, .02), (g * .083, ey - .006, -.008), SK, 2, bind='head', rot=(0, g * .35, 0), **skin); m.ico((.005, .019, .011), (g * .0885, ey - .004, -.004), 0x7a4a30, 2, bind='head', rot=(0, g * .35, 0), **skin)
    m.box((.034, .0036, .006), (0, Y0 + .186 * YH, .0935), 0x5e2f26, bevel=.0015, bind='head', **skin)
    # hair combed back, a full dark beard
    hl = lambda a: .80 + .03 * math.exp(-(a / .5) ** 2) + .035 * math.exp(-((abs(a) - .8) / .3) ** 2) - (.0 if abs(a) < 1.15 else .36 * sm(1.15, 1.75, abs(a))) - .33 * sm(1.9, 2.7, abs(a))
    def cap(u, v): a = (u - .5) * 2 * pi; t0 = hl(a) + (.03 * sm(0, -.6, a) if -1.4 < a < 0 else 0); t = L(t0, .998, v ** .8); return tuple(head(a, t, .0008 + .0095 * sm(0, .3, v)) + [0, .007 * sm(.05, .5, v), 0])
    m.sheet(cap, 72, 14, HAIR, .003, bind='head', **{**hairk, 'flat': 80})
    for i in range(150):
        x = (i / 149 - .5) * 2; a0 = x * 1.45; w = rng.uniform(-.02, .02); P = []
        for s in np.linspace(0, 1, 9): t = L(hl(a0) + .012, 1.0, sm(0, .55, s)) if s < .5 else L(1.0, .5, sm(.5, 1, s)); q = head(L(a0, a0 * .75, s * 2) if s < .5 else (pi - abs(x) * 1.15) * (1 if x >= 0 else -1), min(t, .985), .0022 + .0105 * sm(0, .2, s) + .002 * math.sin(s * pi)); P.append((q[0] + w * .2, q[1] + .007 * math.sin(s * pi), q[2], .0036 * (.35 + max(0, math.sin(min(1, s * 1.25) * pi)) ** .5 * .7)))
        m.tube(P, HAIR, 5, sq=.55, bind='head', **hairk)
    def beard(u, v): a = (u - .5) * 2 * 1.62; top = .235 + .2 * sm(.75, 1.5, abs(a)) + .05 * sm(.25, .75, abs(a)) - .115 * math.exp(-(a / .32) ** 2); t = L(top, .03, min(1, v * 1.7)); q = head(a, max(.012, t), .001 + .017 * math.sin(min(1, v * 1.35 + .08) * pi / 2)); dn = max(0, v - .45) / .55; q[1] -= .045 * dn * (1 - .55 * (abs(a) / 1.62) ** 2); q[2] = q[2] * (1 - .28 * dn * dn) + .012 * dn; q[0] *= 1 - .34 * dn * dn; return tuple(q)
    m.sheet(beard, 48, 18, HAIR, .003, bind='head', **{**hairk, 'flat': 80})
    for i in range(420):
        u = rng.uniform(.02, .98); v0 = rng.uniform(.02, .72); P = [np.array(beard(min(1, max(0, u + rng.uniform(-.006, .006) * s)), min(1, v0 + .34 * s))) for s in range(4)]; o = P[1] - np.array([0, P[1][1], 0]); o /= np.linalg.norm(o) + 1e-6; m.tube([(*(p + o * (.0004 + .003 * math.sin(s / 3 * pi) + (.0035 * s / 3))), .0025 * (1 - s / 3.4)) for s, p in enumerate(P)], HAIR, 5, sq=.6, bind='head', **hairk)
    for g in (1, -1):
        for i in range(7): m.tube([(*(onhead(g * L(.002, .036 + .002 * i, s), .238 - .003 * i - .075 * s * s, .003) + [0, 0, .0045 * math.sin((s * .8 + .2) * pi)]), .0042 * (1 - .75 * s)) for s in np.linspace(0, 1, 6)], HAIR, 5, bind='head', **hairk)
    for i in range(6): m.tube([(*(head(-L(1.25, 2.0, i / 5) - .1 * math.sin(q * 3), L(.5 - .02 * i, -.02, q), .004 + .004 * math.sin(q * pi))), .0042 - .001 * (i % 2)) for q in np.linspace(0, 1, 8)], [GO, DK][i % 2], 6, bind='head', **mech)
    # neck: a dark core wrapped in gold cables
    m.lathe([(.056, -.09), (.052, -.03), (.056, .07)], (0, 1.565, -.012), DK, 16, bind=['neck', 'head'], **mech)
    for i in range(22): a = i / 22 * 2 * pi; r0, r1 = .079 + .008 * (i % 2), .058; m.tube([(math.cos(a) * L(r0, r1, s) + .006 * math.sin(s * 6 + i), 1.485 + .155 * s, -.012 + math.sin(a) * L(r0, r1 + .004, s), .0062 if i % 3 else .0088) for s in np.linspace(0, 1, 7)], [GO, DK, 0xb98a3a][i % 3], 6, bind=['neck', 'head'], **mech)
    # ---- the mechanism under the plates
    b = 1.12; torso(m, MAR, 1.0, 1.04, **mar); m.rings([(.86, .168, .126), (.95, .178, .134), (1.04, .166, .124), (1.12, .166, .122), (1.2, .186, .138)], MAR, 40, bind=['hips', 'spine', 'chest'], cap=False, pw=2.4, **mar); H_ = m.J
    m.rings([(1.17, .172, .128), (1.24, .2, .15), (1.32, .228, .166, 0, .004), (1.41, .236, .165), (1.475, .185, .135), (1.51, .115, .1)], MAR, 40, bind=['spine', 'chest'], pw=2.5, **mar)
    for g in (1, -1):
        m.ico((.108, .084, .046), (g * .104, 1.375, .122), MAR, 3, rot=(-.12, g * .22, g * .1), bind='chest', **mar); m.ico((.05, .13, .075), (g * .185, 1.25, .02), MAR, 3, rot=(0, 0, -g * .16), bind=['spine', 'chest'], **mar); m.ico((.095, .12, .05), (g * .1, 1.36, -.13), MAR, 3, rot=(.1, 0, 0), bind='chest', **mar)
        m.tube([(g * .02, 1.292, .188, .006), (g * .09, 1.283, .19, .007), (g * .165, 1.312, .155, .007), (g * .215, 1.36, .09, .006)], GO, 7, bind='chest', **gold)
        for i in range(4): y = 1.235 - i * .062; w = .062 - .004 * i; m.box((w, .054, .03), (g * (w * .5 + .008), y, .137 - .0035 * i), MAR, rot=(-.03, g * .16, 0), bevel=.011, taper=(1.05, 1), bind=['hips', 'spine', 'chest'], **mar)
        for i in range(5): m.tube([(g * (.082 + .004 * i), 1.25 - i * .05, .132 - .004 * i, .007), (g * .135, 1.265 - i * .052, .1, .009), (g * .168, 1.285 - i * .054, .035, .009), (g * .166, 1.29 - i * .054, -.05, .007)], MAR if i % 2 else GO, 7, bind=['hips', 'spine', 'chest'], **(mar if i % 2 else gold))
        for i in range(3): m.box((.052, .07, .012), (g * .05, 1.2 - i * .085, -.125 - .004 * i), MAR, bevel=.006, bind=['hips', 'spine', 'chest'], **mar)
    m.box((.03, .24, .014), (0, 1.13, .139), GO, bevel=.004, bind=['hips', 'spine', 'chest'], **gold); m.tube([(0, 1.5 - .06 * i, -.158 + .012 * abs(i - 3), .014) for i in range(8)], GO, 8, bind=['hips', 'spine', 'chest'], **eng)
    # the emblem: a housing, a gold C, and light inside it
    cy, cz, R = 1.352, .216, .07; m.lathe([(.001, .002), (.1, .002), (.1, -.05)], (0, cy, cz), 0xb8741f, 36, rot=(pi / 2, 0, 0), bind='chest', glow=.55, **{**mar, 'rough': .35}); [m.tube([(math.cos(a) * r_, cy + math.sin(a) * r_, cz + z_, w_) for a in np.linspace(0, 2 * pi, 49)], GO, 8, cap=False, bind='chest', **gold) for r_, z_, w_ in ((.103, .002, .006), (.114, -.006, .0045))]; m.lathe([(.104, -.004), (.13, -.014), (.138, -.06)], (0, cy, cz), MAR, 8, rot=(pi / 2, 0, 0), bind='chest', **{**mar, 'flat': 25})
    A = np.linspace(.72, 2 * pi - .72, 30); m.add(*ribbon([(math.cos(a), math.sin(a)) for a in A], R, .021, cy, cz, .014), GO, 'chest', **{**gold, 'flat': 30}); m.add(*ribbon([(math.cos(a), math.sin(a)) for a in np.linspace(.8, 2 * pi - .8, 30)], R, .0135, cy, cz + .007, .01), 0xffcf86, 'chest', glow=2.3, paint=0, edge=0, ao=0)
    # belt and hips
    m.rings([(1.0, .178, .136), (.955, .186, .143)], MAR, 36, bind='hips', cap=False, pw=2.5, **mar); [m.rings([(y, .18 + d, .138 + d), (y - .009, .182 + d, .14 + d)], GO, 36, bind='hips', cap=False, pw=2.5, **gold) for y, d in ((1.008, .003), (.957, .007))]; m.box((.075, .058, .022), (0, .977, .146), MAR, bevel=.01, bind='hips', **mar); m.box((.04, .026, .012), (0, .977, .159), GO, bevel=.005, bind='hips', **eng)
    for g in (1, -1): m.box((.03, .04, .018), (g * .085, .977, .131), GO, rot=(0, g * .4, 0), bevel=.005, bind='hips', **eng); m.box((.026, .044, .02), (g * .15, .977, .083), GO, rot=(0, g * .95, 0), bevel=.005, bind='hips', **eng)
    m.rings([(.95, .181, .138), (.89, .178, .136), (.83, .13, .118), (.79, .06, .08)], MAR, 36, bind='hips', **mar); [m.tube([(g * .15, .94, .083, .005), (g * .1, .88, .128, .005), (g * .03, .815, .118, .004)], GO, 6, bind='hips', **gold) for g in (1, -1)]
    def side(g, S):
        u, f, h, t, s, q = (H_(k + S) for k in ('ua', 'fa', 'hd', 'th', 'sh', 'ft')); P = lambda a, c, w: [(*L(a, c, x), r) for x, r in w]
        m.ico((.07, .066, .068), tuple(u), DK, 2, bind='ua' + S, **mech); m.tube(P(u, f, ((0, .058), (.3, .054), (1, .042))), DK, 10, bind=['ua' + S, 'fa' + S], **mech); m.tube(P(f, h, ((-.02, .044), (.3, .046), (1, .032))), DK, 10, bind=['fa' + S, 'hd' + S], **mech); m.ico(.046, tuple(f), GO, 2, bind='fa' + S, **mech)
        for i in range(8): a = i / 8 * 2 * pi; o = np.array([math.cos(a), 0, math.sin(a)]); m.tube([(*(L(u, f, x) + o * r), .0065) for x, r in ((.1, .06), (.45, .058), (.8, .049), (1.08, .05))], [GO, DK][i % 2], 5, bind=['ua' + S, 'fa' + S], **mech); m.tube([(*(L(f, h, x) + o * r), .0055) for x, r in ((-.06, .05), (.2, .05), (.9, .036), (1.05, .034))], [GO, DK][i % 2], 5, bind=['fa' + S, 'hd' + S], **mech)
        m.tube(P(u, f, ((.3, .062), (.36, .073), (.55, .072), (.78, .06), (.82, .052))), MAR, 18, sq=1.1, bind='ua' + S, **mar); m.tube(P(f, h, ((.12, .053), (.17, .068), (.38, .072), (.7, .056), (.92, .049), (.96, .043))), MAR, 18, sq=1.12, bind='fa' + S, **mar); [m.tube(P(a, c, ((x, r), (x + .035, r))), GO, 16, bind=k + S, **gold) for a, c, x, r, k in ((u, f, .29, .0665, 'ua'), (u, f, .8, .0595, 'ua'), (f, h, .11, .058, 'fa'), (f, h, .92, .0525, 'fa'))]
        # the pauldron: marble bowl, engraved borders, two under-lames
        for i, (r, y, x) in enumerate(((.104, .012, .018), (.098, -.042, .034), (.088, -.09, .044))):
            c = u + [g * x, y, 0]; m.ico((r, r * .74, r * 1.04), tuple(c), MAR, 4, keep=lambda q: q.y > -.1, rot=(0, 0, -g * (.4 + .17 * i)), bind='ua' + S, **mar); ti = .4 + .17 * i; m.tube([(c[0] + math.cos(a) * r * 1.01 * math.cos(ti) - g * math.sin(ti) * -.0, c[1] - g * math.cos(a) * r * math.sin(ti) - .008, c[2] + math.sin(a) * r * 1.05, .0105) for a in np.linspace(0, 2 * pi, 33)], GO, 8, cap=False, bind='ua' + S, **eng)
        c = u + [g * .018, .012, 0]; m.sheet(lambda a, v: tuple(c + np.array([g * (.02 + .088 * math.sin(v * 1.5)), .082 * math.cos(v * 1.5) - .03 * v, (a - .5) * .07 * (1 - .6 * v)])), 8, 10, GO, .006, bind='ua' + S, **eng)
        # hands of small plates over gold joints; the grip runs along z
        d = (h - f) / np.linalg.norm(h - f); m.ico(.034, tuple(h), GO, 2, bind='hd' + S, **mech); m.box((.034, .078, .092), tuple(h + [g * .012, -.05, .0]), DK, rot=(0, 0, g * .16), bevel=.012, bind='hd' + S, **mech); m.box((.016, .066, .088), tuple(h + [g * .031, -.05, 0]), MAR, rot=(0, 0, g * .16), bevel=.007, bind='hd' + S, **mar); r = .03 if S == 'R' else .036; ax = h + [0, -.095, 0]
        for i in range(4):
            z = -.036 + .024 * i; ang = [.35, -.55, -1.5, -2.5] if S == 'R' else [.35, -.35, -.95, -1.6]; ang = [a - (.05 * abs(i - 1.5)) for a in ang]; K = [ax + np.array([g * math.cos(a) * r, math.sin(a) * r, z]) for a in ang]
            for j in range(3): n_ = K[j + 1] - K[j]; out = (K[j] + K[j + 1]) / 2 - ax - [0, 0, z]; out /= np.linalg.norm(out); m.tube([(*L(K[j], K[j + 1], x), .0072) for x in (0, 1)], GO, 6, bind='hd' + S, **mech); m.tube([(*(L(K[j], K[j + 1], x) + out * .0028), w) for x, w in ((.12, .007), (.22, .0098 - .0008 * j), (.8, .0092 - .0008 * j), (.9, .0065))], MAR, 8, bind='hd' + S, **mar)
        K = [h + np.array(p) * [g, 1, 1] for p in ((.0, -.03, .045), (-.018, -.06, .06), (-.036, -.092, .052), (-.034, -.115, .04))]
        for j in range(3): m.tube([(*L(K[j], K[j + 1], x), .0082) for x in (0, 1)], GO, 6, bind='hd' + S, **mech); m.tube([(*L(K[j], K[j + 1], x), w) for x, w in ((.12, .008), (.25, .0115), (.8, .0108), (.92, .007))], MAR, 8, bind='hd' + S, **mar)
        # legs
        m.tube(P(t, s, ((-.12, .092), (.1, .1), (.6, .078), (1, .058))) + P(s, q, ((.2, .062), (.75, .048), (1, .045))), DK, 14, bind=['th' + S, 'sh' + S, 'ft' + S], **mech); m.tube(P(t, s, ((-.06, .09), (0, .106), (.16, .112), (.45, .104), (.72, .086), (.82, .074))), MAR, 22, sq=1.06, bind='th' + S, **mar); m.tube([(*(L(t, s, x) + [g * r * .82, 0, r * .62]), .007) for x, r in ((.02, .108), (.2, .114), (.45, .107), (.72, .088), (.8, .08))], GO, 7, bind='th' + S, **gold); m.tube([(*(L(t, s, x) + [-g * r * .55, 0, r * .88]), .005) for x, r in ((.12, .114), (.45, .107), (.78, .084))], GO, 7, bind='th' + S, **gold)
        m.ico((.058, .07, .05), (s[0], s[1] + .012, s[2] + .046), MAR, 3, bind='sh' + S, **mar); [m.lathe([(.001, .014), (.02, .014), (.024, .008), (.036, .006), (.038, -.01)], (s[0] + e * .058, s[1], s[2]), GO, 18, rot=(0, 0, -e * pi / 2), bind='sh' + S, **eng) for e in (1, -1)]; m.tube([(s[0] + math.cos(a) * .062, s[1] - .035 + math.sin(a) * .035, s[2] + .062 - abs(math.cos(a)) * .03, .006) for a in np.linspace(pi, 2 * pi, 11)], GO, 7, bind='sh' + S, **gold)
        m.rings([(.455, .062, .068, q[0], .004), (.42, .078, .084, q[0], -.002), (.33, .082, .092, q[0], -.012), (.22, .066, .074, q[0], -.012), (.13, .056, .064, q[0], -.015)], MAR, 26, bind='sh' + S, pw=2.3, **mar); m.tube([(q[0], y, z, .0065) for y, z in ((.445, .075), (.38, .087), (.28, .078), (.16, .055))], GO, 7, bind='sh' + S, **gold); [m.tube([(q[0] + g_ * x, y, z, .005) for x, y, z in ((.03, .45, .066), (.066, .37, .05), (.052, .24, .048), (.03, .15, .045))], GO, 6, bind='sh' + S, **gold) for g_ in (1, -1)]
        k = 1.12; v = [(-.05, -.085), (.05, -.085), (.064, .06), (.05, .155), (.02, .185), (-.02, .185), (-.05, .155), (-.064, .06)]; up = (.13, .13, .115, .062, .052, .052, .062, .115); bm = bmesh.new(); lo = [bm.verts.new((x * k + q[0], .022, z * k + q[2] + .02)) for x, z in v]; hi = [bm.verts.new((x * k * .74 + q[0], y, z * k * .86 + q[2] + .018)) for (x, z), y in zip(v, up)]; bm.faces.new(lo); bm.faces.new(hi[::-1]); [bm.faces.new((lo[i], hi[i], hi[(i + 1) % 8], lo[(i + 1) % 8])) for i in range(8)]; m.bm(bm, MAR, bind='ft' + S, bevel=.018, seg=4, **mar)
        m.rings([(.026, .075, .152, q[0], q[2] + .076), (0, .073, .15, q[0], q[2] + .076)], 0xd8cfc0, 24, bind='ft' + S, pw=3, **mar); m.rings([(.034, .0755, .153, q[0], q[2] + .076), (.026, .0765, .154, q[0], q[2] + .076)], GO, 24, bind='ft' + S, pw=3, cap=False, **gold); [m.tube([(q[0] - .062, y - .035, z - .02, .008), (q[0] - .04, y + .008, z, .011), (q[0], y + .02, z + .008, .012), (q[0] + .04, y + .008, z, .011), (q[0] + .062, y - .035, z - .02, .008)], c, 8, bind='ft' + S, **k_) for y, z, c, k_ in ((.105, .085, MAR, mar), (.085, .118, GO, gold))]; [m.lathe([(.001, .012), (.014, .012), (.017, .006), (.027, .004), (.028, -.012)], (q[0] + e * .058, q[1] + .02, q[2]), GO, 16, rot=(0, 0, -e * pi / 2), bind='ft' + S, **eng) for e in (1, -1)]
        # lapels and high collar
        def lap(a, v): y = 1.575 - .25 * v; x = .098 + .06 * sm(0, .35, v) - .035 * v; w = .05 + .03 * math.sin(min(1, v * 1.2) * pi); return (g * (x + (a - .5) * w * 1.35), y + .035 * (a - .5) * 2 * (1 - v), L(.03, .186, sm(0, .5, v)) + .012 - .055 * a * (1 - .3 * v))
        m.sheet(lap, 8, 16, GO, .009, bind='chest', **eng); m.sheet(lambda a, v: tuple(np.array(lap(.5 + (a - .5) * .42, .08 + .84 * v)) + [0, 0, .011]), 5, 14, MAR, .004, bind='chest', **mar)
    m.both(side)
    m.sheet(lambda u, v: (math.sin((u - .5) * 3.7) * (.118 - .012 * v) * (1 + .3 * v), 1.6 - .13 * v - .02 * abs(u - .5) * 2, -.025 - math.cos((u - .5) * 3.7) * (.1 + .02 * v)), 24, 7, GO, .01, bind='chest', **eng)
    # the cape: white silk, gold hems
    def cape(u, v, o=0): a = (u - .5) * 2; ww = L(.235, .47, v ** .8); fold = (.012 + .03 * v) * math.sin(a * 13 + math.sin(v * 3) * .8) + .012 * math.sin(a * 5 + 1) * v; dr = .05 * math.sin(v * pi) ** 2 * math.cos(a * 1.4) * (1 - v); return (a * ww, 1.515 - 1.4 * v - .06 * a * a * (1 - v) - dr * .4, -.155 - .15 * v ** 1.2 + .17 * (1 - v) * a * a + fold + o)
    m.sheet(cape, 56, 34, CL_, .008, bind=['cp1', 'cp2', 'cp3'], metal=.15, rough=.62, paint=.06, edge=.15, flat=80); [m.sheet(lambda u, v, e=e: cape(e * .955 + u * .045, v, -.006), 3, 34, MAR, .014, bind=['cp1', 'cp2', 'cp3'], **mar) for e in (0, 1)]; [m.tube([(*np.array(cape(e, v, -.004)), .0055) for v in np.linspace(0, 1, 40)], GO, 6, bind=['cp1', 'cp2', 'cp3'], **gold) for e in (.002, .047, .953, .998)]; m.sheet(lambda u, v: cape(u, .962 + .038 * v, -.006), 56, 2, MAR, .014, bind='cp3', **mar); [m.tube([(*np.array(cape(u, v, -.004)), .0055) for u in np.linspace(0, 1, 70)], GO, 6, bind='cp3', **gold) for v in (.962, .999)]
    def cowl(u, v): a = (u - .5) * 2; sag = (1 - a * a) * v; return (a * (.205 + .035 * v), 1.525 - .035 * v - .24 * sag, -.135 + .1 * a * a - .045 * (1 - a * a) - .055 * math.sin(v * pi * .5) * (1 - a * a) + .011 * math.sin(v * 21 + a * a * 2) * (1 - .6 * a * a))
    m.sheet(cowl, 40, 36, CL_, .006, bind=['chest', 'cp1'], metal=.15, rough=.62, paint=.06, edge=.15, flat=80)
def ribbon(U, R, w, cy, cz, th):   # a flat band following the ring U, for the letter
    v, f = [], []
    for c, s in U: v += [(c * (R - w), cy + s * (R - w), cz + th * .6), (c * (R + w), cy + s * (R + w), cz + th * .6), (c * (R + w), cy + s * (R + w), cz - th), (c * (R - w), cy + s * (R - w), cz - th)]
    n = len(U)
    for i in range(n - 1): f += [[i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j][::-1] for j in range(4)]
    return v, f + [[0, 1, 2, 3], [n * 4 - 1, n * 4 - 2, n * 4 - 3, n * 4 - 4]]
def lightblade():
    m = Mdl('w_light'); GO = 0xd9a441; g, e = dict(metal=.9, rough=.26, paint=.06), dict(metal=.8, rough=.32, paint=.06)
    m.lathe([(.001, -.135), (.019, -.135), (.022, -.128), (.022, -.112), (.017, -.107), (.0175, -.06), (.0165, .03), (.0155, .034), (.0155, .05), (.021, .054), (.022, .07), (.0165, .076), (.016, .1), (.0215, .106), (.023, .124), (.019, .138), (.013, .14), (.013, .125), (.001, .125)], (0, 0, 0), GO, 24, **e)
    for i in range(6): a = i / 6 * 2 * pi; m.box((.0055, .085, .005), (math.cos(a) * .0185, -.018, math.sin(a) * .0185), GO, rot=(0, -a + pi / 2, 0), bevel=.0015, **g)
    m.box((.009, .024, .009), (0, .088, .019), 0xe9e2d6, bevel=.003, metal=.3, rough=.2, paint=0); m.ico(.004, (0, .062, .0225), 0x6fc0ff, 1, glow=3, paint=0, ao=0); [m.lathe([(.0235, y), (.0245, y + .003), (.0235, y + .006)], (0, 0, 0), 0x6b4a1e, 20, **g) for y in (-.123, .058, .11)]
def bones_of(m, V, bind):
    n = len(V); I = np.zeros((n, 2), int); W = np.tile([1.0, 0], (n, 1)); ix = m.b.index
    if bind is None: return I, W
    if isinstance(bind, str) and bind in m.b: I[:] = ix(bind); return I, W
    if bind in ('skirt', 'tabard', 'apron'):
        t = sm(.98, .55, V[:, 1]); s = np.where(V[:, 0] >= 0, 1, 0); I[:, 0] = ix('hips'); I[:, 1] = np.where(s, ix('thL'), ix('thR')); w = t * (.62 * np.clip(np.abs(V[:, 0]) / .09, 0, 1) if bind == 'skirt' else .45 * np.clip(np.abs(V[:, 0]) / .05, 0, 1)); hi = V[:, 1] > 1.02
        if bind == 'apron': I[hi, 0] = ix('spine'); up = V[:, 1] > 1.22; I[up, 0] = ix('chest')
        return I, np.stack([1 - w, w], 1)
    J = np.array([m.rig[b] for b in bind], float); D = np.diff(J, axis=0) if len(J) > 1 else np.zeros((1, 3)); L = np.linalg.norm(D, axis=1); S = np.concatenate([[0], np.cumsum(L)]); best = np.full(n, 1e9); s = np.zeros(n)
    for i in range(len(D)):
        t = ((V - J[i]) @ D[i]) / L[i] ** 2; tc = np.clip(t, 0 if i else -9, 1 if i < len(D) - 1 else 9); d = np.linalg.norm(V - J[i] - D[i] * np.clip(t, 0, 1)[:, None], axis=1); q = d < best; best[q] = d[q]; s[q] = (S[i] + tc * L[i])[q]
    I[:] = ix(bind[0])
    for i in range(1, len(bind)):
        w = .3 * min(L[i - 1], L[i] if i < len(L) else L[i - 1]); t = sm(S[i] - w, S[i] + w, s); q = t > 0; I[q, 0] = ix(bind[i]); I[q, 1] = ix(bind[i - 1]); W[q] = np.stack([t, 1 - t], 1)[q]
    return I, W
def fan(n, k=26):
    i = np.arange(k) + .5; ph = np.arccos(1 - i / k); th = pi * (1 + 5 ** .5) * i; return np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1)
def finish(m):
    allv, allf, off = [], [], 0
    for p in m.parts:
        allv += [tuple(q) for q in p['v']]; allf += [[a + off for a in q] for q in p['f']]; off += len(p['v'])
    T = BVHTree.FromPolygons(allv, allf); H = np.array(allv); size = np.ptp(H, 0).max(); reach = max(.12, min(1.6, size * .16)); F = fan(0, 22); out = {k: [] for k in 'pncmiw'}; tri = []; base = 0; y0, y1 = H[:, 1].min(), H[:, 1].max(); beasty = m.rig is not None
    for p in m.parts:
        me = bpy.data.meshes.new('t'); me.from_pydata([tuple(q) for q in p['v']], [], p['f']); me.validate(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(p['flat']); me.calc_normals_split(); me.calc_loop_triangles()
        nl = len(me.loops); V = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); lv = np.zeros(nl, int); me.loops.foreach_get('vertex_index', lv); ln = np.zeros(nl * 3); me.loops.foreach_get('normal', ln); ln = ln.reshape(-1, 3); vn = np.zeros(len(V) * 3); me.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3)
        E = np.zeros(len(me.edges) * 2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); lt = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', lt)
        cv = np.zeros(len(V)); cnt = np.zeros(len(V)); d = V[E[:, 1]] - V[E[:, 0]]; L = np.linalg.norm(d, axis=1) + 1e-9
        for a, b, s in ((0, 1, 1), (1, 0, -1)): np.add.at(cv, E[:, a], -(d * s * vn[E[:, a]]).sum(1) / L); np.add.at(cnt, E[:, a], 1)
        cv = np.clip(cv / np.maximum(cnt, 1), -1, 1); key = np.concatenate([lv[:, None], np.round(ln * 40)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); P = V[lv[first]]; N = ln[first]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        ao = np.ones(len(P)); up = np.where(np.abs(N[:, :1]) < .9, [[1, 0, 0]], [[0, 1, 0]]); t1 = np.cross(N, up); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(N, t1); fl = p['mat'][2] > 1.2; dim = p['ao']
        if not fl and dim:
            for i in range(len(P)):
                o = Vector(P[i] + N[i] * .006 * max(1, size * .2)); h = 0
                for q in F:
                    r = T.ray_cast(o, Vector(t1[i] * q[0] + t2[i] * q[1] + N[i] * q[2]), reach)
                    if r[0] is not None: h += 1 - .6 * r[3] / reach
                ao[i] = 1 - h / len(F)
        c = np.tile(p['col'], (len(P), 1)); nz = np.array([noise.noise(Vector(q * (3.2 if beasty else 1.1)) + Vector((7, 3, 1))) for q in P]); ph = (P[:, 1] - p['v'][:, 1].min()) / (np.ptp(p['v'][:, 1]) + 1e-6)
        if not fl:   # painted light: warm tops, cool feet, bright edges, dark folds
            k = p['paint']; c = c * (1 + k * (ph - .45) * 1.1 + k * nz * .8)[:, None]; e = np.clip(cv[lv[first]] * 2.2, 0, 1) * p['edge']; c = c + (c * .55 + .05) * e[:, None]; sh = ao ** 1.25; c = c * (.26 + .74 * sh)[:, None]; cool = (1 - sh)[:, None]; c = c * (1 - cool * [.10, .06, -.10]) * (1 + .10 * N[:, 1:2] * [1, .9, .6])
        if p['soft'] is not None: q = P - p['soft']; q /= np.linalg.norm(q, axis=1, keepdims=True); N = N * .3 + q * .7; N /= np.linalg.norm(N, axis=1, keepdims=True)
        I, W = bones_of(m, P, p['bind']) if m.rig else (np.zeros((len(P), 2), int), np.tile([1.0, 0], (len(P), 1))); r, mt, gl, sw = p['mat']; hh = (P[:, 1] - y0) / (y1 - y0 + 1e-6)
        out['p'].append(P); out['n'].append(N); out['c'].append(np.clip(c, 0, 1)); out['m'].append(np.stack([np.full(len(P), r), np.full(len(P), mt), np.full(len(P), gl / 4), sw * hh], 1)); out['i'].append(I); out['w'].append(W[:, 0]); tri.append(inv[lt].reshape(-1, 3) + base); base += len(P); bpy.data.meshes.remove(me)
    m.o = {k: np.concatenate(v) for k, v in out.items()}; m.t = np.concatenate(tri); a = m.o['p'][m.t]; ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1); m.t = m.t[ar > 1e-10]
heroW(); heroR(); heroS(); husk('husk', 0x5a4a3a); husk('huskb', 0x3f4f4a); husk('knight', 0x7a2f2a, True); mudling(); golem(); folk('folk_m', 0x7a8f4a, 0x5a4632, 0x5a3a20, hat=0xd8b45a); folk('folk_f', 0xb8564a, 0x7a3a3f, 0x3a2418, dress=True, apron=0xf0e6d0); folk('elder', 0x3f5f8a, 0x2f4668, 0xe6e2da, dress=True, beard=0xe6e2da); folk('smith', 0x8a5a3a, 0x4a3a30, 0x2a1c14, skin=0x7f5236, beard=0x2a1c14, apron=0x5a3a24, b=1.14)
widow(); rime(); toller(); beasts(); weapons(); nature(); village(); ruins()
colin(); lightblade(); MODELS = {k: v for k, v in MODELS.items() if (k in ONLY if ONLY else k not in ('colin', 'w_light'))}   # Colin lives in his own file
blob = b''; head = {}
for k, m in MODELS.items():
    finish(m); o = m.o; lo, hi = o['p'].min(0), o['p'].max(0); n = len(o['p']); e = dict(o=len(blob), n=n, t=len(m.t), lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), wide=n > 65535)
    blob += np.round((o['p'] - lo) / np.maximum(hi - lo, 1e-6) * 65535).astype('<u2').tobytes(); blob += b'\0' * (-len(blob) % 4); blob += np.round(o['n'] * 127).astype('i1').tobytes(); blob += b'\0' * (-len(blob) % 4); blob += np.round(o['c'] ** (1 / 2.2) * 255).astype('u1').tobytes(); blob += b'\0' * (-len(blob) % 4); blob += np.round(np.clip(o['m'], 0, 1) * 255).astype('u1').tobytes()
    if m.rig: e['rig'] = {b: [*np.round(m.rig[b], 4).tolist(), m.par[b]] for b in m.b}; blob += o['i'].astype('u1').tobytes(); blob += b'\0' * (-len(blob) % 4); blob += np.round(o['w'] * 255).astype('u1').tobytes(); blob += b'\0' * (-len(blob) % 4)
    blob += m.t.astype('<u4' if e['wide'] else '<u2').tobytes(); blob += b'\0' * (-len(blob) % 4); head[k] = e
h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4); os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True); open(OUT, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + blob, 9)); print('MODELS', len(head), 'tris', sum(e['t'] for e in head.values()), 'gz', os.path.getsize(OUT)); print('TRIS', {k: e['t'] for k, e in head.items()})
if PREV:
    os.makedirs(PREV, exist_ok=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Standard'; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .52, .62, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8
    mt = bpy.data.materials.new('v'); mt.use_nodes = True; nt = mt.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'C'; g = nt.nodes.new('ShaderNodeVertexColor'); g.layer_name = 'G'; b = nt.nodes['Principled BSDF']; nt.links.new(a.outputs[0], b.inputs['Base Color']); nt.links.new(g.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.5; b.inputs['Roughness'].default_value = .6
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.4; l.angle = .1; l.color = (1, .92, .78); lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.75, .3, .5); sc.collection.objects.link(lo); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; sc.collection.objects.link(cam); sc.camera = cam; names = list(MODELS); sheets = [names[i:i + 12] for i in range(0, len(names), 12)]
    for si, S in enumerate(sheets):
        obs = []
        for i, k in enumerate(S):
            o = MODELS[k].o; P = o['p']; c = (P.min(0) + P.max(0)) / 2; q = (P - c) / max(np.ptp(P[:, 1]), np.ptp(P[:, 0]) * .8, np.ptp(P[:, 2]) * .8); an = .5; q = np.stack([q[:, 0] * math.cos(an) + q[:, 2] * math.sin(an), -(q[:, 2] * math.cos(an) - q[:, 0] * math.sin(an)), q[:, 1]], 1); q[:, 0] += (i % 6) * 1.12; q[:, 2] -= (i // 6) * 1.12
            me = bpy.data.meshes.new(k); me.from_pydata(q.tolist(), [], m_.tolist() if (m_ := MODELS[k].t) is not None else []); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); N = o['n']; me.use_auto_smooth = True; me.normals_split_custom_set_from_vertices(np.stack([N[:, 0] * math.cos(an) + N[:, 2] * math.sin(an), -(N[:, 2] * math.cos(an) - N[:, 0] * math.sin(an)), N[:, 1]], 1).tolist())
            for nm, C in (('C', o['c']), ('G', o['c'] * np.minimum(o['m'][:, 2:3] * 4, 2))): me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[C, np.ones(len(C))].reshape(-1))
            me.materials.append(mt); ob = bpy.data.objects.new(k, me); sc.collection.objects.link(ob); obs.append(ob)
        cam.data.ortho_scale = 6.9; cam.location = (2.8, -10, -.56 + 1.0); cam.rotation_euler = (pi / 2 - .1, 0, 0); sc.render.resolution_x, sc.render.resolution_y = 1740, 600; sc.render.filepath = f'{PREV}/s{si}.png'; bpy.ops.render.render(write_still=True); [bpy.data.objects.remove(o) for o in obs]
