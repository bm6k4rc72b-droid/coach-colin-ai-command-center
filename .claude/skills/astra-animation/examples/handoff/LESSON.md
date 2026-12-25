# Mote · A handoff in four seconds

Teach one idea. A letter leaves the purple Outbox, carries the viewer across the desk and lands in the teal Inbox. The green check confirms delivery after the feet settle. Both labels stay legible at the apex. [Watch the transfer](Mote.mp4) once with sound, then use the silent preview to study the poses.

## What this lesson leaves out

Copy the timing, the planted crouch, the arc and the camera tangents. Do not copy the look. Mote is evenly lit, spends bright colour on everything, tracks sideways from start to finish and ends without a brand. A film built like this scores about 6 out of 10. Before making your own, read [Five things models miss](../../references/teach-motion.md#five-things-models-miss) and fill in the [shot sheet](../../references/gates.md#gate-1-the-shot-sheet).

A good second exercise: keep Mote's timing and fix those four things. Light it with a key, fill and rim, keep one accent for the delivery, turn the camera from a track into a push at the landing, and add a one-second 3D lockup.

## Run the lesson

Use a working copy of the skill. Keep [motion.mjs](../../scripts/motion.mjs) in its relative location. From this example directory, with Node.js and npm available, run

```sh
npm install --ignore-scripts
npm start
```

Open [the local preview](http://127.0.0.1:4178/). After setup the example runs offline. Only the lesson files and the required Three.js modules are served on loopback. If you already have Three.js 0.180.0, set `THREE_ROOT` to that package directory instead of installing it. Set `PORT` to change the local port.

Use Space to play or pause, the arrow keys for individual frames and the slider to scrub. [Open frame 120 without controls](http://127.0.0.1:4178/?frame=120&clean=1&w=1920). Adding `&play=1` starts playback. The interactive preview is silent. The [render script](../../scripts/render_lesson.py) adds [the soundtrack](lesson.wav) when exporting. With Python, Playwright, Chrome and FFmpeg available, run from this example directory and choose a new path outside the skill.

```sh
python -B ../../scripts/render_lesson.py ../../../mote.mp4 --width 1920
```

## Read the move

Study `animate(f)` near the end of [shot.mjs](shot.mjs) first. At 60 fps, 120 BPM gives 30 frames per beat. Beat zero is frame 0. The film contains frames 0–239 inclusive.

| Frames | What to watch | Why it works |
| --- | --- | --- |
| 0–69 | The camera glides past a foreground pencil. The eyes turn to the right before the body. | The destination feels motivated before the first big move. |
| 70–89 | The body dips and widens, wings fold, eyes blink and the spring bends. | Plant the soles at the top of the dock and compress around that point. Scaling around the body center makes it float. |
| 90 | The switch releases on beat 3. This is the last planted sample before lift. | A precise contact gives the [recorded release](audio-cues.json) a visible source. |
| 91–149 | The camera backs away while traveling right. Frame 120 is the high point. Both docks fit in the frame. | A separate eye path and look target reveal the two endpoints. The body banks and the antenna trails the turn. Its feet lose their contact shadows in flight. |
| 150 | Touchdown on beat 5, at 2.50 seconds. The contact cue is followed 15 ms later by a quieter switch. | Motion, color and sound describe the same event. The camera travels through it. |
| 151–165 | The base rebounds 0.106 scene units, peaks between frames 157 and 158, then settles. | Keep the rebound vertical and small. The horizontal crossing already ended. |
| 166–239 | The check appears, a wing waves, the camera eases closer. | Let the viewer read the outcome. End the camera rail beyond the last exported frame to retain movement. |

**The timing calculation matters.** With a rebound enabled, `flight` first touches down at 80 percent. A 60-frame crossing therefore needs a 75-frame motion interval. At `f = 150` the normalized time is `(150 − 90) / 75 = 0.8`. At frame 165 it reaches 1. Keep contact fixed when changing the height or tuning the rebound.

## Measure it

`python -B ../../scripts/render_lesson.py ../../../mote.json --motion` samples every pose without rendering. Then `python -B ../../scripts/motion_check.py ../../../mote.json --shot` should exit 0. Without `--shot` it flags the single camera grammar and the missing brand, correctly.

## Adapt and inspect

1. Pick a new action, one traveling object and a visible outcome. Replace the docks and labels first. Keep the single world-space carrier. Its feet mark contact, its body banks and the antenna follows later.
2. Choose the release and arrival from the new score. Update the pose accents, camera keys, lights and audio cues alongside them. For an off-grid recording, use the measured transient times. The beat map here assumes a constant tempo and zero pickup.
3. Check the launch silhouette, both labels at the peak, and the empty space around the face during the wave. The studio strips create moving glints, and the broader contact shadows keep glossy pieces grounded. Remove a prop if it touches the face in projection.
4. To test a revision, call `window.renderFrame(150)` in the page after the module has loaded. It pauses, samples the whole scene synchronously and returns the frame, sole position and camera position. Compare 149, 150 and 151. The expected sole position at 150 and 165 is `[2.1, 0.54, 0]`. Revisit a frame after scrubbing backward and check that it is unchanged. Fractional frames work for subframe sampling.
5. Render the final sequence from the frame clock. Browser preview speed depends on the hardware. The export renders one image per integer frame. If the music changes, rebuild the soundtrack on the same four-second clock or change the exporter length alongside the scene.
