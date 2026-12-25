# Real places and land: scans, terrain, streets, weather

**Use it for** a film set in a real place: a scanned room, shop, statue or street the camera flies through; the true shape of a valley, island or mountain under a map shot; the real streets of a town as a poster backdrop or a 3D block set; arrows showing how many people, goods or armies moved between places; the real weather on a shoot day or on a date in history; and a teleprompter for a talking-head take. **Not for** a coastline or a skyline drawn from memory: real shapes come from data or a scan, never a guess (`guides/blender.md`, "Maps and terrain").

Everything here is free. Nothing is installed without the maker's yes; the scripts below need only Node.

## Which way for which shot

| The shot | The way | Where |
|---|---|---|
| Fly or walk through a real room, shop, house or street | A Gaussian splat from a phone video | `guides/tools/gaussian-splat.md` |
| A real object, prop or room as a mesh Blender can light | Photogrammetry: 40 to 200 photos into a textured model | "Photos into a model" below |
| The true shape of real land under a map shot | `terrain.mjs real <lat>,<lon>` | "Real land from elevation data" |
| An invented land: a fantasy map, an establishing shot | `terrain.mjs gen --seed N --erode` | "Invented land" |
| The real streets of a town as a poster backdrop | `osm.mjs fetch` then `osm.mjs plate` | "Real streets" |
| Real streets as a 3D set to fly over | `osm.mjs blocks` | "Real streets" |
| How much moved between places (migration, trade, armies) | `flowmap.mjs` | "Flows between places" |
| A globe or an orbit-to-ground flight | three.js with `terrain.mjs` heights, or CesiumJS | "Globes" |
| The real weather on a shoot day or a historical date | `weather.mjs <place> <date>` | "Real weather" |
| Reading lines to the lens and keeping one take per line | `prompter.mjs <script.txt>` | "Teleprompter" |
| A previs camera path checked before rendering or prompting | `blockout.mjs check <shot.blockout.json>` | "Check the camera path first" |

## Photos into a model

A prop, a statue, a car or a room the light must fall on is a mesh, not a splat. Shoot 40 to 200 overlapping photos (each spot seen in at least three, 60 to 80 % overlap, flat even light, no moving people, nothing shiny or see-through); walk around twice, high and low.

- **Meshroom** (AliceVision, free and open source, MPL-2.0): photos in, textured model and solved cameras out, on an NVIDIA card. The default pipeline is right for a first try.
- **OpenDroneMap / WebODM** (AGPL-3.0, free to use): many photos or a drone or walk-around video into a textured model, a point cloud or a splat; WebODM is the same in a browser page on your own machine.
- **openMVG** (MPL-2.0): the camera-solving part alone, for someone building their own pipeline.
- A splat already made can become a mesh: **2D Gaussian Splatting** gives cleaner surfaces; **SuGaR** turns a splat into a mesh Blender can light (it builds on the Inria splat code, whose licence is non-commercial: check before paid work).
- A scanned room can also be rebuilt by hand to its photos as a clean Blender set (the idea of openhouse-3d and likeness): block it in `blockout.mjs`, match the photos, then dress it.
- Bring a splat itself into a Blender shot with the 3DGS render add-on (Kiri, GPL-2.0, free) or the splat-to-nodes add-on (MIT).
- One picture into a small 3D prop on your own machine: TripoSplat (MIT) or the older DreamGaussian (MIT); both are rough next to a scan, fine for a background prop. `guides/tools/playbanana3.md` turns one picture into a small set to orbit.

Import the model with the scale set to 1 m, put the floor at zero and check it from the shot's camera before lighting (`guides/blender.md`).

## Real land from elevation data

`node scripts/terrain.mjs real 46.55,7.98 --km 12` fetches free open elevation tiles for a square around the point and writes `height.png` (16-bit) and `height.json` (metres, the scale and the credit line). The data is open; put the credit from `height.json` in the description.

- `node scripts/terrain.mjs mesh <folder> --height 1.5` writes `terrain.obj` at true scale (with 1.5 times the height, which reads better from far away) for Blender or three.js, and prints both ways to use it.
- In Blender the heightmap also works on a subdivided plane with a Displace modifier; the land then takes the look of the film (`guides/blender-recipes.md`, the terrain recipe).
- A route drawn on it stays a curve on the surface, never floating (`guides/blender.md`, "Maps and terrain"). Map-route Shorts keep their own map; this raises it into true 3D.

## Invented land

`node scripts/terrain.mjs gen --seed 7 --erode 40000` makes a land that has never existed: seeded noise for the shape, then water erosion that cuts gullies and lays down sediment so it reads as real ground. The same seed always gives the same land, so a world stays the same across a series. Then `terrain.mjs mesh` as above.

For the look, follow the terrain recipe in `guides/blender-recipes.md` (rock on slopes over about 36°, trees in the lower part of the relief, snow at the top). A planet is the same land wrapped on a sphere with clouds and an atmosphere shell.

## Real streets

`node scripts/osm.mjs fetch 48.8584,2.2945 --m 800` gets the streets, buildings, water and parks around a point from OpenStreetMap (one light request; the server asks for light use). Then:

- `node scripts/osm.mjs plate <folder> --look ink` draws a poster-style street map that fills the frame: roads by size, buildings, water and parks, in one of the looks. Use it as a backdrop for a route or a title.
- `node scripts/osm.mjs blocks <folder>` writes the buildings as blocks at their real height, with the ground and roads, for a Blender or three.js set to fly over.
- Add `--png yes` to `plate` (or to `flowmap.mjs`) for a PNG as well as the SVG; it uses the same Chrome or Edge as the other picture tools.
- OpenStreetMap data is ODbL: the credit "© OpenStreetMap contributors" goes on screen or in the description, every time.

A whole real town as a Minecraft set is the job of arnis (Apache-2.0) in the game route (`guides/game.md`).

## Flows between places

`node scripts/flowmap.mjs flows.csv --places places.csv` draws curved arrows between places, each as thick as its count, with a legend, on a plain projected map; `--frames 60 --out-dir frames` writes the arrows growing one by one for a reveal. Use it for migration, trade, armies or flights: many places and many flows at once, where a route map draws one journey.

## Globes

A globe the camera flies around, or a flight from orbit to the ground, is a three.js shot (`guides/tools/threejs.md`): a sphere with a day texture, the land raised with `terrain.mjs` heights near the landing point, and a thin atmosphere shell. Photoreal real-world terrain and buildings come from CesiumJS (Apache-2.0); it needs a Cesium ion account and token, and its free tier has usage terms to check before paid work. A QGIS project can be animated into a fly-through with the QGIS Animation Workbench (GPL-2.0, free) for someone who already uses QGIS.

## Real weather

`node scripts/weather.mjs "Dover" 1940-05-28` (the history goes back to 1940) or a shoot day up to two weeks ahead gives hour by hour temperature, cloud, rain and wind, sunrise and sunset, and two plain lines for the film, the light and what to show (wet ground, wind in the trees). Open-Meteo is free for non-commercial use; a channel that earns money needs their paid plan or must check their terms, and the script says so every time.

For old dates, check sunrise and sunset against summer time: the archive can be an hour off where the clocks were moved (London on 30 July 1966 shows sunrise at 04:20; it was about 05:20 by the clock that day).

Match the light to the hour with `guides/lighting.md` ("The hour is the sun's height").

## Teleprompter

`node scripts/prompter.mjs script.txt` writes `prompter.html`: the lines big near the top of the screen so the eyes stay near the lens, a speed you set, space to pause, a mirror for a glass prompter, and R to record a take of the current line with the camera and microphone. Each take is saved per line (`line-03-take-2.webm`) and the kept ones are marked, so the edit matches takes to lines (`guides/shooting.md`).

## Recording the screen with OBS

OBS Studio (GPL-2.0, free) records the screen, a game or a camera. An agent can set its scenes and start or stop a recording through [xDarkzx/OBS_MCP](https://github.com/xDarkzx/OBS_MCP) (Apache-2.0, free), an MCP server the maker adds himself after `node scripts/vet.mjs` on it. Not tried here. It never streams or posts without the maker.

## Check the camera path first

`node scripts/blockout.mjs check shot01.blockout.json` reads the planned camera move and finds, frame by frame, a camera inside a table or a wall, a subject that leaves the frame, an orbit that is not centred on the subject, a stand-in that blocks the subject for a third of the shot, and a lens that passes too close to a surface, each with a plain fix. Run it before the blockout render and before any video model is prompted with the move (`guides/ai-video.md`, "Camera reference").

## Older ways, and why not

- **NeRFs** (instant-ngp, nerf-pytorch, multinerf): photos of a place into a 3D scene, the way before splats. Splats train faster, render in real time in a film page and clean up in a browser, so Odysseus uses splats.
- **The original Inria gaussian-splatting code**: its licence is non-commercial research only; nerfstudio's splatfacto does the same job under Apache-2.0.
- **A moving scene in 3D** (4D Gaussians, Apache-2.0) needs several cameras filming at once; for one phone it is out of reach, so film the moving part as plain video instead.
- **Splats inside Unity** (UnityGaussianSplatting, MIT), real terrain in Unity (Esri samples, Apache-2.0) or Godot (geodot, GPL-3.0; Gaea, MIT), and Unreal procedural tools that need a source-built engine (GPU-PCG): game-engine routes for someone already in that engine (`guides/game.md`); a film here does the same in three.js or Blender with less to install.
- **Terrain apps** (TerraForge3D, Hesiod, HighMap, nerthus) and **procedural shader collections** (glsl-studies): good for someone who wants a window and sliders; `terrain.mjs gen` gives the same eroded land from one line, and the shaders are ideas for the film's own materials.
- **A ready photoreal landscape in code** (procedural-alpine-lake, which has no licence: look, copy nothing) and **sedona-sunset** (MIT): worked examples of land, rock and ambient sound made only in code, to study before a three.js landscape shot.
- **Lists** (awesome-3D-gaussian-splatting): where to look for a newer splat tool; check its licence before use.
