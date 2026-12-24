# Sounds of the High Moorings: hulls, sky, and the weight of holding them. Made from nothing but sums: python skysounds.py
import numpy as np, subprocess, os
O = os.path.dirname(os.path.abspath(__file__)) + '/../assets/sfx/'; S = 44100; R = np.random.default_rng(11); pi2 = 2 * np.pi
def T(d): return np.arange(int(S * d)) / S
def fx(x, f, hi=0, n=4):
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / S); k = 1 / (1 + (q / f) ** n); return np.fft.irfft(X * ((1 - k) if hi else k), len(x))
lp = lambda x, f: fx(x, f); hp = lambda x, f: fx(x, f, 1); nz = lambda t: R.normal(size=len(t))
def slow(t, f): x = lp(nz(t), f); return x / np.abs(x).max()
def ph(f): return pi2 * np.cumsum(f) / S
def hall(x, d=2.6, w=.35, f=2600):   # a very large room
    t = T(d); i = lp(R.normal(size=len(t)) * np.exp(-t * 4.6 / d), f); i[:int(.02 * S)] = 0; i /= np.sqrt((i ** 2).sum()); n = len(x) + len(i); y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(i, n), n); y[:len(x)] += x / max(w, .01) * .9; return y
def out(n, x, f='mp3', g=.93, br='96k'):
    x = x / np.abs(x).max() * g; m = int(.25 * S)
    if f == 'mp3': x[-m:] *= np.linspace(1, 0, m) ** 2
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(S), '-ac', '1', '-i', '-'] + (['-b:a', br] if f == 'mp3' else ['-ar', '32000']) + [O + n + '.' + f], input=x.astype('<f4').tobytes(), check=True)
def ring(x, n): f = np.linspace(0, 1, n); y = x[:-n].copy(); y[:n] = y[:n] * np.sqrt(f) + x[-n:] * np.sqrt(1 - f); return y
MODE = ((1, 1), (1.51, .8), (2.13, .7), (2.78, .5), (3.61, .42), (4.9, .3), (6.3, .2))
def hull(t, f0, bend, grit):   # a long beam under load: it slips, catches and sings
    f = f0 * (1 + bend * slow(t, 1.3)); g = np.clip(slow(t, 9) * 1.6, 0, 1) ** 1.3 * .8 + .2; saw = np.mod(np.cumsum(f * (1 + .12 * slow(t, 30))) / S, 1) - .5
    x = sum(a * np.sin(ph(f * m) + i) * (.6 + .4 * slow(t, 5)) for i, (m, a) in enumerate(MODE)); return np.tanh(1.7 * (x * .4 + fx(saw * g, 1500) * grit + .25 * hp(lp(nz(t), 3400), 700) * g ** 3))
for i, (f0, d) in enumerate(((58, 3.6), (46, 4.2), (71, 3.0))):
    t = T(d); e = np.minimum(1, t * 3) * np.minimum(1, (d - t) * 1.6); out(f'strain{i + 1}', hall(hull(t, f0, .35, 1.5) * e + .5 * np.sin(ph(34 + 6 * slow(t, 2))) * e))
for i in range(2):   # plate torn from plate
    d = 2.2 + .4 * i; t = T(d); e = np.minimum(1, t * 14) * np.exp(-t * 1.3); k = np.cumsum(np.exp(slow(t, 14) * 1.4) * (150 - 30 * i)) / S; z = (np.mod(k, 1) < .22) * nz(t); x = hp(lp(z, 5200), 260) * e * 1.4 + hull(t, 96 - 20 * i, .8, 1.8) * e
    for _ in range(26): j = int(R.uniform(0, d * .7) * S); u = T(.35); f = R.uniform(500, 2600); x[j:j + len(u)][:len(x) - j] += (sum(np.sin(pi2 * f * m * u) * np.exp(-u * 16 * m) for m in (1, 1.47, 2.09)) * R.uniform(.05, .28))[:len(x) - j]
    out(f'tear{i + 1}', hall(np.tanh(x * 1.3), 1.9))
t = T(3.4); f = 24 + 74 * np.exp(-t * 1.9); s = np.sin(ph(f)); out('sub', np.tanh(2.6 * s * np.minimum(1, t * 60) * np.exp(-t * 1.05)) + .22 * lp(nz(t), 160) * np.exp(-t * 2.4))
for i, (n, d) in enumerate((((36.7, 55, 73.4, 110, 146.8), 5.2), ((32.7, 49, 65.4, 77.8, 130.8), 5.6))):   # a wall of low horns, opening as it swells
    t = T(d); e = np.minimum(1, t / .10) * np.exp(-np.maximum(0, t - .5) * .85); x = 0
    for k, h in enumerate(n):
        for q in (-.35, 0, .4): f = h * 2 ** (q / 100 * 9 / 12) * (1 + .003 * slow(t, 5)); u = ph(f); br = np.clip(e * 1.15, 0, 1); x = x + sum(np.sin(u * m + k) / m * br ** (1 + m * .22) for m in range(1, 15 if h < 80 else 9)) / (1 + .25 * k)
    out(f'braam{i + 1}', hall(np.tanh(x * .55) * e + .6 * np.sin(ph(28 + 40 * np.exp(-t * 6))) * e, 3.4, .42))
for i in range(2):   # the thunder of something that weighs as much as a town
    t = T(4.6); b = np.tanh(3.4 * (np.sin(ph(26 + 120 * np.exp(-t * 9))) * np.exp(-t * 1.5) + lp(nz(t), 420 - 90 * i) * 9 * np.exp(-t * 2.2) * .22)); cr = hp(lp(nz(t), 6500), 500) * np.exp(-t * 15) * .8; rb = lp(nz(t) * (R.random(len(t)) < .004) * 30, 900) * np.exp(-t * .9) * np.minimum(1, t * 2); out(f'titan{i + 1}', hall(b + cr + rb * .7, 4.2, .55, 1500))
t = T(6); x = .7 * np.sin(ph(41 + .6 * slow(t, 2))) + .5 * np.sin(ph(61.5 + .8 * slow(t, 2))) + .35 * np.sin(ph(82.6 + slow(t, 3))) * (.6 + .4 * slow(t, 6)) + .20 * sum(np.sin(pi2 * f * t) * np.clip(slow(t, 1.1), 0, 1) for f in (659, 988, 1319, 1482)) + .5 * lp(nz(t), 190) * (1 + .6 * slow(t, 7)); out('skygrip', ring(np.tanh(x), S), 'flac', .62)
t = T(4); fl = 1 + .02 * slow(t, 3); x = np.tanh(1.5 * np.sin(ph(96 * fl)) + .8 * np.sin(ph(143.5 * fl))) * (.55 + .45 * np.sin(ph(23 * fl))) + .4 * hp(lp(nz(t), 2600), 700) * (.5 + .5 * np.sin(ph(23 * fl))) ** 2; out('kiteL', ring(x, S // 2), 'flac', .55)
for i in range(2):   # one goes over your head
    t = T(1.7); c = (t - .62 - .08 * i) / .24; dp = 1 - .30 * np.tanh(c); e = 1 / (1 + c * c); x = (np.tanh(1.6 * np.sin(ph(215 * dp)) + .9 * np.sin(ph(322 * dp))) * (.5 + .5 * np.sin(ph(31 * dp))) + 1.1 * hp(lp(nz(t), 3400), 500)) * e; out(f'kitep{i + 1}', x)
for i in range(3):   # a great weight moved through air
    d = 1.5; t = T(d); c = np.exp(-((t - .5) / (.20 + .05 * i)) ** 2); a, b = lp(nz(t), 380), hp(lp(nz(t), 1900 - 300 * i), 260); out(f'heave{i + 1}', a / np.abs(a).max() * c * 1.1 + b / np.abs(b).max() * c ** 2 * .7 + .6 * np.sin(ph(62 - 26 * t)) * c)
t = T(6.5); w = 1 - .22 * (1 - np.exp(-t * .9)); out('bellfall', hall(sum(g * np.sin(ph(f * w)) * np.exp(-t * d) for f, g, d in ((49, 1, .5), (98, .9, .55), (117, .7, .7), (147, .6, .8), (196, .5, 1), (294, .3, 1.7), (392, .25, 2.2), (590, .14, 3.4))) + .5 * lp(nz(t), 2400) * np.exp(-t * 38), 3))
