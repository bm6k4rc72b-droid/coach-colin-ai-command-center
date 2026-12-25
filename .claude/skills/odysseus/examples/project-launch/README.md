# Worked example: the Odysseus launch film

The real launch film (35 s, 9:16), taken through all 21 stages with `scripts/project.mjs`. Every file here is the one the film was made from. Watch it with sound: [launch.mp4](https://shihaanhussain.github.io/odysseus/films/launch.mp4) (the file itself is docs/films/launch.mp4). The molasses example (`../project-molasses/`) shows a first video; this one shows a pro video, made with no camera, no video model and only a voice paid for.

**Made with version 3.24.0, so the film is out of date in one line.** At 0:22 it says "21 agents" and "nothing moves until you say yes". Today there are 26 agents: 21 on every road, plus 5 for film shoots (finance, crew, locations, schedule, deliver), added only when real people or places are filmed. The maker is asked at two stops (before anything is made, and before it goes out) plus posting, and every price and the first paid test shot also wait for their yes. The other stages are approved by their own checks, and the maker sees them at the next stop. The files below stay as the film was made, so they still say 21. One change since: on 2026-12-08 the style count went from 4,835 to 5,001, so the opening line was re-voiced in the same Fish voice and the counter re-rendered. On 2026-12-10 it went to 5,100 the same way (the old line lifted out of the mix with voice separation, the new one laid on the same music); the files below still say 5,001.

| Stage | File | What it shows |
|---|---|---|
| 0 What is it for | `brief.md` (first five lines), `project.json` | The intake answers, written by `project.mjs new --who --will --have --edge ...` |
| 1 Idea | `ideas.txt` | Four ideas scored; `ideas.mjs --score` ranks the flood-to-films idea first |
| 2 Research | `facts.md` | Every number and name in the voice with two sources, including where the 5,001 in the voice and on screen comes from |
| 3 Plan | `brief.md`, `budget.txt` | All 20 brief lines; the only cost is the voice |
| 3c Rights | `rights.md` | Seven assets with licences: our own pictures and films, a paid voice, code music, two open fonts, a brand named without its logo; labels decided |
| 4 Script | `beats.md`, `script.txt` | The beat-labelled script (contrarian snapback, peaks, payoff) and the board script with SEE, HEAR and SHOT |
| 5 Storyboard | `board/shots.md`, `board/TIMELINE.md` | Eleven shots timed to the recorded voice, one moment per shot locked to a word; `check.mjs` passed |
| 6 Look | `brief.md` Look line, `flood.txt` | `kinetic-type` over the library itself; the 56 pictures picked for the flood |
| 7 Camera | `script.txt` | Size and move per shot; `camera.mjs --check` passes |
| 8 Light | `lights.md` | Light cards for pictures that bring their own light |
| 9-12 Make, edit, sound, finish | `sound/synth.mjs`, `out/` | Music and every effect synthesized in code; the film itself is in the repo (marked done by hand) |
| 12b Test screening | `screening.md` | The sheet, ready for viewers. **Not run yet**: no viewers are made up |
| 13 Package | `out/cover.jpg` | The cover frame |
| 14-16 Publish, promote, measure | `project.json` | **After posting**: the links, the promotion plan and the numbers go here |
| 17 Make money | `money.md` | Streams: none from the video itself, it launches a free repo. Earnings logged after a month |
| 18 Archive | `archive.json` | Every file with size and checksum, from `archive.mjs --pack` |

## Try it

```sh
node scripts/project.mjs status examples/project-launch    # which stages are done, read from the files
node scripts/rights.mjs --check examples/project-launch/rights.md
node scripts/facts.mjs --script examples/project-launch/script.txt --facts examples/project-launch/facts.md
node scripts/camera.mjs --check examples/project-launch/script.txt
node scripts/screen.mjs --read examples/project-launch/screening.md   # says it needs at least 3 viewers
node scripts/archive.mjs --next examples/project-launch
```

The stages marked "not run yet" and "after posting" stay open on purpose: they need real viewers and real numbers. This example is updated when the film is posted.
