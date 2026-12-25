# three.quarks: sparks, fire, smoke and trails for three.js films

**Use it for** particle effects inside a three.js film (`guides/tools/threejs.md`): sparks off a grinder, embers, dust kicked up, smoke puffs, magic trails, rain, snow, confetti, an explosion that throws debris. **Not for** a drawn or inked look (use the cel effect cards in `guides/tools/sakuga-vfx.md`), Blender films (use Blender's own particles), or a single flash a shape can draw.

**Licence and install.** Free and open source (MIT): https://github.com/Alchemist0823/three.quarks. `npm install three.quarks`, or load its module build in the page beside three.js. Nothing to pay and no key. A free visual editor at quarks.art/create designs an effect and exports it as JSON.

**How Claude drives it.** In `film.html`: make one `BatchedRenderer`, add it to the scene, build each effect as a `ParticleSystem` (emitter shape, start life, speed, size, colour, a texture, the render mode: billboard, stretched, mesh or trail), add its emitter to the scene and the system to the renderer, then call `batchRenderer.update(delta)` every frame. Effects made in the editor load with `QuarksLoader`.

## Method

1. **Drive it from the film's clock, never the wall clock.** The render tool steps frames; pass the fixed frame time (1 / fps) to `update`, and build the effect fresh with a fixed random seed when the film seeks, or frames rendered in parts will not match.
2. **One cause, then the effect.** Particles start the frame the tool touches the surface or the blast lands, from that point, and fall with gravity. Sparks that start before the contact fail the logic gate (`guides/remake.md`).
3. **Fewer, bigger, slower** reads better on a phone than thousands of specks. Stretched sparks and short trails sell speed.
4. **Match the palette and light.** Colours from the style's palette; additive blending for fire and sparks only; smoke uses normal blending and fades out, never pops out.
5. Check a still at the peak (`render.mjs --still`) before the full render.

## Pitfalls

Effects that run at a different speed in the render than in preview (wall-clock delta); soft particles cut by walls (WebGL needs a depth pre-pass for soft edges); every effect additive, which washes the frame white; particles that never die and pile up over a long shot.

## Styles it makes best

`low-poly`, `game-engine-scenes`, `machinima-real-time-engine`, and the 3D explainer styles found with `find.mjs "3d explainer"`.
