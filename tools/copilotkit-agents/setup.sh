#!/bin/bash
# CopilotKit's open-source "always-on AI coworker" apps (all MIT), pinned to the reviewed commits:
#   OpenBot  - the workspace that bundles them (desktop app for Mac/Windows, or run from source)
#   OpenDots - OpenAI "dots" alternative: coworkers across text, calls and Slack
#   OpenFuse - (was OpenMuse) Meta "Muse" alternative: agent with browser, terminal, files
#   OpenDuet - Claude "Duet" alternative: proactive agent that keeps you in the loop
# Easiest: download the OpenBot desktop app from https://github.com/CopilotKit/OpenBot/releases/latest
# This script clones the sources and writes telemetry opt-outs into each .env.
# Usage: tools/copilotkit-agents/setup.sh [dir]
set -euo pipefail
DIR="${1:-$HOME/copilotkit-agents}"; mkdir -p "$DIR"
declare -A REF=(
  [OpenBot]=1e9ba86fb6a3db262ae51291fac00294a5dc8444
  [OpenDots]=521c8ce717a74b2a19cd643c88e5c9b5fd026fb2
  [openfuse]=34007f164c87831ccdf32c2fcdeb6564c9fb3d8d
  [OpenDuet]=55f1ef113584e748bc2abb7c0d8d97753e9748db
)
for r in "${!REF[@]}"; do
  [ -d "$DIR/$r/.git" ] || git clone -q https://github.com/CopilotKit/$r "$DIR/$r"
  git -C "$DIR/$r" checkout -q "${REF[$r]}"
  env="$DIR/$r/.env"; [ -f "$env" ] || { [ -f "$DIR/$r/.env.example" ] && cp "$DIR/$r/.env.example" "$env" || touch "$env"; }
  for kv in DO_NOT_TRACK=1 COPILOTKIT_TELEMETRY_DISABLED=1 OPENBOT_PRODUCT_TELEMETRY=0; do
    grep -q "^${kv%%=*}=" "$env" || echo "$kv" >> "$env"
  done
  echo "$r @ ${REF[$r]:0:7} -> $DIR/$r"
done
echo "Next: add your model key (e.g. ANTHROPIC_API_KEY) to each .env, then follow each README's 'Run from source'."
echo "In the OpenBot desktop app, also turn off usage sharing on its first setup screen."
