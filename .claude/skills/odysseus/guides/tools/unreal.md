# Unreal Engine 5: near-real worlds in real time

**Use it for** near-real places and people, big environments, many shots in one set, and anything that must look filmed without paid AI video. **Not for** inked, painted or flat 2D looks (Blender or the 2D tools do those better), or a single quick object shot (Blender is lighter).

**Licence and install.** Free from the Epic Games Launcher; source available, not open source. Free for people and companies under $1M a year; film, TV and other linear video pay no royalty; larger non-game companies pay a seat fee. Check `scripts/fresh.json` ("Free tool licences") is current. Needs 50 to 100 GB with content and a graphics card with 8 GB or more.

**How Claude drives it.** Turn on Unreal MCP in the editor (Epic's plugin) so Claude can build and change the level; or Claude writes Python for the editor's Python console (Edit > Plugins > Python Editor Script Plugin). Final frames come from Movie Render Queue, which can run from the command line.

## Method

1. **Key still first**, as in `guides/blender.md`: one approved picture of the hero frame. Unreal will match light and scale well; it will not invent a look.
2. **Project:** a Film/Video & Live Events template (or Blank), Lumen and Nanite on (the default in UE5). Set the level's frame rate to the film's (24, 25 or 30).
3. **World:** build or import the set (Fab, Epic's store, has free and paid assets, Quixel Megascans among them; check each asset's licence for the maker's use). Real scale matters: Lumen light and depth of field are physical.
4. **Light:** one Directional Light as the sun, Sky Atmosphere, Sky Light and Exponential Height Fog with volumetric fog for air and beams. Practicals as point or rect lights. A Post Process Volume (unbound) sets exposure by hand: auto exposure pumps between shots.
5. **People:** MetaHuman for near-real faces and bodies (`guides/tools/metahuman.md`); Mixamo or the Unreal animation sample for body motion (`guides/tools/mixamo.md`). Never a hand-modelled hero person.
6. **Shots:** a Level Sequence with Cine Camera Actors: real focal lengths (`guides/camera.md`), filmback, focus distance tracked to the subject. One sequence per shot, joined in a master sequence, so a shot can be redone alone.
7. **Test still:** render one frame of each shot in Movie Render Queue at final settings. Compare with the key still before rendering the rest.
8. **Render:** Movie Render Queue to a PNG or EXR image sequence (never straight to MP4), anti-aliasing with temporal samples (8 to 16) to clean Lumen noise and motion blur, warm-up frames on so the first frames are not dark. Run long renders under `node scripts/watch.mjs`.
9. **Finish:** encode with ffmpeg, then `finish.mjs`, `qc.mjs` and the mix like any film.

## Settings that matter

- **Lumen noise or flicker:** more temporal samples, Lumen final gather quality up in the Post Process Volume, or Path Tracer for still-heavy hero shots (much slower, film-clean).
- **Exposure:** manual in the Post Process Volume; auto exposure changes brightness mid-shot.
- **Motion blur and depth of field** are set on the Cine Camera; check both on the test still.
- **Scale and units:** 1 unit = 1 cm. A wrong-scale set makes light and focus look like a toy.

## Pitfalls

Shaders compiling on the first render (wait for them, or the frames show grey); textures still streaming in (warm-up frames, or turn texture streaming off for the render); a looping idle on every background person in step; MetaHuman hair at a distance (use the lower hair LOD carefully); marketplace assets with a licence that excludes the maker's use.

## Live link: other ways for the agent to drive the editor

Epic's own Unreal MCP plug-in (above) is the first pick. These add what it lacks. A live link runs code inside the editor, so the guards for every app server hold (`guides/tools/editors.md`, "Adobe apps and Final Cut"): the maker's yes before installing, one server at a time, the project backed up first.

| Pick | Licence | What it adds |
|---|---|---|
| [tumourlove/monolith](https://github.com/tumourlove/monolith) | MIT | Sequencer, Niagara and materials |
| [db-lyon/ue-mcp](https://github.com/db-lyon/ue-mcp) | MIT | Levels, materials, lights and renders |
| [softdaddy-o/soft-ue-cli](https://github.com/softdaddy-o/soft-ue-cli) | MIT | A running editor from plain commands: spawn actors, Sequencer, screenshots |
| [ueboxai/uebox](https://github.com/ueboxai/uebox) | Apache-2.0 | Builds a level or a Sequencer shot and checks it |
| [Codeturion/unreal-api-mcp](https://github.com/Codeturion/unreal-api-mcp) | MIT | Looks up the exact Unreal API, so Claude does not write calls from memory |
| [TypeDreamMoon/DreamFX](https://github.com/TypeDreamMoon/DreamFX) | MIT | Niagara particle effects written as text |

Others that do the same job: [kevinpbuckley/VibeUE](https://github.com/kevinpbuckley/VibeUE), [Italink/UnrealClientProtocol](https://github.com/Italink/UnrealClientProtocol), [ibrews/ue5-mcp](https://github.com/ibrews/ue5-mcp) (all MIT), [IvanMurzak/Unreal-MCP](https://github.com/IvanMurzak/Unreal-MCP) (Apache-2.0), [aadeshrao123/Unreal-MCP](https://github.com/aadeshrao123/Unreal-MCP) (MPL-2.0) and [Natfii/ue5-mcp-bridge](https://github.com/Natfii/ue5-mcp-bridge) (MIT with a credit line it requires). Licences read on GitHub on 2026-12-21; none of these has been run here yet, so try one on a copy of the project first.

## Add-ons for big shots

- **Crowds:** [LukasFratzl/TurboSequence](https://github.com/LukasFratzl/TurboSequence) (MIT), thousands of animated people in one stadium, army or city shot; [DigiLogicLabs/dll-mass-units](https://github.com/DigiLogicLabs/dll-mass-units) (Apache-2.0), crowd simulation for battles. Break the loop: no two neighbours in step (Pitfalls).
- **One scene in Blender and Unreal at once:** [RoboticHuman/OpenUSDConnect](https://github.com/RoboticHuman/OpenUSDConnect) (Apache-2.0) keeps them in sync through USD.
- **A real room as a set:** [amirmushichge/unreal-home-wizard](https://github.com/amirmushichge/unreal-home-wizard) (Apache-2.0) turns photos of a room into a walkable set; the photo rules are in `guides/capture.md`, "Photos into a model".
- **A real place:** land from elevation data comes in through `guides/capture.md`, "Real land from elevation data".

Licences read on GitHub on 2026-12-21; none of these has been run here yet, so try one on a copy of the project first.

## Styles it makes best

`cinematic-photorealism`, `photoreal-reconstruction`, `game-engine-scenes`, `machinima-real-time-engine`, `racing-sim-photoreal`, `clean-painterly-game-cinematic`. Any `cinema` or near-real recipe whose key still shows real places and people.
