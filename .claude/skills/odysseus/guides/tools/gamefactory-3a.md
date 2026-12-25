# GameFactory-3A: game assets and playable scenes from a brief (three.js, Blender, Godot, Unity, UE5)

**Use it for** a game made or faked for a film: a playable three.js scene recorded as footage, a grey-boxed level, generated props and characters checked before they go in, rigged motion, game effects (smoke, fire, explosions, ink, frost, cyber) and cutscene clip prompts. Its most useful free parts are the rules and the three.js kit: honest material presets, bevelled boxes, a fitted sun shadow, contact shadows, a camera rig with damped follow and capped impact shake, and a framing check. **Not for** films with no game in them, 2D or pixel looks (`guides/tools/pixelcore.md`), or anything where its paid generators would be the only route.

**Licence and install.** The code is free and open source (Apache-2.0, OpenDCAI, github.com/OpenDCAI/GameFactory-3A). Two warnings before using anything beyond the rules and the three.js kit:
- **Paid generators.** Its 3D, image, video, voice and music steps can call paid services (Tripo, Meshy, Tencent Hunyuan, Volcengine Seedream and Seedance, MiniMax, ElevenLabs, ByteDance speech). Each call costs credits on the maker's own account. Quote it first with `spend.mjs --check` and log it with `--add`; prefer the free routes (Blender, code, a local model) and use a paid one only with the maker's yes.
- **Weights that forbid commercial use.** Some local models it downloads are non-commercial: the Woosh sound weights (CC BY-NC), the PartField checkpoint (NVIDIA, non-commercial), the MoMask motion checkpoints (trained on AMASS, non-commercial), and WorldMirror (its own community licence). Anything they make must not go into a monetised film unless the maker has checked and accepted those terms. A few sample models are CC BY 4.0 (credit them).

Its install scripts are opt-in and one runs `sudo apt` (Linux only); read a script before running it. After installing, `node scripts/toolbox.mjs scan` files it under the make department.

**How it runs.** A coding agent reads its skills (`agent_skills/`: engine notes, asset checks, game feel, effects, cutscene direction) and builds the game in the chosen engine. For three.js the `@a3game/playable` kit gives the material presets, the camera strategies and the feedback rig; a recording hook steps the scene frame by frame for capture.

## Method inside an Odysseus project

1. **Pick the style first, then the tool.** `find.mjs` and the style's video plan set the brief; GameFactory-3A is one way to build the game in it.
2. **Grey box first, then one hero model all the way through** (`guides/game.md`): the level must read before it is dressed.
3. **Check every generated or downloaded model before it goes in:** facing, invented floor, budget by role (`guides/game.md`, "A generated or downloaded model").
4. **Make it look made** with the three.js rules in `guides/tools/threejs.md`, "Make it look made"; camera rules in `guides/camera.md`, "Camera in code films".
5. **Record play as footage:** script the input so a take plays the same on every render, step frames by index, then finish like any film (`frames.mjs`, `review.mjs`, the audit).

## Pitfalls

A paid generation started without a quote; a non-commercial weight's output in a monetised film; a prompt that asks a model to leave something out (it adds it anyway: ask for the part you want); decimating a textured model instead of generating it again lighter; shake fired on a swing instead of a confirmed hit; two pieces of code both moving the camera.

## Styles it makes best

`game-engine-scenes`, `machinima-real-time-engine`, `game-devlog`, `clean-game-cinematic-valorant`, `military-shooter-trailer`, `racing-sim-photoreal`, `low-poly`, `energy-aura`, `frost-growth`.
