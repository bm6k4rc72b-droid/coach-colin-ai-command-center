#!/usr/bin/env bash
# Clone VFX Forge (15 real-time WebGL2 effects, MIT) at a pinned commit into tools/vfx-forge/vendor/ (gitignored). Nothing to install.
#   tools/vfx-forge/setup.sh           clone
#   tools/vfx-forge/setup.sh --serve   clone, then serve it on http://localhost:8000 (add ?effect=meteor to pick one)
# It needs a real graphics card: in a cloud session without one, a page takes longer to open than its own renderer waits.
set -euo pipefail
cd "$(dirname "$0")"; d=vendor/vfx-forge; c=52b2b79; mkdir -p vendor
[ -d "$d/.git" ] || git clone -q --filter=blob:none https://github.com/kevintngo/vfx-forge.git "$d"
git -C "$d" -c advice.detachedHead=false checkout -q "$c" && echo "ok  kevintngo/vfx-forge @ $c"
if [ "${1:-}" = "--serve" ]; then cd "$d" && exec python3 -m http.server 8000; fi
