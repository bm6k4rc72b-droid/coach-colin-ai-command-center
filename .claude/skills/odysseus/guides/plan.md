# Plan guide

A plan is the cheapest place to make a video better. A change here costs a minute; the same change after the edit costs a day, or a week of credits. This guide covers the one-page brief, choosing how to make each part, the budget, the schedule worked back from the post date, testing before making, risks and backups, files and folders, and working with others, at three levels.

```sh
node scripts/brief.mjs --brief brief.md          # a one-page brief to fill in
node scripts/brief.mjs --check brief.md          # every line answered, no vague answers ("everyone", "viral", "cinematic", "TBD")
node scripts/brief.mjs --budget new > budget.txt # a budget to fill in: item | how many | cost each | tries
node scripts/brief.mjs --budget budget.txt --have 5000
node scripts/brief.mjs --schedule --post 2026-12-20 --for shorts --seconds 60 --way code --level first --hours 2
```

<!-- contents -->
**Contents:** The one-page brief · Choose how to make each part · The budget · The schedule, worked back from the post date · Test before you make · Risks and backups · Files and folders · Working with others · No slop in planning · Check before you start making · Levels
<!-- /contents -->

## The one-page brief

One page, written before the script, that every later choice is checked against. It starts with one sentence:

> This is for **[who]** who want **[what]**; after watching they will **[feel, know or do]**.

Then twenty short lines (`brief.mjs --brief` writes them): who, where, what they will do, length and shape, the idea, the promise, three titles, the surprise, the vision, the direction, the look, the way of making, voice, music, what you already have, the budget, the test, the backup, the post date and what "done" means.

`brief.mjs --check` finds empty lines and vague answers. "Everyone" is not a viewer, "go viral" is not a goal, and "cinematic", "epic" or "engaging" describe every video, so they describe none. "TBD" is a decision you are putting off until it is expensive.

## Choose how to make each part

Decide the way for each part of the video, not for the whole: a filmed host with code-drawn maps and two AI shots is normal.

| Way | Costs | Control | Consistency | Good for |
|---|---|---|---|---|
| Filmed (phone or camera) | Time, little money | High on what is in front of you | High | Hosts, hands, products, places you can reach |
| Drawn in code (`film.mjs`, kit.js) | Time, no credits | Total: every frame is exact | Total | Explainers, maps, diagrams, titles, styles in this library |
| Video model | Credits, many tries | Low: the model decides details | Hard across shots | Shots you can't film: the past, the impossible, places you can't go |
| Footage and archives | Licences, search time | None over the shot, total over the cut | Mixed | History, news, documentary |
| Stills that move (pictures plus camera moves) | Few credits | High | High | Storytelling, history, low budgets |

- **Use the cheapest way that keeps the promise.** Paid generation is for what nothing else can make.
- **Faces and characters across many shots** are the hardest thing for video models. Keep characters few, plan their reference pictures, and expect to redo shots (see `guides/no-slop.md`).
- **One look across all ways.** The grade, the type and the sound tie mixed parts together (`guides/colour.md`).

## The budget

Count everything that costs money or credits, and count the tries.

```
unit: credits
video clips, 5 s, 720p     | 12 | 140 | 3
start stills               | 12 | 30  | 2
voice-over, per 1,000 characters | 1 | 50 | 2
seconds: 60
```

`brief.mjs --budget budget.txt --have 6000` shows each line with and without tries, the total, the cost per finished second, the biggest cost, and whether it fits with room for fixes.

- **Tries are real.** Plan about two tries per picture and three per video clip until your own numbers say otherwise.
- **Keep 20% for fixes.** A plan that uses everything has no room for the one shot that goes wrong.
- **Test the biggest cost first.** Make one clip before the other eleven.
- **Draft cheap, finish once.** Low resolution and short drafts for choosing; full quality only for the shots in the cut.
- **Free is time.** A free tool still costs hours; put them in the schedule.

## The schedule, worked back from the post date

Start from the maker's own post date (ask once, "when do you want to post?"; "as soon as it's good" is a fine answer, and a date is never one you pick). Then work backwards in hours and days, not film weeks. If the work does not fit, offer a smaller version (shorter, stills instead of full animation, one review round), never a later date:

```sh
node scripts/brief.mjs --schedule --post 2026-12-20 --for shorts --seconds 60 --way code --level first --hours 2
```

It splits the work into eleven stages, from idea to the last phone check, plus 20% buffer. It sizes each stage by length, way of making and level, and lays them out across the days you can work (`--days mon-fri` for weekdays only). If the start date is already past, it says so and gives the earliest date you can really post at your pace.

- **The estimates are a start.** Note your real hours for your first two videos and pass `--hours` and `--level` to match.
- **Making and editing take most of the time;** the packaging (thumbnail and title) takes longer than people expect.
- **The buffer is not optional.** Renders fail, a voice needs redoing, a shot doesn't work.
- **A series gets faster.** The same format the fifth time takes about half the hours of the first.

## Test before you make

Before the whole film, make one small piece that proves the hard part:

- **A look test:** one finished frame in the chosen style, graded and with type.
- **A shot test:** the one shot that is hardest or most expensive.
- **A voice test:** the first 15 seconds of narration, with music under it.
- **A phone test:** the test frame on a phone at arm's length: readable, clear, safe from the app's buttons.

If the test fails, change the plan, not the test.

## Risks and backups

For each risky or paid step, write the backup beside it:

| Risk | Backup |
|---|---|
| The video model can't keep the character | Fewer character shots; stills with camera moves; a silhouette or back-of-head shot |
| Credits run out | Draft the rest as an animatic; finish in code |
| A source falls through | Cut the claim, or say it is uncertain |
| Music licence unclear | A made score or a track from a library with a clear licence |
| Voice tool sounds flat | Record your own voice, or rewrite for short lines |
| A render or export fails | Render in parts; keep the project file and assets local |

## Files and folders

One folder per video, the same layout every time:

```
2026-12-20-molasses-flood/
  brief.md   budget.txt   facts.md   script.txt
  board/          shots.md, boards.html, animatic
  assets/         pictures, footage, music, each with its licence in facts.md
  make/           clips and code films, named shot01_v01, shot01_v02
  edit/           project files
  sound/          voice, music, effects, mix
  out/            exports per platform, thumbnails, captions
```

- **Name by shot and version** (`shot07_v03`), never "final_final2".
- **Keep originals** of everything you download or generate.
- **Back up** to a second drive or a cloud folder while you work, not after.

## Working with others

- **One owner** for each stage, and one person who says yes at each gate.
- **Share the brief first.** Every brief to a helper, an editor or a voice actor starts with its first sentence.
- **Feedback on the thing, with a time:** "at 0:12 the caption covers his mouth", not "make it pop".
- **A decision log:** one line per decision and why, so nobody reopens settled choices.

## No slop in planning

- No "for everyone", no "to go viral", no "cinematic" in the brief.
- No paid generation for what code, a phone or a still can make.
- No plan without tries in the budget, no schedule without a buffer.
- No full render before a test of the hardest shot.
- No skipping the brief because "it's just a short".

## Check before you start making

1. `node scripts/brief.mjs --check brief.md` shows no problems.
2. The budget fits with 20% left over, and the biggest cost has been tested once.
3. The schedule starts today or later.
4. Every paid or risky step has a backup.
5. The look test passes on a phone.

**Hand on to the script:** the brief, the budget, the schedule and the test frame.

## Levels

**First video.** Fill in the brief's first sentence and the five answers from `guides/lifecycle.md` stage 0. One way of making, free tools, one look. Ask when they want to post, and run `--schedule` back from their date with `--level first`.

**Getting good.** The full brief, checked. A budget with tries and 20% for fixes. A look test and a test of the hardest shot before anything else. A schedule you compare with your real hours afterwards.

**Pro.** A way of making chosen per part, with a backup for each. Budgets per series rather than per video. A decision log, one owner per stage, and gates where the brief is re-read before money is spent. Your own measured hours and tries per kind of shot, used to plan the next video.
