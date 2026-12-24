# Last Assize and Faultborn

Two original browser games that share one engine. Each builds to a single HTML file with everything inside it.

- **Last Assize** (`assize/`): a brutal one-on-one fighter set in a drowned courthouse. Twenty-six fighters, a ladder, two-player, supers and finishers, an armoury (weapons, suits, dyes), the Lightforge (build-your-own light blades with their own sound) and four giant spirits to call.
- **Faultborn** (`fault/`): an open-world flying action RPG. Hesk is the last hill-mason, and the ground breaks when he does. Three keepers, a giant boss, levels, side quests and land that can be broken.

The names, characters, worlds, stories, music and sounds are original.

## Build and test

    npm install
    node build.mjs            # both games, or: node build.mjs assize | fault
    node tests/assize.mjs     # moves | cases | screens | kit | hall 0-3
    node tests/fault.mjs      # moves | story | sides | screens

`tools/models.py` rebuilds the models in headless Blender. It needs the MakeHuman data folder in `MH`.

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

## What came over from Raven's Creed

`tools/raven-chars.mjs` and `tools/raven-gear.mjs` convert models from `ravens-creed-web/` into `assets/raven/`: sixteen fighters,
nine weapons, four guns, the Aegis suit, the light-blade hilts and the four spirits. Designs that resemble other people's characters
or props were left behind, and so were the third-party saber recordings, which need their makers' permission to be hosted publicly.
Reefplate and Kilnplate are new suits made for this game (`tools/cast.py`), as are Oona Frostmark, Bassa Kindle, Isaura Vant, Garrow Pike and Ansa Verrel.
