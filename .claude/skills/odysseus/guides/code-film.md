# A film written as code by a model

Some short films are not filmed, drawn or generated as video. A code model writes the whole film as one HTML page (Canvas, SVG, three.js or WebGL), and the page is recorded to a video. The results are sharp, exact and cheap, and text and numbers come out right. Use this route for motion graphics, kinetic type, logo reels, data and recipe explainers, product headers, sand-art or mosaic stories, and loops. Do not use it for real people or real places.

```
node scripts/make.mjs --code script.txt --style <slug> --shape 9:16 --bpm 120 --out code-prompt.md
```

This writes one prompt from a board script. Each SEE/HEAR/TEXT block becomes a scene with its own times. With `--bpm`, every scene is rounded to whole bars. Fill in each `[YOU: ...]` and paste the prompt to the model in one go. Then record the page frame by frame (HyperFrames, `guides/tools/hyperframes.md`, or a browser recording), and edit, add sound and finish it like any other shot.

<!-- contents -->
**Contents:** What the good ones have in common · The working loop · Set the project up once · Recording without surprises · A film from a real page · Keep the hand edits · Tested · Particles · Blur, charts and trails · Spring motion · A bar-chart race · Free icon sets · Scenes that earn their time · Voice takes and script lint · Blender films with several agents · Things that fall, bounce and stack · A story in text messages · Other ways to deliver a code film · Kinetic type that moves · Letters that move on their own · Fits with the rest of the road
<!-- /contents -->

## What the good ones have in common

This list comes from reading the 703 prompts collected in [awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos) (MIT, December 2026):

- Each prompt is tagged with the tools it uses. Canvas is the most common (267), then SVG (183), three.js (131), shaders (92) and GSAP (86).
- The middle prompt is only about 220 characters long. Short prompts went viral, but the remakes that held up came from the long ones.

| Pattern | What it does | How `--code` writes it |
|---|---|---|
| **One file, one clock** | One HTML file, no outside files, every frame drawn from time t with seeded random numbers, so the film can be recorded frame by frame and comes out the same every time | First paragraph |
| **One material** | Everything is made of one thing (tiles that lift and click back, paper, ink, sand), the figures included. This is the strongest single idea in the collection | `[YOU: the one material]` |
| **Readable figures** | The material marks a figure, it does not replace its shape: a gun built only of letters read as "Gn" in our own test, the same gun as a solid silhouette with GUN cut into it read at once | Sentence after the material |
| **One idea per scene** | Each scene is one strong visual idea, not a pile of effects. This is what makes a film feel designed rather than "AI" | `[YOU: one visual idea]` per scene |
| **One continuous take** | Each scene is made out of the one before: a shape grows, a mask wipes, a mark becomes the next object. No crossfades | Each scene after the first |
| **A design system** | Two typefaces at most, a small palette, one grid, all taken from the style | From the style's prompt |
| **Cut to the music** | The tempo is given, scenes are whole bars long, and big changes land on the downbeat and the drop | `--bpm` |
| **Exact text** | Words and numbers are typed in, never invented | From TEXT: lines |
| **Decide, then report** | The model makes its own choices without asking, then lists them and shows a strip of frames | The last paragraph |

## The working loop

How to work while a film is made in code, as opposed to what the film should look like. From make-the-film (JamesDimachkie, Apache-2.0), whose short loop beat a 36,000-word skill in blind tests.

1. **Pick a subject where things happen.** Things that act, react and change one another, not one object turning under nice light. If nothing causes anything, find another subject before writing code.
2. **Say the film in two sentences**, "this happens, so that happens", and get a first frame on screen within minutes. Look at it before building on it.
3. **Test your biggest doubt first**, cheaply: the riskiest look, the moment two things touch, the hardest change between scenes. Change the plan from what the test shows (the pilot rule in `guides/lab.md`).
4. **Get a workprint early**: the whole film running end to end with its sound on the same clock, at any quality. Keep it and compare later passes with it (`guides/audit.md`, "Keep the first workprint").
5. **Look, name, change**: the frames where films break, looked at on purpose, then the cause fixed, not the symptom (`guides/audit.md`).
6. **Deliver what you saw**: the exported file measured and looked at, never the project (`scripts/delivercheck.mjs`).

**What you give the model shows up in the film.** In make-the-film's tests, starter code given to the model copied itself into all ten films that saw it and none of the nine that did not, and films built inside a video framework were weaker than ones written from scratch. So for a film written as code, hand the model the brief, the style and the loop above, not a finished film to adapt, unless that film is the template the maker chose (`guides/footage.md`, "The maker's editing style, kept").

## Set the project up once

A code film, a game or a site is a code project: before the first scene, an optional read-only pass can suggest the helpers worth having for that folder. Anthropic's **claude-code-setup** plugin (Apache-2.0) scans the folder and names the top one or two hooks (format on save, block secrets), skills, MCP servers, subagents (a reviewer) and slash commands. It changes nothing.

1. Only with the maker's yes, install it once: `claude plugin install claude-code-setup@claude-plugins-official`.
2. In the project folder ask: "recommend automations for this project".
3. Show the list in plain words; the maker picks. Add only what they pick, and never a hook that turns off a check or approves prompts on its own (`guides/permissions.md`).

`node scripts/advise.mjs --pipeline code` lists it among the tools for a code project.

## Recording without surprises

- The page sets a ready flag on its first drawn frame, and only after the fonts are ready. The recorder waits for that flag, jumps to time 0, then records.
- While recording, looping is off and the last frame is drawn at the full length minus a millisecond. The ending holds; it does not fade.
- Warm the page up in one browser context and record in a fresh one. Trimming with ffmpeg afterwards only cuts about 0.3 s.
- Anything that is not the film (progress bars, counters, replay buttons) gets a class the recorder hides before the page loads. Never draw a fake video player inside the frame. Test each element: is it part of the scene? If not, hide it or delete it.
- Animate transforms, never width, top, margins, font size or letter spacing: those snap to whole pixels and jitter by 1 px.
- To enlarge text sharply, use CSS zoom, not a scale transform.
- A 3D tilt flattens silently when any layer between the camera and the object has overflow hidden, a filter, opacity under 1 or a clip path.
- Build the world at least 8% wider than the largest pan.
- Measure text only after the fonts are ready and one animation frame has passed.
- Symbols like ⌘ ⏎ ␣ are often missing from the font. Draw key caps as boxes instead.
- No blank gap over 0.3 s between scenes.
- Give temp folders the time and process id in their names, and run batch renders one at a time (two at most).
- Check frame 0 and the last frame of every render.
- **Every frame from t alone.** Before the full render, `node scripts/purecheck.mjs film.html` plays the film in order, then jumps cold to the same frames and fails when one differs. A page that keeps a counter, moves a list a step per draw or reads the clock looks right played once, and breaks when a render restarts in pieces or one range is fixed. Idea from raea's frame-pure check.

From huashu-design (MIT)

- **Keep a list of every drawn word.** Draw all text through one helper that registers each piece: its box after the camera moves it, its opacity and its role (title, label, caption, stamp). The list can be asked for at any time t, so a check can find words on words, words off the edge and words shown before they are said without reading pixels. From explainer-video (MIT).

## A film from a real page

For a product, an app or a site, the page itself is the best material: nothing redrawn looks as true.

1. **Fill it with made-up data.** No real customer's name, email or number is ever filmed.
2. **Capture it:** `node scripts/pageshots.mjs http://localhost:3000 --out shots --pick ".card,#cta"` writes the whole page at twice its size, each card or button cut out with nothing behind it, the same page with those places empty, and `layout.json` with where each one sits.
3. **Move over it.** Put `page.png` in a box at page size and move the box, not the page: `zoom: z` (CSS zoom, not scale), then `translate(960/z - x, 540/z - y)` to bring page point x, y to the centre of a 1920x1080 frame, tilt with `rotateX` and `rotateY` round that point, perspective about 1400. Ease with (0.33, 0, 0.15, 1).
4. **Fly pieces into their own slots:** `empty.png` underneath, the cut-outs on top, each landing on its x and y from `layout.json`.
5. **Pace:** the main action gets 3 s or more, anything to be read stays 1 s or more, and the frame rests 0.5 s after a batch lands.
6. **Soft text in a close-up** means too few pixels: capture again with `--scale 4`. Never hide it with blur.

Moves made for pages: `camera.mjs --shot list`, group interface (page-skim, deck-deal, type-and-filter, theme-sweep, strip-away and others).

**Can it be read?** `node scripts/textfit.mjs film.html --ignore ".caption"` steps through the film and refuses words that leave before they can be read, run off the frame or are cut by their own box. It also refuses words under 3 to 1 against the flat colour behind them (4.5 to 1 under 24 px), and `--size 9:16,16:9` checks every shape in one run. `render.mjs` runs the contrast part by itself before a film is drawn and names it in its output (`--contrast off` for a watermark meant to be faint). Words over a picture or with an outline are counted as not measured: look at those.

From video-shotcraft (Apache-2.0) and motionforge (MIT), in our own words.

### Using the page on camera

A product film shows it working, not only its front page. Write what a person would do, one step a line, and `pageshots.mjs walk` does it, checks it and photographs each state:

    node scripts/pageshots.mjs walk http://localhost:3000 --steps steps.txt --out walk

    type #search "lantern"
    click "Search"
    expect "3 results"
    scroll 600
    shot results

Each click, word or key must change something on the page, and each `expect` must come true within 5 seconds, or it stops with the step's number and a picture of the page as it was: a film never shows a dead button. `walk.json` holds the point of each click, for the camera to move to. A button covered by something else is refused, because a person could not press it.

## Keep the hand edits

When the maker changes a colour or a line in `film.html` and the film is then made again, the change must survive. `film.mjs` and `scene.mjs` write through `scripts/handkeep.mjs`: edits made by hand since the last version are merged into the new one. When both changed the same line, nothing is written over; both sides are quoted for the maker to choose, and the new version waits beside it as `film.new.html`. For a file an agent writes itself:

    node scripts/handkeep.mjs write film.html --from film.draft.html
    node scripts/handkeep.mjs show film.html

## Tested

A 16 s, 9:16 film about Chekhov's gun (kinetic type, 120 BPM) went from script to a clean frame audit in one sitting: `make.mjs --code` wrote the prompt, the film was one HTML file drawn from render(t), and a Playwright script recorded it frame by frame into an MP4. Three faults the test found are fixed in the writer: [PLANT]/[PAYOFF] marks leaked into the voice lines and padded the timing, thin library styles gave an empty design system (it now adds the palette measured from the style's picture, its signature move and its avoid list), and a figure made only of the material did not read (the readable-figures rule). The delivery gate then caught dead holds (half a second with nothing moving), so the prompt now asks for movement on every beat. Check a strip of frames before the full recording: that is where all three showed.

## Particles

Sparks, smoke, fire, dust, snow, rain, confetti and magic trails come from Proton, bundled in `vendor/proton` (MIT). Copy `proton.web.min.js` and `particles.js` beside film.html. `Particles(build, { width, height, seed, fps })` runs Proton on a fixed step with a seeded random and replays from 0 when a frame is asked out of order, so the same t always gives the same picture: preview, render and a cold seek agree. Draw the particles last, over the frame: `ctx.drawImage(sparks.at(t), 0, 0)`. The usage and a full emitter are at the top of `particles.js`.

- One `Particles` per effect; a burst that starts mid-film is its own `Particles`, asked only while it is on screen, with t counted from its start.
- Keep the counts honest: a few hundred particles at 60 steps a second replays fast; thousands replayed from 0 on every cold frame are slow. Render in order and only seeks pay the replay.
- Never Math.random or the clock in the build function outside Proton: the seed only covers what runs inside it.

## Blur, charts and trails

From every-frame-is-code (kiselas, MIT); `vendor/every-frame-is-code/studio.js` is bundled (5 KB, no dependencies).

- **Blur by speed, never across a cut.** `render.mjs --blur 8` averages 8 drawings for every frame of the film. For one fast layer inside a still frame, use `Studio.blur(w, h)` in the page instead: it takes more samples the faster the layer moves (`speed` in px a second) and clips them to the shot's `start` and `end`, so the frame before a cut never smears into the next shot.
- **Check the chart you drew, not only its numbers.** `datastory.mjs` checks what the words claim. `Studio.check([{ id, type: 'bars', values, marks }])` checks the drawing itself: bars measured from one baseline, a circle's area (not its radius) following its value, line points on the axis, pie angles as shares of the total. Run it in the page, or in Node with `require`, and fail the film on any `ok: false`.
- **Trails come from past times.** A trail, ghost or echo is the object drawn again at `t - k*dt` with falling opacity, never painted over the last frame. Painting over the last frame breaks `purecheck.mjs` and every restart in pieces.

## Spring motion

`K.spring(start, { bounce, seconds })` in `kit.js` goes from 0 to 1 the way a real spring does: past the target, back, then still. It is the exact answer of a damped spring worked out from the time alone, so any frame can be drawn by itself and a render matches the preview. `bounce` 0 lands with no overshoot, 0.35 (the default) gives a light one, above 0.6 wobbles; `seconds` is the length of one swing. Use it for things with weight arriving: a card dropping in, a number landing, a title popping. Keep `K.prog` for moves that should not bounce (a camera, a line drawing on).

Built from: the idea of skevy/wobble (MIT), a closed-form spring; the formula is the textbook damped oscillator, written fresh.

## A bar-chart race

`node scripts/datastory.mjs race data.csv --top 8 --title "..."` turns a CSV with one row per name per date (name, date, value) into a film page; `render.mjs race.html race.mp4 --shape 9:16` records it. Two bars change places around the moment their values cross, the leader takes the accent colour, a name with no row at a date is filled between its neighbours. Refused: fewer than two dates, a value that is not a number. Check the numbers the voice says with `datastory.mjs data.csv --claims`. Free, no packages. Ideas from racing-bars (hatemhosny, MIT) and sjvisualizer (SjoerdTilmans, MIT), written fresh.

## Free icon sets

For labels, lists and lower thirds in a code film (all MIT; none is tried here yet; keep the licence file with the film): animateicons and line-md (animated), morphicons (one icon morphing into another), keyline-icons and coolicons (static sets), lobehub fluent-emoji (3D and animated emoji; the emoji art is Microsoft's, MIT). One set per film, so stroke width and corners match.

## Scenes that earn their time

From cinecode (sarpstar, MIT), ideas in our words.

- **The camera moving is not a scene.** A pan or a push over a set where nothing else changes passes the motion checks but bores the viewer. On the frame strip, ask of each scene: with the camera move taken away, what still changes? If nothing does, give the scene an action or cut it.
- **Loudness scene by scene.** Beside the whole-film number (`soundcheck.mjs`), compare each scene's loudness and its 2 to 5 kHz energy with the median scene: one scene much louder or harsher than the rest stands out even when the film as a whole measures -14 LUFS.
- **Something moves in the first 2 seconds.** The opening is where viewers leave. A still first frame held for 2 s fails, whatever the voice says.
- **Restarts never mix old and new pieces.** `render.mjs --parts` stamps the parts folder with the page, the files beside it and the settings; when any of them changes, the old pieces go to `old-<stamp>/` and are rendered again.

## Voice takes and script lint

From cinematic-skill (Moh4696, MIT), ideas in our words.

- **Record a section in one take, then split it.** One voice call per line gives each line its own pace and pitch; one call per section keeps the delivery even. Split the take at the pauses (`ffmpeg -af silencedetect`), choosing the cuts in script order by each line's share of the letters, and flag any line spoken more than 35% faster or slower than the median.
- **Lint the narration before it is voiced:** story time never runs backwards after the cold open (unless the script marks a flashback); numbers are written as words ("nineteen oh three", not 1903); a phrase typed on screen is not also read out word for word; no line over 22 words.
- **Hits keyed to words, not seconds.** Every on-screen hit points at the spoken word it lands on (its time read from the word timings), so a new voice moves every hit with it.
- **Workers from memory.** A browser render worker needs about 0.6 GB at 720p and 2 GB at 4K, encoder included: run as many as the free memory allows, at most one per two cores. At 2000 px wide and above, x264 with `-rc-lookahead 10 -threads 2` keeps each worker's memory down.

## Blender films with several agents

From escapement (Leonxlnx, MIT; a 36 s short made by Claude Code driving Blender headless), ideas in our words. Its sounds are not in the repo and some of them may not be passed on.

- **One render at a time on the graphics card.** Building scenes can overlap; rendering cannot. Two Blender renders on one card can crash the machine. Before a render, wait for any other render to finish (`watch.mjs` lists what is running), and never start a second one beside it.
- **Write the hand-off at every cut before the agents start.** When different agents build neighbouring shots, write what the frame looks like on both sides of each cut first ("six spokes, clockwise, 95% of the frame height, the last 12 frames full of dust"), and give it to both agents. Checking a match cut after the render costs a render.
- **Handles and cues relative to the shot.** Render 6 extra frames on each side of every shot so the cut can move, and store each sound cue as seconds from its shot's start, so the sound follows any retrim.
- **Exposure on every still.** Beside the mid-grey check (`bkit.mjs`), refuse a still with large clipped whites, lifted blacks, a flat contrast range or saturation far from the look's.

## Things that fall, bounce and stack

Coins into a jar, dominoes, a tower knocked over, letters dropping into a heap: hand-timed falls look weightless. `node scripts/bodies.mjs demo` writes a small world to edit (circles and boxes, a floor, ramps, a start speed, "at" to let go later, "repeat" for a pour), and `bodies.mjs bake world.json` works the moves out once and writes `tracks.json` (every body on every frame), `cues.json` (what hit what, when and how hard, for the sound) and a film page to look at. The same world always bakes to the same moves, so every render agrees. It refuses a body that leaves the picture by accident, starts inside another, or is still moving at the cut. In your own page draw your art at the baked `[x, y, angle]`. For 3D, Blender's own physics (`guides/blender.md`).

- **"metre" sets the size.** 200 pixels to a metre makes a 100-pixel box half a metre tall. Falls look slow when the thing is meant to be small and the number is too low: raise it.
- **Cut on the hit, not after it.** The loudest cue is the beat; put the word or the cut there.

## A story in text messages

`node scripts/textstory.mjs new <folder>` writes a chat as plain lines (THEM, ME, typing dots, a reply typed and deleted, Read, a buzz); `textstory.mjs make chat.txt` turns it into a film page with a sound cue per message, timed so each bubble can be read. It refuses a slow start, a bubble too long to be a text, one side talking six times in a row, and any real-looking number, email or link. The phone is our own plain one: no real app's name, colours or sounds.

- **The dots are the suspense.** The longest wait goes before the line that turns the story, and nowhere else.
- **What is deleted says more than what is sent.** One deleted reply per story.
- **Open on their message,** in the middle of things; the contact's name does the introduction.

## Other ways to deliver a code film

A viewer who can pause, click and choose inside the video: [liqvid](https://github.com/liqvidjs/liqvid) (MIT, free) publishes an interactive web page instead of an mp4. Very long code films rendered faster in Rust: [fframes](https://github.com/dmtrKovalenko/fframes) (MIT, free; its own page format, so the film is written for it from the start). MP4 made inside the browser with no ffmpeg: [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT, free; its author now points to Mediabunny).

## Kinetic type that moves

From scenario-labs/skills (MIT).

- **Motion lines:** 40% or less of frames still, no still longer than 0.6 s, median motion at least 2.5 px a frame. A strong reference ran 16% still at 5.3 px a frame and 9.1 cuts per 10 s.
- **Cuts speed up into a turn:** 1, 1, 1, ½, ½, ¼ beat. Transitions are moves, not fades. Swap the ground colour when the phrase changes.
- **A word not yet true is drawn in outline,** and fills in when it becomes true.
- **Music:** ask for two takes about 15 s longer than the film. Beat finders often read about 0.1 s early; check by ear.
- **Encode:** H.264 level 5.2 at 4K, 4.2 at 1080p (6.0 will not play on some Macs). Never cut the end with `-shortest`; trim to the planned length.

## Letters that move on their own

`K.letters(text, x, y, { size, font, color, align }, (i, n, ch) => ({ dx, dy, rot, scale, alpha }))` in `kit.js` draws a title one letter at a time, each with its own move, while every letter sits exactly where the whole word would put it: kerned pairs (AV, To) keep their gap and an accent stays on its letter. Splitting a word into letters by adding up their widths loses that, and the settled title jumps when it is swapped for the real text.

- Stagger with the letter's number: `K.spring(start + i * 0.05)` for a drop-in, `K.prog` for a fade. Spaces keep their gap and are not counted.
- The call returns each letter's place and width, for an underline or a highlight that follows the type.
- Keep it to the hook or one title: a whole script letter by letter is a karaoke video.

Built from: the idea of [dimicx/griffo](https://github.com/dimicx/griffo) (MIT); written fresh for the canvas.

## Fits with the rest of the road

- The script and its story rules come first (`guides/script.md`). A code film still needs its set-ups and payoffs.
- The look is a style from the library. Its palette and marks become the design system.
- The recorded file goes through the same gates as any other clip: `framegate.mjs audit`, then the edit, sound and finish stages.
- Borrow the patterns, never a creator's prompt, brand or film (`guides/rights.md`).
