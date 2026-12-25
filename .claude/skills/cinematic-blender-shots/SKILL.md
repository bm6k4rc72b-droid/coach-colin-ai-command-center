---
name: cinematic-blender-shots
description: Use when someone wants a photoreal Blender shot built with code; a drone clip, film shot or still recreated in 3D; a camera matched from footage (matchmove); an aerial city, landscape, harbour or building shot; "Marvel level" detail in 4K or 8K; or a long Cycles render run safely on their own computer. Not for motion graphics, screen recordings or one small object.
---

# Cinematic Blender shots

**Core idea: measure, do not guess. Then look at actual pixels, not previews.** Detail comes from thousands of separate real parts. Realism comes from getting the camera, the sun and the scale right before any of them exist.

Made while building the 8K film "Cinematic City" with Claude Opus 5.5 at High effort with ultracode. Use that level or higher for the same result.

## Ask once, then work
Ask in one message. Skip what the request already answers.
1. A clip, a still, or an idea? For a clip: which seconds? One shot, no cut inside.
2. How big? Say what each size costs:

| Size | What they get | How | What it cost us |
|---|---|---|---|
| Still | One finished frame, like `examples/harbour/` | One agent, 1600 to 2560 wide, `look_test.sh` | 23 minutes |
| Short film | 5 to 10 s, 1280 to 1920 wide, `NO_STEAM=1` | One to three agents | Not measured as a whole. A draft of the harbour's move (80 frames, 1280 wide, 16 samples) took 2 minutes to render and 14 to grade on a busy machine |
| The full thing | 4K or 8K, crowds, steam | Everything below | 21 agents, about 6.7 million tokens, 17½ hours of rendering at 8K |

3. Which computer, when must it be ready, and can it stay plugged in with the lid open until then?
4. Anything that must be there, or must not be copied?

No answer? Build the still first and offer to grow it. Same project, same files, nothing is thrown away.

After that, come back to the person only when the solve is still WEAK after three tries, the measured finish time misses the deadline, disk or memory will not fit, or something costs money or becomes public. If they are new to Blender, show a picture within minutes and one at every gate, say in one plain sentence what changed, and name the number they can edit to change it themselves.

## Start
```bash
<this skill>/scripts/new_shot.sh ~/my-shot      # complete project: camera, light, 49 materials, 35 roof props, preview, render, haze, grade, checks
cd ~/my-shot && ${PYTHON:-python3} lib/textures.py && ./preview.sh example_block out/first.png --shot 5
```
- **Needs:** `PYTHON` (default `python3`) with numpy, scipy and OpenImageIO; ffmpeg on the PATH. Blender is found automatically, or set `BLENDER`.
- **Read:** the chapters are in `references/` (00 to 14, plus `glossary.md` and the real brief). Read the chapter before doing its step. In them, `source/X` is `X` in your project and `docs/` is `references/`. Open the pictures they show (`media/`): that is what a pass looks like.
- **Copy from:** the film's finished modules in `library/assets/`, and two complete shots: `examples/harbour/` (cranes, containers, a ship; water, wet concrete, container paint) and `examples/village/` (houses, a church, spruces, terrain; snow, timber, lit windows, lamps, chimney smoke for stills, a far sky card).
- **Missing folders?** Running from the repository: `library/` is `source/`, `references/` is `docs/`, `examples/` and `media/` are at the top. Copied by hand: run `install.sh` from the repository.

Two ways to look. `preview.sh` is quick, without haze or grade. `./look_test.sh NAME 1600 32` takes one small frame through the whole chain in about 20 seconds; a fourth number picks the frame, `KEEP=1` in front regrades the same render after you edit `look.json`, and `STEAM=1` adds baked steam.

Length and speed live in `shot.json`: `frames` = seconds x `fps`. A 25, 30 or 60 fps clip can stay at 24 here, because `clip_range` says which seconds the frames cover. The scripts read `frames` from there too. `FRAMES=48` in front of both overrides it for a test.

## The order. Do not skip a gate.
Commands run in the project folder, the camera tools in `matchmove/`. Values marked * are sensible starting values, the others come from the film.

| # | Step | Passed when | Read |
|---|---|---|---|
| 1 | **Study** the start, middle and end at full size. Look for an ungraded or clay version | `refs/INVENTORY.md` names every object over 30 px | 01 |
| 2 | **Camera.** `track.py`, `solve.py`, `level.py`. `LENS NOT KNOWN` printed? `lens.py`, then `solve.py --lens L --hold`. No clip? Write `camera_keys` in `shot.json` | `solve.py` prints `GOOD SOLVE`; `level.py` misfit under .5 degrees, rulers within 10 %* | 02 |
| 3 | **Layout.** `rectify.py` for footprints, `pick.py` with two `--px` for every hero corner. Grey boxes there. Write `BRIEF.md` | Ray gap under .5 m. `check.py overlay` at start, middle AND end: box corners within 5 px* of the real ones at 1600 wide | 02, 04 |
| 4 | **Sun.** `sun.py` for the direction, then sun against sky on the same grey boxes: no `--linear` (unless the plate is a linear EXR), `preview_exposure` matched on the sunny patch first | `check.py ratio` on the same two spots in plate and render: within 20 %* | 03 |
| 5 | **Build.** One module per zone, shared brief. Meanwhile: haze and grade on grey boxes | Each module: exit 0, no `STUB`, under 2 M triangles, compared with its reference crop | 04-09 |
| 6 | **Assemble**, `pack.py`, `cam_export.py`, sun map (chapter 11, C1 to C4) | Exit 0, `MISSING []`, then `look_test.sh` at the first, middle and last frame, all opened | 09, 11 |
| 7 | **Review.** One true final-size frame, `check.py tiles`. Reviewers list faults, fixers fix | No fault of severity 3 or more after two rounds | 10 |
| 8 | **Motion draft.** `motion_test.sh`, grade it, watch it | `verify.py N out/mt_c`: `bad []`, largest step under 1*, every odd-one-out frame opened and explained. `check.py shimmer` on calm patches | 10 |
| 9 | **Launch** (below) | First finished frame opened in full-size tiles before you leave it alone | 11 |
| 10 | **Deliver.** `verify.py N render/final`, `encode.sh` | `bad []`; `ffprobe` shows N frames; first, middle and last frame pulled out of the mp4 and looked at | 12 |

**A still:** two equal `camera_keys`, gates 1 to 7, then one final frame at 2560 or more, opened in tiles. Skip 8 to 10. Look at every picture and judge it like a film artist: composition, scale, light, depth, repeats, floating parts.

No clip means no plate to match. Steps 1 to 4 then become: describe the shot in one sentence, collect a few photos for surfaces, and judge camera, sun and fog on grey boxes with `look_test.sh`.

## Parallel agents
One artist cannot build a city in an evening. Write `BRIEF.md` first: it fixes the names, the owners and who waits for whom.
- **With ultracode:** one workflow, one agent per module, at most 8 at once. **Without:** start the same agents with the Agent tool, 3 or 4 at a time. **No sub-agents:** do the modules yourself, biggest first. Same brief, same gates, only slower.
- **Wave 1:** missing materials, shared props, the ground or terrain, the two biggest structures, the background.
- **Wave 2, after their reports:** roofs and dressing, plants, life (people, cars, birds, smoke).
- **You, meanwhile:** light, haze and grade on grey boxes, corrections at the bottom of the brief, then the assembly.
- One agent owns one module file and its material file. The prompt for each is in chapter 4. Collect every report before you assemble.

A mountain monastery, for example: materials; terrain and cliffs; main hall; wings and courtyard; roofs and flags; far ranges and sky; trees and scrub; life. Chapter 13 has a mountain to start from.

## Overnight launch
Time one real frame on a quiet machine first, then promise a finish time. Change no setting between runs.
```bash
df -h .                                  # squeezed frames: about 0.3 GB each at 8K, a quarter of that at 4K, plus the graded PNGs
export NO_STEAM=1                        # for both scripts. Leave it out only if you baked steam (chapter 8)
nohup ./render_all.sh 3840 32 0 >/dev/null 2>&1 &                     # width, samples, pass. It opens cinematic_city.blend: keep that name
nohup bash -c '. ./env.sh; awake ./follow.sh render/beauty_w3840_p0 render/final' > render/log_follow.txt 2>&1 &
./status.sh
```
1. Stay until `render/final/comp_0001.png` exists. Run `check.py tiles` on it and open every tile: picture viewers shrink a big frame, and a shrunk frame hides missing textures.
2. Then look at `./status.sh` about every 30 minutes. `NOT RUNNING` with frames missing: run the same two `nohup` lines again, finished frames are skipped. Newest frame older than three frame times: read `render/log_p0.txt` before touching anything.
3. A frame that stays ungraded has no `.ok` file beside it: run `pipeline/compact.py` on it.
4. `FINISHED WITH GAPS` in the log means some frames failed: fix the error above it and start again. `ALL DONE` speaks for the renderer only. The proof is `graded 240/240` and `bad []` from `verify.py`.

## Rules that decide the quality
- **A job passed only if it exited 0 and its picture is newer than your last edit.** Read the output for `STUB`, `!!!` and `Traceback`.
- **At the size you agreed, time never removes detail.** Short on time: the render order already gives a watchable version early, let it finish later and say when. Do not upscale and call it native.
- **One Blender at a time**, always through the scripts. They queue behind a lock.
- **Separate parts, not textures of parts.** Every pier, pane, plank and stave is its own piece with its own `rnd` value. Repeats are instanced.
- **Never trust a plan view for heights.** Same corner, two moments, `pick.py` with two `--px`.
- **Give `level.py` the right kind of ruler.** Lengths lying on the ground go to `--known`, heights standing on it (people, doors, storeys) to `--tall`. Mixed up, our test camera came out 3 times too low.
- **Two results exactly equal?** Your setting did not arrive. Check before concluding.
- **Report known faults honestly,** every time.

## When to stop
- **A module:** 8 previews, or two in a row with no visible gain.
- **The review:** two full rounds, then a third for severity 4 and 5 only. Severity 3 left at the deadline: launch, and list them for the person.
- **The shot:** gate 10 has passed and the known faults are written down.

## Common failures
| You see | Cause | Fix |
|---|---|---|
| Magenta or flat surfaces | .blend moved, texture links broke | `pack.py`; `render_pass.py` refuses to start without textures |
| Roof slides as the camera moves | Height assumed from one frame | Triangulate |
| Camera height far off | Levelled from road points with moving cars, or a height given to `--known` | Three `--vertical` edges; `--tall` for heights |
| Good error, boxes land, but lens and heights are 10 % off | The camera travels straight without turning: tracks then fit any lens | `lens.py` on upright edges and parallel ground lines, then `solve.py --lens L --hold` |
| `pick.py` says `too loose` | The move is too short for that depth | Click its foot with `--z 0`, then use that `--y` for the corners above |
| Shadows too blue or grey | Sky too strong or too saturated | sky .115, saturation .52, sun 6.9 as a start |
| Fog burns out to white when the sun is ahead | The haze's sun term peaks at (1+g)/(1-g)^2: 3x at g .35, 10x at g .6, 28x at g .75 | Divide `haze.sun` by that peak. Harbour: g .75, sun [.047,.0275,.011], sky [.07,.121,.178] |
| Fog even like a filter | The noise grid is 7.5 m a step, too fine for banks | `"cell": [24,24,7]`, noise .8, `hs` 17 so it hugs the ground |
| Puddle reflections look like black holes | Mirror pools in matte ground | Roughness .07 in pools, .19 in damp ground, soft shorelines |
| Sunlit brick reads as plywood | At a steep angle a course of bricks is thinner than a pixel, so only the tone noise survives | We only reduced it. Check it in tiles early |
| Steam like cotton | Coarse `density` grid | `density_noise` plus erosion |
| Steam black in shade | Only 2 volume bounces (the larger cause), and holdout geometry sends no light back | `"steam": {"bounces": 12, "glow": 0}` in `shot.json`. Delete old steam frames first |
| Golden sun, grey air | The haze has its own light and does not follow `shot.json` | Scale `haze.sun` with the sun's strength x colour, chapter 9 step 7 |
| Speckled haze on glass | Raw mist pass | Clamp mist to local depth range |
| Frames suddenly twice as slow | Something else is using the CPU or memory | Stop it, then measure again |
| Render stopped with no error | Laptop on battery, or its lid closed | Plug in, lid open, start it again |

## Make your own
Change the subject, not the order. Chapter 13 has worked recipes and copy-paste prompts. Do not republish someone else's footage or photos; credit the shot that inspired yours.
