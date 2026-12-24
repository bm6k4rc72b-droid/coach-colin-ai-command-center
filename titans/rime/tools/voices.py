# Records rime/lines.json with Kokoro (hexgrad/Kokoro-82M, Apache-2.0): python voices.py kokoro.onnx voices.bin part parts
import json, sys, os, subprocess, numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
H = os.path.dirname(os.path.abspath(__file__)); m, v, a, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); D = json.load(open(H + '/../lines.json')); O = H + '/../assets/vox'; so = ort.SessionOptions(); so.intra_op_num_threads = 1; K = Kokoro.from_session(ort.InferenceSession(m, so, providers=['CPUExecutionProvider']), v)
for i, (k, (who, vo, sp, t)) in enumerate(D.items()):
    if i % n != a or os.path.exists(f'{O}/v-{k}x.mp3'): continue
    x, sr = K.create(t, voice=vo, speed=sp, lang='en-gb' if vo[0] == 'b' else 'en-us'); q = np.nonzero(np.abs(x) > .01)[0]; x = x[max(0, q[0] - 500):q[-1] + 2400]; x = np.tanh(x / np.abs(x).max() * 1.5) * .9
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-ar', '24000', f'{O}/v-{k}x.mp3'], input=x.astype('<f4').tobytes(), check=True)
