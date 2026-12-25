# Blender: the default for stylised 3D

**Use it for** stylised, inked, toon, clay-like and explainer 3D: hero objects, x-rays, cutaways, exploded views, maps and data in 3D, sets the camera flies through, drawn 2D in 3D (`guides/tools/grease-pencil.md`). **Not for** near-real people (Unreal with MetaHuman) or quick flat 2D (the 2D tools).

**Licence and install.** Free and open source (GPL), any use: https://www.blender.org/download/. About 400 MB; a graphics card helps a lot.

**How Claude drives it.** A Blender connector (MCP) runs Python inside the open Blender: the community Blender MCP add-on (https://github.com/ahujasid/mcp-for-blender, open source, GPL) or another connector the maker has; without one, Claude writes a script the maker pastes into the Scripting tab, or runs `blender -b file.blend --python build.py` from the command line.

**The Blender kit** (`scripts/bkit.mjs`): 137 checked tools from the MIT add-on of MifBlender, run headless or through the connector. Before every render, `bkit.mjs check` (`guides/blender.md`, "Test still, then render").

## Method

The full method for one filmed-looking shot, with the house rules, fixes, timing and render budget, is `guides/blender.md`. In short: approved key still, shot brief, build in small steps, one 4K test still, then a render under three hours under `watch.mjs`.

**Which renderer.** Cycles for film light, glass, x-rays, haze and anything near-real (tens of seconds a frame). Eevee for toon, inked, flat-shaded and Grease Pencil looks (seconds a frame); with ray tracing on in Eevee, many stylised shots look close to Cycles at a fraction of the time. Test one frame in each when unsure.

**Inked and painted looks.** Toon shading (Shader to RGB into a colour ramp), Line Art or Freestyle for ink lines, painted image textures from Krita (`guides/tools/krita.md`) projected on simple geometry.

**Ready-made assets: BlenderKit.** The BlenderKit add-on (free, open source, GPL: https://www.blenderkit.com/get-blenderkit/) searches a large library of models (furniture, cars, buildings, props), materials and HDRI skies from inside Blender and drops them into the scene. Some assets are free without an account; a paid Full plan unlocks the whole library, so say which before using a paid one. Each asset shows its own licence: check it allows use in a posted film and note it in the rights sheet (`guides/rights.md`). Install: download the add-on zip, then Edit > Preferences > Add-ons > Install from disk, and enable it. Other free sources: Poly Haven (CC0 models, materials and HDRIs), Kenney (CC0 low-poly kits of props, buildings and characters: https://kenney.nl) and, through a Blender connector, Sketchfab and Poly Pizza. Ready-made assets fill a set fast; restyle them (materials, toon shading, the film's palette) so they match the look and do not read as stock.

**People.** MPFB bodies (`guides/tools/mpfb.md`), a rigged low-poly character from two pictures (`guides/tools/meshy.md`), Mixamo motions (`guides/tools/mixamo.md`), Rhubarb mouths (`guides/tools/rhubarb.md`). Never a hand-modelled hero person.

**Agent rules for Blender 5: blender-skills.** When the maker has the free blender-skills pack installed (EL4CTEO, MIT, 28 skills for Blender 5.2 and newer), use it for the how: blender-core first (running bpy live or headless, the 5.x API changes, finding nodes by type), then the one for the job (blender-stylized-npr for toon and outlines, blender-character-rigging, blender-animation, blender-lighting-lookdev, blender-time-of-day, blender-weather-fx, blender-rendering). Run blender-asset-qa on every model before it goes in a shot: it catches flipped normals, floating parts, z-fighting and bad weights that read as AI slop. Odysseus still owns the look, the shot list and the gates. Install, if they want it: `/plugin marketplace add EL4CTEO/blender-skills`. Some makers already have ten of the 28 installed by hand; for films the useful extras are blender-video-editing (Standard view for footage, camera tracking), blender-simulation, blender-geometry-nodes, blender-pbr-materials, blender-texturing, blender-hair-grooming, blender-clothing and blender-scene-setup. Pin the version (`npx @el4cteo/blender-skills@1.2.0 --skills <names>`): the installer replaces any folder with the same name, so local edits to those skills are lost. Never run its `batch_process.py` inside the maker's open Blender: it resets the session to factory settings between files. Its numbers for fog, weather, toon, light and render are already in `guides/blender.md` and `guides/lighting.md`.

**Other free Blender skill packs** (all MIT; one pack is enough, blender-skills above is the default): blender-modeler (calebrisc: a spec first, a geometry checker and an eight-view critique sheet for each model), blender-agent-studio (ifBars: an editable .blend plus the Python that built it, Mixamo and Poly Haven imports, renders it checks itself), blender-claude-plugin (ra100: eight Blender 5 scripting packs, geometry and shader nodes, compositing, physics), and arjun988/blender-skills (94 skills, mostly game assets, with a loop that compares screenshots to a reference image until they match; its numbers are already in `guides/blender.md`. Don't open the repo as a project: its `.mcp.json` starts an unpinned `uvx blender-mcp` that clashes with an existing Blender connector). Borrow their checks; keep Odysseus for the look and the gates.

**Free add-ons worth having** (all free; install only what the film needs):

| Add-on | Licence | For |
|---|---|---|
| Camera Shakify | Free | Real recorded handheld shake on a Blender camera, instead of noise that looks fake |
| Commotion | Free | Offsetting the timing of many objects at once: cascades, crowds of icons, a wall of tiles flipping |
| Wiggle 2 (shteeve3d) | GPL | Secondary motion on bones: tails, ears, antennae, hair, a hanging sign. Bake it to keys before render |
| Ucupaint | GPL | Layered texture painting inside Blender: dirt, wear, hand-painted marks on a prop |
| QRemeshify | GPL (free on GitHub) | Clean quads from a messy or generated mesh, so it bends well when rigged. Keep it under 100k triangles |
| fSpy | GPL | Matching a Blender camera to a photo's perspective, to set a 3D object into a real picture |
| NodeToPython | MIT | Turning a node setup that works into a Python script Claude can rebuild in any file |
| Malt, Goo Engine | MIT, GPL | Anime and painterly render looks beyond Eevee's toon shading |
| CloudRig | GPL | Film-grade character rigs from Blender Studio, when a Rigify rig is not enough |

Free asset libraries: Poly Haven (CC0 models, textures and skies) and the Quaternius Universal Animation Library (CC0 humanoid motions in FBX and GLB). Skip paid ones (Auto-Rig Pro, FLIP Fluids) unless the maker already owns them.

**Rigging something that is not a person.** UniRig (VAST-AI, MIT) predicts a skeleton and skin weights for any mesh, creatures and objects included, where Mixamo only takes humanoids. It needs a CUDA graphics card with 8 GB or more and a Python install, and its output is checked like any rig (blender-asset-qa, a bend test) before animation.

**Poly Haven through the community Blender MCP add-on.** The ahujasid add-on listens on localhost port 9876 and takes JSON commands: `execute_code` with `{code}`; `search_polyhaven_assets` with `{asset_type, categories}`; `download_polyhaven_asset` with `{asset_id, asset_type: hdris|textures|models, resolution: 1k|2k|4k, file_format: hdr|jpg}`; `set_texture`. Turn on Poly Haven in the add-on's sidebar first. Newer builds name these differently (`search_assets`, `import_asset`), so read the connector's tool list rather than assuming. A texture put on an object gets its scale on a Mapping node (start at 1.0).

## More add-ons by job

Free unless a row says so; none is tried here yet. Install one only when the film needs that job, from its own GitHub page, after `vet.mjs`.

| Job | Add-on (licence) |
|---|---|
| Real molecules and proteins (PDB, AlphaFold) | Molecular Nodes (GPL); AmadeusBio Molecular_Animation skill (Apache-2.0) drives it |
| Microscope volumes; climate and ocean grids (netCDF, GRIB) | Microscopy Nodes (GPL); BlenderNC (MIT) |
| Snow, sand, jelly, mud | Squishy Volumes (AGPL) |
| Trees and plants | Modular Tree (GPL); PlantStudio for Blender (GPL); koerye foliage-mass-prototype (MIT, exports GLB) |
| Tiles that follow a sample pattern | wfc_2D_B3D (MIT); in code, `bgloop.mjs tiles` |
| SketchUp .skp sets; voxel models; paste pictures and models in | blender-openskp (GPL); blender_magicavoxel (MIT); Super IO (GPL) |
| Flat drawings to shaded meshes; hair from curves; a set blocked as 3D lines | nijiGPen (GPL); HairMesh (GPL); MuleCreate (GPL) |
| UV unwrap of a generated prop; greeble height maps; textures made outside Blender | UVgami (GPL); DisplacementX (GPL); Material Maker (MIT) |
| Sway on tails, hair, ropes; face shape keys copied to another mesh | Flow by festivities (GPL); ShapeKeyWrap (GPL) |
| Projector light throwing a picture; stage fixtures and DMX cues | Projectors (GPL); blender-dmx (GPL) |
| Robots with their motion; 3D network diagrams | blend-my-bot (BSD-3); SciGraphs (GPL) |
| Tracking a filmed shot | KeenTools (add-on GPL; its tracker is a paid product with a trial: quote it first). Tracking Toolkit (GPL) records VR trackers and needs that hardware |
| Keys shown on screen in a tutorial; several Blender versions side by side | Screencast Keys (GPL); Blender Launcher V2 (GPL) |

## Local image-to-3D props

A prop or set piece from a picture or a line of text, made on the maker's own graphics card (props only: explainer casts stay 2D drawings).

- **Make it:** a ComfyUI 3D template (`node scripts/local.mjs run --template to3d --image prop.png`) saves the .glb it makes with the other outputs. A multi-view template gives the back of the prop too.
- **Check it before it goes in a set:** `node scripts/glb.mjs info prop.glb --height 0.9` reads the file itself: meshes, triangles, size, open edges (holes that break shadows and prints) and the scale that makes it its real height from the prop card. Over 100,000 triangles is heavy for a prop. Decimating a textured model breaks its UVs and texture, so generate it again at a lower triangle target when the tool allows it, and decimate only untextured or vertex-coloured props (budgets by how often a thing is drawn: `guides/game.md`).
- **Whole and joined:** `node scripts/glb.mjs check prop.glb --height 0.9` refuses pieces that hang in the air, a piece lost far away, a prop that does not stand on its floor (`--floor no` for a rider or a lamp), a size more than 10 % off its card, and too many triangles. The watchdog runs it on every GLB in `make/` and `props/`.
- **Bring it in at real size:** `node scripts/glb.mjs blender prop.glb --height 0.9 > import.py` writes a Blender script that imports it at that height, standing on the floor.
- **Texturing a set from its cameras** and **a described body move** for retargeting are ideas the guides note but do not build here (their code is GPL or unlicensed).

Built from: [MrForExample/ComfyUI-3D-Pack](https://github.com/MrForExample/ComfyUI-3D-Pack) (MIT), 3D in ComfyUI; [Saganaki22/Pixal3D-ComfyUI](https://github.com/Saganaki22/Pixal3D-ComfyUI) (MIT) and [pixelartistry/PixelArtistry-Pixal3D-Multiview](https://github.com/pixelartistry/PixelArtistry-Pixal3D-Multiview) (MIT), picture and multi-view to 3D; [3DTopia/3DTopia](https://github.com/3DTopia/3DTopia) (Apache-2.0) and [ashawkey/stable-dreamfusion](https://github.com/ashawkey/stable-dreamfusion) (Apache-2.0, slow and dated), text to 3D; ideas only: [visualbruno/ComfyUI-Hunyuan3d-2-1](https://github.com/visualbruno/ComfyUI-Hunyuan3d-2-1) (check the Hunyuan 3D licence's region limits), [pixelartistry/PixelArtistry-Watertight-Meshes](https://github.com/pixelartistry/PixelArtistry-Watertight-Meshes) and [hec-ovi/text-to-3D-skill](https://github.com/hec-ovi/text-to-3D-skill) (no clear licence), [sofiakholina/sofiakholina-3D-Generation](https://github.com/sofiakholina/sofiakholina-3D-Generation), [sakalond/ComfyUI-LATO2](https://github.com/sakalond/ComfyUI-LATO2), [carson-katri/dream-textures](https://github.com/carson-katri/dream-textures), [sakalond/StableGen](https://github.com/sakalond/StableGen) and [alexisrolland/ComfyUI-Blender](https://github.com/alexisrolland/ComfyUI-Blender) (GPL-3.0), [Burgstall-labs/ComfyUI-SpEdE](https://github.com/Burgstall-labs/ComfyUI-SpEdE) (AGPL-3.0), [jtydhr88/ComfyUI-HY-Motion1](https://github.com/jtydhr88/ComfyUI-HY-Motion1) (no licence).

**Props from a target picture** (from dream-loop, MIT; the loop itself is in `guides/references.md`, "Build to a target picture"):

- **Cut each prop from the target picture** and use the cut-out as the reference for that prop, so it matches the planned look.
- **Order to get a prop:** a free library model first, then a 3D model made on the maker's own card, then a paid service only with the price stated and the maker's yes.
- **Models arrive turned or scaled wrong.** Read the size and the up axis with `glb.mjs info`, then set the real height before placing it.
- **Textures from a picture are fine; AI skies and backdrops are not.** A built world stays built (`lookgate.mjs plan`).
- **Never resend a paid job** that timed out: fetch it again by its id, or you pay twice.

## A surface from a photo

`node scripts/texture.mjs make wall.jpg --out materials/wall --metres 1.2` turns a flat-on photo of wood, rust, plaster, cloth or ground into a material: the photo's light taken out, no seam, bumps and roughness worked out, and `material.py` to run in Blender (colour, contrast, bump, roughness and size stay knobs) or `material.js` for three.js. Look at `tiled.jpg` and `lit.jpg`. Not for metal or glass: a photo holds their reflections, not their surface.

## Styles it makes best

`callout-hero-object`, `x-ray-anatomy-3d`, `exploded-view`, `product-turntable`, `low-poly`, `claymorphism`, `2d-in-3d-grease-pencil-blender`, `handcrafted-miniature-world-tilt-shift-diorama`, and every style in 3D and miniature > Blender shots.

## A hand-built node setup as a script

NodeToPython (github.com/BrendanParmer/NodeToPython, GPL-3.0) is a Blender add-on that writes a node tree the maker built by hand (a material, geometry nodes, a compositor chain) out as a Python script, so the same setup can be rebuilt by code on the next film. It is an add-on the maker installs in their own Blender; none of its code is in Odysseus. Read the script it writes before reusing it.
