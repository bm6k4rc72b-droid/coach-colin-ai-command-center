# ffmpeg: joining, encoding, levelling and checking

**Use it for** every film: frames to MP4, joining shots, laying sound, levelling loudness, resizing, captions burned in, checks. This skill's scripts call it; most makers never type it. **Not for** creative editing by hand (Resolve, Kdenlive).

**Licence and install.** Free and open source (LGPL or GPL by build): https://ffmpeg.org/download.html. `doctor.mjs` says if it is installed.

## The commands this skill relies on

- **Frames to a web MP4:** `ffmpeg -framerate 30 -i frames/frame_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 16 picture.mp4`
- **Transparent overlay:** `ffmpeg -framerate 30 -i frames/frame_%04d.png -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le overlay.mov`
- **Join shots of the same size and codec:** a list file (`file 'a.mp4'` per line), then `ffmpeg -f concat -safe 0 -i list.txt -c copy film.mp4`
- **Sound under picture:** `ffmpeg -i picture.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest film.mp4`
- **Loudness for the web:** `-af loudnorm=I=-14:TP=-1.5:LRA=11` (the target for each platform is in `guides/sound.md`; `mix.mjs` does this for you)
- **Vertical from a frame size:** scale and pad, never stretch: `-vf "scale=1080:-2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2"` (better: render vertical in the first place)
- **A still to check:** `ffmpeg -ss 4.5 -i film.mp4 -frames:v 1 still.png`
- **What a file is:** `ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate -of compact film.mp4`

## Trim without losing quality

To cut the boring start off a recording, or join clips that came off the same camera, copy instead of re-encoding: nothing is decoded, so it takes seconds and the picture is bit for bit the source.

- `node scripts/lossless.mjs trim take.mp4 --from 12.3 --to 45` (or `--secs 30`). A copied cut can only **start on a keyframe**; when `--from` is not on one it says so, names the keyframes either side and starts at the one before (`--snap after` for the one after). `node scripts/lossless.mjs keys take.mp4` lists them. The end needs no keyframe but can run a few frames over.
- `node scripts/lossless.mjs join a.mp4 b.mp4 c.mp4 --out joined.mp4`. Refused, with the difference named, when the clips differ in codec, size, frame rate, pixel format or sound: re-encode them to match first.
- **When to re-encode instead:** a cut that must land on an exact frame (a beat, a word), or any clip that gets captions, a grade or a resize anyway; then use the scripts (`cutjoin.mjs`, `finish.mjs`), which re-encode once.

Built from: [mifi/lossless-cut](https://github.com/mifi/lossless-cut) (GPL-2.0, ideas only, our own code): stream-copy trims and joins, and warning when a cut is off a keyframe.

## Fix raw footage

Phone and camcorder clips often need one repair before they are cut. `scripts/clipfix.mjs` does each in one call, writes a new file (`<name>-<command>.mp4`, or `--out`), never touches the source and prints the new size and length.

| The clip | Command |
|---|---|
| Shaky hand-held | `clipfix.mjs steady clip.mp4` (`--strength 16`, higher for bigger shake) |
| Comb lines on motion (old camcorder, TV capture) | `clipfix.mjs deinterlace clip.mts` |
| Grainy low-light | `clipfix.mjs denoise clip.mp4 --amount 4` (2 light, 8 heavy; past that it goes soft) |
| Tilted horizon | `clipfix.mjs straighten clip.mp4 --deg -1.5` (zooms just enough to hide the turned corners) |
| Black bars | `clipfix.mjs bars clip.mp4` (finds them, says what it keeps, crops; does nothing when there are none) |
| A face or number plate to hide | `clipfix.mjs blur clip.mp4 --box x,y,w,h --from 2 --to 5` (pixels of the picture; a still from frames.mjs shows where) |
| Too heavy to scrub while cutting | `clipfix.mjs proxy clip.mov --height 540`, then relink the cut to the original |
| Played backwards | `clipfix.mjs reverse clip.mp4` (under a minute: it holds every frame in memory) |
| A GIF of it | `clipfix.mjs gif clip.mp4 --width 960 --fps 20` (its own palette, never wider than the source; 10, 20, 25 or 50 fps only). Pixel art: `gif clip.mp4 --pixel --times 3` |
| Too locked-off, wants a held camera | `clipfix.mjs shake clip.mp4 --kind handheld` (`breath` for a tripod with a person behind it, `walk` for following on foot; zoomed just enough that no edge shows) |

Run a repair before the cut, and check the result on a still before going on. A blur box stays where it is put: for a subject that moves across the frame, split the span into short pieces or track it in an editor. Idea from kajisho5/ffmpeg-skill (MIT, our own code).

## Method

Use the scripts first (`render.mjs`, `finish.mjs`, `mix.mjs`, `export.mjs`, `qc.mjs`); type ffmpeg only for what they do not cover. One simple command per call, so the maker can allow it once (`guides/permissions.md`).

- **60 fps from a 30 fps render:** duplicate frames (`-r 60`), not minterpolate, which breaks playback in QuickTime and Safari. Encode H.264 high profile, level 4.0.
- **GIF (footage, painted or smooth art; not pixel art):** two passes, `palettegen=stats_mode=diff` then `paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, at 960 wide and 20 or 25 fps. GIF timing counts hundredths of a second, so 15 and 30 fps hold frames unevenly. 30 s came to about 3 MB at 15 fps; expect about a third more at 20.
- **Pixel-art GIF:** never the bullet above. Scale by a whole number with `scale=iw*3:ih*3:flags=neighbor`, then `palettegen=max_colors=256:reserve_transparent=0` and `paletteuse=dither=none`, at 20, 25 or 50 fps. Never resize pixel art to a fixed width such as 960. From pixelcore (MIT).
- **Transparent output:** WebM VP9 or APNG. **Too big:** raise CRF to 23 to 28.

From huashu-design (MIT)

## Pitfalls

`yuv444p` or 10-bit H.264 that phones will not play (always `-pix_fmt yuv420p`); `-c copy` across clips with different sizes or codecs (re-encode); a frame rate change that drops or doubles frames (keep the source rate). Sound that starts with pure digital silence (an `adelay` or a padded start): ffmpeg 9.1's AAC encoder hung forever on it three times in a row on 2026-12-10; lay a -90 dB noise floor or room tone under the start instead of zeros, and give any encode a time limit.

## Styles it makes best

Every style: it is the last step of all of them.
