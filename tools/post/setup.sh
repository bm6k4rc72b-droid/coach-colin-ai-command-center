#!/usr/bin/env bash
# Post-production kit: LUTs, CC0 sound effects, and editing tools. Idempotent.
#   bash tools/post/setup.sh [dir]   (default: ~/.post-kit)
set -euo pipefail
DIR="${1:-$HOME/.post-kit}"; mkdir -p "$DIR"; cd "$DIR"
clone() { [ -d "$2/.git" ] || git clone -q https://github.com/$1 "$2"; git -C "$2" fetch -q --depth 1 origin "$3" && git -C "$2" checkout -q "$3"; }
clone slaycamera/luts luts a170904                         # 5 cinematic .cube LUTs, CC BY 4.0 (credit "slay")
clone ignition-bench/sound-library sound-library 2573312   # CC0 sound effects
clone novincode/atomcut-library atomcut-library 05e3181    # ~700 CC0 SFX: impacts, risers, whooshes (Kenney, OpenGameArt)
pip install -q auto-editor scenedetect[opencv] ffmpeg-normalize piper-tts skia-python \
  demucs deepfilternet matchering colour-science opencolorio opentimelineio
echo "post kit ready in $DIR"
