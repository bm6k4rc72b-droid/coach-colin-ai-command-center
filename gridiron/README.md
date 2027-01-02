# Sunday 1990

Eleven on eleven, San Francisco against Denver, with the rosters, colours and stadiums of the 1990 season.

Open `index.html` from a local server, or play the published copy at `/gridiron/`.

## What you are looking at

Players are skinned human bodies with football pads, helmets and the 1990 kits. Movement uses Mesh2Motion clips (CC0) retargeted onto the game's 16-bone rig, crossfaded by a state machine, and laid over the planted-foot solver the game already had. Football-specific stances, drops, blocks, catches and paired tackles are hand-keyed on that same rig. Big hits still go to Jolt ragdolls. The default camera sits lower and tighter behind the offence, with pre-snap cutaways and instant replay.

`?low` drops the picture to the fastest setting for weak devices. `?tier=0|1|2` still forces a level.

## Build and check

```
cd gridiron
npm install --legacy-peer-deps
node build.mjs
node tests/play.mjs
node tests/smoke-visual.mjs
```

To rebake the Mesh2Motion clips (needs Blender and the downloaded GLBs):

```
blender -b --python tools/m2m_bake.py -- /tmp/m2m-human
```

See `CREDITS.md`.
