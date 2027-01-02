# greenreach

Original fighter for Last Assize: Clash of Realms. Not a likeness of any commercial character.

- Rig: UE Mannequin-compatible bone names (`pelvis`, `spine_01`..`spine_03`, `clavicle_l/r`, `upperarm_l/r`, `thigh_l/r`, fingers).
- Rest pose: T-pose, metres, Blender Z-up. FBX exported Y-up, -Z forward for Unreal Engine 5.
- Files: `greenreach.glb` (web), `greenreach.fbx` (UE5).
- Style: gi. Skin (0.28, 0.52, 0.3), cloth (0.42, 0.22, 0.55).

Import the FBX into UE5 as a Skeletal Mesh. Bone names already match the mannequin chains used by Mesh2Motion clips in this project's bot store. Rest pose is T-pose; use the IK Retargeter if the target is UE5 Manny (A-pose).

These meshes are stylized game models built from primitives in Blender. They are not MK11 or Sparking Zero quality: no scanned faces, no cloth sim, limited topology.
