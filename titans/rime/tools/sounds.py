# Every breaking, falling and roaring sound in Rimebrand, worked out from physics-like recipes (no recordings): python3 sounds.py outdir
# Stone is a handful of short, clashing resonances plus grit; a collapse is hundreds of those, thrown down in the order things fall, inside a canyon.
import numpy as np, subprocess, sys, os
from concurrent.futures import ProcessPoolExecutor
SR = 44100; OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
def R(s): return np.random.default_rng(s)
def T(d): return np.arange(int(round(d * SR))) / SR
def band(x, lo, hi, soft=.35):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-3; g = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft)); return np.fft.irfft(X * g, len(x))
def noise(r, d, lo, hi): x = band(r.normal(size=int(round(d * SR))), lo, hi); return x / (np.abs(x).max() + 1e-9)
def tilt(r, d, p): n = int(round(d * SR)); X = np.fft.rfft(r.normal(size=n)); f = np.arange(len(X)) + 1.; x = np.fft.irfft(X / f ** p, n); return x / np.abs(x).max()
def conv(x, h): n = len(x) + len(h) - 1; m = 1 << int(np.ceil(np.log2(n))); return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)[:n]
def put(b, x, t, g=1.):
    i = int(t * SR); n = min(len(x), len(b) - i)
    if n > 0 and i >= 0: b[i:i + n] += x[:n] * g
def stone(r, size, hard=1.):   # size .05 a pebble, 1 a block, 4 a slab
    f0 = 520 / (size + .12) ** .72; d = .05 + .16 * size ** .5; t = T(min(1.6, d * 7)); x = np.zeros(len(t)); k = 9
    for i in range(k): f = f0 * (1 + i * r.uniform(.42, .78)) * r.uniform(.94, 1.06); x += np.sin(2 * np.pi * f * t + r.uniform(0, 6)) * np.exp(-t / (d * r.uniform(.25, .8) / (1 + i * .22))) * r.uniform(.4, 1) / (1 + i * .30)
    c = noise(r, len(t) / SR, 900 / (size + .4) ** .4, 9000 / (size + .7) ** .35) * np.exp(-t / (.010 + .02 * size ** .5)); g = noise(r, len(t) / SR, 180, 2400) * np.exp(-t / (d * .9)) * .35
    s = np.sin(2 * np.pi * (34 + 46 / (size + .5)) * t * (1 + .7 * np.exp(-t * 26))) * np.exp(-t / (.10 + .11 * size ** .5)) * min(1, size * .55)
    x = x / (np.abs(x).max() + 1e-9) * .55 + c * .75 * hard + g + s * 1.3; x[:20] *= np.linspace(0, 1, 20); return x / np.abs(x).max()
def crackle(r, d, rate, lo, hi, dec=.0025):   # splitting: a storm of tiny snaps
    n = int(round(d * SR)); x = np.zeros(n + 2000)
    for t in np.sort(r.uniform(0, d, r.poisson(rate * d))): q = T(.02); put(x, r.normal(size=len(q)) * np.exp(-q / (dec * r.uniform(.4, 2.2))), t, r.pareto(1.7) * .3 + .1)
    x = band(np.clip(x, -4, 4), lo, hi)[:n]; return x / (np.abs(x).max() + 1e-9)
def canyon(r, d=3.6, wet_lo=80, wet_hi=2600):
    h = np.zeros((2, int(round(d * SR))))
    for c in range(2):
        t = T(d); q = r.normal(size=len(t)) * np.exp(-t * 2.0) * (1 - np.exp(-t * 30)); h[c] = band(q, wet_lo, wet_hi) * .55
        for e, g in ((.19, .5), (.34, .34), (.61, .26), (.93, .17), (1.4, .1)): put(h[c], band(np.r_[1., np.zeros(900)], 60, 1700 / (1 + e)), e * r.uniform(.93, 1.07), g * 6)
    return h / np.sqrt((h ** 2).sum(1, keepdims=True))
def room(x, r, wet=.35, d=3.6, **k): h = canyon(r, d, **k); y = np.stack([np.pad(x, (0, h.shape[1] - 1))] * 2); w = np.stack([conv(x, h[c]) for c in (0, 1)]); return y + w * wet * np.abs(x).max() / (np.abs(w).max() + 1e-9) * 1.6
def sat(x, k=1.6): x = x / np.abs(x).max(); return np.tanh(x * k) / np.tanh(k)
def save(n, x, br=112, loop=False, pk=.97, fade=.15):
    x = np.atleast_2d(x); x = x - x.mean(1, keepdims=True); x = x / np.abs(x).max() * pk
    if not loop: m = int(fade * SR); x[:, -m:] *= np.linspace(1, 0, m) ** 2; e = np.abs(x).max(0); k = np.nonzero(e > .0016)[0]; x = x[:, :k[-1] + 1] if len(k) else x
    raw = (x.T * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-'] + (['-c:a', 'flac', '-ar', '32000'] if loop else ['-c:a', 'libmp3lame', '-b:a', f'{br}k']) + [f'{OUT}/{n}.' + ('flac' if loop else 'mp3')], input=raw, check=True); return n, round(x.shape[1] / SR, 2), round(float(np.sqrt((x ** 2).mean())), 3)
def loop(x, f=.5): m = int(f * SR); a = x[..., :m] * np.sqrt(np.linspace(0, 1, m)) + x[..., -m:] * np.sqrt(np.linspace(1, 0, m)); return np.concatenate([a, x[..., m:-m]], -1)
def pebbles(b, r, t0, t1, n, sizes=(.03, .22), g=.3, fall=1.):
    bank = [stone(r, r.uniform(*sizes), 1.2) for _ in range(26)]
    for _ in range(n):
        u = r.uniform() ** (1 + fall); q = bank[r.integers(26)]; t = t0 + (t1 - t0) * u; v = g * r.uniform(.15, 1) * (1 - u * .8)
        for k in range(r.integers(1, 5)): put(b, q, t, v); t += .16 * .62 ** k * r.uniform(.6, 1.3); v *= .5
def collapse(s, d, big, slabs):
    r = R(s); b = np.zeros(int((d + 1.5) * SR)); put(b, crackle(r, .9, 170, 500, 9000), 0, .75); put(b, stone(r, 2, 1.4), .02, .9)
    t = T(1.3); put(b, np.sin(2 * np.pi * np.cumsum(46 + 18 * np.sin(t * 9) + 10 * tilt(r, 1.3, .9)) / SR) * np.sin(np.pi * np.clip(t / 1.3, 0, 1)) * (1 + .8 * tilt(r, 1.3, .4)), .1, .7)
    bank = [stone(r, z, .9) for z in r.uniform(.5, 2.4, 22)]; huge = [stone(r, z, .8) for z in r.uniform(3, 7, 8)]
    for _ in range(int(slabs * 16)): u = r.beta(1.7, 2.5); put(b, bank[r.integers(22)], .45 + u * d * .72, r.uniform(.12, .55))
    for i in range(slabs): u = .55 + (d * .55) * (i / slabs) ** .8 * r.uniform(.85, 1.15); put(b, huge[r.integers(8)], u, r.uniform(.7, 1.25) * big)
    t = T(d); e = np.clip(t / .7, 0, 1) ** 2 * np.exp(-np.maximum(0, t - d * .42) * 1.5); put(b, tilt(r, d, .85) * e * (1 + .5 * band(r.normal(size=len(t)), .5, 9) * 12), .25, 1.5 * big); put(b, noise(r, d, 250, 3800) * e ** 1.3, .3, .30)
    t = T(1.8); put(b, np.sin(2 * np.pi * np.cumsum(27 + 40 * np.exp(-t * 5)) / SR) * np.exp(-t * 1.9), .5 + d * .20, 1.4 * big); pebbles(b, r, d * .35, d + 1.0, 150, g=.35); return room(sat(b, 2.1), r, .55)
def blast(s, d=2.6):
    r = R(s); t = T(d); b = np.sin(2 * np.pi * np.cumsum(30 + 90 * np.exp(-t * 11)) / SR) * np.exp(-t * 2.6) * 1.5 + tilt(r, d, .7) * np.exp(-t * 3.4) * 1.3 + noise(r, d, 300, 7000) * np.exp(-t * 17) * 1.1; put(b, crackle(r, .5, 260, 700, 10000), 0, .6); pebbles(b, r, .25, d, 60, g=.25); return room(sat(b, 2.6), r, .6)
def roar(s, d, f0, hi):   # a throat: rough buzz through moving hollows, doubled an octave down, with breath over it
    r = R(s); t = T(d); u = t / d; env = np.clip(u * 9, 0, 1) * np.clip((1 - u) * 3.2, 0, 1) ** 1.4; f = f0 * (1 + hi * np.sin(np.pi * u ** .7) - .25 * u) * (1 + .05 * band(r.normal(size=len(t)), 4, 40) * 9); x = np.zeros(len(t))
    for k, a in ((1, 1), (.5, .9), (1.013, .8), (.251, .6)): p = np.cumsum(f * k) / SR; x += a * ((p % 1) * 2 - 1) * (1 + .75 * np.sin(2 * np.pi * np.cumsum(24 + 13 * u + 6 * np.sin(u * 13)) / SR))
    y = np.zeros(len(t)); w = 2048; hop = 512; win = np.hanning(w); q = np.fft.rfftfreq(w, 1 / SR)
    for i in range(0, len(t) - w, hop):
        m = i / len(t); o = np.sin(np.pi * m); H = sum(a * np.exp(-((q - c) / bw) ** 2) for c, bw, a in ((210 + 330 * o, 120, 1.3), (760 + 620 * o, 210, .9), (1900 + 500 * o, 420, .42), (3300, 800, .16), (70, 60, .8))); y[i:i + w] += np.fft.irfft(np.fft.rfft(x[i:i + w] * win) * H, w) * win
    y = y / np.abs(y).max() + noise(r, d, 500, 6500) * .16 * np.sin(np.pi * u) + tilt(r, d, .9) * .5; return room(sat(y * env, 2.8), r, .5)
def ice(s, n, d):
    r = R(s); b = np.zeros(int(round(d * SR))); put(b, crackle(r, .25, 420, 1800, 14000, .0012), 0, .9)
    for _ in range(n): f = r.uniform(1400, 7800); q = T(r.uniform(.06, .5)); put(b, sum(np.sin(2 * np.pi * f * m * q) * np.exp(-q * r.uniform(10, 34)) / (1 + i) for i, m in enumerate((1, 1.51, 2.32, 3.1))), r.uniform() ** 2 * d * .75, r.uniform(.05, .32))
    put(b, stone(r, .8), 0, .55); return room(b, r, .3, 2.2, wet_lo=500, wet_hi=7000)
def job(n):
    r = R(sum(map(ord, n)) * 7)
    if n[:6] == 'stoneS': return save(n, stone(r, r.uniform(.10, .3), 1.1), 80)
    if n[:6] == 'stoneM': return save(n, room(sat(stone(r, r.uniform(.8, 1.7), 1), 1.4), r, .16, 1.6), 96)
    if n[:6] == 'stoneL': b = np.zeros(int(2.2 * SR)); put(b, stone(r, r.uniform(4, 8), .9), 0, 1.2); put(b, stone(r, 1.6), .035, .5); t = T(1.4); put(b, np.sin(2 * np.pi * np.cumsum(29 + 46 * np.exp(-t * 9)) / SR) * np.exp(-t * 3), 0, 1.1); put(b, tilt(r, 1.2, .8) * np.exp(-T(1.2) * 4), 0, .7); pebbles(b, r, .12, 1.9, 34, g=.22); return save(n, room(sat(b, 2.2), r, .45), 112)
    if n[:5] == 'crack': b = np.zeros(int(1.3 * SR)); put(b, crackle(r, .55, 150, 600, 11000), 0, .8); put(b, stone(r, 1.1, 1.7), .01, .9); put(b, stone(r, .4, 1.5), r.uniform(.08, .2), .6); pebbles(b, r, .15, 1.2, 14, g=.2); return save(n, room(b, r, .25, 2), 112)
    if n == 'collapse1': return save(n, collapse(3, 5.2, 1.0, 9), 128)
    if n == 'collapse2': return save(n, collapse(8, 7.4, 1.25, 17), 128)
    if n == 'collapse3': return save(n, collapse(21, 3.6, .8, 5), 128)
    if n[:5] == 'blast': return save(n, blast(ord(n[-1])), 128)
    if n == 'rumble': d = 6; x = np.stack([tilt(R(i + 60), d, .95) * (1 + .5 * tilt(R(i + 70), d, 1.1)) + noise(R(i + 80), d, 160, 900) * .10 for i in (0, 1)]); return save(n, loop(x), loop=True, pk=.9)
    if n == 'trickle': b = np.zeros(int(3.4 * SR)); pebbles(b, r, 0, 3.0, 110, (.02, .14), .5, .5); return save(n, room(b, r, .2, 1.6), 80)
    if n == 'groan': d = 3.4; t = T(d); u = t / d; f = 38 + 22 * u + 7 * np.cumsum(r.normal(size=len(t))) / 900; x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .5; x = band(x * (1 + tilt(r, d, .3) * 1.6), 40, 620) ; x = x / np.abs(x).max() + crackle(r, d, 26, 400, 5000) * .4 * u; return save(n, room(x * np.sin(np.pi * u) ** .6, r, .5), 96)
    if n[:3] == 'ice': return save(n, ice(ord(n[-1]), 46 if n[-1] == '1' else 110, 1.0 if n[-1] == '1' else 1.9), 112)
    if n == 'roar1': return save(n, roar(4, 3.4, 92, .55), 128)
    if n == 'roar2': return save(n, roar(9, 2.1, 128, .35), 128)
    if n == 'roar3': return save(n, roar(15, 4.6, 74, .9), 128)
    if n == 'wing': d = .9; t = T(d); u = t / d; return save(n, room((noise(r, d, 60, 520) * 1.0 + tilt(r, d, .9) * .9) * np.sin(np.pi * u ** .55) ** 2 * (1 + .5 * np.sin(u * 60) * u), r, .2, 1.4), 96)
    if n == 'breath': d = 4; x = np.stack([noise(R(i + 5), d, 260, 5200) * (1 + .4 * tilt(R(i + 15), d, .8)) + tilt(R(i + 25), d, .8) * .9 + crackle(R(i + 35), d, 60, 2500, 12000, .001) * .25 for i in (0, 1)]); return save(n, loop(x), loop=True, pk=.85)
    if n == 'push': d = 1.6; t = T(d); x = np.sin(2 * np.pi * np.cumsum(38 + 150 * np.exp(-t * 14)) / SR) * np.exp(-t * 4.2) * 1.4 + noise(r, d, 120, 1500) * np.exp(-t * 6) * (1 - np.exp(-t * 90)) + noise(r, d, 1200, 6000) * np.exp(-((t - .05) / .05) ** 2) * .5; return save(n, room(sat(x, 2), r, .4, 2.6), 112)
    if n == 'charge': d = 1.7; t = T(d); u = t / d; x = sum(np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * u ** 2)) / SR) * a for f, a in ((41, 1), (61.7, .6), (123, .25), (184.6, .15))) * (1 + .4 * np.sin(2 * np.pi * np.cumsum(5 + 20 * u) / SR)) + noise(r, d, 200, 2600) * u ** 2 * .6; return save(n, x * u ** 1.2, 96, fade=.05)
    if n == 'grip': d = 4; t = T(d); x = np.stack([sum(np.sin(2 * np.pi * round(f * d) / d * t + i) * a for f, a in ((44, 1), (66.3, .55), (88.8, .4), (133, .2))) * (1 + .25 * np.sin(2 * np.pi * 5 * t + i)) + noise(R(i + 44), d, 90, 700) * .4 for i in (0, 1)]); return save(n, loop(x), loop=True, pk=.8)
    if n == 'fly': d = 1.3; t = T(d); u = t / d; x = (noise(r, d, 90, 900) + noise(r, d, 700, 2600) * .3) * np.exp(-((u - .45) / .22) ** 2) * (1 + .5 * np.sin(2 * np.pi * np.cumsum(19 - 8 * u) / SR)); return save(n, x, 96)
    if n == 'melt': d = 1.0; t = T(d); x = noise(r, d, 1600, 11000) * np.exp(-t * 4.4) + crackle(r, d, 210, 1200, 12000, .001) * np.exp(-t * 2.4) * .9 + np.sin(2 * np.pi * np.cumsum(180 - 90 * t) / SR) * np.exp(-t * 7) * .5; return save(n, x, 96)
    if n == 'horn': d = 4.2; t = T(d); u = t / d; f = 87.3 * (1 + .012 * np.sin(2 * np.pi * 4.7 * t) * u); x = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) * (1 / k ** (1.1 - .5 * np.sin(np.pi * u))) for k in range(1, 14)); return save(n, room(sat(x * np.clip(u * 7, 0, 1) * np.clip((1 - u) * 3, 0, 1), 1.4), r, .7), 112)
    if n == 'wind': d = 9; x = np.stack([(noise(R(i + 90), d, 120, 620) * (1 + .8 * tilt(R(i + 91), d, 1.3)) + noise(R(i + 95), d, 500, 1500) * .35 * np.clip(tilt(R(i + 97), d, 1.4) + .4, 0, 1)) for i in (0, 1)]); return save(n, loop(x, 1.), loop=True, pk=.7)
    if n == 'fire': d = 4; x = noise(r, d, 90, 700) * .5 + crackle(r, d, 34, 900, 9000, .0016) * .9; return save(n, loop(x), loop=True, pk=.7)
    if n[:4] == 'step': d = .28; t = T(d); x = noise(r, d, 700, 5200) * np.exp(-((t - .05) / .045) ** 2) * (1 + 1.3 * crackle(r, d, 300, 1500, 9000, .001)) + noise(r, d, 90, 400) * np.exp(-t * 26) * .8; return save(n, x, 64, pk=.8, fade=.03)
    if n[:5] == 'metal': d = 1.1; t = T(d); f = r.uniform(300, 520); x = sum(np.sin(2 * np.pi * f * k * t + k) * np.exp(-t * (5 + k * 1.6)) / (1 + i * .4) for i, k in enumerate((1, 1.58, 2.24, 2.92, 4.1, 5.3))) + noise(r, d, 1500, 9000) * np.exp(-t * 50) * 1.6; return save(n, room(x, r, .15, 1.5), 96)
ALL = ['stoneS1', 'stoneS2', 'stoneS3', 'stoneS4', 'stoneS5', 'stoneM1', 'stoneM2', 'stoneM3', 'stoneM4', 'stoneL1', 'stoneL2', 'stoneL3', 'crack1', 'crack2', 'crack3', 'collapse1', 'collapse2', 'collapse3', 'blast1', 'blast2', 'rumble', 'trickle', 'groan', 'ice1', 'ice2', 'roar1', 'roar2', 'roar3', 'wing', 'breath', 'push', 'charge', 'grip', 'fly', 'melt', 'horn', 'wind', 'fire', 'step1', 'step2', 'step3', 'metal1', 'metal2', 'metal3']
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(4) as P: [print(*q) for q in P.map(job, ALL)]
