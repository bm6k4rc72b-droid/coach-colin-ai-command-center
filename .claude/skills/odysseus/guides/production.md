# Production: the film-set stages

Most videos made with this skill never need this guide. A faceless explainer, an animated short or an ad drawn in code has no actors, no locations and no shooting days. This guide is for a project that films real people in real places, raises outside money, or goes to cinemas, festivals or the press.

## Choose the road first

Not every project needs every stage. After the intake, think about what the project really is, and set the road:

```sh
node scripts/project.mjs road <project>                                   # the road now, and what the brief hints at
node scripts/project.mjs road <project> --add crew,locations,schedule      # a shoot with actors
node scripts/project.mjs road <project> --skip screen --why "the maker's reason"   # a core stage that does not fit
node scripts/project.mjs road <project> --back screen                      # undo an add or a skip
```

- **A faceless video** (voice over pictures, code-drawn, AI or stock): the 21 core stages, no film-set stages.
- **A talking head or vlog:** the core stages; add `locations` only if it is filmed away from home.
- **An ad with actors, a music video, a short film:** add `crew`, `locations` and `schedule`.
- **Outside money, insurance or paid people:** add `finance`.
- **Cinemas, festivals, buyers or press:** add `deliver`.

Skip a core stage only when it truly does not fit, and write the maker's reason. The intake (purpose), the maker's two stops (light, package) and posting (publish) are never skipped. The maker sees the whole road at Stop 1 and can add or drop any stage.

## The five film-set stages

Each stage has a sheet to fill in and a check. `node scripts/shoot.mjs --sheet <stage> <project>` writes the sheet; `--check <stage>` passes only when every row is filled and safe. Write "not needed" under a heading that does not apply.

| Stage | Agent | Sheet | Covers |
|---|---|---|---|
| finance | line producer | finance.md | money in (investors, grants, crowdfunding, pre-sales) with its paper, tax incentives, insurance, payroll |
| crew | casting director | crew.md | every role cast (audition or reason) with a signed release, the smallest crew that can make it, each with a deal memo |
| locations | location manager | locations.md | each place scouted (owner yes, permit, power, parking, sun and noise), gear owned or rented and insured, sets built or dressed |
| schedule | 1st assistant director | schedule.md, callsheets/ | scenes grouped by place then actor, call, make-up and hair, rehearsal and wrap times, a call sheet per day |
| deliver | distribution manager | deliver.md | the versions (online, cinema package, screener, subtitled, trailer), festival deadlines, the press kit |

## On the shooting days

- **Call sheets:** `node scripts/shoot.mjs --callsheet <project> --day 1` writes `callsheets/day1.md` from the schedule, the cast and crew and the locations. Send it the evening before.
- **Back up every card twice, the same day:** `node scripts/shoot.mjs --offload <card> --to <drive 1>,<drive 2> --project <project>`. It copies to both and checks every file; the card is wiped only when both copies pass and the drives are stored apart. Each offload is logged in `make/offload.log`.
- **Reshoots:** anything the edit cannot fix goes in `reshoots.md` (shot, why, how) and back to the schedule.

## Cinemas and festivals

`node scripts/shoot.mjs --dcp master.mp4` checks the master against a 2K cinema package: 24 fps (or 25, 48), 1998x1080 flat or 2048x858 scope, 48 kHz sound. Make the package itself with DCP-o-matic (free, open source), play it in its player, and test it on a real projector before a festival.

The press kit: a one-line logline, a short and a long synopsis, a director's statement, the cast and crew list, five stills, a poster, the trailer link and a contact. Read `guides/promote.md` for where each version goes.

## Short output, long logs

Every script prints what the maker and the agent need to decide: a short summary, the verdict, the next command. Long output (ffmpeg and Blender logs, audit lists, frame tables) goes to a file in the project, and the script prints its path. A new script follows the same rule: `logTo(project, name, text)` in `scripts/logs.js` writes it to `<project>/logs/<name>.log` and returns the line to print. Idea from [mksglu/context-mode](https://github.com/mksglu/context-mode) (Elastic-2.0).
