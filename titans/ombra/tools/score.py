# The score of Ombra Protocol: an outlaw country song for the quiet, mariachi cyber dubstep for the fight. Both are original, in D minor, on one grid,
# written and mixed here as layers that always run in step, so the game can slide from one into the other on any beat.
# Orchestra: the MuseScore General sound bank (MIT) played by FluidSynth. Synths, drums, hall and master: this file.
#   apt-get install fluidsynth musescore-general-soundfont-lossless ffmpeg;  python3 score.py outdir
import os, struct, subprocess, sys, tempfile, wave
from concurrent.futures import ThreadPoolExecutor
import numpy as np
SR = 44100; BPM = 140; BARS = 32; Q = 60 / BPM; N = int(round(BARS * 4 * Q * SR)); SF = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'; rng = np.random.default_rng(12)
CH = [('Dm', 38, (50, 57, 62, 65)), ('Dm', 38, (50, 57, 62, 65)), ('Gm', 43, (50, 55, 62, 67)), ('Gm', 43, (50, 58, 62, 67)), ('Bb', 34, (53, 58, 62, 65)), ('C', 36, (52, 55, 60, 64)), ('Dm', 38, (50, 57, 62, 65)), ('A', 33, (49, 57, 61, 64)), ('Dm', 38, (50, 57, 62, 69)), ('F', 41, (53, 57, 60, 65)), ('C', 36, (52, 55, 60, 67)), ('Gm', 43, (50, 55, 62, 67)), ('Bb', 34, (53, 58, 62, 65)), ('A', 33, (49, 57, 61, 64)), ('Dm', 38, (50, 57, 62, 65)), ('A', 33, (52, 57, 61, 67))]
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
def pool(*A):
    with ThreadPoolExecutor(4) as X: return [f.result() for f in [X.submit(play, *a) for a in A]]
def bed():
    g1, g2, bs, bj = [], [], [], []; d = np.zeros((N, 2), np.float32)
    for i, (_, r, c) in enumerate(CH):
        for bar in (0, 1):
            b0 = i * 8 + bar * 4; low5 = r + 7 if r < 41 else r - 5
            bs += [(b0, .92, r - (0 if r < 41 else 0), 102), (b0 + 2, .92, low5, 94)] + ([(b0 + 3, .45, r + 3 + (i % 3), 80), (b0 + 3.5, .45, r + 5, 82)] if bar and i % 2 else [])
            g1 += [(b0, .9, r + 12, 88), (b0 + 2, .9, low5 + 12, 82)]
            for q, v in ((1, 80), (1.5, 48), (3, 84), (3.5, 54)): g1 += [(b0 + q + .012 * k, .34, p, v - 5 * k) for k, p in enumerate(c[1:])]
            for q in range(8): bj.append((b0 + q / 2, .5, (c[1], c[3], c[2], c[3], c[0] + 12, c[3], c[2], c[1])[(q + bar * 3) % 8] + (12 if q % 4 == 1 else 0), 60 if q % 2 else 74)) if i > 7 else None
        for q in range(32): acc = q % 4 == 2; put(d, noise(.09, 900 if acc else 2400, 9500, 60 + q % 9) * np.exp(-tt(.09) * (34 if acc else 62))[:, None], i * 8 + q / 4, (.20 if acc else .075) * rng.uniform(.8, 1.15), .15)
        for b in (0, 2, 4, 6): put(d, drum(54, .4, 13, .15, 71, .2), i * 8 + b, .24)
        g2 += [(i * 8 + .05 * k, 7.6, p, 46) for k, p in enumerate(c)]
    A = pool((25, g1, None, 38, None, 0, False, .012), (32, bs, None, 64, None, 0, False, .008), (105, bj, None, 92), (89, g2, lambda b: swell(b, 16, .2, .6), 64))
    return norm(wet(shelf(hp(A[0], 130), 1800, 7) * 2.6 + A[1] * .62 + shelf(hp(A[2], 200), 2500, 4) * 1.5, TIGHT, .20) + wet(d, TIGHT, .25) * .62 + wet(A[3], BIG, .5) * .22, .85, .125)
# ---- 2. the singer: a pedal steel that cries, a harmonica and a fiddle that answer it
MEL = [(0, 1, 69), (1, 1, 72), (2, 3.5, 74), (6, 1, 72), (7, 1, 69), (8, 5, 67), (14, 1, 65), (15, 1, 67), (16, 1, 70), (17, 1, 69), (18, 4, 67), (24, 2, 70), (26, 1, 69), (27, 1, 67), (28, 3, 62), (32, 2, 65), (34, 1, 67), (35, 1, 70), (36, 3.5, 74), (40, 2, 72), (42, 1, 70), (43, 1, 67), (44, 3.5, 64), (48, 1, 65), (49, 1, 67), (50, 5, 69), (56, 2, 73), (58, 2, 76), (60, 3.5, 69),
       (64, 1.5, 74), (65.5, .5, 77), (66, 4, 81), (72, 2, 81), (74, 1, 79), (75, 1, 77), (76, 3.5, 72), (80, 2, 79), (82, 1, 77), (83, 1, 76), (84, 3.5, 72), (88, 1, 70), (89, 1, 74), (90, 5, 79), (96, 2, 77), (98, 1, 74), (99, 1, 70), (100, 3.5, 74), (104, 1, 73), (105, 1, 76), (106, 4, 81), (112, 2, 77), (114, 1, 74), (115, 1, 72), (116, 3.5, 74), (120, 2, 73), (122, 1, 69), (123, 1, 67), (124, 3.5, 69)]
ANS = [(12, .5, 74), (12.5, .5, 77), (13, 1.4, 79), (22, .5, 74), (22.5, .5, 72), (23, .9, 70), (30, .5, 69), (30.5, .5, 70), (31, 1, 74), (46, .5, 76), (46.5, .5, 79), (47, 1, 76), (54, .5, 74), (54.5, .5, 77), (55, 1, 81), (62, .5, 76), (62.5, .5, 73), (63, 1, 69), (70, .5, 81), (70.5, .5, 84), (71, .9, 86), (78, .5, 77), (78.5, .5, 81), (79, .9, 77), (94, .5, 82), (94.5, .5, 79), (95, .9, 74), (102, .5, 77), (102.5, .5, 74), (103, .9, 70), (110, .5, 76), (110.5, .5, 79), (111, .9, 81), (118, .5, 81), (118.5, .5, 77), (119, .9, 74)]
def steel(b):   # the bar slides into the note, sits, and shakes
    for a, d, p in MEL:
        if a <= b < a + d: u = b - a; return -1.05 * np.exp(-u * 4.2) * (1 if d > 1.2 else .5) + (.13 * np.sin(2 * np.pi * 5.6 * u * Q) * min(1, u / 1.4) if d > 1.5 else 0) - (.5 * max(0, u - d + .45) if d > 3 else 0)
    return 0
def harp(b): return next((-.6 * np.exp(-(b - a) * 9) + .08 * np.sin(2 * np.pi * 6 * b * Q) for a, d, p in ANS if a <= b < a + d), 0)
def voice():
    e = lambda b: next((.95 * np.exp(-(b - a) * .16) for a, d, p in MEL if a <= b < a + d), .4); L = [(a, d * 1.04, p, 92) for a, d, p in MEL]; th = [(a, d * 1.02, p - (4 if (p - 62) % 12 in (3, 7, 10, 2) else 5), 64) for a, d, p in MEL if d >= 3]
    A = pool((27, L, e, 56, steel), (26, th, e, 72, steel), (22, [(a, d, p, 84) for a, d, p in ANS if a < 64], None, 84, harp), (110, [(a, d, p, 88) for a, d, p in ANS if a >= 64] + [(a, d, p - 12, 58) for a, d, p in MEL if a >= 64 and d > 3], None, 40, None))
    x = sat(A[0] * 3.0, 1.5) * .55 + A[1] * .8; t = np.arange(N) / SR; x = x * (1 + .16 * np.sin(2 * np.pi * 5.25 * t))[:, None]
    return norm(hp(wet(bell(x, 2300, .8, 3), BIG, .42) + wet(A[2] * .8 + A[3] * .85, BIG, .5), 150), .82, .10)
# ---- 3. the pulse: muted strings, guitarron and a sequencer that has smelled trouble
def pulse():
    m, gt, vh = [], [], []; s = np.zeros((N, 2), np.float32); t = tt(.12)
    for i, (_, r, c) in enumerate(CH):
        for q in range(32): hot = q % 16 in (0, 3, 6, 10, 12, 14); m.append((i * 8 + q / 4, .2, r + 12 + (0, 0, 12, 0, 7, 0, 10, 12)[q % 8], 108 if hot else 60))
        gt += [(i * 8 + b, .8, p, 112) for b, p in ((0, r), (1.5, r + 12), (3, r + 7), (4, r), (5.5, r + 12), (7, r + 7))]
        for b, v in ((.5, 70), (1, 92), (2.5, 74), (3.5, 96), (4.5, 70), (5, 92), (6.5, 78), (7, 60), (7.5, 98)): vh += [(i * 8 + b + .009 * k, .22, p + 12, v - 4 * k) for k, p in enumerate(c)]
        for q in range(32):
            cut = 380 + 1500 * (.5 - .5 * np.cos(2 * np.pi * (i * 32 + q) / 256)); f = hz(r + 24 + (0, 12, 7, 12, 3 if 'm' in CH[i][0] else 4, 12, 7, 10)[q % 8]); x = sum(np.sin(2 * np.pi * h * f * t) / h / np.sqrt(1 + (h * f / (cut * (1 + 2.5 * np.exp(-t * 40)))) ** 4) for h in range(1, 20)); put(s, x * np.exp(-t * 20) * np.minimum(1, t * 900), i * 8 + q / 4, .24, .55 * (-1) ** q); put(s, noise(.04, 6500, 14000, q % 7)[:, 0] * np.exp(-tt(.04) * 110), i * 8 + q / 4, .12 if q % 4 == 2 else .05, .3)
        for b in range(8): put(s, drum(50, .4, 12, .12, 7), i * 8 + b, .22)
    A = pool((28, m, None, 44, None, 0, False, .004), (32, gt, None, 64), (24, vh, None, 88, None, 0, False, .010)); return norm(wet(shelf(A[0], 1500, 6) * 1.8 + A[1] * .7 + shelf(A[2], 1800, 5) * 2.0, TIGHT, .28) + wet(sat(s, 1.4) * .9, TIGHT, .14), .86, .135)
# ---- 4. the war: mariachi trumpets over a bass that talks
def growl(p, beats, rate, kind, seed=0):   # a bass whose mouth opens and shuts in time
    d = beats * Q; t = tt(d); f = hz(p); r = np.random.default_rng(seed); u = t / Q * rate; l = (.5 - .5 * np.cos(2 * np.pi * u)) if kind != 'yoi' else 1 - (u % 1); l = l ** (1.5 if kind == 'wub' else 1); fm = np.sin(2 * np.pi * f * (2 if kind == 'wub' else 1.5 if kind == 'zap' else 3) * t) * (.4 + (3.6 if kind != 'wub' else 1.4) * l); o = np.zeros((len(t), 2))
    F1 = 240 + 620 * l; F2 = 700 + 1900 * l ** 1.4; F3 = 2500 + 1300 * (1 - l); cut = 140 + (5200 if kind != 'wub' else 2600) * l ** 1.7
    for v in range(3):
        c = 1 + (v - 1) * .0045; ph = 2 * np.pi * f * c * t + r.uniform(0, 6) + fm * (.8 + .2 * v); x = np.zeros(len(t))
        for h in range(1, int(min(44, 9000 / f))): w = h * f; a = (1 / h ** .72) / np.sqrt(1 + (w / cut) ** 5) * (.30 + 1.5 * np.exp(-((w - F1) / 190) ** 2) + 1.7 * np.exp(-((w - F2) / 300) ** 2) + .8 * np.exp(-((w - F3) / 420) ** 2)); x += np.sin(h * ph) * a
        o += x[:, None] * np.array([1 - .42 * (v == 2), 1 - .42 * (v == 0)])
    e = np.minimum(1, t * 260) * np.minimum(1, (d - t) * 90); o = np.tanh(o / (np.abs(o).max() + 1e-9) * 5.5); o = np.tanh(o * 1.6 + .25 * np.sin(o * 5)); return o * e[:, None]
def snare(seed): t = tt(.55); b = np.sin(2 * np.pi * np.cumsum(178 + 160 * np.exp(-t * 60)) / SR) * np.exp(-t * 15) + .5 * np.sin(2 * np.pi * 334 * t) * np.exp(-t * 24); n = noise(.55, 900, 13000, seed) * (np.exp(-t * 15) + .5 * np.exp(-t * 60))[:, None]; return sat(b[:, None] * 1.1 + n * 7, 2.2)
def kick(): t = tt(.42); return sat(np.sin(2 * np.pi * np.cumsum(46 + 190 * np.exp(-t * 46) + 900 * np.exp(-t * 420)) / SR) * np.exp(-t * 7.5) * 1.5, 2.6)
TR = [(0, .5, 74), (.5, .5, 74), (1, 1, 77), (2, 1.8, 81), (4, .5, 79), (4.5, .5, 77), (5, 1, 76), (6, 1.8, 77), (8, .5, 74), (8.5, .5, 77), (9, 1, 79), (10, 1.5, 82), (11.5, .5, 81), (12, .5, 79), (12.5, .5, 77), (13, 2.8, 74),
      (32, .66, 77), (32.66, .67, 81), (33.33, .67, 82), (34, 2, 86), (36, .5, 84), (36.5, .5, 82), (37, 2.6, 81), (40, .66, 84), (40.66, .67, 82), (41.33, .67, 79), (42, 2, 76), (44, .5, 79), (44.5, .5, 81), (45, 2.6, 84), (48, .5, 81), (48.5, .5, 81), (49, .5, 81), (49.5, .5, 79), (50, 3, 77), (56, .5, 76), (56.5, .5, 77), (57, .5, 79), (57.5, .5, 81), (58, 1, 85), (59, 1, 82), (60, 3.6, 81)]
TR += [(a + 64, d, p) for a, d, p in ((0, .5, 81), (.5, .5, 81), (1, 1, 86), (2, 1.8, 84), (4, .5, 81), (4.5, .5, 79), (5, 2.6, 77), (8, .5, 81), (8.5, .5, 84), (9, 1, 86), (10, 1.8, 89), (12, .5, 86), (12.5, .5, 84), (13, 2.6, 81), (32, 1, 82), (33, .5, 81), (33.5, .5, 79), (34, 2, 77), (36, .5, 79), (36.5, .5, 81), (37, 2.6, 82), (40, .5, 81), (40.5, .5, 79), (41, .5, 76), (41.5, .5, 73), (42, 3, 76), (48, .66, 81), (48.66, .67, 77), (49.33, .67, 81), (50, 2, 86), (52, .66, 84), (52.66, .67, 81), (53.33, .67, 77), (54, 2, 74), (56, .5, 76), (56.5, .5, 79), (57, .5, 81), (57.5, .5, 85), (58, 1.5, 88), (60, 3.6, 85))]
def under(p): sc = [2, 4, 5, 7, 9, 10, 0]; k = p % 12; return p - (3 if k in (5, 0, 7, 10) else 4 if k in (9, 2, 4) else 4)   # a third below, the way two trumpets stand
def trb(b):
    for a, d, p in TR:
        if a <= b < a + d: u = b - a; return -.8 * np.exp(-u * 14) + (.17 * np.sin(2 * np.pi * 6.2 * u * Q) * min(1, u) if d > 1.4 else 0) - (.9 * max(0, u - d + .4) if d > 2.4 else 0)
    return 0
def war():
    dr = np.zeros((N, 2), np.float32); bs = np.zeros((N, 2), np.float32); su = np.zeros((N, 2), np.float32); fx = np.zeros((N, 2), np.float32); duck = np.ones(N, np.float32); vh, sv = [], []
    def hit(b, k): n = int(.26 * SR); i = (int(round(b * Q * SR)) + np.arange(n)) % N; duck[i] = np.minimum(duck[i], 1 - k * np.exp(-np.arange(n) / (.085 * SR)))
    K, S_ = kick(), [snare(s) for s in (3, 4)]; RATE = ((2, 'wub'), (4, 'zap'), (3, 'wub'), (1, 'yoi'), (6, 'zap'), (2, 'yoi'), (4, 'wub'), (8, 'zap')); cache = {}
    def G(p, L, rt, kd):
        k = (p, L, rt, kd)
        if k not in cache: cache[k] = growl(p, L, rt, kd, len(cache))
        return cache[k]
    for i, (_, r, c) in enumerate(CH):
        for bar in (0, 1):
            b0 = i * 8 + bar * 4; full = i % 8 != 7 or not bar
            for q in (0, 1.75, 2.75) if bar else (0, .75, 2.5): put(dr, K, b0 + q, 1.0 if q == 0 else .8); hit(b0 + q, .85)
            put(dr, S_[bar], b0 + 2 - 0, 1.0); hit(b0 + 2, .7)
            for q in range(8 if i % 4 < 3 else 16): st = .5 if i % 4 < 3 else .25; put(dr, noise(.05, 7000, 15000, q % 5)[:, 0] * np.exp(-tt(.05) * (60 if q % 4 else 28)), b0 + q * st, .20 if q % 2 else .11, .3)
            if not full: [put(dr, S_[q % 2], b0 + q / 4, .25 + .045 * q) for q in range(16) if q > 3 and q % 1 == 0]
            v = RATE[(i * 2 + bar) % 8]; w = RATE[(i * 3 + bar + 3) % 8]; p = r + (12 if r < 38 else 0)
            put(bs, G(p, 1.5, *v), b0, .8); put(bs, G(p + (12 if bar else 0), .5, 2, 'yoi'), b0 + 1.5, .72); put(bs, G(p, 1.25, *w), b0 + 2.25, .8); put(bs, G(p + (7 if bar else 10), .5, 4, 'zap'), b0 + 3.5, .72)
            t = tt(4 * Q); put(su, np.sin(2 * np.pi * hz(r + (0 if r > 32 else 12)) * t) * np.minimum(1, t * 90) * np.minimum(1, (t[-1] - t) * 60), b0, .75)
        for b, v in ((.5, 84), (1, 104), (1.5, 78), (2.5, 90), (3, 108), (3.5, 84), (4.5, 84), (5, 104), (5.5, 78), (6.5, 96), (6.75, 80), (7, 112), (7.5, 92)): vh += [(i * 8 + b + .008 * k, .26, p + 12, v - 3 * k) for k, p in enumerate(c)]
        sv += [(i * 8 + b, .22, p, v) for b, v in ((0, 118), (.75, 98), (1.5, 112), (3, 104), (4, 118), (4.75, 98), (5.5, 112), (6.5, 106), (7, 112)) for p in (c[2] + 12, c[3] + 12)]
        if i % 4 == 0: put(fx, noise(3.2, 1800, 14000, i) * np.exp(-tt(3.2) * 1.5)[:, None], i * 8, .9); put(fx, drum(38, 1.6, 3.4, .4, 12), i * 8, .9)
        if i % 4 == 3: t = tt(4 * Q); put(fx, noise(4 * Q, 500, 9000, 5)[:len(t)] * ((t / t[-1]) ** 3)[:len(t), None], i * 8 + 4, .9); put(fx, np.sin(2 * np.pi * np.cumsum(220 * 2 ** (t / t[-1] * 2)) / SR) * (t / t[-1]) ** 2, i * 8 + 4, .12)
    A = pool((56, [(a, d * .97, p, 118) for a, d, p in TR], None, 44, trb), (56, [(a + .015, d * .96, under(p), 110) for a, d, p in TR], None, 86, trb), (24, vh, None, 78, None, 0, False, .008), (40, sv, None, 52, None, 0, False, .008), (57, [(a, d * .95, p - 24, 104) for a, d, p in TR if d > 1.4], None, 64))
    tp = A[0] * 1.35 + A[1] * 1.05 + A[4] * .6; tp = wet(shelf(tp, 2600, 4), BIG, .30) + .22 * np.roll(tp, int(.75 * Q * SR), 0)[:, ::-1]; D = duck[:, None]
    m = wet(hp(bs, 110) * 1.0 * D, TIGHT, .10) + su * .72 * D + wet(dr, TIGHT, .16) * 1.05 + tp * 2.7 * (.45 + .55 * D) + wet(shelf(A[2], 2000, 5) * 2.6 + A[3] * 1.5, TIGHT, .3) * (.5 + .5 * D) + wet(fx, BIG, .4) * .34; m = m / np.quantile(np.abs(m), .9995); return norm(np.tanh(m * 1.15), .93, .215)
# ---- 5. the core: glass, breath and one chord that will not settle
def core():
    s = np.zeros((N, 2), np.float32); g = []
    for i, (_, r, c) in enumerate(CH):
        for k, b in enumerate((0, 1.5, 3, 4.5, 6)): p = c[(k * 2 + i) % 4] + 24; t = tt(3.0); x = np.sin(2 * np.pi * hz(p) * t + 2.2 * np.exp(-t * 3) * np.sin(2 * np.pi * hz(p) * 3.51 * t)) * np.exp(-t * 1.7) * np.minimum(1, t * 400); put(s, x, i * 8 + b, .10 + .05 * (k % 3 == 0), np.sin(k * 2.1 + i) * .8)
        if i % 2 == 0: t = tt(16 * Q + 2); e = np.sin(np.pi * t / t[-1]) ** 1.3; put(s, sum(np.sin(2 * np.pi * hz(q) * t * (1 + .0008 * np.sin(2 * np.pi * .1 * t + j)) + j) for j, q in enumerate((62, 69, 70, 74))) * e, i * 8, .040, .3 * (-1) ** (i // 2)); g += [(i * 8, 15.8, q, 52) for q in (50, 69, 70)]
    A = pool((52, g, lambda b: swell(b, 16, .1, .8)), (24, [(a, 1.4, p - 12, 54) for a, d, p in MEL if d >= 3], None)); return norm(hp(wet(s + A[0] * .6 + A[1] * .8, BIG, 1.2), 110), .75, .09)
# ---- 6. the casino: a bass that walks on its toes, a vibraphone, one muted horn, and very large skin drums a long way under the floor
def heist():
    wb, vb, hn, st = [], [], [], []; d = np.zeros((N, 2), np.float32); f = np.zeros((N, 2), np.float32)
    for i, (_, r, c) in enumerate(CH):
        nx = CH[(i + 1) % len(CH)][1]; W = (r, r + 7 if r < 40 else r - 5, r + 12 if r < 38 else r, r + 10 if r < 38 else r - 2, r, r + 3, r + 5 if r < 40 else r - 5, nx + (1 if i % 2 else -1)); wb += [(i * 8 + k, .86, p, 104 if k % 4 == 0 else 88) for k, p in enumerate(W)] + [(i * 8 + 6.66, .3, W[6], 62)]
        for b, v in ((1.66, 62), (4.0, 48), (5.66, 58)): vb += [(i * 8 + b + .015 * k, 2.2, p + 12, v - 4 * k) for k, p in enumerate(c[1:] + (c[1] + 9,))]
        st += [(i * 8, 7.9, p, 44) for p in (r + 12, c[2], c[3] + 1 if i % 4 == 3 else c[3])]
        for b, g, h in ((0, 1., 41), (.66, .3, 58), (3, .55, 47), (4.66, .35, 58), (5.5, .7, 41), (7, .4, 52)): put(d, drum(h, 1.5, 4.4, .25, 40 + i + int(b * 3), .5), i * 8 + b, g * .8, .3 * np.sin(b))
        for q in range(8): put(f, noise(.12, 3200, 12000, 90 + q) * np.exp(-tt(.12) * (30 if q % 2 else 60))[:, None], i * 8 + q + (.66 if q % 2 else 0), .10 if q % 2 else .05, .3)
        for q in (1, 3, 5, 7): put(f, noise(.05, 1500, 6000, 70 + q) * np.exp(-tt(.05) * 90)[:, None], i * 8 + q, .14, -.2)
    for a, l, p in ((2.66, .3, 69), (3, 1.6, 70), (4.66, 2.4, 69), (18, .6, 67), (18.66, .3, 70), (19, 3, 74), (34.66, .3, 77), (35, 1, 76), (36, .6, 74), (36.66, 2.6, 70), (50, 1.6, 69), (51.66, .3, 65), (52, 3, 62), (66.66, .3, 74), (67, 1.6, 75), (68.66, 2.2, 74), (82, .6, 81), (82.66, .3, 79), (83, 3, 77), (98.66, .3, 74), (99, 1, 77), (100, .6, 76), (100.66, 2.6, 73), (114, 1.6, 74), (115.66, .3, 70), (116, 4, 69)): hn.append((a, l, p, 84))
    A = pool((32, wb, None, 60, None, 0, False, .012), (11, vb, None, 84, None, 0, False, .010), (59, hn, None, 44, None, 0, False, .016), (48, st, lambda b: swell(b, 16, .2, .7), 64))
    return norm(A[0] * 1.15 + wet(A[1], BIG, .5) * .75 + wet(hp(A[2], 220), BIG, .8) * .85 + wet(lp(A[3], 1500), BIG, .9) * .55 + wet(d, BIG, .55) * .85 + wet(f, TIGHT, .3) * .55, .85, .125)
def once(kind):   # short pieces played on top: the alarm, the held breath before a choice, the end of a mission
    d = {'braam': 5.6, 'rise': 4.2, 'win': 8.5, 'drop': 4.5}[kind]; o = np.zeros((N, 2), np.float32); n = int(d * SR)
    if kind == 'braam': put(o, braam(38, 5, 3), 0, .8); put(o, drum(44, 2.2, 3, .8, 5), 0, 1.1); put(o, braam(39, 2.6, 5), 2.5, .35)
    elif kind == 'rise': t = tt(4); put(o, noise(4, 300, 5000, 3) * ((t / 4) ** 3)[:, None], 0, .3); put(o, np.sin(2 * np.pi * np.cumsum(110 * 2 ** (t / 4 * 1.5)) / SR) * (t / 4) ** 2, 0, .3); put(o, saw(hz(50), 4, 7, .1) * ((t / 4) ** 2)[:, None], 0, .4)
    elif kind == 'drop': t = tt(4); put(o, np.sin(2 * np.pi * np.cumsum(24 + 60 * np.exp(-t * 1.6)) / SR) * np.exp(-t * .9), 0, 1); put(o, drum(40, 2, 3, .3, 5), 0, .8)
    else: F = [(0, .33, 74), (.33, .33, 77), (.66, .34, 81), (1, .5, 86), (1.5, .5, 81), (2, .5, 86), (2.5, 6, 90)]; x = play(56, [(a * 1.6, l * 1.6, p, 118) for a, l, p in F], None, 44) + play(56, [(a * 1.6, l * 1.6, p - 4, 110) for a, l, p in F], None, 86) + play(24, [(a * 1.6 + .01 * k, 1.5, p, 104) for a in (0, 1, 1.5, 2, 2.5) for k, p in enumerate((50, 57, 62, 66, 69, 74))]) + play(48, [(4, 9, p, 96) for p in (50, 57, 62, 66)]); o += x * 1.3; put(o, kick(), 0, .9); put(o, snare(3), 1.6, .6); put(o, drum(46, 2, 3, .6, 6), 4, .9)
    y = norm(wet(o, BIG, .5), .92)[:n]; e = np.minimum(1, np.arange(n)[::-1] / (SR * 1.2)); return y * e[:, None]
def save(x, f, k): p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', k, f], stdin=subprocess.PIPE); p.communicate(np.asarray(x, '<f4').tobytes())
if __name__ == '__main__':
    o = sys.argv[1]; os.makedirs(o, exist_ok=True); want = sys.argv[2:] or ['bed', 'voice', 'pulse', 'war', 'core', 'heist', 'braam', 'rise', 'win', 'drop']
    for k in want:
        if k in ('bed', 'voice', 'pulse', 'war', 'core', 'heist'): x = globals()[k](); save(np.concatenate([x[-SR // 2:], x, x[:SR]]), f'{o}/s_{k}.mp3', '112k')   # a little of the end before and the start after, so the loop points sit inside
        else: x = once(k); save(x, f'{o}/x_{k}.mp3', '128k')
        print(k, 'peak %.2f rms %.3f' % (np.abs(x).max(), np.sqrt((x ** 2).mean())), flush=True)
