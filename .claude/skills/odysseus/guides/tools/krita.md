# Krita: painted frames, plates and hand-drawn animation

**Use it for** painted backgrounds and plates for any film, painted key frames, storyboard frames, thumbnails, and simple painted or drawn animation on its timeline. **Not for** long character animation (OpenToonz) or motion graphics.

**Licence and install.** Free and open source (GPL): https://krita.org. Its animation renderer needs ffmpeg (already in this skill).

**How Claude drives it.** By hand mostly; Krita has a Python scripting API Claude can write tools for (batch export, layer setup). Claude plans, checks and finishes.

## Method

1. **Canvas at the film's size** (3840x2160 for plates that will be pushed into; 1920x1080 or 1080x1920 otherwise).
2. **Plates in layers by depth**: far, middle, near and foreground, each on its own layer with transparency, so the camera can move through them (`film.mjs` or Blender planes give the parallax).
3. **Painted animation:** the animation timeline with onion skin; paint on twos; colour on separate layers from line.
4. **Export** layers as PNG (File > Export Layers) or the animation as an image sequence.
5. **Finish** in the film's route: `film.mjs` for parallax, Blender for projection, then `finish.mjs`.

## Pitfalls

Plates too small for a camera push (paint bigger than the frame); layers merged (no parallax possible); a brush texture that boils between frames when it should not.

## Styles it makes best

`painterly-graphic-animated-drama-arcane-fortiche`, `storybook-2d-painterly-3d`, `painted-frame-by-frame`, `brazilian-painterly-hand-drawn-independent-feature`, `painterly-shader`.
