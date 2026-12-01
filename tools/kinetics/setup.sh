#!/bin/bash
# Camera-based kinetics: Sports2D (BSD-3) for 2D pose, joint angles and speeds from one phone video,
# plus kinetics.py for speed, jump height/power and bar-velocity (VBT) numbers.
# Optional: --pose2sim adds Pose2Sim (BSD-3) for multi-camera 3D -> OpenSim kinematics/inverse dynamics.
# Usage: tools/kinetics/setup.sh [--pose2sim]
#   then: tools/kinetics/analyze clip.mp4 --height 1.80 --mass 85 --jump   (or --load 100 --vbt --marker RWrist)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
command -v uv >/dev/null || { echo "install uv first: https://docs.astral.sh/uv/"; exit 1; }
uv venv -q --allow-existing --python 3.11 "$DIR/.venv"
uv pip install -q --python "$DIR/.venv/bin/python" "sports2d==0.8.35"
[ "${1:-}" = "--pose2sim" ] && uv pip install -q --python "$DIR/.venv/bin/python" pose2sim
cat > "$DIR/analyze" <<EOA
#!/bin/bash
# analyze <video> [--height m] [kinetics.py options]: Sports2D in metres, then the numbers.
set -euo pipefail
v="\$1"; shift; h=1.75; args=()
while [ \$# -gt 0 ]; do case "\$1" in --height) h="\$2"; shift 2;; *) args+=("\$1"); shift;; esac; done
out="\$(dirname "\$v")/sports2d_out"
MPLBACKEND=Agg "$DIR/.venv/bin/sports2d" --video_input "\$v" --show_realtime_results false --show_graphs false \\
  --to_meters true --first_person_height "\$h" --result_dir "\$out"
trc=\$(ls "\$out"/*/*_m_person00.trc | head -1)
"$DIR/.venv/bin/python" -I "$DIR/kinetics.py" "\$trc" "\${args[@]}"
echo "Skeleton video and joint angles: \$out"
EOA
chmod +x "$DIR/analyze"
echo "Ready: $DIR/analyze clip.mp4 --height 1.80 --mass 85 --jump"
