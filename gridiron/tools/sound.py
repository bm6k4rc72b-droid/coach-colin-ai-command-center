# Commentary by Kokoro (hexgrad/Kokoro-82M, Apache-2.0; nobody real is imitated) and a stadium built from hundreds of layered voices, claps and stamping feet, worked out here.
#   python tools/sound.py kokoro.onnx voices.bin assets/snd voices|crowd
import sys, os, re, json, subprocess, numpy as np
from scipy.signal import lfilter, butter, sosfilt, resample_poly, fftconvolve
K, V, O, W = sys.argv[1:5]; H = os.path.dirname(os.path.abspath(__file__)); SR = 24000; R = np.random.default_rng(1990); os.makedirs(O, exist_ok=True)
def save(n, x, br='56k', lufs=-16, ch=1): x = np.asarray(x, np.float32); x = x / (np.abs(x).max() + 1e-9) * .95; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-af', f'loudnorm=I={lufs}:TP=-1.5', '-c:a', 'libmp3lame', '-b:a', br, '-ar', '24000', f'{O}/{n}.mp3'], input=x.tobytes(), check=True)
def tts():
    from kokoro_onnx import Kokoro; import onnxruntime as ort; so = ort.SessionOptions(); so.intra_op_num_threads = 3; return Kokoro.from_session(ort.InferenceSession(K, so, providers=['CPUExecutionProvider']), V)
def trim(x): k = np.nonzero(np.abs(x) > .012)[0]; return x[max(0, k[0] - 200):k[-1] + 700]
def bp(x, a, b, n=2): return sosfilt(butter(n, [a, b], 'band', fs=SR, output='sos'), x)
if W == 'voices':
    k = tts(); L = json.load(open(H + '/lines.json')); names = sorted({m.group(1) for m in re.finditer(r'^\d+,[^ ,]+ ([^,]+),', open(H + '/../src/teams.js').read(), re.M)}); say = {'Rathman': 'Rathmun', 'McIntyre': 'Mack in tire', 'Sapolu': 'Sah po loo', 'Romanowski': 'Romanowsky', 'Mecklenburg': 'Meckelnberg', 'Kragen': 'Kraygen', 'Lang': 'Lang'}
    for g, vo, sp, st in (('p', 'am_michael', 1.14, .6), ('c', 'am_onyx', 1.10, .5), ('q', 'am_fenrir', 1.12, 1.5)):
        for i, t in L[g].items():
            if os.path.exists(f'{O}/{i}.mp3'): continue
            x, _ = k.create(t, voice=vo, speed=sp / 2 ** (st / 12), lang='en-us'); x = np.tanh(trim(x) / np.abs(x).max() * (2.6 if g == 'q' else 1.9)); x = np.interp(np.arange(0, len(x), 2 ** (st / 12)), np.arange(len(x)), x); x = bp(x, 130, 6800, 1); save(i, x, '48k', -15)
    for n in names:
        f = 'n_' + re.sub('[^a-z]', '', n.lower())
        if os.path.exists(f'{O}/{f}.mp3'): continue
        x, _ = k.create(say.get(n, n) + '!', voice='am_michael', speed=1.1, lang='en-us'); x = np.tanh(trim(x) / np.abs(x).max() * 1.9); x = np.interp(np.arange(0, len(x), 2 ** (.6 / 12)), np.arange(len(x)), x); save(f, bp(x, 130, 6800, 1), '48k', -15)
else:
    k = tts(); n = SR * 12; bab = ['come on now', "let's go", 'did you see that', 'where is the hot dog guy', 'watch the tight end', 'I told you they would run it', 'sit down in front', 'what a day for football', 'get in there', 'oh he had it', 'move the chains', 'here we go here we go']; vs = ['am_adam', 'am_echo', 'am_liam', 'af_bella', 'af_sarah', 'am_puck', 'af_nicole', 'bm_lewis']; T = [k.create(b, voice=vs[i % 8], speed=1.0, lang='en-us')[0] for i, b in enumerate(bab)]; yell = [k.create(t, voice=v, speed=.9, lang='en-us')[0] for t, v in (('Yeah!', 'am_adam'), ('Woo!', 'am_puck'), ('Yes!', 'af_bella'), ('Go!', 'am_liam'), ('Yeah!', 'af_sarah'), ('Woo!', 'af_nova'))]; dee = [k.create(t, voice=v, speed=.8, lang='en-us')[0] for t, v in (('Dee! Fence!', 'am_adam'), ('Dee! Fence!', 'am_echo'), ('Dee! Fence!', 'af_bella'), ('Dee! Fence!', 'am_fenrir'))]
    rs = lambda x, r: np.interp(np.arange(0, len(x), r), np.arange(len(x)), x); room = np.zeros((SR * 2, 2)); t = np.arange(SR * 2) / SR
    for c in (0, 1): room[:, c] = R.standard_normal(SR * 2) * np.exp(-t * 3.2); room[0, c] = 60
    def wet(x):
        y = np.stack([fftconvolve(x[:, c], room[:, c])[:len(x) + SR * 2] for c in (0, 1)], 1); tail = y[len(x):]; y[:len(tail)] += tail; return y[:len(x)]   # folds the tail round so it loops
    def scatter(L, m, n, gain=lambda u: 1, lo=.8, hi=1.25):
        o = np.zeros((n, 2))
        for _ in range(m): x = rs(L[R.integers(len(L))], R.uniform(lo, hi)); s = R.integers(n); g = R.uniform(.15, 1) ** 2 * gain(s / n); p = R.uniform(); i = (s + np.arange(len(x))) % n; np.add.at(o[:, 0], i, x * g * (1 - p)); np.add.at(o[:, 1], i, x * g * p)
        return o
    def aah(f0, F, dur, vib=5): # one throat: a buzzing source through three resonances
        m = int(dur * SR); tt = np.arange(m) / SR; f = f0 * (1 + .02 * np.sin(2 * np.pi * R.uniform(4, 6.5) * tt + R.uniform(0, 6)) + .03 * np.cumsum(R.standard_normal(m)) / np.sqrt(m) ) ; ph = np.cumsum(f) / SR; src = (ph % 1) * 2 - 1 + R.standard_normal(m) * .35; o = np.zeros(m)
        for fr, bw, a in F: r = np.exp(-np.pi * bw / SR); o += a * lfilter([1 - r], [1, -2 * r * np.cos(2 * np.pi * fr * R.uniform(.92, 1.08) / SR), r * r], src)
        return o * np.minimum(1, tt / .08) * np.minimum(1, (dur - tt) / (dur * .4))
    AH = [(760, 90, 1), (1250, 110, .6), (2700, 160, .3)]; OH = [(480, 70, 1), (880, 90, .6), (2500, 160, .18)]; ahs = [aah(R.uniform(130, 420), AH, R.uniform(1.2, 3.2)) for _ in range(70)]; ohs = [aah(R.uniform(110, 330), OH, R.uniform(.9, 1.6)) for _ in range(60)]; nz = lambda n, a, b: np.stack([bp(R.standard_normal(n + 4000), a, b)[4000:] for _ in (0, 1)], 1); norm = lambda x: x / x.std()
    claps = [bp(R.standard_normal(1500) * np.exp(-np.arange(1500) / R.uniform(60, 160)), R.uniform(700, 1100), R.uniform(2200, 4000)) * 6 for _ in range(24)]
    mur = norm(wet(scatter(T, 700, n))) + .45 * norm(nz(n, 200, 1400)) + .25 * norm(scatter(claps, 260, n)); save('x_murmur', mur.reshape(-1), '80k', -20, 2)
    roar = norm(wet(scatter(ahs, 1500, n))) * 1.0 + .75 * norm(wet(scatter(yell, 1100, n))) + .85 * norm(nz(n, 350, 3200)) + .3 * norm(scatter(claps, 6000, n)); save('x_roar', roar.reshape(-1), '96k', -15, 2)
    m = SR * 4; env = lambda n, a, d: np.minimum(1, np.arange(n) / (a * SR))[:, None] * np.exp(-np.maximum(0, np.arange(n) / SR - a) * d)[:, None]
    ooh = norm(wet(scatter(ohs, 1300, m))) + .35 * norm(nz(m, 250, 1200)); save('x_ooh', (ooh * env(m, .16, 1.5)).reshape(-1), '80k', -15, 2); ch = norm(wet(scatter(ahs, 900, m))) + norm(wet(scatter(yell, 900, m))) + .8 * norm(nz(m, 400, 3400)); save('x_burst', (ch * env(m, .22, .75)).reshape(-1), '96k', -14, 2)
    m = int(SR * 4.8); d = np.zeros((m, 2))
    for beat in (0, 1):
        for _ in range(420): x = rs(dee[R.integers(4)], R.uniform(.84, 1.2)); s = int((beat * 2.4 + R.normal(.05, .035)) * SR) % m; i = (s + np.arange(len(x))) % m; p = R.uniform(); g = R.uniform(.2, 1); np.add.at(d[:, 0], i, x * g * (1 - p)); np.add.at(d[:, 1], i, x * g * p)
        for q in (1.45, 1.75, 2.05):
            for _ in range(160): s = int((beat * 2.4 + q + R.normal(0, .018)) * SR) % m; th = np.exp(-np.arange(3600) / 700) * np.sin(2 * np.pi * R.uniform(52, 80) * np.arange(3600) / SR) * R.uniform(.2, 1) * .5; i = (s + np.arange(3600)) % m; np.add.at(d, (i, R.integers(2)), th); c = claps[R.integers(24)]; i = (s + np.arange(1500)) % m; np.add.at(d, (i, R.integers(2)), c * .25)
    save('x_defense', (norm(wet(d)) + .25 * norm(nz(m, 250, 1400))).reshape(-1), '80k', -16, 2)
    # the hits: a low body thump, a crack of plastic on plastic, air leaving a man
    def hit(v): m = int(SR * .9); tt = np.arange(m) / SR; low = np.sin(2 * np.pi * (58 * tt + 26 * (1 - np.exp(-tt * 26)) / 6)) * np.exp(-tt * 9); cr = sum(bp(R.standard_normal(m) * np.exp(-tt * R.uniform(60, 130)), f, f * 1.7) * a for f, a in ((900, 1.4), (1900, 1.6), (3400, 1.0))); cr2 = np.roll(cr, int(SR * R.uniform(.018, .05))) * .6; pad = bp(R.standard_normal(m) * np.exp(-tt * 22), 160, 700) * 1.6; g = aah(R.uniform(105, 150), OH, .34); x = low * 1.5 * v + (cr + cr2) * (.55 + .6 * v) + pad; x[int(.06 * SR):int(.06 * SR) + len(g)] += g / np.abs(g).max() * .35; return np.tanh(x * 1.3)
    for i in range(5): save(f'x_hit{i}', hit(1 if i > 1 else .55), '80k', -13)
    m = int(SR * .35); tt = np.arange(m) / SR; save('x_pad', bp(R.standard_normal(m) * np.exp(-tt * 34), 180, 2400) + .5 * np.sin(2 * np.pi * 90 * tt) * np.exp(-tt * 22), '48k', -16); m = int(SR * .8); tt = np.arange(m) / SR; f = 2350 + 130 * np.sign(np.sin(2 * np.pi * 34 * tt)); save('x_whistle', (np.sin(2 * np.pi * np.cumsum(f) / SR) + .3 * bp(R.standard_normal(m), 1900, 3200)) * np.minimum(1, tt / .02) * np.minimum(1, (.8 - tt) / .06), '48k', -16)
    m = int(SR * .4); tt = np.arange(m) / SR; save('x_kick', np.sin(2 * np.pi * (70 * tt + 10 * (1 - np.exp(-tt * 40)))) * np.exp(-tt * 16) + bp(R.standard_normal(m) * np.exp(-tt * 60), 300, 1800), '48k', -14); save('x_snap', bp(R.standard_normal(m) * np.exp(-tt * 70), 400, 2600), '48k', -20); save('x_throw', bp(R.standard_normal(m) * np.sin(np.pi * tt / .4) ** 2, 500, 1500), '48k', -24); save('x_catch', bp(R.standard_normal(m) * np.exp(-tt * 55), 500, 3000) + .7 * bp(np.roll(R.standard_normal(m) * np.exp(-tt * 45), 500), 200, 900), '48k', -15); m = SR * 2; tt = np.arange(m) / SR; save('x_doink', sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt * d) * a for f, d, a in ((196, 2.4, 1), (523, 3.5, .6), (1012, 5, .4), (1710, 8, .3))), '56k', -14); m = int(SR * .5); tt = np.arange(m) / SR; save('x_gun', np.tanh(R.standard_normal(m) * np.exp(-tt * 14) * 3), '48k', -14); save('x_cut', bp(R.standard_normal(SR // 4) * np.exp(-np.arange(SR // 4) / 1100), 250, 2200), '48k', -24); save('x_grunt', np.concatenate([aah(125, OH, .3), np.zeros(600)]), '48k', -18)
print('done', W)
