# The radio of Ninth & Nowhere, and what plays when it gets loud. Six original pieces, each written here from its own chords, beat and tune:
#   tide  soft late-night soul, 84     block  dusty boom-bap, 92     gold  brass funk, 108     wire  driving synths, 124     chase  drums and low strings, 136     sneak  held breath, 90
# Orchestra: MuseScore General (MIT) through FluidSynth; drums, synths, room and master from titans/ombra/tools/score.py.  python3 tools/score.py outdir name
import os, sys
_o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../titans/ombra/tools/score.py'); _t = open(_o).read(); W = sys.argv[2]; B = dict(tide=84, block=92, gold=108, wire=124, chase=136, sneak=90)[W]; BR = dict(tide=24, block=28, gold=32, wire=36, chase=16, sneak=16)[W]
_t = _t.replace('BPM = 140', f'BPM = {B}').replace('BARS = 32', f'BARS = {BR}').replace('default_rng(12)', f'default_rng({B})'); exec(compile(_t[:_t.index('def bed():')], 'ombra', 'exec')); exec(compile(_t[_t.index('def growl('):_t.index('TR = [(0')], 'ombra', 'exec'))
ex = lambda d, k: np.exp(-tt(d) * k); hat = lambda s, o=0: noise(.3 if o else .07, 7000, 15000, s)[:, 0] * ex(.3 if o else .07, 11 if o else 60)
def soft(): t = tt(.4); return sat(np.sin(2 * np.pi * np.cumsum(48 + 90 * np.exp(-t * 34)) / SR) * np.exp(-t * 8) * 1.2, 1.4)
def rim(s): return (noise(.12, 900, 6000, s)[:, 0] * ex(.12, 46) * 3 + np.sin(2 * np.pi * 410 * tt(.12)) * ex(.12, 60))
def clapx(s): x = np.zeros(int(.35 * SR)); [np.add.at(x, int(a * SR) + np.arange(int(.2 * SR)), noise(.2, 900, 7000, s + i)[:int(.2 * SR), 0] * ex(.2, 34 if i < 3 else 16)) for i, a in enumerate((0, .011, .023, .034))]; return x * 2.4
def pads(CH, L, prog, up=0, v=54): return (prog, [(i * L, L * .98, p + up, v) for i, (r, c) in enumerate(CH) for p in c], None, 64)
def lead(M, prog, v=88, pan=64, up=0): return (prog, [(a, d * .96, p + up, v) for a, d, p in M], lambda b: .8, pan)
def rep(M, step, n, f=lambda i, p: p): return [(a + i * step, d, f(i, p)) for i in range(n) for a, d, p in M]
def duckd(at, k=.6, r=.12): D = np.ones(N, np.float32); [np.minimum.at(D, (int(round(b * Q * SR)) + np.arange(int(.3 * SR))) % N, 1 - k * np.exp(-np.arange(int(.3 * SR)) / (r * SR))) for b in at]; return D[:, None]
dr = np.zeros((N, 2), np.float32); T4 = BR * 4
if W == 'tide':   # Eb: a slow car by the river with the window down
    CH = [(39, (58, 62, 65, 67)), (36, (58, 60, 63, 67)), (41, (56, 60, 63, 67)), (34, (56, 60, 62, 67)), (39, (58, 62, 65, 70)), (43, (58, 62, 65, 67)), (44, (55, 60, 63, 67)), (34, (56, 62, 63, 68))] * 3; ep, bs = [], []; k = soft()
    for i, (r, c) in enumerate(CH):
        for b, L, v in ((0, 1.4, 66), (1.75, .9, 48), (2.5, 1.4, 58)): ep += [(i * 4 + b + .03 * q, L, p, v - 4 * q) for q, p in enumerate(c)]
        bs += [(i * 4, 1.3, r, 96), (i * 4 + 1.5, .4, r + 7, 74), (i * 4 + 2.5, .9, r, 88), (i * 4 + 3.5, .4, r + (10 if i % 2 else 12), 72)]
        for b in (0, 2.5): put(dr, k, i * 4 + b, .9)
        for b in (1, 3): put(dr, rim(i % 4 + b), i * 4 + b, .5); put(dr, hat(b, 1), i * 4 + b + .52, .07, .3)
        for b in range(8): put(dr, hat(b), i * 4 + b / 2 + (.06 if b % 2 else 0), .10 if b % 2 else .16, .2)
    M = [(.5, .5, 70), (1, 1, 74), (2, 2.5, 72), (5, .5, 70), (5.5, .5, 67), (6, 2.5, 70), (9, .5, 68), (9.5, .5, 72), (10, 1, 75), (11, 1.5, 74), (13, .5, 72), (13.5, .5, 70), (14, 2, 67)]; mel = rep(M, 16, 6, lambda i, p: p + (0, 0, 5, 0, 3, 0)[i] if i != 5 else p)
    A = pool((4, ep, None, 58, None, 0, False, .012), (33, bs, None, 62, None, 0, False, .010), (65, [(a, d * .97, p, 84) for a, d, p in mel if a >= 32], lambda b: .72, 54), pads(CH, 4, 89, 0, 46), lead([m for m in mel if m[0] < 32], 11, 70, 80, 12)); D = duckd([i * 4 + b for i in range(BR) for b in (0, 2.5)], .3)
    m = wet(A[0] * D, BIG, .28) * 1.1 + wet(low(A[1], 160, 3), TIGHT, .06) * 1.25 + wet(hp(A[2], 180), BIG, .45) * 1.0 + wet(A[3] * D, BIG, .5) * .55 + wet(A[4], BIG, .5) * .7 + wet(dr, TIGHT, .25) * .9; out = norm(m, .9, .15)
elif W == 'block':   # C minor: a piano loop off a worn record
    CH = [(36, (55, 58, 63)), (44, (56, 60, 63)), (41, (53, 56, 60)), (43, (53, 59, 62))] * 7; pn, bs = [], []; K = kick(); S = snare(7); rec = noise(N / SR + .1, 1200, 9000, 5)[:N]
    for i, (r, c) in enumerate(CH):
        pn += [(i * 4 + b, L, p + up, v) for b, L, up, v in ((0, 1.3, 0, 88), (1.5, .4, 12, 70), (2.25, .6, 0, 74), (3.25, .6, 12, 62)) for p in c]; bs += [(i * 4 + b, L, r, v) for b, L, v in ((0, .9, 112), (1.75, .4, 90), (2.5, 1.2, 104))]
        if i % 14 > 1:
            for b in ((0, 2.5, 2.75) if i % 2 else (0, 1.75, 2.5)): put(dr, K, i * 4 + b, .95)
            for b in (1, 3): put(dr, S, i * 4 + b + .015, .72)
        for b in range(8): put(dr, hat(b % 3), i * 4 + b / 2 + (.09 if b % 2 else 0), .13 if b % 2 else .22, -.2)
        if i % 4 == 3: put(dr, hat(9, 1), i * 4 + 3.5, .2, .2)
    M = [(2, .5, 75), (2.5, .5, 74), (3, .75, 72), (4.5, .5, 70), (5, 1.5, 67), (10, .5, 72), (10.5, .5, 74), (11, .75, 75), (12.5, .5, 77), (13, 1, 74), (14, 1.5, 71)]
    A = pool((0, pn, None, 60, None, 0, False, .012), (32, bs, None, 64, None, 0, False, .010), (73, [(a, d, p + 12, 74) for a, d, p in rep(M, 16, 7) if (a // 16) % 3], lambda b: .7, 80), (48, [(i * 4, 3.9, p + 12, 44) for i, (r, c) in enumerate(CH) for p in c if i % 8 > 3], None, 50)); D = duckd([i * 4 for i in range(BR)], .35)
    m = lp(wet(A[0], TIGHT, .2), 3600) * 1.5 * D + low(A[1], 140, 5) * 1.35 + wet(A[2], BIG, .4) * .8 + lp(A[3], 2600) * .6 * D + wet(dr, TIGHT, .12) * 1.0 + rec * .012; out = norm(np.tanh(m * 1.15), .92, .19)
elif W == 'gold':   # E minor going major on the turn: horns with their shoes shined
    CH = ([(40, (59, 62, 66, 67))] * 4 + [(45, (55, 61, 64, 66)), (45, (55, 61, 64, 66)), (40, (59, 62, 66, 67)), (47, (57, 61, 63, 66))]) * 4; K = kick(); bs, gt, hn, sx = [], [], [], []
    for i, (r, c) in enumerate(CH):
        o = i * 4; bs += [(o + b, L, r + s, v) for b, L, s, v in ((0, .4, 0, 118), (.75, .2, 0, 90), (1, .3, 12, 104), (1.75, .2, 10, 92), (2.25, .3, 7, 100), (2.75, .2, 10, 88), (3, .3, 12, 104), (3.5, .4, 3 if i % 2 else 5, 96))]; gt += [(o + b / 4, .10, p + 12, 96 if b % 4 == 2 else 62) for b in (0, 2, 3, 6, 7, 10, 11, 14) for p in c[1:]]
        if i % 2: hn += [(o + b, L, p + 12, v) for b, L, v in ((0, .22, 118), (.5, .2, 104), (1.75, .5, 122)) for p in c]
        if i % 8 == 7: hn += [(o + 2 + b * .25, .2, 71 + (0, 2, 3, 5, 7, 8, 10, 12)[b], 100 + 3 * b) for b in range(8)]
        for b in (0, 1.75, 2.5): put(dr, K, o + b, .85)
        for b in (1, 3): put(dr, snare(5), o + b, .55); put(dr, clapx(40), o + b, .35)
        for b in range(16): put(dr, hat(b % 5, b % 8 == 6), o + b / 4, .20 if b % 4 == 2 else .10, .25); put(dr, drum(300 + 60 * (b % 3), .15, 26, .3, b, .2), o + b / 4, .10 if b % 4 in (0, 3) else 0, -.5)
    M = [(0, .5, 76), (.75, .25, 74), (1, .75, 71), (2, .5, 74), (2.5, 1, 76), (4, .5, 79), (4.5, .5, 78), (5, .5, 76), (5.5, .5, 74), (6, 1.5, 71), (8, .5, 76), (8.75, .25, 78), (9, .75, 79), (10, .5, 81), (10.5, 1.2, 83), (12, .5, 81), (12.5, .5, 79), (13, .5, 78), (13.5, .5, 74), (14, 1.6, 76)]
    A = pool((36, bs, None, 62, None, 0, False, .005), (28, gt, None, 34, None, 0, False, .005), (61, hn, None, 74, None, 0, False, .006), (66, [(a, d * .9, p, 108) for a, d, p in rep(M, 16, 8) if (a // 32) % 2], None, 60), (18, [(i * 4, 3.9, p, 58) for i, (r, c) in enumerate(CH) for p in c], None, 90)); D = duckd([i * 4 for i in range(BR)], .25)
    m = low(A[0], 140, 4) * 1.35 + hp(A[1], 300) * 1.1 + wet(shelf(A[2], 2500, 3), TIGHT, .3) * 1.5 + wet(A[3], TIGHT, .3) * 1.15 + wet(A[4], BIG, .2) * .4 * D + wet(dr, TIGHT, .14) * .95; out = norm(np.tanh(m * 1.1), .92, .19)
elif W == 'wire':   # A minor at night: everything on the grid and the hood reflecting signs
    CH = [(33, (57, 60, 64)), (29, (57, 60, 65)), (36, (55, 60, 64)), (31, (55, 59, 62))] * 9; K = kick(); bs, ar = np.zeros((N, 2), np.float32), np.zeros((N, 2), np.float32); mm = {}
    def sy(p, L, k, c, s):
        if (p, L, k, c) not in mm: d = L * Q; t = tt(d); x = saw(hz(p), d, 5, .09, s); X = np.fft.rfft(x, axis=0); F = np.fft.rfftfreq(len(t), 1 / SR); mm[p, L, k, c] = (np.fft.irfft(X / np.sqrt(1 + (F / c) ** 4)[:, None], len(t), axis=0) * .6 + np.fft.irfft(X / np.sqrt(1 + (F / (c * 3)) ** 4)[:, None], len(t), axis=0) * np.exp(-t * k * 2)[:, None]) * (np.exp(-t * k) * np.minimum(1, t * 400) * np.minimum(1, (d - t) * 200))[:, None]
        return mm[p, L, k, c]
    for i, (r, c) in enumerate(CH):
        o = i * 4; on = i % 18 > 1
        for b in range(8): put(bs, sy(r + 12 * (b % 2), .48, 5, 420, 3), o + b / 2, .9)
        for b in range(16): put(ar, sy((c + (c[0] + 12, c[1] + 12))[(0, 2, 1, 3, 2, 4, 3, 1)[b % 8]] + 12, .24, 9, 1600 + 900 * np.sin(i / 36 * 6.28) + 900, 5), o + b / 4, .34, .5 * np.sin(b))
        if on:
            for b in range(4): put(dr, K, o + b, 1.0)
            for b in (1, 3): put(dr, snare(6), o + b, .5); put(dr, clapx(50), o + b, .4)
            for b in range(4): put(dr, hat(b, 1), o + b + .5, .22, .1)
        if i % 9 == 8: [put(dr, drum(180 - 14 * q, .5, 9, .4, 60 + q), o + 2 + q / 4, .8, (q - 4) / 5) for q in range(8)]
    M = [(0, 1.5, 76), (1.5, .5, 74), (2, 2, 72), (4, 1.5, 72), (5.5, .5, 74), (6, 2, 69), (8, 1.5, 67), (9.5, .5, 72), (10, 1, 76), (11, 1, 79), (12, 3.6, 74)]
    A = pool((81, [(a, d * .97, p, 84) for a, d, p in rep(M, 16, 9) if 1 < a // 16 < 8 and a // 16 != 4], None, 64), pads(CH, 4, 50, 12, 62), pads(CH, 4, 52, 0, 50)); D = duckd(range(T4), .65)
    m = hp(bs, 40) * D * 1.0 + wet(ar, BIG, .3) * (.4 + .6 * D) * .8 + wet(A[0], BIG, .4) * .95 + wet(A[1], BIG, .5) * D * .9 + wet(A[2], BIG, .5) * D * .5 + wet(dr, TIGHT, .1) * .95; out = norm(np.tanh(m * 1.1), .92, .19)
else:   # chase and sneak share four chords so that one can hand over to the other
    ch = W == 'chase'; CH = [(38, (57, 62, 65)), (38, (57, 62, 65)), (34, (58, 62, 65)), (36, (55, 60, 64)), (38, (57, 62, 65)), (41, (57, 60, 65)), (43, (58, 62, 67)), (33, (57, 61, 64))] * 2; ce, st, pz = [], [], []; K = kick(); bs = np.zeros((N, 2), np.float32)
    for i, (r, c) in enumerate(CH):
        o = i * 4
        if ch:
            ce += [(o + q / 4, .2, r + 12 + (0, 0, 12, 0, 0, 7, 0, 3, 0, 0, 12, 0, 10, 0, 7, 3)[q], 118 if q % 4 == 0 or q == 6 else 82) for q in range(16)]; st += [(o + q, .3, p + 12, v) for q, v in ((0, 118), (1.5, 100), (3, 112)) for p in c]
            for q in ((0, .75, 1.5, 2.5, 3.25) if i % 2 else (0, 1.5, 2, 2.75)): put(dr, drum(64, .7, 7, .4, 80 + int(q * 4)), o + q, 1.0, -.2); put(dr, K, o + q, .7)
            for q in (1, 3): put(dr, snare(4), o + q, .55); put(dr, drum(108, .5, 9, .5, 91), o + q, .6, .4)
            for q in range(16): put(dr, hat(q % 5), o + q / 4, .24 if q % 4 == 0 else .11, .4 * (-1) ** q)
            for q, L in ((0, .7), (1.5, .45), (2.75, .7)): put(bs, growl(r if r > 35 else r + 12, L, 2, 'wub', i % 4), o + q, .55)
            if i % 4 == 3: [put(dr, drum(120 - 6 * q, .5, 9, .5, 90 + q), o + 2 + q / 4, .5 + .06 * q, (q - 4) / 6) for q in range(8)]
        else:
            st += [(o, 3.9, p + (0 if i % 2 else 12), 44) for p in c]; pz += [(o + b, .3, p, v) for b, p, v in ((0, r + 12, 84), (1.5, c[0], 60), (2.5, c[1], 66), (3.25, c[0] + 12, 52))]; put(dr, drum(46, .9, 5, .05, 70, .05), o, .8); put(dr, drum(46, .9, 5, .05, 71, .05), o + .35, .5)
            for q in range(8): put(dr, hat(q % 4), o + q / 2, .05, .5 * (-1) ** q)
    A = pool((42, ce, None, 48, None, 0, False, .005) if ch else (45, pz, None, 60), (48, st, None, 74) if ch else (44, st, lambda b: .55 + .25 * np.sin(b * .39), 64), (60, [(i * 4, 3.6, c[2], 112) for i, (r, c) in enumerate(CH) if i % 4 < 3], None, 60) if ch else (49, [(i * 4, 3.9, r + 12, 46) for i, (r, c) in enumerate(CH)], None, 40))
    m = (wet(shelf(A[0], 1500, 4), TIGHT, .25) * 1.7 + wet(A[1], BIG, .3) * 1.4 + wet(A[2], BIG, .4) * 1.2 + wet(dr, TIGHT, .18) + hp(bs, 50) * .8) if ch else (wet(A[0], BIG, .4) * 1.6 + wet(A[1], BIG, .5) * .9 + wet(A[2], BIG, .5) * .8 + wet(dr, TIGHT, .3) * .9); out = norm(np.tanh(m * 1.05) if ch else m, .92, .185 if ch else .10)
f = f'{sys.argv[1]}/{"r_" if W in ("tide", "block", "gold", "wire") else "m_"}{W}.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', f], input=np.clip(out, -1, 1).astype('<f4').tobytes(), check=True); print(W, round(N / SR, 1), 's')
