# Geometry for stage three: rest pose, clothes that are really draped by Blender's cloth solver, kit, and small mesh helpers.
import sys, os, math, bpy, bmesh, numpy as np
from mathutils import Vector, Matrix; from mathutils.bvhtree import BVHTree; from mathutils.kdtree import KDTree
HERE = os.path.dirname(os.path.abspath(__file__)); P_ = open(HERE + '/../../../tools/mifblender/models/people.py').read(); PE = {}; av = sys.argv; sys.argv = ['x', '--', 'none']
exec(compile(P_[:P_.index('class M:')], 'pe', 'exec'), PE); exec(compile(P_[P_.index('def normals('):P_.index('def to_bm')], 'pe', 'exec'), PE); q_ = P_[P_.index('    J = {k: V[v].mean(0)'):P_.index('class M:')]; q_ = q_[:q_.index('return V, P') + 11]; exec(compile('def joints(V, curl, H):\n' + q_, 'pe', 'exec'), PE); sys.argv = av
B_ = PE['BONES']; NB = 13380; UVB = {}; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)); nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12); normals, lap, rim = PE['normals'], PE['lap'], PE['rim']
HANDS = PE['HAND']; WB = PE['W'].copy()
for S in 'LR': i, j = B_.index('hd' + S), B_.index('fa' + S); WB[:, i] = WB[:, j] * HANDS; WB[:, j] *= 1 - HANDS
WB /= np.maximum(WB.sum(1, keepdims=True), 1e-9); w_ = lambda b: WB[:, B_.index(b)]
def noise3(p, seed=0):
    p = p + seed * 17.31; i = np.floor(p).astype(np.int64); t = p - i; t = t * t * (3 - 2 * t); r = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); q = i + o; h = (q[..., 0] * 73856093 ^ q[..., 1] * 19349663 ^ q[..., 2] * 83492791) & 0x7fffffff; h = (h * 1103515245 + 12345) & 0x7fffffff; h ^= h >> 13; h = (h * 1597334677) & 0x7fffffff; w = np.prod(np.where(o, t, 1 - t), -1); r = r + w * ((h >> 5) % 65536 / 65535.)
    return r
fbm = lambda p, n=4, s=0: sum(noise3(p * 2 ** i, s + i) * .5 ** i for i in range(n)) / sum(.5 ** i for i in range(n))
def rest(V, tall, curl=.62):   # to the pose every clip in these games is written for
    V, P = PE['joints'](V.astype(float).copy(), curl, tall)
    for S, g in (('L', 1), ('R', -1)):
        for chain, dirs in ((('ua', 'fa', 'hd'), ((.36, -.95, .0), (.30, -.93, .06))), (('th', 'sh', 'ft'), ((.05, -1, .02), (.03, -1, -.05)))):
            a, b, c = [q + S for q in chain]
            for j, k, d, move in ((a, b, dirs[0], (a, b, c)), (b, c, dirs[1], (b, c))):
                d = np.array([d[0] * g, d[1], d[2]]); d /= np.linalg.norm(d); u = P[k] - P[j]; u = u / np.linalg.norm(u); ax = np.cross(u, d); n = np.linalg.norm(ax)
                if n < 1e-5: continue
                R = PE['rot'](ax, math.asin(min(1, n))); wt = sum(w_(q) for q in move)[:, None]; o = P[j]; V = V + (((V - o) @ R.T + o) - V) * np.clip(wt, 0, 1)
                for q in move[1:]: P[q] = (P[q] - o) @ R.T + o
    lo = V[:NB, 1].min(); V[:, 1] -= lo; P = {k: v - [0, lo, 0] for k, v in P.items()}; P['hips'] = P['hips'] * [0, 1, 1]; return V, P
def obj(v, f, name='t', uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in v], [], [list(map(int, q)) for q in f]); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if uv is not None: me.uv_layers.new(name='u').data.foreach_set('uv', np.concatenate([np.asarray(q, np.float32) for q in uv]).ravel())
    return o
def ev(o, uv=False):
    d = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v = np.empty(len(d.vertices) * 3); d.vertices.foreach_get('co', v); v = v.reshape(-1, 3); f = [list(p.vertices) for p in d.polygons]
    if not uv: return v, f
    u = np.empty(len(d.loops) * 2, np.float32); d.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); return v, f, [u[p.loop_start:p.loop_start + p.loop_total].copy() for p in d.polygons]
def kill(*L):
    for o in L: m = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
def mod(v, f, *M, uv=None):
    o = obj(v, f, 't', uv)
    for k, a in M: m = o.modifiers.new('m', k); [setattr(m, q, x) for q, x in a.items()]
    r = ev(o, uv is not None); kill(o); return r
tris = lambda f: np.array([(q[0], q[i], q[i + 1]) for q in f for i in range(1, len(q) - 1)], int)
class Man:
    def __init__(s, V, tall):
        s.V, s.P = rest(V, tall); s.k = tall / 1.8; s.SB = s.V[:NB]; s.F = PE['BODY']; s.N = normals(s.SB, s.F); s.W = WB[:NB]; s.D = s.W.argmax(1); s.bv = BVHTree.FromPolygons([tuple(p) for p in s.SB], s.F); s.kd = KDTree(NB); [s.kd.insert(p, i) for i, p in enumerate(s.SB)]; s.kd.balance(); s.parts = []; s.tall = tall
        s.t = {}
        for b, c in (('ua', 'fa'), ('fa', 'hd'), ('th', 'sh'), ('sh', 'ft')):
            for S in 'LR': a, e = s.P[b + S], s.P[c + S]; s.t[b + S] = ((s.SB - a) @ (e - a)) / ((e - a) @ (e - a))
    def dom(s, *b): return np.isin(s.D, [B_.index(q) for q in b])
    def region(s, m): k = [i for i, q in enumerate(s.F) if m[q].all()]; s.uv = [UVB[i] for i in k]; return [list(s.F[i]) for i in k]
    def weights(s, v, rigid=None, coat=0):
        if rigid: w = np.zeros((len(v), len(B_))); w[:, B_.index(rigid)] = 1; return w
        r = np.zeros((len(v), len(B_))); kd = s.kd
        if coat:   # a coat's tail follows the hips and legs, never the hand that happens to hang beside it
            u = np.where(~s.dom(*[b + S for b in ('ua', 'fa', 'hd') for S in 'LR']) & (s.W[:, [B_.index(b + S) for b in ('ua', 'fa', 'hd') for S in 'LR']].sum(1) < .02))[0]; kd = KDTree(len(u)); [kd.insert(s.SB[i], int(i)) for i in u]; kd.balance()
        for i, p in enumerate(v): n = kd.find_n(p, 5); k = np.array([1 / (d + 1e-3) for _, _, d in n]); r[i] = (s.W[[j for _, j, _ in n]] * (k / k.sum())[:, None]).sum(0)
        return r
    def shell(s, m, off, smooth=2, sub=0):
        f = s.region(m); u = np.unique(np.concatenate(f)); ix = -np.ones(NB, int); ix[u] = range(len(u)); v = s.SB[u].copy(); f = [[int(ix[e]) for e in q] for q in f]; v = lap(v, f, smooth, .5) if smooth else v; n = normals(v, f); o = off(s.SB[u]) if callable(off) else off; v = v + n * (np.asarray(o) if np.ndim(o) else np.full(len(v), o))[:, None]
        for _ in range(12):   # iron the cut edge
            nb = {}; [(nb.setdefault(a, []).append(b), nb.setdefault(b, []).append(a)) for a, b in rim(f)]; i = np.array(list(nb)); v[i] = v[i] * .4 + np.array([v[nb[q]].mean(0) for q in i]) * .6
        if sub: v, f, s.uv = mod(v, f, ('SUBSURF', dict(levels=sub)), uv=s.uv)
        return v, f
    def drape(s, v, f, pin, frames=26, slack=.06, stiff=12, gap=.004, mass=.25):   # let it hang
        c = obj(s.SB, s.F, 'body'); c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = gap; c.collision.cloth_friction = 12; o = obj(v, f, 'cloth'); g = o.vertex_groups.new(name='pin')
        for i, k in enumerate(pin):
            if k > .01: g.add([i], float(k), 'REPLACE')
        # Blender is z up here: gravity is turned to y down
        bpy.context.scene.gravity = (0, -9.81, 0); m = o.modifiers.new('cl', 'CLOTH'); S = m.settings; S.quality = 5; S.mass = mass; S.tension_stiffness = S.compression_stiffness = stiff; S.shear_stiffness = stiff * .5; S.bending_stiffness = .12; S.vertex_group_mass = 'pin'; S.shrink_min = -slack; S.air_damping = 2; K = m.collision_settings; K.collision_quality = 2; K.distance_min = gap; K.use_self_collision = False; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
        for i in range(1, frames + 1): bpy.context.scene.frame_set(i)
        r = ev(o); kill(o, c); bpy.context.scene.frame_set(1); w = r[0]
        for i in range(len(w)):   # never inside the skin
            p, n, _, d = s.bv.find_nearest(w[i])
            if (Vector(w[i]) - p).dot(n) < .0035: w[i] = np.array(p + n * .0035)
        return w, r[1]
    def add(s, v, f, mat, n=None, bind=None, dens=1., uv=None, **k):   # keep the fine mesh for the normal map, and a thinner one for the game
        v = np.asarray(v, float); hv, hf = v, f; T = len(tris(f))
        if n and T > n: r = mod(v, f, ('TRIANGULATE', {}), ('DECIMATE', dict(ratio=n / T)), uv=uv); v, f = r[:2]; uv = r[2] if uv is not None else None
        s.parts.append(dict(v=v, f=f, hv=hv, hf=hf, mat=mat, bind=bind, dens=dens, uv=uv, k=k, w=s.weights(v, bind if isinstance(bind, str) else None, k.get('coat', 0)))); return s.parts[-1]
    # ---- clothes
    def hemmed(s, v, f, t=.004):   # give every open edge a turned-in lip so cloth has a thickness
        n = normals(v, f); r = rim(f); m = len(v); e = sorted({a for q in r for a in q}); ix = {a: m + i for i, a in enumerate(e)}; e = np.array(e); c = np.array(v); o = {}
        if getattr(s, 'uv', None) is not None and len(s.uv) == len(f):
            for q, u in zip(f, s.uv):
                for i in range(len(q)): o[(q[i], q[(i + 1) % len(q)])] = (u[i], u[(i + 1) % len(q)], np.mean(u, 0))
            for a, b in r: ua, ub, c0 = o[(a, b)] if (a, b) in o else o[(b, a)][1::-1] + (o[(b, a)][2],); w = (ua + ub) / 2 - c0; w = w / (np.linalg.norm(w) + 1e-9) * .0035; s.uv = s.uv + [np.array([ub, ua, ua + w, ub + w])]
        return np.vstack([c, c[e] - n[e] * t * 2.2 - 0]), [list(q) for q in f] + [[b, a, ix[a], ix[b]] for a, b in r]
    def top(s, mat, sleeve=.80, low=.02, neck=.004, slack=.05, n=5200, off=.012, **k):
        P = s.P; y = s.SB[:, 1]; m = (s.dom('spine', 'chest') | s.dom('hips') & (y > P['hips'][1] - low - .02)) | s.dom('neck') & (y < P['neck'][1] + neck)
        for S in 'LR': m |= s.dom('ua' + S) & (sleeve > 1 or s.t['ua' + S] < sleeve + 1e-6) if sleeve <= 1 and k.get('short') else s.dom('ua' + S) | s.dom('fa' + S) & (s.t['fa' + S] < sleeve)
        v, f = s.shell(m, lambda p: off + .012 * sm(P['chest'][1] + .1, P['hips'][1], p[:, 1]), 3, 1); d = np.array([s.kd.find(p)[1] for p in v]); pin = sm(P['neck'][1] - .05, P['neck'][1] - .01, v[:, 1]) * (np.abs(v[:, 0]) < .13)
        for S in 'LR': t = s.t['fa' + S][d]; pin = np.maximum(pin, s.dom('fa' + S)[d] * sm(sleeve - .07, sleeve - .01, t) * .9)
        pin = np.maximum(pin, .65 * sm(P['hips'][1] - low + .03, P['hips'][1] - low, v[:, 1]) * (np.abs(v[:, 0]) < .22)); v, f = s.drape(v, f, pin, slack=slack); k.pop('short', 0); v, f = s.hemmed(v, f); return s.add(v, f, mat, n, uv=s.uv, **k)
    def legs(s, mat, end=.80, up=.05, slack=.05, n=4200, **k):
        P = s.P; y = s.SB[:, 1]; m = (s.dom('hips', 'spine') & (y < P['hips'][1] + up))
        for S in 'LR': m |= s.dom('th' + S) | s.dom('sh' + S) & (s.t['sh' + S] < end)
        v, f = s.shell(m, lambda p: .010 + .014 * sm(.55, .15, p[:, 1]), 4, 1); d = np.array([s.kd.find(p)[1] for p in v]); pin = sm(P['hips'][1] + up - .06, P['hips'][1] + up - .02, v[:, 1])
        for S in 'LR': pin = np.maximum(pin, s.dom('sh' + S)[d] * sm(end - .08, end - .01, s.t['sh' + S][d]))
        v, f = s.drape(v, f, pin, slack=slack); v, f = s.hemmed(v, f); return s.add(v, f, mat, n, uv=s.uv, **k)
    def boots(s, mat, top=.62, n=2600, **k):
        m = np.zeros(NB, bool)
        for S in 'LR': m |= s.dom('ft' + S) | s.dom('sh' + S) & (s.t['sh' + S] > top)
        ft = s.P['ftL']; toe = lambda p: sm(ft[2] + .05, ft[2] + .15, p[:, 2])
        v, f = s.shell(m, lambda p: .011 + .006 * toe(p), 0, 0); v[:, 1] = np.where(v[:, 1] < .016, .004, v[:, 1]); v[:, 1] += .010 * toe(v) * sm(.02, .05, v[:, 1])
        v, f = mod(v, f, ('SOLIDIFY', dict(thickness=.022, offset=-1)), ('REMESH', dict(mode='VOXEL', voxel_size=.0055)), ('SMOOTH', dict(factor=.5, iterations=14)), ('DISPLACE', dict(strength=.0035, mid_level=0)))
        s.add(v, f, mat, n, **k)
        for S in 'LR':   # a sole with a welt
            q = v; q = q[(q[:, 0] > 0) == (S == 'L')]; q = q[q[:, 1] < .06]; h = bmesh.new(); [h.verts.new((p[0], p[2], 0)) for p in q]; r = bmesh.ops.convex_hull(h, input=h.verts); E = [e for e in h.edges if len(e.link_faces) == 2 and False]; pts = np.array([(p[0], p[2]) for p in q]); h.free(); c = pts.mean(0); a = np.linspace(-math.pi, math.pi, 41)[:-1]; R = []
            for t in a: u = np.array([math.sin(t), math.cos(t)]); w = nrm((pts - c)); z = (w @ u); R.append(max(((pts - c) @ u)[z > .93], default=.04) + .004)
            R = np.array(R); R = (np.roll(R, 1) + R * 2 + np.roll(R, -1)) / 4; L = []
            for yy, g in ((-.004, .93), (.0, .955), (.020, .955), (.024, .92)): L += [(c[0] + math.sin(t) * r * g, yy + (.012 if c[1] - .0 > 9 else 0), c[1] + math.cos(t) * r * g) for t, r in zip(a, R)]
            m_ = len(a); F = [[j * m_ + i, j * m_ + (i + 1) % m_, (j + 1) * m_ + (i + 1) % m_, (j + 1) * m_ + i] for j in range(3) for i in range(m_)] + [list(range(m_))[::-1], [3 * m_ + i for i in range(m_)]]; s.add(L, F, 'rubber', None, col=(.02, .02, .02))
    def gloves(s, mat, cut=False, n=2600, up=.70, **k):
        m = np.zeros(NB, bool)
        for S in 'LR': m |= s.dom('hd' + S) | s.dom('fa' + S) & (s.t['fa' + S] > up)
        if cut:   # fingers bare from the first joint
            for S in 'LR': d = np.linalg.norm(s.SB - s.P['hd' + S], axis=1); m &= ~(s.dom('hd' + S) & (d > .062 * s.k))
        v, f = s.shell(m, lambda p: .0028, 1, 0 if not cut else 1); v, f = s.hemmed(v, f, .0015); s.add(v, f, mat, n, uv=s.uv, **k)
    def vest(s, mat, off=.030, y0=.06, y1=-.055, side=1, n=2600, wide=.115, thick=.010, **k):
        P = s.P; y = s.SB[:, 1]; x = np.abs(s.SB[:, 0]); m = s.dom('spine', 'chest', 'neck', 'hips') & (y > P['hips'][1] + y0) & (y < P['neck'][1] + .012) & ~((y > P['neck'][1] + y1) & (x < .055 * s.k)) & ~((y > P['uaL'][1] - .10) & (x > wide * s.k + .03 * sm(P['uaL'][1] - .10, P['uaL'][1] + .02, y))) & (x < P['uaL'][0] * .98)
        for S in 'LR': m |= s.dom('ua' + S) & (x < wide * s.k) & (y > P['uaL'][1])
        v, f = s.shell(m, off, 14, 1); n_ = normals(v, f); r = rim(f); M = len(v); s.tuck(v - n_ * thick, f); v2 = np.vstack([v, v - n_ * thick]); F = [list(q) for q in f] + [[b, a, a + M, b + M] for a, b in r]; u0 = s.uv; s.hemmed(v, f); return s.add(v2, F, mat, n, uv=s.uv, **k), (v, f)
    def ring(s, pts, r, seg=10, flat=1., mat='leather', bind=None, close=True, **k):   # a strap or a tube through points
        p = np.asarray(pts, float); n = len(p); t = nrm(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if close else nrm(np.gradient(p, axis=0)); up = np.array([s.out(q) for q in p]); up = nrm(up - (up * t).sum(1, keepdims=True) * t); b = np.cross(t, up); A = np.linspace(0, 2 * math.pi, seg, endpoint=False); r = np.asarray(r) if np.ndim(r) else np.full(n, r); sq = lambda a: np.sign(a) * np.abs(a) ** .55
        V = np.concatenate([p + (b * sq(math.cos(a)) + up * sq(math.sin(a)) * flat) * r[:, None] for a in A]); F = [[j * n + i, j * n + (i + 1) % n, ((j + 1) % seg) * n + (i + 1) % n, ((j + 1) % seg) * n + i] for j in range(seg) for i in range(n if close else n - 1)]; F = [q[::-1] for q in F]; U = [np.array([[(j + d) / seg * .5, (i + e) / n * 4.] for d, e in ((1, 0), (1, 1), (0, 1), (0, 0))]) for j in range(seg) for i in range(n if close else n - 1)]; return s.add(V, F, mat, None, bind, uv=U, **k)
    def out(s, p): q, n, _, _ = s.bv.find_nearest(p); return np.array(n)
    def belt(s, y, off=.022, r=.021, flat=.22, mat='leather', **k):
        L = []
        for a in np.linspace(-math.pi, math.pi, 49)[:-1]: h = s.bv.ray_cast(Vector((0, y, s.P['hips'][2])), Vector((math.sin(a), 0, math.cos(a)))); L.append(np.array(h[0]) + [math.sin(a) * off, 0, math.cos(a) * off])
        L = np.array(L); [L.__setitem__(slice(None), (np.roll(L, 1, 0) + L * 2 + np.roll(L, -1, 0)) / 4) for _ in range(3)]; s.squeeze(lambda q: off - .010 + max(0, abs(q[1] - y) - r) * .75 if abs(q[1] - y) < .08 and abs(q[0]) < .3 and s.W[s.kd.find(q)[1]][[B_.index(b) for b in ('hips', 'spine', 'chest', 'thL', 'thR')]].sum() > .6 else None); s.ring(L, r, 8, flat, mat, **k); return L
    def strap(s, a, b, over, off=.02, r=.018, flat=.18, mat='web', back=True, **k):   # shoulder to hip, front and back, hugging what is worn
        L = []
        for z, q in ((1, (a, b)), (-1, (b, a))):
            for t in np.linspace(0, 1, 13)[:-1]:
                x, y = np.array(q[0]) * (1 - t) + np.array(q[1]) * t; h = over.ray_cast(Vector((x, y, z * .6)), Vector((0, 0, -z))); L.append(np.array(h[0]) + [0, 0, z * off * .5] if h[0] else np.array([x, y, 0]))
        L = np.array(L); [L.__setitem__(slice(None), (np.roll(L, 1, 0) + L * 2 + np.roll(L, -1, 0)) / 4) for _ in range(2)]; s.ring(L, r, 8, flat, mat, **k)
    def box(s, c, size, nor=(0, 0, 1), mat='web', bev=.006, bind=None, up=(0, 1, 0), taper=1., **k):
        z = nrm(np.asarray(nor, float)); x = nrm(np.cross(up, z)); y = np.cross(z, x); S = np.asarray(size, float) / 2; q = [(a, b, d) for d in (-1, 1) for b in (-1, 1) for a in (-1, 1)]; v = np.array([np.asarray(c) + x * a * S[0] * (taper if d > 0 else 1) + y * b * S[1] * (taper if d > 0 else 1) + z * d * S[2] for a, b, d in q]); f = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]; v, f = mod(v, f, ('BEVEL', dict(width=min(bev, S.min() * .8), segments=2, limit_method='NONE'))); w = bind or B_[int(s.W[s.kd.find(c)[1]].argmax())]; return s.add(v, f, mat, None, w, **k)
    def on(s, bv, x, y, z=1, off=0):
        h = bv.ray_cast(Vector((x, y, z * .7)), Vector((0, 0, -z)));
        if h[0] is None: h = s.bv.ray_cast(Vector((x, y, z * .7)), Vector((0, 0, -z))); off += .03
        p, n = np.array(h[0]), np.array(h[1]); return p + n * off, nrm(n * [1, .3, 1])
    def around(s, y, a, off=0): c = Vector((0, y, s.P['hips'][2])); u = Vector((math.sin(a), 0, math.cos(a))); h = s.bv.ray_cast(c, u); return np.array(h[0]) + np.array(u) * off, np.array(u)
    def tuck(s, v, f, gap=.004):
        off = np.array([s.bv.find_nearest(p)[3] for p in v]); K = KDTree(len(v)); [K.insert(p, i) for i, p in enumerate(v)]; K.balance()
        def lim(q): n = K.find_n(q, 4); e = n[0][2]; return None if e > .10 else min(off[j] for _, j, _ in n) - gap + max(0, e - .022) * .7
        s.squeeze(lim)
    def squeeze(s, lim):
        for p in s.parts:
            if p['mat'] in ('skin', 'web') or p['k'].get('coat') or len(p['f']) < 900: continue
            for key in ('v', 'hv'):
                A = np.array(p[key], float)
                for i, q in enumerate(A):
                    l = lim(q)
                    if l is None: continue
                    c, n, _, d = s.bv.find_nearest(q)
                    if d > l: A[i] = np.array(c) + (q - np.array(c)) * max(.0025, l) / d
                p[key] = A
