# Measure guide

The numbers after posting answer one question: which part of the video worked, and which part do I change next time? Not "was it good". This guide covers when to look, which number points to which part, comparing with your own usual, reading the retention line, testing one change at a time, the log, and what numbers can't tell you, at three levels.

```sh
node scripts/measure.mjs --read table.csv                    # your videos against your usual, and the part to fix
node scripts/measure.mjs --retention curve.csv --seconds 600 --script script.txt   # the opening, the dips, the rewatched parts
node scripts/measure.mjs --log new > experiments.csv         # then --log experiments.csv
node scripts/project.mjs log project-folder --views 1200 --ctr 6.1 --retention 54 --note "hook too slow"
node scripts/measure.mjs --project project-folder
```

`examples/measure/` holds a made-up export, a retention line and a log to try the commands on.

<!-- contents -->
**Contents:** When to look · Which number points to which part · Compare with your own usual · When the channel turned · Reading the retention line · One change at a time · The log · What numbers can't tell you · No slop in measuring · Check before the next video · Levels
<!-- /contents -->

## When to look

| When | Look at | Do |
|---|---|---|
| The first hour | Comments | Answer them. Don't read the views. |
| Day 2 | The retention line, swiped away (Shorts), click-through (long) | Note them. Change nothing unless something is broken. |
| Day 7 | The full table against your usual | Log the numbers; keep the Test & Compare winner. |
| Day 28 | Views, follows, traffic sources | Log again. Refresh the packaging once if people who click stay but few click. |
| Every 5 videos | `measure.mjs --read` on all of them | Pick the one change for the next five. |

Videos younger than a week are left out of `--read` (`--min-days` to change it): early numbers move too much.

The 48-hour, 7-day and 28-day looks can run themselves where the host has scheduled tasks: with the maker's yes, one task per look runs `loop.mjs due` and leaves the numbers waiting (`parts/loop.md`, "Scheduled check-ins"). Read-only: no posting, no replies, no spending. Idea from [shanraisshan/claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice) (MIT).

## Which number points to which part

| Number | The part it judges | If it is low |
|---|---|---|
| Impressions | Reach: how many people the platform showed it to | The topic, or the first viewers didn't watch; check the packaging and if the topic fits your viewers |
| Click-through rate (long videos) | The title and thumbnail | Change the thumbnail first, then the title |
| Stayed to watch or swiped away (Shorts) | The first second | A new first frame and first line |
| Average percentage viewed and the retention line | The story | Find the first big dip and fix that moment |
| Retention dropping at the very start of a long video | The promise | Show what the title promised in the first seconds |
| Shares and saves per 1,000 views | Was it worth passing on | More value, fewer words |
| Follows per 1,000 views | Do they want more | Promise the next video; make it part of a series |

High click-through with low retention means the packaging promised something the video didn't give. Fix the opening, not the thumbnail.

**Views changed meaning.** From 31 March 2025, YouTube counts a Shorts view when it starts to play or replay; the older, stricter count is called "engaged views" and is still the one used for the Partner Program. YouTube has said views across the site move to the same first-frame count, with the old definition kept as "engaged views", so check the current help page and compare like with like.

## Compare with your own usual

A number means something only against your own usual. 4% click-through can be strong on one channel and weak on another.

```sh
node scripts/measure.mjs --read table.csv
```

In YouTube Studio: Analytics, Advanced mode, choose the videos and the columns (views, impressions, click-through rate, average view duration, average percentage viewed, subscribers, shares), then Export as CSV and use `Table data.csv`. Any CSV with a title and a views column works; more columns give a better reading.

It shows each video against your median, marks outliers (twice your usual or more), says per video which part was weaker or stronger than usual, and names one change for the next video, taken from what your weakest third have in common. With fewer than five videos it says the usual is rough.

For what your outliers share, run `ideas.mjs --outliers` on the same list (`guides/idea.md`).

## When the channel turned

Export the channel's daily views (Studio > Analytics > Advanced mode > the channel's totals over time, Export, a CSV with a date and views per day) and run `node scripts/measure.mjs --turns daily.csv --videos table.csv`. Each week is compared with the four before it: 1.5x or more is a rise, two-thirds or less a fall. Next to each turn it lists the videos published in the 10 days before it. A rise with a video just before it points to that video's topic, packaging or format: make the next one like it. A turn with no video before it came from outside (a trend, a search, a share, a feed change), so look there before changing anything. It needs at least five weeks of days.

## Reading the retention line

```sh
node scripts/measure.mjs --retention curve.csv --seconds 600 --script script.txt
```

Export the audience retention of one video (Studio, Advanced mode, audience retention, Export), or type the points into a CSV: position (seconds or percent of the video) and audience left. With `--script` it prints the line being said at each moment.

- **The opening drop:** how many leave in the first 10% (or 30 seconds). A big drop means the start didn't match the click or took too long.
- **Dips:** places where people left much faster than the steady rate. Usually a slow explanation, a repeat, a sponsor, a "to sum up" signal or a change of topic.
- **Bumps:** the line goes up where people rewound or skipped to. These are your best moments: make more like them and cut them into shorts (`guides/promote.md`).
- **The end:** a big drop before the end means people felt it was over. End sooner, or tease the next video before the ending.

Fix the first dip first. Everything after it is watched by fewer people.

## One change at a time

Every video differs in topic, timing and luck, so one result proves little.

- **Change one thing per video:** the title style, a face on the thumbnail, a cold open, a shorter intro.
- **Watch the number that change should move:** a thumbnail moves click-through, an opening moves the opening drop.
- **Repeat it three times** before it becomes a rule.
- **Use real tests where they exist.** YouTube's Test & Compare tries up to three titles, thumbnails or both on the same video and picks by watch time share. Instagram's trial reels show a reel to non-followers first.
- **Ignore differences under about 10%.** They are usually noise.

## The log

```sh
node scripts/measure.mjs --log new > experiments.csv
node scripts/measure.mjs --log experiments.csv
```

One line per test: date, video, the change, the number, before, after, a note. `--log` groups the same change and says, per change, whether it is noise, a hint to repeat, a rule that works for you, something that hurts, or mixed.

The project folder keeps its own results: `project.mjs log` after 2, 7 and 28 days, and `measure.mjs --project` shows them against rough healthy ranges for the platform.

## What numbers can't tell you

- **Why.** The retention line shows where people left, not why. Watch that moment yourself and read the comments.
- **Taste.** A video that is truly yours may grow slowly at first. Don't sand off what makes it different because one video underperformed.
- **Small samples.** Under a few thousand views, a handful of people move every percent.
- **Comparisons across channels.** Another channel's click-through rate tells you nothing about yours.

## No slop in measuring

- No changing the title and thumbnail every day.
- No conclusions from one video or from the first day.
- No copying a "good CTR" number from the internet as your goal.
- No chasing a number by tricking viewers: a misleading thumbnail lifts clicks and sinks retention and trust.

## Check before the next video

1. The 7-day and 28-day numbers are logged for this video.
2. You know which part was weakest: reach, packaging, first seconds, story or ending.
3. The first big dip in the retention line is watched and understood.
4. One change is chosen for the next video, and written in the log.

**Hand on to the next idea:** the one change, and what your outliers share. Then back to stage 1.

## Levels

**First video.** After 2 days and 7 days write down three numbers: views, click-through (or stayed to watch for Shorts) and percent viewed. Watch the moment where most people left.

**Getting good.** Compare every video with your last five using `measure.mjs --read`. Read the retention line of every video with its script. One change per video in the log.

**Pro.** A log of every change with three or more tests before a rule, Test & Compare on every long video, cut-downs chosen from the bumps, and ideas chosen from what your outliers share. The numbers decide the next experiment; taste decides the video.
