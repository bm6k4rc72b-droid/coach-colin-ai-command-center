# The score of Ombra Protocol, written and mixed here as five layers that always run in step, so the game can blend them live.
# Orchestra: the MuseScore General sound bank (MIT) played by FluidSynth. Synths, drums, hall and master: this file.
#   apt-get install fluidsynth musescore-general-soundfont-lossless ffmpeg;  python3 score.py outdir
import os, struct, subprocess, sys, tempfile, wave
from concurrent.futures import ThreadPoolExecutor
import numpy as np
SR = 44100; BPM = 84; BARS = 24; Q = 60 / BPM; N = int(round(BARS * 4 * Q * SR)); SF = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'; rng = np.random.default_rng(12)
CH = [('Dm', 38, (50, 57, 62, 65)), ('Dm', 38, (50, 57, 62, 65)), ('Eb', 39, (51, 58, 63, 67)), ('Dm', 38, (50, 57, 62, 65)), ('Bb', 34, (46, 58, 62, 65)), ('Gm', 43, (50, 55, 62, 70)), ('Eb', 39, (51, 58, 63, 67)), ('A', 33, (49, 57, 61, 64)), ('Dm', 38, (50, 57, 65, 69)), ('Cm', 36, (48, 55, 63, 67)), ('Bb', 34, (46, 58, 62, 70)), ('Eb', 39, (51, 58, 67, 70))]
# ---- the orchestra
def vlq(n):
    b = [n & 127]; n >>= 7
    while n: b.append(n & 127 | 128); n >>= 7
    return bytes(reversed(b))
def play(prog, notes, expr=None, pan=64, bend=None, bank=0, drum=False, loose=.010, gain=.55):   # notes: beat, length, pitch, velocity. Played twice; the second time round is kept, so every tail is in place
    ch = 9 if drum else 0; ev = [(0, 0, bytes([0xB0 | ch, 0, bank])), (0, 1, bytes([0xC0 | ch, prog])), (0, 2, bytes([0xB0 | ch, 10, pan])), (0, 2, bytes([0xB0 | ch, 7, 112]))]; tk = lambda b: max(0, int(round(b * 480)))
    for r in (0, BARS * 4):
        for b, d, p, v in notes:
            j = rng.normal() * loose / Q; ev += [(tk(b + r + j), 5, bytes([0x90 | ch, int(p), int(np.clip(v + rng.normal() * 4, 1, 127))])), (tk(b + r + d + j), 3, bytes([0x80 | ch, int(p), 0]))]
        if expr: ev += [(tk(r + b / 4), 4, bytes([0xB0 | ch, 11, int(np.clip(expr(b / 4) * 127, 0, 127))])) for b in range(BARS * 16)]
        if bend: ev += [(tk(r + b / 8), 4, bytes([0xE0 | ch, (x := int(np.clip(8192 + bend(b / 8) * 4096, 0, 16383))) & 127, x >> 7])) for b in range(BARS * 32)]
    ev.sort(key=lambda e: e[:2]); out = b'\x00\xff\x51\x03' + int(6e7 / BPM).to_bytes(3, 'big'); t = 0
    for a, _, m in ev: out += vlq(a - t) + m; t = a
    out += vlq(480 * 8) + b'\xff\x2f\x00'; d = tempfile.mkdtemp(); f = d + '/a.mid'; open(f, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(out)) + out)
    subprocess.run(['fluidsynth', '-ni', '-F', d + '/a.wav', '-r', str(SR), '-g', str(gain), '-R', '0', '-C', '0', SF, f], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); w = wave.open(d + '/a.wav'); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2).astype(np.float32) / 32768; x = x[N:2 * N]; return np.pad(x, ((0, N - len(x)), (0, 0)))
# ---- everything below lives on a loop: what runs off the end comes in at the start
def fft(x, f): X = np.fft.rfft(x, axis=0); return np.fft.irfft(X * f[:, None], N, axis=0).astype(np.float32)
FQ = np.fft.rfftfreq(N, 1 / SR); lp = lambda x, c, o=2: fft(x, 1 / np.sqrt(1 + (FQ / c) ** (2 * o))); hp = lambda x, c, o=2: fft(x, 1 - 1 / np.sqrt(1 + (FQ / c) ** (2 * o))); shelf = lambda x, c, db: fft(x, 1 + (10 ** (db / 20) - 1) / (1 + (c / np.maximum(FQ, 1)) ** 2)); low = lambda x, c, db: fft(x, 1 + (10 ** (db / 20) - 1) / (1 + (FQ / c) ** 4)); bell = lambda x, c, w, db: fft(x, 1 + (10 ** (db / 20) - 1) * np.exp(-(np.log2(np.maximum(FQ, 1) / c) / w) ** 2))
def hall(T, pre, bright, seed):   # a very large room: early walls, then a long dark tail that closes from the top down
    r = np.random.default_rng(seed); n = min(N, int(SR * T * 1.3)); t = np.arange(n) / SR; h = np.zeros((N, 2), np.float32)
    for lo, hi, k in ((60, 300, 1.05), (300, 1200, 1), (1200, 4000, .62), (4000, 11000, .34)):
        z = r.normal(size=(n, 2)); F = np.fft.rfftfreq(n, 1 / SR); z = np.fft.irfft(np.fft.rfft(z, axis=0) * ((F > lo) & (F < hi))[:, None], n, axis=0); h[:n] += (z * (np.exp(-6.9 * t / (T * k)) * (1 - np.exp(-t / .05)))[:, None] * (1 if hi < 4000 else bright)).astype(np.float32)
    for i in range(14): h[int(SR * r.uniform(.011, .095)), i % 2] += r.uniform(-1, 1) * 9
    h = np.roll(h, int(pre * SR), 0); return np.fft.rfft(h / np.sqrt((h ** 2).sum(0)), axis=0)
BIG = hall(5.2, .035, .8, 1); TIGHT = hall(1.9, .012, 1, 2); wet = lambda x, H, k: x + k * np.fft.irfft(np.fft.rfft(x, axis=0) * H, N, axis=0).astype(np.float32); sat = lambda x, g: np.tanh(x * g) / np.tanh(g)
def put(b, x, beat, g=1, pan=0):
    x = np.asarray(x, np.float32); x = x if x.ndim > 1 else x[:, None] * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)], np.float32) * 1.41; i = (int(round(beat * Q * SR)) + np.arange(len(x))) % N; np.add.at(b, i, x * g)
hz = lambda p: 440 * 2 ** ((p - 69) / 12); tt = lambda d: np.arange(int(d * SR)) / SR
def saw(f, d, n=7, det=.10, seed=0):   # a stack of saws a little out of tune, wide
    r = np.random.default_rng(seed); t = tt(d); o = np.zeros((len(t), 2))
    for i in range(n): c = f * 2 ** ((i - (n - 1) / 2) * det / 12); ph = c * t + r.random() + .0016 * np.sin(2 * np.pi * r.uniform(.15, .5) * t) * c * .2; k = min(40, int(9000 / c)); s = sum(np.sin(2 * np.pi * h * ph) / h * np.exp(-h * .02) for h in range(1, max(2, k))); a = r.uniform(.15, .85); o += s[:, None] * np.array([a, 1 - a])
    return o / n
def noise(d, lo, hi, seed): r = np.random.default_rng(seed); n = int(d * SR); F = np.fft.rfftfreq(n, 1 / SR); return np.fft.irfft(np.fft.rfft(r.normal(size=(n, 2)), axis=0) * (1 / np.sqrt(1 + (F / hi) ** 6) * (1 - 1 / np.sqrt(1 + (F / lo) ** 6)))[:, None], n, axis=0)
def drum(f, d, k, click, seed, hit=.35): t = tt(d); r = np.random.default_rng(seed); b = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.5 * np.exp(-t * 38))) / SR) * np.exp(-t * k) + .45 * np.sin(2 * np.pi * f * 1.59 * t) * np.exp(-t * k * 2) + .25 * np.sin(2 * np.pi * f * 2.14 * t) * np.exp(-t * k * 3); s = noise(d, 160, 2600, seed)[:, 0] * np.exp(-t * 26) * hit * 2 + r.normal(size=len(t)) * np.exp(-t * 340) * click; return sat(b * 1.3 + s, 1.6)
def braam(p, d, seed=0): t = tt(d); x = saw(hz(p), d, 9, .16, seed) + .8 * saw(hz(p + 12), d, 7, .12, seed + 1) + .35 * saw(hz(p + 19), d, 5, .1, seed + 2); e = (1 - np.exp(-t * 9)) * np.exp(-t * 1.05); X = np.fft.rfft(x * e[:, None], axis=0); F = np.fft.rfftfreq(len(t), 1 / SR); a = np.fft.irfft(X / np.sqrt(1 + (F / 420) ** 4)[:, None], len(t), axis=0); b = np.fft.irfft(X / np.sqrt(1 + (F / 2600) ** 4)[:, None], len(t), axis=0); o = np.exp(-t * 2.6)[:, None] * (1 - np.exp(-t * 14))[:, None]; y = sat((a * 1.8 + b * o * 1.7) * 2.4, 2.4); s = np.sin(2 * np.pi * hz(p) * t) * e; return y + s[:, None] * .9
swell = lambda b, L=8, lo=.45, hi=.95: lo + (hi - lo) * np.sin(np.pi * (b % L) / L) ** 1.4
def norm(x, peak=.82, rms=None):
    k = peak / np.abs(x).max(); y = x * k
    if rms: g = rms / np.sqrt((y ** 2).mean()); y = sat(y * g, 1.0) if (np.abs(y).max() * g > 1) else y * g; y = y * min(1, .93 / np.abs(y).max())
    return y
# ---- 1. the bed: basses, cellos, breath and a floor you feel before you hear
def bed():
    lowN, mid, hi = [], [], []
    for i, (_, r, c) in enumerate(CH): b = i * 8; lowN += [(b, 7.95, r, 74), (b, 7.95, r + 12, 62)]; mid += [(b + .02 * k, 7.9, p, 60) for k, p in enumerate(c[:3])]; hi += [(b + 4, 3.95, c[2] + 12, 44), (b + 4, 3.95, c[3] + 12, 40)] if i > 3 else []
    with ThreadPoolExecutor(4) as X: A = [f.result() for f in (X.submit(play, 43, lowN, lambda b: swell(b), 74), X.submit(play, 49, mid, lambda b: swell(b, 8, .3, .85), 54), X.submit(play, 44, hi, lambda b: swell(b, 8, .1, .7), 44), X.submit(play, 42, [(b, d, p + 0, v - 6) for b, d, p, v in lowN if p > 44], lambda b: swell(b + 4), 88))]
    s = np.zeros((N, 2), np.float32)
    for i, (_, r, c) in enumerate(CH):
        t = tt(8 * Q + 1.4); e = np.minimum(1, t / 1.1) * np.minimum(1, (t[-1] - t) / 1.4); f = hz(r); put(s, (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * 2 * f * t + .6 * np.sin(2 * np.pi * .21 * t))) * e, i * 8, .30); x = saw(f * 2, t[-1] + 1 / SR, 5, .07, i)[:len(t)]; put(s, x * e[:len(x), None], i * 8, .16)
    s = lp(s, 330, 1); br = np.zeros((N, 2), np.float32)
    for i in range(12): d = 8 * Q; t = tt(d); put(br, noise(d, 180, 900 + 260 * (i % 3), 40 + i) * (np.sin(np.pi * t / d) ** 2.2)[:, None], i * 8 + 2, .030 if i % 2 else .045)
    return norm(low(wet(A[0] * 1.3 + A[1] * .8 + A[2] * .5 + A[3] * .7, BIG, .55), 90, 3) + s * .62 + wet(br, BIG, .6), .8, .125)
# ---- 2. the voices: one singer in the open, and men answering from far below
MEL = [(2, 3, 69), (5, .5, 70), (5.5, .5, 69), (6, 3.6, 67), (10, 1, 65), (11, .5, 63), (11.5, 3.4, 62), (18, 2.5, 70), (20.5, .5, 72), (21, .5, 70), (21.5, 2.4, 67), (25, 1, 65), (26, .5, 67), (26.5, .5, 65), (27, 4, 62), (33, 3, 74), (36, 1, 72), (37, .5, 70), (37.5, 3, 69), (42, 2, 70), (44, .5, 69), (44.5, .5, 67), (45, 3, 70), (50, 2.6, 75), (52.6, .4, 74), (53, .5, 72), (53.5, 2.4, 70), (57, 2, 69), (59, .5, 70), (59.5, .5, 69), (60, 3.8, 73), (64, 4, 74), (68, 1.5, 77), (69.5, .5, 75), (70, 3, 74), (74, 2.4, 75), (76.4, .6, 74), (77, 3, 72), (80, 3, 74), (83, 1, 77), (84, .5, 79), (84.5, 3.2, 77), (88, 2, 79), (90, .5, 77), (90.5, .5, 75), (91, 1, 74), (92, 3.6, 75)]
def slide(b):   # lean into every note from below, then let it shake
    for a, d, p in MEL:
        if a <= b < a + d: u = b - a; return -.55 * np.exp(-u * 7) + (.11 * np.sin(2 * np.pi * 5.1 * u * Q) * min(1, u / 1.6) if d > 1.5 else 0)
    return 0
def voice():
    e = lambda b: next((.55 + .42 * np.sin(np.pi * min(1, (b - a) / d + .12)) for a, d, p in MEL if a <= b < a + d), .3); m = [(a, d * .98, p, 84) for a, d, p in MEL]; ch = []; men = []
    for i, (_, r, c) in enumerate(CH):
        if i > 3: ch += [(i * 8 + .03 * k, 7.8, p, 66) for k, p in enumerate(c)]
        men += [(i * 8 + b, d, p, v) for b, d, v in ((0, 1.6, 92), (3, .7, 74), (4, 2.6, 86)) for p in (r + 12, r + 19)] if i in (2, 3, 6, 7, 8, 9, 10, 11) else []
    with ThreadPoolExecutor(4) as X: A = [f.result() for f in (X.submit(play, 53, m, e, 60, slide), X.submit(play, 69, m, lambda b: e(b) * .7, 70, slide), X.submit(play, 52, ch, lambda b: swell(b, 8, .35, .95), 64), X.submit(play, 52, men, None, 64), X.submit(play, 77, [(a, d, p - 12, 60) for a, d, p in MEL if d > 2], lambda b: e(b) * .7, 80, slide))]
    solo = A[0] * 1.25 + A[1] * .55 + A[4] * .30; solo = bell(solo, 2600, .7, 3); f = low(A[3], 220, 4); return norm(hp(wet(solo, BIG, 1.05) + wet(A[2] * .85 + f * 1.0, BIG, .9), 70), .8, .115)
# ---- 3. the pulse: strings in sixteenths over a machine that never stops
def pulse():
    v, c, z = [], [], []; P = (0, 7, 12, 7, 13, 12, 7, 5) 
    for i, (_, r, k) in enumerate(CH):
        for s in range(32): a = s % 8; hot = s % 16 in (0, 3, 6, 10, 12); c.append((i * 8 + s / 4, .17, r + 12 + P[a] * (a != 4 or i % 4 > 1) + (0 if r > 35 else 12), 104 if hot else 62)); (i > 3 and v.append((i * 8 + s / 4, .15, k[(s * 3) % 4] + 12, 96 if hot else 50)))
        z += [(i * 8 + b, .2, k[0] - 12, 100) for b in (0, 1.5, 3, 5, 6.5)]
    with ThreadPoolExecutor(3) as X: A = [f.result() for f in (X.submit(play, 48, c, None, 84, None, 0, False, .005), X.submit(play, 48, v, None, 40, None, 0, False, .006), X.submit(play, 45, z, None, 64))]
    s = np.zeros((N, 2), np.float32); t = tt(.21)
    for i, (_, r, k) in enumerate(CH):
        for q in range(32): cut = 260 + 900 * (.5 - .5 * np.cos(2 * np.pi * (i * 32 + q) / 256)); f = hz(r + (12 if q % 4 == 3 else 0)); x = sum(np.sin(2 * np.pi * h * f * t) / h / np.sqrt(1 + (h * f / (cut * (1 + 2 * np.exp(-t * 30)))) ** 4) for h in range(1, 24)); put(s, x * np.exp(-t * 11) * np.minimum(1, t * 900), i * 8 + q / 4, .30 if q % 4 else .42, .25 * (-1) ** q)
        for q in range(32): n = noise(.05, 5200, 12000, q % 7)[:, 0] * np.exp(-tt(.05) * 90); put(s, n, i * 8 + q / 4, .07 if q % 2 else .035, .6 * (-1) ** (q // 2))
        for b in range(8): put(s, drum(47, .5, 9, .10, 7), i * 8 + b, .42 if b % 2 == 0 else .20)
    return norm(wet(low(A[0], 200, 3) * 1.3 + A[1] * .8 + A[2] * .5, TIGHT, .42) + wet(sat(s, 1.3) * .8, TIGHT, .12), .85, .135)
# ---- 4. the war: drums the size of doors, low brass, and iron
def war():
    d = np.zeros((N, 2), np.float32); m = np.zeros((N, 2), np.float32); br = np.zeros((N, 2), np.float32); tk, tb, hn, ti = [], [], [], []
    for i, (_, r, c) in enumerate(CH):
        for bar in (0, 1):
            b0 = i * 8 + bar * 4; H = (0, 3, 6, 10, 12) if i < 8 else (0, 2, 3, 6, 8, 10, 11, 12, 14)
            for k, s in enumerate(H): big = s in (0, 6, 12); put(d, drum(52 if s in (0, 10) else 68 if big else 92, 1.5 if big else .8, 4.6 if big else 8, .5, 100 + (s + bar * 3) % 7, .45), b0 + s / 4 + rng.normal() * .012, .95 if s == 0 else .72 if big else .46, rng.uniform(-.35, .35)); tk.append((b0 + s / 4, .5, 41 if big else 48, 118 if big else 90))
            if bar and i % 2: [put(d, drum(120 - 9 * s, .7, 9, .6, 130 + s), b0 + 3 + s / 8, .25 + .075 * s, -.7 + .2 * s) for s in range(8)]
            t = tt(1.1); a = sum(np.sin(2 * np.pi * f * t + s) * np.exp(-t * k) * g for s, (f, k, g) in enumerate(((523, 6, .5), (1277, 8, .6), (2134, 9, .45), (3391, 12, .4), (5120, 16, .3)))) + noise(1.1, 2500, 9000, 9)[:, 0] * np.exp(-t * 60); put(m, sat(a, 1.2), b0 + (1 if bar else 3), .26 if i > 1 else .13, .5 if bar else -.45)
        ti += [(i * 8, 2, r + 0 if r > 35 else r + 12, 112), (i * 8 + 7.5, .5, r + 7, 84), (i * 8 + 7.75, .25, r + 7, 96)]; tb += [(i * 8 + b, l, p, v) for b, l, v in ((0, 2.6, 116), (3, .8, 92), (4, 1.2, 104), (6, 1.8, 108)) for p in (r, r + 12, r + 19)]
        hn += [(i * 8 + b, l, c[k] + (0 if i < 8 else 12 if c[k] < 60 else 0), 108) for b, l, k in (((0, 3, 1), (3, 1, 2), (4, 4, 3)) if i % 2 == 0 else ((0, 2, 3), (2, 2, 2), (4, 4, 1)))] if i > 3 else []
        if i % 2 == 0: put(br, braam(r if r > 35 else r + 12, 4.6, i), i * 8, .70 if i % 4 == 0 else .5)
    with ThreadPoolExecutor(4) as X: A = [f.result() for f in (X.submit(play, 116, tk), X.submit(play, 57, tb, lambda b: .7 + .3 * np.exp(-(b % 4) * .8), 78), X.submit(play, 60, hn, lambda b: swell(b, 8, .72, 1), 44), X.submit(play, 47, ti), X.submit(play, 58, [(b, l, p, v) for b, l, p, v in tb if p < 44], None, 90))]
    D = wet(low(d, 80, 3) + A[0] * .9 + A[3] * .8, TIGHT, .30); D = D + wet(d * .30, BIG, .8) * .35; B = wet(shelf(A[1] * .9 + A[2] * 1.25 + A[4] * .7, 1800, 4), BIG, .55); return norm(sat(D * .85, 1.25) + B * .95 + wet(br, BIG, .4) * .34 + wet(m, BIG, .7) * .5, .9, .17)
# ---- 5. the core: glass, breath and one chord that will not settle
def core():
    s = np.zeros((N, 2), np.float32); g = [];
    for i, (_, r, c) in enumerate(CH):
        for k, b in enumerate((0, .75, 1.5, 2.75, 4, 5.25, 6, 7.25)): p = (c[(k * 2 + i) % 4] + 24); t = tt(3.4); x = np.sin(2 * np.pi * hz(p) * t + 2.2 * np.exp(-t * 3) * np.sin(2 * np.pi * hz(p) * 3.51 * t)) * np.exp(-t * 1.7) * np.minimum(1, t * 400); put(s, x, i * 8 + b, .10 + .05 * (k % 3 == 0), np.sin(k * 2.1 + i) * .8)
        t = tt(8 * Q + 2); e = np.sin(np.pi * t / t[-1]) ** 1.3; put(s, sum(np.sin(2 * np.pi * hz(q) * t * (1 + .0008 * np.sin(2 * np.pi * .1 * t + j)) + j) for j, q in enumerate((c[1] + 12, c[2] + 12, c[2] + 13, c[3] + 12))) * e, i * 8, .040, .3 * (-1) ** i); g += [(i * 8, 7.8, q, 52) for q in (c[0], c[2] + 12, c[2] + 13)]
    with ThreadPoolExecutor(2) as X: A = [f.result() for f in (X.submit(play, 52, g, lambda b: swell(b, 8, .1, .8)), X.submit(play, 98, [(b, 1, p + 12, 50) for b, _, p in MEL if b % 2 == 0]))]
    return norm(hp(wet(s + A[0] * .6 + A[1] * .4, BIG, 1.3), 110), .75, .09)
def once(kind):   # short pieces played on top: the alarm, the held breath before a choice, the end of a mission
    d = {'braam': 5.6, 'rise': 4.2, 'win': 8.5, 'drop': 4.5}[kind]; o = np.zeros((N, 2), np.float32); n = int(d * SR)
    if kind == 'braam': put(o, braam(38, 5, 3), 0, .8); put(o, drum(44, 2.2, 3, .8, 5), 0, 1.1); put(o, braam(39, 2.6, 5), 2.5, .35)
    elif kind == 'rise': t = tt(4); put(o, noise(4, 300, 5000, 3) * ((t / 4) ** 3)[:, None], 0, .3); put(o, np.sin(2 * np.pi * np.cumsum(110 * 2 ** (t / 4 * 1.5)) / SR) * (t / 4) ** 2, 0, .3); put(o, saw(hz(50), 4, 7, .1) * ((t / 4) ** 2)[:, None], 0, .4)
    elif kind == 'drop': t = tt(4); put(o, np.sin(2 * np.pi * np.cumsum(24 + 60 * np.exp(-t * 1.6)) / SR) * np.exp(-t * .9), 0, 1); put(o, drum(40, 2, 3, .3, 5), 0, .8)
    else: x = play(52, [(0, 6, p, 104) for p in (50, 57, 62, 66, 69)]) + play(60, [(0, 6, p, 112) for p in (50, 57, 62, 66)]) + play(48, [(0, 6, p, 100) for p in (38, 50, 57, 62, 66, 74)]); o += x * 1.4; put(o, drum(46, 2, 3, .6, 5), 0, .9); put(o, drum(46, 2, 3, .6, 6), 1.5, .5)
    y = norm(wet(o, BIG, .5), .92)[:n]; e = np.minimum(1, np.arange(n)[::-1] / (SR * 1.2)); return y * e[:, None]
def save(x, f, k): p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', k, f], stdin=subprocess.PIPE); p.communicate(np.asarray(x, '<f4').tobytes())
if __name__ == '__main__':
    o = sys.argv[1]; os.makedirs(o, exist_ok=True); want = sys.argv[2:] or ['bed', 'voice', 'pulse', 'war', 'core', 'braam', 'rise', 'win', 'drop']
    for k in want:
        if k in ('bed', 'voice', 'pulse', 'war', 'core'): x = globals()[k](); save(np.concatenate([x[-SR // 2:], x, x[:SR]]), f'{o}/s_{k}.mp3', '128k')   # a little of the end before and the start after, so the loop points sit inside
        else: x = once(k); save(x, f'{o}/x_{k}.mp3', '128k')
        print(k, 'peak %.2f rms %.3f' % (np.abs(x).max(), np.sqrt((x ** 2).mean())), flush=True)
