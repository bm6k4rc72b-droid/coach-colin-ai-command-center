# Records src/lines.json with Kokoro (hexgrad/Kokoro-82M, Apache-2.0): python voices.py kokoro.onnx voices.bin outdir part parts. Nobody real is imitated.
import json, sys, os, subprocess, numpy as np
from kokoro_onnx import Kokoro
import onnxruntime as ort
m, v, out, a, n = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); D = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../src/lines.json')); so = ort.SessionOptions(); so.intra_op_num_threads = 1; K = Kokoro.from_session(ort.InferenceSession(m, so, providers=['CPUExecutionProvider']), v)
WHO = {'nell': ('af_kore', 1.02, -1), 'tino': ('am_puck', 1.12, .5), 'bea': ('af_nova', .90, -2.5), 'vale': ('bm_daniel', .90, -1), 'suit': ('am_liam', .98, -1), 'goon': ('am_fenrir', 1.08, -2.5), 'cop': ('am_eric', 1.08, -1), 'thief': ('am_adam', 1.2, 2), 'fare1': ('bm_fable', 1.0, 0), 'fare2': ('af_jessica', 1.06, 0), 'djtide': ('af_nicole', .92, -1), 'djblock': ('am_onyx', .96, -2), 'djgold': ('af_bella', 1.12, 1), 'djwire': ('am_echo', .86, -2)}   # voice, pace, semitones
for i, (id, (who, t)) in enumerate(D.items()):
    if i % n != a or os.path.exists(f'{out}/{id}.mp3'): continue   # delete a file to record it again
    vo, sp, st = WHO[who]; x, sr = K.create(t, voice=vo, speed=sp / 2 ** (st / 12), lang='en-gb' if vo[0] == 'b' else 'en-us'); k = np.nonzero(np.abs(x) > .01)[0]; x = x[max(0, k[0] - 400):k[-1] + 2400]; x = np.tanh(x / np.abs(x).max() * 1.5) * .9
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(int(sr * 2 ** (st / 12))), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-17:TP=-1.5', '-c:a', 'libmp3lame', '-b:a', '56k', '-ar', '24000', f'{out}/{id}.mp3'], input=x.astype('<f4').tobytes(), check=True)
