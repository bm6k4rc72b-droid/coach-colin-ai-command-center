# Free tools to make it: which is good for which

With local ffmpeg, [pick sprite poses](game.md#game-art-in-a-film) from a keyed clip or [keep the stereo dialogue placement](dub.md#what-goes-under-the-voice) in a dub. Both steps are free.

Read this when the maker asks which free or open-source tool to use, when `ways.mjs` or `advise.mjs` offers a local route, or before installing anything big. Show the two or three that fit the look (one line each: what it is good at, what it costs in time and disk, whether Claude can drive it), recommend one, and let the maker pick. Never install without a yes, and only from the official link.

Licences and prices change; these were checked on the date in `scripts/fresh.json` ("Free tool licences"). Check the official page before telling a company it is free for them.

For pixel fire, impacts or spells, see [Game art in a film](game.md#game-art-in-a-film). The built-in sprite tool uses ffmpeg.

<!-- contents -->
**Contents:** A method guide for each tool · 3D: worlds, characters, cameras · The hybrid route · Pick by machine and the timing test · 2D animation and motion graphics · New open tools and when Odysseus picks them · Editing, compositing, finishing · Characters, motion and capture · Other Claude skills that make films · Connectors and helper skills around the film · How to offer them
<!-- /contents -->

## A method guide for each tool

Each has when to use it and not, the licence and install, how Claude drives it, the method step by step, the pitfalls, and the styles it makes best. Read the one for the tool the maker picked before the first step.

- 3D: `guides/tools/blender.md` (and `guides/blender.md` for one filmed shot), `guides/tools/unreal.md`, `guides/tools/godot.md`, `guides/tools/bevy.md`, `guides/tools/threejs.md` (the built-in route: HTML canvas, JavaScript, a headless browser, ffmpeg) with `guides/tools/three-quarks.md` for sparks, smoke and trails, `guides/tools/unity.md`
- 2D and motion graphics: `guides/remotion.md`, `guides/tools/hyperframes.md`, `guides/tools/raea.md`, `guides/tools/effectcraft.md`, `guides/tools/motion-canvas.md`, `guides/tools/manim.md`, `guides/tools/synfig.md`, `guides/tools/opentoonz.md`, `guides/tools/krita.md`, `guides/tools/pencil2d.md`, `guides/tools/grease-pencil.md`, `guides/tools/rough.md`, `guides/tools/lottie.md`, `guides/tools/line-art-animation.md`, `guides/tools/sakuga-vfx.md`, `guides/tools/gsap.md`, `guides/tools/theatre.md`
- Editing and finishing: `guides/tools/ffmpeg.md`, `guides/tools/resolve.md`, `guides/tools/kdenlive-shotcut.md`, `guides/tools/opencut.md`, `guides/tools/editors.md` (every editor and app, free first), `guides/tools/natron.md`, `guides/tools/video-use.md`, `guides/tools/scarlet.md`, `guides/tools/openscreen.md`
- Sound and music by hand: `guides/tools/ardour.md` (mix the film's sound in layers), `guides/tools/lmms.md` (write your own score), `guides/tools/audacity.md` (optional: hand-edit one recording)
- Props and stills: `guides/tools/blockbench.md` (quick low-poly props), `guides/tools/gimp-darktable.md` (optional: real photos, thumbnails), `guides/tools/storyboarder.md` (optional: boards with no AI image tool)
- AI on the maker's own graphics card (ComfyUI, stable-diffusion.cpp; open image, video and music models, no credits): `guides/local-ai.md`
- Real places and acted motion: `guides/tools/gaussian-splat.md` (scan a real place, fly through it), `guides/tools/mocap.md` (act it yourself onto a character)
- Looks and kits from other skills and connectors (each guide says what it makes and how Odysseus hands it the build): `guides/tools/directing-stickman-videos.md` (stickman and whiteboard, 20 looks), `guides/tools/papercraft.md` (pop-up paper worlds), `guides/tools/pixelcore.md` and `guides/tools/pixelfx.md` (lit pixel art and pixel effects), `guides/tools/holo-card-studio.md` (foil and lenticular cards), `guides/tools/openmotion.md` (a motion-film studio), `guides/tools/roblox-in-this-town.md` (Roblox story Shorts)
- Everything else makers have sent, one line and a licence each, none tested: `guides/tools/more-tools.md`
- 3D helpers: `guides/tools/3dviz-pro-max.md` (measured 3D decisions), `guides/tools/scales-blender-mcp.md` (a Blender connector that builds, checks and renders a shot), `guides/tools/sculta.md` (exact mechanical props from text), `guides/tools/gamefactory-3a.md` (game assets and playable scenes)
- Paid model hub and code reading: `guides/tools/scenario.md` (many paid AI models in one connector; opt-in, quote first), `guides/tools/rea.md` (how a website or app works, read from its code; not a video tool)
- Characters and motion: `guides/tools/mpfb.md`, `guides/tools/meshy.md`, `guides/tools/mixamo.md`, `guides/tools/metahuman.md`, `guides/tools/rhubarb.md`; a character that talks, drawn, 3D or filmed: `guides/talking-characters.md`

## 3D: worlds, characters, cameras

| Tool | Licence and cost | Best for | Weak at | Claude can drive it | Size and speed |
|---|---|---|---|---|---|
| **Blender** | Free and open source (GPL), for anyone, any use | Explainers and Shorts in 3D: hero objects, x-rays, cutaways, inked or toon 3D, sets the camera flies through, the "Blender shots" styles. The safe default | Real-time; very large open worlds; it renders slowly (Cycles tens of seconds a frame) | Yes: a Blender MCP connector, or a Python script it writes for the maker to run, or `blender -b` from the command line | About 400 MB; a graphics card helps a lot. `guides/blender.md` |
| **Unreal Engine 5** | Free to use; source available, not open source. Free for people and companies under $1M a year; film, TV and other linear video pay no royalty; larger non-game companies pay a seat fee | Near-real worlds rendered in real time (Lumen light, Nanite detail), big environments, MetaHuman near-real people, a virtual camera, Movie Render Queue for final frames. Fast once built: seconds a frame or less | Setup weight; needs a strong graphics card; stylised 2D or inked looks take work; files are big | Yes: Epic's Unreal MCP inside the editor, community MCP servers, and built-in Python | 50 to 100+ GB with content; a recent graphics card with 8 GB or more |
| **Godot** | Free and open source (MIT) | Light real-time 3D and 2D, simple game-like scenes, stylised low-poly, an interactive piece | Film-quality light; few film tools | Through its script language and the command line; community MCP servers exist | Under 200 MB; runs on modest machines |
| **Bevy (Rust)** | Free and open source (MIT or Apache) | Developers who write Rust: procedural, data-driven or generative 3D rendered from code, the same every run | No editor, young and changing every release (0.20 in October 2026), few film tools | Yes, as code: Claude writes the Rust; slow to compile the first time | Needs the Rust toolchain (a few GB with builds) |
| **three.js (built in)** | Free and open source (MIT) | 3D in the browser rendered by this skill (`film.mjs`, `kit.js`) with no install: procedural shapes for drawn looks, and with free CC0 models, an HDRI sky, the Water example and a heightmap ground, near-real outdoor shots (a truck on a beach, a dragon over the sea) with no Blender (`guides/tools/threejs.md`, "Models and worlds") | Film-lit interiors with soft bounced light; near-real people; procedural shapes with default light read as a toy | Yes, it is what this skill already uses | Nothing to install |
| **Unity** | Free (Personal) under $200,000 a year in revenue and funding; not open source | Real-time stylised 3D if the maker already knows it; Timeline and Recorder for frames | Not worth learning only for video when Blender or Unreal fit | Community MCP servers exist | Several GB |
| **Gaussian splatting** (nerfstudio to train, SuperSplat to view and edit) | nerfstudio open source (Apache); SuperSplat open source (MIT) | A real room, street or landscape filmed on a phone, turned into a 3D scene any camera can fly through: an FPV fly-through or a 360 orbit of a real place, with no modelling | Anything drawn, inked or toon: a splat is a photograph in 3D and breaks a drawn world's look (the look gate refuses it there); moving people; thin or shiny things | Yes, from the command line (nerfstudio trains, exports a `.ply`); Blender and three.js have splat viewers | Training wants a graphics card with 8 GB or more and a few minutes to an hour a scene |
| **Material Maker** | Open source (MIT) | Procedural textures (stone, wood, cloth, paper grain) exported as maps for Blender or a game: texture for a built set with no photo and no AI picture | Hand-painted looks; a texture that must match a reference exactly | Partly: graphs are files it can write, but most work is done in its window | Small; runs on modest machines |

## The hybrid route

Model in Blender, animate and render in three.js. The characters, props and sets are built where modelling is good (Blender), then exported once and moved and rendered in a `film.html` page that `render.mjs` records. On one bench run (an RTX 3070 with 8 GB, 2026-12-10, a machine busy with other work, so the numbers are noisy) the same scene took 1.5 s a frame in Cycles and 0.05 s in three.js at 480x270, and at 960x540 Eevee took 2.7 s against 1.2 s for three.js on the card (Cycles was slowed by the other work there). `engines.mjs bench` measures your own machine. The gain is a large constant factor per frame, not an exponential one: twice the film is still twice the time.

**Use it when** there are many frames (a long Short, a series, a long form), the look is stylised (toon, low-poly, flat-shaded, explainer, inked with cards), the maker wants fast revisions (change a curve, re-record in minutes), and no shot leans on light that bounces.

**What is lost, and how to fake it in three.js:**

| Lost | Fake it with |
|---|---|
| Bounced light (global illumination) | Bake light into the textures in Blender (Cycles bake to a lightmap, `aoMap`/`lightMap` in three.js); a hemisphere light for the sky and ground tint |
| Soft area-light shadows | `PCFSoftShadowMap` with a larger `shadow.radius`, or a baked contact shadow under each character (a blurred dark disc) |
| Real glass and refraction | `MeshPhysicalMaterial` with `transmission`, `ior`, `thickness` and an environment map; caustics only as a painted light texture |
| Volumetrics (god rays, fog) | `scene.fog` or `FogExp2`, a cone mesh with additive fade, or a post-pass; dust as three.quarks particles (`guides/tools/three-quarks.md`) |
| Freestyle ink lines | An outline pass (inverted-hull mesh or an edge-detect post-pass on depth and normals) and toon shading with a `MeshToonMaterial` gradient map |

**Eevee is the middle option:** Blender's real-time engine keeps the Blender scene (no export), renders in seconds a frame with soft shadows, screen-space reflections and volumetrics, but no true bounced light. On a card with 8 GB, Eevee is the default for finals when the look is not stylised enough for three.js.

**Export recipe (Blender to three.js):**
1. Scale: 1 Blender unit = 1 metre. Apply all transforms (Ctrl+A, All Transforms) on every mesh and armature before export.
2. Rig with one armature per character; name actions clearly (`walk`, `wave`). Bake each action (Object > Animation > Bake Action, visual keying, clear constraints) so constraints and drivers become plain keys.
3. File > Export > glTF 2.0, format GLB: include selected objects, Apply Modifiers, Animation on (all actions, "Always sample animations"), skinning and shape keys on. Draco mesh compression is optional (smaller file, needs the DRACOLoader in the page).
4. In `film.html`: load with `GLTFLoader`, play each action through an `AnimationMixer` driven from the film clock (`mixer.setTime(t)` in `film.draw(t)`), never the wall clock, so `render.mjs --parts` matches across pieces.
5. Check a still at the hardest moment (`render.mjs --still`) beside the Blender render of the same frame before recording the whole film.

For a **golden frame**, run `node scripts/render.mjs film.html shot.png --still 1`. After visual approval, copy it to `shot.approved.png`. Repeating the command checks that sibling automatically. For automated checks, pass `--golden shot.approved.png` so a missing approval fails the run. Without that option, a missing sibling simply produces a new still. Keep the time, shape, browser, fonts and seed fixed. Any changed pixel fails the check and leaves the new still for review. Repeat with a separate name for each time.

## Pick by machine and the timing test

`node scripts/engines.mjs pick [--seconds 60 --fps 24 --budget 8 --look toon]` reads the graphics card and its memory (`local.mjs check` reads the same), the CPU and RAM, and suggests a render route with the reason: a strong card (NVIDIA, 12 GB or more) gets Cycles for finals; a mid card (6 GB or more, other discrete cards, Apple silicon) gets Eevee; a weak machine or none gets three.js (the hybrid route). A stylised look points to the hybrid route on any machine. It also says which heavy tools this machine cannot run (splat training needs an NVIDIA card with 8 GB; Unreal and O3DE 8 GB of video memory).

`node scripts/engines.mjs bench [--seconds 60 --fps 24 --frames 3 --size 960x540]` renders the same small scene (ground, twelve objects, a sun with shadows, a moving camera) a few frames in Blender Cycles, Blender Eevee, three.js in software (how `render.mjs` renders by default) and three.js on the graphics card (`FILM_GPU=1`). It prints seconds a frame and the projected time for the film, skips any engine that is not installed and says so (never a made-up number), throws the frames away and saves the timings to `bench.json` in the brain folder. Measured numbers override the guess: `pick` then suggests the best-looking engine whose projected time fits the budget. The camera, look and make briefs show the suggestion.

**Never install for the maker.** Every tool's install line is printed (`engines.mjs route` and `engines.mjs tools`); install only after their yes, from the official link.

**Making a game, not a film:** the models still come from Blender, the game runs in Godot, Unity, Unreal or Bevy; budgets, LODs, collision and export settings are in `guides/game.md`.

**Choosing:** a stylised, inked, toon or explainer 3D shot: **Blender**. Near-real people, big real-time worlds, many shots of one environment: **Unreal**. Something light or interactive: **Godot**. The maker writes Rust and wants it all in code: **Bevy**. No install at all, or an outdoor near-real shot of a vehicle, creature or landscape from free models: the built-in **three.js** route. Already a Unity user: Unity. A real place the camera flies through (a fly-through or orbit of a room, street or landscape the maker can film): **Gaussian splatting**, never in a drawn world.

## 2D animation and motion graphics

| Tool | Licence | Best for |
|---|---|---|
| **Remotion** | Free for people and small companies; larger companies need a company licence | 2D motion, captions, maps, charts and explainers written as React, rendered exactly. `guides/remotion.md` |
| **raea** | Free engine (FSL licence: free for the maker's own work, becomes Apache 2.0 after two years); paid cloud plans | Films, motion graphics, 3D and small games from one React and TypeScript file, rendered fast on the maker's own graphics card. Young, and rough on Windows and Linux. `guides/tools/raea.md` |
| **HyperFrames** | Free | HTML pages turned into video, quick motion graphics |
| **A code model writes the film** | Free with the model you have | One HTML page per film written by a code model from `make.mjs --code` (one material, one idea per scene, cut to the bar), recorded to video: `guides/code-film.md` |
| **Motion Canvas** | Open source (MIT) | Code-made explainer animation in TypeScript, precise timing to a voice |
| **Manim** | Open source (MIT) | Maths and science diagrams that draw and transform |
| **Synfig** | Open source (GPL) | Vector cut-out and tweened 2D characters |
| **OpenToonz** | Open source (BSD) | Traditional frame-by-frame and cut-out 2D animation, used on studio features |
| **Krita** | Open source (GPL) | Painted frames, backgrounds and hand-drawn animation |
| **Pencil2D** | Open source (GPL) | Simple hand-drawn 2D animation for beginners |
| **Blender Grease Pencil** | Open source (GPL) | Drawn 2D inside 3D space: a 2D look with a real camera |
| **Rough.js** | Open source (MIT) | Any line, box, chart or map drawn as if by hand, inside the built-in kit |
| **Lottie (lottie-web)** | Open source (MIT); each animation has its own licence | Ready-made After Effects vector animations played frame-exact in a code film |
| **line-art-animation** | Open source (MIT), a Claude plugin | Ink-on-paper figures that walk, ride and react, scenes from day to night, in SVG |
| **GSAP** | Free with every plugin, under its own licence (not open source) | Smooth eased timelines for titles, icons, lines and morphs; the engine inside HyperFrames |
| **Theatre.js** | Open source (Apache) | A keyframe and curve editor in the browser, for a maker who wants to set timing by hand on a three.js or HTML shot |
| **Sakuga VFX** | Open source (MIT) | App screens whose buttons and toggles react like anime: smoke, impact bursts, lettering |

## New open tools and when Odysseus picks them

Licences checked on 2026-12-10 on each tool's official repository or site. `node scripts/engines.mjs route "<the job>"` applies these rules in code (`ways.mjs --job` shows the same pick); a tool whose licence could not be verified is never picked on its own, and a tool the machine cannot run is held back with the reason.

| Tool | Licence (checked 2026-12-10) | Odysseus picks it for | Machine | Into the film |
|---|---|---|---|---|
| **Motion Canvas** | MIT | Explainers and diagrams timed to a voice, in TypeScript | Any | Its render, cut with ffmpeg (`guides/tools/motion-canvas.md`) |
| **Revideo** | MIT | The same, rendered from scripts and templates (a Motion Canvas fork built for rendering) | Any | MP4 from code |
| **Manim** | MIT | Maths: equations, proofs, graphs that draw and transform (first pick); the manim-composer and manimce-best-practices skills drive it | Any | MP4 per scene (`guides/tools/manim.md`) |
| **Lottie** (lottie-web) and **dotLottie** | MIT (each animation its own licence) | Icons, UI motion, logos | Any | Played frame-exact in `film.html` (`guides/tools/lottie.md`) |
| **Rive** | Runtimes MIT; the editor is closed and paid, its free tier puts a Rive splash on exports | An interactive or rigged vector character (state machines) | Any | A `.riv` in `film.html`, its state machine stepped by the film clock |
| **Babylon.js** | Apache-2.0 | Browser 3D with built-in physics and GUI, or a maker who knows it | Any | A `film.html` page, recorded by `render.mjs` |
| **PlayCanvas** engine | MIT (the hosted editor is a separate service) | A maker who builds in PlayCanvas; splats drawn natively | Any | A `film.html` page |
| **O3DE** | Apache-2.0 or MIT | A big real-time world, near-real, when Unreal's terms do not suit | 8 GB card | Frames, cut with ffmpeg |
| **Filament** | Apache-2.0 | A real-time PBR product in an app or page | Any | Frames recorded from its viewer |
| **Gaussian splat**: nerfstudio (splatfacto on gsplat), SuperSplat, Spark or GaussianSplats3D | All Apache-2.0 or MIT. The original Inria code is non-commercial: never used | A real place as a set: FPV fly-through, 360 orbit, a walk through a real room | Training: NVIDIA 8 GB or more (or a rented GPU). Cleaning and rendering: any | `guides/tools/gaussian-splat.md` |
| **MediaPipe Pose** | Apache-2.0 (each model has its own card) | Act it yourself with one webcam or phone video | Any | Body points onto a Blender or three.js rig (`guides/tools/mocap.md`) |
| **FreeMoCap** | AGPL-3.0 (the motion is yours) | Act it yourself with two or more webcams, real depth | Any | A Blender file with the skeleton moving |
| **Cascadeur** | Proprietary, not open source. Free tier: non-commercial, no FBX or glTF export; Indie under $100k a year; Pro | Keyframes with real weight: jumps, falls, stunts | Any | FBX or glTF keys (paid tiers) |
| **OpenToonz**, **Krita**, **Pencil2D**, **Synfig** | BSD-3-Clause, GPL-3.0, GPL-2.0, GPL-3.0 (what you draw is yours) | A maker who draws by hand: frame by frame (OpenToonz first), painted frames (Krita), simple (Pencil2D), cut-out rigs (Synfig) | Any | PNG sequences, cut with ffmpeg |
| **LuxCoreRender** | Apache-2.0 | Glass, caustics, exact light, inside Blender (BlendLuxCore) | Any (slow on CPU) | Frames from the Blender scene, only the shots that need it |
| **Mitsuba 3** | BSD-3-Clause with a contribution clause | Spectral and exact optics from Python | Any | Stills or frames |
| **Natron** | GPL-2.0; last stable release 2.5.0 on 2022-11-26, weekly test builds since: development has slowed | Node compositing when the maker already uses it; otherwise the Blender compositor or Resolve Fusion | Any | Composited frames (`guides/tools/natron.md`) |
| **Material Maker** | MIT | Procedural PBR textures | Any | Colour, normal and roughness maps for Blender or three.js |
| **The steered asset loop**, with **AnyMachine** and **AnyPainter** (optional) | Odysseus's own script; AnyMachine MIT, AnyPainter MIT (a fal key only to generate new materials, paid) | A 3D model built from one piece of concept art: builder agent, fresh reviewer, the maker steering | Any (AnyPainter: macOS or Linux, WSL on Windows) | A model built by script in Blender (`guides/asset-loop.md`, `guides/tools/anymachine.md`) |

**The routing as code sees it** (`RULES` in `scripts/engines.mjs`): a 3D model from concept art: the steered asset loop, then AnyMachine, then AnyPainter; maths: Manim; explainer or diagram: Remotion, HyperFrames, Motion Canvas, Revideo; icons and UI: Lottie, dotLottie; interactive vector character: Rive; real place, FPV or 360 of a real location: nerfstudio, then SuperSplat, then Spark; act it yourself: MediaPipe, FreeMoCap; weighted keyframes: Cascadeur; hand-drawn: OpenToonz, Krita, Pencil2D, Synfig; cut-out: Synfig; glass and caustics: LuxCoreRender, Mitsuba; procedural textures: Material Maker; big real-time world: Unreal, O3DE; toon or stylised 3D with many frames: the hybrid route; browser physics: Babylon.js; product viewer: Filament; compositing: Natron.

## Editing, compositing, finishing

| Tool | Licence | Best for |
|---|---|---|
| **ffmpeg** | Open source | Every join, encode and level in this skill; the assistant runs it |
| **DaVinci Resolve (free)** | Free, not open source | A hand edit, colour grade and sound mix at a professional level |
| **Kdenlive**, **Shotcut** | Open source (GPL) | A lighter free editor for a hand pass |
| **OpenCut** | Open source (MIT), in the browser or on the desktop | A free, CapCut-like hand pass on a reel; handed the shots as a numbered folder (`handoff.mjs --format opencut`) |
| **Ardour** | Open source (GPL-2.0); ready-made builds are pay-what-you-want, source free | The film's sound built and mixed by hand in layers: voice, room tone, footsteps, hits, music |
| **LMMS** | Open source (GPL-2.0) | Your own score on a piano roll; plays `compose.mjs`'s `score.mid` on built-in instruments |
| **Audacity** (optional) | Open source (GPL-3.0) | Hand-editing one recording; ffmpeg and `mix.mjs` already do this in code |
| **GIMP**, **darktable** (optional) | Open source (GPL-3.0) | Real photos: thumbnails, reference photos, a quick still fix |
| **Natron** | Open source (GPL) | Node compositing: keying, tracking, layering effects |
| **video-use** | Open source (MIT); its speech-to-text uses a paid ElevenLabs key | A folder of raw takes cut in the chat: filler, dead air, grade, captions, overlays, a self-check |
| **Scarlet** | Open source (MIT), desktop app | The same cut in an app the maker watches, using their own Claude plan; good for long recordings |
| **OpenScreen** | Open source (MIT), desktop app with a command line | Screen recordings made into polished demos: cursor zoom, click effects, webcam bubble, captions |

## Characters, motion and capture

| Tool | Licence | Best for |
|---|---|---|
| **MPFB (MakeHuman for Blender)** | Open source | Quick base human bodies to dress and pose in Blender |
| **Mixamo** | Free, not open source | Auto-rigging and stock body motions for 3D characters |
| **MetaHuman** | Free with Unreal | Near-real faces and bodies inside Unreal |
| **Blockbench** | Open source (GPL-3.0) | Quick low-poly props and set pieces in minutes, out as glTF to Blender or three.js |
| **Storyboarder** (optional) | Open source (MIT); no new releases for years | Boards with shot timing, and posable 3D figures, when the maker has no AI image tool |
| **Rhubarb Lip Sync** | Open source | Mouth shapes timed to a voice, for drawn or 3D characters |
| **MediaPipe** | Open source (Apache) | Body, hand and face points from an ordinary webcam video: the maker acts a move and a rigged Blender or three.js character copies it. Light, runs on any machine |
| **FreeMoCap** | Open source (AGPL: fine for making videos; a service built on it must share its code) | Fuller motion capture from one or more webcams, exported for Blender. Needs a decent graphics card |
| **Cascadeur** | Free tier, not open source (check its current terms before using it for paid work) | Keyframing with physics: jumps, falls and hits that land with real weight on a rigged character |
| **Rive** | Runtimes open source (MIT); the editor is a paid product | Interactive vector characters with state machines (blink, talk, react) |

**Only with a rig.** MediaPipe, FreeMoCap and Cascadeur drive a character that has a skeleton (MPFB, Mixamo or your own rig). Flat painted cutouts, like the inked explainers' cast, have nothing for them to move: there, a cutout swap or Rhubarb mouth shapes do the job.

## Other Claude skills that make films

Each brings its own method; this skill can run the road (idea, script, checks, posting) and hand the build to one of them. `node scripts/toolbox.mjs pick` chooses among the skills a maker has installed (`parts/loop.md`, "Too many skills"). All are free.

| Skill | Licence | Makes |
|---|---|---|
| **claude-animation-skills** (artemnovitckii) | MIT | Eleven reel looks with no footage: low-poly, voxel blocks, 3D cartoon explainer, a Kurzgesagt-like look and more |
| **claude-animated-shorts** (mromidev) | MIT | Story shorts with 2D characters in a three.js 3D world, rendered with Remotion |
| **mg-styles-15** (Vincentwei1021) | MIT | Fifteen motion-design styles, each with its prompt and full source to learn from; the prompts, template and rubric are bundled at `vendor/mg-styles-15/` |
| **rossark-motion-skill** (rossark0) | MIT | Any SVG (a logo, an icon, a drawing) brought to life at 60 fps, faces and bodies included |
| **anidoodle** (alexgreensh) | Apache | Hand-drawn-looking illustration, loops and scored films written as code; bundled at `vendor/anidoodle/` |
| **make-the-film** (JamesDimachkie) | Apache | Not a look: a short working loop for any film written as code, from a two-sentence story to a checked file (`guides/code-film.md`, "The working loop"); bundled at `vendor/make-the-film/` |
| **unslop** (heydamir) | CC-BY-4.0 | Not films: turns an AI-looking page or app screen (a landing page, a dashboard, a live site from its link) into a designed one, pass by pass, and can make a before-to-after video of it (`guides/no-slop.md`, "Pages and screens"); bundled at `vendor/unslop/` |
| **Open Design** (nexu-io) | Apache; the app is free and local, its cloud credits are paid and never needed | Not a skill but a design workspace app: from a brief to prototypes, sites, slides, motion and pictures that follow one design system, with the team's comments in the same project. Use it when the maker already works in it; Odysseus hands it the brief and the style |
| **Remotion Skills** (remotion-dev) | Remotion licence: free for people, non-profits and companies of up to 3 employees; larger companies buy a company licence | Remotion's own rules for agents (`guides/remotion.md` covers the essentials) |
| **blender-skills** (EL4CTEO) | MIT | Not films on its own: 28 Blender 5 skills (toon, rigging, animation, light, weather, render, asset checks) that make every Blender step here more reliable (`guides/tools/blender.md`) |
| **Motion Design Skill** (LottieFiles) | MIT | Timing, easing and choreography rules for any motion (the animation principles made practical), with an optional export to MP4, GIF or Lottie |
| **anatomy** (wheresryan22) | MIT | Interactive isometric cutaways of machines and systems in SVG (optional WebGL and 3D): "how it works" explainer beats, recorded with `render.mjs` |
| **line-art-animation** | MIT | Ink figures that walk and react (`guides/tools/line-art-animation.md`) |
| **papercraft** and **Papertrails** (xikhar) | MIT | Pop-up paper worlds made in code (`guides/tools/papercraft.md`); bundled at `vendor/papercraft/` |
| **pixelcore** (xikhar) | MIT | Lit pixel art in code: stills, loops, small games, character sheets (`guides/tools/pixelcore.md`) |
| **playbanana3** (xikhar) | MIT | One picture turned into a small 3D set you can orbit and relight (`guides/tools/playbanana3.md`) |
| **roblox-in-this-town** | MIT | Narrated Roblox story Shorts filmed in Roblox Studio, know-how only (`guides/tools/roblox-in-this-town.md`) |
| **Scales Blender MCP** (fuckscales) | MIT | A Blender connector that builds, checks and renders a shot (`guides/tools/scales-blender-mcp.md`) |
| **Sculta** (wrong-nebula) | GPL 3: a tool only, never copied in | Exact mechanical props from a few lines of text (`guides/tools/sculta.md`) |
| **rea** (morluto) | MIT | Not a video tool: how a website or app does what it does, read from its code (`guides/tools/rea.md`) |
| **archify** (tt-a1i) | Apache-2.0 | Software diagrams built from the real code, played as a walk-through clip for tech explainers and SaaS ads (`guides/tools/archify.md`) |
| **3dviz-pro-max** (viettranx) | MIT | A catalog of measured 3D decisions for three.js and Blender scenes (`guides/tools/3dviz-pro-max.md`) |
| **directing-stickman-videos** (kaomei) | MIT (music CC BY 4.0: credit it) | Stickman and whiteboard videos in 20 looks (`guides/tools/directing-stickman-videos.md`) |
| **explainer-video** (kaomei) | MIT | Explainer, data and launch films drawn in code (`guides/tools/explainer-video.md`) |
| **GameFactory-3A** (OpenDCAI) | Apache-2.0 (some generators paid, some weights non-commercial) | Game assets and playable scenes from a brief, for a game made or faked in a film (`guides/tools/gamefactory-3a.md`) |
| **Holo Card Studio** (EverettFish) | MIT (sample art excluded) | Foil and lenticular collectible cards in Blender and the browser (`guides/tools/holo-card-studio.md`) |
| **OpenMotion** (nexu-io) | Apache-2.0 | A motion-film studio with agent skills for directing, recreating and editing (`guides/tools/openmotion.md`) |
| **pixelfx** (patch-gg) | MIT (its gallery font is not) | Ready-made pixel effects with acting: fire, magic, impacts, weather, UI (`guides/tools/pixelfx.md`) |
| **Scenario** | Paid connector, free skills | Many paid AI models in one connector, plus free expert skills; price stated first (`guides/tools/scenario.md`) |
| **dream-loop** (achimala) | MIT | Not films on its own: the build-to-a-target-picture loop with a blind judge, for any built 3D or code shot (`guides/tools/dream-loop.md`) |

## Connectors and helper skills around the film

Not film tools, but they help a stage. Offer one only when that stage needs it; most makers need none of them.

| Tool | Licence | Helps with | Not for |
|---|---|---|---|
| **BlenderKit** | Add-on open source (GPL); some assets free, a paid plan for the rest | Ready-made models, materials and HDRI skies dropped into a Blender set (`guides/tools/blender.md`) | Anything outside Blender; assets used without checking their licence |
| **Kubai Icons** (kubai087) | Icons MIT; the skill itself source-available (no selling, no changed copies) | Animated icons in one matching style, and 5,300 ready icons for labels, lists and end cards | Characters and scenes |
| **Blender MCP** (ahujasid/mcp-for-blender) | Open source (GPL), community add-on | Claude building and changing scenes in the open Blender (`guides/tools/blender.md`) | Anything outside Blender |
| **Playwright** | Open source (Apache) | The headless browser this skill can render with; also reading sites for research | It is already the fallback in `render.mjs` |
| **chrome-devtools-mcp** | Open source (Apache) | Finding why a `film.html` page breaks (console errors, slow frames) | Rendering films |
| **claude-video** (bradautomates, the `/watch` skill) | MIT | Watching any video: scene-change frames, captions or a transcript, optionally Gemini watching it. Odysseus uses it to look at a reference before `brain.mjs analyze` and at every finished cut. Install: `/plugin marketplace add bradautomates/claude-video` then `/plugin install watch@claude-video` | Measuring cuts and pace: `brain.mjs analyze` keeps those numbers |
| **claude-video-effects** (Vibha-Ramprakash, `/effects`) | PolyForm Shield: free for the maker's own videos and client work; never bundled or resold | 56 talking-head effects run locally with ffmpeg (words behind the head, spotlight, tier list, comment box, speed ramp), face kept clear. A draft to check, with no sound or captions | Anything but a person talking to camera |
| **Competitive Ads Extractor** (awesome-claude-skills) | Free, open source | The ad stage: pulling a rival's live ads from the public ad libraries to study their offer, hook and picture before writing ours (`guides/kits.md`) | Copying an ad: take the angle they missed, never their words or pictures |
| **MarkItDown** | Open source (MIT) | Research: PDFs, Word, slides and spreadsheets turned into clean text for the fact sheet | Pictures and films |
| **Figma Context MCP** | Open source (MIT) | Reading a maker's Figma frames for thumbnails, brand kits or UI shown in a film | Animation |
| **Robust Video Matting** (PeterL1n) | GPL-3.0: a separate program, never copied in | A person cut out of moving footage with soft hair edges, when `cutout.mjs` (still pictures) is not enough; needs a graphics card and its model file. Named, not tested here | Flat drawn cutouts: `cutout.mjs` and the fringe check do those |
| **Qwen3-TTS** (QwenLM) | Apache-2.0 code; read the model card before paid work | A free voice made on the maker's own computer, designed or cloned; needs a graphics card. The maker picks the voice tool. Named, not tested here | Cloning a real person without their consent |
| **Stickman-Studio** (atharv01h) | MIT | A free offline Windows app that turns a script into a voiced stick figure film the maker can then edit by hand. Named, not tested here | A new look: the stick figure looks are in `guides/style-kits.md` |
| **Taste Skill**, **UI UX Pro Max**, **Impeccable**, **Magic MCP** | Open source | Websites and app screens: a landing page, a link-in-bio page, a fictional app's screens to record | Films: those follow `guides/no-slop.md` and the style's plan |
| **claude-mem**, **graphify**, **codegraph**, **repomix** | Open source | Memory and maps of code projects | Films: Odysseus keeps its own memory in the brain (`brain.mjs`) |
| **superpowers**, **Anthropic Skills**, **agent-skills**, **agentic-awesome-skills** | Open source (Anthropic Skills: check each skill's licence) | Coding method and general skills | Choosing among installed skills: use `toolbox.mjs` (`parts/loop.md`, "Too many skills") |

## How to offer them

1. Run `node scripts/ways.mjs --look 2d|3d|real` and `node scripts/advise.mjs <project>`; they say what is already installed.
2. Give two or three that fit the look, the machine and the maker's time, with this guide's line for each, and recommend one: what is already here wins a tie.
3. Say what each will cost: disk, render time, learning, and any licence limit that applies to the maker (a company over $1M on Unreal, over $200,000 on Unity, a larger company on Remotion).
4. Install only after a yes, from the official link, and test it on one shot before the whole film.
