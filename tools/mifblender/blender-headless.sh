#!/bin/bash
# Start Blender on a virtual display with the MifBlender add-on listening on localhost:8792 (cloud sessions / Linux).
# Usage: tools/mifblender/blender-headless.sh [start|stop|status]
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"; PORT="${MIF_BLENDER_PORT:-8792}"
LOG="${TMPDIR:-/tmp}/mifblender.log"
up() { python3 -c "import socket,sys; s=socket.socket(); s.settimeout(1); sys.exit(s.connect_ex(('127.0.0.1',$PORT)))"; }
case "${1:-start}" in
  start)
    command -v blender >/dev/null || { echo "Blender is not installed (apt-get install -y blender xvfb)"; exit 1; }
    [ -d "$DIR/.venv" ] || { echo "run tools/mifblender/setup.sh first"; exit 1; }
    up && { echo "already running on :$PORT"; exit 0; }
    nohup xvfb-run -a -s "-screen 0 1920x1080x24" blender --python "$DIR/start_addon.py" >"$LOG" 2>&1 &
    for _ in $(seq 90); do up && { echo "MifBlender listening on :$PORT (log $LOG)"; exit 0; }; sleep 1; done
    echo "add-on did not start; see $LOG"; tail -20 "$LOG"; exit 1 ;;
  stop) pkill -f "start_addon.py" || true; echo stopped ;;
  status) up && echo running || echo stopped ;;
esac
