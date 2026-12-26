#!/bin/bash
# TripoSR (MIT, VAST AI Research with Stability AI): one picture -> a coloured mesh, on an ordinary processor, in about a minute.
# Usage: tools/triposr/setup.sh [dir]   then: <dir>/env/bin/python tools/triposr/run.py <dir>/repo <dir>/weights picture.png out
# Needs about 8 GB of memory, 1.7 GB of weights (huggingface.co/stabilityai/TripoSR) and about 3 GB of Python packages.
set -euo pipefail
DIR="${1:-$HOME/TripoSR}"; mkdir -p "$DIR/weights"
[ -d "$DIR/repo/.git" ] || git clone -q https://github.com/VAST-AI-Research/TripoSR "$DIR/repo"
git -C "$DIR/repo" checkout -q 107cefd || echo "Using the newest TripoSR instead of the checked one."
[ -d "$DIR/env" ] || python3 -m venv "$DIR/env"
"$DIR/env/bin/pip" install -q torch transformers==4.46.3 einops omegaconf scikit-image opencv-python-headless trimesh rembg pillow numpy huggingface_hub
for f in config.yaml model.ckpt; do [ -s "$DIR/weights/$f" ] || curl -fL --retry 3 -o "$DIR/weights/$f" "https://huggingface.co/stabilityai/TripoSR/resolve/main/$f"; done
echo "Ready. Put the mesh into a game's model pack with titans/tools/i3d.py, then slim it with titans/tools/slim.mjs."
