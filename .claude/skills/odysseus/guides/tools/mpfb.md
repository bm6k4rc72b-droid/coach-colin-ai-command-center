# MPFB (MakeHuman for Blender): base human bodies

**Use it for** quick, well-built human bodies in Blender with a rig, to dress and pose for stylised or near-real characters, background people and crowds. Never model a hero person by hand (`guides/blender.md`). **Not for** near-real faces in close-up (MetaHuman in Unreal) or cartoon proportions without shaping.

**Licence and install.** Free and open source; the bodies it makes may be used in any work. Install the MPFB extension in Blender (Edit > Preferences > Get Extensions, or the MakeHuman community site): https://static.makehumancommunity.org/mpfb.html.

**How Claude drives it.** Through Blender's Python and the connector: MPFB adds operators and a panel; Claude sets body sliders (age, weight, height, proportions), adds a rig and clothes, and poses it.

## Method

1. **Body to the character sheet:** age, build, height and proportions from `guides/characters.md`; invented, never a real person.
2. **Rig:** the default skeleton (or a game skeleton for Mixamo motions, `guides/tools/mixamo.md`).
3. **Clothes and hair** from MPFB's library or Blender garments fitted to the body.
4. **Style it:** toon or inked shading, or a faceted statue, to match the film's look, not the default skin.
5. **Pose and animate** as in `guides/blender.md`.

## Pitfalls

The default look left as it is (it reads as stock); every background person with the same body (vary three or four); a heavy subdivided mesh for tiny figures (use the low-poly proxy).

## Styles it makes best

`giant-set-tiny-figures`, `crowd-statistic`, `detective-hud`, `figure-adrift`, `2d-characters-in-3d`.
