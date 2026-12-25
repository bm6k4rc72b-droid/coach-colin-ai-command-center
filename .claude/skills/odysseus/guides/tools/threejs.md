# three.js and the built-in kit: HTML canvas, JavaScript, a headless browser and ffmpeg

**Use it for** any drawn-in-code style with nothing to install: 2D drawings on an HTML canvas with `kit.js`, 3D in the browser with three.js through `film.mjs`, pictures moved in layers. This is the skill's own free route, and with free models loaded it reaches a near-real 3D shot too: a textured truck on a beach, a winged dragon over the sea, dunes, sky and water, every frame drawn by a headless browser and joined by ffmpeg, no Blender anywhere. **Not for** film-lit interiors with soft shadows and many bounces (Blender) or near-real people (Unreal or AI video): procedural shapes with default light still read as a toy, so the look comes from the models, the light and the water, not from the engine.

**Licence and install.** three.js is free and open source (MIT) and loads in the page. The route needs a browser (Chrome, Edge or Chromium; or `npx playwright install chromium`) and ffmpeg. `doctor.mjs` checks both.

**How it runs.** The film is one HTML page whose `draw(t)` paints the frame for time `t` from `t` alone. `render.mjs` opens it in a headless browser (driven directly over the DevTools protocol; it uses Playwright's Chromium if that is the only browser), captures every frame, and ffmpeg encodes them. `sound.mjs` writes the sound from the same page, `finish.mjs` adds the style's finish.

## Method

The step-by-step is `parts/make.md` (section 3, Video), with the examples in `examples/`. In short: plan from `find.mjs --video`, one finished frame first, `render.mjs --still` to look, then render, sound, finish and review. For a 3D-looking style, `film.mjs <style> <folder>` builds the page; the `zack-d-films` cartoon 3D look is three.js too.

## Models and worlds: the near-real route with no Blender

1. **Models come from free libraries, each with its licence line in rights.md.** CC0 (no credit needed): Poly Haven (models, HDRI skies and PBR textures), Quaternius (low-poly packs, rigged animals and people), Kenney. CC BY (credit the author in the description): Poly Pizza, Sketchfab filtered to downloadable CC models. Keep the glTF or GLB file; the maker's own models export from any 3D tool as GLB.
2. **Load with GLTFLoader; a rigged model plays its clips with AnimationMixer.** Set the mixer's time from `t` (`mixer.setTime(t)` or `update(dt)` from the previous frame's `t`), never from the clock, so a wing flap at second 12 is the same wing flap on every render. Shrink a heavy file first with gltfpack (meshoptimizer, MIT, `npx gltfpack -i in.glb -o out.glb -cc`) and load the meshopt decoder.
3. **The world is three stock pieces.** Sky: the three.js `Sky` example (sun position sets the hour) or a Poly Haven HDRI as background and environment light. Water: the `Water` example (moving normals, the sun's reflection, a tint). Ground: a plane displaced by a heightmap (a Poly Haven displacement texture, or noise seeded from a constant) with a sand or grass PBR set. Fog in the sky's colour hides the far edge.
4. **Light like a film, not a demo.** One directional sun with shadows (a shadow map of 2048 or more, a tight shadow camera around the hero), an HDRI or hemisphere light for fill, tone mapping on (ACES Filmic), exposure set on the hero's face or paint, not on the sky. No default ambient grey.
5. **Camera on a path.** A smooth curve (`CatmullRomCurve3`) sampled by `t`, looking at the hero or a point ahead of it; one move per shot, as `guides/camera.md` says. A wheel turning, a wing flapping and the camera moving are three motions; the shot needs no more.
6. **Sound from the motion.** Each flap, splash and engine note is placed at the time the model does it (`sound.mjs` cues from the same `t`), then room tone, wind and waves under it (`mix.mjs`). Never the clip with no sound.
7. **Check it like any film:** one still per shot beside the reference (`lookgate.mjs test`), then `render.mjs --still`, `frames.mjs`, `review.mjs`, `physics.mjs` (a model that pops in is a pop-in here too) and `real.mjs` when the look is meant to pass as a camera's.

A rough budget: a 36 second film at 30 fps is 1,080 frames; a headless browser draws a textured scene with shadows at about 2 to 6 frames a second on a laptop, so the render is minutes, not hours. Cut the shadow map or the water's resolution before cutting the frame rate.

**From Blender to the page.** Export with `bpy.ops.export_scene.gltf(export_format='GLB', export_apply=True, export_materials='EXPORT', export_texcoords=True, export_normals=True, export_image_format='AUTO')`; `export_apply` bakes the modifiers in. A Draco-compressed GLB needs the DRACOLoader with its decoder path from the same three.js version as the page. Product viewer values that work: fov 40, near 0.01, far 100; ACES Filmic, exposure 1.2, sRGB output; a PMREM environment from a dark grey (0x222222) scene; key DirectionalLight 0xfff5e6 at 3, fill 0xe6f0ff at 1.5, rim white at 2, ambient 0.4; frame the model from its Box3 centre and size.

**Maps on a tilted plane** (from the free finn-vox-maps kit; no licence stated, so ideas and numbers only).
- **The map is one texture on a flat plane.** Paint the stitched map into a 2048 × 2048 canvas: a power of two, or WebGL 1 draws black when mipmaps are on. Min filter linear-mipmap-linear, anisotropy the smaller of 16 and the card's maximum. Scale the plane to the map's real height ÷ width so the picture is not stretched.
- **Pins are HTML, placed every frame.** Longitude and latitude to map pixels, to a point on the plane, then `point.project(camera)` to screen pixels, on every frame, so a pin stays on its place at any tilt or zoom. Anchor the pin's dot, not its box, on that pixel.
- **Lines go on top, in screen space.** Project the route's points and stroke them on an overlay canvas at a fixed pixel width: core 2.4 to 2.8 px white with an 8 px glow; a border core 4.0 px with a 14 px glow; the glow stroke about 2.1 times the core at 0.6 alpha, blurred about 1.8 times the glow. A line painted into the map texture gets fatter as the camera pushes in.
- **Pad the map.** Stitch 6 to 15 degrees beyond the area in view (an ocean-wide shot, latitude −24 to 72), so a steep tilt never shows a tile edge or a black sky. A route across the Pacific uses longitudes past 180 (say 75 to 290) and wraps the tile column (x mod 2^z).
- **Tile math.** n = 2^z; x = (lon + 180) / 360 × n; y = (1 − asinh(tan(lat)) / π) / 2 × n; 256 px per tile. Fetch at most 4 tiles at a time and wait 0.4 s × the attempt number between retries.
- **True area.** To compare two places' size, scale the moved shape east–west by cos(source latitude) ÷ cos(target latitude).
- **Black frames from local pictures.** A local image painted into a canvas under `file://` can taint it, and the texture upload then fails silently. Keep the allow-file-access flag that `render.mjs` passes, or serve the folder on 127.0.0.1.

## A picture as a 3D set: depth, normals and height maps

- **Data maps are not pictures.** Resize depth, normal and segment maps with nearest sampling. Averaging two depth colours or two segment colours invents a third value that was never there.
- **Depth from one picture is right only up to scale and shift.** Scale leaves the shape alone; shift squashes or stretches everything along the view. Where there is a normal map, the slopes it gives fix the shift: take the median over many smooth runs of pixels.
- **Normals sharpen depth.** Pull the depth surface towards the normals' slopes while keeping the depth steps the normals cannot explain. Those steps are real edges: cut the mesh there.
- **Check the normal map's axes against the depth before using it.** One model's maps point x to the left. Flipped, its slopes matched the depth with a correlation near 0.7; unflipped, near 0.
- **Shadows on a depth map or height field:** march from each point towards the sun, starting a little off the surface so a flat wall does not shadow itself, and treat anything in front of the ray within a plausible thickness as a blocker.
- **Ground textures without a visible grid:** a tiling texture repeated on a square grid shows that grid. Blend three copies, each shifted and turned by a random amount fixed per cell, then restore the contrast the blend took away. On steep ground, lay the texture from the sides, not from above, or it smears into streaks on cliffs. Close to the camera, add the same material again about 6 times finer for grain.
- **Height for export is 16-bit.** A canvas cannot write a 16-bit PNG; use an encoder that can, or a raw `.r16`.

From playbanana3 (MIT); texture and height ideas only, from terrabanana.

## Make it look made: light, materials and shadows

A primitive scene looks cheap for four reasons, not because it is primitive: no image light (PBR has nothing to reflect, so it reads as flat plastic), hard 90° edges, every surface left at roughness 1 and metalness 0, and a shadow camera that does not fit the set. Fix all four before adding detail. In order of effect per line: an environment, tone mapping, a fitted shadow camera, bevels, honest materials, contact shadows. Build the hardest object first, and check one before you copy it across the scene.

- **Honest materials (starting values).** Metal: metalness 1, roughness 0.28. Gunmetal: 1, 0.42. Painted metal: 0, 0.42, clearcoat 1 at 0.12. Plastic: 0, 0.55, clearcoat 0.6 at 0.3. Rubber 0.92. Cloth 0.86 with sheen 0.5. Leather 0.7, sheen 0.2. Wood 0.62. Stone 0.85. Concrete 0.9. Tarmac 0.78. Grass 0.95. Sand 0.98. Glass: roughness 0.05, transmission 0.95, thickness 0.4. Emissive: roughness 0.4, emissive intensity 2. Two rules: roughness under about 0.05 reads as a mirror and looks like a bug; metalness between 0.1 and 0.9 is no real material, so a surface is a conductor (1) or not (0), and non-metals get their shine from clearcoat.
- **Bevel every box.** A real edge catches a highlight; a sharp one cannot. `RoundedBoxGeometry` with radius min(0.06, 0.18 × the smallest side), 3 segments; keep the radius under half the smallest side or the box collapses.
- **Fit the sun's shadow, then look at it.** The default directional shadow box is about 10 m round the origin, so a 200 m set gets no shadow. `light.shadow.camera` is an orthographic box: set left, right, top, bottom, near and far round the ground under the subject and what casts onto it (radius 40 is a good start for an open set), then add `new THREE.CameraHelper(light.shadow.camera)`. mapSize defaults to 512; use 1024 to 4096 (2048 is a good start). Move bias one way at a time from 0: −0.0005 to −0.0001 removes acne without lifting contact shadows; normalBias 0.02 to 0.05 for a shallow-angle surface that still stripes (normal bias scales with the geometry; 0.035 with bias −0.0002 is a sound pair). Keep `shadow.radius` small on a small map, or the blur bands. Check at the nearest and farthest camera. Sun 0xfff3e0 at about 2.4.
- **A still scene renders faster frozen:** `light.shadow.autoUpdate = false`, then `needsUpdate = true` whenever something moves. If `renderer.shadowMap.autoUpdate` is false too, set `renderer.shadowMap.needsUpdate` as well.
- **Fill the dark side.** A hemisphere light, sky 0x9fc4ff, ground 0x4a4034, intensity 0.6. It has no reflections, so it is not an environment map; it only keeps the shadow side readable.
- **Metal needs something to reflect:** an HDRI or RoomEnvironment as `scene.environment` (0.15 under soft boxes, 0.35 for overcast). Rotate the environment to place a highlight before moving lights. A light whose removal changes nothing has no job: delete it.
- **No bounce in a rasteriser.** A visible floor lights nothing from below; use the environment, a bake, or a weak fill tinted from the floor colour, or the object reads as a cut-out.
- **Contact shadow decal.** A plane under each object with a black radial-gradient texture: radius about 0.6 m, opacity 0.45, depthWrite false, renderOrder −1. One draw call; it grounds an object even with shadow maps off.
- **Area lights:** call `RectAreaLightUniformsLib.init()` before making any `RectAreaLight`, or it adds nothing (WebGPU uses `RectAreaLightTexturesLib`). They cast no shadow: add a weak downward sun or a shadow-catcher plane for contact.
- **Tone mapping.** ACES Filmic for a film look; Neutral at exposure 1 when brand or flat colours must stay true (the three.js version of AgX against Standard in Blender). Colour maps sRGB; normal, roughness, metal and AO maps linear; no tone mapping inside the PMREM environment (that doubles the gamma). Fix the exposure before judging any light.
- **Emissive is not a light.** A glowing bulb lights nothing; add a real light where the glow must fall on something, and keep the visible bulb and its light in the same place and colour.
- **Rescaling a scene by s** keeps the same look if point and spot distance and range go × s and intensity × s². Node scale does not change a glTF light's range or intensity. Directional lights do not change.
- **Fog without losing the far shapes.** Fog in the horizon colour hides the edge (near 70, far 240 for an open set), but keep foreground, middle and back distinct: a far silhouette fogged out flattens the frame.
- **Glass** needs a lit, recognisable backdrop and its own interior light, or it reads as a dark box. Keep the frame or rim opaque so the edge stays findable. `thickness` is in the mesh's own units and `attenuationDistance` in world units, so scaling the mesh changes the look.
- **Pick the transparency by what the surface is:** leaves and grilles use `alphaTest` (mask); gauze, smoke cards and diagram layers use blend (minimise overlaps, split layers that need sorting); glass uses transmission with opacity 1.
- **Tiles in metres.** Texture repeat is a count, not metres: repeat = mesh size ÷ wanted tile size.
- **Instancing** cuts draw calls, not triangles; a heavy repeated prop still needs a lighter version.
- **Merging is not a union.** `mergeGeometries` joins buffers and `mergeVertices` welds near-equal vertices; neither removes inside faces.
- **An inspection state.** Neutral grey material, one hard light at a grazing angle swept round the object, flat shading on, and a normal pass: dents, ripples and bad normals show as travelling ridges. Then the silhouette on a plain background. Switch back exactly.
- **Data colour is unlit.** A surface whose colour is a value uses `MeshBasicMaterial` with fog, environment, light map and AO off, a fixed range, and a legend drawn through the same output path. Depth comes from outlines or isolines on top.
- **Frame index, not clock:** time = start + frame ÷ fps. A fractional rate is a ratio (30000/1001). Zero-pad the frame numbers and check the count against the range. Keep the frames; the MP4 is made from them.
- **Unusable-frame check** (Rec.709 luma 0 to 1, a 32 × 18 grid): near-black if the mean is under 0.04 and 85 % of pixels are under 0.06 (a lantern-lit night measures 0.047 and is fine); a block in front of the lens if one connected block covers 30 % or more and sits 0.25 off the median cell; a wall across the lens if flat columns cover at least 20 % of the width (column spread under 0.03); washed out if the luma spread is under 0.04. A flag means look, not reject.

From GameFactory-3A (Apache-2.0) and 3dviz-pro-max (MIT).

**A neon city in WebGPU** (three.js WebGPU renderer and TSL nodes).
- **Compile before the first capture.** Call `renderer.compileAsync(scene, camera)` with frustum culling off and against the same render target and outputs as the post chain, then render two warm-up frames. Otherwise the first frames hitch or come out grey. Keep the WebGL2 fallback working.
- **Stills mode:** a fixed step of 1/60 s, every random number seeded, random events (lightning) off, and a flag set after N frames that the capture waits for. Name each camera view with a one-line note of which reference panel it matches.
- **One switch per effect in the URL** (no bloom, no reflections, no fog), so each pass can be judged on the same frame.
- **Screen-space reflections** only where they hold up: on flat, glossy, up-facing surfaces at half resolution. Walls and glass get a weaker share; rough surfaces get none and use the environment.
- **Crowds:** people within about 34 m are fully rigged (40 at most); beyond that, out to about 170 m, they are instanced with baked vertex animation. Give each their own start phase and idle (phone, umbrella) so nobody walks in step.
- **Many lights:** clustered lighting handles hundreds of point lights, but bind real lights only to the nearest signs and cars (the light budget in `guides/lighting.md`, "Neon rain night in code").

From cybercity (no licence stated, so ideas and numbers only).

## Path-traced frames

For a hero still or a few seconds where the light must be right (soft bounce inside a room, glass, caustics, true contact shadows), the same scene can be path-traced instead of rasterised: each frame is built up from many light samples until the noise is gone. The free three-gpu-pathtracer (MIT) does it in the browser page from the same three.js scene; render.mjs then waits for the sample count instead of the next animation frame. ThreeRT (MIT) shows the other way, path-tracing a three.js scene with no browser at all.

- Budget: 200 to 2,000 samples a frame; a 1080p frame takes seconds to minutes, so path-trace the hero shots and rasterise the rest. Match the two with the same environment map and exposure.
- Fix the seed and the sample count per frame, or the noise crawls from frame to frame. A denoiser smooths the last of it; check moving shots for smearing.
- Blender's Cycles is the same idea with more control (`guides/blender.md`); use it when the scene is already there.

## Pitfalls

`Math.random` or the clock in a frame (frames differ per render: seed everything, and drive AnimationMixer from `t`); fonts or models still loading in the first frames (wait for every loader before the first capture); a 3D scene with flat default light (one key, a rim, fog); a model at the wrong scale (read its bounding box and scale it to metres before placing it); a model whose licence line was never written down.  For sparks, smoke and trails, see `guides/tools/three-quarks.md`.

## Styles it makes best

`stick-figure`, `pixel-art`, `kinetic-type`, `paper-cut-outs`, `vector-icons`, `low-poly`, every style whose plan says "Drawn in code", and with loaded models the near-real "camera's world" shots of vehicles, creatures and landscapes.

Measured three.js looks, with lens, light, fill and render numbers: the Zack D. Films look and the night toy-world explainer (48 sub-frames per frame for blur, soft shadows and clean edges) in `guides/style-kits.md`.
