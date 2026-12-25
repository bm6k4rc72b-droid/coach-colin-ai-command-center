# Godot: light real-time 3D and 2D

**Use it for** low-poly and game-like scenes, toy-like 3D, isometric worlds, pixel and sprite worlds, and anything interactive (a playable explainer, a web toy). Small, fast, runs on modest machines. **Not for** film light or near-real people (Blender or Unreal).

**Licence and install.** Free and open source (MIT), under 200 MB, no account: https://godotengine.org/download. Use the latest stable 4.x.

**How Claude drives it.** Godot scenes (`.tscn`) and scripts (GDScript, `.gd`) are plain text, so Claude writes them directly. The command line runs a scene headless and its Movie Maker mode writes every frame to disk at a fixed frame rate, whatever the machine's speed: `godot --path <project> --write-movie frames/frame.png --fixed-fps 30 --quit-after <frames> res://shot.tscn`. For a live link, so Claude sees the running game instead of guessing from files, see "Live link" below.

## Method

1. **Key still and shot list** as in `parts/make.md`.
2. **Project:** a new project; the Forward+ renderer for 3D light, Compatibility for simple 2D or old machines. Set the window size to the film's (1920x1080 or 1080x1920).
3. **Scene:** a Node3D root with a WorldEnvironment (sky, fog, glow, tonemap), one DirectionalLight3D with shadows, a Camera3D. Models from Blender as `.glb`.
4. **Motion:** an AnimationPlayer per shot, keyed by time, so every frame comes from time alone; no physics or random numbers that differ per run (seed them).
5. **Render:** Movie Maker mode as above (PNG frames; `.avi` is quick but lossy). Run long ones under `node scripts/watch.mjs`.
6. **Finish:** ffmpeg to MP4, then `finish.mjs` and the mix.

## Pitfalls

Frame rate not fixed (always `--fixed-fps`); shadows shimmering on a moving camera (raise shadow resolution, tune the shadow split); glow over the whole frame (raise its threshold); imported models at the wrong scale (fix in Blender, export again).

## Live link: the agent sees the running game

Text files and the command line are enough for a film shot. For a game, a live link lets Claude run the project, read its errors, look at a screenshot and try again. A live link runs code inside the editor, so the guards for every app server hold (`guides/tools/editors.md`, "Adobe apps and Final Cut"): the maker's yes before installing, one server at a time, the project backed up first.

| Pick | Licence | What it adds |
|---|---|---|
| [Coding-Solo/godot-mcp](https://github.com/Coding-Solo/godot-mcp) (first pick) | MIT | Starts the editor, runs the project and hands the debug output and errors back |
| [Erodenn/godot-mcp-runtime](https://github.com/Erodenn/godot-mcp-runtime) | MIT | Runs a scene, takes screenshots and sends input, so Claude plays it to check its own work; Node |
| [hi-godot/godot-ai](https://github.com/hi-godot/godot-ai) | MIT | Builds scenes inside the open editor |
| [tugcantopaloglu/godot-mcp](https://github.com/tugcantopaloglu/godot-mcp) | MIT | Scenes, runs and Movie Maker renders |
| [tomyud1/godot-mcp](https://github.com/tomyud1/godot-mcp) | MIT | Edits a live editor with undo |
| [regiellis/godot-mcp-go](https://github.com/regiellis/godot-mcp-go) | MIT | Headless build, inspect and test commands |

Others that do the same job, all MIT: [ee0pdt/Godot-MCP](https://github.com/ee0pdt/Godot-MCP), [fennaraOfficial/fennara-godot-ai](https://github.com/fennaraOfficial/fennara-godot-ai), [HaD0Yun/Doyunha-Gopeak](https://github.com/HaD0Yun/Doyunha-Gopeak), [beckettlab/beckett-godot-mcp](https://github.com/beckettlab/beckett-godot-mcp), [Aureliolo/gdharness](https://github.com/Aureliolo/gdharness), [Exonfang/gdllm-godot-agentic-harness](https://github.com/Exonfang/gdllm-godot-agentic-harness), [Glade-tool/glade-mcp](https://github.com/Glade-tool/glade-mcp) (Glade also drives Unity). Godot know-how as a skill pack: [jame581/GodotPrompter](https://github.com/jame581/GodotPrompter) (MIT). Licences read on GitHub on 2026-12-21; none of these has been run here yet, so try one on a copy of the project first. Whichever is used, the game is still checked by playing it: a browser export through `play.mjs` (`guides/game.md`, "Make the game").

## Add-ons for shots and games

Free add-ons the maker installs from the Godot Asset Library or GitHub. Licences read on GitHub on 2026-12-21; none of these has been run here yet, so try one on a copy of the project first.

- **Camera:** [ramokz/phantom-camera](https://github.com/ramokz/phantom-camera) (MIT): follow, look-at and group framing, the Cinemachine of Godot.
- **Sky and space:** [TokisanGames/Sky3D](https://github.com/TokisanGames/Sky3D) (MIT), a day and night sky; [tiffany352/godot-starlight](https://github.com/tiffany352/godot-starlight) (MIT), a star field from real star positions; [cuberact/godot-cuberact-planet-chunked-lod](https://github.com/cuberact/godot-cuberact-planet-chunked-lod) (MIT), one planet from orbit down to the ground.
- **Sets:** [TheDuckCow/godot-road-generator](https://github.com/TheDuckCow/godot-road-generator) (MIT), roads with moving traffic; [JekSun97/gdTree3D](https://github.com/JekSun97/gdTree3D) (MIT), trees; [yabadabu/godot_flow](https://github.com/yabadabu/godot_flow) (Apache-2.0), set building from node graphs; [gdquest-demos/godot-4-procedural-generation](https://github.com/gdquest-demos/godot-4-procedural-generation) (code MIT, art CC BY 4.0), level and world-map recipes; [papercraftgames/folded-paper-engine](https://github.com/papercraftgames/folded-paper-engine) (MIT), a level made in Blender with its gameplay marked there.
- **Characters:** [matmadness/HumanShaders](https://github.com/matmadness/HumanShaders) (MIT), skin and eyes; [ismailivanov/TressFX-Godot](https://github.com/ismailivanov/TressFX-Godot) (MIT), strand hair; [blugart-dev/kickback](https://github.com/blugart-dev/kickback) (MIT), hit and stagger reactions from physics (the drawn version is in `guides/motion-cycles.md`, "Hit reaction"); [gdquest-demos/godot-4-3d-third-person-controller](https://github.com/gdquest-demos/godot-4-3d-third-person-controller) (code MIT; its art is CC BY-NC-SA, so use the code and your own model).
- **Feel:** [Kelpekk/Juicee](https://github.com/Kelpekk/Juicee) (MIT); the numbers to start from are in `guides/game-design.md`, "5. Engine and build order".
- **Release:** [abarichello/godot-ci](https://github.com/abarichello/godot-ci) (MIT) exports a web build and uploads it to itch.io from a build job. The maker owns the account and presses publish (`guides/game-design.md`, "9. Release road and money").
- **Dialogue and choices:** `guides/game.md`, "A story with choices".

## Styles it makes best

`low-poly`, `voxel`, `isometric-illustration`, `gta-2000s-low-poly-city`, `game-engine-scenes`, `hd-2d`, `pixel-art`.
