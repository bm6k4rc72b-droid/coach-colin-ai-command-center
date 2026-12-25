# Storyboard guide

A storyboard is the film drawn before it is made: one box per shot, in order, with what we see, what we hear and how the camera moves. It is the cheapest place to find mistakes. A bad shot costs an eraser here and a day or credits later. Names in `code` are styles in this library.

The tool turns a script into boards:

```sh
node scripts/board.mjs script.txt boards --shape 9:16
node scripts/board.mjs script.txt boards --style stick-figure --pics boards/pics
node scripts/render.mjs boards/animatic.html boards/animatic.mp4 --shape 9:16
```

It writes a shot list (`shots.md`), printable boards (`boards.html`) and an animatic (`animatic.html`) that plays every shot for its time, with the words as subtitles. Put a picture called `shot01.png` (or `.jpg`) per shot in the pictures folder and it uses them; until then each box shows its description.

<!-- contents -->
**Contents:** The five kinds of board · Step 1. Split the script into shots · Step 2. What each box holds · Step 2b. The action sheet: what every object does, and when · Shot words · Step 3. Make the shots join · Step 4. Draw them · Step 5. The animatic · Notes pinned on a board · Comics and many-panel boards · No slop in boards · Check before you shoot or animate · Levels
<!-- /contents -->

## The five kinds of board

Use the first that is enough. Most short videos need only the first two.

| Kind | What it is | When |
|---|---|---|
| Thumbnails | Tiny rough boxes, a few seconds each, many on one page | First pass, to find the order and the shapes |
| Shot list | A table: number, size, angle, move, what happens, words | Every video. Filmed videos can go straight from here |
| Storyboard | A drawn box per shot with notes below | Anything with action, effects, actors or a client |
| Beat board | One big painted frame per story beat, not per shot | To fix the look and the feeling of each part |
| Animatic | The boards cut to the voice and music, timed | Anything animated or made with a video model |

## Step 1. Split the script into shots

Start from the two-column script (`guides/script.md`). Every SEE line is at least one shot. Then ask of each line:

- **Does the picture change?** A new place, a new person, a new size of shot or a new idea is a new shot.
- **How long is it?** The words decide: about 2.5 spoken words per second. A shot with no words needs at least 1.5 seconds to read, 3 seconds if there is text on screen.
- **How fast should it feel?** Shorts change the picture about every 1.5 to 3 seconds. Calm long films hold 4 to 10 seconds. Change the rhythm on purpose: fast in the chase, a long hold after the big line.

**A story told in still pictures.** A 60 to 90 s story made from AI stills needs about 20 to 30 scenes, one every 3 s or so. Each scene is a picture that works alone, good enough to start a clip from. Write every scene prompt in full and in one pass: the number and title, who is in it (with their sheet ID), the action and body language, the face, the place, period-correct clothes and objects, the shot size and angle, the light, the near, middle and far layers, and the style text pasted whole. Never stop halfway, and never let later scenes get shorter than the first ones.

## Step 2. What each box holds

```
SHOT 07   0:14 to 0:17 (3 s)   BEAT: Headfake
SIZE: close-up   ANGLE: low   MOVE: slow push in
SEE: Mara's hands stop drying the plate.
HEAR: "Till two?"            SOUND: rain stops
TEXT: none                   CUT: hard cut to 08
CHECK: f384 [0:16.00] her hands are still, the plate not yet down
```

- **Number** every shot. Numbers never change; a shot added later is 07A.
- **Size, angle, move** in the short words below.
- **What changes** inside the shot. A shot where nothing changes is a photo; make sure that is the point.
- **Arrows** in the drawing: a thick arrow for the camera, a thin one for people and things. A frame drawn inside the frame shows where a push in ends.
- **A Check** for every animated shot: one frame and one thing anyone pausing there can count or see ("at f72 only the teal seat is still down"). Write it before the shot is made; the maker pauses on it after.
- **Leaves** for every shot: what the next shot picks up (a pose, an object in a hand, a direction of travel, a camera move). The next shot starts from it, so the join is planned, not found in the edit. From stickman-video-director (MIT).

## Step 2b. The action sheet: what every object does, and when

A board shows one frame. An animated shot needs more: what each thing does over time. Write one row per object under the box, with timed keys, all on the same clock:

```
SHOT 06  0:10.42 to 0:13.92 (3.5 s, f250 to f334)  HEADFAKE  intensity 90
  learner    0:12.42 [f298] anticipation 2f | 0:12.50 [f300] release: points hard | 0:12.67 [f304] shock: overshoot 4f | 0:12.92 [f310] settle
  sign       0:12.50 [f300] flips: "1940", squash 4f | 0:12.67 [f304] settles
  light      0:10.42 [f250] one focal spot on the learner, the rest darker, a shadow under the feet | 0:12.50 [f300] the accent lands on the sign
  camera     0:12.50 [f300] punch in to 115 percent, no ease | 0:12.92 [f310] hold to the cut
  text       0:12.67 [f304] "4 MONTHS OLD" writes on, arrow to the sign | 0:13.92 [f334] off on the cut
  sound      0:12.42 [f298] whoosh | 0:12.50 [f300] voice word lands, hit sound
```

- **Time and frame.** `0:12.50 [f300]` is 12.5 seconds, frame 300 at 24 frames a second. Use frames when you animate; use the time when you edit.
- **Keys land on the style's frames.** A style held on 2s (each drawing held 2 frames) keys on even frames.
- **One strike per shot,** with anticipation, release, shock and settle. The voice word, the hit sound and the camera punch share the release frame.
- **Every object has a row,** even when it holds still. Then you can see a gap: if no row changes for 4 seconds, the shot is dead.
- **Never cheap.** Every move has anticipation, an arc, overshoot, follow-through and settle; every shot has one focal light (or, in flat styles, one point of contrast) and contact shadows; every hit, whoosh and arrival has a Foley sound. `pace.mjs` flags shots that miss any of these.
- **Things carry across the cut.** An object starts the next shot in the pose it ended on, unless the shot opens a new place.
- **One action ends before the next begins** when a shot holds several (shutter up, then sign turned, then crate out). Overlap only on purpose.
- **A repeat is faster.** When an action happens twice (a reach, an attempt), the second is quicker; a third breaks the pattern.

You do not have to write it from nothing. `find.mjs --video` prints a full sheet for every shot; `sheet.mjs` saves it as `sheet.json`, which film.html can read with `K.cue(sheet, 'subject')` from kit.js. Rename subject and prop to your own things and add a row for anything else that moves. After you change a shot's times or role, `node scripts/sheet.mjs sheet.json --json sheet.json` moves every key to fit, and `node scripts/pace.mjs sheet.json` checks the pace. Once the voice is recorded, let the tool time everything to it: write one line per shot in `lines.txt`, mark each line's stressed word *like this* (unmarked lines get a guess: a turn word such as not or never, else a number, else the last word that matters), and run `node scripts/sheet.mjs <style> --lines lines.txt --voice vo.mp3 --json sheet.json`. It finds every word's time with whisper.cpp (or reads `--words words.json`), cuts each shot just before its line, and puts every release, hit sound and camera punch on the stressed word. You can also set a shot's `strike` (in seconds) by hand and rebuild; your own fields are kept. Add `--director <id>` and every shot also carries that director's camera, light and sound. Under 20 s the plan uses a short arc: the hook in 3 s, one question and one headfake, then the payoff and a tease. A full 2-minute example is in `examples/bridges-2min.md`.

## Shot words

| Size | Short | Shows | Style |
|---|---|---|---|
| Extreme wide | EWS | A whole place, people tiny | `extreme-wide-shot` |
| Wide | WS | Whole body and surroundings | `wide-shot` |
| Full | FS | Head to feet | `full-shot` |
| Medium | MS | Waist up | `medium-shot` |
| Medium close-up | MCU | Chest up | `medium-close-up` |
| Close-up | CU | The face | `close-up-shot` |
| Extreme close-up | ECU | Eyes, a hand, a key | `extreme-close-up` |
| Insert | INS | An object that matters | `insert-shot` |

| Angle | Says | Style |
|---|---|---|
| Eye level | Equal, honest | `eye-level-shot` |
| Low | Strong, big, a threat | `low-angle-shot` |
| High | Small, watched, weak | `high-angle-shot` |
| Top down | A plan, a map, a pattern | `overhead-shot` |
| Tilted | Wrong, uneasy | `dutch-angle` |
| Over the shoulder | A talk, two sides | `over-the-shoulder-shot` |
| Point of view | We are them | `point-of-view-shot` |

| Move | Says | Style |
|---|---|---|
| Still | Watch closely | `static-lock-off` |
| Push in | A thought lands | `push-in` |
| Pull out | The world is bigger, or alone | `pull-out` |
| Pan | Look over there; link two things | `pan-left`, `pan-right` |
| Tilt | Size, from feet to face | `tilt-up`, `tilt-down` |
| Track | Go with them | `side-tracking-shot` |
| Crane up | Leaving, ending, scale | `crane-up` |
| Handheld | Here, now, danger | `handheld-shot` |

Write them on the board as `MS, low, push in`. The tool reads a `SHOT:` line in that form.

## Step 3. Make the shots join

Boards show cutting problems before they cost anything.

- **Wide, then closer.** Show the place once early (`establishing-shot`), then go in. Come back out when the place changes.
- **The line.** In a talk between two people, keep the camera on one side of the line between them, so one always looks left and the other right (`shot-reverse-shot`). Cross it only on purpose (`crossing-the-line`).
- **Screen direction.** If they travel left to right, they keep going left to right until we see them turn.
- **Eyelines.** If she looks up and right, the next shot shows what is up and right (`eyeline-match`).
- **Change enough.** Cutting between two shots of the same size and angle looks like a mistake (a jump cut). Change size by at least one step, or angle by about 30 degrees.
- **Cut on action.** End a shot as a move starts; begin the next as it continues.
- **Match cuts.** A round shape becomes another round shape; a door closing becomes a book closing. Plan them on the board; they rarely happen by luck.
- **Coverage for filmed scenes.** A wide master of the whole scene, then mediums, then close-ups and inserts (`master-shot`). Then the edit has choices.

## Step 4. Draw them

You do not need to draw well.

- **First video:** stick figures, boxes for things, an arrow for the camera. Write the size and move under each.
- **Getting good:** draw in the real frame shape (16:9 or 9:16). Put the eyes on the thirds line. Keep three depths: something near, the subject, the background.
- **Pro:** a value sketch: just three greys, so the eye goes where you want. Board the light too (where is the brightest spot).
- **Vertical video:** keep faces and text in the middle 70 percent; the top and bottom are covered by buttons and captions.

### Boards made in code from the cutouts (free)

When the cast already exists as cutouts (transparent PNGs from an earlier part, a cast sheet, a kit), board the film from them before any picture is paid for:
```sh
node scripts/cutboard.mjs pins.md --cutouts assets/cast --props assets/props --shape 9:16
```
One frame per shot of `pins.md` (`board/shot01.png`...): a colour per set, the cast of the shot's first pin in its pose (the cast line's own words pick `rama_kneel.png` for "kneeling") and position (`@left`, `@centre`, `@right`), and the shot's number, time, place and words. Plus `sheet.jpg` (every shot on one page) and `board.html` to read and correct shot by shot ("shot 12: Sita stands"). `--colours sets.json` sets a colour per place, `--alias "army=crowd_soldiers"` maps a cast name to a cutout folder; cast with no cutout is named. It checks order, cast and staging, not the look. Ramayana Part 2 was boarded this way, 51 shots in under 10 seconds.

### Boards made with an image model

Boards can be quick pictures, which also become the first frames for a video model.

- Pick the look once (`node scripts/find.mjs --prompt <slug>`) and keep the same style lines in every board.
- Describe each person once, in one fixed block of words, and paste it into every board word for word.
- Write each board's prompt as: shot size and angle, who, doing what, where, the light card (`guides/lighting.md`).
- Make the widest shot of each scene first. Its picture rules the rest.
- No paid tool needed: the image makers in chat apps you may already pay for (ChatGPT, Grok and others) are fine for boards. Paste the shot's prompt, save the picture as `shot03.png` in the pictures folder, and run `board.mjs` again.
- No AI image tool at all: draw or pose the boards in Storyboarder, Krita or Blender Grease Pencil, or run an open image model on your own graphics card (`guides/tools/storyboarder.md` lists them).
- Rough is fine at this stage. Spend credits on finished frames only after the animatic works.
- `board.mjs --style <slug>` prints a ready prompt per shot in `shots.md`.

### One grid, many panels

Faces, outfits and rooms drift when every panel is made apart. Make one grid picture of all the panels at once ("a 2x2 grid of four panels: ..."), then:

- `node scripts/panels.mjs cut grid.png --grid 2x2` cuts it into exact panels.
- `node scripts/panels.mjs paste grid.png --grid 2x2 --panel 3 --from new.png` replaces one failed panel without touching the others.
- `node scripts/panels.mjs page p1.png p2.png p3.png p4.png --layout 2x2 --gutter 12` lays finished panels out as a comic page or a board sheet.

For a manga look, a screentone template turns flat grey into dot patterns.

Built from: [ketle-man/comfyui-comic-creator](https://github.com/ketle-man/comfyui-comic-creator) (MIT), comic pages; [sepiablue-ai/ComfyUI-MossPanelDataset](https://github.com/sepiablue-ai/ComfyUI-MossPanelDataset) (MIT) and [ZenHG/ComfyUI-MOSS-Storyboard](https://github.com/ZenHG/ComfyUI-MOSS-Storyboard) (MIT), grids of panels; [ashukae/ComfyUI-MangaScreen](https://github.com/ashukae/ComfyUI-MangaScreen) (MIT), screentone; ideas only: [mdyjsg09-crypto/Niko-s-comic-maker](https://github.com/mdyjsg09-crypto/Niko-s-comic-maker) (non-commercial).

### Which picture is which scene: a numbered contact grid

A batch tool gives pictures back in its own order, and some fail. Before naming anything, lay every returned picture on one numbered grid (ffmpeg `tile=6x4`, or `panels.mjs page`). Put the grid next to the scene list, match each tile to its scene by what it shows, and write down the scenes with no tile. Make those again. Then rename the files `shot01.png`, `shot02.png`… in story order. Never guess the order from file dates.

### One picture to a keyframe sheet

Method rewritten from prompts collected in samuxbuilds/awesome-prompts (MIT; each prompt credited to its own author there). When you have one good still and need a short sequence from it, plan before you make panels:

1. **Read the picture.** List every subject (A, B, C) with what it wears or is made of, where it stands, which way it faces and what it does. Then the place, the light's direction and quality, and the time of day. Do not guess real names, places or brands.
2. **Pick 3 to 6 anchors** that never change: the palette, one signature prop, the key light, the weather, the grain.
3. **Write a 4-beat arc**, one line each: setup, build, turn, payoff, filling 10 to 20 s.
4. **List 9 to 12 keyframes.** Each gets its number, seconds, shot size, composition, one action, camera (height, angle, one small move), lens in mm with depth of field, and one sound line. Include one establishing wide, one close-up, one extreme close-up of a detail and one low or high power angle. Keep the axis and eyelines so the cuts match.
5. **Nothing new enters.** Only action, expression, framing and camera change. If the story needs a threat, show it off screen: a shadow, a sound, a reflection, a look.
6. **Make one grid** (3x3, or 4x3 for 12) with every frame labelled in the margin, never over the subject. Shallow depth of field in close-ups, deep in wides, one grade across all panels. Rebuild any weak panel alone from its text with `panels.mjs paste`.

### A whole scene in grey boxes (free, seconds)

One set, the same people, every shot's camera: `node scripts/previs.mjs example > scene.json`, edit it, then `node scripts/previs.mjs draw scene.json --out previs`. It draws each shot's first and last frame, a sheet, and a camera file per shot that `blockout.mjs` renders as a move in Blender. The board takes the pictures (`board.mjs script.txt board --pics previs`). It refuses a camera that jumps the line between two people, a cut too alike to read as a cut, somebody who is suddenly elsewhere, and a shot whose own subject is hidden; a crossing or a time jump on purpose says why (`"cross"`, `"because"`). Keep the file as `board/scene.json` and the watchdog checks it at the board stage.

### Grey-box key frames before any polish

- Screenshot 3 to 5 key frames of the plain blocked-out film. For each, ask: what is the one thing to look at, does it read from three metres away, and does it say the line? One hero plus at most three moving things per frame.
- Write the frame numbers that must pass on each shot card before building.
- Every brief names how dense the frame should be, a reference to match, and its quiet layer (a ground line, soft shadows, paper grain, a small idle motion). Fix the motion and the craft as separate passes.
- In narrated explainers, keep one or two hero objects through the whole film and change their state on each cue, instead of swapping in a fresh slide.
- A 30 s film is about 12 to 15 shots of 2 to 3 s. Budget the holds first: the open about a tenth, the hero moment about an eighth, the climb about 60%, the close about a seventh.

From huashu-design (MIT)

### A board a video model will read

From scenario-labs/skills (MIT). When the board itself goes to a video model, draw it light: thin pale pencil on bare paper, the place in two or three lines, arrows broad and pale. A photoreal board leaked its panel numbers into 6 of 8 shots, and a heavily drawn one turned its arrows into real arrows in shot; light boards leaked nothing in 93 chances. In the prompt, call the marks what they are rather than banning them: "the frame borders, panel numbers, captions and arrows are the director's planning guides drawn on paper; they are not objects in the scene and never appear in any frame." Add two or three approved stills as the look reference.

Check each panel twice before any clip: once for artifacts (melted fingers, warped dials), and once beside the character sheet, counting hands, fingers, wheels and blades, checking each part sits on its whole and each person is on their side. A score for the whole board hides bad panels. Fix a panel with the correction said positively ("both wheels the same rim, each inside its arch"), then check it again. Spend repairs on what carries into the video (marks, wrong sides, wrong order); a bent prop is usually redrawn by the video model anyway, so one repair, not three.

## Step 5. The animatic

Cut the boards to a scratch voice (your own phone recording is enough) and the music. Watch it three times:

1. **For story.** Does it make sense with the sound off? With eyes closed?
2. **For time.** Is any shot too short to read or so long you look away?
3. **For the turns.** Does a big picture change land on each headfake, reveal and beat of the music?

Fix it here. Changing a two-second box is free; changing a finished shot is not.

```sh
node scripts/render.mjs boards/animatic.html boards/animatic.mp4 --shape 9:16
node scripts/finish.mjs boards/animatic.mp4 boards/animatic-voice.mp4 --audio scratch.wav
```

## Notes pinned on a board

"The third one feels off" costs a round of questions. Let the maker click the place instead:

    node scripts/pick.mjs pins boards/board.html stills/03.png cut.mp4 --project <folder> --open yes

A local page opens with the boards, stills or clips; each click makes a numbered pin with a note, and on a clip the pin keeps the moment. Each note comes back with its pixel ("top right, 900,50 of 1000x500") and joins the project's review notes, so the stop is not approved while one is open (`notes.mjs`). Nothing leaves the computer.

## Comics and many-panel boards

From scenario-labs/skills (MIT).

- **Same blocks every panel.** The character, place and style blocks are pasted the same, byte for byte. A change that lasts (a scar, new clothes) means a new sheet, never a note added to one panel.
- **Never make a panel from the last panel.** Every panel starts from the sheets.
- **Ask for the whole page** when the story reads as pages; a panel at a time for a webtoon or anything to be animated.
- **Fix the clause, not the history.** Rewrite the line that failed; never add a list of past corrections. Two failed rewrites: write the fault down and move on.
- **Proof first:** proofs at the middle quality (about a tenth of the price), then a fresh final. Never edit a proof into a final.
- **A page holds** 3 to 5 panels, one dominant panel, and a grid that changes from page to page.
- **Clear pages:** 40 to 70 words a page (under 25 explains nothing, over 90 shrinks the lettering), 15 words or fewer a balloon, 2 balloons or fewer a panel, captions in fewer than half the panels. Cover the art: do the words still make sense? Cover the words: does the art?
- **Plain twin test:** make the same page from a plain prompt. Yours must differ at a glance in at least 4 of line, palette, value, composition, surface and acting.
- **Caps:** at most 4 top-quality tries a page. Capped runs dropped from 3.9 tries a page to 0.6, and from 199 to 43 minutes.
- **Review in three piles:** obvious faults, worth a look, small. Mark hands, grip, gaze, counts and scale as pass, fail or cannot tell.
- **For print:** a page count in multiples of 4, nothing important across the fold, a checksum list of every page, a full-quality and a light PDF.
- **Board sheets:** size the sheet so its smallest caption can still be read. A 1920 px board left captions about 10 px tall.

## No slop in boards

- **Every board shows an idea the words do not.** A box that only shows the narrator saying the line, or the line written on screen, is a wasted shot.
- **Not every shot pushes in.** Mix still shots, moves and sizes. Some shots should be wide.
- **No floating heads.** People stand on something, in a place, with light from a source.
- **Things leave the frame.** Not everything sits in the centre and waits to be looked at.
- **Vary the length.** The same 2 seconds per shot from start to end feels machine-made.

## Check before you shoot or animate

1. Is every line of the script covered by a shot?
2. Does each shot have a size, angle and move, and a reason for the move?
3. Does the size change between shots that cut together?
4. Is the place shown before we go close?
5. Are the line, screen direction and eyelines kept?
6. Does every SEE add to its HEAR?
7. Does the animatic fit the length, and land the turns on time?
8. Is there one shot you are proud of? If not, find it before going on.

## Levels

- **First video:** a shot list, one line per shot, timed by the words.
- **Getting good:** drawn boards in the real frame shape, joined by the rules above, and an animatic with a scratch voice.
- **Pro:** beat boards for the look, a full animatic with music and sound, light boarded, and every paid shot approved from its board first.

**For Obsidian:** `board.mjs script.txt <folder> --canvas` also writes `board.canvas` (JSON Canvas, an open format): the shots left to right, each picture above its lines, linked in order, to browse beside the maker's own notes. Idea from [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills) (MIT).
