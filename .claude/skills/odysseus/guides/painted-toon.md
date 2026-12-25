# Painted 3D toon, all in code: the what-if Short

A look for what-if Shorts drawn entirely in three.js: no AI pictures, no Blender. It came from a creator's
prompt the maker pasted on 20 Dec 2026; the post's view numbers were the poster's own claim and were not
checked, so no pace number here is taken from it. These are our own words. Status: one test exists (a 5 s
clip, "What if the Moon fell into your ice-cream cone?"); the look waits for the maker's pick, so there is no
style entry yet.

Read `guides/flight.md` (motion layers, sets that look expensive, first frame), `guides/three-quality.md`
(worldcheck: empty frame, no depth, floating) and `guides/no-slop.md` first. This guide adds only what they
do not hold.

## The order

1. The shot list (the plan below), checked with `toon.mjs plan`, then the maker's yes.
2. The character sheet.
3. ONE hero frame, taken through three harsh rounds: render, list every fault you can see, fix, render again.
4. Only then the scenes.

## The look, and how each part is drawn

| Part | Rule | How, in three.js |
|---|---|---|
| Shading | Three steps: shadow, middle, light. Never a smooth ramp. | In the fragment shader, two `smoothstep` edges on `dot(normal, light)`; add brush noise to that dot before the steps, so the edges wander like a brush. |
| Shadow colour | Shadows carry a colour: plum on warm skin, blue in a cold scene. Never grey, never black. | Shadow = base colour times a tint, not base times a grey. One tint per material. |
| Lines | Thick round the outside of a figure, thin inside it, none far away. | A hull: the same mesh, back faces only, pushed out along the normal. Width is a share of the distance to the camera, so it holds on screen, and fades to zero with distance. Every body part writes stencil 1; the thick hull is drawn only where the stencil is not 1, so it can never land inside the figure. A second, thin hull is drawn everywhere. |
| Painted detail | Brush strokes, cloth weave, knit, dirt, waffle, craters: painted in the shader. | Value noise in the object's own space (it sticks to the object when it moves), long in one direction for strokes; dirt is noise weighted to the hem and the ground. |
| Colour script | One per scene: sky, haze, shadow tints, rim, and two or three accents. | Constants at the top of the file; every material reads them. Fog mixes everything toward the haze colour. |
| Depth | A blurred thing in front, the subject, a deep background, in every shot. | The front thing is drawn in its own pass at half size, blurred in two passes and laid over the picture. The far city is instanced boxes with windows painted from world position. |
| Crowd | Many small figures, each with its own colour and beat. | One merged figure in an `InstancedMesh`, with `instanceColor`; the matrices are rewritten each frame. |
| Contact | Nothing floats. | A soft dark-blue disc under every figure and prop, on the ground. |
| Shapes | No raw ball, pipe or box may show. | Push every primitive into a shape (a taper, a jaw, a hem that waves); limbs are tapered tubes along a curve. |
| Faces | The face changes with the beat. | Drawn shapes on the head (eyes, lids, brows, three mouths) switched and scaled by the plan. |

## Pace and impact

- A new framing every 1 to 2 s, and never the same size and angle twice running.
- The first shot is the hook: the most impossible image, on screen in the first 2 s.
- Each later shot is bigger, closer or stranger than the one before.
- An impact is a flash of 2 or 3 frames, a shake that starts on the flash and fades (`guides/camera.md` has
  the numbers) and a short hold right after the flash. Every hit has its own shake and its own hold. Never more
  than 3 flashes in a second.
- The part that must be read (the face and the action) stays clear of the bottom 20% of the frame (captions)
  and of the right edge (we use the last 10%, where the buttons sit). A coat or legs may run off the bottom.

## The plan and its checks

The shot list is a small JSON file; the film page reads the same file, so what is checked is what is drawn.

```json
{ "fps": 24, "seconds": 5,
  "shots": [ { "from": 0, "size": "wide", "angle": "low front", "step": "hook", "fg": "washing line",
               "subject": "girl and cone under the Moon", "bg": "roofs, crowd, sky", "box": [0.2, 0.12, 0.78, 0.74],
               "boxed": "her face, the raised cone and the Moon" } ],
  "faces": [ { "from": 0, "face": "wonder" } ],
  "flashes": [ { "from": 76, "frames": 2 } ],
  "shake": [ { "from": 76, "frames": 14 } ], "hold": [ { "from": 78, "frames": 6 } ] }
```

`from` is a frame number. `step` is `hook` for the first shot, then `bigger`, `closer` or `stranger`. `box` is
drawn round the part that must be read, the face and the action, not the whole body (in a medium or close
shot the body runs off the bottom, and that is fine): its left, top, right and bottom as shares of the frame.
`boxed` says in words what the box is round. The box is your own estimate from the hero frame; the check
reads the numbers as typed and does not measure the picture, so look at the sheet with the box in mind.
`shake` and `hold` are lists with one entry per flash (with one hit, a single object also works): the shake
starts on its flash, the hold starts within a quarter second of the flash ending and lasts under half a second.

```
node scripts/toon.mjs plan shots.json      # before anything is drawn
node scripts/toon.mjs film clip.mp4        # the rendered clip
node scripts/toon.mjs test
```

`plan` refuses: a shot over 2 s or under 1 s, the same framing twice running, a first shot that is not the
hook, a later shot with no step, nothing in front, a box with no `boxed` words, a box in the bottom 20% or on the right edge, a face
that never changes or is held over 2 s, a flash that is not 2 or 3 frames, more than 3 flashes in a second, a
flash with no shake starting on it, or no short hold right after it (each flash is checked on its own). Its PASS
line says the safe area holds for the boxes as typed, not measured.

`film` measures the file itself: every flash and its length, more than 3 flashes in a second, every hard cut
(also one hidden under a flash) and any shot over 2 s or under 1 s, and the colour of the shadows (it fails when
over 40% of the darkest third of the picture is grey, or black).

It does not measure line widths, raw shapes, floating, depth or faces in the picture. For those: the hero
frame's three rounds by eye, `worldcheck.mjs` (floating, depth, empty frame), `flight.mjs` (moving frames) and
`framegate.mjs audit` on the final file.

## Refuse the frame if

Raw balls and pipes show. The lines are one width. The background is empty. The faces never change. Anything
floats or pops in. The shadows are grey.
