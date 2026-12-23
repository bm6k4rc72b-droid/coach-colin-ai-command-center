# Cinderwild

An original action role-playing game for the browser: weighty, dangerous fights in a bright storybook land.
Its world, story, characters, models, interface and music were made for this project. No outside game assets are used.

Play: https://bm6k4rc72b-droid.github.io/coach-colin-ai-command-center/cinderwild/ or open `cinderwild.html`.

- Three callings: Warden (sword and shield), Reaver (great blade), Seer (starlight). Each has three skills.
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
| I / M / Esc | pack / map / pause | | gamepads and touch screens work too |

## Building

```
npm install
npm run models   # Blender builds assets/models.bin from tools/models.py
npm run build    # writes cinderwild.html, one self-contained file
npm test         # a robot plays through as one calling: node tests/play.mjs warden|reaver|seer
```

`src/` is joined in file order: core, world, effects and sound, actors, combat, player, quests, interface and loop.
