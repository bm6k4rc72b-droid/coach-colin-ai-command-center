#!/bin/bash
# browser-use/web-ui (MIT): a local web page where an AI agent drives a real browser for you.
# Pinned to the commit scanned with SkillSpector. Run it on YOUR computer so the agent uses your own,
# already-logged-in Chrome (you never type passwords into the agent).
# Usage: tools/browser-use-webui/setup.sh [dir]   then: cd <dir> && ANONYMIZED_TELEMETRY=false .venv/bin/python webui.py --ip 127.0.0.1 --port 7788
set -euo pipefail
DIR="${1:-$HOME/browser-use-web-ui}"
REF=e5355a0442da4bfd8d01a638ca4e365b844db863
command -v uv >/dev/null || { echo "Install uv first: https://docs.astral.sh/uv/"; exit 1; }
[ -d "$DIR/.git" ] || git clone -q https://github.com/browser-use/web-ui "$DIR"
git -C "$DIR" fetch -q --depth 1 origin "$REF" 2>/dev/null || true
git -C "$DIR" checkout -q "$REF"
cd "$DIR"
uv venv -q --allow-existing --python 3.11 .venv
uv pip install -q --python .venv/bin/python -r requirements.txt
.venv/bin/python -m playwright install chromium
[ -f .env ] || cp .env.example .env
grep -q '^ANONYMIZED_TELEMETRY=' .env && sed -i.bak 's/^ANONYMIZED_TELEMETRY=.*/ANONYMIZED_TELEMETRY=false/' .env || echo 'ANONYMIZED_TELEMETRY=false' >> .env
echo "Ready. 1) Put your ANTHROPIC_API_KEY (or another model key) in $DIR/.env"
echo "       2) To use your logged-in Chrome: set BROWSER_PATH and BROWSER_USER_DATA in .env, close Chrome"
echo "       3) cd $DIR && ANONYMIZED_TELEMETRY=false .venv/bin/python webui.py --ip 127.0.0.1 --port 7788  -> open http://127.0.0.1:7788"
