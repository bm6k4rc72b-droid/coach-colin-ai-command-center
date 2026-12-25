# Records src/lines.json with Kokoro (hexgrad/Kokoro-82M, Apache-2.0): python voices.py kokoro.onnx voices.bin outdir part parts
import json, sys, os, subprocess, numpy as np
from kokoro_onnx import Kokoro
import onnxruntime as ort
m, v, out, a, n = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); D = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../src/lines.json')); so = ort.SessionOptions(); so.intra_op_num_threads = 1; K = Kokoro.from_session(ort.InferenceSession(m, so, providers=['CPUExecutionProvider']), v)
WHO = {'lamp': ('am_onyx', .88, -1.5), 'wick': ('bf_emma', 1.0, 0), 'prov': ('bm_george', .84, -3), 'horn': ('bm_george', .92, 0), 'thorvald': ('bm_lewis', .86, -2), 'sigrid': ('bf_lily', .96, 0), 'grani': ('am_puck', 1.04, -1.5), 'hild': ('bf_isabella', 1.02, -1), 'eirik': ('bm_fable', .92, -3), 'ulfhild': ('bf_alice', .82, -2),
       'bers': ('am_fenrir', 1.0, -4), 'wraith': ('am_echo', .8, -4), 'shog': ('bm_daniel', .84, -3), 'skadi': ('af_nicole', .86, -1), 'elder': ('bm_lewis', .78, -4), 'surtr': ('am_fenrir', .74, -7)}   # voice, pace, semitones
for i, (id, (who, t)) in enumerate(D.items()):
    if i % n != a or os.path.exists(f'{out}/{id}.mp3'): continue   # delete a file to record it again
    vo, sp, st = WHO[who]; x, sr = K.create(t, voice=vo, speed=sp / 2 ** (st / 12), lang='en-gb' if vo[0] == 'b' else 'en-us'); k = np.nonzero(np.abs(x) > .01)[0]; x = x[max(0, k[0] - 400):k[-1] + 2400]; x = np.tanh(x / np.abs(x).max() * 1.5) * .9
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(int(sr * 2 ** (st / 12))), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-17:TP=-1.5', '-c:a', 'libmp3lame', '-b:a', '56k', '-ar', '24000', f'{out}/{id}.mp3'], input=x.astype('<f4').tobytes(), check=True)
