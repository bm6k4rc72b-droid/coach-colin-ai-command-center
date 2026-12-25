# Worked example: The Boston molasses flood

A 30-second Short (9:16), made with `scripts/project.mjs` and taken through all 21 stages, so you can see what each file looks like when it is filled in properly. Every file was made with the scripts in this skill, for free. Copy the shape, not the topic.

| File | Stage | What it shows |
|---|---|---|
| `project.json` | all | Title, platform, shape, length, post date, level, and which stages you marked done |
| `ideas.txt` | 1 Idea | Candidate ideas with your own click / make / edge scores, ready for `ideas.mjs --score` |
| `facts.md` | 2 Research | Seven claims, each with two independent sources, a primary source and a kind; a table of what is disputed |
| `brief.md` | 3 Plan | All twenty brief fields answered, no vague words |
| `rights.md` | 3c Rights | Every asset with its licence, the labels decided; `rights.mjs --check` passes |
| `budget.txt` | 3 Plan | A free, code-only budget in dollars |
| `script.txt` | 4 Script | Six shots in the board-script format, with `AT:` (place) and `WHO:` (person) |
| `board/` | 5 Storyboard | `shots.md`, `boards.html` and `animatic.html` from `board.mjs` |
| `lights.md` | 8 Light | One light card for the one street, and what light means in a two-ink print |
| `make/film.html` | 9 Make | The film drawn in code (kit.js), six shots from script.txt; `make/frame-thumb.jpg` is the frame used for the cover |
| `edit/plan.md` | 10 Edit | The explainer-short cut plan from `edit.mjs`. Read it against the film: this example holds each shot about 4 seconds, the plan says 1.5 to 3. The next version splits every shot in two |
| `sound/mix.m4a` | 11 Sound | Voice, effects and score mixed by `mix.mjs` to -14 LUFS. The voice is a stand-in from the computer's built-in speech: record your own. `mix.mjs --check` still warns the range is flat: a pause before the last line would fix it |
| `out/words.srt`, `out/shorts-preview.mp4` | 12 Finish | Captions that pass `captions.mjs --check`, and a small preview of the Shorts export (the real export is 1080x1920; it is left out to keep the skill small) |
| `screening.md` | 12b Test screening | Three viewers, labelled as examples, and what was changed because two drifted at the same line |
| `out/thumb-vertical.jpg`, `out/package.txt` | 13 Package | The cover from `thumb.mjs` (the first try repeated the title and was rewritten) and the title, description, tags and hashtags passing `publish.mjs --check` |
| `promote.md` | 15 Promote | The dated plan from `promote.mjs --plan` |
| `project.json` results | 16 Measure | One logged result. These numbers are invented to show the shape of a log; real ones come from your Studio export (`measure.mjs --read`) |
| `money.md` | 17 Make money | No streams yet for a first Short, and the client line in the profile |
| `archive.json` | 18 Archive | Every file with size and checksum, from `archive.mjs --pack` |

## Try it

```sh
node scripts/project.mjs status examples/project-molasses    # which of the 21 stages are done
node scripts/project.mjs next examples/project-molasses      # the next stage, with the commands
node scripts/facts.mjs --check examples/project-molasses/facts.md
node scripts/facts.mjs --script examples/project-molasses/script.txt --facts examples/project-molasses/facts.md
node scripts/brief.mjs --check examples/project-molasses/brief.md
node scripts/camera.mjs --check examples/project-molasses/script.txt
```

Every check passes, except two left on purpose so you can see what they catch: `grade.mjs --check` calls the paper grey (a risograph is faded on purpose) and `mix.mjs --check` calls the range flat. Change a number in `script.txt` (say "2.5 million gallons") and run the script check again to see it caught.

## Start your own

```sh
node scripts/project.mjs new "Your title" --for shorts --seconds 45 --post 2027-02-01 --said "the maker's words" --level first
```

The facts were checked against Britannica, NPR, History.com, NBC News, ScienceDaily, the American Physical Society (the 2016 Harvard study) and the Boston Daily Globe of 16 January 1919.

## How the later stages were made

```sh
S=scripts; P=examples/project-molasses
node $S/render.mjs $P/make/film.html picture.mp4 --fps 12 --hold 2 --shape 9:16
node $S/sound.mjs $P/make/film.html effects.wav
node $S/mix.mjs --voice voice.wav --music effects.wav mix.wav --for shorts
node $S/finish.mjs picture.mp4 film.mp4 --style risograph --audio mix.wav
node $S/captions.mjs --check $P/out/words.srt --for shorts
node $S/export.mjs film.mp4 out --for shorts --subs $P/out/words.srt --style bold
node $S/thumb.mjs --pic $P/make/frame-thumb.jpg --text "21 DEAD.|NOT A *JOKE*" --look yellow-box --for vertical --focus 50,50 out
node $S/publish.mjs --check $P/out/package.txt --for shorts
node $S/promote.mjs --plan $P --for shorts --post 2027-01-15 --also reels,tiktok
```
