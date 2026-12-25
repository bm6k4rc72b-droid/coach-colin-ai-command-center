#!/usr/bin/env bash
# Adds the two large folders left out of .claude/skills/odysseus (vendor/, scripts/blender/), at the reviewed commit.
set -euo pipefail
SHA=3370b3ab; DEST="$(cd "$(dirname "$0")/.." && pwd)/.claude/skills/odysseus"; TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
git clone --filter=blob:none --no-checkout https://github.com/shihaanhussain/odysseus "$TMP/o"
git -C "$TMP/o" sparse-checkout set plugin/skills/odysseus/vendor plugin/skills/odysseus/scripts/blender
git -C "$TMP/o" checkout -q "$SHA"
cp -r "$TMP/o/plugin/skills/odysseus/vendor" "$DEST/"; cp -r "$TMP/o/plugin/skills/odysseus/scripts/blender" "$DEST/scripts/"
echo "Odysseus extras are in place."
