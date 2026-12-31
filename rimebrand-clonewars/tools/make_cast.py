# Build skinned Clone Wars bodies on the Rimebrand hero rig and pack them for the game.
# Run: blender --background --python rimebrand-clonewars/tools/make_cast.py
import json, math, os, struct
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RIG = json.load(open('/tmp/cw-preview/rig.json'))
BONES = list(RIG)
OUT = os.path.join(ROOT, 'assets', 'cast.bin')
PREVIEW = '/tmp/cw-preview'

def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials):
        for item in list(block):
            block.remove(item)

def bone_seg(name):
    x, y, z, p = RIG[name]
    if not p:
        return Vector((x, y, z)), Vector((x, y + .04, z))
    px, py, pz, _ = RIG[p]
    return Vector((px, py, pz)), Vector((x, y, z))

SEGS = {n: bone_seg(n) for n in BONES}

def weights(p, prefer=None):
    scored = []
    for i, n in enumerate(BONES):
        a, b = SEGS[n]
        ab = b - a
        L2 = ab.length_squared or 1e-6
        t = max(0.0, min(1.0, (p - a).dot(ab) / L2))
        d = (p - (a + ab * t)).length
        bias = 0.55 if prefer and n in prefer else 1.0
        scored.append((d * bias, i))
    scored.sort()
    pick = scored[:4]
    raw = [1.0 / (d * d + 0.012) for d, _ in pick]
    s = sum(raw)
    idx = [i for _, i in pick]
    w = [r / s for r in raw]
    while len(idx) < 4:
        idx.append(0); w.append(0.0)
    return idx, w

class Mesh:
    def __init__(self):
        self.p, self.n, self.i, self.si, self.sw, self.mat = [], [], [], [], [], []
    def add(self, pos, nrm, idx, mat, prefer=None):
        base = len(self.p)
        for q, nn in zip(pos, nrm):
            self.p.append(q); self.n.append(nn)
            ii, ww = weights(q, prefer)
            self.si.append(ii); self.sw.append(ww)
        self.i.extend(base + k for k in idx)
        self.mat.append((mat, len(idx)))

def sphere(c, r, seg=14, rings=10, scale=(1, 1, 1)):
    pos, nrm, idx = [], [], []
    for y in range(rings + 1):
        v = y / rings
        phi = v * math.pi
        for x in range(seg):
            u = x / seg
            th = u * math.tau
            nx, ny, nz = math.sin(phi) * math.cos(th), math.cos(phi), math.sin(phi) * math.sin(th)
            pos.append(Vector((c[0] + nx * r * scale[0], c[1] + ny * r * scale[1], c[2] + nz * r * scale[2])))
            nrm.append(Vector((nx, ny, nz)).normalized())
    for y in range(rings):
        for x in range(seg):
            a = y * seg + x
            b = y * seg + (x + 1) % seg
            c0 = (y + 1) * seg + x
            d = (y + 1) * seg + (x + 1) % seg
            idx += [a, c0, b, b, c0, d]
    return pos, nrm, idx

def tube(a, b, r0, r1, seg=12, rings=6):
    a, b = Vector(a), Vector(b)
    d = b - a
    L = d.length or 1e-4
    z = d / L
    up = Vector((0, 1, 0)) if abs(z.y) < .9 else Vector((1, 0, 0))
    x = z.cross(up).normalized()
    y = z.cross(x).normalized()
    pos, nrm, idx = [], [], []
    for i in range(rings + 1):
        t = i / rings
        c = a.lerp(b, t)
        r = r0 + (r1 - r0) * t
        for k in range(seg):
            ang = k / seg * math.tau
            n = (x * math.cos(ang) + y * math.sin(ang)).normalized()
            pos.append(c + n * r)
            nrm.append(n)
    for i in range(rings):
        for k in range(seg):
            a0 = i * seg + k
            b0 = i * seg + (k + 1) % seg
            c0 = (i + 1) * seg + k
            d0 = (i + 1) * seg + (k + 1) % seg
            idx += [a0, c0, b0, b0, c0, d0]
    return pos, nrm, idx

def box(c, s, rot=0):
    cx, cy, cz = c
    sx, sy, sz = s[0] / 2, s[1] / 2, s[2] / 2
    corners = []
    for ix in (-1, 1):
        for iy in (-1, 1):
            for iz in (-1, 1):
                x, z = ix * sx, iz * sz
                if rot:
                    x, z = x * math.cos(rot) - z * math.sin(rot), x * math.sin(rot) + z * math.cos(rot)
                corners.append(Vector((cx + x, cy + iy * sy, cz + z)))
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    pos, nrm, idx = [], [], []
    for f in faces:
        pts = [corners[i] for i in f]
        n = (pts[1] - pts[0]).cross(pts[2] - pts[0]).normalized()
        b = len(pos)
        pos += pts
        nrm += [n] * 4
        idx += [b, b + 1, b + 2, b, b + 2, b + 3]
    return pos, nrm, idx

def joint(name):
    return Vector(RIG[name][:3])

def cape(m, mat, torn=True):
    cols, rows = 10, 16
    pos, nrm, idx = [], [], []
    for r in range(rows + 1):
        v = r / rows
        y = 1.38 - v * 1.28
        z = -0.15 - v * 0.22
        w = 0.22 + v * 0.20
        for c in range(cols + 1):
            u = c / cols
            x = (u - .5) * 2 * w
            yy = y - (0.07 * abs(math.sin(u * 11 + v * 5)) if torn and r > rows - 4 else 0)
            pos.append(Vector((x, yy, z - 0.03 * math.sin(u * math.pi) - 0.02 * math.sin(v * 8))))
            nrm.append(Vector((0, 0.12, -1)).normalized())
    for r in range(rows):
        for c in range(cols):
            a = r * (cols + 1) + c
            b = a + 1
            d = a + cols + 1
            e = d + 1
            idx += [a, d, b, b, d, e]
    # Split the cape so the spring chain can swing the hem.
    m.add(pos, nrm, idx, mat, prefer=('cp1', 'cp2', 'cp3', 'chest'))

def hair_locks(m, mat, long=True):
    locks = [(-.08, .03), (-.04, .05), (.01, .055), (.05, .04), (.08, .01), (-.10, -.02), (.10, -.03), (-.06, -.07), (.02, -.08), (.07, -.07), (0, .02), (-.03, -.02)]
    for i, (x, z) in enumerate(locks):
        top = (x * .55, 1.76, z * .45 + .03)
        length = (.28 + (i % 4) * .025) if long else .09
        sway = .04 if long else .01
        mid = (x * .95, 1.76 - length * .55, z - sway)
        bot = (x * 1.25, 1.76 - length, z - sway * 1.6)
        m.add(*tube(top, mid, .026, .02, 7, 4), mat, prefer=('head',))
        m.add(*tube(mid, bot, .02, .012, 7, 4), mat, prefer=('head',))
    m.add(*sphere((0, 1.715, .01), .128, 18, 12, (1.08, .78, 1.12)), mat, prefer=('head',))

def face(m, skin, hair, kind):
    m.add(*tube((0, 1.46, .03), (0, 1.60, .05), .055, .05, 10, 3), skin, prefer=('neck', 'head'))
    m.add(*sphere((0, 1.655, .055), .118, 18, 14, (.94, 1.08, .98)), skin, prefer=('head', 'neck'))
    m.add(*sphere((0, 1.615, .15), .03, 8, 6, (1.05, .75, 1.35)), skin, prefer=('head',))
    for s in (-1, 1):
        m.add(*sphere((s * .04, 1.67, .15), .017, 8, 6), 'eye', prefer=('head',))
        m.add(*sphere((s * .04, 1.67, .162), .008, 6, 4), 'pupil', prefer=('head',))
    if kind == 'anakin':
        hair_locks(m, hair, True)
        m.add(*box((.046, 1.712, .158), (.012, .078, .01), .55), 'scar', prefer=('head',))
        m.add(*box((.04, 1.678, .162), (.01, .028, .008), .2), 'scar', prefer=('head',))
    elif kind == 'obiwan':
        hair_locks(m, hair, False)
        m.add(*sphere((0, 1.575, .128), .062, 14, 10, (1.25, .78, .8)), hair, prefer=('head',))
        m.add(*box((0, 1.535, .14), (.10, .045, .042)), hair, prefer=('head',))
        m.add(*tube((-.04, 1.56, .12), (-.05, 1.50, .13), .018, .012, 6, 3), hair, prefer=('head',))
        m.add(*tube((.04, 1.56, .12), (.05, 1.50, .13), .018, .012, 6, 3), hair, prefer=('head',))
    elif kind == 'ventress':
        m.add(*sphere((0, 1.705, .04), .12, 14, 10, (1.02, .62, 1.02)), 'pale', prefer=('head',))
    elif kind == 'dooku':
        m.add(*sphere((0, 1.705, .0), .122, 12, 8, (1.04, .55, 1.02)), hair, prefer=('head',))
        m.add(*box((0, 1.545, .13), (.085, .032, .038)), hair, prefer=('head',))

def human(kind):
    m = Mesh()
    pal = {
        'anakin': dict(skin='skin', robe='navy', tunic='brown', armor='steel', trim='gold', hair='hairA', cape='navy'),
        'obiwan': dict(skin='skin', robe='tan', tunic='cream', armor='leather', trim='gold', hair='hairO', cape='tan'),
        'ventress': dict(skin='pale', robe='black', tunic='wine', armor='steel', trim='steel', hair='pale', cape='black'),
        'dooku': dict(skin='skin', robe='black', tunic='wine', armor='steel', trim='gold', hair='hairG', cape='black'),
        'clone': dict(skin='white', robe='white', tunic='white', armor='white', trim='blue', hair='white', cape=None),
        'rex': dict(skin='white', robe='white', tunic='white', armor='white', trim='blue', hair='white', cape=None),
        'cody': dict(skin='white', robe='white', tunic='white', armor='white', trim='orange', hair='white', cape=None),
    }[kind]
    jedi = kind in ('anakin', 'obiwan', 'ventress', 'dooku')
    if jedi:
        face(m, pal['skin'], pal['hair'], kind)
    else:
        # clone helmet
        m.add(*sphere((0, 1.66, .04), .125, 16, 12, (1.02, 1.12, 1.05)), 'white', prefer=('head',))
        m.add(*box((0, 1.60, .145), (.16, .045, .03)), 'black', prefer=('head',))
        m.add(*box((0, 1.545, .15), (.03, .08, .025)), 'black', prefer=('head',))
        m.add(*box((0, 1.755, .01), (.20, .03, .14)), pal['trim'], prefer=('head',))
        if kind == 'rex':
            m.add(*box((0, 1.78, -.02), (.04, .08, .16)), 'blue', prefer=('head',))
    # torso
    m.add(*tube((0, .98, .01), (0, 1.50, .03), .16, .185, 18, 8), pal['tunic'], prefer=('hips', 'spine', 'chest'))
    m.add(*tube((0, .62, .0), (0, 1.04, .01), .20, .16, 18, 7), pal['robe'], prefer=('hips', 'spine'))
    m.add(*sphere((0, 1.02, .0), .17, 14, 10, (1.15, .7, .95)), pal['robe'], prefer=('hips', 'spine'))
    if jedi:
        m.add(*box((0, 1.30, .13), (.30, .26, .07)), pal['armor'], prefer=('chest',))
        m.add(*box((0, 1.18, .145), (.22, .08, .03)), pal['trim'], prefer=('chest',))
        m.add(*box((0, 1.04, .0), (.36, .07, .24)), 'leather', prefer=('hips',))
        m.add(*box((0, 1.46, .02), (.22, .08, .16)), pal['robe'], prefer=('chest', 'neck'))  # collar
        for s in (-1, 1):
            m.add(*sphere((s * .21, 1.43, .02), .10, 12, 8, (1.25, .72, 1.05)), pal['armor'], prefer=('chest', 'uaL' if s > 0 else 'uaR'))
            m.add(*box((s * .20, 1.36, .04), (.12, .08, .14)), pal['armor'], prefer=('uaL' if s > 0 else 'uaR', 'chest'))
            m.add(*box((s * .12, .70, .10), (.11, .55, .035)), pal['robe'], prefer=('hips', 'spine'))  # tabard
            m.add(*box((s * .12, .42, .11), (.10, .08, .03)), pal['trim'], prefer=('hips',))
        if pal['cape']:
            cape(m, pal['cape'], torn=(kind == 'anakin'))
    else:
        m.add(*box((0, 1.28, .02), (.38, .30, .24)), 'white', prefer=('chest',))
        m.add(*box((0, 1.42, .02), (.40, .07, .26)), pal['trim'], prefer=('chest',))
        m.add(*box((0, 1.22, .13), (.18, .14, .04)), pal['trim'], prefer=('chest',))
        m.add(*box((0, 1.05, .0), (.34, .08, .22)), 'white', prefer=('hips',))
        for s in (-1, 1):
            m.add(*box((s * .23, 1.40, .02), (.13, .11, .17)), 'white', prefer=('chest',))
            m.add(*box((s * .16, .78, .02), (.12, .28, .14)), 'white', prefer=('thL' if s > 0 else 'thR', 'hips'))
    # limbs, joint to joint
    for side, ua, fa, hd, th, sh, ft in (
        ('L', 'uaL', 'faL', 'hdL', 'thL', 'shL', 'ftL'),
        ('R', 'uaR', 'faR', 'hdR', 'thR', 'shR', 'ftR'),
    ):
        shoulder, elbow, wrist = joint(ua), joint(fa), joint(hd)
        reach = (wrist - elbow)
        hand = wrist + (reach.normalized() * .09 if reach.length > 1e-4 else Vector((0, -.08, 0)))
        sleeve = pal['robe'] if jedi else 'white'
        plate = pal['armor'] if jedi else 'white'
        skin = pal['skin'] if jedi else 'white'
        m.add(*sphere(tuple(shoulder), .075, 12, 8), plate, prefer=(ua, 'chest'))
        m.add(*tube(shoulder, elbow, .062, .052, 12, 6), sleeve, prefer=(ua, 'chest'))
        m.add(*tube(elbow, wrist, .05, .042, 12, 6), plate, prefer=(fa, ua))
        m.add(*sphere(tuple(elbow), .048, 10, 7), plate, prefer=(fa, ua))
        m.add(*tube(wrist, hand, .04, .032, 8, 3), skin, prefer=(hd, fa))
        m.add(*sphere(tuple(hand), .042, 10, 7), skin, prefer=(hd,))
        hip, knee, ankle = joint(th), joint(sh), joint(ft)
        m.add(*tube(hip, knee, .082, .062, 12, 6), pal['robe'] if jedi else 'white', prefer=(th, 'hips'))
        m.add(*sphere(tuple(knee), .058, 10, 7), 'leather' if jedi else 'white', prefer=(sh, th))
        m.add(*tube(knee, ankle, .058, .046, 12, 6), 'leather' if jedi else 'white', prefer=(sh, th))
        fx, fy, fz = ankle
        m.add(*box((fx, max(.045, fy - .02), fz + .06), (.10, .09, .24)), 'boot' if jedi else 'white', prefer=(ft, sh))
        m.add(*box((fx, fy + .04, fz + .01), (.09, .10, .10)), 'boot' if jedi else 'white', prefer=(ft, sh))
    return m

def droid(kind):
    m = Mesh()
    if kind == 'b2':
        m.add(*box((0, 1.64, .03), (.26, .18, .20)), 'gun', prefer=('head', 'neck'))
        m.add(*box((0, 1.65, .13), (.18, .035, .02)), 'eye', prefer=('head',))
        m.add(*box((0, 1.22, .02), (.46, .42, .30)), 'gun', prefer=('chest', 'spine'))
        m.add(*box((0, 1.02, .02), (.34, .16, .24)), 'dark', prefer=('hips', 'spine'))
        for s, ua, fa, hd, th, sh, ft in ((1, 'uaL', 'faL', 'hdL', 'thL', 'shL', 'ftL'), (-1, 'uaR', 'faR', 'hdR', 'thR', 'shR', 'ftR')):
            m.add(*tube(joint(ua), joint(fa), .08, .07, 10, 5), 'gun', prefer=(ua, 'chest'))
            m.add(*tube(joint(fa), joint(hd), .06, .05, 10, 5), 'dark', prefer=(fa, ua))
            m.add(*sphere(tuple(joint(hd)), .055, 8, 6), 'dark', prefer=(hd,))
            m.add(*tube(joint(th), joint(sh), .09, .075, 10, 5), 'gun', prefer=(th, 'hips'))
            m.add(*tube(joint(sh), joint(ft), .075, .062, 10, 5), 'dark', prefer=(sh, th))
            ankle = joint(ft)
            m.add(*box((ankle.x, .06, ankle.z + .05), (.15, .09, .24)), 'gun', prefer=(ft, sh))
        return m
    tan = 'comm' if kind == 'commando' else 'dtan'
    # B1 / commando
    m.add(*tube((0, 1.42, .03), (0, 1.58, .04), .04, .045, 8, 3), tan, prefer=('neck', 'chest'))
    m.add(*tube((0, 1.56, .03), (0, 1.88, .045), .05, .062, 10, 6), tan, prefer=('head', 'neck'))
    m.add(*box((0, 1.74, .09), (.13, .045, .07)), 'eye', prefer=('head',))
    m.add(*tube((.03, 1.88, .02), (.03, 2.04, .02), .012, .008, 6, 2), 'dark', prefer=('head',))
    m.add(*box((0, 1.24, .01), (.18, .40, .12)), tan, prefer=('chest', 'spine'))
    m.add(*box((0, 1.18, -.09), (.13, .18, .08)), 'dark', prefer=('spine',))
    m.add(*box((0, .98, .0), (.16, .16, .12)), tan, prefer=('hips',))
    for s, ua, fa, hd, th, sh, ft in ((1, 'uaL', 'faL', 'hdL', 'thL', 'shL', 'ftL'), (-1, 'uaR', 'faR', 'hdR', 'thR', 'shR', 'ftR')):
        m.add(*tube(joint(ua), joint(fa), .032, .028, 8, 4), tan, prefer=(ua, 'chest'))
        m.add(*tube(joint(fa), joint(hd), .026, .022, 8, 4), tan, prefer=(fa, ua))
        m.add(*sphere(tuple(joint(hd)), .03, 8, 6), 'dark', prefer=(hd,))
        m.add(*tube(joint(th), joint(sh), .036, .03, 8, 4), tan, prefer=(th, 'hips'))
        m.add(*tube(joint(sh), joint(ft), .03, .026, 8, 4), tan, prefer=(sh, th))
        ankle = joint(ft)
        m.add(*box((ankle.x, .045, ankle.z + .045), (.075, .06, .17)), 'dark', prefer=(ft, sh))
    if kind == 'commando':
        m.add(*box((0, 1.78, .02), (.16, .05, .12)), 'comm', prefer=('head',))
    return m

def grievous():
    # Giant four-armed cyborg sized to the existing boss encounter.
    m = Mesh()
    def bone_pref(names):
        return tuple(names)
    m.add(*tube((0, 3.0, -1.5), (0, 3.7, 1.6), .55, .7, 12, 5), 'bone', prefer=('hips', 'spine', 'chest'))
    m.add(*sphere((0, 6.4, 6.3), .72, 14, 10, (.85, 1.05, 1.15)), 'bone', prefer=('head', 'nk3'))
    m.add(*box((0, 6.35, 6.85), (.7, .22, .18)), 'eye', prefer=('head',))
    m.add(*tube((0, 4.3, 3.4), (0, 6.1, 5.8), .22, .28, 10, 5), 'dark', prefer=('nk1', 'nk2', 'nk3'))
    # four arms
    arms = [((1.1, 3.9, 1.8), (2.4, 3.2, 3.2), (3.2, 2.6, 4.4)),
            ((-1.1, 3.9, 1.8), (-2.4, 3.2, 3.2), (-3.2, 2.6, 4.4)),
            ((.7, 3.5, 1.4), (1.8, 2.6, 2.6), (2.4, 1.8, 3.6)),
            ((-.7, 3.5, 1.4), (-1.8, 2.6, 2.6), (-2.4, 1.8, 3.6))]
    prefs = [('chest', 'waL'), ('chest', 'waR'), ('spine', 'chest'), ('spine', 'chest')]
    for (a, b, c), pref in zip(arms, prefs):
        m.add(*tube(a, b, .16, .13, 8, 4), 'bone', prefer=pref)
        m.add(*tube(b, c, .12, .08, 8, 4), 'dark', prefer=pref)
        m.add(*sphere(c, .16, 8, 6), 'steel', prefer=pref)
    for s, th, sh in ((1, 'thL', 'shL'), (-1, 'thR', 'shR')):
        m.add(*tube(RIG[th][:3], RIG[sh][:3], .22, .16, 8, 4), 'bone', prefer=(th,))
        m.add(*tube(RIG[sh][:3], (RIG[sh][0], .2, RIG[sh][2]), .15, .12, 8, 4), 'dark', prefer=(sh,))
    cape_pos = []
    return m

MATS = {
    'skin': (0.72, 0.55, 0.42, .62, .02),
    'pale': (0.90, 0.84, 0.78, .55, .02),
    'hairA': (0.23, 0.14, 0.09, .78, .0),
    'hairO': (0.42, 0.28, 0.18, .74, .0),
    'hairG': (0.55, 0.52, 0.48, .7, .0),
    'navy': (0.07, 0.08, 0.12, .86, .04),
    'brown': (0.18, 0.12, 0.09, .8, .02),
    'tan': (0.62, 0.50, 0.34, .84, .02),
    'cream': (0.78, 0.70, 0.55, .8, .0),
    'black': (0.05, 0.04, 0.05, .88, .03),
    'wine': (0.22, 0.08, 0.08, .8, .02),
    'steel': (0.38, 0.40, 0.43, .38, .72),
    'gold': (0.55, 0.42, 0.22, .4, .65),
    'leather': (0.16, 0.10, 0.07, .7, .08),
    'boot': (0.08, 0.06, 0.05, .55, .12),
    'white': (0.86, 0.85, 0.82, .42, .18),
    'blue': (0.16, 0.38, 0.72, .4, .25),
    'orange': (0.78, 0.42, 0.12, .42, .2),
    'black': (0.04, 0.04, 0.045, .7, .1),
    'eye': (0.08, 0.07, 0.06, .3, .0),
    'pupil': (0.02, 0.02, 0.02, .25, .0),
    'scar': (0.45, 0.22, 0.18, .6, .0),
    'tan': (0.62, 0.50, 0.34, .84, .02),
    'gun': (0.42, 0.48, 0.52, .38, .55),
    'dark': (0.12, 0.12, 0.13, .5, .4),
    'comm': (0.22, 0.22, 0.20, .45, .4),
    'bone': (0.78, 0.76, 0.70, .45, .25),
    'dtan': (0.72, 0.58, 0.36, .5, .32),
}

def pack():
    kinds = {
        'anakin': human('anakin'),
        'obiwan': human('obiwan'),
        'ventress': human('ventress'),
        'dooku': human('dooku'),
        'clone': human('clone'),
        'rex': human('rex'),
        'cody': human('cody'),
        'b1': droid('b1'),
        'b2': droid('b2'),
        'commando': droid('commando'),
    }
    # Obi-Wan robe material id stays 'tan' but droids also use tan. Split names.
    # human() for obiwan uses pal robe tan. droid uses tan. We'll store material name and let runtime pick by kind... 
    # Better: rename droid material to 'dtan' inside droid().
    blobs = bytearray()
    header = {'bones': BONES, 'kinds': {}}
    def put(arr, fmt):
        nonlocal blobs
        start = len(blobs)
        blobs += struct.pack('<' + fmt * len(arr), *arr)
        return start
    for name, mesh in kinds.items():
        # flatten
        pos, nrm, si, sw, idx = [], [], [], [], []
        for p in mesh.p:
            pos += [p.x, p.y, p.z]
        for n in mesh.n:
            nrm += [n.x, n.y, n.z]
        for ii in mesh.si:
            si += ii
        for ww in mesh.sw:
            sw += ww
        idx = mesh.i
        # material ranges in index space: rebuild by walking mesh.mat which counted indices
        ranges, cursor = [], 0
        for mat, count in mesh.mat:
            ranges.append([mat, cursor, count])
            cursor += count
        header['kinds'][name] = {
            'nv': len(mesh.p), 'ni': len(idx), 'ranges': ranges,
            'off': len(blobs),
        }
        put(pos, 'f'); put(nrm, 'f'); put(si, 'B'); put(sw, 'f'); put(idx, 'I')
        header['kinds'][name]['bytes'] = len(blobs) - header['kinds'][name]['off']
        print(name, 'verts', len(mesh.p), 'tris', len(idx) // 3)
    raw = json.dumps(header, separators=(',', ':')).encode()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'wb') as f:
        f.write(b'CWCH')
        f.write(struct.pack('<I', len(raw)))
        f.write(raw)
        f.write(blobs)
    print('wrote', OUT, os.path.getsize(OUT))

def preview(kind_mesh, path):
    clear()
    mesh = bpy.data.meshes.new('body')
    obj = bpy.data.objects.new('body', mesh)
    bpy.context.collection.objects.link(obj)
    verts = [(p.x, -p.z, p.y) for p in kind_mesh.p]  # blender Z-up preview
    mesh.from_pydata(verts, [], [kind_mesh.i[i:i+3] for i in range(0, len(kind_mesh.i), 3)])
    mesh.update()
    mat = bpy.data.materials.new('m')
    mat.diffuse_color = (0.15, 0.16, 0.2, 1)
    obj.data.materials.append(mat)
    cam = bpy.data.cameras.new('c')
    cam_o = bpy.data.objects.new('c', cam)
    bpy.context.collection.objects.link(cam_o)
    cam_o.location = (1.8, -3.4, 1.15)
    cam_o.rotation_euler = (1.35, 0, 0.48)
    bpy.context.scene.camera = cam_o
    light = bpy.data.lights.new('l', 'SUN')
    lo = bpy.data.objects.new('l', light)
    bpy.context.collection.objects.link(lo)
    lo.rotation_euler = (0.8, 0.2, 0.4)
    bpy.context.scene.render.resolution_x = 640
    bpy.context.scene.render.resolution_y = 800
    bpy.context.scene.render.filepath = path
    bpy.context.scene.render.engine = 'BLENDER_EEVEE'
    bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    # droid tan must not share the Jedi robe id
    pack()
    preview(human('anakin'), os.path.join(PREVIEW, 'anakin.png'))
    preview(human('obiwan'), os.path.join(PREVIEW, 'obiwan.png'))
    preview(droid('b1'), os.path.join(PREVIEW, 'b1.png'))
