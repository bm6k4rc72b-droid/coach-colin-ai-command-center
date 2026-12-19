#!/usr/bin/env bash
# Installs the web animation libraries and clones affectUI (React components for AI-agent UIs).
set -euo pipefail
cd "$(dirname "$0")"
npm install --no-audit --no-fund
if [ ! -d vendor/affectui ]; then
  git clone --depth 1 https://github.com/flohoeller/affectui vendor/affectui && rm -rf vendor/affectui/.git
fi
echo "Done. Smoke test: python3 -m http.server 8765, then open http://localhost:8765/examples/smoke.html"
