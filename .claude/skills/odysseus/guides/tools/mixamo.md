# Mixamo: auto-rig and stock body motions

**Use it for** a 3D character that needs a skeleton fast, and stock motions (walks, runs, idles, gestures, fights, dances) for Blender, Unreal, Godot or Unity. **Not for** facial animation, motions that touch props precisely, or acting that must be specific (key by hand on top).

**Licence and install.** Free with an Adobe account, not open source: https://www.mixamo.com. Characters and motions may be used in commercial work; check its current terms in `scripts/fresh.json` ("Free tool licences"). It is a website: nothing to install, and Claude cannot log in for the maker.

## Method

1. **Export the character** from Blender as FBX in a T-pose or A-pose, one mesh, no rig (a Meshy character goes through Blender first: its own file errors here; `guides/tools/meshy.md`).
2. **Upload**, place the markers (chin, wrists, elbows, knees, groin), let it rig.
3. **Pick motions**; set "In Place" for walks that the camera or a path will carry; download as FBX, 30 fps, with skin for the first and without skin for the rest.
4. **Bring into the tool:** Blender (import FBX, then combine actions in the NLA editor), Unreal or Godot (retarget to the skeleton).
5. **Blend** motions with 6 to 12 frame transitions and key small personal touches on top, so it does not look stock.

## Motion feel for action

- **Split an attack into phases** and time each one: approach, wind-up, impact, airborne, landing, recovery. A stock clip played straight through has no wind-up worth reading.
- **Impact lands on the frame of contact,** not on the swing: the recoil, the sound, the mark and any camera shake fire then, together. Shake alone is not impact.
- **Frame both bodies, weapons and jumps included,** and check the vertical movement, not only a walk across the floor.
- **Never freeze the whole scene for drama;** slow one beat, then return to normal speed.

From GameFactory-3A (Apache-2.0), in our own words.

## Pitfalls

Feet sliding (match the walk's speed to the path, or use "In Place" and move the root); hands through the body on bulky characters (adjust the arm spacing slider); everyone using the same idle in step (offset the start frames). More free motions: the Quaternius Universal Animation Library (CC0). A creature or object that is not a humanoid: rig it with UniRig instead (`guides/tools/blender.md`, "Rigging something that is not a person").

**Check the bone map before trusting it.** Download with Keyframe Reduction set to none. Count the nine key bones the automatic map found: hips, spine, head, both arms, both legs, both hands. 8 or 9 can go straight through; 6 or 7 need a quick look; 4 or 5 need a careful check; under 4, write the map by hand. Twisted or reversed limbs are almost always a left/right swap or a bone roll. Test with an idle or a walk before anything complex. The installed blender-animation skill's `retarget.py --show-map` does the mapping.

- **Rest poses must match.** A T-pose source on an A-pose rig twists the shoulders: pose the target's rest like the source's first frame.
- **Before importing,** set the scene's frame rate to the motion's. Import Mixamo FBX with automatic bone orientation on. Import BVH from centimetres with scale 0.01, native rotation and "update scene fps".
- **A good retarget** copies each bone's world rotation change from its rest pose, so bone rolls, axes and proportions stop mattering; the hip travel is scaled by the ratio of hip heights. `retarget.py` works this way.
- **Clean mocap:** thin the keys (decimate ratio 0.3 to 0.5), smooth with the Butterworth filter, and pin sliding feet with IK before baking.
- **Bake with visual keying,** then mute the rig's constraints, or they keep overriding the keys. A Cycles F-curve modifier only previews a loop; bake it before export.
- **NLA strips** need their action slot set (`strip.action_slot`) when an action has several slots.

Retarget and mocap clean-up rules checked against EL4CTEO/blender-skills (MIT, v1.2.0), rewritten in our own words.

## Styles it makes best

`game-engine-scenes`, `machinima-real-time-engine`, `low-poly`, `giant-set-tiny-figures`.
