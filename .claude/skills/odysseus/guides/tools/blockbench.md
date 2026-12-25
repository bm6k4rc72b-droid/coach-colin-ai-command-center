# Blockbench: quick low-poly props and models

**Use it for** simple low-poly and blocky props, set pieces and characters made in minutes: a stool, a crate, a sword, a cart, a small house. Good for low-poly and voxel looks and for game-style assets. **Not for** detailed or smooth models (Blender), people with real anatomy (MPFB), or sculpted shapes.

**Licence and install.** Open source (GPL-3.0): https://blockbench.net. A small desktop app (`winget install JannisX11.Blockbench`), or the web app at https://web.blockbench.net with nothing to install.

**How Claude drives it.** A Blockbench model (`.bbmodel`) is JSON: boxes with positions, sizes, rotations and texture faces, so Claude can write a first draft of a prop as text and the maker opens it to adjust. Blockbench also has a JavaScript plugin API for batch exports. Models leave as glTF (`.gltf`/`.glb`) or OBJ.

## Method

1. **Size to the set.** Agree the unit first (1 Blockbench unit = 1/16 of a block; pick a real scale, e.g. 16 units = 1 m) so the prop needs no guessing when it lands in the scene.
2. **Block out** with boxes, the silhouette first, then the details that read at the film's size.
3. **Paint** the texture in Blockbench's paint tools, or use flat colours per face for a clean low-poly look. Keep the palette from the film's look card.
4. **Pivot points** where the prop turns or opens (a lid, a wheel), so it can be animated in Blender or three.js.
5. **Export glTF** (`File > Export > Export glTF Model`), then load it into Blender or `film.html`. Use the reported bounding box to scale it and put it on the ground.
6. **Check** the prop in the real shot, not alone: `node scripts/bkit.mjs check` for Blender shots, the frame strip for three.js.

## Pitfalls

Mixed scales between props; textures blurred by filtering (use nearest-neighbour for pixel textures); a pivot left at the origin so the lid swings from the floor; too many tiny boxes where one texture would do.

## Styles it makes best

`low-poly`, `voxel`, `minecraft`, toy and diorama looks, game-style explainers.
