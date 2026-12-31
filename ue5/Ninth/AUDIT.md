# Ninth & Nowhere: audit of the browser game

Source: `ninth/` (not `titans/ninth/`). Live page: https://bm6k4rc72b-droid.github.io/coach-colin-ai-command-center/ninth/

The live page was opened in headless Chrome on 31 Dec 2026. It reached the title screen: dusk avenue, brick and glass fronts, lit shop signs (Slice Harbor, Ninth Ave Hardware), a brown car, two people on the pavement, and the menu **Start / Settings**. Tagline: "An open city, a tow driver, a courier, and one tower that should not be there." The rest of this audit is from `ninth/src`, `ninth/src/lines.json`, `docs/AI_TOOLS.md`, and that title view.

Ninth & Nowhere is an original open-city game. The island is laid out like Manhattan. The story, people, shops, cars, radio and streets are invented. It is a GTA-style slice: walk, steal cars, take jobs, raise heat, lose the police.

## The map

The island is a street grid, about 750 m east-west and 860 m north-south, with water on three sides.

- Seven avenues, west to east: Riverside, Ninth, Mercer, Grand, Lantern, Orchard, East Drive. Spacing 110 m. Avenue half-width 9 m.
- Twelve streets, north to south: Cloister, Alder, Birch, Parkgate, Fulton Row, Signal, Crossing, Tanner, Abara, Pearl, Custom, Battery. Spacing 72 m. Street half-width 5.8 m.
- The Meadow sits in the north-centre (blocks i 2–3, j 0–2), with an oval lake.
- Neighbourhoods: Cloister Heights, The Meadow, Orchard Hill, Crossing Square, Midtown, Tannery, Lantern Row, Battery, The Harbor, West Piers, East Water.
- Special blocks: Abara Towing yard (0,8), Crossing Square plaza (2,5), Vale Tower (4,7), the market (1,10).
- 874 building footprints from Overture Maps / OpenStreetMap, scaled onto this grid (`ninth/src/real.js`). Tallest recorded height 206.4 m. Vale Tower is a custom 236 m glass stack, not one of those footprints.
- Piers on the west, east and Battery. A bridge leaves East Drive at Fulton Row. Jump ramps sit on piers, the park and two avenues.
- Street furniture: lamps, hydrants, bins, signals, trees, food carts, benches. Kerbside parking spots. Eleven shop doors: Fresh Coat, Lock & Barrel, Thimble & Thread, Slice Harbor.

The pause credits name the city plan: 874 real Manhattan buildings, rearranged. The fiction still calls the city its own names.

## Player, driving, combat, police, NPCs, missions

**Player.** Two leads. Nell Abara runs Abara Towing with Auntie Bea. Tino is a bike courier. After Night Shift you can swap between them when nothing is on fire. On foot: walk, run, crouch, jump, climb low ledges, roll while aiming, charged melee, parry. Health 100, optional vest. Camera is third-person with a shoulder offset, plus a closer aim view and a bonnet view in a car.

**Driving.** Custom tyre model (`tyre.js`) with grip, lean, rollover, nitrous, wet and muddy ground, dents, shed parts, fire and explosion. About two dozen original car kinds, from Pip and Minnow to the Hauler, City Taxi, Patrol Interceptor, Wasp 250 and Brannock Thunderhead. Enter with F: walk to the door, pull a driver out, sit. Traffic follows lanes and lights (16–32 cars by quality). Parked cars fill kerb spots. Horn, radio, handbrake, taxi fares.

**Combat.** Hands, Bat, Kestrel 9, Stitch SMG, Dockhand shotgun. Melee combos, charged blows, slow-mo on a heavy hit. Hitscan shots with spread, headshots, car and helicopter damage. Foes ragdoll, get up, or stay down. Allies (Nell, Tino, Bea) can fight beside you. Bea will not hand over a gun until Moving Day.

**Police / wanted.** Five lamps. Heat rises when someone sees a crime: carjack, theft, assault, shots, running people down, ramming a cop, a car alarm. Units spawn off-camera and hunt the last seen point. Lose line of sight and they search. At 4+ a helicopter joins; at 5 it can shoot. Low heat, a cop can arrest you if you stand still. Fresh Coat respray clears the lamps if nobody is watching. Vale's hired SUVs chase and lean out with guns.

**NPCs.** Sixteen pedestrian bodies. They walk the pavement graph, wait for lights, chat, film a crash, raise hands if aimed at, flee gunfire, and get up after a knockdown. Density drops in rain and late night.

**Missions.** Eight jobs, in order:

1. Night Shift — tow Tino off Alder, learn the Hauler is older than Nell, find the vacate notice signed by Corbin Vale.
2. Repossession — take the family coupe from Vale's Orchard Hill car park, lose the police, bring it home.
3. Paper Route — Tino rides the Wasp to six doors with a petition, timed, then two black cars.
4. Long Lens — photograph Vale and the inspector in the Meadow without being seen.
5. Moving Day — stop Vale's grey box truck and take the books. First pistol.
6. Soup and Signs — hold Crossing Square while Bea serves soup.
7. Parcel Nine — drill the vault under Vale Tower, take the deed, lose four lamps.
8. Last Boat — jump the Battery ramp onto the ferry, beat Vale, keep the corner.

Side work: taxi fares, three street races, bag thieves,  paper cranes, ramp jumps, shops, sleep-and-save at the yard. Cash starts at $120.

## Graphics and audio

The browser build is ambitious for a page. Three.js, custom facade shaders with fake rooms behind glass, wet-street mirrors, N8AO, bloom, film grade, light shafts, adaptive resolution. Day cycle, rain, storm, snow, fog, dust. Pedestrians and cars use baked meshes and LOD. The title view already shows readable streets, shop type and dusk light.

Audio is original: synthesised engines per car kind, city bed, rain, wind, siren, helicopter, four radio stations (99.1 Low Tide, Block 1080, Goldtooth FM, Live Wire), two chase cues, and spoken lines for the story. Footsteps change with snow, mud, sand and wet road.

## What is weak next to a modern GTA-style game

- The city is a compact grid. There is almost no interior, no vertical play beyond roofs you can already stand on, and no countryside.
- Pedestrians and traffic are dense for a browser, thin for a console open world. Drivers rarely leave the lane graph except to chase.
- Police search is a last-seen circle, not a coordinated net with roadblocks, spike strips or a dispatch map.
- Combat is readable and punchy, but cover is "stand behind a car", not a cover system. Guns are three archetypes.
- Missions are strong on story and weak on set-piece variety: little stealth toolkit, no mission-specific vehicles beyond the Hauler, Wasp, coupe and truck.
- Animation is motion-matched walk/run plus overlays. There is no authored cover, vault or vehicle enter set on a full skeleton in the sense a modern game ships.
- Water is a fail state (fade and dump you on shore), not swimming or boats you can drive, except the scripted ferry in Last Boat.
- The wanted fantasy is there; the chase craft is not. No PIT, no helicopter rappel, no wanted-level music that remixes by star.
- Save is localStorage. No photo mode gallery, no economy beyond cash, clothes and guns.

The Unreal slice keeps this island, these names and these eight jobs, and spends the engine budget on locomotion, Chaos driving, traffic, crowds, wanted chases, day/night and a city built from the same layout numbers.
