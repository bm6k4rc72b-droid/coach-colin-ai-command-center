# 3dviz-pro-max: a catalog of measured 3D decisions (three.js and Blender)

**Use it for** a three.js or Blender scene that has to look made rather than default: a 3D explainer, an anatomy or science model, a cutaway or exploded product, a diorama, a low-poly or voxel world, a data sculpture. It is a searchable catalog of light rigs, style looks (value splits, saturation caps, palettes), materials, surface numbers, object recipes and checks, plus a capture script that flags black, blocked or washed-out views of a running scene. **Not for** making the pictures itself (your agent still builds and renders the scene), AI video, or 2D and pixel looks.

**Licence and install.** Free and open source (MIT, Viettranx, github.com/viettranx/3dviz-pro-max). Copy the whole `skills/3dviz-pro-max/` folder into the agents' skills folder (never `SKILL.md` alone), or load the repository as a Claude Code plugin. The helpers need Python 3 and nothing else; the capture check needs Playwright and Chromium (`pip install playwright`, then `playwright install chromium`); Blender 4.2 or newer is optional. One script fetches large assets from the project's own server with checksums; no account, no credits, no telemetry. After installing, `node scripts/toolbox.mjs scan` files it under the make department.

**How it runs.** `search.py "<subject and the decision you are missing>"` finds records; `resolve.py <record-id>` prints one record (principles, how to build it, starting numbers); `design-context.py "<objective>" --look <style-id>` gathers a brief for a look. `capture.py --dir <built scene> --all-views --out <folder>` opens the built scene in a local headless browser and saves a frame per view with a quality verdict. Everything runs on this computer.

## Method inside an Odysseus project

1. **Pick the style first, then the tool.** `find.mjs` and the style's video plan set the brief; 3dviz-pro-max supplies the numbers to build it. Its numbers are starting values to adapt, not settings to copy.
2. **Build the hardest object first,** check it alone (silhouette, joins, scale against a 1.8 m figure), then dress the rest of the scene around it.
3. **Light from the measured rigs** (`guides/lighting.md`, "Light rigs in code"); set materials and shadows by `guides/tools/threejs.md`, "Make it look made"; hold the look's value split (`guides/colour.md`, "Value plan for 3D looks").
4. **One finished frame before any motion,** beside the reference (`lookgate.mjs test`). Run the capture check on every camera view; a flagged view is looked at, not thrown away.
5. **Record and finish like any film:** frames by frame index, then the usual sound, captions, `frames.mjs`, `review.mjs` and the audit.

## Pitfalls

Copying every value from a record instead of adapting it; trusting a decorative mesh or a physics engine as proof of a science claim (fact-check the claim against the model and the render); a capture run without Playwright (the script exits 3: say no frame was seen, never claim a pass); loading two copies of the skill (folder and plugin), so the older one answers.

## Styles it makes best

`low-poly`, `voxel`, `clay-render`, `felt`, `papercraft-render`, `origami`, `tilt-shift`, `toys`, `neon-noir`, `hologram`, `grisaille`, `wireframe-3d`, `x-ray-anatomy-3d`, `exploded-view`, `cutaway`, `cross-section`, `heatmap`, `vector-field`, `data-sculpture`.
