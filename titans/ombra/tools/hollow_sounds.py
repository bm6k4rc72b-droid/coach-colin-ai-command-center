# Voices of the Hollow, the chapel bell, a rover's motor and a frightened breath, all made from noise and sums here. python3 hollow_sounds.py outdir
import numpy as np, subprocess, sys, os
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; R = np.random.default_rng(12); out = sys.argv[1]
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, min(b, SR / 2.1)], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def env(n, a, r, p=1.5): t = np.arange(n) / SR; T = n / SR; return np.clip(t / a, 0, 1) * np.clip((T - t) / r, 0, 1) ** p
def wob(n, f, k): x = lp(R.standard_normal(n + SR), f)[SR:]; return 1 + k * x / (np.abs(x).max() + 1e-9)
def throat(T, f0, f1, forms, rough=.5, breath=.3):   # a buzzing, uneven cord pushed through a mouth that changes shape
    n = int(T * SR); t = np.arange(n) / n; f = (f0 + (f1 - f0) * t) * wob(n, 7, .22) * wob(n, 38, .10 * rough * 2); ph = np.cumsum(f) / SR; s = (ph % 1) * 2 - 1; s = np.sign(s) * np.abs(s) ** .5; s *= 1 - rough * .6 * ((ph * .5 % 1) > .55); s = s * wob(n, 60, rough * .5) + breath * R.standard_normal(n); y = np.zeros(n)
    for (a, b, w, g) in forms:
        k = 24; e = np.linspace(0, n, k + 1).astype(int); z = np.zeros(n)
        for m in range(3): c = a + (b - a) * (m + .5) / 3; q = bp(s, c * (1 - w), c * (1 + w)); u = np.clip(1 - np.abs(t - (m + .5) / 3) * 2.2, 0, 1); z += q * u
        y += g * z
    return y
def room(x, T=1.1, k=.18): n = int(T * SR); ir = lp(R.standard_normal(n), 3200) * np.exp(-np.arange(n) / SR * 5 / T); w = fftconvolve(x, ir); w /= np.abs(w).max() + 1e-9; y = np.zeros(len(w)); y[:len(x)] = x / (np.abs(x).max() + 1e-9); return y + k * w
def save(name, x, br='96k', fl=0):
    x = np.tanh(x / (np.abs(x).max() + 1e-9) * 1.5); x = x / np.abs(x).max() * .92; p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-'] + ([] if fl else ['-b:a', br]) + [os.path.join(out, name + ('.flac' if fl else '.mp3'))], stdin=subprocess.PIPE); p.communicate(x.astype('f4').tobytes())
for i, (T, a, b) in enumerate([(2.0, 82, 60), (2.6, 70, 92), (1.7, 104, 74)]): x = throat(T, a, b, [(420, 300, .25, 1), (900, 760, .18, .7), (2300, 2100, .12, .3)], .7, .35); save('hmoan%d' % (i + 1), room(x * env(len(x), .25, .8), 1.4, .25))
for i, (T, a, b) in enumerate([(.55, 150, 240), (.7, 190, 120), (.5, 230, 170)]): x = throat(T, a, b, [(700, 1000, .3, 1), (1500, 1900, .2, .8), (3000, 3300, .15, .5)], .9, .6); save('hsnarl%d' % (i + 1), room(x * env(len(x), .02, .25), .7, .14))
x = sum(throat(2.4, f, f * k, [(900, 1500, .25, 1), (2100, 2800, .18, .9), (3800, 4300, .12, .6)], .5, .35) for f, k in ((410, 1.5), (433, 1.62), (205, 1.4))); save('hscream', room(x * env(len(x), .12, .9, 1.2), 2.4, .5))
for i in range(2): n = int(.4 * SR); x = bp(R.standard_normal(n), 300, 2600) * env(n, .004, .3, 4) + .8 * np.sin(2 * np.pi * 75 * np.arange(n) / SR) * env(n, .003, .35, 5); x += .5 * bp(R.standard_normal(n), 2500, 7000) * (np.sin(np.arange(n) / SR * 2 * np.pi * (31 + 9 * i)) > .7) * env(n, .03, .3, 2); save('hbite%d' % (i + 1), x)
n = int(6 * SR); t = np.arange(n) / SR; x = sum(g * np.sin(2 * np.pi * 98 * r * (1 + d) * t) * np.exp(-t / T) for r, g, T in ((.5, .7, 5), (1, 1, 3.4), (1.19, .6, 2.6), (1.5, .4, 2), (2, .7, 2.2), (2.74, .35, 1.2), (3, .3, 1.1), (4.1, .25, .7), (5.43, .2, .4)) for d in (0, .0016)); x += .5 * bp(R.standard_normal(n), 900, 6000) * np.exp(-t * 60); save('toll', room(x, 3, .35))
n = int(4 * SR); t = np.arange(n) / SR; T = 4; x = sum(np.sin(2 * np.pi * f * t + p) * g for f, g, p in ((44, 1, 0), (88, .7, 1), (132.0, .5, 2), (176, .5, .3), (352, .35, 1.2), (528, .22, .4), (880, .10, 2), (1056, .10, 0))) * (1 + .25 * np.sin(2 * np.pi * 11 * t)) ; w = lp(R.standard_normal(n * 2), 700)[n:]; fd = int(.3 * SR); w[:fd] = w[:fd] * np.linspace(0, 1, fd) + np.roll(w, 0)[-fd:] * 0; k = np.linspace(0, 1, fd); w2 = lp(R.standard_normal(n + fd + SR), 700)[SR:]; w = w2[:n].copy(); w[:fd] = w2[:fd] * k + w2[n:n + fd] * (1 - k); save('rover', x + 1.2 * w / np.abs(w).max(), fl=1)
n = int(3 * SR); t = np.arange(n) / SR; w2 = R.standard_normal(n + SR); inn = np.clip(np.sin(2 * np.pi * t / 1.5), 0, 1) ** 1.3; ex = np.clip(-np.sin(2 * np.pi * t / 1.5), 0, 1) ** 1.1; save('breath', bp(w2, 900, 3600)[SR:] * inn * .5 + bp(w2, 350, 1500)[SR:] * ex, fl=1)
