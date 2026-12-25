"""Mix new films from sample-aligned, prebalanced 48 kHz audio stems.

The band excludes lead vocals. Use a full lead in the song and an isolated
refrain in the narration cut. Effects and voice should be silent between cues.
All three exports start at frame zero and keep the band's entire duration.
"""
import argparse
from pathlib import Path
import sys

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfilt


SR = 48000
METER = pyln.Meter(SR)


def load(path, frames=None):
    info = sf.info(path)
    if info.samplerate != SR or info.channels not in (1, 2):
        raise ValueError(f"{path}: expected mono or stereo at 48000 Hz")
    if not info.frames or (frames is not None and info.frames != frames):
        raise ValueError(f"{path}: got {info.frames} frames, expected {frames or 'nonempty audio'}")
    x, _ = sf.read(path, always_2d=True, dtype="float32")
    if len(x) != info.frames or not np.isfinite(x).all():
        raise ValueError(f"{path}: truncated or nonfinite audio")
    return x.repeat(2, axis=1) if info.channels == 1 else x


def loudness(x):
    # One BS.1770 block minimum. Padding is for metering short stings only.
    if len(x) < 19200:
        x = np.pad(x, ((0, 19200 - len(x)), (0, 0)))
    return float(METER.integrated_loudness(x))


def normalize(x, target):
    level = loudness(x)
    if not np.isfinite(level):
        raise ValueError("Cannot normalize a silent or below-gate mix or voice")
    return x * 10 ** ((target - level) / 20)


def master(x, target):
    # V21's two loudness passes and linked, look-ahead sample-peak limiter.
    for _ in range(2):
        y = normalize(x, target)
        peak = maximum_filter1d(np.abs(y).max(axis=1), 1249)
        gain = uniform_filter1d(np.minimum(1, .788 / np.maximum(.001, peak)), 533)
        x = y * gain[:, None]
    if not np.isfinite(x).all() or np.abs(x).max() >= 1:
        raise ValueError("Invalid master levels. Check input gain and dynamic range.")
    return x


def phrases(x):
    # A 5 ms energy detector on the normalized voice. Keep syllable gaps closed.
    block = 240
    padded = np.pad(x, ((0, -len(x) % block), (0, 0)))
    energy = (padded.reshape(-1, block, 2) ** 2).mean(axis=(1, 2))
    runs = []
    for i in np.flatnonzero(energy > 10 ** (-52 / 10)):
        start = int(i) * block
        if runs and start - runs[-1][1] <= .22 * SR:
            runs[-1][1] = start + block
        else:
            runs.append([start, start + block])
    return runs


def envelope(frames, runs, attack, release):
    control = np.zeros(frames, dtype="float32")
    pre, post = round(attack * SR), round(release * SR)
    for first, last in runs:
        a, b = first - round(.026 * SR), last + round(.021 * SR)
        lo, hi = max(0, a - pre), min(frames, b + post)
        t = np.arange(lo, hi)
        u = np.clip(np.minimum(1 + (t - a) / pre, 1 - (t - b) / post), 0, 1)
        control[lo:hi] = np.maximum(control[lo:hi], u * u * (3 - 2 * u))
    return control[:, None]


def narrated(band, voice, hook, effects):
    speech = normalize(voice, -16.15)
    runs = phrases(speech)
    duck = envelope(len(band), runs, .329, .496)
    if hook is not None:
        gate = envelope(len(band), runs, .075, .110)
        if np.any((gate[:, 0] == 1) & (np.abs(hook).max(axis=1) > .001)):
            print("Hook overlaps speech. Masked the overlap. Review the lyric boundaries.",
                  file=sys.stderr)
        band = band + hook * (1 - gate)
    music = normalize(band, -15.3)
    sos = butter(2, [520, 4350], btype="bandpass", fs=SR, output="sos")
    presence = sosfilt(sos, music, axis=0).astype("float32")
    bed = (music - .217 * presence * duck) * (1 - .542 * duck)
    return master(bed + speech + effects * (.746 - .24 * duck), -14.5)


def mix(args):
    if args.out.exists() or args.out.is_symlink():
        raise ValueError(f"Output already exists. Choose a new directory: {args.out}")
    if args.hook and not args.voice:
        raise ValueError("--hook is used only with --voice")
    # A lead can serve as a gated hook because they never share a mix.
    for variant in ((args.band, args.lead, args.effects),
                    (args.band, args.hook, args.voice, args.effects)):
        paths = [p for p in variant if p]
        if any(p.samefile(q) for i, p in enumerate(paths) for q in paths[:i]):
            raise ValueError("A source would be mixed twice. Use separate stems.")
    band = load(args.band)
    frames = len(band)
    if not np.isfinite(loudness(band)):
        raise ValueError("The band is silent or below the loudness gate")
    lead = load(args.lead, frames) if args.lead else 0
    effects = load(args.effects, frames) if args.effects else 0
    song = band + lead
    prints = {
        "song.wav": master(song, -12.6),
        "vocal-song.wav": master(normalize(song, -14.8) + .745 * effects, -14.3),
    }
    if args.voice:
        hook = load(args.hook, frames) if args.hook else None
        prints["voiceover.wav"] = narrated(band, load(args.voice, frames), hook, effects)
    args.out.mkdir(parents=True, exist_ok=False)
    print(f"{frames} stereo frames at 48000 Hz ({frames / SR:.6f} s), PCM 24-bit")
    if frames < 19200:
        print("Loudness measured with zero-padding to 400 ms.")
    for name, audio in prints.items():
        path = args.out / name
        with path.open("xb") as f:
            sf.write(f, audio, SR, format="WAV", subtype="PCM_24")
        printed = load(path, frames)
        peak = 20 * np.log10(np.abs(printed).max())
        print(f"{name:<16} {loudness(printed):6.2f} LUFS-I   {peak:6.2f} dBFS sample peak")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--band", type=Path, required=True, help="Instrumental backing")
    parser.add_argument("--lead", type=Path, help="Full singing for the two song prints")
    parser.add_argument("--hook", type=Path, help="Selected singing for gaps in narration")
    parser.add_argument("--voice", type=Path, help="Dry narrator, enables voiceover.wav")
    parser.add_argument("--effects", type=Path, help="Aligned Foley and interface sounds")
    parser.add_argument("--out", type=Path, required=True, help="New directory to create")
    args = parser.parse_args()
    try:
        mix(args)
    except (OSError, RuntimeError, ValueError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
