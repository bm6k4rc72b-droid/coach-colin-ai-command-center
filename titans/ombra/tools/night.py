# Sounds of Night Herd: a horse, a storm a long way off, four kinds of ground underfoot, goggles, and a helicopter built not to be heard.
#   python3 -I night.py <folder of recordings> <outdir> [names]
# All of it is made here from noise and sine waves.
import os
_me = __file__; __file__ = os.path.join(os.path.dirname(os.path.abspath(_me)), 'casino.py'); _s = open(__file__).read(); exec(compile(_s[:_s.index("\ndef J(n):")], 'casino', 'exec')); __file__ = _me
def grit(r, d, lo, hi, n, k): x = np.zeros(int(d * SR)); [put(x, noise(r, .03, lo, hi) * np.exp(-T(.03) * r.uniform(90, 260)), min(d - .04, r.gamma(1.6, k)), r.uniform(.2, 1)) for _ in range(n)]; return x
def J(n):
    k = n.rstrip('0123456789'); s = 1700 + sum(map(ord, n)) * 7; r = R(s)
    if k == 'hoof': b = np.zeros(int(.34 * SR)); put(b, thump(r.uniform(150, 185), 62, .2, 24), 0, 1); put(b, noise(r, .09, 300, 2600) * np.exp(-T(.09) * 60), .002, .55); put(b, grit(r, .26, 900, 5000, 14, .03), .02, .3); return save(n, np.tanh(b * 1.5), 96)
    if k == 'hoofm': b = np.zeros(int(.5 * SR)); put(b, thump(120, 48, .2, 20), 0, .9); t = T(.3); put(b, noise(r, .3, 180, 1500) * np.exp(-t * 15) * (1 + .7 * np.sin(2 * pi_ * (34 - 50 * t) * t)), .01, .8); q = T(.13); put(b, np.sin(2 * pi_ * np.cumsum(420 + 900 * q) / SR) * np.sin(pi_ * q / .13) ** 2 * .3 + noise(r, .13, 500, 2600) * np.sin(pi_ * q / .13) ** 2 * .3, .2, .6); return save(n, np.tanh(b * 1.4), 96)
    if k == 'gstep': return save(n, np.tanh((grit(r, .34, 1400, 8500, 70, .045) + .5 * np.pad(noise(r, .2, 700, 4200) * np.exp(-T(.2) * 17), (0, int(.34 * SR) - int(.2 * SR)))) * 1.4), 96)
    if k == 'mstep': b = np.zeros(int(.42 * SR)); t = T(.22); put(b, noise(r, .22, 160, 1100) * np.exp(-t * 16), 0, .8); q = T(.10); put(b, noise(r, .1, 400, 2400) * np.sin(pi_ * q / .1) ** 2, .17, .35); return save(n, b, 96)
    if k == 'wstep': b = np.zeros(int(.6 * SR)); put(b, thump(r.uniform(150, 210), 84, .22, 20), 0, 1); t = T(.4); f = r.uniform(260, 420) + 60 * np.sin(t * 9 + s); put(b, np.tanh(3 * np.sin(2 * pi_ * np.cumsum(f) / SR)) * (np.sin(2 * pi_ * np.cumsum(26 + 30 * t) / SR) > .2) * np.sin(pi_ * t / .4) ** 2, .1, .16); return save(n, np.tanh(b), 96)
    if k == 'snort': d = .8; t = T(d); e = np.minimum(1, t * 30) * np.exp(-t * 4.2); return save(n, np.tanh(noise(r, d, 220, 3400) * e * (.6 + .4 * np.sign(np.sin(2 * pi_ * np.cumsum(r.uniform(21, 27) - 8 * t) / SR))) * 1.8), 112)
    if n == 'neigh':
        d = 1.7; t = T(d); f = np.interp(t, [0, .12, .35, .8, 1.3, 1.7], [620, 1150, 1240, 980, 640, 420]) * (1 + .075 * np.sin(2 * pi_ * 12.5 * t) * np.minimum(1, t * 4)); p = np.cumsum(f) / SR; x = sum(np.sin(2 * pi_ * p * h) * a for h, a in ((1, 1), (2, .8), (3, .55), (4, .35), (5, .2), (7, .1))); return save(n, room(np.tanh((x * .7 + .5 * noise(r, d, 900, 4800)) * np.interp(t, [0, .06, .9, 1.7], [0, 1, .8, 0]) * (.75 + .25 * np.sin(2 * pi_ * 12.5 * t + 1))), r, .16, 1.4), 128)
    if k == 'creak': d = .5; t = T(d); f = np.cumsum(r.uniform(38, 60) + 50 * np.sin(pi_ * t / d)) / SR; x = (np.maximum(0, np.sin(2 * pi_ * f)) ** 14) * noise(r, d, 500, 2600) * np.sin(pi_ * t / d) ** 2; return save(n, nm(x), 96)
    if k == 'thun':   # a crack a long way off and the hills handing it back
        d = 7.; t = T(d); x = np.stack([noise(R(s + c), d, 24, 190) * sum(a * np.exp(-np.maximum(0, t - o) * q) * (t > o) for o, a, q in ((.0, .8, 1.6), (.5 + .2 * c, 1, 1.1), (1.5, .7, .8), (2.7 - .2 * c, .5, .7))) for c in (0, 1)]); x[:, :int(.5 * SR)] += .4 * noise(r, .5, 200, 1500)[:int(.5 * SR)] * np.exp(-T(.5) * 8); return save(n, np.tanh(x * np.minimum(1, (d - t) * .8) * 1.8), 128)
    if n == 'night':   # crickets in three keys, frogs, wet leaves
        d = 12.; t = T(d); x = np.stack([.10 * noise(R(s + c), d, 300, 2400)[:len(t)] for c in (0, 1)])
        for i, (f, rate, a) in enumerate(((4300, 2.5, .22), (4720, 1.75, .16), (3850, 3.25, .12), (5200, 1.25, .08))): g = np.sin(2 * pi_ * f * t) * (np.sin(2 * pi_ * 33 * t) > 0) * (((t * rate + i * .3) % 1) < .42) * a; x[0] += g * (.3 + .2 * i); x[1] += g * (1 - .2 * i)
        for _ in range(14): q = T(.22); a = r.uniform(0, d - .4); p = r.uniform(.1, .9); g = np.sin(2 * pi_ * r.uniform(170, 260) * q) * (np.sin(2 * pi_ * 38 * q) > 0) * np.sin(pi_ * q / .22) * .22; [put(x[c], g, a, w) for c, w in ((0, p), (1, 1 - p))]
        return save(n, loop(x, .8), loop=True, pk=.6)
    if n == 'njar': d = 4.; t = T(d); return save(n, loop(np.stack([noise(R(s + c), d, 60, 900)[:len(t)] * (.55 + .45 * np.sin(2 * pi_ * 9.5 * t + c) ** 4) + .3 * np.sin(2 * pi_ * 57 * t) + .12 * np.sin(2 * pi_ * 1130 * t) for c in (0, 1)]), .4), loop=True, pk=.7)
    if n == 'nvon': d = .9; t = T(d); return save(n, (np.sin(2 * pi_ * np.cumsum(900 + 9500 * (1 - np.exp(-t * 6))) / SR) * .35 * np.exp(-t * 3) + np.pad(noise(r, .05, 800, 5000) * np.exp(-T(.05) * 90), (0, len(t) - int(.05 * SR)))) * np.minimum(1, (d - t) * 9), 96)
    if n == 'nvoff': d = .35; t = T(d); return save(n, np.sin(2 * pi_ * np.cumsum(6000 * np.exp(-t * 9) + 200) / SR) * .4 * np.exp(-t * 9) + noise(r, d, 900, 5000) * np.exp(-t * 80), 96)
    if n == 'hushf': d = 2.4; t = T(d); return save(n, np.stack([(np.sin(2 * pi_ * np.cumsum(340 * np.exp(-t * 1.5) + 38 + c) / SR) + .4 * noise(R(s + c), d, 80, 3000) * np.exp(-t * 3)) * np.sin(pi_ * np.minimum(1, t / d) ** .4) for c in (0, 1)]), 112)
    if n == 'owl': d = 2.; b = np.zeros(int(d * SR)); [put(b, np.sin(2 * pi_ * np.cumsum(390 - 30 * T(l) / l) / SR) * np.sin(pi_ * T(l) / l) ** .7 + .08 * noise(r, l, 300, 900) * np.sin(pi_ * T(l) / l), a, .8) for a, l in ((.0, .34), (.52, .16), (.76, .16), (1.1, .5))]; return save(n, room(b, r, .3, 2), 112)
ALL = 'hoof1 hoof2 hoof3 hoof4 hoofm1 hoofm2 hoofm3 gstep1 gstep2 gstep3 mstep1 mstep2 mstep3 wstep1 wstep2 wstep3 snort1 snort2 neigh creak1 creak2 creak3 thun1 thun2 night njar nvon nvoff hushf owl'.split()
if __name__ == '__main__':
    os.makedirs(OUT_, exist_ok=True)
    for q in map(J, ONLY or ALL): print(q)
