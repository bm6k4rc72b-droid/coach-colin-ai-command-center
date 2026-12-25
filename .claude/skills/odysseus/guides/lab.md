# The Lab: professor mode

Someone drops a link or a file of something spectacular and asks how it was made, or to make it, or to make it better. The Lab studies it the way a scientist would: measure first, then guess with the evidence written down, then test our version against the reference, number by number. Web pages, site animations and one moving element copied exactly are not for the Lab: `scripts/framestudy.mjs` studies those frame by frame (`guides/frame-study.md`; say so in one line).

`node scripts/lab.mjs <link | video | image | folder of frames> [--from s --to s] [--out folder]`

## 1. Observe: measure, never describe from memory

Before measuring one shot closely, know how every shot was made: `node scripts/rea.mjs <reference>` (the method per shot, the caption and sticker layer, the sound and what each effect lands on, the key frames; `guides/remake.md`, section 1). Then measure the shots that matter here.

It runs `brain.mjs study` (shots, cuts, words, loudness, palette, study.md), then measures each shot to the frame. All of it goes into `lab/measures.json` and a table in `lab/LAB.md`.

| What | How it is measured | Unit |
|---|---|---|
| Camera move | `pathcheck.mjs --trace`: x, y and zoom every frame to a tenth of a pixel. The curve is in `motion.json` and drawn in `motion.png` | px of the full frame a frame |
| Move class | hold (median under 0.15 px), linear (speed varies under 20 %), ease-in, ease-out, ease-in-out (the mean speed of each third), overshoot-spring (runs back past the end), shake (reverses often, goes nowhere) | class |
| Direction | the camera goes the opposite way to the picture; a zoom bigger than any pan is a push in or a pull out | degrees, 0 = right, 90 = down |
| Layers | each shot is split into phases: a designed page (one flat colour over 30 % of the frame) or a full-frame picture. On a page, the static background and the regions that change are found, and each region is block-matched on its own texture: a card that slides (with its curve and overshoot), one that scales into or out of the full-frame picture, or text and pictograms that change in place. It is a CAMERA move only in a full-frame picture; a designed page gets no lighting, vignette or depth-of-field read | region box in % of the frame, px |
| One-frame breaks | pathcheck's STOP, JUMP and KICK in the shot | count |
| Grade | contrast (luma spread), colour strength, black point (1st percentile), white point (99th) | 0-255 |
| Grain | the median of what a 3x3 blur takes out, on a full-size centre crop | levels |
| Vignette | corner brightness over centre brightness | ratio |
| Depth of field | centre sharpness over edge sharpness | ratio |
| Key light | the brightest side, if it is at least 6 % brighter | side |
| Palette | 5 colours by share, from that shot's frame | hex |
| Text on screen | `ocr.mjs` at 2 samples a second (`--text-fps`): each word run's on and off time, size, place, and whether it slides or cuts in and out | % of the height, % of the frame |
| Sound | onsets to the sample (5 ms windows, then the first sample over the floor), each a hit, whoosh, riser, music beat or voice, with its offset to the nearest cut | ms and frames |

A still gets the picture measures on its one frame. A folder of frames is joined into a clip at `--fps` (30) first.

## 2. Hypothesise: every claim tagged

For each shot, LAB.md lists how it was probably made: the technique, the measured evidence, **DATA** (the number says it) or **GUESS** (the numbers allow more than one way, and the test decides), the tool, and Odysseus's own free tool for that department. Tools go by family first: on-screen text and captions to kinetic-reel or hyperframes (Odysseus: `captions.mjs`), layout motion graphics to hyperframes, motion-doctrine, openmotion-director (an original film) or openmotion-recreate ("make it like this"; the plain openmotion skill is only the cloud connector), camera moves and lenses to the blender skills, the grade to `guides/colour.md`, sounds to sound-effects; anything else is a `toolbox.mjs pick`. A skill made for one character or one reel format (diy-reel-rules, reel-gates) is never picked for a generic technique. Megamind is asked first: a technique that passed a test before goes to the top, marked "worked before", and the faults Megamind remembers for these techniques are listed.

## 3. Experiment: our attempt against the reference

`node scripts/lab.mjs test <lab folder> <shot n> <attempt.mp4>` measures the attempt the same way and prints each measure beside the reference, the gap, the tolerance and pass or MISS. An attempt with as many shots as the reference is a whole recreation (its shot n is used); otherwise the attempt is the shot. Exit 2 on any miss. A measure that could not run (no OCR model) is UNCHECKED, never a pass.

The tolerances are one table at the top of `scripts/lab.mjs`; where brain.mjs compare already has one (length, palette), the Lab uses it.

**Three misses on one shot: change the approach.** Another technique from LAB.md, another tool, a wider or simpler shot. Never a fourth reword of the same one.

## 4. Exceed: match or better

`node scripts/lab.mjs better <lab folder>` writes `BETTER.md` and `targets.json`: for every measure, the reference value (match) and, where it helps, a target that beats it: a clean camera path where the reference breaks or wobbles, a sound hit on the frame of its cut where the reference lands a few frames off, shadows and highlights kept where it crushes or clips, text big enough for a phone. The known faults from Megamind are listed to avoid. The maker picks per measure: `--pick "2.hits=better,all=match"`; `lab.mjs test` checks the picked target.

## 5. Plan and execute

`node scripts/lab.mjs plan <lab folder> --project <folder>` writes `PLAN.md`: the hardest shot first (the pilot: if it cannot pass, nothing else is worth starting), the project's road (`project.mjs road`), each shot's technique, tool, measures to hit and test command, and the price of any paid tool from `spend.mjs --price` (stated, never spent). Execution is the normal road, `agents.mjs go`, so every gate still applies.

## 6. Learn, through the watchdog

What the Lab learns goes into Megamind's tray, never straight into memory (`node scripts/megamind.mjs tray`): study -shows-> technique -made_with-> tool at research, technique -worked_in or failed_in-> result at make, and the techniques the plan uses. `plan --project` moves the waiting items to that project, and the watchdog's yes on research and make commits them. When the film's package is approved, its score joins every technique it used (`megamind.mjs ladder`), so the next spectacular reference starts from what worked.

## Limits

- Classes come from thresholds, not a model: a move under about 4 frames reads as a hold, and a cut the study misses makes one shot of two.
- Grain, vignette, depth of field and key light read one frame per shot: a bright object reads like a light, and texture reads like grain. They are marked GUESS where that matters.
- Text timing is as fine as the OCR sampling (2 a second by default: +-0.25 s).
- Sound kinds are read from attack time and the share above 4 kHz; a voice onset under a sibilant can read as a whoosh. The test checks timing, and shows a different kind without failing it.
