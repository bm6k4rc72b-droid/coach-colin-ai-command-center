# 3D pipeline repos (Batch 20)

`setup.sh` clones these at pinned commits into `vendor/` (gitignored) and installs the two Blender add-ons into
Blender's user add-ons folder. `setup.sh --gpu` also builds the Python environments for the three GPU models.

| Repo | Pin | What it does | Runs here? |
| --- | --- | --- | --- |
| [facebookresearch/map-anything](https://github.com/facebookresearch/map-anything) | b9e220c | Photos/video → metric-scale 3D scene (points, cameras, depth). Use the Apache-2.0 weights. | Needs an NVIDIA GPU |
| [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) | ed60f22 | Lets an AI drive Blender over MCP (also in `tools/blender/` as mcp-for-blender) | Yes, no GPU |
| [Tencent-Hunyuan/Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2) | f8db630 | One photo → textured 3D mesh, with a Blender add-on | NVIDIA GPU, 6–16 GB VRAM |
| [VAST-AI-Research/UniRig](https://github.com/VAST-AI-Research/UniRig) | 6793c66 | Automatic skeleton + skin weights for any mesh | NVIDIA GPU, 8 GB+ CUDA |
| [Poly-Haven/polyhavenassets](https://github.com/Poly-Haven/polyhavenassets) | 014da32 | Official Blender add-on for Poly Haven's free CC0 textures, HDRIs and models | Yes, no GPU |

The cloud container has no GPU, so MapAnything, Hunyuan3D-2 and UniRig are cloned and pinned here but must run on a
PC with an NVIDIA card (`tools/3d-repos/setup.sh --gpu`). Typical use for Raven's Creed:

- **Hunyuan3D-2**: `python minimal_demo.py` with a character or prop photo → GLB → `npx gltf-transform meshopt` →
  `ravens-creed-web/assets/`.
- **UniRig**: `bash launch/inference/generate_skeleton.sh --input model.glb --output rigged.fbx`, then skin weights
  with `generate_skin.sh`, to animate a Hunyuan mesh.
- **MapAnything**: a phone video of a real place → metric point cloud to block out a level at true scale.

## What was used for the Arc of Aurvangr (no GPU)

- **Blender** (headless, `apt-get install -y blender python3-numpy`) ran `tools/mifblender/models/wzkit.py`: the armour
  kit (45 pieces: helmets, chests, pauldrons, arms, legs, packs and hip pieces for the Legion, Hunter, Bastion,
  Crimson and Aegis-C sets) → `ravens-creed-web/assets/wzkit.glb` (meshopt).
- **Poly Haven** (CC0) textures and the belfast_sunset HDRI, via the Poly Haven API, in
  `ravens-creed-web/vendor/polyhaven/` → `build/wzpack.txt`.
