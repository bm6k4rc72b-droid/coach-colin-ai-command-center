# Audio repos (batch 18)

Nine audio repos the user listed, pinned and installed by `setup.sh` into `vendor/` (gitignored). Run
`tools/audio-repos/setup.sh`; add `--render` to re-render the sounds the game ships (from `sounds/`).

| Repo | Pinned | What it is | In Raven's Creed |
|---|---|---|---|
| [owoevan-dev/sfx-skill](https://github.com/owoevan-dev/sfx-skill) | a602f22 | Designs original sound effects as layers (synthesis, FM, modal, noise), levels and checks them (MIT) | Designed the saber's **SmoothSwing pair** (`fx-swing-a`/`fx-swing-b` loops), the **lock-up** crackle loop, the **clash sizzle** and the **deflect zap**: `sounds/saber-layers.sfx.json` |
| [LuminaBench/lumina-sfx](https://github.com/LuminaBench/lumina-sfx) | 81939e5 | 2,884 procedural game-sound recipes, offline renders (code MIT; sounds under the Lumina Open Game Audio License: free to ship in games, not to resell as a pack) | 20 renders: energy-blade swings/swish, arc snap, shield block, ricochet, ion blaster on the saber; thunder, spells, blink, rune, sparks for the world (`sounds/lumina-ids.txt`) |
| [goldfire/howler.js](https://github.com/goldfire/howler.js) | 1d30535 | Web audio playback library + spatial plugin (MIT) | Plays the recorded world one-shots on the game's own AudioContext; thunder and foes' swings are placed in 3D with its HRTF panner |
| [Tonejs/Tone.js](https://github.com/Tonejs/Tone.js) | d7ef181 | Web Audio music framework (MIT) | The **war-drum combat layer**: membrane drums, toms, an FM drone and horn calls, tempo 88 → 120 bpm as the fight swells |
| [GoogleChrome/omnitone](https://github.com/GoogleChrome/omnitone) | 7839c13 | Ambisonic → binaural renderer (Apache-2.0) | Wind, sea and hearth beds encoded to first-order ambisonics and turned with the camera: the sea stays on the shore side as you turn |
| [DominikScholz/walzer](https://github.com/DominikScholz/walzer) | 45fb9de | Code-written adaptive music with a Rust/WASM engine (MIT) | The **exploration score** "Fjord" (D dorian), its harp/bell and drum layers rising with storm, daylight and danger |
| [bmz404/ReelCue](https://github.com/bmz404/ReelCue) | 35b07ed | Agent skill that scores a video edit to the cut (MIT) | Not in the game: for trailers/reels of it (see the viral-content workflow) |
| [ValveSoftware/steam-audio](https://github.com/ValveSoftware/steam-audio) | b93101c | Physics-based spatial audio SDK + Unity/Unreal/FMOD plugins (Apache-2.0) | Native/engine plugin: for the Unreal project `ravens-creed/` on your PC (Windows + UE5); no browser build |
| [mackron/miniaudio](https://github.com/mackron/miniaudio) | 877ea4a | Single-file C audio engine (public domain / MIT-0) | Native only; compiles here (setup checks it). For a native/desktop port |

The browser game loads Howler, Tone.js, Omnitone and Walzer from jsDelivr at the versions in
`ravens-creed-web/package.json` (devDependencies, so `npm test` serves them offline). If one can't load, the game keeps
its procedural audio for that part.
