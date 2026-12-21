# Open Generative AI (local engine)

[Anil-matcha/Open-Generative-AI](https://github.com/Anil-matcha/Open-Generative-AI) (MIT), pinned at `b71e92f`: an
open-source image, video and lip-sync studio (the "open-source Higgsfield"). Its cloud studios run through MuAPI, a paid
API key. Its **local engine is free**: [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) running
Z-Image Turbo (8 steps), with no API key.

- `setup.sh` clones the app (npm ci) and stable-diffusion.cpp (`b76a6c3`), builds sd.cpp for the CPU (`--cuda` for an
  NVIDIA GPU) and downloads Z-Image Turbo Q4 + the Qwen3-4B text encoder + FLUX VAE (about 6.5 GB) into `vendor/`.
- `gen.sh "prompt" out.png [W H steps seed]` makes one image with the same settings as the app's Local Models panel.
- Desktop app on your own computer: the installers on the repo's Releases page (Mac, Windows, Linux); Settings →
  Local Models → install sd.cpp → download Z-Image Turbo → ⚡ Local in Image Studio.

Raven's Creed uses it for the Arc of Aurvangr's Armory character sheets (`ravens-creed-web/vendor/polyhaven/art_*.jpg`).
On this 4-core cloud machine with no GPU, one 768×1152 image takes several minutes; on a GPU it takes seconds.
