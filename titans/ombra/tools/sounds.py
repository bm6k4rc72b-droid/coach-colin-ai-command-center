# Every shot, rotor, siren and falling steel in Ombra Protocol, worked out from recipes (no recordings): python3 sounds.py outdir
import os, sys
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../rime/tools/sounds.py'); _s = open(_p).read(); exec(compile(_s[:_s.index("if __name__")], 'rime', 'exec')); rimejob = job
def field(r, d=2.4): return dict(d=d, wet_lo=90, wet_hi=2200)
def sweep(f0, f1, k, d): t = T(d); return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * k)) / SR)
def shot(s, body, crack, boom, tail, sup=0):   # muzzle blast + bolt + air tearing + the land answering
    r = R(s); d = 2.3 * (.5 + tail); t = T(d); b = np.zeros(len(t)); put(b, sweep(260 * body, 46 * body, 34, .34) * np.exp(-T(.34) * 15), 0, 1.5 * boom); n1 = noise(r, .22, 380 * body, 9500 if not sup else 2600) * np.exp(-T(.22) * (30 if not sup else 44)); put(b, n1, 0, 1.6 * crack); put(b, tilt(r, .5, .75) * np.exp(-T(.5) * 9), .002, 1.1 * boom)
    if not sup: put(b, noise(r, .010, 2500, 15000), 0, 1.6 * crack)
    for at, f, g in ((.034, 2300, .20), (.062, 3400, .15)): q = T(.05); put(b, (np.sin(2 * np.pi * f * q) + np.sin(2 * np.pi * f * 1.53 * q) * .6 + r.normal(size=len(q)) * .5) * np.exp(-q * 90), at * r.uniform(.9, 1.1), g * (1.7 if sup else 1))
    x = sat(b, 3.2 if not sup else 1.6); y = room(x, r, (.34 + tail * .5) if not sup else .10, 2.6); 
    if not sup: L = tilt(r, d, .55) * np.exp(-t * (3.2 - 1.4 * tail)) * (1 - np.exp(-t * 14)); y[:, :len(L)] += band(L, 60, 1500) * .34 * (.4 + tail)
    return y
def ring_(r, f, d, parts, dec): t = T(d); return sum(np.sin(2 * np.pi * f * p * r.uniform(.985, 1.015) * t + r.uniform(0, 6)) * np.exp(-t * dec * (1 + i * .35)) / (1 + i * .3) for i, p in enumerate(parts))
def clang(s, f, d, dec, w=.25):
    r = R(s); x = ring_(r, f, d, (1, 1.47, 2.09, 2.56, 3.41, 4.63, 6.1), dec); put(x, noise(r, .06, 900, 11000) * np.exp(-T(.06) * 60), 0, 3.); put(x, sweep(f * .5, f * .2, 30, .25) * np.exp(-T(.25) * 14), 0, 1.6); return room(sat(x, 1.9), r, w, 2)
def steelfall(s, d, n):   # a gantry coming down: tearing, groaning, then bar on bar
    r = R(s); b = np.zeros(int((d + 1.6) * SR)); t = T(d * .8); f = 62 + 40 * np.cumsum(r.normal(size=len(t))) / 5200 + 34 * np.sin(t * 2.2); g = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (1 + tilt(r, d * .8, .3)); put(b, band(g, 80, 1700) * np.sin(np.pi * np.clip(t / (d * .8), 0, 1)) ** .7, 0, 1.0); f2 = 410 + 160 * np.sin(t * 3.1) + 60 * np.sin(t * 7.7); put(b, band(np.sign(np.sin(2 * np.pi * np.cumsum(f2) / SR)) * tilt(r, d * .8, .2), 300, 5200) * np.sin(np.pi * t / (d * .8)) ** 2, .1, .42)
    for i in range(n): f = r.uniform(130, 620); q = ring_(r, f, 1.1, (1, 1.5, 2.2, 3.1, 4.4), r.uniform(4, 9)); q[:900] += r.normal(size=900) * np.linspace(1.6, 0, 900); put(b, q, .35 * d + d * .6 * r.beta(1.6, 1.7), r.uniform(.15, .6))
    for i in range(5): put(b, stone(r, r.uniform(2, 6), .8), d * (.5 + .1 * i), 1.1)
    put(b, sweep(70, 26, 4, 1.6) * np.exp(-T(1.6) * 2.2), d * .62, 1.8); return room(sat(b, 2.4), r, .5)
def bigboom(s, d=5.0):   # fuel going up: a double thump, a roar that rolls, debris
    r = R(s); t = T(d); b = np.zeros(len(t)); put(b, sweep(120, 24, 7, 2.6) * np.exp(-T(2.6) * 1.7), 0, 2.0); put(b, noise(r, .3, 300, 9000) * np.exp(-T(.3) * 16), 0, 1.3); put(b, sweep(90, 21, 5, 2.4) * np.exp(-T(2.4) * 1.5), .16, 1.7); e = np.exp(-t * 1.0) * (1 - np.exp(-t * 9)); put(b, tilt(r, d, .8) * e * (1 + .5 * band(r.normal(size=len(t)), .7, 8) * 12), .03, 1.7); put(b, noise(r, d, 160, 2400) * e ** 1.6, .06, .7); put(b, crackle(r, 1.8, 150, 600, 9000), .2, .45); pebbles(b, r, .6, d, 90, g=.22); return room(sat(b, 3.2), r, .6)
def click(b, r, at, f=2600, g=.7): q = T(.045); put(b, (np.sin(2 * np.pi * f * q) * .6 + np.sin(2 * np.pi * f * 1.71 * q) * .4 + r.normal(size=len(q)) * .8) * np.exp(-q * 110), at, g); put(b, sweep(220, 90, 60, .05) * np.exp(-T(.05) * 60), at, g * .7)
def slide(b, r, at, d, lo, hi, g=.3): put(b, noise(r, d, lo, hi) * np.sin(np.pi * T(d) / d) ** .8, at, g)
def job(n):
    r = R(sum(map(ord, n)) * 13); k = n.rstrip('0123456789'); i = int(n[len(k):] or 1)
    if k == 'gAR': return save(n, shot(100 + i, 1.05, 1.0, .9, .55), 112)
    if k == 'gBR': return save(n, shot(120 + i, .82, 1.0, 1.25, .75), 112)
    if k == 'gSN': return save(n, shot(140 + i, .62, 1.15, 1.7, 1.1), 128)
    if k == 'gSG': return save(n, shot(160 + i, .55, .95, 1.75, .8), 112)
    if k == 'gPS': return save(n, shot(180 + i, 1.35, 1.0, .65, .4), 96)
    if k == 'gRV': return save(n, shot(200 + i, .9, 1.15, 1.2, .8), 112)
    if k == 'gSD': return save(n, shot(220 + i, 1.1, .8, .55, .1, 1), 96)
    if k == 'gCO': d = 1.1; t = T(d); x = sweep(2600, 90, 26, d) * np.exp(-t * 9) + noise(r, d, 1800, 12000) * np.exp(-t * 26) + np.sign(sweep(320, 60, 9, d)) * np.exp(-t * 10) * .5; return save(n, room(sat(x, 2), r, .3, 2), 112)
    if k == 'gFO': x = shot(240 + i, .95, .55, .9, 1.0); return save(n, np.stack([band(q, 60, 2600) for q in x]), 96)
    if k == 'rocket': d = 2.2; t = T(d); x = noise(r, d, 200, 6500) * np.exp(-t * 1.7) * (1 - np.exp(-t * 60)) + tilt(r, d, .8) * np.exp(-t * 2.4) * 1.4; put(x, sweep(180, 40, 18, .5) * np.exp(-T(.5) * 8), 0, 2.2); return save(n, room(sat(x, 2.4), r, .4), 112)
    if k == 'boom': return save(n, bigboom(300 + i), 128)
    if k == 'steel': return save(n, steelfall(320 + i, 4.2 if i == 1 else 2.6, 34 if i == 1 else 18), 128)
    if k == 'metalL': return save(n, clang(340 + i, r.uniform(95, 170), 1.8, 3.4, .35), 96)
    if k == 'metalS': return save(n, clang(360 + i, r.uniform(420, 900), .7, 11, .15), 80)
    if k == 'glass': d = 1.3; b = np.zeros(int(d * SR)); put(b, noise(r, .05, 2500, 15000), 0, 1.); [put(b, ring_(r, r.uniform(2100, 8200), .35, (1, 1.37, 2.1), r.uniform(12, 40)), r.uniform() ** 2 * .9, r.uniform(.05, .3)) for _ in range(90)]; return save(n, room(b, r, .2, 1.4, wet_lo=600, wet_hi=8000), 96)
    if k == 'sand': d = .35; t = T(d); return save(n, noise(r, d, 300, 3800) * np.exp(-t * 17) + sweep(120, 50, 30, d) * np.exp(-t * 26) * .7, 64)
    if k == 'whiz': d = .32; t = T(d); u = t / d; return save(n, noise(r, d, 1800, 9000) * np.exp(-((u - .35) / .14) ** 2) + sweep(3800, 900, 9, d) * np.exp(-((u - .35) / .12) ** 2) * .5, 64)
    if k == 'case': d = .5; b = np.zeros(int(d * SR)); [put(b, ring_(r, r.uniform(3600, 5400), .12, (1, 1.52, 2.4), 45), a, g) for a, g in ((0, .8), (.13, .5), (.22, .3), (.28, .18))]; return save(n, b, 64, pk=.5)
    if k == 'rel': b = np.zeros(int(1.0 * SR)); (click(b, r, .05, 1900), slide(b, r, .08, .22, 500, 4200, .35)) if i == 1 else (slide(b, r, .0, .16, 600, 4600, .3), click(b, r, .17, 1500, .95), click(b, r, .20, 2600, .5)) if i == 2 else (click(b, r, .04, 2300, .8), slide(b, r, .06, .12, 900, 6000, .4), click(b, r, .22, 1700, 1.)); return save(n, b, 80)
    if k == 'dry': b = np.zeros(int(.2 * SR)); click(b, r, .01, 3100, .8); return save(n, b, 64, pk=.6, fade=.03)
    if k == 'cloth': d = .5; t = T(d); u = t / d; return save(n, noise(r, d, 500, 5200) * np.sin(np.pi * u) ** 1.6 * (1 + tilt(r, d, .4)), 64, pk=.6)
    if k == 'bodyf': b = np.zeros(int(.9 * SR)); put(b, sweep(130, 45, 20, .4) * np.exp(-T(.4) * 14), 0, 1.4); put(b, noise(r, .4, 200, 3000) * np.exp(-T(.4) * 14), .01, .8); put(b, sweep(110, 50, 20, .3) * np.exp(-T(.3) * 18), .16, .7); click(b, r, .12, 1500, .3); return save(n, b, 80)
    if k == 'sstep': d = .26; t = T(d); return save(n, noise(r, d, 500, 4600) * np.exp(-((t - .06) / .05) ** 2) * (1 + crackle(r, d, 260, 1500, 9000, .001)) + noise(r, d, 70, 260) * np.exp(-t * 28) * .6, 64, pk=.7, fade=.03)
    if k == 'cstep': d = .22; t = T(d); return save(n, noise(r, d, 700, 5200) * np.exp(-t * 60) + sweep(170, 80, 40, d) * np.exp(-t * 34) + noise(r, d, 1200, 6000) * np.exp(-((t - .09) / .03) ** 2) * .4, 64, pk=.75, fade=.03)
    if k == 'rotor':   # blade slap over turbine whine; loops on whole beats
        d = 4; t = T(d); f = 11; ph = (t * f) % 1; slap = np.exp(-ph * 13) - .35 * np.exp(-((ph - .5) / .10) ** 2); o = []
        for c in (0, 1): q = R(600 + c); o.append(tilt(q, d, .75) * (0.35 + 1.5 * slap) * 1.2 + np.sin(2 * np.pi * 22 * t) * slap * 1.1 + noise(q, d, 200, 1900) * slap * .9 + sum(np.sin(2 * np.pi * round(z * d) / d * t + c) * g for z, g in ((640, .06), (1284, .05), (2570, .025))))
        return save(n, loop(np.tanh(np.stack(o) * 1.4), .3636), loop=True, pk=.95)
    if k == 'drone': d = 3; t = T(d); x = sum(np.sign(np.sin(2 * np.pi * round(f * d) / d * t + p)) * g for f, p, g in ((182, 0, .4), (187, 1, .4), (364, 2, .2), (549, 3, .12))); return save(n, loop(band(x, 120, 5200) + noise(r, d, 1500, 7000) * .25), loop=True, pk=.5)
    if k == 'siren': d = 4; t = T(d); f = 470 + 230 * np.sin(2 * np.pi * t / d * 1 - np.pi / 2); p = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(p * q) / q ** 1.2 for q in (1, 2, 3, 4, 5)); y = band(x, 300, 3400); return save(n, loop(np.stack([y, np.roll(y, 700)]), .05), loop=True, pk=.6)
    if k == 'core': d = 6; t = T(d); x = np.stack([sum(np.sin(2 * np.pi * round(f * d) / d * t + c * i) * g * (1 + .5 * np.sin(2 * np.pi * round(w * d) / d * t + i)) for i, (f, g, w) in enumerate(((36.7, 1, .33), (55, .6, .5), (73.6, .5, .17), (110.3, .25, .67), (441, .05, 1.3), (663, .035, .83)))) + noise(R(700 + c), d, 60, 420) * .25 for c in (0, 1)]); return save(n, loop(x, .2), loop=True, pk=.8)
    if k == 'launch': d = 6; x = np.stack([tilt(R(710 + c), d, .75) * (1 + .5 * tilt(R(720 + c), d, .5)) + crackle(R(730 + c), d, 420, 200, 3800, .004) * .6 for c in (0, 1)]); return save(n, loop(np.tanh(x * 2.4)), loop=True, pk=.95)
    if k == 'waves': d = 12; t = T(d); e = .35 + .65 * np.clip(np.sin(2 * np.pi * t / d * 2) * .6 + np.sin(2 * np.pi * t / d * 3 + 1) * .4, 0, 1) ** 1.5; x = np.stack([(noise(R(740 + c), d, 180, 4200) * .7 + tilt(R(750 + c), d, .7) * .6) * e for c in (0, 1)]); return save(n, loop(x, 1.), loop=True, pk=.6)
    if k == 'heart': d = .9; b = np.zeros(int(d * SR)); [put(b, sweep(80, 38, 22, .25) * np.exp(-T(.25) * 16), a, g) for a, g in ((0, 1), (.27, .7))]; return save(n, b, 80)
    if k == 'radio': d = .16 if i == 1 else .22; t = T(d); x = noise(r, d, 700, 4200) * np.exp(-t * (16 if i == 1 else 10)); put(x, np.sin(2 * np.pi * (1250 if i == 1 else 900) * T(.05)) * np.hanning(len(T(.05))), .01, .8); return save(n, x, 64, pk=.5, fade=.02)
    if k == 'beep': d = .12 if i < 3 else .5; t = T(d); f = (1500, 2100, 1046)[i - 1]; x = np.sin(2 * np.pi * f * t) * np.exp(-t * 12) + (np.sin(2 * np.pi * f * 1.5 * t) * (t > .12) * np.exp(-(t - .12) * 9) if i == 3 else 0); return save(n, x, 64, pk=.45, fade=.02)
    if k == 'sting': d = 2.4; t = T(d); u = t / d; x = sum(np.sign(np.sin(2 * np.pi * f * t)) * g for f, g in ((73.4, .5), (77.8, .45), (110, .3), (155.6, .22), (311, .1))) * np.exp(-t * 1.6) + noise(r, d, 200, 4000) * np.exp(-t * 9) + sweep(120, 36, 10, d) * np.exp(-t * 3) * 1.6; return save(n, room(sat(band(x, 40, 3600), 1.8), r, .5), 112)
    if k == 'zap': d = .8; x = crackle(r, d, 420, 900, 14000, .0008) * np.exp(-T(d) * 3) + np.sign(np.sin(2 * np.pi * 100 * T(d))) * np.exp(-T(d) * 5) * .4; return save(n, room(x, r, .2, 1.4), 96)
    if k == 'cut': d = .45; t = T(d); u = t / d; return save(n, noise(r, d, 1400, 11000) * np.exp(-((u - .3) / .12) ** 2) + ring_(r, 2900, d, (1, 1.9, 2.8), 9) * .25 * (t > .1), 80)
    if k == 'door': d = 1.6; t = T(d); u = t / d; x = noise(r, d, 90, 900) * np.sin(np.pi * u) ** .5 + band(np.sign(np.sin(2 * np.pi * 47 * t)), 40, 700) * .4 * np.sin(np.pi * u); b = np.r_[x, np.zeros(int(.6 * SR))]; put(b, clang(77, 110, .7, 7, .1)[0], 1.5, .9); return save(n, room(b, r, .3), 96)
    return rimejob(n)
ALL = [f'{k}{i}' for k, c in (('gAR', 3), ('gBR', 2), ('gSN', 2), ('gSG', 2), ('gPS', 2), ('gRV', 2), ('gSD', 3), ('gCO', 2), ('gFO', 3), ('boom', 2), ('steel', 2), ('metalL', 3), ('metalS', 4), ('glass', 2), ('sand', 3), ('whiz', 3), ('case', 2), ('rel', 3), ('cloth', 2), ('bodyf', 2), ('sstep', 4), ('cstep', 4), ('radio', 2), ('beep', 3)) for i in range(1, c + 1)] + ['rocket', 'dry', 'rotor', 'drone', 'siren', 'core', 'launch', 'waves', 'heart', 'sting', 'zap', 'cut', 'door'] + ['stoneS1', 'stoneS2', 'stoneS3', 'stoneM1', 'stoneM2', 'stoneM3', 'stoneL1', 'stoneL2', 'stoneL3', 'crack1', 'crack2', 'collapse1', 'collapse3', 'blast1', 'blast2', 'rumble', 'trickle', 'groan', 'wind']
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(3) as P: [print(*q) for q in P.map(job, [a for a in ALL if len(sys.argv) < 3 or a.startswith(tuple(sys.argv[2:]))])]
