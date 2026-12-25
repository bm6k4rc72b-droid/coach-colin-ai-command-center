# Series: episodes that feel like one show, and the quality ladder

Read with `guides/kits.md` (the series bible) and `guides/script.md` (set-up and payoff inside one video). This guide holds what carries **between** episodes, and the ladder a series climbs from one season to the next. Learned on the Ramayana Shorts (December 2026): Part 1 was praised, and these are the steps that make Part 2 feel like the same show and better.

**Contents:** The episode rules · The cast lock · The sound of each character · The running map · Covers that match · The long form · The quality ladder · Epics · Checks

## The episode rules (every episode after the first)

1. **Every open promise is paid.** List what the last episode promised and did not deliver (its hook, its last question, a plant left open). The next episode pays the oldest one in its first 10 seconds, with something specific and checked against a source, never a vague "and that changed everything". Mark it in the script: `[PAYOFF: ep1 hook]`. A hook no episode ever pays is a broken promise; fix it in the next one or in a pinned comment the day it posts.
2. **A recap of 3 seconds at most, and only pictures.** Three shots the viewer already saw (the three strongest images of the last episode), under one short line ("Last time: a crown fell, a deer lied, a bird died for her."), then straight into the new story. Never "in the last video", never longer than 3 s, never new footage. A first-time viewer must be able to follow without it.
3. **Every episode ends on a question** the next one answers, said in the voice, over the image that raises it. The last episode of a season ends on the payoff and one question for the next season.
4. **One line in the original tongue** for a story with one (Sanskrit, Greek, Old Norse), only from a public-domain text, said by the narrator at the episode's biggest moment and captioned with its meaning. Its pronunciation goes on the say sheet and is checked like every name.
5. **The say sheet carries over.** Names are said the same way in every episode (`say.md`, the maker's pick). A name said two ways across a series is a fault.

## Threads between episodes

`node scripts/series.mjs threads <series folder>` reads every episode's script (`episodes/ep01/script.txt`) and follows what carries from one to the next. `series.mjs check` runs it, and so does `script.mjs --check` on a script inside a series folder. The marks are never spoken:

- `[PROMISE: x]` this episode opens x for a later one. `[PAYOFF: ep1 x]` pays what episode 1 promised or planted.
- `[LEARNS: who / fact]` and, later, `[USES: ep1 who / fact]`: nobody acts on what they were never shown learning.
- `"gone": 3` on a character in series.json: dead or gone for good after episode 3. Only a shot marked `"flashback": true` may show them.

It refuses (exit 2) a payoff with no set-up, a promise no later episode pays, an episode that pays nothing the last one left open or pays it after its first 10 seconds, an episode before the last that opens nothing, and a gone character in a later shot. A promise whose episode is not written yet is listed as owed.

Stand-alone episodes need nothing: while no script has one of these marks, nothing is refused. To turn the check off in a series that has marks, put `"threads": "off"` in series.json; `check`, `episode` and `script.mjs` all follow it, and `"on"` turns it back on.

## The cast lock

- Every character who returns uses the same cast sheet as before (`cast.mjs`): same face, costume, colours, size against the others. A new look needs the maker's yes and a story reason (years pass, a wound, a disguise).
- New characters get their sheet before the board, in the same drawing hand as the cast already shown; put them side by side with an old one on one sheet and check they belong to one world.
- The script, board and pins name characters only by their sheet names.

## The sound of each character

- Main characters get a short sound that is theirs (a motif): 0.3 to 1.5 s, one instrument or object that fits them (a bow string for an archer, a low drone and laugh for the villain, a small bell for the gentle one, a wind rush for the fast one).
- It plays on their first appearance in each episode and on their biggest moment, quietly under the voice (the bed rule still applies: 16 to 26 dB under the words). Never on every shot: twice or three times an episode is enough to teach it.
- The motif list lives in the series bible (`sound/motifs.md`): character, sound, file, level. Every episode uses the same files.
- Each episode also gets the full sound design (`guides/sound.md`, Sound design): footsteps on every walk, a whoosh before every fast move, a hit with three layers on every impact, air under every shot.

## The running map

- A story that travels gets one map for the whole series, the same projection, colours and labels in every episode.
- The route drawn so far is shown at the start of each episode; this episode's leg is added in red as it happens. The place named is outlined in gold. Distances and places come from the fact sheet.

## Covers that match

- One layout for every cover in a series: the same corner for the part number (large), the same type, the same frame. Only the picture and the hook words change.
- The picture is a real frame from the episode, with the episode's new character or biggest moment. Check it in the channel grid crop (the Shorts cover safe area) next to the last cover.

## The long form

- The long form is the episodes joined as one story (`guides/editing.md`, Short and long form): recaps cut, each episode's last question turned into a mid-film rehook, context added between parts, all from the same project so a fix in one carries to the other.

## The quality ladder

A series climbs one rung each season. Say which rung an episode aims for in its plan, and check it against the rung's test.

| Rung | What it adds | The test a viewer passes |
|---|---|---|
| **1080p: clean** | a finished look, a synced voice, captions, a sound on every beat, sound measured in numbers | "This looks good." Nothing jars: no jitters, no dead air, names said right |
| **2K: the characters act** | a few drawn faces per character swapped on the beat (calm, shock, anger, grief), mouths on spoken lines, more than one pose per character, a motif per character | "These characters feel alive." Mute it and the faces still tell the story |
| **4K: it is directed** | two or three angles on each key moment (wide, close on hands or eyes, the reaction), light that changes with the place and mood, air in the frame (dust, leaves, spray, smoke), slow motion only on the biggest hits, music written to the beats | "How is this a Short?" Every key moment is seen from more than one place |
| **IMAX: a world** | one world built once and grown each episode, set pieces made to be reused, a series sound, every episode ending on a question that pulls into the next, a recap and a payoff that tie them | Viewers recognise the show from one frame and ask for the next part |

Climb in order: an episode at the 4K rung with stiff faces still reads as 1080p. The cheapest big jump is usually the 2K rung (faces, poses, motifs) plus two things from 4K (angles on the key moments, light per place).

## Epics (a story too big for one season)

- Write the series bible first: the family tree or cast map, every place, the timeline, the say sheet, the arc of each season, and where each season stops (on a question).
- Build the world once (the main places as reusable sets) before episode 1; each episode adds to it.
- Give the viewer a way to keep track: the running map, and for a big cast a family tree on screen that grows each episode.
- Pilot on a smaller story in the same setup first, so the epic starts on tested tools, not on learning.
- Sacred and national stories: the primary text and a scholar's reading for every fact, the names as the culture says them, no mockery of what people hold holy, and the difference between the text and any film or TV version said plainly.

## Checks before the board of each episode

- [ ] The oldest open promise of the last episode is paid in the first 10 s, marked `[PAYOFF: ...]`.
- [ ] Recap at most 3 s, old frames only, one line.
- [ ] Ends on a question the next episode answers.
- [ ] `series.mjs threads` passes: nothing paid that was never set up, nothing owed left unpaid, nobody gone comes back.
- [ ] Every returning character on their old sheet; new ones sheeted and checked side by side.
- [ ] Motifs listed and placed (first appearance, biggest moment).
- [ ] Say sheet carried over; the original-tongue line on it.
- [ ] The map shows the route so far; this leg added.
- [ ] Cover in the series layout, checked in the grid crop.
- [ ] The rung this episode aims for, and its test.
