#!/usr/bin/env bash
# Sets up Kimodo (text to body movement, no graphics card needed) next to this repository. About 7 GB; needs git, cmake and a C++ compiler.
# Usage: bash setup.sh [folder]     Then: python3 make.py <folder> moves.txt 1,2,3
set -euo pipefail
D="${1:-$HOME/kimodo}"; mkdir -p "$D/dl"; cd "$D"
[ -d kimodo.cpp ] || git clone --recursive https://github.com/localai-org/kimodo.cpp
cd kimodo.cpp; git checkout -q 75ed52d; git submodule update --init --recursive
# the project turns off "use what this processor has"; switch the fast paths on by hand where they exist
X=(); grep -qm1 avx512f /proc/cpuinfo 2>/dev/null && X+=(-DGGML_AVX512=ON); grep -qm1 avx512_vnni /proc/cpuinfo 2>/dev/null && X+=(-DGGML_AVX512_VNNI=ON)
cmake --preset release -DKIMODO_ENABLE_VULKAN=OFF -DGGML_LLAMAFILE=ON "${X[@]}"
cmake --build --preset release -j"$(nproc)" --target kmd-generate
B=https://huggingface.co/LocalAI-io
get() { [ -s "$D/dl/$2" ] || curl -fL --retry 4 -C - -o "$D/dl/$2" "$B/$1/resolve/main/$2"; }
get Kimodo-SOMA-RP-v1.1-GGML kimodo-soma-rp-v1.1-f32.gguf; get Llama-3-Kimodo-GGML Llama-3-Kimodo-Q4_K_M.gguf; get Llama-3-Kimodo-GGML tokenizer.gguf
echo "Ready in $D"
