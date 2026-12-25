# Render and delivery

## Build a reproducible master

1. Put the render in a fresh version or resolution folder. Record the approved source, frame rate, exact frame count, aspect ratio, sound variants and timing origin. Check available storage and renderer dependencies. Verify that linked asset directories still resolve. Confirm the running job belongs to this project before resuming.
2. Use an offline frame clock. For rate `F` and frame `i`, evaluate at `i / F`. Pass the same time to camera, pose, UI, texture animation, lights and particles. Seed procedural details consistently. Rebuild state or provide preroll when seeking into particles, cloth or dynamic rigs. Never key the next pose to how long the previous draw took.
3. Test a close-up, rapid transition, thin text and the end frame at delivery dimensions. Inspect material response, edge crawl, character deformation, missing maps and shader errors. Compare one decoded test to the stage. Check full vs limited range, transfer function and color matrix for the actual source. On a mixed 3D and screen-capture project, a larger canvas cannot restore detail in baked media.
4. Render half-open ranges `[first, after)` on the global clock. Check that each part has exactly `after - first` samples. Preflight the renderer's overwrite behavior. Use separate output names and logs. Concurrency depends on measured GPU memory, available RAM, thermals and other work. Keep only verified parts for a retry.
5. For stream-copy assembly, match resolution, codec settings, time base, color metadata and FPS across reels. In an FFmpeg concat manifest put each `file 'part.mp4'` on its own line, immediately followed by `duration` and the exact rational frame duration expressed in decimal seconds with at least nine digits after the point. Derive that duration from frame count divided by fps. A container may truncate a partial second to milliseconds. Check actual packet presentation times before treating it as lost footage.
6. For a locked edit, copy approved audio and matching captions from each original mix and use a single video stream for both. When audio changes, export separate aligned stems, mix once and encode once. Check the length of each output. Keep the original tail and any intentional credit hold. Put a requested silent credit in the picture. Avoid accidental added speech.

Example for an unchanged timeline with compatible MP4 streams in PowerShell. Use unique names. This copies the first audio track and optional embedded captions. Preserve external subtitles separately.

```powershell
ffmpeg -n -f concat -safe 0 -i roll.txt -i approved.mp4 -map 0:v:0 -map 1:a:0 -map '1:s:0?' -map_metadata 1 -c copy -movflags +faststart master.mp4
```

Use trusted local manifests only. For newly created web delivery, H.264 with 4:2:0 chroma, SDR Rec.709, stereo 48 kHz AAC and fast start is a useful baseline. Respect the requested format and native color workflow.

Render long sequences in batches of about a dozen frames for path tracing, each in its own process, and resume from the first missing frame. The first blind-test film died of memory exhaustion partway through one long process and finished in batches. Use a fresh frame folder after any scene change, because a resumed batch cannot tell an old frame from a new one.

## Verify a delivery

This section checks the file. [Gates](gates.md) checks the film: run its motion check before rendering and its judge before delivery.

[check_film.py](../scripts/check_film.py) reads files without changing them. Use Python 3, FFmpeg and FFprobe on PATH or set `FFMPEG` and `FFPROBE` to executables. The motion option also requires NumPy. Run from the skill folder with paths to the films, for example

```powershell
python -B scripts/check_film.py master.mp4 --fps 60 --frames 5850 --size 3840x2160 --require-audio --require-captions
```

Add only checks that fit the edit.

| Argument | Evidence |
| --- | --- |
| `--same-picture-as alternate.mp4` | Both versions have the same encoded video hash, time grid and dimensions. Use when sharing a single picture encode. |
| `--preserve-sound-from approved.mp4` | Audio and embedded subtitle packet hashes and timings match a stream copy. Run separately on each mix. |
| `--motion-reference approved.mp4` | Decode and compare luma thumbnails against an unchanged cut, even across different sizes. Report unexpected holds, likely one-frame shifts and the largest difference. |

The checker targets conventional constant-rate film masters. One video packet should represent one frame. Exit 1 indicates an error. Exit 2 flags candidate frames for visual review. Inspect flagged windows in motion, and check the peak difference even on success. Flat shots and intentional retiming can fool similarity heuristics. This test cannot judge artistic quality, validate spoken content or detect every change in color or texture.

## Diagnose a perceived skip

| Observation | Next check |
| --- | --- |
| Nonuniform presentation times | Inspect the join, time base, concat durations and frame-rate conversions. |
| Correct timestamps but held, doubled or reversed poses | Inspect the source clock, rounding, stale offscreen textures, simulation history and object reparenting. Check frames before and after the suspected point. |
| Poses advance but the eye sees a cut | Track the foreground anchor in screen coordinates. Check velocity, apparent scale, lens, focus and banking across the seam. Match tangents or extend the curve. |
| File steps cleanly but playback jitters | Compare a local player, decoded frame stepping, hardware decode and an HD proxy. Report the playback distinction. |

Watch the actual deliverable. Inspect the first frame, each join, the hero action, the last moving logo and end hold. Confirm that titles, cues and subtitles stay readable. For a review player, check relative asset paths, mix changes at fixed time, seek and pause, subtitle switching, loops, fullscreen, replay, keyboard controls and a narrow viewport. A browser viewport check is distinct from testing a physical device.