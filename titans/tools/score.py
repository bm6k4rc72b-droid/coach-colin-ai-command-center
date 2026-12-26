# Faultborn's score. Each situation in the game has a written description here; MusicGen (stereo, small) plays it on an ordinary processor, about three minutes a piece.
#   pip install torch transformers scipy numpy ; needs ffmpeg
#   python3 tools/score.py <folder with facebook/musicgen-stereo-small from huggingface.co> fault/assets/mus [names]
# The program is MIT; the model's weights are CC-BY-NC 4.0, so the pieces are for a game nobody sells.
import sys, os, subprocess, tempfile
SECONDS, TAIL = 26, ', instrumental, wide stereo, cinematic game score, high quality, steady tempo'
PIECES = dict(
    title=('slow epic dark fantasy theme, lone nordic lyre over deep analog synth drones, distant horn, granular shimmer, 70 bpm, solemn', 11),
    forge=('mystical workshop music, rhythmic anvil hits in tempo, warm analog arpeggio, low throat drone, hand drum, 92 bpm, focused and hopeful', 12),
    land=('windswept nordic ambient, bowed lyre melody, soft modular synth pulses, frame drum far away, icy pads, 76 bpm, lonely and beautiful', 13),
    fight=('driving fantasy cyberpunk combat, taiko and log drums, distorted reese bass, bowed string ostinato, glitch percussion, 128 bpm, fierce', 14),
    brink=('relentless hybrid orchestral drum and bass, war drums, screaming synth lead, brass stabs, choir hits, 172 bpm, heroic fury', 15),
    boss=('colossal boss battle, pounding toms, low brass clusters, male choir shouts, industrial synth bass, 140 bpm, terrifying and grand', 16),
    patch=('dreamlike seaside city at dusk, glassy electric piano, music box, soft choir pad, gentle downtempo beat with vinyl warmth, 84 bpm, wistful wonder', 17),
    choir=('underwater cathedral, huge pipe organ chords through reverb, wordless choir, sub bass pulses, water drops, 60 bpm, sacred and eerie', 18),
    clock=('clockwork music, ticking mechanical percussion, plucked harpsichord arpeggio, pizzicato strings, warm synth bass, 120 bpm, curious and tense', 19),
    kiln=('volcanic industrial ritual, metal percussion, growling bass synth, low chant, furnace roars in rhythm, 100 bpm, hot and heavy', 20),
    hoard=('vast golden underground hall, deep low brass melody, slow hammer percussion, humming bass choir, shimmering coins texture, 88 bpm, majestic and greedy', 21),
    raid=('dark castle siege, marching war drums, staccato cellos, arpeggiated synth bass, ominous bells, 112 bpm, determined', 22),
    lab=('quantum laboratory, precise minimal electronic pulses, evolving sine tones, glass harmonica, polyrhythm, deep sub, 110 bpm, cerebral and uneasy', 23),
    sea=('pirate sea battle with cyber edge, fast fiddle and accordion jig over breakbeat drums, distorted bass, low horns, 136 bpm, reckless', 24),
    race=('high speed futuristic race, techno kick, roaring saw bass, tribal percussion, rising synth sirens, 150 bpm, exhilarating, relentless constant drive, full drums and bass from start to end', 126),
    ride=('runaway mine cart ride, galloping percussion, frantic strings, brass swells, metallic clatter in rhythm, 160 bpm, thrilling and playful', 26))
if __name__ == '__main__':
    import numpy as np, torch, scipy.io.wavfile as W; from transformers import AutoProcessor, MusicgenForConditionalGeneration
    src, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]; pr = AutoProcessor.from_pretrained(src); m = MusicgenForConditionalGeneration.from_pretrained(src, torch_dtype=torch.float32, attn_implementation='eager').eval(); os.makedirs(out, exist_ok=True)
    for k, (txt, seed) in PIECES.items():
        to = f'{out}/{k}.mp3'
        if only and k not in only or not only and os.path.exists(to): continue
        torch.manual_seed(seed)
        with torch.no_grad(): a = m.generate(**pr(text=[txt + TAIL], padding=True, return_tensors='pt'), do_sample=True, guidance_scale=3.5, max_new_tokens=SECONDS * 50 + 4)[0].numpy()
        with tempfile.NamedTemporaryFile(suffix='.wav') as f: W.write(f.name, 32000, (np.clip(a.T, -1, 1) * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-af', 'highpass=f=28,loudnorm=I=-15:TP=-1.5:LRA=9,aresample=32000', '-c:a', 'libmp3lame', '-b:a', '96k', to], check=True)
        print(k, flush=True)
