# Direction guide

The style decides how a video looks. The director decides everything else: what the video is really about, what is shown and what is hidden, in what order, from where, for how long, and how it sounds. Two people can use the same style, the same script and the same pictures and make two different films. The difference is direction.

If you make videos alone, you are the director. This guide shows how to direct on purpose, and how to borrow the method of a famous director without copying their films.

You are also the cinematographer and the composer. Each of the 18 cinematographers has a "Shot like ..." style with a picture (Direction › Cinematographers) and a crew card; the 22 composers have crew cards only, because music has no picture. Brief a music tool with the sound and moves, never the composer's name.

```sh
node scripts/find.mjs --director list
node scripts/find.mjs --director nolan
node scripts/find.mjs --video stick-figure --subject "why bridges collapse" --seconds 60 --director nolan
node scripts/script.mjs --director villeneuve --seconds 60
node scripts/crew.mjs --dp list          # 18 cinematographers: lens, light, colour, moves
node scripts/crew.mjs --composer list    # 22 composers: sound, methods, moves
node scripts/crew.mjs list               # every department's greats: writers, editors, designers, costume, sound, colour, stunts, effects
node scripts/rank.mjs --idea "why bridges collapse" --for youtube --goal explain
```

<!-- contents -->
**Contents:** What a director decides · Write the vision first · Direct the story order · One picture per idea · Direct the camera · Direct time · Direct every second: keep them watching · Direct people · Directed like... · Before you shoot or generate · No slop in direction · Levels
<!-- /contents -->

## What a director decides

| Stage | The director's question | Bad default |
|---|---|---|
| Idea | What is this really about, underneath the topic? | The topic is the meaning |
| Story order | In what order does the viewer learn things, and what is held back? | Start at the beginning, end at the end |
| Point of view | Whose eyes are we looking through? | Nobody's: a floating camera |
| Camera | How close, how high, how still, and why? | Every shot moves "to keep it interesting" |
| Light and colour | What does the light feel like, and what is the one accent colour? | Teal and orange because it looks "cinematic" |
| Time | How long does each shot stay, and where does time stretch or jump? | Every shot the same length |
| People | What does each person do in this moment? One action, not an emotion | "Look sad" |
| Sound | What do we hear before we see? Where is the silence? | Music from start to end |
| Ending | What should the viewer feel and do in the last five seconds? | "Thanks for watching" |

## Write the vision first

Before the script, write one page. Keep it beside you for every decision. If a choice does not serve the vision, cut it.

1. **The vision in one sentence.** Not the topic: what it means. "Bridges do not fall in a second; they fall over forty years and we only see the last second."
2. **The feeling.** One or two words the viewer should feel at the end: awe, unease, warmth, anger, relief.
3. **The viewer's path.** What they believe at the start, what they believe at the end, and the moment it flips.
4. **Three rules and three nevers.** "Every shot shows a human for scale. Time stamps on every timeline. Silence before the reveal. Never a drone shot. Never music under the facts. Never a stock clip."
5. **Two directors and one outside reference.** For example Christopher Nolan's timelines, Denis Villeneuve's scale and silence, and a painting or a song. Three references, not ten.
6. **The one image.** The picture that would be the poster. Every other shot leads to it or away from it.

## Direct the story order

The same facts in a different order are a different film. Choose the order, do not inherit it.

| Order | How it works | Use it when | Directors who use it |
|---|---|---|---|
| Straight line | Start to finish | The process is the pleasure | Fincher, Wiseman |
| Effect first | Show the result, then how it happened | Disasters, mysteries, crimes | Nolan, Errol Morris |
| Cross-cut timelines | Two or three times of different lengths, cut together, meeting at the end | The cause is slow and the moment is fast | Nolan, Soderbergh, Gerwig |
| Chapters out of order | Titled parts, not in time order | Several players and one event | Tarantino |
| Suspense | Tell the viewer the danger, then make them wait | Deadlines, risks, failures | Hitchcock |
| Slow burn | Calm, one thing wrong, getting closer | Dread, mysteries, the unknown | Villeneuve, Peele |
| Rise and fall | Peak first, then how it was built and how it broke | Companies, people, empires | Scorsese, Kapadia |
| Frame story | A teller and a tale inside it | History, legend, family | Wes Anderson |
| Loop | The ending is the start, changed | Shorts, cycles, systems | Gondry |

Rules for any order that is not a straight line:

- **Label every timeline:** a date, a colour, a texture or a place. A viewer who is lost leaves.
- **Plant before you pay.** The fact that explains the ending must be visible earlier. A twist that hides information is a cheat.
- **The ending re-reads the opening.** Bring back the first shot, so the viewer sees it with new eyes.

## One picture per idea

Before a beat is drawn, write it as one sentence: "The viewer sees [object] do [action] in [place], which shows [idea]." If the sentence will not come, the beat has no picture yet; it has words.

**The two-second test.** Hide every word on screen and watch the beat for 2 s. If the idea still reads, the picture works. If it reads only through the words, find a picture.

| The idea | A picture that carries it |
|---|---|
| Cause and effect | A path with something travelling along it, from the cause to the result |
| A against B | A split stage, or the two things side by side at their true sizes |
| Growth | A line or a rising object, with a label riding its tip |
| Money | Money flowing into and out of containers |
| A place or a route | A map with the route drawn and a pin |
| Layers | A stack pulled apart along one axis |
| Software | A screen being typed on, then a move to the cursor |
| Chance or compounding | Many marks dropping into bins, with fixed random numbers so every render is the same |

The style decides the material: in clay the route is a rolled snake of clay, in paper a torn strip, in a code film a drawn line. The table gives the picture; the look gives what it is made of.

### Keep the picture changing for a reason

The picture changes every 2 to 3 s, and every change has a reason. Use at least four of these devices in each beat, mixed: a body action, a change of place, a visual metaphor, a diagram or arrow, particles or light, a camera move, a foreground wipe, a match cut, a touch from a large object. An arrow joins two real objects on screen, never two words floating in space.

From explainer-video and stickman-video-director (MIT).

## Direct the camera

Every camera choice answers "why". If you cannot say why, keep the camera still.

- **Distance is emotion.** Wide shows where we are and how small people are. A close shot puts us inside one person. Change distance when the feeling changes, not at random.
- **Height is power.** Looking up makes something stronger; looking down makes it trapped or small.
- **Movement needs a motive.** The camera moves because someone moves, because we discover something, or because the feeling grows. A slow push-in says "pay attention"; a pull-out says "now see the whole".
- **Point of view.** Decide whose eyes we share in each scene. Cut from a face to what it sees, and back.
- **One rule held for the whole video** beats ten clever shots: all centred, or all handheld, or all from above.

See `guides/storyboard.md` for shot sizes, angles and moves, and `guides/lighting.md` for light.

## Direct time

- **Shot length is a choice.** Long shots ask the viewer to look; short shots push them on. A video where every shot lasts three seconds feels like a slideshow.
- **Hold the important shot longer than feels safe.** Villeneuve and Tarkovsky hold for many seconds; even on a Short, hold the reveal for two.
- **Stretch the decisive moment** with several short cuts of the same second (Hitchcock). **Compress** the boring parts with a fast montage (Edgar Wright, Aronofsky).
- **Speed up towards the end** when timelines meet; slow down after the climax.
- **Pattern, pause, payoff.** Set a pattern, break it once, hold the break about 2 s so a phone viewer finds it, then pay it off with one overshoot. One odd one out, never two.
- **Wait for the eye.** A joke about size needs the small thing and the big thing in one frame long enough to read; a reveal needs a still beat after the move.

## Direct every second: keep them watching

A long video loses people in the quiet parts. The plan from `find.mjs --video` is built so there are no quiet parts. From 20 seconds up, every plan has this shape:

1. **Triple hook, first 4 seconds.** Context (say and show the subject), Lean (tip the viewer one way), Snapback (tip them back, with a hard picture change). See `guides/script.md`.
2. **Loops, one every 10 to 15 seconds.** Each loop is Stakes > Question > Headfake > Rehook. The headfake is the peak: the biggest change of picture, camera and sound. The stakes shot after a rehook is the release: calmer, so the next peak can climb.
3. **Each loop is bigger than the last.** The plan names how: the everyday case, then more at stake, then closer to the viewer, then faster, then stranger, then a hidden cause, and so on. Never the same loop twice.
4. **Payoff and tease.** The payoff closes the first question with the biggest image. The tease opens the next video.

Every shot is labelled with its role and an intensity out of 100. It starts at 70, climbs, and the payoff is 100. The style's own beats (for stick figure: the wrong answer, a question, a better wrong answer, the example that breaks it, the learner says it right) decide what each loop is about, and its signature move lands on every peak.

A 2-minute plan has about 40 shots of 1 to 5 seconds, all different lengths. That is normal: five shots of the same length in a row feel machine-made, and the check below fails them.

### One moment per shot, frame by frame

Under the story, the plan prints an **action sheet**: for every shot, one row per object (subject, prop, background, camera, text, sound) with the time and frame of each key. Each strike has four keys:

- **Anticipation:** a small move the opposite way, 2 to 4 frames.
- **Release:** the action itself, on the stressed word of the voice line.
- **Shock:** the overshoot past the pose, and on a peak the camera punch, the hit sound and the reveal in the background, all on the same frame.
- **Settle:** back to the pose and hold, with a blink or a breath so it stays alive.

Move a strike to the real voice word once you have the voice recording; keep the gaps around it. Words on screen are drawn into the picture and point at the thing they name, never a pop-up card. See `guides/storyboard.md` for how to read and edit the sheet, and `examples/bridges-2min.md` for a full 2-minute example.

**Hit-stop on contact.** When a blow lands, freeze everything (picture, effect, both characters) for 0.03 to 0.2 s: longer for heavier blows. Past 0.3 s it reads as a stall. Then a short shake (about 2 px for 0.18 s), the target rocks back, and the follow-through overshoots. The wind-up goes the opposite way to the blow, and the release frame changes the silhouette the most. Put the hit on the effect's own timing, never a time eyeballed from a preview. In a drawn look the poses step at 12 a second while sparks and smoke move on every frame. From pixelfx (MIT).

**Bodies that hold things.** An arm reaches only so far and bones never stretch: step the body in rather than stretch a limb. Keep a bend in the elbow. On a swing, the blade lags the hand. In three-quarter view the near hand goes on the near side of the chest. Raised hands go beside or above the head, never across the face. The hand sits exactly where the effect fires from. From pixelfx (MIT).

**What counts as movement.** A hold is judged on the main picture, outside the caption band. A caption change, drifting background particles or a slow zoom of the whole frame do not count as movement: the subject, a prop or the place must change within 2.5 s. One dominant movement at a time. When the viewer must choose, show distinct objects labelled A, B and C rather than diagrams. For every beat, write the cue word, the action, the contact, how the object answers, the reaction and the settle. From stickman-video-director (MIT).

**Recompose for the shape.** 16:9 stages the action left, centre and right, with sideways tracking and empty space to move into. 9:16 stacks it vertically, full body or close-up. Never crop one into the other. From stickman-video-director (MIT).

**A drawn figure walks in profile**, legs alternating, the planted foot fixed to the ground; a front-facing figure never slides its legs sideways. Elbows and wrists stay attached and bones keep their length. From stickman-video-director (MIT).

**The time shape of an action.** Write each key action as five parts: wind-up, fast travel, contact, follow-through and settle. Watch it at normal speed first, then step through the frames to check the spacing. When the camera and the subject both move, the subject must stay readable. What the picture proves and what the motion adds are two separate questions; answer both. From OpenMotion (Apache-2.0)

### Check it before and after you build

```sh
node scripts/sheet.mjs stick-figure --subject "why bridges collapse" --seconds 120 --json sheet.json
node scripts/sheet.mjs stick-figure --lines lines.txt --voice vo.mp3 --director nolan --json sheet.json   # after the voice is recorded
node scripts/pace.mjs sheet.json
node scripts/pace.mjs film.mp4
```

The check fails when there is no triple hook in the first 5 seconds, more than 15 seconds between two turns, more than 4 seconds where nothing changes, or five shots in a row of about the same length. On a finished film it finds still pictures and even cuts; listen for the rehooks yourself.

## Direct people

Whether it is you on camera, a voice actor, a friend or an AI character:

- **Give actions, not emotions.** "Put the cup down and do not look at her" works; "be sad" does not.
- **One thing per take.** One action, one look, one line.
- **Say why, not how.** "You have just found out the bridge was never inspected" gives a better read than "say it more serious".
- **For your own voice:** read to one friend, stand up, and do the hook three times. Keep the take with energy, not the cleanest.
- **For AI characters:** one action per clip, the same description of the face and clothes every time, and the approved still as the first frame. A director's job with AI is continuity: same face, same light direction, same world.

## Directed like...

Every director in `scripts/directors.json` is a full set of directing rules: vision, a five-beat story shape, camera, light, editing, sound, words, people, signature moves, how to use it in an explainer and in a Short, what to avoid, and checks. Add one to any style:

```sh
node scripts/find.mjs --video watercolor --subject "the life of a river" --director malick
```

The style keeps the look of every frame. The director changes the story beats, adds camera, cut and sound rules, adds a direction line to the key still prompt, and adds checks.

### Examples

| Video | Director | What changes |
|---|---|---|
| Why bridges collapse (explainer) | Christopher Nolan | Opens on the fallen bridge; forty years of small cracks cross-cut with the last ten minutes; one inspection report shown early and explained at the end |
| How a dam holds back a lake | Denis Villeneuve | A silent wide of the dam, a tiny worker at its foot, few words, a low drone, a final scale reveal |
| How a hospital runs at night | Frederick Wiseman | No narrator and no music: long observed scenes of the night shift |
| Life in a retirement town | Lance Oppenheim | Pastel symmetrical tableaux, the residents' own words, a tender score |
| My morning routine (Reel) | Edgar Wright | A two-second montage of tiny actions, a sound on each, the routine paid off at the end |
| The rise and fall of a startup | Martin Scorsese | A freeze frame at the peak, a confessing voice, a fast montage of the money years |
| Which phone is better | Sergio Leone | A stand-off: extreme close-ups of each phone's key number, cut faster, one winner |
| How rent works in a big city | Bong Joon-ho | Staged vertically: the higher, the richer; funny, then a reveal of who pays |
| A history of letters home from war | Ken Burns | Slow moves across photographs, letters read aloud, one returning melody |
| I tried to plan the perfect day | Nathan Fielder | A deadpan plan, a full-size rehearsal, an awkward honest ending |

### The whole film, with the director's crew

A director never works alone. Their look comes as much from their regular cinematographer, composer, editor and production designer. Every director in `scripts/directors.json` has a `crew` block: who those people are (taken from published film credits), and the methods each is known for: format and lens, aspect ratio, light, contrast and colour, camera movement, face framing, grain; instruments, pulse and silence; cutting rhythm; places, sets, materials, palette and scale. Where a director has no single regular collaborator, it says so instead of inventing one.

Every director also has a colour `palette`: six colours, saturation, contrast and the light in one line. It shows as swatches on the director's style page, goes into the image prompt, and grades footage with `grade.mjs --look <id>` (see `guides/colour.md`, "Director looks").

```sh
node scripts/treat.mjs --director nolan --idea "why the town clock stopped" --seconds 120
```

This writes the full treatment: the vision, the structure the director's way, a numbered shot list in which every department's rule is applied to each shot (camera, light, design, music, cut), the frame-by-frame action sheet with rows for every object, the light, the camera, the text and the sound, and the checks. Add `--style <slug>` to make it in any look from the library; without it, the director's own "Directed like" style is used. `--json sheet.json` saves the sheet for film.html.

Take the methods, never the work: no shot, score, theme, set or title from their films.

### Cheap or directed: what the check looks for

The same shot can look cheap or directed. The difference is in three places, and the plan and `pace.mjs` check all three:

| | Cheap | Directed |
|---|---|---|
| Movement | Things slide at one constant speed and stop dead | Anticipation, an arc, fast out and slow in, overshoot, follow-through of loose parts, a small secondary action, settle (the principles in *The Illusion of Life*) |
| Light | Even, flat light everywhere; objects float | One focal spot, the rest darker so the eye is led; contact shadows under everything; haze or dust between near and far |
| Sound | Things move in silence | A Foley sound on every hit, whoosh, hinge and arrival, matched to the material; silence only on purpose, before a line |

Styles with no light at all (stick figure, flat vector) lead the eye with contrast instead: the darkest line and the only accent on the subject, a ground line so nothing floats. On a finished film `pace.mjs film.mp4` measures contrast and finds motion with no sound; anticipation and follow-through are drawing, so check those by eye against the sheet.

### Worked example: one idea, normal and directed like Nolan

The idea (invented): **why the town clock stopped**. A small town's clock tower stops at 4:12 one night; everyone blames the storm.

**The normal version** is what most videos do: a narrator explains it in order. The tower, its history, the storm, the inspection, the answer. Shots of about the same length, a slow push in on each, music from start to end, evenly lit, things sliding into place in silence. Nothing is held back, so nothing pulls the viewer on.

**Directed like Nolan, with his crew's methods.** The vision: the clock did not stop in one night; it stopped over forty years, and we only saw the last second. Two timelines: forty years of a worn gear (labelled with the year in the corner) and the last eleven minutes of the storm night (labelled with the minute). One fact is planted in plain sight in the first 20 seconds: an oil can on a shelf, dry. From the treatment:

| Shot | Time | Role | Normal | Directed like Nolan |
|---|---|---|---|---|
| 01 | 0:00.0 | Context [70] | Postcard view of the town, title text | Extreme wide, still, full-height frame: the tower huge, one small keeper at its foot. Hard cool daylight, deep blacks. One sound before the picture: a single tick, then nothing. Cut on the first word: "The clock stopped at 4:12." |
| 03 | 0:02.5 | Snapback [90] | Narrator says "let's find out why" | Close-up, low, hard cut in on the keeper's face. "The storm had nothing to do with it." The music stops dead on "nothing" |
| 06 | 0:10.4 | Headfake [90] | Lightning stock clip | Insert, straight on: the lightning rod, untouched. Punch in on the hit, the focal light snaps harder, the background shows the year stamp jump from 1984 to the storm night. Swell, then cut it dead |
| 40 | 1:53.0 | Payoff [100] | Narrator sums up | Extreme wide, low, pulling out to the whole tower; both timelines meet in one frame as the last tooth of the gear shears. Full score, then silence on the final image |
| 41 | 1:57.3 | Tease [72] | "Thanks for watching" | Close on the dry oil can from shot 05, now with meaning. "Every clock in town is oiled from the same can." Cut to black on the last word |

Shot 06 in the action sheet (24 fps), every row on one clock:

```
SHOT 06  0:10.42 to 0:13.88 (3.5 s, f250 to f333)  HEADFAKE  intensity 90
  keeper     0:12.38 [f297] anticipation 3f | 0:12.50 [f300] release: looks up at the rod, on an arc | 0:12.67 [f304] shock: overshoot 4f | 0:12.71 [f305] follow-through: coat and lantern swing 2 to 4f behind | 0:12.96 [f311] settle
  rod        0:12.50 [f300] rain runs off it, untouched: no scorch, no spark
  background 0:12.50 [f300] the year stamp jumps from 1984 to the storm night (the reveal)
  light      0:10.42 [f250] one hard cool source from above, the rest two stops darker, contact shadow under the keeper, rain haze between the layers | 0:12.50 [f300] the source snaps harder
  camera     0:12.50 [f300] punch in to 115 percent on the hit, no ease | 0:12.92 [f310] hold to the cut
  text       0:12.67 [f304] the year stamp in the corner writes on: "STORM NIGHT, 4:01"
  sound      0:12.38 [f297] rising tone and wind | 0:12.50 [f300] "untouched" lands; rain on metal, ticking stops | 0:13.88 [f333] hard cut
```

Run `node scripts/treat.mjs --director nolan --idea "why the town clock stopped" --seconds 120` to get all 41 shots, each with its camera, light, design, music and cut lines and its full action sheet.

### Borrow the method, never the image

- Take how they **order** the story, **frame** people, **cut** and **use sound**. Never take their scenes, characters, famous props, music or titles.
- **One director per video.** Two at most: one for the story order and one for the image. More than that is a mix of tricks.
- **Fit the director to the idea,** not to your favourite film. `rank.mjs` ranks every director for your idea, goal and platform from SS to F.
- **Say it in your own words.** "Directed like" is your working method, not a claim. Do not put a director's name in a title or thumbnail to borrow their fame.

## Before you shoot or generate

1. The vision sentence is written and every section serves it.
2. The story order is chosen, and every timeline is labelled.
3. Every camera move has a reason. Where there is none, the camera is still.
4. There is one held shot, one silence and one sound that arrives before its picture.
5. The ending brings back something from the opening.
6. You can name what you took from your reference director, and none of it is their image.

## No slop in direction

- No camera that moves in every shot "to keep it interesting". No drone or orbit in every scene.
- No slow motion everywhere. Slow motion is for one moment.
- No "cinematic" teal and orange, letterbox bars and lens flares stuck on a video with no point of view.
- No copying famous shots, hallways, spinning tops or title designs. Copies read as cheap and can break copyright.
- No story told in the order the research was found.
- No five directors in one video.
- No AI clips joined together with no shot list, no continuity and no reason for the order. That is the slop viewers leave.

## Levels

**First video.** Write the vision sentence. Choose one order (effect first is the easiest win). Keep the camera still unless something moves. Hold the most important shot for two seconds longer. Pick one director from `rank.mjs` and use only their story beats.

**Getting good.** A one-page vision with rules and nevers. Point-of-view cutting. Shot lengths chosen per section. One director's full plan with `find.mjs --director`, adapted to your subject, and the checks passed.

**Pro.** Your own direction, built from many influences, that viewers recognise without your name on it. A vision document every collaborator or AI tool follows, continuity held across every shot, timelines that pay off on rewatch, and sound designed as part of the story from the first draft.
