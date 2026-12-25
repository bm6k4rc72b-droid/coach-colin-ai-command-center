# astra-animation

**A free agent skill for cinematic 3D product films.** It teaches a coding agent to direct a launch film like a motion studio would: one camera journey, characters that carry the story across every cut, motion locked to the music, and a render that is checked frame by frame before anyone calls it done.

We made our 97.5-second brand film, *Everyone Gets a Team*, with it. Astra 6.3 did the directing, inside [Pragma](https://trypragma.xyz).

<p>
  <a href="https://trypragma.xyz/#team-film"><b>▶ Watch the full film</b></a>
  &nbsp;·&nbsp;
  <a href="https://trypragma.xyz/download"><b>Download Pragma free</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/systoai-design/astra-animation/releases/tag/soundtrack-v21"><b>Get the soundtrack and stems</b></a>
</p>

![Fenn the fox carries a shared folder across a night city, from Maya to Leo](docs/media/share-flight.webp)

*7 seconds from the middle of the film: Maya shares Fenn, Fenn flies the work across the city to Leo, and lands on the beat. [Watch the opening](docs/media/opening.webp) and [the ending](docs/media/ending.webp).*

It works in Claude Code, Codex, Antigravity and any agent that reads `SKILL.md` skills. Inside Pragma it is built in, next to 86 more film and video Talents ([see below](#better-inside-pragma)).

---

## Contents

- [What it does](#what-it-does)
- [Install](#install)
- [Teach your model](#teach-your-model)
- [Prompts to start with](#prompts-to-start-with)
- [How the skill thinks](#how-the-skill-thinks)
- [The motion helpers](#the-motion-helpers-scriptsmotionmjs)
- [The motion check](#the-motion-check-scriptsmotion_checkpy)
- [The film checker](#the-film-checker-scriptscheck_filmpy)
- [The four-second lesson](#the-four-second-lesson)
- [Flight lab demo](#flight-lab-demo)
- [How our film was made](#how-our-film-was-made)
- [Better inside Pragma](#better-inside-pragma)
- [FAQ](#faq)
- [Credits and licence](#credits-and-licence)

---

## What it does

The skill picks one of three jobs from your request, then follows the rules for it.

| Job | When | What the agent does |
| --- | --- | --- |
| **New film** | "Make a 60-second launch film for our app" | Pins down the audience, the one action that matters and why. Picks or builds a score, decides where the refrain, the reveal and the final hold land, and writes a beat sheet (time, action, point of view, camera, sound, handoff) before building anything. |
| **Review or revise** | "The flight at 0:52 feels jumpy" | Finds the exact cut, watches it with sound at speed, steps through the suspect frames, listens without picture. Every proposed change comes with a time, the symptom and a way to check the fix. It tells a missing frame from a held pose from a camera that changes speed at a join. |
| **Continue a render** | "Finish the 4K pass" | Finds the last approved picture, audio and timeline, checks what is already rendered, keeps approved files, and resumes only the missing ranges with matching settings. |

What makes the films it produces read as *directed* rather than *generated*:

- **One thing to follow.** Every shot has a subject, a verb and a destination. The audience always knows where to look.
- **Handoffs, not cuts.** An object, gesture or line of travel carries into each new scene, with matched screen position, size, speed and lens. The fastest part of a move is the travel; the landing is where the audience reads.
- **One clock.** Camera, characters, interface, pointer and effects are all sampled from the same absolute film time. A slow frame can never push the next pose late.
- **Music first.** Contacts land on measured beats. The camera can span several bars, but accents fall on the grid.
- **Checked, not assumed.** Frame counts, timestamps, joins between render reels, identical picture across mixes, and real decoded frames are verified before delivery.

## Install

The skill is a folder with a `SKILL.md`. Put the whole folder where your agent looks for skills.

**Claude Code** (all projects, or one project):

```bash
git clone https://github.com/systoai-design/astra-animation ~/.claude/skills/astra-animation
# or, for one project:
git clone https://github.com/systoai-design/astra-animation .claude/skills/astra-animation
```

**Codex** (all projects, or one repository). `agents/openai.yaml` gives it a display name and a starter prompt in Codex.

```bash
git clone https://github.com/systoai-design/astra-animation ~/.agents/skills/astra-animation
# or, inside a repository:
git clone https://github.com/systoai-design/astra-animation .agents/skills/astra-animation
```

**Antigravity** (all projects, or one workspace). It then shows under Customizations in the agent panel.

```bash
git clone https://github.com/systoai-design/astra-animation ~/.gemini/config/skills/astra-animation
# or, inside a workspace:
git clone https://github.com/systoai-design/astra-animation .agents/skills/astra-animation
```

Older Antigravity versions read `~/.gemini/antigravity/skills/` instead.

**Pragma:** nothing to install. It is a built-in Talent, on the Video and the Film and 3D shelves. [Get Pragma free](https://trypragma.xyz).

**Other agents:** any tool that loads Agent Skills (a folder with `SKILL.md` and front matter) can use it. Otherwise, paste `SKILL.md` into the system prompt and keep `references/` and `scripts/` next to the project.

**What the scripts need:**

- `motion.mjs` and the lesson: Node 18 or newer (the lesson installs three.js 0.180.0).
- `motion_check.py`: Python 3 only. `export_motion.py` runs inside Blender.
- `check_film.py`: Python 3 with FFmpeg and FFprobe (NumPy only for `--motion-reference`).
- `mix_film.py` and `speak_film.py`: Python 3 with NumPy, SciPy, SoundFile and pyloudnorm; narration also needs kokoro-onnx and the Kokoro v1.0 model files.
- `render_lesson.py`: Python with Playwright, Chrome and FFmpeg.

The films themselves are usually three.js in a headless Chrome, or Blender; the skill does not tie you to either.

## Teach your model

The skill is written so another model can learn the style without our conversation, our project or a particular AI. [docs/teach-your-model.md](docs/teach-your-model.md) is a brief you paste into Astra, Codex, Claude, Gemini or any capable model alongside this repo. It tells the model what to read, sets the standard (camera, characters, rendering, music, voice, sound, review), walks it through the hero sequence of our film, and makes it prove itself with an original short exercise before it touches your project.

Start every new model with that brief and the four-second lesson below. A model that has done the exercise and checked its own frames gets much closer to the reference than one that only read the rules.

## Prompts to start with

```text
Use astra-animation to make a 60-second launch film for <product>. The one action that matters
is <action>. Use our real interface screenshots in ./ui. 120 BPM, song with a short spoken intro.
```

```text
Use astra-animation to review cut v4. Watch it with sound, then list every moment where the camera
jumps or a character pops, with the time, what you see and how we would check the fix.
```

```text
Use astra-animation to finish the 4K render. Reels start and cast are done. Resume the rest with
the same settings and check every join before you assemble the master.
```

```text
Use astra-animation to time the badge flight so it lands on beat 12 with a small rebound,
and make the camera carry through the landing instead of stopping.
```

## How the skill thinks

```
SKILL.md                     what to do first, the three jobs, the five directing rules
references/teach-motion.md   the motion lesson: blocking, timing from impact, posing, the V21 choices, review
references/gates.md          shot sheet, still test, motion check, judge's prompt and pass bar
references/direction.md      choreography, building the move, sampling music, the soundtrack
references/audio.md          how the V21 song, voice, effects and mix were made, and how to make your own
references/delivery.md       reproducible masters, reel joins, FFmpeg concat, verification, diagnosing skips
scripts/motion.mjs           beatFrame, samplePath, flight: deterministic motion on a film clock
scripts/motion_check.py      measures camera, grip and journey before you render
scripts/export_motion.py     samples a .blend for motion_check.py, without rendering
scripts/check_film.py        read-only checks for constant-frame-rate masters
scripts/speak_film.py        directed narration from a cue sheet (Kokoro)
scripts/mix_film.py          mixes aligned stems into song, song-film and narrated-film masters
scripts/render_lesson.py     renders the four-second lesson with sound
examples/handoff/            the four-second Mote lesson: source, render, soundtrack, frame-by-frame notes
examples/flight-lab.html     the motion helpers running live in three.js
docs/teach-your-model.md     the brief to paste into another model
agents/openai.yaml           display name and starter prompt for Codex
tests/motion.test.mjs        every number the docs promise, tested
tests/test_motion_check.py   plants each motion fault and checks it is caught
```

The agent reads `SKILL.md` first and opens a reference only when the job needs it, so the skill costs very little context until it is used.

**A handoff, written as the skill asks for it.** Before a complex move, the agent sketches a table like this one from `references/direction.md`:

| Moment | Picture and lens | Sound and handoff |
| --- | --- | --- |
| Anticipation | Approach the sender's control, focus on the fingertip. Keep the recipient visible. | Pull the lead vocal back for the key word. The switch compresses before it releases. |
| Launch | The badge lifts out of its socket and moves into a curved 3D path, same scale and angle. | A recorded release starts the flight. The music supplies most of the acceleration. |
| Flight | Lead the subject, pass through a foreground arc, roll gently with the turn. | The strongest gesture lands on the hook. Air sound pans with the travel. |
| Arrival | Land inside the receiving card, compress briefly, let ears and tail follow. | Contact falls on the beat. Leave room for the response. |

## The motion helpers (`scripts/motion.mjs`)

Three small functions with no dependencies. Every one is a pure function of time, so you can sample any frame in any order: render frame 4,000 first, scrub backwards, split the film across six machines, and get the same pose every time.

### `beatFrame(beat, bpm, fps, offsetSeconds = 0)`

Returns the frame a beat lands on. Beats start at zero and can be fractional (2.5 is the "and" of beat 3). It rounds once at the end, so a long song never drifts off the grid.

```js
beatFrame(12, 120, 60, 0.2)   // 372. At 120 BPM and 60 fps, a beat is exactly 30 frames.
beatFrame(2.5, 120, 60, 0.2)  // 87
```

`offsetSeconds` is where beat zero sits in your track. Measure it from the audio, then count against several phrases to check the tempo holds.

### `samplePath(keys, t)`

A smooth 3D path through keyed positions, for cameras, look targets or anything that travels.

```js
const eye = samplePath([
  { t: 5.3, p: [-1.1, 1.2, 5.8] },
  { t: 6.0, p: [ 0.0, 1.4, 4.5] },
  { t: 6.7, p: [ 1.3, 1.1, 3.9] },
], frame / 60)
```

- It passes through every key exactly and never overshoots a run that only goes one way (monotone cubic tangents), so a camera cannot swing past its mark on unevenly spaced keys.
- Ends rest by default. Give a key an explicit velocity `v` (scene units per second) and use the same `v` on the next segment to **carry motion through a join** instead of stopping dead, which is what makes separate shots feel like one move.
- Times must increase. Bad input throws a `RangeError` instead of quietly returning `NaN` into your render.

### `flight(u, from, to, { height, side = 0, bounce = 0 })`

An arc from one point to another for `u` from 0 to 1. `height` lifts the middle (defaults to a fifth of the distance), `side` bends it sideways, `bounce` adds a rebound as a fraction of the height.

```js
const contact = beatFrame(12, 120, 60, 0.2)   // 372
const u = (frame - (contact - 24)) / 30         // launch 24 frames before contact
const badge = flight(u, [-1, 0, 0], [1, 0, -1], { height: 0.7, side: -0.12, bounce: 0.06 })
```

With `bounce` above zero, **contact is at 80 percent** of the flight and the last fifth is a small vertical rebound that settles at 100 percent. In the example above that means launch on frame 348, contact on 372 (exactly on the beat), settled on 378. With no bounce, contact is at 100 percent. Both the contact and the settle have zero speed, so the landing reads.

## The motion check (`scripts/motion_check.py`)

A film can pass every file check and still feel wrong. This one reads sampled positions from any engine, so it runs on grey boxes before you light or render anything. It flags velocity jumps in the camera or hero, a carried object sliding in the hand, a world that barely passes during a journey, a single kind of camera move, and a missing result or brand ending.

```sh
blender -b scene.blend --python-exit-code 1 -P scripts/export_motion.py -- --out motion.json --hero Head --item Parcel --grips Hand.L Hand.R --world Lamp Shelf --carry 62 240 --journey 90 210 --result 300 359 --brand 360 450
python -B scripts/motion_check.py motion.json
```

The JSON format for other engines is in the script's header. Exit 2 means there are flags to look at, and `not_checked` lists what was not measured. It cannot see light, faces or taste, so [the gates](references/gates.md) finish with an independent judge. The world-speed limit was set from two films. Treat it as a prompt to look.

## The film checker (`scripts/check_film.py`)

Read-only. It never changes a file. Run it on every master before delivery.

```bash
python -B scripts/check_film.py master.mp4 --fps 60 --frames 5850 --size 3840x2160 --require-audio --require-captions
```

| Option | What it proves |
| --- | --- |
| `--fps`, `--frames`, `--size` | The file has exactly this many frames, every frame sits on the fps grid, no duplicate timestamps, and every stream is the same length to within one frame. |
| `--require-audio`, `--require-captions` | The audio track and the embedded subtitles are there. |
| `--same-picture-as other.mp4` | Two mixes (say, narrated and song-only) share a byte-identical picture. |
| `--preserve-sound-from approved.mp4` | Audio and caption packets and their timing were copied, not re-encoded. |
| `--motion-reference approved.mp4` | Decodes both and compares every frame, even across sizes (4K against HD). Flags held frames and likely one-frame shifts. Needs NumPy. |

Real output on our film's narrated cut, checked against the song-only cut (3.3 seconds):

```json
{
  "size": "1920x1080",
  "fps": "60",
  "frames": 5850,
  "seconds": 97.5,
  "first_pts_seconds": 0.0,
  "audio": 1,
  "subtitle": 1,
  "video_hash": "SHA256=4fe8031eb8538ed000bea607a14efdde642e435532fc3163b4ef3f37f8bcb45c"
}
```

Exit `0` is a pass, `1` an error, `2` frames to look at by eye. It checks timing and identity, not taste: a flat shot or an intended retime can fool the similarity check, so look at what it flags. Set `FFMPEG` and `FFPROBE` if they are not on your `PATH`.

## The four-second lesson

![Mote carries a letter from the Outbox to the Inbox and lands on the beat](docs/media/mote-lesson.webp)

`examples/handoff` is a complete, editable four-second film made with the skill: Mote carries a letter from a purple Outbox, across the desk, into a teal Inbox, and a check confirms delivery once the feet settle. 1080p, 60 fps, with sound. [Watch it with sound](examples/handoff/Mote.mp4).

It teaches the whole method in one move: the eyes look before the body moves, the body crouches around its planted feet, the release lands on beat 3, the camera backs away so both ends are in frame at the top of the arc, touchdown lands on beat 5 with a recorded latch, a small vertical rebound settles, and the result holds long enough to read. [LESSON.md](examples/handoff/LESSON.md) explains every frame range and why it works, and how to adapt it to your own action.

```bash
cd examples/handoff
npm install --ignore-scripts
npm start            # http://127.0.0.1:4178, Space to play, arrows to step frames
python -B ../../scripts/render_lesson.py ../../../mote.mp4 --width 1920   # optional: render it with sound
```

## Flight lab demo

`examples/flight-lab.html` runs all three helpers in a live three.js scene: a badge flies between two cards on beats 2 and 6 of a two-bar loop, the camera drifts on a `samplePath`, and a metronome clicks on the beat. Drag BPM, height, side and bounce, scrub the timeline, pause. Because every pose comes from one clock, a paused frame and a playing frame at the same time are identical.

It loads `../scripts/motion.mjs` as a module, so serve the folder instead of opening the file:

```bash
python -m http.server 8000
# then open http://localhost:8000/examples/flight-lab.html
```

## How our film was made

*Everyone Gets a Team* runs 97.5 seconds at 60 fps (5,850 frames). [Watch it on trypragma.xyz](https://trypragma.xyz/#team-film). The song runs at 120 BPM, so every beat is exactly 30 frames and every camera accent lands on one. The full breakdown, with the beat map, the render reels and every tool, is in [docs/case-study.md](docs/case-study.md).

![The film every 2.5 seconds](docs/media/every-2.5-seconds.jpg)

Short version:

- **Direction, scenes and motion:** Astra 6.3 inside Pragma, using this skill. About 10,000 lines of three.js across 61 stage files, rendered offline in headless Chrome.
- **Song:** *Passing It On*, original lyrics and arrangement for the film, sung by ACE-Step 1.5 Turbo running locally. Vocals separated with HTDemucs. Drums sequenced from individual CC0 drum strikes.
- **Voiceover:** Kokoro 82M running locally, one fixed blend of two stock voices.
- **Sound effects:** CC0 recordings by 1j01, unicaegames, OwlishMedia and Kenney.
- **Checked with:** `check_film.py` on every master, plus frame-by-frame review of each join.

**The soundtrack is downloadable:** the song, both film mixes and every stem (band, lead vocal, sung hooks, narration, effects) as 24-bit FLAC, with the lyrics, the style prompt the song was generated from, and a cue sheet of every sung line on the film clock. [Download it from the release](https://github.com/systoai-design/astra-animation/releases/tag/soundtrack-v21) (114 MB). Free to listen to and study; ask before reusing it in your own work.

## Better inside Pragma

This skill works on its own. Inside [Pragma](https://trypragma.xyz) it sits on a shelf with **86 more film and video Talents** that it can hand work to:

- **Blender believability:** water, structures, lighting and shadows, sky, weather, the far horizon, mountains, contact and grip, collisions, and a render check.
- **Characters:** Blender character animation, faces, hands and props, hair and cloth, rigging, image to rigged character, turnaround sheets.
- **Materials and atmosphere for three.js:** cloth, metal, paper, wood, realistic water, god rays, sky rays, falling leaves, four seasons, high-resolution textures.
- **Motion and video:** motion design, a motion graphics director that runs the brief, storyboard and animatic gates, HyperFrames for HTML to video with its own audio mixing, DaVinci Resolve finishing, captions, and launch, product and music-to-video recipes.

In Pragma your AI companions can also share the work: one makes the film while the others review the cut. Pragma is free: **[trypragma.xyz](https://trypragma.xyz)**.

## FAQ

**Does it only work with Astra 6.3?**
No. It is named after the model that made our film, and it was tuned on that work, but the rules are model-agnostic. Any strong coding model can follow it.

**Does it need Blender?**
No. Our film is three.js. The rules (one clock, handoffs, beat timing, checked reels) apply to Blender, three.js, Remotion, HyperFrames or anything that renders frames.

**Will it make my film in one prompt?**
It will make a first cut and tell you what it checked. Good films still take notes. The skill makes each round of notes count: every change is tied to a time, a symptom and a check.

**Can I use it in commercial work?**
Yes. MIT licence.

## Credits and licence

Skill, scripts, demo and tests: MIT, see [LICENSE](LICENSE). The film media in `docs/media` and the soundtrack download are © Pragma and are here to show the skill's output; please don't reuse them as your own.

Made by the team at [Pragma](https://trypragma.xyz). Pip, Fenn, Mallow and Kiko are Pragma's characters.
