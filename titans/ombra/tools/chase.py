# Sounds of Brimstone, the night chase: an uncorked V8, tyres that howl, and a city that breaks.
#   python3 -I chase.py <folder of recordings> <outdir> [names]
# The engine is made here from its own firing order. Cars recorded in the SYNERGY Sounds packs licensed to this project's owner sit under some of it as one layer of
# the mix. Those raw files are not in the repository, may not be redistributed, and are not covered by any open licence.
import os
_j = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'jets.py'); _t = open(_j).read(); exec(compile(_t[:_t.index("\ndef J(n):")].replace('os.path.abspath(__file__)', repr(_j), 1), 'jets', 'exec'))
BANK = [0, 1, 1, 0, 1, 0, 0, 1]   # a cross-plane crank fires left, right, right, left, right, left, left, right: that uneven pairing is the whole growl
def v8(rpm, d, load=1., s=1):
    # each firing is a slug of gas let go into an open pipe; the pipe rings, the next slug lands on top of it, and the metal is driven well past clean
    r = R(s); cyc = 120 / rpm; k = max(1, round(d / cyc)); cyc = d / k; n = int(d * SR); P = [np.zeros(n * 2) for _ in (0, 1)]; w = min(.0062, cyc / 14); size = r.uniform(.86, 1.14, 8); late = r.uniform(-.012, .012, 8)
    for c in range(2 * k):
        for i, b in enumerate(BANK):
            t = (c + (i + late[i] + r.uniform(-.006, .006)) / 8) * cyc; m = int(w * 3 * SR); q = np.arange(m) / (w * SR); a = q * np.exp(1 - q * 2.2) * 2 - .55 * np.exp(-((q - 1.3) / .5) ** 2); a += r.normal(size=m) * np.exp(-q * 2.6) * (.20 + .34 * load); put(P[b], a, t, size[i] * r.uniform(.86, 1.1))
    out = []
    for b, L in ((0, 1.52), (1, 1.68)):   # two banks, two lengths of pipe
        x = P[b]; D = int(2 * L / 520 * SR); y = x.copy()
        for g in range(1, 7): y[D * g:] += (-.58) ** g * x[:-D * g]
        y = y[n:n * 2]; lo = filt(np.r_[y, y], 'low', 150, 2)[n:]; md = filt(filt(np.r_[y, y], 'high', 120, 2), 'low', 1500, 2)[n:]; hi = filt(np.r_[y, y], 'high', 1300, 2)[n:]; q = 1.5 + 2.6 * load
        out.append(1.15 * np.tanh(nm(lo) * q) + 1.1 * np.tanh(nm(md) * q * 1.5) + (.30 + .55 * load) * np.tanh(nm(hi) * q * 1.2))
    return np.stack([out[0] + .45 * out[1], out[1] + .45 * out[0]])
def pop(r, d=.5, big=1.):   # raw fuel going off in the pipe
    b = np.zeros(int(d * SR)); put(b, shape(nwave(.0024), 2, 3), 0, 1.0); put(b, noise(r, .09, 250, 7000) * np.exp(-T(.09) * 46), 0, .8 * big); put(b, thump(150, 46, .22, 17), .001, .9 * big); put(b, noise(r, d * .8, 120, 1600) * np.exp(-T(d * .8) * 13), .004, .45); return np.tanh(b * 2.4)
def howl(r, d, f, wob=.05, hard=2.2):   # rubber letting go and grabbing again hundreds of times a second, on a wet road: a chord with dirt in it
    t = T(d); n = len(t); g = lambda k, a: 1 + a * np.interp(t, np.linspace(0, d, k), r.normal(size=k)); x = np.zeros(n)
    for m, a in ((1, 1.), (1.26, .7), (1.52, .55), (2.03, .5), (3.1, .22)): x += a * np.sin(2 * pi_ * np.cumsum(f * m * g(int(d * 14) + 2, wob)) / SR + r.uniform(0, 6)) * (.65 + .35 * g(int(d * 40) + 2, .5))
    return nm(np.tanh(nm(x) * hard) + .42 * noise(r, d, 900, 6500) * (.7 + .3 * g(int(d * 60) + 2, .5)) + .5 * noise(r, d, 90, 500))
def glasses(r, d, n, lo=2300, hi=9500):
    b = np.zeros(int(d * SR))
    for _ in range(n): f = r.uniform(lo, hi); q = T(r.uniform(.05, .3)); put(b, sum(np.sin(2 * pi_ * f * m * q) * a for m, a in ((1, 1), (1.51, .6), (2.3, .3))) * np.exp(-q * r.uniform(18, 60)), r.exponential(d * .16), r.uniform(.05, .4))
    return nm(b)
def sheet_(r, d, f=170):   # a panel folding
    t = T(d); x = sum(np.sin(2 * pi_ * f * m * t * (1 + .05 * np.exp(-t * 9)) + r.uniform(0, 6)) * np.exp(-t * (3 + 2.2 * m)) / m ** .55 for m in (1, 1.41, 2.09, 2.86, 4.1, 5.7)); return nm(np.tanh(nm(x) * 2.6) + crackle(r, d, 80, 300, 6000, .006)[:len(t)] * np.exp(-t * 4) * .9)
REV = dict(v8a=(780, .35), v8b=(1900, 1.), v8c=(3400, 1.), v8d=(5600, 1.), v8o=(2900, .30))
def J(n):
    k = n.rstrip('0123456789'); i = int(n[len(k):] or 1); s = 8100 + i * 7 + sum(map(ord, k)); r = R(s)
    if n in REV:
        rpm, ld = REV[n]; d = {'v8a': 3.2, 'v8b': 2.4, 'v8c': 2.0, 'v8d': 1.8, 'v8o': 2.6}[n]; x = v8(rpm, d, ld, s)
        x += .22 * np.stack([nm(filt(longcut('Sportscar Speeding', 1 + c * .3, d, 1.0), 'high', 700))[:x.shape[1]] for c in (0, 1)]) * (n in ('v8c', 'v8d')); m = x.shape[1]; t = np.arange(m) / m; x *= 1 + .10 * np.sin(2 * pi_ * t * 2) * (n == 'v8a')
        x += .30 * whine(m / SR, [(round(rpm / 60 * q * d) / d, a) for q, a in ((11, 1), (22, .4))], 0, s)[:m] * ld * (n != 'v8a')   # the gear on the blower
        if n == 'v8o':   # foot off: the pipes spit
            for t0 in (.15, .52, .66, 1.18, 1.75, 1.88, 2.2): q = pop(R(s + int(t0 * 99)), .3, .7) * r.uniform(.4, 1.1); [put(x[c], q, t0 + c * .004, 1.4) for c in (0, 1)]
        return save(n, np.tanh(nm(x) * 1.9), loop=True)
    if n == 'v8start': d = 3.4; b = np.zeros((2, int(d * SR))); g = rec('Sportscar Cold Start'); q = nm(g[:int(1.0 * SR)]); [put(b[c], q, 0, .5) for c in (0, 1)]; [put(b[c], v8(rp, L, 1, s + j)[c] * np.exp(-T(L)[:int(L * SR)] * .3), t0, a) for j, (rp, t0, L, a) in enumerate(((700, .78, .35, .7), (1700, 1.0, .5, 1.), (3000, 1.35, .4, 1.1), (4300, 1.65, .5, 1.2), (2600, 2.1, .4, .8), (1300, 2.45, .8, .6))) for c in (0, 1)]; [put(b[c], pop(r, .5), t0, .9) for t0 in (2.12, 2.31, 2.6) for c in (0, 1)]; return save(n, np.tanh(b * 1.5), 128)
    if k == 'bang': b = room(np.r_[pop(r, .5, 1.2), np.zeros(int(.4 * SR))], r, .5, 1.5, wet_lo=90, wet_hi=3200); return save(n, np.tanh(b * 1.6), 112)
    if k == 'slide': d = 2.6; x = np.stack([howl(R(s + c), d + .5, (330, 262)[i - 1]) for c in (0, 1)]); return save(n, loop(x), loop=True)
    if k == 'whip':   # the big turn: weight going over, the whole chassis groaning, tyres screaming up to a pitch and the back end slamming home
        d = 1.9; t = T(d); m = len(t); e = np.interp(t, (0, .12, .8, 1.35, d), (0, 1, .85, .25, 0)); f = np.interp(t, (0, .4, 1.3, d), (.72, 1.16, .92, .7)) * (1, .87, 1.12)[i - 1]; b = np.zeros((2, m))
        for c in (0, 1): h = howl(R(s + c), d * 1.4, 370, .04, 2.6); h = np.interp(np.cumsum(f), np.arange(len(h)), h); b[c] += h * e * .85
        gr = nm(np.tanh(3 * sum(np.sin(2 * pi_ * np.cumsum(q * (1 + .35 * np.sin(pi_ * t / d))) / SR) * a for q, a in ((58, 1), (87, .7), (131, .4))) * (1 + .6 * noise(r, d, 4, 22)[:m]))) * np.interp(t, (0, .25, 1, d), (0, 1, .5, 0)); sw = noise(r, d, 200, 1500)[:m] * np.interp(t, (0, .3, .7, 1.2), (0, 1, .5, 0)); b += gr * .75 + sw * .5; [put(b[c], thump(110, 32, .5, 8), 1.02, 1.1) for c in (0, 1)]; [put(b[c], sheet_(r, .5, 120), 1.03, .35) for c in (0, 1)]; return save(n, np.tanh(b * 1.5), 128)
    if k == 'wreck':   # two tonnes meeting two tonnes
        d = 3.0; b = np.zeros(int(d * SR)); put(b, thump(130, 26, 1.0, 5.5), 0, 1.5); put(b, noise(r, .16, 200, 8000) * np.exp(-T(.16) * 26), 0, 1.1); put(b, sheet_(r, 1.4, 150 + 40 * i), .006, 1.0); put(b, sheet_(r, 1.0, 260 + 30 * i), .16, .6); put(b, glasses(r, 1.8, 110), .03, .55); [put(b, sheet_(r, .5, r.uniform(200, 500)), r.uniform(.4, 1.5), r.uniform(.1, .35)) for _ in range(6)]; put(b, howl(r, .7, 520) * np.exp(-T(.7) * 3), .3, .25); return save(n, np.tanh(room(np.tanh(b * 1.7), r, .32, 1.7, wet_lo=60, wet_hi=2600) * 1.4), 128)
    if k == 'smash': d = 1.3; b = np.zeros(int(d * SR)); put(b, thump(170, 48, .35, 12), 0, .9); put(b, sheet_(r, .7, 330 + i * 60), 0, .7); put(b, crackle(r, .7, 120, 400, 7000, .005) * np.exp(-T(.7) * 5), 0, .9); put(b, glasses(r, .9, 40), .02, .5 if i == 2 else .2); return save(n, np.tanh(b * 1.8), 112)
    if n == 'downpour': d = 6.5; x = np.stack([.8 * tilt(R(s + c), d, .28) + .55 * crackle(R(s + 9 + c), d, 420, 900, 9000, .0014) + .35 * noise(R(s + 19 + c), d, 60, 420) for c in (0, 1)]); return save(n, loop(x, .5), loop=True, pk=.8)
    if n == 'spray': d = 3; return save(n, loop(np.stack([.8 * noise(R(s + c), d, 500, 7000) + .5 * noise(R(s + c + 5), d, 120, 700) for c in (0, 1)]), .4), loop=True, pk=.85)
    if n == 'eltrain':   # overhead, over the joints
        d = 4.0; b = np.zeros((2, int(d * SR))); [b.__setitem__(c, .5 * noise(R(s + c), d, 40, 300) + .22 * noise(R(s + c + 3), d, 1200, 5200)) for c in (0, 1)]; [put(b[c], stone(r, 1.6, .7), t0 + o, .8) for t0 in np.arange(.1, 3.8, .8) for o in (0, .11) for c in (0, 1)]; return save(n, loop(np.pad(b, ((0, 0), (0, 0))), .3), loop=True)
    if n == 'hornbig': d = 1.8; t = T(d); x = sum(a * np.sign(np.sin(2 * pi_ * f * t)) for f, a in ((185, 1), (233, .8), (311, .6))); x = nm(band(x, 120, 3200)) * np.interp(t, (0, .05, 1.4, d), (0, 1, .9, 0)); return save(n, room(np.tanh(x * 1.6), r, .4, 1.4), 96)
    if n == 'jack':   # the hauler folding up
        d = 6.0; b = np.zeros(int(d * SR)); put(b, howl(r, 2.6, 150, .06, 3) * np.interp(T(2.6), (0, .3, 2, 2.6), (0, 1, .8, 0)), 0, 1.0); [put(b, sheet_(r, 1.8, f), t0, 1.0) for f, t0 in ((70, .9), (95, 1.7), (60, 2.5), (120, 3.0))]; [put(b, thump(90, 20, 1.6, 3), t0, 1.4) for t0 in (1.7, 2.52)]; put(b, noise(r, 2.6, 60, 2400) * np.exp(-T(2.6) * 1.3), 2.5, .7); put(b, glasses(r, 2.4, 200), 2.5, .5); return save(n, np.tanh(room(np.tanh(b * 1.6), r, .5, 2.6, wet_lo=40, wet_hi=2200) * 1.3), 128)
    # --- the war, the quiet, and the long second. Most of these lean on the SYNERGY recordings for their weight and grit
    if n == 'hush':   # batteries and tyres on wet road, heard from inside
        d = 4.0; x = np.stack([nm(filt(longcut('Smooth Drive Away Inside Car', 1 + c * .4, d, .9), 'low', 900)) * .7 for c in (0, 1)]); m = x.shape[1]; x += .34 * whine(m / SR, [(300, 1), (600, .45), (1210, .20), (57, .8)], .001, s)[:m] + .16 * np.stack([noise(R(s + c), m / SR + .1, 700, 4200)[:m] for c in (0, 1)]); return save(n, loop(x, .4), loop=True, pk=.8)
    if n == 'evon': d = 1.6; t = T(d); f = 60 + 520 * swell(t, 0, 1.2); b = np.sin(2 * pi_ * np.cumsum(f) / SR) * np.interp(t, (0, .1, 1.1, d), (0, .7, .5, 0)) + .3 * np.sin(2 * pi_ * np.cumsum(f * 2.01) / SR) * np.interp(t, (0, .1, 1.1, d), (0, .7, .3, 0)); put(b, thump(80, 30, .5, 8), 0, 1.0); put(b, nm(cut('Trigger Ready', 0, .4))[:int(.4 * SR)], .02, .6); return save(n, room(b, r, .4, 1.0), 96)
    if n == 'latch': d = 1.5; b = np.zeros(int(d * SR)); put(b, nm(cut('Weapon Reload', 0, .7)), 0, .8); put(b, thump(150, 50, .3, 14), .02, 1.0); put(b, sheet_(r, .5, 540), .02, .5); [put(b, np.sin(2 * pi_ * 1760 * T(.07)) * np.exp(-T(.07) * 20), t0, .35) for t0 in (.55, .70, .85)]; return save(n, room(np.tanh(b * 1.4), r, .3, 1.0), 104)
    if n == 'scan': d = 1.2; t = T(d); b = np.sin(2 * pi_ * np.cumsum(420 + 260 * np.sin(2 * pi_ * 5 * t)) / SR) * np.exp(-t * 3) * .5 + np.sin(2 * pi_ * 98 * t) * np.exp(-t * 2.4) * .8 + noise(r, d, 1800, 7000)[:len(t)] * np.exp(-t * 9) * .4; return save(n, room(np.tanh(b * 2), r, .5, 1.4), 96)
    if k == 'inc':   # a shell on its way down
        d = 1.7; t = T(d); f = (2300, 1850)[i - 1] * np.exp(-t * (.62, .8)[i - 1]) + 60 * np.sin(2 * pi_ * 23 * t); e = np.interp(t, (0, .3, 1.55, d), (0, .25, 1, 0)); b = np.sin(2 * pi_ * np.cumsum(f) / SR) * e * .6 + noise(r, d, 700, 5200)[:len(t)] * e * .55 + filt(nm(longcut('Rocket Launch', .1, d, 1.2))[:len(t)], 'high', 300) * e * .5; return save(n, np.tanh(b * 1.5), 104)
    if k == 'shell':   # and the street it lands in
        d = 4.2; b = np.zeros(int(d * SR)); put(b, shape(nwave(.004), 2, 3), 0, 1.4); put(b, nm(cut('Tank Shot', 0, 2.4)), 0, 1.3); put(b, thump(96, 21, 1.9, 3.0), 0, 1.7); put(b, noise(r, 2.2, 60, 1900) * np.exp(-T(2.2) * 2.1), .01, .9); put(b, crackle(r, 2.6, 90, 300, 6000, .006) * np.exp(-T(2.6) * 1.5), .25, .6); [put(b, stone(r, 1.0, r.uniform(.5, 1)), r.uniform(.5, 2.2), r.uniform(.15, .5)) for _ in range(9)]; put(b, glasses(r, 2.2, 120), .1, .35); return save(n, np.tanh(room(np.tanh(b * 1.9), r, .45, 2.6, wet_lo=35, wet_hi=2600) * 1.4), 128)
    if n == 'charge':   # six kilos of it, under a trailer
        d = 6.0; b = np.zeros(int(d * SR)); put(b, shape(nwave(.006), 2, 3), 0, 1.5); put(b, nm(cut('Tank Shot', 0, 2.6)), 0, 1.4); put(b, nm(cut('Shots Rifle', 0, 1.0)), 0, .5); put(b, thump(120, 17, 3.2, 1.7), 0, 2.0); put(b, thump(70, 24, 2.0, 2.4), .19, 1.4); put(b, noise(r, 4.0, 45, 1500) * np.exp(-T(4.0) * 1.0), .02, 1.0); put(b, sheet_(r, 2.6, 88), .1, .9); [put(b, sheet_(r, .8, r.uniform(150, 420)), r.uniform(.8, 3.2), r.uniform(.15, .4)) for _ in range(9)]; put(b, glasses(r, 3, 260), .15, .5); return save(n, np.tanh(room(np.tanh(b * 1.8), r, .5, 3.4, wet_lo=30, wet_hi=2400) * 1.5), 160)
    if n == 'fall1':   # sixty metres of building changing its mind
        d = 8.0; t = T(d); m = len(t); gr = sum(np.sin(2 * pi_ * np.cumsum(f * (1 + .25 * noise(R(s + int(f)), d, .4, 3)[:m])) / SR) * a for f, a in ((31, 1), (47, .8), (73, .6), (118, .4))); b = np.tanh(nm(gr) * 3) * np.interp(t, (0, .6, 3.2, 4.2, d), (0, .8, 1, .2, 0)) * .9; put(b, noise(r, 4.4, 60, 1400) * swell(T(4.4), 0, 3.4), 0, .9); [put(b, stone(r, 1.6, r.uniform(.4, .9)), r.uniform(.3, 6.4), r.uniform(.25, .8)) for _ in range(44)]; [put(b, sheet_(r, 1.6, r.uniform(55, 130)), t0, .8) for t0 in (.5, 1.3, 2.2, 3.0)]; put(b, thump(72, 15, 3.4, 1.5), 3.5, 2.2); put(b, nm(cut('Tank Shot', 0, 2.6)), 3.5, 1.2); put(b, noise(r, 4.2, 40, 2200) * np.exp(-T(4.2) * .9), 3.5, 1.2); put(b, glasses(r, 4, 420), 3.45, .7); return save(n, np.tanh(room(np.tanh(b * 1.5), r, .5, 3.6, wet_lo=28, wet_hi=2200) * 1.4), 160)
    if n == 'slowIn':   # time letting go: everything sucked down an octave at a time, and one great soft blow under it
        d = 2.6; t = T(d); f = 38 + 380 * np.exp(-t * 3.4); b = np.tanh(2.4 * np.sin(2 * pi_ * np.cumsum(f) / SR)) * np.exp(-t * 1.3) * .8; put(b, thump(64, 19, 2.2, 1.9), 0, 1.6); g = nm(longcut('Sportscar Drive By', .8, 1.6, .7)); q = np.interp(np.cumsum(np.interp(np.arange(int(1.9 * SR)) / SR, (0, 1.9), (1., .22))), np.arange(len(g)), g); put(b, q * np.exp(-np.arange(len(q)) / SR * 1.4), 0, .55); return save(n, np.tanh(room(b, r, .6, 2.8, wet_lo=40, wet_hi=1800) * 1.4), 128)
    if n == 'slowOut': d = 1.1; t = T(d); e = swell(t, 0, .62) * (t < .64); b = noise(r, d, 200, 6000)[:len(t)] * e * .8 + np.sin(2 * pi_ * np.cumsum(50 + 900 * swell(t, 0, .64)) / SR) * e * .5; put(b, thump(130, 34, .42, 9), .63, 1.5); return save(n, np.tanh(room(b, r, .3, 1.2) * 1.4), 112)
    if n == 'warfar':   # streets away, all night
        d = 9.0; x = np.stack([.9 * nm(filt(longcut('Shooting In Distance', .2 + c * .5, d, .92), 'low', 1700)) + .55 * nm(filt(longcut('Urban War Rifles', .1 + c * .7, d, .8), 'low', 900)) + .3 * noise(R(s + c), d, 30, 160)[:int(d * SR)] for c in (0, 1)]); [put(x[c], nm(filt(thump(70, 22, 1.8, 2.6), 'low', 260)), t0 + c * .012, .9) for t0 in (.8, 2.9, 3.3, 6.1, 7.4) for c in (0, 1)]; return save(n, loop(x, .6), loop=True, pk=.85)
ALL = 'v8a v8b v8c v8d v8o v8start bang1 bang2 bang3 slide1 slide2 whip1 whip2 whip3 wreck1 wreck2 wreck3 smash1 smash2 smash3 downpour spray eltrain hornbig jack hush evon latch scan inc1 inc2 shell1 shell2 charge fall1 slowIn slowOut warfar'.split()
if __name__ == '__main__':
    os.makedirs(OUT_, exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        for q in ex.map(J, ONLY or ALL): print(q)
