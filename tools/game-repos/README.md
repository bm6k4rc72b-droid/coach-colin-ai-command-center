# Game-production repos (batch 17)

Nine repos the user listed, pinned and installed by `setup.sh` into `vendor/` (gitignored). Run
`tools/game-repos/setup.sh` (add `--avatars` for the Rocketbox avatar packs, about 100 MB).

| Repo | Pinned | What it is | Here (Linux cloud box) |
|---|---|---|---|
| [ch-bas/rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs) | a50fabd | Microsoft Rocketbox avatars (MIT) with a Three.js loader | Installed, loader built. Its `Sports_Male_01` body was the base mesh for the Crimson Raven hero |
| [GameFXAI/reverse-animate-anything](https://github.com/GameFXAI/reverse-animate-anything) | 5aeda9f | Retargets animation from a rigged character onto AI-generated 3D models (CLI, foot IK, GLB out) | npm install ok |
| [henney1000/3d-character-mocap-pipeline](https://github.com/henney1000/3d-character-mocap-pipeline) | 0dc53cf | 2D concept → rigged, motion-captured `.glb` (Blender pipeline, weapon socket tuner) | Cloned. Needs Blender 4.2+ and a Hugging Face token: run it on your PC (or here once newer Blender is installed) |
| [azakhary/humanoit](https://github.com/azakhary/humanoit) | 29ef3b4 | Shape, dress and animate 3D characters in the browser | npm ci ok (runs as a local web editor) |
| [earthtojake/swingverse](https://github.com/earthtojake/swingverse) | e9239ac | Open-world rope-swinging game in Three.js (reference for traversal physics) | npm ci ok |
| [voyager-so/physika](https://github.com/voyager-so/physika) | 3839fdf | Agent-driven Blender destruction physics (bakes and self-checks shots) | Python engine `physika==0.2.1` installed in a venv; its Blender add-on needs Blender 4.5+ |
| [maxliebscher/WeedsJS](https://github.com/maxliebscher/WeedsJS) | 08ca83d | Procedural plants and foliage grown in JavaScript (164 species, 39 biomes) | npm ci ok |
| [DaxingVFX/UE-VFX-Skill](https://github.com/DaxingVFX/UE-VFX-Skill) | 420d691 | Agent skills for Unreal Niagara VFX | Cloned; needs Unreal Engine 5 on Windows |
| [c2h5oh0802/photo-to-playable-metahuman](https://github.com/c2h5oh0802/photo-to-playable-metahuman) | 78ee8a5 | Photo → MetaHuman → playable UE5 character | Cloned; needs Unreal Engine 5 + MetaHuman on Windows |

The Blender download host is now allowed in the cloud environment, so a newer Blender (4.5/5.x) can be fetched in a
later session for physika's add-on and the mocap pipeline.
