# The score of Gutterlight: rain-soaked noir for the roofs, a machine for the street, a cathedral for the Provost. Original, C minor, written here as three
# mixes on one grid, so the game slides between them on any beat. Orchestra: MuseScore General (MIT) through FluidSynth. python3 score.py outdir [calm fight boss]
import os, sys
_o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../titans/ombra/tools/score.py'); _t = open(_o).read(); _t = _t.replace('BPM = 140', 'BPM = 112').replace('default_rng(12)', 'default_rng(77)'); exec(compile(_t[:_t.index('def bed():')], 'ombra', 'exec'))
_s = _t[_t.index('def save('):_t.index('\nif __name__')]; exec(compile(_s, 'ombra', 'exec'))
_g = _t[_t.index('def growl('):_t.index('TR = [(0')]; exec(compile(_g, 'ombra', 'exec'))
# two bars each: root, then a four-note shape kept close under the hand
CH = [('Cm9', 36, (55, 58, 62, 63)), ('Cm9', 36, (55, 58, 63, 67)), ('Abmaj7', 32, (55, 56, 60, 63)), ('Fm9', 41, (56, 60, 63, 67)), ('Cm9', 36, (55, 58, 62, 63)), ('Ebmaj7', 39, (55, 58, 62, 67)), ('Dbmaj7', 37, (56, 60, 61, 65)), ('G7b9', 31, (53, 56, 59, 65)),
      ('Fm9', 41, (56, 60, 63, 67)), ('Bb13', 34, (56, 60, 62, 67)), ('Ebmaj7', 39, (55, 58, 62, 67)), ('Abmaj7', 32, (55, 60, 63, 67)), ('Dm7b5', 38, (53, 56, 60, 65)), ('G7b9', 31, (53, 56, 59, 65)), ('Cm9', 36, (55, 58, 62, 63)), ('G7b9', 31, (53, 56, 59, 62))]
# the lamplighter's tune: a muted horn that asks something and does not wait for the answer
MEL = [(3, 1, 67), (4, 2.5, 74), (6.5, .5, 72), (7, 1, 70), (8, 4.5, 67), (13, .5, 65), (13.5, .5, 67), (14, 2, 63), (18, 1, 63), (19, 1, 67), (20, 3, 72), (23, 1, 70), (24, 1.5, 68), (25.5, .5, 67), (26, 5, 65), (35, 1, 67), (36, 2.5, 75), (38.5, .5, 74), (39, 1, 72), (40, 3, 74), (43, 1, 70), (44, 3, 67), (48, 1.5, 72), (49.5, .5, 73), (50, 3, 77), (53, 1, 72), (54, 2, 68), (56, 1.5, 71), (57.5, .5, 68), (58, 5, 65),
       (67, 1, 72), (68, 2.5, 80), (70.5, .5, 79), (71, 1, 75), (72, 4, 74), (77, 1, 72), (78, 1.5, 70), (80, 3, 79), (83, 1, 77), (84, 2, 75), (86, 1.5, 70), (88, 4.5, 72), (96, 1, 72), (97, 1, 75), (98, 2, 80), (100, 2, 77), (102, 1.5, 74), (104, 1, 71), (105, 1, 74), (106, 3, 77), (110, 1, 71), (112, 5, 72), (118, 1, 70), (119, 1, 72), (120, 3, 74), (123, 1, 71), (124, 3, 67)]
def lip(b):
    for a, d, p in MEL:
        if a <= b < a + d: u = b - a; return -.45 * np.exp(-u * 6) + (.11 * np.sin(2 * np.pi * 5.1 * u * Q) * min(1, u / 1.6) if d > 1.4 else 0) - (.35 * max(0, u - d + .5) if d > 2.4 else 0)
    return 0
def calm():
    ep, bs, pd, br = [], [], [], np.zeros((N, 2), np.float32)
    for i, (_, r, c) in enumerate(CH):
        for b, L, v in ((0, 2.9, 62), (3.5, 1.2, 46), (5, 2.6, 54)): ep += [(i * 8 + b + .02 * k, L, p, v - 3 * k) for k, p in enumerate(c)]
        bs += [(i * 8, 2.8, r, 92), (i * 8 + 3, .9, r + 7, 70), (i * 8 + 4, 2.4, r + (12 if i % 2 else 0), 84), (i * 8 + 6.5, .5, r + 10, 60), (i * 8 + 7, .9, r + (11 if i % 4 == 3 else 7), 74)]
        pd += [(i * 8, 7.9, p, 50) for p in c[1:]] + [(i * 8, 7.9, r + 12, 44)]
        for b in range(8):   # brushes: a long stroke round the skin, a tap on two and four
            put(br, noise(.44, 1800, 7000, 40 + b % 3) * (np.sin(np.pi * tt(.44) / .44) ** 1.5)[:, None], i * 8 + b, .13, 0)
            if b % 2: put(br, noise(.16, 900, 8000, 50 + b) * np.exp(-tt(.16) * 34)[:, None], i * 8 + b, .32, 0)
            if b % 4 == 2: put(br, noise(.3, 6000, 14000, 61) * np.exp(-tt(.3) * 14)[:, None], i * 8 + b + .66, .10, 0)
        put(br, drum(52, .5, 9, .06, 71, .1), i * 8, .42); put(br, drum(52, .5, 9, .06, 72, .1), i * 8 + 4.5, .28)
    A = pool((4, ep, None, 74, None, 0, False, .010), (32, bs, None, 60, None, 0, False, .010), (59, [(a, d * .98, p, 84) for a, d, p in MEL], lambda b: .72, 52, lip), (89, pd, lambda b: swell(b, 16, .25, .6), 64), (48, [(a, d, p - 12, 48) for a, d, p in MEL if d > 2.4], lambda b: swell(b, 8, .3, .7), 84))
    t = np.arange(N) / SR; ep_ = A[0] * (1 + .22 * np.sin(2 * np.pi * 4.6 * t)[:, None] * np.array([1, -1])); return norm(wet(ep_, BIG, .30) * 1.1 + wet(A[1], TIGHT, .10) * 1.05 + wet(hp(A[2], 180), BIG, .60) * 1.35 + wet(A[3] + A[4] * .8, BIG, .6) * .45 + wet(br, TIGHT, .3) * .85, .85, .115)
def fight():
    dr, bs, fx = (np.zeros((N, 2), np.float32) for _ in range(3)); duck = np.ones(N, np.float32); ce, vl, st = [], [], []; K = kick(); SN = [snare(s) for s in (3, 4)]; memo = {}
    def hit(b, k): n = int(.22 * SR); i = (int(round(b * Q * SR)) + np.arange(n)) % N; duck[i] = np.minimum(duck[i], 1 - k * np.exp(-np.arange(n) / (.07 * SR)))
    def G(p, L, rt, kd):
        if (p, L, rt, kd) not in memo: memo[p, L, rt, kd] = growl(p, L, rt, kd, len(memo))
        return memo[p, L, rt, kd]
    for i, (_, r, c) in enumerate(CH):
        root = r + (12 if r < 34 else 0)
        for bar in (0, 1):
            b0 = i * 8 + bar * 4; fill = i % 4 == 3 and bar
            for q in ((0, 1.5, 2.75) if not bar else (0, .75, 2.25, 3.5)): put(dr, K, b0 + q, 1.0 if q == 0 else .82); hit(b0 + q, .8)
            for q in (1, 3): put(dr, SN[q > 1], b0 + q, .9); hit(b0 + q, .5)
            for q in range(16): put(dr, noise(.05, 7000, 15000, q % 5)[:, 0] * np.exp(-tt(.05) * (30 if q % 4 == 2 else 75)), b0 + q / 4, (.24 if q % 4 == 2 else .10) * rng.uniform(.8, 1.1), .25 * (-1) ** q)
            for q, v in ((.5, .5), (1.75, .7), (2.5, .5), (3.75, .8)): put(dr, drum(74 + 14 * (q > 2), .6, 9, .3, 80 + int(q * 4)), b0 + q, v * .55, -.4 if q < 2 else .4)
            if fill: [put(dr, drum(110 - 7 * q, .5, 9, .5, 90 + q), b0 + 2 + q / 4, .5 + .05 * q, (q - 4) / 6) for q in range(8)]
            for q, L, g in ((0, .72, (2, 'wub')), (.75, .22, (4, 'zap')), (1, .7, (4, 'wub')), (1.75, .22, (4, 'zap')), (2, .72, (3, 'yoi')), (2.75, .7, (2, 'wub')), (3.5, .47, (6, 'zap'))): put(bs, G(root + (12 if q in (.75, 3.5) else 0), L, *g), b0 + q, .62)
            for q in range(8): ce += [(b0 + q / 2, .30, (r + 12, r + 12, r + 15, r + 12, r + 19, r + 12, r + 17, r + 15)[q] + (12 if r < 36 else 0), 116 if q in (0, 3, 6) else 86)]
            st += [(b0 + q, .3, p + 12, v) for q, v in ((0, 118), (1.5, 104), (3, 112)) for p in c[1:]]
        if i % 4 == 0: put(fx, noise(3, 1800, 14000, i) * np.exp(-tt(3.) * 1.5)[:, None], i * 8, .9); put(fx, braam(r if r > 33 else r + 12, 4, i), i * 8, .30)
        if i % 4 == 3: t = tt(4 * Q); put(fx, noise(4 * Q, 500, 9000, 5)[:len(t)] * ((t / t[-1]) ** 3)[:len(t), None], i * 8 + 4, .9)
    vl = [(a, d * .96, p + 12 if p < 70 else p, 104) for a, d, p in MEL]
    A = pool((42, ce, None, 44, None, 0, False, .005), (48, st, None, 78, None, 0, False, .006), (60, [(a, d * .96, p - 12, 118) for a, d, p in MEL], None, 60, lip), (48, vl, lambda b: .8, 84), (43, ce, None, 60, None, 0, False, .005)); D = duck[:, None]
    m = wet(hp(bs, 60) * D, TIGHT, .08) * .95 + wet(dr, TIGHT, .16) * 1.0 + wet(shelf(A[0], 1500, 5) * 1.7 + A[4] * .6, TIGHT, .3) * (.45 + .55 * D) + wet(A[1] * 1.6 + A[2] * 1.7 + A[3] * 1.2, BIG, .34) * (.45 + .55 * D) + wet(fx, BIG, .4) * .36; m = m / np.quantile(np.abs(m), .9995); return norm(np.tanh(m * 1.1), .92, .195)
def boss():
    dr, fx = (np.zeros((N, 2), np.float32) for _ in range(2)); ch, og, tb, ti, vs, lo = [], [], [], [], [], []; K = kick(); SN = snare(9)
    for i, (_, r, c) in enumerate(CH):
        root = r + (12 if r < 34 else 0); ch += [(i * 8, 7.8, p, 104) for p in c] + [(i * 8, 7.8, c[-1] + 12, 88)]; og += [(i * 8, 7.9, p, 88) for p in (root, root + 12, c[0], c[2])]
        t = tt(6.); put(fx, sum(np.sin(2 * np.pi * hz(48) * h * t + h) * np.exp(-t * (.55 + .22 * h)) / (1 + .4 * h) for h in (.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.2)), i * 8, .20 if i % 2 == 0 else .10)   # his bell, on every other change
        for b in range(8):
            for q in (0, .25, .5): put(dr, K, i * 8 + b + q + (0 if b % 2 == 0 else .25), .8 if q == 0 else .5)
            if b % 2: put(dr, SN, i * 8 + b, .85)
            put(dr, drum(46 + 9 * (b % 3), 1.0, 5, .35, 100 + b % 4), i * 8 + b, .75 if b % 4 == 0 else .4, .5 * np.sin(b * 2.1))
            vs += [(i * 8 + b + q / 4, .2, (c[0], c[1], c[2], c[3], c[2], c[1], c[3], c[2])[(q + b * 4) % 8] + 12, 110 if q == 0 else 78) for q in range(4)]; lo += [(i * 8 + b, .45, root, 116), (i * 8 + b + .5, .22, root, 92), (i * 8 + b + .75, .22, root + (1 if b == 7 else 0), 96)]
        tb += [(i * 8 + a, d, p, 122) for a, d, p in ((0, 1.4, root + 12), (1.5, .45, root + 12), (2, 1.8, root + 19), (4, 1.4, root + 15), (5.5, .45, root + 13), (6, 1.8, root + 12))]; ti += [(i * 8 + q, .5, root + 12, 118 - 20 * (q % 1 > 0)) for q in (0, 1.5, 2, 4, 5.5, 6, 6.5, 7, 7.25, 7.5, 7.75)]
        if i % 4 == 0: put(fx, noise(3, 1800, 14000, i) * np.exp(-tt(3.) * 1.5)[:, None], i * 8, .9)
        if i % 2 == 0: put(fx, braam(root, 5, i), i * 8, .5)
    A = pool((52, ch, lambda b: swell(b, 8, .6, 1), 64), (19, og, None, 64), (57, tb, None, 78), (47, ti, None, 58), (48, vs, None, 44, None, 0, False, .005), (43, lo, None, 70, None, 0, False, .005), (56, [(a, d * .96, p + 12 if p < 72 else p, 122) for a, d, p in MEL], None, 50, lip), (60, [(a, d * .96, p, 120) for a, d, p in MEL], None, 82, lip))
    m = wet(A[0] * 2.2 + A[1] * .55, BIG, .6) + wet(A[2] * 1.7 + A[6] * 1.5 + A[7] * 1.5, BIG, .34) + wet(A[3] * 2.2, BIG, .3) + wet(A[4] * 1.5 + shelf(A[5], 1200, 5) * 1.5, TIGHT, .3) + wet(dr, TIGHT, .22) * .85 + wet(fx, BIG, .5) * .8; m = m / np.quantile(np.abs(m), .9995); return norm(np.tanh(m * 1.15), .93, .205)
if __name__ == '__main__':
    o = sys.argv[1]; os.makedirs(o, exist_ok=True)
    for k in sys.argv[2:] or ['calm', 'fight', 'boss']: x = globals()[k](); save(np.concatenate([x[-SR // 2:], x, x[:SR // 2]]), f'{o}/m_{k}.mp3', '128k'); print(k, 'loop %.4f peak %.2f rms %.3f' % (N / SR, np.abs(x).max(), np.sqrt((x ** 2).mean())), flush=True)
