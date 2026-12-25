# Pins, cast sheets, order and measured finishing

A film is planned down to the frame before anything is made, and checked in numbers after. This is where every department's work meets: the writer's words, the director's actions, the cinematographer's camera, the gaffer's light, the cast and the sound all land on **pins**. A pin is a keyframe: what the picture must be at one exact second.

<!-- contents -->
**Contents:** 1. Cast sheets first (required) · 2. Pins: every shot, every second · 3. The order (strict) · 4. Timing: stretch or squeeze with real frames only · 5. Sync · 6. Measure, don't ask · 7. Sound, as part of the pins · 8. Clipping a long video
<!-- /contents -->

## 1. Cast sheets first (required)

For [Inked stop motion](flight.md#inked-stop-motion), keep each pose in its own full-size picture.

Make one sheet for every main character, every side character, and every model that appears in more than one shot (a prop, a vehicle, a creature, a building).

```
node scripts/cast.mjs scan <project> --write         names used in the script (WHO:) and the pins (Cast:), sheets made for the missing
node scripts/cast.mjs new <project> "Mara Vell" --role main|side|model
node scripts/cast.mjs check <project>                 no blanks, every picture there, every name used has a sheet
```

- Each sheet has a fixed **name and ID** (M1, S2, P3). The script's `WHO:` lines, the storyboard and every pin's `Cast:` line use exactly that name or ID, so each shot points at the same sheet.
- The **Look** line is one fixed paragraph, pasted word for word into every prompt the character is in.
- Pictures per role:
  - **main:** sheet (close-up, front and back in three panels), face (three-quarter and profile), expressions (unless "none"), mouths;
  - **side:** sheet, expressions (unless "none");
  - **model:** sheet, states;
  - **place:** wide, reverse, details.
- All pictures are drawn from one reference, in one style and light, on flat mid-grey (never white: it kills the light), and shown to the maker before any shot is made (`guides/characters.md`, "The sheet rules").
- The board stage will not finish until `cast.mjs check` passes.

## 2. Pins: every shot, every second

```
node scripts/pins.mjs sheet script.txt --style <slug>    pins.md, with the pins spaced for each kind of shot
node scripts/pins.mjs check pins.md --cast cast           refuses blanks, too few pins, extra moves, long holds, repeated angles
```

**Every pin fixes nine things:** Camera (size, angle, lens, where it is now), Light, Dialogue (the exact words and who says them, or none), Cast (`name@where on screen, pose, facing` for each character), Body (weight, hands, walk style), Face (expression, eyes, mouth shape), Background (what moves behind), Objects (what each prop does), and Sound. Leave nothing to the model or the animator: what is not decided gets filled with the average, and the average is slop.

**One shot is one camera move.** A move is one unbroken path, from its first pin to its last. A camera that pans, then pushes, then orbits is three shots, so cut between them. `check` refuses three or more move words in one shot, and any cut inside a shot.

**The pins in a shot mark the states along its one move.** Example: the camera cranes down over Tom on the floor and lands fast on Mara's reaction. That is one shot with 5 pins:

1. Wide and high: Tom falling, the cup in the air.
2. Tom hits the floor; dust puffs up.
3. The camera passes over Tom, whose eyes are shut.
4. The fast push begins; Mara is a blur at the right of frame.
5. Mara in MCU: brows up, mouth open in an O, eyes on Tom.

**The kind of shot sets how many pins it needs and how long it may run.** The duration within that comes from the content, the director and the style.

| Kind | Pins | Longest hold |
|---|---|---|
| talk (dialogue, a still scene) | one every 3 s, at least 2 | 6 s |
| normal | one every 1.5 s, at least 3 | 4 s |
| action (a fight, a fall, a chase) | two a second, at least 5 | 2.5 s |
| model-made (AI) | as above | 3 s |

A longer shot needs a `Hold:` line saying why it must run long.

**Cut to a new angle.** Two shots in a row with the same size and angle read as a jump, so `check` refuses them. Short shots from changing angles are also what hides AI work: a long take gives the eye time to find what is wrong. A 2-second animated beat, then a cut to a wide shot of how it ends, gives it none.

## 3. The order (strict)

```
node scripts/pins.mjs order pins.md          order.json: every shot and pin with its time and frame
node scripts/pins.mjs verify order.json film.mp4 [--edit edit.json]
```

- `order.json` is the stored plan. The make, edit and finish stages play the shots and events in this order and no other.
- **Causes come before effects.** A pin's `After: 03.2` line says it may only happen after pin 03.2 (the glass falls after the push).
- `verify` measures the delivered film against the order:
  - every planned cut lands within 2 frames;
  - the film's length matches the plan;
  - there are no extra cuts;
  - the edit list plays its shots in order;
  - a sheet shows the frame at every pin, to compare with that pin's lines.
- The board stage needs a fresh `order.json`. The finish stage runs `verify` on the delivered file.

## 4. Timing: stretch or squeeze with real frames only

```
node scripts/fit.mjs clip.mp4 --to 2.40 --anchors "0.80>1.00"     the hand hits the table at 0.80 s in the clip; the pins want 1.00 s
node scripts/fit.mjs ghosts film.mp4                                 finds blended frames
```

- A shot is made to last exactly its planned time, with each event on its planned frame. Frames are repeated or dropped, **never blended or interpolated**: blended frames smear and read slow.
- **The one exception, on request:** a shot that truly needs smoother motion (smooth slow motion, a low-frame-rate source, a Blender render made at too few frames) can get made-up in-between frames with `node scripts/fit.mjs smooth shot.mp4 --fps 60 --at <second in the film> --why "<what, why, and what was checked>"`. It refuses without a real reason and writes the planned list the ghost check and the Blender audits then accept for that window only. Watch it at normal speed: warped hands, edges or faces mean real frames instead. Built from: [Fannovel16/ComfyUI-Frame-Interpolation](https://github.com/Fannovel16/ComfyUI-Frame-Interpolation) (MIT; RIFE and FILM in ComfyUI for a stronger result than ffmpeg's own, through a local template).
- Made-up frames hold up while things move under about 30 px a frame and tear above about 80. Turn scene-change detection off (`scd=none`), keep a constant frame rate (`-fps_mode cfr`) and render about 3 spare frames past the end, so the last in-betweens have something to blend toward. From dsh-blender-plugin (MIT skill folder).
- Each stretch must stay within 0.74× to 1.35× speed; past that it reads as slow motion or fast-forward, so re-make or re-cut the shot.
- A frame held three times in a row is refused (it stutters).
- `ghosts` finds blended frames in any film. A dissolve you want goes in `--planned`, with what was checked (`--planned "12.3=dissolve into the hall, strip checked"`; a bare time is refused).

## 5. Sync

```
node scripts/sync.mjs film.mp4 --voice voice.wav        the voice against the film: start, middle, end, and the drift between them
node scripts/sync.mjs film.mp4 --mouth x,y,w,h           the mouth's movement against the film's sound (lip sync)
```

The limit is 1 frame. A voiceover, a lip-synced line, a footstep and a hit all land on their frame. Captions are checked by `captime.mjs`, and cuts against sound hits by `cues.mjs`.

## 6. Measure, don't ask

An opinion cannot be fixed, but a number can. Grade the film, fix whatever fails, and measure again.

```
node scripts/score.mjs film.mp4 --order order.json
node scripts/soundcheck.mjs film.mp4
node scripts/flight.mjs film.mp4                         (continuous-flight styles, guides/flight.md)
```

| Measure | Threshold |
|---|---|
| Sharpness: a shot's median against the film's | at least 45 % |
| Jitter frames (a one-frame jump and back) | 0 |
| Stutter (a repeated frame inside movement) | 1 % of frames or fewer |
| Blended frames | 0 unless planned |
| Longest dead stretch | 0.7 s or less |
| Longest shot | the plan's; 4 s without one |
| Jump cuts (the same angle across a cut) | 0 |
| A cut against its pin | 2 frames or fewer |
| Movement in the third the pin says | 80 % of pins |
| Loudness | the platform target ± 1 LU (−14 for YouTube, Reels, TikTok) |
| True peak | −1 dBTP or lower; no sample at full scale |
| Digital silence | none over 0.25 s: room tone or air under every shot |
| Sound hits (effects, accents) | 4 per 10 s or more; about 8 in a busy cartoon |
| Bed under a voice | 16 to 26 dB down: blended, never fighting the words |
| No voice | the music and effects lead: no sag over 2 s more than 10 LU below the master |
| Sync | 1 frame |

The frame gates (`framegate.mjs`: skips, flashes, strobes), `pace.mjs` (pauses) and `qc.mjs` (flashing, safe zones) still run as before. The finish stage will not finish until `soundcheck` passes and, with an order, `verify` and `score` pass.

## 7. Sound, as part of the pins

- Every pin's **Sound** line names what is heard: the effect, the foley (footsteps in the character's walk rhythm, cloth, a cup set down) and the room tone.
- With a voice, the music and effects are blended under it.
- Without a voice, the music and effects are lifted to lead.
- `sounddesign.mjs spot` turns the Sound lines into a spotting sheet (layers, pan, pre-laps, invented sounds); `sounddesign.mjs check` measures it in the film (guides/sound.md, "Sound design").
- `mix.mjs` mixes and masters; `soundcheck.mjs` measures the result.

## 8. Clipping a long video

```
node scripts/clips.mjs long.mp4 --words long.mp4.transcript.json --min 20 --max 60 --top 5
node scripts/clips.mjs long.mp4 --words <file> --cut 1 --vertical --center 0.5
```

- Candidates are ranked by numbers: the hook in the first sentence, pace (2.4 to 3.8 words a second), energy, a short line to land on, and no long pause inside. A start that leans on something earlier ("so", "it", "and") is marked down.
- Each clip starts on its own first sentence and ends on a full stop.
- The cut is frame-accurate, re-encoded with no blended frames, and cropped to 9:16 when asked.
- Every clip then goes through captions, `soundcheck` and `score`, like any film.

Clipping someone else's stream (rights first, finding the moment from chat spikes, the facecam stack) is in `guides/style-kits.md`.
