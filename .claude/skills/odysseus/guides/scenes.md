# Code-made scenes: planets, maps, oceans, flocks, science and live pages

**Use it for** a film or an interactive page made entirely in code from a plain request: "an interactive video of the sun over my street", "Troy's voyage by sea", "a murmuration", "why the moon turns blue", "explain how an LLM works". Every scene here is built from an open-source repo bundled in `vendor/`, runs offline inside Odysseus, and costs nothing.

## Start here: the kit

`scripts/kit.mjs` is the front door. It reads the catalogue in `data/kit.json` (one entry per scene) and answers plain requests:

- `node scripts/kit.mjs find "an interactive glacier"` ranks the scenes that fit, with the exact command, what it makes, whether it has live settings, and its limits. Requests nothing fits (a cake recipe, a tax return) get nothing, never a forced guess.
- `node scripts/kit.mjs make <id> --out <folder>` runs it with sensible defaults; `--<input> <value>` fills any input, and flags after `--` go to the tool itself.
- `node scripts/kit.mjs interactive <folder>` writes a player page: the film on the left, play, scrub, loop, speed and full screen below, and live sliders built from the scene's own settings.
  - `--export yes` makes one self-contained file that opens by double-click.
  - `--serve yes` opens it on a local address.
  A plain page opened from disk cannot load its modules; the player says so instead of showing a blank film.
- `node scripts/kit.mjs check` confirms every command and flag in the catalogue still matches the real tool. Run it after changing a tool.

Every scene page keeps one contract: `window.film = { seconds, ready, draw(t), params, set() }`. `draw(t)` is deterministic and seekable, so `scripts/render.mjs` films it frame by frame and a jump back gives the same picture. `params` lists 3 to 6 live settings; `set({...})` changes them and redraws. Large sizes and WebGL-heavy scenes render faster with `FILM_GPU=1`.

## What is in the kit

| Ask for | Tool | Built from |
|---|---|---|
| A planet turning (earth, desert, ice, lava, gas giant, moon) | `planet.mjs` | dgreenheck/threejs-procedural-planets |
| Real data on a globe or chart (quakes, CO2, aurora, temperature stripes) | `earthdata.mjs` | EarthLive, HotEARTH |
| Sun position, shadows over a day, sunrise and golden hour, a Sun lamp for Blender or three.js | `sun.mjs` | klausbrunner/solarpositioning (NREL SPA) |
| A glacier growing or melting with the climate | `glacier.mjs` | OGGM |
| Rivers carving a landscape; a live terrain to orbit, fly over or see as a planet | `terrain.mjs rivers`, `terrainviewer.mjs` | landlab, ZyFou/ProceduralTerrains |
| A real place as voxels or a fly-over, with its coast and trees | `osm.mjs voxel`, `osm.mjs flyover` | warsaw-vibe-voxel |
| A sea journey on real shipping lanes, or a road trip | `route.mjs` | triptrail (marnet) |
| A battle on real terrain with units, arrows and dates | `battle.mjs` | battle-of-hong-kong-1941 |
| The size of things, a moon to a black hole | `scale.mjs` | size-of-space |
| An ocean at any time of day, a storm, under the water | `ocean.mjs` | abyssal-ocean |
| Starlings, birds, fish, insects, crowds, particle life | `flock.mjs` | murmuration, 3d-life-sim |
| A koi pond or any interactive three.js page filmed exactly | `scene.mjs` | koi-pond-garden |
| An A380 at the gate, taking off or in cutaway | `airliner.mjs` | entity/pla.ne |
| Creatures evolving in a tide pool | `tidepool.mjs` | V1999B/tidepool |
| A medieval kingdom living out its history | `kingdom.mjs` | emollick/annals-kingdom |
| A beating heart under a scanner | `heart.mjs` | carolinacherry/cardia-survey |
| A knitted island knitting itself | `yarn.mjs` | krisyangdev/yarn-world |
| How an LLM works (tokens, attention, precision, sampling) | `llmatlas.mjs` | engineering87/llm-atlas |
| Optimisers rolling over famous loss surfaces | `losslands.mjs` | hematteo/atlas-of-loss-surfaces |
| The moon's colour through cloud droplets (Mie scattering) | `mie.mjs` | bsumlin/PyMieScatt |
| A portrait or a black hole in ASCII | `ascii.mjs` | ascii-portrait, SiddDevZ/horizon |
| A picture revealed photon by photon | `blinkreveal.mjs` | Picasso blink demo |
| A typewriter typing a title, with key sounds | `typewriter.mjs` | platen |
| A visualiser that hits on the song's beats | `audioviz.mjs` | 7g3n/phase-viz |
| Interface sounds (clicks, toggles, chimes) on cue | `foley.mjs` | eakbulut/foley |
| A house or set from a floor plan: walk-through, dollhouse orbit, top view, corner shot (`guides/3d-recipes.md`) | `room.mjs`, `rig3d.mjs` | laanlabs/openPlan3D, viettranx/3dviz-pro-max (ideas) |
| A machine cutaway or exploded view with timed labels and flow arrows (`guides/cutaway.md`) | `cutaway.mjs` | wheresryan22/anatomy (ideas) |
| Volumetric clouds, a sky timelapse or a flight through clouds, from a real day's weather if wanted (`guides/clouds.md`) | `clouds.mjs` | lovisdotio/cloud-lab (ideas) |
| A look check of any three.js film: sheet, verdict, 20 art directions (`guides/three-quality.md`) | `worldcheck.mjs` | StarKnightt/world-taste |
| A photoreal path traced pass on a three.js film (`guides/three-quality.md`) | `pathtrace.mjs` | gkjohnson/three-gpu-pathtracer |

Each vendor folder keeps its licence and a `SOURCE.md` with the pinned commit, what was left out, and why.

## Honest limits

- **Science scenes are checked against their sources.**
  - `sun.mjs` matches the NREL SPA example to 0.001°.
  - `mie.mjs` matches PyMieScatt to about 13 digits and uses the official CIE colour tables.
  - `losslands.mjs` checks every surface's minima.
  - Even so, a film simplifies: label it as an illustration when it stands in for real footage.
- **Made-up worlds are made up.** Planets, terrain, the kingdom, the tide pool and the yarn island are invented; they are not real places or real data.
- **Data terms differ.**
  - EarthLive feeds: quakes, CO2, aurora and HadCRUT may be used. EONET, NSIDC, sea level, GIBS and GISTEMP have unclear terms, so check before posting. OpenSky is never for commercial use.
  - Road routing through OSRM is non-commercial and runs only with `--online yes`.
  - `earthdata.mjs fetch` writes a `.source.txt` beside every file: keep it with the film.
- **Coastlines.** The world land at 1:110m misses small islands; `route.mjs` uses the finer 1:50m land plus extra islands for regional trips. Elevation tiles are public domain and credited on screen.
- **Credits that must stay.** The heart model is "Realistic Human Heart" by neshallads (CC BY 4.0): every `heart.mjs make` prints the credit line, and it goes in the description.
- **GPU versus software.** On a graphics card two renders of the same frame can differ invisibly (rounding). Use software rendering when frames must match byte for byte. `terrainviewer.mjs` needs `FILM_GPU=1`.
- **The installed plugin leaves out files over 256 KiB** (three.js, the A380 and koi pages, the heart model, the finer coastlines). Each tool then says plainly what is missing: run `npm install three@0.170.0` in the skill folder for three.js, or use the full repo (`git clone https://github.com/shihaanhussain/odysseus`) for the rest. `route.mjs` falls back to the coarser coast on its own (and to air or walking routes without the shipping lanes); `heart.mjs --model <file.glb>` takes your own model.
