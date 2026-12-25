# 3D recipes and checks for code films

Twenty short recipes for three.js film pages and Blender sets, picked from what Odysseus did not have yet. The light rigs, camera rules and "make it look made" pass (honest materials, bevels, contact shadows, tone mapping, tiles in metres, frame index, unusable-frame check) are already in `guides/lighting.md`, `guides/camera.md` and `guides/tools/threejs.md`; this page does not repeat them.

Source of the ideas: [viettranx/3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max) (MIT), its recipes, knowledge records and studies, rewritten in our words, and [laanlabs/openPlan3D](https://github.com/laanlabs/openPlan3D) (MIT) for the floor-plan parts. No code was copied from either.

Three of these are code, not advice:

- **Camera paths by distance** (recipe 1): `arcTable`, `arcAt`, `trapezoid` in `scripts/rig3d.mjs`.
- **Shadow box fitted to the whole shot** (recipe 5): `fitShadow` in `scripts/rig3d.mjs`.
- **Clearances as geometry** (recipe 9): `node scripts/room.mjs check`.

`rig3d.mjs` also has `restPose` and `shortFov` (recipe 3). Its functions use no outside names, so a page can carry them as text (`fn.toString()`), the way `room.mjs` does. Run `node scripts/rig3d.mjs demo` to see the numbers.

## Camera

**1. Move the camera by distance, not by curve parameter.** A Catmull-Rom or Bezier curve sampled at even `u` speeds up on long spans and crawls on short ones. Build an arc-length table (about 48 samples a span, centripetal Catmull-Rom so corners don't loop), then map time to distance with a speed profile: ease in over the first 10-20 %, hold a steady speed, ease out. A walk-through at 0.5-0.6 m/s reads as a calm person; a drone glide at 2-4 m/s. *Applies to:* every three.js film with a moving camera (`room.mjs` walk, `planet.mjs`, `kingdom.mjs` flights). *Check:* the camera moves the same distance in every frame of the hold (`room.mjs` test measures 1.8 cm a frame at 0.55 m/s and 30 fps).

**2. Cap how fast the view turns, and never film a blank wall.** A look-at point taken from the path ahead whips round wherever the path doubles back. Turn the heading toward the way ahead at most 90 degrees a second, eased. Work it out once on a fixed grid from t = 0 and interpolate, so `draw(t)` stays a function of t alone. Stop the look-ahead where the path folds back toward the camera. A dead end (a room you leave by the door you came in) is a step in, a short hold, a step back out still facing the room, then a stop outside the door to turn on the spot the way that keeps the most open view: never turn round inside a narrow space, where the turn sweeps across a wall at arm's length. Ease speed to zero at every stop. *Applies to:* any path-following camera. *Check:* the largest heading change between frames, times fps, is at most 90 degrees a second; render the walk every 0.5 s at 160x90 and fail any frame where more than 70 % of the pixels are one flat colour (`room.mjs test` does both: 90 deg/s worst, worst frame 63 %).

**3. Start from the three-quarter rest view.** For an object or a whole set, put the camera 35 degrees round from the front and 20 degrees up, and pull back until the bounding sphere fills about 80 % of the frame's shorter side. A loose sphere frames too wide for a flat set such as a house: shrink the radius to about 0.75 of the floor's half-diagonal. Product shots read best at 35-50 degrees of field of view across the short side, rooms at 55-75. Keep one field of view per scene and change distance, not lens, inside a shot. *Applies to:* turntables, dollhouse orbits, the first frame of any 3D film. `restPose(center, radius, { az, el, fov, fill, aspect })` gives position and vertical fov.

**4. Keep verticals straight indoors.** Interior and real-estate shots keep the camera level (no pitch) at about 1.4-1.6 m: walls stay upright and the room reads as real. Look down only in plan views and dollhouse orbits. *Applies to:* `room.mjs` walk and corner, any set tour. *Check:* the camera's up vector and the look-at point share the eye height.

## Light and shadow

**5. Fit the sun's shadow box to the whole shot, once.** Fit the directional light's orthographic box around every corner of the set (plus a margin) as seen from the light, for the whole move, and size the map from the texel you want (1-2 cm a texel indoors, 5-10 cm for a town). Do not refit per frame: shadows then swim and flicker. Normal bias about 1.2 texels, depth bias near zero. *Applies to:* every three.js page with a sun. `fitShadow(corners, toLight, { texel, max })` returns the box, map size and biases.

**6. Lock exposure for the whole film.** No auto-exposure and no per-shot tone-mapping change: a room that brightens as the camera turns to a window reads as a glitch. Pick one exposure for the brightest shot and keep it. *Applies to:* all code films; Blender renders with Filmic or AgX set once per film.

**7. Practical lamps at a believable strength.** A ceiling light is a small bright disc plus a point light 0.3 m below the ceiling; its pool should not outshine the daylight on the floor by the window. Balance: hemisphere fill first, sun second, lamps last, and look at one frame with lamps off to see they add rather than replace. *Applies to:* `room.mjs`, interior sets.

**8. Light comparisons change one thing.** When showing two light setups or two finishes side by side, keep the camera, frame, exposure and everything else the same and change one setting. *Applies to:* before/after DIY films, product comparisons.

## Plans, rooms and sets

**9. Clearances are geometry, and checked.** Furniture needs room to be used: a door's swing (a quarter circle the width of the leaf), 0.6-0.9 m clear in front of a door, about 0.9 m for a corridor, a 1.5 m turning circle where a wheelchair must turn. Draw these as shapes and test them against the furniture, rather than eyeballing the render. Report each clash as a pair and by how much. *Applies to:* `node scripts/room.mjs check` (door swing against furniture, furniture through walls and overlapping, walk path through walls), set layouts in Blender before blocking.

**10. Real units and real sizes.** Model in metres. Doors 0.9 x 2.1 m (0.7-1.0 wide), ceilings 2.4-2.7 m, worktops 0.9 m high and 0.6 deep, chairs seat 0.45 m, beds 0.5 m, window sills about 0.9 m, stair risers 15-19 cm with goings 25-30 cm. A wrong size is the fastest tell of a fake set. *Applies to:* `room.mjs` (it refuses plans that look like centimetres and notes unusual sizes), `blockout.mjs`, Blender sets.

**11. Cut, don't delete, to see inside.** To show the inside of a house or object, cut it with a section plane at one height (1.2-1.5 m for a house) and fill the cut faces with a dark cap ("poché"), instead of deleting walls or making them see-through. The cap tells the eye where the solid is. *Applies to:* `room.mjs` orbit and top (`--cut`), cutaway shots in Blender (boolean or clipping plane plus a cap material).

**12. Walls come in pieces round their openings.** A wall with a door and a window is several boxes: full height between openings, a sill piece below each window, a lintel above each opening. Skirting boards stop at door openings. Corners close because each wall end runs on by half the thickness of the wall it meets. *Applies to:* `room.mjs`, any procedural building.

**13. Stairs from the floor-to-floor height.** Count risers as `round(height / 0.175)`, make every riser the same height (height / count), going 0.25-0.30 m, handrail 0.9 m above the nosing line. Uneven risers are what people trip on, and what viewers notice. *Applies to:* `blockout.mjs` and Blender stair kits (not built into `room.mjs` yet).

**14. Vary by use, not by noise.** In a town or a street, make buildings differ by what they are for (shop, house, workshop: height, openings, roof) before adding random jitter. Random size and rotation are the last 5-10 %, not the variety. *Applies to:* `kingdom.mjs`, `planet.mjs` towns, any scattered set.

**15. Exploded views are display only.** Offsetting parts apart to show how something fits is a view; keep the assembled positions as the truth and add the offset at draw time, so the parts always go back to fitting. *Applies to:* product films, how-it-works shots.

## Materials and surfaces

**16. One tile size per material family, in metres.** Wood about 0.6 m a tile, plaster 1.2, stone 0.8, roof tiles 0.35, metal 0.5, fabric 0.4; normal strength wood 0.2, plaster 0.5, stone 0.85. A texture at the wrong scale (planks as wide as a door) gives a set away faster than a missing texture. *Applies to:* `room.mjs` floors (planks 15 cm wide, tiles 60 cm, stone 40 cm), every textured three.js page.

**17. Mind the texture's size on screen.** A texture only needs as many pixels as it covers on screen at the closest the camera gets; 1024 px with anisotropy 4-8 is enough for most floors and walls in a 1080p film. Bigger only costs memory and loading time. *Applies to:* all three.js pages.

## Checks before render

**18. Same frame for the same time, from any start.** Draw frames out of order (jump to 40 %, then 60 %, then 40 % again) and compare pixels: the two 40 % frames must match. Anything that keeps state between frames (a smoothed camera, a particle system) must be worked out from t alone or from a table built from t = 0. *Applies to:* every film page; `room.mjs` test and `render.mjs` rely on it.

**19. A loop must close.** For a turntable or a looping orbit, the frame at t = 0 and the frame at t = seconds are the same picture, so the loop has no jump. *Applies to:* orbit films, loops for social posts (`room.mjs` test checks it).

**20. Say the tolerance.** Every check states its numbers: lengths to 1 cm in a room, 0.1 px for camera paths on screen, a fixed relative tolerance (about 1e-6) for maths. "Looks fine" is not a check. *Applies to:* `room.mjs check`, `motioncheck.mjs`, `pathcheck.mjs`.
