#!/bin/bash
# Installs the captions tool: faster-whisper (MIT) for word timestamps + ffmpeg/libass to burn them.
# Usage: tools/captions/setup.sh   then: tools/captions/captions in.mp4 out.mp4 --style pop --upper
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
command -v ffmpeg >/dev/null || { echo "install ffmpeg first"; exit 1; }
command -v uv >/dev/null || { echo "install uv first: https://docs.astral.sh/uv/"; exit 1; }
uv venv -q --allow-existing --python 3.11 "$DIR/.venv"
uv pip install -q --python "$DIR/.venv/bin/python" "faster-whisper==1.2.1"
cat > "$DIR/captions" <<EOW
#!/bin/bash
exec "$DIR/.venv/bin/python" -I "$DIR/captions.py" "\$@"
EOW
chmod +x "$DIR/captions"
echo "Ready: $DIR/captions in.mp4 out.mp4 --style pop|highlight|karaoke --upper --emphasis 'nothing,free'"
echo "(The Whisper model downloads from Hugging Face on first run.)"
