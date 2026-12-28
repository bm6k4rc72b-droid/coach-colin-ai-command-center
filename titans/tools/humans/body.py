# Stage three: one person. Skin, eyes, hair, beard and draped clothes, unwrapped, painted and packed in the same file layout the games' scanned bodies use.
#   MH=.../makehuman/data python body.py NAME people.npz HAIR_DIR HUMANOIT_DIR OUT.bin [CACHE_DIR]
import sys, os, json, gzip, struct, io, pickle, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import numpy as np, colorsys; from PIL import Image; from cast import CAST; from cloth import *; import fits
NAME, PEOPLE, HAIR, HUM, OUT = sys.argv[1:6]; CACHE = sys.argv[6] if len(sys.argv) > 6 else None; C_ = CAST[NAME]; Z = np.load(PEOPLE); T0 = time.time(); say = lambda *a: print(NAME, '%.1fs' % (time.time() - T0), *a, flush=True); R0 = np.random.default_rng(sum(map(ord, NAME)))
TALL = dict(warden=1.80, bastian=1.93, ines=1.71, dot=1.63, corin=1.84, hettie=1.69, maud=1.63, quill=1.75, raid1=1.83, raid2=1.74, lost1=1.78, lost2=1.68, lost3=1.79, snuff=1.85, maul=2.02, veil=1.80, noct=1.90, marl=1.70, tam=1.76)[NAME]; SIZE = int(os.environ.get('HUMSZ', 2048))
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); hexl = lambda h: lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.)
m = Man(Z['p_' + NAME].astype(float), TALL); BV_ = PE['BV'] * .1; F_, UVS = Z['faces'], Z['uvs']; _k = {tuple(sorted(f)): (f.tolist(), u) for f, u in zip(F_, UVS) if f.max() < NB}; UVB.update({i: np.array([_k[tuple(sorted(q))][1][_k[tuple(sorted(q))][0].index(e)] for e in q]) for i, q in enumerate(PE['BODY'])}); G = {k[2:]: Z[k] for k in Z.files if k.startswith('g_')}
cf = f'{CACHE}/{NAME}.fit' if CACHE else None
if cf and os.path.exists(cf): m.parts = pickle.load(open(cf, 'rb'))
else: fits.dress(m, C_['fit']); cf and pickle.dump(m.parts, open(cf, 'wb'))
say('dressed', len(m.parts))
uf = f'{CACHE}/{NAME}.uvs' if CACHE else None; headv = m.W[:, B_.index('head')] > .02
if uf and os.path.exists(uf): P, eyes, V, NN, UV, W, Tm, PI, TR, IDS = pickle.load(open(uf, 'rb'))
else:
    # ---- what skin still shows: the head and neck whole, plus arms, hands and shins not under cloth
    vis = np.ones(NB, bool); cover = [p for p in m.parts if p['mat'] in ('cloth', 'knit', 'denim', 'leather', 'web', 'quilt', 'rubber')]; cb = [BVHTree.FromPolygons([tuple(q) for q in p['v']], [list(q) for q in p['f']]) for p in cover]; headv = m.W[:, B_.index('head')] > .02; neckv = m.SB[:, 1] > m.P['neck'][1] - .03
    for i in np.nonzero(~headv)[0]:
        a, n = Vector(m.SB[i]), Vector(m.N[i]); vis[i] = not any(b.ray_cast(a - n * .002, n, .055)[0] for b in cb)
    for _ in range(2):   # keep a margin tucked under the cloth
        g = vis.copy()
        for q in m.F:
            if vis[q].any(): g[q] = True
        vis = g
    hs = lambda q: (headv[q].any() or neckv[q].all() and np.abs(m.SB[q][:, 0]).max() < .11)
    headF = [i for i in range(len(F_)) if F_[i].max() < NB and hs(F_[i]) and vis[F_[i]].any()]; armF = [i for i in range(len(F_)) if F_[i].max() < NB and not hs(F_[i]) and vis[F_[i]].all()]
    def base(idx): u = np.unique(F_[idx]); ix = -np.ones(19158, int); ix[u] = range(len(u)); return u, ix[F_[idx]]
    P = []   # final low meshes: v, f(list), uv per corner, mat, hi bvh ...
    ALLN = np.zeros((19158, 3)); ALLN[:NB] = m.N; fc_ = [i for i in headF if BV_[F_[i], 2].mean() > .062 and BV_[F_[i], 1].mean() > .60]; rest_ = sorted(set(headF) - set(fc_))
    for L_, d_ in ((fc_, 3.1), (rest_, 1.1)): hu, hf = base(L_); P.append(dict(v=m.V[hu], f=hf.tolist(), uv=UVS[L_], mat='skin', w=WB[hu], T=BV_[hu], ids=hu, dens=d_, k={}, nn=ALLN[hu]))
    if armF:
        au, af = base(armF); v0, f0 = m.V[au], af.tolist(); n = 3000; T = len(tris(f0)); v, f, ua = mod(v0, f0, ('TRIANGULATE', {}), ('DECIMATE', dict(ratio=min(1, n / T))), uv=list(UVS[armF])); kd = KDTree(len(v0)); [kd.insert(p, i) for i, p in enumerate(v0)]; kd.balance(); W = np.zeros((len(v), len(B_))); Tm = np.zeros((len(v), 3))
        for i, p in enumerate(v): q = kd.find_n(p, 3); k = np.array([1 / (d + 1e-5) for _, _, d in q]); k /= k.sum(); a = au[[j for _, j, _ in q]]; W[i] = (WB[a] * k[:, None]).sum(0); Tm[i] = (BV_[a] * k[:, None]).sum(0)
        P.append(dict(v=v, f=f, uv=ua, mat='skin', w=W, T=Tm, dens=1.15, k=dict(arm=1), hv=v0, hf=f0))
    # eyes: a globe with the bulge of a cornea on it
    eyes = {}; W_head = np.zeros(len(B_)); W_head[B_.index('head')] = 1
    for S, g in (('l', 1), ('r', -1)):
        q = m.V[G[f'helper-{S}-eye']]; c = (q.max(0) + q.min(0)) / 2; r = np.ptp(q, 0).max() / 2; tr = 5.95 / 12.2; v, f, uv = [], [], []; rings = [0, .12, .24, .36, .46, .52, .60, .75, 1.0, 1.3, 1.62]; na = 28
        for j, t in enumerate(rings):
            for i in range(na): a = i / na * 2 * math.pi; bump = .052 * (1 - (t / .5) ** 2) if t < .5 else 0; d = np.array([math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)]); v.append(c + d * r * (1 + bump))
        for j in range(len(rings) - 1):
            for i in range(na): f.append([j * na + i, (j + 1) * na + i, (j + 1) * na + (i + 1) % na, j * na + (i + 1) % na])
        v = np.array(v); loc = (v - c) / r; ang = np.arccos(np.clip(loc[:, 2] / np.linalg.norm(loc, axis=1), -1, 1)); az = np.arctan2(loc[:, 1], loc[:, 0]); pu = np.stack([np.cos(az), np.sin(az)], 1) * ang[:, None]; eyes[S] = (c, r); P.append(dict(v=v, f=f, uv=np.array([[pu[e] for e in q] for q in f]), mat='eye', w=np.tile(W_head, (len(v), 1)), T=np.zeros((len(v), 3)), dens=4.2, k=dict(c=c, r=r, S=S)))
    for p in m.parts:
        if len(p['f']) == 0: continue
        P.append(dict(v=p['v'], f=[list(q) for q in p['f']], uv=p.get('uv'), mat=p['mat'], w=p['w'], T=np.zeros((len(p['v']), 3)), dens=p['dens'], k=p['k'], hv=p['hv'] if len(p['hf']) > len(p['f']) * .6 and len(p['hf']) > 400 else None, hf=p['hf']))
    # drop cloth that lies hidden under other cloth
    order = {'web': 3, 'leather': 2, 'quilt': 3}; outer = [(i, BVHTree.FromPolygons([tuple(q) for q in p['v']], p['f'])) for i, p in enumerate(P) if p['mat'] in ('web', 'quilt') and len(p['f']) > 600 or p['k'].get('buttons') or p['k'].get('coat')]
    for i, p in enumerate(P):
        if p['mat'] in ('skin', 'eye') or len(p['f']) < 900: continue
        n = normals(p['v'], p['f']); hid = np.zeros(len(p['v']), bool)
        for j, b in outer:
            if j != i and not (p['k'].get('coat')): hid |= np.array([b.ray_cast(Vector(a) + Vector(c) * .001, Vector(c), .05)[0] is not None for a, c in zip(p['v'], n)])
        kp = [i for i, q in enumerate(p['f']) if not hid[q].all()]; p['f'] = [p['f'][i] for i in kp]; p['uv'] = [p['uv'][i] for i in kp] if p['uv'] is not None else None
    say('parts', [(p['mat'], len(tris(p['f']))) for p in P])
    # ---- one unwrap for everything
    bpy.ops.wm.read_factory_settings(use_empty=True); O = []
    for i, p in enumerate(P):
        o = obj(p['v'], p['f'], f'p{i}'); lay = o.data.uv_layers.new(name='u'); O.append(o)
        if p['uv'] is not None: lay.data.foreach_set('uv', np.concatenate([np.asarray(q, np.float32)[:len(f)] for q, f in zip(p['uv'], p['f'])]).ravel())
        else:
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=.0, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
        lay = o.data.uv_layers[0]; u = np.empty(len(o.data.loops) * 2, np.float32); lay.data.foreach_get('uv', u); u = u.reshape(-1, 2); k = 0; a3 = a2 = 1e-12
        for f in p['f']:
            x = np.asarray(p['v'])[f]; y = u[k:k + len(f)]; k += len(f)
            for j in range(1, len(f) - 1): a3 += np.linalg.norm(np.cross(x[j] - x[0], x[j + 1] - x[0])); d, e = y[j] - y[0], y[j + 1] - y[0]; a2 += abs(d[0] * e[1] - d[1] * e[0])
        u *= math.sqrt(a3 / a2) * p['dens']; lay.data.foreach_set('uv', u.ravel())
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in O]; bpy.context.view_layer.objects.active = O[0]; bpy.ops.object.join(); J = O[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0022, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); u = np.empty(len(J.data.loops) * 2, np.float32); J.data.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2)
    # ---- corners to points: split where the picture is cut
    V, NN, UV, W, Tm, PI, TR, IDS = [], [], [], [], [], [], [], []; k = 0; look = {}
    for pi, p in enumerate(P):
        n = p['nn'] if p.get('nn') is not None else normals(p['v'], p['f']); ids = p.get('ids')
        for f in p['f']:
            c = []
            for e in f:
                q = (pi, e, round(float(u[k][0]) * 8192), round(float(u[k][1]) * 8192)); j = look.get(q)
                if j is None: j = look[q] = len(V); V.append(p['v'][e]); NN.append(n[e]); UV.append(u[k]); W.append(p['w'][e]); Tm.append(p['T'][e]); PI.append(pi); IDS.append(ids[e] if ids is not None else -1)
                c.append(j); k += 1
            TR += [(c[0], c[i], c[i + 1]) for i in range(1, len(c) - 1)]
    V, NN, UV, W, Tm, PI, TR, IDS = [np.array(q) for q in (V, NN, UV, W, Tm, PI, TR, IDS)]; UV = np.clip(UV, 0, 1); UV[:, 1] = 1 - UV[:, 1]; say('points', len(V), 'tris', len(TR), 'uv used %.2f' % (np.abs((UV[TR[:, 1]] - UV[TR[:, 0]])[:, 0] * (UV[TR[:, 2]] - UV[TR[:, 0]])[:, 1] - (UV[TR[:, 1]] - UV[TR[:, 0]])[:, 1] * (UV[TR[:, 2]] - UV[TR[:, 0]])[:, 0]).sum() / 2))
    uf and pickle.dump((P, eyes, V, NN, UV, W, Tm, PI, TR, IDS), open(uf, 'wb'))
# ---- paint
S = SIZE; tid = -np.ones((S, S), np.int32); bc = np.zeros((S, S, 3), np.float32); X = UV * S - .5
for t, (a, b, c) in enumerate(TR):
    A, B, D = X[a], X[b], X[c]; lo = np.maximum(np.floor(np.minimum(np.minimum(A, B), D) - 1), 0).astype(int); hi = np.minimum(np.ceil(np.maximum(np.maximum(A, B), D) + 1), S - 1).astype(int); d = (B[1] - D[1]) * (A[0] - D[0]) + (D[0] - B[0]) * (A[1] - D[1])
    if abs(d) < 1e-9: continue
    x = np.arange(lo[0], hi[0] + 1)[None]; y = np.arange(lo[1], hi[1] + 1)[:, None]; p = ((B[1] - D[1]) * (x - D[0]) + (D[0] - B[0]) * (y - D[1])) / d; q = ((D[1] - A[1]) * (x - D[0]) + (A[0] - D[0]) * (y - D[1])) / d; r = 1 - p - q; sl = (slice(lo[1], hi[1] + 1), slice(lo[0], hi[0] + 1)); e = np.minimum(np.minimum(p, q), r); pad = 1.0 / math.sqrt(abs(d)) if abs(d) > 1 else 1; ok = (e >= -1e-4) | (e >= -pad) & (tid[sl] < 0); tid[sl] = np.where(ok, t, tid[sl]); bc[sl] = np.where(ok[..., None], np.stack(np.broadcast_arrays(p, q, r), -1), bc[sl])
yy, xx = np.nonzero(tid >= 0); ti = tid[yy, xx]; b_ = bc[yy, xx].astype(float); at = lambda A: (A[TR[ti]] * b_[..., None]).sum(1); PX = at(V); NX = nrm(at(NN)); TX = at(Tm); PT = PI[TR[ti, 0]]; NT = len(ti)
e1, e2 = V[TR[:, 1]] - V[TR[:, 0]], V[TR[:, 2]] - V[TR[:, 0]]; d1, d2 = X[TR[:, 1]] - X[TR[:, 0]], X[TR[:, 2]] - X[TR[:, 0]]; dt = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; dt = np.where(np.abs(dt) < 1e-9, 1e-9, dt)[:, None]; dU = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / dt; dV = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / dt; lu, lv = np.linalg.norm(dU, axis=1)[ti], np.linalg.norm(dV, axis=1)[ti]; tU, tV = nrm(dU)[ti], nrm(dV)[ti]; say('rastered', NT)
ALB = np.zeros((NT, 3)); RGH = np.full(NT, .8); MET = np.zeros(NT); SKN = np.zeros(NT); HGT = np.zeros(NT); SLP = np.zeros((NT, 3)); HIN = NX.copy()
micro = np.fromfile(HUM + '/public/studio/micro-normal.bin', np.uint8).reshape(1024, 1024, 4).astype(np.float32) / 255; MR = S // 8; micro = micro.reshape(MR, 1024 // MR, MR, 1024 // MR, 4).mean((1, 3))
def mic(p, scale):   # Humanoit's pore slopes, laid on from three sides
    w = np.abs(NX[sel]) ** 4; w /= w.sum(1, keepdims=True); o = np.zeros((len(p), 3)); cv = np.zeros(len(p))
    for a, (i, j) in enumerate(((2, 1), (0, 2), (0, 1))): s = micro[np.floor(p[:, j] / scale * MR).astype(int) % MR, np.floor(p[:, i] / scale * MR).astype(int) % MR]; o[:, i] += (s[:, 0] - .5) * w[:, a]; o[:, j] += (s[:, 1] - .5) * w[:, a]; cv += s[:, 2] * w[:, a]
    return o, cv
ORD = np.array(C_['skin']); hairc = hexl(C_['hair'][2]); beardc = hexl(C_.get('beardc', C_['hair'][2])); age = C_['age_']; man = C_['sex']
eL = BV_[G['helper-l-eye']].mean(0); lips = BV_[G['lips']]; lipc = lips.mean(0); nose = max((v for v in BV_[:NB] if abs(v[0]) < .005 and lipc[1] < v[1] < eL[1]), key=lambda v: v[2]); ear = BV_[G['ears']]; earc = ear[ear[:, 0] > 0].mean(0); lw = np.ptp(lips[:, 0]) / 2
say('marks eye', eL.round(4), 'lip', lipc.round(4), 'nose', nose.round(4), 'ear', earc.round(4), 'lipw', lw.round(4))
roots = np.fromfile(f'{HAIR}/{NAME}.root', np.float32).reshape(-1, 3); HO = np.array([0, 1.61, .01])
# where the head sits for the hair: Humanoit combs a head with its middle here
bvh = BVHTree.FromPolygons([tuple(p) for p in m.SB], [f for f, q in zip(m.F, F_) if m.W[f][:, B_.index('head')].min() > .5]); er = {s: m.V[G[f'helper-{s}-eye']].mean(0) for s in 'lr'}; em = (er['l'] + er['r']) / 2; crown = m.SB[headv][:, 1].max(); O_ = np.array([0, crown - .118 * m.k, em[2] - .098 * m.k]); rr = roots - HO; rl = np.linalg.norm(rr, axis=1)
def skullr(d):
    h = bvh.ray_cast(Vector(O_ + d * .4), Vector(-d)); return np.linalg.norm(np.array(h[0]) - O_) if h[0] else np.nan
rd = rr / rl[:, None]; pick_ = np.random.default_rng(1).permutation(len(rd))[:1400]; RD, RL = rd[pick_], rl[pick_]; HR = np.array([skullr(d) for d in RD]); ok = np.isfinite(HR); RD, RL, HR = RD[ok], RL[ok], HR[ok]
def fit(p):   # move a point of the haircut from their head to this one, keeping how far it stands off
    q = p - HO; l = np.linalg.norm(q, axis=1); d = q / l[:, None]; kd = KDTree(len(RD)); [kd.insert(x, i) for i, x in enumerate(RD)]; kd.balance(); o = np.zeros_like(p)
    for i in range(len(p)): n = kd.find_n(d[i], 8); w = np.array([1 / (e + .02) ** 2 for _, _, e in n]); w /= w.sum(); j = [a for _, a, _ in n]; h, r = (HR[j] * w).sum(), (RL[j] * w).sum(); far = sm(.12, .5, n[0][2]); s = h / r; o[i] = O_ + d[i] * ((h + (l[i] - r) * m.k) * (1 - far) + l[i] * s * far)
    return o
rootp = fit(roots[::2]); rk = KDTree(len(rootp)); [rk.insert(p, i) for i, p in enumerate(rootp)]; rk.balance()
HAIRV = np.zeros(NB); HL = np.fromfile(f'{HAIR}/hairline', np.float32).reshape(2, -1)[0 if C_['hair'][0] != 'short' else 1]
hq = nrm(m.SB - O_); ha = np.arctan2(hq[:, 0], hq[:, 2]); HAIRV = np.where(headv, sm(-.02, .07, np.arcsin(np.clip(hq[:, 1], -1, 1)) - HL[((ha / (2 * math.pi) + .5) * 719).astype(int)] - .10 * sm(1.25, 1.4, np.abs(ha)) * (1 - sm(1.85, 2.0, np.abs(ha)))), 0)
hv = np.zeros(len(V)); hv[IDS >= 0] = np.where(IDS[IDS >= 0] < NB, HAIRV[np.minimum(IDS[IDS >= 0], NB - 1)], 0); lipv = np.zeros(19158); lipv[G['lips']] = 1; lv_ = np.zeros(len(V)); lv_[IDS >= 0] = lipv[IDS[IDS >= 0]]
BEARDP = []; BROWP = []
for pi, p in enumerate(P):
    sel = PT == pi
    if not sel.any(): continue
    px, nx, k = PX[sel], NX[sel], p['k']; n = len(px); mat = p['mat']
    if p.get('hv') is not None:   # the fine folds, read off the draped cloth
        hn = normals(np.asarray(p['hv']), p['hf']); b = BVHTree.FromPolygons([tuple(q) for q in p['hv']], [list(q) for q in p['hf']]); sy, sx = yy[sel], xx[sel]; st = np.nonzero((sy % 3 == 0) & (sx % 3 == 0))[0]; st = st if len(st) else np.arange(n); hf = p['hf']; g = np.zeros((len(st), 3)); hv_ = np.asarray(p['hv'])
        for j, i in enumerate(st):
            q, fn, fi, _ = b.find_nearest(px[i]); e = hf[fi]; w = 1 / (np.linalg.norm(hv_[e] - np.array(q), axis=1) + 1e-5); g[j] = (hn[e] * w[:, None]).sum(0)
        g = nrm(g); gm = {(a, c): i for i, (a, c) in enumerate(zip(sy[st] // 3, sx[st] // 3))}; ga = np.zeros((S // 3 + 2, S // 3 + 2, 3)); gw = np.zeros((S // 3 + 2, S // 3 + 2)); ga[sy[st] // 3, sx[st] // 3] = g; gw[sy[st] // 3, sx[st] // 3] = 1; h = np.zeros((n, 3)); fy, fx = sy / 3., sx / 3.; iy, ix_ = sy // 3, sx // 3
        for a in (0, 1):
            for c_ in (0, 1): w = (1 - np.abs(fy - iy - a)) * (1 - np.abs(fx - ix_ - c_)) * gw[iy + a, ix_ + c_]; h += ga[iy + a, ix_ + c_] * w[:, None]
        miss = np.linalg.norm(h, axis=1) < .1; h[miss] = nx[miss]; h = nrm(h); bad = (h * nx).sum(1) < .2; h[bad] = nx[bad]; HIN[np.nonzero(sel)[0]] = h
    if mat == 'skin':
        t = TX[sel]; ax = np.abs(t[:, 0]); y, z = t[:, 1], t[:, 2]; g = lambda c, s: np.exp(-(((ax - c[0]) / s[0]) ** 2 + ((y - c[1]) / s[1]) ** 2 + ((z - c[2]) / s[2]) ** 2)); head = 0 if k.get('arm') else 1; mot = fbm(px * 28, 4) - .5; fin = fbm(px * 260, 3, 5) - .5; c = ORD * (1 + .10 * mot[:, None] * [1, 1.25, 1.3]) * (1 + .07 * fin[:, None]); hem = lambda q: c * (1 - np.asarray(q)[:, None] * [.02, .30, .27]); flush = .10 + .25 * (fbm(px * 16, 3, 9) - .4)
        if head: flush = flush + .85 * g(nose - [0, .004, .004], (.017, .015, .02)) + .60 * g((.040, lipc[1] + .030, nose[2] - .035), (.024, .022, .04)) + .55 * g(earc, (.03, .035, .03)) + .25 * g((0, lipc[1] - .035, lipc[2]), (.02, .015, .03))
        else: flush = flush + .4 * sm(.5, .8, fbm(px * 60, 2, 3))
        c = hem(np.clip(flush, 0, 1.2)); fr = sm(.70 - .16 * C_['freckle'], .80 - .10 * C_['freckle'], fbm(px * 330, 2, 21)) * sm(.35, .6, fbm(px * 45, 2, 8)) * (.35 + .65 * C_['freckle']); fr = fr * (g((.03, eL[1] - .03, nose[2] - .03), (.05, .035, .06)) * .8 + .2 if head else .45); c = c * (1 - fr[:, None] * [.38, .52, .62]); rough = .50 - .05 * mot; micro_a = 1.
        if head:
            ey = np.hypot((ax - eL[0]) / 1.25, y - eL[1] + .004); under = np.exp(-((ey - .0175) / .006) ** 2) * sm(eL[1] + .004, eL[1] - .008, y) * sm(earc[2] + .03, earc[2] + .06, z); c = c * (1 - (under * (.16 + .16 * age))[:, None] * [.8, 1.15, .85]); lid = np.exp(-((ey - .0125) / .004) ** 2) * sm(eL[1] - .012, eL[1] + .002, y); c = c * (1 - .16 * lid[:, None] * [.7, 1.1, 1.0])
            la = (lv_[TR[ti[sel]]] * b_[sel]).sum(1) * sm(-.006, .0, z - lipc[2] + .022); la = sm(.35, .85, la + .16 * (fbm(px * 420, 2, 4) - .5)); low = sm(lipc[1] + .001, lipc[1] - .003, y); lc = ORD * [.86, .50, .50] + [.03, .0, .004]; lc = lc * (1 + .10 * low[:, None]) * (1 + .22 * (noise3(np.stack([t[:, 0] * 900, y * 160, z * 0], 1)) - .5)[:, None]); c = c * (1 - la[:, None] * .82) + lc * la[:, None] * .82; rough = rough * (1 - la) + .36 * la; seam = np.exp(-((y - lipc[1] - .0008) / .0011) ** 2) * sm(lw * 1.02, lw * .9, ax) * sm(-.024, -.012, z - lipc[2]); c = c * (1 - .55 * seam[:, None]); HH = -.00035 * la * np.abs(np.sin(t[:, 0] * 2100 + 3 * noise3(t * 300)))
            # lines that come with the years
            fh = sm(eL[1] + .030, eL[1] + .042, y) * sm(eL[1] + .078, eL[1] + .064, y) * sm(.052, .030, ax); ln = sum(np.exp(-((y - eL[1] - .038 - .0105 * i - .004 * np.cos(ax * 50) - .002 * noise3(t * [60, 0, 0] + i)) / .0011) ** 2) for i in range(4)); HH = HH - .00065 * age * fh * ln; ca = np.arctan2(y - eL[1], ax - eL[0] - .012); cr = np.hypot(y - eL[1], ax - eL[0] - .012); crow = np.exp(-((np.abs(ca + .1) % .30 - .15) / .045) ** 2) * sm(.65, .35, np.abs(ca)) * sm(.004, .009, cr) * sm(.026, .014, cr) * sm(earc[2] + .02, earc[2] + .04, z); HH = HH - .00050 * age * crow
            fro = np.exp(-((ax - .0065 - .002 * np.sin(y * 300)) / .0013) ** 2) * sm(eL[1] + .008, eL[1] + .014, y) * sm(eL[1] + .034, eL[1] + .024, y); HH = HH - .0005 * age * fro; c = c * (1 - .20 * age * np.clip(fh * ln * .8 + crow + fro, 0, 1))[:, None]
            # brows, hair by hair
            by = eL[1] + .0215 + .0035 * np.sin(np.clip((ax - .012) / .044, 0, 1) * math.pi * .85) - .003 * sm(.040, .058, ax); wid = .0050 * sm(.010, .017, ax) * (1 - .62 * sm(.030, .058, ax)); bd = (y - by) / np.maximum(wid, 1e-4); an = -.95 + 1.15 * sm(.012, .034, ax); al, ac = ax * np.cos(an) - (y - by) * np.sin(an), ax * np.sin(an) + (y - by) * np.cos(an); stk = noise3(np.stack([al * 260, ac * 3200, ax * 0 + (t[:, 0] > 0) * 9], 1)) * .6 + noise3(np.stack([al * 420, ac * 5200, ax * 0 + 4], 1)) * .4; br = sm(1.25, .35, np.abs(bd)) * sm(.0095, .013, ax) * sm(.061, .052, ax) * sm(earc[2] + .04, earc[2] + .06, z); bw = br * C_['brow']; bh = np.clip(bw * (.62 + .3 * stk), 0, 1); c = c * (1 - bh[:, None]) + (beardc * .6 + hairc * .2 + ORD * .10) * bh[:, None]; BROWP = np.concatenate([BROWP, np.nonzero(sel)[0][np.nonzero((br > .45) & (R0.random(n) < .5))[0]]]).astype(int)
            # beard shadow, stubble and where a beard grows from
            jaw = sm(lipc[1] + .026, lipc[1] + .008, y - .55 * np.maximum(ax - .032, 0)) * sm(lipc[1] - .098, lipc[1] - .066, y + .0) * sm(earc[2] - .004, earc[2] + .012, z) * (1 - sm(.30, .8, la)); must = np.exp(-((y - lipc[1] - .0135) / .0072) ** 2) * sm(.034, .026, ax) * sm(-.03, -.012, z - lipc[2]); zone = np.clip(np.maximum(jaw * (1 - .9 * np.exp(-((ax / .030) ** 2 + ((y - lipc[1] - .008) / .016) ** 2)) * sm(lipc[1] - .001, lipc[1] + .006, y)), must), 0, 1); zone *= 1 - sm(.3, .7, la)
            if C_.get('tache'): zone = np.maximum(must, zone * .32)
            if man: d_ = noise3(px * 1500, 7); st_ = sm(.70, .84, d_) * zone; c = c * (1 - zone[:, None] * (.10 + .20 * min(1, C_['beard'])) * [1.05, .95, .80]); sb = np.clip(zone * (.25 + .6 * min(1, C_['beard'])) * (.35 + .65 * sm(.45, .75, noise3(px * [900, 500, 900], 7))), 0, .9); c = c * (1 - sb[:, None]) + (beardc * .7 + ORD * .05) * sb[:, None]
            hd = (hv[TR[ti[sel]]] * b_[sel]).sum(1); hs_ = np.clip(hd * 1.25 + .25 * (fbm(px * 300, 2, 2) - .5) * (hd > .02), 0, 1); st_ = noise3(px * 1300, 3); hk = hs_ * (.74 + .26 * sm(.35, .65, st_)); c = c * (1 - hk[:, None] * .93) + hairc * .55 * hk[:, None] * .93; rough = rough * (1 - hk) + .62 * hk
            tz = g((0, eL[1] + .04, nose[2] - .02), (.03, .03, .05)) + g(nose, (.015, .03, .03)); rough = rough - .09 * np.clip(tz, 0, 1); micro_a = (1 - .8 * hk) * (1 + .5 * g(nose, (.03, .03, .03))) * (1 - .8 * la); inn = z < earc[2] + .045; mouthin = (np.abs(y - lipc[1]) < .03) & (ax < .03) & (z < lipc[2] - .024) & (z > earc[2] + .01) & (nx[:, 2] < .3); c[mouthin] = [.07, .012, .012]; HGT[sel] = HH
            i0 = np.nonzero(sel)[0]; bz = np.nonzero(zone * (la < .2) > .5)[0]; BEARDP = np.concatenate([BEARDP, i0[bz[(z[bz] > earc[2] + .012)]]]).astype(int)
        s, cv = mic(px, .050); SLP[sel] = s * (.9 * micro_a[:, None] if np.ndim(micro_a) else .9); c = c * (1 - .30 * np.clip(.52 - cv, 0, 1))[:, None]; ALB[sel] = np.clip(c, .004, .85); RGH[sel] = np.clip(rough + .10 * (cv - .5), .28, .85); SKN[sel] = 1 if not head else np.where(hk > .5, .2, 1)
    elif mat == 'eye':
        q = (px - k['c']) / k['r']; ang = np.arccos(np.clip(q[:, 2] / np.linalg.norm(q, axis=1), -1, 1)); az = np.arctan2(q[:, 1], q[:, 0]); ir = .50; rho = ang / ir; fib = np.fromfile(f"{HAIR}/iris{C_['eye'][0]}", np.uint8)[:512 * 512 * 4].reshape(512, 512, 4) / 255.; pu = .27; rr_ = np.where(rho < pu, rho * .25 / pu, .25 + (np.clip(rho, 0, 1) - pu) / (1 - pu) * .75); s = fib[np.clip((np.sin(az) * rr_ * .5 + .5) * 512, 0, 511).astype(int), np.clip((np.cos(az) * rr_ * .5 + .5) * 512, 0, 511).astype(int)]; e1_ = hexl(C_['eye'][1]); inner = e1_ * [1.5, 1.05, .62] + [.02, .012, .0]; mix = sm(.30, .75, s[:, 2])[:, None]; ic = (inner * (1 - mix) + e1_ * mix) * (.25 + 1.75 * s[:, 0:1] ** 1.5) * (.35 + .65 * s[:, 1:2]) * 1.55; ic *= (1 - .80 * sm(.80, 1.0, rho))[:, None] * sm(pu - .03, pu + .03, rho)[:, None]
        sc = np.fromfile(f'{HAIR}/sclera', np.uint8).reshape(1024, 1024, 3) / 255.; ve = np.fromfile(f'{HAIR}/veins', np.uint8).reshape(1024, 1024, 3) / 255.; ro = 7. if k['S'] == 'l' else 3.; uu = np.clip((np.cos(az + ro) * ang * 12.2 / 26.18 * .9 + .5) * 1024, 0, 1023).astype(int); vv = np.clip((np.sin(az + ro) * ang * 12.2 / 26.18 * .9 + .5) * 1024, 0, 1023).astype(int); w = lin(sc[vv, uu]) * (lin(ve[vv, uu]) ** .6) * (.92 + .1 * (ORD[0] - .4)) * 1.10; a = sm(1.05, .93, rho)[:, None]; ALB[sel] = w * (1 - a) + ic * a; RGH[sel] = .10; SKN[sel] = .5
    else:
        col = np.asarray(k.get('col', (.2, .2, .2)), float); big = fbm(px * 9, 3, 3 + pi) - .5; mid = fbm(px * 60, 3, 5) - .5; c = np.tile(col, (n, 1)); hx = HIN[sel]; H = np.zeros(n); r = np.full(n, .86); me = 0.; ax = np.abs(px[:, 0]); PJ = m.P; Y = px[:, 1]; dirt = sm(.62, .05, Y) * (.35 + .9 * np.clip(big + .5, 0, 1)); L = px - [0, 0, 0]
        crease = 1 - np.clip((hx * nx).sum(1), 0, 1); wear = sm(.02, .22, crease) * sm(.35, .6, fbm(px * 120, 2, 11)); seam = lambda d, w=.0016: np.exp(-(d / w) ** 2); stitch = lambda d, along, off=.004: np.exp(-((np.abs(d) - off) / .0007) ** 2) * (np.sin(along * 1500) > -.2)
        bx = lambda cx, cy, wx, wy: np.maximum(np.abs(px[:, 0] - cx) - wx, np.abs(Y - cy) - wy); torso = np.isin(m.D[[0]], [0]); fr_ = nx[:, 2] > .1
        dn = None
        if len(px) and mat in ('cloth', 'denim', 'leather', 'knit', 'quilt'): st = np.arange(0, n, 9); dn = np.array([m.kd.find(q)[1] for q in px[st]])[np.minimum(np.round(np.arange(n) / 9).astype(int), len(st) - 1)]; dom = m.D[dn]; tz_ = np.isin(dom, [B_.index(b) for b in ('hips', 'spine', 'chest', 'neck')])
        if mat in ('cloth', 'denim', 'knit', 'quilt'):
            c = c * (1 + .34 * big[:, None]) * (1 + .22 * mid[:, None]); wv = noise3(px * [900, 2600, 900], 2) - .5 if mat != 'knit' else np.sin(px[:, 0] * 620 + np.sin(Y * 900) * .8) * .5; c = c * (1 + (.26 if mat == 'denim' else .14) * wv[:, None]); H += (.00010 if mat != 'knit' else .00042) * wv
            if mat == 'denim': c = c * (1 + .9 * wear[:, None]) + .03 * wear[:, None]
            if mat == 'quilt': q = np.abs(np.sin(Y * 44)) ** .5; H += .006 * q; c = c * (.72 + .28 * q)[:, None]; r[:] = .55
            if k.get('jacket'):   # a zip or a placket, pockets, yoke
                d = np.where(tz_ & fr_, px[:, 0] - .006, 9.); H += .0016 * sm(.020, .017, np.abs(d)) + .0008 * stitch(d, Y, .015); c = c * (1 - .35 * seam(np.abs(d) - .0185, .0012)[:, None])
                for g_ in (1, -1):
                    for cy, wx, wy in ((PJ['chest'][1] + .150 * m.k, .048, .055), (PJ['hips'][1] + .035, .055, .062)): d = np.where(tz_ & fr_, bx(g_ * .092 * m.k, cy, wx, wy), 9.); H += .0022 * sm(.0015, -.0015, d) + .0007 * stitch(d + .006, px[:, 0] + Y, .001); c = c * (1 - .42 * seam(d, .0018)[:, None]); fl = np.where(tz_ & fr_, bx(g_ * .092 * m.k, cy + wy - .012, wx + .003, .018), 9.); H += .0018 * sm(.0012, -.0012, fl); c = c * (1 - .35 * seam(fl, .0016)[:, None]); bt = np.hypot(px[:, 0] - g_ * .092 * m.k, Y - cy - wy + .020) + (~(tz_ & fr_)) * 9; H += .0016 * sm(.0072, .0055, bt); c = c * (1 - sm(.0072, .0062, bt)[:, None] * .7)
            if k.get('cargo'):
                for S_ in 'LR':
                    a, b2 = PJ['th' + S_], PJ['sh' + S_]; g_ = 1 if S_ == 'L' else -1; dd = np.maximum(np.abs(px[:, 2] - a[2] - .005) - .058, np.abs(Y - (a[1] * .52 + b2[1] * .48)) - .078) + (px[:, 0] * g_ < a[0] * g_ * .8) * 9 + (nx[:, 0] * g_ < .25) * 9; H += .0035 * sm(.002, -.002, dd); c = c * (1 - .45 * seam(dd, .002)[:, None]); f2 = np.maximum(np.abs(px[:, 2] - a[2] - .005) - .061, np.abs(Y - (a[1] * .52 + b2[1] * .48) - .060) - .022) + (dd > .05) * 9; H += .0024 * sm(.0015, -.0015, f2); c = c * (1 - .4 * seam(f2, .0018)[:, None])
            if k.get('buttons'): d = np.where(fr_, px[:, 0], 9.); H += .0012 * sm(.016, .014, np.abs(d)); bt = np.hypot(d, (Y - PJ['hips'][1]) % .062 - .031); H += .0022 * sm(.0085, .0065, bt); bb_ = sm(.0085, .0075, bt)[:, None]; c = c * (1 - bb_) + bb_ * [.32, .24, .12]
            if k.get('band') is not None:
                a, b2 = PJ['uaL'], PJ['faL']; t = ((px - a) @ (b2 - a)) / ((b2 - a) @ (b2 - a)); bd = sm(.38, .39, t) * sm(.74, .73, t) * (px[:, 0] > PJ['uaL'][0] * .9) * (dom == B_.index('uaL')); c = c * (1 - bd[:, None] * .97) + k['band'] * bd[:, None] * .97; ct = (px - a - (b2 - a) * .56) ; rad = np.stack([ct[:, 2], ct[:, 1]], 1); cs = (np.maximum(np.minimum(np.abs(rad[:, 0]) - .006, np.abs(rad[:, 1]) - .020), np.minimum(np.abs(rad[:, 1]) - .006, 9)) < 0) & (np.abs(rad[:, 0]) < .020) & (np.abs(rad[:, 1]) < .020) & ((np.abs(rad[:, 0]) < .006) | (np.abs(rad[:, 1]) < .006)) & (nx[:, 0] > .3) & (bd > .5); c[cs] = [.7, .68, .62]
            for S_ in 'LR':   # seams down the limbs and at the shoulders
                if dn is None: break
                for a, b2, bn in (('ua', 'fa', 'ua'), ('fa', 'hd', 'fa'), ('th', 'sh', 'th'), ('sh', 'ft', 'sh')):
                    if bn[0] in 'uf' and k.get('coat'): continue
                    on_ = dom == B_.index(bn + S_)
                    if on_.any(): d = np.where(on_, px[:, 2] - PJ[bn + S_][2] - .004, 9.) + (nx[:, 2] < -.6) * 9; H -= .0010 * seam(d, .0011); H += .0005 * stitch(d, Y, .0035); c = c * (1 - .28 * seam(d, .0016)[:, None])
                if not k.get('coat') and tz_.any(): d = np.where(tz_ | (dom == B_.index('ua' + S_)), np.linalg.norm(px - PJ['ua' + S_] - [(-.012 if S_ == 'L' else .012), -.01, 0], axis=1) - .082 * m.k, 9.) + (Y < PJ['ua' + S_][1] - .09) * 9; H -= .0012 * seam(d, .0014); c = c * (1 - .28 * seam(d, .002)[:, None])
            c = c * (1 - .30 * wear[:, None] * (mat != 'denim')); c = c * (1 - .55 * dirt[:, None]) + np.array([.055, .042, .028]) * .55 * dirt[:, None]; r = r - .05 * mid
        elif mat == 'leather':
            gr = noise3(px * 520, 4) * .6 + noise3(px * 1100, 6) * .4; cr = np.abs(noise3(px * [130, 130, 130], 8) - .5) * 2; H += .00022 * gr - .00055 * sm(.12, .0, cr); c = c * (1 + .5 * big[:, None]) * (.86 + .28 * gr[:, None]); sc_ = wear * .8 + .55 * sm(.60, .75, fbm(px * 38, 3, 12)); c = c * (1 + 1.3 * sc_[:, None]) + .012 * sc_[:, None]; r = .52 + .16 * gr + .12 * sc_ - .06 * mid
            if k.get('lace'):
                for S_ in 'LR':
                    a = PJ['ft' + S_]; d = np.abs(px[:, 0] - a[0]) + ((nx[:, 2] < .15) | (np.sign(px[:, 0]) != np.sign(a[0]))) * 9; H += .0022 * sm(.021, .019, d) * sm(.055, .075, Y); s_ = (Y * .8 + px[:, 2] * .8) % .019; H += .0032 * np.exp(-((s_ - .0095) / .0028) ** 2) * sm(.020, .017, d) * sm(.055, .075, Y); lk = np.exp(-((s_ - .0095) / .0030) ** 2) * sm(.020, .017, d) * sm(.055, .075, Y); c = c * (1 - .75 * lk[:, None]) + .02 * lk[:, None]
                toe = seam(px[:, 2] - PJ['ftL'][2] - .115 * m.k, .0014) * (Y < .09); H -= .0014 * toe
                c = c * (1 - .6 * dirt[:, None]) + np.array([.07, .052, .034]) * .6 * dirt[:, None]
            if k.get('jacket'): d = np.where(tz_ & fr_, px[:, 0] - .5 * (Y - PJ['hips'][1]) * .10, 9.); H += .0018 * seam(np.abs(d) - .004, .0016); tt = (np.sin(Y * 1900) > 0) * sm(.0045, .0035, np.abs(d)); H += .0012 * tt; me = tt * .9; c = c * (1 - tt[:, None]) + tt[:, None] * .45
            if k.get('shells'): s_ = (Y * 1. + px[:, 0]) % .034; sh = sm(.0095, .0075, np.abs(s_ - .017)) * fr_; H += .006 * np.sqrt(np.clip(1 - ((s_ - .017) / .0095) ** 2, 0, 1)) * fr_; br_ = sm(.4, .6, noise3(np.floor((Y + px[:, 0]) / .034)[:, None] * [1., 0, 0] * 7.7)); c = c * (1 - sh[:, None]) + sh[:, None] * np.array([.36, .030, .022]); r = r * (1 - sh) + .38 * sh
        elif mat == 'web':
            wv = np.sin(px[:, 0] * 2400) * np.sin(Y * 2400); H += .00012 * wv; c = c * (1 + .3 * big[:, None]) * (1 + .20 * mid[:, None]) * (1 + .10 * wv[:, None]); c = c * (1 + .5 * wear[:, None]); r[:] = .80
            if k.get('webbing') or (k.get('flap') is None and np.abs(nx[:, 2]).mean() > .4): s_ = (Y % .038) / .038; st_ = sm(.16, .2, s_) * sm(.84, .8, s_) * (np.abs(nx[:, 2]) > .5); H += .0020 * st_; c = c * (1 - .28 * (1 - st_) * (np.abs(nx[:, 2]) > .5))[:, None]; xs = np.abs((px[:, 0] + .5) % .038 - .019); H -= .0011 * st_ * sm(.0022, .0010, np.abs(xs - .0))
            if k.get('flap'): t = (Y - Y.min()) / max(1e-6, np.ptp(Y)); H += .0030 * sm(.545, .56, t); c = c * (1 - .5 * np.exp(-((t - .545) / .014) ** 2))[:, None]; xm = np.abs(px[:, 0] - (px[:, 0].min() + px[:, 0].max()) / 2); pl = sm(.0105, .0085, xm) * sm(.34, .37, t) * sm(.72, .69, t); H += .0022 * pl; c = c * (1 - .55 * pl[:, None])
            c = c * (1 - .5 * dirt[:, None]) + np.array([.055, .042, .028]) * .5 * dirt[:, None]
        elif mat in ('plastic', 'rubber'): H += .00016 * noise3(px * 700, 3); sc_ = sm(.62, .74, fbm(px * [40, 160, 40], 3, 6)); c = c * (1 + .35 * big[:, None]) * (1 + 1.0 * sc_[:, None]) + .008 * sc_[:, None]; r = np.full(n, .46 if mat == 'plastic' else .40) + .22 * sc_ + .18 * big; c = c * (1 - .5 * dirt[:, None]) + np.array([.07, .052, .034]) * .5 * dirt[:, None]; r = r + .3 * dirt
        elif mat in ('metal', 'rust'): ru = sm(.42, .60, fbm(px * 26, 4, 6)) * (1 if mat == 'rust' else .25); sc_ = noise3(px * [60, 900, 60], 2); c = c * (1 + .3 * big[:, None]) * (.8 + .4 * sc_[:, None]); c = c * (1 - ru[:, None]) + np.array([.17, .062, .022]) * (.6 + .8 * noise3(px * 300, 9)[:, None]) * ru[:, None]; r = .36 + .2 * sc_ + .42 * ru; me = .9 * (1 - ru); H += .0009 * ru * noise3(px * 240, 3)
        if k.get('cross'): q = px - px.mean(0); cs = ((np.abs(q[:, 2]) < .012) & (np.abs(q[:, 1]) < .036) | (np.abs(q[:, 1]) < .012) & (np.abs(q[:, 2]) < .036)) & (nx[:, 0] < -.6); c[cs] = [.55, .52, .46]
        ALB[sel] = np.clip(c, .003, .8); RGH[sel] = np.clip(r, .15, .97); MET[sel] = me; HGT[sel] = H
say('painted')
# ---- heights to slopes in the picture's own frame
hm = np.zeros((S, S)); hm[yy, xx] = HGT; pm = -np.ones((S, S), int); pm[yy, xx] = PT
def dif(ax_): a, b = np.roll(hm, -1, ax_), np.roll(hm, 1, ax_); A, B = np.roll(pm, -1, ax_) == pm, np.roll(pm, 1, ax_) == pm; return (np.where(A, a, hm) - np.where(B, b, hm)) / np.maximum(A * 1. + B, 1)
gx, gy = dif(1)[yy, xx] / np.maximum(lu, 1e-6), dif(0)[yy, xx] / np.maximum(lv, 1e-6); hl = 1.5; gl = np.hypot(gx, gy); q = np.minimum(1, hl / np.maximum(gl, 1e-9)); N3 = nrm(HIN - tU * (gx * q)[:, None] - tV * (gy * q)[:, None] - SLP * (SKN > .1)[:, None]); tn = np.stack([(N3 * tU).sum(1), (N3 * tV).sum(1), np.maximum((N3 * NX).sum(1), .15)], 1); tn = nrm(tn)
# ---- how much sky each place can see
ab = BVHTree.FromPolygons([tuple(p) for p in V], [tuple(map(int, t)) for t in TR]); st = 4 if S > 1024 else 2; g0 = [(y, x) for y in range(st // 2, S, st) for x in range(st // 2, S, st) if tid[y, x] >= 0]; g0 = np.array(g0); ix = -np.ones((S, S), int); ix[yy, xx] = range(NT); gi = ix[g0[:, 0], g0[:, 1]]; dirs = nrm(np.random.default_rng(3).normal(size=(64, 3))); ao = np.ones(len(gi)); rj = np.random.default_rng(5)
for j, i in enumerate(gi):
    n = NX[i]; o = Vector(PX[i] + n * .0022); hit = 0
    for d in dirs[rj.integers(0, 64, 9)]:
        d = nrm(d + n * 1.02); h = ab.ray_cast(o, Vector(d), .22)
        if h[0] is not None: hit += 1 - h[3] / .22 * .75
    ao[j] = 1 - hit / 9
s4 = S // st; A = np.zeros((s4, s4)); Wt = np.zeros((s4, s4)); A[g0[:, 0] // st, g0[:, 1] // st] = ao; Wt[g0[:, 0] // st, g0[:, 1] // st] = 1; pq = -np.ones((s4, s4), int); pq[g0[:, 0] // st, g0[:, 1] // st] = PT[gi]
for _ in range(3):
    a, w = A * Wt * 2, Wt * 2.
    for ax_ in (0, 1):
        for d in (1, -1): s_ = np.roll(pq, d, ax_) == pq; a += np.roll(A * Wt, d, ax_) * s_; w += np.roll(Wt, d, ax_) * s_
    A = np.where(w > 0, a / np.maximum(w, 1e-9), 1); Wt = (w > 0) * 1.
AO = np.asarray(Image.fromarray(A.astype(np.float32)).resize((S, S), Image.BILINEAR))[yy, xx]; AO = np.clip(AO * 1.12, .12, 1); say('shade', AO.mean().round(2)); ey = SKN == .5
tint = np.where((SKN > .6)[:, None], np.stack([AO ** .62, AO ** 1.0, AO ** 1.12], 1), AO[:, None] ** .95); ALB = ALB * (tint * .80 + .20)
def grow(I, k=6):
    M = tid >= 0; I = I.copy()
    for _ in range(k):
        a, w = np.zeros_like(I), np.zeros(M.shape)
        for ax_ in (0, 1):
            for d in (1, -1): q = np.roll(M, d, ax_); a += np.roll(I, d, ax_) * q[..., None]; w += q
        n = ~M & (w > 0); I[n] = a[n] / w[n][:, None]; M = M | n
    return I
def pic(c, size, q, fill): I = np.tile(np.array(fill, float), (S, S, 1)); I[yy, xx] = c; I = grow(I); i = Image.fromarray(np.clip(I * 255 + .5, 0, 255).astype(np.uint8)); i = i if size == S else i.resize((size, size), Image.LANCZOS); b = io.BytesIO(); i.save(b, 'WEBP', quality=q, method=5); return b.getvalue(), i
MAP, im1 = pic(srgb(ALB), S, 80, (.2, .18, .16)); NRM, im2 = pic(tn * .5 + .5, S, 78, (.5, .5, 1)); ORM, im3 = pic(np.stack([np.where(ey, .5, SKN), RGH, MET], 1), S // 2, 74, (0, .8, 0)); say('pictures', len(MAP), len(NRM), len(ORM))
# ---- hair: Humanoit's cards on this head, and a beard and lashes of small tufts
rd_ = lambda s, t: np.fromfile(f'{HAIR}/{NAME}.{s}', t); hp, hu_, hx, cov = fit(rd_('pos', np.float32).reshape(-1, 3).astype(float)), rd_('uv', np.float32).reshape(-1, 2).copy(), rd_('ix', np.uint32).reshape(-1, 3).astype(int), rd_('cov', np.uint8).reshape(1024, 1024, 4) / 255.
full = BVHTree.FromPolygons([tuple(p) for p in V], [tuple(map(int, t)) for t in TR])
for i in range(len(hp)):   # nothing combs through the skin or the collar
    q, n, _, d = full.find_nearest(hp[i])
    if (Vector(hp[i]) - q).dot(n) < .003 and d < .05: hp[i] = np.array(q + n * .003)
hu_[:, 1] *= .8125; HV, HU, HF = [hp], [hu_], [hx]; hn = [None]; tw = lambda i: (i % 8 + np.array([.04, .96])) / 8
def tufts(pts, nors, dirs_, L, Wd, bend, row, rng):   # little curved cards
    v, uv, f = [], [], []; b = 0
    for p, n, d, l, w in zip(pts, nors, dirs_, L, Wd):
        s = nrm(np.cross(d, n)); u0, u1 = tw(rng.integers(0, 8)) if row < 2 else (0.02, .98)
        for j, t in enumerate((0, .5, 1)): c = p + d * l * t + n * (.0006 + bend * l * math.sin(t * 2.2)); ww = w * (1 - .35 * t); v += [c - s * ww, c + s * ww]; y = (.8125 + (row + .04 + .92 * t) * .0625); uv += [[u0, y], [u1, y]]
        f += [[b, b + 1, b + 3], [b, b + 3, b + 2], [b + 2, b + 3, b + 5], [b + 2, b + 5, b + 4]]; b += 6
    return np.array(v), np.array(uv), np.array(f)
def put(q):
    if len(q[0]): o = sum(map(len, HV)); HV.append(q[0]); HU.append(q[1]); HF.append(q[2] + o)
if C_['beard'] > .5 and len(BEARDP):
    n = int(1500 * C_['beard']); i = R0.choice(BEARDP, n); p_, n_ = PX[i], NX[i]; t = TX[i]; dn_ = np.array([0, -1., .12]) + n_ * .30 + np.stack([np.sign(p_[:, 0]) * -.1 + R0.normal(size=n) * .16, R0.normal(size=n) * .1, R0.normal(size=n) * .12], 1); mu = np.exp(-((t[:, 1] - lipc[1] - .0135) / .008) ** 2) * (np.abs(t[:, 0]) < .034); dn_ = dn_ + np.stack([np.sign(p_[:, 0]) * .9 * mu, mu * .2, mu * 0], 1); L_ = (.007 + .016 * sm(.55, 1, C_['beard']) + .010 * sm(lipc[1] - .02, lipc[1] - .06, t[:, 1]) * C_['beard']) * R0.uniform(.7, 1.25, n) * (1 - .45 * mu) * m.k; put(tufts(p_, n_, nrm(dn_), L_, R0.uniform(.0022, .0036, n), .06, 0, R0))
if len(BROWP):
    n = 150; i = R0.choice(BROWP, n); p_, n_ = PX[i], NX[i]; t = np.abs(TX[i][:, 0]); sg = np.sign(p_[:, 0]); an = .95 - 1.15 * sm(.012, .034, t); d_ = np.stack([sg * np.cos(an), np.sin(an) + R0.normal(size=n) * .15, np.zeros(n)], 1) + n_ * .22; d_ -= n_ * ((d_ * n_).sum(1, keepdims=True) * .55); put(tufts(p_, n_, nrm(d_), R0.uniform(.006, .0105, n) * m.k * (.8 if C_['sex'] == 0 else 1), np.full(n, .0007), .04, 1, R0))
for S_ in 'lr':   # lashes along the rim of the upper lid, and a thinner row below
    for row, nm, ll in ((1, '1', .0075), (1, '2', .0045)):
        q = m.V[G[f'helper-{S_}-eyelashes-{nm}']]; c, r = eyes[S_]; ra = np.linalg.norm(q - c, axis=1); up = q[:, 1].mean() > c[1]; o = q[np.argsort(q[:, 0])]; xs = np.linspace(o[2, 0], o[-3, 0], 22); base_ = []
        for x in xs: w = np.abs(q[:, 0] - x) < .0035; e = q[w]; base_.append(e[np.argmin(np.linalg.norm(e - c, axis=1))] if len(e) else np.array([np.nan] * 3))
        base_ = np.array(base_); base_ = base_[np.isfinite(base_[:, 0])]; base_ = np.stack([np.convolve(np.pad(base_[:, a], 2, 'edge'), np.ones(5) / 5, 'valid') for a in range(3)], 1); d = nrm((base_ - c) * [1.2, .2, 1]) + [0, .55 if up else -.45, .15]; put(tufts(base_, np.tile([0, 1. if up else -1., 0], (len(base_), 1)), nrm(d), np.full(len(base_), (ll if up else ll * .7) * m.k * (1.2 if not man else .9)), np.full(len(base_), .0014), .30, 1, R0))
HV, HU, HF = np.concatenate(HV), np.concatenate(HU), np.concatenate(HF); fn = np.zeros_like(HV); a = np.cross(HV[HF[:, 1]] - HV[HF[:, 0]], HV[HF[:, 2]] - HV[HF[:, 0]]); [np.add.at(fn, HF[:, i], a) for i in range(3)]; fn = nrm(fn); sp = nrm((HV - O_) * [1, .85, 1]); fn = np.where((fn * sp).sum(1, keepdims=True) < 0, -fn, fn); HN = nrm(sp * .72 + fn * .45); nb_ = len(hp)
for i in range(nb_, len(HV)): q, n, _, _ = m.bv.find_nearest(HV[i]); HN[i] = np.array(n)
HW = np.zeros((len(HV), len(B_))); ny = sm(m.P['neck'][1] + .02, m.P['neck'][1] - .09, HV[:, 1]); HW[:, B_.index('head')] = 1 - ny; HW[:, B_.index('chest')] = ny
im = np.zeros((1024, 1024, 4)); hh = 832; co = np.asarray(Image.fromarray((cov * 255).astype(np.uint8), 'RGBA').resize((1024, hh), Image.BOX)) / 255.; lum = .70 + .60 * (co[..., 2] - .5) + .60 * (co[..., 3] - .5) + .1 * (co[..., 0]); sheen = fbm(np.stack(list(np.meshgrid(np.arange(1024) / 6., np.arange(hh) / 400., indexing='xy')) + [np.zeros((hh, 1024))], -1).reshape(-1, 3), 3, 3).reshape(hh, 1024); im[:hh, :, :3] = hairc * np.clip(lum + .5 * (sheen - .5), .25, 1.5)[..., None] * [1.05, 1., .96]; im[:hh, :, 3] = np.clip(co[..., 0] * (2.1 if C_['hair'][0] == 'short' else 3.0), 0, 1)
for row in (0, 1):   # drawn tufts: rows of tapering hairs
    for c_ in range(8):
        for h in range(15 if row == 0 else 3):
            x0 = c_ * 128 + 64 + R0.normal() * (24 if row == 0 else 10) * 1.0; cv = R0.normal() * 16; x1 = x0 + R0.normal() * 12; ln_ = R0.uniform(.55, 1); g = R0.uniform(.6, 1.35); wd = 1.1 if row == 0 else 4.0
            for yq in range(64):
                t = yq / 63 / ln_
                if t > 1: break
                x = x0 + (x1 - x0) * t + cv * t * t; w = wd * (1 - t * .75); X_ = np.arange(max(c_ * 128 + 3, int(x - 5)), min(c_ * 128 + 125, int(x + 6))); a_ = np.clip(w + .5 - np.abs(X_ - x), 0, 1); y = 832 + row * 64 + yq; im[y, X_, 3] = np.maximum(im[y, X_, 3], a_); im[y, X_, :3] = np.where((a_ > .3)[:, None], (beardc if row == 0 else np.array([.010, .008, .007])) * g, im[y, X_, :3])
    im[832 + row * 64:832 + row * 64 + 64, :, :3] = np.where((im[832 + row * 64:832 + row * 64 + 64, :, 3:] > .02), im[832 + row * 64:832 + row * 64 + 64, :, :3], beardc if row == 0 else np.array([.010, .008, .007]))
im[..., :3] = srgb(np.clip(im[..., :3], 0, 1)); b = io.BytesIO(); hi_ = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8), 'RGBA'); hi_.save(b, 'WEBP', quality=72, alpha_quality=72, method=5, exact=True); HMAP = b.getvalue(); say('hair', len(HV), 'points', len(HF), 'tris', len(HMAP))
# ---- faces that move: lids, mouth, brows
mo = {}; ex = os.path.join(os.environ['MH'], 'targets/expression/units/caucasian'); mp = '/home/user/makehumancommunity/mpfb2/src/mpfb/data/targets/expression/units/caucasian'
for nm, L_ in (('blink', [('eye-left-closure', 1), ('eye-right-closure', 1)]), ('talk', [('mouth-open', .55)]), ('smile', [('mouth-corner-puller', .55)]), ('frown', [('eyebrows-left-down', .9), ('eyebrows-right-down', .9), ('mouth-compression', .35)])):
    d = np.zeros((19158, 3))
    for t, k in L_:
        for l in gzip.open(f'{mp}/{t}.target.gz', 'rt'):
            q = l.split()
            if len(q) == 4 and q[0] != '#': d[int(q[0])] += np.array(list(map(float, q[1:]))) * .1 * k * m.k
    i = np.nonzero((IDS >= 0) & (np.linalg.norm(d[np.maximum(IDS, 0)], axis=1) > 2e-4))[0]; mo[nm] = (i.astype(np.uint16), np.clip(np.round(d[IDS[i]] * 1e5), -32767, 32767).astype(np.int16)); print('  moves', nm, len(i), '%.1f mm' % (np.linalg.norm(d[IDS[i]], axis=1).max() * 1e3 if len(i) else 0))
# ---- pack
PAR = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck', uaL='chest', faL='uaL', hdL='faL', uaR='chest', faR='uaR', hdR='faR', thL='hips', shL='thL', ftL='shL', thR='hips', shR='thR', ftR='shR'); names = list(PAR); perm = [B_.index(b) for b in names]; blob = bytearray(); HD = {}
def add(b): o = len(blob); b = bytes(b); blob.extend(b + b'\0' * (-len(b) % 4)); return o
def entry(V, N, U, F, W, tex, **k):
    lo, hi = V.min(0), V.max(0); W = W[:, perm]; I = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, I, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); w = np.floor(w * 255); w[:, 0] += 255 - w.sum(1); e = dict(n=len(V), t=len(F), lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), wide=False, mul=1, glow=None, rig={b: [*m.P[b].round(4).tolist(), PAR[b]] for b in names}, **k); assert len(V) < 65536
    e['oP'] = add(np.round((V - lo) / (hi - lo) * 65535).astype(np.uint16).tobytes()); e['oN'] = add(np.round(N * 127).astype(np.int8).tobytes()); e['oU'] = add(U.astype(np.float32).tobytes()); e['oI'] = add(I.astype(np.uint8).tobytes()); e['oW'] = add(w.astype(np.uint8).tobytes()); e['oT'] = add(F.astype(np.uint16).tobytes()); e['tex'] = {q: [add(b), len(b), 'webp'] for q, b in tex.items()}; return e
HD['h_' + NAME] = entry(V, NN, UV, TR, W, dict(map=MAP, nrm=NRM, orm=ORM), hum=1, hair='h_' + NAME + '_h', mo={k: [add(i.tobytes()), add(d.tobytes()), len(i)] for k, (i, d) in mo.items()}); HD['h_' + NAME + '_h'] = entry(HV, HN, HU, HF, HW, dict(map=HMAP), hum=2)
h = json.dumps(HD, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); z = gzip.compress(struct.pack('<I', len(h)) + h + bytes(blob), 9); open(OUT, 'wb').write(z); say('done', OUT, len(z) // 1000, 'KB')
if CACHE: im1.resize((1024, 1024)).save(f'{CACHE}/{NAME}-map.png'); im2.resize((1024, 1024)).save(f'{CACHE}/{NAME}-nrm.png'); hi_.save(f'{CACHE}/{NAME}-hair.png')
