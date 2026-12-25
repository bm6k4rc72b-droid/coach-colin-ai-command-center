# VFX guide

Visual effects are anything added to the picture after it was shot or drawn: a sign removed, a sky replaced, a label that sticks to a moving object, snow, a glow, a screen put into a phone, a whole creature. A viewer should notice what the effect shows, not the effect itself, and an effect earns its place only when the story needs it. This guide covers what to use, how to make it sit in the shot, and how to plan it, at three levels.

```sh
node scripts/finish.mjs film.mp4 out.mp4 --finish grain        # a finish over the whole film: grain, film, print, vhs, crt, glow, pixel...
node scripts/finish.mjs film.mp4 out.mp4 --finish tape --wear 0.8 --crt yes   # a worn home tape, made by running the picture through a one-wire TV signal (slow: about 9 frames a second at 1080x1920)
node scripts/art.mjs triangles photo.jpg --points 2500 --out art.svg          # a photo as flat triangles (stipple: as dots); SVG and PNG, for a title card, a cover or a transition plate
node scripts/grade.mjs --check comp.mp4                         # the effect shot must match the shots around it
node scripts/grade.mjs comp.mp4 comp-matched.mp4 --match plate.mp4
```

<!-- contents -->
**Contents:** First question: does the story need it? · The kinds of effect · Making an effect sit in the shot · Effects in code-made films · Music you can see · Effects from AI tools · Planning effects · Game effects · No slop in effects · Check before export · Levels · Diagrams
<!-- /contents -->

## First question: does the story need it?

| An effect is right when | An effect is wrong when |
|---|---|
| It shows something the camera could not (inside a body, a past city, a thought) | It decorates a shot that already works |
| It removes something that breaks the spell (a microphone, a crew reflection, a logo you cannot show) | It is there because the preset was there |
| It points at the one thing to look at (a label, an arrow, a circle) | It points at everything at once |
| It sells a moment the script built up to | It happens on every cut |

## The kinds of effect

| Kind | Examples | Where it is done | Level |
|---|---|---|---|
| Clean-up | Remove a wire, a mark, a sign, a boom; fix a blink; steady a shaky shot | Any editor; paint and patch, AI remove tools | First video |
| Speed | Speed ramp, slow motion, freeze frame, reverse | Any editor | First video |
| Text in the world | A label stuck to a moving object, a title on a wall | Tracking in the editor or compositor | Getting good |
| Screen insert | A phone or monitor showing your app | Corner-pin tracking | Getting good |
| Keying | Green or blue screen behind a person | Keyer, then edges, spill, light | Getting good |
| Sky and set | A new sky, a sign in a street, an extended building | Mask, track, matte painting | Getting good |
| Atmosphere | Dust, rain, snow, smoke, fog, sparks, embers | Particles, stock elements on black, or drawn in code | Getting good |
| Light | Glow, lens flare, light rays, a muzzle flash, a lamp flicker | Compositor, or `finish.mjs --finish glow` | Getting good |
| Graphics | Arrows, maps, callouts, diagrams over the shot | Motion graphics tools, or code (`kit.js`) | Getting good |
| 3D in the shot | An object, a creature, a vehicle in real footage | Camera tracking plus 3D (Blender), lit to match | Pro |
| AI inserts | A shot made by an image or video model, an AI-filled background | A model, then grade and match | Any, with care |
| Screen finish | Film grain, print, VHS, CRT, pixel | `finish.mjs --finish <name>` | First video |

## Making an effect sit in the shot

An effect looks fake when one of these does not match the plate (the shot it goes into). Check all eight, in this order:

1. **Perspective and scale.** The horizon, the vanishing lines and the size of things agree. A person added to a street is as tall as the people already in it at that distance.
2. **Light direction.** The added thing is lit from the same side, as hard or as soft, as the plate. This is the first thing the eye catches.
3. **Shadows and contact.** Everything that touches the ground has a dark contact shadow where it meets it, and a cast shadow the same direction and softness as the others.
4. **Colour and levels.** Its blacks are as black as the plate's blacks, its brightest point no brighter than the plate's, its colour cast the same. Use `grade.mjs --match`.
5. **Focus and depth.** As sharp or as soft as things at the same distance. Far things are hazier and lower in contrast (atmosphere). A finished picture gets real lens blur, or a focus pull from one thing to another, with `node scripts/focus.mjs blur|pull` (a grey depth picture, or a cut-out of the subject).
6. **Motion and blur.** It moves with the camera (tracked, never floating), and it has the same motion blur as the plate at the same speed.
7. **Grain and noise.** Clean computer pixels on a grainy shot stand out at once. Add matching grain over the effect, or over the whole frame.
8. **Edges.** No bright or dark halo, no green fringe from a key, no razor edge on hair. Soften the edge a pixel and let the background light wrap around it.

### Keying a green screen

- Light the screen evenly and the person apart from it; keep them two metres or more in front so no green light spills on them.
- No green clothes, no shiny jewellery, and a faster shutter for less motion blur on hands and hair.
- Shoot a frame of the empty screen, and a photo of the real background's light if you know it.
- After the key: fix the edges, take out the green spill, then light and grade the person to the new background.
- **Generated subjects for keying** (from scenario-labs/skills, MIT): make them on a flat colour that appears nowhere on the subject (#FF00FF when the subject has green; name the colour as banned from the subject in the prompt). A cut-out's alpha can stop at 254 and leave a faint halo: check it over black and white. A WebM with alpha needs `-c:v libvpx-vp9` before `-i`, or the alpha is lost.
- **Check the matte on moving frames,** not only a still: hair and motion blur fail first. A mask has exactly the source's frame count; make it again after any re-cut.

### Tracking

- Track something with high contrast that stays in view (a corner, a mark). Put small marks on a plain wall or phone screen while shooting if you plan an insert.
- Check the track by playing it, not by looking at one frame. A label that slides even a little looks broken.

## Effects in code-made films

A code film draws its own effects, and they should be made of the same marks as the style:

- **Atmosphere** from the kit's `hash`: each snowflake, spark or dust speck is placed and moved by a number, so every render is the same. The `anime.html` example's snow is a short loop.
- **Glow** with `globalCompositeOperation = 'lighter'`, on lamps and screens only, never on everything.
- **Weather and light** belong in the palette and the drawing: draw a storm with darker paper and slanted marks rather than a blur filter over the frame.
- **Screen finish** at the end with `finish.mjs --finish` (grain, paper, print, film, mono, silent, vhs, crt, pixel, glow): the one place a filter on the whole film is right, because it imitates the medium.

### Pixel effects that hit (fire, magic, impacts)

From pixelfx by Patch (MIT); its method and toolkit come from Hugo Duprez's Sprite Fusion effects (MIT). Ready-made effects: `guides/tools/pixelfx.md`.

- **Two layers.** Draw the pixels on one layer and the glow on a second, added on top. Hot things look hot because of the glow layer, not because the pixels are white. Glow baked into a sprite sheet reads right only over dark scenes; on a bright scene, recolour the effect or keep it on a dark layer.
- **Lines and light, not fills.** Build with 1 px rims, rings, trails and sparks. White only for the hottest core, tinted middles, deep colour only in shadow. A big flat area of saturated colour is almost always wrong.
- **Light everywhere.** A big soft pool at low strength, a tight hot one at the core, a light on every spark, and lights that flare at the moment of impact and die away.
- **Smoke is see-through.** Soft discs, lit on top, swelling and thinning. Never a dithered checkerboard.
- **Real motion.** Sparks stretch with speed, fall and bounce. Debris tumbles, bounces and settles. Fire rises and cools into smoke. Landings kick up dust. Fast burst, slow drift.
- **Phases.** Charge (things gather in), release (one or two all-white frames, a flare, a burst), spread, hold (glints, embers), break, then a long fade. Vary every particle's size, speed, delay and life.
- **Depth.** A ring on the floor is a flat ellipse; its far half goes behind the character, its near half in front. Back rows are dimmer.
- **Timing.** Big effects linger 2 to 4 s while smoke clears. Hits are snappy, 0.3 to 0.8 s, but still follow through.
- **Recolour, don't redraw.** Give each effect one palette ramp, dark to bright. A blue fire is the same effect with an ice ramp.
- **Simulated effects step on a fixed clock** (120 a second or finer), never the render's frame time, so sparks fall the same in a preview and the final render.

| You see | Fix |
|---|---|
| Mush at 1x | Fewer colours, a clear silhouette, one focal point, bigger shapes |
| Lone noise pixels inside shapes | Less noise; none on small shapes |
| Floaty, no punch | Fast in, slow out; a 1 to 2 frame white frame; shorter overall |
| Stiff, mechanical | Vary every particle; add sparks, smoke or debris that follow the same force |
| Washed out | Less glow (strength 0.2 to 0.5); darker edge steps |
| Flat | Light from one side: brighter top-left, darker bottom-right, a darker step at the base |
| Smooth vector look | Hard colour steps; softness only in glow and smoke |
| Pops off at the end | Let it shrink, dither out or fall away before the last frame |

Make three to five genuinely different drafts when the direction is open, and fix the worst thing for at least three rounds. Judge motion from consecutive frames, not a sampled contact sheet: motion bugs hide between samples. The flash frames and hit shakes are planned moments: log each in `planned.mjs` so the frame checks pass them.
## Music you can see

Pictures that move with the music, from the song itself, free and offline (`scripts/viz.mjs`, needs ffmpeg):

- **Data for any film:** `node scripts/viz.mjs data song.wav --fps 30 --bands 8` writes the song's loudness, its frequency bands and its hits for each frame of the film, scaled 0 to 1. A code film (Remotion, HyperFrames, three.js) or a Blender script reads `frames[i]` for frame i: scale a shape by `level`, light bars by `bands`, drop an object or flash on `hit` (the list of hits is in `onsets`, in seconds).
- **A ready visualiser:** `node scripts/viz.mjs video song.wav --style bars --size 1080x1920` (bars, wave, spectrum or circle) for a lyric video, a podcast clip or a music Short.
- **Falling notes:** `node scripts/viz.mjs piano song.mid --audio song.wav` draws a keyboard with the notes falling onto it, from any MIDI file (`compose.mjs` makes one, `compose.mjs hear` turns a hummed line into one).
- **Notes as keyframes:** `node scripts/viz.mjs keys song.mid --fps 24` lists every note with its start and end frame. In Blender, name an object after each note (C4, G4, kick) and key it down at `frame_on` and up at `frame_off`: piano keys, drum pads, marbles that hit a bar on the note.
- **Bigger tools, by hand:** TouchDesigner (an MCP server lets an assistant build its networks), TiXL, MilkDrop or projectM presets, and Astrofox are routes for live or heavy visuals; feed them the same song and the `data` file.
- **Check:** watch it once with sound. A hit that flashes a frame late reads as wrong; move it, never the music.

Built from: [astrofox-io/astrofox](https://github.com/astrofox-io/astrofox), [8beeeaaat/touchdesigner-mcp](https://github.com/8beeeaaat/touchdesigner-mcp), [Pantani/tdmcp](https://github.com/Pantani/tdmcp), [SyanChen7/dancing-notes](https://github.com/SyanChen7/dancing-notes), [AndrewB330/MusicMarbles](https://github.com/AndrewB330/MusicMarbles), [dylanroscover/Embody](https://github.com/dylanroscover/Embody), [tixl3d/tixl](https://github.com/tixl3d/tixl), [kaganin/iwrzwr-visual-archive](https://github.com/kaganin/iwrzwr-visual-archive), [ruvnet/musica](https://github.com/ruvnet/musica), [mrsarac/ff-unmute](https://github.com/mrsarac/ff-unmute), [CaYatur/SoundVisualizer](https://github.com/CaYatur/SoundVisualizer), [kajukabla/3d-life-sim](https://github.com/kajukabla/3d-life-sim), [frank890417/WebToe](https://github.com/frank890417/WebToe) (MIT); [nolangz/3D-Chladni](https://github.com/nolangz/3D-Chladni) (Apache-2.0); ideas only: [PolyMeilex/Neothesia](https://github.com/PolyMeilex/Neothesia), [okdalto/siljangnim](https://github.com/okdalto/siljangnim), [Picorims/wav2bar](https://github.com/Picorims/wav2bar), [jamesa08/MIDIAnimator](https://github.com/jamesa08/MIDIAnimator), [Cornerback24/Blender-NLA-Midi-Copier](https://github.com/Cornerback24/Blender-NLA-Midi-Copier) (GPL-3.0), [luoyily/Trifle](https://github.com/luoyily/Trifle) (AGPL-3.0), [Picorims/wav2bar-reborn](https://github.com/Picorims/wav2bar-reborn) (MPL-2.0), [10291124jcjc-dotcom/guiji-marble-video](https://github.com/10291124jcjc-dotcom/guiji-marble-video), [milkdrop2077/MilkDrop3](https://github.com/milkdrop2077/MilkDrop3), [n1m21n/Infinite](https://github.com/n1m21n/Infinite) (no clear licence).
- **An audiogram for a podcast with no picture:** `node scripts/viz.mjs lanes host.wav guest.wav --names "Host,Guest"` draws one waveform lane per voice file (1 to 4), each in its own colour, with the voices mixed as the sound; the lanes sit in the middle so word-by-word captions (`captions.mjs`) fit underneath. Each voice needs its own file: a recording with both voices on one track is split first (`guides/sound.md`). Idea from the audiogram in glebis/claude-skills (MIT), written fresh.

## Effects from AI tools

**Upscaling** on the maker's own card: `local.mjs upscale`, last, on the finished cut, refused if a frame is lost, blended or the face drifts (`guides/local-ai.md`, "Upscale last"). The detail is invented, so never on archive shown as real.

- **Remove and fill** (an object, a sign, a person in the background): check every frame, AI fills shimmer and change between frames.
- **AI video shots** inserted into real footage: match grade, grain and frame rate (`finish.mjs` steps them to the style's rate), and keep them short. Note what the model did wrong and fix it before showing anyone.
- **Upscaling and frame interpolation** cannot add real detail; they invent it. Interpolation is off by default and made only on request, with a reason (guides/pins.md; `fit.mjs smooth`). Do not use them on faces you need to trust, or on archive footage you present as real.
- Say so where the platform asks when a realistic shot was made or changed by AI.

## Planning effects

1. Mark every effect in the storyboard's shot list (`board.mjs` makes the list): what it is and why.
2. Shoot for the effect: a locked or tracked camera, a clean plate (the shot with nothing in it), reference photos of the light, marks for tracking.
3. Keep the number of effect shots small and give each one the time it needs to be finished.
4. Make a rough version first (a block that moves right), then the finished one.
5. Grade the effect shots with the rest, never alone.
6. Signature shots named in the camera plan (`sig:` in a SHOT line) often need a composite: the super-speed hero over a slowed world, the two focus passes of a split diopter, the passes of a motion-control clone, the cut-outs and filled background of a 2.5D parallax, the splash of a product orbit. The VFX brief lists each one's part and its reject-if; the full recipe is `node scripts/camera.mjs --shot <name>`, and `guides/camera.md` has the table.

## Game effects

- **Write each part of an effect with its own timing:** a start, a build (about 0.8 s for a cloud), a peak (0.4 s), a hold (3 s), a fade (0.4 s). Each part (the main shape, sparks, a glow, a ground mark) gets its own role, spawn shape and motion, so the effect can be retimed without rebuilding it.
- **Never a glowing sphere or plain white dots** in place of smoke or fire. Smoke blends with alpha; a flame core is additive or emissive.
- **Stylised effects need all their layers:** ink is a body in 4 flat values, a slow flowing wash and droplets, in near-black and paper grey (`ink-shader`); frost is a cold core, crystal shards and glints in cyan-white and deep blue (`frost-growth`); cyber is an energy body, a pulse and data streaks in 4 moving values, cyan and magenta. Judge them in greyscale first, then colour, density, timing and size.
- **Judge in motion, at the play distance,** for at least a second including the start: a still never shows the rhythm. A loop must stop when told; a one-shot must clean itself up.
- **Keep an approved effect as a fixed-camera clip** with its settings, frame rate, size and length written beside it, and compare every later change against it.

From GameFactory-3A (Apache-2.0), in our own words.

## No slop in effects

- No lens flares, light leaks or glitch transitions on every cut.
- No particles floating over everything to make it "cinematic".
- No glow on every edge, no neon outline on a person, no sparkle when text appears.
- No sky replaced with a sunset that lights nothing in the shot.
- No floating label that slides off what it labels.
- No green fringe, no halo, no clean pixels on a grainy shot.
- No AI fill that shimmers, no extra fingers, no melting background in an AI insert.
- No effect from the same free pack everyone uses, unchanged.

## Check before export

1. Every effect has a reason you can say in one line.
2. Play every effect shot at full speed, then frame by frame: no sliding tracks, no edges, no flicker.
3. The effect shot matches the shots on both sides (`grade.mjs --check`).
4. Grain and blur match the plate.
5. Watch on a phone: the effect still reads, and nothing distracts from the subject.

## Levels

**First video.** Clean-up, a speed ramp or a freeze, one label or arrow placed by hand, and a finish (`finish.mjs --finish grain`) that suits the style. Use the editor you already have.

**Getting good.** Tracking text and screen inserts, a clean green-screen key, atmosphere elements on black placed in the shot, sky replacement with the light matched. Check the eight matches every time. Free tools: DaVinci Resolve (Fusion page), Blender's compositor, CapCut for simple tracking.

**Pro.** Camera tracking and 3D objects lit with a photo of the set's light, roto by hand where AI fails, a node compositor (Fusion, Nuke, After Effects), plates and clean plates planned on set, and every effect shot reviewed frame by frame against the shots around it.

## Diagrams

A diagram in a film is one idea the eye takes in at a glance, then built up as the voice names each part.

If an arrow crosses another node, the layout check names all three boxes before drawing. Reorder the nodes or split the explanation across two frames.

- **Spec, not drawing.** Write `spec.json`: `type` (flow, tree or cycle), the `nodes`, the `links` (a link may carry a short label), one `highlight` and the style's `palette` (ink, paper, accent). `node scripts/diagram.mjs draw spec.json --out frame.svg` draws it.
- **The rules, checked before anything is drawn:** one highlighted node (the eye needs one place to land), at most 9 nodes (split it otherwise), every label fits its box in three lines, no box overlaps another or leaves the frame, flat ink lines with no shadows or gradients. A spec that breaks one is refused with the reason.
- **Hand-drawn, and editable by hand.** `--hand yes` on `draw` or `reveal` gives the diagram a sketched look (each line drawn twice with a slight wobble, labels unchanged). `diagram.mjs excalidraw spec.json --out diagram.excalidraw` writes the same diagram as an Excalidraw file: open it at excalidraw.com (free, no account), move or reword anything, export a PNG, and `drawon.mjs render` draws it on screen by hand (`guides/drawon.md`). From excalidraw/excalidraw (MIT), its file format and look.
- **Built on the words.** `diagram.mjs reveal spec.json --words words.json --out reveal/` puts each node in on the first word that names it (word times from `captime.mjs` or whisper) and writes one SVG per step plus `reveal.json` for the edit list. A node the voice never names is flagged: name it or cut it.
- **From a Mermaid file, and with the flow moving.** Every command takes a Mermaid flowchart (`flow.mmd`: `A[Upload] --> B(Index)`, `B -->|minutes| C{Pick}`) in place of spec.json; two comment lines carry the rest: `%% title: ...` and `%% highlight: <node id>`. `diagram.mjs dots flow.mmd --out film.html` writes a film page with a dot travelling along every link, each link a beat after the one before, looping with no jump; `render.mjs film.html flow.mp4` records it. A link label that would run into a box is refused with the length that fits. Mermaid syntax from mermaid-js/mermaid (MIT), the travelling dots from csthink/dashmotion (MIT); both written fresh.
- **Arrows the eye can follow.** Two arrows that cross, or an arrow drawn through a box that is not its own, are refused with the fix (change the order of the nodes, or split the frame); `"cross": "ok"` in the spec (in a Mermaid file the line `%% cross: ok`) lets a meant crossing through. Lint idea: Sunwood-ai-labs/draw-io-skill (MIT).
- In a drawn or inked world, draw the diagram in the world's own materials (chalk on the slate, ink on the map) and use the SVG as the plan for where things sit.

Built from: [cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design) (MIT), its editorial diagram rules: one focal node, flat marks, a check before render.

A flat diagram or chart that exists only as a picture, rebuilt as editable shapes: [paper-figure-to-figma](https://github.com/sidiangongyuan/paper-figure-to-figma) (MIT, free; needs the maker's own Figma account). For a diagram of ours, start from the spec instead: `diagram.mjs excalidraw` writes the editable file.
