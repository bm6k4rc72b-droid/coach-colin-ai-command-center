# The real tops of the real blocks: bulkheads, penthouses, steps and slopes from New York City's own 3D building model, and the sidewalk sheds the city has on permit.
# Data: NYC 3D Building Model (NYC Open Data), as the CityGML files of github.com/georocket/new-york-city-model-enhanced (DA12 and DA13 are Manhattan); sheds from NYC DOB NOW through github.com/joshgreenman1973/nyc-sidewalk-sheds
#   python -I roofs.py read DA13.zip out.pkl       streams one file (800 MB unpacked, never written out), keeps what stands near the game's districts (needs pyproj, numpy)
#   python -I roofs.py build frames.json real2.mjs sheds.json ../src/real.js ../src/roofs.js a.pkl b.pkl       frames.json and real2 come out of manhattan.py build
import sys, re, json, math, pickle, zipfile, io, numpy as np
LON, LAT = -73.985, 40.755; KX, KY = 111320 * math.cos(math.radians(LAT)), 110950
AREA = dict(uws=(-73.9775, 40.7835, 420), ues=(-73.9575, 40.7735, 460), mid=(-73.9790, 40.7560, 520), sq=(-73.9855, 40.7585, 420), soho=(-74.0010, 40.7235, 380), evil=(-73.9835, 40.7270, 420), tri=(-74.0085, 40.7185, 330), fidi=(-74.0095, 40.7075, 330), chel=(-73.9990, 40.7440, 420), mhill=(-73.9790, 40.7480, 380))
def read(src, dst):
    from pyproj import Transformer
    T = Transformer.from_crs(2263, 4326, always_xy=True); R = re.compile(r'<bldg:(RoofSurface|GroundSurface)|<gml:posList>([^<]+)'); out = []; z = zipfile.ZipFile(src); buf = None
    for line in io.TextIOWrapper(z.open(z.namelist()[0]), 'utf8'):
        if '<bldg:Building ' in line: buf = []
        if buf is None: continue
        if '<bldg:' in line or '<gml:posList' in line: buf.append(line)
        if '</bldg:Building>' not in line: continue
        kind, roof, gz = None, [], 1e9
        for m in R.finditer(''.join(buf)):
            if m[1]: kind = m[1]
            elif kind:
                a = np.array(m[2].split(), float).reshape(-1, 3)
                if kind == 'GroundSurface': gz = min(gz, a[:, 2].min())
                else: roof.append(a)
        buf = None
        if not roof or gz > 1e8: continue
        x, y = T.transform(*roof[0][0, :2]); X, Y = (x - LON) * KX, (y - LAT) * KY
        if min(math.hypot(X - (lo - LON) * KX, Y - (la - LAT) * KY) - r for lo, la, r in AREA.values()) > 260: continue
        rr = []
        for a in roof:
            lo, la = T.transform(a[:, 0], a[:, 1]); rr.append(np.column_stack(((lo - LON) * KX, (la - LAT) * KY, (a[:, 2] - gz) * .3048)))
        out.append(rr)
    pickle.dump(out, open(dst, 'wb')); print(src, len(out), 'buildings', sum(map(len, out)), 'roof faces')
def build(frames, real2, sheds, real, dst, *pk):
    import shapely
    from shapely import STRtree
    from shapely.geometry import Polygon, Point
    load = lambda p: json.loads(re.search(r'export const REAL = (.*?);\nexport', open(p).read(), re.S)[1])
    FR, A, B = json.load(open(frames)), load(real), load(real2); F = [f for p in pk for b in pickle.load(open(p, 'rb')) for f in b]; C = np.array([f[:, :2].mean(0) for f in F]); SH = json.load(open(sheds)); SH = SH if isinstance(SH, list) else next(v for v in SH.values() if isinstance(v, list)); SH = [s for s in SH if s.get('lat') and s.get('lon')]
    out, n = {}, dict(blocks=0, buildings=0, tops=0, sheds=0)
    for key, (src, L) in A.items():
        ring = lambda b: json.dumps(b[3][0][2]); have = {ring(b) for b in L}
        if sum(ring(b) in have for b in B[key][1]) < len(have) * .7: continue   # this block was cut from another window of the map: leave it alone
        fr = FR[key]; t = math.radians(fr['th']); cs, sn = math.cos(t), math.sin(t); cx, cy = fr['c']
        def place(a):
            x, y = a[:, 0] - cx, a[:, 1] - cy; X, Y = cx + x * cs - y * sn, cy + x * sn + y * cs; return np.column_stack((fr['x0'] + (X - fr['v']) * fr['sx'], fr['z1'] - (Y - fr['u']) * fr['sz']))
        q = place(C); near = np.where((q[:, 0] > fr['x0'] - 2) & (q[:, 0] < fr['x1'] + 2) & (q[:, 1] > fr['z0'] - 2) & (q[:, 1] < fr['z1'] + 2))[0]; faces = [(place(F[k][:, :2]), F[k][:, 2]) for k in near]; row = {}; n['blocks'] += 1
        polys = [[(ti, Polygon(np.array(T[2]).reshape(-1, 2) / 10).buffer(0), T[1] / 10) for ti, T in enumerate(b[3])] for b in L]
        mine = [[] for _ in L]
        for xy, z in faces:
            if len(xy) > 3 and np.allclose(xy[0], xy[-1]): xy, z = xy[:-1], z[:-1]
            if len(xy) < 3: continue
            p = Polygon(xy)
            if not p.is_valid: p = p.buffer(0)
            if p.area < 2.5 or p.geom_type != 'Polygon': continue
            c = p.representative_point()
            for k, T in enumerate(polys):
                hit = [t for t in T if t[1].contains(c)]
                if hit: mine[k].append((max(hit, key=lambda t: t[2]), xy, z, p)); break
        for k, M in enumerate(mine):
            if not M or L[k][0] < 50: continue
            tops = []; n['buildings'] += 1
            for ti in {m[0][0] for m in M}:
                G = [m for m in M if m[0][0] == ti]; lv = {}
                for m in G: lv[round(float(m[2].mean()))] = lv.get(round(float(m[2].mean())), 0) + m[3].area
                base = max(lv, key=lv.get); lvl = [m for m in G if abs(m[2].mean() - base) < .8]; base = float(np.average([m[2].mean() for m in lvl], weights=[m[3].area for m in lvl])) if lvl else base; y1, tp = G[0][0][2], G[0][0][1]
                for _, xy, z, p in G:
                    up = (z - base) * .92
                    if up.max() < .7 or up.max() > 22 or p.area > tp.area * .97: continue
                    flat = np.ptp(z) < .5; s = p.simplify(.25) if flat else p
                    if not tp.buffer(.3).contains(s): s = s.intersection(tp) if flat else None
                    if s is None or s.geom_type != 'Polygon' or s.area < 2.5: continue
                    if flat: r = [round(float(v) * 10) for pt in list(s.exterior.coords)[:-1] for v in pt]; tops.append([round(y1 * 10), round(float(up.mean()) * 10), r])
                    else: r = [round(float(v) * 10) for (x, zz), u in zip(xy, up) for v in (x, zz, max(0, u))]; tops.append([round(y1 * 10), -1, r])
            if tops: tops.sort(key=lambda t: -len(t[2])); row[k] = tops[:40]; n['tops'] += len(tops[:40])
        foot = Polygon(fr['foot']).buffer(14); S = []
        for s in SH:
            X, Y = (s['lon'] - LON) * KX, (s['lat'] - LAT) * KY
            if not foot.contains(Point(X, Y)): continue
            g = Point(place(np.array([[X, Y]]))[0]); d, k = min((min(t[1].distance(g) for t in T), k) for k, T in enumerate(polys))
            if d < 9 and k not in S: S.append(k)
        n['sheds'] += len(S); out[key] = [row, S]
    js = '// Real roofs and real sidewalk sheds for the blocks in real.js, made by tools/roofs.py. Roofs: NYC 3D Building Model; sheds: NYC Department of Buildings permits, 1 January 2027; both NYC Open Data.\n// block: [{building: [[roof level, height above it, outline] or [roof level, -1, corners with their own heights]]}, [buildings with a shed on permit]], in tenths of a metre\nexport const TOPS = ' + json.dumps(out, separators=(',', ':')) + ';\n'; open(dst, 'w').write(js); print(n, len(js), 'bytes')
dict(read=read, build=build)[sys.argv[1]](*sys.argv[2:])
