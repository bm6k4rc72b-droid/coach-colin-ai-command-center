# OpenToonz: traditional 2D animation as studios make it

**Use it for** frame-by-frame drawn animation, anime and cartoon looks with real drawn motion, scanned paper animation, and cut-out rigs when the maker wants both. Studio Ghibli used Toonz; the open version is free. **Not for** a quick explainer (Motion Canvas or Remotion is faster) or 3D.

**Licence and install.** Free and open source (BSD): https://opentoonz.github.io/e/. Tahoma2D is a friendlier fork of it.

**How Claude drives it.** Mostly by hand: it is a drawing program. Claude plans the work (exposure sheet, key poses, timing), checks drawings and renders, and finishes the film; the maker or an artist draws. Renders can be batched from the command line.

## Method

1. **Character sheet and key still** first (`guides/characters.md`).
2. **Exposure sheet (Xsheet):** plan each shot frame by frame: keys, breakdowns, in-betweens, and whether it is on ones (fast action) or twos (most movement, the classic look).
3. **Rough, clean-up, ink and paint:** rough poses on paper or a tablet, clean lines on a new level, colour with the palette styles so one change recolours every frame.
4. **Camera:** pans and trucks on the Xsheet camera column; multiplane depth by spacing levels on the Z axis.
5. **Effects:** blur, glow and light in the FX schematic, kept light.
6. **Render** PNG frames; ffmpeg; `finish.mjs`; the mix. Lip sync with Rhubarb (`guides/tools/rhubarb.md`).

## Pitfalls

Animating straight ahead without keys (characters drift off model); everything on ones (expensive and floaty); palette colours set per drawing instead of by style (no global changes).

## Styles it makes best

`retro-1990s-cel-anime-90s-tv-and-ova`, `limited-tv-animation-hanna-barbera`, `painted-frame-by-frame`, `volumetric-hand-drawn-2d`, `western-feature-hand-drawn-generic-american-feature-tradition`, `flipbook-animation`.
