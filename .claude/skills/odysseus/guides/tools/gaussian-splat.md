# Gaussian splats: a real place as a set the camera flies through

**Use it for** a real location as the set: an FPV fly-through of a real shop, house or street, a 360 orbit around a real object or statue, a walk through a real room, a business tour. The camera can go anywhere the phone video saw. **Not for** places the video never saw (the back of a building nobody filmed melts), people moving (a splat is frozen), shiny or glass-heavy rooms (reflections smear), or a drawn look (use Blender or the kit).

**Licence and install** (checked 2026-12-10 on each official repository). All free and open source:
- **nerfstudio** (Apache-2.0) trains the splat with its `splatfacto` method on **gsplat** (Apache-2.0). `pip install nerfstudio` after a CUDA build of PyTorch. Needs an NVIDIA card with 8 GB or more; 12 GB or more for big scenes. Without one: train on a rented GPU, or bring a `.ply` the maker made elsewhere.
- **SuperSplat** (MIT) cleans and trims it: nothing to install, it runs in the browser at superspl.at/editor.
- **Spark** (MIT, `npm i @sparkjsdev/spark`) renders it inside a three.js film; **GaussianSplats3D** (MIT, `npm i @mkkellogg/gaussian-splats-3d`) is the fallback.
- Never the original Inria gaussian-splatting code: its licence is non-commercial research only.

Install nothing without the maker's yes: `engines.mjs route "fly through a real place"` prints the lines and says what this machine can run.

## Capture

1. One slow phone video, 1 to 3 minutes, walking the path the film camera will take, plus a second lap higher or lower. Lock exposure and focus; no zoom; overcast or even light; nothing moving in frame (people, cars, curtains).
2. Overlap: every spot seen from three or more angles. Doorways: walk through slowly, the camera pointing ahead.
3. Rights: a private place needs the owner's yes; faces and number plates are blurred or left out (`rights.mjs`).

## Train

1. `ns-process-data video --data walk.mp4 --output-dir scan` (finds the camera positions with COLMAP; 300 to 500 frames is enough).
2. `ns-train splatfacto --data scan` (about 30 minutes on a 12 GB card; run it under `watch.mjs`).
3. `ns-export gaussian-splat --load-config outputs/.../config.yml --output-dir splat` gives `splat.ply`.

## Clean

Open the `.ply` in SuperSplat: delete floaters and the sky noise, crop to the set, level the floor, set the origin where the film camera starts. Export a compressed `.ply` (or `.spz`) for the page. Keep the uncleaned file in the archive.

## Render in the film

In `film.html` beside three.js: load the splat with Spark (`SplatMesh` from the file), add it to the scene with any meshes (a character from Blender as GLB, labels, particles), and move the camera in `film.draw(t)` from the film clock: a spline for the FPV fly-through (`shots.json` "fpv-drone"), a circle for the 360 orbit ("orbit-360"). Record with `render.mjs`, using `FILM_GPU=1` (splats are slow in the software renderer). Check a still at the edges of the path first: where the camera leaves what the video saw, the splat breaks up.

## Pitfalls

Floaters near the lens; a path that leaves the captured area; moving people baked in as ghosts; splats sorted wrong when two overlap (one per scene is safest); huge files (crop and compress); exposure jumps between indoor and outdoor laps.
