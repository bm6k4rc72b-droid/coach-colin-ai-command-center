# Scale journeys: how big things really are

A scale journey lays things side by side from small to huge (a grain of sand to a mountain, an asteroid to the observable universe) and moves the camera out past them. It suits "what if", size comparison and space explainers, Shorts and long form alike. The viewer never sees a size alone: each new thing appears beside the one they just saw.

For space, `node scripts/scale.mjs make --out <folder>` draws the whole cosmic journey from a checked table of real objects (asteroids to the observable universe) and `scale.mjs compare earth jupiter` gives a ratio to quote. For any other topic, or your own list, plan it with `node scripts/ladder.mjs plan <list>`: one row per thing (name, size with its unit, source link). It sorts the list, times the zooms, writes `scale-plan.md` and lists what to fix. `ladder.mjs check <list>` refuses (exit 2) a size with no source, a step too wide to feel and two things too close in size to tell apart.

## The ladder

- **One step at a time.** Each thing sits next to the one before it. A step of 2 to 12 times feels like a step. Wider than about 12 times, the viewer loses the thread: add something in between (a bus between a person and a stadium). Under about 1.15 times, the two read as the same size: cut one, or say why both matter.
- **Start where the viewer lives.** Open on something they know by touch (a hand, a house, a city). From there the scale grows out of the familiar.
- **Name the turn.** Mark the moments the scale changes kind (things you can hold, things you walk across, planets, stars, galaxies). A beat of text or a sound change there gives the long zoom a shape.

## The camera

- **Zoom in log space.** Move the camera so the view grows by the same ratio every frame. Then going from 490 m to 900 m takes the same time as going from 10 to 93 billion light-years, and every step feels the same. `ladder.mjs zoom <from> <to> --seconds 4` prints the frame width per frame, eased at both ends.
- **Time by the log of the ratio.** In the plan, a 10x step gets about twice the screen time of a 3x step, not three times as much. Each thing also holds still long enough to be read (1.5 s by default, `--hold`).
- **Keep huge ranges sharp in code films.** Across many powers of ten, 32-bit floats jitter. Keep positions in 64-bit numbers relative to the camera, and hand the graphics card screen positions, not raw metres. In three.js: one scene per order of magnitude, or move the world, not the camera.

## Comparing two things

- **Side by side at true scale**, with the ratio across and the ratio of volume (the cube): "109 times as wide, 1.3 million times the volume". `ladder.mjs compare Earth Sun --list list.csv` gives both.
- **When one is too small to see**, draw it as a point with a label and show it again in a magnifier inset. The script says when: under 2 pixels tall with the larger filling the frame height.

## Words and numbers

- **Explain every unfamiliar unit** in an everyday one the first time it appears: an astronomical unit with its kilometres, a light-year as the distance light travels in a year. `ladder.mjs` says each size in the largest yardstick it holds a sensible number of (people, football pitches, Everests, Earths, the distance to the Moon, Suns, the distance to the Sun).
- **Every size has a source** (facts.md, DATA or GUESS). Some sizes are argued over (the largest stars, the biggest structures): say "about", give the range or name the estimate, never a false exact number.
- **Real surfaces where they exist, honest art where they don't.** Planets and moons have real spacecraft maps (NASA, USGS and JPL are public domain; Solar System Scope's maps are CC BY 4.0 and need a credit). Nebulae, black holes and galaxies drawn in code are interpretations: say so in the description.

## Sound that grows

Let the music grow with the size: a quiet pad at the start, then a low bass, then movement (arpeggios), then voices and strings, then drums and bells at the largest things. Add one layer at each named turn of the ladder rather than a constant swell, so the ear hears the scale change too. Keep the voice on top (guides/sound.md).

## Checks before showing it

- `ladder.mjs check` passes: every size sourced, no unfelt jumps, no near-duplicates.
- Pause on any comparison frame and measure: the two things' on-screen heights have the true ratio (or the smaller is a point with an inset).
- Captions stay on a fixed layer above the zoom and never scale with the world (guides/captions.md).
- The zoom has no jumps: run the motion check on the render (guides/numbers.md).
