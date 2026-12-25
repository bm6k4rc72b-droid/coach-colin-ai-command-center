# Records every fixed line in lines.json with Kokoro (hexgrad/Kokoro-82M, Apache-2.0): python voices.py kokoro.onnx voices.bin outdir part parts
import json, sys, os, subprocess, zlib, numpy as np
from kokoro_onnx import Kokoro
import onnxruntime as ort
m, v, out, a, n = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); D = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../lines.json')); os.makedirs(out, exist_ok=True)
so = ort.SessionOptions(); so.intra_op_num_threads = 1; K = Kokoro.from_session(ort.InferenceSession(m, so, providers=['CPUExecutionProvider']), v)
def kana(t):   # Japanese text to the sounds Kokoro was trained on, by way of Open JTalk
    import pyopenjtalk
    M = {'u': 'ɯ', 'U': 'ɯ', 'I': 'i', 'r': 'ɾ', 'y': 'j', 'N': 'ɴ', 'cl': 'ʔ', 'f': 'ɸ', 'ts': 'ʦ', 'j': 'ʥ', 'ch': 'ʨ', 'sh': 'ɕ', 'g': 'ɡ', 'gy': 'ɡʲ', 'ky': 'kʲ', 'hy': 'ç', 'ny': 'ɲ', 'my': 'mʲ', 'ry': 'ɾʲ', 'by': 'bʲ', 'py': 'pʲ', 'z': 'ʣ', 'pau': ' '}
    o = []
    for part in __import__('re').findall('[^、。!?]+[、。!?]?', t):
        e = part[-1] if part[-1] in '、。!?' else ''; pr = None
        for q in pyopenjtalk.g2p(part.rstrip('、。!?')).split():
            v = M.get(q, q); o.append('ː' if pr in ('a', 'i', 'ɯ', 'e', 'o') and v == pr else v); pr = v if v != 'ː' else pr
        o.append({'、': ', ', '。': '. '}.get(e, e + ' '))
    return ''.join(o).strip()
J = [(who, p['v'], p['sp'], t, j) for who, p in D.items() for k, L in p['L'].items() for t, j in zip(L.split('|'), p['J'][k].split('|') if 'J' in p else [None] * 99)]   # a speaker with 'J' says the Japanese and is captioned in English
for i, (who, vo, sp, t, j) in enumerate(J):
    if i % n != a: continue
    f = f"{out}/{who}-{zlib.crc32(t.encode()):08x}.mp3"
    if os.path.exists(f): continue
    if j:
        x, sr = K.create(kana(j), voice=vo, speed=sp, is_phonemes=True)
    else: x, sr = K.create(t, voice=vo, speed=sp, lang='en-gb' if vo[0] == 'b' else 'en-us')
    k = np.nonzero(np.abs(x) > .01)[0]; x = x[max(0, k[0] - 500):k[-1] + 2400] if len(k) else x; x = np.tanh(x / np.abs(x).max() * 1.5) * .9
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-ar', '24000', f], input=x.astype('<f4').tobytes(), check=True)
