# Three.js films: checking the look, and a path traced pass

Two tools for any film page that sets `window.film` (heart, terrainviewer, ocean, livefilm.js shells, your own):

- `scripts/worldcheck.mjs` looks at the film the way an art director would and flags what can be measured.
- `scripts/pathtrace.mjs` re-renders every frame with real light transport (soft shadows, bounce light, glass).

Both find the film's three.js renderer, scene and camera on their own through `scripts/threehook.mjs`, which
watches `renderer.render` on the page and in every scene iframe. A film needs no changes for either tool.

## worldcheck: is the picture well made?

```
node scripts/worldcheck.mjs check "<film.html>" [--views 3] [--at 1,3,5] [--preset misty-pines] [--refs <folder>] [--strict]
node scripts/worldcheck.mjs presets [<name>] [--json]
node scripts/worldcheck.mjs test
```

`check` opens the film, draws it at fixed times (10, 50 and 90% by default, or `--at`), and at each time also
orbits the camera to `--views - 1` more fixed angles around the subject. It writes `worldcheck/shots/*.png`,
`worldcheck/sheet.jpg` (rows are times, columns are views) and `worldcheck/report.json` beside the film, prints a
table, and ends with a plain verdict: `PASS`, `LOOK` (worth a look, not broken) or `FAIL`. With `--strict` a
LOOK also exits 2. Render with `FILM_GPU=1` for speed; it works in software GL too.

What it measures in the film's own views (the orbit views are shown on the sheet, never judged, because they are
drawn without the film's post effects and page-set uniforms):

| Check | Flags when | Level |
|---|---|---|
| blank | the frame is one flat value (std < 0.025) | FAIL |
| flat lighting | contrast (luma std) < 0.09, or p5-p95 range < 0.28 | LOOK |
| clipped / crushed | > 6% of pixels above 0.985, or > 12% below 0.02 (a chosen black background is allowed) | LOOK |
| saturation | mean saturation > 0.68 | LOOK |
| empty frame | fewer than 30% of 16x9 cells hold any detail | LOOK |
| banding | > 12% of long smooth runs step in coherent 1-3 level bands (dithered skies pass) | LOOK |
| one colour | > 88% of the chroma in one 60 degree hue arc, or uniform green | LOOK |
| no depth | near and far thirds of a depth render (or subject and background) differ by < 0.035 in luma | LOOK |
| floating | a mesh hangs above the ground under it by > max(1% of the scene, 8% of its size) | LOOK |
| z-fighting | two flat opaque meshes share a plane and overlap | LOOK |
| flicker | three renders of the same time differ by > 0.05% of pixels (> 0.5% fails) | LOOK/FAIL |
| seek | drawing an earlier time again gives a different picture | FAIL |

`--preset <name>` adds the preset's measured bands (brightness for its time of day, contrast, saturation around
its palette, warm or cool light) to the judgement. `--refs <folder>` compares brightness, contrast, saturation
and warmth with real reference photos you chose.

`presets` lists 20 art directions taken from world-taste (golden-coast, misty-pines, desert-sunset, neon-rain,
kyoto-blue-hour, ...): sun and sky colours, fog density, palette, lens, and the three.js numbers to set
(`toneMappingExposure`, `FogExp2`, camera `fov` from the lens). `--json` prints them for a film tool to read.

Found on the three film tools (1920 or 960 wide, FILM_GPU=1): heart PASS in 7 s, terrainviewer PASS in 13 s
(flicker 0.048%, just under the line), ocean PASS in 10 s. terrainviewer with `--preset alpine-valley` gives a
LOOK: the sky-heavy frame reads cool against a warm-sun preset.

Limits: shapes moved on the GPU (displaced terrain, ocean waves, skinned characters) are measured at their CPU
shape, so floating and depth are approximate there; z-fighting finds axis-aligned planes only; warmth is a mean
of red minus blue.

## pathtrace: the slow, photoreal pass

```
node scripts/pathtrace.mjs wrap "<film.html>" [--samples 64] [--bounces 5] [--tiles 2] [--out <file>]
node scripts/pathtrace.mjs compare "<film.html>" [--at 2] [--samples 64] [--out <folder>]
node scripts/pathtrace.mjs test
```

`wrap` writes `<film>-pathtrace.html` beside the film: its `film.draw(t)` draws the frame as before, then path
traces the film's own scene and camera with `--samples` samples a pixel and holds that picture until the next
draw. Record it with `render.mjs` like any film (it prints the command). `compare` draws one time both ways and
writes `raster.png`, `pathtrace.png` and `compare.jpg` with the times.

A film tool opts in with one line:

```js
import { addPathtrace } from './pathtrace.mjs';
if (args.pathtrace) html = addPathtrace(html, { samples: +args.pathtrace });   // --pathtrace 64
```

What traces well: MeshStandardMaterial and MeshPhysicalMaterial (maps, roughness, metalness, transmission and
ior for glass, emissive), directional, point, spot and rect area lights, the scene background, and an
environment (a PMREM environment such as RoomEnvironment is baked to a cube map once for the tracer). What does
not: ShaderMaterial (water, displaced terrain: traced as plain white shapes), points, lines, sprites, DOM
overlays and a second view in a corner of the canvas. So the heart film and product, room or still-life scenes
gain the most; ocean and terrainviewer are not for this pass.

Speed on an RTX 4090 Laptop (FILM_GPU=1), heart film at 1280x720, 5 bounces: the first frame compiles the
tracer's shader once, about 95 to 100 s; after that a frame takes about 0.6 s at 64 samples and 1.5 s at 256
(the raster frame takes 0.05 s). The whole 4 s heart film (96 frames, 64 samples) rendered in 158 s against 16 s
raster. Seeking backwards replays the film's clock, so the first frame drawn after a backward jump is slower.
Software GL works (the self-test traces a small scene in 40 s) but use a graphics card for films.

Built from three-gpu-pathtracer 0.0.23 and three-mesh-bvh 0.8.3 (both MIT; 121 files, 390 KB, largest 17 KB, in
`vendor/pathtrace`, see its NOTICES.md). 0.0.23 is the last version whose WebGL path tracer runs on the bundled
three r170; later versions need r180 or WebGPU. Two settings differ from the library's defaults: the Sobol
sampler instead of the stratified one (the stratified one left a fixed blue-noise maze that never converged),
and stable noise, so the same t always gives the same picture.
