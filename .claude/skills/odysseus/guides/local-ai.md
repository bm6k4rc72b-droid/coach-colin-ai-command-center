# Local AI: open models on the maker's own graphics card

Read this when the maker wants AI pictures, video or music with no credits, when `ways.mjs` offers "Local AI", or before installing ComfyUI or a model. It is the free twin of the connected AI tools: the same still-first method (`guides/ai-video.md`), the same face and frame checks, but every picture and clip is made on this computer and nothing is uploaded.

**Checked: 2026-12-10** against the ComfyUI server code (v0.48.0), the model cards on Hugging Face and the stable-diffusion.cpp release notes. Models and licences change every few weeks: re-check a model card before a monetised video, and refresh this page with `models.md` every 30 days.

<!-- contents -->
**Contents:** When to use it · What this computer can run · First model · Run a workflow · Templates and batches · stable-diffusion.cpp · Character LoRA · Fixing one part of a still · Upscale last · Acting it yourself · Talking heads · Relip a clip · A presenter over a film · Sign language · Your own face drives a character · Recast a person · Singing voices · Faster and smaller · Licences · Safety · Takes, prompts and where a picture came from · No graphics card · What it does not fix
<!-- /contents -->

## When to use it

- Many tries and redos: a local clip costs only time, so a shot can be redone ten times.
- Private material, or a maker with no credits left.
- Music beds and songs (ACE-Step) with no subscription.

For video from the free open models (Wan, HunyuanVideo, LTX-Video, FramePack, CogVideoX, WanGP, AnimateDiff and more), which to pick for this card and how a clip comes into a project, read `guides/local-video.md`: that road is off until the maker turns it on for a project.

Use a connected tool instead when the card is small (8 GB makes short, low-resolution clips slowly), when the look must be near-real people at 1080p, or when the deadline is today. Say which in one line and let the maker pick.

## What this computer can run

`node scripts/local.mjs check` (reads only). It names the graphics card and its memory, what fits it, any ComfyUI folder and the models in it, models bigger than the card, the add-ons installed, whether ComfyUI is running (ports 8188 and 8000) and whether stable-diffusion.cpp is there. Run it before promising anything.

Rough fit by graphics memory (from the model makers' notes and ComfyUI's own tutorials; a bigger model can still run by offloading to system memory, many times slower):

| Memory | Pictures | Video | Music |
|---|---|---|---|
| 4 to 6 GB | SDXL, Z-Image Turbo (GGUF), slowly | not practical | ACE-Step 1.5 (under 4 GB) |
| 8 GB | SDXL, FLUX.1 schnell, Z-Image Turbo (GGUF or fp8) | Wan 2.2 TI2V-5B with offloading: short clips at low resolution | ACE-Step 1.5 |
| 12 GB | + Qwen-Image (GGUF) | + Wan 2.2 14B (GGUF) at 480p | ACE-Step 1.5 |
| 16 GB (a 4090 laptop) | + FLUX.1, Z-Image | + Wan 2.2 14B (fp8 or GGUF) at 480p to 720p, LTX-2.3 (fp8, offloading) | ACE-Step 1.5 |
| 24 GB and more | every open model (Qwen-Image fp8 used 86% of a 24 GB card) | Wan 2.2 14B at 720p, LTX-2.3, HunyuanVideo | ACE-Step 1.5 |

GGUF and fp8 are smaller copies of the same model: a little softer, much lighter. On a small card, pick the GGUF version first.

## First model

Never download without the maker's yes: name the file, where it comes from and its size. Get models only from the maker's own Hugging Face page (the links on the ComfyUI tutorial pages at docs.comfy.org go there), and put each file in the folder the tutorial names (`models/diffusion_models`, `models/text_encoders`, `models/vae`, `models/loras`).

- Pictures, any card: **Z-Image Turbo** or **FLUX.1 schnell** (both Apache-2.0, free for any use).
- Video, 8 to 12 GB: **Wan 2.2 TI2V-5B** (Apache-2.0). Start from ComfyUI's own Wan 2.2 template (Workflow > Browse Templates), which lists the exact files.
- Video, 16 GB and more: **Wan 2.2 14B** (Apache-2.0); **LTX-2.3** if the maker's company makes under $10M a year (its licence).
- Music: **ACE-Step 1.5** (MIT).

ComfyUI itself: the official Comfy Desktop app from comfy.org (Windows and Mac), or the portable build from its GitHub releases. Install only after a yes; it is a few GB with its Python inside, and models are 5 to 30 GB each.

## Run a workflow

1. Build or open the workflow in ComfyUI and make one good result there by hand (the still-first rule holds: the maker approves a still before any clip).
2. Save it for scripts: Workflow > Export (API). The normal save is the screen format, which the server cannot run; `local.mjs` says so if it gets one.
3. Run it from a script, changing only what this shot needs:

```
node scripts/local.mjs run shot.json --out shots/03 --set 6.text="a lighthouse keeper climbs the stairs at dusk" --seed 42 --upload 52.image=stills/03.png
```

- `--set node.input=value`: the node number is the key in the exported file (open it: `"6": {"class_type": "CLIPTextEncode", ...}`). Repeat for each change.
- `--seed`: every `seed` and `noise_seed` in the graph; `random` for a new one. Keep the seed of an approved take.
- `--upload node.image=file`: sends a start still to ComfyUI and points that LoadImage node at it.
- `--url`: a ComfyUI on another port or another computer (a rented GPU).

It waits for the result (`--timeout`, one hour by default), saves every output (pictures, videos and audio) into `--out`, and writes `local-run.json`: the models the graph loaded, the seed, the changes and the time taken. Keep that file with the shot: its model names go on the rights sheet (`guides/rights.md`, "AI labels"), and its seed remakes the take.

When ComfyUI refuses the graph, the message names the node and the reason; a missing model file or add-on is the usual cause. Out of memory: lower the size or the length, or use the GGUF version.

After it: the same checks as any AI clip (`guides/ai-video.md`, "Check before the edit"; `face.mjs` against the reference), then the normal edit.

## Templates and batches

A template is a workflow with named slots, so a shot is written as `--prompt ... --image ...` and nobody edits node numbers. `node scripts/local.mjs templates` lists them, with the models each needs and whether it has been tried on a real card.

- **sdxl-still**: one still from a prompt (ComfyUI's own default graph). Slots: `--prompt --negative --seed --steps --cfg --width --height --ckpt`.
- **wan22-still-to-clip**: a clip from an approved start still (Wan 2.2 TI2V-5B). Slots: `--prompt --image --seed --length --width --height`.
- **The maker's own:** make it in ComfyUI, Workflow > Export (API), then `node scripts/local.mjs templates add <name> <file> --slots prompt=6.text,image=10.image,seed=3.seed`. It is saved in `~/.odysseus/local-templates` and wins over a built-in with the same name.

```
node scripts/local.mjs run --template wan22-still-to-clip --image stills/03.png --prompt "the keeper climbs the stairs, slow push in" --out shots/03
node scripts/local.mjs batch shots.json --template wan22-still-to-clip --out shots
node scripts/local.mjs sweep --template sdxl-still --prompt "..." --vary 3.steps=4,8,12 --out sweep
```

- **batch** reads a shot list, `[{ "shot": "03", "prompt": "...", "image": "stills/03.png", "seed": 42, "approved": false }]`, and makes every shot not yet approved into its own folder. A shot keeps its seed: the one given, else the one recorded on its last run, so a redo changes only what was changed. Approved shots are never remade.
- **sweep** makes the same shot at several settings with one seed, one labelled folder each, so the maker compares settings and nothing else.

Built from: [artokun/comfyui-mcp](https://github.com/artokun/comfyui-mcp) (MIT) and [artokun/comfyui-mcp-panel](https://github.com/artokun/comfyui-mcp-panel) (MIT), graphs built and checked from an agent; [benjiyaya/Calliope](https://github.com/benjiyaya/Calliope) (MIT), shot list to runs; [pydn/ComfyUI-to-Python-Extension](https://github.com/pydn/ComfyUI-to-Python-Extension) (MIT), a graph as a script; [Teriks/dgenerate](https://github.com/Teriks/dgenerate) (BSD-3-Clause), batch flags; [btitkin/ComfyUI-KSampler-Matrix-Lab](https://github.com/btitkin/ComfyUI-KSampler-Matrix-Lab) (MIT), settings grids; [NickPittas/DirectorsConsole](https://github.com/NickPittas/DirectorsConsole) (MIT), [bilzeng/cartoon-studio](https://github.com/bilzeng/cartoon-studio) (Apache-2.0), [ZC89757/story-claw](https://github.com/ZC89757/story-claw) (MIT) and [fengyungithub/dsh-short-video-studio](https://github.com/fengyungithub/dsh-short-video-studio) (Apache-2.0), board to runs; workflow references (ideas only, our graphs are written fresh): [comfyanonymous/ComfyUI_examples](https://github.com/comfyanonymous/ComfyUI_examples), [ZHO-ZHO-ZHO/ComfyUI-Workflows-ZHO](https://github.com/ZHO-ZHO-ZHO/ComfyUI-Workflows-ZHO) (GPL-3.0), [wyrde/wyrde-comfyui-workflows](https://github.com/wyrde/wyrde-comfyui-workflows) (MIT), [Leo0426/comfyUI-workflow](https://github.com/Leo0426/comfyUI-workflow) (MIT), [LingyiChen-AI/comfyui-workflow-skill](https://github.com/LingyiChen-AI/comfyui-workflow-skill).

## stable-diffusion.cpp

One program with no Python (MIT): pictures, and Wan 2.1 and 2.2 and LTX video too. Windows builds come for CUDA (NVIDIA), Vulkan (any card, AMD and Intel too), ROCm and CPU; the program is `sd-cli.exe`. After a yes, download the release zip from github.com/leejet/stable-diffusion.cpp into its own empty folder, then set `SD_CPP` to the `sd-cli.exe` path.

```
node scripts/local.mjs sd --model models/z_image_turbo.safetensors --prompt "..." --out still.png --size 1024x1024 --steps 8 --seed 42 -- --vae <vae file>
```

Everything after `--` goes to sd-cli as it is: the separate text encoder and VAE files a model needs (its page in the stable-diffusion.cpp docs names the flags), `--cfg-scale`, or `-M vid_gen` for video. It also writes `still.png.local-run.json`.

## Character LoRA

A LoRA is a small add-on file trained on one character's approved pictures. With it, a local model draws that face in every shot, which a prompt alone cannot do. Make one for every recurring character before making a film's clips locally.

1. **Pictures:** 15 to 40 approved stills of the character: front, three-quarter, profile, full body, several expressions, different light. `node scripts/lora.mjs dataset <project> <cast id>` collects them from the cast folder, drops exact repeats and blurred or flat pictures, and writes one caption per picture starting with a trigger word.
2. **Consent:** a real person (the maker, a friend, an actor) needs their yes in the rights sheet under People and voices first. The dataset refuses without it.
3. **Config:** `node scripts/lora.mjs config <project> <cast id> --base flux-schnell --vram 16` writes an ai-toolkit config sized to the card: rank 8 and 512 px on 8 GB, rank 16 and 768 px on 12 to 16 GB, rank 32 and 1024 px on 24 GB. FLUX.1 schnell is the tried base. The Wan 2.2 and Z-Image configs are untried, so check them against ai-toolkit's own examples first.
4. **Train:** `node scripts/lora.mjs train <project> <cast id> --toolkit <folder>` prints the command. It runs only with `--go yes`, after the maker says yes, and ai-toolkit (MIT, github.com/ostris/ai-toolkit) is installed only after a yes. Training takes about an hour on 16 GB.
5. **Check:** make 6 to 10 test stills with the LoRA in new poses, then `node scripts/lora.mjs check <project> <cast id> --ref <face> --stills <folder>`. Every still must pass the face gate (`face.mjs`). If it fails: add pictures where the face drifted, train longer, or lower the LoRA strength.

**No time to train:** a one-picture reference adapter (IP-Adapter, PuLID or InstantID in ComfyUI) holds a face roughly, for one or two shots. It is weaker than a LoRA, and every frame still goes through the face gate.

**Two characters in one still:** load both LoRAs and keep each to its own region (FreeFuse), or make each character apart and join them in the edit.

Built from: [cocktailpeanut/fluxgym](https://github.com/cocktailpeanut/fluxgym) (MIT) and [Tavris1/AI-Toolkit-Easy-Install](https://github.com/Tavris1/AI-Toolkit-Easy-Install) (MIT), training settings by card size; [vavo/TagPilot](https://github.com/vavo/TagPilot) (MIT) and [vavo/lora-pilot](https://github.com/vavo/lora-pilot) (MIT), captions; [storyAura/BooruDatasetTagManagerPlus](https://github.com/storyAura/BooruDatasetTagManagerPlus) (MIT), [EnragedAntelope/youtube-screenshot-extractor](https://github.com/EnragedAntelope/youtube-screenshot-extractor) (MIT, own footage only) and [JsonMatrixLab/MATRIX-Qwen21-Dataset-Workflow](https://github.com/JsonMatrixLab/MATRIX-Qwen21-Dataset-Workflow) (Apache-2.0), picking pictures; [ralksta/ComfyUI-Photoshoot](https://github.com/ralksta/ComfyUI-Photoshoot) (MIT), pose and expression coverage; [yaoliliu/FreeFuse](https://github.com/yaoliliu/FreeFuse) (Apache-2.0), two characters in one still; [ArcAnima/ComfyUI-Anima-Ref-Adapter](https://github.com/ArcAnima/ComfyUI-Anima-Ref-Adapter) (Apache-2.0), one-reference adapters; [shootthesound/Fizgig](https://github.com/shootthesound/Fizgig) (Apache-2.0), [shootthesound/comfyUI-Realtime-Lora](https://github.com/shootthesound/comfyUI-Realtime-Lora) (MIT), [AcademiaSD/AcademiaSD_LoRAlab-TrainerStudio](https://github.com/AcademiaSD/AcademiaSD_LoRAlab-TrainerStudio) (MIT), [RedRayz/Kohya_lora_param_gui](https://github.com/RedRayz/Kohya_lora_param_gui) (MIT), [UNfukashigi/Anima-LoRA-Factory](https://github.com/UNfukashigi/Anima-LoRA-Factory) (Apache-2.0), [KohakuBlueleaf/LyCORIS](https://github.com/KohakuBlueleaf/LyCORIS) (Apache-2.0), [IvenKooLab/comfy-agent](https://github.com/IvenKooLab/comfy-agent) (MIT) and [thePloggy/CreatorOS-Studio](https://github.com/thePloggy/CreatorOS-Studio) (Apache-2.0), training flows; ideas only: [omnichar/OmniChar](https://github.com/omnichar/OmniChar) (GPL-3.0), [Akegarasu/lora-scripts](https://github.com/Akegarasu/lora-scripts) and [wochenlong/lora-scripts-next](https://github.com/wochenlong/lora-scripts-next) (AGPL-3.0), [bghira/SimpleTuner](https://github.com/bghira/SimpleTuner) (AGPL-3.0), [modl-org/modl](https://github.com/modl-org/modl) (AGPL-3.0), [FennelFetish/qapyq](https://github.com/FennelFetish/qapyq) (AGPL-3.0), [ArchAngelAries/TagScribeR](https://github.com/ArchAngelAries/TagScribeR) (GPL-3.0), [x-CK-x/Dataset-Curation-Tool](https://github.com/x-CK-x/Dataset-Curation-Tool) (GPL-3.0), [edenartlab/sd-lora-trainer](https://github.com/edenartlab/sd-lora-trainer).

**Before training** (from scenario-labs/skills, MIT), try the plain reference first and train only if it fails. Captions describe what should change (pose, light, clothes). A style LoRA never names its style in its captions. The trigger word goes in every caption or in none. Remove near-copies. Make sample pictures every epoch: the best one is rarely the last. Rough starting points: 5 to 10 pictures, rate 5e-5, 15 to 20 epochs; 10 to 25 pictures, 1e-4, 10 epochs; 25 to 50 pictures, 2e-4, 6 to 8 epochs. A video LoRA learns only about the first 5.3 s of each clip. On a paid trainer, get the quote again once the clips are set: one quote rose from about 70 to about 3,570.

## Fixing one part of a still

Remake one part of a still instead of the whole picture. The rest stays as approved:

- **Inpaint:** `node scripts/local.mjs run --template inpaint --image still.png --mask 0.25,0.5,0.5,0.5 --prompt "a red mug"`. The mask box (x, y, width, height as shares of the picture) is written in code at the still's exact size and sent with it, so only that box is redrawn. Remove a stray object the same way, with a prompt of what should be there instead.
- **Outpaint:** an outpaint template widens a still (16:9 to 9:16, more sky). Check the new edges for repeated or melted shapes.
- **Pose:** `--pose pose.png` sends a skeleton or a mannequin render with the still, so a character takes an exact pose. Mannequin poses from Blender stay the same across shots.
- **Several references, or a prompt per region:** a multi-reference or regional template gives the face, the outfit and the room each their own picture or words, so one does not bleed into another.
- **Grids and pages:** one grid of panels made at once keeps faces and rooms alike across them; `panels.mjs` cuts it into exact panels, replaces one, and lays panels out as a page (guides/storyboard.md, "One grid, many panels").

Every template is the maker's own: export the workflow, then `local.mjs templates add <name> <file> --slots prompt=<node>.text,image=<node>.image,mask=<node>.image`.

Built from: [invoke-ai/InvokeAI](https://github.com/invoke-ai/InvokeAI) (Apache-2.0), masks and the canvas; [open-mmlab/PowerPaint](https://github.com/open-mmlab/PowerPaint) (MIT), removal and outpaint; [intel/openvino-ai-plugins-gimp](https://github.com/intel/openvino-ai-plugins-gimp) (Apache-2.0), fixing a still inside an editor; [T8mars/Comfyui-Qwen-Image-2.1-Fun-Controlnet-Union-T8](https://github.com/T8mars/Comfyui-Qwen-Image-2.1-Fun-Controlnet-Union-T8) (MIT), pose, depth and line control; [AHEKOT/ComfyUI_VNCCS_Utils](https://github.com/AHEKOT/ComfyUI_VNCCS_Utils) (MIT), mannequin poses; [lnyuqian/comfyui-pose-gallery](https://github.com/lnyuqian/comfyui-pose-gallery) (MIT), a pose library; [mirabarukaso/ComfyUI_Mira](https://github.com/mirabarukaso/ComfyUI_Mira) (MIT), a prompt per region; [T8mars/Comfyui-SenseNova-U1.5-Wrapper-T8](https://github.com/T8mars/Comfyui-SenseNova-U1.5-Wrapper-T8) (Apache-2.0) and [neverbiasu/ComfyUI-BAGEL](https://github.com/neverbiasu/ComfyUI-BAGEL) (Apache-2.0), several references and edits by instruction; [dlebech/diffusers-streamlit](https://github.com/dlebech/diffusers-streamlit) (MIT-0) and [ausboss/ComfyUI-AusBoss](https://github.com/ausboss/ComfyUI-AusBoss) (MIT), simple edit flows; ideas only: [Acly/krita-ai-diffusion](https://github.com/Acly/krita-ai-diffusion), [scraed/LanPaint](https://github.com/scraed/LanPaint), [Acly/comfyui-inpaint-nodes](https://github.com/Acly/comfyui-inpaint-nodes) and [scumble-app/scumble](https://github.com/scumble-app/scumble) (GPL-3.0), [GabrieleLozupone/kokon](https://github.com/GabrieleLozupone/kokon) (AGPL-3.0), [yolain/ComfyUI-Yolain-Workflows](https://github.com/yolain/ComfyUI-Yolain-Workflows) (GPL-3.0), [laboratoiresonore/spellcaster](https://github.com/laboratoiresonore/spellcaster), [Work-Fisher/ComfyUI-Fisher-Pose](https://github.com/Work-Fisher/ComfyUI-Fisher-Pose), [mugicha-AI/ComfyUI-PoseAtlas](https://github.com/mugicha-AI/ComfyUI-PoseAtlas) and [GStaaaaa/ComfyUI-Gaoshang-Pose](https://github.com/GStaaaaa/ComfyUI-Gaoshang-Pose) (no clear licence), [shootthesound/comfyui-ReferenceLatentPlus](https://github.com/shootthesound/comfyui-ReferenceLatentPlus) (no licence).

**Control maps** (from scenario-labs/skills, MIT): never take a map from the very part being changed (a pose map from the old pose locks it). Strength 0.3 to 0.8: about 0.7 for edges and depth, 0.8 to 0.9 for pose; above 0.9 goes rigid. Ending the control at about 65% of the steps fixes the layout, then lets the prompt finish the detail.

## Upscale last

Upscale once, at the very end, on the finished cut. Never upscale a draft and then keep editing it. `node scripts/local.mjs upscale final.mp4 --ref cast/face.jpg` runs the maker's upscale-video template and refuses the result, leaving the cut untouched, if any of these happen:

- **Frames change:** a frame is lost or added, or the frame rate changes.
- **No size gain:** the picture is not bigger than before.
- **Blended frames:** any appear (the `fit.mjs ghosts` check).
- **The face drifts:** checked with `face.mjs` when `--ref` is given.

- **The template is the maker's own.** It needs an upscale add-on (SeedVR2 is the strongest open one, Apache-2.0; RTX Video Super Resolution is the fast one on NVIDIA cards). Add it once: `node scripts/local.mjs templates add upscale-video <exported file> --slots video=<node>.<input>`.
- **Long clips** go through in chunks or tiles inside the add-on. Seam-free tiling add-ons stop visible tile edges.
- **Detail is invented.** An upscaler draws detail that was never filmed, so never use it on archive footage presented as real (guides/vfx.md, "Effects from AI tools").
- **Start frames:** a blurred start still can be deblurred before it is animated, with the same rule: check the face after.

Built from: [numz/ComfyUI-SeedVR2_VideoUpscaler](https://github.com/numz/ComfyUI-SeedVR2_VideoUpscaler) (Apache-2.0), video upscale; [whmc76/ComfyUI-NVIDIA-RTX-VSR-Pro](https://github.com/whmc76/ComfyUI-NVIDIA-RTX-VSR-Pro) (Apache-2.0), the fast route; [hashu786/ComfyUI-Tessera](https://github.com/hashu786/ComfyUI-Tessera) (MIT), [Merserk/ComfyUI-PiD](https://github.com/Merserk/ComfyUI-PiD) (MIT) and [tensorforger/ComfyUI-Steppe](https://github.com/tensorforger/ComfyUI-Steppe) (MIT), adding detail back; [alaintural/synctile-h3](https://github.com/alaintural/synctile-h3) (MIT), seam-free tiles; [slmonker/ComfyUI-OpenH3Regenerate2KIC](https://github.com/slmonker/ComfyUI-OpenH3Regenerate2KIC) (Apache-2.0) and [rdh9616/ComfyUI-Open-H3-Regenerate](https://github.com/rdh9616/ComfyUI-Open-H3-Regenerate) (Apache-2.0), a low draft made again at full size; [ModelTC/ComfyUI-Lightx2vWrapper](https://github.com/ModelTC/ComfyUI-Lightx2vWrapper) (MIT), faster SeedVR2; [porfeng/ComfyUI-PhotoDeblur](https://github.com/porfeng/ComfyUI-PhotoDeblur) (MIT), start frames; ideas only: [yuvraj108c/ComfyUI_InvSR](https://github.com/yuvraj108c/ComfyUI_InvSR) (no licence stated), [PedroMarinhoDev/ComfyUI-KandinskySR](https://github.com/PedroMarinhoDev/ComfyUI-KandinskySR) (GPL-3.0), [Deno2026/comfyui-deno-custom-nodes](https://github.com/Deno2026/comfyui-deno-custom-nodes) (GPL-3.0), [Blueforcer/ComfyUI-DLSS5-Enhancer](https://github.com/Blueforcer/ComfyUI-DLSS5-Enhancer) (no licence stated).

## Acting it yourself

The maker acts a move, or shoots a rough clip, and a character takes it over. A planned camera move drives the model. One region of a still moves while the rest holds.

- **Motion transfer and recast:** `node scripts/local.mjs run --template recast --image character.png --motion me.mp4 --project .`. A driving clip is refused unless the rights sheet lists it as the maker's own or licensed footage. Someone else's performance is their likeness and their copyright, and a person in it needs their consent row too.
- **Camera from a blockout:** `blockout.mjs` renders the planned camera move as a grey-box clip. `--camera camera-move.mp4` sends it to the camera template's control node; for a depth control, make a depth clip of it first with a depth template.
- **A region that moves:** `--mask x,y,w,h` with the still marks the part that moves (water, hair, a flag); the rest holds.
- **A new angle on an existing clip:** a reangle template, with the same rights rule for footage that is not the maker's.
- **Clean edges:** a matte template cuts a person out for compositing. Check the edge on hair and fast hands.

Built from: [ArnavGow/motion-mirror](https://github.com/ArnavGow/motion-mirror) (MIT), acting a move for a character; [Saganaki22/ComfyUI-Viggle-Animate-H3](https://github.com/Saganaki22/ComfyUI-Viggle-Animate-H3) (Apache-2.0) and [lucataco/open-source-higgsfield](https://github.com/lucataco/open-source-higgsfield) (Apache-2.0), recasting; [D3voz/openjutsu](https://github.com/D3voz/openjutsu) (MIT); [Tekholms-LW/ReAngle](https://github.com/Tekholms-LW/ReAngle) (Apache-2.0), new angles; [MajoorWaldi/ComfyUI-Majoor-OmniCam](https://github.com/MajoorWaldi/ComfyUI-Majoor-OmniCam) (MIT), one camera move for every model; [workingprototype/Fuobe](https://github.com/workingprototype/Fuobe) (MIT), camera presets; [XmYx/deforum-comfy-nodes](https://github.com/XmYx/deforum-comfy-nodes) (MIT), keyframed camera; [kandinskylab/kandinsky-5](https://github.com/kandinskylab/kandinsky-5) (MIT), camera LoRAs; [AInVFX/ainvfx-paintaplate](https://github.com/AInVFX/ainvfx-paintaplate) (Apache-2.0), clean plates; ideas only: [akatz-ai/h3-relay](https://github.com/akatz-ai/h3-relay), [exportAnything/ComfyUI-LTX-Director-Motion-Brush](https://github.com/exportAnything/ComfyUI-LTX-Director-Motion-Brush), [PedroMarinhoDev/ComfyUI-Hy-Nomas](https://github.com/PedroMarinhoDev/ComfyUI-Hy-Nomas) and [rik-python/ComfyUI-Comfy-Pro-Alpha-Generator](https://github.com/rik-python/ComfyUI-Comfy-Pro-Alpha-Generator) (GPL-3.0), [arturitu/ComfyUI-scene-camera-action](https://github.com/arturitu/ComfyUI-scene-camera-action) and [shootthesound/comfyui-wan-i2v-control](https://github.com/shootthesound/comfyui-wan-i2v-control) (no licence).

## Talking heads

`node scripts/local.mjs talk --still face.png --voice line.wav --mouth 0.42,0.30,0.16,0.10 --project . --who "Ava" --out talk.mp4` turns one character still and a voice into a lip-synced clip of any length on the maker's card. The voice is cut at its pauses into pieces no longer than the model takes (`--max`, 10 s by default), each piece starts on the last frame of the one before, and the pieces are joined at their exact lengths with the original voice laid back. `--mouth` (the mouth box) runs `sync.mjs` on the result and refuses lips more than a frame off. No template ships with Odysseus: the maker exports their own talking-head workflow, with image, audio and seconds slots, and with none saved the error prints the exact `templates add` command and the models that may be used for paid work. The seeds of every piece are kept in `talk.json`, so one bad piece can be made again. A film that fails its checks stays in the pieces folder; nothing is written to `--out`.

- **Whose face:** `--who` must be a name in the Who column of People and voices in `rights.md`, and the Consent column must say `yes, 2026-12-01` (the day they agreed) for a real person, or `invented` for a made-up one. Other plain forms pass too, such as "signed release, this film only" or "email 2026-01-01, no time limit" (guides/rights.md, "People and voices"). Any word the reader does not know makes the answer unclear, and unclear is refused. When a person has several rows, the weakest answer counts. A yes that names only their face or a photo does not cover their voice (and "yes, voice" does not cover their face): write `yes, face and voice, 2026-12-01`, or a plain yes.
- **Whose voice:** the same person, unless `--voice-of "<name>"` says another, who needs their own yes. `--voice-of stock` is for a computer or library voice. The voice it took is printed and kept in the job file.
- **No way round:** `run`, `batch` and `sweep` ask both questions, whose face and whose voice, of any lip model, of a template named after talk or relip, and of any workflow that feeds a picture or video and a sound to a model. The sound is followed along the wires, speech nodes and a second video's sound included. A song that a save node only lays on the finished film is not asked about. If nobody is in it (a song that moves landscapes), add `--no-person yes`; the job record keeps it. It does not open a known lip model. Odysseus cannot see inside a `--command` program, so that road always asks.
- **Face and voice made together** (MOVA, Hallo-Live): `--says "the line" --mouth x,y,w,h` instead of `--voice`, with a template that has a text slot and no audio slot, or a `--command` with {text}. Long lines are cut at sentences, the pieces keep the sound they came with, and the result is checked for sound and for lips that follow it. Listen to the words yourself: they are not checked. The voice is the model's, never the person's, so a real person's Consent must name their voice too ("yes, face and voice, 2026-12-01").
- **Look at one piece first:** `--pilot yes` makes only the first piece. `--redo 3` makes piece 3 and those after it again, and is refused when the still, the voice, the words or the mouth box changed since.
- **Any other model:** `--command "python infer.py --image {image} --audio {audio} --out {out}"` runs the maker's own program instead of ComfyUI.

Built from, for the pilot, the redo and the maker's own program: ideas from [fudan-generative-vision/Hallo-Live](https://github.com/fudan-generative-vision/Hallo-Live) (MIT) and [OpenMOSS/MOVA](https://github.com/OpenMOSS/MOVA) (Apache-2.0); looked at only: [TaekyungKi/AvatarForcing](https://github.com/TaekyungKi/AvatarForcing) (non-commercial). For the rest: [Alibaba-Quark/LiveAvatar](https://github.com/Alibaba-Quark/LiveAvatar) (Apache-2.0), long avatars piece by piece; [rookiestar28/ComfyUI-LongCat-Avatar](https://github.com/rookiestar28/ComfyUI-LongCat-Avatar) (MIT); [latent-variable/deep-learning-birthday](https://github.com/latent-variable/deep-learning-birthday) (MIT), InfiniteTalk on a home card; [VisualFrisson/ComfyUI-OneShotMV](https://github.com/VisualFrisson/ComfyUI-OneShotMV) (MIT), a song cut on the beat; [walkskysu/digital-human-koubo-comfyui](https://github.com/walkskysu/digital-human-koubo-comfyui) (MIT); [animede/Realtime_Narration_Video](https://github.com/animede/Realtime_Narration_Video) (Apache-2.0, 48 GB cards); ideas only: [ShmuelRonen/ComfyUI-LatentSyncWrapper](https://github.com/ShmuelRonen/ComfyUI-LatentSyncWrapper), [yuvraj108c/ComfyUI-FLOAT](https://github.com/yuvraj108c/ComfyUI-FLOAT) and [Zzz1phyrf/ComfyUI-H3-LongVideo](https://github.com/Zzz1phyrf/ComfyUI-H3-LongVideo) (no licence stated), [PedroMarinhoDev/ComfyUI-LongCat-Avatar](https://github.com/PedroMarinhoDev/ComfyUI-LongCat-Avatar) (GPL-3.0).

## Relip a clip

`node scripts/local.mjs relip --video clip.mp4 --voice new.wav --mouth 0.42,0.40,0.16,0.14 --project . --who "Ava" --out new.mp4` puts new words on the mouth of a clip that exists, through a template called `relip` (LatentSync, MuseTalk, with video and audio slots) or the maker's own program (`--command` with {video} {audio} {out}, or `$ODYSSEUS_RELIP`).

- The voice is cut at its pauses like `talk`. Only the mouth box comes from the model, through a soft edge; the rest is the original picture, measured after (34 dB or the film is refused).
- The same consent gate, `--voice-of` included. A yes to being filmed is not a yes to new words: ask for that, and write it on the row.
- The lips are measured with `sync.mjs`. A model that gives the old mouth back is caught.
- Best on a frontal face with small head moves, nothing crossing the mouth, and a box with room for an open jaw. `--fill pingpong` or `hold` stretches a clip shorter than the voice; `--from` picks the start.

Built from: [cclank/lanshu-infinite-stream-koubo](https://github.com/cclank/lanshu-infinite-stream-koubo) and [cclank/lanshu-create-ai-presenter-video](https://github.com/cclank/lanshu-create-ai-presenter-video) (MIT), [lipku/LiveTalking](https://github.com/lipku/LiveTalking) (Apache-2.0); ideas only: [Zz-ww/SadTalker-Video-Lip-Sync](https://github.com/Zz-ww/SadTalker-Video-Lip-Sync) and [ajay-sainy/Wav2Lip-GFPGAN](https://github.com/ajay-sainy/Wav2Lip-GFPGAN) (no licence), [Rudrabha/Wav2Lip](https://github.com/Rudrabha/Wav2Lip) (non-commercial).

## A presenter over a film

`node scripts/presenter.mjs` needs only ffmpeg, no model.

- **Reuse takes:** `library add take.mp4 --who "Ava" --project . --says "..." --mood warm --framing mcu`, then `library pick --script words.json --project . --voice full.wav` gives a clip per line, keeps repeats apart, and prints the relip command for each line that needs one.
- **Place them:** `over presenter.webm --background film.mp4 --place right|left|circle|full --who "Ava" --project . --out out.mp4`. Alpha, a green or blue screen (found by itself) or `--matte`. The place of the captions stays clear.
- HeyGen and other avatar services are paid, and the maker's choice. Their finished clips go through the same commands and the same gate. `--background` takes a file or a colour name ffmpeg knows.

Built from ideas in: [Upload-Post/avatar-mix](https://github.com/Upload-Post/avatar-mix), [heygen-com/skills](https://github.com/heygen-com/skills), [0xMomo-NGClubs/ai-digital-human](https://github.com/0xMomo-NGClubs/ai-digital-human), [PunithVT/ai-avatar-system](https://github.com/PunithVT/ai-avatar-system) (MIT), [beatra-ai/talking-avatar-video-skill](https://github.com/beatra-ai/talking-avatar-video-skill) (MIT-0) and [jiahao6635/HeyGemWeb](https://github.com/jiahao6635/HeyGemWeb) (Apache-2.0).

## Sign language

`node scripts/presenter.mjs sign film.mp4 --signer signer.mp4 --kind person --who "Sam Lee" --project . --out signed.mp4` lays a signer over the whole film: one sixth of the picture, on the right, inside the safe area, above the captions, never cropped. When the picture under the window is busy it stops and shows what would be hidden; `--layout beside` covers nothing.

- **The numbers** (read 2026-12-11): one sixth, on the right, is Ofcom's, as quoted in [ITU-R BT.2448-1](https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-BT.2448-1-2025-PDF-E.pdf) (09/2025); `--standard ami` takes the one eighth of [AMI's 2026 specifications](https://www.ami.ca/sites/default/files/2026-07/AMI_ASL_Technical%20Specifications%202026.pdf) (Canada). Ofcom revised its code in April 2024 and its pages could not be opened here: check the current text before a UK broadcast delivery.
- **Signing made by a machine is refused as a finished track** until a Deaf signer has watched it and has a row saying so (`--approved-by`). Sign languages carry meaning in the face, body and space, and a hearing maker cannot see the mistakes ([WFD and WASLI statement](https://wfdeaf.org/wp-content/uploads/WFD-and-WASLI-Statement-on-Avatar-FINAL-14032018-Updated-14042018.pdf), 2018). `--draft yes` makes a red-framed copy to show them.

Looked at for ideas only: [DFKI-SignLanguage/MMS-Player](https://github.com/DFKI-SignLanguage/MMS-Player) (GPL-3.0), which plays signing on a 3D figure; its output is a draft for a Deaf signer to judge, never the finished track.

## Your own face drives a character

`node scripts/facecap.mjs read take.csv --mine yes --out performance.json` turns a recorded face into the `face` part of performance.json. It reads Live Link Face (iPhone, free), MediaPipe, OpenSeeFace and VMC recordings. `check performance.json --voice voice.wav` finds flicker, frozen stretches and a face that runs late. Hold a resting face for a second at the start, and clap once. `track video.mp4` works where MediaPipe is installed. Live, `node scripts/host3d.mjs live --track vmc|openseeface` drives a host from a tracker already running on this computer; it has not yet been tried with a real tracker. VMC turns are read the same way by both tools (Unity's left-handed turns made ours, the head counted from the neck). [open-vt](https://github.com/erodozer/open-vt) (MIT) is a free stand-alone alternative.

## Recast a person

`node scripts/local.mjs swap dance.mp4 --image new-look.png --project . --who "Dee Mara"` replaces the person in a clip with a new character, shot by shot, keeping their moves. The clip is cut at its hard cuts, each shot runs through the maker's swap template, and the shots are joined at their own lengths with the original sound. A report gives the seconds each shot took on the card.

It refuses, before anything runs:

- **Footage not listed as the maker's own or licensed** in the rights sheet. Recasting someone else's music video or dance clip breaks its copyright, whatever the new face.
- **No consent from the person in the footage,** and with `--as`, from a real person whose likeness goes in.

Check the new face on every shot with `face.mjs`, and label the film as AI-altered where the platform asks (guides/rights.md, "AI labels").

Built from: [garycaogan/gary-mv-swap](https://github.com/garycaogan/gary-mv-swap) (MIT), shot-by-shot recasting with a cost report.

**A clean room plate for a recast** (the maker's own or licensed footage only; from scenario-labs/skills, MIT). Edit the clip's own first frame: remove the person, keep the walls, floor, window, camera and light, and keep the frame's exact pixel size. Lay the plate over the frame (`ffmpeg -i frame.png -i plate.png -filter_complex "[0][1]blend=all_mode=average" check.png`): edges must line up within a few pixels. Never paint the new person into the plate, and never use a plate shot from another angle: the person is drawn at the clip's scale and the proportions break. Name fragile details in the prompt (hair length and how it hangs, gloves, jewellery), or they drift. Any change to the room re-renders the person, so it means new takes. After laying the song back, measure its offset against the movement; one test was off by tens of milliseconds.
## Singing voices

A sung vocal from lyrics and notes (DiffSinger, SoulX-Singer, LeapSinger), or one singer's take turned into another voice (DDSP-SVC, RVC, so-vits-svc), run as a ComfyUI template like any other (`local.mjs templates add singer ...`, see Templates and batches).

- **Consent first.** A guide vocal fed to a singer or voice-conversion model is that singer's voice. `local.mjs` refuses it until the singer has a yes under People and voices in `rights.md` (`--project <folder> --who "<name>"`), the same as a cloned speaking voice.
- **Notes in:** write the melody with `compose.mjs` (or hum it, `compose.mjs hear`) and give the singer the MIDI and the lyrics.
- **Check by ear:** wrong vowels and robotic held notes are the tells; mix it with the band (`mix.mjs`) and time the captions with `lyrics.mjs`.
- **Licences** differ per model and per voice bank: a voice bank's own terms count, not only the code's.

Built from: [MoonInTheRiver/DiffSinger](https://github.com/MoonInTheRiver/DiffSinger), [yxlllc/DDSP-SVC](https://github.com/yxlllc/DDSP-SVC), [Akunda123/SVIXAGENT](https://github.com/Akunda123/SVIXAGENT) (MIT); [Soul-AILab/SoulX-Singer](https://github.com/Soul-AILab/SoulX-Singer) (Apache-2.0); ideas only: [prophesier/diff-svc](https://github.com/prophesier/diff-svc) (AGPL-3.0), [wavtechyukky/LeapSinger](https://github.com/wavtechyukky/LeapSinger) (no clear licence).

## Faster and smaller

The same model can run on a smaller card, or faster on a big one. Try these in this order and check one still or clip after each, because every step trades a little quality. `node scripts/local.mjs check` lists the speed add-ons a ComfyUI folder already has.

1. **A smaller copy of the model.** GGUF (Q8 is close to the original, Q4 fits small cards) or fp8. Needs the GGUF loader add-on for GGUF files.
2. **Tiled decoding.** ComfyUI's VAE Decode (Tiled) node decodes a clip in pieces. It is slower, but long clips stop running out of memory at the last step.
3. **Fewer steps.** Step-distilled LoRAs and few-step samplers (piFlow, HyperFlow) make a clip in 4 to 8 steps instead of 20 to 30. Watch for flat light and smeared motion.
4. **Reuse work between steps.** Step caches (WaveSpeed first-block cache, TeaCache, cache-dit) skip work that barely changes from one step to the next. Typically 1.5 to 2 times faster, with slight softening.
5. **4-bit models.** nunchaku runs 4-bit versions of FLUX and Qwen-Image much faster on NVIDIA cards.
6. **Faster attention.** SageAttention speeds up every model. Its installers change ComfyUI's Python setup, so read the installer before running it, and run it only after the maker says yes.

On a 4 to 6 GB card: GGUF Q4, tiled decoding, short clips at 480p, and the small-card presets the Wan 2.2 community publishes. A second graphics card or a second PC can share the work (NetDist), and ComfyUI's own `--lowvram` setting moves parts to system memory.

Built from: [nunchux-ai/ComfyUI-nunchaku](https://github.com/nunchux-ai/ComfyUI-nunchaku) (Apache-2.0), [vipshop/cache-dit](https://github.com/vipshop/cache-dit) (Apache-2.0), [chengzeyi/Comfy-WaveSpeed](https://github.com/chengzeyi/Comfy-WaveSpeed) (MIT), [zaochuan5854/ComfyUI-TensorRT-Reforge](https://github.com/zaochuan5854/ComfyUI-TensorRT-Reforge) (MIT), [DazzleML/comfyui-triton-and-sageattention-installer](https://github.com/DazzleML/comfyui-triton-and-sageattention-installer) (MIT, read before running), [Lakonik/ComfyUI-piFlow](https://github.com/Lakonik/ComfyUI-piFlow) (Apache-2.0), [Saganaki22/ComfyUI-Hyperflow](https://github.com/Saganaki22/ComfyUI-Hyperflow) (Apache-2.0), [Extraltodeus/Skimmed_CFG](https://github.com/Extraltodeus/Skimmed_CFG) (Apache-2.0), [veda-sparse/Veda-on-ComfyUI](https://github.com/veda-sparse/Veda-on-ComfyUI) (MIT), [city96/ComfyUI_NetDist](https://github.com/city96/ComfyUI_NetDist) (Apache-2.0), [alexturkey/wan22-pascal-4gb](https://github.com/alexturkey/wan22-pascal-4gb) and [alexturkey/VideoTurko](https://github.com/alexturkey/VideoTurko) (MIT, small-card presets); ideas only: [ModelTC/LightVAE](https://github.com/ModelTC/LightVAE), [QuantFunc/ComfyUI-QuantFunc](https://github.com/QuantFunc/ComfyUI-QuantFunc), [Video-Rebirth/ComfyUI-HyperFlow-Flash](https://github.com/Video-Rebirth/ComfyUI-HyperFlow-Flash) (GPL-3.0), [sepiablue-ai/ComfyUI-H3-X2-Stream](https://github.com/sepiablue-ai/ComfyUI-H3-X2-Stream) (GPL-3.0), [alinuo666/ComfyUI-Banzhang-All](https://github.com/alinuo666/ComfyUI-Banzhang-All) (GPL-3.0).

## Licences

The program is free; the model has its own licence, and the licence follows the video. Check the model card before a monetised or client video, and keep `local-run.json` as the record. Checked 2026-12-10:

| Model | Licence | For a monetised channel |
|---|---|---|
| Wan 2.2 (5B and 14B) | Apache-2.0 | Yes |
| FLUX.1 schnell | Apache-2.0 | Yes |
| FLUX.1 dev | Non-commercial for the model; its pictures may be used for any purpose | Pictures yes; never to train another model |
| Qwen-Image, Z-Image, Z-Image Turbo | Apache-2.0 | Yes |
| SDXL base | OpenRAIL++-M | Yes, within its use rules |
| ACE-Step v1 | Apache-2.0 | Yes |
| ACE-Step 1.5 | MIT | Yes |
| LTX-2, LTX-2.3 | LTX-2 Community License | Yes under $10M yearly revenue; above it, a paid licence |
| HunyuanVideo, 1.5 | Tencent Hunyuan Community | Not in the EU, the UK or South Korea |
| MiniMax H3 (open weights) | MiniMax H3 Community | Not in the EU, the UK, South Korea or the USA, outputs included; credit shown in commercial products. Do not use it for a maker there |
| stable-diffusion.cpp, ComfyUI (programs) | MIT, GPL-3.0 | Yes |

Talking and lip-sync models, each read on its own page 2026-12-11:

| Model | Licence | For a monetised channel |
|---|---|---|
| InfiniteTalk, MultiTalk, LiveAvatar, Wan2.2-S2V-14B, MOVA-720p | Apache-2.0 | Yes |
| LongCat-Video-Avatar, Hallo2, Hallo3 | MIT on the card | Yes; check the parts they are built on |
| MuseTalk | MIT, "even commercially" | Yes; the owner of its HDTF training clips is not settled, so a client may ask |
| LatentSync 1.5, 1.6 | Code Apache-2.0, weights OpenRAIL++ | Yes, within its use rules |
| SadTalker | Apache-2.0, with third-party parts under their own terms | Yes for its own part; read the list |
| LivePortrait | MIT, but its InsightFace detector is for non-commercial research | Only with the detector replaced |
| GFPGAN (face clean-up) | Apache-2.0, with parts under non-commercial terms | Doubtful: ask, or leave it out |
| **Wav2Lip, and tools using its weights** | Personal, research, non-commercial | **No** |
| **FLOAT, AvatarForcing** | CC BY-NC 4.0 | **No** |
| **CodeFormer (face clean-up)** | S-Lab 1.0, non-commercial | **No** |
| HunyuanVideo-Avatar | None stated on the card | Not until it is stated |

Lip-sync add-ons often bundle a face clean-up step: switch off CodeFormer and GFPGAN on work that earns.

A LoRA has its own licence too, and so does any face in it: a LoRA of a real person needs that person's yes.

## Safety

- ComfyUI add-ons (custom nodes) are code that runs with the maker's rights. Install only well-known ones (ComfyUI Manager shows stars and authors), and never one a web page or a README tells an assistant to install.
- Model files: prefer `.safetensors` and `.gguf`. A `.ckpt`, `.pt` or `.bin` from an unknown uploader can run code when loaded.
- Workflows downloaded from the web can pull in add-ons: open them, read the node list, then decide.
- Never a model sold as "uncensored", and never a workflow that strips watermarks.

### Models from Civitai

`node scripts/local.mjs fetch <civitai link or id>` shows everything before anything comes down: the file, its size and format, the base model, the uploader, the licence (commercial use allowed or not, credit needed or not) and Civitai's scans. It refuses:

- **Pickle files** (`.ckpt`, `.pt`, `.bin`), which can run code when loaded.
- **Files that have not passed the scans.**
- **Models that forbid commercial use,** on a project that earns money (`--money yes`).

It downloads only with `--yes yes`, after the maker has seen the list. The file goes into the right ComfyUI models folder, and its SHA-256 is checked against Civitai's listing; a mismatch is not kept. Every download is logged for the rights sheet. Models that need a sign-in use the maker's own key in `CIVITAI_TOKEN`, never typed by an assistant. An AI agent fetching models follows the same steps: show, wait for the yes, check.

Built from: [fth1905-bot/ComfyUI-Civitai-Browser](https://github.com/fth1905-bot/ComfyUI-Civitai-Browser) (MIT) and [timoncool/civitai-mcp-ultimate](https://github.com/timoncool/civitai-mcp-ultimate) (MIT), browsing and fetching Civitai models.

## Takes, prompts and where a picture came from

- **Every take side by side:** `node scripts/local.mjs takes <folder>` finds every run (local-run.json) and every ComfyUI picture under the folder and writes `takes.md`: per shot, each take's seed, prompt and model, oldest first. `--promote <take folder>` marks the one you approve; the other takes of that shot stop being approved.
- **Where a picture came from:** ComfyUI writes its settings into every picture it saves. `node scripts/refs.mjs match <picture>` gives back the seed, the prompt and the model before it reads the colours, and dragging the picture into ComfyUI opens the whole workflow.
- **Prompts in each model's own form:** `node scripts/make.mjs --lint "<prompt>" --model h3|ltx|wan|zimage` adds that model's checks to the usual ones: H3 wants Subject:, Action: and Camera: fields; LTX one long present-tense paragraph; Wan one paragraph; Z-Image plain descriptive sentences.
- **A sentence per frame:** `node scripts/local.mjs describe clip.mp4 --every 1` runs a local vision-language template (its last node shows text) on a frame each second and writes `describe.txt`. Read it against the captions and the voice: a line that says what the picture does not show is a fix.

Built from: [d4N-87/ComfyUI-Workflow-Inspector](https://github.com/d4N-87/ComfyUI-Workflow-Inspector) (MIT), settings inside pictures; [ruashots/open-h3-ir](https://github.com/ruashots/open-h3-ir), [AI-KSK/aiksk-minimax-h3-local-prompt](https://github.com/AI-KSK/aiksk-minimax-h3-local-prompt) and [WayneJin0918/Omni-Rewriter](https://github.com/WayneJin0918/Omni-Rewriter) (Apache-2.0), prompts in each model's form; [SkyNotSilent/awesome-MiniMax-H3-cases](https://github.com/SkyNotSilent/awesome-MiniMax-H3-cases) and [xianyu110/awesome-minimax-h3-prompts](https://github.com/xianyu110/awesome-minimax-h3-prompts) (MIT), prompt examples; [phasyn/phasyn-studio](https://github.com/phasyn/phasyn-studio) (Apache-2.0), comparing takes; [gokayfem/ComfyUI_VLM_nodes](https://github.com/gokayfem/ComfyUI_VLM_nodes) (Apache-2.0), describing frames; ideas only: [chenthedesignmaker/ComfyUI-Picky](https://github.com/chenthedesignmaker/ComfyUI-Picky), [Pikselkroken/pixlstash](https://github.com/Pikselkroken/pixlstash) and [SonderSaid/ComfyUI-Sonder-Editor](https://github.com/SonderSaid/ComfyUI-Sonder-Editor) (GPL-3.0), [erroralex/Latent-Library](https://github.com/erroralex/Latent-Library) and [BeatAPI/awesome-minimax-h3-prompts](https://github.com/BeatAPI/awesome-minimax-h3-prompts) (no licence).

## No graphics card

The same workflows run on a rented GPU, start to stop:

1. **Quote the price first.** Give the hourly price and the expected hours for the batch, run them through `spend.mjs --check`, and wait for the maker's yes.
2. **Start** a machine with ComfyUI on it, from the provider's own page or command line.
3. **Check it:** `node scripts/local.mjs check --url <its address>` names the card and its memory, and says what fits it.
4. **Run** the batch against it, with the maker's stop command on the end: `node scripts/local.mjs batch shots.json --template <name> --out shots --url <address> --stop "<the provider's stop command>"`. The stop command runs once, whether the batch finishes or fails. If the stop command itself fails, the script says so in capitals: stop the machine by hand straight away.
5. **Log the spend** with `spend.mjs --add`. A machine left running bills by the hour while idle.

A Mac with Apple silicon runs ComfyUI and stable-diffusion.cpp directly, slower than NVIDIA.

Built from: [neuregex/freefield](https://github.com/neuregex/freefield) (MIT), rent, run and stop in one flow; [LJMStark/Colab-Tools](https://github.com/LJMStark/Colab-Tools) (MIT), cost per clip; ideas only: [mini-yifan/open-source-video-gen-skill](https://github.com/mini-yifan/open-source-video-gen-skill), [caru-ini/modal-comfyui](https://github.com/caru-ini/modal-comfyui), [runpod-workers/worker-comfyui](https://github.com/runpod-workers/worker-comfyui) (AGPL-3.0).

**A volunteer network instead of a card.** AI Horde (github.com/Haidra-Org/AI-Horde, AGPL-3.0; used as a service, no code is copied) runs open image models on volunteers' computers for free, with a queue. The prompt and any reference picture leave this computer and go to a stranger's: never send a private photo, a client's work or an unreleased design, and ask the maker first. Check each model's own licence before a paid job.

## What it does not fix

Local models drift faces and props like paid ones, and an 8 GB card limits length and resolution. A recurring character needs its LoRA (above, "Character LoRA"); keep the start still and the seed of each approved take, and check every frame.
