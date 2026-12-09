# Free animation toolkit

The ten open-source tools from the sahni.ai reel ("replace your animation software with GitHub tools"), set up for this repo.
`tools/animation/setup.sh` installs the ones Claude can run in a cloud session; the desktop apps install on your computer.

| Tool | Replaces | What it's for | Here |
|---|---|---|---|
| [Manim](https://github.com/ManimCommunity/manim) 0.22.1 (MIT) | — | 3Blue1Brown-style explainers in Python: graphs, equations, diagrams, up to 4K | Installed, tested: `examples/manim_reel.py` renders a 9:16 reel clip |
| [Motion Canvas](https://github.com/motion-canvas/motion-canvas) 3.17.2 (MIT) | After Effects for code-driven video | Animated videos written in TypeScript with a live-preview editor | Installed, tested: `motion-canvas/` renders a 1080×1920 MP4 (`npm run render`) |
| [Theatre.js](https://github.com/theatre-js/theatre) 0.7.2 (core Apache-2.0, studio AGPL-3.0) | — | Keyframe timeline editor for web and Three.js scenes (cutscenes, camera moves) | Installed in `motion-canvas/` as a library |
| [FreeMoCap](https://github.com/freemocap/freemocap) 1.0.28 (AGPL-3.0) | Mocap suits | Motion capture from ordinary webcams, exported to Blender | `setup.sh --mocap`; needs cameras, so run it on your computer |
| [Friction](https://github.com/friction2d/friction) (GPL-3.0) | After Effects | 2D motion graphics: keyframes, expressions, SVG export | Desktop app |
| [OpenToonz](https://github.com/opentoonz/opentoonz) 1.8 (BSD-3) | Toon Boom Harmony | Frame-by-frame animation with Xsheet (from the software Studio Ghibli used) | Desktop app |
| [Natron](https://github.com/NatronGitHub/Natron) (GPL-2.0) | Nuke | Node-based VFX compositing, rotoscoping, tracking | Desktop app |
| [Synfig](https://github.com/synfig/synfig) (GPL-3.0) | Animate/Moho | Vector 2D animation with bones and tweening | Desktop app |
| [Pencil2D](https://github.com/pencil2d/pencil) 0.7 (GPL-2.0) | — | Simple hand-drawn 2D animation | Desktop app |
| [Effekseer](https://github.com/effekseer/Effekseer) (MIT) | — | Particle and VFX effects for games and videos | Desktop app |

`setup.sh --desktop` prints the official download pages. Manim needs Pango/Cairo headers and ffmpeg (the script says how to
install them). The reel's dollar savings and "Ghibli" claims are the creator's; nothing here was checked against those.

## Use

```bash
tools/animation/setup.sh
tools/animation/.venv/bin/manim -qm -r 1080,1920 tools/animation/examples/manim_reel.py SpeedCurve   # → media/videos/...
cd tools/animation/motion-canvas && npm start        # editor in the browser
cd tools/animation/motion-canvas && npm run render   # headless MP4 → output/project.mp4 (needs Playwright/Chromium)
```

Ask Claude for "a Manim explainer about X" or "a Motion Canvas hook card" and it can write the scene and render it here.
