# Credits

Clone Wars: The Outer Rim is a personal reskin. These open-source projects and assets are used in this folder. License texts are in `licenses/`.

## Used

| Source | License | How it is used |
| --- | --- | --- |
| [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), converted by [rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs) | MIT | Five low-detail rigged adults stand as civilians and refugees in the Christophsis court and at the war starts. Shared Rocketbox idle and talk clips play on them. |
| [WeedsJS](https://github.com/maxliebscher/WeedsJS) | MIT | `createPlantGeometry` baked royal fern, ostrich fern, bracken, wall fern, ivy, sedge and painterly grass. Felucia uses the ferns and grass. Christophsis and Ringo Vinda use wall fern, ivy and sedge in the cracked ground. WeedsJS also carries the ProcThreeTree notice in `licenses/WeedsJS-NOTICE`. |
| [SuperSplat splat-transform](https://github.com/playcanvas/splat-transform) (the PlayCanvas tool SuperSplat uses) | MIT | Converted the CC0 shrine scan from SPZ to PLY and dropped spherical harmonics so the backdrop stays small. |
| Haneki shrine scan, published as CC0 by [wakufactory](https://www.wakufactory.jp/wxr/splats/sample.html) | CC0 | Thinned to 7,952 Gaussians and drawn as a distant backdrop. |
| [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | CC0 | Earlier `Sword_Attack` and `Sword_Idle` retargets remain in the move data that times saber hits. Visible locomotion and saber poses now come from Mesh2Motion. |
| [Rapier](https://rapier.rs) | Apache-2.0 | Already in the game. Sliced droids now throw pieces cut from the droid mesh, not only boxes. |
| [Three.js](https://threejs.org) | MIT | Renderer, GLTFLoader, Meshopt decoder, SkeletonUtils. |
| [Daedala](https://github.com/metavert-io/daedala) and [Shatterlab](https://github.com/metavert-io/shatterlab), Metavert LLC | MIT | Brick walls use Daedala's CPU bond solver: bricks and mortar held by bonds that carry stress and break, stepped on this game's Rapier world. Glass and Christophsis crystal use Daedala Voronoi cells and break into shards, following Shatterlab's material split. Three stays at r160. The WebGPU solvers are not used. License texts are in `licenses/Daedala-LICENSE` and `licenses/Shatterlab-LICENSE`. |
| Anakin hero model, supplied by Colin | Personal project model | `assets/hero/anakin_web.glb`, 60k triangles, 2K textures, Mixamo-style skeleton with a `saber_socket` on the right hand. Mesh2Motion clips retargeted onto this skeleton play through an AnimationMixer. Touch and `?lowhero` keep the low-poly Anakin. |
| [Mesh2Motion](https://mesh2motion.org) human animations | CC0 | 27 clips on Anakin's skeleton (`assets/hero/anakin_m2m.glb`): idle, walk, run, armed walk and run, light cuts, heavy, guard, guard hit, parry, Force pushes, hit, death, jump, fall, land, dodge and saber dash. The same library, retargeted onto the game rig, drives Obi-Wan, clones, droids, Ventress and Dooku. Code is MIT; the animations are CC0. |
| Revan Saber Lab recordings, supplied by Colin | Personal project audio | 43 WAV clips in `assets/audio/saber`. Source recording: `Recording 2026-09-25 091554.mp4`. Credit line from `audio/source.json`: Lost & Found / Saberwave, identification visible in the recording. Processing noted there: trimmed excerpts, DC filtering, normalized levels, boundary fades, and a hum overlap crossfade. Banks: Lost & Found, Brightsaber, Red Knight, Generator, Duskwarden, Afterglow, Tierfon, plus the aggressive swing set, clash, retract, ignite, hum and training blaster. |

## Tried, and not shipped

| Source | Why it is not in the build |
| --- | --- |
| [Humanoit](https://github.com/azakhary/humanoit) | The editor code is MIT. The realistic body and face come from MetaHuman character files under the Unreal Engine terms, and those files are not redistributable in this public repository. The procedural Anime body is a stylized head rig, not a realistic Anakin or clone. No Humanoit mesh is shipped. |
| [3D Character and Mocap Pipeline](https://github.com/henney1000/3d-character-mocap-pipeline) | Image-to-3D needs a Hugging Face token, a Mixamo login, or a local NVIDIA GPU. None of those were available, and the GPU path is outside the no-GPU rule. The saber stays parented to the right-hand bone, which is the socket the pipeline tunes. |
| [Reverse Animate Anything](https://github.com/GameFXAI/reverse-animate-anything) | The retargeter expects a Biped `Bip001` source. Rocketbox bones are named `Bip01`, and the Quaternius combat clips use Unreal mannequin names. The clips were retargeted onto this game's own rig instead. |
| [Spark](https://github.com/sparkjsdev/spark) | Spark 2.5 requires Three.js r180 or newer. This game is built on Three.js r160, and the page uses its own render passes. The CC0 scan is drawn with a small point-splat shader instead, at a low Gaussian count. |
| [SuperSplat editor](https://github.com/playcanvas/supersplat) | The editor is a browser app. Its command-line decimator needs WebGPU, which this machine does not have. Conversion still used PlayCanvas `splat-transform`. |
| [swingverse](https://github.com/earthtojake/swingverse) | Wall-running would add a move the current controls do not have. The air-control idea is used: in the air the Jedi keeps more of the speed already gained, and the Force jump throws blue wisps. |

## Still short of the concept art

The Jedi bodies are the game's own skinned meshes, with better stance clips, hair and capes. They are not film scans and not MetaHuman faces. The shrine splat is a real scan, and it is a Japanese shrine, not Geonosis or Christophsis. No openly licensed Clone Wars planet scan was available at a size a phone can draw.
