# Styles, pictures and films

Part of the Odysseus skill. Commands are written from the skill's folder (the one with SKILL.md); when the shell starts elsewhere, give node the script's full path instead of cd. Read SKILL.md first: its rules always apply.

<!-- contents -->
**Contents:** 1. Find the style · 2. Picture · Bring your own art · Light · 3. Video
<!-- /contents -->

## 1. Find the style

```sh
node scripts/find.mjs warli
node scripts/find.mjs "dark ink horror" --limit 8
node scripts/find.mjs dream --section Horror
node scripts/find.mjs --like warli
node scripts/find.mjs --list yes          # sections; --list Games shows its groups
node scripts/find.mjs --surprise 5
```

It prints the slug, name, section, look and a link to the style's picture. Spelling mistakes and famous names ("naruto", "van gogh") work.
- `closest to "naruto"` means a near look with another name. Say so.
- "Closest:" on top means no style has every word. Offer them as near matches, and search again with the material, the era or the feeling before saying nothing fits.
- Never claim a style the script did not list.
- If the user named no style, search for the mood, the subject's world and the purpose, one search each. Then offer three that differ (for example one drawn, one handmade, one filmed), each with one line of why and its link. Pick for them when they say "you choose".

## 2. Picture

```sh
node scripts/find.mjs --prompt warli --subject "a lighthouse keeper during a storm" --shape 16:9
```

It prints a detailed prompt and a NEGATIVE line. Replace the general lines with facts of the subject: what is in the frame, the pose, the place, the time. Keep the style, medium and people lines.
- For two styles in one picture add `--mix <slug>`: the first style gives the drawing and layout, the second the colour, light and surface. Swap them if the result reads wrong. More than two turns to mud, so say so.
- **Save a tweak as the maker's own style** when they like a changed look and want it again ("save this", "make it a style", "use this from now on"): `node scripts/brain.mjs propose-style <new-slug> --like <closest slug> --look "the look in one line, the tweak first"`, test one picture, and after the maker's yes `node scripts/brain.mjs approve style <new-slug>`. From then on `find.mjs`, every prompt and every video plan use it by that slug; its look outranks the borrowed medium. Keep the approved picture with `archive.mjs --keep <picture> --as look`.
- If the general lines do not suit the subject (a "subject" the size of a city, a style with no people), rewrite those lines. WHAT MAKES IT THIS STYLE always wins.
- For a tool that wants short text, use `--short yes`.
- For a set (a series, a storyboard), keep every line the same except SUBJECT and KEY MOMENT, and repeat the same description of each character word for word.
- If the image tool has a negative field, put NEGATIVE there. If not, add it to the end as "Do not include: ...".
- If a tool is connected, name it and its price, and wait for a yes before spending. If none is, give the prompt in a code block.
- For several styles, make one first, then the rest after approval.
- Look at the result. If the style is weak, strengthen its medium and marks line and try once more.

**A finished picture with no image tool, free.** When nothing paid is connected (or the maker wants it free), render the subject instead of only giving a prompt:

```sh
node scripts/still.mjs make "a red mug on a blue background" --out out/pic --shape 4:5
```

It builds the subject in 3D at real size, lights it in a studio, puts the colours where the request says (the mug red, the backdrop blue), writes `picture.png`, and runs the finish check (right size, not blank, subject whole and a fair size). Subjects: `node scripts/model3d.mjs list`. A subject with no recipe is refused in one line: then give the prompt above, or picture a model they bring with `--from model.glb`. Check any picture the same way: `node scripts/still.mjs check picture.png --shape 4:5` (add `--sample docs/img/<slug>.jpg` to make sure it is not the style's sample). Say plainly it is a clean 3D render, not a painting in the style.

**A 3D model.** `node scripts/model3d.mjs make "a red coffee mug" --out out/mug` gives `model.glb` (real size, metres, standing on the floor), `viewer.html` (one file: double-click it and drag to spin, works offline), `turntable.mp4` and `poster.png`, then the 3D final check (`model3d.mjs check <folder>`). For a model they bring (from a 3D tool or a download): `--from their.glb` gives the same viewer, turntable and check.

## Bring your own art

When the maker brings their own drawings, logo or characters, the art stays theirs and the style is put on it. Their script, if they have one, goes in as `raw.md` and stays in their words (`guides/script.md`).

1. **One folder of art.** SVG works best (export from Illustrator, Inkscape, Figma or Affinity). Name the groups that move in the drawing app first (`head`, `arm-left`, `mouth`). PNG or JPG works for "redraw" only.
2. **See what is there:** `node scripts/art.mjs list <folder>` gives each drawing's parts and colours, and warns about pasted pictures and live text.
3. **Pick three styles** that fit the topic (`find.mjs "<topic> <mood>"`), then choose one of two ways for each:
   - **Keep my drawing (free):** `node scripts/art.mjs keep <folder> --style <slug>`. The lines stay exactly as drawn; the style brings its paper, palette, hand wobble, grain or glow. Best for logos, brand characters and clean flat art, and for styles made of flat shapes and print (risograph, papercut, screen print, flat vector, chalkboard, neon).
   - **Redraw in the style (credits):** `node scripts/art.mjs redraw <folder> --style <slug> --subject "..."` prints an image prompt that uses the art as the reference. Needed for styles whose look is the medium itself (clay, watercolour, oil, anime, 3D). Use an image model that takes a reference image (`guides/models.md`, "Your own art as the reference"); one drawing first, the price said first.
4. **One test frame before anything moves:** `keep` prints the `render.mjs ... --still 0` command for its sheet. The maker says yes to the frame, or to the redrawn picture, before any animation.
5. **Animate the named parts** in `film.html` (section 3): each part moves on its own pivot from `draw(t)`, at the style's own rate.

## Light

When the user asks about lighting, or a film has people or places in it, read `guides/lighting.md` first. Choose the feeling, the source and the contrast, then take one lighting style per scene:

```sh
node scripts/find.mjs "candle" --section Lighting
node scripts/find.mjs --prompt warli --mix candlelight --subject "a lighthouse keeper"
```

Write one light card per scene (the guide shows it) and paste it unchanged into every prompt of that scene.

## 3. Video

```sh
node scripts/find.mjs --video stick-figure --subject "why you cannot tickle yourself" --seconds 30 --shape 9:16
```

The plan says how that style is made, its signature move, the story shape with times, the rules of motion and the acceptance checks. Follow it, not a general idea of "animation".

Read `guides/no-slop.md` before building. A film that looks like every other AI video has failed, however clean it is.

1. **Ask once**: length, shape (16:9 or 9:16), voice or music, and their own material: fonts, colours, logo, reference films or pictures, past work, and a music track. Skip what the user already said. Default: 30 seconds, 16:9, sound effects and music, no voice, the style's own palette.
2. **Story**: replace every beat with something true and specific. Check facts, names, dates and shapes. Show the shot list before building unless the user said to go ahead.
   From 8 to 20 seconds the story is a short arc (hook in 3 s, one question and headfake, payoff, tease). From 20 seconds up it is a retention arc (triple hook, then a Stakes > Question > Headfake > Rehook loop every 10 to 15 s, each bigger, then payoff and tease) with an action sheet: every object's keys in frames. Keep every role, put each strike on its voice word, and run `node scripts/sheet.mjs <style> --subject "..." --seconds N --json sheet.json` then `node scripts/pace.mjs sheet.json`. Once the voice is recorded, time the sheet to it: one line per shot in lines.txt, the stressed word marked *like this*, then `node scripts/sheet.mjs <style> --lines lines.txt --voice vo.mp3 --json sheet.json` (add `--director <id>` for a director's camera, light and sound on every shot). Read `guides/direction.md` (Direct every second) and `examples/bridges-2min.md`.
   With a director, `node scripts/treat.mjs --director <id> --idea "..." --seconds N` writes the whole film as that director and their regular crew (cinematographer, composer, editor, designer) would make it: every department's rule on every shot, plus the action sheet. Their methods only, never their scenes, music or titles.
3. **Way**, from the plan:
   - `Drawn in code` is free. Build it.
   - Any style, free: `node scripts/film.mjs <style> <folder> --still a.png,b.png` writes a finished `film.html` from pictures. The picture is built on screen the way that style is made (painted on, stitched, inked line then colour, printed plate by plate, tuned in from tape and so on), then the camera moves through it in depth. Without `--still` it uses the style's sample picture, which is only a look test. `--draw yes` starts a rough scene in code with the style's colours, for you to redraw. This moves pictures; it does not make a character walk or talk, so say so.
   - `A video model` can cost credits. Give the price and wait for a yes. The free way is layers of a still or drawing, moved in code at the style's own rate. Say plainly that the free version is simpler.
   - `Cut together` uses stills or footage the user may use.
   - `Built and rendered in Blender` is free but needs Blender and render time. Read `guides/blender.md` first: approved key still, shot brief, one 4K test still, then a render under three hours under `watch.mjs`. Any 3D shot in another style can take this route too.
4. **Key frame**: finish one frame first. Compare it with the look and run the check in `guides/no-slop.md`. Fix it before animating.
   With the user's track, run `node scripts/beats.mjs track.mp3` and set every cut and big move from its bars and hits, or from the times the user gave.
5. **Build** `film.html` in the user's folder:

```html
<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}</style><canvas></canvas>
<script src="kit.js"></script><script>
const K = kit(document.querySelector('canvas'), { hold: 2, fps: 24 });
window.film = { seconds: 30, draw(t) { K.begin(t, '#fff') /* the frame at time t, from t alone */ },
  sounds: [{ t: 1, type: 'pop' }], music: { bpm: 100, notes: 'C4 E4 G4 x', gain: .4 } };
</script>
```

   Copy `scripts/kit.js` beside it. Every frame must depend only on `t`, with no Math.random or clock. Set `smooth: true` if the page holds its own drawings while the camera moves. Read the closest file in `examples/` first: `stickman.html` (poses, hands, speech), `silhouette.html` (hinged cutouts), `pixel.html` (low-resolution sprites), `blueprint.html` (self-drawing diagram, exact geometry), `woodblock.html` (print layers), `watercolor.html` (wet washes, kept whites, blooms), `inkwash.html` (bristle brush strokes), `chalkboard.html` (chalk grain, diagram lesson), `neon.html` (glowing tubes, reflections), `stainedglass.html` (lead and backlit glass), `crayon.html` (wax lines, scribble fills), `ascii.html` (character ramp on a terminal), `isometric.html` (isometric boxes, depth order), `clay.html` (clay lumps, thumbprints, replacement mouths), `puppet.html` (woven cloth, practical light, stop-motion jitter), `noir.html` (blind shadows, smoke, grain), `anime.html` (cel shading on twos, cuts), `risograph.html` (ink plates, dot screens, overprint, air as halftone, cut on the beat: the no-slop example).
   Do not stop at example quality: use the plan's own materials, layout and signature move. Never reuse an example's character or story.
6. **Look before rendering**: `node scripts/render.mjs film.html sheet.jpg --still 1,4,8,12,18,25`. Open the sheet. Fix overlapping words, cut-off limbs, floating feet, empty frames, wrong facts and anything from the default look in `guides/no-slop.md`.
7. **Render, sound, finish, review** with the plan's numbers:

```sh
node scripts/render.mjs film.html picture.mp4 --fps 24 --hold 2 --shape 9:16
node scripts/sound.mjs film.html sound.wav
node scripts/finish.mjs picture.mp4 film.mp4 --style stick-figure --audio sound.wav
node scripts/review.mjs film.mp4
node scripts/pace.mjs film.mp4
```

   For a voice, always ask the maker which, every video, and never pick for them: their own recording, the computer's built-in voice, Kokoro (free), or a voice tool they have, such as ElevenLabs or Fish (quote the credits first). When they pick the computer voice, make it with the computer's own voice, `node scripts/ways.mjs --say lines.txt voice.wav` (Windows, Mac or Linux; free, offline, robotic), and say in one line that a natural voice needs a voice tool or Kokoro/Piper. Put each line at its shot time, and mix it over `sound.wav` with ffmpeg. Use `--keepmotion yes` only when the page already sets its own frame rate.
8. **Accept it** only if every line under "Accept it only if" in the plan is true. Then give the user the film, what it cost, and anything that is weaker than the style deserves.

### What a stick figure request gives
"Make a stick figure video about why you cannot tickle yourself" gives: the plan (24 fps, each drawing held two frames), a checked shot list, `film.html`, a picture sheet, `film.mp4` at 1080p with sound, and a review. No credits are used. `examples/stickman.html` is that film.
