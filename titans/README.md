# Last Assize, Faultborn, Rimebrand and Ombra Protocol

Four original browser games that share one engine. Each builds to a single HTML file with everything inside it.

- **Last Assize** (`assize/`): a brutal one-on-one fighter set in a drowned courthouse. Twenty-six fighters, a ladder, two-player, supers and finishers, an armoury (weapons, suits, dyes), the Lightforge (build-your-own light blades with their own sound) and four giant spirits to call.
- **Faultborn** (`fault/`): an open-world flying action RPG. Hesk is the last hill-mason, and the ground breaks when he does. Three keepers, a giant boss, levels, side quests and land that can be broken.
- **Rimebrand** (`rime/`): first person, frozen mountains, one blade of lamplight, the Rimebrand. Cross the Kings' Span to Hald Keep and bring a tower down on the dragon Vhorrun. Every wall, statue, bridge and tower is cut into real stones that fall, smash and can be thrown. Includes a forge for it (crystals, hilts, voices, staff and dual blades).
  Its second story, **The Reckoning**, is an original war in four battles (the Bellfields, the Drowned Orchard, Stormwright's Breakwater, the Reckoning House): the Ember Levy with their fire-lances against the Reckoners, machines that keep count. Soldiers fight beside you, bolts can be sent back, bells stun machines, and a wheel of six powers is on `G`. Armies, armour, places, names and lines were all made for this game (`tools/war.py`, `rime/src/72-war.js`, `rime/src/75-theatres.js`).
- **Ombra Protocol** (`ombra/`): a first-person squad shooter you command by talking. Five missions at a rocket base, each with several ways through and choices that carry on. Orders come from the microphone, a dictation app, typing, clicks or hand signals on the webcam. The four teammates act on them, answer, remember and get better at what you ask of them. Buildings break into real pieces, a helicopter hunts with a searchlight, and guns are built from parts and ammunition made in different countries.

The names, characters, worlds, stories, music and sounds are original.

## Build and test

    npm install
    node build.mjs            # all four, or: node build.mjs assize | fault | rime | ombra
    node tests/assize.mjs     # moves | cases | screens | kit | hall 0-3
    node tests/fault.mjs      # moves | story | sides | screens
    node tests/ombra.mjs      # words | open | air | care | fight | moves | climb | act2 | act3 | act4 | act5 | score | vigil | gear | moon | mars | ice
    node tests/rime.mjs       # story | court | moves | foes | kit | falls | screens 0-3

`tools/models.py` rebuilds the models in headless Blender. It needs the MakeHuman data folder in `MH`.

`rime/tools/sounds.py` works out every breaking, falling and roaring sound in Rimebrand from code, with no recordings; `rime/tools/warsounds.py` does the same for bells, lances, rain and ships.
The Reckoning's voices are `rime/lines.json` read by Kokoro-82M (Apache-2.0) on this machine: `rime/tools/voices.py`.

## Effects and gifts

`shared/25-forge.js` holds the big effects for both games. `VQ.steps` sets fire quality; it drops on touch screens and when the frame rate falls below 52.
In Faultborn, Hesk learns three gifts, cast with 1, 2 and 3 (Q casts the strongest one ready): Stormcall (level 1), Sinkhole (level 2) and Skybreak (level 4).

## Made with

| Project | Licence | Used for |
| --- | --- | --- |
| three.js | MIT | drawing |
| [VFX Forge](https://github.com/kevintngo/vfx-forge) by kevintngo | MIT | techniques behind `shared/25-forge.js`: fire, lightning, shields, sinkholes, cracked ground |
| Rapier | Apache-2.0 | falling stone and debris |
| MakeHuman base mesh | CC0 | starting body for the characters |
| Blender | GPL (tool only) | building the models |
| esbuild | MIT | bundling |
| Big Shoulders Display, Spectral, Unbounded, Hanken Grotesk | OFL | lettering |

| Lumina SFX | Lumina Open Game Audio License 1.0 | the `lu-*` layers in the light-blade sounds |

Music and most sound is generated in code while the game runs. Light blades also use a few short sounds made for Raven's Creed
(`fx-*`, designed for that game, and `lu-*`, above).

Rimebrand's saber voices come from `ravens-creed-web/vendor/saber-audio/` (the owner's Revan Lightsaber Lab). Those banks are excerpts of
third-party sound-font demos: get the makers' permission, or swap them for the built-in ones, before any commercial or wide release.
Its stone, brick and snow surfaces are CC0 textures from Poly Haven. Grenze and Grenze Gotisch (OFL) are its lettering.

## Ombra Protocol

- **Minds**: built-in personalities always work, with no account. The Voice screen can swap in a model that runs inside the browser (web-llm, needs WebGPU), your own Ollama, or Claude in a private copy opened inside Claude. No key is ever in the page.
- **Orders**: `45-brain.js` reads plain orders. When it finds none, `47-mean.js` loads a 50 MB sentence model once and goes by meaning.
- **Webcam**: hand signals are read on your device by the files in `ombra/vision/`. The picture is not sent anywhere.
- **Score**: `ombra/tools/score.py` writes and mixes five layers that run in step (bed, voices, pulse, war, core). The game blends them live.
- **Movement**: `48-motion.js` is motion matching. About seven times a second each nearby body searches 12,618 recorded moments for the one that fits its feet and its path, then blends into it. `ombra/tools/motion.py` packs the recordings into `ombra/assets/motion.bin`.
- **Climbing**: `51-climb.js`. Ledges, walls, corners, wall runs and pull-ups work on anything solid, and each hand and foot finds its own hold. The squad follows over the same wall when it is the shorter way.
- **Other worlds**: `55-fields.js` builds four extra places (a chapel ringed by trenches, the Moon, Mars, an ice moon) with their own ground, gravity, air and sky. `72-far.js` holds their missions. They are open from the start and leave the campaign save alone.
- **Scanned props**: `31-scan.js` loads the photo-scanned objects in `ombra/assets/scan/`. `ombra/tools/scans.py` packs any glTF or GLB into that folder, so models from any 3D generator can go in the same way. `ombra/tools/graves.py` carves and bakes the chapel's original gravestones.
- **The Hollow**: `63-hollow.js`. Five kinds of creature share one map of shortest paths, so dozens can hunt at once. They tear boards off windows and the big one walks through walls. `tools/ombra.py` models them and `ombra/tools/hollow_sounds.py` makes their voices.
- **Nerves and gear**: `66-gear2.js`. Fear shakes the hands and rushes reloads but never moves the camera. Also the weapon boxes, your own drone (K), the six-seat rover and the air supply.
- **The Strip**: `56-vegas.js` builds one long street in Las Vegas: hotels, a casino you can walk through, a fountain lagoon, a big wheel that breaks loose and rolls, signs that fall when their supports go, and moving traffic. Every building, sign and car is an original design. `61-souls.js` holds the 24 named people and the crowd, each with a routine, a way of being frightened and a memory of having met you. `73-vegas.js` is the mission. `tools/strip.py` models the people, cars and casino furniture.
- **Guns**: `tools/arms.py` models the weapons (invented, no real makers), `41-guns.js` moves the bolt and throws the brass, `ombra/tools/guns.py` mixes the shots.
- **Effects**: `54-forge.js` puts VFX Forge techniques to work: muzzle flashes, smoke, shield fields, storm lightning, glowing craters, burning debris, folding space and the core.
- **Blasts**: `ombra/tools/blast_sim.py`, `blast_render.py` and `blast_sheet.py` simulate, film and pack the big explosion.

| Project | Licence | Used for |
| --- | --- | --- |
| Angelo (based on Blender) | GPL (tool only) | simulating and rendering the explosion |
| Open Generative AI, stable-diffusion.cpp, Z-Image Turbo | MIT, Apache-2.0 | teammate portraits and base posters, made locally |
| SYNERGY Sounds, Combat & Warfare (part 3) | bought by the owner; only for use inside this game, not to be taken out, shared or reused | layers inside the weapon and battle sounds |
| VFX Forge | MIT | techniques behind fire, muzzle flashes, smoke, shields, lightning, craters, gravity wells and the core |
| Motion-Matching by Daniel Holden | MIT (code) | the method behind the way people move; written again here, and its own animation data is not used |
| CMU Graphics Lab Motion Capture Database | free to use | the recordings. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. |
| meshoptimizer | MIT | lighter soldiers at a distance |
| Transformers.js with all-MiniLM-L6-v2 | Apache-2.0 | orders by meaning |
| MediaPipe Tasks Vision | Apache-2.0 | hand signals |
| web-llm | Apache-2.0 | optional model in the browser |
| Kokoro-82M | Apache-2.0 | the teammates' recorded lines |
| MuseScore General sound bank, FluidSynth | MIT, LGPL (tool only) | the orchestra in the score |
| Poly Haven | CC0 | sand, concrete, steel and asphalt surfaces; scanned rocks, boulders, trees, statue, drums, crates, generator, lanterns and tools |
| Saira, Saira Condensed | OFL | lettering |

## What came over from Raven's Creed

`tools/raven-chars.mjs` and `tools/raven-gear.mjs` convert models from `ravens-creed-web/` into `assets/raven/`: sixteen fighters,
nine weapons, four guns, the Aegis suit, the light-blade hilts and the four spirits. Designs that resemble other people's characters
or props were left behind, and so were the third-party saber recordings, which need their makers' permission to be hosted publicly.
Reefplate and Kilnplate are new suits made for this game (`tools/cast.py`), as are Oona Frostmark, Bassa Kindle, Isaura Vant, Garrow Pike and Ansa Verrel.
