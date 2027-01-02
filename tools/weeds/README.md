# Weeds

Fifteen wild plants from [WeedsJS](https://github.com/maxliebscher/WeedsJS) (MIT), baked small enough to sit inside a game.

- `bake.mjs`: `node tools/weeds/bake.mjs <WeedsJS checkout with three in node_modules>` writes `plants.js`.
- `plants.js`: 3,434 triangles in all.

`titans/shared/03-wicked.js` plants them in any meadow that lists them (`plants: [[name, how many across, where clumps begin, tint]]`). They share the meadow's ground, wind and footprints. Used in Rimebrand, Faultborn, Ombra Protocol and Ninth & Nowhere.
