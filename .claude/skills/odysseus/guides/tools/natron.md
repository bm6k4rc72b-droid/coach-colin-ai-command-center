# Natron: node compositing

**Use it for** keying green screen, tracking an insert into footage, layering renders with their passes, roto and clean-up, glows and light wraps: the jobs After Effects or Nuke do. **Not for** editing or motion graphics layouts (Remotion, HyperFrames).

**Licence and install.** Free and open source (GPL): https://natrongithub.github.io. It is in maintenance with slow releases; for a single key or overlay, ffmpeg or Blender's compositor is often enough.

**How Claude drives it.** Natron has a Python API and a command-line renderer (`NatronRenderer`), so Claude can build and render a node graph; projects (`.ntp`) are saved by the app.

## Method

1. **Read the plates** as image sequences, not MP4.
2. **Key:** a keyer node on the green plate, spill removal, a garbage matte around the subject, edges checked on a bright and a dark background.
3. **Track:** a tracker on the footage drives the transform of the insert.
4. **Merge** the layers over the background with a light wrap so the subject sits in the light.
5. **Write** a PNG or EXR sequence; ffmpeg; `finish.mjs`.

## Pitfalls

Hard green edges and spill (spill removal and a light wrap); compositing in the wrong colour space; a keyed subject lit differently from the plate (fix the light, not the key; `guides/lighting.md`).

## Styles it makes best

`green-screen`, `green-screen-character`, `green-screen-article`, `green-screen-lighting`.
