# Last Assize and Faultborn

Two original browser games that share one engine. Each builds to a single HTML file with everything inside it.

- **Last Assize** (`assize/`): a brutal one-on-one fighter set in a drowned courthouse. Five fighters, a ladder, two-player, supers and finishers.
- **Faultborn** (`fault/`): an open-world flying action RPG. Hesk is the last hill-mason, and the ground breaks when he does. Three keepers, a giant boss, levels, side quests and land that can be broken.

The names, characters, worlds, stories, music and sounds are original.

## Build and test

    npm install
    node build.mjs            # both games, or: node build.mjs assize | fault
    node tests/assize.mjs     # moves | cases | screens
    node tests/fault.mjs      # moves | story | sides | screens

`tools/models.py` rebuilds the models in headless Blender. It needs the MakeHuman data folder in `MH`.

## Made with

| Project | Licence | Used for |
| --- | --- | --- |
| three.js | MIT | drawing |
| Rapier | Apache-2.0 | falling stone and debris |
| MakeHuman base mesh | CC0 | starting body for the characters |
| Blender | GPL (tool only) | building the models |
| esbuild | MIT | bundling |
| Big Shoulders Display, Spectral, Unbounded, Hanken Grotesk | OFL | lettering |

All sound and music is generated in code while the game runs.
