# Fills the game's blocks with real slices of Manhattan: footprints, heights and setbacks from Overture Maps (ODbL, (c) OpenStreetMap contributors, Overture Maps Foundation).
#   python manhattan.py fetch dir      reads only Manhattan out of the public building files (needs pyarrow)
#   python manhattan.py build dir src/real.js      picks the blocks and writes them (needs shapely, numpy)
import sys, os, json, math, pickle, collections
WIN = (-74.02, 40.700, -73.93, 40.82); LON, LAT = -73.985, 40.755; KX, KY = 111320 * math.cos(math.radians(LAT)), 110950
BASE = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'; REL = 'release/2026-12-16.0/theme=buildings/'
def fetch(D):
    import io, re, urllib.request as U, concurrent.futures as cf, pyarrow.parquet as pq
    class Web(io.RawIOBase):   # a file on the web read piece by piece
        def __init__(s, u): s.u, s.p = u, 0; s.n = int(U.urlopen(U.Request(u, method='HEAD'), timeout=60).headers['Content-Length'])
        def seekable(s): return True
        def readable(s): return True
        def tell(s): return s.p
        def seek(s, o, w=0): s.p = [0, s.p, s.n][w] + o; return s.p
        def read(s, k=-1):
            k = s.n - s.p if k < 0 else k
            if not k: return b''
            b = U.urlopen(U.Request(s.u, headers={'Range': f'bytes={s.p}-{s.p + k - 1}'}), timeout=60).read(); s.p += len(b); return b
    hit = lambda a, b, c, d: a <= WIN[2] and b >= WIN[0] and c <= WIN[3] and d >= WIN[1]
    def one(key, want):
        f = pq.ParquetFile(Web(BASE + key)); m = f.metadata; ix = {m.schema.column(i).path: i for i in range(m.num_columns)}; out = []
        for g in range(m.num_row_groups):
            s = [m.row_group(g).column(ix['bbox.' + q]).statistics for q in ('xmin', 'xmax', 'ymin', 'ymax')]
            if not hit(s[0].min, s[1].max, s[2].min, s[3].max): continue
            for r in f.read_row_group(g, columns=[c for c in want if c in f.schema_arrow.names]).to_pylist():
                b = r.pop('bbox')
                if hit(b['xmin'], b['xmax'], b['ymin'], b['ymax']) and not r.get('is_underground'): out.append(r)
        return out
    for t, n, want in (('building', 'b', ['id', 'geometry', 'height', 'num_floors', 'class', 'subtype', 'facade_material', 'has_parts', 'is_underground', 'bbox']), ('building_part', 'p', ['building_id', 'geometry', 'height', 'min_height', 'is_underground', 'bbox'])):
        keys = re.findall('<Key>([^<]+)', U.urlopen(f'{BASE}?list-type=2&prefix={REL}type={t}/').read().decode())
        with cf.ThreadPoolExecutor(24) as ex: L = [r for q in ex.map(lambda k: one(k, want), keys) for r in q]
        pickle.dump(L, open(f'{D}/{n}.pkl', 'wb')); print(t, len(L))
# ---- the game's blocks (the same sums as src/map.js)
AX = [-330 + 110 * i for i in range(7)]; SZ = [-396 + 72 * j for j in range(12)]; AS, SS = 14.5, 9.8
def plots():
    out = []
    for j in range(11):
        for i in range(6):
            if 2 <= i <= 3 and j <= 2 or (i, j) == (4, 7): continue
            x0, x1, z0, z1 = AX[i] + AS, AX[i + 1] - AS, SZ[j] + SS, SZ[j + 1] - SS
            if (i, j) == (0, 8): x0 += 46
            if (i, j) == (2, 5): x1 -= 30
            if (i, j) == (1, 10): z1 = (z0 + z1) / 2 - 8
            out.append((i, j, x0, x1, z0, z1))
    return out + [(i, -1, AX[i], AX[i + 1], -438, -413) for i in range(6)]   # the houses that close the north end
AREA = dict(uws=(-73.9775, 40.7835, 420), ues=(-73.9575, 40.7735, 460), mid=(-73.9790, 40.7560, 520), sq=(-73.9855, 40.7585, 420), soho=(-74.0010, 40.7235, 380), evil=(-73.9835, 40.7270, 420), tri=(-74.0085, 40.7185, 330), fidi=(-74.0095, 40.7075, 330), chel=(-73.9990, 40.7440, 420), mhill=(-73.9790, 40.7480, 380))
def hood(i, j):
    if j < 0: return 'uws' if i < 3 else 'ues'
    if j < 3: return 'uws' if i < 2 else 'ues'
    if j == 3: return 'uws' if i < 2 else 'mid' if i < 4 else 'ues'
    if j <= 6: return 'sq' if 2 <= i <= 3 else 'mid' if 1 <= i <= 4 else 'chel' if i == 0 else 'mhill'
    if i < 3: return 'soho' if j < 9 else 'tri'
    return 'evil' if j < 9 else 'fidi'
low = lambda h: h * .92 if h < 160 else 147 + (h - 160) * .36   # the game's own tower stays the tallest
FRAMES = {}
def build(D, dst):
    import numpy as np, shapely
    from shapely import wkb, affinity as af, STRtree
    from shapely.geometry import Polygon, box, LineString
    from shapely.ops import unary_union
    B, P = pickle.load(open(D + '/b.pkl', 'rb')), collections.defaultdict(list)
    for p in pickle.load(open(D + '/p.pkl', 'rb')): P[p['building_id']].append(p)
    flat = lambda g: shapely.transform(g, lambda a: np.column_stack(((a[:, 0] - LON) * KX, (a[:, 1] - LAT) * KY)))
    polys = lambda g: [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 1]
    G = [flat(wkb.loads(b['geometry'])) for b in B]; tree = STRtree(G); cand = {}
    for n, (lo, la, rad) in AREA.items():
        c = ((lo - LON) * KX, (la - LAT) * KY); ids = [k for k in tree.query(box(c[0] - rad * 1.3, c[1] - rad * 1.3, c[0] + rad * 1.3, c[1] + rad * 1.3))]
        hist = np.zeros(180)   # which way the streets run here
        for k in ids:
            for q in polys(G[k]):
                e = np.diff(np.array(q.exterior.coords), axis=0); L = np.hypot(*e.T); a = np.degrees(np.arctan2(e[:, 1], e[:, 0])) % 90; np.add.at(hist, (a * 2).astype(int) % 180, L)
        ang = (np.argmax(np.convolve(np.r_[hist, hist[:2]], [1, 1, 1], 'valid')) + 1.5) / 2 % 90
        for turn in (0, 90):
            th = turn - ang; R = {k: af.rotate(G[k], th, origin=c) for k in ids}; N = int(rad * 2); O = np.zeros((N, N), np.float32); H = np.zeros((N, N), np.float32)
            X, Y = np.meshgrid(np.arange(N) - rad + c[0] + .5, np.arange(N) - rad + c[1] + .5)
            for k, g in R.items():
                a, b, a2, b2 = g.bounds; a, b, a2, b2 = [int(v) for v in (a - c[0] + rad, b - c[1] + rad, a2 - c[0] + rad + 2, b2 - c[1] + rad + 2)]; a, b = max(a, 0), max(b, 0)
                if a2 <= a or b2 <= b or a >= N or b >= N: continue
                m = shapely.contains_xy(g, X[b:b2, a:a2], Y[b:b2, a:a2]); O[b:b2, a:a2][m] = 1; H[b:b2, a:a2][m] = B[k]['height'] or (B[k]['num_floors'] or 4) * 3.4
            for W in (95, 129, 60):
                for v in range(0, N - W, 5):
                    s = O[:, v:v + W].mean(1); u = 0
                    while u < N:
                        if s[u] < .06: u += 1; continue
                        e = u
                        while e < N and s[e] >= .06: e += 1
                        d = e - u
                        if 48 <= d <= 78 and u > 9 and e < N - 9 and s[u - 9:u].max() < .06 and s[e:e + 9].max() < .06:
                            w = O[u:e, v:v + W]; L = O[u:e, max(0, v - 9):v].mean() if v > 9 else 1; Q = O[u:e, v + W:v + W + 9].mean(); sc = w.mean() + .5 * (w[1:5].mean() + w[-5:-1].mean()) + .8 * (min(w[:, 1:6].mean(), .93) + min(w[:, -6:-1].mean(), .93)) + .35 * (L < .06) + .35 * (Q < .06)
                            cand.setdefault((n, W), []).append((sc, th, c, v - rad + c[0], u - rad + c[1], d, float((H[u:e, v:v + W]).mean()), n))
                        u = e
        print(n, 'streets at %.1f' % ang, {W: len(cand.get((n, W), [])) for W in (95, 129, 60)})
    used, out, tot = [], {}, collections.Counter()
    def take(n, W, tallish):
        L, best = sorted(cand.get((n, W), []), key=lambda q: -(q[0] + .006 * min(q[6], 90) * tallish)), None
        for q in L[:260]:   # a street wants many fronts, not one giant
            sc, th, c, v, u, d, *_ = q; foot = af.rotate(box(v, u, v + W, u + d), -th, origin=c)
            if any(foot.intersection(o).area > 60 for o in used): continue
            nb = sum(G[k].intersection(foot).area > 70 for k in tree.query(foot)); k = sc + .006 * min(q[6], 90) * tallish + .9 * min(1, nb / (7 if tallish else 11))
            if best is None or k > best[0]: best = (k, q, foot)
        return best and best[1:]
    for i, j, x0, x1, z0, z1 in sorted(plots(), key=lambda p: -(p[1] in (4, 5, 6)) - .1 * (2 <= p[0] <= 3)):
        w, dep = x1 - x0, z1 - z0; W = 129 if j < 0 else 95 if w > 60 else 60; n = hood(i, j); got = None
        for m in (n, 'chel', 'evil', 'uws', 'mhill', 'ues'):
            got = take(m, W, 1 if n in ('mid', 'sq', 'fidi') else 0)
            if got: break
        (sc, th, c, v, u, d, mh, src), foot = got; used.append(foot); half = dep < 40; dd = d * (dep / 52.4 if half else 1); sx, sz = w / W, dep / dd; frame = box(x0, z0, x1, z1)
        def place(g):   # real metres to the game's: east stays right, uptown is up the map
            g = af.rotate(g, th, origin=c); g = shapely.transform(g, lambda a: np.column_stack((x0 + (a[:, 0] - v) * sx, z1 - (a[:, 1] - u) * sz)))
            def snap(a):
                a = a.copy(); 
                for k, lo, hi in ((0, x0, x1), (1, z0, z1)): a[:, k] = np.where(abs(a[:, k] - lo) < 1.6, lo, np.where(abs(a[:, k] - hi) < 1.6, hi, np.round((a[:, k] - lo) * 2) / 2 + lo))
                return a
            r = []
            for q in polys(g):
                q = Polygon(q.exterior).simplify(.7); q = Polygon(snap(np.array(q.exterior.coords))).buffer(0).intersection(frame)
                for s in polys(q):
                    s = Polygon(s.exterior).simplify(.05)
                    if s.area > 9: r.append(s)
            return r
        S = []
        for k in tree.query(foot):
            if not G[k].intersects(foot): continue
            b = B[k]; h = b['height'] or (b['num_floors'] or 4) * 3.4
            for q in place(G[k]):
                if q.area < 28 or h < 3: continue
                T = []
                for p in P.get(b['id'], []) if b['has_parts'] else []:
                    for r in place(flat(wkb.loads(p['geometry']))):
                        r = r.intersection(q); T += [(max(0, p['min_height'] or 0), p['height'] or h, s) for s in polys(r) if s.area > 12]
                S.append([q, h, T, b])
        S.sort(key=lambda s: -s[0].area); keep = []
        for s in S:   # nothing stands in something else
            q = s[0]
            for o in keep: q = q.difference(o[0]) if q.intersects(o[0]) else q
            g = max(polys(q) or [None], key=lambda a: a.area if a else 0)
            if g is None or g.buffer(-1).area < 12: continue
            s[0] = Polygon(np.array(g.exterior.coords)); keep.append(s)
        L = []
        for q, h, T, b in keep:
            h = max(4.6, low(h)); T = [(low(a), low(t), s) for a, t, s in T if t - a > 1.5]; top = max([t for _, t, _ in T] + [0]); full = [(0, h, q)] if not T or min(a for a, _, _ in T) > .5 or unary_union([s for a, _, s in T if a < .5]).area < q.area * .8 else []
            if full and T: full = [(0, min(h, min(t for _, t, _ in T)), q)]
            tiers = []
            for a, t, s in sorted(full + T, key=lambda t: (t[0], t[1])):
                r = shapely.geometry.polygon.orient(s, 1).exterior.coords[:-1]; F = []
                for m in range(len(r)):   # is there a neighbour against this wall, and how high does it hide it?
                    p0, p1 = np.array(r[m]), np.array(r[(m + 1) % len(r)]); e = p1 - p0; ln = np.hypot(*e); nn = np.array([e[1], -e[0]]) / max(ln, 1e-6); f, lo = 0, 0.
                    on = lambda k, v_: abs(p0[k] - v_) < .1 and abs(p1[k] - v_) < .1
                    if not (on(0, x0) or on(0, x1) or on(1, z0) or on(1, z1)):
                        seg = LineString([p0 + e * .1 + nn * .7, p1 - e * .1 + nn * .7]); near = [(seg.intersection(o[0]).length / max(seg.length, .01), low(o[1])) for o in keep if o[0] is not q and seg.intersects(o[0])]; cov = sum(c_ for c_, _ in near)
                        if cov > .6: f = 1; lo = min(hh for _, hh in near) if cov > .96 else 0
                        else: f = 2
                    F += [f, round(lo * 10)]
                tiers.append([round(a * 10), round(t * 10), [round(float(v_) * 10) for xy in r for v_ in xy], F])
            L.append([round(max(top, h) * 10), {'brick': 1, 'glass': 2, 'stone': 3, 'concrete': 4, 'metal': 2, 'plaster': 5}.get(b['facade_material'], 0), {'apartments': 1, 'residential': 1, 'house': 1, 'office': 2, 'commercial': 2, 'retail': 2, 'hotel': 3, 'church': 4, 'school': 5}.get(b['class'], 0), tiers]); tot['walls'] += sum(len(t[3]) // 2 for t in tiers)
        tot['buildings'] += len(L); tot['parts'] += sum(len(b[3]) > 1 for b in L); tot[src] += 1; FRAMES[f'{i},{j}'] = dict(th=th, c=c, v=v, u=u, sx=sx, sz=sz, x0=x0, x1=x1, z0=z0, z1=z1, foot=list(foot.exterior.coords)); ce = af.rotate(shapely.Point(v + W / 2, u + d / 2), -th, origin=c); out[f'{i},{j}'] = [src, L]
        print((i, j), src, 'at %.4f %.4f' % (ce.y / KY + LAT, ce.x / KX + LON), 'score %.2f' % sc, len(L), 'buildings, top %d m' % (max(b[0] for b in L) / 10), 'cover %.2f' % (sum(s[0].area for s in keep) / frame.area))
    # the rest of the island, as a skyline: every tall building in midtown and downtown, squared up
    sky = []
    for n, lo, la, rad, hmin in (('mid', -73.979, 40.757, 1500, 62), ('down', -74.009, 40.7095, 900, 50)):
        c = ((lo - LON) * KX, (la - LAT) * KY); q = []
        for k in tree.query(box(c[0] - rad, c[1] - rad, c[0] + rad, c[1] + rad)):
            h = B[k]['height'] or 0
            if h < hmin: continue
            a, b, a2, b2 = af.rotate(G[k], -29 if n == 'mid' else -29, origin=c).bounds; f = min(1, math.sqrt(G[k].area / max((a2 - a) * (b2 - b), 1))); X, Y, w_, d_ = (a + a2) / 2 - c[0], -(b + b2) / 2 + c[1], (a2 - a) * f, (b2 - b) * f
            if max(w_, d_) < 140: q.append([round(X), round(Y), round(w_), round(d_), round(h)])
        sky.append(q)
    js = '// Real blocks of Manhattan, made by tools/manhattan.py from Overture Maps. (c) OpenStreetMap contributors, Overture Maps Foundation, ODbL 1.0 (opendatacommons.org/licenses/odbl). Lengths in tenths of a metre.\nexport const REAL = ' + json.dumps(out, separators=(',', ':')) + ';\nexport const SKY = ' + json.dumps(sky, separators=(',', ':')) + ';\n'
    json.dump(FRAMES, open(D + '/frames.json', 'w'))
    open(dst, 'w').write(js); print(dict(tot), len(js), 'bytes', [len(s) for s in sky])
{'fetch': lambda: fetch(sys.argv[2]), 'build': lambda: build(sys.argv[2], sys.argv[3])}[sys.argv[1]]()
