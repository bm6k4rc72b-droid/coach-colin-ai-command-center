# Stitchfall's own big sounds: recordings the other games already ship, layered with synthesis into new ones. python3 sounds.py titans_dir outdir
import sys, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; root, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); R = np.random.default_rng(41); C = {}
def L(n, sp=1, g='ombra'):   # a recording, played at another speed
    if n not in C:
        p = f'{root}/{g}/assets/sfx/{n}'; p = p + ('.mp3' if os.path.exists(p + '.mp3') else '.flac'); C[n] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4')
    x = C[n]; return np.interp(np.arange(0, len(x) - 1, sp), np.arange(len(x)), x)
def fl(x, lo=0, hi=0):
    if lo: x = sosfilt(butter(2, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(2, hi, 'low', fs=SR, output='sos'), x)
    return x
def cut(x, T, a=.002, r=.4): x = x[:int(T * SR)].copy(); n = len(x); k = max(1, int(a * SR)); x[:k] *= np.linspace(0, 1, k); q = int(n * r); x[n - q:] *= np.linspace(1, 0, q) ** 1.6; return x
def sub(f0, f1, T, d=4): t = np.arange(int(T * SR)) / SR; return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 14)) / SR) * np.exp(-t * d)
def swoosh(T, f0, f1, q=.5, pk=.35):   # air parting: noise through a moving band
    n = int(T * SR); H = 512; w = np.hanning(2 * H); X = np.pad(R.normal(0, 1, n), (H, 3 * H)); y = np.zeros(n + 4 * H); fr = np.fft.rfftfreq(2 * H, 1 / SR)
    for i in range(0, n, H): u = i / n; f = f0 * (f1 / f0) ** u; y[i:i + 2 * H] += np.fft.irfft(np.fft.rfft(X[i:i + 2 * H] * w) * np.exp(-(np.log((fr + 1) / f) / q) ** 2))
    u = np.arange(n) / n; return y[:n] * np.where(u < pk, (u / pk) ** 2, ((1 - u) / (1 - pk)) ** 1.8)
def ring(F, T, d): t = np.arange(int(T * SR)) / SR; return sum(np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t * d * (1 + i * .35)) / (1 + i * .5) for i, f in enumerate(F))
def add(*P):
    n = max(int(o * SR) + len(x) for o, k, x in P); y = np.zeros(n)
    for o, k, x in P: i = int(o * SR); y[i:i + len(x)] += k * x / (np.abs(x).max() + 1e-9)
    return y
def hall(x, T=1.2, k=.25): n = int(T * SR); t = np.arange(n) / SR; h = fl(R.normal(0, 1, n), 120, 4200) * np.exp(-t * 6.9 / T); h /= np.sqrt((h ** 2).sum()); w = fftconvolve(x, h); y = np.pad(x, (0, len(w) - len(x))); return y + k * w / (np.abs(w).max() + 1e-9) * np.abs(x).max()
def save(n, x, dr=1.6, br='96k'): x = fl(x, 26); x = np.tanh(x / np.abs(x).max() * dr) / np.tanh(dr) * .93; i = np.nonzero(np.abs(x) > .003)[0]; x = x[max(0, i[0] - 60):i[-1] + 800]; k = min(1500, len(x) // 4); x[-k:] *= np.linspace(1, 0, k); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{out}/{n}.mp3'], input=x.astype('<f4').tobytes(), check=True); print(n, round(len(x) / SR, 2))
B = (1870, 2790, 4130, 5610, 7350)
for i, s in enumerate((1, 1.12, .9)):   # blade through armour: whip, edge, ring, thump
    save(f'slice{i+1}', hall(add((0, .75, cut(fl(L(f'whip{i+1}', 1.25 * s), 500), .3)), (.02, .55, swoosh(.2, 2400 * s, 8800 * s, .35)), (.055, .95, cut(fl(L(f'steel{i % 2 + 1}', 1.2 * s), 900), .45)), (.055, .40, ring([f * s for f in B], .7, 9)), (.05, .8, sub(190, 58, .28, 14)), (.06, .5, cut(L(f'bodyf{i % 2 + 1}', 1.2), .25))), .8, .16))
    save(f'impact{i+1}', add((0, 1, sub(230 * s, 44, .5, 8)), (0, .9, cut(L(f'bodyf{i % 2 + 1}', .8 * s), .5)), (0, .75, cut(fl(L(f'crack{i % 2 + 1}', .9 * s), 300), .35)), (.004, .6, cut(L(f'metalL{i+1}', .8 * s), .5)), (0, .5, cut(fl(L(f'bang{i+1}', 1), 0, 2600), .4))), 2.2)
for i, s in enumerate((1, .84)):
    save(f'throw{i+1}', hall(add((0, .9, cut(L('sonic', 1.1 * s), 1.1)), (0, 1, sub(260, 40, .7, 6)), (.0, .8, cut(L(f'flyby{i+2}', 1.5 * s), 1.6, .02)), (.02, .6, swoosh(.9, 5200 * s, 500, .6, .08)), (0, .55, cut(L(f'whip{i+1}', .7), .5))), 1.4, .22), 2)
    save(f'crash{i+1}', hall(add((0, 1, cut(L(f'boom{i+1}', .85 * s), 2.4)), (0, .9, cut(L(f'collapse{(1, 3)[i]}', 1.15 * s), 3)), (.02, .7, cut(L(f'stoneL{i+1}', .8 * s), 1.6)), (0, .9, sub(150, 31, 1.4, 3)), (.09, .4, cut(L(f'glass{i+1}', .9), 1.2)), (.12, .45, cut(L(f'metalL{i+2}', .7), 1.4))), 1.9, .25), 2.2)
    save(f'dodge{i+1}', hall(add((0, .8, swoosh(.5, 700 * s, 6200 * s, .5, .45)), (.10, .9, cut(L('flyby1', 1.9 * s), .7, .03)), (.05, .8, sub(38, 95, .8, 3.5)), (.06, .22, ring((622 * s, 933 * s, 1244 * s), 1.1, 3.4))), 1.6, .4))
for i, s in enumerate((1, 1.13, .9)): save(f'bolt{i+1}', hall(add((0, .9, cut(fl(L('zap', 1.2 * s), 250), .35)), (0, .8, sub(900 * s, 90, .3, 11)), (0, .6, cut(L(f'bang{i+1}', 1.3 * s), .22)), (.01, .35, swoosh(.35, 6800 * s, 900, .4, .06))), .7, .14))
t = np.arange(int(1.8 * SR)) / SR; beam = np.tanh(3 * sum(np.sin(2 * np.pi * f * t + 2.2 * np.sin(2 * np.pi * 31 * t)) for f in (55, 82.6, 110.4, 165.5))) * np.exp(-t * 2.3)
save('cannon', hall(add((0, 1, sub(420, 33, 2, 2.4)), (0, .9, cut(L('blast1', .8), 2)), (0, .8, beam), (0, .75, cut(L('launch', 1.1), 2.2, .002, .7)), (.01, .6, cut(L('thun1', 1.2), 2.4)), (0, .5, cut(L('sonic', .8), 1.4))), 2.2, .28), 2.4, '112k')
n = int(2.75 * SR); u = np.arange(n) / n; rise = np.tanh(2.4 * sum(np.sin(2 * np.pi * np.cumsum(f * 2 ** (u * 1.6)) / SR + 1.4 * u * np.sin(2 * np.pi * np.cumsum(6 + 26 * u) / SR)) for f in (55, 55.6, 82.5, 110.8))) * (.12 + .88 * u ** 1.8)
save('power', hall(add((0, .85, rise), (0, .55, fl(R.normal(0, 1, n), 300, 7000) * u ** 3), (.62, .8, cut(L('thun1', 1), 1.7)), (1.1, .85, cut(L('thun2', .95), 1.6)), (0, .6, cut(L('rumble', 1), 2.7, .6, .1))), 1.5, .2), 2, '112k')
