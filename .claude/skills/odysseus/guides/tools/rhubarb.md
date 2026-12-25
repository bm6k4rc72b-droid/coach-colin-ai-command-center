# Rhubarb Lip Sync: mouth shapes timed to a voice

**Use it for** any talking cartoon or 3D character: it reads the voice and writes which mouth shape to show when. **Not for** near-real faces (MetaHuman with face capture).

**Licence and install.** Free and open source (MIT): https://github.com/DanielSWolf/rhubarb-lip-sync/releases. One program, no install.

**Start with `mouth.mjs`.** `node scripts/mouth.mjs make voice.wav --text script.txt --out mouth.json` runs Rhubarb when it is here and its own built-in way when it is not, checks the result, and feeds `puppet.mjs`, `host3d.mjs` and Blender (`guides/talking-characters.md`).

**How Claude drives it.** The command line: `rhubarb -f json -d script.txt -o mouth.json vo.wav`. Giving it the script (`-d`) makes it far more accurate. The JSON lists mouth cues (A to H, plus X for rest) with start and end times.

## Method

1. **Draw or model the mouth shapes** A to H and X (closed, slightly open, wide, round, F/V, L, and so on, as the Rhubarb page shows), in the character's style.
2. **Run Rhubarb** on each line of voice with its script text.
3. **Drive the mouth:** in `kit.js` or Remotion, pick the shape for the current time; in Blender or Synfig, key a switch or shape keys from the JSON; in OpenToonz, set the mouth level on the Xsheet.
4. **Check by eye** on the hard sounds (B, M, P must close; F and V touch the lip).

## Pitfalls

No script given (more wrong shapes); the mouth moving while the head and eyes stay dead (add blinks and small head moves); shapes held on ones in a film animated on twos (round to the film's timing).

## Styles it makes best

`limited-tv-animation-hanna-barbera`, `paper-cut-outs`, `stick-figure`, `flat-corporate-vector`, `puppets`, `live2d-vtuber-rig-live2d`.
