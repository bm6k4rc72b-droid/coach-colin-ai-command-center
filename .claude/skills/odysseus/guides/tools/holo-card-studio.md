# Holo Card Studio: foil and lenticular collectible cards in Blender and the browser

**Use it for** a collectible-card shot: art floating in layers under a rainbow foil, or a lenticular card that flips between two pictures as it tilts, as a Blender render and as a three.js page the viewer can tilt. **Not for** printing a real card, or copying a real card game's frame, logo or set symbol.

**Licence and install.** Open source, MIT (the licence leaves out the sample artwork and any uploaded references: never reuse those): https://github.com/EverettFish/holo-card-studio. Free. Needs Blender and Node. Its setup script can download its own Blender 4.5; ask before running it, and prefer the maker's own Blender.

**How it runs.** It is a Codex skill. Odysseus does not run its scripts: it borrows the method (`guides/blender-recipes.md`, Holo foil card and Lenticular flip card) and builds the card in the maker's own Blender. If the maker wants the original pipeline, they run it themselves in its own folder.

## Method inside an Odysseus project

1. Pick the look: layered foil (`holographic-print`, `foil-print`) or a lenticular flip (`lenticular-print`), for a `collectible-card-reveal` or `trading-card` shot.
2. Make the four layers (subject, background, lineart, text) or the A/B pair at the same size, and run the checks in the recipe before any build.
3. Build the card from the recipe numbers in the maker's Blender, pack the images, save the .blend.
4. Test stills: front, tilted, and the flip frame. Check that the text never mirrors and the face stays readable.
5. Render the loop under `watch.mjs` and run the usual audits.
6. Optional web version: a three.js page (`guides/tools/threejs.md`) with the same layers. Clamp the tilt (about ±0.65 rad across, ±0.43 up and down), ease toward the pointer with 1 − exp(−dt × 8), honour reduced motion, and cap the pixel ratio at 1.75.

## Pitfalls

- Its lenticular build uses the old compositor and `action.fcurves`, so in Blender 5 the glow and the easing are skipped without a warning. Use our recipe.
- Its card build switches Blender's interface language and saves preferences. Run on its own, it changes the maker's own Blender settings.
- It forces OptiX: on AMD, Intel or Apple graphics it renders on the CPU.
- Ignore its committed `.pyc` files: they cannot be checked against the source.
- A badly matched A/B pair flips like a cut: run the edge-correlation check first.

## Styles it makes best

`collectible-card-reveal`, `trading-card`, `holographic-print`, `lenticular-print`, `foil-print`, `holographic-sticker-portrait`.
