# The numbers other makers measured: thresholds to check against, by stage

Eighty-seven community video skills (the Subclip directory, plus LumReels, posts.design and REA) were read prompt by prompt against this skill in December 2026. Their methods were already here: the intake, the two stops, the watchdog, the frame sheets, honest verdicts, the brain. What some of them had and this skill did not was a **number**: a line a check can refuse on instead of an eye that may be tired. Those numbers are collected here, in our own words, with the stage that uses each. A number here is a starting line, not a law: the maker's own measurements (`guides/faults.md`, "How to use the catalogue") replace it once they exist.

Calibrated against the maker's own approved films in evals/calibration.md; where they disagree, that file wins.

Each row says what to measure, the line, and what runs it today: a script of this skill, or **eye** (the department sheet) until a script measures it. In 3.50.0 four eye rows became scripts: retakes, fillers and gaps (`tighten.mjs`), the loop seam (`review.mjs --loop`), the music-led hits (`cues.mjs --music-led`) and the stricter app safe zone (`qc.mjs --strict-safe`). An eye row is a gap this skill knows about, not a gap it hides.

<!-- contents -->
**Contents:** Edit (talking footage, podcasts, interviews) · Edit (code films, explainers, launch films) · Sound · Words on screen and safe areas · Script and pace · Make (AI pictures and clips) · Ads and overlays · Delivery · Where the numbers came from
<!-- /contents -->

## Edit (talking footage, podcasts, interviews)

| Measure | Line | Runs it |
|---|---|---|
| A retake: the same sentence said twice in a row | The last take wins; the earlier ones go | `tighten.mjs --check` (a sentence said again within 10 s; a line the script repeats is kept) |
| A filler (um, uh, a restart) | Cut; its caption is dropped, never shown | `tighten.mjs --check` (um, uh, er, a cut-off word, a doubled word the script does not double) |
| A gap between sentences | Over 0.7 s on a vertical Short, over 1.0 s on a wide talk (calibrated on edited finals; the borrowed line was 0.6 s) is tightened to about 0.25 s; a comic beat or the pause before a number stays | `tighten.mjs --check` (keeps a pause before a number word and a `[beat]` the script marks); `mix.mjs --check` dead air |
| A trim at a cut | 0.15 s of air on a vertical clip, 0.30 s on a wide one; the first word is never clipped | `tighten.mjs` cut list (the air after, 0.05 s before the next word) |
| The join itself | 35 ms of overlap centred on the cut, from each side's own recording, equal power, no length lost; a cut waits for a word still sounding (14 dB over the room). From ghost-editor (MIT) | `cutjoin.mjs film.mp4` makes the cuts `tighten.mjs` listed; then `voicecheck.mjs` |
| Speeding the audio to fit a length | Never; cut words instead | `provenance.mjs` (a re-timed voice re-opens the edit) |
| A clip for a Short cut from a long talk | 20 to 60 s; it stands alone, has one idea, a hook in its first line and an ending that lands; ad reads and intros are dropped | eye, scored 1 to 5 on each of the four |
| A face under a caption | The caption sits below the chin's lowest usual point plus 6% of the frame, clamped to 70 to 80% down; the reframe follows the face smoothly, never chasing it keyframe by keyframe | `qc.mjs` safe area; eye for the face |
| Lead-in and tail | About 1.0 s before the first word, 0.15 s after the last | eye |

## Edit (code films, explainers, launch films)

| Measure | Line | Runs it |
|---|---|---|
| A cut rate for a fast story reel | 63 to 93 cuts a minute, no picture under 0.4 s (that format only; this maker's approved Shorts run 4 to 27 changes a minute, see evals/calibration.md) | `framegate.mjs audit` (the 0.4 s skip); `pace.mjs` for the rate |
| Something new on screen | Every 1.5 to 3 s in an explainer; a label pops within 0.3 s of its word and holds at least 1.2 s | `frames.mjs` LAZY (2.5 s); `captime.mjs` for a captioned label |
| A number on screen | Reaches its value by the spoken word, never before; a word is never on screen before it is said | `match.mjs`; eye |
| Shot sizes | Five sized shots per 10 s block; two shots next to each other are never the same size; a return to a place comes closer than the last time | eye (storyboard artist) |
| A flat run | No more than 3 identical frames in a row inside motion; the last shot is no more than 25% of the film; an end card held no longer than 1.4 s | `frames.mjs` FREEZE; eye for the two lengths |
| UI text size | At least 4% of the frame height; about 25 readable words in a frame at most | `ocr.mjs` min text height; eye |
| One hero per frame | One thing the eye lands on; a frame with two heroes is two shots | eye |
| Motion on twos | Hand-drawn looks step at 12 changes a second (each drawing held two frames at 24) | `render.mjs --hold 2` |
| Camera motion blur | A 180-degree shutter: each frame smears half the distance a thing moves in one frame (360 smears all of it) | `render.mjs --blur 8 [--shutter 180]` |
| A loop seam | The last frame joins the first: the step from last to first is no more than twice the median step between frames, or 1.5 times its neighbours; check frames 0, 1, last and last-but-one | `review.mjs --loop` (the watchdog runs it on edit and finish when the brief says loop) |
| A cut on a beat | Snapped to the nearest frame; the cut frame is checked at plus and minus 2 frames; a beat the detector is under 0.6 sure of is replaced by a cut on the phrase | `cues.mjs` window; eye |
| A hit sound on a cut | The whoosh starts 0.2 to 0.6 s before the cut and lands on it; at least 70% of the cuts that matter carry a hit | `cues.mjs` (refuses under half); `cues.mjs --music-led` refuses under 70% and a whoosh starting under 0.2 or over 0.6 s before its cut |
| Easing | An entrance is 30 to 50% longer than its exit; a stagger totals under 500 ms; a close is quicker than an open (250 ms open, 150 ms close for a menu; 400 in, 350 out for a panel); overshoot on entrances only | eye (motion designer) |
| Arrival | An object arriving from oversize starts about 3.5 times its final size; it decelerates to land and accelerates to leave; cut on motion, never on rest | eye |
| Loop periods | Every period divides the loop (12 s: 1, 1.5, 2, 3, 4, 6, 12); scrolls move whole repeats; randomness is a fixed function of the element's index; the loop point sits in a hold; the ends are never crossfaded | `review.mjs --loop` |
| Held steps in a loop | A part that turns in held steps takes a whole number of frames per step: fps × seconds per turn ÷ steps is whole (one turn in 6 s at 30 fps works at 20, 30, 36, 45 or 60 steps, not 16, 24, 32 or 48). Holds that differ by one frame read as a stutter. From pixelcore (MIT) | `review.mjs --loop`; eye at normal speed |
| A one-time event in a loop | A change that happens once (lights on, a door opening) snaps back at the seam. Roll it (each instance on its own offset cycle, so the total stays constant), hide the reset behind a passing figure, a flash or a cut, or have a character act it each loop while the state never changes. From pixelcore (MIT) | `review.mjs --loop` |
| Motion blur | 8 sub-frames, 180° shutter; it costs about 2.2 to 2.5 times the render time, so A/B the fastest 5 s first | eye |
| Build order inside a beat | The ground first (0 to 0.3 s), the main shape by about 1.6 s, the highlight on its spoken word (1.6 to 2.4 s) with its sound, then a hold of 0.8 to 1.2 s. Nothing is on screen before the voice names it. From explainer-video (MIT) | `match.mjs`; eye |
| Camera breath in a code film | A slow push of about 5% across a shot; a punch of 4 to 5% over about 0.3 s on a cut that matters; a shake of about 3 px for 0.15 s on an impact; drift under 10 px. Never the same push on every shot. From explainer-video (MIT) | eye; `motioncheck.mjs` for the drift |
| Planted foot slip | Under 2 px on screen against the two ground spots the heel and toe first touched, while the camera moves; from the rig contacts | `rigcheck.mjs feet` |
| Camera path before render | No frame off the line of its four neighbours: position under 5 % of the shot's biggest one-frame step, aim and roll under 0.1 deg. A position spike that turns the aim point by under 0.01 deg is not counted | `rigcheck.mjs camera` |
| Head shape | Width against height inside the band taken from the character sheet, never two widths | `rigcheck.mjs head` |
| Character swap | Same frames and sides; heel and toe within 2 px of the first character | `rigcheck.mjs swap` |

## Sound

| Measure | Line | Runs it |
|---|---|---|
| Loudness and peaks | -14 LUFS integrated, true peak at or under -1.0 dBTP for YouTube and Reels (the line mix.mjs enforces; -1.5 only as spare headroom before a re-encode); -12 LUFS is the louder line some Shorts channels use | `mix.mjs --check` |
| Music under the voice | 4 dB under is too loud, 25 dB under is inaudible; 16 LU clear is the floor | `voiceclear.mjs` |
| Silence | No stretch over 0.6 s inside a line; room tone under every shot | `mix.mjs --check` |
| Overlapping effects | Two hits within 80 ms of each other read as one smear | `cues.mjs --music-led` (at a cut); eye elsewhere |
| A hit on a music beat | Lands at 0 ms on hard hits; an entrance may lead the beat by 40 to 190 ms | `cues.mjs` |
| The model's own clip audio | Never the soundtrack | eye (sound designer) |
| Starting mix for a narrated code film | Voice at full level; music about 18 dB under; room sound about 23 dB under; each sound effect about 11 dB under. Music fades in over 0.45 s and out over 1.15 s; effect tails fade over 0.08 s. The loudness and music lines above still decide. From stickman-video-director (MIT) | `mix.mjs --check` |
| One effect against the voice | Peaks: impact 8 dB under, whoosh 12, click and foley 14, one joke hit 3. Over 1.5 above shouts; over 22 under is not heard. From ghost-editor (MIT) | `soundcheck.mjs --effects effects.wav --against voice.wav` |
| Music under fixed cuts | Each cut within 50 ms of a beat, the grid checked on the kick drum. From motion-graphics (MIT) | `beats.mjs fit song.wav --cuts ...` |
| Gain per layer in a code mix (linear, 1 = full) | A sound file from a library 0 to 1; a built-in synthetic accent 0.3 or less; ambience and music 0.2 or less. From stickman-video-director (MIT) | `mix.mjs --check`; eye on the cue list |

## Words on screen and safe areas

| Measure | Line | Runs it |
|---|---|---|
| Caption length | 1 to 4 words a page on a vertical reel, never ending on a function word; one size for the whole film; no commas, periods or quotes | eye (caption designer); `captime.mjs` for timing |
| Caption timing | Within 120 ms of its word on a story reel; 0.3 s is the refusal line | `captime.mjs` |
| Safe zone on 1080 by 1920 | Everything that must be read inside x 60 to 960, y 160 to 1420; under the stricter app overlays, x 71 to 1027, y 347 to 1426, and below y 868 only x 71 to 886 | `qc.mjs` safe area; `qc.mjs --strict-safe` (every caption and title box the OCR reads; the watchdog runs it on finish) |
| Safe zone on 1920 by 1080 | Keep text off the bottom 12% unless it is the caption rail; the one caption rail sits in the bottom 80 px centre span and nothing else parks there | `qc.mjs` |
| A word over a face | Never; captions move, faces do not | eye; `face.mjs` boxes when they exist |
| A thumbnail | Readable at 25% size; the hook words sit lower-middle where the grid does not crop | `ocr.mjs` thumbnail check; `thumb.mjs` |
| Digits in speech | Numbers are written as words in the voice script and as digits on screen | `say.mjs`; `script.mjs --check` |
| A word repeated | No word twice within six words of narration unless it is the subject | eye (writer) |
| Text size floor | Web body 14 px or more; slide body 24 px or more; a 1080-wide phone image body 36 px or more, labels 28 px or more; contrast 4.5:1 or more. For video, also watch at 360 px wide: titles of about 24 to 40 px and key copy of about 14 to 18 px at that size are starting points, not pass lines (from huashu-design, MIT; OpenMotion, Apache-2.0) | eye; `ocr.mjs` |
| Words on words | Two pieces of text that are both at least about half visible may not overlap by more than a third of the smaller box. A stamp meant to sit on its word is the exception; fading text is ignored. Check at least 8 times per shot, in both shapes. From explainer-video (MIT) | `ocr.mjs --overlap --fps 8`; eye for a stamp |
| Words per beat | One main phrase or number and one short line; no tiny all-caps tags unless the look is a terminal or a broadcast screen. From explainer-video (MIT) | eye (caption designer) |
| Caption grouping in a stick-figure film | A new caption at a pause of 0.4 s, or at 8 words, 3.5 s or 58 characters, whichever comes first. From stickman-video-director (MIT) | eye; `captions.mjs --check` for length, timing and bad breaks |

## Script and pace

| Measure | Line | Runs it |
|---|---|---|
| Speaking rate | 2.5 to 2.9 words a second for an explainer (150 to 175 a minute); 220 to 260 a minute for a deadpan fast format; 80 to 90 sung words a minute | `script.mjs --check`; `pace.mjs` |
| Speaking rate in other languages | Words a second: Spanish 2.5 to 2.8, French and Brazilian Portuguese 2.4 to 2.7, German 2.0 to 2.3, Turkish 1.9 to 2.2, Hindi 2.2 to 2.5. Characters: Chinese 4 to 5, Japanese 5 to 6. Syllables: Korean 4.5 to 5.5. Starting points from motionforge (MIT); time the real voice | eye; `pace.mjs` |
| Reading time for words on screen | Fully visible for 1.2 s or 0.6 s + letters/14 (+ 1 s for 5 Chinese, Japanese or Korean characters), whichever is longer; never over 3 px off the frame or cut by its own box; contrast 3:1 or more against the flat colour behind it, 4.5:1 under 24 px (WCAG). From motionforge (MIT) | `textfit.mjs film.html` (a page; `render.mjs` runs its contrast part itself); `ocr.mjs` (a finished film) |
| A 10 s block of narration | 20 to 23 words, 7.8 to 9.5 s of speech, so the block breathes | `pace.mjs` |
| A beat | 6 to 12 s spoken, one picture, one idea; 45 to 60 s is 6 to 8 beats | `coldread.mjs` |
| A hook | Reads with the sound off in the first 3 s; under 8 words when it is text; the result or the subject is visible in the first second | `coldread.mjs`; eye on frame 0 |
| A code film's end | A loop closes 1.2 s after the last word; nothing is still moving when a scene ends | eye |
| A guide track before the voice | A silent track at about 2.6 words a second; each clause gets time by its share of the letters. Build on it, then re-time everything to the real voice once it exists (the voice is never re-timed to the guide). From stickman-video-director (MIT) | `sounddesign.mjs script` (times "pending alignment"); `pace.mjs` |
| Tension in a suspense film | Every 1 to 2 minutes a new question or threat, and a payoff for an old one | eye (writer); `coldread.mjs` |
| Facts | Two sources for every fact in a history or science piece, opened on the day, with a "left out" list for what could not be backed | `facts.mjs --check`; `sources.mjs` |

## Make (AI pictures and clips)

| Measure | Line | Runs it |
|---|---|---|
| References per locked character or product | 5 to 8 pictures, or a sheet of 8 panels; one still is never a sheet | `lookgate.mjs test`; the dailies sheet |
| Generations per finished 30 s film | About 10, with about 15% kept for retakes; a retake changes one thing and is tried twice at most, then the shot changes | `spend.mjs` cap; the three-tries rule in `guides/faults.md` |
| A batch | Four at a time, each with a written "judge on" list before it is looked at | `lookgate.mjs`; eye |
| A clip that comes back short | Check the imported length against the plan before cutting on it; a model may return fewer frames than asked | `export.mjs --check` lengths; `framegate.mjs edl` |
| A plate as a start frame | Never: a character sheet as the first frame shows the grey sheet for a second | eye (dailies supervisor) |
| A relit still before a relit clip | The light is a setup table (key, fill, practical, window), tested on one still, not a grade applied after | `lookgate.mjs test` |

Blender shots (`guides/blender-recipes.md`):

| Measure | Line | Runs it |
|---|---|---|
| Odd one out held | About 2 s alone before the payoff | eye; the shot's Check frame |
| Callout reveal | Dot, then line over 12 f, then label; next callout 18 f later | eye |
| Window lights in a night city | 30 to 60 percent on | eye |
| Network edges | 3 to 4 per node | eye |
| Evidence items on one board | 6 to 9 | eye |
| Light table emission | 1.5 to 3 | test still |
| Label cap height at 4K | 1.8 percent of frame height or more | `ocr.mjs`; eye |

Still-picture stories (AI stills cut into a narrated Short):

| Measure | Line | Runs it |
|---|---|---|
| Scenes in a still-picture story | 20 to 30 for 60 to 90 s; 170 to 200 words of narration | `script.mjs --check`; eye |
| Pictures per multi-shot clip | 5 per 15 s, 3 s each; the short last batch split by importance, never padded with a repeat | eye; `framegate.mjs cuts` |
| A judge's score | An artifact finder, not a sense check: an impossible car scored 92. Add one structural question (could this exist, does it work?), read the flaw list rather than the number, and split a sheet into its parts before scoring | eye; `lookgate.mjs` |
| A refine round | One change per round, always from the approved base, at most 3 rounds; a line that fails twice under two different fixes means another model | `spend.mjs --check` |
| Avatar speaking rate | 1.76 to 1.94 words a second, not 2.5; one padded a 60-word script with 21 s of silence. Time the returned clip, trim silences, cut lines | eye; `pace.mjs` |
| Trim handle per AI shot | 1 to 2 s longer than its slot | `framegate.mjs edl` |

## Ads and overlays

From scenario-labs/skills (MIT).

| Measure | Line | Runs it |
|---|---|---|
| Voice words per length | 6 s: 8 to 12; 15 s: 30 to 35; 30 s: 60 to 70; done a beat before the end card | `script.mjs --check` |
| Placement length | Bumper exactly 6 s; CTV exactly 15 or 30 s; brand and promise before the 5 s skip | `export.mjs --check` |
| First frame | Holds the premise; sound at 0.0 s, motion by 0.3 s, no logo intro | eye |
| Hook rate | 3 s views over impressions; a quarter to a third is a healthy target | `loop.mjs` results |
| Brand beat | Last 2 to 3 s; sonic logo 1.5 to 3 s; a brand sound in the first 5 s on skippables | eye |
| Generation lengths | 3 to 5 s product shots, 5 to 10 s coverage, plus 1 to 2 s to trim | eye |
| Retry floors | 3 per product-only shot; 5 to 10 for liquid, cloth or complex motion; up to 20 with faces or hands; track cost per usable shot and forecast again after the first | `spend.mjs` |
| UI motion | Tap 0.15 s at 92%; counter pop 112% for 0.15 s; "+N" about 90 px rising 120 px over 0.6 s; rewards arc in about 0.4 s, 45 ms apart; impact burst about 0.4 s, only on the 1 to 3 biggest hits; punch-in about 130% for about 0.5 s; stars about 0.9 s; a breathing label 1 to 1.035 over 0.9 s | eye |
| Counters | Climb only, in 4 to 5 steps, each tied to an event on screen; digits at least 72 px at 1080 wide | eye |
| Encode headroom | The encode moved true peak −0.3 to +0.8 dB; aim the mix at about −1.8 dBTP before encoding | `delivercheck.mjs` |
| Flashes | No more than 3 a second; no saturated red flashing | `qc.mjs` |

## Delivery

| Measure | Line | Runs it |
|---|---|---|
| A phone copy | Under 29 MB for a messaging app; the platform copy at the platform's own limit | `export.mjs --check` |
| One frame rate | The whole film at one rate; a resample is a judder | `export.mjs --check` |
| A blind rater | A fresh reader who has seen nothing scores the film row by row; GOOD needs every row at 7 of 10 and about three quarters of the total; three rounds of its top fix at most | `critic.mjs run` (the early-screening critic) |
| Self-certification | A "checked" with no file, number or timecode behind it is not a check | the watchdog's evidence rule |

## Where the numbers came from

LumReels, posts.design, REA and the Subclip community directory of 87 skills, read in full on 2026-12-08: in particular the cooked edit numbers (ai-video-editor-cooked), the six frame gates and 53 measured eases (motionmaxxing), the cue sheet and warning list (earshot), the beat map rules (cut-to-the-beat), the caption zone and lead-in (long-to-shorts), the seam rule (perfect-loop), the shot-size rule (faceless-channel-video), the duration and easing tables (motion-design-principles, transitions-dev), the safe zones (trendjack-animator, motion-reel-studio, tvhead-story-looks), the asset and batch rules (commercial-pipeline, ugc-ad-director) and the rater (stickman-whatif-studio, story-video-studio). Each is named in CREDITS.md; the numbers are facts, the words are ours, and no text of theirs is included.
