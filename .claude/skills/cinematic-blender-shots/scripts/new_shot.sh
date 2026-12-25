#!/bin/bash
# new_shot.sh TARGET_DIR : set up a complete shot project (camera, light, material, modelling, preview, render, haze, grade, encode tools) ready to fill
set -e; K="$(cd "$(dirname "$0")/.." && pwd)"; L="$K/library"; [ -d "$L" ] || L="$K/../../source"; [ -f "$L/lib/core.py" ] || { echo "library not found next to the skill; run install.sh from the repository"; exit 2; }; L="$(cd "$L" && pwd)"
D="$1"; [ -n "$D" ] || { echo "usage: new_shot.sh TARGET_DIR"; exit 2; }; [ -n "$(ls -A "$D" 2>/dev/null)" ] && { echo "$D is not empty. Give me a new folder, so that nothing of yours is overwritten"; exit 2; }
mkdir -p "$D"/{lib/mats,assets,fx,pipeline,matchmove,refs,textures,out,render,qa}; cp "$L"/*.sh "$L"/*.py "$D/"; cp "$L"/lib/{__init__,core,materials,textures}.py "$D/lib/"; cp "$L"/lib/mats/{__init__,base,kit_roof,vehicles,people,street}.py "$D/lib/mats/"; cp "$L"/assets/{__init__,kit_roof,trees}.py "$D/assets/"; cp "$L"/fx/*.{py,sh} "$D/fx/"; cp "$L"/pipeline/*.py "$D/pipeline/"; cp "$K"/scripts/matchmove/*.py "$D/matchmove/"
cp "$K"/templates/shot.py "$D/lib/shot.py"; cp "$K"/templates/{shot.json,look.json,BRIEF.md} "$D/"; cp "$K"/templates/assets/*.py "$D/assets/"; cp "$K"/templates/scene.py "$D/scene.py"
echo "Project ready in $D
 1  cd \"$D\" && \"\${PYTHON:-python3}\" lib/textures.py   (about a minute: makes the brick, stucco, asphalt ... maps)
 2  ./preview.sh example_block out/first.png --shot 5     (works at once, with the camera_keys in shot.json)
 3  for a clip of your own, put its camera in matchmove/solve.json   (track.py, solve.py, level.py: chapter 2)
 The library also has finished, film-tested modules to copy from: $L/assets"
