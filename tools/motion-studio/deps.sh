#!/usr/bin/env bash
# The extra parts the repositories need to run, installed inside vendor/ only (run setup.sh first). Package install scripts are switched off.
set -uo pipefail
cd "$(dirname "$0")/vendor" || exit 1
export npm_config_audit=false npm_config_fund=false PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
( python3 -m venv .venv && .venv/bin/pip install -q numpy scipy pillow fonttools potracer && echo "ok    python (.venv)" ) &
( cd code2image-master/runtime && npm install --ignore-scripts --silent && echo "ok    code2image" ) &
( cd open-mograph && npm ci --ignore-scripts --silent && npm run build --silent >/dev/null && echo "ok    open-mograph" ) &
( cd rudywizz-motion/skills/rudywizz-motion && mkdir -p node_modules && g=$(npm root -g)/playwright && if [ -d "$g" ]; then ln -sfn "$g" node_modules/playwright; else npm install --ignore-scripts --silent; fi && echo "ok    rudywizz-motion" ) &
wait
