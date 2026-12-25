# Physics: things that fall, break and collapse

Read this when something in a 3D shot has to fall, snap, shatter, collapse, roll, drape or splash, and it must look like it has weight. It says when to simulate and when to key by hand, which solver to use, how to set up a break that reads, and which check must pass before the render. The Blender method around it is in `guides/blender.md`.

## Simulate or key it

- **Simulate** when many pieces have to agree with each other: a wall, a pillar, a stack, a bridge, a pile of coins.
- **Key it by hand** when one or two objects move and the timing belongs to a word or a beat. A keyed fall with one good bounce beats a simulation you cannot steer.
- **Do both for a hero break.** Key the thing that hits (its path and its moment are yours) and simulate only what it breaks. The hit then lands on the exact frame, and the pieces still behave.
- **Two failed bakes mean change the plan:** fewer pieces, a simpler shape, a wider shot, or key it.

## Which solver

| The job | Use | Why |
|---|---|---|
| A few things falling, stacks, dominoes, small props | Blender's own rigid bodies (`bkit.mjs`, physics group) | Nothing to install |
| A break in big blocks | Blender's rigid bodies, `fracture_mesh`, breakable fixed joints | Keeps large pieces whole |
| A hero break: a pillar, wall, bridge or tower turning to rubble | **Physika** (optional, free) | Finer rubble that settles, rough cut faces, flying chips |
| Cloth, capes, flags | Blender cloth (`guides/blender.md`, Special shots) | Works well with a settle run-in |
| Smoke, fire, water | Blender's fluid domain, low resolution first | Physika's own gas is still a preview |
| A crowd of pieces far away | Instanced objects, keyed drift | Nobody can see the collisions |

Offer Physika when the break is the point of the shot. Never install it without the maker's yes, and never make a film depend on it: Blender's own solver has to be able to finish the job.

## Setting up a break that reads

1. **Real sizes.** Work in metres at true size and apply the scale. A pillar modelled 2 cm tall falls like a toy.
2. **Real weights.** Stone is about 2,400 kg per cubic metre, brick 1,900, steel 7,850, dry wood 600, glass 2,500. The thing that hits must be heavy enough to deserve the damage.
3. **The ground is a thick box**, a metre deep, with its top at the floor height. Fast pieces pass through a thin plane.
4. **Pieces to match the size on screen.** 60 to 100 for a prop, 150 to 300 for a pillar or wall, more only when the camera is close. Small pieces near the hit and bigger ones away from it look right.
5. **Nothing moves before the hit.** Joints hold the pieces together until the force breaks them. A structure that sags in the first frames has weak joints or overlapping pieces.
6. **Substeps 10, solver iterations 15** to start. Raise the substeps when pieces sink or jitter.
7. **Leave time to settle.** Two to three seconds after the hit, or cut away while it is still moving.
8. **Bake, save, then render.** An unbaked simulation can come out differently in the render.

## Making it look heavy

- **Slow is big.** A tall thing takes real time to fall: about 1.1 seconds from 6 metres, 2 seconds from 20. Speeding that up makes it small.
- **The hit gets one held breath:** a frame or two of contact, then the break. The sound lands on the contact frame, and the low rumble comes after it.
- **Three sizes of debris:** a few big pieces that tell the story, a middle layer, and small chips. One size only looks like gravel.
- **Dust hides the seams** and sells the weight. Build it as its own layer, so it can be changed without a new bake.
- **Cut faces differ from the outside:** paler, rougher, no paint on them.
- **In a drawn look**, keep the pieces big enough to hold an ink line. Rubble smaller than the line turns to noise.

## Physika

Physika (github.com/voyager-so/physika) is a free physics engine for Blender 4.5 and newer on Windows, Linux and Apple Silicon. The engine and its Python package are MIT or Apache-2.0. The Blender add-on is GPL-3.0 or later, so it is installed beside Odysseus and never copied into it.

**Install it in its own Blender profile**, after the maker's yes, so their normal Blender stays as it was:

- download the extension for the maker's system from the project's GitHub releases and check it against the published SHA256SUMS;
- set `BLENDER_USER_RESOURCES` to a new, empty folder;
- run `blender -b --factory-startup --command extension install-file -r user_default --enable <the zip>`;
- set the same variable every time a scene that uses it is baked or checked, and leave `--factory-startup` off those runs.

**A break, start to finish**, in a script run with `blender -b --disable-autoexec --python-exit-code 1 -P shot.py`:

```python
import bpy, physika as v
wall = bpy.data.objects["Wall"]                         # no rigid body on it, so the material sets the weight
v.fracture(wall, material="stone", count=220, seed=4)   # add detail=4, relief=1.0 for rough faces in a close-up
v.debris(wall)                                          # chips from every break
bpy.ops.wm.save_mainfile()
report = v.bake()                                       # report["breaks"] is how many joints snapped
bpy.ops.wm.save_mainfile()
```

Keep the cache folder beside the .blend. Run `v.clear()` before changing and baking again.

**Measured on 20 December 2026** (version 0.3.0, Blender 5.3, one PC with other renders running): a pillar in 220 pieces over 72 frames took 2.9 to 4.9 seconds, against 5.3 to 6.6 for Blender's own solver on the same scene. That is about 1.5 times faster, not the 15 times sometimes quoted. A pillar in 1,000 pieces took 15 seconds. Rough cut faces took 29 seconds to make.

**Watch for:**

- it breaks finely with default settings: lower `count` for big blocks;
- a few pieces can still end up under the floor (5 of 1,000 in that test), so the check below is not optional;
- `v.smoke` (dust) stopped the engine once, with 6 of 8 GB of graphics memory in use. The cause is not proven. Save first, and have another way to make the dust.

## The check

Run it on the baked file before any render:

`node scripts/bakecheck.mjs <shot.blend> --floor 0 --hit <the frame of the impact>`

It steps through every frame and refuses (exit 2) when pieces go through the floor, move before the hit, shoot off faster than 60 m/s, have no real position, never move, or when the simulation was not baked. `--rest` also refuses a pile that is still moving at the last frame. In the test above it refused the Blender version of the pillar, with four pieces through the floor, one of them 0.78 m deep.

Fixes, in the order to try them: a thicker ground box, more substeps, fewer pieces, a slower hit. A piece nobody can see may be hidden after its last visible frame. Never raise `--sink` to make a fault go away.

Then look at it: the frame before the hit, the hit, 4 frames after, 12 frames after, and the last frame, side by side. A pass from the script says the pieces behaved. Whether the break looks good is for the eye.
