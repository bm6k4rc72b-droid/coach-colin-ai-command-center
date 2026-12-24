# Records every line in lines.json in a voice cloned from ten seconds of a real person, with Chatterbox Turbo (Resemble AI, MIT) run through ONNX.
#   python clone.py <model folder> <folder of reference recordings> <outdir> <part> <parts> [who ...]
# The people in cast.json gave their voices for this: p### are speakers of the VCTK corpus (University of Edinburgh, CC BY 4.0), names are volunteers
# of the Unmute Voice Donation Project (Kyutai, CC0). Each take is written down again by Whisper; a take that says the wrong words is done again.
import json, sys, os, re, subprocess, zlib, difflib, numpy as np, onnxruntime as ort, soundfile as sf, soxr
from tokenizers import Tokenizer
M, REF, OUT, A, N = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); WHO = sys.argv[6:]; HERE = os.path.dirname(os.path.abspath(__file__)); D = json.load(open(HERE + '/../lines.json')); CAST = json.load(open(HERE + '/cast.json')); os.makedirs(OUT, exist_ok=True)
o = ort.SessionOptions(); o.intra_op_num_threads = 1; o.inter_op_num_threads = 1; o.log_severity_level = 3; S = lambda n: ort.InferenceSession(f'{M}/onnx/{n}.onnx', o, providers=['CPUExecutionProvider'])
enc, emb, lm, dec, tok = S('speech_encoder_q4'), S('embed_tokens_fp16'), S('language_model_q4'), S('conditional_decoder_fp16'), Tokenizer.from_file(M + '/tokenizer.json'); KV = [i for i in lm.get_inputs() if 'past_key' in i.name]; FT = np.float16 if '16' in next(i.type for i in lm.get_inputs() if i.name == 'inputs_embeds') else np.float32; V = {}
from faster_whisper import WhisperModel
asr = WhisperModel('base.en', device='cpu', compute_type='int8', cpu_threads=1)
def voice(w):
    if w not in V:
        f = f"{REF}/vctk__{w}_023_enhanced.wav" if w[0] == 'p' and w[1:].isdigit() else f"{REF}/voice-donations__{w}_enhanced.wav"; x, sr = sf.read(f, dtype='float32', always_2d=True); x = soxr.resample(x.mean(1), sr, 24000); k = np.nonzero(np.abs(x) > .02 * np.abs(x).max())[0]; x = x[k[0]:k[-1] + 2400][:240000]; V[w] = enc.run(None, {'audio_values': (x / np.abs(x).max() * .8)[None].astype(np.float32)})
    return V[w]
def say(text, w, seed, temp=.8, top=.95, rep=1.2):
    r = np.random.default_rng(seed); cond, pt, se, sf_ = voice(w); e = emb.run(None, {'input_ids': np.array([tok.encode(text).ids], np.int64)})[0]; e = np.concatenate((cond.astype(e.dtype), e), 1); n = e.shape[1]; P = {i.name: np.zeros([1, 16, 0, 64], np.float16 if '16' in i.type else np.float32) for i in KV}; att = np.ones((1, n), np.int64); pos = np.arange(n, dtype=np.int64)[None]; gen = [6561]
    for i in range(int(len(text) * 2.6 + 60)):
        lo, *pr = lm.run(None, dict(inputs_embeds=e.astype(FT), attention_mask=att, position_ids=pos, **P)); l = lo[0, -1].astype(np.float64); u = np.array(sorted(set(gen))); l[u] = np.where(l[u] < 0, l[u] * rep, l[u] / rep)
        if i < 8: l[6562] = -1e9
        l /= temp; q = np.exp(l - l.max()); q /= q.sum(); k = np.argsort(-q)[:1000]; k = k[:np.searchsorted(np.cumsum(q[k]), top) + 1]; t = int(r.choice(k, p=q[k] / q[k].sum())); gen.append(t)
        if t == 6562: break
        e = emb.run(None, {'input_ids': np.array([[t]], np.int64)})[0]; att = np.ones((1, att.shape[1] + 1), np.int64); pos = pos[:, -1:] + 1; P = {i.name: v for i, v in zip(KV, pr)}
    t = [g for g in gen[1:] if g < 6561]; return dec.run(None, dict(speech_tokens=np.concatenate([pt, np.array([t], np.int64), np.full((1, 3), 4299, np.int64)], 1), speaker_embeddings=se, speaker_features=sf_))[0].squeeze().astype(np.float32), gen[-1] == 6562
norm = lambda s: re.sub(r"[^a-z0-9 ]", '', s.lower().replace('-', ' ')).split()
def heard(x): s, _ = asr.transcribe(soxr.resample(x, 24000, 16000), language='en', beam_size=1, condition_on_previous_text=False); return ' '.join(q.text.strip() for q in s)
def finish(x):   # cut the silence, even out the loud and the quiet like a voice compressor, then level it
    k = np.nonzero(np.abs(x) > .012 * np.abs(x).max())[0]; x = x[max(0, k[0] - 400):k[-1] + 2600]; h = 480; e = np.sqrt(np.convolve(x ** 2, np.ones(h) / h, 'same') + 1e-7); g = (e / e.max()) ** -.28; x = x * np.minimum(g, 2.6); x = np.tanh(x / np.abs(x).max() * 1.5) * .9; x[-600:] *= np.linspace(1, 0, 600); return x
if __name__ == '__main__':
    J = [(who, t) for who, p in D.items() if not WHO or who in WHO for L in p['L'].values() for t in L.split('|')]
    for i, (who, t) in enumerate(J):
        if i % N != A: continue
        c = zlib.crc32(t.encode()); f = f"{OUT}/{who}-{c:08x}.mp3"
        if os.path.exists(f): continue
        best = None
        for s in range(4):
            x, ok = say(t, CAST[who], c + s * 7919, .8 if s < 2 else .65); d = len(x) / 24000; h = heard(x); a, b = norm(t), norm(h); q = difflib.SequenceMatcher(None, ' '.join(a), ' '.join(b)).ratio() - (0 if ok else .3) - (.25 if d > .9 + len(t) * .11 else 0)
            if best is None or q > best[0]: best = (q, x, h)
            if q > .9: break
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-ar', '24000', f + '.tmp.mp3'], input=finish(best[1]).astype('<f4').tobytes(), check=True); os.replace(f + '.tmp.mp3', f)
        print(f'{best[0]:.2f}\t{s + 1}\t{who}\t{t}\t{best[2]}', flush=True)
