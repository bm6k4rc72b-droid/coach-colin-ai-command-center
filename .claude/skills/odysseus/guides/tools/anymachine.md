# AnyMachine and AnyPainter: build and texture a hero machine by script

**Use them for** one hero object built from concept art in the steered asset loop (`guides/asset-loop.md`): AnyMachine for the build method and its hard-surface helpers, AnyPainter for a texture stack an agent can write. **Not for** a quick set prop (a library model is faster), people who must look real, or anything that needs no close-up. Both are optional: Blender, ffmpeg and `scripts/assetloop.mjs` run the whole loop without them.

**Licence and install.** Both MIT, checked on 2026-12-10 on their repositories. Install nothing without the maker's yes.

- **AnyMachine** (Apekshik Panigrahi, github.com/apekshik/anymachine). A method (its PIPELINE.md: reference sheets first, then one real part at a time in Blender Python, rendered beside the sheets, a second pass where it came out plainer) and example builds (a 30 m walker, a helicopter, a lifeboat, rigs with hinges, legs and soft goods driven by 0 to 1 controls). Its hard-surface library is plain headless Blender Python with no add-on: wide panels diced into quads inside a triangle budget, dents, creases and edge chips around each impact only, bevels on marked seams only. Its scripts that regenerate reference pictures from prompt files need a fal key (paid): skip them, or price them first and ask.
- **AnyPainter** (Kenneth Loebenberg, github.com/kenneth705/anypainter). Layer-based PBR texturing like Substance Painter: a command line, a small web studio and a Claude skill. It bakes mesh maps in Blender and evaluates a JSON layer stack of fills and masks (edge wear, cavity and occlusion dirt, dust on upward faces, drip streaks, height gradients, decals), then exports BaseColor, ORM and Normal at 4K, 2K and 1K. Needs Blender 5.2, Python 3.12, Node 20 with npm, ImageMagick 7, macOS or Linux (on Windows, WSL), and a few GB of disk for its materials. No account is needed for its bundled and downloadable materials; **a fal key only for generating new materials**, a paid service: `spend.mjs --check` and the maker's yes first.
- The skills that drive both (anymachine-hero for geometry gates, hero-target-loop for the builder and reviewer loop) are in github.com/kenneth705/hero-skills (MIT). Odysseus carries the loop itself in `guides/asset-loop.md` and `assetloop.mjs`, so they are not needed here.

## Method inside an Odysseus project

1. Keep the asset under `assets/<name>/` in the project and start the loop: `node scripts/assetloop.mjs init assets/<name> --concept <sheet> --cams 18 --parts "..."`. The watchdog's make review then checks its frozen parts.
2. **Geometry rounds first.** The builder may follow AnyMachine's part-by-part method and use its helpers in its own scripts; renders go to the fixed cameras every round.
3. **Texture after the geometry holds.** Write the world-logic note first (`assetloop.mjs wear-note`); the texture agent turns its causes into AnyPainter masks (dust on faces toward the cutter, rubs at pivots, soot over vents), never a noise layer on everything. Without AnyPainter, Ucupaint in Blender or Material Maker does the same job.
4. Every pass is registered with `assetloop.mjs round ... --pass texture` and reviewed like a geometry round.

## Pitfalls

Generating new materials on fal without a price; a texture stack placed by noise; textures left on an older geometry round than the final one (re-run the stack on the final snapshot); running AnyPainter's setup script on Windows outside WSL.
