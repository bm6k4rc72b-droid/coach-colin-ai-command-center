# Sounds of the war, made from nothing but sums: python warsounds.py
import numpy as np, subprocess, os
O = os.path.dirname(os.path.abspath(__file__)) + '/../assets/sfx/'; S = 44100; R = np.random.default_rng(4)
def T(d): return np.arange(int(S * d)) / S
def lp(x, f):
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / S); return np.fft.irfft(X / (1 + (q / f) ** 4), len(x))
def hp(x, f): return x - lp(x, f)
def nz(n): return R.normal(size=n)
def sweep(t, a, b, k): return np.sin(2 * np.pi * np.cumsum(b + (a - b) * np.exp(-t * k)) / S)
def out(n, x, f='mp3', g=.92):
    x = x / np.abs(x).max() * g; m = int(.004 * S); 
    if f == 'mp3': x[-m:] *= np.linspace(1, 0, m)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(S), '-ac', '1', '-i', '-'] + (['-b:a', '80k'] if f == 'mp3' else ['-ar', '32000']) + [O + n + '.' + f], input=x.astype('<f4').tobytes(), check=True)
for i in range(3):   # fire-lance: a coal thrown hard
    t = T(.55); k = 1 + .08 * i; out(f'lance{i + 1}', np.tanh(2.2 * (sweep(t, 420 * k, 62 * k, 26) * np.exp(-t * 11) + .7 * hp(lp(nz(len(t)), 3800), 300) * np.exp(-t * 24) + .35 * lp(nz(len(t)), 900) * np.exp(-t * 7))))
    t = T(.42); a = 1180 * (1 + .12 * i); out(f'spindle{i + 1}', np.tanh(1.6 * (sum(np.sin(2 * np.pi * a * r * t * (1 - .5 * t)) * np.exp(-t * d) / (j + 1) for j, (r, d) in enumerate(((1, 13), (1.504, 17), (2.76, 24), (.5, 9)))) + .5 * hp(nz(len(t)), 4000) * np.exp(-t * 60))))
t = T(7); out('bell', sum(g * np.sin(2 * np.pi * f * t + i) * np.exp(-t * d) for i, (f, g, d) in enumerate(((65, .9, .45), (131, 1, .55), (156, .7, .7), (196, .6, .8), (262, .55, 1.0), (393, .3, 1.7), (524, .25, 2.2), (787, .15, 3.4), (1180, .1, 5)))) * (1 + .15 * np.sin(2 * np.pi * 1.7 * t)) + .5 * lp(nz(len(t)), 2500) * np.exp(-t * 45))
t = T(1.6); out('mortar', np.tanh(3 * (sweep(t, 160, 34, 12) * np.exp(-t * 3.2) + .8 * lp(nz(len(t)), 700) * np.exp(-t * 5))))
t = T(1.2); e = np.minimum(1, t * 30) * np.exp(-t * 4); out('splash', hp(lp(nz(len(t)), 5200), 250) * e * (1 + .5 * lp(nz(len(t)), 20) / .02 * .02))
def ring(x, n): f = np.linspace(0, 1, n); y = x[:-n].copy(); y[:n] = y[:n] * np.sqrt(f) + x[-n:] * np.sqrt(1 - f); return y
t = T(5); x = hp(lp(nz(len(t)), 7000), 900) * .5 + lp(nz(len(t)), 350) * .8
for _ in range(500): i = R.integers(0, len(t) - 900); x[i:i + 900] += hp(nz(900), 2000) * np.exp(-np.arange(900) / 120) * R.uniform(.2, .9)
out('rain', ring(x, S // 2), 'flac', .6)
t = T(4); out('kettle', ring(lp(nz(len(t)), 240) * (1 + .5 * np.sin(2 * np.pi * 7 * t)) + .25 * np.sin(2 * np.pi * 55 * t) + .15 * np.sin(2 * np.pi * 82.5 * t), S // 2), 'flac', .6)
t = T(4); out('sums', ring(sum(np.sin(2 * np.pi * f * t) * (.5 + .5 * np.sin(2 * np.pi * r * t)) for f, r in ((110, .5), (164.75, .75), (220, 1.25), (311, .25))) * .3 + .04 * hp(nz(len(t)), 3000) * (np.mod(t * 8, 1) < .06) * 8, S // 2), 'flac', .55)
