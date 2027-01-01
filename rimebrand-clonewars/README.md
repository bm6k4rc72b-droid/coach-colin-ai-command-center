# Clone Wars: The Outer Rim

A personal reskin of Rimebrand. Same controls, missions, and destruction. Anakin Skywalker and Obi-Wan Kenobi are the playable Jedi. Separatist droids replace the old enemies.

Star Wars names are used because this is a personal project. Art and saber sounds are original or synthesised. See `MAPPING.md`.

## Play

Open `index.html`. To rebuild:

```
cd titans && npm install
cd ../rimebrand-clonewars && node build.mjs
```

The published copy is meant to live at `/rimebrand-clonewars/`.

## Controls

- WASD and mouse. Shift runs. Space jumps, twice in the air for a Force jump.
- Left click cuts. Hold for a heavy cut. Right click or C guards and deflects bolts.
- Q Force push. E Force pull, release to throw, F charges the throw.
- Hold F for Force lightning. R throws the saber. Hold X for a Force barrier.
- T Force fury. H bacta. Z ignites the saber. V changes view. G opens the power wheel.
- Switch Jedi from the title screen or the pause menu.

## Test

```
node tests/play.mjs
```

Open-source pieces used in this pass, and the ones that did not fit, are listed in `CREDITS.md`. Jedi and clone bodies are still the game's skinned meshes, not film scans. Movement uses Mesh2Motion clips (CC0): Anakin plays them on his realistic skeleton, and Obi-Wan, clones, droids, Ventress and Dooku play the same library retargeted onto the game rig. The distant backdrop is a CC0 shrine scan.
