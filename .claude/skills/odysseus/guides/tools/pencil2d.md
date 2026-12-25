# Pencil2D: simple hand-drawn animation for beginners

**Use it for** a first hand-drawn animation, flipbook and sketchy looks, rough animatics and stick figures drawn by hand. Easy to learn, small and fast. **Not for** coloured studio work (OpenToonz) or painting (Krita).

**Licence and install.** Free and open source (GPL): https://www.pencil2d.org.

**How Claude drives it.** The maker draws; Claude plans the poses and timing (which frames are keys, how long each holds), checks the drawn frames and finishes the film. Its command line exports a project to frames or video.

## Method

1. **Plan poses and timing** from the script: keys first, then how many drawings between them; most movement on twos.
2. **Draw keys** on bitmap or vector layers; onion skin on for in-betweens.
3. **Camera layer** for simple pans and zooms.
4. **Export** an image sequence; ffmpeg; `finish.mjs`; the mix.

## Pitfalls

Too many drawings (twos and holds look better and are faster); lines that wobble too much between frames (some boil is the look, too much is noise).

## Styles it makes best

`flipbook`, `flipbook-animation`, `stick-figure`, `pencil`, `colored-pencil`.

This skill can also draw a stick figure or sketch film in code with `kit.js`, with no drawing at all.
