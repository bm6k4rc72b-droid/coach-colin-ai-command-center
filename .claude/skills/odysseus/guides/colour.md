# Colour guide

Colour is the last thing people notice and one of the first things they feel. A good grade makes shots from different days look like one film and pushes the feeling of the story. A bad one is a preset dropped on everything. This guide covers correcting, matching and the look, for filmed, AI-made and code-made video, at three levels. Check and grade with:

```sh
node scripts/grade.mjs --check film.mp4                 # per shot: levels, clipping, colour cast, jumps between shots
node scripts/grade.mjs --scopes film.mp4 scopes.jpg --at 12.5   # one frame with its waveform and vectorscope
node scripts/grade.mjs --sheet film.mp4 sheet.jpg       # one frame per shot, to see if they match
node scripts/grade.mjs film.mp4 graded.mp4 --balance --look warm-film --strength 0.7
node scripts/grade.mjs shot3.mp4 shot3-fixed.mp4 --match hero-shot.jpg
node scripts/grade.mjs --looks                          # the looks and what each is for
```

<!-- contents -->
**Contents:** Two jobs, always in this order · 1. Correct · 2. Match · 3. The look · No slop in colour · Check before export · Levels
<!-- /contents -->

## Two jobs, always in this order

**Renders in linear light (EXR, ACES) and HDR masters:** `masters.mjs aces` and `masters.mjs hdr` (guides/captions.md, "Special masters").

| Job | Question | Done when |
|---|---|---|
| **Correct** | Is this shot right? Exposure, black and white points, white balance, skin. | It looks like a true, clean picture of what was there. |
| **Match** | Do the shots in a scene look like one place and one moment? | You can cut between them and nothing jumps. |
| **Look** | What should it feel like? | The colour tells the story the script tells. |

A look on top of uncorrected shots makes every problem worse. Never drop a LUT or a preset first.

## 1. Correct

Work on a calm, grey screen in a dim room, with the screen's own colour effects (night mode, vivid mode, auto brightness) turned off. Phones lie: check on a computer too.

1. **Black point.** The darkest thing that should be black (a shadow, a jacket) just touches black on the waveform. Not below: crushed blacks lose detail. Not floating above: the picture looks grey and washed out.
2. **White point.** The brightest thing that should be white (a shirt, a sky, a lamp) sits near the top. Only real lights and shiny glints may clip.
3. **Middle.** Move the mid-tones (gamma) until the face or subject sits where it feels right. A face in normal light sits around 60 to 70% on the waveform; darker skin a little lower. Faces are the reference, not the background.
4. **White balance.** Something white or grey should have no colour. On the waveform's RGB parade, the three channels line up on white and grey things. Fix temperature (blue to orange) first, then tint (green to magenta).
5. **Skin.** On the vectorscope, every skin tone, from the palest to the darkest, falls near one line between red and yellow (the skin line). If skin is off the line toward green or magenta, the balance is wrong. Warm lamp light can push skin off the line on purpose: that is a choice, not an error.
6. **Saturation last.** Usually a little less than you think. Over-saturated skin goes orange.

`grade.mjs --balance` does a gentle version of steps 1, 2 and 4 automatically: it stretches the levels to full range and pulls the average colour back toward neutral. Use it as a start, then look.

### Reading the scopes

| Scope | Shows | Use it for |
|---|---|---|
| Waveform | Brightness from left to right of the frame, bottom is black, top is white | Black and white points, faces, clipping |
| RGB parade | The same, for red, green and blue apart | White balance: grey things line up |
| Vectorscope | Colour: direction is hue, distance from the centre is saturation | Skin line, colour casts, too much saturation |
| Histogram | How many pixels at each brightness | Quick clipping check |

`grade.mjs --scopes` puts the frame, its waveform and its vectorscope in one picture, with the skin line drawn on.

![A frame with its waveform and its vectorscope; the skin sits on the orange skin line](finish/scopes.jpg)

## 2. Match

Grade the scene's best shot first (the hero shot), then make the others match it.

1. Put the hero shot and the next shot side by side (`grade.mjs --sheet` shows one frame per shot).
2. Match the brightness of the faces, then the black level, then the colour of the shadows, then the highlights.
3. Match the skin before the background. Viewers forgive a different wall; they notice a face that changes colour between cuts.
4. `grade.mjs --match hero.jpg` copies the hero's levels and colour balance onto a shot. It gets you close; finish by eye.
5. Shots from AI video models drift in colour from clip to clip, even with the same prompt. Match every clip; never trust them to arrive matched.

`grade.mjs --check` lists the cuts where brightness or colour jumps between shots. A jump that the story wants (a door opens into sunlight) is fine; one it does not want is the first sign of an amateur edit.

## 3. The look

The look serves the story, the style and the place. Choose it from the script, not from a list of popular presets.

| Feeling | Contrast | Colour | Example looks |
|---|---|---|---|
| Warm, safe, nostalgic | Soft | Warm mids, gentle lifted blacks | warm-film, golden |
| Cold, lonely, clinical | Medium | Cool shadows and mids, low saturation | cold, bleach |
| Tense, gritty | Hard | Low saturation, deep blacks | bleach, noir |
| Dreamy, soft, young | Low | Pastel, lifted blacks, glow | pastel, faded |
| Night | Medium | Blue-cyan, dark mids, bright practical lights | night |
| Real, honest (news, vlog, tutorial) | Natural | Neutral, true skin | natural |
| Old print, archive | Low | Faded, a colour shift, grain | faded, sepia, noir |

Every look on the same shot (strength 0.85), and a washed-out shot before and after `--balance`:

![The same shot ungraded and in 13 looks, and a washed-out shot before and after balance](finish/looks.jpg)

`grade.mjs --looks` lists all the looks. `--strength 0.5` mixes half of a look over the corrected picture; most looks are better at 0.4 to 0.8 than at full. A `.cube` LUT from a camera maker or a colourist works the same way with `--lut file.cube`; put it after correction, never before.

### Building a palette in oklch

Sample from the brand, the content's own pictures or the culture, then settle on 2 to 3 hues plus a neutral lightness ladder of about 0.15, 0.35, 0.65, 0.92 and 0.98. Keep hues at least 60° apart, or lightness at least 0.3 apart. Chroma: 0.01 to 0.04 for large areas, 0.08 to 0.15 for the brand colour, 0.15 to 0.22 for small accents; above 0.25, use with care. Justify the palette in one sentence. From huashu-design (MIT)

### Look recipes in numbers

From scenario-labs/skills (MIT). Build a look from words in five steps. First the overall cast: white balance, then one colour in the shadows and one in the highlights. Then contrast and the black level. Then overall saturation. Then one or two named colours: skin toward orange, sky toward teal, blues removed, reds deepened. Texture comes last: vignette, grain, halation.

Starting values, on colour from 0 to 1:

- **White balance:** warmer +0.05 to +0.35, cooler negative. Tint 0.02 to 0.1.
- **Contrast:** 0.15 to 0.45 is normal. 0.75 to 0.9 is hard (bleach, noir). Negative flattens.
- **Ends of the range:** lift blacks 0.03 to 0.08. Roll whites off at 0.92 to 0.97, or with a soft knee at 0.85 to 0.9.
- **Saturation and vibrance:** saturation 0.4 is bleach, 0.75 muted, 1.1 to 1.35 rich. Vibrance 0.2 to 0.4.
- **Split tone:** offsets of 0.02 to 0.08. Teal shadows about (−0.05, +0.01, +0.06). Warm highlights about (+0.06, +0.025, −0.05).
- **Day for night:** −0.9 to −1.5 stops, a strong cool balance, warm and green tones muted, whites capped at 0.9.
- **Black and white through a red filter:** mix 0.6 red, 0.35 green, 0.05 blue. Skin goes bright and the sky dark.
- **Hue anchors in degrees:** red 0, orange 25, yellow 55, green 120, teal 185, blue 215, purple 280.
- **Finish:** vignette angle PI/6 (subtle) to PI/3.5 (strong). Grain strength 4 to 10; files grow. Halation: threshold 0.5, blur 12, opacity 0.85, glow colour (1, 0.25, 0.06).

Film and era shortcuts: slide film is deep primaries and contrast; a portrait negative is soft contrast, faded blacks, warm skin and grain; a tungsten cine stock is a cool balance with halation; cross-processed is green-yellow highlights, cyan shadows, oversaturated; the 70s are a yellow-green cast with faded blacks; 80s home video is magenta and cyan at low contrast; a 90s music video is crushed blacks and cyan shadows.

These values were tuned on a soft, slightly flat source. On contrasty or already graded footage, cut the contrast and saturation amounts by about a third. Test every new look on two or three stills from different moments before rendering video. No look may clip or turn skin orange. Name a look by what it does ("Scorched Desert"), never by a film title or a film-stock brand.

### Relight and one kept colour

- **Relight** at 0.3 to 1 stop, from the side that already holds the highlights. Drop the whole frame 0.2 to 0.5 stop so the added light reads as the key. It changes the light only: it cannot make new cast shadows, so tell the maker.
- **Sky:** a graduated filter from the top. −0.4 stop tinted warm gives a sunset. −0.8 stop slightly cyan, with contrast 0.4 and saturation 0.7, gives a storm.
- **Time of day:** match the shot to a picture of the same kind of scene at the target hour (`grade.mjs --match`), then add a gentle directional light.
- **Black and white with one colour kept:** a colour key alone leaks onto skin, lips, warm light and reflections. Separate by brightness or saturation, not hue: red leather is darker and more saturated than skin, so keep brightness under about 0.42 and saturation over 0.32. Drop blobs smaller than the smallest real piece of the object. Check still frames and frames with motion blur. For exact edges, use an object mask and key only inside it. A mask has exactly the source's frame count; make it again after any re-cut.
- **Swapping the kept colour:** red to gold is +34 to +50°. Keep saturation 1.0 to 1.6 and brightness 0.85 to 1.3; gold needs brightness above 1.

### Colour that tells the story

- **Colour as a map.** Give each place, time or character its own colour world (the past warm, the present cold). Change it when the story turns, and the viewer feels it before they understand it.
- **One accent.** Keep most of the frame quiet so one colour (a red coat, a yellow word) leads the eye.
- **Contrast follows tension.** Flatter and softer for calm, harder for danger.
- **Skin stays human** in almost every look. Push the background and the shadows, not the faces, unless the style itself is unreal.

### Director looks

Each of the 51 directors in the library has a palette: six colours from shadow to highlight plus their accent, how saturated and how hard the image is, and one line on the light (`scripts/directors.json`, `palette`). The same palette is on each `directed-like-…` style page as swatches, and it goes into that style's image prompt. `grade.mjs` turns it into a grade:

```sh
node scripts/grade.mjs --looks                                        # the 13 looks, then every director
node scripts/grade.mjs film.mp4 out.mp4 --balance --look villeneuve --strength 0.7
node scripts/grade.mjs film.mp4 out.mp4 --director nolan               # the same as --look nolan
```

![One frame ungraded and in the looks of eight directors, each with its palette](finish/directors.jpg)

The grade leans the shadows, mids and highlights toward the palette and sets saturation, contrast and the black level. It can only push the colour you shot: Villeneuve's haze and Leone's sun come from the light, the place and the time of day first. Plan the light with the palette (`guides/lighting.md`), then grade at 0.5 to 0.8. These are grades in the spirit of each director's public work, not copies of any film's colour.

### Code-made and drawn films

A code film's colour comes from its palette (`palettes.json`, the style's colours) and its finish (`finishes.json`: grain, print, film, VHS and so on, added by `finish.mjs`). Grade inside the drawing: choose the palette per scene, not one filter at the end. Use `grade.mjs --check` anyway, to catch scenes that are much brighter or darker than the rest.

### HDR

Most people watch on phones in SDR. Unless you shot in a log or HDR format and know how to grade it, deliver SDR in the standard colour space (Rec. 709). `export.mjs` tags every file as Rec. 709, so platforms do not guess and shift your colours.

### Map palettes

From the free finn-vox-maps kit (no author or licence stated, so ideas and numbers only, in our own words).

- **Atlas paper:** sea #d9e3eb, land #f2efe7. Fills terracotta #c96c4c, sage #91ad61, cobalt #4d67ba (86 % for a comparison shape). Borders #242424 at 2.2 px for the two countries in the story, #9aa3ac at 1.0 px for neighbours. Real hillshade multiplied over at 0.32 to 0.38, never flat fills.
- **Grey relief:** grayscale 0.92, contrast 1.28, brightness 0.74. Behind a photo panel, grayscale 1, contrast 1.25, brightness 0.45 to 0.7.
- **Border glow:** an #f97316 glow with an #fffbeb core. Pulse rings #fb923c or #f43f5e, dashed 18/12.
- **Washes:** crimson rgba(145,42,36,.78) → rgba(105,28,25,.88) at 120°; charcoal rgba(16,22,30,.68) → rgba(11,15,21,.82); closing shot a radial rgba(145,26,34,.34) → rgba(14,10,14,.62).
- **Finish:** a vignette clear to 56 %, then out to rgba(8,10,14,.44); grain a 3 px dot pattern in overlay at 5.5 %.
- **Pin labels:** cobalt #4d67ba, red #c53636, dark #191d24 with a 1.5 px white edge at 28 %, amber #f5d142 with #14161a text.

### Value plan for 3D looks

Share of the frame in dark / mid / light, and a saturation cap (HSL). Decide it before lighting; check it on a greyscale copy of the test still.

| Look | Dark / mid / light | Saturation | The rule that makes it |
|---|---|---|---|
| `low-poly` | 40 / 40 / 20 | background up to 55 %, one accent up to 85 % | every plane one flat value, no gradients |
| `voxel` | 35 / 45 / 20 | terrain 45–65 %, one accent block up to 80 % | each cube face exactly one of three values |
| `clay-render` | 30 / 50 / 20 | bodies 35–55 %, one glazed accent up to 65 % | contact shadows supply the darks |
| `felt` | 30 / 50 / 20 | wool 25–45 %, one dyed patch up to 70 % | the fibre rim gives the lightest values |
| `papercraft-render` | 25 / 50 / 25 | printed colours up to 55 %, bare card under 12 % | darks are shadows between layers, not ink |
| `origami` | 20 / 55 / 25 | one sheet hue up to 75 %, the rest under 20 % | every value step comes from plane angle |
| `tilt-shift` | 25 / 55 / 20 | about 18 % above real; out-of-focus areas up to 55 % | the sharp band holds the two highest-contrast things |
| `toys` | 30 / 50 / 20 | base and backdrop up to 30 %, toy up to 75 % | the display base sits one stop under the object |
| `neon-noir` | 70 / 20 / 10 | unlit surfaces up to 15 %, neon 90–100 % | only tubes, their reflections and one warm doorway go above 0.8 |
| `hologram` | 75 / 15 / 10 | two emissive hues; surfaces up to 12 % | only the lines go above 0.7, so it reads as light |
| `grisaille` | 40 / 35 / 25 in five steps about 0.18 apart | one hue family, 10–35 % | hue never carries information |
| `wireframe-3d` | 80 / 12 / 8 | one line colour plus one label colour | hidden lines drop to 30 % opacity, not a new hue |

Two more that cover many looks: a photo-real frame holds 45 / 40 / 15 with a near-white (about 90 %) and a near-black (about 3 %) somewhere to anchor the exposure, albedo up to 25 % saturation (colour comes from the light); a film frame holds 60 / 30 / 10 with only the face or the focal part above 0.8 and the background up to 30 %.

**Data colour** (`heatmap`, `vector-field`): the ramp is the only colour in the frame, its brightness rises steadily (about 0.15 to 0.90) so it survives a greyscale print, and the background stays one fixed neutral outside the ramp. A second value is shown by size or direction, never by a second colour ramp. Render it unlit (`guides/tools/threejs.md`, "Make it look made").

From 3dviz-pro-max (MIT).

## No slop in colour

- No orange-and-teal on everything. It is the default look of every stock trailer; use it only when the story is a blockbuster.
- No crushed, contrasty "cinematic" preset over shots that were never corrected.
- No orange skin, no green skin, no faces that change colour between cuts.
- No heavy fake film grain, fake light leaks or fake dust on a clean modern video, unless the style is film.
- No purple-blue gradient grade, no neon glow on everything (see `guides/no-slop.md`).
- No AI clips left at the different colours the model gave them.
- No grade that fights the style: a watercolour does not get crushed blacks; a noir does not get pastel.

## Check before export

1. `node scripts/grade.mjs --check film.mp4` shows no problems you did not choose.
2. Faces sit near the skin line and match between cuts.
3. Blacks are black and whites are white, unless the look says otherwise.
4. Watch it once on a phone at half brightness: can you still see the faces?
5. The look fits the feeling of each scene.

## Levels

**First video.** Shoot in good light and set the camera's white balance. Then run `grade.mjs --balance` and look. Add no look, or one look at low strength. Check on a phone.

**Getting good.** Correct each shot by the scopes, match every shot of a scene to its hero shot, choose one look for the whole film from the script's feeling, and keep skin on the skin line. Check every cut with `--check`.

**Pro.** Shoot log or raw and grade in a colour-managed pipeline (ACES or the camera maker's), with nodes for balance, match, look and finishing. Give each story world its own palette, grade skin apart from the rest with a mask, use a calibrated screen, and make versions for HDR and SDR.
