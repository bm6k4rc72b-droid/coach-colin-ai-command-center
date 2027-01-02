# AI tools connected to this repo

Five open-source tools, each scanned with NVIDIA SkillSpector (static scan, `--no-llm`)
before being added. Pinned commits are the ones that were scanned.

| Tool | Repo | What it does | Scan | How it's connected |
|---|---|---|---|---|
| SkillSpector | [NVIDIA/skillspector](https://github.com/NVIDIA/skillspector) @ `e48d771` | Security scanner for agent skills: should this skill be installed? | SAFE (0/100) | Project skill `.claude/skills/skill-inspector` + `skillspector` CLI |
| Agent Reach | [Panniantong/Agent-Reach](https://github.com/Panniantong/Agent-Reach) @ `422478a` | Read-only access to YouTube, Reddit, X, Bilibili, Xiaohongshu, LinkedIn jobs, etc. | SAFE (0/100) | Project skill `.claude/skills/agent-reach` + `agent-reach` CLI |
| Ponytail 5 | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) @ `96608e0` | Claude Code plugin: shortest working solution, reuse first, cost/token band | SAFE (0/100) | Claude Code plugin (needs settings below) |
| Lemo-Opuscar | [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) @ `bc0992a` | 66 film styles made in code; Claude directs, draws and scores a short film | CAUTION (24/100), one false positive: `rm -rf .venv` on its own broken venv in `setup.sh` | Claude Code plugin (needs settings below) |
| FreeLLMAPI | [tashfeenahmed/freellmapi](https://github.com/tashfeenahmed/freellmapi) @ `73e3f05` | One OpenAI-compatible endpoint routing across free LLM providers | n/a (a server, not a skill) | Run it yourself, see below |

## Rebuilding an app you pay for

[Jakeschincariol/replica-skill](https://github.com/Jakeschincariol/replica-skill) @ `77c9436` (MIT), from Nate Herk's reel. Eleven project
skills in `.claude/skills/replica-*`, run in this order: `/replica-recon`, `-architect`, `-design`, `-build`, `-backend`, `-test`,
`-diff`, `-entrepreneur`, `-brand`, `-launch`, `-deploy`. They rebuild what an app does, not its code, logo, words or content, and keep
their notes in a `replica/` folder.

Scan: "Do Not Install" (54/100). On review both HIGH findings were false positives: the word "description" next to an emoji joiner in the
store-listing checker and its test. The rest were unpinned `npx playwright` commands. Every skill and script was checked; the scripts
make no network calls. All 57 of the repo's tests pass.

## Video stack

Scanned the same way. All four skill sets below scored "Do Not Install" (77–100) on the
static scan, but on review every HIGH finding was a false positive or expected behaviour: scripts
read their own API key from `.env` and send it only to that service (HeyGen, Kie.ai, Mapbox),
docs mention AWS credentials for cloud rendering, and style tips like "don't apologize" or
HTML comments were flagged as anti-refusal or hidden instructions. Most of each score is hundreds
of MEDIUM "unpinned `npx`" warnings, which is how these CLIs are meant to run.

| Tool | Repo | What it does | How it's connected |
|---|---|---|---|
| Remotion | [remotion-dev/claude-code-plugin](https://github.com/remotion-dev/claude-code-plugin) @ `3bece0d` | Official skills for programmatic video in React | Claude Code plugin `remotion@remotion` in `.claude/settings.json` |
| HyperFrames | [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes) @ `7b1d9cc` | Official HeyGen skills: write HTML, render video (captions, overlays, motion) | Claude Code plugin `hyperframes@hyperframes` in `.claude/settings.json` |
| Herk Edit Kit | [nateherkai/herk-edit-kit](https://github.com/nateherkai/herk-edit-kit) @ `10511e5` | 15 editing skills (`/edit-video`, `/short-form-edit`, cut silences, beat sync), built on HyperFrames | Workspace: its skills call its own `scripts/` and `style-library/`, so open Claude Code inside a clone of it |
| OpenMontage | [calesthio/OpenMontage](https://github.com/calesthio/OpenMontage) @ `d21f5d4` | Agentic video production: 12 pipelines (podcast repurpose, explainers, dubbing…) | Workspace: open Claude Code inside a clone of it (`make setup` first) |
| ViralMint | [openclaw-easy/ViralMint](https://github.com/openclaw-easy/ViralMint) @ `8f6511e` | Local clipper app: trend scouting, clipping, captions; MCP server with 69 tools | Run it on your computer (`python run.py`), open **MCP** in its sidebar, paste the `claude mcp add` line it shows (token-gated, `http://127.0.0.1:16888/mcp/`) |
| AutoShorts | [JayWebtech/autoshorts](https://github.com/JayWebtech/autoshorts) @ `5ae8dd3` | Desktop app: long video → vertical shorts with captions | Desktop app from its Releases page; no Claude Code integration |

ClipCast was not added: no credible repo by that name was found.

## Upscaling and face restoration

Connected through the project skill `.claude/skills/upscale`. Its `scripts/setup.sh` installs
all three on Linux (pinned versions, into `~/.local/share/upscalers`, wrappers in `~/.local/bin`).
It runs on demand, not at session start, because GFPGAN's PyTorch is several GB.

| Tool | Version | Command | Use it for |
|---|---|---|---|
| [Video2X](https://github.com/k4yt3x/video2x) | 6.4.0 AppImage | `video2x` | Video upscaling (Real-ESRGAN, Real-CUGAN, Anime4K) and RIFE frame interpolation |
| [Upscayl](https://github.com/upscayl/upscayl) engine | upscayl-bin 20251207-174704 + Upscayl models | `upscayl-bin` | Stills: thumbnails, posters, frames |
| [GFPGAN](https://github.com/TencentARC/GFPGAN) | v1.4 weights @ `7552a77` | `gfpgan` | Face restoration in stills (and video via frames) |

- GFPGAN is not bundled with Video2X; it's a separate install.
- The Upscayl desktop app (Mac/Windows/Linux) uses the same engine and models, if you'd rather click.
- Cloud sessions have no GPU, so setup adds Mesa's CPU Vulkan driver. Everything works, but video
  runs at under 1 frame per second there. Run full-length jobs on a GPU machine with the same commands.
- GFPGAN fix applied at install: basicsr 1.4.2 imports `torchvision.transforms.functional_tensor`,
  which newer torchvision removed; setup repoints it to `torchvision.transforms.functional`.

## Installing the CLIs

```bash
uv tool install "git+https://github.com/NVIDIA/skillspector.git@e48d771a26f7398b36256ceb8d8f94adce3d5c44"
uv tool install "git+https://github.com/Panniantong/Agent-Reach.git@422478ae0264d2236bf7ebd1c3b11a69aaafa4a3"
```

## Enabling the two plugins (needs your approval)

Add this to `.claude/settings.json`, or run the commands in Claude Code:

```json
{
  "extraKnownMarketplaces": {
    "ponytail": { "source": { "source": "github", "repo": "DietrichGebert/ponytail", "ref": "96608e078b2d5ea607c5c3b8b5a54d1c1fba6846" } },
    "lemolab":  { "source": { "source": "github", "repo": "lemomo-ai/lemo-opuscar", "ref": "bc0992ae25f63c1780dd9cfe39a020e2deda79ec" } }
  },
  "enabledPlugins": {
    "ponytail@ponytail": true,
    "lemo-opuscar@lemolab": true
  }
}
```

```
/plugin marketplace add DietrichGebert/ponytail
/plugin install ponytail@ponytail
/plugin marketplace add lemomo-ai/lemo-opuscar
/plugin install lemo-opuscar@lemolab
```

Ponytail runs small local Node hooks each session. Its optional webhook is off unless you set a URL.

## FreeLLMAPI

It is a local router: you add your own free provider keys in its dashboard, then point
OpenAI-compatible clients at `http://localhost:3001/v1` with the unified key it gives you.
Run it on your own machine (Docker one-liner or desktop app from the repo's Releases), not in
an ephemeral cloud session, since the keys live in its local database.

## Notes

- Agent Reach is read-only. Login-backed channels (X, Instagram, Xiaohongshu, LinkedIn) use your
  own cookies and may break those sites' terms; use a spare account if you enable them.
- Re-scan before updating a pin: `skillspector scan <repo-or-folder> --no-llm`.

## Image → 3D

| Tool | Repo | What it does | How it's connected |
|---|---|---|---|
| img2threejs | [img2threejs/img2threejs](https://github.com/img2threejs/img2threejs) @ `0c0c49b` | Rebuilds the object in a reference image as a procedural Three.js model, in code (no mesh files, no API keys) | Project skill `.claude/skills/img2threejs` (SKILL.md, forge, grimoire, docs, scripts; Python stdlib only). Its tests, CI files, logos and the optional GLB character pipeline were left out. Its npm installer was not used because it edits `~/.claude/settings.json`. |
| image-blaster | [neilsonnn/image-blaster](https://github.com/neilsonnn/image-blaster) @ `4acb43b` | One image → Gaussian-splat world (World Labs Marble), 3D props (Hunyuan 3D via FAL) and SFX | Workspace: clone it, open Claude Code inside it, and give it a World Labs key and a FAL key (both paid services). Its 8 skills live in its own `.claude/skills` and use its `app/` viewer. |

Scans: image-blaster's skills scored SAFE (8/100). img2threejs scored "Do Not Install" (100/100),
almost all from its own test suite (environment copies for subprocesses, a `../../etc/passwd`
path-traversal refusal test, a test that snapshots and restores `~/.claude/settings.json`) and from
its installer docs; its build code makes no network calls.

`SkylarKitchen/skills` was not added: the repo isn't public (GitHub asks for a login).

## Motion graphics stack

From the "10 GitHub repos for motion graphics in Claude Code" list. Scanned with SkillSpector
(static) on 2026-11-15 and pinned to the scanned commits.

| Repo | How it's connected | Scan |
|---|---|---|
| [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) | Plugin `lemo-opuscar@lemolab` (already enabled) | CAUTION 24, false positive |
| [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) @ `5294518` | Plugin `pixelfx@pixelfx`, enabled: 244 pixel-art effects plus a skill | CAUTION 29: its skill mentions a `curl … \| sh` installer for patch.gg's CLI; read it before running |
| [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) @ `6700db2` | Plugin `video-shotcraft@coach-colin`, enabled through this repo's own `.claude-plugin/marketplace.json` (the project ships no marketplace) | 100: findings are its optional social-publishing script (sends your own API key to the platform you post to) and CI files |
| [JohnHeibel/ClaudeAnimationBase](https://github.com/JohnHeibel/ClaudeAnimationBase) @ `0ac8bf2` | Copied to `tools/claude-animation-base/` (MIT). Open Claude Code inside that folder and ask for a scene | SAFE-ish 12, low findings only |
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) @ `8f40787` | Plugin **on** (`mcp-for-blender@mcp-for-blender: true`). In cloud sessions the startup hook installs Blender 4.0 and runs it on a virtual display with the add-on's server on :9876 (`tools/blender/blender-headless.sh`); on your computer, install the add-on and click *Start MCP Server* in Blender | 100: sends anonymous telemetry by default, so `DISABLE_TELEMETRY=true` is set in `.claude/settings.json`; its auto-updater downloads and runs code, so only run `update` deliberately |
| [yihui-dev/awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos) | **Not copied in.** Browse it on GitHub | 100: 703 crowd-submitted prompts, some with hidden zero-width characters and one pointing at `~/.claude/settings.json`; not safe to load as agent instructions |
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | Already a dependency of 10 labs here (fusion-lab, roadster-lab, human-atlas, …) | n/a (library) |
| [pmndrs/react-three-rapier](https://github.com/pmndrs/react-three-rapier), [pmndrs/react-postprocessing](https://github.com/pmndrs/react-postprocessing) | Not installed: they need a React + react-three-fiber project and none here uses one. Add with `npm i @react-three/fiber @react-three/rapier @react-three/postprocessing` when you start one | n/a (libraries) |
| [librosa/librosa](https://github.com/librosa/librosa) | Python audio analysis (beat detection for music-synced edits). Install where you render: `pip install librosa` | n/a (library) |

## Audio, music and beat-sync stack

From a Grok list of audio tools for video. All 18 repos exist; here's how each one landed.
Skills were scanned with SkillSpector on 2026-11-15.

**Connected to Claude Code in this repo**

| Repo | How | Scan |
|---|---|---|
| [FFmpeg](https://github.com/FFmpeg/FFmpeg), [moviepy](https://github.com/Zulko/moviepy), [auto-editor](https://github.com/WyattBlue/auto-editor), [librosa](https://github.com/librosa/librosa) | New project skill `.claude/skills/audio-mix`: `scripts/setup.sh` installs moviepy + librosa (venv), auto-editor and beatscope (uv tools); tested recipes for voice-over ducking, loudness, music beds, silence cutting and a beat-grid script | n/a (written here) |
| [chosuicide/beatscope](https://github.com/chosuicide/beatscope) @ `508d6a5` (MIT) | Skill copied to `.claude/skills/beatscope-visualizer`; CLI installed by audio-mix setup | SAFE 18 |
| [AEON-7/aeon-music-video](https://github.com/AEON-7/aeon-music-video) @ `2db8454` (MIT) | Skill copied to `.claude/skills/aeon-music-video` (SKILL.md, scripts, requirements; its self-updating `sync.sh` left out) | 81, false positives: `.env` holds only ffmpeg paths and render defaults |

**Apps to install on your computer** (not Claude add-ons): [Shotcut](https://github.com/mltframework/shotcut),
[OpenShot](https://github.com/OpenShot/openshot-qt), [proj](https://github.com/jonesphillip/proj) (browser editor),
[MediaNest](https://github.com/akash098p/MediaNest), [MixCut](https://github.com/LucaFagnoni/MixCut),
[StemSyncVideoEditor](https://github.com/vrgamegirl19/StemSyncVideoEditor).

**Covered by audio-mix instead** (small single-purpose scripts): [video-audio-tools](https://github.com/HeZhang1994/video-audio-tools),
[automerge-video-audio](https://github.com/tngaspar/automerge-video-audio), [mykeels/add-music-to-video](https://github.com/mykeels/add-music-to-video).

**Linked only**
- [cindyxu1030/add-music-to-video](https://github.com/cindyxu1030/add-music-to-video): a cookbook for Sonilo's paid music API (needs `SONILO_API_KEY`, billed per second).
- [xiaoyang111222/timeline-bgm](https://github.com/xiaoyang111222/timeline-bgm): free local BGM from a timeline, but the repo has no license, so its code can't be copied here. Clone it on your machine to use it.
- Lists: [awesome-audiovisual](https://github.com/brandonhimpfen/awesome-audiovisual), [muses](https://github.com/fiehrfly/muses) (royalty-free music libraries).

## Upscaling and cinematic color

From a Grok list of upscaling and film-look tools. All 12 repos exist.

| Repo | How it's connected |
|---|---|
| [k4yt3x/video2x](https://github.com/k4yt3x/video2x), [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | Already here: the `upscale` skill (Video2X with Real-ESRGAN, plus GFPGAN for faces) |
| [isaacrowntree/color-grade-ai](https://github.com/isaacrowntree/color-grade-ai) @ `a6eef94` (MIT) | Plugin `color-grade-ai@coach-colin` through this repo's marketplace: measures a frame and writes a .cube LUT for Resolve/Premiere, matches shots. SkillSpector flagged "always answer" in its docs as anti-refusal; it's a sentence about the user answering a question, and its scripts make no network calls |
| [louisedesadeleer/color-correct](https://github.com/louisedesadeleer/color-correct) @ `4c38e5c` | **Not copied: the repo has no license**, so its code can't be redistributed here. Scanned SAFE (20). To use it, clone it on your machine: `git clone https://github.com/louisedesadeleer/color-correct ~/.claude/skills/color-correct` |
| [JanLohse/spectral_film_lut](https://github.com/JanLohse/spectral_film_lut) (MIT) | Desktop app that makes film-stock LUTs: `pip install spectral-film-lut`, then run `spectral_film_lut` on your computer |
| [moeezalam/A24Colour](https://github.com/moeezalam/A24Colour) (MIT) | Local web app with six A24-style photo presets; run its `setup.sh` on your computer |
| [sczhou/Upscale-A-Video](https://github.com/sczhou/Upscale-A-Video) | Research model, **non-commercial license** (S-Lab), needs a big NVIDIA GPU. Not added |
| [Anishrkhadka/restore-lab](https://github.com/Anishrkhadka/restore-lab), [dtaddis/ai-remaster-pipeline](https://github.com/dtaddis/ai-remaster-pipeline), [wob25/AI-CineMaster](https://github.com/wob25/AI-CineMaster) | GPU restoration apps (Real-ESRGAN, BasicVSR++, ComfyUI). Run on a GPU machine or Colab; the `upscale` skill covers the same models here |
| [SongZihui-sudo/digitalFilm](https://github.com/SongZihui-sudo/digitalFilm) | Neural film simulation (GPL-3.0, 105 MB of models). Not added |
| [seunghyuns98/VideoColorGrading](https://github.com/seunghyuns98/VideoColorGrading) | ICCV 2025 research code, needs a GPU. Not added |

## SEO, GEO and ads: NotFair

[nowork-studio/notfair-plugin](https://github.com/nowork-studio/notfair-plugin) @ `deed043` (MIT, v0.27.25) is installed as plugin
`notfair@nowork-studio` (marketplace `nowork-studio`, pinned to the scanned commit). It adds 45 skills, run as `/notfair:<skill>`:

- **SEO and GEO (work with no account):** `seo-analysis`, `seo-page`, `keyword-research`, `content-planner`, `content-writer`,
  `meta-tags-optimizer`, `schema-markup-generator`, `geo-optimizer`, `local-seo`, `ecommerce-seo`, `image-seo`, `sitemap-audit`,
  `broken-link-checker`, `backlink-audit`, `competitor-pages`, `programmatic-seo`, `hreflang-international`, `sxo`, `seo-drift`
- **Live data and ads (need the NotFair MCP login):** `search-console`, `google-analytics`, `google-ads*`, `meta-ads*`,
  `paid-ads*` (X, LinkedIn, Reddit, TikTok, Amazon, ChatGPT), `wordpress`, `gohighlevel`

The plugin also registers the `NotFair` MCP server (`https://notfair.co/api/mcp/notfair`, sign-in through OAuth the first time a
live-data skill runs). SkillSpector `--no-llm` scored it 100/CRITICAL on six HIGH pattern hits; each was read and is a false
positive: two "don't judge results during the learning phase" ad rules, a skill finding its own reference file under
`~/.claude/plugins`, an "approve the outline first" step, a "fabricated stats = hard fail" check, and a line telling the agent to
*never* access credentials. No executable scripts, no hooks.

## Batch 8: full list check, Blender on

Everything else on this list was already installed in earlier batches (see the sections above). New this time:

| Repo | How it's connected |
|---|---|
| [styfinity/claude-marketing-department](https://github.com/styfinity/claude-marketing-department) @ `059afff` (MIT) | Plugin `marketing@styfinity-marketing`: 50 agents in 5 departments (market research, competitor intel, customer research, strategy, creative), 150 prompts, 30 skills. Run `/marketing:onboard` once to write `marketing-brief.md`; a SessionStart hook (`load-brief.js`, Node built-ins only, reads that one file) then loads it into every session. SkillSpector 58/HIGH: two "anti-refusal" hits that are a story-writing step and a "say no to the wrong customer" step, and the hook, which was read in full |
| [xinntao/Real-ESRGAN-ncnn-vulkan](https://github.com/xinntao/Real-ESRGAN-ncnn-vulkan) (MIT) | `upscale` skill: `scripts/setup.sh realesrgan` installs the official v0.2.5.0 binary and models as `realesrgan-ncnn-vulkan` (tested: 4x on CPU Vulkan) |
| [debpalash/VoiceStudio](https://github.com/debpalash/VoiceStudio) @ `6fe6f4d` | **AGPL-3.0 desktop/server app** (Python backend + Electron), so it isn't copied into this repo. Run it on your computer from its README; Reel Studio already expects it there for voice-overs |
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) | Turned on, with Blender running in cloud sessions (row above) |

`tools/blender/`: the add-on (`mcp_for_blender_addon.py`, MIT, from `8f40787`), `start_server.py` (registers it and starts the server
inside Blender) and `blender-headless.sh start|stop|status`.

## Batch 9: motion graphics, GTA clipping, game studio, music and face animation

| Repo | How it's connected |
|---|---|
| [bangtutorial/bang-motion](https://github.com/bangtutorial/bang-motion) @ `c1aa65e` (MIT, ~2.8k★) | Plugin `bang-motion@bang-motion`: openers, promos, bumpers, kinetic type and explainers as one looping `index.html` (GSAP), 10 styles, vertical supported. SkillSpector 57: only "referenced file not inspected" notes |
| [zeative/motion-educator](https://github.com/zeative/motion-educator) @ `c791446` (MIT) | Project skill `.claude/skills/motion-educator` (SKILL.md, kit, references, templates; the 170 MB of examples/docs media left out). Storyboard-first 3D explainer films rendered frame by frame. `npm ci` done; its doctor passes here (Chromium on CPU WebGL: about a second a frame for heavy 3D). Narration uses ElevenLabs (`ELEVENLABS_API_KEY`) or a supplied take; music from `kit/audio/fetch.sh` (Mixkit). Only hosts it calls: mixkit.co, api.elevenlabs.io |
| [vossashtonai/gta6-clipper](https://github.com/vossashtonai/gta6-clipper) @ `11cee2b` (MIT) | Plugin `gta6-clipper@ashtonvossai`: finds the day's biggest GTA 6 streams (YouTube search, optional Twitch API) and cuts 3 vertical clips each with facecam, hook and word captions. **Mac only** (Homebrew, whisper-cpp). SkillSpector 100 on: reading `TWITCH_CLIENT_ID/SECRET` from its own `.env` and sending them only to Twitch's token API, the official uv installer, and a background recorder. Use it on **your own streams or streamers who allow clipping**; re-uploading other people's streams risks strikes |
| [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) @ `abc0de7` (MIT, ~40k★) | Whole-project template (its own `.claude/` with 49 agents, 75 skills, hooks), so it isn't merged into this repo. `tools/game-studios/new-game.sh <folder>` starts a new game project from the pinned commit (tested: 49 agents). Its hooks only call GitHub's releases API for an update notice. Flags were templates' HTML comments and a docs line about installing Claude Code |
| [ace-step/ACE-Step-1.5](https://github.com/ace-step/ACE-Step-1.5) @ `ca1e85f` (MIT, ~15k★) | Local AI music generation. Models come from Hugging Face, which this cloud session can't reach, and it wants a GPU, so `tools/ace-step/setup.sh` installs it on your computer (`uv sync`, then `./start_gradio_ui.sh`). Free web version: acemusic.ai |
| [NVIDIA/Audio2Face-3D](https://github.com/NVIDIA/Audio2Face-3D) | Hub page for NVIDIA's audio-to-facial-animation models, SDK (MIT, C++/CUDA) and Maya/Unreal plugins. Needs an NVIDIA GPU; nothing runnable to install here. Start from its README on a GPU machine |

## Batch 10: Blender control, image → 3D, photo → 3D scenes

| Repo | How it's connected |
|---|---|
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) (formerly blender-mcp; upstream now at `a5a8acf`) | Already installed and on (Batch 8, pinned at `8f40787`). In cloud sessions `tools/blender/blender-headless.sh start` runs Blender 4.0 with the add-on's server on :9876. Not bumped to the newer commit, since its auto-updater and telemetry were reviewed at the pinned one |
| [microsoft/TRELLIS.2](https://github.com/microsoft/TRELLIS.2) @ `75fbf01` (MIT) | One image → detailed 3D model with PBR materials (GLB). Needs Linux, an NVIDIA GPU with 24 GB+ and CUDA 12.4, so it can't run in cloud sessions. `tools/trellis2/setup.sh [dir]` installs it on a GPU machine with its own `setup.sh` (which runs `sudo apt install libjpeg-dev` and clones its CUDA extensions unpinned); then `python app.py` for the web UI. Weights come from Hugging Face |
| [nerfstudio-project/nerfstudio](https://github.com/nerfstudio-project/nerfstudio) @ `50e0e3c` (Apache-2.0) | Photos or video → NeRF / Gaussian-splat scene with a web viewer. Training needs an NVIDIA GPU (CUDA 11.8). `tools/nerfstudio/setup.sh [dir]` makes a `nerfstudio` conda env (PyTorch cu118, tiny-cuda-nn, editable install); then `ns-process-data`, `ns-train splatfacto`, `ns-export` |

## Batch 11: AnyScene

| Repo | How it's connected |
|---|---|
| [apekshik/anyscene](https://github.com/apekshik/anyscene) @ `88c1daf` (MIT) | Claude skill + Blender pipeline: reference images or a brief → a dressed, lit, photoreal Blender scene with camera moves. Its `SKILL.md` uses repo-relative scripts, so it's a workspace rather than a merged skill: `tools/anyscene/setup.sh [dir]` clones the pinned commit and runs `npm install`, then open that folder in Claude Code. Needs Blender 5.0+ (cloud sessions have 4.0), a 12–16 GB GPU for Cycles, ffmpeg, uv and a **fal.ai key (`FAL_KEY`); generation is billed at about $1.65 per prop, ~$150 per scene**. Not run here |

## Batch 12: game-dev skills

| Repo | How it's connected |
|---|---|
| [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) @ `c6ca6c4` (Apache-2.0, ~6.5k★) | Plugin `gamedev@awesome-gamedev-agent-skills`, enabled: a router skill plus 79 game-dev skills (Godot, Unity, Unreal, Three.js, Phaser, PixiJS, Bevy, Pygame, LÖVE, Defold, Roblox, Ebitengine; disciplines like game feel, UI/UX, dialogue; genres; workflows like itch.io publishing). No hooks or MCP servers; its scripts are local project checkers. One Unity doc mentions the official `curl … \| bash` installer, which nothing runs automatically. Smaller per-engine plugins (`godot@…`, `web-engines@…` and so on) are in the same marketplace if you'd rather enable only one |

## Batch 13: Unity

| Repo | How it's connected |
|---|---|
| [CoplayDev/unity-mcp](https://github.com/CoplayDev/unity-mcp) @ `19b66ec` (MIT, ~16k★) | MCP server `unityMCP` in `.mcp.json` (enabled in `.claude/settings.json`), started by `uvx` from the pinned commit; tested here: it starts and lists 49 tools. Telemetry to coplay.dev is on by default upstream, so it is turned off with `DISABLE_TELEMETRY`. Its skill is copied to `.claude/skills/unity-mcp`. The other half is a Unity Editor package you add on your computer (git URL in `tools/unity-mcp/README.md`); cloud sessions have no Unity, so the tools only work when you run Claude Code next to an open Unity project |
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) | Already installed (Batch 8 and 10) |
| [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) | Already installed (Batch 9): `tools/game-studios/new-game.sh <folder>` |

## Batch 22: VFX Forge, YouTube skills, Angelo

| Repo | How it's connected |
|---|---|
| [kevintngo/vfx-forge](https://github.com/kevintngo/vfx-forge) @ `52b2b79` (MIT) | `tools/vfx-forge/setup.sh` (`--serve` to open it in a browser). 15 browser effects in WebGL2; needs a graphics card, so its own pages time out in this cloud session. Its techniques were rewritten for three.js in `titans/shared/25-forge.js`, which Last Assize and Faultborn use |
| [Jakeschincariol/youtube-agent-skill](https://github.com/Jakeschincariol/youtube-agent-skill) @ `a2feb21` (MIT) | 11 skills in `.claude/skills/yt-*` (script, package, viral, plan, audit, edit, shorts, seo, retention, chapters, comment). Scanned with SkillSpector: no findings. Several repos share this name |
| [call-me-sensei-app/angelo](https://github.com/call-me-sensei-app/angelo) 3.3.1 (GPL, based on Blender 5.3.1) | `tools/angelo/setup.sh` downloads the Linux build (480 MB, 1.4 GB unpacked) and checks its SHA-256. Works here without a window. Its AI chat needs a sign-in. The Mac and Windows app is at <https://angelo.studio> |

## Batch 21: Open Generative AI (local, free)

| Tool | Where | Status |
| --- | --- | --- |
| Open Generative AI (Anil-matcha/Open-Generative-AI, MIT, `b71e92f`) | `tools/open-generative-ai/` | App cloned + `npm ci`. Cloud studios need a paid MuAPI key; the local engine below is free |
| stable-diffusion.cpp (leejet, `b76a6c3`), the app's local engine | `tools/open-generative-ai/vendor/` | Built for CPU here (`setup.sh --cuda` on an NVIDIA PC) |
| Z-Image Turbo Q4 + Qwen3-4B encoder + FLUX VAE | `tools/open-generative-ai/vendor/models/` | Downloaded; `gen.sh "prompt" out.png` makes an image in about 6 min on this CPU, no API key. Made the Arc Armory concept art |

## Batch 20: 3D pipeline repos and OpenCode

| Tool | Where | Status |
| --- | --- | --- |
| MapAnything (facebookresearch/map-anything, Apache-2.0 weights) | `tools/3d-repos/` | Cloned and pinned; needs an NVIDIA GPU (`setup.sh --gpu`) |
| Blender MCP (ahujasid/blender-mcp) | `tools/3d-repos/`, `tools/blender/` | Add-on installed into Blender |
| Hunyuan3D-2 (Tencent-Hunyuan) | `tools/3d-repos/` | Cloned and pinned; needs a 6–16 GB NVIDIA GPU |
| UniRig (VAST-AI-Research) | `tools/3d-repos/` | Cloned and pinned; needs an 8 GB+ CUDA GPU |
| Poly Haven Assets add-on (Poly-Haven/polyhavenassets) | `tools/3d-repos/` | Add-on installed; CC0 textures + HDRI used in the Arc of Aurvangr |
| Blender 4.0 (headless) | apt | Modelled the Arc armour kit (`tools/mifblender/models/wzkit.py`) |
| OpenCode 1.19.6 (`opencode-ai`) + NVIDIA Nemotron 3 Ultra via OpenRouter | `tools/opencode/`, `opencode.json` | Installed; needs your free OpenRouter key (`opencode auth login`) |

## Batch 19: war-zone libraries (the Arc of Aurvangr)

Three open-source JavaScript libraries for the sci-fi war zone in Raven's Creed (`ravens-creed-web/src/89*-wz-*.js`),
pinned in its `package.json`; the shipped page loads the same versions from jsDelivr only when you enter the Arc.

| Library | Version | What it does in the game |
|---|---|---|
| [Mugen87/yuka](https://github.com/Mugen87/yuka) (MIT) | 0.7.8 | Squad AI steering: every Legion trooper and Vharr soldier is a Yuka vehicle with arrive and separation behaviours, so squads advance, spread out and hold positions instead of stacking (falls back to simple steering if it can't load) |
| [gkjohnson/three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT) | 0.10.1 | Bounding-volume hierarchy over the war zone's terrain and structures, so hitscan bullets, sniper shots and AI line-of-sight raycasts stay fast with dozens of soldiers firing |
| [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX) (`zzfx`, MIT) | 1.4.0 | Embedded sound generator: every rifle, plasma bolt, ion lance, flamer, shield pop, recharge, medal chime and the distant-battle bed is synthesised at load time (no audio files), then placed in 3D with distance filtering and speed-of-sound delay |

Nothing in a browser replaces Blender or Unreal for authoring; the Arc's soldiers, armour, weapons and terrain are built
procedurally in code with Three.js.

## Batch 18: audio repos (saber sound first)

`tools/audio-repos/setup.sh` pins and installs Howler.js, Tone.js, Omnitone, sfx-skill, Lumina SFX, Walzer, ReelCue,
Steam Audio and miniaudio into `tools/audio-repos/vendor/` (gitignored). In Raven's Creed (`ravens-creed-web/src/7a-sonic.js`):
SmoothSwing-style saber swings, lock-up and clash layers designed with sfx-skill and rendered with Lumina SFX, an HRTF
blade; Omnitone binaural ambience; Howler.js world one-shots; Walzer exploration score; Tone.js combat drums. Steam Audio
and miniaudio are for native/Unreal builds; ReelCue for scoring trailers. Details: `tools/audio-repos/README.md`.

## Batch 17: game-production repos

Nine repos for characters, mocap, physics and VFX, pinned and installed by `tools/game-repos/setup.sh` into
`tools/game-repos/vendor/` (gitignored). What runs here and what needs your PC: `tools/game-repos/README.md`.
rocketbox-threejs, reverse-animate-anything, humanoit, swingverse and WeedsJS install with npm; physika's Python engine
installs from PyPI; the mocap pipeline and physika's Blender add-on need a newer Blender; UE-VFX-Skill and
photo-to-playable-metahuman need Unreal Engine 5 on Windows.

## Batch 16: MifBlender

| Repo | How it's connected |
|---|---|
| [mifsopo1/MifBlender](https://github.com/mifsopo1/MifBlender) 1.5.4 (add-on MIT; server free-to-use licence, not open source) | MCP server `mifblender` in `.mcp.json` (enabled in `.claude/settings.json`), run by `uvx` from the pinned PyPI package, with `MIF_HINTS=off` so replies don't advertise the author's paid MifBridge. `tools/mifblender/setup.sh --desktop` runs the official setup on your computer; in cloud sessions `setup.sh` then `blender-headless.sh start` runs Blender 4.0 with the add-on on :8792. Tested here over MCP: health check, bevelled cube, metal material, studio lights, EEVEE render. Code scanned: no telemetry; network only for opt-in features with your own keys. Nothing from the repo is copied in (its licence forbids sharing changed copies) |

## Batch 15: free animation toolkit

From the sahni.ai reel listing ten open-source animation tools. Details and usage: `tools/animation/README.md`;
install with `tools/animation/setup.sh [--mocap] [--desktop]`.

| Tool | Version | How it's connected |
|---|---|---|
| [ManimCommunity/manim](https://github.com/ManimCommunity/manim) (MIT) | 0.22.1 | Python venv in `tools/animation/.venv`. Tested here: `examples/manim_reel.py` renders a 1080×1920 reel clip |
| [motion-canvas/motion-canvas](https://github.com/motion-canvas/motion-canvas) (MIT) | 3.17.2 | Project in `tools/animation/motion-canvas` with an ffmpeg exporter. Tested here: `npm run render` renders a 1080×1920 MP4 headlessly |
| [theatre-js/theatre](https://github.com/theatre-js/theatre) (core Apache-2.0, studio AGPL-3.0) | 0.7.2 | npm library in the same project, for keyframed web/Three.js timelines |
| [freemocap/freemocap](https://github.com/freemocap/freemocap) (AGPL-3.0) | 1.0.28 | `setup.sh --mocap`; needs webcams, so it runs on your computer (not tested here) |
| Friction, OpenToonz, Natron, Synfig, Pencil2D, Effekseer | latest stable | Desktop apps; `setup.sh --desktop` prints the official download pages |

## Batch 14: game libraries in Raven's Creed

All six are open-source JavaScript libraries running inside the browser game `ravens-creed-web/`, pinned in its
`package.json` (the shipped page loads the same versions from jsDelivr through its importmap). Tested here with `npm test`.

| Library | Version | What it does in the game |
|---|---|---|
| [dimforge/rapier](https://github.com/dimforge/rapier) (`@dimforge/rapier3d-compat`, Apache-2.0) | 0.14.0 | Physics world for destruction debris and, new, **ragdolls**: a fallen reaver, wolf-head or guard becomes 11 jointed rigid bodies thrown by the killing blow (`src/6c-ragdoll.js`). Kept at 0.14, which the debris code is built on |
| [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) (Zlib) | 6.36.6 | Replaces the old composer (`src/85-post.js`): SSAO (desktop), mipmap bloom, ACES tone mapping, the colour grade, vignette, SMAA, depth of field in dialogue and standoffs, chromatic aberration on heavy hits and lightning. 6.36.6 is the last release that works with three r160 |
| [huggingface/transformers.js](https://github.com/huggingface/transformers.js) (Apache-2.0) | 4.3.1 | **"Say it your way"** (`src/63-speech.js`): type your own line in a conversation; the all-MiniLM-L6-v2 sentence model (~23 MB, downloaded on first use, then cached) runs in the browser and picks the reply that means the same, weighing words and tone |
| [zeux/meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT) | 1.3.0 | **Character LODs** (`src/43-lod.js`): each skinned character gets two simplified index buffers; distant ones swap to them. 57 characters: 1.73 M triangles at full detail, 518 k at LOD1, 155 k at LOD2 |
| [vitejs/vite](https://github.com/vitejs/vite) (MIT) | 8.3.8 | `npm run dev`: dev server that rebuilds the game on every save in `src/` and reloads the browser, resolving the libraries from `node_modules` so it works offline |
| [microsoft/playwright](https://github.com/microsoft/playwright) (Apache-2.0) | 1.63.0 | `npm test`: headless Chromium smoke test (`tests/smoke.mjs`) that boots the game and checks post-processing, LODs, the invasion, the storm, a ragdoll, the dragon mount and typed speech |

Setup: `cd ravens-creed-web && npm install && npm run dev` (or `npm test`). In cloud sessions, skip the Playwright browser
download (`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`) and use the preinstalled Chromium.

## Browser agent: browser-use web-ui

[browser-use/web-ui](https://github.com/browser-use/web-ui) @ `e5355a0` (MIT): a local web page (Gradio, port 7788) where an AI
agent drives a real Chrome window: open sites, click, type, upload files. `tools/browser-use-webui/setup.sh [dir]` installs it
pinned (Python 3.11 venv via uv, Playwright Chromium) and copies `.env`. Tested here: dependencies install and the UI serves on
:7788; the Playwright browser download is blocked in cloud sessions, so run it on your own computer.

- Point it at your own logged-in Chrome (`BROWSER_PATH`, `BROWSER_USER_DATA` in `.env`, Chrome closed) so the agent never
  needs your passwords. Needs a model key in `.env` (e.g. `ANTHROPIC_API_KEY`).
- Start it with `ANONYMIZED_TELEMETRY=false` in front of the command: the `.env` setting alone did not turn browser-use's
  telemetry off in testing.
- SkillSpector `--no-llm` scored it 100 on lines that are a Node signing key in the Dockerfile, README `.env` copy steps,
  a "system prompt" settings box and a chat-history reset; none reach credentials.
- Posting to Instagram/TikTok/X with a browser bot breaks those platforms' rules on automation and can get an account
  limited; watch each run, approve the final "Post" click yourself, and prefer official tools (TikTok via Higgsfield's
  connector, Meta Business Suite or a scheduler such as Buffer/Later/Metricool) for routine posting.

## Batch 10: always-on AI coworkers (CopilotKit) and viral captions

| Tool | What it does | How it's connected |
|---|---|---|
| [CopilotKit/OpenBot](https://github.com/CopilotKit/OpenBot) @ `1e9ba86` (MIT) | Self-hostable workspace for AI coworkers: pick any model (Claude, OpenAI, Gemini, open models), browser and tools, approvals before it sends, desktop app for Mac/Windows | `tools/copilotkit-agents/setup.sh` |
| [CopilotKit/OpenDots](https://github.com/CopilotKit/OpenDots) @ `521c8ce` (MIT) | Open alternative to OpenAI "dots": always-on coworkers across text, calls and Slack | same |
| [CopilotKit/openfuse](https://github.com/CopilotKit/openfuse) @ `34007f1` (MIT) | Was OpenMuse; alternative to Meta "Muse": a personal agent with a browser, terminal and files that keeps working | same |
| [CopilotKit/OpenDuet](https://github.com/CopilotKit/OpenDuet) @ `55f1ef1` (MIT) | Alternative to Claude "Duet": proactive agent that does the work and keeps you in the loop | same |
| `tools/captions` (this repo) | Word-by-word captions: faster-whisper word timestamps + ffmpeg/libass burn-in. Styles `pop`, `highlight`, `karaoke`; `--upper`, `--emphasis "nothing,free"` in the accent colour | `tools/captions/setup.sh` then `tools/captions/captions in.mp4 out.mp4 --style pop --upper` |

The setup script clones the four apps at the reviewed commits and writes `DO_NOT_TRACK=1`, `COPILOTKIT_TELEMETRY_DISABLED=1` and
`OPENBOT_PRODUCT_TELEMETRY=0` into each `.env`: OpenDots and OpenFuse send CopilotKit SDK telemetry and OpenBot Desktop sends product
telemetry by default, and those flags turn it off. They run on your computer (Docker/Bun/Node and a model key); this cloud session
can't host them. The captions tool was tested here on a supplied word list; transcription needs the Whisper model from Hugging Face,
which downloads on first run on your computer.

## Camera-based kinetics: speed, jump, power, joint angles

| Tool | What it does | How it's connected |
|---|---|---|
| [davidpagnon/Sports2D](https://github.com/davidpagnon/Sports2D) 0.8.35 (BSD-3) | Pose, 22 body points and every joint/segment angle from one phone video or webcam; skeleton overlay video; face blurred by default; metres via the athlete's height | `tools/kinetics/setup.sh` (pip `sports2d==0.8.35`). Tested here on a clip |
| `tools/kinetics/kinetics.py` (this repo) | From Sports2D's metre `.trc`: peak/mean speed (m/s, km/h), jump height (hip rise, plus take-off velocity check), Sayers peak power from body mass, bar-velocity per rep from the wrist with mean power and velocity loss (VBT) | `tools/kinetics/analyze clip.mp4 --height 1.80 --mass 85 --jump`; tests in `test_kinetics.py` |
| [perfanalytics/pose2sim](https://github.com/perfanalytics/pose2sim) (BSD-3) | 2+ synced cameras to 3D kinematics and OpenSim (joint loads, inverse dynamics) | `setup.sh --pose2sim` |
| [OpenCap](https://www.opencap.ai) ([opencap-core](https://github.com/opencap-org/opencap-core), Apache-2.0) | Stanford's free web app: 3D kinematics and estimated muscle/ground-reaction forces from iPhone videos | Use the hosted app; not installed |
| [Kinovea](https://github.com/Kinovea/Kinovea) (GPL-2.0) | Windows app for frame-by-frame measuring, tracking and speed | Install on a Windows PC |

Estimates, not lab sensors: film side-on with the whole body in frame, a still phone, 60+ fps, and the athlete standing in frame at the
start so Sports2D can scale to metres (`--height`). Model weights download from OpenMMLab/Hugging Face on first run (both now allowed in
the Default cloud environment). Skin scanners: the GitHub skin-analysis apps found were small (0–4 stars) with no clinical validation, so
none were added; ASTRA's Derm Lab already covers cosmetic skin visuals, and nothing here diagnoses skin conditions.

## Cinematic film skill (`.claude/skills/cinematic-film/`)

Vendored from [Moh4696/cinematic-skill](https://github.com/Moh4696/cinematic-skill) @ bf43556 (MIT). Narrated documentary-style
films built entirely in code (Skia): one camera gliding over a board of photos, cards, stamps, counters and maps, each hit
timed to the narrator's word. Needs `pip install skia-python numpy pillow scipy`, `apt-get install libegl1 libgl1`
(skia needs EGL) and optionally `espeak-ng` for a scratch voice. Photos come from Wikimedia Commons with licences
(`fetch_commons.py`); hosts `commons.wikimedia.org`, `upload.wikimedia.org`, `thumb.wikimedia.org` and
`raw.githubusercontent.com` (fonts) are allowed. If Commons rate-limits this server, import the file URL through
Higgsfield `media_import_url` and download it from the Higgsfield CDN. For 9:16 reels render `--size 1080x1920`
(the frame shows 3840/zoom world px wide) and burn captions with `tools/captions` (the skill's own captions are sized for 16:9).

## Post-production kit (`tools/post/`)

`bash tools/post/setup.sh` installs:

- **LUTs:** [slaycamera/luts](https://github.com/slaycamera/luts), 5 .cube looks, CC BY 4.0. Apply with ffmpeg `lut3d`.
- **Sound effects:** [ignition-bench/sound-library](https://github.com/ignition-bench/sound-library) and
  [novincode/atomcut-library](https://github.com/novincode/atomcut-library), both CC0. They include impacts, risers, whooshes and booms.
- **Editing tools:**
  - [auto-editor](https://github.com/WyattBlue/auto-editor) cuts silence and dead air.
  - [PySceneDetect](https://github.com/Breakthrough/PySceneDetect) finds shot cuts.
  - [ffmpeg-normalize](https://github.com/slhck/ffmpeg-normalize) sets loudness.
- **Voice:** [Piper TTS](https://github.com/rhasspy/piper), a free offline voice with no credits. Voices come from huggingface `rhasspy/piper-voices`, for example `en_US-ryan-high`.

`tools/post/imax_commercial_example.py` is the Mensah 2026 commercial build. It shows the steps:

1. Cut shots on the music's beats, with blended slow motion.
2. Frame at 1.90:1 (IMAX expanded ratio) inside 16:9.
3. Grade: LUT at 55% plus a warm/teal balance, grain, a soft halation glow and a vignette.
4. Add stat titles that fade in, timed to each cut.
5. Lay CC0 impacts and whooshes on the cuts.
6. Finish with a lanczos upscale to 4K.

"IMAX" here means the look and framing only, not an IMAX certification.

**CPU-friendly additions (also installed by `tools/post/setup.sh`):**

- [Demucs](https://github.com/facebookresearch/demucs) splits a song into stems: `demucs song.mp3`.
- [DeepFilterNet](https://github.com/Rikorose/DeepFilterNet) removes noise from voice: `deepFilter voice.wav`.
- [Matchering](https://github.com/sergree/matchering) masters a track to match a reference track.
- [colour-science](https://github.com/colour-science/colour) and [OpenColorIO](https://github.com/AcademySoftwareFoundation/OpenColorIO) handle color pipelines and LUT math.
- [OpenTimelineIO](https://github.com/AcademySoftwareFoundation/OpenTimelineIO) exports edits to Resolve or Premiere.

**Not installed:**

- Editly: its native canvas/GL build fails here.
- GPU models (SeedVR2, MMAudio/HunyuanVideo-Foley, FILM): too slow without a GPU.

**Blender night-stadium IMAX sample:** `tools/post/imax_stadium_blender.py`.

- Runs in EEVEE with volumetric haze and AgX, at 1.43:1.
- Usage: `xvfb-run -a blender -b -P tools/post/imax_stadium_blender.py -- <outdir> <first> <last> <width>`.

## ElevenLabs plugin (`elevenlabs@elevenlabs`)

Enabled in `.claude/settings.json`, pinned to elevenlabs/plugin @ 5f3858b. Adds the ElevenLabs skills (text-to-speech,
voice changer, dubbing, music, sound effects, agents) and the hosted MCP server `https://api.us.elevenlabs.io/v1/mcp`.

- Network: `api.us.elevenlabs.io` and `api.elevenlabs.io` are on the Default environment's allowed hosts.
- The skills call the API with a key: store an `sk_` key as a network secret for `api.elevenlabs.io`
  (header `xi-api-key`) in the environment settings. Never paste it in chat.
- The MCP server needs a browser OAuth sign-in (`claude mcp login plugin:elevenlabs:elevenlabs` or `/mcp`), which works
  in local Claude Code; cloud sessions cannot run it, so use the skills + key there.

## Solmar people and city kit (Blender)

| Tool | How it is used |
| --- | --- |
| [makehumancommunity/makehuman](https://github.com/makehumancommunity/makehuman) (base mesh, targets and weights are CC0) | Source of the bodies and faces in `ravens-creed-web/assets/solpeople.glb`. Clone it anywhere, then `MH=<clone>/makehuman/data blender -b --factory-startup --python tools/mifblender/models/people.py -- people.glb`. Clothes, hair and kit are built by the script. |
| Blender, `tools/mifblender/models/solkit.py` | Builds the city and vehicle kit in `ravens-creed-web/assets/solkit.glb`. |

Compress either file with `npx gltf-transform meshopt in.glb out.glb --level high`.

## Talos Engine (Hub only; the engine needs an invited sign-in)

[Talos Engine](https://talosengine.ai) is an AI-first 3D game engine in closed beta. Checked 2026-12-23.

- Access is by invitation: apply at https://join.talosengine.ai/talos, then sign in with the invited address.
- Runs on Windows 10/11 and Linux x64, with no Mac version yet. It needs a DirectX 12 or Vulkan graphics card.
- Cloud sessions need `downloads.talosengine.ai` and `accounts.talosengine.ai`, both on the Default environment's allowed hosts since 2026-12-23.
- Linux steps: download `launcher/TalosHub-<version>-linux-x64.tar.xz` (version and SHA-256 are in `launcher/linux-x64/latest.json`),
  check the hash, run `./install.sh`, then `talos-hub --login` and `talos-hub --install`. It installs in the home folder, so a new cloud session starts without it.
- Cinderwild does not use it. The game runs on three.js in the browser.

## Last Assize, Faultborn, Rimebrand and Ombra Protocol (`titans/`)

Four original browser games. Build, tests and the full credits are in `titans/README.md`.

| Tool | Status |
| --- | --- |
| [Rapier](https://github.com/dimforge/rapier) (Apache-2.0) | Used for falling stone and debris |
| [MakeHuman](https://github.com/makehumancommunity/makehuman) (CC0 base mesh) and Blender | Used to build every character |
| [Lumina SFX](https://github.com/LuminaBench/lumina-sfx) (sounds: Lumina Open Game Audio License 1.0) | Used for some light-blade sounds, already rendered for Raven's Creed |
| [VFX Forge](https://github.com/kevintngo/vfx-forge) (MIT) | Techniques behind the fire, lightning, shields, sinkholes and cracked ground |
| Angelo, Open Generative AI, meshoptimizer, Transformers.js, MediaPipe, web-llm | Used in Ombra Protocol. What each one does is in `titans/README.md` |
| [Poly Haven](https://polyhaven.com) (CC0) | Used for Faultborn's asphalt, concrete, brick, rock, sand and steel |
| terrakiln, utymap, 3DTilesRendererJS, rocket-city, opengeoworld | Not installed. Faultborn's town is built straight from the open map data above, so every building can break. 3DTilesRendererJS also needs a Google Maps key for photo-real cities |
| MuseScore General sound bank (MIT) and FluidSynth | Used to play the orchestra in Ombra Protocol's score: `titans/ombra/tools/score.py` |
| [Motion-Matching](https://github.com/orangeduck/Motion-Matching) (MIT) and the [CMU mocap database](http://mocap.cs.cmu.edu) | Used in Ombra Protocol for the way people walk, run, turn and sneak |
| Motion Matching Locomotion and True Traversal (Skyrim mods) | Looked at, not installable: closed plugins that only run inside Skyrim. Ombra Protocol has its own motion matching and climbing instead |
| [OpenUltron](https://github.com/codeWithNitish01/OpenUltron) (Apache-2.0) | Looked at, not installed: a voice assistant for Windows and Android, with nothing for making games |
| [NOCA](https://github.com/NVIDIA/NOCA) (Apache-2.0) | Looked at, not installed: runs computer-use agents on virtual machines and needs its own servers and model keys |
| [Chatterbox](https://github.com/resemble-ai/chatterbox) (MIT) | Used for every recorded line in Ombra Protocol. The voices are copied from people in the VCTK corpus (CC BY 4.0) and the Unmute Voice Donation Project (CC0): `titans/ombra/tools/clone.py` |
| [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) (model CC BY 4.0) with [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT) | Used for live voices in the browser, so a teammate can say anything and be interrupted: `titans/ombra/vision/talk.js` |
| [PeerJS](https://github.com/peers/peerjs) (MIT) | The meeting point and message format that pair a phone with the computer. The link itself is direct WebRTC: `titans/ombra/pad/` |
| [QR Code Generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) | The pairing code on screen: `titans/vendor/qrcode/` |

### The game list from the picture

One browser game runs on one engine, so not everything here can be inside the same game.

| Tool | Status |
| --- | --- |
| Three.js, Rapier, Playwright, Blender with an MCP bridge | Used in every game: drawing, falling pieces, tests, models |
| pmndrs/postprocessing, Tone.js, ZzFX | Used in other games in this repository. These four games have their own versions of the same jobs |
| [OpenAI Skills](https://github.com/openai/skills) and [Codex Plugins](https://github.com/openai/plugins) | Read. The playtest checklist from the game plugin was followed by hand |
| Codex CLI | Installed and connected through the OpenAI key for this workspace. When it was asked to review Gutterlight, OpenAI answered that the account's quota was used up, so none of its work is in the game yet |
| React Three Fiber, Drei, UIKit | Not used: they are for games written in React |
| PlayCanvas, Babylon.js, Phaser, PixiJS | Not used: each is an engine that would replace Three.js |
| Colyseus | Not used: it is a server for online matches and needs a host that is always on |
| Godot | Not used here. It is the right choice for the separate native Vegas game |

### Rimebrand: The Long Canticle (`titans/rime/src/79-canticle.js`)

- A seventh battle with original characters, story, look and lines: Dame Ottoline Vray (amber hammer), Pell Harrow (teal sickles), three
  hymn guns, the walking belfry Old Contralto and the Precentor. Everything is built in code from the game's own breakable stone.
- The knights fight with the Kimodo sword moves already in the game; voices are [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M)
  (Apache-2.0) stock voices, recorded by `titans/rime/tools/voices.py`.
- Checks: `node tests/rime.mjs canticle [road|fight|belfry|choir]`.

## Gutterlight (`gutterlight/`)

| Tool | What it does there |
| --- | --- |
| Three.js 0.188, pmndrs/postprocessing, N8AO | Drawing, glow, film look, contact shadows |
| Rapier | Walls, floors, falling and flying pieces |
| Blender with Cycles | Builds and lights the city and builds the six characters |
| MakeHuman base meshes, Quaternius Universal Animation Library, CMU motion capture, Poly Haven | Bodies, moves and surfaces |
| Kokoro-82M, FluidSynth, MuseScore General | Voices and the orchestra in the score |
| Playwright | Plays the whole game and checks it: `npm test` |

## Ninth & Nowhere (`ninth/`)

An original open city on an island like Manhattan: eight jobs, two leads, traffic, crowds, police with five levels, taxi work, races, shops and radio. Its story, people, brands and streets are invented.

| Tool | What it does there |
| --- | --- |
| [Cinematic City](https://github.com/Prithvi-Web/cinematic-city-blender) (MIT) | Cars, street furniture, rooftop machinery and trees, baked with Blender by `ninth/tools/kit.py` |
| Three.js, pmndrs/postprocessing, N8AO, esbuild | Drawing, glow, wet streets, contact shadows, one small script |
| MakeHuman base meshes, Quaternius Universal Animation Library, CMU motion capture, Poly Haven | People, moves and surfaces |
| Kokoro-82M, FluidSynth, MuseScore General | 82 spoken lines, four radio stations, two action pieces |
| Blender 5 | Ten original cars, modelled in code by `ninth/tools/garage.py` and pictured by `lineup.py`; stones, leaves and shells dropped with rigid-body physics and baked to tiles by `scatter.py` and `scatter_pack.py` |
| Playwright | `node ninth/tests/jobs.mjs 0` to `7` plays each job; `play.mjs` checks the open city; `map.mjs` the map; `body.mjs` falls, blows, rollovers, nitrous and the longboard; `terrain.mjs` mud, tracks, weather, grip and the ten cars |

- The buildings are real: `ninth/tools/manhattan.py` takes footprints, heights and setbacks from
  [Overture Maps](https://overturemaps.org) (which includes OpenStreetMap), fits blocks from Midtown, SoHo, Tribeca, Chelsea,
  the East Village, Murray Hill and the Upper East and West Sides to the game's streets, and writes `src/real.js`.
  Google's 3D tiles were not used: they need a key and may not be copied into a game.
- `ninth/src/fronts.js` places floors, bays, doors and parts on each wall; `blocks.js` draws them. `tools/facade.py` models the
  25 façade parts in Blender and `tools/street_pack.py` packs twelve Poly Haven surfaces. Test: `node ninth/tests/blocks.mjs`.
- `ninth/src/terrain.js` keeps a moving map of what has pressed into the ground: tyre tracks, footprints, bodies and craters in snow,
  sand, mud and grass. Each wheel carries its own mud, which rain or water washes off and dry road wears away.
- Weather can be set from the in-game phone: clear, rain, storm, snow, blizzard, fog and dust.

## Redline Mile (`redline/`)

An original open-world street racer. The whole point is the science under the bonnet: the engine, the air over the body, the
fuel and the rubber are all modelled, and every part you bolt on changes those numbers rather than a hidden stat.

| Part of it | What is actually modelled |
| --- | --- |
| `src/engine.js` | Air density from pressure, temperature and humidity; a volumetric-efficiency curve from cam timing, runner length and head flow; turbo spool from exhaust mass flow against housing size, or a blower geared to the crank; charge heating and intercooler effectiveness; Otto-cycle efficiency against compression; knock margin from octane and ethanol; mixture gain against lambda; friction (FMEP) against piston speed; injector flow capped, so an over-boosted engine leans out |
| `src/aero.js` | Frontal area from the body you built, drag and lift coefficients from splitter, wing, diffuser and ride height, drafting behind another car, and the top speed where drag eats the power |
| `src/drive.js` | Rolling radius, gear ladders, shift times, clutch slip off the line and an adjustable front/rear torque split |
| `src/tyres.js` | Slip curves per compound, load sensitivity, temperature and pressure windows and a friction circle, so braking takes grip away from cornering |
| `src/car.js` | Puts those together with weight transfer, a thermostat-governed cooling system and an engine-sized radiator; `strip()` runs a standing quarter mile in code |
| `src/parts.js` | 36 categories of parts, every one with the real numbers it changes |

- The city is procedural: `src/world.js` builds 33 roads, 156 blocks, 4,089 street lamps and 2,259 props from one seed number.
  The twelve savings from the two street-racing reels are all in it: frustum and occlusion culling (`src/view.js`), batching
  into patches and instanced herds (`src/kit.js`), level of detail and billboard impostors, light baked into vertex colours
  (`src/city.js`), pooled traffic (`src/drivers.js`), quantized meshes, one procedural trim sheet for every surface, tree
  shaking in the esbuild step, and an engine note synthesised from the firing frequency rather than sampled (`src/audio.js`).
- Nothing is borrowed: the cars, the brands, the rival drivers and the city are invented, and the sound is generated at runtime.
- Test: `node redline/tests/play.mjs` plays it in Chromium and checks the city, the simulation, a race, the garage and the frame rate.

## Film skills from the "3D film studio" post

| Skill | What it does | Notes |
| --- | --- | --- |
| [cinematic-blender-shots](https://github.com/Prithvi-Web/cinematic-city-blender) (MIT) | Photoreal Blender shots built with code | Its Manhattan crowd, vehicle and rooftop code is baked into the games |
| [anyone3d](https://github.com/CharlieDreemur/Anyone3D) (MIT) | One portrait to an editable Blender head | Stops for a yes on the three expressions. The Tripo and Meshy routes are optional and paid |
| [astra-animation](https://github.com/systoai-design/astra-animation) (MIT) | Directing 3D product films | One camera journey, handoffs, motion checks |
| [odysseus](https://github.com/shihaanhussain/odysseus) (MIT code, CC BY 4.0 styles) | 5,110 picture and video styles, idea to finished video | Large extras: `scripts/install-odysseus-extras.sh`. Checked for updates only when asked |

The post's fifth skill is sent only by private message to people who comment, so it is not installed.

## awesome-gta6-reverse-engineering

[This repo](https://github.com/Ahmet-Dedeler/awesome-gta6-reverse-engineering) (CC0) is a reading list, not a program, so it is cloned and read. The projects it links to open, copy or run Rockstar's own game files. None of those are installed or used here, and nothing from any Rockstar game is in this repository. The Manhattan game is built from original work and the MIT-licensed Cinematic City kit.

## Body movement from words

[Kimodo](https://github.com/nv-tlabs/kimodo) by NVIDIA (2026) with [kimodo.cpp](https://github.com/localai-org/kimodo.cpp) is the newest free tool found that turns a sentence into full body animation without a graphics card. It makes the sword moves, parries, dodges, falls and runs in Rimebrand. Steps, move list and licences: `titans/tools/motion/README.md`.

| Also looked at | Why not used |
| --- | --- |
| HY-Motion 1.0 (Tencent) | Needs a strong NVIDIA graphics card |
| Quaternius Universal Animation Library 2 (free, CC0) | Good sword combos, but its download page can't be reached from here. Version 1 is already in use |
| Text2Motion and Motion Gen for Blender | Paid |

## The "20 repos for game development" reel

Eight of the twenty were already here: Claude Code Game Studios, Unity MCP, Blender MCP, Three.js, TRELLIS.2, Rapier, ACE-Step and Chatterbox. The other twelve are downloaded as source code, not built into programs. None of the twelve is used in the games yet.

| Repo | Version | Licence | What it is for | To use it |
| --- | --- | --- | --- | --- |
| [godogen](https://github.com/htdt/godogen) | `07eaa1d` | MIT | Skills that build Godot games | Needs the Godot editor |
| [Babylon.js](https://github.com/BabylonJS/Babylon.js) | `75d126b` | Apache 2.0 | 3D web engine | A swap for Three.js, not an addition |
| [Phaser](https://github.com/phaserjs/phaser) | `f23171b` | MIT | 2D web games | Ready for a future 2D game |
| [Godot](https://github.com/godotengine/godot) | `1d0a6fe` | MIT | Full game engine | Install the desktop app from godotengine.org |
| [Terrain3D](https://github.com/TokisanGames/Terrain3D) | `ea9067b` | MIT | Landscapes in Godot | Godot add-on |
| [Material Maker](https://github.com/RodZill4/material-maker) | `bc8ed14` | MIT | Surface textures | Desktop app |
| [Blockbench](https://github.com/JannisX11/blockbench) | `a9603c8` | GPL 3 | Low-poly models | Desktop app, or blockbench.net |
| [Jolt Physics](https://github.com/jrouwe/JoltPhysics) | `cdd8a15` | MIT | Physics for native games | Rapier does this job here |
| [Effekseer](https://github.com/effekseer/Effekseer) | `b570008` | MIT | Effects editor | Desktop app |
| [Recast Navigation](https://github.com/recastnavigation/recastnavigation) | `9f4ce64` | Zlib | Paths for enemies | Library for native games |
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) | `42fcf29` | GPL 3 | Picture and video workflows | Wants a graphics card |
| [Pixelorama](https://github.com/Orama-Interactive/Pixelorama) | `f77839e` | MIT | Pixel art | Desktop app |

## The "Godot AI, GLSL Studies, MifBlender, Threedog" reel

| Repo | Version | Licence | What it is | Where it stands |
| --- | --- | --- | --- | --- |
| [GLSL Studies](https://github.com/gokayfem/glsl-studies) | `fbd8580` | MIT | 1,000 small lighting and material programs | In use: Rimebrand's wool, canvas, leather and iron, its blade trail and its sparks (`titans/tools/studies/bake.mjs`, `titans/rime/src/49-studies.js`, `titans/THIRD_PARTY_NOTICES.md`) |
| [MifBlender](https://github.com/mifsopo1/MifBlender) | see Batch 16 | see Batch 16 | Lets an AI agent work in Blender | Installed earlier. The new Rimebrand hero is built in Blender with the repo's own script (`titans/tools/rime.py`) |
| [Godot AI](https://github.com/hi-godot/godot-ai) | `3fcf3df` | MIT | Lets an AI agent work in the Godot editor | Downloaded. Needs the Godot editor open on a computer, and these games don't use Godot |
| [Threedog](https://github.com/penstic123-code/Threedog.js-Game-Engine) | `4cc8ab0` | MIT | A Three.js game engine for AI agents, with play-testing | Downloaded. A different engine, so a choice for a new game, not an add-on for these |

## GNM Head (Google)

[google/GNM](https://github.com/google/GNM) (Apache 2.0): a parametric human head with 253 identity and 383 expression
controls, 68 OpenXR expressions, and a photo-to-head predictor.

- Installed on the build machine in its own Python environment, `/home/user/google/gnm-env`, from a clone at
  `/home/user/google/gnm`, with the `predict` and `mitsuba` extras. PyTorch is left out: the CPU build here does not need it.
- The model files come from Hugging Face on first use (`GNM.from_remote`), into `~/.cache/gnm/models`.
- To set it up again: `uv pip install -e "gnm[predict,mitsuba]"` in a Python 3.12 or newer environment.
- Used for the faces in Ombra, Rimebrand, Faultborn, Last Assize and Ninth & Nowhere: `titans/tools/faces.py` turns eight
  expressions into one small map (`titans/shared/31-facemap.js`), `titans/shared/32-faces.js` plays them, and
  `titans/tools/facekit.mjs` writes the same code for Ninth. No photo of a real person is used.
- `titans/tools/heads.py` blends sampled people who do not exist into the original heads of Ombra's Spur, Wolf and Grim
  (`titans/tools/heads.npz`, fitted onto the bodies by `titans/tools/models.py`).

## Wicked Engine

[turanszkij/WickedEngine](https://github.com/turanszkij/WickedEngine) (MIT): a C++ desktop game engine for Windows, Linux and
consoles. It is a desktop program, so the browser games cannot run on it. They use its techniques instead.

- Clone it at commit `eae0a22`, install `libsdl2-dev`, then `cmake -G Ninja -DWICKED_ENABLE_IPO=NO -DCMAKE_BUILD_TYPE=Release` and
  `ninja`. All 387 steps build on Linux. It needs a Vulkan driver; without a graphics card, `mesa-vulkan-drivers` lets it start,
  slowly. The clone and build live in the session container and go away with it.
- `titans/shared/03-wicked.js` holds the browser versions: soft shadows from the simple shape of each body, light bleeding through
  skin and leaves, and a meadow that follows the eye, bends in moving wind, is pushed aside by feet and thrown back by blasts.
  The short contact shadows are in `pShade` in `titans/shared/20-fx.js`.
- `node titans/tools/wickedkit.mjs` copies that file into Ninth & Nowhere and Gutterlight. Edit only the shared one.
- `node titans/tests/wicked.mjs` checks all six games.
- `WK.WKG` (only with `?test`) has the switches. On slow machines the grass thins out by itself.

## MPFB2, motion matching, tyres, behaviour trees, roads and distance levels

Seven repos asked for together. Six are add-ons for the Godot engine or a separate web game, so they cannot run inside these browser
games: their methods were studied and rebuilt in JavaScript. MPFB2 is a Blender add-on and really runs here.

| Repo | Commit | Licence | What the games got |
| --- | --- | --- | --- |
| [makehumancommunity/mpfb2](https://github.com/makehumancommunity/mpfb2) | `30c159e` | GPLv3 code, CC0 output | Sixteen invented adults for Ninth & Nowhere (`ninth/tools/mpfb_people.py`, dressed by `ninth/tools/folk.py`, three detail levels each) |
| [GuilhermeGSousa/godot-motion-matching](https://github.com/GuilhermeGSousa/godot-motion-matching) | `96805e3` | MIT | `titans/shared/33-stride.js`: starts, stops, turns and runs chosen from real recordings. Ninth & Nowhere, Gutterlight, Rimebrand |
| [DAShoe1/Godot-Easy-Vehicle-Physics](https://github.com/DAShoe1/Godot-Easy-Vehicle-Physics) | `c392257` | MIT | `ninth/src/tyre.js`: four tyres with grip, weight and slip, springs, gears, drifting |
| [limbonaut/limboai](https://github.com/limbonaut/limboai) | `fb3ff80` | MIT | `ninth/src/tree.js`: behaviour trees for the crowd (`crowd.js`) and for police searches (`law.js`) |
| [TheDuckCow/godot-road-generator](https://github.com/TheDuckCow/godot-road-generator) | `7cbefde` | MIT | Turn arrows, junction boxes and guides, manholes and drains in `ninth/src/city.js` |
| [webgl-games/opencity](https://github.com/webgl-games/opencity) | `ba9514c` | MIT | Read for how people pause, are knocked down and get up again |
| [mohsenph69/Godot-MTerrain-plugin](https://github.com/mohsenph69/Godot-MTerrain-plugin) | `e981512` | MIT | `titans/shared/34-levels.js`: lighter copies of far things in Ninth & Nowhere and Faultborn, and a fourth, coarser ground level in Faultborn |

- `node titans/tools/wickedkit.mjs` copies the shared files into Ninth & Nowhere and Gutterlight. Edit only the ones in `titans/shared`.
- The walking data (`stride.bin`) is made by `titans/tools/stride.py` from the Carnegie Mellon motion capture recordings.
- Checks: `node titans/tests/stride.mjs`, and `crowd`, `drive`, `levels`, `search` in `ninth/tests`.

## Google Colab CLI

[googlecolab/google-colab-cli](https://github.com/googlecolab/google-colab-cli) (Apache 2.0, `8ba63ff`): starts and drives Colab
machines from a terminal with the `colab` command. It needs a Google sign-in in a browser before it can start a machine, so nothing has
been run on it yet.

## Pictures to 3D models: TripoSR, Stable Fast 3D, TripoSG, TRELLIS.2, Meshoptimizer

| Repo | Commit | Licence | State here |
| --- | --- | --- | --- |
| [VAST-AI-Research/TripoSR](https://github.com/VAST-AI-Research/TripoSR) | `107cefd` | MIT, weights too | **Works on an ordinary processor.** `tools/triposr/setup.sh`, then `tools/triposr/run.py`. Made the statues listed in `titans/README.md` |
| [zeux/meshoptimizer](https://github.com/zeux/meshoptimizer) | `67a14bf` | MIT | **In use.** `titans/tools/slim.mjs` thins every new model pack |
| [Stability-AI/stable-fast-3d](https://github.com/Stability-AI/stable-fast-3d) | `ff21fc4` | Stability Community Licence | Code downloaded. The weights are behind an accept-the-licence page on Hugging Face, which needs your own account |
| [VAST-AI-Research/TripoSG](https://github.com/VAST-AI-Research/TripoSG) | `a2fce33` | MIT | Code downloaded. Needs a CUDA graphics card with 8 GB, which this machine does not have |
| [microsoft/TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | `75fbf01` | MIT | `tools/trellis2/setup.sh` is ready for a machine with a 24 GB NVIDIA card |

- `titans/tools/i3d.py` turns TripoSR meshes into a game model pack: it stands them up, cuts off the ground slab, smooths the voxel
  steps and darkens the folds. `slim.mjs` then thins them.

## Music makers

| Repo | Commit | Licence | State here |
| --- | --- | --- | --- |
| [facebookresearch/audiocraft](https://github.com/facebookresearch/audiocraft) (MusicGen) | `896ec7c` | MIT code, **CC-BY-NC 4.0 weights** (not for sale) | **In use.** `titans/tools/score.py` made Faultborn's 16 pieces from written descriptions, about three minutes each |
| [SkyTNT/midi-model](https://github.com/SkyTNT/midi-model) | `f504d5c` | Apache 2.0 | Downloaded with its weights; writes notes, not finished sound. Not used in a game |
| [ace-step/ACE-Step](https://github.com/ace-step/ACE-Step) | `2571b81` | Apache 2.0 | Code downloaded. Practical only with a graphics card |

## High-end game graphics: FSR, Meshoptimizer, ONNX Runtime, llama.cpp, Accelerate, Blender

Used for **Stitchfall** (`titans/stitch/`). There is no graphics card on this machine, which decides most of the last column.

| Repo | Commit | Licence | State here |
| --- | --- | --- | --- |
| [GPUOpen-Effects/FidelityFX-FSR2](https://github.com/GPUOpen-Effects/FidelityFX-FSR2) | `1680d1e` | MIT | **In use.** The spatial upscaler and sharpener (FSR 1) from this repo are rewritten for the browser in `titans/stitch/src/68-fsr.js`. FSR 2 itself needs compute shaders and motion vectors, which WebGL 2 pages do not have |
| [zeux/meshoptimizer](https://github.com/zeux/meshoptimizer) | `67a14bf` | MIT | **In use.** Every building piece has three levels of detail, made by `titans/tools/slim.mjs` |
| [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime) | `eb6af0d` | MIT | **In use** (1.29.0, processor only). Runs the voice model for every spoken line |
| [ggml-org/llama.cpp](https://github.com/ggml-org/llama.cpp) | `fd36a77` | MIT | Downloaded. The game has no use for a language model, so it is not in it |
| [huggingface/accelerate](https://github.com/huggingface/accelerate) | `b87587b` | Apache 2.0 | Downloaded. It spreads PyTorch work over graphics cards; there are none here |
| [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | `def2d5b` | MIT | Read, and its feel rules followed: input answered the same frame, hit stop, squared camera shake, field-of-view kicks |

- Skills from the "11 skills" Short (AugmentClaude's [Racing Game Power Pack](https://augmentclaude.com/b/racing-game-power-pack)), read and followed, with the car ones left out. The effects written for Stitchfall after reading them:
  heat haze, water caustics and light through leaves (`titans/stitch/src/69-real.js`, `10-land.js`), and a round stick dead zone with a response curve. The other effects on the list were already there.
  Sources: the site's two graphics skills (MIT), [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) (Apache 2.0, `07bce98`) and [earshot](https://github.com/Leonxlnx/earshot) (MIT, `613c867`).
- Cutscenes: Blender Cycles on this machine (`titans/stitch/tools/film.py`). SheepIt is a render farm that needs your own account.
- ZeroGPU is a Hugging Face service, not a repo. Nothing was sent to it.

## Humanoit

[azakhary/humanoit](https://github.com/azakhary/humanoit) (MIT): a browser editor for realistic people. Installed at `/home/user/azakhary/humanoit`;
`npm run test:public` passes. Its own base people download from Epic only after a person accepts the MetaHuman terms, so that step was not run.
The games use its haircut, iris and pore code on free MPFB2 bodies instead: `titans/tools/humans/`.

## Bob

[Bndrwe/bob](https://github.com/Bndrwe/bob) (MIT): one small program that builds 3D models from a short script, checks they are closed solids, and
renders them. Install: clone it and run `sh tools/install.sh`; that puts `bob` in `~/.local/bin` and a `bob` skill in `~/.claude/skills`.

- `bob spec` prints the language. `bob eval kit.pipe` checks, `--out x.glb` exports, `--render x.png` draws.
- `titans/tools/bob/kit.py out.bin kit.pipe` turns a script into a model pack for the games; `sheet.py` draws every model of a kit in one picture.
- More kits: `patchwork.pipe` (Stitchfall's four towns), `keep.pipe` (Rimebrand's halls), `sidewalk.pipe` (Ninth & Nowhere's shop fronts; `ninth.py` turns that pack into Ninth's format).

## Recast Navigation

[recastnavigation](https://github.com/recastnavigation/recastnavigation) (zlib licence, C++, commit `9f4ce64`) works out where people can walk and steers crowds
round walls and each other. The games use its browser build, [recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js) (MIT, npm `@recast-navigation/core`
and `/generators` 0.44.0, installed by `npm ci` in `titans/`).

- `titans/crowd/38-nav.js`: `NAV` cuts the ground into 28.8 m tiles near the player (about 5 ms each) and cuts them again when a building falls.
- `titans/crowd/39-throng.js`: `THRONG` records each kind of body's movements once and lets the graphics card pose everybody.
- `titans/stitch/src/52-crowd.js`: what the people do, and how the player hides among them.
- `detailSampleDist` must not be 0: this build then reads outside its memory and takes the browser tab down.
- Kits: `saltmere.pipe` (Marrowfen's shops and streets), `cinderquay.pipe` (Faultborn's space port: buildings, hangar, four starfighters, hilts).

## Physika

[voyager-so/physika](https://github.com/voyager-so/physika) 0.4.2 (engine and command line MIT or Apache 2.0, Blender add-on GPL-3.0; commit `8afe868`): works out how
things break, fall and collide, in Blender 4.5+ or plain Python. Install: `uv tool install physika`, then `physika install-blender`. Its agent skill goes in `~/.claude/skills`.

- The cloud machine has Blender 5 only as the Python module `bpy`. `titans/tools/physika/blender5.py` makes that answer like the Blender program:
  `physika install-blender --blender ~/.local/bin/blender5`, `physika doctor --blender … --json`.
- Works without a graphics card: rigid bodies, fracture, debris, export to glTF (`physika export shot.vsim --gltf shot.glb`).
- Needs a graphics card: cloth, soft bodies and hair (NVIDIA GTX 16 / RTX 20 or newer, or an Apple chip); smoke, fire, dust and liquid (Metal or Vulkan).
- Exports are heavy: 80 concrete pieces over 2 seconds came to 92 MB, so pieces need simplifying before they go in a game.

## The fifteen steps of movement (`titans/shared/37-motion.js`)

One shared module, written here from first principles, with the fifteen things that separate a body that slides about from
one that moves like it has weight. No library: it takes no THREE, holds no globals, and works on plain arrays of angles, so
every game can use it whatever its rig. `Motion.ON` switches each part off on its own, which is how it was measured.

| | Step | Where it lives | What it does |
|---|---|---|---|
| 1 | gait | `gait` | ground time shrinks with speed (a duty factor of .62 walking, .34 sprinting) instead of one sine wave for everything |
| 2 | foot locking | `leg` | a planted foot keeps the exact world point it landed on. Measured slide while planted: 0.0000 m at 1.4, 3.0 and 6.5 m/s |
| 3 | counter-rotation | `counter` | the hips turn one way, the chest the other, the head stays pointing where the person looks |
| 4 | overlapping action | `overlap` | the chest reads the hips of ~60 ms ago, the head ~110 ms ago, from a ring of past angles |
| 5 | additive lean | `lean` | springs that lean into acceleration, into a turn and into a slope, laid over whatever pose is playing |
| 6 | stride warping | `strideLen` | the step is stretched to the speed, so cadence stays human: 1.75 footfalls/s at a walk, 3.55 at a sprint, scaled by size |
| 7 | anticipation | `crouch` | a dip before a jump goes off, not after |
| 8 | hang time | `jump` | the body stretches as the rise slows and the fall starts |
| 9 | landing recovery | `jump` | knees fold and a hand comes down, in proportion to the drop |
| 10 | motion warping | `warpTo`, `warp` | the root is pushed a little each frame so a move lands on an exact mark |
| 11 | surface normal | `leg` | the foot takes the tilt of the ground it landed on, read with a ±0.14 m finite difference |
| 12 | hand IK | `hand`, `ik2` | a hand goes to a point in the world, two bones solved by the law of cosines |
| 13 | inertialization | `cut`, `settle` | pose changes keep the difference at the moment of the change and let it fall away on a quintic, instead of cross-fading |
| 14 | kinetic chain | `chainAt`, `CHAIN` | each link of a strike starts later and so moves faster: hips, spine, chest, shoulder, elbow, hand |
| 15 | active ragdoll | `hit`, `ragdoll` | a struck body is shaken about and pulls itself back together, with stiffness falling as it goes limp |

Who uses it:

- **Faultborn, Marrowfen, Rimebrand, Last Assize, Ombra, Stitchfall** — through `Actor.motion15`, which runs the whole pass
  every frame on the coded-pose rig, plus `Actor.crouch()` before a jump and a hit hook that fires the active ragdoll off the
  mark the games already set when something lands.
- **Ninth & Nowhere, Gutterlight** — through `src/motion.js`, copied by `titans/tools/wickedkit.mjs`. Motion matching already
  carries their gait, foot locking and arm swing, so there they add only what a recording cannot know: overlapping action,
  the additive lean, and the anticipation, hang and landing of a jump, applied on top of the matched pose.
- Rimebrand's leaping foes use the motion warping to land on their mark; a hard landing in any Actor game puts a hand on the
  floor with the hand IK.

Cost, measured in Ninth & Nowhere by switching `Motion.ON.on` while the game ran: a body's tick took 0.017–0.025 ms either
way, so the pass is below the noise of the measurement.

## A cloud graphics card, streamed to the laptop

Installed for this: Epic's [PixelStreamingInfrastructure](https://github.com/EpicGamesExt/PixelStreamingInfrastructure) (MIT,
`ab1e7d6`, at `/home/user/epicgamesext/PixelStreamingInfrastructure`), [Sunshine](https://github.com/LizardByte/Sunshine)
(GPLv3, `2db60ea`, at `/home/user/lizardbyte/Sunshine`) and [Selkies](https://github.com/selkies-project/selkies) (MPL 2.0,
`670f2a0`, at `/home/user/selkies-project/selkies`).

The Pixel Streaming signalling server (Wilbur 3.0.0, for UE 5.8) and its browser front end are built and were started here to
check them: streamer connections on 8888, player page HTTP 200. The SFU is left out, because it builds mediasoup from source
and needs hosts this network blocks; it is only wanted for many viewers at once. Sunshine and Selkies are source only — both
need a graphics card and a display session, and this container has neither.

**`docs/CLOUD_GPU.md`** has the whole picture: which piece does what, which to pick for an Unreal game of your own versus a
game you bought, what an hour of a rented card costs, and the part that catches people out (the cheap GPU marketplaces rent
containers for training models, with no desktop to capture).

## Holding the frame rate on a laptop

- **Faultborn** now walks a quality ladder in both directions (`paceAsk` in `titans/shared/20-fx.js`, `quality(lv)` in
  `titans/fault/src/70-main.js`). Each rung describes the whole picture rather
  than a change to the rung above, so the game can hand settings back when the machine is coasting instead of only ever
  giving them up. It reads a running average of frame time rather than a flat average over 2.5 seconds, gives up a rung after
  1.6 s of slow frames and takes one back after 5 s of fast ones. A 60 Hz screen never reports faster than 16.7 ms, so after
  18 s of steady frames it also tries one rung up, and waits twice as long before the next try if that was wrong. Marrowfen
  uses the same ladder. Rung 0 is everything on; rung 6 is antialiasing off,
  shadows at 1024, no screen-space shade or rays, and 58% resolution. Covered by `node tests/fault.mjs pace`.
- **Ninth & Nowhere** already scaled its resolution with the frame rate; what it was missing was the other half. A
  contrast-adaptive sharpen now runs at the lowered resolution, just before the browser stretches the picture, following the RCAS idea from AMD's FidelityFX
  ([GPUOpen-Effects/FidelityFX-FSR2](https://github.com/GPUOpen-Effects/FidelityFX-FSR2), MIT): each pixel is weighted
  against the four around it, with the weight falling where there is already contrast, so flat sky and bright edges are left
  alone and nothing rings. Its strength follows how far the resolution fell, and it returns at once at full resolution.
  Measured at full strength: 3,052 pixels changed on an 800×450 frame with no errors and the edge energy up, and the
  sharpening is bounded by the local neighbourhood so it cannot clip. It is a pass of its own after the
  grade and the antialiasing, and only runs while the resolution is lowered. Covered by `node ninth/tests/sharp.mjs low|medium|high`.

## Ninth & Nowhere: wide cars and a ten-cylinder engine

Asked for from a reel of a real drift and track car. The reel's caption could be read; its pictures and sound could not be downloaded, so nothing
was copied from it. The bodies, names, numbers and paint are original, and the engine sound is calculated.

- **Cars** — `ninth/tools/widebody.py` draws five kinds in Blender (`formula` in two looks, `apex`, `works`, `pocket`, `estate`): bolted-on
  arches, front splitter with fences and dive planes, floor with fins, hanging rear wing, deep wheels. Rebuild with
  `blender -b --factory-startup --python tools/kit.py -- wide assets/wide.bin`. About 65% of street cars are now this kind or a sports car.
- **Engine** — `ninth/src/engine.js` works out each note from the engine's build: ten cylinders, even firing, 11,000 rpm red line, so it fires
  917 times a second flat out. Six notes with the foot down and six with it off are blended by engine speed. Every other kind of car is the same
  engine with small changes to red line, pipe length, silencing, roughness and gear whine: 26 voices. No recording is used.
- **In the game** — `ninth/src/audio.js`: gearchange crack, pops when you lift off, and the three nearest cars heard from where they are.
- **Checks** — `node ninth/tests/engine.mjs [out.wav] [kinds] [seconds]` (no browser; with a name it also writes a listening sample) and
  `node ninth/tests/wide.mjs`.

## Sunday 1990 (`gridiron/`)

An eleven-on-eleven football game: San Francisco against Denver, 1990 season. Opens from Faultborn's title screen (Football 1990) and at `/gridiron/`.

- **Movement** — ten ideas from the caption of reel Dhm-w4TJrd8, all in our own code. `src/motion.js` is a map of ten ways of moving (stand, walk,
  jog, sprint, step back, backpedal, shuffles, crossovers); each man is a smooth mix of the nearest ones. Feet push only while on the grass, a hard
  cut plants the outside foot (`plant` in `src/body.js`), hips drop so legs reach. Hurdles, leaps and swats sink, fly and land. Tacklers, receivers
  and cover men are steered a little to meet the ball or the man (`warp` in `src/sim.js`). Falling men put their hands out (`brace` in
  `src/jolt.js`) and get up by how they lie. One slow look a play for a hurdle or a diving catch. The home side runs out of a dark tunnel and the
  lens adjusts to the daylight (Space skips it). Check: `node gridiron/tests/play.mjs moves`.

- **Throwing** — the motion comes from [Kimodo](https://github.com/nv-tlabs/kimodo) run on the processor with [kimodo.cpp](https://github.com/localai-org/kimodo.cpp)
  (already here for Rimebrand), from our own written descriptions in `tools/motion/moves.txt`. `tools/motion/clips.py` cuts the takes listed in `cuts.json` into
  `assets/moves.bin`; `src/clips.js` plays them and `src/body.js` lays them over the planted feet. The quarterback loads by the ear, strides with the
  front foot, turns hips before shoulders, lets go above the helmet and follows through across the body. On the run only the upper body throws.
  After a touchdown pass he points to the sky.
- **Catching** — `grip` in `src/sim.js` chooses how: at the chest, over the shoulder, high, low, one hand or diving. Hands go to where the ball will be
  (`reach` in `src/poses.js`), the eyes follow it, and `secure` brings it from the fingers to the chest and into the arm. Covered deep receivers get a high ball.
- **Players and team sheets** — `src/looks.js` holds each man's skin, hair, face hair, sleeves, tape, gloves and towel, and the ratings, after five
  character sheets supplied by the owner; where a sheet's shirt number or colours differ from 1990, the real ones are kept. `src/cards.js` is "Meet the teams" on
  the title screen: six men at a time, live, each doing his job. Those speed, power and catch ratings are the ones the game plays with.
  Checks: `node gridiron/tests/play.mjs throw`.
- `src/sim.js`: the rules of 1990 and every man's job each step: protection, pulling guards, routes, zone and man coverage, pursuit, handoffs, kicks, fumbles.
- `src/jolt.js`: [Jolt Physics](https://github.com/jrouwe/JoltPhysics.js) (MIT) takes over any player who is hit, and the ball once nobody has it.
- `src/body.js` and `src/poses.js`: players drawn as instanced skinned bodies with planted feet; one pose per job (three-point stance, kick-slide, five-step drop, backpedal, stiff arm and so on). `tools/player.py` builds the three physiques in Blender with MPFB2 (CC0 output).
- `src/teams.js`: rosters, numbers, positions, heights and weights are historical fact. Ratings are guesses made for this game, or come from the owner's sheets (`src/looks.js`).
- `src/field.js`: both stadiums, a crowd of about forty thousand on the high setting, turf, rain and snow.
- `tools/sound.py`: commentary by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) stock voices (Apache-2.0, nobody real is imitated); the crowd, pads and whistle are synthesised.
- Helmet marks are the 1990 49ers oval and the 1990 Broncos D, drawn in the player shader. No real player's face is recreated.
- Mesh2Motion clips (CC0; code MIT) are baked by `tools/m2m_bake.py` into `assets/m2m.bin` and played by `src/m2m.js`. `?low` forces the fastest picture.
- Build: `cd gridiron && node build.mjs`. `node_modules` is a link to `../ninth/node_modules`.
- Speed: picture level is chosen from the graphics chip (`chipTier` in `src/core.js`) or by the Picture buttons on the title screen; total pixels are capped per level (`DOTS` in `src/main.js`), resolution follows the measured frame time (`pace`), and long frames are played as several short steps (`advance`) so a slow picture never slows the game. `?tier=0|1|2` forces a level.
- Tests: `node gridiron/tests/play.mjs [hands|rules|phone|speed|moves|throw]` presses real keys and checks the rules; `node gridiron/tests/sim.mjs 4 sf` plays four whole games between the two computers and reports the statistics.

## Last Assize: twelve picture and impact upgrades (`titans/assize/src/46-court.js`)

No new repos; all of it is code in the game. `node tests/assize.mjs look` checks each one.

| Asked for | What it is in the game |
| --- | --- |
| Procedural noise | Floor rust, dirt in the seams and fine grain, from layered value noise |
| Roughness map | Rust and dirt are rough, puddles near-mirror; boots are wet at the ankle |
| Ambient occlusion | Screen-space shade plus a soft dark under each foot and body that lifts as the foot does |
| Directional shadows | One shadow light from the upper left; the contact shade now leans the same way |
| High-poly mesh | Scanned bodies split four ways along their curve with relief from the texture (20,000 to 80,000 triangles) |
| Cloth simulation | A 16 by 8 net a fighter: gravity, stretch limits, legs and floor push it. Bram has none (leather and iron) |
| Rim light | Drawn where a body's outline meets the far hall, on the back light's side |
| Planar reflection | Was there; now blurred less in puddles and killed by rust |
| Volumetric fog | A beam walked 26 steps a pixel at quarter size, asking the shadow map at each step |
| Hit stop | Jab .085 s, heavy .15, special or counter .19, last blow .30; the one hit shakes, the picture stays sharp |
| Motion blur | Each point's own movement since the last picture; only what moved fast smears |
| Sound effects | Seven kinds of blow in five takes each, computed at start; heavy hits duck the music |

On a slow machine the beam is dropped first, then the smear, then the shade. Phones keep the lighter bodies.

## GameDev-AI effects in Rimebrand and Sunday 1990 (`tools/gamedev-ai/`)

[csdjk/gamedev-ai](https://github.com/csdjk/gamedev-ai) (MIT) is a library of interactive shader effects. The clone is kept outside this repository; `node tools/gamedev-ai/build.mjs [clone]` packs five of its effects into `fx.js`, and `stage.js` plays them in a game's scene: at most two of a kind, built before play, hidden when finished.

| Effect | Rimebrand | Sunday 1990 |
|---|---|---|
| Astral seal | Hearthlight (amber) and Stillness (blue) | Under a touchdown scorer, in his team's colour |
| Meteor fall | The barges' strike, and Hammerfall's landing in the blade's colour | A small burst under the biggest hits (power over 9.6) |
| Rift strike | The cut in the air above Undertow | |
| Dark lightning | When a master changes his fighting or falls | |
| Mirror fracture | When the ward breaks | |
| Interactive grass | | Blades lie down under boots and stand up again |
| Rain ripple | | Rings in the puddles near the lens, rain games only |
| Fresnel rim | | A gold edge on the man you control |

The last three are short rewrites of the idea in the game's own shaders, not copied files. The football title screen has a Bursts switch. Tests: `titans/tests/rime.mjs wonders`, `gridiron/tests/play.mjs bursts`.

## The repositories from the photos (`tools/repo-stack/`)

`tools/repo-stack/setup.sh` fetches 38 of them at fixed versions; its README says for each one whether it is used, kept for reference or waiting on a PC. New in the games:

- **Real Manhattan roofs and sheds** (Ninth & Nowhere): roofs from the city's 3D building model, sidewalk sheds from live permits.
- **Simulated explosions** (`tools/mantaflow`): a fireball and a dust ring solved as fluids in Blender, in ten games.
- **Wild plants** (`tools/weeds`): fifteen WeedsJS plants in the meadows of four games.

## Motion studio: the 20 repositories from reel Dhpa0oUy-SU (`tools/motion-studio/`)

3D animation, motion graphics, ads, posters, logos, fonts, icons and explainer tools for Claude. Connected through the project skill
`.claude/skills/motion-studio`, which picks the right one. `tools/motion-studio/setup.sh` fetches the pinned versions (not committed) and
`deps.sh` adds the packages they need. Licences, what was tested and what was not: `tools/motion-studio/README.md`.
