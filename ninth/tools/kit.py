# Bakes the Cinematic City kit (MIT, github.com/Prithvi-Web/cinematic-city-blender) into small game files: cars, street furniture, rooftop gear, trees, a walking crowd.
#   KIT=<repo>/source blender -b --factory-startup --python tools/kit.py -- cars|props|roof|crowd|trees out.bin
import sys, os, json, gzip, re, math
import numpy as np
OUT = os.path.abspath(sys.argv[-1]); WHAT = sys.argv[-2]; HERE = os.path.dirname(os.path.abspath(__file__)); K = os.environ.get('KIT', '')
if K: sys.path.insert(0, K); os.chdir(K)
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
# what each paint is in the game: colour, roughness, metal, glow, and a flag the shader reads (1 car paint, 2 brake lamp, 3 head lamp, 4/5 indicators, 6 glass, 7/8 beacons, 9 lit at night, 10..16 clothes tinted per person)
T = {}
def put(names, c, r=.6, m=0, e=0, f=0): [T.__setitem__(n, (c, r, m, e, f)) for n in names.split()]
src = open('lib/mats/vehicles.py').read() if K else ''
for n, c, r, m in re.findall(r"\('(veh_\w+)', \(([^)]*)\), ([\d.]+)(?:, ([\d.]+))?", src): T[n] = (tuple(float(q) for q in c.split(',')), float(r), float(m or 0), 0, 0)
for n, c in re.findall(r"(st_c_\w+)=\(([^)]*)\)", (open('lib/mats/street.py').read() if K else '')): put(n, tuple(float(q) for q in c.split(',')), .45)
put('veh_paint veh_paint_box', (.5, .5, .5), .30, .2, 0, 1); put('veh_white veh_roofwhite', (.72, .72, .70), .4); put('veh_alu', (.5, .51, .52), .4, .8); put('veh_orange', (.72, .20, .008), .35); put('veh_glass veh_glass_tint', (.015, .02, .022), .06, 0, 0, 6)
put('veh_lens', (.5, .52, .55), .1); put('veh_head', (1, .95, .85), .1, 0, 0, 3); put('veh_tail', (.5, .012, .008), .15, 0, 0, 2); put('veh_stop', (.4, .010, .008), .15, 0, 0, 2); put('veh_ind_l', (.8, .28, .02), .15, 0, 0, 4); put('veh_ind_r', (.8, .28, .02), .15, 0, 0, 5); put('veh_marker', (.9, .3, .02), .2, 0, .3, 9)
put('veh_taxi_lit', (1, .82, .5), .3, 0, .6, 9); put('veh_taxi_off', (.72, .7, .64), .3); put('veh_screen', (1, .42, .06), .3, 0, .5, 9); put('veh_dash', (.2, .3, .6), .4, 0, .2, 9); put('veh_police_r', (1, .04, .03), .15, 0, 0, 7); put('veh_police_b', (.05, .16, 1), .15, 0, 0, 8); put('veh_cabin', (1, .96, .86), .4, 0, .5, 9)
put('metal_dark', (.035, .037, .04), .45, .6); put('metal_grey', (.20, .205, .21), .45, .5); put('metal_galv metal_galv_dirty', (.33, .34, .34), .5, .7); put('metal_alu', (.55, .56, .57), .35, .8); put('metal_white plastic_white', (.62, .62, .60), .45); put('metal_black', (.02, .02, .022), .4, .4); put('metal_green', (.05, .13, .09), .5); put('metal_louvre_dark', (.05, .05, .052), .55, .4)
put('metal_rust', (.20, .085, .04), .85, .2); put('metal_rust_dark', (.09, .045, .028), .85, .2); put('rubber_black', (.015, .015, .016), .8); put('interior_dark', (.02, .018, .016), .9); put('wood_plank kit_cedar', (.23, .145, .085), .8); put('kit_cedar_roof', (.16, .12, .09), .85); put('soil', (.05, .035, .022), .95)
put('concrete_dirty concrete_clean', (.36, .345, .32), .85); put('st_iron', (.045, .044, .044), .6, .5); put('st_seal roof_tar', (.022, .022, .023), .85); put('roof_membrane_grey', (.22, .22, .22), .85); put('roof_silver', (.5, .5, .49), .5, .3); put('brick_tan', (.38, .26, .17), .9); put('brick_red', (.28, .10, .065), .9); put('limestone', (.55, .50, .42), .8); put('stucco_cream', (.58, .52, .41), .9); put('stucco_grey', (.33, .33, .32), .9)
put('paint_red', (.42, .03, .02), .45); put('paint_yellow', (.68, .42, .03), .45); put('paint_blue', (.03, .09, .28), .45); put('glass_skylight st_glass st_glass_dark', (.03, .045, .05), .08, 0, 0, 6); put('st_text', (.8, .8, .78), .5); put('st_poster', (.25, .45, .55), .4, 0, .35, 9); put('st_cloth_red', (.55, .045, .045), .85); put('st_cloth_white', (.78, .76, .72), .85); put('st_cloth_blue', (.27, .33, .41), .85); put('kit_tarp_blue', (.05, .16, .42), .6)
put('st_e_red', (1, .05, .02), .2, 0, 0, 17); put('st_e_green', (.05, 1, .45), .2, 0, 0, 18); put('st_e_amber', (1, .42, .04), .2, 0, 0, 19); put('st_e_walk', (1, .95, .85), .3, 0, 0, 18); put('st_e_hand', (1, .25, .03), .3, 0, 0, 17); put('st_e_warm', (1, .72, .42), .4, 0, .8, 9)
put('ppl_skin', (.5, .5, .5), .5, 0, 0, 10); put('ppl_hair', (.5, .5, .5), .55, 0, 0, 11); put('ppl_outer ppl_nylon', (.5, .5, .5), .85, 0, 0, 12); put('ppl_inner', (.5, .5, .5), .85, 0, 0, 13); put('ppl_bottom', (.5, .5, .5), .88, 0, 0, 14); put('ppl_acc ppl_knit', (.5, .5, .5), .7, 0, 0, 15); put('ppl_shoe', (.5, .5, .5), .45, 0, 0, 16)
put('ppl_sole ppl_black ppl_rubber', (.02, .02, .021), .6); put('ppl_sole_white ppl_white', (.72, .71, .68), .6); put('ppl_leather', (.16, .085, .045), .5); put('ppl_red', (.45, .04, .04), .5); put('ppl_kraft', (.45, .32, .19), .85); put('ppl_metal', (.6, .6, .6), .3, .8); put('ppl_dog', (.42, .27, .13), .9); put('ppl_dog_dark', (.05, .035, .025), .9); put('ppl_screen', (.5, .75, 1), .2, 0, .5, 9)
MISS = set()
def look(n):
    n = n.split('.')[0]
    if n not in T: MISS.add(n)
    return T.get(n, ((.3, .3, .3), .7, 0, 0, 0))
def srgb(c): c = np.clip(np.asarray(c, float), 0, 1); return np.round(np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055) * 255).astype(np.uint8)
CAR = lambda v: np.stack([v[:, 1], v[:, 2], v[:, 0]], 1); WALK = lambda v: np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1); PROP = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
HD, BLOB = {}, bytearray()
def al(b):
    BLOB.extend(b); BLOB.extend(b'\0' * (-len(BLOB) % 4))
def reduce(me, tris):
    t = sum(len(p.vertices) - 2 for p in me.polygons)
    if not tris or t <= tris: return me
    o = bpy.data.objects.new('q', me.copy()); bpy.context.scene.collection.objects.link(o); w = o.modifiers.new('w', 'WELD'); w.merge_threshold = .0008; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / t; d.use_collapse_triangulate = True; bpy.context.view_layer.update(); r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return r
def soup(me, conv):   # corners with their own normal and paint, then joined where everything agrees
    me.calc_normals_split(); me.calc_loop_triangles(); n = len(me.loop_triangles); V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); vi = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', vi); mi = np.empty(n, np.int32); me.loop_triangles.foreach_get('material_index', mi); li = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', li); CN = np.empty(len(me.loops) * 3, np.float32); me.loops.foreach_get('normal', CN); N = CN.reshape(-1, 3)[li]
    return conv(V[vi]), conv(N), np.repeat(mi, 3), vi, [m.name for m in me.materials]
def add(name, me, conv, tris=0, **x):
    P, N, M, _, names = soup(reduce(me, tris), conv); n8 = np.round(np.clip(N, -1, 1) * 127).astype(np.int8); L = [look(k) for k in names] or [look('?')]; C = np.stack([srgb(l[0]) for l in L])[M]; A = np.array([[l[1] * 255, l[2] * 255, l[3] * 255, l[4] * 8] for l in L], np.uint8)[M]
    lo, hi = P.min(0), P.max(0); p16 = np.round((P - lo) / np.maximum(hi - lo, 1e-6) * 65535).astype(np.uint16); key = np.concatenate([p16.view(np.uint8).reshape(len(P), -1), n8.view(np.uint8), C, A], 1); _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); o = len(BLOB); al(p16[ix].tobytes()); al(n8[ix].tobytes()); al(C[ix].tobytes()); al(A[ix].tobytes()); wide = len(ix) > 65535; al(inv.astype(np.uint32 if wide else np.uint16).tobytes())
    HD[name] = dict(n=len(ix), t=len(inv) // 3, o=o, lo=lo.round(4).tolist(), hi=hi.round(4).tolist(), **({'wide': 1} if wide else {}), **x); print(name, HD[name]['t'], 'tris', HD[name]['n'], 'verts')
def cars():
    from assets import vehicles as v
    for k, nv, t0, t1 in (('sedan', 3, 7000, 1300), ('taxi', 2, 7500, 1400), ('hatch', 2, 7000, 1300), ('suv', 2, 7000, 1300), ('minivan', 1, 7000, 1300), ('police', 1, 8500, 1600), ('pickup', 2, 7500, 1300), ('van', 2, 7000, 1100), ('box', 2, 6000, 1000), ('bus', 1, 9000, 1500), ('moto', 1, 4200, 900), ('cycle', 2, 3200, 700)):
        for i in range(nv):
            o = v.make(k, i); x = dict(L=o.L, W=o.W, F=o.axF, R=o.axR, T=o.track, r=o.r, w=f'wh_{o.style}_{o.r}' if o.wheel else '')
            add(f'{k}{i}', o.body, CAR, t0, **x); add(f'{k}{i}_', o.body, CAR, t1)
            if o.wheel and x['w'] not in HD: add(x['w'], o.wheel, CAR, 900)
def props():
    from assets import street as s
    for k, t in dict(lamp=0, signal=0, ped=0, hydrant=0, mailbox=0, newsbox=0, bin=900, bigbelly=0, bikerack=1600, busdock=0, shelter=0, foodcart=3000, vendor=0, newsstand=3200, linkkiosk=0, planter=0, bollard=0, cone=0, stop=0, jersey=0, barrier=0, police=0, bench=700, cafe_um=2200, cafe_red=1400, manhole=200, steam=0, shed=0).items(): add(k, s.prop(k), PROP, t)
def roof():
    from assets import kit_roof as q
    from lib.core import MB
    for k, t in dict(tank_wood=3600, cooling_tower=3200, rtu=1200, condenser=700, lattice_mast=3000, skylight_ridge=0, vent_goose=300, vent_mushroom=300, stack=900, bulkhead=1200, sat_dish=700, fan=900, tv_aerial=0, crates=500).items():
        P = q._parts(k, 1, {}); vs, fs, mi, nm, off = [], [], [], [], 0
        for p in P:
            m = p.mesh; a = np.array([v.co[:] for v in m.vertices]); a = a @ np.asarray(p.m)[:3, :3].T + np.asarray(p.m)[:3, 3]; b = len(nm); nm += [x.name for x in m.materials]; vs.append(a)
            for f in m.polygons: fs.append([off + j for j in f.vertices]); mi.append(b + f.material_index)
            off += len(a)
        me = bpy.data.meshes.new(k); me.from_pydata(np.vstack(vs).tolist(), [], fs); [me.materials.append(bpy.data.materials.get(n)) for n in nm]; me.polygons.foreach_set('material_index', mi); me.update(); add('r_' + k, me, PROP, t)
def crowd():   # ten grown-ups. One small mesh each; every step of the walk is a row in a table the graphics card reads
    from assets import people as p
    W, WHO = 10, (0, 3, 5, 6, 8, 9, 10, 11, 14, 15); co = lambda m: np.array([v.co[:] for v in m.vertices])
    for j, v in enumerate(WHO):
        A = [p.person(v, 'walk', i * 2) for i in range(W)] + [p.person(v, 'idle', i) for i in range(3)]; m0 = A[0]; q = reduce(m0, 1500); P, N, M, _, names = soup(q, lambda x: x); key = np.concatenate([np.round(P * 5000).astype(np.int32), M[:, None]], 1); _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); Q = P[ix]
        m0.calc_loop_triangles(); TR = np.array([t.vertices[:] for t in m0.loop_triangles]); TM = np.array([t.material_index for t in m0.loop_triangles]); V0 = co(m0); qm = [n.split('.')[0] for n in names]; om = [n.name.split('.')[0] for n in m0.materials]; B = np.zeros((len(Q), 3)); I = np.zeros((len(Q), 3), int)
        for mt in set(M[ix]):   # each point stays on its own cloth
            sel = np.nonzero(M[ix] == mt)[0]; tr = TR[TM == om.index(qm[mt])]; bvh = BVHTree.FromPolygons(V0.tolist(), tr.tolist())
            for s in sel:
                c, _, f, _ = bvh.find_nearest(Vector(Q[s])); a, b, d = V0[tr[f]]; e0, e1, e2 = b - a, d - a, np.array(c) - a; d00, d01, d11, d20, d21 = e0 @ e0, e0 @ e1, e1 @ e1, e2 @ e0, e2 @ e1; den = d00 * d11 - d01 * d01 or 1e-12; y = (d11 * d20 - d01 * d21) / den; z = (d00 * d21 - d01 * d20) / den; B[s] = (1 - y - z, y, z); I[s] = tr[f]
        F = inv.reshape(-1, 3); F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; rows = []; _, weld = np.unique(np.round(Q * 2000).astype(int), axis=0, return_inverse=True); weld = weld.ravel()
        for m in A:
            X = WALK((co(m)[I] * B[:, :, None]).sum(1)); n = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); S = np.zeros((weld.max() + 1, 3)); [np.add.at(S, weld[F[:, k]], n) for k in range(3)]; nn = S[weld]; nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
            o = nn[:, :2] / (np.abs(nn).sum(1, keepdims=True) + 1e-9); o = np.where(nn[:, 2:] < 0, (1 - np.abs(o[:, ::-1])) * np.where(o >= 0, 1, -1), o); u = np.round((o * .5 + .5) * 255).astype(int); rows.append(np.concatenate([np.round(X * 8000), (u[:, :1] * 256 + u[:, 1:] - 32768)], 1).astype(np.int16))
        L = [look(k) for k in names]; mm = M[ix]; C = np.stack([srgb(l[0]) for l in L])[mm]; aM = np.array([[l[1] * 255, l[2] * 255, l[3] * 255, l[4] * 8] for l in L], np.uint8)[mm]; o = len(BLOB); al(np.stack(rows).tobytes()); al(C.tobytes()); al(aM.tobytes()); al(F.astype(np.uint16).tobytes()); HD[f'ped{j}'] = dict(n=len(Q), t=len(F), o=o, poses=len(A), walk=W, fem=int(v in (6, 8, 9, 10, 15)), h=round(float(V0[:, 2].max()), 3)); print('ped', j, v, len(F), len(Q))
def trees():   # street trees: trunk, forks, and leaves as small bent cards
    r = np.random.default_rng(4)
    for j in range(3):
        V, F, M = [], [], []
        def tube(P, R_, m, n=6):
            P = np.asarray(P, float); b = len(V)
            for i, p in enumerate(P):
                d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d); s = np.cross(d, [.3, .9, .1]); s /= np.linalg.norm(s); t = np.cross(d, s); V.extend((p + R_[i] * (math.cos(a) * s + math.sin(a) * t)).tolist() for a in np.linspace(0, 2 * math.pi, n + 1)[:-1])
            for i in range(len(P) - 1):
                for q in range(n): F.append([b + i * n + q, b + i * n + (q + 1) % n, b + (i + 1) * n + (q + 1) % n, b + (i + 1) * n + q]); M.append(m)
        H = (6.8, 8.2, 5.6)[j]; fork = H * .40; tube([(0, 0, 0), (.02, .03, fork * .5), (.05, -.02, fork)], (.13, .10, .09), 0, 7); tips = []
        for a in np.linspace(0, 2 * math.pi, 7)[:-1] + r.uniform(0, 1): L = r.uniform(.8, 1.15); e = np.array([math.cos(a) * L * H * .20, math.sin(a) * L * H * .20, H * r.uniform(.66, .86)]); m = np.array([e[0] * .35, e[1] * .35, fork + (e[2] - fork) * .5]); tube([(.05, -.02, fork), m, e], (.055, .035, .015), 0, 4); tips += [e, (m + e) / 2 + r.normal(0, .3, 3)]
        tips.append(np.array([0, 0, H * .92])); cs = np.array(tips)
        for i in range(640):
            c = cs[i % len(cs)]; d = r.normal(0, 1, 3); d /= np.linalg.norm(d); p = c + d * np.array([1, 1, .72]) * H * .155 * r.uniform(.35, 1) ** .5; s = r.normal(0, 1, 3); s -= d * (s @ d); s /= np.linalg.norm(s); t = np.cross(d, s); k = r.uniform(.13, .24); b = len(V); V.extend(q.tolist() for q in (p - s * k, p - t * k * .55 + d * .04, p + s * k, p + t * k * .55 + d * .04)); F.append([b, b + 1, b + 2, b + 3]); M.append(1)
        me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); [me.materials.append(bpy.data.materials.new(n)) for n in ('bark', 'leaf')]; me.polygons.foreach_set('material_index', M); me.update(); add(f'tree{j}', me, PROP)
put('bark', (.10, .075, .055), .9); put('leaf', (.5, .5, .5), .75, 0, 0, 20)
def garage(): exec(compile(open(os.path.join(HERE, 'garage.py')).read(), 'garage.py', 'exec'), globals())
def front(): exec(compile(open(os.path.join(HERE, 'facade.py')).read(), 'facade.py', 'exec'), globals())
{'front': front, 'garage': garage, 'wide': garage, 'cars': cars, 'props': props, 'roof': roof, 'crowd': crowd, 'trees': trees}[WHAT]()
if MISS: print('NO LOOK FOR', MISS)
h = json.dumps(HD).encode(); h += b' ' * (-len(h) % 4); open(OUT, 'wb').write(gzip.compress(len(h).to_bytes(4, 'little') + h + bytes(BLOB), 9)); print('wrote', OUT, os.path.getsize(OUT))
