#!/usr/bin/env bash
# Clone and install the nine game-production repos at pinned commits into tools/game-repos/vendor/ (gitignored).
#   tools/game-repos/setup.sh            clone + install everything that runs on Linux
#   tools/game-repos/setup.sh --avatars  also download the Rocketbox avatars (mid level, 102 MB) and clips
# What each one is for and what needs your own PC (Unreal Engine 5, Windows, an NVIDIA GPU): README.md next to this.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p vendor; V="$PWD/vendor"
REPOS=(
  "ch-bas/rocketbox-threejs a50fabd"
  "GameFXAI/reverse-animate-anything 5aeda9f"
  "henney1000/3d-character-mocap-pipeline 0dc53cf"
  "azakhary/humanoit 29ef3b4"
  "earthtojake/swingverse e9239ac"
  "voyager-so/physika 3839fdf"
  "maxliebscher/WeedsJS 08ca83d"
  "DaxingVFX/UE-VFX-Skill 420d691"
  "c2h5oh0802/photo-to-playable-metahuman 78ee8a5"
)
for e in "${REPOS[@]}"; do
  r=${e% *}; c=${e#* }; d="$V/${r#*/}"
  if [ ! -d "$d/.git" ]; then git clone -q --filter=blob:none "https://github.com/$r.git" "$d"; fi
  git -C "$d" fetch -q --depth 1 origin "$c" 2>/dev/null || git -C "$d" fetch -q origin
  git -C "$d" -c advice.detachedHead=false checkout -q "$c" && echo "ok  $r @ $c"
done
step() { local l="$1" f="$V/$(echo "$1" | tr ' /()' '____').log"; shift; echo "--- $l"; ( "$@" ) > "$f" 2>&1 && echo "    installed" || echo "    FAILED (see $f)"; }
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 PUPPETEER_SKIP_DOWNLOAD=1
step "rocketbox-threejs loader" bash -c "cd '$V/rocketbox-threejs' && npm install --no-audit --no-fund && npm run build:lib"
step "reverse-animate-anything" bash -c "cd '$V/reverse-animate-anything' && npm install --no-audit --no-fund"
step "humanoit" bash -c "cd '$V/humanoit' && npm ci --no-audit --no-fund --ignore-scripts"
step "swingverse" bash -c "cd '$V/swingverse' && npm ci --no-audit --no-fund --ignore-scripts"
step "WeedsJS" bash -c "cd '$V/WeedsJS' && npm ci --no-audit --no-fund --ignore-scripts"
step "physika (python cli)" bash -c "cd '$V/physika' && python3 -m venv .venv && .venv/bin/pip install -q physika==0.2.1 && .venv/bin/physika --help"
if [ "${1:-}" = "--avatars" ]; then
  mkdir -p "$V/rocketbox-avatars" && cd "$V/rocketbox-avatars"
  for z in mid thumbs animations; do curl -sSL -o "$z.zip" "https://github.com/ch-bas/rocketbox-threejs/releases/latest/download/rocketbox-threejs-$z.zip" && unzip -q -o "$z.zip" -d "$z" && rm "$z.zip"; done
  echo "--- Rocketbox avatars in vendor/rocketbox-avatars"
fi
