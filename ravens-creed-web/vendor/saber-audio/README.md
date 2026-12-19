# Saber sound font (recorded)

The Saber Lab's recorded lightsaber clips, played by `src/6u-saberlab.js` the way the lab's `saber-audio.mjs` plays them.
`build.mjs` packs every `.flac` here into one base64 JSON: inline in `ravens-creed.html`, and `build/saberpack.txt`
beside the artifact page (`index.html` fetches it).

| Bank | Clips | From |
| --- | --- | --- |
| `unicorn` (default) | ignite, hum, swing1-3, clash, block, retract | Saberwave FX "Unicorn" sound-font sneak peek (Instagram reel DSK_4C-kbCx) |
| `orig` (lab label "aggressive original") | ignite, hum, swing-1/2/3-aggressive, clash, retract, training-blaster | the lab's base set |
| `lost`, `bright`, `red`, `generator`, `dusk`, `afterglow`, `tierfon` | ignite, hum, swing1, swing2, block | the lab's banks |

Formats: lossless FLAC of the lab's 44.1 kHz 16-bit stereo WAVs (sample-exact, so the hum loops stay seamless).
Cut points and processing: `source.json`.

**Licensing.** These are excerpts of third-party sound-font demos (Saberwave FX, including "Lost & Found"), supplied by
the user. They are fine for a private build; before hosting the game publicly, get permission from Saberwave FX or
swap in sound fonts you have a licence for (the engine falls back to its synthesised bank if this folder is empty).
