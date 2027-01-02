# Last Assize, Faultborn, Rimebrand, Ombra Protocol, Marrowfen, Stitchfall and Gridiron '90

Four original browser games that share one engine. Each builds to a single HTML file with everything inside it.

- **Last Assize** (`assize/`): a one-on-one fighter, now Clash of Realms. Twelve original fighters on an iron path and a sky path, ki beams, a beam clash, flight, finishers, and Blender bodies in `assets/characters/mk-vs-dbz/`. The drowned courthouse, ladder, two-player, armoury and `?low` picture remain.
- **Faultborn** (`fault/`): an open-world action RPG in the third year of Fimbulwinter. Thor, dead nine steps after the serpent and not staying dead, has to break three seals on the gate of Hades so Persephone can bring the spring back up. A frozen lake of broken ice, a warm cabin, ruins in the ice, a lightning crater, and a serpent on the cliffs. Mjolnir can be thrown and comes back. Lock-on that calibrates, combos that branch on timing, a time-slowing cut you aim yourself, three classes with 108 evolving features each, two allies, three prisoners of Tartarus and a giant duel with Zeus. Original designs and dialogue on public-domain Norse and Greek myth.
- **Rimebrand** (`rime/`): first person, frozen mountains, one blade of lamplight, the Rimebrand. Cross the Kings' Span to Hald Keep and bring a tower down on the dragon Vhorrun. Every wall, statue, bridge and tower is cut into real stones that fall, smash and can be thrown. Includes a forge for it (crystals, hilts, voices, staff and dual blades).
  Its second story, **The Reckoning**, is an original war in four battles (the Bellfields, the Drowned Orchard, Stormwright's Breakwater, the Reckoning House): the Ember Levy with their fire-lances against the Reckoners, machines that keep count. Soldiers fight beside you, bolts can be sent back, bells stun machines, and a wheel of six powers is on `G`. Armies, armour, places, names and lines were all made for this game (`tools/war.py`, `rime/src/72-war.js`, `rime/src/75-theatres.js`). Its third, **The High Moorings**, is fought at the sky: hold E to take hold of moth-winged fliers and harnessed dragons and let go to throw them, F to make a dragon burn for you, Q to slam, then tear the lift-bells off the *Grand Tally* and swing the ship through its own spire (`rime/src/77-sky.js`).

The Gilded Deep (`rime/src/78-gild.js`) is a treasure hall under the mountain: ten kings in solid gold that can be pulled over, a bridge above molten gold, and the Seated Sum, held up by four keepers. The vaults and light shafts are in `shared/07-vault.js`, the models in `tools/gild.py`. Section `gild` of `tests/rime.mjs` plays it from start to end.
- **Ombra Protocol** (`ombra/`): a first-person squad shooter you command by talking. Five missions at a rocket base, each with several ways through and choices that carry on. Orders come from the microphone, a dictation app, typing, clicks or hand signals on the webcam. The four teammates act on them, answer, remember and get better at what you ask of them. Buildings break into real pieces, a helicopter hunts with a searchlight, and guns are built from parts and ammunition made in different countries.
  **Brimstone** is its night car chase: a six-wheeled armoured car with eight straight pipes, a rain-soaked city, traffic, roadblocks, an elevated railway, a helicopter and a hauler to stop. The road mirrors the street, everything beside it can be knocked down, and each mission keeps its own film look. It opens on batteries with the lamps out: slip past two search lights, hang a charge under the trailer and drop back. After that the city shells you: fronts come off buildings, wrecks burn, and a tower leans across the avenue for you to drive under. **Q** bends time and walks the camera round the car. The car, city, rivals, engine and skids were all made for this game (`tools/chase.py`, `ombra/tools/chase.py`, `ombra/src/79-*.js`).
  **House Edge** is its casino job: The Saffron Hour, an invented casino in a dust storm, shut for the night. Go in through the kitchens and loop the cameras, or blow the red doors. Open the vault from the pit office, or drop the great chandelier on the tower of money. Then get out before the roof lands. Columns, walls, roof, bar and machines all break; coins and crystal are thrown by the graphics card (`ombra/src/56-zzcasino.js`, `76-zzhour.js`; sounds `ombra/tools/casino.py`, music `heist` in `ombra/tools/score.py`).
  **Night Herd** is its cowboy job, on an invented ranch run by an invented gang. Ride a horse over a pine ridge at stormy dusk, past men with lanterns, and tie it up. Then choose. On the ground you cross the ranch on foot with night-vision goggles (`N`): mud is quiet, gravel and floorboards are not, thunder covers your steps, and the helicopter can hush the sound around you (`8`), put lamps out (`9`) or take a silent shot (`0`). In the sky you sit on the helicopter's rail with a sensor sight and clear the way for the two on the ground. Take the hand-written book from the main house and ride out. The code is in `ombra/src/56-zzranch.js` (the place, the pines, the night-vision picture) and `76-zzranch.js` (the horse, noise, helicopter and mission); models are in `tools/night.py`, sounds in `ombra/tools/night.py`.

The names, characters, worlds, stories, music and sounds are original.

## Build and test

    npm install
    node build.mjs            # all, or: node build.mjs assize | fault | rime | ombra | marrow | stitch | gridiron90 | clonewars
    node tests/assize.mjs     # moves | cases | screens | kit | hall 0-3
    node tests/fault.mjs      # moves | classes | town | story | sides | screens
    node tests/ombra.mjs      # words | open | air | care | fight | moves | climb | act2 | act3 | act4 | act5 | score | vigil | gear | jet 1-3 | ship 1-3 | parade | house | chase 1-3 …
    node tests/rime.mjs       # story | court | moves | foes | kit | falls | war | sky | screens 0-3

`tools/models.py` rebuilds the models in headless Blender. It needs the MakeHuman data folder in `MH`.

`rime/tools/sounds.py` works out every breaking, falling and roaring sound in Rimebrand from code, with no recordings; `rime/tools/warsounds.py` does the same for bells, lances, rain and ships, and `rime/tools/skysounds.py` for the High Moorings.
The Reckoning's voices are `rime/lines.json` read by Kokoro-82M (Apache-2.0) on this machine: `rime/tools/voices.py`.

## Effects and gifts

`shared/25-forge.js` holds the big effects for both games. `VQ.steps` sets fire quality; it drops on touch screens and when the frame rate falls below 52.
Faultborn's class powers and Last Assize's spirits both use it.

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

## The scanned cast (Rimebrand and Faultborn)

How Raven's Creed made its characters: a reference picture in an A-pose, turned into a textured mesh (colour, normal, metal and roughness), given a skeleton in Blender (`tools/mifblender/models/char_rig.py`), then compressed. `titans/tools/raven-chars.mjs` packs the finished bodies for this engine in `titans/assets/raven/`; nothing new was generated for these two games.

- `titans/shared/35-skin.js` loads a body when it is first needed. `wearBody(actor, name)` swaps what an actor is made of and keeps its weapon, clips and hit reactions. `giant()` raises one of the three giants.
- `BODIES` in `titans/build.mjs` lists the 19 bodies both games ship. Bodies that closely copy a known character are left out. `titans/assets/faces/` holds the picker portraits.
- Rimebrand: sixteen new coats, four raider kinds, named volunteers in the war, giants behind Barge fire.
- Faultborn: sixteen more heroes, six townspeople in Centennial Square, three raider kinds, a giant for each class's strongest power.

## Faultborn

- **The Patchwork** (title button, or the seam in Midgard): a second world, 3.6 km across, sewn from ten kinds of land, with its own sky of ringed planets, dragons and falling stars. Three temples, a physics-lab castle where looking at things decides what they are, three castles that need five recruited companions, a sea with ship battles and a captain to finish on foot, a flying temple with waterfalls, and a three-engined racer (B calls it).
- **The Perhaps Isles** (title button, or the Patchwork's map): an original pirate archipelago of twenty islands with docks, huts and ports. Captain Maybe, who cannot commit to one version of any story, guides you by voice and explains real quantum physics and computing on the way (superposition, entanglement, tunnelling, interference, error and decoherence), with what that does and does not say about faith, prayer and paying attention. Five rival crews each hold a piece of the only chart, and each has a captain, a flagship and an island. Sink a flagship and it is yours: six ships in all, from a houseboat to a paddle steamer and a ship that is in five places until you hit it. There are three dungeons, chests that bite, barrels with crews inside, skeletons under the sand, buried treasure, six messages in bottles, two new great sets and three weapons. In the middle, under a storm, is the Remainder: eight arms bent on the graphics card, and an eye.
- **Cinderquay** (title button): an original space port under ringed planets, hung over a sea of cloud, held by the Snuffed, an order of dark blade-knights. Only here the rules change to patient duelling: blows, rolls and guards cost breath, a late guard opens an enemy, flasks are few, falling leaves your glims where you lay, and resting at a wick brings every enemy back. Thunder, flight and the hammer wait outside. Eight lamps give the blade its colour, voice and one of three arts. Two bosses, Brother Tallow and Abbess Noctiluca. In the hangar four starfighters of our own design (Lark, Heron, Ox, Moth) can be flown from the deck through the clouds to space, where three alarm bells and their gnats wait.
  - `49-quay.js` the city, its sky and map. `58-soul.js` the blades, their sound, the duelling rules and the knights. `59-star.js` ships, bells, people and story. Models: `tools/bob/cinderquay.pipe`. Tests: `node tests/fault.mjs quay`.
  - `42-gear.js` loot, sets and the Armoury (I). `43-realm.js` more than one world. `44-patch.js` the land. `45-heaven.js` the sky and dragons. `46-under.js` dungeons and the lab. `47-ride.js` racer and ships. `54-cast.js` enemies, bosses, companions. `64-guide.js` the quest and Ananke, the guide.
  - Models: `tools/quilt.py`, `tools/quilt2.py`, `tools/skyhouse.py`. Voices: `fault/tools/voices.py` reads `fault/lines.json` with Kokoro.
  - Hald's Orchards (Rimebrand's hanging islands): `tools/aerie.py`, placed by `rime/src/35-aerie.js`, which also has the ray-marched clouds. Skyburner's clouds and sea (Ombra): `ombra/src/78-jetsky.js`.
  - Tests: `node tests/fault.mjs patch|temples|raids|sea|loot`.

- **The lake**: `10-land.js` shapes the ground from noise (`lakeE` is 0 in the middle of the lake and 1 at the shore, `SITE` holds the places), paints snow, ice and rock in one shader, and makes the sky, the snow and the serpent. `15-town.js` builds the cabins and the ruined city, `20-things.js` plants everything else. The models come from `tools/fimbul.py`.
- **Breaking things**: every building is a grid of cells. Blades, thrown cars, powers, enemies and the giant all remove cells, and what loses its support falls. `28-cut.js` slices any mesh along a plane, so posts, cars and enemies come apart where the blade passed.
- **The hammer**: `33-keel.js` holds the move table, the timing branches, Stillcut (hold T and aim the cut), which now parts anything on the line you draw: enemies, trees, rocks, loose pieces and whole houses (`shared/41-slice.js` closes every cut with a solid face; `29-fell.js` carries the plane through a building, slides the top off and leaves the rest standing) and the style ranks (Cold, Warm, Struck, Ringing, White-hot, Faultborn). Repeating one move cools the rank. `throwHam` in `30-hero.js` is the throw and return (E or H).
- **Lock-on**: `30-hero.js`. Settles over about a second; settled blows hit harder. The bracket turns marigold when that enemy is about to strike.
- **Classes**: `34-paths.js`. Breakwater (tank), Wellspring (healer), Farshore (area control). Each is twelve branches of nine features. A feature evolves twice, by being used or with points.
- **Credits**: surfaces from Poly Haven (CC0).

A new game starts at the forge (`src/43-forge.js`): twelve classes of weapon, twenty-seven choices on each. Every choice changes both the model, which is built in the browser, and the numbers. Twelve elements, twelve abilities and six kinds of power go with them, and each class of weapon does something of its own in a fight. The Armoury opens it again at any time. Section `forge` of the tests covers it.

Every dungeon is a treasure hall inside (`src/46-vault.js`, models in `tools/gild.py`): coffered vaults, keepers fifteen metres high, gears that turn, falls out of stone mouths, heaps of coin you can climb, and a seated colossus over the last room whose eyes open when its keeper wakes. The Sum Below, a dungeon of its own near the Temple of the Hours, starts with a ride in a coin cart. `tools/slim.mjs` thins the models with meshoptimizer. Section `vault` of the tests covers it.

The bronze guardian, gold king, horned beast and marble angel in those halls (the first three also in Rimebrand's Gilded Deep) were made from pictures: a picture is generated, `../tools/triposr/run.py` turns it into a mesh with TripoSR, `tools/i3d.py` smooths and gilds it, and `tools/slim.mjs` (meshoptimizer) thins each from up to 160,000 triangles to 16,000 or fewer. The packs are `assets/fault-idols.bin` and `assets/rime-idols.bin`.

The music (`fault/assets/mus`) was made for this game with MusicGen: one piece for each situation, from the descriptions in `tools/score.py`. The game fades between them and falls back to its own synths when a piece is missing.

## Ombra Protocol

- **Minds**: built-in personalities always work, with no account. The Voice screen can swap in a model that runs inside the browser (web-llm, needs WebGPU), your own Ollama, or Claude in a private copy opened inside Claude. No key is ever in the page.
- **Orders**: `45-brain.js` reads plain orders. When it finds none, `47-mean.js` loads a 50 MB sentence model once and goes by meaning.
- **One press**: "Give the team real minds and voices" in the Voice screen looks for Ollama on this computer, else runs a model in the browser, turns on everyone's live voice and opens the microphone (`mindsGo` in `46-voice.js`). Nothing on your computer is contacted before you press it.
- **Recorded voices**: `ombra/tools/clone.py` speaks every line in `ombra/lines.json` with Chatterbox, copying the timbre of real people who gave or openly licensed their recordings. A speech recogniser then checks each take word for word. No actor or celebrity is imitated.
- **Live voices**: `46-wire.js` and `ombra/vision/talk.js` run Pocket TTS on your computer, so anyone can say a line nobody recorded, in their own voice, and be interrupted. About 125 MB, fetched once.
- **Webcam**: `69-self.js` plays the whole game from the camera (lean, duck, walk, look, finger gun, fist to reload, lips to talk) and `46-voice.js` reads the hand signals. Everything runs on your device from the files in `ombra/vision/`; the picture is not sent anywhere.
- **Phone as the gun**: `68-pad.js` on the computer, `ombra/pad/` on the phone. Scan the code, hold the phone like a pistol and point it at the screen. The two find each other through the public PeerJS meeting point and then talk directly over WebRTC.
- **Chest camera and Night Watch**: `67-cam.js` is the body-worn camera (wide lens, real-time focus, torch glare, a small overloaded microphone, marks on your team). `73-watch.js` is the night siege made for it.
- **Ruin**: `57-ruin.js`. Big blasts leave light through the haze, a wall of dust, hot torn metal, burnt ground that stays and fires that last. The biggest one in view hangs for a third of a second (switch in Settings, at most twice a minute). It also holds the three echoes: indoors, open ground and city street.
- **Web build**: `split.mjs` takes the one-file game apart when the site is published, so the title appears first and sound, music and voices stream in after it. The single file still works on its own.
- **Score**: `ombra/tools/score.py` writes and mixes five layers that run in step (bed, voices, pulse, war, core). The game blends them live.
- **Movement**: `48-motion.js` is motion matching. About seven times a second each nearby body searches 12,618 recorded moments for the one that fits its feet and its path, then blends into it. `ombra/tools/motion.py` packs the recordings into `ombra/assets/motion.bin`.
- **Climbing**: `51-climb.js`. Ledges, walls, corners, wall runs and pull-ups work on anything solid, and each hand and foot finds its own hold. The squad follows over the same wall when it is the shorter way.
- **Other worlds**: `55-fields.js` builds four extra places (a chapel ringed by trenches, the Moon, Mars, an ice moon) with their own ground, gravity, air and sky. `72-far.js` holds their missions. They are open from the start and leave the campaign save alone.
- **Scanned props**: `31-scan.js` loads the photo-scanned objects in `ombra/assets/scan/`. `ombra/tools/scans.py` packs any glTF or GLB into that folder, so models from any 3D generator can go in the same way. `ombra/tools/graves.py` carves and bakes the chapel's original gravestones.
- **The Hollow**: `63-hollow.js`. Five kinds of creature share one map of shortest paths, so dozens can hunt at once. They tear boards off windows and the big one walks through walls. `tools/ombra.py` models them and `ombra/tools/hollow_sounds.py` makes their voices.
- **Nerves and gear**: `66-gear2.js`. Fear shakes the hands and rushes reloads but never moves the camera. Also the weapon boxes, your own drone (K), the six-seat rover and the air supply.
- **The Longest Corridor** (escort the President): `56-xhouse.js` builds a simplified, invented White House of eleven rooms and a lawn, and `74-house.js` runs the mission. The President, the invaders and their mark are inventions; no real person or unit is shown. Rooms are sealed until read. Three sensors see through walls (**8** heartbeat, **9** heat map, **0** Wi-Fi) and each room jams one of them. **U** cloaks everyone, **Y** gives the word to move, **I** holds, and all of it can be said out loud ("heat map", "cloaks on", "move to the red room"). The panel says when the way is clear. Every room is a checkpoint, and there are two ways through the house. This mission alone has a large-format film look: a 1.43:1 frame, shallow focus, soft glow round the lights, fine grain and a still camera (uniform `im` in `shared/20-fx.js`). People and furniture are built in Blender by `tools/house.py`. Tests: `house`, `walk1`, `walk2`.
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
| MediaPipe Tasks Vision | Apache-2.0 | hands, face and body for webcam play |
| web-llm | Apache-2.0 | optional model in the browser |
| Chatterbox (Resemble AI) | MIT | the recorded lines, in voices copied from openly licensed recordings |
| Pocket TTS (Kyutai), ONNX export and driver by KevinAHM | CC BY 4.0, Apache-2.0 | live voices |
| ONNX Runtime Web | MIT | running the live voices in the browser |
| PeerJS server and protocol | MIT | the meeting point for the phone and the computer |
| QR Code Generator by Kazuhiko Arase | MIT | the code you scan |
| Three.js WebGPU renderer | MIT | the storm sea and sky |
| MuseScore General sound bank, FluidSynth | MIT, LGPL (tool only) | the orchestra in the score |
| Poly Haven | CC0 | sand, concrete, steel and asphalt surfaces; scanned rocks, boulders, trees, statue, drums, crates, generator, lanterns and tools; the wear on the guns |
| Saira, Saira Condensed | OFL | lettering |

## What came over from Raven's Creed

`tools/raven-chars.mjs` and `tools/raven-gear.mjs` convert models from `ravens-creed-web/` into `assets/raven/`: sixteen fighters,
nine weapons, four guns, the Aegis suit, the light-blade hilts and the four spirits. Designs that resemble other people's characters
or props were left behind, and so were the third-party saber recordings, which need their makers' permission to be hosted publicly.
Reefplate and Kilnplate are new suits made for this game (`tools/cast.py`), as are Oona Frostmark, Bassa Kindle, Isaura Vant, Garrow Pike and Ansa Verrel.
The High Moorings' fliers, ship, bells and chain are modelled in `tools/sky.py`: `blender -b --factory-startup --python tools/models.py -- assets/rime-sky.bin '' r_sky`.

## Marrowfen

An original open-world survival horror game (`marrow/`), live at `/marrowfen/`. A Warden from the Office of Closures comes to sign that a drowned town is empty. Guns only: the old blade code stays in the file, switched off by `GO` in `40-warden.js`.

- **World** (`08-map.js`, `18-reach.js`, `20-town.js`): Lantern Yard, the ruined town of Saltmere (over twenty buildings to go into and search), cottages, a raiders' yard, the causeway and the abbey reserve, streamed in chunks. The generator, bells, jukebox, projector, radio mast and lamps all work; lamps are save points and fast travel.
- **The Folio** (`48-folio.js`): a stack of stone leaves over the Reserve that turns every seven minutes. Six leaves (rain, fog, snow, gale, dead of night, silver day), each with its own light, sky, rules and variants of what walks; snow lies on roofs and freezes the ponds into new routes. Each turn makes one district harder and tears a page loose there: beat its guardian, hold the ground, carry the quires home to Maud, who unlocks better parts and gear with them.
- **The bench** (`43-parts.js`): nine kinds of part by three makers change how a gun works and looks, about 1.8 million builds before paint. Cold, fire and current react with each other.
- **Builds** (`47-build.js`): a three-branch skill tree, six powers for the thimble (X, T, and N for a third) and five families of gear.
- **Your own eyes** (`41-eye.js`): first person by default, Y for over the shoulder; hold Shift on a scope to steady your breath.
- **Loot and levels** (`42-arms.js`, `46-folk.js`): fifteen kinds of gun rolled in five rarities with their own effects and names, outfits, perks, two shops and a bench. Every hit shows its number.
- **People**: five who can join you, two at a time, with their own jobs; two traders. Bodies come from `tools/humans` (MPFB2 shapes, clothes draped in Blender, Humanoit's haircut, iris and pore code) and are lit by `shared/36-human.js`.
- **Down below**: the Sump, the Counting House and the Kennels, each with a key, a locked hall, a keeper and a strong case.
- **Furniture**: `tools/bob/saltmere.pipe` is a [Bob](https://github.com/Bndrwe/bob) script; `tools/bob/kit.py` builds it, bakes the shade and writes `assets/marrow-bob.bin`; `tools/bob/sheet.py` draws a picture of a whole kit.
- **Animals** (`30-beast.js`), **the Sewn** (`32-sewn.js`) and **raiders** (`44-hand.js`); **frights** and the abbey story in `50-dread.js`.
- **Sound**: `marrow/tools/sounds.py` synthesises every animal; `score.py` writes the cues; `voices.py` records the lines. Gun, stone, steel and door recordings are shared with Ombra and Rimebrand.
- Test: `node tests/marrow.mjs`, or one of start | blade | guard | guns | loot | crew | dungeons | world | beasts | frights | bench | powers | folio | eyes | pace | route | walk | save | sound | screen. The built page is not kept in git; Pages builds it.

## Stitchfall

Open-world stealth on a world sewn together from seven others, built from `stitch/src`, `shared` and `crowd`. `node build.mjs stitch`, `node tests/stitch.mjs [section]`.

**Crowds.** Up to 136 people (26 on a phone) fill the streets round the player: stallholders and customers, people talking, people on benches, a performer with an audience,
parties walking across town, and, once the first tower is done, a marching watch.

- Walk slowly among three or more people and you are one of them: nobody sees you, no crouching needed. Running gives you away.
- **E** beside a walking party falls in with it and it takes you along; **E** at a bench sits you down. Moving leaves either.
- **N** scatters coins: people crowd round and guards come to look.
- An explosion empties the street, and it fills again. The watch leaves you alone unless you strike or shove somebody near it.

Paths come from Recast, steering from Detour (`crowd/38-nav.js`); bodies are drawn by the graphics card from recorded poses (`crowd/39-throng.js`).

## Gridiron '90

A personal 1990 exhibition (`gridiron90/`): San Francisco and Denver, Madden-style downs, and Jolt ragdoll hits. `node build.mjs gridiron90`, `node tests/gridiron90.mjs`. Roster sources and what is still stubbed are in `gridiron90/README.md`. The page is built on Pages at `/gridiron90/`.

## Clone Wars: Geonosis

A personal Clone Wars squad shooter (`clonewars/`). It reuses Ombra's ideas (voice and typed orders, squad trust, hacking, alarm, Rapier debris) without changing Ombra. `node build.mjs clonewars`, `node tests/clonewars.mjs`. What works and what is still stubbed is in `clonewars/README.md`. The page is built on Pages at `/clonewars/`.
