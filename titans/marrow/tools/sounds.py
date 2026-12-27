# The animals of Marrowfen, and a few things that go bump: every one is synthesised here (no recordings). python3 sounds.py outdir
import sys, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; out = sys.argv[1]; os.makedirs(out, exist_ok=True); R = np.random.default_rng(118)
def T_(T): return np.arange(int(T * SR)) / SR
def curve(pts, n): x = np.linspace(0, 1, n); return np.interp(x, [p[0] for p in pts], [p[1] for p in pts])
def drift(n, hz, k): m = max(4, int(n / SR * hz) + 3); return 1 + k * np.interp(np.linspace(0, m - 1, n), np.arange(m), R.normal(0, 1, m))
def bp(x, f, q): lo, hi = max(20, f * (1 - q / 2)), min(SR * .48, f * (1 + q / 2)); return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f): return sosfilt(butter(2, min(f, SR * .48), 'low', fs=SR, output='sos'), x)
def hp(x, f): return sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x)
def glot(f, open_=.6, sub=0, rough=0):   # folds that open and slap shut; sub makes every other slap weaker, rough makes them miss
    ph = np.cumsum(f / SR); u = ph % 1; k = np.floor(ph).astype(int); amp = np.ones(k[-1] + 2); amp[1::2] -= sub; amp *= np.clip(1 + rough * R.normal(0, 1, len(amp)), 0, 2.2); g = np.where(u < open_, np.sin(np.pi * u / open_) ** 2 * (1 - .4 * u / open_), 0); return np.diff(g * amp[k], prepend=0) * 14
def tract(x, F):   # throat and mouth: resonances that move while the jaw does. F: [(start, end, width, level)]
    n = len(x); H = 1024; w = np.hanning(2 * H); y = np.zeros(n + 2 * H); X = np.pad(x, (0, 2 * H)); fr = np.fft.rfftfreq(2 * H, 1 / SR)
    for i in range(0, n, H):
        u = i / n; S = sum(l / np.sqrt(1 + ((fr - (a + (b - a) * u)) / ((a + (b - a) * u) * bw)) ** 2 * 4) for a, b, bw, l in F); y[i:i + 2 * H] += np.fft.irfft(np.fft.rfft(X[i:i + 2 * H] * w) * S)
    return y[:n]
def voice(T, f0, F, sub=.3, rough=.25, breath=.3, wob=.03, env=((0, 0), (.06, 1), (.7, .8), (1, 0)), growl=0, gr=27):
    n = int(T * SR); f = curve(f0, n) * drift(n, 9, wob); g = glot(f, .55, sub, rough); nz = R.normal(0, 1, n) * (.35 + .65 * np.clip(glot(f, .7) / 6, 0, 1)); x = g + breath * nz
    if growl: x *= 1 - growl * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(gr * drift(n, 14, .25)) / SR))
    return tract(x, F) * curve(env, n)
def hall(x, T=1.6, k=.25, d=5000): n = int(T * SR); t = np.arange(n) / SR; h = lp(R.normal(0, 1, n), d) * np.exp(-t * 6.9 / T); h /= np.sqrt((h ** 2).sum()); y = fftconvolve(np.pad(x, (0, n)), h)[:len(x) + n]; return np.pad(x, (0, n)) + k * y
def drive(x, k): x = x / (np.abs(x).max() + 1e-9); return np.tanh(x * k) / np.tanh(k)
def add(*L):
    n = max(int(o * SR) + len(x) for o, k, x in L); y = np.zeros(n)
    for o, k, x in L: i = int(o * SR); y[i:i + len(x)] += k * x / (np.abs(x).max() + 1e-9)
    return y
def save(n, x, peak=.92, br='72k'):
    x = hp(x, 28); x = x / np.abs(x).max() * peak; e = np.abs(x) > .004; i = np.nonzero(e)[0]; x = x[max(0, i[0] - 200):i[-1] + 1200]; k = min(900, len(x) // 4); x[-k:] *= np.linspace(1, 0, k); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{out}/{n}.mp3'], input=x.astype('<f4').tobytes(), check=True)
def clicks(T, rate0, rate1, f, q=.5):   # a throat that rattles
    n = int(T * SR); ph = np.cumsum(np.linspace(rate0, rate1, n) * drift(n, 12, .12) / SR); i = np.nonzero(np.diff(np.floor(ph)))[0]; x = np.zeros(n); x[i] = R.uniform(.5, 1.2, len(i)); k = np.exp(-np.arange(500) / 60) * R.normal(0, 1, 500); return bp(fftconvolve(x, k)[:n], f, q)
wet = lambda T, k=60: lp(hp(np.convolve((R.random(int(T * SR)) < k / SR).astype(float) * R.uniform(.2, 1, int(T * SR)), np.sin(np.cumsum(np.linspace(900, 260, 700)) * 2 * np.pi / SR) * np.exp(-np.arange(700) / 150), 'same'), 200), 3600)
A = {}
# Lathe: thin, two voices slightly apart, a rattle under it
LF = [(900, 1500, .3, 1), (2300, 2900, .2, .8), (4200, 4600, .15, .5)]; two = lambda T, p, **k: voice(T, p, LF, **k) + .8 * voice(T, [(a, b * 1.09) for a, b in p], LF, **k)
A['l_call1'] = lambda: hall(add((0, .8, two(.34, [(0, 640), (.4, 1250), (1, 900)], sub=.5)), (.40, 1, two(.55, [(0, 700), (.3, 1500), (1, 620)], sub=.55, rough=.4))), 2.2, .5)
A['l_call2'] = lambda: hall(add((0, .9, two(.22, [(0, 900), (1, 1400)], sub=.4)), (.26, .9, two(.22, [(0, 950), (1, 1500)], sub=.4)), (.52, 1, two(.8, [(0, 1100), (.2, 1650), (1, 480)], sub=.6, rough=.5))), 2.2, .5)
A['l_wind'] = lambda: add((0, .8, clicks(.42, 28, 75, 2300)), (0, .7, voice(.42, [(0, 180), (1, 420)], LF, sub=.7, rough=.6, breath=.8)))
A['l_bite'] = lambda: add((0, 1, drive(two(.30, [(0, 520), (.3, 780), (1, 240)], rough=.7, sub=.6), 3)), (.12, .9, bp(R.normal(0, 1, 2600) * np.exp(-np.arange(2600) / 340), 2100, 1.2)))
A['l_scream'] = lambda: hall(drive(two(1.5, [(0, 700), (.12, 2100), (.6, 1900), (1, 700)], rough=.55, sub=.5, breath=.6, wob=.05), 2.4), 1.8, .4)
A['l_hiss'] = lambda: add((0, 1, tract(R.normal(0, 1, int(1.2 * SR)) * curve(((0, 0), (.15, 1), (.7, .7), (1, 0)), int(1.2 * SR)), [(2600, 3600, .4, 1), (6200, 5200, .4, .7)])), (.1, .6, clicks(1.0, 34, 18, 1700)))
A['l_idle1'] = lambda: add((0, 1, clicks(1.3, 11, 26, 1500)), (.3, .3, voice(.6, [(0, 260), (1, 170)], LF, sub=.7)))
A['l_idle2'] = lambda: add((0, 1, clicks(.7, 24, 9, 1900)), (.8, .5, two(.16, [(0, 700), (1, 1050)])))
A['l_pain1'] = lambda: drive(two(.34, [(0, 1500), (.2, 2000), (1, 700)], rough=.6), 2.2); A['l_pain2'] = lambda: drive(two(.28, [(0, 1100), (.3, 1700), (1, 520)], rough=.7, sub=.6), 2.4)
A['l_die'] = lambda: hall(add((0, 1, two(1.3, [(0, 1800), (.3, 1200), (1, 230)], rough=.6, sub=.7)), (.7, .7, clicks(1.1, 30, 5, 1300)), (.8, .4, wet(.8))), 1.6, .3)
# Hanger: dry, high, more air than voice
HF = [(1500, 2400, .25, 1), (3600, 4400, .2, .9), (7000, 6400, .2, .5)]
A['h_call'] = lambda: hall(add((0, 1, voice(.5, [(0, 1700), (.5, 2600), (1, 1500)], HF, rough=.5, breath=1)), (.5, .8, clicks(.7, 40, 14, 3200))), 2.6, .7); A['h_wind'] = lambda: clicks(.4, 30, 110, 3400); A['h_bite'] = lambda: drive(voice(.24, [(0, 1500), (1, 500)], HF, rough=.8, breath=1.4), 3)
A['h_scream'] = lambda: hall(drive(voice(1.1, [(0, 1200), (.08, 3100), (.7, 2700), (1, 1200)], HF, rough=.5, breath=1.1, wob=.08) + voice(1.1, [(0, 1290), (.08, 3340), (.7, 2500), (1, 900)], HF, rough=.6, breath=.8, wob=.08), 2.4), 2, .5)
A['h_hiss'] = lambda: tract(R.normal(0, 1, int(.9 * SR)) * curve(((0, 0), (.1, 1), (1, 0)), int(.9 * SR)), [(5200, 7000, .5, 1)]); A['h_idle1'] = lambda: hall(add((0, 1, clicks(.5, 9, 16, 3000)), (.9, .7, clicks(.4, 14, 7, 2600))), 2.4, .8); A['h_idle2'] = lambda: hall(add((0, .8, clicks(1.2, 5, 22, 2700)), (.2, .5, lp(R.normal(0, 1, int(1.4 * SR)), 700) * curve(((0, 0), (.4, 1), (1, 0)), int(1.4 * SR)))), 2.4, .7)
A['h_pain'] = lambda: drive(voice(.3, [(0, 2600), (1, 1300)], HF, rough=.7, breath=1), 2); A['h_die'] = lambda: hall(add((0, 1, voice(.9, [(0, 2700), (1, 500)], HF, rough=.7, breath=1)), (.5, .7, clicks(.9, 40, 4, 2200))), 1.8, .4)
# Knell: no eyes. A bell-like skull that knocks, and a chest behind it
KF = [(220, 340, .4, 1), (620, 800, .25, .7), (1500, 1700, .2, .35)]
def knock(f, T=.9): t = T_(T); return sum(a * np.sin(2 * np.pi * f * m * t + R.random() * 6) * np.exp(-t * d) for m, a, d in ((1, 1, 6), (2.32, .7, 9), (3.87, .45, 14), (5.6, .3, 22))) + .5 * lp(R.normal(0, 1, len(t)), 900) * np.exp(-t * 60)
A['k_idle1'] = lambda: hall(add((0, 1, knock(118)), (.42, .7, knock(121)), (1.5, .35, voice(1.0, [(0, 62), (1, 48)], KF, sub=.5, breath=.8))), 3, .8); A['k_idle2'] = lambda: hall(add((0, 1, knock(110)), (.25, .8, knock(114)), (.5, .9, knock(117))), 3, .8)
A['k_call'] = lambda: hall(add((0, 1, knock(116)), (.18, .9, knock(119)), (.34, 1, voice(1.4, [(0, 70), (.3, 118), (1, 60)], KF, sub=.6, rough=.4, breath=.5, growl=.5))), 2.8, .6); A['k_wind'] = lambda: voice(.8, [(0, 50), (1, 105)], KF, sub=.6, rough=.5, breath=1.2, growl=.4)
A['k_roar'] = lambda: hall(drive(voice(2.0, [(0, 70), (.2, 150), (.7, 120), (1, 52)], KF, sub=.65, rough=.5, breath=.7, growl=.6) + .7 * voice(2.0, [(0, 143), (.2, 310), (.7, 230), (1, 100)], [(500, 900, .3, 1), (1500, 2100, .2, .8)], sub=.5, rough=.6, breath=.6), 3), 2.4, .4)
A['k_bite'] = lambda: add((0, 1, drive(voice(.42, [(0, 130), (1, 60)], KF, sub=.6, rough=.7, breath=.8), 3)), (.1, .9, knock(96, .5))); A['k_scream'] = A['k_roar']; A['k_hiss'] = lambda: tract(R.normal(0, 1, int(1.3 * SR)) * curve(((0, 0), (.3, 1), (1, 0)), int(1.3 * SR)), [(420, 700, .6, 1), (1700, 1200, .3, .5)])
A['k_pain'] = lambda: drive(voice(.6, [(0, 190), (.2, 240), (1, 80)], KF, sub=.6, rough=.6, breath=.5), 2.6); A['k_die'] = lambda: hall(add((0, 1, voice(2.4, [(0, 170), (.4, 110), (1, 34)], KF, sub=.7, rough=.6, breath=.8, growl=.5)), (1.9, .8, knock(92)), (2.4, .5, knock(88))), 2.8, .6)
# Matron: four of her at once, an octave below where a throat should be able to go
MF = [(130, 200, .5, 1), (380, 520, .3, .8), (950, 1300, .2, .5), (2300, 2700, .2, .25)]; big = lambda T, p, **k: sum(w * voice(T, [(a, b * m) for a, b in p], MF, **k) for m, w in ((.5, 1), (1, 1), (1.51, .6), (2.03, .5)))
A['m_roar'] = lambda: hall(drive(big(3.0, [(0, 60), (.12, 130), (.35, 165), (.7, 120), (1, 42)], sub=.6, rough=.5, breath=.6, growl=.55, gr=23) + .5 * voice(3.0, [(0, 300), (.2, 780), (.6, 640), (1, 200)], [(1100, 1700, .3, 1), (2600, 3300, .2, .8)], rough=.6, sub=.6, breath=.7, env=((0, 0), (.15, 1), (.6, .7), (1, 0))), 3.4), 3.2, .45)
A['m_call'] = lambda: hall(big(2.6, [(0, 44), (.4, 74), (.75, 60), (1, 40)], sub=.5, rough=.3, breath=.4, env=((0, 0), (.3, 1), (.7, .9), (1, 0))), 4, .7); A['m_scream'] = A['m_roar']; A['m_wind'] = lambda: big(.9, [(0, 40), (1, 96)], sub=.6, rough=.6, breath=1.3, growl=.5); A['m_bite'] = lambda: add((0, 1, drive(big(.5, [(0, 120), (1, 46)], sub=.6, rough=.7, breath=.8), 3.4)), (.16, 1, knock(70, .6)), (.17, .8, bp(R.normal(0, 1, 5000) * np.exp(-np.arange(5000) / 600), 1100, 1.4)))
A['m_hiss'] = lambda: tract(R.normal(0, 1, int(2 * SR)) * curve(((0, 0), (.25, 1), (.7, .8), (1, 0)), int(2 * SR)), [(260, 420, .7, 1), (1200, 900, .4, .5), (3300, 2600, .4, .3)]); A['m_idle1'] = lambda: hall(big(2.0, [(0, 40), (.5, 52), (1, 36)], sub=.7, rough=.5, breath=.9, growl=.7, gr=14, env=((0, 0), (.3, 1), (1, 0))), 4, .8); A['m_idle2'] = lambda: hall(add((0, 1, big(1.4, [(0, 50), (1, 34)], sub=.7, rough=.4, breath=1.2, growl=.6, gr=17)), (1.6, .5, clicks(1, 9, 5, 420))), 4, .8)
A['m_pain'] = lambda: hall(drive(big(1.0, [(0, 130), (.2, 190), (1, 60)], sub=.6, rough=.6, breath=.6), 2.8), 2.2, .3); A['m_die'] = lambda: hall(add((0, 1, big(4.4, [(0, 150), (.3, 110), (.7, 60), (1, 24)], sub=.7, rough=.6, breath=.8, growl=.6)), (3.2, .5, clicks(1.8, 14, 3, 380)), (2.2, .3, wet(2.2, 40))), 4, .6)
# the Sewn: they were people, and the thread has their throats
SF = [(620, 480, .25, 1), (1050, 900, .2, .7), (2500, 2300, .15, .3)]
A['s_idle1'] = lambda: hall(voice(1.9, [(0, 96), (.5, 84), (1, 70)], SF, sub=.6, rough=.7, breath=.9, growl=.5, gr=12, env=((0, 0), (.3, .8), (.6, 1), (1, 0))), 2, .4); A['s_idle2'] = lambda: hall(add((0, 1, clicks(1.2, 13, 5, 700)), (.2, .8, voice(1.1, [(0, 74), (1, 92)], SF, sub=.7, rough=.8, breath=1.3))), 2, .4)
A['s_call1'] = lambda: hall(drive(voice(1.3, [(0, 90), (.3, 190), (1, 120)], [(520, 780, .25, 1), (1200, 1400, .2, .8), (2600, 2700, .15, .5)], sub=.5, rough=.6, breath=.7), 2), 1.8, .35); A['s_call2'] = lambda: hall(drive(voice(1.0, [(0, 210), (.2, 260), (1, 130)], SF, sub=.6, rough=.7, breath=.8), 2), 1.8, .35); A['s_wind'] = lambda: voice(.55, [(0, 80), (1, 160)], SF, sub=.6, rough=.8, breath=1.4); A['s_bite'] = lambda: add((0, 1, drive(voice(.4, [(0, 220), (1, 110)], SF, sub=.5, rough=.8), 2.6)), (.05, .5, wet(.4, 90)))
A['s_scream'] = lambda: hall(drive(voice(1.2, [(0, 240), (.15, 430), (.7, 380), (1, 160)], [(780, 900, .25, 1), (1500, 1700, .2, 1), (3000, 3200, .15, .7)], sub=.4, rough=.6, breath=.7) + voice(1.2, [(0, 255), (.15, 461), (.7, 350), (1, 150)], SF, sub=.5, rough=.6), 2.6), 1.8, .35); A['s_hiss'] = lambda: tract(R.normal(0, 1, int(1.0 * SR)) * curve(((0, 0), (.4, 1), (1, 0)), int(1.0 * SR)), [(1400, 900, .5, 1), (3200, 2600, .3, .5)])
A['s_pain1'] = lambda: voice(.45, [(0, 190), (1, 100)], SF, sub=.6, rough=.8, breath=.8); A['s_pain2'] = lambda: voice(.38, [(0, 150), (.3, 210), (1, 90)], SF, sub=.6, rough=.8, breath=.9); A['s_die'] = lambda: hall(add((0, 1, voice(1.6, [(0, 170), (1, 52)], SF, sub=.7, rough=.8, breath=1.2)), (.8, .6, wet(1, 70))), 1.6, .3)
# blade into wet, claw on stone, somebody else's breath, and the fright itself
def gash(s): t = T_(.42); return add((0, 1, bp(R.normal(0, 1, len(t)), 900 * s, 1.5) * np.exp(-t * 16)), (.012, .9, tract(R.normal(0, 1, len(t)) * np.exp(-t * 11), [(2600 * s, 700, .5, 1), (700, 300, .5, 1)])), (.02, .8, wet(.4, 150)), (0, .7, np.sin(2 * np.pi * np.cumsum(np.linspace(150, 48, len(t))) / SR) * np.exp(-t * 16)))
for i, s in enumerate((1, 1.25, .85, 1.1)): A['gash%d' % (i + 1)] = lambda s=s: gash(s)
for i in range(4): A['claw%d' % (i + 1)] = lambda i=i: add(*[(j * .017 + R.random() * .006, R.uniform(.5, 1), bp(R.normal(0, 1, 1400) * np.exp(-np.arange(1400) / 90), R.uniform(2600, 5200), .5)) for j in range(3)], (0, .5, lp(R.normal(0, 1, 2200) * np.exp(-np.arange(2200) / 260), 420)))
for i, f in enumerate((150, 128, 170)): A['grunt%d' % (i + 1)] = lambda f=f: voice(.30, [(0, f), (.2, f * 1.25), (1, f * .7)], [(560, 480, .3, 1), (1150, 1000, .25, .6), (2500, 2400, .2, .3)], sub=.2, rough=.3, breath=1.1)
A['knock'] = lambda: hall(add((0, 1, knock(74, .4)), (0, .8, lp(R.normal(0, 1, 3000) * np.exp(-np.arange(3000) / 260), 1400))), 1.4, .4)
A['whisper1'] = lambda: hall(sum(np.pad(tract(R.normal(0, 1, int(.17 * SR)) * np.hanning(int(.17 * SR)), [(R.uniform(400, 900), R.uniform(400, 900), .3, .7), (R.uniform(1200, 2400), R.uniform(1200, 2400), .2, 1), (3400, 5200, .3, .5)]), (int(i * .19 * SR + R.random() * 1500), 90000))[:int(1.75 * SR)] for i in range(8)), 2.4, .7); A['whisper2'] = lambda: A['whisper1']()
def sting(k): t = T_(2.8); y = sum(np.sin(2 * np.pi * np.cumsum(f * k * (1 + .018 * np.sin(2 * np.pi * R.uniform(5, 8) * t + R.random() * 6)) * np.interp(t, [0, .05, 2.8], [.94, 1, .985])) / SR + 2.4 * np.sin(2 * np.pi * f * k * 2.01 * t)) * R.uniform(.6, 1) for f in (233, 247, 466, 494, 523, 988, 1047, 1109, 1568, 1661)) * np.exp(-t * 1.7); b = np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, .5, 2.8], [96, 32, 26])) / SR) * np.exp(-t * 1.6); return hall(add((0, .8, drive(y, 1.6)), (0, 1, b), (0, .7, lp(R.normal(0, 1, len(t)), 2600) * np.exp(-t * 22))), 3, .4)
A['sting1'] = lambda: sting(1); A['sting2'] = lambda: sting(1.09); A['screech1'] = lambda: hall(drive(sum(voice(1.3, [(0, f * .6), (.05, f), (.6, f * .95), (1, f * .5)], [(1200, 1800, .3, 1), (3000, 3600, .2, 1)], rough=.6, sub=.4, breath=.9, wob=.06) for f in (690, 733, 1240)), 2.6), 2, .4); A['screech2'] = lambda: hall(drive(sum(voice(.9, [(0, f), (.3, f * 1.5), (1, f * .6)], [(1500, 2100, .3, 1), (3500, 3900, .2, 1)], rough=.7, sub=.5, breath=1.1, wob=.07) for f in (820, 890, 1410)), 2.6), 2, .4)
def swell(): t = T_(3.2); return sum(np.sin(2 * np.pi * f * t * (1 + .002 * i) + R.random() * 6) for i, f in enumerate((69, 73, 103, 110, 146, 155, 233))) * curve(((0, 0), (.75, 1), (.8, .3), (1, 0)), len(t)) + 1.5 * lp(R.normal(0, 1, len(t)), 900) * curve(((0, 0), (.77, 1), (.79, .1), (1, 0)), len(t))
A['swell'] = swell
if __name__ == '__main__':
    for n, f in A.items():
        if len(sys.argv) > 2 and not n.startswith(tuple(sys.argv[2].split(','))): continue
        save(n, f(), br='96k' if n[0] == 'm' or n.startswith('st') else '64k')
    print(len(A), 'sounds')
