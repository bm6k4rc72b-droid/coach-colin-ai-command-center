# Packs open map data of Lompoc, California into one small file for the game: python tools/lompoc.py <data dir> assets/lompoc.bin
# In: b.json r.json l.json p.json (Overture Maps, release 2026-12-16.0) and hills.npy, metres above the sea decoded from AWS Terrain Tiles z13 x 1354-1355 y 3253-3256. Out: buildings as turned boxes, roads as lines, land use as outlines, height every 20 m.
import sys, json, math, struct, numpy as np
from shapely.geometry import shape, Polygon, MultiPolygon, box
from shapely import transform, make_valid
D, OUT = sys.argv[1:3]; LA, LO = 34.6391, -120.4579; KX = 111320 * math.cos(math.radians(LA)); KZ = 110950; HS = 960; LIM = 925
P = lambda a: np.stack([(a[:, 0] - LO) * KX, -(a[:, 1] - LA) * KZ], 1)
J = lambda k: json.load(open(f'{D}/{k}.json')); geo = lambda r: transform(shape(r['geometry']), P)
def rects(g, depth=0):   # an outline as one box, or as two when a cut makes them fit better
    if isinstance(g, MultiPolygon): return [q for s in g.geoms for q in rects(s, depth)]
    if not isinstance(g, Polygon) or g.area < 12: return []
    m = g.minimum_rotated_rectangle
    if not isinstance(m, Polygon): return []
    c = np.array(m.exterior.coords)[:4]; e, f = c[1] - c[0], c[2] - c[1]; fill = g.area / max(m.area, 1e-6)
    if fill < .84 and depth < 2 and g.area > 70:
        best = None; o = c[0]; W, L = np.linalg.norm(e), np.linalg.norm(f); u, v = e / W, f / L; big = 9999
        for ax, bx, n in ((u, v, W), (v, u, L)):
            for t in np.linspace(.2, .8, 13):
                q = o + ax * n * t; half = Polygon([q - bx * big, q + bx * big, q + bx * big - ax * big, q - bx * big - ax * big]); a, b = make_valid(g).intersection(half), make_valid(g).difference(half)
                if min(a.area, b.area) < 18: continue
                w = a.minimum_rotated_rectangle.area + b.minimum_rotated_rectangle.area
                if best is None or w < best[0]: best = (w, a, b)
        if best and best[0] < m.area * .9: return rects(best[1], depth + 1) + rects(best[2], depth + 1)
    w, l = np.linalg.norm(e), np.linalg.norm(f); x, z = c.mean(0); k = math.sqrt(max(fill, .6)); ang = math.atan2(-e[1], e[0])
    return [(x, z, w * k, l * k, ang)]
B = []; road = []; names = []
CL = {'trunk': (0, 17), 'primary': (1, 15), 'secondary': (1, 14), 'tertiary': (2, 12), 'residential': (3, 10), 'unclassified': (3, 8), 'service': (4, 5), 'footway': (5, 2), 'standard_gauge': (6, 3)}
for r in J('r'):
    if r['geometry']['type'] != 'LineString' or r['class'] not in CL: continue
    k, w = CL[r['class']]; g = geo(r).simplify(.8).intersection(box(-HS, -HS, HS, HS))
    for s in (g.geoms if hasattr(g, 'geoms') else [g]):
        if s.geom_type != 'LineString' or s.length < 6: continue
        n = r['names'] or ''; names.append(n) if n not in names else 0; road.append((k, w, names.index(n), [tuple(q) for q in s.coords]))
LU = {'park': 1, 'school': 2, 'grave_yard': 3, 'commercial': 4, 'retail': 4, 'industrial': 5, 'farmland': 6, 'hospital': 7, 'recreation_ground': 1, 'pitch': 1, 'orchard': 6}; land = []; shp = []
for r in J('l'):
    if r['class'] not in LU: continue
    g = make_valid(geo(r)).intersection(box(-HS, -HS, HS, HS))
    for s in (g.geoms if hasattr(g, 'geoms') else [g]):
        if isinstance(s, Polygon) and 200 < s.area < 6e5: s = s.simplify(2); shp.append((LU[r['class']], s)); land.append((LU[r['class']], [tuple(q) for q in s.exterior.coords[:-1]]))
from shapely import STRtree, Point
pl = [geo(r) for r in J('p') if r['names']]; pt = STRtree(pl); main = [np.array(p) for k, w, n, p in road if k < 2]
def near_main(x, z): return min(np.min(np.hypot(*(np.clip(((np.array([x, z]) - p[:-1]) * (p[1:] - p[:-1])).sum(1) / np.maximum(((p[1:] - p[:-1]) ** 2).sum(1), 1e-6), 0, 1)[:, None] * (p[1:] - p[:-1]) + p[:-1] - [x, z]).T)) for p in main)
for b in J('b'):
    g = geo(b); c = g.centroid
    if max(abs(c.x), abs(c.y)) > LIM or g.area < 14: continue
    zone = next((k for k, s in shp if s.contains(c)), 0); shop = len(pt.query(g.buffer(4), 'intersects')); m = near_main(c.x, c.y); A = g.area
    k = 0 if A < 42 else 4 if zone == 2 and A > 180 else 3 if A > 1500 or zone == 5 and A > 300 else 2 if (shop and (m < 60 or A > 320)) or (zone == 4 and A > 150) or (m < 26 and A > 170) else 5 if A > 420 else 1   # shed, house, shop, warehouse, school, flats
    h = b['height'] or {0: 2.6, 1: 3.6, 2: 5, 3: 7, 4: 5, 5: 6.4}[k]; h = max({0: 2.4, 1: 3.0, 2: 4.2, 3: 5.6, 4: 4.2, 5: 5.8}[k], min(h, 14))
    for q in rects(g):
        if min(q[2], q[3]) > 2.2: B.append((*q, h, k))
M = np.load(f'{D}/hills.npy')
N = 97; E = np.zeros((N, N), 'f4')
for j in range(N):
    for i in range(N):
        x, z = i * 20 - HS, j * 20 - HS; lo, la = LO + x / KX, LA - z / KZ; u = ((lo + 180) / 360 * 8192 - 1354) * 256; v = ((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * 8192 - 3253) * 256; a, b = int(u), int(v); s, t = u - a, v - b; q = M[b - 1:b + 3, a - 1:a + 3]; E[j, i] = q.mean() if q.size else 30
print(len(B), 'boxes', len(road), 'roads', len(land), 'areas', 'height', E.min(), E.max(), 'kinds', np.bincount([b[6] for b in B]))
o = bytearray(); I16 = lambda *a: o.extend(struct.pack(f'<{len(a)}h', *[int(round(v)) for v in a])); nm = json.dumps(names).encode(); o += struct.pack('<4sIIIII', b'LOM1', len(B), len(road), len(land), N, len(nm)); o += nm + b' ' * (-len(nm) % 4)
for x, z, w, l, a, h, k in B: I16(x * 20, z * 20, w * 50, l * 50, a * 5000, h * 100, k)
for k, w, n, p in road: I16(k, w, n, len(p)); [I16(x * 20, z * 20) for x, z in p]
for k, p in land: I16(k, len(p)); [I16(x * 20, z * 20) for x, z in p]
o += b'\0' * (-len(o) % 4); o += (E * 10).round().astype('<i2').tobytes(); open(OUT, 'wb').write(o); print(len(o))
