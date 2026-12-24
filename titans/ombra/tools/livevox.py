# The live voices: what each character sounds like, boiled down to a few hundred numbers a frame, and the word list the speech model reads with.
# usage: livevox.py <pocket-tts english folder> <reference wav folder> <out folder>
import sys, json, glob, os, struct, numpy as np, onnxruntime as ort, soundfile as sf, soxr, sentencepiece as sp
M, REF, OUT = sys.argv[1:4]; HERE = os.path.dirname(os.path.abspath(__file__)); cast = json.load(open(HERE + '/cast.json')); enc = ort.InferenceSession(M + '/mimi_encoder_int8.onnx', providers=['CPUExecutionProvider'])
bos = np.load(M + '/bos_before_voice.npy').reshape(1, -1, 1024).astype(np.float32); V, blob = {}, b''
for name, v in cast.items():
    f = [q for q in glob.glob(REF + '/*.wav') if ('__' + v + '_') in os.path.basename(q) or v + '.' in os.path.basename(q) or v + '_' in os.path.basename(q)]; assert f, v
    x, sr = sf.read(f[0], dtype='float32', always_2d=True); x = soxr.resample(x.mean(1), sr, 24000); on = np.where(np.abs(x) > .02 * np.abs(x).max())[0]; x = x[max(0, on[0] - 1200):on[-1] + 2400][:24000 * 6]; x = x / np.abs(x).max() * .7; x = np.pad(x, (0, -len(x) % 1920))
    e = enc.run(None, {'audio': x[None, None]})[0].reshape(1, -1, 1024); e = np.concatenate([bos, e], 1)[0]; V[name] = [len(blob), e.shape[0]]; blob += e.astype('<f2').tobytes()
p = sp.SentencePieceProcessor(model_file=M + '/tokenizer.model'); b = json.load(open(M + '/bundle.json'))
man = lambda m: [{k: q[k] for k in ('dtype', 'fill', 'input_name', 'output_name', 'shape')} for q in m]
json.dump({'voices': V, 'pieces': [[p.id_to_piece(i), round(p.get_score(i), 4)] for i in range(p.get_piece_size())], 'unk': p.unk_id(), 'flow': man(b['flow_lm_state_manifest']), 'mimi': man(b['mimi_state_manifest']), **{k: b.get(k) for k in ('sample_rate', 'latent_dim', 'conditioning_dim', 'pad_with_spaces_for_short_inputs', 'remove_semicolons', 'model_recommended_frames_after_eos', 'insert_bos_before_voice', 'max_token_per_chunk')}}, open(OUT + '/talk.json', 'w'), ensure_ascii=False, separators=(',', ':'))
open(OUT + '/talk.bin', 'wb').write(blob); print(len(V), 'voices', len(blob), 'bytes'); print(json.dumps([[t, p.encode(t)] for t in ('Hello there, boss.', "        Moving up!", "I don't carry one. Echo does, and she's 200 metres north!")]))
