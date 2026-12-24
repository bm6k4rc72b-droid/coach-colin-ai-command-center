# The guns, layered the way a film mixes them: a recorded crack on top, a made body and a sub-bass thump under it, machinery, then the place answering.
#   python3 -I guns.py <folder of recordings> <outdir> [names]
# The recordings are from the SYNERGY Sounds "Combat & Warfare" pack, licensed to this project's owner. They are only ever used here as layers
# inside these mixes. The raw files are not in the repository, may not be redistributed, and are not covered by any open licence.
import os, sys, subprocess
SRC, OUT_ = sys.argv[1], sys.argv[2]; ONLY = sys.argv[3:]; sys.argv = ['x', OUT_]
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sounds.py'); _s = open(_p).read(); exec(compile(_s[:_s.index("\nif __name__")].replace('os.path.abspath(__file__)', repr(_p)), 'ombra', 'exec'))
from scipy.signal import butter, sosfilt, resample_poly, stft
RAW = {}
def rec(n):   # a recording, mono, peak 1
    if n not in RAW: x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{n}.flac', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float); RAW[n] = x / np.abs(x).max()
    return RAW[n]
def cut(n, a, d, pitch=1., fo=.05, pre=.002):   # a piece of one, from its own onset, played faster or slower
    x = rec(n)[max(0, int((a - pre) * SR)):int((a + d) * SR)].copy()
    if pitch != 1: x = np.interp(np.arange(0, len(x) - 1, pitch), np.arange(len(x)), x)
    m = min(len(x) // 2, int(fo * SR)); x[-m:] *= np.linspace(1, 0, m) ** 1.5; k = int(.0008 * SR); x[:k] *= np.linspace(0, 1, k); return x / (np.abs(x).max() + 1e-9)
def filt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x)
def onset(n, k=0):   # the k-th hit in a recording
    x = rec(n); h = 220; e = np.sqrt(np.convolve(x ** 2, np.ones(h) / h, 'same'))[::h]; on = []; last = -99
    for i in range(3, len(e)):
        if e[i] > .22 * e.max() and e[i] > 2.4 * e[max(0, i - 4):i].min() + 1e-6 and i - last > 11: on.append(max(0, (i - 2) * h / SR)); last = i
    s = int(on[k] * SR); w = np.abs(x[s:s + int(.03 * SR)]); return on[k] + np.argmax(w > .35 * w.max()) / SR - .0015
def shape(x, attack=1.6, k=2.2):   # drive it, and push the first few milliseconds forward
    e = np.exp(-np.arange(len(x)) / (.012 * SR)); return np.tanh(x * (1 + attack * e) * k) / np.tanh(k)
def thump(f0, f1, d, dec): return sweep(f0, f1, 26, d) * np.exp(-T(d) * dec)
def crackle_(r, L, k):   # powder still burning: torn, uneven noise under the blast
    x = noise(r, L, 180, 6500); e = np.interp(np.arange(len(x)), np.arange(0, len(x) + 400, 400), r.uniform(.25, 1, len(x) // 400 + 2)); return x * e * np.exp(-T(L)[:len(x)] * k)
def nwave(ms=.0011): n = int(ms * SR); return np.r_[np.linspace(1, -1, n), np.zeros(int(.0006 * SR)), -.35 * np.linspace(1, -1, n)]   # the shock itself, too short to be a note
def bands(b):   # three bands, each driven on its own, so the thump never eats the crack
    lo = filt(b, 'low', 170, 3); hi = filt(b, 'high', 2100, 2); md = b - lo - hi; n = lambda x: x / (np.abs(x).max() + 1e-9); return 1.15 * np.tanh(n(lo) * 2.2) + 1.0 * np.tanh(n(md) * 3.4) + .85 * np.tanh(n(hi) * 3.0)
def gun(s, crack, body, sub, d=.75, width=.12, mech=.2, drive=2.0, roar=.5, dec=11):   # crack, body: [(recording, hit, seconds, pitch, gain)]; sub: (from, to, decay, gain)
    r = R(s); b = np.zeros(int(d * SR))
    for n, k, L, p, g in crack: put(b, filt(cut(n, onset(n, k), L, p * r.uniform(.98, 1.02)), 'high', 240), 0, g)
    for n, k, L, p, g in body: put(b, filt(cut(n, onset(n, k), L, p * r.uniform(.98, 1.02)), 'low', 2600), .0006, g)
    L = min(d * .92, 1.4); put(b, thump(sub[0], sub[1], .5, sub[2]), .001, sub[3] * 1.3); put(b, thump(sub[0] * .55, sub[1] * .72, min(.9, d * .8), sub[2] * .55), .014, sub[3] * .75); put(b, noise(r, .006, 2800, 15500), 0, .9); put(b, nwave(), 0, 1.5); put(b, tilt(r, .35, .7) * np.exp(-T(.35) * 13), .001, .6 * sub[3]); put(b, crackle_(r, L, dec), .003, roar)
    x = filt(b, 'band', [420, 3000]); q = np.zeros(len(b)); [put(q, x[:int(.09 * SR)] * np.exp(-T(.09) * 30), a, h) for a, h in ((.021, .30), (.037, .22), (.061, .15))]; b = bands(b + q); b = shape(b / np.abs(b).max(), 1.5, drive)
    if mech: click(b, r, .030, 2400, mech * .5); click(b, r, .058, 3300, mech * .4)
    w = np.stack([noise(r, d, 300, 7000) * np.exp(-T(d) * 22) for _ in (0, 1)]) * width; y = np.stack([b, b]); n = min(y.shape[1], w.shape[1]); y[:, :n] += w[:, :n]; return y * np.exp(-np.maximum(0, np.arange(y.shape[1]) / SR - d * .55) * 9)
def tail(s, d, src, wet, echoes, lo, hi, dec, rumble):   # only what comes back
    r = R(s); n = int(d * SR); y = np.zeros((2, n))
    for c in (0, 1):
        for nm, k, a, L, g in src: x = filt(cut(nm, onset(nm, k) + a, L, r.uniform(.94, 1.04), .3), 'band', [lo, hi]); q = np.zeros(n); put(q, x * (1 - np.exp(-np.arange(len(x)) / (.018 * SR))), .012 + .006 * c, g); y[c] += q[:n]
        z = np.zeros(n); imp = band(np.r_[noise(r, .05, 120, 4200) * np.exp(-T(.05) * 60), np.zeros(int(.2 * SR))], lo, hi)
        for at, g in echoes: a = at * r.uniform(.95, 1.05) + .004 * c; put(z, band(imp, lo, max(500, hi / (1 + 1.4 * a))), a, g * r.uniform(.8, 1.2))
        y[c] += z * wet; t = T(d); y[c] += band(r.normal(size=n), lo, hi * .7) * .05 * np.exp(-t * dec) * (1 - np.exp(-t * 26)); y[c] += tilt(r, d, .85)[:n] * np.exp(-t * dec * .8) * (1 - np.exp(-t * 12)) * rumble
    return y
F = 'Shots Rifle'; AR = 'Rounds Of Assault Rifle'; LM = 'WWII Light Machine Gun'; SR_ = 'Sharp Rifle Shot'; ONE = 'Single Gun Shot'; HG = 'Single Handgun Shot'; SI = 'Single Shot'; SN = 'Sniper Shot'; TK = 'Tank Shot'; FL = 'Signle Shot Flat'; RV = 'Revolver Shooting Range Double'
def J(n):
    k = n.rstrip('0123456789'); i = int(n[len(k):] or 1); s = 700 + i + sum(map(ord, k)); r = R(s)
    if k == 'gAR': return save(n, gun(s, [(AR, i - 1, .11, 1.0, 1.), (F, i % 4, .07, 1.04, .7)], [(SR_, 0, .30, .96, .9), (ONE, 0, .26, 1.1, .6)], (190, 44, 11, 1.5), .80, drive=2.9, roar=.75, dec=12), 144, pk=.98)
    if k == 'gBR': return save(n, gun(s, [(SN, 0, .22, 1.02, 1.), (SR_, 0, .20, 1.0, .8)], [(ONE, 0, .40, .86, 1.), (SI, 0, .4, .9, .7)], (150, 34, 8, 1.8), 1.1, drive=3.1, roar=.85, dec=8.5), 144, pk=.98)
    if k == 'gSN': return save(n, gun(s, [(SN, 0, .40, .86, 1.), (SR_, 0, .30, .84, .8), (FL, 0, .25, .9, .5)], [(ONE, 0, .7, .66, 1.1), (TK, 0, .5, .8, .8)], (130, 24, 4.6, 2.4), 2.0, .20, drive=3.4, roar=1.1, dec=4.6), 160, pk=.985)
    if k == 'gSG': return save(n, gun(s, [(FL, 0, .3, .84, 1.), (HG, 0, .2, .75, .7), (AR, 1, .1, .7, .5)], [(ONE, 0, .6, .72, 1.2), (TK, 0, .4, .92, .6)], (140, 28, 5.8, 2.2), 1.5, .22, drive=3.4, roar=1.05, dec=6), 152, pk=.985)
    if k == 'gPS': return save(n, gun(s, [(HG, 0, .16, 1.08, 1.), (RV, i - 1, .10, 1.15, .5)], [(HG, 0, .22, .96, .8), (SI, 0, .2, 1.15, .4)], (230, 54, 14, 1.3), .66, .12, drive=2.7, roar=.65, dec=14), 128, pk=.97)
    if k == 'gRV': return save(n, gun(s, [(RV, i - 1, .34, .92, 1.), (HG, 0, .3, .82, .8)], [(ONE, 0, .5, .8, 1.), (SI, 0, .4, .8, .7)], (160, 32, 7, 2.0), 1.3, .19, drive=3.3, roar=.95, dec=7), 144, pk=.985)
    if k == 'gSD':   # a can on it: the air is taken out, the machine is left
        b = np.zeros(int(.42 * SR)); put(b, filt(cut(AR, onset(AR, i), .16, .92), 'low', 1500, 4), 0, 1.); put(b, thump(210, 70, .22, 26), 0, .7); put(b, noise(r, .11, 500, 5200) * np.exp(-T(.11) * 44), .001, .42); q = filt(cut('Rifle Reload', onset('Rifle Reload', 0), .07, 1.25), 'high', 900); put(b, q, .024, .30); put(b, q[::-1] * .6, .058, .16); return save(n, room(np.tanh(b * 1.5), r, .06, .5), 120, pk=.72)
    if k == 'gFO':   # somebody else's, further off
        nm = (LM, AR, F)[i - 1]; return save(n, gun(s, [(nm, i, .10, .95, .8)], [(SR_, 0, .3, .9, 1.), (ONE, 0, .3, 1., .8)], (170, 42, 10, 1.4), .75, .16, drive=2.4, roar=.7, dec=11) , 120, pk=.96)
    if k == 'gMech':   # bolt, spring and buffer, close to the ear
        a = 'Rifle Reload' if i < 3 else 'Weapon Reload'; b = np.zeros(int(.16 * SR)); put(b, filt(cut(a, onset(a, 0), .05, 1.3 + .1 * i), 'high', 700), 0, .8); put(b, filt(cut(a, onset(a, 1), .06, 1.15 + .08 * i), 'high', 500), .038, 1.); put(b, ring_(r, 3100 + 300 * i, .10, (1, 1.7, 2.6), 46), .040, .22); return save(n, b, 96, pk=.8, fade=.03)
    if k == 'tOut': return save(n, tail(s, 3.4, [(SR_, 0, .05, 1.5, .5), ('Sniper Shot Echo', 0, .05, 1.2, .5)], .8, [(.11, .5), (.24, .55), (.42, .45), (.68, .34), (1.05, .24), (1.6, .15), (2.2, .08)], 70, 2600, 1.7, .30), 112, pk=.80, fade=.5)
    if k == 'tCity': return save(n, tail(s, 4.0, [('Sniper Shot Echo', 0, .04, 1.3, .8), ('Urban War Rifles', i, .0, .5, .25)], 1.3, [(.045, .8), (.075, .7), (.115, .75), (.16, .6), (.22, .62), (.31, .5), (.40, .48), (.53, .38), (.71, .32), (.95, .26), (1.3, .18), (1.8, .11), (2.5, .06)], 90, 3800, 1.5, .26), 120, pk=.84, fade=.6)
    if k == 'tIn': return save(n, tail(s, 1.5, [(FL, 0, .03, .8, .7)], 1.2, [(.011, .9), (.019, .8), (.031, .8), (.046, .7), (.066, .6), (.09, .5), (.13, .4), (.19, .28), (.27, .18)], 110, 5200, 5., .16), 112, pk=.80, fade=.3)
    if k == 'rel': a, L = (('Weapon Reload', .36), ('Rifle Reload', .30), ('Weapon Reload', .52))[i - 1]; q = onset(a, (0, 0, 2)[i - 1]); b = np.zeros(int((L + .14) * SR)); put(b, cut(a, q, L, 1., .06), 0, 1.); (put(b, thump(180, 80, .1, 40), 0, .35), click(b, r, .006, 1800, .25)); return save(n, room(b, r, .05, .4), 112, pk=(.7, .8, .85)[i - 1], fade=.05)
    if k == 'case': b = cut('Shotgun Shells Falling', onset('Shotgun Shells Falling', i - 1), .34, 1.35 + .1 * i, .12); return save(n, filt(b, 'high', 1500), 96, pk=.55, fade=.06)
    if k == 'dry': b = np.zeros(int(.14 * SR)); put(b, cut('Trigger Ready', onset('Trigger Ready', 1), .09, 1.1), 0, 1.); return save(n, b, 96, pk=.6, fade=.03)
    if k == 'war':   # a fight three streets away
        a = (('Shooting In Distance', 0, 3.1), ('Urban War Rifles', 0, 4.2), ('Revolver Shot Far Off', 0, 1.1))[i - 1]; x = filt(cut(a[0], onset(a[0], a[1]), a[2], .92, .4), 'low', 1700); return save(n, room(x, r, .5, 2.4), 104, pk=.7, fade=.6)
    if k == 'rocket': d = 2.6; b = np.zeros(int(d * SR)); put(b, cut('Rocket Launch', onset('Rocket Launch'), 2.4, .86, .7), 0, 1.); put(b, thump(120, 28, 1.2, 4), 0, 1.5); put(b, tilt(r, 2.2, .7) * np.exp(-T(2.2) * 1.8), .02, .7); return save(n, room(np.tanh(b * 1.5), r, .32, 2.4), 128)
    if k == 'boom': d = 3.6; b = np.zeros(int(d * SR)); put(b, cut(TK, onset(TK), 1.5, .62, .5), 0, 1.2); put(b, cut(FL, onset(FL), 1.0, .5, .4), .004, .7); put(b, thump(110, 23, 2.4, 1.9), 0, 2.0); put(b, thump(80, 20, 1.6, 2.6), .11 + .04 * i, 1.1); t = T(3.2); put(b, tilt(r, 3.2, .8) * np.exp(-t * 1.25) * (1 - np.exp(-t * 14)), .02, 1.2); put(b, crackle(r, 1.6, 120, 700, 9000), .18, .22); return save(n, room(np.tanh(b * 1.35), r, .45, 3.), 136)
ALL_ = [f'{k}{i}' for k, c in (('gAR', 4), ('gBR', 2), ('gSN', 2), ('gSG', 2), ('gPS', 2), ('gRV', 2), ('gSD', 3), ('gFO', 3), ('gMech', 3), ('tOut', 2), ('tCity', 3), ('tIn', 2), ('rel', 3), ('case', 2), ('war', 3), ('boom', 2)) for i in range(1, c + 1)] + ['rocket', 'dry']
if __name__ == '__main__':
    os.makedirs(OUT_, exist_ok=True)
    with ProcessPoolExecutor(4) as P: [print(*q) for q in P.map(J, [a for a in ALL_ if not ONLY or a.startswith(tuple(ONLY))])]
