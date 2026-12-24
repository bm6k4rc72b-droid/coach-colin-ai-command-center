# The talking verse of the title song, in Spur's voice: talking country, original words, laid on the grid of the score.
#   python verse.py <model folder> <reference folder> <outdir>
import sys, os; ARG = sys.argv[1:4]; sys.argv = ['', *ARG, '0', '1']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clone import *
Q = 60 / 140; N = int(32 * 4 * Q * 24000)
V = [(0, "Well, they built 'em a rocket, where the river runs dry."), (16, "Put a fence round the desert, and a lock on the sky."), (32, "I got dust on my collar, and a debt in my name."), (48, "And four quiet friends, who all play the same game."),
     (64, "So saddle that thunder, let the long wire hum."), (80, "There's a light in the hangar, that don't come from the sun."), (96, "If the morning don't find us, tell my mama I tried."), (112, "I went lookin' for heaven, and it opened up wide.")]
out = np.zeros(N, np.float32)
for b, t in V:
    best = None
    for s in range(5):
        x, ok = say(t, CAST['spur'], 100 + s * 7919 + b, .75); x = finish(x); h = heard(x); q = difflib.SequenceMatcher(None, ' '.join(norm(t)), ' '.join(norm(h))).ratio() - (0 if ok else .3) - max(0, len(x) / 24000 - 6.4)
        if best is None or q > best[0]: best = (q, x, h)
        if q > .92: break
    x = best[1]; i = int((b + 2) * Q * 24000); n = min(len(x), N - i); out[i:i + n] += x[:n]; print(f'{best[0]:.2f} {len(x) / 24000:.1f}s {best[2]}', flush=True)
e = np.copy(out)
for k, g in ((.75, .16), (1.5, .07)): d = int(k * Q * 24000); e += np.roll(out, d) * g
y = soxr.resample(e, 24000, 44100); L = int(round(32 * 4 * Q * 44100)); y = np.resize(np.pad(y, (0, max(0, L - len(y)))), L); y = np.concatenate([y[-22050:], y, y[:44100]]); y = y / np.abs(y).max() * .8
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', ARG[2] + '/s_talk.mp3'], input=y.astype('<f4').tobytes(), check=True)
