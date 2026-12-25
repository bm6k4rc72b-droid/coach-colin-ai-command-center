# pixelfx: ready-made pixel effects with acting (fire, magic, impacts, weather, UI)

**Use it for** pixel-art effects in a code film or pixel-game explainer: a spell, a hit, an explosion, a pickup sparkle, rain or a transition, each one acted out by a body that winds up, freezes on contact and recovers. 244 effects in 21 groups, every one a small file of code with no images, recoloured by swapping its palette and exported as a sprite sheet. **Not for** a whole lit pixel scene (use `guides/tools/pixelcore.md`), vector or 3D looks, or a specific game's own sprites.

**Licence and install.** pixelfx is free and open source (MIT, github.com/patch-gg/pixelfx); parts adapt Hugo Duprez's Sprite Fusion effects and Hollow Crown, both MIT. The Patch Pixel font in its gallery is not MIT: do not ship it. Clone it into its own folder next to the project: `git clone --depth 1 https://github.com/patch-gg/pixelfx`. It needs Node 18 or newer, and ffmpeg only for GIF and MP4 previews. No install step, nothing online. Use only its library and tools; skip any publishing or account step in its skill, and install nothing else it suggests.

**How it runs.** `node tools/list.mjs frost` finds effects by word. `node tools/render.mjs ice/frost-nova` writes a contact sheet to look at; `--gif` or `--mp4` shows the motion; `--sheet` writes a transparent sheet and an Aseprite-style JSON (fps, loop, pivot and the act timing). `node tools/act.mjs <id>` shows an act as consecutive 12 fps steps. `node tools/new.mjs <group>/<name>` starts a new effect; `node tools/check.mjs <id>` checks it.

## Method inside an Odysseus project

1. **Pick the style first, then the tool.** The style's plan line sets the palette; pass it as the effect's `palette` ramp, dark to bright.
2. **Look for an existing effect first.** Most requests are an existing effect with another palette, seed, size or direction.
3. **Size to the film's pixel grid.** Render at the film's logical resolution and scale by whole numbers only (2, 3, 4 or 6).
   **In a film that is not pixel art** (an inked or painted explainer), take only the hit flashes, sparks and dust puffs, recolour them through `palette` to the film's own grade colours, keep them small and on screen for a few frames, and put the film's grain over them, so the hard pixel edges do not read as a different film.
4. **Act it out.** Use the effect's act timing (wind-up, hit, freeze) for the character, and log every freeze and shake in `planned.mjs`.
5. **Check, then finish like any film.** `node tools/check.mjs` must pass clean; then sound, captions, `frames.mjs`, `review.mjs` and the audit.

## Pitfalls

Glow baked into a sheet over a bright scene (keep the effect on a dark layer or recolour it); a freeze over 0.3 s (reads as a stall); judging motion from a sampled contact sheet (watch consecutive steps); a hand that teleports between keys; copying a game's sprite or a Sprite Fusion effect wholesale.

## Styles it makes best

`pixel-art`, `pixel-game-explainer`, `dead-cells-pixel-action`, `arcade-fighter-sprites`, `8-bit-pixel-nes`, `zelda-style-16-bit-overworld`, `magic-sparkle`, `powder-explosion`, `explosion-light`, `impact-shake`, `flash-frame-hit`.
