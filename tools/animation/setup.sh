#!/bin/bash
# Free animation toolkit (from the sahni.ai reel): Manim + Motion Canvas (+ Theatre.js) set up here and runnable by Claude;
# FreeMoCap with --mocap (webcam motion capture, run on your computer); desktop apps listed with --desktop.
# Usage: tools/animation/setup.sh [--mocap] [--desktop]
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
for a in "$@"; do case "$a" in --mocap) MOCAP=1;; --desktop) DESKTOP=1;; esac; done
command -v uv >/dev/null || { echo "install uv first: https://docs.astral.sh/uv/"; exit 1; }
command -v ffmpeg >/dev/null || echo "warning: ffmpeg not found (Linux: apt-get install ffmpeg, Mac: brew install ffmpeg)"
if ! pkg-config --exists pangocairo 2>/dev/null; then
  echo "Manim needs Pango/Cairo headers. Linux: sudo apt-get install -y libpango1.0-dev libcairo2-dev pkg-config"
  echo "                                    Mac:   brew install pango cairo pkg-config"
  exit 1
fi
# Manim Community 0.22.1 (MIT): 3Blue1Brown-style math/explainer animation in Python
uv venv -q --allow-existing --python 3.12 "$DIR/.venv"
uv pip install -q --python "$DIR/.venv/bin/python" "manim==0.22.1"
# FreeMoCap 1.0.28 (AGPL-3.0): markerless motion capture from webcams, exports to Blender
[ -n "${MOCAP:-}" ] && { uv venv -q --allow-existing --python 3.12 "$DIR/.venv-mocap"; uv pip install -q --python "$DIR/.venv-mocap/bin/python" "freemocap==1.0.28"; echo "FreeMoCap: $DIR/.venv-mocap/bin/freemocap"; }
# Motion Canvas 3.17.2 (MIT) + Theatre.js 0.7.2 (core Apache-2.0, studio AGPL-3.0): code-driven video and web timelines
(cd "$DIR/motion-canvas" && npm install --no-audit --no-fund --silent)
if [ -n "${DESKTOP:-}" ]; then cat <<'EOT'
Desktop apps (install on your computer from the official releases):
  Friction (GPL-3.0)       2D motion graphics, After Effects-style   https://friction.graphics  (github.com/friction2d/friction/releases)
  OpenToonz 1.8 (BSD-3)    frame-by-frame + Xsheet (Ghibli lineage)  https://opentoonz.github.io  (github.com/opentoonz/opentoonz/releases)
  Natron (GPL-2.0)         node-based compositing, roto, tracking    https://natrongithub.github.io (github.com/NatronGitHub/Natron/releases)
  Synfig (GPL-3.0)         vector 2D animation with bones            https://www.synfig.org/download-stable
  Pencil2D 0.7 (GPL-2.0)   simple hand-drawn 2D animation            https://www.pencil2d.org/download
  Effekseer (MIT)          particle/VFX effects for games            https://effekseer.github.io/en/download.html
EOT
fi
echo "Ready:"
echo "  Manim:         $DIR/.venv/bin/manim -qm -r 1080,1920 $DIR/examples/manim_reel.py SpeedCurve"
echo "  Motion Canvas: cd $DIR/motion-canvas && npm start   (editor)   or   npm run render   (headless MP4)"
