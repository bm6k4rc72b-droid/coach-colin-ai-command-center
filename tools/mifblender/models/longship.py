# Raven's Creed longship, built inside Blender (run through MifBlender's run_python, or blender --python).
# A 22 m clinker-built Viking warship: lofted hull with nine overlapping strakes a side, plank deck, dragon-head prow,
# curled stern post, mast, yard and striped square sail, 30 painted shields along the gunwale, 24 oars and rigging.
# Metres, Z up, bow towards +X, waterline at z = 0. Every part is a named object with flat-colour materials so the
# glTF export reads cleanly in three.js.
import math
import bmesh
import bpy
from mathutils import Vector

L, B = 22.0, 5.2          # length, beam
STRAKES = 9
STATIONS = 56

# ---------- materials ----------
def mat(name, rgb, rough=0.8, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1.0)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    m.use_backface_culling = False
    return m

M = {
    'hull': mat('LS_HullWood', (0.23, 0.13, 0.065), 0.75),
    'tar': mat('LS_Tar', (0.045, 0.035, 0.03), 0.6),
    'deck': mat('LS_DeckWood', (0.42, 0.29, 0.16), 0.85),
    'post': mat('LS_PostWood', (0.16, 0.085, 0.04), 0.7),
    'red': mat('LS_SailRed', (0.50, 0.05, 0.04), 0.9),
    'cream': mat('LS_SailCream', (0.80, 0.72, 0.55), 0.9),
    'sh_red': mat('LS_ShieldRed', (0.55, 0.06, 0.04), 0.65),
    'sh_yel': mat('LS_ShieldYellow', (0.78, 0.55, 0.12), 0.65),
    'sh_blk': mat('LS_ShieldBlack', (0.05, 0.05, 0.055), 0.6),
    'iron': mat('LS_Iron', (0.42, 0.42, 0.44), 0.35, 0.9),
    'rope': mat('LS_Rope', (0.52, 0.43, 0.29), 0.95),
    'eye': mat('LS_Eye', (0.95, 0.62, 0.08), 0.3),
}

# ---------- helpers ----------
for ob in [o for o in bpy.data.objects if o.name.startswith('Longship')]:
    bpy.data.objects.remove(ob, do_unlink=True)
coll = bpy.data.collections.get('Longship') or bpy.data.collections.new('Longship')
if coll.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(coll)


def new_obj(name, bm, mats):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def tube(bm, pts, ra, rb, sides=8, mi=0, caps=True):
    """Sweep an ellipse (ra across the side vector N, rb across B) along pts; ra/rb may be callables of t in 0..1."""
    rings = []
    n = len(pts)
    for i, p in enumerate(pts):
        T = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        ref = Vector((0, 1, 0)) if abs(T.y) < 0.9 else Vector((1, 0, 0))
        Bv = T.cross(ref).normalized()
        N = Bv.cross(T).normalized()
        t = i / (n - 1)
        a = ra(t) if callable(ra) else ra
        b = rb(t) if callable(rb) else rb
        rings.append([bm.verts.new(p + N * math.cos(2 * math.pi * k / sides) * a + Bv * math.sin(2 * math.pi * k / sides) * b) for k in range(sides)])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(sides):
            f = bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))
            f.material_index = mi
    if caps:
        bm.faces.new(list(reversed(rings[0]))).material_index = mi
        bm.faces.new(rings[-1]).material_index = mi
    return rings


def bezier(ctrl, n):
    """Catmull-Rom through control points, n samples."""
    P = [ctrl[0]] + ctrl + [ctrl[-1]]
    out = []
    segs = len(ctrl) - 1
    for i in range(n):
        u = i / (n - 1) * segs
        s = min(int(u), segs - 1)
        t = u - s
        p0, p1, p2, p3 = P[s], P[s + 1], P[s + 2], P[s + 3]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    return out

# ---------- hull ----------
def half_beam(t):
    e = abs(2 * t - 1)
    return max(0.03, B / 2 * (1 - e ** 2.0) ** 1.0)

def keel_z(t):
    e = abs(2 * t - 1)
    return -0.95 + 2.3 * e ** 7      # the keel sweeps up into a crescent at both ends

def sheer_z(t):
    e = abs(2 * t - 1)
    return 0.85 + 1.75 * e ** 3.2

def section(t):
    """Port-to-starboard points of one frame: keel, then 9 clinker strakes a side (each plank laps over the one below)."""
    x = (t - 0.5) * L
    w, zb, zs = half_beam(t), keel_z(t), sheer_z(t)
    side = []
    for i in range(STRAKES):
        for j, u in enumerate((i / STRAKES + 0.004, (i + 1) / STRAKES)):
            a = u
            y = w * (1 - (1 - a) ** 2.3)
            z = zb + (zs - zb) * a ** 1.45
            lap = 0.045 * j * min(1.0, w / 0.6)          # outer edge of each plank stands proud of the next
            side.append((y + lap, z - 0.012 * j))
    pts = [Vector((x, -y, z)) for (y, z) in reversed(side)] + [Vector((x, 0, zb - 0.06))] + [Vector((x, y, z)) for (y, z) in side]
    return pts

bm = bmesh.new()
rows = []
for s in range(STATIONS + 1):
    # cosine spacing: more frames where the hull narrows into the stem and stern
    rows.append([bm.verts.new(p) for p in section(0.5 - 0.5 * math.cos(math.pi * s / STATIONS))])
W = len(rows[0])
for r0, r1 in zip(rows, rows[1:]):
    for k in range(W - 1):
        f = bm.faces.new((r0[k], r1[k], r1[k + 1], r0[k + 1]))
        # tarred lower strakes, oiled wood above
        zc = (r0[k].co.z + r0[k + 1].co.z) / 2
        f.material_index = 1 if zc < 0.05 else 0
for r in (rows[0], rows[-1]):
    bm.faces.new(r if r is rows[0] else list(reversed(r))).material_index = 1
hull = new_obj('Longship_Hull', bm, [M['hull'], M['tar']])

# ---------- deck ----------
DECK_Z = 0.42
bm = bmesh.new()
prev = None
for s in range(4, STATIONS - 3):
    t = s / STATIONS
    w, zb, zs = half_beam(t), keel_z(t), sheer_z(t)
    a = max(0.0, min(1.0, ((DECK_Z - zb) / (zs - zb)))) ** (1 / 1.45)
    y = w * (1 - (1 - a) ** 2.3) - 0.03
    x = (t - 0.5) * L
    row = [bm.verts.new((x, -y + 2 * y * k / 8, DECK_Z)) for k in range(9)]
    if prev:
        for k in range(8):
            bm.faces.new((prev[k], prev[k + 1], row[k + 1], row[k]))
    prev = row
deck = new_obj('Longship_Deck', bm, [M['deck']])

# ---------- prow (dragon) and stern (curl) ----------
bm = bmesh.new()
xe, ze = L / 2 - 0.05, sheer_z(1.0)
keel_pt = lambda t: Vector(((t - 0.5) * L, 0, keel_z(t) - 0.05))
neck = bezier([keel_pt(0.80), keel_pt(0.9), keel_pt(0.97), Vector((xe + 0.1, 0, ze - 0.1)), Vector((xe + 0.6, 0, ze + 1.0)),
               Vector((xe + 1.0, 0, ze + 2.3)), Vector((xe + 1.45, 0, ze + 3.0))], 34)
tube(bm, neck, lambda t: 0.12 - 0.02 * t, lambda t: 0.22 + 0.06 * math.sin(math.pi * t) - 0.08 * t, 10, 0)
# head: snout pointing forward, lower jaw open, horns, eyes
h0 = neck[-1]
head = [h0 + Vector((d, 0, 0.05 * math.sin(d * 2.4))) for d in (0.0, 0.35, 0.7, 1.0, 1.25)]
tube(bm, head, lambda t: 0.22 - 0.12 * t, lambda t: 0.26 - 0.13 * t ** 1.3, 10, 0)
jaw = [h0 + Vector((d, 0, -0.18 - 0.28 * d)) for d in (0.05, 0.4, 0.75, 0.95)]
tube(bm, jaw, lambda t: 0.16 - 0.09 * t, lambda t: 0.1 - 0.05 * t, 8, 0)
for sy in (-1, 1):
    horn = bezier([h0 + Vector((0.1, sy * 0.12, 0.15)), h0 + Vector((-0.3, sy * 0.22, 0.55)), h0 + Vector((-0.75, sy * 0.25, 0.75))], 8)
    tube(bm, horn, lambda t: 0.07 * (1 - t) + 0.008, lambda t: 0.07 * (1 - t) + 0.008, 6, 0)
    eye = [h0 + Vector((0.45, sy * 0.2, 0.12)), h0 + Vector((0.52, sy * 0.24, 0.12))]
    tube(bm, eye, 0.06, 0.06, 6, 1)
    # teeth along the jaw
    for d in (0.35, 0.6, 0.85):
        base = h0 + Vector((d, sy * 0.09, -0.12 - 0.05 * d))
        tube(bm, [base, base + Vector((0.02, 0, -0.13))], lambda t: 0.035 * (1 - t) + 0.004, lambda t: 0.035 * (1 - t) + 0.004, 4, 2)
# stern: rising post that curls back over the deck
xs = -L / 2 + 0.05
curl = []
for i in range(40):
    p = i / 39
    th = p * 1.75 * math.pi
    r = 1.25 * (1 - 0.6 * p)
    c = Vector((xs - 0.9, 0, ze + 1.25))
    curl.append(c + Vector((-math.sin(th) * r * 0.85 + 0.9 * (1 - p) ** 6, 0, -math.cos(th) * r)))
curl = bezier([keel_pt(0.2), keel_pt(0.1), keel_pt(0.03), Vector((xs - 0.1, 0, ze - 0.1))], 12) + curl[1:]
tube(bm, curl, lambda t: 0.13 - 0.05 * t, lambda t: 0.3 - 0.17 * t, 10, 0)
posts = new_obj('Longship_Posts', bm, [M['post'], M['eye'], M['cream']])

# ---------- mast, yard, sail, rigging ----------
bm = bmesh.new()
MAST_TOP = 12.0
tube(bm, [Vector((0.6, 0, DECK_Z - 0.2)), Vector((0.6, 0, MAST_TOP))], lambda t: 0.17 - 0.06 * t, lambda t: 0.17 - 0.06 * t, 10, 0)
YARD_Z, SPAN = 10.9, 10.6
tube(bm, [Vector((0.9, -SPAN / 2, YARD_Z - 0.25)), Vector((0.9, 0, YARD_Z)), Vector((0.9, SPAN / 2, YARD_Z - 0.25))], 0.1, 0.1, 8, 0)
mast = new_obj('Longship_Mast', bm, [M['post']])

bm = bmesh.new()
COLS, ROWS, BOTTOM = 12, 8, 3.4
grid = []
for r in range(ROWS + 1):
    v = r / ROWS
    row = []
    for c in range(COLS + 1):
        u = c / COLS
        y = (u - 0.5) * (SPAN - 0.5) * (1 - 0.06 * v)
        z = YARD_Z - 0.3 - 0.25 * (1 - (2 * u - 1) ** 2) * 0 - v * (YARD_Z - 0.3 - BOTTOM) - 0.25 * (2 * u - 1) ** 2 * (1 - v)
        x = 1.05 + 1.35 * math.sin(math.pi * u) * math.sin(math.pi * min(1, v * 0.85 + 0.12))   # wind fills it forward
        row.append(bm.verts.new((x, y, z)))
    grid.append(row)
for r in range(ROWS):
    for c in range(COLS):
        f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
        f.material_index = 0 if (c // 2) % 2 == 0 else 1
sail = new_obj('Longship_Sail', bm, [M['red'], M['cream']])

bm = bmesh.new()
top = Vector((0.6, 0, MAST_TOP - 0.2))
ends = [Vector((L / 2 - 0.9, 0, sheer_z(0.96))), Vector((-L / 2 + 0.9, 0, sheer_z(0.04)))]
for sy in (-1, 1):
    for xx in (-1.2, 1.6):
        t = 0.5 + xx / L
        ends.append(Vector((xx, sy * (half_beam(t) - 0.05), sheer_z(t))))
for e in ends:
    tube(bm, [top, e], 0.028, 0.028, 5, 0, caps=False)
# sheets from the sail's lower corners down to the gunwale
for sy in (-1, 1):
    corner = Vector((1.05, sy * (SPAN - 0.5) / 2 * 0.94, BOTTOM))
    tube(bm, [corner, Vector((-3.5, sy * (half_beam(0.34) - 0.05), sheer_z(0.34)))], 0.022, 0.022, 5, 0, caps=False)
rig = new_obj('Longship_Rigging', bm, [M['rope']])

# ---------- shields ----------
bm = bmesh.new()
SH = 15
cols = [2, 0, 1]   # black, red, yellow repeating
for sy in (-1, 1):
    for i in range(SH):
        t = 0.2 + 0.6 * i / (SH - 1)
        x = (t - 0.5) * L
        y = sy * (half_beam(t) + 0.13)
        z = sheer_z(t) - 0.12
        c = Vector((x, y, z))
        out = Vector((0, sy, 0))
        # shallow dome: rim ring + face + boss
        ring = lambda r, h: [bm.verts.new(c + out * h + Vector((math.cos(a) * r, 0, math.sin(a) * r))) for a in (2 * math.pi * k / 16 for k in range(16))]
        rim, mid, boss = ring(0.46, 0.0), ring(0.13, 0.06), ring(0.11, 0.08)
        tip = bm.verts.new(c + out * 0.15)
        ci = [0, 1, 2][cols[(i + (0 if sy > 0 else 1)) % 3]]
        def quad(a, b, mi):
            for k in range(16):
                q = (a[k], a[(k + 1) % 16], b[(k + 1) % 16], b[k])
                bm.faces.new(q if sy > 0 else tuple(reversed(q))).material_index = mi
        quad(rim, mid, ci)        # painted face
        quad(mid, boss, 3)        # iron boss rim
        for k in range(16):
            tri = (boss[k], boss[(k + 1) % 16], tip)
            bm.faces.new(tri if sy > 0 else tuple(reversed(tri))).material_index = 3
        back = bm.faces.new(list(reversed(rim)) if sy > 0 else rim)
        back.material_index = 0
shields = new_obj('Longship_Shields', bm, [M['sh_blk'], M['sh_red'], M['sh_yel'], M['iron']])

# ---------- oars ----------
bm = bmesh.new()
OARS = 12
for sy in (-1, 1):
    for i in range(OARS):
        t = 0.24 + 0.52 * i / (OARS - 1)
        x = (t - 0.5) * L
        port = Vector((x + 0.25, sy * (half_beam(t) - 0.15), sheer_z(t) - 0.35))
        blade_end = Vector((x - 0.6, sy * (half_beam(t) + 4.6), -0.25))
        loom = [port + Vector((0.5, -sy * 1.3, 0.25)), port, port + (blade_end - port) * 0.72]
        tube(bm, loom, 0.045, 0.045, 6, 0)
        # flat blade
        a = loom[-1]
        d = (blade_end - a)
        tube(bm, [a, blade_end], lambda t: 0.05 + 0.1 * math.sin(math.pi * min(1, t * 1.3)), 0.025, 6, 0)
oars = new_obj('Longship_Oars', bm, [M['deck']])

for ob in (hull, deck, posts, sail, shields):
    for p in ob.data.polygons:
        p.use_smooth = ob in (posts,)

result = {o.name: len(o.data.polygons) for o in coll.objects}
