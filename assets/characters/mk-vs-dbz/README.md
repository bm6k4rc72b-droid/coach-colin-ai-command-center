# Clash of Realms character library

Original fighters built in headless Blender for Last Assize and for Unreal Engine 5 projects in this repository.

These are **not** Mortal Kombat or Dragon Ball characters. The public repo requires original names, art and likenesses, so the cast is an original roster with the same fighting roles: chain-hook ninja, ice ninja, storm monk, fire martial artist, fan fighter, iron emperor, star martial artist with a gold-hair form, armoured prince, green-skinned guardian, young star fighter, horned tyrant, and a perfected bio-warrior.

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

## Quality

These are stylized game meshes made from primitives: readable silhouettes, costumes and colours, automatic weights, no scanned faces, no film-quality topology. They are a reusable starting kit, not MK11 or Sparking Zero models.
