# Synfig: vector cut-out characters with bones

**Use it for** 2D characters built from vector parts and moved with bones and tweens: explainer hosts, cut-out comedy, paper-puppet stories, limited TV animation. **Not for** frame-by-frame drawn motion (OpenToonz, Krita, Pencil2D) or 3D.

**Licence and install.** Free and open source (GPL): https://www.synfig.org. Command-line renderer: `synfig`.

**How Claude drives it.** Synfig files (`.sif`, `.sifz`) are XML, so Claude can write or change layers and keyframes; most makers will rig characters in Synfig Studio by hand and let Claude write the shot timing. Render: `synfig shot.sif -t png -o frames/frame.png --time 0` or a frame range.

## Method

1. **Character sheet first:** front, three-quarter and side, each body part a separate layer (head, torso, upper arm, forearm, hand, legs), cut at the joints with overlap.
2. **Skeleton layer** with bones; link each part to its bone.
3. **Mouths:** 6 to 8 mouth shapes as a switch layer, timed with Rhubarb (`guides/tools/rhubarb.md`).
4. **Animate in Animation mode:** key poses first, then breakdowns, ease in and out; hold poses on twos for the limited-animation feel.
5. **Render** PNG frames at the film's size; ffmpeg; `finish.mjs`; the mix.

## Pitfalls

Parts cut without overlap (gaps at joints when they bend); every part moving at once (move the main action, hold the rest); tween-everything floatiness (hold and snap like limited TV animation).

## Styles it makes best

`paper-cut-outs`, `limited-tv-animation-hanna-barbera`, `flat-corporate-vector`, `vector-flash-animation`, `puppets`.
