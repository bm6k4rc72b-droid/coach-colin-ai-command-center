# cinderhook

Original fighter for Last Assize: Clash of Realms. Not a likeness of any commercial character.

- Rig: UE Mannequin-compatible bone names (`pelvis`, `spine_01`..`spine_03`, `clavicle_l/r`, `upperarm_l/r`, `thigh_l/r`, fingers).
- Rest pose: T-pose, metres, Blender Z-up. FBX exported Y-up, -Z forward for Unreal Engine 5.
- Files: `cinderhook.glb` (web), `cinderhook.fbx` (UE5).
- Style: ninja. Skin (0.72, 0.48, 0.34), cloth (0.12, 0.1, 0.09).

Import the FBX into UE5 as a Skeletal Mesh. Bone names already match the mannequin chains used by Mesh2Motion clips in this project's bot store. Rest pose is T-pose; use the IK Retargeter if the target is UE5 Manny (A-pose).

These meshes are stylized game models built from primitives in Blender. They are not MK11 or Sparking Zero quality: no scanned faces, no cloth sim, limited topology.
