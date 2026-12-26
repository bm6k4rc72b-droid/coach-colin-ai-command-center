# Jets, the warship and the pulse, layered in four passes the way a film mixes them: a recorded engine for the grit, a made body, a sub-bass floor, then the air answering.
#   python3 -I jets.py <folder of recordings> <outdir> [names]
# The recordings are from the SYNERGY Sounds packs licensed to this project's owner (Cinematic Cars, Combat & Warfare, Dark Horror). They are only ever used here as
# layers inside these mixes. The raw files are not in the repository, may not be redistributed, and are not covered by any open licence.
import os, sys
_g = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'guns.py'); _t = open(_g).read(); exec(compile(_t[:_t.index("\nF = 'Shots Rifle'")].replace('os.path.abspath(__file__)', repr(_g), 1), 'guns', 'exec'))
nm = lambda x: x / (np.abs(x).max() + 1e-9)
def longcut(n, a, d, pitch=1.):   # a steady stretch of a recording, looped over itself until it is long enough
    x = rec(n)[int(a * SR):]; x = np.interp(np.arange(0, len(x) - 1, pitch), np.arange(len(x)), x); e = np.sqrt(np.convolve(x ** 2, np.ones(4000) / 4000, 'same')) + .02; x = x / e; n_ = int(d * SR)
    while len(x) < n_: m = min(len(x) // 3, 9000); w = np.linspace(0, 1, m); x = np.r_[x[:-m], x[-m:] * np.sqrt(1 - w) + x[:m] * np.sqrt(w), x[m:]]
    return nm(x[:n_])
def tear(r, d, rate=95, lo=160, hi=5200):   # what a very fast jet does to the air: sharp one-sided slaps, dozens a second, never even
    n = int(d * SR); x = np.zeros(n); t = 0
    while t < d: k = int(r.uniform(.0016, .0052) * SR); q = np.linspace(1, -.35, k) ** 3; put(x, q, t, r.uniform(.2, 1) ** 1.6); t += r.exponential(1 / rate) + .001
    return nm(band(x, lo, hi))
def whine(d, fs, wob=.003, s=1):   # the fan and the turbine: a chord nobody would write, a little unsteady
    r = R(s); t = T(d); w = 1 + wob * np.sin(2 * pi_ * t / d * 3) + wob * .6 * np.sin(2 * pi_ * t / d * 7); return nm(sum(a * np.sin(2 * pi_ * np.cumsum(f * w) / SR + r.uniform(0, 6)) for f, a in fs))
pi_ = np.pi
def swell(t, a, b): return np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1))
def two(f): return np.stack([f(0), f(1)])
def J(n):
    k = n.rstrip('0123456789'); i = int(n[len(k):] or 1); s = 4100 + i * 7 + sum(map(ord, k)); r = R(s)
    if k == 'jetIn':   # loop: the engine under you, held at cruise
        d = 5.; y = two(lambda c: .95 * tilt(R(s + c), d, .55) + .55 * noise(R(s + 9 + c), d, 90, 900) + .50 * filt(longcut('Sportscar Speeding', 1.2, d, .52 + .02 * c), 'low', 1500) + .16 * filt(longcut('Speeding Ferrari', 1.0, d, .8), 'high', 900) + .20 * whine(d, [(612, 1), (1224.8, .5), (1873, .34), (3410, .24), (5120, .12)], .004, s) + .22 * noise(R(s + 20 + c), d, 2500, 9000)); return save(n, loop(np.tanh(y * 1.3), .6), loop=True, pk=.8)
    if k == 'jetAb':   # loop: reheat. Mostly torn air and a floor you feel
        d = 5.; t = T(d); y = two(lambda c: 1.15 * tear(R(s + c), d, 120) + .95 * tilt(R(s + 3 + c), d, .8) + .8 * noise(R(s + 5 + c), d, 28, 120) + .55 * filt(longcut('Rocket Launch', .5, d, .7 + .04 * c), 'low', 2600) + .30 * filt(longcut('Sportscar Around the Corner', .8, d, .42), 'low', 1800)); return save(n, loop(np.tanh(y * 2.1), .6), loop=True, pk=.92)
    if k == 'jetAir':   # loop: the wind tearing round the canopy
        d = 4.; y = two(lambda c: noise(R(s + c), d, 500, 7000) * (1 + .3 * band(R(s + 8 + c).normal(size=int(d * SR)), .5, 6) * 9) + .25 * whine(d, [(880, .4), (1320, .3)], .02, s)); return save(n, loop(np.tanh(y), .5), loop=True, pk=.6)
    if k == 'abOn':   # the burner lights: a cough, a slap in the back, then the roar opens
        d = 2.6; t = T(d); b = np.zeros(int(d * SR)); put(b, filt(cut('Sportscar Cold Start', .9, .5, .7), 'low', 2400), 0, .5); put(b, thump(130, 22, 1.2, 3.2), .10, 1.9); put(b, nwave(.004), .10, 1.4); put(b, filt(cut('Tank Shot', onset('Tank Shot'), .8, .62, .3), 'low', 1600), .10, 1.2); put(b, tear(r, d - .12, 110) * swell(T(d - .12), 0, .25) * np.exp(-T(d - .12) * 1.1), .12, 1.0); put(b, tilt(r, d - .1, .7) * np.exp(-T(d - .1) * 1.3), .1, 1.1); return save(n, room(np.tanh(b * 1.6), r, .3, 2.), 144, pk=.97, fade=.6)
    if k == 'sonic':   # two shocks, a breath apart, and the sky rolling after them
        d = 4.5; b = np.zeros(int(d * SR))
        for at, g in ((.02, 1.), (.165, .86)): put(b, nwave(.006), at, 2.2 * g); put(b, thump(105, 17, 1.6, 2.6), at, 2.0 * g); put(b, filt(cut('Tank Shot', onset('Tank Shot'), .5, .75, .2), 'high', 200), at, .8 * g)
        put(b, tilt(r, d - .2, .95) * np.exp(-T(d - .2) * 1.0) * (1 + 6 * np.abs(band(r.normal(size=int((d - .2) * SR)), .8, 5))), .2, .9); return save(n, room(np.tanh(b * 1.7), r, .8, 3.4), 144, pk=.98, fade=1.)
    if k == 'flyby':   # it is there before you hear it
        d = (6.2, 5.2, 4.4)[i - 1]; m = (2.5, 1.9, 1.5)[i - 1]; t = T(d); u = t - m; v = (3.4, 4.5, 6)[i - 1]; dist = np.sqrt(.35 + (u * v / 3) ** 2); g = 1 / (dist * 1.7) ** 1.35; g = g / g.max(); dop = 1 - .30 * np.tanh(u * v * .8); ap = np.clip(.5 - u * v * .5, 0, 1); rc = 1 - ap
        def ch(c):
            wh = np.sin(2 * pi_ * np.cumsum(1750 * dop + 30 * np.sin(t * 9)) / SR) * .5 + np.sin(2 * pi_ * np.cumsum(2630 * dop) / SR) * .3; roar_ = tear(R(s + c), d, 130); low = tilt(R(s + 4 + c), d, .8); hiss = noise(R(s + 7 + c), d, 900, 9000); pan = np.clip(.5 + (.5 if c else -.5) * np.tanh(u * v), .12, 1)
            return g ** .8 * pan * (ap * (.35 * wh + .55 * hiss) + rc * 1.35 * roar_ + .9 * low * (.4 + rc)) + .25 * low * swell(t, 0, m) * np.exp(-np.maximum(0, u) * .55)
        y = two(ch); z = np.zeros(int(d * SR)); nme = ('Sportscar Drive By', 'Styled Car Pass By', 'Sportscar Speeding')[i - 1]; q = rec(nme); q = np.interp(np.arange(0, len(q) - 1, .66), np.arange(len(q)), q); pk = np.argmax(np.convolve(q ** 2, np.ones(3000), 'same')) / SR; put(z, q[int(max(0, pk - m) * SR):], max(0, m - pk), .55); put(z, thump(80, 20, 1.6, 2.2), m, 1.0); y += filt(z, 'low', 2800); return save(n, np.tanh(y * 2.1), 144, pk=.97, fade=1.)
    if k == 'pulse':   # the EMP: everything is sucked out of the room, one white crack, then every machine dies at its own speed
        d = 4.6; b = np.zeros((2, int(d * SR))); up = T(.62); x = sat(np.sin(2 * pi_ * np.cumsum(180 * 2 ** (up / .62 * 4.2)) / SR) * (up / .62) ** 2.2 + .5 * noise(r, .62, 900, 9000) * (up / .62) ** 3)
        sc = cut('High Scream Right', .1, .6, .55)[::-1]
        for c in (0, 1):
            put(b[c], x, 0, .55); put(b[c], filt(sc, 'band', [300, 3200]), .12, .28); at = .66; put(b[c], nwave(.003), at, 2.4); put(b[c], noise(R(s + c), .07, 1500, 16000) * np.exp(-T(.07) * 60), at, 1.6); put(b[c], thump(160, 19, 2.4, 1.7), at, 2.1); put(b[c], filt(cut('Tank Shot', onset('Tank Shot'), .9, .5, .3), 'low', 900), at, 1.3)
            for f, a, L in ((2200, .3, 1.5), (930, .34, 2.1), (410, .4, 2.6), (118, .5, 3.1), (5100, .14, .9)): q = T(L); put(b[c], np.sign(np.sin(2 * pi_ * np.cumsum(f * (1 + .01 * c) * np.exp(-q * 2.6 / L * 1.5)) / SR)) * np.exp(-q * 1.6 / L * 1.6) * a * .55, at + .05)
            q = crackle(R(s + 40 + c), 2.4, 70, 1500, 14000, .0012) * np.exp(-T(2.4)[:int(2.4 * SR)] * 1.6); put(b[c], q, at + .05, .5)
        return save(n, np.tanh(b * 1.5), 152, pk=.98, fade=.8)
    if k == 'reboot': d = 1.6; b = np.zeros(int(d * SR)); [put(b, np.sin(2 * pi_ * f * T(.09)) * np.hanning(int(round(.09 * SR))), a, .5) for f, a in ((660, .55), (990, .72), (1320, .89), (1980, 1.06))]; q = T(.8); put(b, np.sin(2 * pi_ * np.cumsum(60 + 420 * (q / .8) ** 2) / SR) * np.hanning(len(q)), 0, .55); put(b, crackle(r, .4, 60, 2000, 12000), .05, .25); return save(n, b, 96, pk=.6)
    if k == 'msl':   # off the rail
        d = 3.4; b = np.zeros(int(d * SR)); put(b, filt(cut('Rocket Launch', onset('Rocket Launch'), 2.6, .92, .8), 'high', 90), .05, 1.2); put(b, thump(120, 28, .8, 5), .05, 1.5); put(b, tear(r, 2.6, 150, 260, 7000) * np.exp(-T(2.6) * 1.5) * swell(T(2.6), 0, .08), .06, 1.1); put(b, np.sin(2 * pi_ * np.cumsum(1500 * np.exp(-T(2.) * .9)) / SR) * np.exp(-T(2.) * 2.2), .08, .22); click(b, r, .0, 2100, .5); return save(n, room(np.tanh(b * 1.9), r, .25, 2.), 136, pk=.96, fade=.7)
    if k == 'flare': d = 1.7; b = np.zeros(int(d * SR)); [put(b, np.tanh(thump(300, 90, .12, 30) + noise(r, .12, 500, 8000) * np.exp(-T(.12) * 40)), .16 * j, .9) for j in range(4)]; put(b, noise(r, 1.5, 2200, 12000) * np.exp(-T(1.5) * 2.2), .02, .45); return save(n, b, 112, pk=.8, fade=.5)
    if k == 'jgun':   # loop: a rotary cannon is not shots, it is a torn sheet with a note in it
        d = .72; rate = 100 / .72 * .72; b = np.zeros((2, int(round((d + .2) * SR)))); c0 = filt(cut('Rounds Of Assault Rifle', onset('Rounds Of Assault Rifle', 1), .05, .74), 'high', 160); m = int(72)
        for j in range(m): a = j * d / m; [put(b[c], c0, a + r.uniform(0, .0006), r.uniform(.8, 1.1)) for c in (0, 1)]; [put(b[c], thump(120, 60, .03, 60), a, .9) for c in (0, 1)]
        N = int(round(d * SR)); y = b[:, :N].copy(); y[:, :b.shape[1] - N] += b[:, N:]; w = np.sin(2 * pi_ * 100 * T(d)[:N]) * .35; return save(n, np.tanh((nm(y) + w) * 2.4), loop=True, pk=.9)
    if k == 'jgunEnd': d = 1.3; b = np.zeros(int(d * SR)); q = T(.7); put(b, np.sign(np.sin(2 * pi_ * np.cumsum(100 * np.exp(-q * 2.4)) / SR)) * np.exp(-q * 5), 0, .5); put(b, filt(cut('Urban War Rifles', .4, 1., .8, .5), 'low', 1800), 0, .5); put(b, tilt(r, 1.2, .8) * np.exp(-T(1.2) * 4), 0, .8); return save(n, b, 112, pk=.75, fade=.4)
    if k == 'seek': d = 1.; t = T(d); x = np.sin(2 * pi_ * 700 * t) * .5 + np.sign(np.sin(2 * pi_ * 350 * t)) * .16 + np.sin(2 * pi_ * 46 * t) * np.sin(2 * pi_ * 700 * t) * .6; return save(n, x, loop=True, pk=.5)
    if k == 'rwr': d = 1.; t = T(d); g = (np.sin(2 * pi_ * 8 * t) > 0) * 1.; x = np.sin(2 * pi_ * (1150 + 330 * (np.sin(2 * pi_ * 4 * t) > 0)) * t) * np.convolve(g, np.ones(60) / 60, 'same'); return save(n, x, loop=True, pk=.5)
    if k == 'scrape': d = 1.1; b = np.zeros(int(d * SR)); put(b, crackle(r, .9, 420, 700, 11000) * np.exp(-T(.9) * 2.4), 0, .9); put(b, noise(r, .9, 180, 2600) * np.exp(-T(.9) * 3), 0, 1.); put(b, ring_(r, 340, .9, (1, 1.51, 2.27, 3.1), 6), 0, .5); put(b, thump(110, 34, .4, 9), 0, 1.2); return save(n, room(np.tanh(b * 1.8), r, .2, 1.6), 128, pk=.95)
    if k == 'hull':   # loop: inside a steel ship under way
        d = 6.; t = T(d); y = two(lambda c: .9 * tilt(R(s + c), d, .95) + .6 * sum(np.sin(2 * pi_ * f * t + c) * a for f, a in ((28, 1), (56, .8), (84.17, .35), (112, .25), (224, .10))) * (1 + .15 * np.sin(2 * pi_ * t * 7)) + .3 * noise(R(s + 5 + c), d, 300, 1400) + .06 * whine(d, [(1180, 1), (2370, .4)], .002, s)); return save(n, loop(np.tanh(y), .8), loop=True, pk=.7)
    if k == 'klax':   # loop: general quarters. Two notes of our own, rough as a dog
        d = 2.; t = T(d); f = np.where(t % 1 < .58, 392., 294.); g = np.where((t % 1 < .54) | ((t % 1 > .60) & (t % 1 < .96)), 1., 0.); g = np.convolve(g, np.ones(500) / 500, 'same'); p = np.cumsum(f) / SR; x = ((p % 1) * 2 - 1) * .6 + np.sign(np.sin(2 * pi_ * p * 1.007)) * .4; return save(n, loop(room(filt(np.tanh(x * 2) * g, 'band', [240, 3000]), r, .3, .4)[:, :int(d * SR)], .02), loop=True, pk=.6)
    if k == 'hatch': d = 2.2; b = np.zeros(int(d * SR)); [put(b, ring_(r, f, .5, (1, 1.62, 2.4, 3.7), 12), a, g) for f, a, g in ((420, 0, .5), (510, .22, .45), (250, .95, 1.))]; put(b, filt(noise(r, .7, 200, 1800), 'band', [220, 1500]) * np.hanning(int(round(.7 * SR))), .25, .5); put(b, thump(90, 40, .5, 7), .95, 1.4); put(b, filt(cut('Weapon Reload', onset('Weapon Reload'), .2, .6), 'low', 3000), .93, .8); return save(n, room(np.tanh(b * 1.5), r, .35, 1.6), 112, pk=.9, fade=.3)
    if k == 'slam':   # green water on the bow
        d = 3.6; t = T(d); b = np.zeros(int(d * SR)); put(b, thump(70, 22, 1.6, 2.4), .05, 1.6); put(b, ring_(r, 96, 1.6, (1, 1.7, 2.9), 3), .05, .5); put(b, noise(r, d - .1, 250, 6500) * swell(T(d - .1), 0, .35) * np.exp(-T(d - .1) * 1.5), .1, 1.2); put(b, tilt(r, d - .1, .6) * swell(T(d - .1), 0, .2) * np.exp(-T(d - .1) * 1.4), .1, 1.); return save(n, room(np.tanh(b * 1.4), r, .3, 2.), 128, pk=.95, fade=.9)
    if k == 'horn': d = 4.2; t = T(d); e = swell(t, 0, .18) * (1 - swell(t, 2.6, 3.1)); x = sum(np.tanh(2.4 * np.sin(2 * pi_ * np.cumsum(f * (1 + .004 * np.sin(t * 5))) / SR)) * a for f, a in ((87.3, 1), (110.2, .8), (174.9, .4))) * e; return save(n, room(filt(x, 'low', 1500), r, .9, 3.2), 128, pk=.95, fade=.8)
    if k == 'rope': d = .9; t = T(d); return save(n, noise(r, d, 900, 6500) * np.hanning(len(t)) * (1 + .5 * np.sin(2 * pi_ * 46 * t)), 96, pk=.6)
ALL = 'jetIn jetAb jetAir abOn sonic flyby1 flyby2 flyby3 pulse reboot msl flare jgun jgunEnd seek rwr scrape hull klax hatch slam1 slam2 horn rope'.split()
if __name__ == '__main__':
    os.makedirs(OUT_, exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        for q in ex.map(J, ONLY or ALL): print(q)
