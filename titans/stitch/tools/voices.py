# Wren, the Tailor King and Colin's few words: Kokoro-82M (Apache-2.0), stock voices, run on ONNX Runtime. python3 voices.py kokoro.onnx voices.bin ../lines.json outdir
import json, sys, os, subprocess, numpy as np
from kokoro_onnx import Kokoro
m, v, j, out = sys.argv[1:5]; os.makedirs(out, exist_ok=True); K = Kokoro(m, v); W = {'wren': ('af_kore', 1.04, 'en-us'), 'king': ('bm_lewis', .84, 'en-gb'), 'colin': ('am_onyx', .94, 'en-us')}
for k, (who, t) in json.load(open(j)).items():
    f = f'{out}/{k}.mp3'
    if os.path.exists(f): continue
    x, sr = K.create(t, voice=W[who][0], speed=W[who][1], lang=W[who][2]); q = np.fft.rfftfreq(len(x), 1 / sr)
    if who == 'wren': x = np.fft.irfft(np.fft.rfft(x) * (1 - 1 / np.sqrt(1 + (q / 260) ** 6)) / np.sqrt(1 + (q / 5200) ** 8), len(x))   # over the radio
    if who == 'king': lo = np.interp(np.arange(0, len(x), .5), np.arange(len(x)), np.pad(x, 1)[:len(x)])[:len(x)]; d = np.zeros(len(x) + 9000); d[:len(x)] += x; d[:len(x)] += .22 * lo; d[3100:3100 + len(x)] += .28 * x; d[7300:7300 + len(x)] += .16 * x; x = d
    x = np.tanh(x / np.abs(x).max() * 1.5) * .92; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '56k', '-ar', '24000', f], input=x.astype('<f4').tobytes(), check=True); print(k, round(len(x) / sr, 1), flush=True)
