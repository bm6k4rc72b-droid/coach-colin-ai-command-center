# Sunday 1990 credits

## Mesh2Motion

Locomotion and action clips in `assets/m2m.bin` come from [Mesh2Motion](https://mesh2motion.org).

- Application code: MIT
- Human animations: CC0
- Clip list: https://app.mesh2motion.org/api/rigs/human/animations.json

The bake in `tools/m2m_bake.py` retargets those clips onto this game's player rig. Some human animations in the Mesh2Motion library are from Quaternius, also released as CC0 through Mesh2Motion.

Football stances, quarterback drops, blocks, catches and paired tackles in `src/keys.js` are original keyframes for this game.

## Other

- Three.js
- Jolt Physics / JoltPhysics.js (MIT)
- postprocessing
- MPFB2 bodies used to build `assets/player.bin` (CC0 output)
- Kimodo throwing clips already in `assets/moves.bin` (see `titans/THIRD_PARTY_NOTICES.md`)
