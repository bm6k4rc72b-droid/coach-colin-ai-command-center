# The end-to-end audit (stage before posting, every film)

Learned making three inked explainer Shorts, where this pass (jitters, dead frames, pauses, story) is what took a film from good to finished. `qc.mjs` keeps viewers safe and `pace.mjs` checks the rhythm; this stage finds what makes a film feel cheap: a stray frame, a cast that pops in a frame late, a pause, a picture that contradicts its line. Run it on every film before the maker sees it, and again after every fix.

The rule: **numbers say where to look, the eye decides.** Every flag gets looked at on a picture; every picture gets read against its words.

<!-- contents -->
**Contents:** 0. Against the plan first: pins, cast sheets, order (guides/pins.md) · 1. Frames, before the finish pass (fixes are cheapest here) · 2. Picture against line (the story) · 3. The finished file · 4. Words and sound · 5. Hand-over · Full shot-by-shot checklist · The gate that refuses
<!-- /contents -->

## 0. Against the plan first: pins, cast sheets, order (guides/pins.md)

The audit measures the film against what was planned, not against taste. The plan is `board/pins.md` (what the picture must be at each exact second), `cast/` (one sheet per main character, side character and recurring model) and `board/order.json` (the strict order of every shot and pin). No pins or no order means the film cannot be audited: make them first.

```sh
node scripts/pins.mjs check board/pins.md --cast cast        # every shot pinned, one camera move a shot, names on sheets
node scripts/cast.mjs check .                                # every recurring character and model has its sheet and pictures
node scripts/pins.mjs verify board/order.json film.mp4 --sheet pins-sheet.jpg   # each cut and pin lands, in order
node scripts/score.mjs film.mp4 --order board/order.json     # sharpness, jitter, stutter, ghosts, dead air, shot length, timing, position
node scripts/fit.mjs ghosts film.mp4                         # no blended or made-up frames anywhere
node scripts/sync.mjs film.mp4 --voice sound/voice.wav       # the voice in sync start, middle and end (--mouth for lip sync)
node scripts/soundcheck.mjs film.mp4                         # mastering, the bed under the voice, air under every shot, hits, clipping
```

- **Order is strict.** A shot or a pin playing in another order than `order.json` is a fix, whatever it looks like.
- **Every pin is checked on the pin sheet:** the frame at each pin's second beside what the pin says (camera, who is where, body, face, eyes, mouth, background, objects, sound). One that does not match is a fix.
- **Numbers decide.** Every line of `score.mjs` and `soundcheck.mjs` passes its threshold, or it is fixed and measured again. "Looks fine" is not a result.
- **A fix is kept only when a number moved.** Each try is a new file; `score.mjs keep fixes.json try.json --tried "what changed"` says KEEP (a failing number nearer its target, nothing worse; or a film that already passed every number and still does), REVERT, or REFUSED when a threshold was changed, names the best file so far, and says STOP when all pass or three tries in a row kept nothing. The watchdog keeps this ledger by itself (`watchdog/<stage>-fixes.json`).
- **Timing fixes use real frames only** (`fit.mjs`): a shot that needs more than 1.35x either way is re-made or re-cut, never blended.
- The watchdog runs all of this at the board, edit, finish and package stages and refuses a stage that fails any of it.

## 1. Frames, before the finish pass (fixes are cheapest here)
```sh
node scripts/frames.mjs <frames folder or film.mp4> --sheet flags.jpg
```
- FLASH: one odd frame between two that match. STUB: 1-11 frames between two cuts (a stray frame or a tail at a cut). FREEZE: 3+ identical frames inside a moving stretch.
- BLINK: one part of the picture changes for a frame and changes back while the rest holds: an object flickering, a cutout card turned edge-on, a caption dipping to blank between two lines. FLASH averages the whole frame and misses these, so BLINK watches it as 16 x 28 patches. Ramayana Part 1 (2026-12-10): a falling crown flickered as its card rolled edge-on, and 20 caption swaps blinked out for a frame; every other check passed both. On the sheet, fast real motion crossing an edge (a falling object passing behind a step, flapping wings) is fine; a thing that vanishes, flips or dims for a frame is a fix.
- Look at `flags.jpg` (before, flagged, after for each). Lightning, explosions, hit shakes, fast action and caption colour changes are fine. Everything else is a fix.
- Also look at every big jump inside a shot, not only the flags. The eye finds what the numbers miss:
  - **Cast pops in late:** an empty set for one frame before the people appear. Start the piece a tenth of a second later.
  - **A piece crosses an old cut:** 1-3 frames of another scene or a far map before the real shot. Start after the old cut.
  - **A tiny tail:** a few frames of a second angle at a shot's end. End before it.
  - **A pop on the last frame:** someone vanishes one frame before the cut. End the shot's world time a hair early.
  - **A see-through actor:** haze or light washing a character into a ghost. Bring them closer to camera or out of the haze; check on a test still.
- Re-render only what changed: back up the timings, rebuild, move just the changed frames out, render, check again.

Since 3.45.0 the scanner also flags JITTER (the frame rocks back and forth for 4 frames or more), DUP (one frame repeated inside motion: a dropped or doubled frame) and LAZY (a shot held over 2.5 s with nothing moving). Each is a place to look; the watchdog's verdict needs each named as meant, or the cut goes back.

### 1b. Too small to see: measure it (motioncheck.mjs, every cut and the final)
A one-frame fault does not show on a sheet, a strip or a few spot frames, and a full-frame flash check misses a fault that changes only part of the picture. So numbers decide, never the eye alone:
```sh
node scripts/motioncheck.mjs film.mp4 --planned film.planned.json     # exit 2 = an unplanned fault
```
- **CADENCE:** a layer stepping on 2s, 3s or 4s (grain, a texture, an overlay, a stepped camera): every p-th frame changes 1.5x+ the others for 1 s or more. Reads as flicker on flat walls and judder in every move. Fix: every overlay layer changes every frame, or not at all. Ramayana Part 1 shipped its first cut with grain on 3s across the whole film; it passed the flash check, a 1 fps sheet and 12 spot frames.
- **REPEAT:** one frame shown twice in a moving shot (its change under 0.2x the shot's normal), often then a double jump. **POP:** 1-4 frames after a cut, part of the picture (1-60 %) changes 4x+ the shot's normal and stays: the set flashed before the cast. **FREEZE:** 3+ identical frames.
- Run it on the render before the overlay and on the final: a fault only in the final came from the edit or overlay; a fault in both came from the scene.
- **Planned moments carry their evidence** (`scripts/planned.mjs`, read by framegate, motioncheck, pathcheck, wobblecheck, rigidcheck and fit ghosts). Every exception says what was checked: `--planned "12.3=strike flash, frame strip checked"`, a planned.json of `{ "t": 12.3, "why": "..." }` (or `"from"`/`"to"` windows), or a planned.json of times with a `planned.why.txt` beside it covering each one, as a generator writes from the scene's own timing file (hit shakes, punches, flashes, cuts, caption cards). A bare time is refused, and so is a reason that only waves the flag through ("noise", "threshold edge", "looks fine"): a jitter is fixed, not listed. `node scripts/planned.mjs check film.planned.json` prints every window with its reason. Ramayana Part 1 (2026-12-10): a list of bare times could not tell a checked misread from a guess.
- **Overlay grain follows the picture** (`scripts/grainhold.mjs`). Grain that jumps to a new spot every frame is right on a move and reads as a frame kick on a near-still shot. Measure the base render (no grain) and let the overlay pick its grain offset per frame from the result:
  ```sh
  node scripts/grainhold.mjs base.mp4 --out grain.json [--lim 0.5] [--run 6]   # one grain frame per film frame; repeated = held
  ```
  The grain holds while the picture moves less than --lim (128-px units, 0.5 = about 4 px a frame at 1080 wide) for 6+ frames. Two exceptions are built in, both from motioncheck on Ramayana Part 1: identical frames mid-film keep the grain moving (held grain there is a FREEZE), and a still run that reaches the last frame (the end card) keeps it held (restarting it there is a REPEAT). Run motioncheck on the final after: no CADENCE, FREEZE or REPEAT from the grain. Wiring: guides/remotion.md.
- Every flag is looked at (before, flagged, after). A light change or pose swap on a strike word, a hit shake or a slow-motion hold is planned: put its second in `planned.json`. Everything else is a fix. Then watch the whole film once at real speed, full size.

### 1c. Zero tolerance: the tiniest jitter is fixed, then the big ones (maker's rule, 2026-12-09)
"Even the tiniest should be fixed, then again big ones need it too." Nothing is waved through as "under a pixel", "threshold edge" or "measurement noise" until it has been tested by rendering the same frames with the suspected cause removed. `planned.json` holds only moments made on purpose (a hit shake, a flash, a cut, a strike), never a jitter someone decided was small.
```sh
node scripts/pathcheck.mjs film.mp4 --planned film.planned.json              # the whole frame's path, to 0.1 px
node scripts/wobblecheck.mjs render.mp4 --planned film.planned.json          # each region alone: one object wobbling in a still frame
node scripts/wobblecheck.mjs film.mp4 --planned film.planned.json --skip 0.66-0.84   # the final, caption band skipped
```
- **Why both:** pathcheck fits ONE move to the whole frame at 240 px, so a stool in one corner can judder while the frame reads smooth. Ramayana Part 1 shipped twice with jitter the maker saw at once (0:38 kings' stools, 1:01, 1:11): both full-frame checks passed.
- **Anything on twos over a camera on ones is jitter on rigid things:** line boil (outline thickness), hatch or paper texture offsets, a texture stepping. Rigid sets and props hold still lines; a boil, if wanted at all, goes only on drawn cast and only on ones.
- **A card standing in a face flickers:** a cutout placed exactly on the plane of a step, wall or box face loses part of itself to that face on some frames and not others (Ramayana Part 1, 1:01: the lamp bases at y 6.0 sat in the dais step's front face at 6.0). Keep every card at least 0.1 m off any face.
- **Hard-edged flames do not flicker fast:** a scale flicker of 4-6 Hz on a solid cone reads as the prop jittering. Sway slowly (under 1 Hz) on ones, or use a soft, drawn flame.
- **Proof that still things stay still: the film without its characters** (maker's yes, 2026-12-09). On the finished film the tile check is a pointer, not a gate: it reads characters on twos, and two depths in one tile (a globe rim against space, a near leaf against far ones), as kicks. So render the film again at half size with the cast hidden (sets, props, light, camera only) and prove it:
  ```sh
  node scripts/rigidcheck.mjs nocast.mp4 --planned film.planned.json --out film.rigid.txt --looked "2.5,83.6"
  ```
  The camera path must have 0 unplanned breaks, nothing may step on twos (TILE-TWOS), and every tile-kick place is stepped through by eye (before, flagged, after) and named in `--looked` only once it is seen to move evenly. The delivery gate needs `film.rigid.txt` to say RIGID PASS. On Ramayana Part 1 this pass found lamp cards inside a step face, fire cones pulsing at 4-6 Hz and a map label running into the end title.
- **To judge a flag, test, don't argue:** render the same 8 frames with the suspected cause switched off and run the same check on both. The cause is proven when the flag goes away; only then is it fixed in the full render.
- **A path flag on the final: ask the source first** (`pathcheck.mjs --source`). Slow pushes and light changes mid-pan can fool the path fit. Before hunting a fault, compare every final frame with its own source-render frame:
  ```sh
  node scripts/pathcheck.mjs film.mp4 --source render.mp4 [--at 27.8,71.57] [--offset 0]   # default: every unplanned flag
  ```
  Source clean and the final-to-source offset drifting smoothly (no step of 0.15 px a frame, each reading the median of 5 frames, cuts and unreadable frames split out) prints "checker misread" with the numbers and a line ready for the planned list. A step in the offset is a REAL SLIP made after the render (overlay, grain, re-time, re-encode); the flag in the source too is a fault of the render. It also says when final and source cut on different frames. Ramayana Part 1: the 27.8 s and 71.4 s flags cost hours before this comparison proved both were misreads.
- **Code-drawn effects** (pixel, particles): nothing drawn outside the canvas; a one-shot is empty on its last frame; a loop's last-to-first step is no bigger than twice a normal step (and at least 12 px of change before it counts); the same seed draws the same frame; no hand jumps more than 30 px in one step unless that key is a planned snap; no freeze longer than 0.3 s. From pixelfx (MIT).

## 2. Picture against line (the story)
- Make 1-per-second sheets of the whole cut: `ffmpeg -i film.mp4 -vf "fps=1,scale=144:256,tile=12x12" sheet-%03d.jpg` (16:9: `scale=256:144`). One sheet holds 144 seconds; with `-frames:v 1` a longer film silently stops at 2:24, so let it write as many sheets as the film needs and read them all.
- **Where films break, looked at on purpose** (make-the-film, step 4): the first frame, the last frame, both sides of every cut, the fastest motion at full delivery size, and anything small that has to be read. A sharp still hides motion faults (doubled edges from too few motion-blur samples, smears, ghosting): judge fast moves on frames decoded from the delivered file, at full size, never on a still render. For each thing that bothers you, name what a viewer would miss or misread at that moment, change the part that causes it, and look at the same place again.
- **Two ways of making in one film** (a code layer and a Blender pass, a model clip beside a drawn shot): they differ in scale, edges and colour. Look at the frames on both sides of every place the means change.
- **Keep the first workprint** (the whole film end to end with its sound, at any quality) and compare each later pass with it at the same timecodes: a pass that is sharper but reads worse is not progress.
- Read every caption against its picture: is what we see true at this point of the story? Dead characters never come back; "alone" means alone; the place named is the place shown; one picture per line, in story order.
- A picture that contradicts its line is a fix, never "close enough". Tell the maker if the fix is a judgement call, as one question.

## 3. The finished file
```sh
node scripts/delivercheck.mjs film.mp4 --seconds <planned length>      # decodes to the end, right length, sound in sync, true peak after encoding
ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames,r_frame_rate,width,height:format=duration film.mp4
ffmpeg -i film.mp4 -af "silencedetect=n=-40dB:d=0.3" -f null -        # no silence over 0.3 s = no awkward pauses
ffmpeg -i film.mp4 -af "ebur128=framelog=quiet:peak=true" -f null -    # about -14 LUFS, true peak about -1 dBFS
node scripts/frames.mjs film.mp4 --sheet flags.jpg                     # again on the final: overlays and grading can add flashes
node scripts/pace.mjs film.mp4                                          # freezes, holds, silent motion
node scripts/qc.mjs film.mp4 --project <folder>                         # flashing, captions
```
- Frame count = the edit's frames; the right size and frame rate; the ending lands (title card or last line finished, not cut off).
- Measure the delivered file, not its sources: an AAC track peaks higher than the WAV it was made from, and a sound track a little shorter or later than the picture drifts every cue after it. `delivercheck.mjs` decodes every packet (`-xerror`), compares the picture with the planned length and the sound's start and end with the picture's, and measures true peak on the encoded sound.
- Every hold longer than 2.5 s must move (camera or cast); check it on the sheet.
- The picture itself: `node scripts/picturecheck.mjs film.mp4 --planned film.planned.json` (exit 2 = fault) flags DARK (0.5 s+ nearly black and empty: a cast that warped out), VOID (2 s+ flat top third: a missing sky), EDGE (black bars or a shake strip at an edge) and TINT (the whole frame's colour leaps and back inside one shot). Before render, `node scripts/picturecheck.mjs --fringe cutouts/` flags cutouts with a white halo inside the alpha edge. Look at every flag's frame; a meant blackout goes in `planned.json`.
- A second check for a frozen picture: `ffmpeg -i film.mp4 -vf "freezedetect=n=0.003:d=3" -map 0:v -f null -` lists every still stretch of 3 s or more. Pair it with silencedetect; a model watching the film misses most dead stretches, this filter does not.
- At every cut on frame N, look at frames N−1 and N. For a fast action that starts and ends between two sample frames, step through its own range.
- Watch the whole frame at 360 px wide as well as full size.
- Mark each check passed, failed or not run. A tool that is missing, or a render nobody saw, is "not run", never "passed".

From huashu-design (MIT); from OpenMotion (Apache-2.0)

## 4. Words and sound
- Every name said right (the project's `say.md`, made with `node scripts/say.mjs <project>`; listen to each name once the voice is made): if one is wrong, re-voice that one line with the same voice, spelled the way it sounds (Circe -> "Sir-see"), and splice it into its old slot, each piece padded to its exact length so nothing after it drifts. Check the voice length is unchanged. Captions keep the real spelling.
- Every big story beat has its sound (a god's thunder, a door, a splash), under the voice, never over it. Flashes stay under 3 a second.
- Names heard, not trusted: `node scripts/transcript.mjs film.mp4 script.txt` reads `say.md` and fails (`NAME "x" not heard`, exit 2) when a name the script uses is not heard near its place, by spelling or by its sound.
- Captions against the script: `node scripts/captions.mjs --check out.ass --script script.txt` fails (`CAPTION "x" shown as "y"`, exit 2) on any name or number missing or misspelt; other word differences are warnings.
- Bands: `node scripts/bandcheck.mjs film.mp4 [--watermark "@name"]` fails when the watermark is not read in its band every 5 s (`channel.json` "watermark", "watermarkBand"; no OCR is a fail, never a pass) or the caption band goes soft against the picture at its edges (CAPTIONBAND).

## 5. Hand-over
Show the maker the film with a plain list: what the audit found, what was fixed, the numbers (frames, longest silence, loudness), what you checked and what you could not, and any judgement call as one question. Most assistants cannot hear: the numbers show that cues land and levels are safe, never whether an impact feels right or one sound buries another. If nobody listened, say the balance and feel are unheard. A "no" reopens that part; run the audit again after the fix.

## Full shot-by-shot checklist
Also run `guides/qa-checklist.md`: every real flaw from three finished explainers, the OK / WEAK / WRONG table, and the package steps (title, cover, description, posting).

## The gate that refuses

frames.mjs shows places to look. The gate that stops delivery is `framegate.mjs`: `audit` runs on the delivered file inside qc.mjs (an unplanned skip, flash or strobe fails), `edl` refuses an edit list whose pieces cross a source cut or last under 0.4 s (and watch.mjs will not start a render on it), and `handover` must pass before a video is sent, printing which checks ran with their numbers.
