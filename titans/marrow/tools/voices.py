# The Tannoy and the Warden, recorded with Kokoro-82M (Apache-2.0, its own stock voices): python3 voices.py kokoro.onnx voices.bin ../lines.json outdir
import json, sys, os, subprocess, numpy as np
from kokoro_onnx import Kokoro
m, v, j, out = sys.argv[1:5]; os.makedirs(out, exist_ok=True); K = Kokoro(m, v); W = {'pa': ('bf_emma', .88), 'w': ('bm_george', .92)}
for k, (who, t) in json.load(open(j)).items():
    f = f'{out}/{k}.mp3'
    if os.path.exists(f): continue
    x, sr = K.create(t, voice=W[who][0], speed=W[who][1], lang='en-gb')
    if who == 'pa' and k not in ('pa1',): n = len(x); d = 1 - .10 * np.clip((np.arange(n) / n - .55) / .45, 0, 1) ** 2 + .004 * np.sin(np.arange(n) / sr * 2 * np.pi * 1.7); i = np.cumsum(d); x = np.interp(i[i < n - 1], np.arange(n), x)   # the tape is tired
    if who == 'w': g = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / sr); x = np.fft.irfft(g / np.sqrt(1 + (q / 3400) ** 6), len(x))   # through a mask
    x = np.tanh(x / np.abs(x).max() * 1.4) * .9; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-ar', '24000', f], input=x.astype('<f4').tobytes(), check=True); print(k)
