# Ground made by dropping things: every stone, leaf and shell falls with real physics, settles, and the pile is baked to a seamless tile (colour, slope, height).
#   blender -b --factory-startup --python tools/scatter.py -- gravel|leaves|shells out.npy      then tools/scatter_pack.py joins the three into two pictures
import bpy, sys, math, random, numpy as np
from mathutils import Vector, Euler, noise
from mathutils.bvhtree import BVHTree
WHAT, OUT = sys.argv[-2:]; random.seed(5); np.random.seed(5); R = random.uniform; S = 1.6; N = 512
sc = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
def mesh(n, v, f): m = bpy.data.meshes.new(n); m.from_pydata(v, [], f); m.update(); return m
def stone(i):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2 if WHAT == 'gravel' else 3, radius=1); o = bpy.context.object; a = Vector((R(.75, 1.2), R(.7, 1.1), R(.45, .8))); q = Vector((i * 7.1, 3, 1))
    for v in o.data.vertices: k = 1 + .30 * noise.noise(v.co * 1.1 + q) + .10 * noise.noise(v.co * 2.7 + q); v.co = Vector((v.co.x * a.x, v.co.y * a.y, v.co.z * a.z)) * k
    m = o.data; bpy.data.objects.remove(o); m.shade_smooth(); return m
def leaf(i):   # a pointed oval, folded at the rib and curling as it dries
    V, F = [], []; n = 9; lob = R(0, .22); curl = R(.15, .7); fold = R(.05, .35)
    for a in range(n + 1):
        t = a / n; w = .55 * math.sin(math.pi * t ** .8) * (1 + lob * math.sin(t * 19)); x = (t - .5) * 2
        for b in range(-3, 4): u = b / 3; V.append((x + abs(u) * -.18 * w, u * w, curl * x * x * .5 + fold * abs(u) * w + .05 * math.sin(x * 5 + i)))
    for a in range(n):
        for b in range(6): p = a * 7 + b; F.append((p, p + 1, p + 8, p + 7))
    o = len(V); V += [(x, y, z - .035) for x, y, z in V]; F += [tuple(q + o for q in reversed(f)) for f in F]; return mesh('leaf', V, F)
def shell(i):   # a fan with ribs
    V, F = [], []; n, m = 18, 6; V.append((0, 0, .02))
    for b in range(1, m + 1):
        r = b / m
        for a in range(n + 1): t = (a / n - .5) * 2.3; rr = r * (1 - .10 * abs(t)); V.append((math.cos(t) * rr, math.sin(t) * rr, .55 * math.sin(math.pi * min(1, r) * .5) * (1 - r * .45) * math.cos(t * .62) + .045 * r * math.cos(a * math.pi)))
    for a in range(n): F.append((0, 1 + a, 2 + a))
    for b in range(m - 1):
        for a in range(n): p = 1 + b * (n + 1) + a; F.append((p, p + n + 1, p + n + 2, p + 1))
    o = len(V); V += [(x, y, z - .05) for x, y, z in V]; F += [tuple(q + o for q in reversed(f)) for f in F]; return mesh('shell', V, F)
P = dict(gravel=(150, .052, .11, stone, 'CONVEX_HULL', [(.36, .33, .29), (.27, .26, .25), (.44, .39, .31), (.21, .20, .20), (.40, .31, .23)]), leaves=(115, .075, .135, leaf, 'CONVEX_HULL', [(.46, .17, .03), (.52, .29, .05), (.34, .09, .03), (.40, .30, .10), (.26, .15, .06)]), shells=(52, .035, .085, shell, 'CONVEX_HULL', [(.74, .66, .55), (.72, .52, .42), (.60, .52, .46), (.80, .76, .68), (.50, .38, .32)]))[WHAT]
n, s0, s1, make, shape, COL = P; bank = [make(i) for i in range(14)]; pile = []
bpy.ops.rigidbody.world_add(); sc.rigidbody_world.point_cache.frame_end = 130; sc.rigidbody_world.substeps_per_frame = 5
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -.5)); fl = bpy.context.object; fl.scale = (40, 40, 1); bpy.ops.object.transform_apply(location=False, scale=True); bpy.ops.rigidbody.object_add(type='PASSIVE'); fl.rigid_body.friction = .9; fl.rigid_body.collision_shape = 'BOX'
for i in range(n):   # the tile's own neighbours fall in a ring round it, so it settles against itself at the edge
    x, y, z, s, e, m, c = R(0, S), R(0, S), .12 + 1.5 * i / n, R(s0, s1) * (1.35 if WHAT == 'gravel' and i % 9 == 0 else 1), Euler((R(0, 6), R(0, 6), R(0, 6))), bank[i % 14], (Vector(random.choice(COL)) * R(.78, 1.2))
    if WHAT != 'gravel': e = Euler((R(-.5, .5), R(-.5, .5), R(0, 6)))
    for gx in (-1, 0, 1):
        for gy in (-1, 0, 1):
            if not (-.4 < x + gx * S < S + .4 and -.4 < y + gy * S < S + .4): continue
            o = bpy.data.objects.new('q', m); sc.collection.objects.link(o); o.location = (x + gx * S, y + gy * S, z); o.scale = (s, s, s); o.rotation_euler = e; pile.append((o, c, gx == gy == 0))
for o, _, _ in pile: o.select_set(True)
bpy.context.view_layer.objects.active = pile[0][0]; fl.select_set(False); bpy.ops.rigidbody.objects_add(type='ACTIVE')
for o, _, _ in pile: b = o.rigid_body; b.collision_shape = shape; b.friction = .8; b.restitution = .05; b.linear_damping = .12 if WHAT == 'gravel' else .5; b.angular_damping = .35; b.collision_margin = .002; b.use_margin = True
for f in range(1, 96): sc.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get(); V, F, C = [], [], []; k = 0; top = []
for o, c, mid in pile:
    if not mid: continue
    M = o.evaluated_get(dg).matrix_world.copy(); t = M.translation; top.append(t.z); W = [M @ v.co for v in o.data.vertices]; fs = [tuple(p.vertices) for p in o.data.polygons]; dx, dy = -math.floor(t.x / S) * S, -math.floor(t.y / S) * S
    for gx in (-1, 0, 1):
        for gy in (-1, 0, 1): b = len(V); V += [w + Vector((dx + gx * S, dy + gy * S, 0)) for w in W]; F += [tuple(q + b for q in f) for f in fs]; C += [c] * len(fs)
print(WHAT, len(top), 'settled, highest', round(max(top), 3), 'lowest', round(min(top), 3)); T = BVHTree.FromPolygons(V, F, epsilon=0); O = np.zeros((N, N, 7), np.float32); dn = Vector((0, 0, -1)); base = dict(gravel=(.17, .15, .125), leaves=(.075, .070, .030), shells=(.56, .46, .33))[WHAT]
for j in range(N):
    for i in range(N):
        x, y = (i + .5) / N * S, (j + .5) / N * S; h, nn, ix, _ = T.ray_cast(Vector((x, y, 5)), dn); u, v = 2 * math.pi * i / N, 2 * math.pi * j / N; g = noise.noise(Vector((math.cos(u) * 9, math.sin(u) * 9, math.cos(v) * 9 + math.sin(v) * 7.3))) * .5 + noise.noise(Vector((math.cos(u) * 31, math.sin(u) * 31, math.cos(v) * 31 + math.sin(v) * 27))) * .5
        if h is None or h.z < .004 + .004 * g: O[j, i] = (*[b * (1 + .22 * g) for b in base], 0, 0, 1, .004 + .004 * g)
        else:
            if nn.z < 0: nn = -nn
            c = C[ix]; q = 1 + .12 * noise.noise(h * 60); O[j, i] = (c.x * q, c.y * q, c.z * q, nn.x, nn.y, nn.z, h.z)
np.save(OUT, O)
