#!/usr/bin/env bash
# Open Generative AI (Anil-matcha/Open-Generative-AI, MIT) at a pinned commit in vendor/ (gitignored), plus its free
# local engine: stable-diffusion.cpp built for this machine's CPU (or CUDA with --cuda) and the Z-Image Turbo weights
# the app's Local Models panel uses. The app's cloud studios run through MuAPI (paid key); the local engine is free.
#   tools/open-generative-ai/setup.sh            clone + npm install the app, build sd.cpp, download Z-Image Turbo
#   tools/open-generative-ai/setup.sh --cuda     same, sd.cpp built with CUDA (NVIDIA GPU)
#   tools/open-generative-ai/gen.sh "prompt" out.png [W H steps seed]   generate one image locally
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p vendor/models; V="$PWD/vendor"
pin() { local r=$1 c=$2 d=$3; [ -d "$d/.git" ] || git clone -q --filter=blob:none "https://github.com/$r.git" "$d"; git -C "$d" fetch -q origin 2>/dev/null || true; git -C "$d" -c advice.detachedHead=false checkout -q "$c"; echo "ok  $r @ $c"; }
pin Anil-matcha/Open-Generative-AI b71e92f "$V/Open-Generative-AI"
pin leejet/stable-diffusion.cpp "${SDCPP_REV:-b76a6c3}" "$V/stable-diffusion.cpp"
git -C "$V/stable-diffusion.cpp" submodule update -q --init --recursive --depth 1
echo "--- app (npm ci)"; (cd "$V/Open-Generative-AI" && npm ci --no-audit --no-fund --ignore-scripts > "$V/app-npm.log" 2>&1 && echo "    installed" || echo "    FAILED (see $V/app-npm.log)")
echo "--- sd.cpp build"; FLAGS=(); [ "${1:-}" = "--cuda" ] && FLAGS=(-DSD_CUDA=ON)
(cd "$V/stable-diffusion.cpp" && cmake -S . -B build -DCMAKE_BUILD_TYPE=Release "${FLAGS[@]}" > "$V/sdcpp-build.log" 2>&1 && cmake --build build -j"$(nproc)" --target sd-cli >> "$V/sdcpp-build.log" 2>&1 || cmake --build build -j"$(nproc)" >> "$V/sdcpp-build.log" 2>&1) && echo "    built" || echo "    FAILED (see $V/sdcpp-build.log)"
echo "--- Z-Image Turbo weights (about 6.5 GB)"
get() { [ -s "$V/models/$1" ] || curl -sSL --retry 4 -o "$V/models/$1" "$2"; echo "    $1 $(du -h "$V/models/$1" | cut -f1)"; }
get z_image_turbo-Q4_K.gguf https://huggingface.co/leejet/Z-Image-Turbo-GGUF/resolve/main/z_image_turbo-Q4_K.gguf
get Qwen3-4B-Instruct-2507-UD-Q4_K_XL.gguf https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-UD-Q4_K_XL.gguf
get ae.safetensors https://huggingface.co/Comfy-Org/Z-Image-Turbo/resolve/main/split_files/vae/ae.safetensors
