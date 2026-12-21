# The Arc of Aurvangr armour kit: helmets, breastplates, pauldrons, gauntlets, greaves, boots and packs for the three
# armour sets (Legion, Hunter, Bastion), modelled with bevels and smooth shading to replace the game's primitive boxes.
# Original designs (inspired by sci-fi power armour, not copies of any franchise's armour).
#   blender -b --factory-startup --python wzkit.py -- /tmp/wzkit.glb
#   npx gltf-transform meshopt /tmp/wzkit.glb ../../../ravens-creed-web/assets/wzkit.glb
# Authored in the game's frame (x right, y up, z forward), rotated into Blender's frame just before export.
# Objects are named "<piece>-<slot>"; the game gives each slot the player's armour material
# (p primary, s secondary, u undersuit, v visor, t trim, gl glow).
import bpy, bmesh, sys, math
from mathutils import Matrix, Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/wzkit.glb'
PARTS = {}  # (piece, slot) -> [objects]


def _obj(piece, slot, bm):
    me = bpy.data.meshes.new(piece + '-' + slot)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(piece + '-' + slot, me)
    bpy.context.scene.collection.objects.link(ob)
    PARTS.setdefault((piece, slot), []).append(ob)
    return ob


def _xf(bm, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0)):
    M = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((*size, 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)


def _mods(ob, bevel=0.0, seg=3, solid=0.0, sub=0):
    if solid:
        m = ob.modifiers.new('s', 'SOLIDIFY'); m.thickness = solid; m.offset = -1
    if bevel:
        m = ob.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(35)
    if sub:
        m = ob.modifiers.new('ss', 'SUBSURF'); m.levels = sub; m.render_levels = sub
    return ob


def box(piece, slot, size, loc, rot=(0, 0, 0), bevel=0.012, seg=3, taper=(1, 1), sub=0):
    """size, loc in metres; taper scales the top face (+y) in x and z."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        if v.co.y > 0: v.co.x *= taper[0]; v.co.z *= taper[1]
    _xf(bm, size, loc, rot)
    return _mods(_obj(piece, slot, bm), bevel=min(bevel, min(size) * 0.45), seg=seg, sub=sub)


def ell(piece, slot, r, loc, rot=(0, 0, 0), keep=None, solid=0.0, u=32, v=18):
    """ellipsoid of radii r; keep(x,y,z) on the unit sphere chooses which part stays (a shell when solid > 0)."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
    if keep:
        bmesh.ops.delete(bm, geom=[q for q in bm.verts if not keep(*q.co)], context='VERTS')
    _xf(bm, r, loc, rot)
    return _mods(_obj(piece, slot, bm), solid=solid)


def cyl(piece, slot, r, h, loc, rot=(0, 0, 0), taper=1.0, bevel=0.006, n=24, rz=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r * taper, depth=h)
    # the cone is made along z: stand it on y
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(-math.pi / 2, 4, 'X'), verts=bm.verts)
    if rz: bmesh.ops.scale(bm, vec=(1, 1, rz / r), verts=bm.verts)
    _xf(bm, (1, 1, 1), loc, rot)
    return _mods(_obj(piece, slot, bm), bevel=bevel, seg=2)


def band(piece, slot, rx, rz, y0, y1, a0, a1, thick=0.008, cy=(0, 0), n=20, bevel=0.003):
    """a curved strip on an elliptic cylinder (radii rx, rz about centre cy=(x,z)) from angle a0 to a1 (0 = facing +z)."""
    bm = bmesh.new(); rows = []
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        col = []
        for (rr, y) in ((1.0, y0), (1.0, y1), (1.0 + thick / rx, y1), (1.0 + thick / rx, y0)):
            col.append(bm.verts.new((cy[0] + math.sin(a) * rx * rr, y, cy[1] + math.cos(a) * rz * rr)))
        rows.append(col)
    for k in range(n):
        A, B = rows[k], rows[k + 1]
        for j in range(4): bm.faces.new((A[j], A[(j + 1) % 4], B[(j + 1) % 4], B[j]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _mods(_obj(piece, slot, bm), bevel=bevel, seg=2)


def tor(piece, slot, R, r, loc, rot=(0, 0, 0), scale=(1, 1, 1), n=32, m=10):
    bm = bmesh.new()
    rings = []
    for i in range(n):
        a = 2 * math.pi * i / n; ring = []
        for j in range(m):
            b = 2 * math.pi * j / m
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), r * math.sin(b), (R + r * math.cos(b)) * math.sin(a))))
        rings.append(ring)
    for i in range(n):
        A, B = rings[i], rings[(i + 1) % n]
        for j in range(m): bm.faces.new((A[j], B[j], B[(j + 1) % m], A[(j + 1) % m]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _xf(bm, scale, loc, rot)
    return _obj(piece, slot, bm)


front = lambda lim: (lambda x, y, z: z > lim)
upper = lambda lim: (lambda x, y, z: y > lim)

# ------------------------------------------------------------------ helmets (head group; skull centre about y 0.12)
# Legion: rounded assault helm with a wide wrap-around visor, jaw guard, crest ridge and ear pods
H = 'helm_legion'
ell(H, 'p', (0.138, 0.152, 0.158), (0, 0.124, -0.008), keep=lambda x, y, z: not (z > 0.25 and -0.55 < y < 0.35 and abs(x) < 0.85))
ell(H, 'v', (0.128, 0.082, 0.118), (0, 0.112, 0.05), keep=front(0.05), solid=0.006)
box(H, 's', (0.17, 0.075, 0.1), (0, 0.035, 0.078), rot=(-0.12, 0, 0), bevel=0.028, seg=4, taper=(1.12, 1.0))
box(H, 'p', (0.2, 0.03, 0.07), (0, 0.178, 0.095), rot=(0.42, 0, 0), bevel=0.012)
box(H, 'p', (0.034, 0.04, 0.24), (0, 0.268, -0.012), bevel=0.014, seg=4)
ell(H, 's', (0.145, 0.07, 0.16), (0, 0.04, -0.035), keep=lambda x, y, z: z < -0.15 and y < 0.4, solid=0.012)
for s in (-1, 1):
    cyl(H, 's', 0.042, 0.04, (s * 0.134, 0.1, -0.01), rot=(0, 0, math.pi / 2), taper=0.86, bevel=0.008)
    box(H, 'u', (0.012, 0.05, 0.03), (s * 0.15, 0.1, -0.01), bevel=0.004)
    for k in range(3): box(H, 'u', (0.008, 0.008, 0.05), (s * 0.12, 0.045 + k * 0.016, 0.06), rot=(0, s * 0.5, 0), bevel=0.002)

# Hunter: tall clan helm with a T-visor, cheek flares and a rangefinder stub
H = 'helm_hunter'
cyl(H, 'p', 0.128, 0.19, (0, 0.1, 0), taper=1.0, bevel=0.01, n=40, rz=0.132)
ell(H, 'p', (0.128, 0.095, 0.132), (0, 0.195, 0), keep=upper(-0.02), u=40)
band(H, 'v', 0.128, 0.132, 0.12, 0.152, -0.72, 0.72, thick=0.006, n=24)
band(H, 'v', 0.128, 0.132, 0.03, 0.121, -0.2, 0.2, thick=0.006, n=8)
band(H, 's', 0.128, 0.132, 0.152, 0.166, -0.8, 0.8, thick=0.01, n=24)
band(H, 's', 0.128, 0.132, 0.0, 0.016, -math.pi, math.pi, thick=0.008, n=40)
for s in (-1, 1):
    box(H, 'p', (0.012, 0.085, 0.075), (s * 0.108, 0.06, 0.095), rot=(0.08, s * 0.55, s * -0.1), bevel=0.005, taper=(1, 0.8))
    cyl(H, 's', 0.03, 0.02, (s * 0.131, 0.11, 0.0), rot=(0, 0, math.pi / 2), bevel=0.005)
box(H, 'u', (0.012, 0.012, 0.12), (0.135, 0.19, 0.04), rot=(0.25, 0, 0), bevel=0.004)
box(H, 'gl', (0.016, 0.016, 0.01), (0.135, 0.18, 0.1), bevel=0.003)

# Bastion: heavy chapter helm with a grilled snout, round eye lenses and a brow ridge
H = 'helm_bastion'
ell(H, 'p', (0.15, 0.162, 0.168), (0, 0.124, -0.012))
box(H, 's', (0.2, 0.13, 0.075), (0, 0.09, 0.112), bevel=0.03, seg=4, taper=(0.96, 0.9))
box(H, 's', (0.09, 0.075, 0.07), (0, 0.042, 0.165), rot=(-0.15, 0, 0), bevel=0.018, seg=3, taper=(0.82, 0.8))
for k in range(4): box(H, 'u', (0.072, 0.007, 0.02), (0, 0.022 + k * 0.016, 0.2), rot=(-0.15, 0, 0), bevel=0.003)
box(H, 'p', (0.21, 0.032, 0.07), (0, 0.162, 0.13), rot=(0.25, 0, 0), bevel=0.012)
for s in (-1, 1):
    cyl(H, 't', 0.036, 0.022, (s * 0.052, 0.128, 0.148), rot=(math.pi / 2, 0, 0), bevel=0.004)
    cyl(H, 'gl', 0.027, 0.012, (s * 0.052, 0.128, 0.16), rot=(math.pi / 2, 0, 0), bevel=0.003)
    cyl(H, 's', 0.04, 0.05, (s * 0.15, 0.08, 0.0), rot=(0, 0, math.pi / 2), taper=0.8, bevel=0.008)
box(H, 'p', (0.05, 0.05, 0.26), (0, 0.27, -0.02), bevel=0.02, seg=4)

# ------------------------------------------------------------------ chests (torso group; chest centre about y 0.4)
C = 'chest_legion'
cyl(C, 'u', 0.15, 0.46, (0, 0.24, 0), taper=1.12, bevel=0.02, n=28, rz=0.12)
box(C, 'p', (0.44, 0.27, 0.27), (0, 0.42, 0.005), bevel=0.085, seg=5, taper=(1.05, 0.95))
for s in (-1, 1): box(C, 'p', (0.17, 0.15, 0.05), (s * 0.095, 0.44, 0.14), rot=(-0.08, s * 0.2, 0), bevel=0.02, seg=3)
box(C, 's', (0.028, 0.16, 0.05), (0, 0.43, 0.155), bevel=0.01)
for k in range(3): box(C, 's', (0.2 - k * 0.02, 0.05, 0.07), (0, 0.27 - k * 0.055, 0.085 - k * 0.006), rot=(0.12, 0, 0), bevel=0.014)
tor(C, 's', 0.1, 0.026, (0, 0.575, 0), scale=(1, 1, 1.15))
box(C, 'p', (0.36, 0.3, 0.07), (0, 0.39, -0.12), bevel=0.025, seg=3)
box(C, 'gl', (0.04, 0.012, 0.01), (0.09, 0.47, 0.168), bevel=0.003)
for s in (-1, 1): box(C, 'u', (0.06, 0.1, 0.05), (s * 0.12, 0.12, 0.08), bevel=0.012)

C = 'chest_hunter'
ell(C, 'u', (0.19, 0.26, 0.135), (0, 0.32, 0))
for s in (-1, 1):
    band(C, 'p', 0.15, 0.13, 0.36, 0.49, s * 0.06 if s > 0 else -0.95, 0.95 if s > 0 else -0.06, thick=0.016, n=12, bevel=0.004)
band(C, 'p', 0.15, 0.125, 0.22, 0.32, -0.5, 0.5, thick=0.014, n=12)
band(C, 's', 0.2, 0.15, 0.09, 0.15, -math.pi, math.pi, thick=0.018, n=40)
for s in (-1, 0, 1): box(C, 'u', (0.06, 0.06, 0.04), (s * 0.12, 0.12, 0.15 - abs(s) * 0.02), rot=(0, s * 0.35, 0), bevel=0.01)
box(C, 't', (0.05, 0.04, 0.012), (0, 0.12, 0.165), bevel=0.004)

C = 'chest_bastion'
box(C, 'p', (0.48, 0.36, 0.32), (0, 0.39, -0.01), bevel=0.08, seg=5, taper=(1.08, 1.0))
box(C, 'p', (0.38, 0.22, 0.12), (0, 0.44, 0.13), rot=(-0.05, 0, 0), bevel=0.05, seg=4)
for s in (-1, 1):
    for k in range(4):  # the raven's spread wings across the plastron
        box(C, 't', (0.13 - k * 0.018, 0.022, 0.018), (s * (0.08 + k * 0.012), 0.5 - k * 0.028, 0.205 - k * 0.004), rot=(0, s * 0.15, s * (0.38 - k * 0.07)), bevel=0.006)
ell(C, 't', (0.038, 0.038, 0.03), (0, 0.47, 0.205))
cyl(C, 't', 0.012, 0.05, (0, 0.445, 0.232), rot=(math.pi / 2 + 0.4, 0, 0), taper=0.1, bevel=0)
for k in range(3): box(C, 's', (0.29 - k * 0.03, 0.06, 0.24), (0, 0.21 - k * 0.062, 0.02), bevel=0.02)
for s in (-1, 0, 1): box(C, 'p', (0.1, 0.16, 0.035), (s * 0.105, 0.0, 0.11), rot=(-0.12, s * 0.15, 0), bevel=0.012, taper=(1.0, 1.0))
tor(C, 'p', 0.12, 0.04, (0, 0.585, -0.01), scale=(1.1, 1, 1))

# ------------------------------------------------------------------ pauldrons (shoulder group, modelled for the left/+x side; the game mirrors them)
P = 'shoulder_legion'
ell(P, 'p', (0.125, 0.105, 0.138), (0.03, 0.02, 0), rot=(0, 0, -0.3), keep=upper(-0.05), solid=0.014)
band(P, 's', 0.126, 0.139, -0.03, -0.005, -math.pi, math.pi, thick=0.01, n=40, cy=(0.0, 0)).location = (0.03, 0.02, 0)
box(P, 's', (0.03, 0.09, 0.2), (0.105, -0.05, 0), rot=(0, 0, -0.3), bevel=0.01)
P = 'shoulder_hunter'
ell(P, 'p', (0.1, 0.085, 0.115), (0.02, 0.02, 0), rot=(0, 0, -0.35), keep=upper(0.0), solid=0.012)
box(P, 's', (0.06, 0.012, 0.09), (0.07, 0.07, 0), rot=(0, 0, -0.35), bevel=0.004)
P = 'shoulder_hunterR'
box(P, 'p', (0.09, 0.03, 0.13), (0.04, 0.01, 0), rot=(0, 0, -0.4), bevel=0.012, taper=(0.85, 0.9))
P = 'shoulder_bastion'
ell(P, 'p', (0.2, 0.175, 0.225), (0.07, 0.04, 0), rot=(0, 0, -0.2), keep=upper(-0.08), solid=0.02, u=40)
tor(P, 't', 0.205, 0.018, (0.07, 0.025, 0), rot=(0, 0, -0.2), scale=(1, 1, 1.1))
tor(P, 'p', 0.12, 0.012, (0.1, 0.17, 0), rot=(0, 0, -0.2))

# ------------------------------------------------------------------ arms (up = upper arm group, fo = forearm group)
for st, k in (('legion', 1.0), ('hunter', 0.85), ('bastion', 1.35)):
    A = 'arm_%s_up' % st
    cyl(A, 'u' if st != 'bastion' else 'p', 0.052 * k, 0.2, (0, -0.13, 0), taper=1.08, bevel=0.01, n=20)
    ell(A, 's', (0.056 * k, 0.056 * k, 0.056 * k), (0, -0.28, 0))
    A = 'arm_%s_fo' % st
    if st == 'hunter':
        cyl(A, 'p', 0.05, 0.2, (0, -0.12, 0), taper=1.2, bevel=0.008, n=24)
        box(A, 'gl', (0.03, 0.04, 0.012), (0, -0.1, 0.05), bevel=0.004)
        box(A, 's', (0.04, 0.09, 0.02), (0.035, -0.12, 0.035), rot=(0, 0.8, 0), bevel=0.006)
    else:
        box(A, 'p', (0.1 * k, 0.23, 0.105 * k), (0, -0.12, 0), bevel=0.028 * k, seg=4, taper=(1.15, 1.15))
        box(A, 's', (0.03 * k, 0.16, 0.03), (0, -0.12, 0.055 * k), bevel=0.01)
    box(A, 'u', (0.075 * k, 0.085, 0.09 * k), (0, -0.275, 0.01), bevel=0.025 * k, seg=3)
    box(A, 's' if st != 'hunter' else 'p', (0.08 * k, 0.03, 0.06 * k), (0, -0.25, 0.04 * k), rot=(0.3, 0, 0), bevel=0.01)

# ------------------------------------------------------------------ legs (th = thigh group, kn = knee group)
for st, k in (('legion', 1.0), ('hunter', 0.88), ('bastion', 1.25)):
    L = 'leg_%s_th' % st
    cyl(L, 'u' if st != 'bastion' else 'p', 0.075 * k, 0.32, (0, -0.2, 0), taper=1.15, bevel=0.012, n=24)
    box(L, 'p', (0.12 * k, 0.24, 0.05 * k), (0.01, -0.19, 0.065 * k), rot=(0.05, 0, 0), bevel=0.018, seg=3, taper=(1.15, 1))
    L = 'leg_%s_kn' % st
    ell(L, 's', (0.065 * k, 0.07 * k, 0.06 * k), (0, 0, 0.055 * k))
    box(L, 'p', (0.115 * k, 0.34, 0.12 * k), (0, -0.21, 0.01), bevel=0.035 * k, seg=4, taper=(1.15, 1.2))
    box(L, 's', (0.045 * k, 0.22, 0.03 * k), (0, -0.2, 0.072 * k), bevel=0.012)
    box(L, 'u', (0.12 * k, 0.085, 0.25 * k), (0, -0.425, 0.05), bevel=0.03 * k, seg=3, taper=(0.95, 0.9))
    box(L, 'p' if st != 'hunter' else 's', (0.11 * k, 0.04, 0.09 * k), (0, -0.4, 0.13 * k), rot=(0.25, 0, 0), bevel=0.012)

# ------------------------------------------------------------------ packs (torso group)
B = 'back_legion'
box(B, 's', (0.3, 0.32, 0.12), (0, 0.36, -0.16), bevel=0.03, seg=4, taper=(1.08, 1.0))
for s in (-1, 1):
    cyl(B, 'u', 0.035, 0.24, (s * 0.1, 0.34, -0.23), bevel=0.006)
    box(B, 'gl', (0.012, 0.18, 0.01), (s * 0.05, 0.38, -0.225), bevel=0.003)
B = 'back_hunter'
for s in (-1, 1):
    cyl(B, 'p', 0.055, 0.3, (s * 0.075, 0.36, -0.17), bevel=0.008, n=28)
    cyl(B, 's', 0.055, 0.09, (s * 0.075, 0.555, -0.17), taper=0.25, bevel=0.006, n=28)
    cyl(B, 'u', 0.045, 0.05, (s * 0.075, 0.19, -0.17), taper=1.25, bevel=0.004, n=28)
box(B, 's', (0.12, 0.2, 0.05), (0, 0.38, -0.15), bevel=0.012)
B = 'back_bastion'
box(B, 'p', (0.5, 0.42, 0.24), (0, 0.42, -0.25), bevel=0.06, seg=4)
for s in (-1, 1):
    cyl(B, 'u', 0.05, 0.26, (s * 0.15, 0.7, -0.31), bevel=0.006)
    cyl(B, 't', 0.058, 0.025, (s * 0.15, 0.835, -0.31), bevel=0.004)
    cyl(B, 'gl', 0.04, 0.01, (s * 0.15, 0.85, -0.31), bevel=0)
for k in range(4): box(B, 'u', (0.3, 0.02, 0.025), (0, 0.3 + k * 0.06, -0.375), bevel=0.006)

# ------------------------------------------------------------------ reference-driven sets (original designs inspired by
# the user's references: a grey veteran power-armour marine, a samurai-plated clan hunter, a ribbed crimson armour with
# energy veins, and a black-and-gold command armour with a gold "C" and a red cyber eye)
import random
rng = random.Random(7)


def tube(piece, slot, pts, r=0.006, n=6):
    """a thin tube along points (energy veins, chains of cable)."""
    for a, b in zip(pts, pts[1:]):
        A, B = Vector(a), Vector(b); d = B - A
        if d.length < 1e-5: continue
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r * 0.85, depth=d.length)
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        bmesh.ops.transform(bm, matrix=Matrix.Translation((A + B) / 2) @ q.to_matrix().to_4x4(), verts=bm.verts)
        _obj(piece, slot, bm)


def vein(piece, rx, rz, y0, y1, cy=(0, 0), a=0.0, k=7, slot='gl', r=0.005):
    """a jagged energy vein crawling down the surface of an elliptic cylinder."""
    pts = []
    for i in range(k + 1):
        y = y0 + (y1 - y0) * i / k; a += rng.uniform(-0.55, 0.55)
        pts.append((cy[0] + math.sin(a) * (rx + 0.006), y, cy[1] + math.cos(a) * (rz + 0.006)))
    tube(piece, slot, pts, r)


def arctor(piece, slot, R, r, a0, a1, loc, n=28, m=8, face_z=True):
    """part of a torus (the gold C): the arc from a0 to a1 in the x-y plane, facing +z."""
    bm = bmesh.new(); rings = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n; ring = []
        for j in range(m):
            b = 2 * math.pi * j / m
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b) * 0.6)))
        rings.append(ring)
    for i in range(n):
        A, B = rings[i], rings[i + 1]
        for j in range(m): bm.faces.new((A[j], B[j], B[(j + 1) % m], A[(j + 1) % m]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _xf(bm, (1, 1, 1), loc)
    return _obj(piece, slot, bm)


# Bastion veteran: belt with pouches and a gold raven buckle, leather tabard strips with gold tips, a gold knee guard,
# webbing pouches on the plastron and boxy layered pauldrons with a red seal
X = 'hips_bastion'
band(X, 'u', 0.2, 0.15, -0.06, 0.03, -math.pi, math.pi, thick=0.02, n=40)
box(X, 't', (0.09, 0.07, 0.03), (0, -0.015, 0.165), bevel=0.01)
ell(X, 't', (0.022, 0.026, 0.018), (0, -0.01, 0.185))
cyl(X, 't', 0.009, 0.03, (0, -0.03, 0.2), rot=(math.pi / 2 + 0.6, 0, 0), taper=0.1, bevel=0)
for s in (-1, 1):
    for k in range(2): box(X, 'u', (0.065, 0.075, 0.05), (s * (0.115 + k * 0.075), -0.02, 0.13 - k * 0.07), rot=(0, s * (0.35 + k * 0.5), 0), bevel=0.012)
for i, x in enumerate((-0.04, 0.0, 0.04)):
    L = 0.42 - abs(x) * 2
    box(X, 'cloth', (0.034, L, 0.008), (x, -0.06 - L / 2, 0.172 + 0.01 * (1 - abs(x) * 20)), rot=(-0.08, 0, x * 0.6), bevel=0.002)
    cyl(X, 't', 0.012, 0.035, (x - L * x * 0.3, -0.06 - L - 0.012, 0.178), rot=(math.pi, 0, 0), taper=0.15, bevel=0)
pts = [(0.17, -0.02, 0.05)] + [(0.19 + 0.01 * math.sin(i), -0.06 - i * 0.03, 0.04 - 0.012 * i) for i in range(1, 8)]
for a, b in zip(pts, pts[1:]): tor(X, 't', 0.011, 0.0035, tuple((Vector(a) + Vector(b)) / 2), rot=(0, 0, math.pi / 2 if pts.index(a) % 2 else 0), n=12, m=6)
C = 'chest_bastion'
for s in (-1, 0, 1): box(C, 'u', (0.085, 0.075, 0.05), (s * 0.095, 0.27, 0.2), bevel=0.012)
for s in (-1, 1): box(C, 'u', (0.045, 0.34, 0.02), (s * 0.12, 0.42, 0.2), rot=(0.08, 0, s * 0.12), bevel=0.006)
P = 'shoulder_bastion'
for ob in PARTS.pop((P, 'p')) + PARTS.pop((P, 't')): bpy.data.objects.remove(ob)
box(P, 'p', (0.26, 0.17, 0.3), (0.08, 0.05, 0), rot=(0, 0, -0.22), bevel=0.06, seg=4, taper=(0.82, 0.9))
for k in range(3): box(P, 'p' if k % 2 else 's', (0.24 - k * 0.012, 0.045, 0.29 - k * 0.01), (0.1 + k * 0.012, -0.05 - k * 0.042, 0), rot=(0, 0, -0.3 - k * 0.05), bevel=0.014)
box(P, 't', (0.25, 0.014, 0.012), (0.09, -0.02, 0.15), rot=(0, 0, -0.22), bevel=0.004)
box(P, 'gl', (0.035, 0.035, 0.012), (0.1, 0.06, 0.155), rot=(0, 0, -0.22), bevel=0.005)
box(P, 'cloth', (0.03, 0.12, 0.004), (0.12, -0.02, 0.165), rot=(0, 0, -0.1), bevel=0.001)
L = 'leg_bastion_kn'
arctor(L, 't', 0.06, 0.016, math.radians(200), math.radians(340), (0, 0.035, 0.125))
box(L, 't', (0.05, 0.03, 0.02), (0, -0.02, 0.135), bevel=0.006)

# Hunter samurai: layered kusazuri skirt, stacked sode shoulder lames, a caged chest, bandolier, gold knee bands, crest
X = 'hips_hunter'
band(X, 's', 0.19, 0.145, -0.04, 0.02, -math.pi, math.pi, thick=0.016, n=40)
for (a0, a1) in ((-0.62, 0.62), (0.72, 1.95), (-1.95, -0.72), (2.25, 4.03)):
    for k in range(4):
        band(X, 'p' if k % 2 == 0 else 's', 0.2 + 0.018 * k, 0.158 + 0.018 * k, -0.11 - 0.062 * k, -0.04 - 0.062 * k, a0, a1, thick=0.01, n=10, bevel=0.003)
box(X, 'cloth', (0.16, 0.38, 0.006), (0, -0.25, -0.2), rot=(0.12, 0, 0), bevel=0.001)
for side in ('shoulder_hunter', 'shoulder_hunterR'):
    for o_ in [o for k_, v in list(PARTS.items()) if k_[0] == side for o in v]: bpy.data.objects.remove(o_)
    for k_ in [k_ for k_ in list(PARTS) if k_[0] == side]: PARTS.pop(k_)
    ell(side, 's', (0.085, 0.07, 0.095), (0.02, 0.02, 0), rot=(0, 0, -0.35), keep=upper(0.0), solid=0.01)
    for k in range(4):
        box(side, 'p' if k % 2 == 0 else 's', (0.16 - k * 0.006, 0.02, 0.19 - k * 0.008), (0.08 + k * 0.022, 0.035 - k * 0.048, 0), rot=(0, 0, -0.62 - k * 0.06), bevel=0.006)
    box(side, 't', (0.15, 0.008, 0.01), (0.08, 0.05, 0.095), rot=(0, 0, -0.62), bevel=0.003)
C = 'chest_hunter'
for k in range(3): box(C, 's', (0.17 - k * 0.02, 0.012, 0.016), (0, 0.24 + k * 0.035, 0.14), bevel=0.004)
box(C, 's', (0.014, 0.12, 0.016), (0, 0.275, 0.142), bevel=0.004)
for z, sl in ((0.155, 'cloth'), (-0.15, 'cloth')): box(C, sl, (0.05, 0.62, 0.016), (0.0, 0.33, z), rot=(0, 0, 0.72), bevel=0.004)
for k in range(5): box(C, 'u', (0.022, 0.04, 0.02), (0.13 - k * 0.055, 0.46 - k * 0.06, 0.168), rot=(0, 0, 0.72), bevel=0.004)
for nm in ('leg_hunter_kn',): tor(nm, 't', 0.06, 0.008, (0, 0.03, 0.045), scale=(1, 1, 1.05))
for nm in ('leg_hunter_kn',): tor(nm, 't', 0.06, 0.008, (0, 0.005, 0.045), scale=(1, 1, 1.05))
box('helm_hunter', 't', (0.012, 0.03, 0.15), (0, 0.29, 0.01), bevel=0.005)

# Crimson Veinplate: ribbed red plate over a mesh undersuit, a white raven on the chest, finned gauntlets, red veins
S = 'crimson'
H = 'helm_' + S
ell(H, 'p', (0.13, 0.15, 0.15), (0, 0.125, -0.005))
ell(H, 's', (0.118, 0.07, 0.11), (0, 0.055, 0.04), keep=front(-0.1), solid=0.008)
for s in (-1, 1):
    box(H, 'gl', (0.06, 0.012, 0.01), (s * 0.045, 0.13, 0.142), rot=(0, s * 0.25, s * -0.25), bevel=0.003)
    box(H, 'p', (0.02, 0.05, 0.14), (s * 0.085, 0.23, -0.05), rot=(-0.5, 0, s * -0.35), bevel=0.008, taper=(0.3, 0.6))
box(H, 's', (0.2, 0.028, 0.06), (0, 0.165, 0.11), rot=(0.4, 0, 0), bevel=0.01)
C = 'chest_' + S
cyl(C, 'u', 0.15, 0.46, (0, 0.24, 0), taper=1.12, bevel=0.02, n=28, rz=0.12)
for k in range(7):
    y = 0.2 + k * 0.05; w = 0.75 + k * 0.05
    band(C, 'p', 0.16 + k * 0.008, 0.13 + k * 0.004, y, y + 0.038, -w, w, thick=0.016, n=16, bevel=0.005)
for s in (-1, 1):
    box(C, 't', (0.13, 0.026, 0.01), (s * 0.07, 0.5, 0.168), rot=(0, 0, s * 0.32), bevel=0.004, taper=(0.4, 1))
    box(C, 't', (0.09, 0.018, 0.01), (s * 0.085, 0.475, 0.166), rot=(0, 0, s * 0.18), bevel=0.003, taper=(0.4, 1))
box(C, 't', (0.03, 0.05, 0.012), (0, 0.49, 0.17), bevel=0.006, taper=(0.5, 1))
box(C, 'p', (0.34, 0.3, 0.06), (0, 0.4, -0.12), bevel=0.025)
tor(C, 's', 0.1, 0.022, (0, 0.58, 0), scale=(1, 1, 1.15))
for k in range(4): vein(C, 0.17, 0.14, 0.55, 0.15, a=rng.uniform(-2, 2), k=8)
P = 'shoulder_' + S
for k in range(3):
    ell(P, 'p' if k != 1 else 's', (0.12 - k * 0.006, 0.09, 0.13 - k * 0.004), (0.04 + k * 0.022, 0.03 - k * 0.04, 0), rot=(0, 0, -0.38 - k * 0.12), keep=upper(0.05), solid=0.012)
for X, base, k_ in (('arm_%s_up' % S, 'u', 1.0), ('arm_%s_fo' % S, 'p', 1.0)):
    pass
A = 'arm_%s_up' % S
cyl(A, 'u', 0.05, 0.2, (0, -0.13, 0), taper=1.08, bevel=0.01, n=20)
for k in range(3): tor(A, 'p', 0.052, 0.012, (0, -0.07 - k * 0.05, 0), n=20, m=6)
ell(A, 's', (0.056, 0.056, 0.056), (0, -0.28, 0))
vein(A, 0.05, 0.05, -0.02, -0.26, a=1.0, k=5)
A = 'arm_%s_fo' % S
box(A, 'p', (0.095, 0.23, 0.1), (0, -0.12, 0), bevel=0.028, seg=4, taper=(1.18, 1.18))
for k in range(4): box(A, 's', (0.105, 0.012, 0.105), (0, -0.04 - k * 0.045, 0), bevel=0.004)
for k in range(3): box(A, 'p', (0.012, 0.06, 0.03), (0.06, -0.06 - k * 0.05, -0.02), rot=(0, 0, -0.5), bevel=0.004, taper=(0.2, 1))
box(A, 'u', (0.075, 0.085, 0.09), (0, -0.275, 0.01), bevel=0.025, seg=3)
vein(A, 0.055, 0.055, 0.0, -0.3, a=-1.2, k=6)
L = 'leg_%s_th' % S
cyl(L, 'u', 0.075, 0.32, (0, -0.2, 0), taper=1.15, bevel=0.012, n=24)
for k in range(6): band(L, 'p', 0.079, 0.08, -0.06 - k * 0.048, -0.025 - k * 0.048, -1.1, 1.1, thick=0.014, n=12, bevel=0.004)
vein(L, 0.08, 0.08, -0.02, -0.36, a=2.0, k=7)
L = 'leg_%s_kn' % S
ell(L, 's', (0.065, 0.07, 0.06), (0, 0, 0.055))
box(L, 'p', (0.115, 0.34, 0.12), (0, -0.21, 0.01), bevel=0.035, seg=4, taper=(1.15, 1.2))
box(L, 's', (0.03, 0.26, 0.03), (0, -0.2, 0.075), bevel=0.01, taper=(0.6, 1))
box(L, 'p', (0.12, 0.085, 0.25), (0, -0.425, 0.05), bevel=0.03, seg=3, taper=(0.95, 0.9))
vein(L, 0.07, 0.07, -0.02, -0.38, a=-2.4, k=7)
B = 'back_' + S
box(B, 's', (0.26, 0.28, 0.08), (0, 0.38, -0.15), bevel=0.03, seg=3, taper=(1.15, 1))
X = 'hips_' + S
band(X, 's', 0.19, 0.145, -0.05, 0.02, -math.pi, math.pi, thick=0.016, n=40)
box(X, 'p', (0.12, 0.12, 0.03), (0, -0.09, 0.155), rot=(-0.1, 0, 0), bevel=0.012, taper=(1.4, 1))

# Aegis-C command plate: black plate with gold trim, a gold "C" on a hexagonal chest plate, a red cyber eye,
# massive layered pauldrons, belt with gold buckle and pouches, thigh canisters
S = 'aegis'
H = 'helm_' + S
ell(H, 'p', (0.138, 0.152, 0.158), (0, 0.124, -0.008), keep=lambda x, y, z: not (z > 0.3 and -0.5 < y < 0.3 and abs(x) < 0.8))
ell(H, 'v', (0.126, 0.08, 0.116), (0, 0.112, 0.05), keep=front(0.05), solid=0.006)
cyl(H, 't', 0.026, 0.018, (-0.05, 0.12, 0.158), rot=(math.pi / 2, 0, 0), bevel=0.004)
cyl(H, 'gl', 0.018, 0.01, (-0.05, 0.12, 0.167), rot=(math.pi / 2, 0, 0), bevel=0.002)
band(H, 't', 0.139, 0.159, 0.2, 0.212, -1.2, 1.2, thick=0.004, n=24, cy=(0, -0.008))
box(H, 's', (0.18, 0.07, 0.1), (0, 0.035, 0.078), rot=(-0.12, 0, 0), bevel=0.026, seg=4, taper=(1.1, 1))
for s in (-1, 1):
    box(H, 't', (0.008, 0.05, 0.06), (s * 0.09, 0.04, 0.105), rot=(0, s * 0.5, 0), bevel=0.002)
    cyl(H, 's', 0.045, 0.04, (s * 0.135, 0.1, -0.01), rot=(0, 0, math.pi / 2), taper=0.86, bevel=0.008)
    tor(H, 't', 0.032, 0.005, (s * 0.157, 0.1, -0.01), rot=(0, 0, math.pi / 2), n=20, m=6)
C = 'chest_' + S
cyl(C, 'u', 0.155, 0.46, (0, 0.24, 0), taper=1.14, bevel=0.02, n=28, rz=0.125)
box(C, 'p', (0.47, 0.3, 0.29), (0, 0.42, 0.0), bevel=0.09, seg=5, taper=(1.08, 0.95))
cyl(C, 's', 0.11, 0.03, (0, 0.43, 0.15), rot=(math.pi / 2, 0, 0), bevel=0.008, n=6)
cyl(C, 't', 0.118, 0.012, (0, 0.43, 0.138), rot=(math.pi / 2, 0, 0), bevel=0.003, n=6)
arctor(C, 't', 0.06, 0.016, math.radians(45), math.radians(315), (0, 0.43, 0.168))
for s in (-1, 1):
    box(C, 't', (0.12, 0.012, 0.012), (s * 0.15, 0.52, 0.13), rot=(0, s * 0.4, s * 0.3), bevel=0.003)
    box(C, 't', (0.01, 0.16, 0.012), (s * 0.19, 0.4, 0.12), rot=(0, s * 0.6, 0), bevel=0.003)
for k in range(3):
    for s in (-1, 1): cyl(C, 's', 0.045, 0.03, (s * 0.05, 0.27 - k * 0.06, 0.12 - k * 0.006), rot=(math.pi / 2, 0, 0), bevel=0.006, n=6)
box(C, 'p', (0.38, 0.32, 0.08), (0, 0.4, -0.13), bevel=0.03)
tor(C, 's', 0.105, 0.03, (0, 0.585, 0), scale=(1.05, 1, 1.15))
tor(C, 't', 0.13, 0.008, (0, 0.57, 0.0), scale=(1.05, 1, 1.15))
P = 'shoulder_' + S
box(P, 'p', (0.25, 0.17, 0.29), (0.07, 0.05, 0), rot=(0, 0, -0.25), bevel=0.07, seg=4, taper=(0.8, 0.9))
for k in range(2): box(P, 's', (0.23 - k * 0.01, 0.05, 0.28), (0.1 + k * 0.014, -0.05 - k * 0.045, 0), rot=(0, 0, -0.32 - k * 0.06), bevel=0.016)
box(P, 't', (0.23, 0.012, 0.012), (0.08, 0.0, 0.145), rot=(0, 0, -0.25), bevel=0.003)
box(P, 't', (0.21, 0.012, 0.012), (0.11, -0.1, 0.14), rot=(0, 0, -0.35), bevel=0.003)
tor(P, 't', 0.035, 0.007, (0.1, 0.08, 0.15), rot=(math.pi / 2, 0, 0), n=20, m=6)
A = 'arm_%s_up' % S
cyl(A, 'p', 0.058, 0.2, (0, -0.13, 0), taper=1.1, bevel=0.01, n=20)
for k in range(2): tor(A, 't', 0.06, 0.005, (0, -0.08 - k * 0.08, 0), n=20, m=6)
ell(A, 's', (0.062, 0.062, 0.062), (0, -0.28, 0))
A = 'arm_%s_fo' % S
box(A, 'p', (0.11, 0.23, 0.115), (0, -0.12, 0), bevel=0.03, seg=4, taper=(1.15, 1.15))
box(A, 't', (0.02, 0.18, 0.012), (0, -0.12, 0.062), bevel=0.004)
cyl(A, 't', 0.02, 0.012, (0.062, -0.1, 0), rot=(0, 0, math.pi / 2), n=6, bevel=0.002)
box(A, 'u', (0.08, 0.09, 0.095), (0, -0.275, 0.01), bevel=0.026, seg=3)
box(A, 't', (0.075, 0.012, 0.05), (0, -0.25, 0.05), rot=(0.3, 0, 0), bevel=0.003)
L = 'leg_%s_th' % S
cyl(L, 'p', 0.08, 0.32, (0, -0.2, 0), taper=1.15, bevel=0.012, n=24)
box(L, 's', (0.12, 0.24, 0.05), (0.01, -0.19, 0.07), rot=(0.05, 0, 0), bevel=0.018, seg=3, taper=(1.15, 1))
cyl(L, 'u', 0.03, 0.16, (0.1, -0.2, 0.0), bevel=0.006)
for k in range(2): cyl(L, 't', 0.032, 0.012, (0.1, -0.15 - k * 0.1, 0.0), bevel=0.002)
L = 'leg_%s_kn' % S
ell(L, 's', (0.07, 0.07, 0.065), (0, 0, 0.06))
tor(L, 't', 0.045, 0.007, (0, 0.0, 0.11), rot=(math.pi / 2, 0, 0), n=20, m=6)
box(L, 'p', (0.12, 0.34, 0.125), (0, -0.21, 0.01), bevel=0.036, seg=4, taper=(1.15, 1.2))
for s in (-1, 1): box(L, 't', (0.01, 0.24, 0.012), (s * 0.035, -0.2, 0.075), bevel=0.003)
box(L, 'u', (0.125, 0.085, 0.26), (0, -0.425, 0.05), bevel=0.03, seg=3, taper=(0.95, 0.9))
box(L, 't', (0.12, 0.014, 0.03), (0, -0.39, 0.17), bevel=0.004)
B = 'back_' + S
box(B, 's', (0.32, 0.34, 0.13), (0, 0.37, -0.17), bevel=0.035, seg=4, taper=(1.08, 1))
for s in (-1, 1):
    cyl(B, 'p', 0.04, 0.26, (s * 0.11, 0.35, -0.24), bevel=0.006)
    for k in range(2): cyl(B, 't', 0.042, 0.012, (s * 0.11, 0.3 + k * 0.1, -0.24), bevel=0.002)
X = 'hips_' + S
band(X, 'u', 0.2, 0.15, -0.06, 0.03, -math.pi, math.pi, thick=0.02, n=40)
box(X, 't', (0.1, 0.06, 0.025), (0, -0.015, 0.165), bevel=0.008)
box(X, 'p', (0.06, 0.03, 0.03), (0, -0.015, 0.18), bevel=0.006)
for s in (-1, 1):
    for k in range(2):
        box(X, 'u', (0.06, 0.08, 0.05), (s * (0.12 + k * 0.07), -0.02, 0.13 - k * 0.075), rot=(0, s * (0.35 + k * 0.5), 0), bevel=0.012)
        box(X, 't', (0.062, 0.012, 0.052), (s * (0.12 + k * 0.07), 0.02, 0.13 - k * 0.075), rot=(0, s * (0.35 + k * 0.5), 0), bevel=0.003)

# The Pale Sovereign (original design inspired by the user's reference of a hooded, masked ruler in white): a deep white
# hood over a pewter mask with eye slits and a grille, white plate with gold collar, straps and belt, a long white robe
# and cape, gold-ringed greaves. Slots: p white plate, s pewter mask, t gold, cloth white cloth, u dark recesses.
S = 'sovereign'
H = 'helm_' + S
ell(H, 'cloth', (0.172, 0.2, 0.19), (0, 0.15, -0.025), keep=lambda x, y, z: z < 0.5 or y > 0.75, solid=0.016, u=40)
ell(H, 'cloth', (0.21, 0.2, 0.2), (0, -0.02, -0.05), keep=lambda x, y, z: y < 0.35 and z < 0.35, solid=0.014, u=40)
ell(H, 's', (0.112, 0.138, 0.11), (0, 0.11, 0.03), keep=front(-0.05), solid=0.01)
box(H, 's', (0.2, 0.03, 0.06), (0, 0.17, 0.1), rot=(0.3, 0, 0), bevel=0.01)
for sd in (-1, 1): box(H, 'gl', (0.045, 0.011, 0.012), (sd * 0.042, 0.138, 0.135), rot=(0, sd * 0.25, sd * -0.12), bevel=0.003)
for k in (-1, 0, 1): box(H, 'u', (0.008, 0.045, 0.01), (k * 0.022, 0.05, 0.134), bevel=0.002)
box(H, 's', (0.012, 0.07, 0.012), (0, 0.1, 0.14), bevel=0.003)
C = 'chest_' + S
cyl(C, 'cloth', 0.16, 0.48, (0, 0.25, 0), taper=1.15, bevel=0.02, n=28, rz=0.13)
box(C, 'p', (0.4, 0.24, 0.25), (0, 0.42, 0.01), bevel=0.07, seg=5, taper=(1.05, 0.95))
tor(C, 't', 0.12, 0.028, (0, 0.575, 0.01), scale=(1.1, 1, 1.15))
for sd in (-1, 1): box(C, 't', (0.035, 0.26, 0.014), (sd * 0.08, 0.42, 0.14), rot=(0, 0, sd * 0.35), bevel=0.005)
box(C, 't', (0.09, 0.06, 0.018), (0, 0.5, 0.145), bevel=0.008)
band(C, 't', 0.175, 0.14, 0.1, 0.15, -math.pi, math.pi, thick=0.014, n=40)
box(C, 't', (0.11, 0.07, 0.025), (0, 0.125, 0.155), bevel=0.01)
X = 'hips_' + S
cyl(X, 'cloth', 0.3, 0.82, (0, -0.42, 0), taper=0.58, bevel=0.01, n=40, rz=0.26)
box(X, 'cloth', (0.2, 0.8, 0.02), (0, -0.42, 0.2), rot=(-0.1, 0, 0), bevel=0.004, taper=(0.8, 1))
box(X, 't', (0.2, 0.025, 0.022), (0, -0.82, 0.24), rot=(-0.1, 0, 0), bevel=0.005)
B = 'back_' + S
box(B, 'cloth', (0.56, 1.45, 0.022), (0, -0.1, -0.2), rot=(0.08, 0, 0), bevel=0.004, taper=(0.75, 1))
for sd in (-1, 1): ell(B, 't', (0.035, 0.035, 0.02), (sd * 0.2, 0.56, 0.06))
P = 'shoulder_' + S
ell(P, 'p', (0.13, 0.1, 0.14), (0.03, 0.03, 0), rot=(0, 0, -0.3), keep=upper(-0.05), solid=0.014)
band(P, 't', 0.131, 0.141, -0.025, -0.005, -math.pi, math.pi, thick=0.008, n=40).location = (0.03, 0.03, 0)
box(P, 'cloth', (0.16, 0.22, 0.012), (0.1, -0.1, 0.0), rot=(0, 0, -0.25), bevel=0.003, taper=(0.8, 1))
A = 'arm_%s_up' % S
cyl(A, 'cloth', 0.06, 0.24, (0, -0.13, 0), taper=0.8, bevel=0.01, n=20)
ell(A, 's', (0.055, 0.055, 0.055), (0, -0.28, 0))
A = 'arm_%s_fo' % S
box(A, 'p', (0.1, 0.23, 0.105), (0, -0.12, 0), bevel=0.03, seg=4, taper=(1.18, 1.18))
tor(A, 't', 0.065, 0.008, (0, -0.03, 0), n=20, m=6)
box(A, 'p', (0.075, 0.085, 0.09), (0, -0.275, 0.01), bevel=0.026, seg=3)
L = 'leg_%s_th' % S
cyl(L, 'cloth', 0.08, 0.32, (0, -0.2, 0), taper=1.1, bevel=0.012, n=24)
L = 'leg_%s_kn' % S
arctor(L, 't', 0.055, 0.014, math.radians(0), math.radians(360), (0, 0.0, 0.07))
ell(L, 'p', (0.065, 0.07, 0.06), (0, 0, 0.055))
box(L, 'p', (0.115, 0.34, 0.12), (0, -0.21, 0.01), bevel=0.035, seg=4, taper=(1.15, 1.2))
box(L, 'p', (0.12, 0.085, 0.26), (0, -0.425, 0.05), bevel=0.03, seg=3, taper=(0.95, 0.9))
box(L, 't', (0.115, 0.012, 0.03), (0, -0.39, 0.17), bevel=0.004)

# The Ivory Throne (scene piece, metres, facing +z): marble dais and throne, a gold ring halo with a dark disc behind it.
# Slots: m marble, g gold, c cloth cushion, d dark stone
T = 'ivory_throne'
for k, (w, d) in enumerate(((7.0, 6.0), (5.6, 4.8), (4.2, 3.6))):
    box(T, 'm', (w, 0.3, d), (0, 0.15 + k * 0.3, -0.4 - k * 0.3), bevel=0.04)
    box(T, 'g', (w + 0.02, 0.04, 0.04), (0, 0.29 + k * 0.3, -0.4 - k * 0.3 + d / 2), bevel=0.01)
box(T, 'm', (1.9, 0.62, 1.35), (0, 1.21, -1.25), bevel=0.06)
box(T, 'c', (1.6, 0.14, 1.2), (0, 1.58, -1.2), bevel=0.05, seg=4)
box(T, 'm', (1.85, 2.9, 0.4), (0, 2.9, -1.95), bevel=0.08, taper=(0.82, 1))
box(T, 'g', (1.5, 0.1, 0.06), (0, 2.0, -1.73), bevel=0.02)
for sd in (-1, 1):
    box(T, 'm', (0.32, 0.26, 1.35), (sd * 1.05, 1.95, -1.2), bevel=0.06)
    ell(T, 'g', (0.17, 0.17, 0.17), (sd * 1.05, 2.1, -0.5))
    cyl(T, 'm', 0.2, 2.9, (sd * 1.15, 2.35, -1.95), bevel=0.02, n=20)
    cyl(T, 'g', 0.24, 0.12, (sd * 1.15, 3.85, -1.95), bevel=0.02, n=20)
tor(T, 'g', 2.05, 0.16, (0, 3.9, -2.25), rot=(math.pi / 2, 0, 0), n=64, m=12)
tor(T, 'g', 1.75, 0.05, (0, 3.9, -2.24), rot=(math.pi / 2, 0, 0), n=64, m=8)
cyl(T, 'd', 2.0, 0.1, (0, 3.9, -2.32), rot=(math.pi / 2, 0, 0), bevel=0.01, n=64)
for k in range(16):
    a = k / 16 * 2 * math.pi
    ell(T, 'g', (0.1, 0.1, 0.07), (math.cos(a) * 2.05, 3.9 + math.sin(a) * 2.05, -2.08))

# ------------------------------------------------------------------ merge, UV, rotate into Blender's frame, export
toY = Matrix.Rotation(math.pi / 2, 4, 'X')  # game (x, y, z) -> Blender (x, -z, y), which the glTF exporter turns back
for (piece, slot), obs in PARTS.items():
    bpy.ops.object.select_all(action='DESELECT')
    for ob in obs:
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.convert(target='MESH')
    if len(obs) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = ob.data.name = piece + '-' + slot
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.data.transform(toY)
    me = ob.data
    for p in me.polygons: p.use_smooth = True
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(40)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.cube_project(cube_size=0.3); bpy.ops.object.mode_set(mode='OBJECT')
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH')
print('WZKIT pieces', len({k[0] for k in PARTS}), 'objects', len(bpy.context.scene.objects), 'tris', tris)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_materials='NONE', export_normals=True, export_texcoords=True, export_apply=True)
print('WZKIT wrote', OUT)
