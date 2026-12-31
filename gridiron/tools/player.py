# Football players in full kit, three builds, from MPFB2 bodies (what MPFB makes is CC0) with pads, helmet and boots modelled here.
#   blender5 -b --python tools/player.py -- assets/player.bin [preview folder]
import bpy, bmesh, sys, json, gzip, struct, numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from math import *
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services.humanservice import HumanService as H
from bl_ext.user_default.mpfb.services.targetservice import TargetService as T
A = sys.argv[sys.argv.index('--') + 1:]
BODY = dict(skill=dict(muscle=.86, weight=.52, height=.60), power=dict(muscle=.97, weight=.68, height=.60), line=dict(muscle=.90, weight=.93, height=.68))
SKIN, JERSEY, PANTS, SOCK, SHOE, SHELL, MASK, GLOVE, PAD, SOLE = range(10)
def wipe():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def mk(name, v, f):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, x)) for x in v], [], [tuple(map(int, x)) for x in f]); m.update(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def mod(o, kind, **k):
    m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = bpy.data.meshes.new_from_object(e); o.modifiers.clear(); o.data = me; return o
def blob(c, r, rot=(0, 0, 0), seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=c, rotation=rot); o = bpy.context.object; o.scale = r; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def tube(P, r, n=8):
    P = [Vector(p) for p in P]; V, F = [], []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = d.cross(Vector((0, .3, 1))).normalized(); b = d.cross(a)
        V += [p + (a * cos(2 * pi * k / n) + b * sin(2 * pi * k / n)) * r for k in range(n)]
    for i in range(len(P) - 1): F += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    F += [tuple(range(n))[::-1], tuple((len(P) - 1) * n + k for k in range(n))]; return mk('tube', V, F)
def join(L):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    return L[0]
def smooth(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def build(kind, lod=1):
    wipe(); d = T.get_default_macro_info_dict(); d.update(gender=1., age=.55, proportions=.7, race=dict(african=.45, asian=.1, caucasian=.45), **BODY[kind]); o = H.create_human(macro_detail_dict=d, mask_helpers=False)
    G = {g.index: g.name for g in o.vertex_groups}; mem = {}; e = o.data
    co = np.array([v.co for v in e.vertices]); o.data.shape_keys and None
    dg = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); 
    if len(dg.vertices) == len(co): co = np.array([v.co for v in dg.vertices])
    for v in e.vertices:
        for g in v.groups: mem.setdefault(G[g.group], []).append(v.index)
    J = lambda n: Vector(co[mem['joint-' + n]].mean(0)); body = set(mem['body']); F = [tuple(p.vertices) for p in e.polygons if all(i in body for i in p.vertices)]
    lo = min(co[i][2] for i in body); co[:, 2] -= lo
    j = {k: J(n) for k, n in dict(hip='pelvis', sp='spine-3', ch='spine-1', nk='neck', hd='head', sh='l-shoulder', el='l-elbow', wr='l-hand', th='l-upper-leg', kn='l-knee', an='l-ankle', to='l-toe-2-1').items()}
    s = 1 if j['sh'].x > 0 else -1; top = max(co[i][2] for i in body)
    for k in ('sh', 'el', 'wr', 'th', 'kn', 'an', 'to'): j[k].x = abs(j[k].x)
    print(kind, 'tall', round(top, 3), {k: tuple(round(x, 2) for x in v) for k, v in j.items()})
    used = sorted(body); mp = {a: b for b, a in enumerate(used)}; BV = co[used]; BF = [tuple(mp[i] for i in f) for f in F]
    arm = (j['el'] - j['sh']).normalized(); armL = (j['el'] - j['sh']).length
    def along(p): q = Vector((abs(p[0]), p[1], p[2])); return (q - j['sh']).dot(arm) / armL
    def part(test, grow=0):
        ob = mk('p', BV, BF); bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
        if grow:
            for v in bm.verts: v.co += v.normal * (grow(v.co) if callable(grow) else grow)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not test(f.calc_center_median())], context='FACES'); bm.to_mesh(ob.data); bm.free(); return ob
    
    def seg(q, a, b): d = b - a; t = max(0, min(1, (q - a).dot(d) / d.dot(d))); return (q - a - d * t).length
    tip = j['wr'] + (j['wr'] - j['el']).normalized() * .22
    def isarm(c): q = Vector((abs(c.x), c.y, c.z)); return q.x > j['sh'].x * .80 and along(c) > 0 and min(seg(q, j['sh'], j['el']) - .035, seg(q, j['el'], j['wr']), seg(q, j['wr'], tip) - .03) < .082
    out = []
    big = {'skill': 0, 'power': .5, 'line': 1}[kind]
    # skin: forearms and the lower half of the upper arm, neck and face
    sleeve = .60; ob = part(lambda c: (isarm(c) and along(c) > sleeve - .10) or (c.z > j['nk'].z - .05 and not isarm(c))); wr = lambda c: (Vector((abs(c.x), c.y, c.z)) - j['wr']).dot((j['wr'] - j['el']).normalized()) > -.015
    out.append((ob, SKIN, 3000)); 
    # jersey over real shoulder pads
    jt = part(lambda c: (c.z > j['hip'].z - .02 and c.z < j['nk'].z + .03 and not (isarm(c) and along(c) > sleeve)), lambda c: .012 + .016 * smooth(j['sp'].z - .05, j['ch'].z, c.z) - .015 * smooth(j['hip'].z + .12, j['hip'].z + .055, c.z)); L = [mod(jt, 'SOLIDIFY', thickness=.02, offset=-1)]; sx, sy, sz = j['sh']; w = .010 * big
    for k in (1, -1):
        L += [blob((k * (sx + .012), sy, sz + .040), (.118 + w, .118 + w, .064), (0, k * .34, 0)), blob((k * (sx + .058), sy, sz - .015), (.074 + w, .102 + w, .088), (0, k * .55, 0)), blob((k * sx * .55, sy - .035, sz + .040), (.125, .125, .052), (0, k * .16, 0)), blob((k * sx * .50, sy - .105, sz - .075), (.105, .046, .105)), blob((k * sx * .50, sy + .085, sz - .055), (.115, .050, .120))]
        a0, a1 = j['sh'] + arm * armL * .15, j['sh'] + arm * armL * (sleeve + .03); L.append(tube([(k * p.x, p.y, p.z) for p in (a0, a0.lerp(a1, .5), a1)], .066 + w, 18))
    L.append(blob((0, sy + .02, sz + .035), (.15, .115, .04))); ob = join(L); ob = mod(ob, 'REMESH', mode='VOXEL', voxel_size=.0095); ob = mod(ob, 'SMOOTH', factor=.6, iterations=7)
    me = ob.data   # cloth: pulls across the chest, bunches at the waist
    n = [v.normal.copy() for v in me.vertices]
    for v, q in zip(me.vertices, n):
        x, y, z = v.co; f = smooth(j['ch'].z, j['hip'].z + .04, z); v.co += q * (.0045 * f * smooth(j['hip'].z + .04, j['hip'].z + .11, z) * sin(z * 95 + 5 * sin(x * 9 + y * 5)) + .003 * (1 - f) * sin(x * 44 + z * 30 + 3 * sin(y * 16)) * smooth(j['sp'].z, sz, z))
    out.append((ob, JERSEY, 6200))
    # trousers with thigh, knee and hip pads, tight to the leg
    kz = j['kn'].z; pt = part(lambda c: c.z < j['hip'].z + .075 and c.z > kz - .085 and not isarm(c), lambda c: .010 + .013 * smooth(j['hip'].z - .02, j['hip'].z + .05, c.z)); L = [mod(pt, 'SOLIDIFY', thickness=.02, offset=-1)]
    for k in (1, -1): t = j['th'].lerp(j['kn'], .48); L += [blob((k * (t.x + .008), t.y - .082 - .012 * big, t.z), (.058, .026, .105)), blob((k * j['kn'].x, j['kn'].y - .052, kz + .012), (.050, .026, .062)), blob((k * (j['th'].x + .045 + .02 * big), j['th'].y, j['th'].z + .02), (.026, .055, .055))]
    ob = mod(join(L), 'REMESH', mode='VOXEL', voxel_size=.0095); ob = mod(ob, 'SMOOTH', factor=.55, iterations=5); out.append((ob, PANTS, 3400))
    out.append((part(lambda c: c.z < kz - .070 and c.z > j['an'].z - .05 and not isarm(c), .005), SOCK, 900))
    ob = mod(part(lambda c: c.z < j['an'].z + .012 - .10 * max(0, -(c.y - j['an'].y) - .04), .009), 'SOLIDIFY', thickness=.012, offset=-1); ob = mod(mod(ob, 'REMESH', mode='VOXEL', voxel_size=.0075), 'SMOOTH', factor=.6, iterations=6)
    for v in ob.data.vertices: v.co.z = max(v.co.z, .012)
    out.append((ob, SHOE, 1700)); L = []
    for k in (1, -1):
        c = (j['an'] + j['to']) / 2
        for dx in (-.030, .030):
            for dy in (-.095, -.045, .02, .085): L.append(blob((k * j['an'].x * .55 + k * j['to'].x * .45 + dx, c.y + dy, .006), (.007, .007, .010), seg=6))
    out.append((join(L), SOLE, 400))
    ob = part(lambda c: isarm(c) and wr(c), .0045); out.append((ob, GLOVE, 2100))
    # helmet: shell, ear pads, a barred cage and a chin cup
    fz = [co[i] for i in body if co[i][2] > j['hd'].z - .02 and abs(co[i][0]) < .02]; hc = Vector((0, (min(p[1] for p in fz) + max(p[1] for p in fz)) / 2 + .010, top - .098)); R = (.120, .143, .132)
    sh = blob(hc, R, seg=64); bm = bmesh.new(); bm.from_mesh(sh.data)
    for v in bm.verts:
        x, y, z = (v.co - hc); f = smooth(-.01, -.10, z)
        if z < 0: v.co.x = hc.x + x * (1 + .38 * f); v.co.y = hc.y + y * (1 + .16 * f)
        v.co.z = hc.z + max(z, -.128)
    def shell(c):
        x, y, z = c - hc
        if y < -.052 + max(0, z) * .15 and z < .045: return False          # the face opening
        if z < -.125 + max(0, (y - .02)) * .35: return False
        return True
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not shell(f.calc_center_median())], context='FACES'); bm.to_mesh(sh.data); bm.free(); sh = mod(mod(sh, 'SMOOTH', factor=.4, iterations=2), 'SOLIDIFY', thickness=.011, offset=0); out.append((sh, SHELL, 2600))
    L = []; arc = lambda z, fw, ww, n=11: [(ww * sin(a), hc.y - .055 - fw * cos(a) ** .8 if cos(a) > 0 else hc.y - .055, hc.z + z) for a in (-pi / 2 + pi * i / (n - 1) for i in range(n))]
    for z, fw, ww in ((.012, .118, .122), (-.052, .132, .128), (-.078, .134, .126)): L.append(tube(arc(z, fw, ww), .0052, 7))
    if kind != 'skill': L.append(tube(arc(-.026, .128, .126), .0052, 7))
    for x in ((-.030, .030) if kind != 'line' else (-.040, 0, .040)): L.append(tube([(x, hc.y - .170, hc.z + .012), (x, hc.y - .186, hc.z - .04), (x, hc.y - .186, hc.z - .078)], .0050, 7))
    for k in (1, -1): L.append(tube([(k * .120, hc.y - .055, hc.z + .012), (k * .127, hc.y - .060, hc.z - .04), (k * .126, hc.y - .055, hc.z - .078)], .0052, 7))
    out.append((join(L), MASK, 1500)); cy = min(p[1] for p in fz if p[2] < hc.z - .08) if any(p[2] < hc.z - .08 for p in fz) else hc.y - .1; cup = blob((0, cy + .018, hc.z - .112), (.036, .030, .026), seg=14); S = [cup]
    for k in (1, -1): S.append(tube([(k * .03, cy + .010, hc.z - .108), (k * .088, hc.y - .055, hc.z - .088), (k * .128, hc.y - .020, hc.z - .055)], .006, 6)); S.append(blob((k * .098, hc.y - .010, hc.z - .055), (.020, .045, .050), seg=14))
    out.append((join(S), PAD, 500))
    # bones: where each starts and ends
    B = [('hips', j['hip'], j['sp']), ('spine', j['sp'], j['ch']), ('chest', j['ch'], j['nk']), ('head', j['nk'], Vector((0, j['nk'].y, top)))]; f = lambda v, k: Vector((v.x * k, v.y, v.z))
    for S, k in (('L', 1), ('R', -1)): B += [('ua' + S, f(j['sh'], k), f(j['el'], k)), ('fa' + S, f(j['el'], k), f(j['wr'], k)), ('hd' + S, f(j['wr'], k), f(j['wr'] + (j['wr'] - j['el']).normalized() * .17, k)), ('th' + S, f(j['th'], k), f(j['kn'], k)), ('sh' + S, f(j['kn'], k), f(j['an'], k)), ('ft' + S, f(j['an'], k), f(j['to'], k))]
    N = [b[0] for b in B]; P0 = np.array([b[1] for b in B]); P1 = np.array([b[2] for b in B]); rad = np.array([dict(hips=.13, spine=.13, chest=.15, head=.11).get(n, {'ua': .06, 'fa': .05, 'hd': .05, 'th': .09, 'sh': .06, 'ft': .05}[n[:2]] if n[:2] in ('ua', 'fa', 'hd', 'th', 'sh', 'ft') else .1) for n in N])
    ALL = [np.zeros((0, 3)), np.zeros((0, 3)), np.zeros(0, int), np.zeros((0, 4), int), np.zeros((0, 4)), np.zeros((0, 3), int)]; base = 0
    for ob, m, tris in out:
        tris = int(tris * lod)
        bm = bmesh.new(); bm.from_mesh(ob.data)
        if m in (SKIN, JERSEY, PANTS, SOCK, SHOE, GLOVE):   # scraps the cutting left behind
            seen, isl = set(), []
            for f0 in bm.faces:
                if f0 in seen: continue
                st, got = [f0], []; seen.add(f0)
                while st:
                    f = st.pop(); got.append(f)
                    for e in f.edges:
                        for g in e.link_faces:
                            if g not in seen: seen.add(g); st.append(g)
                isl.append(got)
            big_ = max(map(len, isl)); junk = [f for i in isl if len(i) < big_ * .12 for f in i]
            if junk: print('  dropped', len(junk), 'loose faces from part', m); bmesh.ops.delete(bm, geom=junk, context='FACES')
        bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); n = len(ob.data.polygons); full = ob.copy(); full.data = ob.data.copy()
        if n > tris: ob = mod(ob, 'DECIMATE', ratio=tris / n)
        me = ob.data; [setattr(p, 'use_smooth', True) for p in me.polygons]; V = np.array([v.co for v in me.vertices]); F = np.array([p.vertices for p in me.polygons]); fn = full.data; [setattr(p, 'use_smooth', True) for p in fn.polygons]; kd = KDTree(len(fn.vertices)); [kd.insert(v.co, v.index) for v in fn.vertices]; kd.balance(); NN = np.array([fn.vertices[kd.find(v)[1]].normal for v in V])
        d = P1 - P0; W = np.zeros((len(V), len(N)))
        for b in range(len(N)): t = np.clip(((V - P0[b]) @ d[b]) / (d[b] @ d[b]), 0, 1); W[:, b] = 1 / (np.maximum(np.linalg.norm(V - P0[b] - t[:, None] * d[b], axis=1) - rad[b] * .55, .012)) ** (3.2 if m in (SKIN, JERSEY, PANTS) else 5)
        for b, nm in enumerate(N):
            if nm[-1] == 'L' and nm[:2] in ('ua', 'fa', 'hd', 'th', 'sh', 'ft'): W[V[:, 0] < -.012, b] = 0
            if nm[-1] == 'R' and nm[:2] in ('ua', 'fa', 'hd', 'th', 'sh', 'ft'): W[V[:, 0] > .012, b] = 0
        ix = {n: i for i, n in enumerate(N)}; al = np.array([along(v) for v in V]); arms = [i for n, i in ix.items() if n[:2] in ('ua', 'fa', 'hd')]; legs = [i for n, i in ix.items() if n[:2] in ('th', 'sh', 'ft')]; core = [ix[k] for k in ('hips', 'spine', 'chest', 'head')]
        if m == JERSEY: W[:, legs] *= .15; W[:, [i for n, i in ix.items() if n[:2] in ('fa', 'hd')]] = 0; W[:, ix['head']] = 0; tor = (np.abs(V[:, 0]) < j['sh'].x * .95) | (V[:, 2] < j['ch'].z - .02); W[np.ix_(tor & (al < .35), [ix['uaL'], ix['uaR']])] *= .25; far = (al > .42) & (np.abs(V[:, 0]) > j['sh'].x); W[np.ix_(far, core)] *= .04
        if m == PANTS: W[np.ix_(V[:, 2] > j['hip'].z + .03, legs)] *= .15; W[:, arms] = 0; W[:, [ix['chest'], ix['head']]] = 0; W[:, [ix['ftL'], ix['ftR']]] = 0
        if m == SKIN: W[:, legs] = 0; up = V[:, 2] > j['nk'].z + .04; W[up] = 0; W[up, ix['head']] = 1; am = (al > .3) & ~up; W[np.ix_(am, core)] = 0
        if m in (SHELL, MASK, PAD): W[:] = 0; W[:, ix['head']] = 1
        if m == GLOVE: W[:, core + legs] = 0
        if m == SOCK: W[:, arms + core] = 0; W[:, [ix['thL'], ix['thR']]] *= .1
        if m in (SHOE, SOLE): W[:, arms + core] = 0; W[:, [ix['thL'], ix['thR']]] = 0
        o4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o4, 1); w4 /= w4.sum(1, keepdims=True)
        ALL = [np.concatenate([a, b]) for a, b in zip(ALL, [V, NN, np.full(len(V), m), o4, w4, F + base])]; base += len(V)
    V, NN, M, I, W, F = ALL; print(kind, len(V), 'points', len(F), 'triangles'); up = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); return dict(V=up(V), N=up(NN), M=M, I=I, W=W, F=F, names=N, p0=up(P0), p1=up(P1), hc=up(np.array(hc)), top=top)
head, blobs, off = {}, [], 0
def put(a):
    global off; b = a.tobytes(); b += b'\0' * (-len(b) % 4); blobs.append(b); o = off; off += len(b); return o
for k in [k + e for e in ('', '_l') for k in BODY]:
    r = build(k.split('_')[0], .24 if '_l' in k else 1); lo, hi = r['V'].min(0), r['V'].max(0); w = np.round(r['W'] * 255).astype(np.uint8)
    head[k] = dict(n=len(r['V']), t=len(r['F']), lo=lo.tolist(), hi=hi.tolist(), p=put(((r['V'] - lo) / (hi - lo) * 65535).astype('<u2')), q=put(np.concatenate([np.round(r['N'] * 127), r['M'][:, None]], 1).astype(np.int8)), i=put(r['I'].astype(np.uint8)), w=put(w), f=put(r['F'].astype('<u2')), bones=[[n, *map(lambda x: round(float(x), 4), a), *map(lambda x: round(float(x), 4), b)] for n, a, b in zip(r['names'], r['p0'], r['p1'])], hc=r['hc'].tolist(), top=float(r['top'])); assert len(r['V']) < 65536
h = json.dumps(head).encode(); h += b' ' * (-(len(h) + 4) % 4); open(A[0], 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + b''.join(blobs), 9)); print('wrote', A[0])
