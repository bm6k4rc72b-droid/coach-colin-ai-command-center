# Explosions solved as fluids

Two Mantaflow simulations made in Blender, rendered with Cycles and packed into small picture sheets the games play back.

1. `blender -b -P bake.py`: simulates and renders the fireball and the ground dust (read the top of the file for its arguments). It was run with the Blender build in `tools/angelo`; the system Blender here crashes on the fluid bake.
2. `pack.py`: packs 64 frames into an 8 x 8 sheet. Red is fire, green is light on the smoke, blue is thickness. Writes `sheets.js`.
3. `flip.js`: `flipbooks(THREE, scene, { max })` gives `boom`, `dust`, `tick` and `clear`, all drawn in one call.

Used in Ninth & Nowhere, Gutterlight, Cinderwild, Raven's Creed and the six games in `titans`.
