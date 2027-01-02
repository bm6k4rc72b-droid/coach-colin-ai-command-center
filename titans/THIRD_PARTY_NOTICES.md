# Third-party notices for the games in this folder

## Last Assize fan use

`last-assize/` is a personal fan project. It uses character names, likenesses and move names from Mortal Kombat and Dragon Ball. Mortal Kombat is owned by Warner Bros. Discovery. Dragon Ball is owned by Bird Studio, Shueisha and Toei Animation. This project is not affiliated with, endorsed by, or sponsored by those rights holders. The character meshes in `assets/characters/mk-vs-dbz/` were made for this fan project.


## GLSL Studies

Rimebrand's cloth, leather and iron surface maps (`rime/assets/tex/wear.webp`) are baked from GLSL Studies by `tools/studies/bake.mjs`, and the blade trail and molten sparks in `rime/src/49-studies.js` follow two of its studies. Source: https://github.com/gokayfem/glsl-studies

MIT License

Copyright (c) 2026 Gökay Aydoğan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## GNM Head

The expressions in `shared/31-facemap.js` (and `../ninth/src/facekit.js`) and the head shapes in `tools/heads.npz` are derived, with changes, from Google's GNM Head model. Source: https://github.com/google/GNM. Copyright Google LLC. Licensed under the Apache License, Version 2.0: http://www.apache.org/licenses/LICENSE-2.0

## Wicked Engine

The soft body shadows, skin and leaf light, short contact shadows and wind-blown grass in `shared/03-wicked.js` (and its copies `../ninth/src/wicked.js` and `../gutterlight/src/wicked.js`) follow techniques from Wicked Engine, rewritten for WebGL. Source: https://github.com/turanszkij/WickedEngine

The MIT License (MIT)

Copyright (c) 2026 Turánszki János

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
OR OTHER DEALINGS IN THE SOFTWARE.

## Methods studied from other open-source projects

Written afresh for these games; no source files were copied. Each project is under the MIT License, whose text is given above under Wicked Engine.

- `shared/33-stride.js`, after Godot Motion Matching. Copyright (c) 2024 Guilherme Sousa. https://github.com/GuilhermeGSousa/godot-motion-matching
- `shared/34-levels.js`, after M-Terrain. Copyright (c) 2023 mohsenph69. https://github.com/mohsenph69/Godot-MTerrain-plugin
- `../ninth/src/tyre.js`, after Godot Easy Vehicle Physics. Copyright (c) 2024 David Shoemaker, (c) 2021 Dechode, (c) 2024 Baron Wittman. https://github.com/DAShoe1/Godot-Easy-Vehicle-Physics
- `../ninth/src/tree.js`, after LimboAI. Copyright (c) 2023-2025 Serhii Snitsaruk and the LimboAI contributors. https://github.com/limbonaut/limboai
- Street markings in `../ninth/src/city.js`, after Godot Road Generator. Copyright (c) 2025 Moo-Ack! Productions. https://github.com/TheDuckCow/godot-road-generator
- Pedestrian behaviour in `../ninth/src/crowd.js`, after OpenCity. Copyright (c) 2026 Charan Raj Kandula. https://github.com/webgl-games/opencity

## People and movement

- The sixteen pedestrians of Ninth & Nowhere were generated with MPFB2 by the MakeHuman community, whose output is CC0. https://github.com/makehumancommunity/mpfb2
- Walking and running (`stride.bin`) come from the Carnegie Mellon University Graphics Lab Motion Capture Database, http://mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.

## City plan (Ninth & Nowhere)

- `../ninth/src/real.js` holds building outlines and heights derived from Overture Maps, release 2026-12-16.0: © OpenStreetMap contributors, Overture Maps Foundation. Available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/); the derived data in that file is offered under the same licence. The game shows this credit under Pause, Credits.
- `ombra/assets/pic/bark.webp` and `barkn.webp` are the Pine Bark surface from [Poly Haven](https://polyhaven.com), CC0.
- `../ninth/assets/street_c.webp` and `street_n.webp` are packed from [Poly Haven](https://polyhaven.com) surfaces, CC0.

## Kokoro (Faultborn's guide and bosses)
The spoken lines in `fault/assets/vox/` were made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) and its own stock voices. No real person was cloned.

## meshoptimizer

`tools/meshopt/` holds the JavaScript build of [meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine, MIT licence (`tools/meshopt/LICENSE.md`). It thins models before they are packed. Its simplifier (npm `meshoptimizer`, same author and licence) ships inside the games: it makes the lighter copies of people further away.

## MusicGen (Faultborn's music)

The recordings in `fault/assets/mus/` were made for this game from written descriptions with [MusicGen](https://github.com/facebookresearch/audiocraft) by Meta AI (code MIT, model weights [CC-BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)). The descriptions are in `tools/score.py`. Because of the weights' licence the music must not be used in anything sold.

## TripoSR (statues made from pictures)

Shapes in `assets/*-idols.bin` were reconstructed with [TripoSR](https://github.com/VAST-AI-Research/TripoSR) by VAST AI Research and Stability AI (MIT) from pictures generated for this project.

## Marrowfen

- Surfaces in `marrow/assets/tex/` are packed from [Poly Haven](https://polyhaven.com), CC0: castle_wall_slates, monastery_stone_floor, patterned_cobblestone, damaged_plaster, dirty_concrete, long_white_tiles, interior_tiles, green_metal_rust, dark_wooden_planks, brown_mud_leaves_01, church_bricks_03, medieval_blocks_05, asphalt_02, corrugated_iron_02, grey_plaster_03.
- Spoken lines in `marrow/assets/vox/` were made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) and its own stock voices.
- People (`assets/human/`, made by `tools/humans/`): shapes from [MPFB2](https://github.com/makehumancommunity/mpfb2), whose output is CC0. Haircuts, irises and skin pores use code adapted from [Humanoit](https://github.com/azakhary/humanoit) (MIT, (c) its authors) and its micro-normal picture (Apache-2.0). No MetaHuman mesh or texture is used.
- Furniture and street kit (`assets/marrow-bob.bin`) is original, built with [Bob](https://github.com/Bndrwe/bob) (MIT); Bob itself is not included.
- Faultborn's Cinderquay: buildings, ships and hilts (`assets/fault-quay.bin`) are original, built with Bob; its six people are made the same way as Marrowfen's. The blade sounds come from the light-blade set Rimebrand uses, and only from the part cleared for a public page: `fx-*` (our own, designed with [sfx-skill](https://github.com/owoevan-dev/sfx-skill), MIT) and `lu-*` (rendered with [Lumina SFX](https://github.com/LuminaBench/lumina-sfx), Lumina Open Game Audio License 1.0). The hum, the lighting and the putting out are synthesised in the page.
- The score in `marrow/assets/mus/` is played by [FluidSynth](https://www.fluidsynth.org) with the MuseScore General sound bank (MIT).
- Type: Instrument Serif and Pathway Extreme (SIL Open Font License 1.1).

## Stitchfall

- `stitch/src/68-fsr.js` is a GLSL rewrite of FidelityFX Super Resolution 1 (EASU and RCAS), from `ffx_fsr1.h` in [FidelityFX-FSR2](https://github.com/GPUOpen-Effects/FidelityFX-FSR2):

```
FidelityFX Super Resolution 2.2
=================================
Copyright (c) 2022-2023 Advanced Micro Devices, Inc. All rights reserved.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.  IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

- Spoken lines in `stitch/assets/vox/` were made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) and its own stock voices, run on [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT).
- The score in `stitch/assets/mus/` is original, played by [FluidSynth](https://www.fluidsynth.org) with the MuseScore General sound bank (MIT); its synthesisers and drums are written in `stitch/tools/score.py`.
- The opening film in `stitch/assets/film/` was rendered with [Blender](https://www.blender.org) Cycles from the game's own models.
- Ground surfaces and walking motion are the ones credited above for the other games (Poly Haven, CC0; CMU motion capture).
- Type: Texturina and Hanken Grotesk (SIL Open Font License 1.1).

## Recast Navigation

Stitchfall's crowds find their way with Recast and Detour, through recast-navigation-js (MIT, Copyright © 2025 Isaac Mason).

```
Copyright (c) 2009 Mikko Mononen memon@inside.org

This software is provided 'as-is', without any express or implied
warranty.  In no event will the authors be held liable for any damages
arising from the use of this software.

Permission is granted to anyone to use this software for any purpose,
including commercial applications, and to alter it and redistribute it
freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not
claim that you wrote the original software. If you use this software
in a product, an acknowledgment in the product documentation would be
appreciated but is not required.
2. Altered source versions must be plainly marked as such, and must not be
misrepresented as being the original software.
3. This notice may not be removed or altered from any source distribution.
```

```
The MIT License

Copyright © 2025 Isaac Mason

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Sunday 1990 (`gridiron/`)

Throwing and pointing motion in `gridiron/assets/moves.bin` was generated with NVIDIA Kimodo (code Apache 2.0, weights NVIDIA Open Model License) through kimodo.cpp (Apache 2.0). The text part is Built with Meta Llama 3 (Meta Llama 3 Community License). Only the finished movement is included, not the models.

Locomotion and action clips in `gridiron/assets/m2m.bin` are retargeted from Mesh2Motion (https://mesh2motion.org). Mesh2Motion code is MIT. The human animations are CC0. Some of those human clips are from Quaternius, released as CC0 through Mesh2Motion.

Jolt Physics and JoltPhysics.js, compiled to WebAssembly:

```
MIT License

Copyright (c) 2022-2024 Jorrit Rouwe

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Player bodies were made with MPFB2 and the MakeHuman base mesh (CC0). Commentary was generated with Kokoro-82M (Apache-2.0). The typefaces are Big Shoulders Display and Barlow Semi Condensed (SIL Open Font License 1.1).

## csdjk/gamedev-ai

Five effects (astral-seal, rift-strike, meteor-fall, vfx-dark-lightning, mirror-fracture) are packed in `tools/gamedev-ai/fx.js` and used in Rimebrand and Sunday 1990; the trodden grass, rain rings and rim light follow its ideas.

```
MIT License

Copyright (c) 2026 csdjk

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## WeedsJS

Wild plants in Rimebrand, Faultborn, Ombra Protocol and Ninth & Nowhere are baked from https://github.com/maxliebscher/WeedsJS.

```
MIT License

Copyright (c) 2026 maxliebscher

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## New York City open data (Ninth & Nowhere)

Roof structures come from the NYC 3-D Building Model and sidewalk shed locations from Department of Buildings permits, both NYC Open Data, read through georocket/new-york-city-model-enhanced and joshgreenman1973/nyc-sidewalk-sheds.
