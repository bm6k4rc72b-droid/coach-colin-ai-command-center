# Records every fixed line in lines.json with Kokoro (hexgrad/Kokoro-82M, Apache-2.0): python voices.py kokoro.onnx voices.bin outdir part parts
import json, sys, os, subprocess, zlib, numpy as np
from kokoro_onnx import Kokoro
import onnxruntime as ort
m, v, out, a, n = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); D = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../lines.json')); os.makedirs(out, exist_ok=True)
so = ort.SessionOptions(); so.intra_op_num_threads = 1; K = Kokoro.from_session(ort.InferenceSession(m, so, providers=['CPUExecutionProvider']), v)
J = [(who, p['v'], p['sp'], t) for who, p in D.items() for L in p['L'].values() for t in L.split('|')]
for i, (who, vo, sp, t) in enumerate(J):
    if i % n != a: continue
    f = f"{out}/{who}-{zlib.crc32(t.encode()):08x}.mp3"
    if os.path.exists(f): continue
    x, sr = K.create(t, voice=vo, speed=sp, lang='en-gb' if vo[0] == 'b' else 'en-us'); k = np.nonzero(np.abs(x) > .01)[0]; x = x[max(0, k[0] - 500):k[-1] + 2400] if len(k) else x; x = np.tanh(x / np.abs(x).max() * 1.5) * .9
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-ar', '24000', f], input=x.astype('<f4').tobytes(), check=True)
