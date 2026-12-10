#!/bin/bash
# MifBlender (mifsopo1/MifBlender): an AI assistant works inside a running Blender through 741 checked tools, each call one
# undo step. Installs the pinned mifblender-mcp package from PyPI (its server licence allows sharing only via the official
# download, so nothing of it is copied into this repo).
# On your computer (Blender closed):  tools/mifblender/setup.sh --desktop   (runs the official setup: add-on + AI apps)
# Cloud session / Linux headless:     tools/mifblender/setup.sh && tools/mifblender/blender-headless.sh start
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"; VER=1.5.4
command -v uv >/dev/null || { echo "install uv first: https://docs.astral.sh/uv/"; exit 1; }
if [ "${1:-}" = "--desktop" ]; then exec uvx "mifblender-mcp==$VER" setup; fi
uv venv -q --allow-existing --python 3.12 "$DIR/.venv"
uv pip install -q --python "$DIR/.venv/bin/python" "mifblender-mcp==$VER"
echo "Installed mifblender-mcp $VER. Start Blender with the add-on: $DIR/blender-headless.sh start"
