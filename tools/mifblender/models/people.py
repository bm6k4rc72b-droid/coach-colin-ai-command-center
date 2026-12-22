# The people of Solmar: two leads, townsfolk, police and crews. Bodies, faces and skin weights start from the MakeHuman
# base mesh and targets (CC0, github.com/makehumancommunity/makehuman); the clothes, shoes, hair, hats and gear are built
# here on top of each body (shells cut from it, eased off the skin, creased and hemmed), then everything is thinned,
# weighted to the game's own bones and written as one GLB with colours, not textures.
#   MH=/path/to/makehuman/makehuman/data blender -b --factory-startup --python people.py -- out.glb [preview-dir [name,name]]
#   npx gltf-transform meshopt out.glb ../../../ravens-creed-web/assets/solpeople.glb --level high
# Frame: x left, y up, z forward, metres; every body stands 1.78 high (the game scales people). uv.x = which colour the
# game may swap (0 fixed, 1 skin, 2 top, 3 bottoms, 4 shoes, 5 hair, 6 second top colour), uv.y = roughness.
import bpy, bmesh, sys, os, json, math, struct, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; PREV = argv[1] if len(argv) > 1 else None; ONLY = argv[2].split(',') if len(argv) > 2 else None
MH = os.environ['MH']; H = 1.78; rng = np.random.default_rng(7)
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'thL', 'shL', 'ftL', 'uaR', 'faR', 'thR', 'shR', 'ftR', 'hdL', 'hdR']
SKIN, TOP, BOT, SHOE, HAIR, TOP2, FIX = 1, 2, 3, 4, 5, 6, 0

# ---------------------------------------------------------------- the base
BV, BF, cur = [], {}, None
for l in open(MH + '/3dobjs/base.obj'):
    if l.startswith('v '): BV.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): cur = l.split()[1]; BF.setdefault(cur, [])
    elif l.startswith('f '): BF[cur].append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
BV = np.array(BV); BODY = [f for f in BF['body']]; NB = 13380
SK = json.load(open(MH + '/rigs/default.mhskel')); WT = json.load(open(MH + '/rigs/default_weights.mhw'))['weights']
_tc = {}
def target(path):
    if path not in _tc:
        i, d = [], []
        for l in open(f'{MH}/targets/{path}.target'):
            q = l.split()
            if len(q) == 4 and q[0][0] != '#': i.append(int(q[0])); d.append([float(x) for x in q[1:]])
        _tc[path] = (np.array(i, int), np.array(d).reshape(-1, 3))
    return _tc[path]
def game_bone(b):
    s = 'L' if b.endswith('.L') else 'R'
    if b.startswith(('upperarm',)): return 'ua' + s
    if b.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal')): return 'fa' + s
    if b.startswith('upperleg'): return 'th' + s
    if b.startswith('lowerleg'): return 'sh' + s
    if b.startswith(('foot', 'toe')): return 'ft' + s
    if b in ('root', 'spine05') or b.startswith('pelvis'): return 'hips'
    if b in ('spine04', 'spine03'): return 'spine'
    if b.startswith(('spine', 'breast', 'clavicle', 'shoulder')): return 'chest'
    if b.startswith('neck'): return 'neck'
    return 'head'
NV = len(BV); W = np.zeros((NV, len(BONES))); LIP = np.zeros(NV); LID = np.zeros(NV); HAND = np.zeros(NV); BUST = np.zeros(NV)
for b, L in WT.items():
    k = BONES.index(game_bone(b)); a = np.array(L); i = a[:, 0].astype(int); W[i, k] += a[:, 1]
    if b.startswith('oris'): LIP[i] += a[:, 1]
    if b.startswith('orbicularis'): LID[i] += a[:, 1]
    if b.startswith(('wrist', 'finger', 'metacarpal')): HAND[i] += a[:, 1]
    if b.startswith('breast'): BUST[i] += a[:, 1]
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)

def rot(axis, a):
    x, y, z = axis / (np.linalg.norm(axis) + 1e-12); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def body(sex, eth, muscle=0, weight=0, height=0, face=(), curl=.45):
    """eth: {'african':a,'asian':b,'caucasian':c}; muscle, weight, height in -1..1; face: [(target, amount)]"""
    V = BV.copy(); add = lambda p, k: k and V.__setitem__(target(p)[0], V[target(p)[0]] + target(p)[1] * k)
    for e, k in eth.items(): add(f'macrodetails/{e}-{sex}-young', k)
    lv = lambda v, w: [(w[0], max(0, -v)), ('average' + w[2], 1 - abs(v)), (w[1], max(0, v))]
    for mn, mk in lv(muscle, ('minmuscle', 'maxmuscle', 'muscle')):
        for wn, wk in lv(weight, ('minweight', 'maxweight', 'weight')):
            if mk * wk:
                add(f'macrodetails/universal-{sex}-young-{mn}-{wn}', mk * wk)
                if height: add(f"macrodetails/height/{sex}-young-{mn}-{wn}-{'max' if height > 0 else 'min'}height", mk * wk * abs(height))
    for p, k in face: add(p, k)
    J = {k: V[v].mean(0) for k, v in SK['joints'].items()}; B = SK['bones']
    # relax the hands: curl the fingers a little about the knuckle line
    for s in 'LR':
        kn = J[B[f'finger2-1.{s}']['head']] - J[B[f'finger5-1.{s}']['head']]
        fd = J[B[f'finger3-1.{s}']['tail']] - J[B[f'finger3-1.{s}']['head']]; pn = np.cross(kn, fd); sgn = 1
        for n in range(1, 6):
            ax = kn if n > 1 else np.cross(J[B[f'finger1-2.{s}']['tail']] - J[B[f'finger1-2.{s}']['head']], pn)
            for seg in (3, 2, 1):
                bs = [f'finger{n}-{q}.{s}' for q in range(seg, 4)]; m = np.zeros(NV)
                for b in bs:
                    if b in WT: a = np.array(WT[b]); m[a[:, 0].astype(int)] += a[:, 1]
                p = J[B[f'finger{n}-{seg}.{s}']['head']]; ang = curl * (1 if n > 1 else .35) * (1.15 if seg > 1 else .8) * (1 if s == 'L' else -1)
                R = rot(ax, ang); i = m > 0; V[i] += ((V[i] - p) @ R.T + p - V[i]) * np.minimum(m[i], 1)[:, None]
    lo = V[:NB, 1].min(); k = H / (V[:NB, 1].max() - lo); off = np.array([0, lo, 0]); V = (V - off) * k; J = {n: (v - off) * k for n, v in J.items()}
    h = lambda b, e='head': J[B[b][e]]
    P = {'hips': (h('upperleg01.L') + h('upperleg01.R')) / 2 + [0, .055, 0], 'spine': h('spine04'), 'chest': h('spine02'), 'neck': h('neck01'), 'head': h('head')}
    for s in 'LR':
        P['ua' + s] = h('upperarm01.' + s); P['fa' + s] = h('lowerarm01.' + s); P['hd' + s] = (h('finger3-1.' + s) + h('wrist.' + s)) / 2; P['th' + s] = h('upperleg01.' + s); P['sh' + s] = h('lowerleg01.' + s); P['ft' + s] = h('foot.' + s)
    z0 = P['hips'][2] * .5 + P['chest'][2] * .5; sh = np.array([0, 0, z0]); V = V - sh; P = {n: v - sh for n, v in P.items()}
    return V, P

# ---------------------------------------------------------------- mesh helpers (plain arrays in, plain arrays out)
class M:   # verts, polygon faces, and per-vertex colour (rgb), slot, roughness
    def __init__(s, v, f, col=(.5, .5, .5), slot=0, rough=.8):
        s.v = np.array(v, float).reshape(-1, 3); s.f = [list(q) for q in f]; n = len(s.v); s.c = np.tile(np.array(col, float), (n, 1)) if np.ndim(col) == 1 else np.array(col, float); s.s = np.full(n, float(slot)); s.r = np.full(n, float(rough)); s.w = None; s.bone = None
def sub(V, F):
    F = [list(f) for f in F]; u = np.unique(np.concatenate([np.array(f) for f in F])); m = -np.ones(len(V), int); m[u] = range(len(u)); return V[u], [[int(m[i]) for i in f] for f in F], u
def normals(v, f):
    n = np.zeros_like(v)
    for k in (3, 4):
        q = np.array([x for x in f if len(x) == k], int)
        if not len(q): continue
        a = np.cross(v[q[:, 1]] - v[q[:, 0]], v[q[:, 2]] - v[q[:, 0]]) if k == 3 else np.cross(v[q[:, 2]] - v[q[:, 0]], v[q[:, 3]] - v[q[:, 1]])
        for j in range(k): np.add.at(n, q[:, j], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def edges(f):
    e = np.array([(a, b) for q in f for a, b in zip(q, q[1:] + q[:1])]); return e
def lap(v, f, it, k=.5, pin=None):
    e = edges(f); e = np.unique(np.sort(e, 1), axis=0); n = np.zeros(len(v)); np.add.at(n, e[:, 0], 1); np.add.at(n, e[:, 1], 1); v = v.copy()
    for _ in range(it):
        a = np.zeros_like(v); np.add.at(a, e[:, 0], v[e[:, 1]]); np.add.at(a, e[:, 1], v[e[:, 0]]); d = (a / np.maximum(n, 1)[:, None] - v) * k
        if pin is not None: d *= (1 - pin)[:, None]
        v += d
    return v
def rim(f):   # boundary edges, wound with their face
    e = edges(f); key = {}
    for a, b in e: key[(min(a, b), max(a, b))] = key.get((min(a, b), max(a, b)), 0) + 1
    return [(a, b) for a, b in e if key[(min(a, b), max(a, b))] == 1]
def evenrim(v, f, it=14, bvh=None):   # iron the stair-steps out of a cut edge
    r = rim(f); nb = {}; [nb.setdefault(a, []).append(b) or nb.setdefault(b, []).append(a) for a, b in r]; i = np.array(sorted(nb)); v = v.copy(); A = [np.array(nb[k]) for k in i]
    for _ in range(it): v[i] = v[i] * .4 + np.array([v[a].mean(0) for a in A]) * .6
    return lap(v, f, 2, .4, pin=np.isin(np.arange(len(v)), i).astype(float))
def tri(f):
    out = []
    for q in f:
        for i in range(1, len(q) - 1): out.append((q[0], q[i], q[i + 1]))
    return np.array(out, int).reshape(-1, 3)
def to_bm(m): me = bpy.data.meshes.new('t'); me.from_pydata([tuple(p) for p in m.v], [], m.f); return me
def subdivide(v, f):
    me = to_bm(M(v, f)); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob); q = ob.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = 1; q.boundary_smooth = 'PRESERVE_CORNERS'
    d = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.array([x.co[:] for x in d.vertices]); F = [list(p.vertices) for p in d.polygons]; bpy.data.objects.remove(ob); return V, F
def bisect(v, f, co, no):   # keep the side the normal points away from
    me = to_bm(M(v, f)); bm = bmesh.new(); bm.from_mesh(me); g = bm.verts[:] + bm.edges[:] + bm.faces[:]; bmesh.ops.bisect_plane(bm, geom=g, plane_co=co, plane_no=no, dist=1e-5, clear_outer=True); bm.to_mesh(me); bm.free()
    return np.array([x.co[:] for x in me.vertices]).reshape(-1, 3), [list(p.vertices) for p in me.polygons]
def noise(p, s, seed=0):   # smooth value noise
    q = p * s + seed * 17.3; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); r = 0
    def h(a): n = (a[:, 0] * 73856093) ^ (a[:, 1] * 19349663) ^ (a[:, 2] * 83492791); n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) & 0xffff) / 65535.
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): r = r + h(i + [dx, dy, dz]) * (t[:, 0] if dx else 1 - t[:, 0]) * (t[:, 1] if dy else 1 - t[:, 1]) * (t[:, 2] if dz else 1 - t[:, 2])
    return r * 2 - 1
def thin(m, n):   # decimate to about n triangles, carrying colours and slots over from the nearest original point
    if sum(len(q) - 2 for q in m.f) <= n: return m
    me = to_bm(m); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob); q = ob.modifiers.new('d', 'DECIMATE'); q.ratio = n / sum(len(q) - 2 for q in m.f); q.use_symmetry = False
    d = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v = np.array([x.co[:] for x in d.vertices]); f = [list(p.vertices) for p in d.polygons]; bpy.data.objects.remove(ob)
    kd = KDTree(len(m.v)); [kd.insert(p, i) for i, p in enumerate(m.v)]; kd.balance(); o = M(v, f); idx = [[(i, 1 / (d + 1e-5)) for _, i, d in kd.find_n(p, 3)] for p in v]
    I = np.array([[i for i, _ in x] for x in idx]); K = np.array([[k for _, k in x] for x in idx]); K /= K.sum(1, keepdims=True); o.c = (m.c[I] * K[..., None]).sum(1); o.r = (m.r[I] * K).sum(1); o.s = m.s[I[:, 0]]; o.bone = m.bone; o.w = None if m.w is None else (m.w[I] * K[..., None]).sum(1); return o
def lathe(prof, n=24, sx=1, sz=1): v = [(r * math.sin(a) * sx, y, r * math.cos(a) * sz) for r, y in prof for a in np.linspace(0, 2 * math.pi, n, False)]; return np.array(v), [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(prof) - 1) for j in range(n)]
def box(c, s, col, bone, slot=0, rough=.6, r=None, bev=.004):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s) * .4), segments=1, affect='EDGES'); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
    v = np.array([x.co[:] for x in me.vertices]); v = v @ np.array(r).T if r is not None else v; m = M(v + np.array(c), [list(p.vertices) for p in me.polygons], col, slot, rough); m.bone = bone; return m
def tube(pts, r, col, slot, rough, bone=None, n=6, closed=False):
    pts = np.array(pts, float); r = np.broadcast_to(r, len(pts)); v, f = [], []
    for i, p in enumerate(pts):
        t = pts[(i + 1) % len(pts) if closed else min(i + 1, len(pts) - 1)] - pts[i - 1 if closed or i else 0]; t /= np.linalg.norm(t) + 1e-9; u = np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(t, u)
        v += [p + r[i] * (math.cos(a) * u + math.sin(a) * w) for a in np.linspace(0, 2 * math.pi, n, False)]
    for i in range(len(pts) - (0 if closed else 1)): f += [[i * n + j, i * n + (j + 1) % n, ((i + 1) % len(pts)) * n + (j + 1) % n, ((i + 1) % len(pts)) * n + j] for j in range(n)]
    m = M(v, f, col, slot, rough); m.bone = bone; return m

# ---------------------------------------------------------------- a person
class Person:
    def __init__(s, name, sex, eth, build=(0, 0, 0), face=(), skin=(.62, .4, .28), curl=.45, tris=9000):
        s.name, s.sex, s.skin, s.tris = name, sex, np.array(skin), tris; s.V, s.P = body(sex, eth, *build, face, curl); s.parts = []; s.hide = np.zeros(NB, bool)
        s.B = s.V[:NB]; s.N = normals(s.B, BODY); s.T = tri(BODY); s.bvh0 = s.bvh = BVHTree.FromPolygons([tuple(p) for p in s.B], [tuple(map(int, t)) for t in s.T]); s.lay = ([s.B], [s.T]); na = W[:NB, 5] + W[:NB, 6] + W[:NB, 10] + W[:NB, 11] < .3; s.core = BVHTree.FromPolygons([tuple(p) for p in s.B], [tuple(map(int, t)) for t in s.T if na[t].all()]); P = s.P
        # where every skin point lies along its limb: arm 0 shoulder, 1 elbow, 2 wrist; leg 0 hip, 1 knee, 2 ankle
        def along(p, a, b, c):
            ab, bc = b - a, c - b; t1 = ((p - a) @ ab) / (ab @ ab); t2 = ((p - b) @ bc) / (bc @ bc); return np.where(t1 < 1, np.minimum(t1, 1), 1 + np.maximum(t2, 0))
        s.along = along; s.isarm = {k: W[:NB, BONES.index('ua' + k)] + W[:NB, BONES.index('fa' + k)] for k in 'LR'}; s.isleg = {k: W[:NB, BONES.index('th' + k)] + W[:NB, BONES.index('sh' + k)] + W[:NB, BONES.index('ft' + k)] for k in 'LR'}
        s.wr = {k: P['hd' + k] - (P['hd' + k] - P['fa' + k]) * .16 for k in 'LR'}
        s.arm = {k: along(s.B, P['ua' + k], P['fa' + k], s.wr[k]) for k in 'LR'}; s.leg = {k: along(s.B, P['th' + k], P['sh' + k], P['ft' + k]) for k in 'LR'}
        s.head = W[:NB, BONES.index('head')]; s.top = s.B[:, 1].max(); e = s.V[14598:14670], s.V[14670:14742]; s.eye = {'L': e[0].mean(0), 'R': e[1].mean(0)}
    def drape(s, v, f, off, ease, it):   # push a shell off the skin, let it hang, keep it clear of the body
        v = v + normals(v, f) * off
        if it: v = lap(v, f, it, .5, pin=ease)
        for _ in range(2):
            for i, p in enumerate(v):
                q, n, _, d = s.bvh.find_nearest(p); q = np.array(q); n = np.array(n); h = (p - q) @ n
                if h < off * .75: v[i] = p + n * (off * .75 - h)
            v = lap(v, f, 1, .25)
        return v
    def cloth(s, keep, off=.008, it=8, col=(.5, .5, .5), slot=TOP, rough=.88, cuts=(), crease=1., hem=.009, tris=1600, hide=None, folds=None, paint=None, fine=True, w=None):
        F = [q for q in BODY if all(keep[i] for i in q)]; v, f, u = sub(s.B, F)
        for ct in cuts:
            if ct[0] != 'halves': v, f = bisect(v, f, *ct); continue
            pv, pf = [], []; o = 0   # each leg has its own hem plane
            for sg, (co, no) in ((1, ct[1]), (-1, ct[2])): a, b, _ = sub(v, [q for q in f if v[q][:, 0].mean() * sg > 0]); a, b = bisect(a, b, co, no); pv.append(a); pf += [[i + o for i in q] for q in b]; o += len(a)
            v = np.vstack(pv); me = to_bm(M(v, pf)); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free(); v = np.array([x.co[:] for x in me.vertices]); f = [list(x.vertices) for x in me.polygons]
        if fine: v, f = subdivide(v, f)
        r = rim(f); pin = np.zeros(len(v)); pin[[i for e in r for i in e]] = .75; v = s.drape(v, f, off, pin, it); n = normals(v, f)
        if crease:   # folds: long soft ridges, tighter where cloth gathers at joints and the waist
            P = s.P; g = np.zeros(len(v)) + .35
            for k in 'LR':
                for c, a in (('fa', 1.), ('sh', .9), ('ua', .8), ('th', .7), ('ft', 1.)): g += a * np.exp(-(np.linalg.norm(v - P[c + k], axis=1) / .1) ** 2)
            g += .7 * np.exp(-((v[:, 1] - P['spine'][1] + .02) / .07) ** 2) * (np.abs(v[:, 0]) < .22); q = v * [1, 1, 1] + .012 * np.stack([noise(v, 14, 3), noise(v, 14, 4), noise(v, 14, 5)], 1)
            a = 1 - np.abs(noise(q * [.6, 1.7, .6] + [q[0, 0], 0, 0], 17, 1)); b = 1 - np.abs(noise(q * [1.3, .8, 1.3], 24, 2)); v = v + n * ((a ** 3 - .35) * .0062 + (b ** 4 - .25) * .0028)[:, None] * (g * crease)[:, None] * (1 - pin * .9)[:, None]
        if folds is not None: v = folds(v, n)
        base = len(v); n = normals(v, f); R = {}   # hems: turn the edge under
        inn = [];
        for a, b in r:
            for i in (a, b):
                if i not in R: R[i] = base + len(inn); inn.append(v[i] - n[i] * hem)
            f.append([b, a, R[a], R[b]])
        v = np.vstack([v, inn]) if inn else v; c = np.tile(np.array(col, float), (len(v), 1)); m = M(v, f, c, slot, rough); m.c[base:] *= .55
        # a stitched band just inside each hem
        if inn:
            kd = KDTree(len(inn)); [kd.insert(p, i) for i, p in enumerate(inn)]; kd.balance(); d = np.array([kd.find(p)[2] for p in v]); m.c *= (1 - .16 * np.exp(-((d - .02) / .006) ** 2))[:, None]
        if paint: paint(m)
        if w is not None: m.bone = w
        q = thin(m, tris); s.parts.append(q); s.layer(v[:base], [x for x in f if max(x) < base], s.name)
        # skin well inside the garment is never seen: look outward for the cloth, but keep a margin at its hems
        t = BVHTree.FromPolygons([tuple(p) for p in v[:base]], [x for x in f if max(x) < base]); rp = [v[i] for i in R]; kd = KDTree(max(1, len(rp))); [kd.insert(p, i) for i, p in enumerate(rp)]; kd.balance()
        for i in range(NB):
            if keep[i] and not s.hide[i] and t.ray_cast(Vector(s.B[i] - s.N[i] * .004), Vector(s.N[i]), .09)[0] and (not rp or kd.find(s.B[i])[2] > .03): s.hide[i] = True
        return q
    def layer(s, v, f, _=None):   # what is worn next lies over what is worn already
        s.lay[0].append(np.array(v)); s.lay[1].append(tri(f)); o = 0; V, F = [], []
        for a, b in zip(*s.lay): V.append(a); F.append(b + o); o += len(a)
        s.bvh = BVHTree.FromPolygons([tuple(p) for p in np.vstack(V)], [tuple(map(int, t)) for t in np.vstack(F)])
    # --- garments
    def ncut(s, drop=0, tilt=.35): p = s.P['neck'] + np.array([0, .012 - drop, .0]); return (tuple(p), (0, math.cos(tilt), math.sin(tilt)))
    def acut(s, k, a):
        P = s.P; A, B_ = (P['ua' + k], P['fa' + k]) if a <= 1 else (P['fa' + k], s.wr[k]); p = A + (B_ - A) * (a if a <= 1 else a - 1); d = B_ - A; return (tuple(p), tuple(d / np.linalg.norm(d)))
    def lcut(s, k, a): P = s.P; A, B_ = (P['th' + k], P['sh' + k]) if a <= 1 else (P['sh' + k], P['ft' + k]); p = A + (B_ - A) * (a if a <= 1 else a - 1); d = B_ - A; return (tuple(p), tuple(d / np.linalg.norm(d)))
    def upper(s, sleeve=.55, hem=-.07, col=(.5, .5, .5), off=.009, it=14, slot=TOP, neck=0, tilt=.35, **k):
        P = s.P; y0 = P['hips'][1] + hem; arm = np.maximum(s.isarm['L'], s.isarm['R']); a = np.where(s.B[:, 0] > 0, s.arm['L'], s.arm['R']); lg = np.maximum(s.isleg['L'], s.isleg['R'])
        kp = (s.B[:, 1] > y0 - .04) & (s.head < .3) & ((arm < .55) | (a < sleeve + .3)) & ~((lg > .9) & (s.B[:, 1] < y0 - .02)); hand = HAND[:NB] > .6; kp &= ~hand
        if sleeve <= 0: kp &= ~((arm > .5) & (a > .12))
        # sleeves are cut on their own side only, so cut each half by hand
        F = kp; cuts = [((0, y0, 0), (0, -1, 0)), s.ncut(neck, tilt)]; s._half = (sleeve,)
        return s.cloth_sided(F, sleeve, cuts, off=off, it=it, col=col, slot=slot, **k)
    def cloth_sided(s, kp, sleeve, cuts, **k):
        old = bisect.__globals__['bisect']; P = s.P
        def side(v, f, co, no): return old(v, f, co, no)
        # trim sleeves by nudging: move sleeve-edge points onto the cut plane instead of slicing across the torso
        B0 = s.B.copy()
        if sleeve > 0:
            for q in 'LR':
                co, no = s.acut(q, sleeve); co = np.array(co); no = np.array(no); h = (s.B - co) @ no; m = (s.isarm[q] > .5) & kp; near = m & (h > 0); kp = kp & ~(m & (h > .08)); s.B[near] -= no * h[near][:, None]
        m = s.cloth(kp, cuts=cuts, **k); s.B[:] = B0; return m
    def legs(s, length=1.95, rise=.045, col=(.1, .15, .28), off=.008, it=10, slot=BOT, rough=.9, **k):
        P = s.P; y1 = P['hips'][1] + rise; l = np.where(s.B[:, 0] > 0, s.leg['L'], s.leg['R']); ft = np.maximum(W[:NB, BONES.index('ftL')], W[:NB, BONES.index('ftR')]); arm = np.maximum(s.isarm['L'], s.isarm['R'])
        kp = (s.B[:, 1] < y1 + .04) & (arm < .3) & (l < length + .25) & ((ft < .85) if length > 1.7 else True)
        return s.cloth(kp, off=off, it=it, col=col, slot=slot, rough=rough, cuts=[((0, y1, 0), (0, 1, 0)), ('halves', s.lcut('L', length), s.lcut('R', length))], **k)
    def belt(s, y=.045, col=(.05, .04, .035), h=.034, off=.016, buckle=(.6, .55, .4), rough=.5, slot=FIX):
        y = s.P['hips'][1] + y; pts = []
        for a in np.linspace(0, 2 * math.pi, 40, False):
            d = np.array([math.sin(a), 0, math.cos(a)]); q = s.bvh.ray_cast(Vector((d[0] * .5, y, d[2] * .5 + .0)), Vector(-d))[0]; pts.append(np.array(q) + d * off if q else np.array([d[0] * .17, y, d[2] * .13]))
        pts = np.array(pts); pts = (np.roll(pts, 1, 0) + pts * 2 + np.roll(pts, -1, 0)) / 4; o = pts * [1, 0, 1]; o /= np.linalg.norm(o, axis=1, keepdims=True); n = len(pts); up = np.array([0, h / 2, 0]); v = np.vstack([pts - up, pts - up + o * .005, pts + up + o * .005, pts + up]); f = [[r * n + j, r * n + (j + 1) % n, (r + 1) * n + (j + 1) % n, (r + 1) * n + j] for r in range(3) for j in range(n)]
        s.parts.append(M(v, f, col, slot, rough)); s.waist = pts
        if buckle: q = pts[0]; b = box(q + [0, 0, .008], (.045, h * 1.1, .008), buckle, 'hips', rough=.3); s.parts.append(b)
        return pts
    def shoes(s, col=(.8, .8, .78), sole=(.85, .84, .8), kind='sneaker', slot=SHOE, tris=520):
        for q in 'LR':
            P = s.P; ft = (W[:NB, BONES.index('ft' + q)] > .3) | ((s.leg[q] > 1.86) & (s.isleg[q] > .5) & (W[:NB, BONES.index('ft' + ('R' if q == 'L' else 'L'))] < .1)); ft &= (s.B[:, 0] > 0) == (q == 'L'); top = {'sneaker': .1, 'boot': .2, 'flat': .062, 'slide': .05}[kind]; ft &= s.B[:, 1] < top + .03
            F = [f for f in BODY if all(ft[i] for i in f)]; v, f, u = sub(s.B, F); v = v + normals(v, f) * (.011 if kind != 'flat' else .006); v[:, 1] = np.maximum(v[:, 1], .012); bm = to_bm(M(v, f)); b = bmesh.new(); b.from_mesh(bm); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary]); b.to_mesh(bm); b.free()
            ob = bpy.data.objects.new('t', bm); bpy.context.scene.collection.objects.link(ob); r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0075; d = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v = np.array([x.co[:] for x in d.vertices]); f = [list(p.vertices) for p in d.polygons]; bpy.data.objects.remove(ob)
            v = lap(v, f, 9, .5); c = v.mean(0); v[:, [0, 2]] = (v[:, [0, 2]] - c[[0, 2]]) * [1.1, 1.06] + c[[0, 2]]; zl = (v[:, 2] - v[:, 2].min()) / np.ptp(v[:, 2]); tp = smoothstep(.55, .85, zl); mx = np.median(v[zl > .7][:, 0]); v[:, 0] += (v[:, 0] - mx) * .16 * tp; v[:, 1] += .012 * tp * smoothstep(.02, .045, v[:, 1]); v[:, 2] += .008 * tp * (1 - np.clip(np.abs(v[:, 0] - mx) / .045, 0, 1)); v, f = bisect(v, f, (0, top, 0), (0, 1, 0)); v[:, 1] = np.maximum(v[:, 1], .002); m = M(v, f, col, slot, .6); so = v[:, 1] < (.026 if kind != 'boot' else .03); m.c[so] = sole; m.s[so] = 0; m.r[so] = .8; v[so] += normals(v, f)[so] * [.004, 0, .004]
            if kind == 'sneaker': # laces and a heel tab, painted; a toe cap a shade darker
                z = v[:, 2]; zt = z.max(); lace = (np.abs(v[:, 0] - np.median(v[:, 0])) < .021) & (v[:, 1] > .05) & (z > c[2] + .0) & (z < zt - .055); m.c[lace] = np.array(col) * .55 + .28; m.s[lace] = 0; m.c[(z < z.min() + .02) & ~so] *= .7
            m.v = v; m.bone = 'ft' + q; s.parts.append(thin(m, tris)); 
            if kind != 'flat': s.hide |= ft & (s.B[:, 1] < top - .03)
    def skirt(s, length=.42, y=.06, flare=1.15, col=(.8, .3, .4), slot=BOT, hang=0, tris=900):
        yt = s.P['hips'][1] + y; n = 44; rows = 14; v = []; base = []
        for i in range(rows):
            yy = yt - length * i / (rows - 1); ring = []
            for a in np.linspace(0, 2 * math.pi, n, False):
                d = Vector((math.sin(a), 0, math.cos(a))); q = s.core.ray_cast(Vector((d.x * .6, yy, d.z * .6)), -d); r = (Vector((q[0].x, 0, q[0].z)).length if q[0] else .1) + .012 + .02 * i / rows; ring.append(r)
            ring = np.array(ring); base.append(ring if i == 0 else np.maximum(ring, base[-1] * (1.0 + .014 * flare)))
        for i, ring in enumerate(base):
            t = i / (rows - 1); sm = ring.copy()
            for _ in range(6): sm = (np.roll(sm, 1) + 2 * sm + np.roll(sm, -1)) / 4
            sm = np.maximum(sm, ring * .98)
            for j, a in enumerate(np.linspace(0, 2 * math.pi, n, False)): r = sm[j] + t * .02 * flare * math.sin(a * 9 + .7 * math.sin(a * 2)); v.append((math.sin(a) * r, yt - length * t + .006 * math.sin(a * 9) * t, math.cos(a) * r))
        f = [[(i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n, i * n + j] for i in range(rows - 1) for j in range(n)]; m = M(v, f, col, slot, .85); m.skirt = True; vv = m.v; ys = (yt - vv[:, 1]) / length; m.c *= (1 - .25 * ys * (np.sin(np.arange(len(vv)) % n / n * 2 * math.pi * 9) < 0))[:, None]; s.parts.append(m); m.w = np.zeros((len(vv), len(BONES))); side = smoothstep(-.07, .07, vv[:, 0]); lk = smoothstep(.05, .75, ys) * .8; m.w[:, 0] = 1 - lk; m.w[:, BONES.index('thL')] = lk * side; m.w[:, BONES.index('thR')] = lk * (1 - side); return m
    # --- hair and hats
    def scalp(s, line=0., back=0., side=0.):
        v = s.B; e = (s.eye['L'] + s.eye['R']) / 2; c = np.array([0, e[1] + .035, e[2] - .085]); d = v - c; az = np.arctan2(np.abs(d[:, 0]), d[:, 2])   # 0 front, pi back
        lo = np.interp(az, [0, .55, 1.0, 1.35, 1.75, 2.3, math.pi], [.046 + line, .045 + line, .022 + side, -.01 + side, -.028 + side, -.055 + back, -.062 + back]); ear = (np.abs(v[:, 0]) > np.abs(s.B[(s.head > .9) & (np.abs(s.B[:, 1] - e[1]) < .01), 0]).max() * .93) & (v[:, 1] < e[1] + .03) & (d[:, 2] < .04) & (d[:, 2] > -.05); return (s.head > .5) & (d[:, 1] > lo) & ~ear, c
    def hair(s, style='short', col=(.05, .03, .02), slot=HAIR, tris=1100):
        col = np.array(col, float); keep, c = s.scalp(line={'fro': -.004, 'fade': .0}.get(style, 0)); F = [q for q in BODY if all(keep[i] for i in q)]; v, f, u = sub(s.B, F); v = evenrim(v, f); v, f = subdivide(v, f); n = normals(v, f); d = v - c; r = rim(f); rm = np.array(sorted({i for e in r for i in e})); kd = KDTree(len(rm)); [kd.insert(v[i], k) for k, i in enumerate(rm)]; kd.balance(); ed = np.array([kd.find(p)[2] for p in v]); up = np.clip(d[:, 1] / .1, 0, 1); az = np.arctan2(d[:, 0], d[:, 2])
        if style == 'buzz': t = .0025 + .002 * noise(v, 160)
        elif style == 'fade': t = .0035 + smoothstep(.2, .85, up) * (.011 + .003 * noise(v, 60) + .003 * noise(v, 150, 2))
        elif style == 'fro': t = .008 + smoothstep(0, .05, ed) * (.045 + .009 * noise(v, 42) + .006 * noise(v, 95, 2))
        elif style == 'short': t = .007 + smoothstep(.0, .06, ed) * (.018 + .012 * up * smoothstep(-.02, .06, d[:, 2])) + .0045 * noise(v * [1, .35, 1], 75) * smoothstep(0, .03, ed)
        elif style == 'curl': t = .008 + smoothstep(0, .05, ed) * (.028 + .012 * noise(v, 55) + .005 * noise(v, 120, 2))
        else: t = .006 + smoothstep(0, .06, ed) * (.012 + .008 * up) + .003 * np.sin(az * 34 + 3 * noise(v, 20)) * smoothstep(0, .04, ed)
        if getattr(s, 'hat', False): t = np.minimum(t, .0075)
        v2 = v + n * t[:, None]; v2 = lap(v2, f, 1, .3) if style not in ('fro', 'curl') else v2; b = len(v2); R = {}; inn = []
        for a, q in r:
            for i in (a, q):
                if i not in R: R[i] = b + len(inn); inn.append(v[i] - n[i] * .002)
            f.append([q, a, R[a], R[q]])
        v2 = np.vstack([v2, inn]); st = .5 + .5 * np.sin(np.arctan2(v2[:, 0], v2[:, 2] - c[2]) * 46 + 5 * noise(v2, 18)); sh = .72 + .4 * st if style in ('long', 'pony', 'bun', 'short', 'bob') else .8 + .35 * np.clip(noise(v2, 90) + .5, 0, 1); m = M(v2, f, np.tile(col, (len(v2), 1)) * sh[:, None], slot, .55); m.bone = 'head'; ek = np.concatenate([np.exp(-(ed / (.03 if style in ('fade', 'buzz') else .008)) ** 2), np.ones(len(inn))]) * (.55 if style != 'fro' else .3); m.c = m.c * (1 - ek[:, None]) + s.skin * ek[:, None] * .8; m.s[:b] = np.where(ek[:b] > .3, FIX, slot); s.parts.append(thin(m, tris))
        y0 = s.P['neck'][1]
        def lock(pts, rad, bone=None, flat=1.): m = tube(pts, rad, col, slot, .5, bone, n=7); k = .75 + .4 * (np.arange(len(m.v)) % 7 % 2); m.c = m.c * k[:, None]; s.parts.append(m)
        if style in ('long', 'bob'):   # a fall of overlapping locks round the back and sides, drawn to the shoulders
            L = .2 if style == 'long' else .07; k = 0
            for layer, rr in ((0, 1.0), (1, .9)):
                for a in np.linspace(1.12, 2 * math.pi - 1.12, 17 if layer == 0 else 13):
                    dr = np.array([math.sin(a), 0, math.cos(a)]); q = s.bvh.ray_cast(Vector((dr[0] * .4, c[1] + .055, c[2] + dr[2] * .4)), Vector(-dr))[0]; p = np.array(q) + dr * .004; bk = -math.cos(a); k += 1; len_ = (p[1] - y0) + L * (.55 + .45 * max(0, bk)) + .03 * math.sin(k * 2.3); pts = []
                    for t in np.linspace(0, 1, 9): y = p[1] - len_ * t; w = p + dr * (.016 * math.sin(min(1, t * 2.2) * 1.57) + .008 * t) * rr; pt = np.array([w[0] * (1 - .12 * t), y, w[2] + .004 * math.sin(t * 7 + k)]); h, nn, _, ds = s.bvh.find_nearest(pt); h = np.array(h); nn = np.array(nn); o = (pt - h) @ nn; lm = .004 + .013 * min(1, t * 4); pt = pt + nn * (lm - o) if o < lm else pt; pts.append(pt)
                    lock(pts, np.interp(np.linspace(0, 1, 9), [0, .12, .3, .75, 1], [.004, .012, .019, .017, .003]) * (1 if layer == 0 else 1.05))
        if style in ('pony', 'bun'):
            q = np.array(s.bvh.ray_cast(Vector((0, c[1] + .055, c[2] - .4)), Vector((0, 0, 1)))[0]); p = q + [0, 0, -.022]
            if style == 'bun': v, f = lathe([(.001, -.04), (.024, -.034), (.038, -.018), (.043, 0), (.038, .018), (.024, .034), (.001, .04)], 14); m = M(v * (1 + .05 * np.sin(np.arctan2(v[:, 0], v[:, 2]) * 7 + v[:, 1] * 90))[:, None] + p + [0, .012, -.022], [x[::-1] for x in f], col, slot, .5); m.bone = 'head'; m.c *= (.75 + .4 * (np.arange(len(v)) % 2))[:, None]; s.parts.append(m)
            else:
                for i in range(9): a = i / 9 * 2 * math.pi; o = np.array([math.cos(a), math.sin(a), 0]) * (.014 if i else 0); lock([p + o * .4 + [0, 0, .012], p + o + [0, .012, -.02], p + o * 1.5 + [0, -.01, -.052], p + o * 1.8 + [0, -.08, -.068], p + o * 1.6 + [0, -.17, -.06], p + o * .9 + [.01 * math.sin(i), -.26, -.045]], [.012, .015, .018, .019, .014, .003], 'head')
                s.parts.append(tube([p + [math.cos(a) * .02, math.sin(a) * .02, -.012] for a in np.linspace(0, 6.28, 10, False)], .006, (.7, .2, .3), 6, .6, 'head', closed=True))
    def cap(s, col=(.1, .15, .3), slot=TOP2, brim=True, police=False, badge=None, back=False):
        s.hat = True; keep, c = s.scalp(line=-.028, back=.045, side=.005); F = [q for q in BODY if all(keep[i] for i in q)]; v, f, u = sub(s.B, F); v = evenrim(v, f, 30); v, f = subdivide(v, f); v = lap(v + normals(v, f) * .021, f, 4, .5)
        m = M(v, f, col, slot, .85); m.bone = 'head'; s.parts.append(thin(m, 620)); pts = np.array([v[i] for i in {i for e in rim(f) for i in e}]); ang = np.arctan2(pts[:, 0], pts[:, 2] - c[2]); o = np.argsort(ang); pts, ang = pts[o], ang[o]; y = pts[np.argmin(np.abs(ang))][1] + .004; at = lambda t: np.array([np.interp(t, ang, pts[:, k], period=2 * math.pi) for k in range(3)])
        if police:   # peaked cap: a wide flat crown over a band
            v, f = lathe([(.092, -.012), (.094, .024), (.116, .048), (.12, .055), (.11, .063), (.05, .07), (.001, .071)], 30, 1, 1.14); m = M(v + [0, y - .005, c[2] - .008], f, col, FIX, .8); m.c[:60] = (.02, .02, .025); m.bone = 'head'; s.parts.append(m)
        if brim:
            sg = -1 if back else 1; ns = 15; v = []
            for q, (rr, dy) in enumerate(((0, 0), (.035, -.004), (.066, -.014))):
                for a in np.linspace(-.95, .95, ns): w = math.cos(a / .95 * math.pi / 2) ** .6; b = np.array([math.sin(a) * .1, y - .002, c[2] + sg * (math.cos(a) * .108 + .004)]) if police else at(a * .95 + (math.pi if back else 0)) + [0, .003, 0]; v.append(b + np.array([math.sin(a) * rr * .35, dy * w - .012 * abs(math.sin(a)) ** 2 * (q > 0), sg * rr * w]))
            v = np.array(v); f = [[q * ns + j, (q + 1) * ns + j, (q + 1) * ns + j + 1, q * ns + j + 1][::sg] for q in range(2) for j in range(ns - 1)]; k = len(v); v = np.vstack([v, v - [0, .005, 0]]); f += [[a + k for a in q[::-1]] for q in f]; m = M(v, f, (.02, .02, .025) if police else np.array(col) * .8, FIX if police else slot, .35 if police else .8); m.bone = 'head'; s.parts.append(m)
        if badge: s.parts.append(box((0, y + .035, c[2] + .121 if police else c[2] + .115), (.03, .034, .008), badge, 'head', rough=.3))
    def helmet(s, col=(.18, .19, .1), rough=.85):
        _, c = s.scalp(); v, f = lathe([(.112, -.02), (.114, -.01), (.115, .015), (.114, .04), (.108, .062), (.096, .084), (.078, .102), (.054, .114), (.028, .12), (.001, .122)], 32, .95, 1.14); az = np.arctan2(v[:, 0], v[:, 2]); low = v[:, 1] < -.005; v[low, 1] += np.interp(np.abs(az[low]), [0, .8, 1.3, 1.7, 3.2], [.045, .042, -.012, -.022, -.035]); m = M(v + c + [0, .0, -.004], f, col, FIX, rough); m.bone = 'head'; m.c *= (1 + .25 * noise(m.v, 30))[:, None]; s.parts.append(m); s.parts.append(box(c + [0, .055, .126], (.035, .03, .015), (.05, .05, .05), 'head')); s.parts.append(tube([s.eye['L'] + [.045, 0, -.05], s.P['head'] + [.05, .02, .05], s.P['head'] + [0, -.012, .085], s.P['head'] + [-.05, .02, .05], s.eye['R'] + [-.045, 0, -.05]], .006, (.1, .1, .07), 0, .9, 'head'))
    def shades(s, col=(.015, .015, .02)):
        for q, k in (('L', 1), ('R', -1)): e = s.eye[q]; s.parts.append(box(e + [k * .004, .0, .02], (.05, .034, .006), col, 'head', rough=.08, r=rot(np.array([0, 1., 0]), k * .22), bev=.0028)); s.parts.append(tube([e + [k * .03, .008, .016], e + [k * .043, .008, -.02], e + [k * .045, .004, -.085]], .0028, col, 0, .3, 'head', n=5))
        s.parts.append(tube([s.eye['L'] + [-.02, .006, .023], (s.eye['L'] + s.eye['R']) / 2 + [0, .009, .029], s.eye['R'] + [.02, .006, .023]], .003, col, 0, .3, 'head', n=5))
    def vest(s, col=(.03, .035, .05), off=.03, plates=True, text=None, tris=700):
        y0, y1 = s.P['spine'][1] - .0, s.P['neck'][1] - .035; arm = np.maximum(s.isarm['L'], s.isarm['R']); kp = (s.B[:, 1] > y0 - .03) & (s.B[:, 1] < y1 + .05) & (arm < .22) & (s.head < .1) & (W[:NB, 3] < .5) & (np.abs(s.B[:, 0]) < .155 + .03 * (s.B[:, 1] < s.P['chest'][1] + .06))
        s.cloth(kp, off=off, it=22, col=col, slot=FIX, rough=.92, cuts=[((0, y0, 0), (0, -1, 0)), s.ncut(.035)], crease=.15, hem=.02, tris=tris)
        if plates:
            z = s.front(s.P['chest'][1] - .06, off + .012); [s.parts.append(box((x, s.P['spine'][1] + .075, z - abs(x) * .28), (.056, .085, .03), np.array(col) * 1.35 + .01, 'spine', rough=.9, bev=.008)) for x in (-.1, -.035, .035, .1)]; s.parts.append(box((.075, s.P['chest'][1] + .1, s.front(s.P['chest'][1] + .1, off + .012) - .015), (.035, .085, .022), (.02, .02, .02), 'chest', rough=.5))
    def front(s, y, off=0, x=0): q = s.bvh.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1)))[0]; return q.z + off
    def collar(s, col, slot=TOP, h=.035, open_=.35, off=.014, drop=.0):   # a folded shirt collar round the neck
        yy = s.P['neck'][1] + .012 - drop; n = 30; v = []; prof = ((0, 0), (h, -.004), (h + .002, .002), (.004, .016)); ring = []
        for a in np.linspace(open_, 2 * math.pi - open_, n): d = np.array([math.sin(a), 0, math.cos(a)]); y = yy - .035 * (.5 + .5 * math.cos(a)) + .012 * (.5 - .5 * math.cos(a)); q = s.bvh0.ray_cast(Vector((d[0] * .3, s.P['neck'][1] + .035, d[2] * .3 + s.P['neck'][2])), Vector(-d))[0]; q = np.array(q); q[1] = y; ring.append((q + d * .004, d))
        for dy, o in prof: v += [p + d * (off + o) + [0, dy, 0] for p, d in ring]
        f = [[r * n + j, r * n + j + 1, (r + 1) * n + j + 1, (r + 1) * n + j] for r in range(len(prof) - 1) for j in range(n - 1)]; k = len(v); v = np.array(v); f += [q[::-1] for q in f]; m = M(np.vstack([v, v]), [[(i + k if a >= len(f) // 2 else i) for i in q] for a, q in enumerate(f)], col, slot, .85); s.parts.append(m)
    # --- the skin itself: blushes, lips, brows, stubble; then eyes
    def finish(s, hair=(.05, .03, .02), stubble=0, lips=(.62, .28, .26), iris=(.16, .08, .035), lipk=.45, blush=.1, face=.42):
        v = s.B; c = np.tile(s.skin, (NB, 1)); n = s.N; e = (s.eye['L'] + s.eye['R']) / 2; hd = s.head > .5; z = v[:, 2] - e[2]
        c *= (1 + .05 * noise(v, 35) + .03 * noise(v, 110, 2))[:, None]; lp = smoothstep(.45, .8, LIP[:NB]) * lipk * (z > 0); 
        red = np.array([1.12, .84, .8]); warm = np.zeros(NB)
        for q, k in (('L', 1), ('R', -1)): warm += np.exp(-(np.linalg.norm(v - (s.eye[q] + [k * .017, -.042, .006]), axis=1) / .022) ** 2) * hd
        nose = np.exp(-(np.linalg.norm(v - (e + [0, -.045, .045]), axis=1) / .018) ** 2) * hd; ears = (np.abs(v[:, 0]) > .07) & hd; warm = np.clip(warm + nose * .8 + ears * .6 + HAND[:NB] * .25, 0, 1) * blush * 4; c = c * (1 + (red - 1) * warm[:, None])
        c = c * (1 - lp[:, None]) + (s.skin * np.array(lips) * 1.55) * lp[:, None]; lid = smoothstep(.35, .9, LID[:NB]) * hd; c *= (1 - .2 * lid)[:, None]
        if stubble: jaw = smoothstep(-.03, -.055, v[:, 1] - e[1]) * hd * (z > -.075) * (1 - smoothstep(.2, .5, LIP[:NB]) * .8) * smoothstep(s.P['neck'][1] + .02, s.P['neck'][1] + .05, v[:, 1]); c = c * (1 - stubble * jaw[:, None]) + np.array(hair) * stubble * jaw[:, None] * 1.2
        rough = np.full(NB, .58); rough[hd] = .5; rough -= .16 * lp; F = [q for q in BODY if not all(s.hide[i] for i in q)]; vv, f, u = sub(v, F)
        head = [q for q in f if all(s.head[u[i]] > .6 for i in q)]; rest = [q for q in f if not all(s.head[u[i]] > .6 for i in q)]; hides = np.zeros(NB, bool)
        used = sum(sum(len(q) - 2 for q in p.f) for p in s.parts); left = max(2600, s.tris - used)
        for fs, t in ((head, int(left * face) + 900), (rest, int(left * (1 - face)))):
            if not fs: continue
            a, b, w = sub(vv, fs); m = M(a, b, c[u][w], SKIN, .5); m.r = rough[u][w]; lpv = lp[u][w]; m.s[:] = SKIN; m.skin = True; s.parts.append(thin(m, t))
        for q, k in (('L', 1), ('R', -1)):   # eyeballs looking ahead, lashes, brows
            r = np.ptp(s.V[14598:14670, 0]) / 2; prof = [(0.0001, 1), (.13, .9915), (.17, .985), (.27, .963), (.36, .933), (.42, .9075), (.62, .785), (.85, .527), (1, 0)]; vv, f = lathe(prof, 16); vv = np.stack([vv[:, 0], vv[:, 2], vv[:, 1]], 1) * r * .985; cc = np.zeros((len(vv), 3)); ring = np.arange(len(vv)) // 16; pal = [(.006, .005, .005)] * 2 + [np.array(iris) * .8, np.array(iris) * 1.5, np.array(iris) * 1.1, np.array(iris) * .45, (.62, .58, .55), (.58, .5, .47), (.45, .35, .32)]
            for i in range(9): cc[ring == i] = pal[i]
            m = M(vv + s.eye[q], f, cc, FIX, .06); m.bone = 'head'; s.parts.append(m); g = np.array([14748 if 0 else i for i in range(14742, 14867)]) if q == 'L' else np.arange(14867, 14992)
            pts = [];
            for t in np.linspace(0, 1, 9): x = lerp(-.013, .031, t); y = .0205 + .0065 * math.sin(min(1, t * 1.35) * math.pi * .62) - .006 * max(0, t - .7) / .3; p = s.eye[q] + [k * x, y, 0]; h = s.bvh.ray_cast(Vector((p[0], p[1], 1)), Vector((0, 0, -1)))[0]; pts.append((p[0], p[1], h.z + .0006))
            br = tube(pts, np.array([.0022, .0034, .0036, .0034, .0031, .0027, .0022, .0016, .0008]) * (1.15 if s.sex == 'male' else .85), np.array(hair) * .9, HAIR, .8, 'head', n=6); mid = np.repeat(np.array(pts)[:, 2], 6); br.v[:, 2] = mid + (br.v[:, 2] - mid) * .55; s.parts.append(br)
        for g in ('helper-l-eyelashes-2', 'helper-r-eyelashes-2'): a, b, w = sub(s.V, BF[g]); b = b + [x[::-1] for x in b]; m = M(np.vstack([a, a]), [[(i + len(a) if j >= len(b) // 2 else i) for i in q] for j, q in enumerate(b)], (.012, .009, .008), FIX, .9); m.bone = 'head'; s.parts.append(m) if s.tris > 11000 else None
        return s
    def bake(s):   # join, weigh from the nearest skin, light occlusion, arrays for the GLB
        kw = W[:NB]; Vs, Ns, Cs, Us, Js, Ws, Is = [], [], [], [], [], [], []; base = 0; occ_b = s.bvh
        allv = np.vstack([m.v for m in s.parts]); allf = []; o = 0
        for m in s.parts: allf += [tuple(int(i) + o for i in q) for q in m.f]; o += len(m.v)
        tree = BVHTree.FromPolygons([tuple(p) for p in allv], allf); dirs = rng.normal(size=(20, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
        for m in s.parts:
            n = normals(m.v, m.f); t = tri(m.f); w = m.w
            if m.bone: w = np.zeros((len(m.v), len(BONES))); w[:, BONES.index(m.bone)] = 1
            elif w is None:
                w = np.zeros((len(m.v), len(BONES)))
                for i, p in enumerate(m.v):
                    q, _, fi, _ = s.bvh0.find_nearest(p); T = s.T[fi]; k = 1 / (np.linalg.norm(s.B[T] - np.array(q), axis=1) + 1e-5); w[i] = (kw[T] * (k / k.sum())[:, None]).sum(0)
            j = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, j, 1); ww /= ww.sum(1, keepdims=True); ao = np.zeros(len(m.v))
            for i, (p, a) in enumerate(zip(m.v, n)):
                h = 0; q = Vector(p + a * .004)
                for d in dirs:
                    d = d if d @ a > 0 else -d
                    if tree.ray_cast(q, Vector(d), .16)[0]: h += 1
                ao[i] = h / len(dirs)
            c = np.clip(m.c, 0, 1) * (1 - .62 * ao)[:, None]; Vs.append(m.v); Ns.append(n); Cs.append(c); Us.append(np.stack([m.s / 8, m.r], 1)); Js.append(j); Ws.append(ww); Is.append(t + base); base += len(m.v)
        return dict(name=s.name, P={k: [round(float(x), 5) for x in v] for k, v in s.P.items()}, v=np.vstack(Vs), n=np.vstack(Ns), c=np.vstack(Cs), u=np.vstack(Us), j=np.vstack(Js), w=np.vstack(Ws), i=np.vstack(Is))
def lerp(a, b, t): return a + (b - a) * t

# ---------------------------------------------------------------- who lives here
LAT = {'caucasian': .55, 'african': .25, 'asian': .2}; AFR = {'african': 1.}; CAU = {'caucasian': 1.}; ASI = {'asian': 1.}; MIX = {'caucasian': .4, 'african': .6}
def fabric(k=.12, s=6, seed=0):
    def p(m): m.c *= (1 + k * noise(m.v, s, seed))[:, None]
    return p
def denim(m): f = np.exp(-((m.v[:, 1] - .72) / .16) ** 2) * (m.v[:, 2] > .0) * .5; m.c = m.c * (1 + .18 * noise(m.v, 26))[:, None] + f[:, None] * np.array([.12, .13, .14]); 
def tropic(m):   # big soft leaves across a shirt
    a = noise(m.v, 17, 4); b = noise(m.v, 23, 9); k = (np.abs(a) < .16); q = b > .42; m.c[k] = m.c[k] * .3 + np.array([.7, .68, .58]) * .7; m.c[q] = m.c[q] * .35 + np.array([.62, .2, .2]) * .65
def make():
    L = {}
    def add(name, fn): L[name] = fn
    def lead_f(fit):
        p = Person('marisol' + str(fit), 'female', LAT, (.25, -.35, .15), [('nose/nose-scale-horiz-decr', .4), ('head/head-oval', .5), ('mouth/mouth-scale-horiz-incr', .25), ('eyes/r-eye-scale-incr', .25), ('eyes/l-eye-scale-incr', .25)], (.5, .3, .19), .7, 15500)
        if fit == 0: p.legs(1.93, .05, (.13, .2, .33), paint=denim, tris=2300); p.upper(-1, .085, (.1, .5, .46), off=.005, it=5, neck=.014, crease=.5, tris=1300); p.belt(.055, (.2, .1, .05)); p.shoes((.8, .8, .78)); p.hair('pony', (.055, .028, .018), tris=2200)
        elif fit == 1: p.legs(1.95, .06, (.02, .02, .025), rough=.5, crease=.5, tris=2100); p.upper(-1, .04, (.75, .72, .66), off=.005, it=5, neck=.014, crease=.5, tris=900); p.upper(1.9, -.06, (.55, .06, .1), off=.016, it=16, neck=.012, crease=1.1, tris=2300, slot=TOP2, folds=openfront(p, .055, .11)); p.shoes((.03, .03, .03), (.03, .03, .03), 'boot'); p.hair('long', (.055, .028, .018), tris=1800)
        else: p.legs(1.93, .045, (.05, .055, .06), paint=fabric(), off=.012, it=14, tris=2300); p.upper(1.96, -.09, (.62, .12, .18), off=.02, it=24, neck=.02, crease=1.3, tris=2700, paint=fabric()); hood(p, (.62, .12, .18)); p.shoes((.85, .85, .83)); p.cap((.05, .05, .06)); p.hair('pony', (.055, .028, .018), tris=2000)
        p.finish((.05, .028, .02), lips=(.8, .3, .32), lipk=.6, iris=(.15, .07, .03)); return p
    def lead_m(fit):
        p = Person('dex' + str(fit), 'male', AFR, (.55, -.12, .55), [('head/head-square', .35), ('chin/chin-width-incr', .3)], (.235, .125, .075), .7, 15500)
        if fit == 0: p.legs(.92, .05, (.17, .22, .28), off=.016, it=14, paint=fabric(), tris=1700); p.upper(.62, -.09, (.85, .55, .1), off=.012, it=18, neck=.01, tris=2300); p.shoes((.85, .85, .83)); p.hair('fade', (.012, .01, .009), tris=1500)
        elif fit == 1: p.upper(1.9, .03, (.8, .8, .78), off=.007, it=10, neck=.01, crease=.6, tris=1300); p.legs(1.96, .055, (.035, .04, .055), it=12, crease=.5, tris=2100); p.belt(.055); p.upper(1.88, -.11, (.035, .04, .055), off=.02, it=20, neck=.02, crease=.7, tris=2500, slot=TOP2, folds=openfront(p, .035, .1)); p.collar((.8, .8, .78), off=.012); p.shoes((.03, .02, .015), (.02, .02, .02), 'flat'); p.hair('fade', (.012, .01, .009), tris=1500)
        else: p.legs(1.94, .05, (.45, .4, .3), off=.012, it=12, paint=fabric(), tris=2300); p.upper(.66, -.1, (.12, .25, .5), off=.014, it=20, neck=.02, paint=tropic, tris=2500, folds=openfront(p, .02, .06)); p.collar((.12, .25, .5)); p.shoes((.3, .15, .07), (.6, .55, .45)); p.hair('fade', (.012, .01, .009), tris=1500); p.shades()
        p.finish((.012, .01, .009), stubble=.45, lips=(.75, .42, .42), lipk=.35, iris=(.07, .035, .02), blush=.05); return p
    for i in range(3): add('marisol' + str(i), lambda i=i: lead_f(i)); add('dex' + str(i), lambda i=i: lead_m(i))
    def f1(): p = Person('f1', 'female', CAU, (-.2, -.1, 0), [('head/head-round', .4)], (.66, .42, .31), tris=7600); p.upper(-1, .05, (.85, .85, .82), off=.006, it=8, neck=.014, crease=.6, tris=800); p.skirt(.36, .07, 1.3, (.85, .85, .82), TOP); p.shoes((.8, .78, .72), kind='flat', slot=FIX, tris=300); p.hair('long', (.3, .17, .07), tris=700); return p.finish((.22, .13, .06), iris=(.1, .2, .25))
    def f2(): p = Person('f2', 'female', AFR, (.2, .35, -.2), [], (.27, .15, .095), tris=7600); p.legs(.62, .06, (.7, .7, .68), off=.008, tris=900); p.upper(.5, -.04, (.8, .8, .8), off=.01, it=14, neck=.03, tris=1500); p.shoes(tris=420); p.hair('fro', (.015, .011, .01), tris=1000); return p.finish((.015, .011, .01), lips=(.8, .35, .36))
    def f3(): p = Person('f3', 'female', ASI, (.35, -.45, .1), [], (.64, .43, .3), tris=7600); p.legs(1.75, .075, (.7, .7, .7), off=.004, it=2, crease=.25, rough=.6, tris=1300); p.upper(-1, .13, (.8, .8, .8), off=.005, it=4, neck=.014, crease=.3, tris=700); p.shoes(tris=420); p.hair('pony', (.02, .015, .014), tris=700); return p.finish((.02, .015, .014))
    def f4(): p = Person('f4', 'female', LAT, (-.1, .1, .2), [('head/head-triangular', .4)], (.47, .29, .19), tris=7600); p.legs(1.93, .06, (.7, .7, .72), paint=denim, tris=1400); p.upper(1.55, -.05, (.85, .85, .85), off=.012, it=18, neck=.03, tris=1700); p.shoes(tris=400); p.hair('bun', (.05, .03, .02), tris=700); p.shades(); return p.finish((.05, .03, .02), lips=(.85, .25, .28), lipk=.7)
    def m1(): p = Person('m1', 'male', CAU, (-.1, .1, .1), [], (.63, .4, .29), tris=7600); p.legs(1.94, .05, (.6, .62, .66), paint=denim, tris=1500); p.upper(.6, -.09, (.85, .85, .85), off=.012, it=18, neck=.01, tris=1600); p.shoes(tris=420); p.hair('short', (.13, .08, .04), tris=800); return p.finish((.13, .08, .04), stubble=.2, iris=(.1, .2, .28))
    def m2(): p = Person('m2', 'male', LAT, (-.2, .75, -.2), [('head/head-round', .5)], (.55, .34, .23), tris=7800); p.legs(.9, .02, (.7, .68, .6), off=.014, it=12, tris=1200); p.upper(.68, -.12, (.8, .8, .8), off=.016, it=22, neck=.02, paint=tropic, tris=1900, folds=openfront(p, .012, .05)); p.collar((.8, .8, .8)); p.shoes((.3, .2, .12), (.2, .13, .08), 'flat', slot=FIX, tris=300); p.cap((.75, .7, .6)); p.hair('buzz', (.05, .035, .03), tris=300); return p.finish((.05, .035, .03), stubble=.5)
    def m3(): p = Person('m3', 'male', MIX, (.7, -.3, .3), [], (.4, .24, .155), tris=7600); p.legs(.78, .03, (.85, .85, .85), off=.014, it=12, tris=1300); p.hair('curl', (.03, .02, .015), tris=1000); return p.finish((.03, .02, .015), stubble=.25)
    def m4(): p = Person('m4', 'male', ASI, (0, -.2, 0), [], (.62, .42, .29), tris=7800); p.legs(1.96, .055, (.7, .7, .7), it=12, crease=.5, tris=1300); p.upper(1.92, -.05, (.85, .85, .85), off=.01, it=14, neck=.0, crease=.8, tris=1900, folds=openfront(p, .0, .0)); p.collar((.85, .85, .85)); p.shoes((.12, .07, .04), (.03, .02, .02), 'flat', slot=FIX, tris=300); p.hair('short', (.02, .016, .015), tris=800); return p.finish((.02, .016, .015))
    def m5(): p = Person('m5', 'male', AFR, (.1, 0, .25), [], (.29, .165, .1), tris=7800); p.legs(1.92, .04, (.6, .6, .62), off=.013, it=16, paint=fabric(), tris=1400); p.upper(1.96, -.1, (.85, .85, .85), off=.022, it=26, neck=.02, crease=1.3, tris=1900, paint=fabric()); hood(p, (.85, .85, .85)); p.shoes(tris=420); p.hair('fro', (.015, .011, .01), tris=900); return p.finish((.015, .011, .01), stubble=.2)
    def duty(p, buckle=(.5, .5, .5)):
        w = p.belt(.05, (.02, .02, .022), .045, .02, buckle, .4); hp = lambda a: w[int(a / (2 * math.pi) * 40) % 40]
        for a, sz, c in ((4.85, (.03, .13, .055), (.02, .02, .02)), (4.45, (.035, .06, .05), (.02, .02, .02)), (1.3, (.035, .06, .05), (.02, .02, .02)), (1.75, (.03, .09, .04), (.03, .03, .03)), (.75, (.05, .05, .025), (.02, .02, .02))): q = hp(a); d = np.array([math.sin(a), 0, math.cos(a)]); p.parts.append(box(q + d * .018 - [0, sz[1] * .3, 0], sz, c, 'hips', rough=.5, r=rot(np.array([0, 1., 0]), a - math.pi / 2 if sz[0] < .04 else a)))
    def cop(name, sex, eth, build, skin, hairc):
        p = Person(name, sex, eth, build, [], skin, .8, 8600); p.upper(.62, .02, (.07, .1, .2), off=.01, it=12, neck=.0, crease=.7, tris=1500, folds=openfront(p, 0, 0)); p.legs(1.95, .055, (.035, .042, .07), it=10, crease=.7, tris=1300); p.collar((.07, .1, .2), FIX); p.vest((.03, .035, .05), .022, tris=520); duty(p); p.shoes((.02, .02, .02), (.015, .015, .015), 'boot', FIX, 420); p.cap((.05, .07, .14), FIX, True, True, (.75, .62, .25)); p.hair('buzz' if sex == 'male' else 'bun', hairc, tris=400); y = p.P['chest'][1] + .1; p.parts.append(box((-.075, y, p.front(y, .034, -.075)), (.032, .038, .008), (.75, .62, .25), 'chest', rough=.25)); return p.finish(hairc, stubble=.2 if sex == 'male' else 0)
    def agent(): p = Person('agent', 'male', CAU, (.2, 0, .3), [('head/head-rectangular', .5)], (.6, .38, .27), .8, 8800); p.upper(1.92, .02, (.75, .76, .78), off=.008, it=10, neck=.0, crease=.6, tris=1500); p.legs(1.96, .055, (.03, .032, .04), it=12, crease=.5, tris=1200); p.collar((.75, .76, .78), FIX); p.parts.append(tie(p)); p.vest((.025, .028, .04), .024, tris=520); duty(p, None); p.shoes((.02, .015, .012), (.02, .02, .02), 'flat', FIX, 300); p.hair('short', (.06, .04, .025), tris=700); p.shades(); return p.finish((.06, .04, .025))
    def soldier(): p = Person('soldier', 'male', MIX, (.4, 0, .2), [], (.42, .26, .17), .8, 9000); p.legs(1.9, .05, (.2, .19, .12), off=.013, it=12, paint=camo, tris=1500); p.upper(1.92, -.02, (.2, .19, .12), off=.012, it=14, neck=.0, paint=camo, tris=1700); p.vest((.13, .125, .08), .032, tris=560); duty(p, None); p.shoes((.16, .11, .07), (.05, .04, .03), 'boot', FIX, 420); p.helmet((.2, .19, .12)); return p.finish((.04, .03, .02), stubble=.2)
    def thug(name, eth, skin, style, hairc): p = Person(name, 'male', eth, (.45, .2, .25), [], skin, .8, 8600); p.legs(1.92, .035, (.05, .055, .07), off=.013, it=16, paint=denim, tris=1400); p.upper(-1, -.08, (.75, .75, .72), off=.009, it=12, neck=.05, crease=.8, tris=1000); p.upper(1.85, -.05, (.42, .03, .05), off=.021, it=20, neck=.012, crease=1.1, tris=2000, slot=FIX, folds=openfront(p, .05, .09)); p.shoes((.8, .8, .78), slot=FIX, tris=420); p.hair(style, hairc, tris=600); p.parts.append(chain(p)); return p.finish(hairc, stubble=.5)
    add('f1', f1); add('f2', f2); add('f3', f3); add('f4', f4); add('m1', m1); add('m2', m2); add('m3', m3); add('m4', m4); add('m5', m5)
    add('cop_m', lambda: cop('cop_m', 'male', LAT, (.35, .1, .25), (.5, .31, .21), (.03, .02, .015))); add('cop_f', lambda: cop('cop_f', 'female', MIX, (.3, .1, .2), (.36, .21, .135), (.02, .015, .012))); add('agent', agent); add('soldier', soldier)
    add('thug1', lambda: thug('thug1', LAT, (.5, .31, .21), 'fade', (.02, .015, .012))); add('thug2', lambda: thug('thug2', CAU, (.6, .38, .27), 'buzz', (.08, .05, .03))); return L
def camo(m): a, b = noise(m.v, 13, 3), noise(m.v, 17, 8); m.c[a > .12] = (.1, .11, .05); m.c[(b > .25)] = (.27, .22, .14); m.c[(a < -.35)] = (.05, .045, .035)
def openfront(p, top, bottom):   # part a jacket down the front: slide the middle out to the lapels, or just score a placket
    y0, y1 = p.P['hips'][1] - .1, p.P['neck'][1]
    def f(v, n):
        t = np.clip((v[:, 1] - y0) / (y1 - y0), 0, 1); gap = lerp(bottom, top, t); fr = (v[:, 2] > 0) & (n[:, 2] > .2) & (np.abs(v[:, 0]) < .2); x = v[:, 0]; ax = np.abs(x)
        if max(top, bottom) < .001: d = np.exp(-(x / .006) ** 2) * fr; return v - n * (d * .0035)[:, None] + n * (np.exp(-((ax - .016) / .007) ** 2) * fr * .002)[:, None]
        k = np.clip(1 - (ax - 0) / .2, 0, 1); nx = np.where(fr, np.sign(x + 1e-6) * (gap + ax * (1 - gap / .2)), x); w = v.copy(); w[:, 0] = nx; d = np.exp(-((np.abs(nx) - gap) / .018) ** 2) * fr
        for i in np.where(fr)[0]:
            q = p.bvh.ray_cast(Vector((w[i, 0], w[i, 1], 1)), Vector((0, 0, -1)))[0]
            if q: w[i, 2] = max(w[i, 2] - .4, q.z + max(.012, (v[i, 2] - p.bvh.find_nearest(Vector(v[i]))[0].z)))
        return w + n * (d * .006)[:, None]
    f.gap = (y0, y1, top, bottom); return f
_cl = Person.cloth
def cloth_open(s, keep, *a, **k):   # an opened garment loses the faces stretched across its gap
    fo = k.get('folds'); m = _cl(s, keep, *a, **k)
    if fo is not None and max(fo.gap[2:]) > .001:
        y0, y1, tp, bt = fo.gap; c = np.array([m.v[q].mean(0) for q in m.f]); t = np.clip((c[:, 1] - y0) / (y1 - y0), 0, 1); g = bt + (tp - bt) * t; L = np.array([np.ptp(m.v[q][:, 0]) for q in m.f]); cross = np.array([(m.v[q][:, 0].min() < 0) and (m.v[q][:, 0].max() > 0) for q in m.f]); bad = (c[:, 2] > 0) & cross; m.f = [q for q, b in zip(m.f, bad) if not b]
        s.hide &= ~((s.B[:, 2] > 0) & (np.abs(s.B[:, 0]) < .13) & (s.N[:, 2] > 0)  & (s.B[:, 1] > y0))
    return m
Person.cloth = cloth_open
def hood(p, col, slot=TOP):   # a hood lying down the back of the neck
    c = p.P['neck'] + np.array([0, .012, -.03]); v = []; n = 26; prof = ((.075, .035, .3), (.1, .03, .7), (.112, .0, 1.), (.1, -.035, 1.), (.07, -.05, .8))
    for r, dy, back in prof:
        for a in np.linspace(0, 2 * math.pi, n, False): b = .5 - .5 * math.cos(a); v.append(c + [math.sin(a) * r, dy - .055 * (1 - b) - .035 * b * back, math.cos(a) * r * (.95 + .25 * b)])
    f = [[r * n + j, (r + 1) * n + j, (r + 1) * n + (j + 1) % n, r * n + (j + 1) % n] for r in range(len(prof) - 1) for j in range(n)]; f = [q[::-1] for q in f] ; m = M(v, f + [], col, slot, .92); m.f = m.f + []; k = len(m.v); m2 = M(np.vstack([m.v, m.v * 1]), m.f + [[i + k for i in q[::-1]] for q in m.f], col, slot, .92); m2.w = np.zeros((2 * k, len(BONES))); m2.w[:, 2] = 1; m2.c[k:] *= .6; p.parts.append(m2)
    for s in (-1, 1): z = p.front(p.P['chest'][1] + .12, .03, s * .03); p.parts.append(tube([(s * .032, p.P['neck'][1] - .045, z - .012), (s * .034, p.P['chest'][1] + .13, z + .004), (s * .036, p.P['chest'][1] + .04, z + .012)], .0032, (.85, .85, .85), FIX, .8, 'chest', n=5))
def tie(p):
    ys = np.linspace(p.P['neck'][1] - .03, p.P['spine'][1] + .06, 9); w = [.012, .016, .018, .021, .024, .027, .03, .026, .002]; v = []
    for y, a in zip(ys, w): z = p.front(y, .016); v += [(-a, y, z), (0, y, z + .005), (a, y, z)]
    m = M(v, [[i * 3 + j, (i + 1) * 3 + j, (i + 1) * 3 + j + 1, i * 3 + j + 1] for i in range(8) for j in range(2)], (.12, .02, .03), FIX, .5); m.bone = 'chest'; return m
def chain(p):
    pts = []
    for a in np.linspace(0, 2 * math.pi, 22, False): d = np.array([math.sin(a), 0, math.cos(a)]); b = .5 + .5 * math.cos(a); y = p.P['neck'][1] + .02 - .1 * b; q = p.bvh.ray_cast(Vector((d[0] * .35, y, d[2] * .35)), Vector(-d))[0]; pts.append(np.array(q) + d * .013 if q else d * .08 + [0, y, 0])
    return tube(pts, .0038, (.75, .5, .14), FIX, .25, 'chest', n=6, closed=True)

# ---------------------------------------------------------------- write
for ob in list(bpy.data.objects): bpy.data.objects.remove(ob)
import time; res = []
for name, fn in make().items():
    if ONLY and name not in ONLY: continue
    t0 = time.time(); r = fn().bake(); res.append(r); print('PERSON', name, 'tris', len(r['i']), 'verts', len(r['v']), round(time.time() - t0, 1), 's', flush=True)
buf = b''; views, accs, meshes, nodes = [], [], [], []
def acc(a, ct, ty, tgt, norm=False, mm=False):
    global buf
    buf += b'\0' * (-len(buf) % 4); views.append(dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes, target=tgt)); buf += a.tobytes(); d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=ty)
    if norm: d['normalized'] = True
    if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
    accs.append(d); return len(accs) - 1
for r in res:
    c = np.concatenate([np.clip(r['c'], 0, 1) ** (1 / 1.0), np.ones((len(r['c']), 1))], 1); wq = np.round(r['w'] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    at = dict(POSITION=acc(r['v'].astype('<f4'), 5126, 'VEC3', 34962, mm=True), NORMAL=acc(r['n'].astype('<f4'), 5126, 'VEC3', 34962), COLOR_0=acc((c * 65535).astype('<u2'), 5123, 'VEC4', 34962, True), TEXCOORD_0=acc(np.clip(r['u'], 0, 1).astype('<f4'), 5126, 'VEC2', 34962), JOINTS_0=acc(r['j'].astype('u1'), 5121, 'VEC4', 34962), WEIGHTS_0=acc(wq.astype('u1'), 5121, 'VEC4', 34962, True))
    meshes.append(dict(name=r['name'], primitives=[dict(attributes=at, indices=acc(r['i'].astype('<u4').reshape(-1), 5125, 'SCALAR', 34963))])); nodes.append(dict(name=r['name'], mesh=len(meshes) - 1, extras=dict(P=r['P'], bones=BONES)))
buf += b'\0' * (-len(buf) % 4); js = json.dumps(dict(asset=dict(version='2.0', generator='people.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(buf))])).encode(); js += b' ' * (-len(js) % 4)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + buf); print('PEOPLE total', sum(len(r['i']) for r in res), 'bytes', len(buf))
if PREV:
    os.makedirs(PREV, exist_ok=True); sc = bpy.context.scene; mt = bpy.data.materials.new('p'); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes['Principled BSDF']; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'c'; nt.links.new(vc.outputs[0], bs.inputs['Base Color']); rv = nt.nodes.new('ShaderNodeVertexColor'); rv.layer_name = 'r'; nt.links.new(rv.outputs[0], bs.inputs['Roughness']); obs = []
    for q, r in enumerate(res):
        me = bpy.data.meshes.new(r['name']); me.from_pydata([(p[0], -p[2], p[1]) for p in r['v']], [], r['i'].tolist()); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); b = me.color_attributes.new('r', 'FLOAT_COLOR', 'POINT')
        for i in range(len(r['v'])): a.data[i].color = (*r['c'][i], 1); b.data[i].color = (r['u'][i, 1],) * 3 + (1,)
        for p in me.polygons: p.use_smooth = True
        me.materials.append(mt); ob = bpy.data.objects.new(r['name'], me); ob.location.x = q * .95; ob.rotation_euler.z = .35; sc.collection.objects.link(ob); obs.append(ob)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .72, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
    for loc, e, sz in (((-3, -5, 5), 500, 3), ((8, -3, 3), 260, 3), ((3, 5, 4), 300, 3)): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(((len(res) - 1) * .47, 0, 1)) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Filmic'
    n = len(res); mid = (n - 1) * .475; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(n * .95, 2.0 * 1.0); cam.location = (mid, -8, .93); cam.rotation_euler = (math.pi / 2 - .02, 0, 0); sc.render.resolution_x = min(1800, 330 * n); sc.render.resolution_y = int(sc.render.resolution_x * 2.05 / cam.data.ortho_scale); sc.render.filepath = PREV + '/full.png'; bpy.ops.render.render(write_still=True)
    if n > 1: cam.data.ortho_scale = n * .95
    if n > 6:   # two readable rows
        for k in range(0, n, 7): cam.data.ortho_scale = 7 * .95; cam.location = (k * .95 + 3 * .95, -8, .93); sc.render.resolution_x = 1750; sc.render.resolution_y = 520; sc.render.filepath = f'{PREV}/row{k // 7}.png'; bpy.ops.render.render(write_still=True)
    for q, r in enumerate(res): cam.data.ortho_scale = .42; cam.location = (q * .95 + .0, -5, r['P']['head'][1] + .07); cam.rotation_euler = (math.pi / 2, 0, 0); sc.render.resolution_x = sc.render.resolution_y = 420; sc.render.filepath = f"{PREV}/head-{r['name']}.png"; bpy.ops.render.render(write_still=True)
