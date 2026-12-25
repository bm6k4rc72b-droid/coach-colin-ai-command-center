# More tools and skills makers send: one line each

Every project below was sent in by a maker and looked up on its public page in December 2026. A line here says what it is for, when Odysseus should name it, and its licence. **None of them is bundled, installed or tested by Odysseus.** Read the project's own licence file and vet it (`node scripts/toolbox.mjs vet`) before anyone installs it, and ask the maker first. "Other" means GitHub could not name the licence, and "none" means none was found: use those for ideas only until the licence is read.

Use what Odysseus already does first. Offer one of these when the built-in way falls short on a real shot, or the maker already has it.

## AI video, picture and music models for the maker's own computer

The setup, memory sizes and prompts for local models are in `guides/local-ai.md`. Check the licence of the model files as well as the code: they are often different.

| Project | Licence | Use it when |
|---|---|---|
| Wan-Video/Wan2.1 | Apache-2.0 | An open video model is wanted; an older one of its family, check for the newer release |
| kijai/ComfyUI-WanVideoWrapper | Apache-2.0 | Wan is run inside ComfyUI |
| deepbeepmeep/WanGP | Other | One app for many open video models on a small graphics card |
| Lightricks/LTX-Video | Apache-2.0 | Speed matters more than detail in an open video model |
| lllyasviel/FramePack | Apache-2.0 | Longer clips on a card with little memory |
| zai-org/CogVideo | Apache-2.0 | Older open video model, kept for comparison |
| hpcaitech/Open-Sora | Apache-2.0 | Research on open video models |
| PKU-YuanGroup/Open-Sora-Plan | MIT | Research on open video models |
| guoyww/AnimateDiff | Apache-2.0 | Adding motion to older image models; little changed since 2024 |
| Stability-AI/generative-models | MIT | Reference code for Stability's image and video models |
| ACE-Music/ACE-Step-1.5 | MIT | Music made on the maker's computer; check the result against the rights rules |
| facebookresearch/actionmesh | Other | A video turned into an animated 3D mesh |
| openai/shap-e | MIT | Rough 3D shapes from words; old, so the asset loop is usually better |
| facebookresearch/map-anything | Apache-2.0 | A real place rebuilt in 3D from photos, at true size |
| kohya-ss/musubi-tuner | none | Teaching an open video model a character or style |
| microsoft/TRELLIS | MIT | A 3D model from a picture |
| microsoft/TRELLIS.2 | MIT | The newer version of the same |
| VAST-AI-Research/TripoSR | MIT | A very fast rough 3D model from one picture |
| facebookresearch/sam-3d-objects | Other | One object in a photo turned into 3D |
| VAST-AI-Research/SkinTokens | MIT | Automatic rigging research |
| yohanshin/WHAM | MIT | A person's movement read from ordinary video; the body model it needs has its own licence |
| google/GNM | Apache-2.0 | 3D heads with adjustable shape |
| antirez/ds4 | MIT | A language model on a strong computer; it writes, it does not draw |

## Studios that chain many models

Most need paid keys for the models behind them. State the price first (`spend.mjs`).

| Project | Licence | Use it when |
|---|---|---|
| Anil-matcha/Open-Generative-AI | MIT | The maker wants one screen for many paid models. It advertises no content filters: Odysseus's consent and safety rules still apply |
| synvia-corp/Open-Higgsfield | MIT | The same, with ad and Short studios |
| harry0703/MoneyPrinterTurbo | MIT | Fast stock-footage Shorts; the look is generic, so it is a draft at best |
| tin2tin/Pallaidium | GPL-3.0 | AI models inside Blender's video editor |
| openai/openai-sora-sample-app | MIT | Sample code for a paid video service |
| Huanshere/VideoLingo | Apache-2.0 | Subtitles and dubbing in another language; `guides/dub.md` is the built-in way |
| jamiepine/voicebox | MIT | A local voice studio. Cloning needs the speaker's consent |
| openai/openai-fm | MIT | Demo code for a paid voice service |
| openfilm/openfilm | MIT | A coding assistant used as a video maker, with editors to change the result |
| matt-j-penny/free-b-roll | none | Ideas for finding free stock clips and cutting them under a voice |
| matt-j-penny/motion-graphics | none | Ideas for choosing a motion graphics tool |
| nateherkai/herk-edit-kit | MIT | Talking-head edits cut from the transcript; `tighten.mjs` is the built-in way |

## Blender

| Project | Licence | Use it when |
|---|---|---|
| anomalyco/baku | GPL-3.0-or-later | Blender driven without its window, from JavaScript, as a separate program only; compare with `bkit.mjs` |
| EL4CTEO/rust-blender-mcp | Apache-2.0 | A faster Blender connector is needed; the speed claim is the project's own |
| remi-kailli/blender-procedural-animation-skill | Other | Ideas for directing and reviewing short Blender films |
| EatTheFuture/camera_shakify | GPL-3.0 (its shake recordings CC0) | Natural handheld camera shake inside Blender; the built-in way is `clipfix.mjs shake` |
| a-One-Fan/Blender-Motion-Trail-Update | GPL-3.0 | Motion paths edited by eye |
| Arminando/GameRig | GPL-2.0 | Rigs for characters going into a game |
| pKrime/Expy-Kit | none | Moving animation between different rigs |
| al1brn/geonodes | none | Geometry nodes written in Python |
| Poly-Haven/polyhavenassets | GPL-3.0 | Poly Haven's free models, textures and skies inside Blender |
| Poly-Haven/imgvwr | MIT | Looking at HDR skies |
| cnr-isti-vclab/PyMeshLab | GPL-3.0 | Cleaning and reducing heavy meshes |
| pyvista/pymeshfix | GPL-3.0 | Closing holes in a mesh |
| wrong-nebula/hullyeah | Other | Lighter meshes, levels of detail and collision shapes; for one simple collision shape the built-in way is `glb.mjs collide` |
| TiElixir/blender-anything | MIT | A place filmed on a phone rebuilt in Blender at real size |
| Prithvi-Web/cinematic-city-blender | MIT | A city flight built in code; read it for how it stays detailed |
| maria-korosteleva/GarmentCode | MIT | Clothes made from real sewing patterns |
| DLR-RM/BlenderProc | GPL-3.0 | Many photoreal pictures made by script, mostly for training models |

## Drawn, stick figure and code-made films

| Project | Licence | Use it when |
|---|---|---|
| nocodehack/animation-engine | Apache-2.0 | Animated 9:16 Shorts drawn in Python |
| alchaincyf/huashu-art-motion | MIT | Ideas across 35 art styles animated in code |
| cloveric/claude-drawing-skill | MIT | Still pictures painted in code, 83 styles |
| krishnagoswami52/stickman-skill | MIT | Stick figure stories with a free voice |
| XQMecho/huocairen-skill | MIT | Stick figure videos from a script |
| i-amraj/free_stick_man_video_skill | none | Ideas for jointed stick figure rigs |
| white-shadow-hash/Stickmen | none | Ideas for planning scenes with a local model |
| filippocalippo/StykAnimate-App | GPL-3.0 | The maker wants to pose stick figures by hand |
| MvRicciutelli/SAM-Stickman-Animation-Maker | Other | The same, on Windows |
| MegaTroll222/VOX-COLLAGE-BROLL | Other | Ideas for paper-collage B-roll |
| joeseesun/opus-video-prompts | none | Examples of films written as code; ideas only |
| hydra-synth/hydra | AGPL-3.0 | Live visuals for music in a browser; never copied in |
| Leonxlnx/cinetic | MIT | Launch films and motion design from code |
| lemomo-ai/lemo-animi | Other | Ideas for stop-motion with puppets; its terms are non-commercial, so nothing is copied |

The stickman video director has its own guide: `guides/tools/directing-stickman-videos.md`.

## Code libraries for motion, drawing and 3D on a page

A film page needs one motion library at most. `guides/three-quality.md` and `guides/code-film.md` cover the built-in way.

| Project | Licence | Use it when |
|---|---|---|
| greensock/GSAP | Its own free licence, not open source | Complex timelines; read its terms before building it into a product |
| jeremyckahn/shifty | MIT | A very small tween engine |
| franciscop/ola | MIT | Smoothing one number over time |
| CreateJS/TweenJS | MIT | Old projects that already use CreateJS |
| jonobr1/two.js | MIT | The same 2D drawing as SVG, canvas or WebGL |
| konvajs/konva | Other | An interactive canvas or design editor |
| lume/lume | MIT | 3D scenes written as HTML tags |
| mattdesl/gifenc | MIT | Making a GIF in the browser; the built-in way is `clipfix.mjs gif` |
| pmndrs/react-postprocessing | MIT | Glow, grain and depth of field in React scenes |
| pmndrs/react-three-rapier | MIT | Real-time physics in React scenes; for a filmed break see `guides/physics.md` |
| LottieFiles/motion-design-skill | MIT | Timing and easing rules for interface motion |
| pmndrs/react-three-fiber | MIT | three.js inside a React project |
| pmndrs/drei | MIT | Ready helpers for the same |
| aframevr/aframe | MIT | A virtual reality scene written as HTML |
| RX-7-GTC/inca | MIT | A small modelling program; its page says little more |
| Bndrwe/bob | MIT | A tiny modeller and path tracer for assistants |
| wrong-nebula/jolteon | MIT | 3D pictures rendered with no window |
| wrong-nebula/bonedry | MIT | Rigging and procedural movement with no window |

## Pages, dashboards and design

| Project | Licence | Use it when |
|---|---|---|
| nateherkai/scroll-craft | MIT | A page whose story moves with the scroll |
| dickwu/apple-design-skill | MIT | An app screen checked against Apple's guidelines |
| abdiraimov-otabek/dashboard-design-skill | MIT | A clear dashboard |
| masudurui/joy-dashboards-skill | MIT | A dashboard that does not look generated |
| meta/astryx | MIT | A ready design system for a product |
| flohoeller/affectui | MIT | Screens that show AI agents at work |
| 21st-dev/magic-mcp | ISC | React parts found or made from the editor |
| GLips/Figma-Context-MCP | MIT | Building from a Figma file |
| quentin-pla/phone-mockup-studio | MIT | An app screenshot on a 3D phone that turns, for ads; the built-in way for a flat phone is `adsets.mjs phone` |
| DavidHDev/react-bits | Other | Animated React parts; read its terms before selling them on |
| Motionsites-AI/claude-skill | Other | Cinematic landing pages |
| DanteboIz420/immersive-section-skill | Other | One scroll-driven 3D section from a picture |

## Browser games and worlds to learn from

| Project | Licence | Use it when |
|---|---|---|
| petergpt/salmon-run | MIT | Flowing river water in WebGPU |
| winchxyz/vesper-street | MIT | Wet streets, a flashlight and voxels in three.js |
| zhameersheraz/Noctis-GP | MIT | A racing game in three.js |
| highsierralabs/Synthwave_City | MIT | An endless neon city |
| xikhar/spiderbench | Other | Ideas for making small games |
| RezAIT00/agent-demos | none | Comparing what models build from one prompt |
| CoplayDev/unity-mcp | MIT | An assistant working inside the maker's Unity editor |
| Zate/cc-godot | none | Ideas for working with Godot |

## Research, recording and the maker's own workspace

These help the maker or the assistant. They do not make pictures or sound.

| Project | Licence | Use it when |
|---|---|---|
| obsproject/obs-studio | GPL-2.0 | Recording the screen or going live |
| bradautomates/second-brain | MIT | Ideas for keeping notes across projects |
| zilliztech/memsearch | MIT | Shared memory for several assistants; compare with the brain first |
| rebelytics/one-skill-to-rule-them-all | CC-BY-4.0 | Ideas for a skill that learns from corrections; credit it |
| chaseai-yt/council (was claudex-loop) | Other | Second opinions from other AI tools |
| DannyMac180/grok-plugin | MIT | Grok used from Claude Code |
| storytold/craft-anything | Apache-2.0 | Understanding how a program works |
| openai/openai-apps-sdk-examples | MIT | Building an app inside ChatGPT |
| yuxiaopeng/Github-Ranking-AI | MIT | Finding popular AI projects |
| Gurugokul05/doomscroller | MIT | Opens social media while an assistant works; for fun |
| uxriybji/NexLev-AI | none | A review page for a paid niche-research tool, not software |
| kmesh-net/kmesh | Apache-2.0 | Never for media: it is server networking |
| WangWilly/gaze-correction-cam | BSD-3-Clause | Eyes turned towards the camera on a live call; say so when it is used on a real person |
| fastrepl/anarlog | MIT | Meeting notes kept on the maker's computer; tell the people being recorded |
| openai/codex-plugin-cc | Apache-2.0 | Codex used from Claude Code |
| google-gemini/gemini-skills | Apache-2.0 | Building with Google's Gemini |
| serdardb/context-bridge | MIT | Moving work between assistants |
| ayghri/i-have-adhd | MIT | Shorter answers with the point first |
| shravan-swagwalapm/builders-bible | none | A free book on building software for beginners |
| 0x4m4/hexstrike-ai | MIT | Never for media: it runs security attack tools |

## Machines, products and robots

For a film about how something moves, or a real product shown exactly. The physics engines here are for engineering; for a break or a fall in a film, use `guides/physics.md`.

| Project | Licence | Use it when |
|---|---|---|
| earthtojake/text-to-cad | MIT | An exact product or part from a description |
| gAmUssA/cadquery-skills | MIT | The same, written as CadQuery code |
| google-deepmind/mujoco | Apache-2.0 | Accurate joints and contact, such as a walking robot |
| google-deepmind/mujoco_menagerie | Other | Ready robot models; each has its own licence |
| Genesis-Embodied-AI/genesis-world | Apache-2.0 | Robots, liquids and soft things simulated together |
| NVIDIA/physicsnemo | Apache-2.0 | Science models of physics; not a film tool |
| stack-of-tasks/pinocchio | BSD-2-Clause | The maths of jointed bodies |
| petercorke/robotics-toolbox-python | MIT | Robot arm movement worked out and drawn |
| AtsushiSakai/PythonRobotics | Other | Clear examples to explain how robots find their way |
| ARISE-Initiative/robosuite | Other | Robot arm tasks |
| isaac-sim/IsaacLab | Other | Robot training on NVIDIA cards |
| huggingface/lerobot | Apache-2.0 | Robots that learn from examples |
| commaai/openpilot | MIT | Never run for media: driver assistance for real cars |
| moveit/moveit2 | BSD-3-Clause | Planning a real robot arm's path |
| ros-navigation/navigation2 | Other | Real robots finding their way |
| robotmcp/ros-mcp-server | Apache-2.0 | An assistant connected to a real robot |
| arpitg1304/robotics-agent-skills | Apache-2.0 | Writing robot software |
| BerkeleyAutomation/Berkeley-Agentic-Robotics-Toolkit | none | Robot research |
