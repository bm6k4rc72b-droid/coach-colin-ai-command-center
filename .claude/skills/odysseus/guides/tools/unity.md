# Unity: real-time 3D, only if the maker already knows it

**Use it for** a maker who already works in Unity and has assets there. Otherwise Blender (stylised), Unreal (near-real) or Godot (light) is the better free choice for video.

**Licence and install.** Unity Personal is free under $200,000 a year in revenue and funding; above that a paid plan is required. Not open source. Install through Unity Hub. Check `scripts/fresh.json` ("Free tool licences").

**How Claude drives it.** C# scripts and editor scripts Claude writes; for a live link see "Live link" below.

## Method

1. Key still and shot list first.
2. **URP or HDRP:** URP for stylised and toon looks, HDRP for film light.
3. **Shots** on a Timeline with Cinemachine cameras: one Timeline per shot.
4. **Frames** with the Recorder package: image sequence at a fixed frame rate (it locks the frame rate during recording).
5. ffmpeg, `finish.mjs`, the mix.

## Pitfalls

Recording in real time instead of fixed time; post-processing that differs between editor and recorder; licence over the revenue limit.

## Live link: the agent drives the Unity Editor

A live link runs code inside the editor, so the guards for every app server hold (`guides/tools/editors.md`, "Adobe apps and Final Cut"): the maker's yes before installing, one server at a time, the project backed up first.

| Pick | Licence | What it adds |
|---|---|---|
| [CoplayDev/unity-mcp](https://github.com/CoplayDev/unity-mcp) (first pick) | MIT | Scenes, assets and scripts in the open editor; the most starred of these |
| [IvanMurzak/Unity-MCP](https://github.com/IvanMurzak/Unity-MCP) | Apache-2.0 | C# scripting, tests and screenshots; its sibling [Unity-AI-Animation](https://github.com/IvanMurzak/Unity-AI-Animation) (MIT) edits animation clips and state machines |
| [hatayama/unity-cli-loop](https://github.com/hatayama/unity-cli-loop) | MIT | Runs play mode and the tests from commands |
| [FunplayAI/funplay-unity-mcp](https://github.com/FunplayAI/funplay-unity-mcp) | MIT | Plays a scene and screenshots it, so Claude checks its own work |
| [TheArcForge/Hades](https://github.com/TheArcForge/Hades) | MIT | A map of which scene, prefab and asset uses which, read before editing |

Others that do the same job, all MIT: [isuzu-shiranui/UnityMCP](https://github.com/isuzu-shiranui/UnityMCP), [kitwright/unity-mcp](https://github.com/kitwright/unity-mcp), [bigdra50/unity-cli](https://github.com/bigdra50/unity-cli), [Glade-tool/glade-mcp](https://github.com/Glade-tool/glade-mcp). Not for paid work, by their licences: AnkleBreaker-Studio/unity-mcp-server (its own "open" licence, all rights reserved), jackwrichards/UnityMCP and swax/UnityMCP-VRC (CC BY-NC 4.0); quazaai/UnityMCPIntegration (MIT) has not changed since April 2025. Licences read on GitHub on 2026-12-21; none of these has been run here yet, so try one on a copy of the project first.

One idea that carries to any engine or to Blender: legs that walk by themselves ([Sopiro/Unity-Procedural-Animation](https://github.com/Sopiro/Unity-Procedural-Animation), MIT; the rule is in `guides/motion-cycles.md`, "Quadrupeds, robots and fantasy bodies").

## Styles it makes best

`low-poly`, `game-engine-scenes`, `machinima-real-time-engine`, `cinematic-platformer`.
