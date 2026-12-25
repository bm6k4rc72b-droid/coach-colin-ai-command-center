"""Render a directed V21-style English narrator from a JSON cue sheet.

{"duration":4.5,"lines":[{"start":0.4,"end":4.1,
"spoken":"Ready? Meet Fen, your new teammate!",
"caption":"Ready? Meet Fenn, your new teammate!","pace":1.0,"level_db":0}]}

Times are seconds. Each end is a deadline. Leave gaps for song phrases.
The original takes are kept even if a line is too long. Revise that cue
and choose a fresh output directory. No words are cut to fit the window.
"""
import argparse
import json
import math
import os
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy import ndimage, signal


SR = 48000
METER = pyln.Meter(SR)


def number(value, name):
    if type(value) not in (int, float) or not math.isfinite(value):
        raise ValueError(f"Expected a finite number for {name}")
    return value


def read_cues(path):
    spec = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(spec, dict) or not isinstance(spec.get("lines"), list) or not spec["lines"]:
        raise ValueError("Provide duration in seconds and a nonempty lines array")
    frames = round(SR * number(spec.get("duration"), "duration"))
    previous = 0
    cues = []
    for i, item in enumerate(spec["lines"], 1):
        if not isinstance(item, dict):
            raise ValueError(f"Line {i}: expected an object")
        start = round(SR * number(item.get("start"), f"line {i} start"))
        end = round(SR * number(item.get("end"), f"line {i} end"))
        if not previous <= start < end <= frames:
            raise ValueError(f"Line {i}: use ordered, nonoverlapping slots within the film")
        spoken = item.get("spoken")
        caption = item.get("caption", spoken)
        if not all(isinstance(s, str) and s.strip() for s in (spoken, caption)):
            raise ValueError(f"Line {i}: expected nonempty spoken and caption text")
        pace = number(item.get("pace", 1.0), f"line {i} pace")
        level = number(item.get("level_db", 0), f"line {i} level_db")
        if pace <= 0:
            raise ValueError(f"Line {i}: pace must be positive")
        caption = "\n".join(line.strip() for line in caption.splitlines() if line.strip())
        cues.append((start, end, spoken.strip(), caption, pace, level))
        previous = end
    return frames, cues


def loudness(x):
    meter_input = x if len(x) >= 19200 else np.pad(x, (0, 19200 - len(x)))
    level = METER.integrated_loudness(meter_input)
    if not np.isfinite(level):
        raise ValueError("Silent or invalid take. Check the text and pronunciation.")
    return level


def amp(db):
    return 10 ** (db / 20)


def db(signal_level):
    return 20 * np.log10(np.maximum(signal_level, 1e-8))


def trim_take(samples, rate):
    x = signal.resample_poly(samples.astype("float64"), SR, rate)
    # V21's 10 ms detector with a little air around both ends of each take.
    block = 480
    blocks = np.pad(x, (0, -len(x) % block)).reshape(-1, block)
    rms = np.sqrt(np.mean(blocks ** 2, axis=1))
    hits = np.flatnonzero(rms > np.max(rms) * .012)
    if not len(hits):
        raise ValueError("No audible speech detected")
    return x[max(0, (hits[0] - 5) * block):(hits[-1] + 10) * block]


def finish_take(x, level):
    # Same 76 Hz high-pass, phrase compression and sibilance control as V21.
    x = signal.sosfilt(signal.butter(2, 76, fs=SR, btype="highpass", output="sos"), x)
    x *= amp(-19.5 - loudness(x))
    rms = np.sqrt(np.maximum(1e-10, ndimage.uniform_filter1d(x*x, 2400)))
    env = ndimage.maximum_filter1d(rms, 3400, origin=1200)
    gain = ndimage.uniform_filter1d(np.clip((db(env) + 18) * .33, 0, 4), 2400)
    x *= amp(-gain)
    hiss = signal.sosfiltfilt(signal.butter(2, 5610, fs=SR, btype="highpass", output="sos"), x)
    sibilance = np.sqrt(np.maximum(1e-10, ndimage.uniform_filter1d(hiss*hiss, 600)))
    h = ndimage.uniform_filter1d(np.maximum(0, db(sibilance) + 30), 1400)
    x -= hiss * (1 - amp(-np.minimum(3, h * .39)))
    x *= amp(-20.2 + level - loudness(x))
    a, b = min(round(.009 * SR), len(x)), min(round(.024 * SR), len(x))
    x[:a] *= np.sin(np.linspace(0, np.pi/2, a)) ** 2
    x[-b:] *= np.cos(np.linspace(0, np.pi/2, b)) ** 2
    return x


def stamp(frame):
    ms = round(1000 * frame / SR)
    return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"


def write_wav(path, audio, rate):
    with path.open("xb") as f:
        sf.write(f, audio, rate, format="WAV", subtype="PCM_24")


def render(sheet, out):
    if out.exists() or out.is_symlink():
        raise ValueError(f"Output already exists. Choose a fresh directory: {out}")
    frames, cues = read_cues(sheet)
    home = Path(os.environ.get("KOKORO_HOME", "kokoro"))
    model, voices = home / "kokoro-v1.0.onnx", home / "voices-v1.0.bin"
    if not (model.is_file() and voices.is_file()):
        raise ValueError(f"Set KOKORO_HOME to a folder with {model.name} and {voices.name}")
    from kokoro_onnx import Kokoro
    with np.load(voices) as bank:
        presenter = .63 * bank["am_michael"] + .37 * bank["am_fenrir"]
    k = Kokoro(str(model), str(voices))
    out.mkdir(parents=True, exist_ok=False)
    takes = out / "takes"
    takes.mkdir()
    track = np.zeros(frames)
    subtitles, long_lines = [], []
    for index, (start, end, words, caption, pace, level) in enumerate(cues, 1):
        audio, rate = k.create(words, voice=presenter, speed=pace, lang="en-us")
        if audio.ndim != 1 or not len(audio) or not np.isfinite(audio).all():
            raise ValueError(f"Line {index}: model returned invalid audio")
        take = takes / f"{index:03}.wav"
        write_wav(take, audio, rate)
        x = trim_take(*sf.read(take))
        finish = start + len(x)
        if finish > end:
            long_lines.append(
                f"Line {index} needs {len(x)/SR:.3f}s in a {(end-start)/SR:.3f}s slot "
                f"(ends at {finish/SR:.3f}s). Shorten the copy, adjust pace or extend its slot."
            )
            continue
        track[start:finish] = finish_take(x, level)
        subtitles.append(f"{index}\n{stamp(start)} --> {stamp(finish)}\n{caption}\n")
        print(f"{take.name}  {start/SR:.3f} to {finish/SR:.3f}s  pace {pace:g}")
    if long_lines:
        raise ValueError("\n".join(long_lines) + f"\nFull takes saved in {takes}. No master exported.")
    track *= amp(-17.45 - (loudness(track) + 3.0103))
    ceiling = amp(-1.38)
    peak = ndimage.maximum_filter1d(abs(track), 900, origin=270)
    track *= ndimage.uniform_filter1d(np.minimum(1, ceiling / np.maximum(.01, peak)), 200)
    track = np.clip(track, -ceiling, ceiling)
    write_wav(out / "host.wav", np.column_stack([track, track]), SR)
    with (out / "host.srt").open("x", encoding="utf-8") as f:
        f.write("\n".join(subtitles))
    print(f"host.wav  {frames} frames at 48000 Hz  {loudness(track)+3.0103:.2f} LUFS-I  "
          f"{db(np.max(abs(track))):.2f} dBFS sample peak")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("sheet", type=Path)
    parser.add_argument("--out", required=True, type=Path, help="New directory for host.wav, host.srt and takes")
    args = parser.parse_args()
    try:
        render(args.sheet, args.out)
    except (OSError, RuntimeError, ValueError, ImportError, KeyError, OverflowError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
