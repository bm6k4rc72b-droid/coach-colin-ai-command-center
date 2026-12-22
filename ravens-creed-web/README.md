# Raven's Creed: Saga of the North (browser version)

A playable third-person Viking action RPG in the browser (Three.js), built from the design in
[`../ravens-creed`](../ravens-creed). You play **Bjorn Vargrsson**, the fjord-raven, on the night two clans swear one fleet
on the oath-horn at Valdrheim, and play through the vertical-slice quest **The Drowned Oath**.

- **Play:** open `ravens-creed.html` in a browser (desktop or phone; needs internet once to load Three.js from jsDelivr).
  Published on GitHub Pages under `/ravens-creed/`.
- **Build:** `node build.mjs` concatenates `src/*.js` into `index.html` (artifact page) and `ravens-creed.html` (standalone
  page). The standalone page inlines the 3D models; the artifact page (about 0.6 MB, so phones can open it) loads
  them from `assets/<name>.glb.txt` (base64) published beside it. It also inlines the dialogue graphs from `../ravens-creed/Content/Data/Dialogue/*.json`, so the browser game runs
  the same Thorvald and Hild dialogue data as the Unreal package (same conditions, effects, tones and locked-choice hints).
- **Develop:** `npm install`, then `npm run dev` (Vite: rebuilds on save and reloads the browser) or `npm test` (Playwright
  smoke test in headless Chromium). Libraries are pinned in `package.json`; see `../docs/AI_TOOLS.md` Batch 14.
- The engine (character rig, controls, touch controls, sky, HUD, combat) is shared with `../kaye-realm` and `../aurum-city`.

## What's new: Solmar rebuilt

Solmar, the neon coastal city, has been rebuilt as a modern open-world crime sandbox. The city, people, brands and story are original.

- **City** (`src/89i-sol-city.js`, kit from `tools/mifblender/models/solkit.py`): Blender-made hotels, towers, palms, street
  furniture and signs, a patterned promenade, a warm sunset arrival and lamps, windows and neon that come on at night.
- **People** (`src/89l-sol-people.js`, `tools/mifblender/models/people.py`): two leads, Marisol Vega and Dex Okafor, with three
  outfits each, plus townsfolk, police, agents, soldiers and a rival crew. Bodies and faces start from MakeHuman's CC0 base;
  clothes, hair and kit are modelled in Blender.
- **Cars and boats** (`src/89j-sol-cars.js`): thirteen new Blender vehicles with weight, grip, handbrake drift, tyre smoke, skid
  marks, damage, headlights and four synth radio stations. Traffic obeys the lights.
- **Play** (`src/89k-sol-play.js`): over-the-shoulder gunplay with seven weapons, witnesses who phone the police, rotating radar
  with a route, a phone (jobs, map, garage, feed, leads), shops, robberies and five story jobs.

| Control | Does |
| --- | --- |
| Right mouse / left mouse | Aim / fire |
| R | Reload; next radio station in a car |
| Tab, 1 to 7 | Weapon wheel, pick a weapon |
| P | Phone |
| E | Get in or out, talk, use |
| Space | Handbrake |
| H | Siren in a police car |

## What's new: soldiers that move properly, and real ground in the Arc

`src/89h-wz-motion.js` replaces the Arc's soldier animation and dresses its battlefield.

- **Movement**: the foot on the ground stays put while the body passes over it (sliding fell from about 0.7 m per metre walked
  to under 0.1 m; at a flat sprint it is 0.3 m). Feet follow slopes, bodies lean into acceleration and dip on landing.
- **Weapons**: both hands hold the gun, which recoils, lowers between fights and tilts for reloads. Melee has a wind-up and a cut.
- **Ground**: wind-blown grass and stones around you, colour variation and rock on the slopes.
- Aliens, winged units and anyone past 60 m keep the lighter animation.

## What's new: the Arc, second pass (`src/89g-wz-polish.js`)

- **Light and picture:** the war is colour-graded once instead of twice, with sky fill and a cool rim light, so armour
  reads instead of turning into a black silhouette. The Ivory Court has veined marble and a tiled floor.
- **Speed:** each soldier is baked into one skinned mesh with two lighter distance levels, and the realms you can't see
  are not drawn. In the gate battle, draw calls fell from 1998 to 411; at the Ivory Court, from 1218 to 184.
- **The Pale Sovereign fights by rules you can read:** circles burn on the floor before pillars of light fall on them, and
  a gold wave rolls out that you jump over. Beams show which sentinels ward him; break them all and he kneels for five
  seconds, taking double damage. In the last phase he fights from the air.
- **HUD:** no more overlapping titles, and changing mission clears the old boss bar and radio.
- **Armour:** an undersuit fills the gaps at the joints.

## What's new: the Pale Sovereign and the Armory character sheets

- **Play it straight away:** the title screen has a **♛ Fight the Pale Sovereign** button under the name. It drops you
  at the Ivory Court with the Armory open: choose armour and weapons, then press **Start the fight**. Nothing attacks
  while you choose, and every mission begins with a short ceasefire (12 s for the Sovereign, 8 s for the others). Every Arc mission is open in the War Room (Tab) from the start, and his
  regalia is in the Armory (B) for everyone.
- **Mission 6, The Pale Sovereign.** After the Hierarch falls, a summons comes from the Ivory Court on the Arc's eastern
  ridge: a marble colonnade with white banners, braziers and six statues lining a crimson aisle to an ivory throne
  with a gold ring halo. On the throne sits the Pale Sovereign. He is an original hooded tyrant-king in white robes,
  white plate and gold, with an iron mask and glowing eye slits (`89f-wz-sovereign.js`; throne and regalia modelled in
  Blender, `tools/mifblender/models/wzkit.py`).
  - He rises when you approach.
  - He fires doom-bolt barrages and knocks you back with a shockwave when you get close.
  - From 60% health he fires rings of bolts, and the statues step down as Ivory Sentinels. While they stand, they
    ward him from all damage.
  - Beating him unlocks his **Ivory Sovereign Regalia** as a sixth armour set.
- **Armory character sheets.** The Armour tab opens with a concept-art card for every set; one click equips the whole
  set. The art was made locally with Open Generative AI's free engine (`tools/open-generative-ai`).
- **Fix:** mission countdowns (the Squad Hel evac and the Hierarch gate breach) now run. The director's clock used to
  cancel them out.

## What's new: new armour in the Arc of Aurvangr

The war zone's soldiers wear armour modelled in Blender (bevelled, smooth-shaded pieces from
`tools/mifblender/models/wzkit.py`) with Poly Haven CC0 PBR textures and a real sky HDRI in the reflections.
Five sets, all original designs: **Aegis-C Command Plate** (black and gold, a gold C on the chest, red cyber eye; the
default armour), **Bastion** (grey veteran power armour, gold raven wings, belt pouches, leather tabard, gold knee guard),
**Hunter** (teal samurai plate with a layered skirt and shoulder lames), **Crimson Veinplate** (ribbed red plate with
glowing energy veins; rank 8) and the **Legion** assault plate.

## What's new: the Ring-Gate and the Arc of Aurvangr (sci-fi war zone)

A Ring-Gate now stands on Valdrheim's square, last in the row of realm doors after the Neon Rift (E to step through). It opens on the **Arc of Aurvangr**, a
ring-world whose band climbs into the sky past a gas giant, where a war is already under way when you arrive: Legion
dropships land troops, Vharr landers drop squads, capital ships trade fire overhead, and allied soldiers fight beside you.
All names and designs are original, inspired by the genres you asked for:

- **Einherjar Legion** sealed assault plate (inspired by Halo), **Hunter clan** duraplate with a T-slit helm, jetpack and
  cape (inspired by The Mandalorian), **Bastion Chapter** power armour (inspired by Warhammer 40K), and you can mix pieces.
- **Weapons**: Legion rifles, burst carbine, sidearm, shotgun, sniper and rocket launcher; Hunter ion lance, blaster,
  flamer and wrist darts; Bastion bolter, bolt pistol, plasma gun and chainblade; plus Vharr weapons you pick up.
- **Shooting**: first person and third person (V), aim-down-sights and scopes, recoil and bloom, recharging shields with
  health underneath, frag and sticky grenades, melee and back assassinations, armour abilities (jetpack, thruster,
  overshield, active camo, barrier dome).
- **Story**: five missions start the moment you arrive (Hold the Gate, Echoes on the Wire, Break the Mortar Line, Squad
  Hel, The Hierarch Falls), voiced over radio by your helmet AI MUNINN and your squad, ending in a boss fight. Then
  Firefight: endless waves.
- **Progression**: 60 ranks plus Ascension, credits, 30+ medals, weapon commendations that unlock coatings, rotating
  challenges, an Armory for armour pieces, colours, visors, attachments, weapons, abilities and perks, and a service record.
- **Look**: a Nolan-style large-format grade inside the Arc: hard contrast, teal shadows, warm fire and skin, muted
  greens, film grain, vignette and 2.20:1 bars during cinematic beats.
- **Libraries**: Yuka (squad AI), three-mesh-bvh (fast bullet raycasts) and ZzFX (every weapon and shield sound,
  synthesised). The characters and the map are built procedurally in code.

Controls in the Arc: mouse to aim, click to fire, right-click to aim or zoom, R reload, Q or 1/2 switch weapon, F melee,
G frag, T sticky, X ability, Space jump (hold in the air to fly with a jetpack), E use or pick up, V first/third person,
B Armory, Tab War Room (missions, Firefight, difficulty, challenges), H help.

## What's new: your combat track

Fights now play "Still More Fighting" (metal orchestra) instead of the synthesised band: the intro once, then a
seamless loop for as long as the fight lasts; bosses and big brawls open up its top end, it fades when the fight ends
and resumes where it left off if another fight starts soon after. U still toggles combat music. If the track can't
load, the old synthesised score comes back.

## What's new: the sound upgrade (nine audio repos, saber first)

- **Saber swings that follow the blade.** A SmoothSwing-style engine: two designed swing loops crossfade as the blade
  keeps turning, their level and pitch rise with how fast it turns, the hum ducks under them and the bank's own hum is
  bent into the swing. Accent swings still fire on fast cuts, now with an energy-blade swish layered on top.
- **Clash, lock-up and deflect.** Clashes add a frying sizzle and an arc snap; a block while guarding binds the blades
  in a lock-up crackle; deflected bolts zap and ricochet. The whole saber is placed in 3D at the blade tip (HRTF).
- **The world.** Thunder, spells, blinks, runes and sparks have recorded layers (Howler.js); wind, sea and hearth are
  binaural and turn with the camera (Omnitone); a Walzer score, "Fjord", plays while you explore and rises with storms
  and danger; Tone.js war drums, drone and horns swell when a fight starts.
- Sounds designed with sfx-skill and rendered with Lumina SFX; how to re-render them and what each repo does:
  `tools/audio-repos/README.md`. Add `?nomusic` to the URL to keep the old ambient notes instead of the score.

## What's new: the Iron Warden, the Jade Ronin and their arsenal

Two more playable heroes (hero select), built in Blender without image-to-3D by
`tools/mifblender/models/forge_heroes.py` (KIND=warden / ronin) on the Rocketbox body, then rigged with `char_rig.py`.
Both are original designs; no faction emblems or existing helmets are copied.

- **The Iron Warden**: a hulking siege-trooper in worn gunmetal power plate, with great domed pauldrons and red studs,
  a grilled helm with red lenses, a gold winged-raven crest, a backpack reactor, pouches, a leather tabard, a gold knee
  guard and a hanging chain. Weapons: the **Warden's Thunder-Pistol** (a heavy sidearm with a serrated bayonet seax:
  cut up close, Heavy fires charged rounds at range) and the **Gutting Seax** (very fast, bleeds).
- **The Jade Ronin**: a gun-samurai in jade lamellar and bronze, with a crested helm, a lit slit visor, maroon cheek
  plates and a rangefinder, a bandolier of rounds, layered shoulder plates and a lamellar skirt over dark cloth.
  Weapons: the **Jade Long-rifle** (a scoped bayonet rifle with long-range rounds) and the **Tide-fork** (a barbed
  trident with long, wide sweeps).

Pick either hero in the creator with the starting axe and he takes up his signature weapon; all four weapons are in
the armoury for any hero.

## What's new: the Crimson Raven and real saber sound

- **The Crimson Raven** (hero select): an original caped vigilante in black scaled armour with crimson veins, glowing
  eye slits, raven-feather crests, a raven-and-lightning sigil on the chest and cape, and a tattered cape. Built
  without image-to-3D: `tools/mifblender/models/crimson_raven.py` grows the armour from a Rocketbox body in Blender and
  bakes it, and `char_rig.py` rigs it (the cape hangs from the torso bones, so it no longer flares with the arms).
  The eyes and veins pulse and flare in combat.
- **Recorded saber sounds**: the Saber Lab now plays real recorded clips instead of synthesis, with the bank logic,
  rates, echoes and ignition sweep of the lab's `saber-audio.mjs`. The default bank, **Unicorn**, is cut from the
  Saberwave FX "Unicorn" sound-font sneak peek: ignition, looping hum, three swings, clash, block and power-off. The
  lab's eight banks (aggressive original, Lost & Found, Brightsaber, Red Knight, Generator, Duskwarden, Afterglow,
  Tierfon Protocol) are in the Saber Lab's *Sound bank* menu. Clips and credits: `vendor/saber-audio/` (they are
  third-party sound-font demos: get permission before hosting them publicly).

## What's new: charbaby digital-human skin

The characters use the skin and hair shading from [charbaby](https://github.com/directed-games/charbaby) (MIT), an
open-source realistic character engine for Three.js.

- `src/46a-charbaby.js` is charbaby's `web/charbaby-materials.js`, vendored unchanged apart from removing `export`.
  Any model exported by charbaby (glTF `extras.charbaby`) gets its own skin, cornea, iris, tearline, eye-occlusion and
  two-pass hair-card shaders when it loads.
- `src/46b-charskin.js` applies the same shading to the game's existing cast. Each textured model's albedo is read once
  into a skin and cavity mask, the way charbaby's `skin_zone_mask` and `cavity_ao` work. The material then becomes
  physical, and on skin only it gets:
  - charbaby's chromatic wrap-diffuse subsurface scattering
  - an oil clearcoat and sheen
  - cavity occlusion
  - a distance-faded micro-pore normal

  Armour, cloth and leather are left as they were.
- The shapes-built townsfolk get the same scattering on skin, plus charbaby's dual-lobe Kajiya-Kay strand highlights on
  hair, beards and fur.
- On phones and with `?lite`, the clearcoat and sheen are dropped. `?nocharbaby` turns the whole thing off.

charbaby's Python photo-to-character pipeline installs (`pip install -e .`, then `charbaby doctor`), but a full build
needs an NVIDIA GPU and Blender 5.3 with MPFB2. This repository's cloud container has neither, so no new characters were
generated with it here.

## What's new: summons that break the land

The summons are now interactive, and every one of them tears up the terrain. Code: `src/6ze-summon2.js`.

- **Aim:** choose a spirit (**4**, then **1–4**) and a rune reticle shows where it will strike. It follows the camera,
  or your locked foe, and counts the foes in reach. **Click**, **E** or **Enter** calls the spirit there. **Esc** or
  right-click cancels without using up the summon. On touch, tap **Call**.
- **Charge:** while the spirit winds up, a bar appears. Hold the mouse button, **Space** or the bar itself to empower
  the strike, up to ×1.8 damage and a wider blast.
- **Hár, the Storm-Colossus:** a new cinematic.
  1. The sky goes dark and a ceiling of storm cloud gathers.
  2. A 34-metre Hár rises out of a churning cloud bank behind the battlefield.
  3. He draws lightning down into a spear, leans back, and hurls it.
  4. It lands as a pillar of lightning, and aftershocks keep striking the field.

  This is an original design inspired by giant-summon cinematics. It uses no characters or assets from any other
  game.
- **Destruction:** every strike does all of the following.
  - Digs a crater and splits the ground in fissures of thrown rock.
  - Knocks down the houses in reach as Jolt masonry.
  - Throws survivors into the air.
  - Rolls out shock rings, a wall of dust and Effekseer bursts.

  Each spirit also breaks the ground its own way:
  - Surtr bursts out of the earth.
  - Skaði's frost heaves the field and leaves ice spikes in the cracks.
  - Níðhöggr's beam rakes a trench across the field before the dome of white fire.
- **More motion:** the spirits breathe, sway and lunge as they strike. During a summon the sky darkens, the light
  drops and the fog closes in.

## What's new: Jolt, Recast, Effekseer and FastNoise Lite

Four open-source engine libraries now run inside the browser game:

- **Jolt Physics** (JoltPhysics.js, MIT): when a building collapses, its walls are rebuilt as courses of stone blocks,
  each a Jolt rigid body. The blast knocks out the blocks nearest to it and the rest lose their support and come down.
  Flying through the pile, thrown bodies and later blasts scatter the rubble, and falling blocks hurt foes underneath.
- **Recast Navigation** (recast-navigation-js, MIT): a navmesh of the terrain and every solid collider within 60 m of
  you is built while anything is hunting you and rebuilt after destruction. Enemies path around houses, walls and
  wreckage instead of walking into them.
- **Effekseer for WebGL** (MIT): authored particle effects drawn inside the post-processing chain, so walls hide them
  and the grade applies. Hits, crits and kills, big blasts, landings and grapple slams, and the Líkn and Skjaldborg
  spells all use them. Runtime and sample effects are in `vendor/effekseer`.
- **FastNoise Lite** (MIT): gusting wind for cloth, sails and rain, a smooth camera shake, noise-drawn clouds and
  turbulence while flying fast.

## What's new: Stormflight and the grapple

- **Flight:** press **Space** again in mid-air, or press **7**, to take off.
  - WASD flies wherever the camera looks. **Space** rises, **C** sinks and **Shift** boosts.
  - Past roughly 46 m/s you break the sound barrier: a shock ring, a boom, speed lines and a wider field of view.
  - At boost speed you smash straight through walls.
  - Dive into the ground and you land hard enough to leave a crater and a shockwave.
  - A crimson-and-gold cloth cape streams behind you.
- **Sólgaze (hold 8):** twin eye-beams that burn foes and scorch walls until buildings collapse.
- **Grapple (9):** grab a foe and you suplex, giant-swing or pile-drive them, in turn.
  - A thrown foe flies through walls, knocks other foes over and leaves a crater where it lands.
  - In the air, 9 picks a foe up and 9 again hurls them where you look.
  - Bosses are too heavy to lift, so you kick them instead.

## What's new: Arcana, the cinema pass and Operation Black Tide

- **Magic (5):** a Final-Fantasy-style command window and spell grid with eight spells: Eldr (fireball), Hrím (ice lance), Þruma (lightning storm), Hvirfill (tornado), Jarðskjálfti (quake line), Stjörnuhrap (meteor shower), Líkn (healing) and Skjaldborg (ward). **6** recasts the last spell.
- **Destruction:** spells, gunblade shots and a hurled weapon (**I**) hit whatever the crosshair is on. Ground blasts leave craters and scorch marks. Walls take damage until the whole building collapses into debris and dust.
- **Cinema pass:** four film-stock LUT grades (Tungsten 800, Portrait 400, Slide 50, Vivid 100) are baked over the IMAX grade; press **L** to cycle them. There is also anamorphic streaks and halation, a mastered audio bus with reverb and sub-bass, grounded per-weapon combat stances, 4K shadows and cinematic summon orbits.
  - The film LUTs come from GlassMeter by Glass Works (CC BY 4.0).
- **Operation Black Tide:** a rune-portal beside the Neon Rift in Valdrheim opens on a storm-lashed tanker at night. You fight alongside the veteran infiltrator Varg Halloran:
  1. Clear the Black Tide marines on the aft deck.
  2. Destroy two Deepwalker walker-tanks, which use chain-guns and rocket salvos.
  3. Beat Kagero, a cyber-ninja who phase-dashes and cloaks.
  4. Beat Commander Ostrava, the Iron Regent, who has a rotary cannon and jump-jet slams.

  The reward is Kagero's Edge, plus 800 silver. All characters are original.

## What's new: The Lanterns of Draumheim

Draumheim (through the Dream-Gate) is bigger, and it has a full quest with an original cast:

- **Three new districts:** the Clockwork Quarter (west), the Starsea Pier (east) and the Thorn Garden (south-west). The Quarter has turning brass gears and a clock tower. The Pier has a starlit lagoon, a lighthouse and a moored ship. The Garden has a hedge maze and painted doors floating in the air.
- **The cast:** Queen Ljósa, Sir Bersi of the Glass Shield (he joins your party), Hnoss the star-sprite guide, Vigdís the Lantern-Wright, Captain Sæunn, Dagný the door-painter, and Fölvi, the Pale Key-Bearer.
- **The quest:**
  1. Talk to the Queen at the wishing fountain.
  2. Rekindle the three dream-lanterns by beating the Gloomling and Dusk-Knight waves that guard each one.
  3. Duel Fölvi on the castle bridge, then win him round.
  4. Unlock the Morning Door behind the castle.
  5. Defeat Ljósæta, the Lantern-Eater, a giant shadow-moth. It fights with ember-moth swarms, wing-gusts and summoned Gloomlings.
- **Tracking:** the quest shows on the HUD, in the journal (J) and as waypoints.
- **Reward:** the key-sword Draumlykill, 500 silver and fireworks over the castle.

All characters and designs are original.

## What's new: the Saber Lab

Press **O** (or the ⚔ button) to open the Saber Lab. It brings Coach Colin's Revan-inspired lightsaber lab into the game:

- **Tvíeggr**: a chrome sentinel hilt built from the lab's exploded-view art, with emitter shroud, focusing lens, a twin violet and crimson crystal chamber, a plasma gate, ribbed grip and vented pommel. Three more hilts: Bastion crossguard, Viper black and gold, Scarred warlord. Chrome or polished gold.
- **Blades** made with the lab's recipe (a white-hot core in graduated glow layers, shimmer, ignition from the emitter and retraction back into it). Single blade, double-bladed staff, or two sabers. Every plasma blade in the game now uses them.
- **Six crystals** with the lab's stats and abilities: Revenant counter resonance, Inferno overdrive, Tempest lightning reversal, Aegis absorption, Obsidian black blade in a lightning aura, Pure white luminous edge.
- **The lab's sound engine**: looping hum, layered ignition and shutdown, three swing takes driven by blade speed, clash, limiter. Emitter, core and pommel settings shape the sound. Six sound banks, all synthesised in the browser so the game can be shared publicly; the lab's own recordings are commercial sound-font clips and are not included.
- **Blaster deflection**: block with a plasma blade drawn and gunfire bounces back at the shooter. There is also a 45-second deflection drill against a seeker orb.
- **Motion control** on phones (swing the phone) and **hand control** with a webcam (pinch to guard, flick to strike; the MediaPipe hand model loads on demand).

## What's new: Phantom combat, the Iron Shogun, the Night Warden and Solmar

- **Phantom combat** (fast, wuxia-style): dodge (Q) a strike in the last instant for a **Phantom Step**. Time slows, an afterimage
  of you is left behind and your next hit is a counter. Hits fill the **Sha-Chi** bar. Every third hit, and every finisher, sends
  a spectral phantom blade through the foe. With a full bar, **P** (or ✸) unleashes the **Phantom Flurry**, a blink through up
  to six foes.
- **Myrkjarl, the Iron Shogun**: a new hero in the creator, in black lacquered samurai plate under a full war-mask. He carries
  **Skuggeldr**, a red plasma blade that hums, swooshes as you swing and crackles on a hit. Blue, green and violet plasma blades
  can be won or bought.
- **Ravenmoor's Night Warden**: ring the bell in the **Belfry Yard** to fight a raven-cowled vigilante. He throws raven-darts,
  vanishes in smoke and strikes from behind, dives off the belfry, whirls his cape, and calls broken Gutter-Reavers to his side.
  His armoured car, the **Night-Raven**, is parked by the Timeline Door. Press E to drive it (Shift boosts, attack fires).
- **Crowds**: Draumheim, Ravenmoor, Galdrahöll and Solmar are full of people who go about their day. They talk to you (E),
  scatter from a fight and react if you hurt them.
- **Solmar, through the Neon Rift** (a neon SOLMAR gate beside the Dream-Gate and Timeline Door where you start, or a pink portal in Ravenmoor): a modern neon coastal city in another timeline. It has
  art-deco hotels on Ocean Drive, a beach, palm avenues, glass downtown towers, a container port and an air base. Traffic
  stops for people, and any car can be taken. Crimes raise **Wanted stars**:
  - one star sends police cruisers and armed officers;
  - three stars add a police helicopter with a spotlight;
  - four stars add federal agents;
  - five stars bring the army, and a fighter jet makes strafing runs.

  Stay out of sight to lose the stars, or pay the Neon Respray shop while in a car. You can steal the police helicopter or the
  jet on the runway. Tacos on the promenade heal you, and if you die you wake at Solmar General.

All of these are original designs.

## What's new: Galdrahöll, the Hall of Spells

A third gate stands in Valdrheim's square: the **Star-Gate**, under a gold crescent moon. It opens on **Galdrahöll**, an original wizard-school castle town:

- **Galdragata**, a snowy village street of crooked, lamp-lit timber houses. It has a sweet shop, an owlery, the Gilded Cauldron inn and **Vígdís the Wandwright**, who sells four battle-staves: Stjörnustafr (light), Hrímstafr (frost) and Eldstafr (fire), plus any steel you want.
- **A long arched bridge** over a black lake full of floating lights, leading to a towered castle with a gate clock and a Star Tower. Broom-riders circle the spires.
- **The Great Hall**: long house tables under four rune banners, 220 floating candles and an enchanted night-sky ceiling. An armillary sphere turns in the courtyard beside a glasshouse.
- **The Undercroft** is through the crypt door in the courtyard. It has a cell block, a potion vault of bubbling cauldrons, a crypt of sarcophagi and the Wyrm Vault, all always in deep night and lit by torches. It's guarded by Undercroft Ghouls and Crypt Wardens. The boss is **Ormvaldr, the Hollow Magister**, and his coffer holds 500 silver and **Ormstafr**, the Wyrm-Staff.

## What's new: Hrafnkell the Exile and Fölvir the Pale Blade

Two more heroes on the creator's Hero tab. They're original characters, each with his own blade, which he equips when
you choose him:

- **Hrafnkell the Exile:** a mercenary cast out of his war-band, with wild ash-blond hair, a ragged crimson scarf and
  one raven wing. He carries **Bandvargr**, a slab of a greatsword wrapped in grave-linen.
- **Fölvir the Pale Blade:** a tall, cold warlord with waist-long ash-white hair and a black longcoat under a
  wolf-fur mantle. He carries **Langnótt**, a pale katana longer than a man, with the longest reach in the game.

Both blades are also sold at the forge. Code: `src/6n-exiles.js`.

## What's new: armour sets, key-swords, two new cities and summons

All of these are original designs made for this game.

- **Four armour sets**, each a full textured model you pick on the creator's Hero tab or later at the smiths: the
  **Wolf-Shroud** (hooded black robes, hidden mask, rune-stitched tabard and lantern), the **White Pilgrim** (ivory
  hood over mirror-silver lames), the **Gilded Wing-Paladin** (engraved silver and gold, winged helm, feathered tassets)
  and the **Greenwood Ranger** (moss-green hooded mantle over leaf-etched steel). Made like the Stormwraith:
  Higgsfield reference, image-to-3D, rigged with `../tools/mifblender/models/char_rig.py`.
- **Key-swords (Lykilsverð):** five blades shaped like great keys, each with an element. Hjartalykill (light, heals you
  on finishers), Eldlykill (fire, burns), Íslykill (frost, chills), Þrumulykill (thunder, arcs to the next foe and calls
  a bolt) and Myrkvalykill (dark, drains life). Finishers burst the element around the target. Sold at the forge and by
  the Locksmith of Dreams.
- **Draumheim, the Dream-Park:** step through the **Dream-Gate** just north of the square where you wake. It has a
  lantern-lit main street of pastel shopfronts and bunting, a hub with a wishing fountain, and a white castle of blue
  and pink spires. There's a carousel, a great wheel of lights, and fireworks over the castle at night. Make a wish at
  the fountain for a grand finale.
- **Ravenmoor, a thousand winters on:** the **Timeline Door** beside the Dream-Gate (its clock runs backwards) opens
  on Valdrheim's far future. It's a rain-black gothic city of soot-dark towers, sodium lamps, neon runes, steam
  grates, sweeping searchlights, an airship, and a raven sigil thrown on the clouds. The Gutter-Reavers hold the
  streets. Their boss, Krákuhaus the Hollow Mask, waits in the Gallows Square with a strongbox (400 silver and the
  Night-Key).
- **Summons:** press **4** (or ✦) and choose a spirit. Each plays its own cinematic, and foes hold still while it
  does:
  - **Hár, the Storm-Colossus** (formerly the Thunder-Elder) rises out of the storm and hurls a spear of lightning.
  - **Surtr, the Ember-Lord** rises from a lake of fire and comes down as a sun of flame.
  - **Skaði, the Frost-Queen** breaks out of an ice cocoon and raises spears of rime.
  - **Níðhöggr, the Abyss Wyrm** drops out of a black vortex and burns the field white.

  The spirits share a 40-second rest. Code: `src/6j-keyswords.js`, `src/6k-armoury.js`, `src/6l-realms.js`,
  `src/6m-summons.js`.

## What's new: Sólvangr is playable

- **Walk to the drowned city:** go to the end of the long quay south-west of town, read the runestone, and follow the
  **Causeway of Light**, a lamplit bridge that climbs gently over the fjord to the gate of the Drowned Ward.
- **The Drowned Ward:** a round plaza of moon-stone with a broken colonnade and a spirit-well at its heart (use it to
  restore health, stamina and mead). Drowned Thralls and Sun-Spire Wardens hold the causeway and the plaza, and come back
  after a while.
- **The Great Stair and the Sun-Spire:** a glowing stair climbs to the spire's terrace, where wardens guard
  **Hrímgeirr, the Drowned King** (boss bar, no respawn). Beat him to open his hoard: 300 silver plus the Ash Crown,
  Vetrnótt and the Seiðr rune.
- **Fall in and the spirit-lights carry you back** to the last stone you stood on. Code: `src/6i-solvangr.js`.

## What's new: the Stormwraith and the drowned city of Sólvangr

- **Choose your hero:** the creator opens on a Hero tab. Play Bjorn as he is, or Bjorn in the Stormwraith's armour: an
  original cursed harness of blackened plate, frost-rimed crimson scale and a horned, masked helm with violet eyes.
  It's a textured model made like the cast's (Higgsfield reference and image-to-3D, rigged with
  `../tools/mifblender/models/char_rig.py`, which now takes `ARM_ZMIN` so a wide cape doesn't confuse the arm fit).
  The swap rebinds the player's skin live, so every move, weapon and piece of gear works with both.
- **Vetrnótt:** the Stormwraith's frost katana (also sold at the forge). Violet lightning crackles along the drawn blade
  and leaps to whatever it cuts; finishers fork it to a second foe, and every hit chills, slowing the foe for a moment.
- **Sólvangr, the drowned city of light:** across the fjord, slender spires rise out of the sea, banded with lit
  windows (some of them broken), circled by glowing ring-roads and joined by bridges of light, with a luminous causeway
  sweeping out over the water. Spirit-lights drift up from the sea and through Valdrheim, brightest at dusk and night.
  It's an original skyline in the spirit of a ruined city of light, not a copy of any game's. Code:
  `src/6g-skyline.js`, `src/6h-heroes.js`.

## What's new: combat metal and an IMAX colour grade

- **Metal combat score:** when a fight starts, an original heavy-metal track kicks in (172 BPM, E minor). Two
  distorted power-chord guitars play left and right, with bass, double-kick drums, crashes and a lead line. It gets
  heavier for bosses, the Reaving and brawls with four or more foes, and ends on a ringing chord when the fight is over.
  It is synthesised live with Web Audio, so there is no audio file to download. U toggles it. Code: `src/87-metal.js`.
- **IMAX-style colour grade:** five 32³ 3D LUTs are generated at start-up and applied after ACES tone mapping. The
  default look has deep, clean blacks, a filmic highlight roll-off, teal shadows with warm highlights, deeper emerald
  foliage, and richer skin and steel. A moonlit LUT fades in after dusk, and a combat LUT drains everything but blood-red
  as a fight heats up. Cinematic moments (kill-cams, standoffs, conversations on desktop) open to IMAX's 1.90:1
  expanded aspect ratio. L cycles through IMAX Large-Format, IMAX Warm Epic, IMAX Bleach Bypass and the original grade.
  These are original LUTs built to the large-format look, not licensed IMAX files. Code: `src/86-imax.js`.

## What's new: the arsenal, warp-strike combat and Smiths' Row

- **Forge your hero:** the first time you press Start, a creator opens on a turntable (drag to spin). Choose a weapon,
  helm, pauldrons, cape, armour dye and rune glow; the title screen's "Customise your hero" button reopens it. The
  loadout is saved in the browser.
- **Seven weapons, each with its own moveset:** Raven's Bite (axe); the red katana Blóðmáni and the black nodachi Hel's
  Thorn (draw-cut, rising cut, iaido thrust with a blood flick; hits make foes bleed); the buster swords Jötunbane and
  Fenrir's Cleaver (wide sweeps, a leap crush with a shockwave, a spinning finisher; hits knock foes back); and the
  gunblades Thunderfang and Surtr's Trigger (cuts that fire a second blast on the finisher, and the heavy button shoots
  foes more than 3 m away; six rounds that reload over time, shown under the health bars). Weapons differ in speed,
  damage, reach and arc.
- **Armour:** five helms (horned jarl, raven, wolf hood, spectacle helm, the glowing Crown of Ash), four pauldron sets,
  four cloth capes that move in the wind, five dyes and five rune colours. Runa can etch your weapon three times for
  +12% damage each.
- **Visceral lock-on combat:** with a foe locked (T), strikes warp you onto them with a dash streak and an FOV kick, in
  the spirit of samurai-film duels. Each hit draws a coloured slash arc, blood and sparks and leaves blood on the ground;
  kills chain, and the last foe of a fight gets a slow-motion kill-cam.
- **Smiths' Row and a busier Valdrheim:** Brand's Forge (a smith hammering at the anvil, an apprentice at the spinning
  grindstone, bellows you can work, a rack of every blade), Hallgerd's armoury, Runa's rune-hut and The Salted Horn
  alehouse (16 seats, drinkers, a skald, rounds of mead), plus market vendors calling out their wares, more townsfolk and
  children. Talk to a shopkeeper to buy; silver comes from defeated foes. Code: `src/6d-arsenal.js`,
  `src/6e-strikes.js`, `src/6f-market.js`.

## What's new: a console-grade cast

- **PBR NPCs and enemies:** the six main characters (Jarl Eirik, Thorvald, Hild, Jarl Sigrid, Ulfhild the völva and
  Grani) and three enemy builds (Circle cutthroat, wolf-head raider, berserker) are now textured 3D models made the
  same way as Bjorn: a Higgsfield A-pose reference, Higgsfield image-to-3D, then a generic Blender auto-rig
  (`../tools/mifblender/models/char_rig.py`) that finds the crotch, knees, ankles, shoulders, elbows and wrists from
  the mesh itself. Each is about 0.4–0.5 MB (`assets/<name>.glb`, 4 MB in all). `src/46-models.js` decodes them in
  the background after the game starts and swaps them in as they arrive. Thorvald also plays the champion in the duel;
  huskarls and Hrimfell reavers use the wolf-head model, reaver brutes and the warlord use the berserker, and draugr and
  ordinary townsfolk keep their shapes-built look. The shared loader and binder live in `src/46-hero3.js`.

## What's new: a console-grade Bjorn

- **PBR hero model:** Bjorn is now a fully textured 3D model in place of the shapes-built figure: sculpted face and
  beard, fur mantle, rune-carved steel plates whose runes glow, olive pouches, knee guards and boots, with 2K colour and
  1K normal and metal/roughness maps (about 31,000 triangles). It was generated with Higgsfield image-to-3D from a
  full-body A-pose version of the reference art, skinned in Blender through MifBlender to the game's own bone names
  (`../tools/mifblender/models/bjorn_rig.py`), WebP- and meshopt-compressed to 2 MB (`assets/bjorn.glb`), and inlined by
  `build.mjs`. `src/46-hero3.js` moves the hero's bones onto the model's joints and binds the arms in its A-pose, so
  every animation, the dragon ride, ragdolls and the axe keep working. The runes pulse with rune power, rain makes the
  armour glossy, and the shapes-built Bjorn stays as the fallback if the model can't load.

## What's new: a longship built in Blender

- **Longships (MifBlender):** the five ships in the harbour and out on the fjord are now one model built inside Blender by
  Claude through MifBlender: a 22 m clinker-built hull with nine overlapping strakes a side, tarred below the waterline, a
  dragon-head prow with horns and teeth, a curled stern post, a red-and-cream striped sail that fills with the wind,
  30 painted shields and, on the ships at sea, 24 oars run out. About 15,800 triangles, exported to glTF and
  meshopt-compressed to 176 KB (`assets/longship.glb`), inlined by `build.mjs`. The generator script is
  `../tools/mifblender/models/longship.py`; rebuild it in Blender and re-export to change the ship.

## What's new: ragdolls, cinematic post-processing, character LODs, and "Say it your way"

- **Ragdolls (Rapier):** foes and guards that die nearby collapse as 11 jointed bodies (hips, spine, head, arms, legs),
  thrown by the killing blow or the lightning, tumbling over terrain, walls and debris before settling.
- **Post-processing (pmndrs/postprocessing):** ambient occlusion in high quality, softer bloom, ACES tone mapping, the colour
  grade, SMAA, depth of field that blurs the background in conversations and standoffs, and a lens kick on heavy hits.
- **Character LODs (meshoptimizer):** distant characters use simplified meshes (about 70% and 91% fewer triangles), so the
  crowded city and the invasion run lighter, especially on phones.
- **Say it your way (Transformers.js):** in any conversation with replies, type what Bjorn says and Enter. A small sentence
  model running in your browser picks the reply that means the same thing. It downloads once (~23 MB) and needs a connection
  the first time; the reply buttons and number keys still work as before.

## What's new: Souls-like combat, Thor's Judgment, destruction, a dragon, and the Reaving

- **Starting quest, The Reaving of Valdrheim:** Valdrheim is now a walled city: a palisade and gate facing the
  mountains, new districts, a market, sheep pens and crowds. Minutes after you start, reavers pour down the Hrimfell
  road, break the north gate and storm the streets in three assaults. The last one is led by **Grimr Ironjaw, Reaver
  Warlord**, who has a boss bar. Sixteen **city guards** fight beside you with their own AI; reavers fight them too.
  Townsfolk run for the hall and come back after the victory, which leads into *The Drowned Oath*.
- **Souls-like combat (default; K or the title screen switches to free-flow):**
  - Every swing commits and costs stamina, and sprinting drains it. Rolls have invulnerability frames.
  - Parries open ripostes, and you can backstab any enemy from behind. Heavy blows break guards.
  - **Healing mead (1)**, four horns. **Raven Shrines** refill your mead, HP and FP, set your respawn and bring
    ordinary enemies back. Dying shows **YOU FELL** and wakes you at the last shrine.
- **Thor's Judgment (2):**
  - A storm wheel forms over the target: your lock-on target, the enemy you face, or the ground you look at. A giant
    bolt strikes, then a barrage of bolts fills a 6.1 m (20 ft) circle.
  - Enemies are shocked, stunned and launched into the air with ballistic tumbling.
  - Props in range shatter, and the ground craters, throwing out rock debris and leaving a scorch mark.
  - Costs FP (the blue bar), which regenerates slowly and refills at shrines.
- **Destruction physics:** breakable crates, barrels, market stalls, palisade sections, the city gate, dry-stone walls
  and mountain boulders. They're built pre-fractured; when broken, each piece becomes a [Rapier](https://rapier.rs)
  rigid body that tumbles, collides with the terrain and buildings, and settles. A simpler built-in solver takes over
  if Rapier can't load. Heavy attacks, diving strikes and the storm all break things.
- **Ashwing, a rideable dragon (3):**
  - Summon it and it flies down to land beside you. **E** mounts it.
  - Fly with W, steer with the mouse, climb with Space, dive with C, soar with Shift.
  - Cast the storm from the saddle. Land under 7 m and press E to dismount.
  - It has articulated neck and tail chains and wings with a live membrane that flap, glide and bank.
- **Bjorn, rebuilt from your character references:**
  - Slicked-back black hair and a full black beard.
  - Tattoo sleeves and neck ink.
  - A fur collar and a black plate-carrier vest with olive pouches.
  - Steel pauldrons and knee guards with glowing orange runes.
  - A tactical belt, a thigh rig, black cargo trousers and heavy boots.
  - A gold watch and a rune-carved axe with glowing runes.

## What is in it

- **Valdrheim:** a stave hall with a high seat and the oath-horn, the oath-stone and a watchtower on the plateau, Cliff
  Town on the terrace, cliff stairs down to the harbour, a boathouse, piers and longships on the fjord, and a wolf-head camp
  in the western wood.
- **Weather:** rain, thunderstorms with real lightning strikes (thunder delayed by distance, strikes favour the
  watchtower brazier, strikes near the hall blow out its torches), fog, and an aurora on clear nights.
- **Stealth:** crouch (C) to hide. Enemies have a sight cone, line of sight and an awareness meter shown as **?** then
  **!**; rain, fog and night shorten their sight, and storms drown out footsteps. From behind an unaware enemy, the attack
  button becomes a silent wrist-seax kill.
- **Duel combat** (in the spirit of modern samurai and Viking action games):
  - Hold block to catch blows on the axe; tap it just as a blow lands to **deflect**. A deflect slows time, staggers the
    foe and opens a **riposte** (attack within the window for an execution).
  - Enemy attacks are telegraphed: a **blue** flash means block won't hold, so deflect it; a **red** flash means it
    can't be blocked, so dodge. A dodge at the last instant is a **perfect dodge** that also opens a riposte.
  - Enemies have **posture**, a yellow bar under their health. Deflects and heavy blows fill it; when it breaks the foe
    kneels, and your next attack is a cinematic **execution**.
  - Foes guard against light attacks from the front, take turns attacking while the others circle you, and get
    knocked back.
  - **Lock-on** (T or middle mouse) keeps the camera framed on one foe and lets you strafe.
  - **Standoff** (Z): call out a group in the open. Wait through feints, then strike the instant one charges. Strike
    too early or too late and you take the blow. Chain up to three kills.
  - Enemies: Gullbrand Circle cutthroats, wolf-head raiders, the berserker Hrolf the Red, and Thorvald in the
    holmgang ring.
- **Free-flow brawling** (layered on top of the duel combat):
  - Attacks chain toward whichever direction you hold and leap to foes up to about 8 m away. Taps during a swing are
    buffered, so a rhythm of presses flows from enemy to enemy.
  - A **hit combo** builds a score multiplier. Taking a hit or pausing too long breaks it.
  - Warnings over enemy heads:
    - **Blue ᛉ:** tap block (right click or V) to **counter**, up to three attackers at once.
    - **Red !:** unblockable. Dodge or jump over it.
    - **Gold ✦:** thrown knives. Hold block or dodge.
  - Every third-hit finisher, counter and heavy blow floors the foe. Strike a downed foe for a **ground takedown**.
  - Jump and attack for a **diving strike** whose shockwave floors everyone close.
  - **E** in a fight swirls the cloak to **stun**; strike a stunned foe rapidly for a **beatdown**.
  - At an x8 combo, **X** performs a cinematic **special takedown**. Every x10 earns a **throwing axe** (B), and you
    can hold up to three; it curves through up to four foes.
  - The last enemy of every fight goes down in a slow-motion **final blow**.
  - New foes: the **Circle Huskarl** (armoured, shrugs off light hits and throws red attacks; stun or counter him) and
    the **Draugr** (dodges plain strikes, throws knives, and rises again unless finished on the ground).
- **Night Siege:** sound the war-horn beside the oath-stone to fight three watches of the Circle and the draugr in a
  thunderstorm. The run ends with a rank (S to D), your score, best combo, counters and takedowns.
- **Traversal:** jump at a ledge to grab and mantle it (up to about 2.9 m), and sprint to vault low obstacles. Landing
  from a high fall while moving turns into a roll; landing standing still costs health.
- **Characters:** smooth-skinned joints (shoulders, elbows, knees and neck bend without seams), sculpted faces (brow ridge,
  eye sockets with lids, iris and catch-light, nose bridge, cheekbones, jaw, lips, ears), deltoids, biceps, forearms,
  thumbs, quadriceps and calves. One shader gives each surface its own material: skin with a warm subsurface tint, hair
  with strand sheen, woven cloth, grained leather, fur, scratched metal and glossy eyes. Plus rim lighting, rain
  wetness, soft contact shadows, and a woven normal map on Bjorn's cloak.
- **Feel and look:** combat stance, block pose, lean into turns, breathing idle, blood and spark particles, rain
  splashes, weapon glints, hit-stop and slow motion, and a colour grade (cool shadows, warm highlights, vignette,
  grain).
- **Dialogue:** choices tagged by tone (Oath, Shadow, Rune, Crown, Threat), locked options that show what they need, and
  marked points of no return. Keys 1–6, or tap.
- **The four winds:** Honor (Oath), Cunning (Shadow), Piety (Rune) and Ambition (Crown) change with what you do and gate
  dialogue choices. The journal (J, or tap the quest panel) shows them with your clues and proof.

## The Drowned Oath

1. Speak with Jarl Eirik at the oath-stone.
2. Find out why the lawspeaker Thorvald hasn't slept. Help Hild carry the mead casks (she will testify), crouch in the
   boathouse to overhear Thorvald's meeting with the Hedeby merchant, pickpocket the vial from behind, or make Ulfhild the
   völva your companion.
3. Confront Thorvald alone in the boathouse (promise Hild's safety so he confesses, turn him into a double agent, fake
   his drowning, or drown him), or tell Eirik to call the thing.
4. At the thing, in the thunderstorm: expose him with proof (then holmgang or outlawry), let him confess, call Ulfhild's
   omen, accuse him without proof, or say nothing. During a lightning blackout you can swap the oath-horn for Thorvald's
   own cup.

Ten endings are reachable: Exposed, Confessed, Turned, Omen, False Accusation, Exploited, Swapped (the gods'
judgment), Assassinated, Fled, and the horn going round with nobody stopping it. Each ends with a saga card and a dawn
epilogue: aurora over the fjord if the clans stand united, fog if they split.

## Side quests

- **Wolves at the Door** (Ivar the hall-guard, at the hall door): find the wolf-head camp, defeat Hrolf the Red, and
  bring back the stolen arm-ring. Reward: XP, silver, Honor.
- **Feathers for the Völva** (Ulfhild): climb to three raven feathers on the watchtower, the harbour cargo stack and
  the plateau cairn. Reward: **Raven Sight** (R), which desaturates the world and marks every foe in red through rain
  and walls.

Quest givers show **!** (quest available) or **?** (ready to turn in). The journal (J) lists every quest with its
objectives and lets you choose which one the map and compass track.

## Controls

| Desktop | Phone | Action |
| --- | --- | --- |
| W A S D, Shift | Left-thumb joystick (push far to run) | Move, run |
| Mouse, wheel | Right-thumb swipe, pinch | Camera, zoom |
| Left click or F | ⚔ | Weapon combo (warp-strikes the locked foe); silent kill from behind an unaware enemy; execution on a broken or deflected foe |
| Right click or V | Block | Tap on a blue warning to counter; hold to block knives |
| E (in a fight) | E | Cloak stun, then strike for a beatdown |
| X | Special | Special takedown (x8 combo) |
| B | Axe | Throwing axe (earned every x10) |
| Jump, then click | Jump, then ⚔ | Diving strike |
| G or Shift+click | Heavy | Heavy attack (breaks guards); with a gunblade, fires a round at foes over 3 m away |
| T or middle click | Lock | Lock on |
| Z | Stand | Standoff |
| R | Sight | Raven Sight (after Ulfhild's quest) |
| Space at a ledge | Jump | Climb |
| Q | Dodge | Dodge roll |
| C | Sneak | Crouch and hide |
| E | E | Talk, use, pickpocket, swap the horn; at a shopkeeper, open their shop (Esc closes) |
| 1–6 | Tap a reply | Dialogue choices |
| J | Tap the quest panel | Journal |
| 1 / 2 / 3 | Mead / Storm / Dragon | Drink, cast Thor's Judgment, call or ride the dragon |
| K | Title screen | Switch combat style (Souls-like, free-flow) |
| Tab, N, Y, M, H | Map, weather buttons | Map, day/night, weather (clear, rain, storm), sound, help |
| 4 | ✦ button | Open the summoning wheel (then 1–4) |
| U | | Combat music on or off |
| L | | Colour grade: IMAX Large-Format, IMAX Warm Epic, IMAX Bleach Bypass, original |

Not in the browser version (the Unreal design covers them): the open-world regions beyond Valdrheim, the settlement,
sailing, the rumour network, NPC schedules beyond the quest beats, and the tower-in-the-storm solution.
