# fanblade

Original fighter for Last Assize: Clash of Realms. Not a likeness of any commercial character.

- Rig: UE Mannequin-compatible bone names (`pelvis`, `spine_01`..`spine_03`, `clavicle_l/r`, `upperarm_l/r`, `thigh_l/r`, fingers).
- Rest pose: T-pose, metres, Blender Z-up. FBX exported Y-up, -Z forward for Unreal Engine 5.
- Files: `fanblade.glb` (web), `fanblade.fbx` (UE5).
- Style: fan. Skin (0.8, 0.62, 0.5), cloth (0.42, 0.12, 0.28).

Import the FBX into UE5 as a Skeletal Mesh. Bone names already match the mannequin chains used by Mesh2Motion clips in this project's bot store. Rest pose is T-pose; use the IK Retargeter if the target is UE5 Manny (A-pose).

These meshes are stylized game models built from primitives in Blender. They are not MK11 or Sparking Zero quality: no scanned faces, no cloth sim, limited topology.
