# pixelcore: lit pixel art made in code (stills, loops, small games, character sheets)

**Use it for** any pixel style that has to move or be played: a seamless pixel loop for a Short, a parallax scene that lights its windows at dusk, a pixel-game explainer whose level actually plays, a creature or hero with a model sheet and walk and idle loops, a pixel poster or menu screen. Every frame is drawn by a small WebGL2 engine that computes the light (key, lamps, cast and contact shadows, haze, reflections, glow) and then snaps the lit frame to a chosen palette, so the light is never painted in and nothing is drawn from a sprite sheet. **Not for** vector, 3D or photoreal looks, or a one-off pixel picture where an image prompt from the library is enough.

**Licence and install.** pixelcore is free and open source (MIT, github.com/xikhar/pixelcore). Install it as a skill next to Odysseus: `npx skills add xikhar/pixelcore -g`, or copy its `skills/pixelcore/` folder into the agents' skills folder. It needs Node 22 or newer, Chrome or Chromium, and ffmpeg for MP4 and GIF; nothing else to install. `node <skills>/pixelcore/scripts/selftest.mjs` checks the machine. After installing, `node scripts/toolbox.mjs scan` files it under the make department.

**How it runs.** `new-project.mjs --kind still|loop|film|game|character|ui --size WxH` writes a first page for the deliverable. The plan is one row per visible thing (its plane, shape, form, material, light and motion, in fractions of the frame); the first page shows it as a first lit frame. `round.mjs` runs timed look rounds: the frame with close-up crops, measures, what is still open and the next step. `record.mjs` steps the page frame by frame into an MP4 or GIF with scripted input and sound, and says whether a loop's seam is clean. Everything runs on this computer: a local preview server and a headless Chrome, no account and no credits.

## Method inside an Odysseus project

1. **Pick the style first, then the tool.** `find.mjs` and the style's video plan (`data/video/*.txt`: one action, what must show, what to avoid) set the brief; pixelcore is how it gets made. Paste the style's look line and palette into its plan.
2. **Size for the platform.** A Short is `--size 270x480` (scaled up by whole numbers to 1080x1920, so pixels stay square); a 16:9 film `480x270`. Never scale by a fraction.
3. **Write the spec before any code.** Open it with a light story in one sentence: where light enters, its one or two colours, what stays dark, what moves, and whether sky shows. Then one row per visible thing: plane, shape, form, material, light, motion. Ask: would I write this exact spec for any similar prompt? If yes, push the shapes, materials, palette and motion toward this subject's own world. From pixelcore (MIT).
4. **One finished frame before any motion**, beside the reference, as for every look (`lookgate.mjs test`).
5. **Record, then finish like any film.** `record.mjs` writes the clip; then the usual sound, captions, `frames.mjs`, `review.mjs` and the audit. Give the record's seam verdict to the loop check.
6. **A game is a film too.** For a pixel-game explainer, script the input (`--hold right`, scripted pads) so the level plays the same on every render, and record that.

## Pixel numbers for any pixel film or picture

From pixelcore (MIT). These hold whether the frames come from pixelcore, a pixel editor or code.

- **Size from the smallest thing that must read.** Floors: a pattern cell or ridge 3 px, a figure that acts about 14 px, a game hero about 24 px. The short side must be at least the floor divided by that thing's share of the frame (a 3 px cell spanning a fiftieth of the short side needs 150 px or more). Then take the smallest size that still scales by a whole number: for a 1080 output, 180, 216, 270, 360 or 540 px. "Retro" or "chunky" means a smaller canvas (320x180), not fewer colours or outlines.
- **Palette.** 24 to 96 colours. Each material gets a ramp of 4 to 10 steps; darks drift cooler and lights warmer, and all ramps share one near-black. Shade by whole steps, never blends. An accent reads when it is 40 degrees or more of hue from the main light.
- **Clusters.** Marks are 2 px or more. Lone pixels stay under 1% of the frame (stars, sparks and glints excepted). A 1 px line only when it is unbroken. No outline round every object; no dark rim with a light centre on every shape.
- **Planes.** A near frame of 10 to 20% in 2 or 3 tones, darker than anything it frames. All detail and contrast sit in the middle plane. Haze of about 24, 48 and 70% on the three planes behind. About 70% calm and 30% detail, and calm is never empty. The darkest plane covers 40% or less.
- **Motion.** Whole pixels only: move the figure's root, round it once, and keep parts at whole offsets. At an 18 px figure a breath bob is 1 px (2 px reads as a hop). Things swaying in the background move about 1.5 px typically and 3.5 px at most; under 1 px reads as still. A living thing is never still for more than 20 frames at 60 fps (a third of a second). Per frame, the outline grows by at most 4 px in width and 3 px in height. A turn takes about 7 frames at 60 fps. A blink lasts 100 ms every 3 to 6 s. A strike is 2 frames of wind-up, 4 active and about 10 of recovery. A hit freeze is 6 frames for a heavy hit, 20 for a kill.
- **Light that moves.** Flicker the flame's own pixels and keep its cast light steady: within ±5% if smooth, or stepped a few times a second within ±10%. A flicker on a big wall boils the whole frame through the palette.
- **Boil.** At rest, at most 1% of the main plane's pixels change colour in a quarter of a second, and at most 0.2% of the background.

## Pitfalls

Scaling by a fraction (blurred, uneven pixels: scale by 2, 3 or 4); light painted into the colours (let the engine light it, then snap to the palette); a loop whose first and last frames differ (read the seam verdict); spending the whole budget on the first surface (the round clock says CAPTURE NOW at about 80 %: capture then). A GIF at 15 or 30 fps (GIF timing counts hundredths of a second, so those rates hold frames unevenly: use 20, 25 or 50); grain, scanlines, a CRT filter, a vignette or colour fringing laid over pixel art the style did not ask for; encoding before the whole-number upscale (the phone colour format smears single pixels; after a 3x or larger upscale it is harmless); a one-time event in a seamless loop, such as lights coming on, that snaps back at the seam (see `guides/numbers.md`). From pixelcore (MIT).

## Styles it makes best

`pixel-art`, `pixel-game-explainer`, `pixel-dither-light`, `dithered-pixel-illustration`, `8-bit-pixel-nes`, `snes-rpg-village`, `arcade-fighter-sprites`, `pixel-farming`, `zelda-style-16-bit-overworld`, `undertale-minimal-pixel`, `celeste-mountain-pixel`, `dead-cells-pixel-action`, `nes-godzilla`.

For the pixel science explainer look (360x640 ×3, a 22-level Bayer-dithered finish, captions on a fixed layer, chiptune sounds in code), see `guides/style-kits.md`.
