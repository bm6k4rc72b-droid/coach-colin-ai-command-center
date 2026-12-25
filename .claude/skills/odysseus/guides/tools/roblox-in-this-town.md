# roblox-in-this-town: narrated Roblox story Shorts filmed in Roblox Studio (a know-how skill)

**Use it for** a narrated 9:16 story Short acted by block avatars in real-looking Roblox places ("In this town, ..." rule stories, eerie towns, comedy, warm stories), where Claude drives Roblox Studio over its MCP server: it builds the places from Creator Store kits, dresses the cast by code, draws a face set, plans every camera move to the spoken words and renders frame by frame. It is knowledge and a workflow, not code: Claude writes the maker's small toolkit with them in the first session. **Not for** a single Roblox-look picture (an image prompt from the library is enough), block worlds built in Blender (`guides/style-kits.md`), or anything that needs AI video.

**Licence and install.** MIT ("Copyright (c) 2026 the roblox-in-this-town contributors"; github.com/laSenu/roblox-in-this-town). It is markdown only: a `SKILL.md` and eleven reference pages, no scripts. Copy the folder to the agents' skills folder as `roblox-in-this-town/`. It needs Roblox Studio with its built-in MCP server switched on (Studio's Assistant settings, "MCP Servers"), Python 3.10 or newer and ffmpeg; the free voice (Kokoro) and word timing (faster-whisper) download a few hundred MB of models on first use. Set `StarterPlayer > AvatarJointUpgrade` to Disabled once by hand in the place file. Tested by its author on Windows. After installing, `node scripts/toolbox.mjs scan` files it under the make department.

**How it runs.** Once per maker (several hours, a lot of usage): check the setup, build the toolkit in the project (Studio client, Luau modules, plan resolver, stills tool, render loop, assembly, voice, quality report), run a two-sentence story through it, write `TOOLS.md`, choose the colour look from a three-way picture, pick a hero from 2 or 3 options and draw the face set. Per film, in a fresh chat: script and yes, voice and word times, plan and render the first place only (5 to 15 s) for a yes, then the rest in the background (about 0.3 to 0.9 s a frame; 15 to 35 minutes for 60 to 75 s), assembly and a measured quality report. Studio must stay visible on screen while frames render. Everything runs on the maker's computer; nothing is uploaded to Roblox without their yes.

## Method inside an Odysseus project

1. **Pick the style first, then the tool.** The Roblox town story look in `guides/roblox.md` (or `roblox`, `block-avatar-world` for a still) sets the brief; `guides/roblox.md` holds the whole method in Odysseus's words, so the skill is optional. Install it when the maker wants its step-by-step setup session.
2. **Story through Odysseus.** The triple hook, the story arc and `[PLANT]`/`[PAYOFF]` marks from `guides/script.md`, shaped as a rule story. The voice tool is the maker's choice; ask.
3. **One place before the rest.** The first place's stills sheet and clip pass `lookgate.mjs test` before more places are planned.
4. **Finish like any film.** Odysseus loudness wins (−14 LUFS, −1 dBTP, not the kit's −15). Captions stay inside the safe box (to y 1260 on 1080 x 1920). Then `frames.mjs`, `review.mjs` and the audit. Roblox kits go in `rights.md`.

## Pitfalls

A Studio window covered during a render (white frames, then every call times out); a depth-of-field or blur effect left by a plugin (soft faces, crawling edges); half-transparent body parts (flicker); a `WeldConstraint` on the face card (green square); `BillboardGui` stickers (missing from captures); R6 silently dropping layered clothes and new hair (count accessories); a camera left Scriptable (saved with the place, mouse look dead); kits with hidden scripts (strip them); word anchors that hit an earlier common word; one Studio-viewport crop of only about 534 px wide (slightly soft frames until a bigger capture is tested).

## Styles it makes best

The Roblox town story Short in `guides/roblox.md`, plus `roblox`, `block-avatar-world`, `roblox-brainrot-skit`, `roblox-era-obstacle-course`.

For the full method (numbers, Luau traps, camera tables, checks and rights), see `guides/roblox.md`.
