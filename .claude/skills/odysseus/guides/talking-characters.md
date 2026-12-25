# Talking characters: one voice, five kinds of face

**Use it for** anything on screen that speaks: a drawn puppet, a 3D host, a Blender character, one photo made to talk, or a filmed presenter. Make the voice first; every road below follows it.

## Pick the face

| You want | Run | Needs |
|---|---|---|
| A drawn, cartoon or cut-out character | `puppet.mjs` | nothing |
| A 3D host in a studio, or your own VRM or GLB | `host3d.mjs` | nothing |
| A character already in Blender | `mouth.mjs blender` | Blender |
| One still picture made to speak | `local.mjs talk` (guides/local-ai.md, "Talking heads") | a graphics card and a lip model |
| New words on a clip that exists | `local.mjs relip` (guides/local-ai.md, "Relip a clip") | the same |
| A filmed person placed over a film | `presenter.mjs over` (guides/local-ai.md, "A presenter over a film") | ffmpeg |
| A sign-language signer over the whole film | `presenter.mjs sign` (guides/local-ai.md, "Sign language") | a human signer |

A real person's face or voice needs their yes on the rights sheet. Drawn and built-in characters do not.

## The road

1. **The voice**, and its word times: `transcript.mjs` writes `film.mp4.transcript.json` for free.
2. **The mouth:** `node scripts/mouth.mjs make voice.wav --words transcript.json --out mouth.json`. Then `mouth.mjs check mouth.json --voice voice.wav`.
3. **The performance,** only if you want to direct it: `performance.json` holds cues by word or by second, each with a pose, an emotion or a look. Without it the character acts on its own.
4. **The character:** `puppet.mjs make` or `host3d.mjs make`, with `--mouth mouth.json --voice voice.wav`. It prints the render command and the one that adds the voice.
5. **Look at it** at normal speed with the sound on. M, B and P must close the lips. The eyes should hold the lens and the hands should move on the words that matter, then rest.

## Mouth shapes

Give it words. Measured on two English computer voices and four short texts (2026-12-11; `node tools/mouth-accuracy.mjs` in the full repo prints it again on Windows):

| Given | Time in a fitting shape | Lips shut on M, B, P |
|---|---|---|
| The voice and word times | 84% | 80 of 80 |
| The voice and the script | 83% | 76 of 80 |
| The voice alone | 62% | 60 of 80 |

- The rules were tuned on two of those texts. On new texts with word times it got 78 to 81%, with every M, B and P shut; from the voice alone it fell to 46%. A real recording may do worse.
- The voice alone almost never finds F and V, and shuts the lips on many T and K sounds.
- Rhubarb Lip Sync is used when it is installed (`guides/tools/rhubarb.md`).
- **Every sound with its time:** `node scripts/mouth.mjs sounds mouth.json --out sounds.srt` (or `.json`, `.TextGrid`), named in IPA from the spelling, so close but not exact. It covers English, Spanish, German, Italian, Cyrillic, Greek, Arabic, Hindi and its sister scripts, kana and Hangul.
- Only English was measured. Every other language is untested. French gets shapes with no sound names; Chinese characters, Thai and Hebrew are read from the sound alone. It says so each time.
- Keep music out: give it the clean voice track, never the mix.

## Blender

`node scripts/mouth.mjs blender mouth.json --object Head --out keys.py` writes a script that keys the mouth and the blinks, eased. It knows the shape-key names of ARKit, VRM, VRoid, MMD, VRChat and Oculus; `--map` gives your own. `host3d.mjs blender model.vrm --out rig.py` fits a Rigify rig to a VRM.

## The drawn puppet

`node scripts/puppet.mjs make --who fennel --mouth mouth.json --voice voice.wav --out puppet/`

- **Five ready characters,** Odysseus's own: Odile (ink), Bram (flat), Fennel the fox (cut paper), Wren (grain) and Moss the creature (soft). Each works in all five looks. `puppet.mjs cast` lists them with their poses and feelings.
- **Your own character, in layers:** a folder of PNG or SVG parts named by what they are (face, eye_l, pupil_l, arm_r, mouth_A). `puppet.mjs rig layers/ --out rig/` says what is missing. This gives the most movement.
- **One flat drawing:** `puppet.mjs rig drawing.png --out rig/`, facing front, mouth drawn shut. It can talk, blink and tilt; it cannot raise a hand or look sideways. The boxes it guesses for head, eyes and mouth are only a start: open `boxes.svg`, and give `--boxes` when one is off.
- **Split one drawing into parts:** `puppet.mjs split drawing.png --out rig/` (then `--who rig/`) cuts face, hair, eyes, brows, mouth and body by colour, fills the holes behind them and rigs them, so the head turns and the eyes look. It cannot separate arms, glasses or hats, and it lists what still needs repainting in `look/repaint.svg`.
- **A mascot from an outline:** `puppet.mjs rig outline.svg --eyes eyes.json` gives one closed outline drawn eyes, a mouth, blinks and a springy body. Its head turn is only the face sliding across.
- **Two hosts:** `puppet.mjs talk --left wren --right bram --left-mouth a.json --right-mouth b.json`. The one listening looks, nods and reacts. `--framing heads` puts two heads in the lower corners with the line as a caption, Japanese included.
- **A whole episode:** `puppet.mjs episode dialogue.txt --left wren --right bram --voices lines/ --out ep/` reads lines like `WREN: ...` and makes both mouths on one clock, the joined voice and the film. It needs a voice file per line, or `--voices computer` (both hosts then share one voice, pitched apart).
- **A model sheet:** `puppet.mjs sheet --who wren --out sheet.png`: head turns, feelings, mouths and poses. No back view.
- **Acting by hand:** the `--interactive` page has a timeline to add, move and delete pose, feeling and look cues, then save `performance.json`.
- **Over another film:** `--background transparent`, then `puppet.mjs alpha film.html --out over.webm` (or `.mov` for an editor).

## The 3D host

`node scripts/host3d.mjs make --who marlo --mouth mouth.json --voice voice.wav --set studio --framing half --size 1080x1920 --out host/`

- **Four ready hosts,** Odysseus's own, free to use in any film: Marlo and Juno (soft vinyl toys), Cobb and Dot (blocky, with square heads and stiff limbs). Sets: studio, stage, room, and flat green to key out.
- **Two hosts:** `host3d.mjs talk --left marlo --right cobb --left-mouth a.json --right-mouth b.json --cuts yes` cuts from the wide shot to whoever speaks, each kept on their own side. The other one listens.
- **Live, for a stream:** `host3d.mjs live --who cobb` opens on this computer only, with a page for OBS on a clear or green background. The mouth follows the microphone; `--track vmc` or `openseeface` takes the face from a tracker that is already running. Not yet tried with a real tracker, OBS or a person at a microphone. Its lips are rougher than in a film.
- **Time to film** (a busy PC, 1080p, 2026-12-11): 21 s took about a minute with `FILM_GPU=1`, and about 11 minutes without a graphics card.
- **Your own model:** run `host3d.mjs inspect model.vrm` first. It prints the licence its author wrote into it and warns when that forbids a film.
- Hands stay inside the frame in every gesture, in vertical too.
- **Your own face** can drive it: guides/local-ai.md, "Your own face drives a character".
- Models packed with Draco, meshopt or KTX2 are refused: export them plain.

## A babble voice

A character can talk without a recording or an AI voice: one short blip for every letter of its line, the way game and cartoon characters babble. `node scripts/foley.mjs babble "Hi there. OK?" --out line.wav` makes it in code (free, nobody's voice, no browser needed).

- **One voice per character.** Pick a `--pitch` (semitones, low for a big character) and a `--speed` and keep both in every line; write them on the character's card.
- **It follows the writing.** A comma rests, a full stop rests longer, a question lifts at its end. The captions carry the words, so every babbled line needs its caption.
- **The mouth.** `line.wav.json` holds the time of every letter and whether it is a vowel: open the mouth on each vowel, close it in the rests.
- Mix it like any voice (`mix.mjs --voice line.wav`). Not for a narrator: a viewer cannot follow 30 seconds of blips.

Built from: the idea of [hakihakii/bibibobo](https://github.com/hakihakii/bibibobo) (MIT); the sound is written fresh.

## Pitfalls

- A mouth that moves on a dead face. Keep the blinks, looks and head moves on.
- A gesture on every word. One for each thought is plenty.
- A talking character for the whole film. Cut to what they are talking about.
- A character copied from a film, a game or a streamer. Use the built-in ones or your own.

Built from, for the puppet (ideas, no code taken): [shinshin86/mesh-avatar-studio](https://github.com/shinshin86/mesh-avatar-studio), [zeikar/iki](https://github.com/zeikar/iki), [RevStudio/Rev2D](https://github.com/RevStudio/Rev2D), [bellisji233/live2d-halfbody-skill](https://github.com/bellisji233/live2d-halfbody-skill), [JohnHeibel/ClaudeAnimationBase](https://github.com/JohnHeibel/ClaudeAnimationBase), [HRuiCcc/RuiC-2D](https://github.com/HRuiCcc/RuiC-2D), [DominikScholz/open-bot-avatar](https://github.com/DominikScholz/open-bot-avatar) and [EasyLive2D/live2d-py](https://github.com/EasyLive2D/live2d-py) (MIT), [jaisurya-dev-art/rigby2d](https://github.com/jaisurya-dev-art/rigby2d) and [livliv-dev/player](https://github.com/livliv-dev/player) (Apache-2.0), [Inochi2D/inochi2d](https://github.com/Inochi2D/inochi2d) (BSD-2-Clause); with licences that allow only looking: [Misakago/langcore-live2d-studio](https://github.com/Misakago/langcore-live2d-studio), [Automate-Animation/synctoon](https://github.com/Automate-Animation/synctoon), [SCPgamerscp/ymm4MCP](https://github.com/SCPgamerscp/ymm4MCP), [brewed-ops/talking-explainer](https://github.com/brewed-ops/talking-explainer), [MudkipWorld/PNGTuber-Remix](https://github.com/MudkipWorld/PNGTuber-Remix), [ArvinYin1/grokbot-animation-anatomy](https://github.com/ArvinYin1/grokbot-animation-anatomy), [GML-MMGroup/Blabber](https://github.com/GML-MMGroup/Blabber).

Built from, for the 3D host and the mouth: [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead), [pixiv/three-vrm](https://github.com/pixiv/three-vrm), [nanoskript/vrm-rigify](https://github.com/nanoskript/vrm-rigify), [tk256ailab/vrm-viewer](https://github.com/tk256ailab/vrm-viewer), [ARPAHLS/avatar](https://github.com/ARPAHLS/avatar), [hackerlolord/roblox-shorts-skill-suite](https://github.com/hackerlolord/roblox-shorts-skill-suite) (MIT) and [not-elm/bevy_vrm1](https://github.com/not-elm/bevy_vrm1) (MIT or Apache-2.0); ideas only: [speech-industry/bournemouth-forced-aligner](https://github.com/speech-industry/bournemouth-forced-aligner) and [skys-mission/hbr_mmd_tools](https://github.com/skys-mission/hbr_mmd_tools) (GPL-3.0), [AzPepoze/godot-vrm](https://github.com/AzPepoze/godot-vrm), [olatunde85/3d-gen](https://github.com/olatunde85/3d-gen).
