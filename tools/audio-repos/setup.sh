#!/usr/bin/env bash
# Clone the nine audio repos at pinned commits into tools/audio-repos/vendor/ (gitignored), install what runs here,
# and (with --render) re-render the sounds Raven's Creed ships from sfx-skill and Lumina SFX.
#   tools/audio-repos/setup.sh            clone + install
#   tools/audio-repos/setup.sh --render   also re-render the saber layers and world one-shots into ravens-creed-web/vendor/
# What each repo does in the game, and which ones need Unreal/native builds: README.md next to this.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p vendor; V="$PWD/vendor"; ROOT="$(cd ../.. && pwd)"
REPOS=(
  "goldfire/howler.js 1d30535"
  "Tonejs/Tone.js d7ef181"
  "GoogleChrome/omnitone 7839c13"
  "owoevan-dev/sfx-skill a602f22"
  "LuminaBench/lumina-sfx 81939e5"
  "DominikScholz/walzer 45fb9de"
  "bmz404/ReelCue 35b07ed"
  "ValveSoftware/steam-audio b93101c"
  "mackron/miniaudio 877ea4a"
)
for e in "${REPOS[@]}"; do
  r=${e% *}; c=${e#* }; d="$V/${r#*/}"
  if [ ! -d "$d/.git" ]; then git clone -q --filter=blob:none "https://github.com/$r.git" "$d"; fi
  git -C "$d" fetch -q --depth 1 origin "$c" 2>/dev/null || git -C "$d" fetch -q origin
  git -C "$d" -c advice.detachedHead=false checkout -q "$c" && echo "ok  $r @ $c"
done
step() { local l="$1" f="$V/$(echo "$1" | tr ' /()' '____').log"; shift; echo "--- $l"; ( "$@" ) > "$f" 2>&1 && echo "    installed" || echo "    FAILED (see $f)"; }
# the browser libraries the game loads (pinned to the versions its jsDelivr URLs name; npm test serves these offline)
step "howler, tone, omnitone, walzerjs (ravens-creed-web devDependencies)" bash -c "cd '$ROOT/ravens-creed-web' && npm install --no-audit --no-fund"
step "sfx-skill (python + numpy)" bash -c "python3 -c 'import numpy' && python3 '$V/sfx-skill/skills/sound-effects/scripts/sfx.py' doctor"
step "lumina-sfx (node 22.12+)" bash -c "cd '$V/lumina-sfx' && npm ci --no-audit --no-fund && node scripts/search.mjs energy blade --json >/dev/null"
step "miniaudio (native C, compile check)" bash -c "cd '$V/miniaudio' && cc -O1 -o /tmp/ma_simple_playback examples/simple_playback.c -ldl -lpthread -lm"
if [ "${1:-}" = "--render" ]; then
  T="$(mktemp -d)"; GW="$ROOT/ravens-creed-web/vendor"
  enc() { ffmpeg -v error -y -i "$1" -ac 1 -ar 32000 -sample_fmt s16 -c:a flac -compression_level 12 "$2"; }
  python3 "$V/sfx-skill/skills/sound-effects/scripts/sfx.py" render sounds/saber-layers.sfx.json --output "$T/sfx" --no-page
  for p in swing_a:fx-swing-a swing_b:fx-swing-b lockup:fx-lockup clash_sizzle:fx-clash-sizzle deflect_zap:fx-deflect; do enc "$T/sfx/master/${p%%:*}_01.wav" "$GW/saber-audio/${p##*:}.flac"; done
  ( cd "$V/lumina-sfx" && node scripts/install-sfx.mjs energy-blade-swing light-blade-swish electrical-arc-snap energy-shield-block metal-ricochet ion-blaster-shot close-lightning-thunder distant-rolling-thunder frost-spell-cast shadow-spell-cast healing-spell-bloom blink-teleport rune-puzzle-solved melee-swing spark-shower-across-steel-grating electrical-arc-loop beam-cutter-strike duel-air-whistle --engine wav --dest "$T/lu" >/dev/null )
  L="$T/lu/audio"
  for p in energy-blade-swing-01:saber-audio/lu-blade-swing energy-blade-swing-02:saber-audio/lu-blade-swing2 light-blade-swish-01:saber-audio/lu-blade-swish electrical-arc-snap-01:saber-audio/lu-arc-snap energy-shield-block-01:saber-audio/lu-shield-block metal-ricochet-01:saber-audio/lu-ricochet ion-blaster-shot-01:saber-audio/lu-ion-blaster \
           close-lightning-thunder-01:game-audio/thunder-near distant-rolling-thunder-01:game-audio/thunder-far frost-spell-cast-01:game-audio/spell-frost shadow-spell-cast-01:game-audio/spell-shadow healing-spell-bloom-01:game-audio/spell-heal blink-teleport-01:game-audio/blink rune-puzzle-solved-01:game-audio/rune melee-swing-01:game-audio/melee-swing melee-swing-02:game-audio/melee-swing2 spark-shower-across-steel-grating-01:game-audio/sparks metal-ricochet-02:game-audio/ricochet electrical-arc-loop-01:game-audio/arc-loop beam-cutter-strike-01:game-audio/beam duel-air-whistle-01:game-audio/air-whistle; do
    enc "$L/${p%%:*}.wav" "$GW/${p##*:}.flac"; done
  echo "--- rendered into $GW (rebuild with: cd ravens-creed-web && npm test)"
fi
