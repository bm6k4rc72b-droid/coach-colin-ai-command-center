# The master spec: one project, a Short and a long form as equals

A Short and a long form are two equal cuts of one project. They share the world, the cast, the style and the assets. Each cut is built clean from its own script and its own voice. Neither is made from the other.

## Why (found 2026-12-17 on the Odyssey and Dune long forms)

Each long form was derived from its Short, and every symptom came from that:

| What the viewer got | What caused it | Measured |
|---|---|---|
| Jitter, uneven frames | the Short's camera and world time stretched to fit longer lines (about 0.56x), so layers stepped every 3rd or 4th frame | motion: layers stepping on 3s and 4s; wobble: 680 unplanned flags, worst 61 px in one frame |
| Dead scenes | Short-paced shots stretched to fill long-form lines | dead stretch 0.97 s, longest shot 5.87 s, 10 soft shots (grade 60/100) |
| Sudden cuts | borrowed Short pieces crossing their source's cuts; finished parts joined with `concat -c copy` | Dune v2: variable frame rate, a 0.133 s picture gap at the join (96.13 s); Odyssey: 4 flash cuts of 3 to 9 frames |
| Distorted, flat sound | the voice spliced across 4 generations, with per-part tempo; every stem levelled and limited on its own before the master | loudness range 1.6 to 2.8 LU; mix 2.4 s longer than the picture |
| The faults shipped anyway | the checks caught them, but were waived film by film | `waiver.json {"jitter": true}`; planned.json loosened 10 times |

Ruled out: frame rate (every piece rendered at 30 fps) and sample rate (48 kHz everywhere).

## The spec

1. **One rate.** 30 fps constant, one timebase. Sound at 48 kHz.
2. **Its own voice, whole.** Each cut has its own voice take, made in one piece. A changed line means a new take, never a splice. A uniform tempo on the whole take is allowed to land the length.
3. **Its own timeline.** Each cut's shots are timed from its own voice's words. A shot is never stretched, borrowed or re-timed from the other cut.
4. **One render.** One render per cut, start to end. Never join finished parts with a stream copy.
5. **Loudness once.** The sound is levelled once, on the final mix: -14 LUFS, peak -1 dB, with a loudness range of at least 3 LU. No loudness pass or limiter on each piece.
6. **Checked on the delivered file, with no waiver.** Run `master.mjs check <file> --cut short|long`. It fails on any of these:
   - a frame rate that isn't steady 30, frame-time gaps or doubles;
   - sound that isn't 48 kHz, gaps in the sound, sound and picture of different lengths;
   - loudness off target, a squashed loudness range;
   - a flash cut under 0.4 s;
   - stuttering frames, cadence judder;
   - a still stretch over 2.5 s in a Short or 4 s in a long form.

   It reads no planned, allow or waiver file. A fault is fixed at its source, or the maker's own logged words clear it (F8).

## Making both

```
node scripts/longform.mjs <project> --minutes 5 --style <slug> --voice computer --title "<title>"            # script.txt → video.mp4 (16:9)
node scripts/longform.mjs <project> --cut short --seconds 40 --style <slug> --voice computer --title "<title>"  # short.txt → short/video.mp4 (9:16)
```

Each command runs the hand-over gate and `master.mjs check` on its own file, and prints "ready" only when both pass.
