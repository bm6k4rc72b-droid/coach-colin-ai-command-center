# Remake: the same format, the maker's own idea

When the maker drops a video (a link or a file) and wants one like it, this is the job. `parts/loop.md` ("A link") runs the tools: `brain.mjs analyze`, `crew`, `reverse`, the look and preview gates, and `compare`. This guide is what to think while they run: how to read the reference so deeply the remake plays as well, how to carry its concept onto a new idea, and the logic gate that stops the AI faults that sink a remake.

Copy the format, change the idea. Keep the skeleton, the beat rhythm, the camera grammar, the type and the sound bed. Describe the style in words. Never give a model the reference's frames, never copy its lines or footage, never name its creator in the video.

One move copied exactly (a title animation, a logo sting, a transition, a widget, a web page's hover) is read to the frame, not by eye: `guides/frame-study.md` and `scripts/framestudy.mjs`. `brain.mjs analyze` already writes `spec.md`, the motion spec per shot; fill its rows before any rebuild, and check each copied move with `framestudy.mjs compare`.

<!-- contents -->
**Contents:** 1. Read it until you could rebuild it blind · 2. Map the idea · 3. The engines behind most short formats · 4. Upgrade list: fix these on purpose · 5. Build or generate, per beat · 6. Keyframes and shots that hold together · 7. The logic gate · 8. Hand it over
<!-- /contents -->

## 1. Read it until you could rebuild it blind

**First, how was each shot made?** `node scripts/rea.mjs <video or link> --project <folder>` takes it apart shot by shot with the bundled rea-video: live action, film footage, AI video, avatar, 3D, 2D, stop-motion, code or template, screen capture, a still with pan and zoom or a held frame, plus AI edits on live action, the captions with their timing and style, stickers, voice, music and each sound effect with what it lands on, and a remake route per shot. Read its `VIDEO.md` first (a few hundred words: the card and a map), then `video/timeline.md`, then only the shot files you need. From pixels alone it cannot always tell live action from AI or 3D: `rea.mjs look` lists the least certain shots for you to look at (free), and `rea.mjs merge` folds in what you saw. The route it gives per shot (shoot, generate, code, real asset) feeds section 5; a code-rendered shot is rebuilt on our own page route, never on its paid one. `--fast` (no sound separation, no captions) when only the method matters.


Write nothing for the new idea until every second of the reference has a row. Fill these in `study.md` (the crew's breakdown) before planning:

1. **The concept in one sentence**: what the video does to the viewer, not what it is about ("a belief everyone holds is disproved by a line-up you can measure with your eyes"). Then the **skeleton**: the numbered beats with the topic taken out. The skeleton is what transfers.
2. **Why it holds attention**: mechanism, where (seconds), effect. At least the hook and how fast it lands; every open loop with the second it opens and the second it pays off; the escalation ladder; every "you"; the twist and what made it fair; the peak; the ending that asks for something (a question, a choice, a loop).
3. **Second by second**: t, words, picture, camera (from the measured moves), graphics, sound. Merge seconds only when nothing changes. Mark every cut.
4. **Its world rules**, written as rules: what a size or colour means, what stays where, what camera direction means, what causes each change, what unknown looks like against known.
5. **The style in numbers**: canvas and frame rate, palette in hex, set and characters, every type role (font kind, weight, colour, box, place, animation), camera moves per minute and hold lengths, words a second, how often a new fact lands, voice and bed levels, which sound goes on which event. `brain.mjs spec` gives most of these.
6. **Keep and swap**, and **what a new topic must have** to fit this format (a what-if needs one impossible premise that changes a calm world by 8 s and a number that can climb the whole time; a ranking needs an assumed number one that is really far down and values close enough to read in one row).
7. **Build or generate, per beat** (the table below).
8. **Its three weakest seconds**, and how the remake fixes each (the upgrade list below).
9. **Seen, worked out, or guessed.** Tag every row and claim: seen (measured by `analyze` or read off a frame, with its time), worked out (follows from seen numbers; say which) or guessed (the crew's reading; say what would prove it). Something `analyze` did not find is "not found by analyze", never "there is none": a quiet music bed, text under the OCR's size or an effect under a louder hit can hide. Every guess and open question goes under **Unknowns** at the end of `study.md`, with the check that would settle it.

## 2. Map the idea

Two columns in the plan: each skeleton beat and style element of the reference, and its counterpart in the new idea (premise, hero, counter, world, twist, ending question). An element with no counterpart is cut on purpose with the reason written, or the idea does not fit this format. If the maker has no idea, or theirs fails what the topic must have, score three that pass with `ideas.mjs --score` and recommend one. Every fact and number is checked (`facts.mjs`), or the video says it is hypothetical.

## 3. The engines behind most short formats

Name the reference's engine fast; when it fits none, write its skeleton in the same shape.

| Engine | Shape | Holds attention with |
|---|---|---|
| What-if simulation (music only) | hook question over a calm world; the change by 8 s; one rung every 3 to 5 s; a scale jump late; the end card asks again | one number climbing the whole film (depth, speed, heat, a countdown); the text carries everything, so it plays muted |
| What-if, narrated | the same, read aloud; staged (stage 1 of 3, hour 17, day 2) or a gift that turns into a curse | a voice on every caption, the key word in the accent colour |
| How it works | a surprising claim about an everyday object; the steps inside a clean cutaway; a myth bust; a "here's the weird part"; a practical sign-off | a state label that changes each step |
| Character skit | one everyday frustration, three rising attempts under a counter, a helper who solves it in two seconds, a twist line | the attempt counter and the turn |
| Attention-hook ad | a close-up under a countdown, then the turn: the film names the attention it just held and puts the brand there | the wait itself |
| Ranking reveal | the assumed number one knocked down, the real one hidden as a silhouette, a ladder of entries, the reveal, then a second measure where something wins by ten times | heights strictly in proportion, unknown as silhouette and known as colour and prop |
| Butterfly chain | one tiny daily rule goes planet-wide: street, city, country, planet; then a real trial that proves the odd one right | one coloured hero in a grey crowd and a counter; satire labelled as satire |

What they share: the hook is text over the first picture (never a black card); one world, few cuts; one number moving on every beat; one short fact (4 to 12 words) every few seconds; escalate, then turn; end on a question people answer from their own life, or loop into the start; a small honesty line ("hypothetical", "satire").

## 4. Upgrade list: fix these on purpose

1. The change comes late: by 8 s, or make the wait the hook.
2. The counter dies: keep a number moving to the end card; hand over to a second counter when the first finishes.
3. No one to follow: one hero in one strong colour in every shot.
4. The middle repeats: each beat brings a new fact and a visible change.
5. Type too small for a phone.
6. A caption names a number the counter has not reached.
7. No question at the end.
8. An ending bolted on: the last fact grows out of the story.
9. Numbers with no translation: "five times hotter than the Sun's surface".
10. Maths that does not check: recompute every figure on screen.
11. Morphs and teleports, 12. a model asked for rule-following motion, 13. re-spawns, 14. shallow reading: see the gate below.

## 5. Build or generate, per beat

The wrong tool for a beat is where most logic faults come from. Decide it in the plan.

| Build it (code, Blender, the text layer) | Generate it (a video model) |
|---|---|
| Measurements, rankings, charts, counters | One subject's natural motion in one place |
| Exact quantities and growth | One camera move through a still world |
| Every word, number and label | Texture: water, smoke, cloth, a crowd with no rule to follow |
| Traffic, queues or crowds that must follow a rule | A face, a gesture, a reaction |
| A character moving between places | Weather, light and time passing in one place |

Models never draw text: every prompt says no text, captions, numbers, UI or logos, and everything readable is drawn in code.

## 6. Keyframes and shots that hold together

- Keyframe 1 is the style frame with the hero in it; ask for two to four and pick. Every later keyframe is an edit of keyframe 1 given as a reference ("same world, same style, same camera: later, ..."), so the world and the hero hold. Never an edit of an edit.
- One keyframe per shot boundary. Anything that has left the story is edited out of every later keyframe, or the model brings it back.
- One shot is one continuous camera action. Shots chain: the first frame is keyframe N, the last frame keyframe N+1. Write the beats inside a shot as timed lines in one prompt. Turn the model's own audio off: music and voice go in in the edit.
- Draft first when the model offers it; check each draft against the gate before paying for the final.

## 7. The logic gate

One illogical second (a switch that turns into a chair, cars sliding through each other) reads as careless AI and sinks the whole video. Run the gate three times: on the plan before any spend, on every keyframe and clip before it goes into the edit, and on the finished cut before the maker sees it.

**How:** write `logic.md` with one plain sentence per second, the way you would tell a friend: `12 s: the boy flips the switch and the room goes dark | pass`. A sentence that sounds absurd fails logic; a sentence that adds nothing fails entertainment. In the third pass, write the sentences from frames pulled out of the finished video (two a second or more, more around every move), never from the plan. `node scripts/logic.mjs logic.md --seconds 30` checks that every second has a line and none is failing.

**Logic:**
1. Things persist: everything stays where it was; entrances and exits are seen; nothing re-spawns.
2. No morphs: one object never turns into another; a change of place is a cut or a visible move.
3. Cause before effect, in the same second or the one before.
4. The world's physics hold: cars do not pass through cars, liquids fall, props are held the way people hold them, counts stay right.
5. A size or count that stands for a number stays in proportion in every shot.
6. Words equal picture in the same second: every noun and number said or captioned is on screen, and a counter never disagrees with its caption.
7. The camera moves only to answer what the story just raised, and holds while information lands.
8. The hero keeps the same face, clothes and colour.
9. Time of day changes only with a cue; each place has one light source.
10. Every readable thing is ours, drawn in code.

**Entertainment:**
1. Something new every 2 to 3 seconds: a number, a reveal or a visible change.
2. Each beat opens a question or pays one off; every question opened is paid.
3. Each rung beats the last.
4. The viewer is in it: "you", a unit from their life, a choice at the end.
5. The surprise is fair: set up before it lands.
6. It reads with the sound off, and each frame is understood in a second.

**When a second fails**, fix it in this order: prompt again with the broken rule named; split the beat into two shots with a reason to cut; cut around the bad frames; patch with a clean plate from the same shot; build the beat in code; rewrite the beat. Never ship a failing second and never explain it away; list each fix in `logic.md`.

**Two mechanical checks on the finished cut:**
- Text stays in the safe zone for the platform (`captions.mjs --check`, and on Reels at 1080 x 1920 nothing readable right of x 853 below y 1152, under the like and share column).
- If the voice was tightened, cut only inside silences as hard cuts, never ordinary crossfades (they shorten the audio and drift every later caption; `cutjoin.mjs` overlaps without losing any length), then check each caption still lands on its word.

## 8. Hand it over

With the video: `logic.md` all passing, what it cost, and three next ideas that fit the same format.
