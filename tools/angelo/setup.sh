#!/usr/bin/env bash
# Install Angelo 3.3.1 for Linux (GPL, an AI-assisted app based on Blender 5.3.1) into tools/angelo/vendor/ (gitignored).
# Needs angelo.studio and downloads.angelo.studio on the environment's allowed hosts. On Mac or Windows, use the installer from angelo.studio.
#   tools/angelo/setup.sh                      download, check, unpack
#   tools/angelo/vendor/Angelo-3.3.1-linux-x64/angelo -b --python script.py     run without a window
set -euo pipefail
cd "$(dirname "$0")"; v=3.3.1; sum=a61ff36e98a106870a8b3602eea70817e87f4acfb462e8387c885263a34be90c; f=Angelo-$v-linux-x64.tar.xz; mkdir -p vendor; cd vendor
[ -d "Angelo-$v-linux-x64" ] && { echo "already here"; exit 0; }
curl -fsS -o "$f" "https://downloads.angelo.studio/$v/$f"; echo "$sum  $f" | sha256sum -c -; tar -xf "$f" && rm "$f"; ls "Angelo-$v-linux-x64" | head -20
