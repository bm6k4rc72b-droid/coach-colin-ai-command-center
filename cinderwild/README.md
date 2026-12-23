# Cinderwild

An original action role-playing game for the browser: weighty, dangerous fights in a bright storybook land.
Its world, story, characters, models, interface and music were made for this project. No outside game assets are used.

Play: https://bm6k4rc72b-droid.github.io/coach-colin-ai-command-center/cinderwild/ or open `cinderwild.html`.

- Four callings: Colin, the White Gold (a blade of light, from Coach Colin's own character sheets), Warden (sword and shield),
  Reaver (great blade), Seer (starlight). Each has three skills.
- The Lantern Arts: Grasp lifts foes and scenery and hurls them, Toll shoves everything in front (hold for more, in the air it slams),
  Skein burns with chained threads of light and makes held things explode. Bodies are ragdolls; crates, carts, pillars, walls and trees tumble and break.
- Three lands around a silent bell: Gildmeadow, the Lullwood and Rimefell. Eight vigils to rest at and travel between.
- Six kinds of foe and four keepers, each keeper with a second half to its fight.
- Five side errands, a rideable strider, chests, loot in four grades, weapon tempering, levels.
- Progress saves in the browser at vigils and after every errand, chest and keeper.

| Key | Does | Key | Does |
| --- | --- | --- | --- |
| WASD, mouse | move, look | Q | lock on |
| Left click / V | strike / heavy strike | 1 2 3 | skills |
| Right click or C | guard (tap as a blow lands to turn it) | R | drink a flask |
| Space / F / Shift | roll / jump / run | E / G | use / ride |
| T, then click | grasp, then hurl | X / hold Z | toll / skein |
| F twice, Space in the air | jump again, dash | Wheel | draw closer or push away |
| I / M / Esc | pack / map / pause | | gamepads and touch screens work too |

## Building

```
npm install
npm run models   # Blender builds assets/models.bin from tools/models.py
blender -b --factory-startup --python tools/models.py -- assets/colin.bin '' colin,w_light   # Colin and his hilt
npm run build    # writes cinderwild.html, one self-contained file
npm test         # a robot plays through as one calling: node tests/play.mjs colin|warden|reaver|seer
node tests/powers.mjs   # the Lantern Arts and the physics
```

On a gamepad, hold L2 with B, X or Y for Skein, Grasp and Toll, and with the d-pad for the third skill.

`src/` is joined in file order: core, world, effects and sound, actors, combat, physics, powers, blade, player, quests, interface and loop.

The picture: four-sample edge smoothing, contact shade and sun shafts worked out from depth, then glow and colour (`src/20-fx.js`).
On slow machines the edge smoothing goes first, then shadow size, then resolution, then contact shade.
Bodies lean, plant their feet on slopes, sink on landing, rock away from blows and carry capes on springs (`sway`, `plant` and `jolt` in `src/30-actors.js`).
