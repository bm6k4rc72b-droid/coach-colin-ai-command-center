# AI video guide

Video models can make shots nobody could film: the past, the impossible, places you can't reach. Used carelessly they make the same glossy, floaty, forgettable video everyone else makes, cost a lot of credits, and drift faces from shot to shot. This guide covers when to use them, the still-first workflow, prompts, keeping characters consistent, what models do badly, credits, fixing shots, joining them, sound, and the rules, at three levels. Read `guides/no-slop.md` alongside it, `guides/models.md` for notes on the current tools (refreshed monthly), and `guides/characters.md` for keeping people the same.

```sh
node scripts/make.mjs --video script.txt --style <slug> --character card.txt --light "..." --shape 9:16 --cost 140 --tries 3 --out prompts.md
node scripts/make.mjs --lint "the motion prompt"         # checks a prompt for what models do badly
node scripts/camera.mjs --say "MCU, low, slow push in"   # one camera sentence
node scripts/blockout.mjs shot01.blockout.json            # grey-box camera move for a video reference (Camera reference)
```

<!-- contents -->
**Contents:** When to use a video model · Still first, then motion · Writing the motion prompt · Keeping characters consistent · Camera reference: a 3D move the model copies · Several pictures in one clip (a batch of shots) · Game cutscene clips · What models do badly · Credits · Fixing a shot · Several references: one job each · Editing a still before you animate it · Words, sizes and finishing order in pictures · Joining shots · Sound · Rules and disclosure · No slop with video models · Check before the edit · Stage gates for realistic AI video · A wall of takes · Levels · Prompt pools to learn from
<!-- /contents -->

## When to use a video model

Use the cheapest way that keeps the promise (see `guides/plan.md`):

| Use a video model for | Use something else for |
|---|---|
| History you can't film, fantasy, the impossible, scale (a city flooding, a planet forming) | Words, charts, maps and diagrams (code: exact and free) |
| A short atmospheric shot between filmed or drawn parts | Your face and your hands (film them: trusted and consistent) |
| A camera move through a picture you already made | Long dialogue scenes (lip sync and faces drift) |
| Background plates behind real foregrounds | Anything with readable text, logos or exact numbers |

## Still first, then motion

The most reliable workflow is image to video:

1. **Make the start still** in the style (from the library prompt), with the character card and the light card. Choose and approve it as a picture: size, angle, faces, hands, light.
2. **Animate it** with a short motion prompt: the camera move and one action.
3. **Review at full size,** frame by frame at the start and the end, where models go wrong most.

Text-only video is fine for tests; for anything that must match other shots, start from an approved still. Approve stills before you spend credits on motion.

`make.mjs --video` writes both prompts for every shot of a board script. The still prompt holds the style, the framing without moves, the character card (only in shots with a person) and the light card. The motion prompt holds one camera sentence, the action and "keep the style, the face, the clothes and the light". It also counts clips and credits.

### Start frame or references

A start frame decides how the clip opens. Reference pictures decide only who and where. In reference mode the model opens on its own idea of that world, whatever the prompt says: one test spent four paid tries on wording and failed every time, and a start frame fixed it on the first try. So if the opening must be exact, make that still and give it as the start frame. Use references when only the face, the clothes and the place matter. Decide this for every shot before generating.

- In reference mode, don't describe the person's looks again. Call them "the character" and spend the words on action, camera and place.
- A reference the prompt never names, a voice track above all, is often ignored. Give each one its job ("Audio 1 is her voice; her lips match it").

(From scenario-labs/skills, MIT.)

## Writing the motion prompt

One shot, one camera move, one action, in plain words:

```
The camera pushes in slowly. The man lifts the cup to his mouth and stops. The steam rises.
Keep the style, the face, the clothes and the light of the start frame.
```

- **Camera first,** then the subject's one action, then what else moves (steam, leaves, water), then what stays.
- **Say what does not change:** "the background stays the same street", "the camera does not move".
- **Short:** under about 60 words. The look is already in the start still.
- **No hype words** ("cinematic, epic, 8k, masterpiece"): they pull every shot toward the same average look.
- **Describe instead of naming artists.**
- **Put unwanted things in the negative prompt** when the model has one; in the main prompt "no rain" can produce rain.

`make.mjs --lint` flags hype words, more than one camera move, several actions in sequence, negatives, requests for text or logos, moves models fake badly, crowds, detailed hand work and named artists.

### A labelled shot sheet for every clip

Turn the idea into labelled parts before writing the prompt, so none is forgotten and each clip of a set is written the same way. Keep it as `shots.json` (or a table) in the project:

- **scene:** the set (from `assets/sets/`), the time of day, the light.
- **character:** the card from the bible, pasted word for word, and the reference sheet as an image.
- **action:** one action, and what is in hand (a product named exactly as in the script).
- **camera:** the shot size and one move, or locked off.
- **timing:** the length, and on which second the action lands.
- **negative:** what must not appear; it goes in the tool's negative field, not in the motion prompt.

Then write each motion prompt from its fields, in plain words (`make.mjs --lint` checks it).

## Keeping characters consistent

Faces and clothes drifting between shots is the biggest problem with video models.

- **A character card:** one fixed sentence (age, build, face, hair, clothes, one detail) pasted word for word into every still with that person.
- **Reference pictures:** a front, three-quarter and profile picture of the character, made once and given to the model as references wherever it accepts them.
- **The face in the start still.** Make sure the face is right in the still; models keep a face they are given far better than one they invent.
- **Few characters, simple clothes.** One or two people per shot; solid colours over patterns.
- **Hide what drifts:** silhouettes, backs of heads, hands, wide shots and shadows carry story without a face.
- **Same light, same lens** in a scene; a change of light changes faces.

## Camera reference: a 3D move the model copies

**On a local model:** the same camera-move.mp4 drives a camera template on the maker's own card (guides/local-ai.md, "Acting it yourself").

For a shot whose camera move must be exact (an orbit round a character, a push-in that ends on a face, a pass behind a pillar), block the room with grey boxes, record the camera in Blender and give that video to the model as a reference. The model copies the move; the picture comes from your start frame and character sheet. Tested on the storybook test shot (2026-12-09): an 8 s orbit round an old clockmaker in a painted attic, the maker's favourite result so far.

**1. Blockout (free).** Write one JSON per shot: the room (walls and a window), boxes for the furniture, a stand-in for each character, a foreground pillar if the shot ends in a wipe, and a camera path. `node scripts/blockout.mjs example` prints a filled-in one; `node scripts/blockout.mjs paths` lists the paths (orbit, push in, pull out, truck, pan, crane, static).

```sh
node scripts/blockout.mjs shot01.blockout.json --out make/shot01
# camera-move.mp4 (the video reference), first-frame.png, last-frame.png, blockout.py (rebuilds it), blockout.plan.json
```

Keep the camera slow and the move single (guides/camera.md). The script refuses what the model will not take: under 24 fps, or shorter than 2 s or longer than 30 s. Open the first and last frames before anything else: the first frame's framing becomes the start frame's.

**2. Start frame (one picture).** Paint over first-frame.png with an image model that takes references: the blockout frame for the layout, the approved character sheet for the face and clothes, and a prompt made of the style prompt, the character card and the location card, all word for word from the bible. The boxes give the framing; the prompt gives everything else. Then the face gate: put the start frame's face beside the character sheet and get the maker's yes before any clip.

**3. The clip (Seedance 2.5 with references).** A start frame cannot go with references on Magnific's Seedance 2.5, so the start frame goes in as an image reference, beside the character sheet, and camera-move.mp4 goes in as the video reference. The prompt says what each reference controls, in the order the tool lists them:

```
Image 1 is the first frame: the room, the layout, the light and the painted look. Start exactly on it.
Image 2 is the character sheet: his face, hair, spectacles, clothes and hands stay like this in every frame.
Video 1 controls only the camera: copy its path, speed and framing exactly. Ignore its grey boxes and colours.
He lifts a tiny gear with tweezers and sets it into the clock movement. Dust drifts in the window light.
Keep the same face, clothes, room and light as image 1.
```

One action, no hype words, under about 80 words; `make.mjs --lint` checks it. Name what the video must not lend: its grey look, its stand-ins, its flat light.

**4. Joining shots with a pillar wipe.** Give shot A a pillar at the end (`"pillar": { "at": "end" }`) and shot B a pillar at the start; the script sizes each so it fills the whole frame and says when the wipe starts and ends. With a pillar the camera eases in only (or out only, at the start), so it passes the pillar at full speed: the wipe takes a few frames, not a second of plain wood. For shot B, paint the start frame over clear-frame.png, the first frame the pillar has left, because the first frame is all pillar. In the edit, cut on a frame where both clips show only the pillar; colour-match B to A first (`grade.mjs --match`), since the two painted pillars must read as one.

**What it really cost** (Magnific, 2026-12-09; check the tool's own estimate before spending, prices move):

| Step | Credits |
|---|---|
| Character design, 2 options (Nano Banana 2) | 150 |
| Character sheet from the chosen design | 145 |
| Start frame painted over the blockout (Nano Banana 2) | 75 |
| Seedance 2.5, 720p, 8 s, one video reference | 4,160 |
| The same at 1080p | 8,640 |

A finished 720p shot came to 4,530 credits with no retakes, about 520 credits a second of clip. Video references raise the price over plain image-to-video, so draft the move first with a cheaper model that takes references (Seedance 2.5 Flash or 2.0 Fast, guides/models.md) and pay for 2.5 only once the move is right. State the price, run `spend.mjs --check`, and log it with `spend.mjs --add`. For a series, `series.mjs budget` totals every episode before episode 1.

**What still needs a person:** the face gate on every start frame, the audit of every clip at 4 frames a second (face drift, hands, things that appear from nowhere), and the choice of the cut frame in the wipe.

**Stand-ins stay plain.** Use legless capsules or boxes, never a rigged walk: the model copies every limb that moves in the reference, so a stepped walk comes back stiff or sliding. Add "the grey shapes only mark position, height and pace". **"Start exactly on it" is not a promise in reference mode:** an image passed as a reference sets who and where, not the first frame (see "Start frame or references"). Open the first frame of every clip on this route; when the opening must be exact, use a tool that takes a start frame together with the video reference. (From scenario-labs/skills, MIT.)

## Several pictures in one clip (a batch of shots)

Some models take many reference pictures and make one clip with hard cuts between them. Use it for a still-picture story: it costs less per shot than one clip per picture, and is less exact than one clip per shot.

- **Five pictures make one 15 s clip, 3 s each.** Scenes 1 to 5 are clip 1, 6 to 10 are clip 2, and so on.
- **The last batch may be short.** Split its 15 s by how much each scene matters. Never repeat a picture to fill the time.
- **Number the references from 1 in every batch.** In each clip the first picture is @image1 again, not @image6.
- **Open the prompt with the rule:** a 15 s film from @image1 to @image5 in exact order, each one a separate full-screen shot, never a collage. Keep faces, style, backgrounds, light and grade as in the pictures.
- **One block per shot:**

  ```
  SHOT 01 — 00:00–00:03 | @image1
  She looks up from the letter; her breath catches; candle light flickers on the wall.
  Camera: slow push-in.
  SFX: paper rustle, a faint wind.
  ```

  Each shot has one main action plus small life (breathing, blinking, hair, cloth, dust, flame). Its camera move comes from the menu in `guides/camera.md`, chosen for what the shot must say. The SFX line is a note for the edit: the clip itself carries no voice, music or text, and its own audio is never the soundtrack.
- **Never morph one picture into the next.** Every change of picture is a clean cut at the exact time written. No shot is skipped, merged, repeated or reordered.
- **End with the clip's facts:** 15 s, 9:16, the style name. Save the clips as `clip01.mp4`, `clip02.mp4`… in story order.
- Each shot block passes `make.mjs --lint` on its own: the word limit counts per shot, not for the whole prompt.
- **Price it per clip and pilot one batch first.** Seedance 2.5 through Magnific is about 2,200 credits per 5 s (`guides/models.md`), so about 6,600 per 15 s clip and about 40,000 for a 28-scene story in six clips. State it and run `spend.mjs --check` before the first clip.

### Length, shape and the negative field

From scenario-labs/skills (MIT).

- **Always set the length.** A length left on "auto" was priced at the model's 30 s maximum, about four times the price of the shot.
- **Inputs are refused, not trimmed.** A 30.08 s clip fails against a 30 s limit. Trim first and land inside the range, not on its edge.
- **Too long a minimum?** For a 1 to 2 s effect, make the shortest clip the model allows and trim it, or ask for three events in one clip and split them.
- **The shape lands near the request, not on it.** Read the real width and height of every clip and crop to the delivery shape before the edit.
- **A reference picture needs a width-to-height ratio between 0.4 and 2.5,** or the run fails. A grid of 16:9 panels has the ratio 16 × columns ÷ (9 × rows): 4×2 is 3.56 and fails; 3×3 (1.78) and 4×3 (2.37) pass; six panels go 2×3, not 3×2.
- **Keep the negative field short:** extra or doubled limbs, feet sliding without weight, jumping between places, slow motion, speed ramps, freeze frames, watermarks. A long list stiffens the motion.
- **Count the body in the prompt:** "two arms, two legs, five fingers on each hand in every frame."
- **Write the action as physics:** the approach, the contact, the push, the recovery. Soft things lag: sleeves settle a beat after the arms stop, dust falls back after the heel lands.
- **A word draws what it names.** "No gray" adds gray: say what you want instead. Counts above four come out wrong. Name the hand ("her right hand") and a prop's length against the body ("a pole as tall as her shoulder").

## Game cutscene clips

- **Default lengths when the brief gives none:** an opening 10 s, a cutscene 12 s, a special-move clip 6 s.
- **Check the model's limits before writing the shot.** MiniMax H3: 4 to 15 s; at most 9 reference pictures, 3 videos, 3 sound clips and 12 files in all, each video or sound clip 2 to 15 s. MiniMax Hailuo 2.3 through its API: 6 or 10 s at 768P, 6 s at 1080P, and no seed (a seed is accepted and ignored, so a retake is never the same). Local video models want both sides in multiples of 32 (864 × 480 at 24 fps is a common default).
- **Tie each reference picture to a time:** "picture 1 is the frame at 0.00 s; picture 2 is the frame at 4.50 s", so the model treats them as keyframes, not loose mood.
- **Cloud models cost per clip.** Quote first with `spend.mjs --check` and log with `--add`; afterwards `spend.mjs --audit <chat log .jsonl>` lists every paid call that had no price check before it (exit 2); free routes (a code or Blender camera, `guides/camera.md`) come first.

From GameFactory-3A (Apache-2.0), in our own words.

## What models do badly

| Weak spot | Work around it |
|---|---|
| Hands doing detailed work | Frame wider, cut to your own filmed hands |
| Text, signs and logos | Add them in the edit or in code |
| Fast or complex camera moves (orbits, whip pans, dolly zooms) | Slow simple moves; make fast ones in the edit |
| Several people interacting | One or two people, simple action |
| Physics (liquids, cloth, collisions) over many seconds | Short clips, cut on the action |
| Long clips | Several short clips joined on action |
| Exact facts (the right uniform, the right ship) | Check against the fact sheet; regenerate or cut |
| Mouths and lip sync | Voice over pictures, not on-camera speech |
| Stick figures grow a third arm or leg mid-move | Say in the card that each limb appears only in its current pose and that there are exactly two arms and two legs; trails go on props, never as extra limbs; no skeleton or ratio numbers in the prompt |
| Detailed eyes on a simple character turn into bug eyes | Hollow head or two dots only; name every garment, or it vanishes; give simple shapes a worded rule ("rounded beanie, no pom-pom") |
| One thing melting or morphing into another flickers | Show the change as a physical action: the character opens, taps, draws or pushes something |
| A hex code or colour number in the prompt | Name colours in plain words (vivid red, warm gold), at most three strong accents |

The four stick-figure and colour rows: from stickman-video-director (MIT).

## Credits

No credits at all: the same method runs on the maker's own graphics card with open models (Wan 2.2 and others through ComfyUI, `local.mjs`); what fits which card, and each model's licence: `guides/local-ai.md`.

- **Pilot one shot first:** the hardest one. If it fails three times, change the shot, not the prompt.
- **Plan for tries:** about two per still and three per clip until your own numbers say otherwise. `make.mjs --video --cost --tries` and `brief.mjs --budget` add it up.
- **Draft cheaply:** low resolution and short clips while choosing; full quality only for the shots in the cut.
- **Don't queue while deciding.** Each queued clip spends credits before you have judged the last one.
- **Upscale last,** once, after the edit is locked.

### Drafts and the take you keep

From scenario-labs/skills (MIT).

Most video models have no seed, so a run at a higher resolution is a new performance, not the same one sharper. Approve the take you will ship. Then finish it with the model's own draft-to-final step, if it has one, or upscale it. An upscale keeps the take but is softer than a native render. Upscalers usually go up one tier per run, and some refuse clips over 15 s, so extend a clip at its final tier.

- **Drafting saves money only through the takes you throw away.** Five 15 s drafts plus one final cost about a third of five full renders, but one take costs more drafted than rendered straight.
- **Prove the face at the lowest resolution but the full length of the shot.** Drift often arrives late.
- **A job that times out has not failed.** Fetch it again by its id; never send it again, or you pay twice.

### Reviewing takes

Review every take, never just the first. After the 4 fps sheet, crop close-ups where models fail: hands in fast moves, long hair through turns, the face at four moments, and every prop counted against its reference. Give each defect a timestamp and note what each take was not checked for. Sheets miss motion faults, so watch the finalists at normal speed before paying for the final.

## Fixing a shot

- **Wrong from the first frame:** fix the start still, not the motion prompt.
- **Good start, bad end:** trim; most clips have two good seconds.
- **One bad moment:** cut away to a reaction or detail and back.
- **One bad second, or one bad patch, in a clip that is otherwise right:** pay for that second again, not for the clip. `node scripts/clipfix.mjs span clip.mp4 --from 2.1 --to 3.4 [--box x,y,w,h]` cuts the piece out with the good frame on each side of it: those are the start and end pictures for the new take. `node scripts/clipfix.mjs mend clip-patch new-take.mp4` fits its length, size and colour, puts it in that place, keeps every other frame and the sound, and refuses a join that jumps. Draw a box with good picture all round the fault. (Idea from fixslop; written fresh.)
- **Small flaws:** mask and patch in the edit, or cover with a caption only if the caption belongs there.
- **Still wrong after three tries:** change the shot (a wider size, a different angle, a still with a camera move).


### Repair a face locally

When a clip is right except for a few moments where the face drifts, repair those moments on the maker's own card instead of paying for the whole clip again. `face.mjs` writes a report of which moments fail; `facefix.mjs` sends only those frames through a face-restore template against the approved reference. It rebuilds the clip with its own timing and sound, keeps the original, and runs the face gate again.

```
node scripts/face.mjs cast/face.jpg shots/03.mp4
node scripts/facefix.mjs shots/03.mp4 --report shots/03.mp4.face.json --ref cast/face.jpg --template face-restore --project . --cast M1
```

- **The template is the maker's own.** It needs a restore add-on in ComfyUI (for example a crop, restore and blend-back add-on). Add it once: `node scripts/local.mjs templates add face-restore <exported file> --slots image=<node>.image,ref=<node>.image`.
- **A real person's face** is changed only with their consent on the rights sheet. `--project` and `--cast` let the script check it.
- **If the gate still fails** after repair, redo the shot from its still. Under the reel gates, a still that fails the face gate is always redone, never repaired.

Built from: [Carasibana/ComfyUI-H3-FaceRefine](https://github.com/Carasibana/ComfyUI-H3-FaceRefine) (MIT), crop, restore and blend back; [wildminder/ComfyUI-KEEP](https://github.com/wildminder/ComfyUI-KEEP) (Apache-2.0), restore without flicker across a clip; [cosmicrealm/ComfyUI-Flux-FaceIR](https://github.com/cosmicrealm/ComfyUI-Flux-FaceIR) (Apache-2.0), still repair; [Pixelailabs/ComfyUI-H3-FaceFix-PixelAILabs](https://github.com/Pixelailabs/ComfyUI-H3-FaceFix-PixelAILabs) (MIT); ideas only: [luxdelux7/ComfyUI-Forbidden-Vision](https://github.com/luxdelux7/ComfyUI-Forbidden-Vision) (AGPL-3.0), [Merserk/ComfyUI-Ultimate-Face-Fix](https://github.com/Merserk/ComfyUI-Ultimate-Face-Fix) (AGPL-3.0), [Gourieff/ComfyUI-ReActor](https://github.com/Gourieff/ComfyUI-ReActor) (GPL-3.0; only ever to put a character's own approved face back).

**Work the move out before you prompt it.** `node scripts/physics.mjs plan fall --height 3 --thing person` (or throw, jump, swing, slide) gives how long it really takes, where the thing is on each frame, the frame it lands on for the sound, and one line for the prompt. A 3 m fall is 0.78 seconds; a clip that takes 2 reads as floating however good the picture is.

## Several references: one job each

From scenario-labs/skills (MIT). When a model takes more than one picture, give every picture one job and say what not to take from it.

- **Jobs:** who, where, pose, angle, style, light, palette, material, expression, wear, layout. One job per picture.
- **Put the job most likely to be ignored first.** Mark it "most important job".
- **A picture with no job** gets the line "no job: ignore it", or it leaks in.
- **Say what not to take:** "take only the light from picture 2, not its room or people". When a photo must not show up as itself, write "only the idea of".
- **Settle clashes in words.** A palette card beats the style picture's own colours only if the prompt says so.
- **Two references by default** (the layout and the source). A third often copies its faults too.
- **Check the result for leaks** from each picture: its face, its room, its colours where they do not belong.
- **Past about seven demands, some drop without warning.** Split the job into two passes.
- **A clip made from a finished frame** gets no reference jobs. Its prompt holds only the motion, the camera and the sound.

## Editing a still before you animate it

Method rewritten from prompts collected in samuxbuilds/awesome-prompts (MIT; each prompt credited to its own author there). Write every edit prompt in four parts:

1. **Keep:** what must not move (face and expression, hair, body, clothes and colours, background, light, composition, art style).
2. **Change:** one thing, and where it is.
3. **Fill:** what goes in any gap, using the light, perspective and texture already there.
4. **Out:** the frame size.

Common jobs: widen a picture to 16:9 or 9:16 (extend the scenery, add no new subjects, match the light); remove passers-by (fill with the surface behind them); translate signs or speech bubbles (keep the font weight and the surface: wall paint, grease, paper grain); lift a product onto a studio set (remove hands and clutter, keep the label exact). Feed the result back in for the next change; never stack several changes in one prompt. A character's face still follows `guides/characters.md`: always from the fresh references, never an edit of an edit.

### A picture that will be lit again

When a still will become a texture, a 3D set or a relit plate, ask for flat light: a grey, cloudy-day light from everywhere, so nothing throws a shadow and no side goes dark, and each surface shows only its own colour. Shadows painted into the picture fight the new light and cannot be taken out later. Ideas only, from terrabanana.

## Words, sizes and finishing order in pictures

From scenario-labs/skills (MIT).

- **Words inside a picture:** quote them exactly, say where they go and how big they are next to the other words, spell hard words letter by letter, and end with "no extra words, no duplicate text". Turn off any prompt rewriting ("magic prompt", "enhance") when exact words are in the prompt. Prices, legal lines and logos go on in the edit, never made by the model.
- **Name the skin** (pores, fine lines, uneven tone), or it comes back retouched smooth.
- **Read back the real size** of every picture. Models change the size or the shape without saying so. Make it at or above the target size, then crop to fill.
- **Upscale the exact picture you kept.** Running the prompt again at a higher quality makes a new picture.
- **Order of the finish:** reframe, then upscale, then grade, then texture. Grain and sharpening go last, at the delivery size. Check every default: a LUT left unset can be teal and orange, and a grain colour of 6500 K is not neutral.
- **Model habits to check:** an edit source shaped beyond 1:3 or 3:1 can come back with white bands; a cut-out's alpha can stop at 254 and leave a halo; masks are white-means-change on some models and the reverse on others.

## Joining shots

- **End frame to start frame:** use the last frame of one clip as the start still of the next for a continuous move.
- **Cut on action:** end a clip in the middle of a movement and start the next shot in the same movement.
- **Match the colour** of all clips to one hero shot: `grade.mjs --match` (see `guides/colour.md`).
- **One frame rate** for the whole video; convert all clips to it.


### Long takes on a local model

A take longer than the model makes in one go is built from segments, each starting on the last frame of the one before:

```
node scripts/local.mjs chain plan.json --image start.png --template extend --out take.mp4
```

- **The plan:** `plan.json` is a list of segments, each `{ "prompt": "she opens the door", "seconds": 4 }`, one action each. Every segment's seed is kept in `chain.json`.
- **Every join is measured:** the picture's step at each join is compared with the take's usual frame-to-frame step. A join that jumps stops the run and names the time. `node scripts/local.mjs seams film.mp4 --at 4,8` measures the joins of any film.
- **Redo only what failed:** `--redo 3` keeps segments 1 and 2 and makes segment 3 and the ones after it again (each depends on the last frame before it). A redone segment gets a new seed, so it really comes out different; `--keep-seed yes` keeps the planned one.
- **Loops:** `--loop yes` gives the last segment the first frame as its end frame, so the take closes on itself (the template needs an end-frame slot).
- **Transitions:** a template that takes a start and an end frame also makes a generated move between two shots.

Built from: [stuttlepress/ComfyUI-Wan-VACE-Prep](https://github.com/stuttlepress/ComfyUI-Wan-VACE-Prep) (MIT), extending and joining on frames; [harlixay7/Kinoloom](https://github.com/harlixay7/Kinoloom) (MIT); [supElement/ComfyUI_MinimaxH3_AutoContext](https://github.com/supElement/ComfyUI_MinimaxH3_AutoContext) (Apache-2.0), continuity anchors; [ZenHG/ComfyUI-H3-Latent-Relay](https://github.com/ZenHG/ComfyUI-H3-Latent-Relay) (MIT); [jdnichollsc/seam](https://github.com/jdnichollsc/seam) (MIT), transitions; [Saganaki22/ComfyUI-VDN-H3](https://github.com/Saganaki22/ComfyUI-VDN-H3) (Apache-2.0); ideas only: [1113800942/comfy-h3md-director](https://github.com/1113800942/comfy-h3md-director) (AGPL-3.0, only failed seconds made again), [NikoDemon80/ComfyUI-H3-Motion-Context](https://github.com/NikoDemon80/ComfyUI-H3-Motion-Context) and [seesee75-commits/ComfyUI-MiniMaxH3-Director](https://github.com/seesee75-commits/ComfyUI-MiniMaxH3-Director) (GPL-3.0, motion carried across joins), [Artificial-Sweetener/WhiteRabbit](https://github.com/Artificial-Sweetener/WhiteRabbit) (AGPL-3.0, loops), [pixelaigc/ComfyUI-MiniMax-H3-pi-H3-Workflow](https://github.com/pixelaigc/ComfyUI-MiniMax-H3-pi-H3-Workflow) (no licence).

### Extending and chaining

From scenario-labs/skills (MIT).

- **Write from the frame, not the plan.** When the last frame of a clip becomes the next start still, write the next prompt from what that frame shows: where each person stands, which way they face, which side the camera is on.
- **An Extend prompt says what happens next.** Open with "the shot continues", keep the same light and cast, and never describe the clip the model already sees.
- **Extend lengths count new seconds only.** One model's continuation opens on a 1.6 s copy of the source's end and runs a little long (2 s gave 2.1, 3 s gave 3.5). Cut from 1.7 s before joining.
- **Chained shots are arithmetic first.** N shots need N + 1 boundary stills, and each clip has a minimum length (4 s on one model): eight shots take at least 32 s, not 24. Check the sum before making stills.
- **Write in each boundary still which side of the frame every person holds.** A mirrored still swaps them mid-shot.
- **Shot size cannot change at a chained join,** because both sides are the same frame. Change size with a move inside the shot, or cut the finished take in the edit.
- **Someone who leaves frame during a clip is gone for the rest of it.** Put exits, returns and changes made off camera on a boundary still.
- **One long multi-shot run gives camera moves, not cuts.** One test got 0 to 6 hard cuts from 11 scripted handoffs. For cuts a viewer feels, make the continuous take and cut it in the edit.
- **Loops:** keep the motion the same strength from start to end (steady rain, drifting steam) so the loop closes cleanly.
- **Music video:** make every shot 1 to 2 s longer than its slot. To land an action on a beat inside a shot, time it as the beat's time in the song, minus the shot's start, plus any planned head trim.

## Sound

**A talking character made locally:** `local.mjs talk` (guides/local-ai.md, "Talking heads"), checked for lip sync with `sync.mjs --mouth`.

Model audio is usually thin or wrong. Plan the sound separately (`guides/sound.md`): voice, music, and effects added in the edit, with room tone and ambience under every shot.

- **One music master for the whole film.** Never the music a model made for each clip: it changes key, tempo and mood at every cut.
- **After a recut, recompute every cue.** A sound tied to an event inside a clip moves when the clip is trimmed. Its time in the film = where the kept range starts on the timeline + the event's time in the clip − the clip's in point. Then run `sounddesign.mjs verify` again. From stickman-video-director (MIT).

### Model sound that fails the job

From scenario-labs/skills (MIT). The model's audio is never kept, so switch it off wherever there is a switch. Where there is none, its sound filter still screens the clip: writing "no music", or naming an instrument or a genre, can fail the whole job. Name two or three sounds the scene makes instead (footsteps, cloth, room tone), never what to leave out. A clip refused only for its audio passes again with the audio off. End every prompt with on-screen talking in "no subtitles, no on-screen text"; some avatar models still write captions no prompt removes, so check a frame. Leave any lyrics field empty: it burns subtitles in.

### Lip sync and dubbing

- **Before paying for lip sync,** look at the first frame at viewing size. If the lips aren't clear (small, turned, blurred, covered), crop to the face first, then check the cropped size against the model's minimum.
- **Afterwards, prove the mouth moved:** compare the mouth region of source and result at the same timestamps (2 fps sheets). Unchanged pixels mean the face was not found, and the same input fails the same way again.
- **A talking-avatar model can't rescue a failed sync:** it makes a new performance of a new shot.
- **Dubbing is not lip sync.** It translates and keeps the voice, but the lips still say the old language. To get both, dub, extract the dubbed track, then lip sync to it.
- **Avatar models speak 1.76 to 1.94 words a second,** not 2.5. One padded a 60-word script with 21 s of silence. Time the returned clip and trim.

## Rules and disclosure

- **Label realistic AI content.** YouTube asks creators to disclose realistic altered or synthetic content, and TikTok and Meta label AI content. Read each platform's current rule.
- **No real people's likenesses** without permission, and no AI pictures of real events passed off as records (`guides/research.md`).
- **No copyrighted characters,** logos or a living artist's recognisable style.
- **Generated pictures and clips carry hidden marks.** Most image and video models stamp an invisible watermark or a content record (such as SynthID or C2PA) that platforms can read, so assume they know it is AI. A film drawn in code or rendered in Blender has no such mark, which is one more reason the free ways suit a channel; it is not a way round the rules: realistic content still needs its label, and copied or mass-made work is still not paid.
- **Mass-made, near-identical AI videos** are not paid on YouTube ("inauthentic content"). AI as a tool inside a real process is fine; AI as the whole process is not what people watch (`guides/lifecycle.md` stage 0).

### When a model refuses

1. Describe size by proportion ("twice her height"), not with violent or extreme words.
2. Drop real names. Carry a face with an approved reference picture (consent on the rights sheet).
3. Make one honest rewrite. If it still refuses, stop and tell the maker. Never hunt for a way round the filter.

- "No watermark" written next to a reference can be read as removing one. Leave it out.
- Generated cars, shoes and clothes often carry real logos. Look at every frame at 100%.

## No slop with video models

- No slow push in on every shot, no floating weightless camera.
- No glossy, over-sharp, over-saturated default look; choose a style and grade it.
- No drifting faces between shots: use cards, references and approved stills.
- No warped hands, melting backgrounds or garbled signs left in the cut.
- No model audio left as the soundtrack.
- No AI shot where a filmed or drawn one would be better and cheaper.

## Check before the edit

1. Every start still approved as a picture.
2. `make.mjs --lint` shows no problems in the motion prompts you used.
3. Faces, clothes and light match across shots.
4. Hands, text, edges and backgrounds checked frame by frame.
5. Credits spent are within the budget, with 20% left.
6. AI content labelled where the platform asks.

## Stage gates for realistic AI video

For any AI video of a person doing real work (a repair, a build, a recipe, a craft), one rule sits above the rest: **the viewer can tell what changed, who changed it and how it happened.** A plain shot of someone doing the work convincingly beats a cinematic shot with a missing step. The model fills in everything you leave out (the face, the room, the tools, the order of the steps, the light) with the average of every AI video: golden light, a clean person posing, a wall that crumbles at a touch, a tool from nowhere. So decide it all first, and ask of every picture and clip: *if a real person did this and a phone propped up nearby filmed it, what would we see?*

Each stage ends with a check; do not start the next stage until it passes.

1. **Plan before you generate.** What the video is, who it is for, the one feeling it leaves. Write the real process first, including setup, fastening, drying and checks wherever they change the result, in the order a tradesperson would use: fix the cause, not only the surface; clear or cover the area before spraying; pull old nails before new board goes on; the right tool, held the way people hold it. A beat sheet, one line per shot: what is in the hands, where it came from, where it goes next. Real effort: walls do not fall at a touch, results take many strokes, the mess grows and never resets. AI only for shots you cannot film or draw; text, logos, numbers and charts go in the edit. *Check: a stranger reads the beat sheet and says "yes, that's how it really happens".*
2. **Lock the character and the world.** A character card (face shape, eyes, hair and parting, skin, body, outfit, one detail such as hoops or a scar) pasted word for word; front, three-quarter and profile references given on every still; a location card (walls, floor, fixtures, window, light source) pasted every time; a kit list with a home for every tool (the tote by the door, the bucket by the wall, gloves and mask in the clean kit), so tools come out of the kit and go back to it. Dirty jobs get work clothes, and the dirt fits the job (white dust for drywall, wet patches for plumbing). *Check: someone could recognise the person and the room from the cards alone.*
3. **Stills first, always.** Every start still made fresh from the references with the best image model to hand, never an edit of an edit (each edit drifts the face). Plain prompts: plain light (a ceiling bulb, an overcast window, a work light), sweat, flyaway hair, pores, cords, offcuts, footprints, a handmade result a little uneven; a focused or tired face, never a pose. Never write phone, camera or tripod in a still prompt: the model draws them. End a realistic still with "Real unedited photo, plain light, ordinary colours, mild noise. Fills the entire frame edge to edge, no border." `make.mjs --lint "..." --still` checks it. *Check, the face gate:* `gate.mjs face still.png ref.jpg` puts the still beside the references; same face, hair and body? five fingers and a real grip? no border, rounded frame or warped corner? Then all the stills on one sheet: the same room (a new angle that looks like another room is cut), the same outfit, dirt and progress only moving forward. **No clip until every still passes and the maker says the face is theirs.**
4. **Motion prompts.** One clip, one camera move and one action, under 60 words, in the order camera, action, what else moves, what stays: "The camera stays still. She scrapes the wet drywall off the studs in slow, heavy strokes; chunks fall onto the drop cloth. Keep the same face, hair, clothes, room and light as the start frame." "Left hand steadies the square while the right hand draws one line" is easier to make and to check than "measure and cut the board". Slow, simple moves, an angle a person could set up, the point of contact in frame; one or two people; unwanted things in the negative field. Animate the hardest shot first and approve it before the rest. *Check: `make.mjs --lint` finds no hype words, no list of actions, no text or logos.*
5. **Check every clip frame by frame.** `gate.mjs clip clip.mp4` lays it out at 4 frames a second. Cut or retake on: face drift, an extra person or stray hand, melting, a pop-in, floating, fake contact, a pose snap or a look at the camera, wrong physics, a glossy look, a change before the tool arrives. Then watch it at normal speed, pausing where the tool touches the material: is the grip right, does the other hand steady the piece, does the material change only after the action? Small pauses and re-grips stay. Keep the two good seconds. Three failed tries: change the shot (wider, another angle, hide the hands), never a fourth rewording. State the price before every retake.
6. **Edit for a human feel.** The hook in the first second: the result or the problem, with the person visible. The pace of a real timelapse: the first stroke or cut at normal speed so the viewer learns the movement, the repeated middle at 2 to 8 times with light motion blur (`setpts`, `tmix`), back to normal speed when the technique changes, for a check or a fix, and an ending at real speed on the finished job. Waiting (glue, plaster, paint) shows the application, then a caption with the real wait ("4 hours later"). Speed only after the clip has been reviewed at normal speed; speed never hides a broken motion. Hard cuts, rhythm that varies, the end frame of one clip leading into the next (the last frame as the next start still, or Extend), tools where they were left. Colour matched to one hero clip; plain light, ordinary colours, very light grain (`noise=alls=2` at 4K), a slight hand drift, no movie grade. One frame rate; 2160x3840 for a vertical 4K export. `gate.mjs cut a.mp4 b.mp4` shows both sides of a cut: same outfit and dirt, the object facing the same way, the same stage of work or a time jump a viewer can account for.
7. **Sound.** Never the model's own audio. A voice in short plain lines, loud and clear; room tone under every shot; real tool sounds (sanding, scraping, drilling, a tool set down) landing when and where the action happens.
8. **Final check: would anyone comment "AI"?** A frame strip of the whole video with the face checked against the reference on every frame of the person. Watch once muted at normal speed: can you follow the work from setup to result? Once as a stranger scrolling, with sound. Once at publishing speed: are the important actions still visible? Cover the captions: could this frame come from any other AI video? Then it is not specific enough. Check every caption and label separately. The thumbnail is a real frame with the face visible and the text clear of it. Label AI where the platform asks. **The last test:** could someone who has never done this job explain the order of the work from the video? If they can only describe the result, find the missing shot.

### A shot brief for every clip

`gate.mjs brief` prints the form; fill one per clip in `shots.md`, and `gate.mjs briefs shots.md` checks that every part is there, each clip has one main action, and each start carries on from the last end.

```
## Shot 04
Starting state: Unmarked board flat on the bench. Same rolled denim sleeves and square as the last clip.
Visible action: Left hand holds the square against the board edge. Right hand draws one line, then lifts the pencil.
Ending state: One line is visible. The board stays in place.
Camera and pace: Fixed overhead view at normal speed. Both hands and the pencil tip stay in frame.
Reject if: The line appears ahead of the pencil, the square shifts without being moved, or the sleeves change.
```

Track the object from brief to brief: marks, holes, screws, scraps, wet surfaces, clamps and debris carry forward, and every new change needs a visible cause or a labelled time jump.

### Hard rules

- No clip before the face is approved, and no still made from another still.
- No skipped step, impossible grip or object that changes by itself left in: regenerate the shot, or film that insert on a phone with matching framing when it keeps failing. Never hide it with speed.
- No hype words in prompts. When in doubt about a frame, cut it.
- The price is stated before every spend.

## A wall of takes

Ten takes of one shot are picked by watching them move, not from stills: a wobble, a pop or a drifting face hides between the frames of a sheet. `node scripts/dailies.mjs wall make/shot04 --out wall.mp4` plays every take at once in numbered cells (a short take plays again); say the numbers to keep. Over 24 takes it writes wall-1.mp4, wall-2.mp4. The takes that survive still go through `dailies.mjs` and the frame audit.

Idea: [Cerzi/videoswarm](https://github.com/Cerzi/videoswarm) (GPL-3.0: the idea only).

## Levels

**First video.** Use the model for two or three shots only, each from an approved still, one move and one action each. Everything else filmed or drawn in code.

**Getting good.** A character card and a light card for every scene, prompts from `make.mjs --video`, linted, a pilot of the hardest shot, drafts at low resolution, colour matched to one hero shot.

**Pro.** Reference sheets per character, shot lists that hide what drifts, end-frame to start-frame continuity, a measured record of tries and credits per kind of shot, and AI shots that sit unnoticed between filmed and drawn ones.

For AI clips that must land on the narration word by word, see "Flat-ink 2D world, 3D camera" in `guides/style-kits.md`: pinned keyframes every 0.7 s, at most 9 pictures a take, and retiming each pin onto its word.

## Prompt pools to learn from

Collections of prompts that other makers ran, with the result shown. Read them for the shape a model answers to (order of camera, subject, motion; length), then write the prompt for this shot; `make.mjs --lint` still has to pass. Never paste one whole: the result would be someone else's shot. awesome-seedance (github.com/LearnPrompt/awesome-seedance, MIT), muse-video-prompts (github.com/apimodels/muse-video-prompts, CC-BY-4.0: credit the author if a prompt is reused), lanshu-awesome-ai-video-kit (github.com/cclank/lanshu-awesome-ai-video-kit, MIT; per-model prompt shapes, mostly in Chinese).
