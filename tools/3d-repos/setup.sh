#!/usr/bin/env bash
# Clone the five 3D-pipeline repos at pinned commits into tools/3d-repos/vendor/ (gitignored).
#   tools/3d-repos/setup.sh          clone everything + install the Poly Haven and Blender MCP add-ons into Blender
#   tools/3d-repos/setup.sh --gpu    also build the Python envs for MapAnything, Hunyuan3D-2 and UniRig (NVIDIA CUDA GPU only)
# What each one does and which need a GPU: README.md next to this.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p vendor; V="$PWD/vendor"
REPOS=(
  "facebookresearch/map-anything b9e220c"
  "ahujasid/blender-mcp ed60f22"
  "Tencent-Hunyuan/Hunyuan3D-2 f8db630"
  "VAST-AI-Research/UniRig 6793c66"
  "Poly-Haven/polyhavenassets 014da32"
)
for e in "${REPOS[@]}"; do
  r=${e% *}; c=${e#* }; d="$V/${r#*/}"
  if [ ! -d "$d/.git" ]; then git clone -q --filter=blob:none "https://github.com/$r.git" "$d"; fi
  git -C "$d" fetch -q origin 2>/dev/null || true
  git -C "$d" -c advice.detachedHead=false checkout -q "$c" && echo "ok  $r @ $c"
done
step() { local l="$1" f="$V/$(echo "$1" | tr ' /()' '____').log"; shift; echo "--- $l"; ( "$@" ) > "$f" 2>&1 && echo "    installed" || echo "    FAILED (see $f)"; }
# Blender add-ons (no GPU needed). Needs a blender binary on PATH (apt-get install -y blender).
if command -v blender >/dev/null; then
  ADDONS=$(blender -b --factory-startup --python-expr "import bpy;print('ADDONS='+bpy.utils.user_resource('SCRIPTS',path='addons',create=True))" 2>/dev/null | sed -n 's/^ADDONS=//p')
  step "Poly Haven Assets add-on" bash -c "rm -rf '$ADDONS/polyhavenassets' && cp -r '$V/polyhavenassets' '$ADDONS/polyhavenassets' && rm -rf '$ADDONS/polyhavenassets/.git'"
  step "Blender MCP add-on" cp "$V/blender-mcp/addon.py" "$ADDONS/blender_mcp_addon.py"
  echo "    add-ons in $ADDONS (enable them in Edit > Preferences > Add-ons)"
else
  echo "--- no blender on PATH: skipped the add-on install (apt-get install -y blender, then run this again)"
fi
if [ "${1:-}" = "--gpu" ]; then
  command -v nvidia-smi >/dev/null || { echo "--gpu needs an NVIDIA GPU with CUDA (nvidia-smi not found)"; exit 1; }
  step "MapAnything (Apache-2.0 weights)" bash -c "cd '$V/map-anything' && python3 -m venv .venv && .venv/bin/pip install -q torch torchvision && .venv/bin/pip install -q -e '.[all]'"
  step "Hunyuan3D-2" bash -c "cd '$V/Hunyuan3D-2' && python3 -m venv .venv && .venv/bin/pip install -q torch torchvision && .venv/bin/pip install -q -r requirements.txt && .venv/bin/pip install -q -e . && (cd hy3dgen/texgen/custom_rasterizer && ../../../.venv/bin/python setup.py install) && (cd hy3dgen/texgen/differentiable_renderer && ../../../.venv/bin/python setup.py install)"
  step "UniRig" bash -c "cd '$V/UniRig' && python3 -m venv .venv && .venv/bin/pip install -q torch torchvision && .venv/bin/pip install -q -r requirements.txt"
fi
