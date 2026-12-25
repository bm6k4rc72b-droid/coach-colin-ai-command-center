# Local AI video: free open video models, off until a project asks

Read this when the maker wants a clip from words or from a still made on their own graphics card with a free open model (Wan, HunyuanVideo, LTX-Video, FramePack, Open-Sora, CogVideoX, WanGP, AnimateDiff, Open-Sora-Plan, Stable Video Diffusion), or names one of them. The tool is `scripts/localvideo.mjs`. Running ComfyUI itself is `guides/local-ai.md`.

**Checked: 2026-12-16** against each model's GitHub page and its weights' licence on Hugging Face. Licences change: read the model card again before a monetised film.

## Off by default

A project's pictures and motion come from Blender and three.js. AI video is a second road the maker turns on for one project at a time, never by itself:

```
node scripts/localvideo.mjs on <project> --for own --region US      your own channel, made in the US
node scripts/localvideo.mjs on <project> --for client --region GB   someone else's film, made in the UK
node scripts/localvideo.mjs off <project>
```

The switch lives in `<project>/local-video.json`. While it is off, `import` refuses every clip. `--for` and `--region` decide which licences fit, so ask the maker rather than guessing. `--region` is a two-letter country code (GB for the UK, DE, KR, US, IN) or EU; names are refused so no spelling slips past the licence check.

## The eleven

`node scripts/localvideo.mjs list` prints them all. In short:

- **Wan 2.1** (1.3B, 14B): the best free quality. The 1.3B text-to-video model fits an 8 GB card at 480p; the 14B models want 16 GB or block swap.
- **ComfyUI-WanVideoWrapper**: the ComfyUI add-on that runs Wan 2.1 and 2.2 on small cards (block swap), with start and end frames and VACE.
- **WanGP**: one app for Wan, HunyuanVideo, LTX and more, made for 6 to 12 GB cards. The easiest start on a small card.
- **LTX-Video**: the fastest. Drafts, many takes, quick tries.
- **FramePack**: a still to a long clip (a minute and more) on a 6 GB card, one section at a time.
- **HunyuanVideo**: high quality, slow; 16 GB with fp8 or GGUF and offloading.
- **CogVideoX**: 2B fits 6 GB; 5B and 1.5 want 12 GB.
- **AnimateDiff**: short moving loops in the look of a picture model. Styled motion, not real-world motion.
- **Stable Video Diffusion**: a still to 2 to 4 seconds; little control over what moves.
- **Open-Sora 2.0** and **Open-Sora-Plan**: research models for big cards (24 to 40 GB and more) or a rented GPU.

## Pick one

```
node scripts/localvideo.mjs check                    this card, what is installed, the five best fits
node scripts/localvideo.mjs pick --need i2v          from a still (t2v from words, long for a long clip, loop)
node scripts/localvideo.mjs pick --fast              speed first
node scripts/localvideo.mjs pick --for client --region DE
```

`pick` leaves out what the card cannot run and what the licence does not allow where the maker is, and says why. On 8 GB: Wan 2.1 1.3B or WanGP for quality, LTX-Video for speed, FramePack for a long clip from a still.

## Install

Nothing installs by itself. Ask the maker first, name what will be downloaded and how big it is, then install from the model's own GitHub page:

- **WanGP or FramePack**: each has a one-click Windows package or a `git clone` and `pip install` on its GitHub page. Put it in one folder and tell `check` where with `--apps <folder>` (or set `ODYSSEUS_VIDEO_APPS`).
- **ComfyUI models**: add the node pack through ComfyUI's Manager (ComfyUI-WanVideoWrapper, ComfyUI-LTXVideo, ComfyUI-FramePackWrapper, ComfyUI-CogVideoXWrapper, ComfyUI-AnimateDiff-Evolved), then the model files its page lists. Wan, LTX-Video, HunyuanVideo and SVD also run on ComfyUI's own nodes (Workflow > Browse Templates).
- Add-ons run code with your rights. Install only the ones named here or ones you trust (`guides/local-ai.md`, "Safety").

## Make a clip

The still-first method still holds (`guides/ai-video.md`): approve the start still, then animate it, one action per clip.

- **In ComfyUI**: `node scripts/local.mjs run <workflow.json> --out shots/03` or a template (`guides/local-ai.md`, "Run a workflow"). The run records itself.
- **In WanGP or FramePack**: make the clip in its window, then bring it in.

## Bring it in

```
node scripts/localvideo.mjs import out.mp4 --project <project> --model wangp --prompt "the keeper climbs the stairs" --image stills/03.png --seed 42 --shot 03
```

It copies the clip to `shots/<shot>/` and writes `local-run.json` beside it: the model, its licence, the prompt, the seed and the start still. `local.mjs takes` and `rights.mjs` read the same file, and the take is marked as AI footage for the frame audit. It refuses when the route is off, when the licence does not cover the project's place, and for CogVideoX 5B on a client film until `--registered yes` (`--weights 2b` for the 2B, which needs none). A clip from WanGP also needs `--engine` with the model WanGP ran (`--engine hunyuan`, `--engine wan21`): that model's licence is the one checked.

Then the gates, as for any AI clip: the face check on its first frame, and the frame audit (`node scripts/frames.mjs`) before it goes in the cut.

## Licences

| Model | Weights | Monetised film |
|---|---|---|
| Wan 2.1, WanVideoWrapper | Apache-2.0 | Yes |
| Open-Sora 2.0 | Apache-2.0 | Yes |
| Open-Sora-Plan | MIT | Yes |
| AnimateDiff | Apache-2.0 | Yes (the picture model under it has its own licence) |
| CogVideoX 2B | Apache-2.0 | Yes |
| CogVideoX 5B, 1.5 | CogVideoX License | Yes after a free registration (over 1 million visits a month needs a further licence; check it yourself) |
| LTX-Video 0.9.x | LTX-Video Open Weights | Yes, with its use rules; LTX-2 is free under $10M yearly revenue |
| Stable Video Diffusion | Stability Community | Yes under $1M yearly revenue |
| HunyuanVideo | Tencent Hunyuan Community | Not in the EU, the UK or South Korea |
| FramePack | Apache-2.0 code, HunyuanVideo weights | As HunyuanVideo |
| WanGP | WanGP Community (the app) | Films for yourself and clients yes; never sell, host or bundle the app |

## What it does not fix

- A small card makes short, low-resolution clips slowly. Upscale last (`guides/local-ai.md`, "Upscale last").
- Faces drift. The face gate and the frame audit stay, whatever the model.
- Text, logos and numbers go in the edit, never in a generated clip.
