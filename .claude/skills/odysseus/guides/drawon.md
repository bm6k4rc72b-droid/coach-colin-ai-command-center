# Drawn on screen: whiteboard reveals, handwriting and paint

**Use it for** the whiteboard explainer look, where a picture appears as if a hand draws it: the lines first, stroke by stroke, then the colour; titles that write themselves in pen; a paint, ink-wash or pencil picture that builds up stroke by stroke; and a drawn diagram or a data chart that arrives on the words of the voice. **Not for** a picture that should simply appear or wipe on: the picture builds in `scripts/picture.js` (`line`, `wash`, `paint`) are lighter.

Everything here is free code in the skill; nothing is installed.

## A picture drawn by hand

1. Start from a finished picture: clean line art with flat colour works best (a whiteboard style from the library, or the maker's own drawing). A photo works too, but its lines come from its edges and look busier.
2. `node scripts/drawon.mjs plan picture.png --out draw` finds the strokes and the colour groups and writes `strokes.png`, a preview coloured by drawing order. Look at it: big shapes should come first and details last. Raise `--detail` for more strokes, lower it for a cleaner, quicker drawing; `--groups` sets how many colour passes there are.
3. `node scripts/drawon.mjs render picture.png --out draw --seconds 12 --mp4 yes` draws it: the lines over the first part of the time (`--ink 0.6` is 60 %), then the colour group by group, largest first, and the last frame is the picture exactly.
4. Pens: `--pen marker` (even, whiteboard), `pencil` (thin and grainy), `brush` (tapered), `ink` (brush with a soft wash, for ink-wash styles). Hand: `--hand pen` draws a pen whose tip rides the line; `--hand my-hand.png --tip 412,88` uses the maker's own hand photo (cut out, transparent background) with the pen tip at that pixel; `--hand none` hides it.

What to feed it, and what to expect:
- **A PNG of flat line art** gives the cleanest drawing. A JPEG works, but a faint halo of its pale parts can show a moment early; save it as PNG first when that matters.
- **A dark picture** (light lines on a dark ground, a blueprint, a chalkboard) is drawn in chalk on its own dark ground.
- **A photo or a painting** is traced from its edges, so a thick brush mark becomes two outlines. Use it for a sketchy look, or start from a line-art version of the picture.
- **Speed:** finding the strokes takes a second or two; a 12-second 1080p drawing takes about a minute and a half to render.

**Timed to the voice.** `--plan plan.json` ties parts of the picture to the words: each entry is a box on the picture and the seconds it is drawn in, or a subtitle file with one box per line (`{ "srt": "voice.srt", "boxes": [[x, y, w, h], ...] }`). The drawing then follows the script: the part being talked about is the part being drawn. Get the subtitle times from the voice with `scripts/captime.mjs`.

## Handwriting

`node scripts/drawon.mjs write "Day 1" --font my-hand.ttf --seconds 3 --mp4 yes` writes the words out letter by letter in pen order. A handwriting font reads as real (it needs ffmpeg); with no font a simple built-in pen alphabet is used, whose small letters are drawn as small capitals, so give a font for anything a viewer reads closely. One short line at a time: a paragraph written out is too slow to watch.

**The maker's own hand as a font.** Free tools that turn written letters into a font file, which `drawon.mjs` and the caption styles then use like any other: draw-your-font (github.com/danilo-znamerovszkij/draw-your-font, MIT; draw in the browser), handwriting-font-pdf (github.com/riCk97306/handwriting-font-pdf, MIT; from photos of a filled sheet), punchcutter (github.com/byrishi/punchcutter, MIT; from a description or samples). tegaki (github.com/gkurt/tegaki, MIT) writes any font stroke by stroke in a web page. None is bundled: ask before installing, and use only the maker's own handwriting or a font whose licence allows it.

## Rules that keep it believable

- **One stroke at a time,** at a speed a hand could move: a long line takes longer than a short one, and the pen lifts between strokes.
- **Outline first, then detail, then colour.** Never colour before the lines that hold it.
- **The pen touches the line it draws.** A hand floating off the line, or a line appearing ahead of the pen, is the tell; check a few frames on a sheet (`node scripts/frames.mjs draw/drawon.mp4 --sheet sheet.jpg`).
- **Speed up the boring part:** 2 to 4 times speed over the long detail strokes is fine; slow down on the part the voice names.
- **Leave the hand out of the last second** so the finished picture can be read.

## Paint, ink and pencil builds

- **Ink wash** (`--pen ink`): draw in the order an ink painter works: the big hills first, then texture strokes, then the pale washes, then the seal, as moyun (MIT) does with real fluid ink.
- **Pencil and crayon** (`--pen pencil`): many thin strokes; for a crayon or pen-and-wash picture made of tens of thousands of strokes, as in pencil-case, give `plan` a high `--detail`.
- **Thick paint (impasto):** a knife-painted picture whose paint ridges catch the light is a Blender shot: the picture's own brush strokes as a height map on a plane with a Displace modifier, lit from a low side light that moves, the painting building up stroke by stroke with a growing mask (`guides/blender-recipes.md`). The idea is from impasto (MIT).

## Diagrams and data that arrive on the words

- A flow, tree or cycle diagram from a small spec, built up node by node on the words: `scripts/diagram.mjs reveal` (`guides/vfx.md`, "Diagrams"). Draw it with Rough.js lines for the whiteboard look (`guides/tools/rough.md`).
- A data story from a spreadsheet: `node scripts/datastory.mjs data.csv --claims claims.txt` finds what the numbers say, draws one flat chart per finding, and checks every number in the script against the data; a wrong number stops it. A claim it marks "can't check" (one comparing two number columns, say) is checked by hand before it goes in the script.

## One file that plays by itself (SVG)

For a README, a website or a slide where a video is too heavy: `node scripts/svgplay.mjs draw strokes.json --out play.svg` turns a drawing (from `drawon.mjs plan`, or any SVG) into one small file that draws itself, with no script in it. `svgplay.mjs move picture.svg moves.json` sends several things in one sketch along lines you drew, each with its own time, turning as it goes. `svgplay.mjs film play.svg` makes the same moves an mp4, and `svgplay.mjs check` refuses a script, anything loaded from outside and a file over 500 KB. Someone who asked for less motion still sees it play: put the still picture beside it, or use `--loop no`.

Chinese, Japanese and Korean characters written in the true stroke order need stroke data: [animCJK](https://github.com/parsimonhi/animCJK) has it. Its licence is not a simple one: read it, per script, before a paid film uses the shapes.

## The maker picks

When there are a few drawn options (hook frames, character sheets, thumbnails), `node scripts/pick.mjs options/ --question "Which hook frame?"` opens a small local page where the maker picks one (or several with `--many`) and comments on each. Their answer is saved as `answer.json` and the next step reads it, so nothing is lost in a chat message.

## Older ways, and why not

- **A whiteboard app with a stock hand library** (VideoScribe-style): fine for someone who wants a window and sliders, but the hands and the drawing order are the app's; `drawon.mjs` takes any picture and the maker's own hand.
- **Tracing contours with a vision library** (storyboard-ai, GPL-3.0): the same idea; `drawon.mjs plan` does it with no install.
