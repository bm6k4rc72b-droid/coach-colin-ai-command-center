# The score of Marrowfen. Original: a five-note figure (D, E flat, A, G sharp, D) that every cue is built on. Seven beats to a bar when something is behind you.
# MuseScore General (MIT) through FluidSynth for the players; tape choir, bowed metal, sub and the breathing synthesiser are written here. python3 score.py outdir
import os, sys, struct, subprocess, tempfile, wave, numpy as np
from concurrent.futures import ThreadPoolExecutor
SR = 44100; SF = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'; R = np.random.default_rng(7)
def vlq(n):
    b = [n & 127]; n >>= 7
    while n: b.append(n & 127 | 128); n >>= 7
    return bytes(reversed(b))
def inst(prog, notes, L, bpm, pan=64, expr=None, gain=.6, drum=False, loose=.012):   # two times round, the second kept
    ch = 9 if drum else 0; ev = [(0, 0, bytes([0xC0 | ch, prog])), (0, 1, bytes([0xB0 | ch, 10, pan])), (0, 1, bytes([0xB0 | ch, 7, 110]))]; tk = lambda b: max(0, int(round(b * 480)))
    for r in (0, L):
        for b, d, p, v in notes: j = R.normal() * loose; ev += [(tk(b + r + j), 5, bytes([0x90 | ch, int(p), int(np.clip(v + R.normal() * 5, 1, 127))])), (tk(b + r + d + j), 3, bytes([0x80 | ch, int(p), 0]))]
        if expr: ev += [(tk(r + b / 4), 4, bytes([0xB0 | ch, 11, int(np.clip(expr(b / 4) * 127, 0, 127))])) for b in range(int(L * 4))]
    ev.sort(key=lambda e: e[:2]); o = b'\x00\xff\x51\x03' + int(6e7 / bpm).to_bytes(3, 'big'); t = 0
    for a, _, m in ev: o += vlq(a - t) + m; t = a
    o += vlq(480 * 8) + b'\xff\x2f\x00'; d = tempfile.mkdtemp(); open(d + '/a.mid', 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(o)) + o); subprocess.run(['fluidsynth', '-ni', '-F', d + '/a.wav', '-r', str(SR), '-g', str(gain), '-R', '0', '-C', '0', SF, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    w = wave.open(d + '/a.wav'); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768; n = int(round(L * 60 / bpm * SR)); x = np.pad(x, ((0, max(0, 2 * n - len(x))), (0, 0))); return x[n:2 * n]
class Cue:
    def __init__(s, bars, beats, bpm): s.L = bars * beats; s.bpm = bpm; s.bars = bars; s.beats = beats; s.n = int(round(s.L * 60 / bpm * SR)); s.x = np.zeros((s.n, 2)); s.w = np.zeros((s.n, 2)); s.t = np.arange(s.n) / SR; s.fq = np.fft.rfftfreq(s.n, 1 / SR)
    def put(s, x, k=1, wet=.4): x = np.asarray(x); x = np.repeat(x[:, None], 2, 1) if x.ndim == 1 else x; s.x += x * k; s.w += x * k * wet
    def fl(s, x, lo=0, hi=0): X = np.fft.rfft(x, axis=0); f = 1; f = f * (1 - 1 / np.sqrt(1 + (s.fq / lo) ** 4)) if lo else f; f = f / np.sqrt(1 + (s.fq / hi) ** 4) if hi else f; return np.fft.irfft(X * (f[:, None] if x.ndim > 1 else f), s.n, axis=0)
    def lfo(s, k, p=0): return .5 + .5 * np.sin(2 * np.pi * k * np.arange(s.n) / s.n + p)
    def drone(s, f, k, br=6, wob=3):   # a saw that never quite settles, wrapped to the loop
        y = np.zeros((s.n, 2))
        for i in range(5):
            c = round(f * (1 + (i - 2) * .0035) * s.n / SR); ph = c * np.arange(s.n) / s.n + .15 * np.sin(2 * np.pi * (wob + i) * np.arange(s.n) / s.n); v = sum(np.sin(2 * np.pi * ph * h + i) / h ** 1.25 * np.exp(-h / br) for h in range(1, 24)); y += v[:, None] * [1 - .25 * (i - 2) * .5, 1 + .25 * (i - 2) * .5]
        s.put(y * .2 * k)
    def choir(s, f, k, lk=2):   # breath through two vowels, tape-slow
        n = np.fft.rfft(R.normal(0, 1, s.n)); y = np.zeros((s.n, 2))
        for i, m in enumerate((1, 1.0035, 2.001, 3)): 
            for c in (0, 1): B = np.exp(-((s.fq - f * m * (1 + .002 * c)) / (1.4 + m)) ** 2); y[:, c] += np.fft.irfft(n * np.exp(1j * (i * 2 + c * 1.7)) * B, s.n) / m ** .7
        s.put(y / (np.abs(y).max() + 1e-9) * (.35 + .65 * s.lfo(lk, f))[:, None] * k, 1, .9)
    def metal(s, at, k, f=1):   # a bowed sheet
        n = int(5 * SR); t = np.arange(n) / SR; x = sum(np.sin(2 * np.pi * f * q * t + 1.5 * np.sin(2 * np.pi * R.uniform(3, 7) * t) + R.random() * 6) * R.uniform(.3, 1) for q in (211, 347, 389, 611, 853, 1190, 1523, 2087)) * np.interp(t, [0, 2.6, 3, 5], [0, 1, .5, 0]); s.hit(at, x * k * .10, 1.2)
    def hit(s, beat, x, wet=.4, pan=0): i = int(beat * 60 / s.bpm * SR); ix = (i + np.arange(len(x))) % s.n; y = np.stack([x * (1 - pan * .5), x * (1 + pan * .5)], 1); np.add.at(s.x, ix, y); np.add.at(s.w, ix, y * wet)
    def boom(s, at, k=1, f=46): n = int(1.6 * SR); t = np.arange(n) / SR; s.hit(at, k * (np.sin(2 * np.pi * np.cumsum(f * (1 + 2.4 * np.exp(-t * 30))) / SR) * np.exp(-t * 3.2) + .25 * R.normal(0, 1, n) * np.exp(-t * 60)), .35)
    def tick(s, at, k=.2, f=5200): n = 1800; s.hit(at, k * np.sin(2 * np.pi * f * np.arange(n) / SR) * np.exp(-np.arange(n) / 170) * R.uniform(.7, 1), .5, R.uniform(-.7, .7))
    def out(s, name, d, T=4.5, wet=.55, br='112k', bright=5200):
        n = min(s.n, int(SR * T)); t = np.arange(n) / SR; h = np.zeros((s.n, 2)); h[:n] = R.normal(0, 1, (n, 2)) * np.exp(-6.9 * t / T)[:, None]; h = s.fl(h, 90, bright); h /= np.sqrt((h ** 2).sum(0)); y = np.fft.irfft(np.fft.rfft(s.w, axis=0) * np.fft.rfft(h, axis=0), s.n, axis=0); x = s.fl(s.x + wet * y, 26); r = np.sqrt((x ** 2).mean()); x = np.tanh(x / r * .17 * 1.15) / 1.15; x *= .94 / max(.94, np.abs(x).max()); p = f'{d}/x_{name}.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, p], input=x.astype('<f4').tobytes(), check=True); print(name, round(s.n / SR, 1), 's', os.path.getsize(p) // 1024, 'KB')
D = 38; FIG = (0, 1, 7, 6, 0); arch = lambda L: lambda b: .35 + .6 * np.sin(np.pi * ((b % L) / L)) ** 1.3
def title(d):
    c = Cue(16, 4, 58); ch = [(0, 7, 12, 15), (0, 7, 12, 15), (1, 8, 13, 17), (1, 8, 13, 17), (-2, 5, 10, 13), (-2, 5, 10, 13), (-5, 2, 7, 11), (-5, 2, 6, 12)] * 2; c.drone(36.7, .9, 5); c.choir(293.7, .10, 3); c.choir(440, .06, 5)
    c.put(inst(48, [(i * 4, 4.2, D + 12 + p, 62) for i, q in enumerate(ch) for p in q[:3]], c.L, 58, 58, arch(8)), 1.1, .7); c.put(inst(42, [(i * 4, 4.1, D + q[0] + (12 if q[0] < 0 else 0), 74) for i, q in enumerate(ch)], c.L, 58, 84, arch(4)), 1.2, .5)
    c.put(inst(0, [(8 + r * 32 + i * 2 + (4 if i == 4 else 0), 5, D + 36 + p, 54 - 3 * i) for r in (0, 1) for i, p in enumerate(FIG)] + [(24 + r * 32 + i * 1.5, 5, D + 36 + p, 46) for r in (0, 1) for i, p in enumerate((12, 8, 7, 3))], c.L, 58, 50), 1.5, 1.2); c.put(inst(91, [(i * 8, 8, D + 24 + q, 50) for i, q in enumerate((0, 1, -2, -5, 0, 1, -2, 2))], c.L, 58), .5, .9); [c.boom(b, .35) for b in (0, 32)]; c.metal(28, .5); c.metal(60, .6, .84); c.out('title', d)
def refuge(d):
    c = Cue(12, 3, 54); c.drone(73.4, .30, 3); c.choir(220, .08, 2); pr = [(0, 7, 14), (0, 7, 15), (-2, 5, 14), (-2, 5, 12), (-4, 3, 12), (-5, 2, 11)] * 2; c.put(inst(0, [(i * 3 + j, 3.4, D + 24 + p, 48 - 4 * j) for i, q in enumerate(pr) for j, p in enumerate(q)] + [(18 + i * 3 + 1.5, 2.6, D + 36 + p, 44) for i, p in enumerate((7, 5, 3, 2, 0, 2))], c.L, 54, 60), 1.6, .9); c.put(inst(40, [(i * 6, 6, D + 36 + p, 44) for i, p in enumerate((0, -2, -4, 0, 2, 0))], c.L, 54, 76, arch(6)), .7, 1); c.put(inst(42, [(i * 3, 3, D + 12 + q[0], 52) for i, q in enumerate(pr)], c.L, 54, 48, arch(3)), .9, .6); c.out('refuge', d, 3.6, .6)
def dread(d):   # nothing happens. It keeps not happening.
    c = Cue(16, 4, 52); c.drone(36.7, .8, 3); c.drone(38.9, .28, 2, 5); c.choir(155.6, .10, 3); c.choir(164.8, .08, 5); c.choir(622, .025, 4); c.put(inst(44, [(b, 7, D + 36 + p, 40) for b, p in ((0, 0), (0, 1), (16, 6), (16, 7), (32, -1), (32, 0), (48, 3), (48, 4))], c.L, 52, 40, arch(16)), .7, 1); c.put(inst(43, [(b, 6, D + p - 0, 60) for b, p in ((0, 0), (12, 1), (24, -2), (40, 0), (52, 1))], c.L, 52, 78, arch(4)), 1, .5)
    c.put(inst(0, [(b, 6, D + p, v) for b, p, v in ((6, 36, 34), (6.5, 37, 26), (22, 42, 30), (37, 31, 34), (37.5, 32, 28), (54, 48, 26))], c.L, 52, 30), 1.4, 1.6); [c.metal(b, .7, f) for b, f in ((10, .8), (29, 1.06), (44, .7), (58, .93))]; [c.boom(b, .3, 34) for b in (0, 15, 33, 47)]; c.out('dread', d, 6, .75, bright=3600)
def hunt(d):   # seven
    c = Cue(16, 7, 156); beat = [0, 1.5, 3, 4, 5.5]; rt = [0, 0, 1, 0, 0, 0, 6, 1] * 2
    c.put(inst(48, [(b * 7 + j * .5, .42, D + 12 + rt[b] + (0, 0, 12, 0, 1, 0, 12, 0, 0, 13, 0, 1, 0, 7)[j], 104 if j in (0, 3, 6, 8, 11) else 66) for b in range(16) for j in range(14)], c.L, 156, 54), 1.1, .3); c.put(inst(43, [(b * 7 + q, .7, D - 0 + rt[b], 112) for b in range(16) for q in beat], c.L, 156, 72), 1.4, .2)
    c.put(inst(61, [(b * 7, 5, D + 12 + rt[b] + p, 92) for b in range(3, 16, 4) for p in (0, 6, 12)] + [(b * 7 + 5, 2, D + 13 + p, 108) for b in range(3, 16, 4) for p in (0, 6, 12)], c.L, 156, 64), 1, .6); c.put(inst(48, [(56 + i * 7 + j * 3.5, 3.5, D + 36 + p, 88) for i, q in enumerate(((0, 1), (7, 6), (0, 1), (6, 8), (12, 13), (7, 6), (3, 1), (0, 0))) for j, p in enumerate(q)], c.L, 156, 44), .9, .8)
    c.put(inst(47, [(b * 7 + q, .5, D + (0 if q in (0, 4) else -2) + 0, 100) for b in range(16) for q in (0, 1.5, 3, 4, 5.5, 6, 6.5)], c.L, 156, 64), 1.1, .5); [c.boom(b * 7 + q, .75, 44) for b in range(16) for q in ((0, 4) if b % 4 != 3 else (0, 3, 4, 5.5, 6.25))]; [c.tick(b * .5, .10 if b % 2 else .16, 6100 if b % 7 else 4200) for b in range(int(c.L * 2))]; c.drone(36.7, .7, 8, 9); c.out('hunt', d, 2.6, .30, '128k')
def boss(d):   # five, and a choir that has been sewn together
    c = Cue(20, 5, 132); rt = [0, 0, 0, 1, 0, 0, -2, -2, 1, 1, 0, 0, 3, 3, 1, 1, -4, -4, -5, 1]; c.put(inst(48, [(b * 5 + j * .5, .4, D + 12 + rt[b] + (0, 12, 0, 7, 0, 13, 0, 12, 6, 7)[j], 108 if j in (0, 3, 6, 8) else 72) for b in range(20) for j in range(10)], c.L, 132, 48), 1, .3); c.put(inst(43, [(b * 5 + q, .8, D + rt[b], 118) for b in range(20) for q in (0, 1.5, 3, 4)], c.L, 132, 76), 1.4, .2)
    c.put(inst(52, [(b * 5, 5.1, D + 24 + rt[b] + p, 104) for b in range(4, 20) for p in (0, 7, 12, 15 if b % 4 < 2 else 13)], c.L, 132, 64), 1.3, .9); c.put(inst(58, [(b * 5, 3, D + rt[b] + p, 116) for b in range(0, 20, 2) for p in (0, 12)] + [(b * 5 + 3.5, 1.5, D + 1 + p, 120) for b in range(1, 20, 4) for p in (0, 12)], c.L, 132, 90), 1.1, .5); c.put(inst(61, [(50 + r * 25 + i * 5, 4.8, D + 24 + p, 112) for r in (0, 1) for i, p in enumerate(FIG)] + [(50 + r * 25 + i * 5, 4.8, D + 12 + p, 108) for r in (0, 1) for i, p in enumerate(FIG)], c.L, 132, 40), 1.1, .6)
    c.put(inst(19, [(b * 5, 5, D + 12 + rt[b] + p, 86) for b in range(10, 20) for p in (0, 7)], c.L, 132, 64), .8, .7); c.put(inst(14, [(b * 10, 6, D + 24 + p, 100) for b, p in enumerate((0, 1, 7, 6, 0, 1, 7, 6, 12, 1))], c.L, 132, 64), .9, 1); [c.boom(b * 5 + q, .95, 42) for b in range(20) for q in ((0, 1.5, 3) if b % 4 != 3 else (0, 1, 2, 3, 3.5, 4, 4.5))]; [c.tick(b * .5, .12) for b in range(int(c.L * 2))]; [c.metal(b * 5, 1.0, f) for b, f in ((3, 1), (9, .8), (19, 1.2))]; c.drone(36.7, .8, 9, 7); c.out('boss', d, 3.2, .36, '128k')
if __name__ == '__main__':
    d = sys.argv[1]; os.makedirs(d, exist_ok=True)
    for f in (title, refuge, dread, hunt, boss): f(d)
