# Rough.js: every line drawn by hand

**Use it for** diagrams, charts, maps, boxes and arrows that should look sketched with a pen or marker instead of drawn by a computer: whiteboard explainers, notebook doodles, hand-made charts. **Not for** characters (draw those yourself or use `guides/tools/line-art-animation.md`) or clean vector looks.

**Licence and install.** Free and open source (MIT): https://github.com/rough-stuff/rough. One small script, `npm install roughjs` or loaded in the page; it draws on an HTML canvas or SVG, so it fits the built-in kit (`guides/tools/threejs.md`) with nothing else to install.

**How Claude drives it.** In `film.html`, make a rough canvas over the kit's canvas and call its shapes (line, rectangle, circle, ellipse, polygon, arc, path) with options for roughness, bowing, stroke width and fill style (hachure, cross-hatch, zigzag, dots, solid).

## Method

1. **Fix the seed.** Give every shape a `seed` option. Without one each frame draws a new wobble and the whole picture boils; with one the line holds still. For a deliberate "line boil" (hand-drawn film look), change the seed every second or third frame, never every frame.
2. **Draw on, not pop in:** reveal long lines and paths over time (draw the path up to a share of its length from `t`), the way a hand would.
3. **One roughness for the film.** 1 to 1.5 for a neat marker, 2.5 or more for a scrawl. Mixing looks like two artists.
4. **Fills sparingly:** hachure on the one thing that matters, outlines elsewhere.
5. Render as any kit film (`render.mjs --still` first, then the full render).

## Pitfalls

Shapes re-drawn with a random seed every frame (the whole frame shimmers); very small shapes at high roughness turn to scribble; text in a clean font beside rough lines looks pasted in (use a handwriting font).

## Styles it makes best

`whiteboard`, `corporate-whiteboard-hand`, `stick-figure`, `tutorial-or-worked-example`, `how-to-basic`.
