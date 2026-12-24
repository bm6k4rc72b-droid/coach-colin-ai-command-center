#!/usr/bin/env bash
# One image with Open Generative AI's local engine settings for Z-Image Turbo (8 steps, guidance 1, euler, simple).
#   tools/open-generative-ai/gen.sh "prompt" out.png [width height steps seed]
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)/vendor"; M="$D/models"
BIN="$D/stable-diffusion.cpp/build/bin/sd-cli"; [ -x "$D/stable-diffusion.cpp/build2/bin/sd-cli" ] && BIN="$D/stable-diffusion.cpp/build2/bin/sd-cli"  # build2: for a processor without AVX-512
"$BIN" --diffusion-model "$M/z_image_turbo-Q4_K.gguf" --llm "$M/Qwen3-4B-Instruct-2507-UD-Q4_K_XL.gguf" --vae "$M/ae.safetensors" \
  -p "$1" -o "$2" -W "${3:-768}" -H "${4:-1152}" --steps "${5:-8}" --cfg-scale 1.0 --sampling-method euler --scheduler simple \
  --seed "${6:-42}" -t "$(nproc)" --vae-tiling
