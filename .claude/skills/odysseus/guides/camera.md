# Camera guide

Where the camera stands, how close it is, which lens it wears and whether it moves decide what the viewer feels before a word is said. This guide covers shot sizes, angles, lenses, moves, rigs, focus, composition, coverage, vertical video, camera for AI video models and for code films, at three levels. Names in `code` are styles in this library (204 of them, list page "Camera and shots"). Print one with `node scripts/find.mjs --prompt <slug>`.

```sh
node scripts/camera.mjs --pick tension          # a camera recipe for a feeling or a job (size, angle, lens, move, rig, why)
node scripts/camera.mjs --pick list             # every feeling and job it knows
node scripts/camera.mjs --say "MCU, low, slow push in, 35mm"   # shorthand turned into a plain sentence for a video model
node scripts/camera.mjs --route "door @ 15,90 | nose @ 38,62 | tails @ 85,10" --seconds 10   # a one-take flight as a numbered map (reference picture) plus the timed prompt
node scripts/camera.mjs --layout "hero @ 10,30,80,40 | title @ 5,74,90,10" --shape 9:16     # where things sit in the frame, checked against the app's covered areas, as a guide picture plus prompt
node scripts/camera.mjs --check script.txt      # camera grammar of a board script: jump cuts, fighting moves, too much motion
node scripts/camera.mjs --card                  # a camera card to fill in for each scene
node scripts/camera.mjs --shot list             # signature shots (dolly zoom, bullet time, whip pan...): the full recipe with --shot <name>
```

<!-- contents -->
**Contents:** No fly-throughs of repeated objects · The six decisions for every shot · Shot size · Angle and height · Lens · Moves · Rigs: how the camera is held · Focus, shutter and speed · Composition · Coverage: making shots cut together · Vertical video (Shorts, Reels, TikTok) · Camera for AI video models · Camera in code films · Hardest-shot camera brief · Signature shots · Phones and cheap cameras · Keep shots consistent: the camera card · No slop with the camera · Check before you shoot or generate · Levels
<!-- /contents -->

## No fly-throughs of repeated objects

A camera that flies through or past rings, columns, posts, arches or trees at normal speed shows each one filling the lens for a single frame: the picture strobes, and it can hurt people sensitive to flashing. Hold the camera and let the object move, or slow the move so each object takes 4 frames or more. `camera.mjs --check` refuses a SHOT line that moves through repeated objects without "hold" or "slow", and `framegate.mjs audit` catches any strobe left in the finished file.

## The six decisions for every shot

Decide them in this order and write them on the board under the picture (see `guides/storyboard.md`):

1. **Size:** how much of the subject fills the frame.
2. **Angle and height:** where the lens is, compared with the subject's eyes.
3. **Lens:** wide, normal or long. It changes how far apart things look, not only how much you see.
4. **Move:** still, or one move with a reason.
5. **Focus:** everything sharp, or only one thing; and whether the focus moves.
6. **Composition:** where the subject sits, what is around it, what is cut off.

If you cannot say why you chose any one of them, choose the plainest: eye level, a normal lens, still.

## Shot size

![The same man in eight shot sizes, from extreme wide to extreme close-up](camera/sizes.jpg)

| Size | Shows | Use it for | Style |
|---|---|---|---|
| EWS | A person tiny in a big place | Where we are, loneliness, scale | `extreme-wide-shot`, `establishing-shot` |
| WS | Whole body and the room | Geography, comedy, action | `wide-shot` |
| FS | Head to feet | Walk, clothes, posture | `full-shot` |
| MFS | Knees up; the cowboy shot cuts at mid-thigh, holster in frame | Two people standing, westerns, a stand-off | `medium-full-shot` |
| MS | Waist up | Talk, gestures, explainers with a host | `medium-shot` |
| MCU | Chest up | Interviews, talking heads | `medium-close-up` |
| CU | Face | Feeling, the line that matters | `close-up-shot` |
| ECU | Eyes, a hand, one detail | The peak, the clue | `extreme-close-up`, `insert-shot` |

- **Distance is feeling.** Get closer as the feeling grows; step back when it is resolved or when we must see how small someone is.
- **Change size by two steps when you cut** (WS to MCU, not MS to MCU). One step looks like a mistake.
- **Make the widest shot of a scene first.** It sets where everyone is and how the light falls; closer shots follow it.
- **Hold the close-up for the line that matters.** If every shot is a close-up, none of them is.

## Angle and height

![The same man from eight angles](camera/angles.jpg)

| Angle | Says | Style |
|---|---|---|
| Eye level | Equal, honest, neutral | `eye-level-shot` |
| Low | Strong, threatening, heroic | `low-angle-shot`, `worm-s-eye-view` |
| High | Small, trapped, watched | `high-angle-shot` |
| Overhead | A map, a pattern, fate, a recipe | `overhead-shot`, `bird-s-eye-view` |
| Dutch (tilted) | The world has gone wrong | `dutch-angle` |
| Three-quarter | Round, natural faces | `three-quarter-angle` |
| Profile | Distance, thought, two people facing off | `profile-shot`, `profile-two-shot` |
| Ground or knee level | Childhood, animals, feet, speed | `ground-level-shot`, `knee-level-shot` |

Height is power. A slight change does most of the work; an extreme angle is a shout and wears out after one use. Keep the dutch angle for the one moment the story tilts.

## Lens

![The same man through eight lenses](camera/lenses.jpg)

| Lens (full-frame) | Looks like | Use it for | Style |
|---|---|---|---|
| 14 to 18 mm | Space stretched, near things huge | Rooms, action close to the lens, comedy distortion | `ultra-wide-lens` |
| 24 to 35 mm | Wide but natural | Walking shots, places, documentary | `wide-angle-lens` |
| 40 to 50 mm | Like the eye | Honest, plain, most shots | `standard-lens` |
| 85 to 135 mm | Faces flattered, background soft | Portraits, interviews, love | `portrait-lens` |
| 200 mm and up | Distance squashed, crowds packed | Heat haze, surveillance, a face in a crowd | `super-telephoto` |
| Macro | A tiny thing large | Product detail, food, insects | `macro-lens` |
| Anamorphic | Wide frame, oval blur, streak flares | Cinema look | `anamorphic-lens` |

- **The lens changes faces.** A wide lens close to a face makes the nose big; step back and use 50 to 85 mm for faces. Phone main cameras are about 24 to 26 mm, so do not hold them close to a face; use the 2x or 3x camera for portraits.
- **One lens family per scene.** Shots cut together better when they share a lens look.
- **A wide lens close in exaggerates movement; a long lens far away calms it.** Choose by the energy you want.

### Placing a 3D camera by numbers

From scenario-labs/skills (MIT).

- Distance = visible height × lens ÷ sensor height. A 16:9 frame on a 36 mm sensor is 20.25 mm high.
- Visible height for each size, as a multiple of the subject's height: extreme wide 4, wide 2, full 1.15, medium wide 0.8, medium 0.6, medium close 0.4, close 0.25, extreme close 0.12.
- Swap lenses and keep the framing with d2 = d1 × f2 ÷ f1.
- Handheld noise: 0.010 to 0.018 rad, cycling every 18 to 26 frames.
- Block a scene first as a theater pass (one wide, about 35 mm), then cut a cinematic pass, which runs about twice as long. Plan about 1.6 to 1.9 s per beat. Name shots in tens (sh010, sh020) so new ones fit between.
- **Keep verticals straight** in rooms and on buildings: keep the camera level and use lens shift (`cam.data.shift_y`) instead of tilting.
- **Depth of field depends on true size.** A set built at the wrong scale gets the wrong blur at any f-stop: check the dimensions first.
- **Clip start and end** go tight round what the shot sees, so distant surfaces do not flicker.
- **Vertical frames:** with sensor fit Auto the sensor spans the longer side, which is the height in 9:16, so the same lens shows less width than in 16:9. Frame on the width: sensor fit Horizontal, or a wider lens.

Lens shift, sensor fit and the tracking numbers below checked against EL4CTEO/blender-skills (MIT, v1.2.0), rewritten in our own words.

## Moves

The camera moves for a reason: someone moves, we discover something, or the feeling grows. If none of these is true, keep it still. A still frame makes the next move mean something.

| Move | Says | Style |
|---|---|---|
| Still | Watch; I trust this moment | `static-lock-off` |
| Push in | Pay attention; this matters now | `push-in` |
| Pull out | Now see the whole; you are alone | `pull-out` |
| Pan | Look over there; connect two things | `pan-right`, `pan-left`, `following-pan` |
| Tilt | Reveal height, top to bottom | `tilt-up`, `tilt-down` |
| Track sideways | Move with someone; time passing | `side-tracking-shot`, `parallax-slide` |
| Follow or lead | We are with them | `follow-shot`, `leading-shot` |
| Arc | Change of mind, two people bound together | `arc-shot` |
| Crane or rise | Leaving, ending, scale | `crane-up`, `pedestal-up` |
| Drone reveal | The size of the place | `drone-reveal` |
| Zoom | Flattened, nervous, 1970s, TV | `slow-zoom`, `snap-zoom` |
| Dolly zoom | The ground drops away | `dolly-zoom` |

- **A push and a zoom are different.** A push moves into the space and the background shifts; a zoom only enlarges the picture. Use a push for feeling, a zoom for a deliberate flattened look.
- **Start and end on a good frame.** Every move begins still for a moment and lands on a composition that would work as a still.
- **Speed follows the feeling.** Slow for weight, fast only for energy. A move that is the same speed in every shot is a screensaver.
- **Do not let moves fight across a cut.** A push followed by a pull, or a pan left followed by a pan right, jars. Cut from a move to a still, or keep the direction.
- **Big moves are rare.** One orbit, one drone shot, one dolly zoom per video, at the moment that earns it. Each has a full recipe under "Signature shots" below.

## Rigs: how the camera is held

| Rig | Feel | Use for | Style |
|---|---|---|---|
| Tripod | Calm, certain, composed | Interviews, talking heads, comedy, horror | `tripod-frame` |
| Slider | Small smooth moves | Products, food, b-roll | `slider-shot` |
| Gimbal | Floating, glides with people | Walk and talk, vlogs, real estate | `gimbal-glide`, `steadicam-walk` |
| Handheld | Alive, present, close | Documentary, drama, dance | `handheld-shot` |
| Shaky | Panic, chaos, found footage | Action peaks, horror | `shaky-cam` |
| Car or bike mount | Speed, a journey | Driving, sport | `car-mount-shot`, `hood-mount-shot` |
| Motion control | Exact, repeatable, expensive | Product ads, VFX | `motion-control-shot` |

Handheld should look held, not shaken: small sway, breathing, the operator reacting a beat late. Choose one rig for the video's main shots; switch rigs only when the story changes (calm tripod, then handheld when things go wrong).

For a render or a locked-off clip that needs this, `node scripts/clipfix.mjs shake clip.mp4 --kind breath|handheld|walk` lays the movement over the finished picture, and `clipfix.mjs shake --track 120 --fps 30` prints the same track as numbers for a three.js or Blender camera (add it on top of the final camera pose, as "One camera writer" below says). The same `--seed` gives the same movement, so a retake matches. A Blender add-on with recorded camera shakes: EatTheFuture/camera_shakify (code GPL-3.0, its shake recordings CC0; the maker installs it, nothing of it is in Odysseus).

## Focus, shutter and speed

- **Deep focus** (`deep-focus`) lets the viewer choose where to look; use it for staging in depth and for comedy.
- **Shallow focus** (`shallow-focus`) chooses for them; use it for faces and products. Too shallow on everything looks like a phone portrait mode.
- **A focus pull** (`rack-focus`) moves the eye from one thing to another inside a shot: the face, then the letter in her hand.
- **Shutter:** the normal blur is half the frame time (1/50 s at 25 fps, 1/48 at 24). Faster gives sharp, stuttering action (`staccato-shutter`); slower gives smears (`slow-shutter-smear`).
- **Speed:** slow motion (`slow-motion`) needs a reason (impact, beauty, memory); a ramp (`speed-ramp`) belongs to sport and music. Shoot slow motion at 50 or 60 fps or more and play at 24 or 25.
- **Frame rate:** 24 for film, 25 for Europe, 30 for most phones and online, 60 for games and sport. Pick one per video.

## Composition

| Rule | What it does | Style |
|---|---|---|
| Rule of thirds | Natural balance, room to look | `rule-of-thirds` |
| Centre | Power, symmetry, direct address | `centre-framing` |
| Lead room | Space in front of a look or a move | `lead-room` |
| Short-sided | Space behind: unease, trapped | `short-sided-framing` |
| Negative space | Loneliness, quiet, room for text | `negative-space` |
| Frame within a frame | Trapped, watched, a doorway | `frame-within-a-frame` |
| Leading lines | Pull the eye to the subject | `leading-lines` |
| Layers | Foreground, subject, background for depth | `layered-depth`, `foreground-framing` |
| Flat and planimetric | Graphic, comic, tableau | `flat-planimetric-frame` |

- **Eyes on the upper third line** for most people shots. Leave a little headroom; cut off the top of the head in a close-up, never the chin.
- **Brightest, sharpest, biggest and most contrasting thing is where the eye goes.** Make that the subject (see `guides/lighting.md`).
- **Keep text and captions in mind:** leave the space for them in the frame, not over a face.

## Coverage: making shots cut together

- **Master first.** Shoot or make the whole scene wide (`master-shot`), then the closer shots.
- **The line.** In a talk between two people, keep the camera on one side of the line between them, so one always looks left and the other right (`shot-reverse-shot`). Cross only on purpose (`crossing-the-line`) or by moving across it in the shot.
- **The 30 degree rule.** Between two shots of the same subject, move the camera at least 30 degrees or change size by two steps.
- **Eyelines match.** If she looks down-left at him, he looks up-right at her (`eyeline-match`).
- **Cut on action.** Start a move in one shot and finish it in the next.
- **Reactions are coverage.** The listener's face (`reaction-shot`) is often the better shot.
- **Matching lens and height** across the two sides of a conversation keeps people equal; change them only when the power changes.

## Vertical video (Shorts, Reels, TikTok)

- **Closer than feels normal.** A phone screen is small; MS to CU carries most shots. Wides need one big clear shape.
- **Height, not width.** Use what is tall: a person head to toe, stairs, a tower, a falling object. Sideways tracking and pans have little room; push in, pull out, tilt and rise work better (`vertical-9-16-frame`).
- **Keep the subject in the middle band.** The app covers the bottom third and the right edge (see `guides/captions.md`).
- **Change size on new ideas.** A punch-in (`cut-in-shot`) every few seconds on a talking head replaces a second camera.
- **Shoot vertical for vertical.** Cropping 16:9 throws away two thirds of the picture; frame for both only if you plan it (subject centred, space above and below).

## Camera for AI video models

- **One shot, one move.** Write the size, the angle, the lens and one move in plain words, and say the camera does nothing else. `camera.mjs --say` writes the sentence.
- **Name what moves and what stays.** "The camera pushes in slowly; the man does not move; the background stays the same street."
- **Start from a still.** Make the first frame with the right size and angle; video models keep the framing of the start image far better than a sentence.
- **Avoid moves the models fake badly:** fast orbits, a 360 around a face, whip pans and dolly zooms often warp faces and backgrounds. Make them in the edit or in code instead.
- **No stacked words** like "cinematic, epic, dynamic camera". They make the camera wander.
- **Ask for still when you want still.** Models drift; "locked-off tripod shot, the camera does not move" is clearer than leaving it out.
- **Name a shutter for natural blur:** "motion blur as with a 1/48 s shutter".

## Camera in code films

Code films (`film.mjs`, `kit.js`) have a virtual camera:

- Keep the camera on a path written as a function of time, eased in and out; never jitter it with random numbers.
- Parallax sells depth: layers farther away move less (`parallax-slide`).
- A slow push on the thing the voice names is the explainer's best move; hold still for the rest.
- Use real lens rules: wide perspective for rooms, flat (long lens) for maps and diagrams.
- **Show the mechanism square-on.** For gears, belts, hinges and latches, use a square-on or orthographic camera at the height of the moving part, with painted dots so turning shows. For counted objects, use a locked overhead camera.
- **Name the camera's plan before tuning it:** fixed (target, angle, height, distance), follow (who, how much each one counts, which axes, an offset), follow then move, orbit (start and end angles, so the direction is chosen), a move between two set positions, or a recorded path. Keep the lens the same within a clip; ease with smootherstep or not at all.
- **One camera writer.** One piece of code sets the final camera each frame: base pose plus any shake on top. Never feed last frame's shake back into the base pose, and switch off orbit or mouse controls while recording.
- **Follow damping in seconds:** blend by 1 − exp(−response × dt) each frame, so the feel does not change with the frame rate; cut, do not glide, on a spawn or a teleport.
- **Impact shake, only on a hit that landed:** start about 0.08 units for 0.18 s with a 1° field-of-view kick (caps 0.3 units, 0.01 to 0.5 s, 4°), fading as (1 − t ÷ T)². A newer hit replaces the older one; no roll, no flashes. Shake alone is not impact: add the recoil, the sound and the mark it leaves.
- **Framing check:** every subject that must be seen stays inside a 5 % safe margin on every frame. The check does not see things in front of the subject: watch the whole clip for that.
- **Recorded frame k is time (k + 1) ÷ fps** (the first picture is t = 0); line the scene's clock and the camera's clock up to the same rule, or the camera lags by a frame.
- **Big to small.** Going from a city to a bolt, stop once on a middle landmark (the street, then the machine) and keep a scale cue at each stop (a known-size object, a scale bar or an inset of where we are). A teleport straight to the detail loses the viewer.
- **Change one setting at a time** when judging a camera, light or material: keep the rest of the shot fixed and compare the two takes side by side.

From GameFactory-3A (Apache-2.0) and 3dviz-pro-max (MIT).

**A camera budget for code films.**

- Moves at least 2.6 to 3 s apart (5 s in a calm film); no more than 4 to 5 moves in any 15 s (3 when calm).
- Zoom on a ladder: 1.06 (an establishing push only), 1.3, 1.45, 1.8, 2.3. Nothing between 1.06 and 1.25; at most 1.8 in a calm film. Frame a target at scale 0.8 divided by its larger side.
- Time a zoom by its ratio: 0.55 × |ln(end ÷ start)| ÷ ln 2 seconds, kept between 0.3 and 0.94 s.
- Choose the link to the next target by distance: under a fifth of the screen, widen to hold both; a fifth to just under half, pan; further, cut. Do not pump back out to 1× between targets.
- Start the move 0.15 s before the action and hold 1.2 s after it; an action under 1.2 s gets no move.
- Pull camera moves into nearby voice pauses, only earlier and by at most 0.8 s.
- End with a short pull-out (about 0.55 s) and at least 0.8 s held wide, never pushed in.
- Parallax layers at about 0.35, 0.7 and 1.4 of the camera speed, each at least twice as fast as the layer behind, four layers at most.
- Motion blur only above about 0.6 screens a second, at min(10, speed × 5) px. For real blur on everything that moves, render with `render.mjs film.html out.mp4 --blur 8` (8 drawings averaged across a 180-degree shutter, as a film camera; `--shutter 360` for a heavier smear). It costs 8 drawings a frame: time it with `estimate.mjs film.html --blur 8`. Not with `--hold` (a held drawing has no motion), and drop any blur the page fakes, or fast moves smear twice. A 2D fake dolly zoom grows the background 1 to 2–2.5 over at least 1.2 s.
- Route lines on maps keep a constant width at every zoom. When unsure, move less.

From huashu-design (MIT)

## Hardest-shot camera brief

Before the rest of a coded or rigged film, write the hardest shot (fast, long, or many cues on words): where the camera starts, what it follows, where it is on each key word (with the word time), the end frame, and one visible test. Then render that shot alone. `node scripts/rigcheck.mjs brief brief.json` refuses a brief that misses any of those. On the planned path, `rigcheck.mjs camera path.json` refuses an isolated jerk or rotation spike before the full render (`guides/rig.md`).

## Signature shots

A signature shot is a known trick with a name: the dolly zoom, bullet time, a whip pan, a oner. The library in `scripts/shots.json` holds 90 of them, each written the way this skill makes it, never with rented gear:

- **what it says,** when to use it and when not;
- **framing** (size, place in frame, what stays fixed), **frame rate and blur** (timeline fps, render fps for slow motion, shutter), **lens** and focus, **light**;
- **the move as numbers** (a dolly zoom keeps focal length divided by distance fixed; an orbit has a radius and degrees per second; a whip lasts 4 to 8 frames);
- **how we make it** in Blender, in a code film (three.js or kit.js), in ffmpeg, and as an AI video prompt (one move, under 60 words, see `guides/ai-video.md`), or a plain warning where a model fakes it badly;
- **who does what:** camera, light, edit, VFX, sound;
- **reject if:** the failure that sends it back (a dolly zoom whose subject size drifts more than 3 percent, a whip whose cut shows, a oner with a visible jump).

```sh
node scripts/camera.mjs --shot list                              # every signature shot, grouped, with what it says
node scripts/camera.mjs --shot dolly-zoom                        # the full recipe
node scripts/camera.mjs --shot dolly-zoom --from 24mm@2m --to 70mm   # end distance (5.83 m) so the subject keeps its size
```

**In the plan.** Name a signature shot in its SHOT line with `sig:` and the name, for example `SHOT: MCU, eye level, 24mm to 70mm, sig: dolly-zoom`. `camera.mjs --check` refuses a name it does not know. Shots marked big are tricks the viewer notices: one per video. A film built on one (a music video of whips) says so on a line `# signature: why`; without it, two big ones are refused. `camera.mjs --pick <feeling>` lists the shots that fit that feeling. The light, make, VFX, edit and sound agents get their part of each named shot in their brief.

**Made with** below is where the full recipe gives a working route; "the edit" means an edit-only trick.

| Group | Shot | Says | Made with |
|---|---|---|---|
| Time | quicksilver (big) | One person moves at normal speed while the world stands almost still: power, wit, a mind faster than the danger. | Blender, code film |
| Time | bullet-time (big) | A single instant held still while the camera walks around it: this is the moment that decides everything. | Blender, code film |
| Time | speed-ramp | Fast, then slow on the hit, then fast again: the eye is led to the one moment that matters. | Blender, code film, ffmpeg |
| Time | freeze-frame | Stop: remember this face, this moment; often the narrator steps in. | Blender, code film, ffmpeg |
| Time | slow-motion | This moment is heavier, more beautiful or more painful than real time allows. | Blender, code film, ffmpeg, AI prompt |
| Time | undercrank | Time smears and stutters: a rush, a dream, a city that will not stop for you. | Blender, code film, ffmpeg |
| Time | time-lapse | Hours pass in seconds: growth, work, a day turning to night. | Blender, code film, ffmpeg, AI prompt |
| Time | hyperlapse (big) | We travel a long way in seconds: a journey, a city, a path. | Blender, code film, ffmpeg, AI prompt |
| Time | stop-motion (big) | Hand-made, playful, a little uncanny: real things moving the way they cannot. | Blender, code film, ffmpeg, AI prompt |
| Time | shatter-reveal (big) | A barrier breaks and what was behind it is shown: a chapter opens with a crack. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | dolly-zoom (big) | The ground drops away: a realisation, dread, the world stretching around someone who stays fixed. | Blender, code film |
| Optical and lens | split-diopter (big) | Two people or things sharp at once, near and far: they are connected, or one threatens the other. | Blender, code film, ffmpeg |
| Optical and lens | snorricam (big) | Locked to their body: drunk, panicked, out of control, the world swinging around them. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | forced-perspective (big) | Giants and tiny people in one frame: play, wonder, a trick the eye believes. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | rack-focus | Look here, now there: the eye is moved from one thing to the next inside one shot. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | tilt-shift | The real world looks like a toy model: play, distance, a god's view. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | fisheye | Too close, too much: skate videos, hip-hop, a spy hole, a mind bending. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | anamorphic | Big cinema: wide frame, oval blur, blue streak flares. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | shallow-focus | Only this matters: a face, a product, the rest melts. | Blender, code film, AI prompt |
| Optical and lens | silhouette | Shape, not face: mystery, a hero, grief, someone we are not allowed to know yet. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | probe-lens | Inside the tiny world: down a bottle neck, along a circuit, among the ingredients. | Blender, code film, AI prompt |
| Optical and lens | lens-whack | Dreamy, hand-made, intimate: light pours in and focus drifts. | Blender, code film, ffmpeg, AI prompt |
| Optical and lens | snap-focus | Suddenly this: a shock or a gag, focus jumps in a few frames. | Blender, code film, ffmpeg |
| Optical and lens | x-ray-reveal (big) | Look inside: the outside fades to glass and the working parts glow. | Blender, code film, ffmpeg |
| Movement | oner (big) | No escape, no cheat: we live every second with them. | Blender, code film, ffmpeg |
| Movement | whip-pan | Snap to there: energy, comedy, a link between two places or two people. | Blender, code film, ffmpeg |
| Movement | orbit-360 (big) | The world spins around them: a kiss, a victory, a mind turning. | Blender, code film |
| Movement | arc | A change of mind, two people bound together, a shifting view. | Blender, code film, AI prompt |
| Movement | crash-zoom | Look at THAT: a joke, a shock, a 70s kung fu hit. | Blender, code film, ffmpeg |
| Movement | push-pull | Push: pay attention, this matters now. Pull: now see the whole; you are alone. | Blender, code film, ffmpeg, AI prompt |
| Movement | trucking | We are with them as they go: talk in motion, a journey, time passing. | Blender, code film, ffmpeg, AI prompt |
| Movement | reveal | There is more: height, size, what was beside us all along. | Blender, code film, ffmpeg, AI prompt |
| Movement | handheld | Alive and present; shaky: panic, chaos, found footage. | Blender, code film, ffmpeg, AI prompt |
| Movement | steadicam | Floating with them, smooth and present: a dream walk, a guided tour. | Blender, code film, ffmpeg, AI prompt |
| Movement | crane (big) | Rising away: an ending, scale, leaving; telescoping close to wide: one person, then the whole world. | Blender, code film, AI prompt |
| Movement | russian-arm (big) | Speed and danger: the camera swoops low around the racing car. | Blender, code film, AI prompt |
| Movement | cable-cam (big) | Flying over the arena: scale, a sweep, then a dive into the action. | Blender, code film, AI prompt |
| Movement | fpv-drone (big) | One unbroken flight through gaps: the whole place in one breath. | Blender, code film, ffmpeg, AI prompt |
| Movement | motion-control (big) | Exactly repeatable: one actor twice in one moving shot, a product move to the millimetre. | Blender, code film, ffmpeg |
| Movement | glambot (big) | A star frozen in a glamorous instant, the camera whipping in at impossible speed. | Blender, code film, AI prompt |
| Movement | tabletop-splash (big) | Expensive: the product turning while liquid flies around it, frozen. | Blender, code film, AI prompt |
| Movement | barrel-roll (big) | Gravity has turned: a world spinning, a fight in a rotating room (Inception). | Blender, code film, ffmpeg |
| Movement | push-through | Into the next place without a cut: through a wall, a keyhole, a screen. | Blender, code film, ffmpeg |
| Movement | foreground-wipe | Something passes close and the next thing is revealed. | Blender, code film, ffmpeg, AI prompt |
| Movement | parallax-2-5d | A still photo comes alive with depth. | Blender, code film, ffmpeg |
| Movement | impact-shake | That hit was heavy. | Blender, code film, ffmpeg |
| Movement | punch-in | This word matters; and a fresh frame for the eye. | code film, ffmpeg |
| Movement | scale-reveal (big) | It was a model all along: the place we believed was full size sits on a table. | Blender, code film |
| Movement | reflection-reveal | We meet the place upside down in water or glass, then the real thing. | Blender, code film, ffmpeg, AI prompt |
| Movement | exploded-view | This is how it goes together: every part in its place, in order. | Blender, code film |
| Movement | turntable | Here it is, all round: a calm product hero. | Blender, code film, AI prompt |
| Framing and angle | dutch-angle | The world has gone wrong. | Blender, code film, ffmpeg, AI prompt |
| Framing and angle | top-down | A map, a pattern, fate watching. | Blender, code film, ffmpeg, AI prompt |
| Framing and angle | worms-eye | Huge and strong; the trunk shot: we are the thing they are looking down at (Tarantino). | Blender, code film, AI prompt |
| Framing and angle | pov | You are them: what they see, as they see it. | Blender, code film, AI prompt |
| Framing and angle | frame-within-frame | Trapped, watched, set apart. | Blender, code film, AI prompt |
| Framing and angle | rule-of-thirds | Natural balance, room to look. | Blender, code film, AI prompt |
| Framing and angle | centre-symmetry | Order, power, direct address; obsessive (Kubrick, Wes Anderson). | Blender, code film, AI prompt |
| Framing and angle | establishing | Here is where we are, and how the light falls. | Blender, code film, AI prompt |
| Framing and angle | insert | Look at this one thing: the clue, the proof, the hand doing it. | Blender, code film, ffmpeg, AI prompt |
| Framing and angle | over-the-shoulder | We are in the talk, beside one person, facing the other. | Blender, code film, AI prompt |
| Framing and angle | two-shot | These two together: their distance is the story. | Blender, AI prompt |
| Framing and angle | shot-reverse-shot | A conversation: each face answered by the other. | Blender, code film |
| Framing and angle | one-point-perspective | Pulled down the corridor into fate: order, menace (Kubrick). | Blender, code film, AI prompt |
| Framing and angle | planimetric | A tidy diorama: deadpan, comic, storybook (Wes Anderson). | Blender, code film, AI prompt |
| Framing and angle | centre-close-up | They are talking to YOU: no escape from the eyes (Demme). | Blender, code film, AI prompt |
| Framing and angle | spielberg-face | They see something amazing before we do: wonder on a face. | Blender, code film, ffmpeg, AI prompt |
| Framing and angle | mirror-shot | Two selves: doubt, identity, a secret. | Blender, code film, AI prompt |
| Framing and angle | vertical-framing | On a phone: the face big and clear, nothing under the buttons. | Blender, code film, ffmpeg |
| Framing and angle | odd-one-out | Everything does the same thing except one: look at that one. | Blender, code film |
| Edit | match-cut | These two things are linked: a shape, a move or a sound carries us across time or place. | Blender, code film, ffmpeg, AI prompt |
| Edit | smash-cut | A jolt: calm to loud, or loud to silence; often the punchline. | ffmpeg |
| Edit | j-cut | We hear the next scene before we see it: pulled forward. | ffmpeg |
| Edit | l-cut | The old sound carries over the new picture: thought continuing, voice over images. | ffmpeg |
| Edit | jump-cut | Time removed: energy, a talker's pace, or unease. | ffmpeg |
| Edit | cross-cut | Two things at once, racing to meet. | ffmpeg |
| Edit | montage | Lots of time passing, progress made. | ffmpeg |
| Edit | cutaway | Meanwhile, or as proof: we leave the speaker to see what they mean. | ffmpeg, AI prompt |
| Edit | cut-on-action | One motion carried across two shots: the cut disappears. | Blender, code film, ffmpeg |
| Edit | eye-trace-cut | The eye never hunts: the next shot's subject is where the eye already is. | Blender, code film |
| Edit | split-screen | Side by side: compare, two sides of a call, before and after. | code film, ffmpeg |
| Edit | iris-wipe | Old cinema or a storybook: that's all, folks. | code film, ffmpeg |
| Edit | invisible-cut | There was no cut: a oner or a transform holds. | Blender, ffmpeg |
| Edit | dissolve | Time has passed, softly. | code film, ffmpeg |
| Light | practicals | The light comes from the world: lamps, screens, candles you can see. | Blender, code film, AI prompt |
| Light | light-sweep | Something passes outside; a moment of reveal or danger. | Blender, code film, ffmpeg, AI prompt |
| Light | lightning-flash | A burst: storm, gunfire, a scare. | Blender, code film, ffmpeg |
| Light | god-rays | Holy, quiet, a place with air in it. | Blender, code film, ffmpeg, AI prompt |
| Light | colour-shift | The story has turned: warm to cold, safe to lost. | Blender, code film, ffmpeg |
| Light | light-leaks | Film, warmth, memory. | code film, ffmpeg |

### A speed ramp made in the move, not the edit

When the clip cannot be rendered at a high frame rate, space the keys unevenly: close keys with a small change make a slow dwell, wide keys with a big change make a fast swing. A measured product pattern at 24 fps: dwell 10° over 30 frames on each face, then swing 80° over 15 frames to the next face, all the way round in 240 frames (10 s). A real whip is shorter (4 to 8 frames, see `whip-pan`) and needs motion blur. Check the curve in the Graph Editor: auto Bezier on many keys can overshoot backwards between faces.

**Not a dolly zoom.** A camera that zooms in while it pushes in only doubles the enlargement. A dolly zoom zooms in while it moves away, keeping focal length ÷ distance fixed.

### Tilted map moves

From the free finn-vox-maps kit (no author or licence stated, so ideas and numbers only, in our own words). Pitch 36 to 50 degrees, field of view 36. One move per cut, eased in and out (cubic); over a 5.9 s cut, for example, distance 7.8 → 5.2 and height 4.8 → 3.0 plane units while drifting sideways about 1.6 units. Wide ocean shots look almost straight down (height 18 to 19, distance 4 to 5). **Tilt-shift band:** blur the top 300 px at 6.5 px and the bottom 250 px at 5.5 px, each fading to sharp through a gradient (top 100 % → 60 % at 44 % → 0; bottom 100 % → 55 % at 38 % → 0), so only the middle band is crisp; 85 % strength on the closing shot.

## Phones and cheap cameras

- **Lock exposure and focus** (tap and hold on most phones) so they do not hunt mid-shot.
- **Turn off auto stabilization crop** if it shakes the edges; use a cheap gimbal or lean on something.
- **Use the 2x or 3x camera for faces,** the main camera for places, the ultra-wide almost never on people.
- **Shoot the frame rate you will post,** usually 30 (or 24 for a film look); 60 only for slow motion.
- **A tripod is the cheapest upgrade.** Most "amateur" looks are an unsteady camera that had no reason to move.

### Matching a 3D camera to footage

- **Quality bar:** a solve error under 0.3 px is great, under 0.5 px good, over 1 px slides.
- **Give the solver the focal length and sensor width** when known, sensor first (Blender stores the focal length in pixels). Far steadier than letting it guess.
- **A camera that only turns on a tripod** needs a tripod solve; a normal solve fails without parallax.
- **After solving,** set the floor from three floor tracks, the origin from one, and the scale from two tracks a known distance apart; otherwise up and size are arbitrary.
- **Other jobs:** a screen or sign replacement uses a plane track on four or more points of a flat surface; shaky footage uses 2D stabilisation.
- **Clip Editor steps need an open Blender window,** not a background render (the kit's track group: `guides/blender.md`, The Blender kit).
- **Footage that solves well:** a fast shutter, a camera that moves (not just pans), textured still surfaces at several depths, no whip pans, and a lens grid shot for wide lenses.

## Keep shots consistent: the camera card

Fill in one card per scene (`camera.mjs --card`) and keep it beside the light card from `guides/lighting.md`:

```
SHAPE: 9:16, subject inside the middle band
LENS: 35 mm for places, 85 mm for faces, lens at eye height
LINE: camera stays on her left side
WIDEST SHOT: the kitchen from the door, made first
SIZES: start WS, peak ECU on the letter, end MCU
MOVE RULE: still unless she moves; the one move is the push in on the letter
RIG: tripod, handheld only after the phone rings
FOCUS: shallow on faces, rack from her face to the letter at the peak
NEVER: orbit, drone, dutch
```

## No slop with the camera

- No camera that moves in every shot "to keep it interesting".
- No orbit, drone fly-over or dolly zoom as decoration.
- No slow push in on every shot of an AI video; that is the default AI-video look.
- No floating, weightless camera with no operator and no reason.
- No ultra-wide lens on faces, unless the distortion is the joke.
- No shaky-cam for calm scenes, no tripod-perfect frames for chaos.
- No crossing the line by accident, no jump cuts by accident.
- No tilted horizon unless the tilt is the point.

## Check before you shoot or generate

1. `node scripts/camera.mjs --check script.txt` shows no problems, or each one is a choice you can explain.
2. Every move has a reason you can say in one sentence.
3. The widest shot of each scene comes first and sets the geography.
4. The peak of the video gets the closest shot.
5. Faces are on 50 mm or longer, unless the wide is intended.
6. On vertical video, the subject sits in the safe middle band.
7. Each scene has a camera card, and every shot of the scene obeys it.

## Levels

**First video.** Phone on a tripod or leaning on something, at eye height. A wide to show the place, a medium for talk, a close-up for the line that matters. Still camera. Change size by two steps when you cut.

**Getting good.** A camera card per scene. One lens family, one rig, one move per scene with a reason. Use the line and the 30 degree rule. Plan sizes as a curve: closer as the feeling grows. Run `camera.mjs --check` on every board script, and start AI shots from a framed still.

**Pro.** Camera language as a rule held for the whole film (all centred, all handheld, all from above), broken once on purpose. Lens and height change with the power between people. Blocking designed with the camera (`single-take-blocking`, `deep-staging`), moves timed to the cut and the music, and every shot judged as a still at its first and last frame.
