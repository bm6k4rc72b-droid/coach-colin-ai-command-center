# Mortal Kombat vs Dragon Ball character library

Fan-project fighters built in headless Blender for Last Assize and for Unreal Engine 5 projects in this repository. Personal fan use. Not affiliated with the rights holders.

Roster: Scorpion, Sub-Zero, Raiden, Liu Kang, Kitana, Shao Kahn, Goku, Vegeta, Piccolo, Gohan, Frieza, Cell.

## Layout

Each folder holds:

- `<name>.glb` — skinned mesh for the browser game
- `<name>.fbx` — same rig for Unreal Engine 5 (Y-up, −Z forward)
- `README.md` — notes for that fighter

Rebuild everything:

```bash
blender -b --factory-startup --python assets/characters/mk-vs-dbz/build_fighters.py
```

## Rig

Bone names follow the UE Mannequin / Mesh2Motion human:

`root`, `pelvis`, `spine_01`, `spine_02`, `spine_03`, `neck_01`, `head`,
`clavicle_l/r`, `upperarm_l/r`, `lowerarm_l/r`, `hand_l/r`,
`thigh_l/r`, `calf_l/r`, `foot_l/r`, `ball_l/r`, and two joints per finger.

Rest pose is a T-pose, metres, Blender Z-up. UE5 Manny is an A-pose, so use the IK Retargeter when you move clips across. Mesh2Motion locomotion, hit reacts and falls live in the bot store under `mesh2motion/ue_mannequin/`.

## Swap-in

Replace `<id>/<id>.glb` with a skinned GLB that uses the same bone names, then run `node build.mjs assize`. At runtime, `LA.swapBody(id, arrayBuffer)` replaces one fighter without a rebuild. Hero meshes for Goku and Scorpion can drop in this way when they arrive.
