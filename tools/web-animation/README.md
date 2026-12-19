# Web animation libraries

Libraries from the nateherkai "14 repos" reel, installed for HyperFrames pages and code-made videos.
Install with `./setup.sh`. All are MIT-licensed.

| Repo | Package / location | What it's for | Load in a page |
|---|---|---|---|
| airbnb/lottie-web | `lottie-web` 5.13.0 | Play After Effects (Lottie JSON) animations | `node_modules/lottie-web/build/player/lottie.min.js` → `lottie.loadAnimation()` |
| motiondivision/motion | `motion` 15.0.3 | Springs, scroll and layout animation (JS + React) | `node_modules/motion/dist/motion.js` → `Motion.animate()` |
| juliangarnier/anime | `animejs` 5.1.0 | Timelines, stagger, SVG morph and path drawing | `import { animate } from 'node_modules/animejs/dist/modules/index.js'` |
| konvajs/konva | `konva` 10.14.0 | 2D canvas scene graph (shapes, drag, export to PNG) | `node_modules/konva/konva.min.js` → `new Konva.Stage()` |
| CreateJS/TweenJS | `tweenjs` 1.0.2 | Classic chained tweens | `node_modules/tweenjs/lib/tweenjs.js` → `createjs.Tween` |
| jeremyckahn/shifty | `shifty` 3.0.9 | Fast low-level tweening engine | `node_modules/shifty/dist/shifty.js` → `shifty.tween()` |
| franciscop/ola | `ola` 1.2.2 | Smooth interpolated numbers (counters, stat tickers) | `import ola from 'ola'` |
| lume/lume | `lume` 0.3.0-alpha.46 | GPU 3D with HTML elements (`<lume-box>`) | Browser only; load as an ES module with an import map |
| flohoeller/affectui | `vendor/affectui` (cloned) | React components for AI-agent UIs: runs, tool calls, traces, approvals | Copy the `.tsx` files you need into a React project |
| ManimCommunity/manim | already in `tools/animation` | Math/explainer animation in Python | see `tools/animation/README.md` |
| motion-canvas/motion-canvas | already in `tools/animation` | Code-made animated videos | see `tools/animation/README.md` |

Smoke test (`examples/smoke.html`): served with `python3 -m http.server`, Chromium loaded anime, konva, lottie,
motion, shifty and tweenjs successfully. `ola` imports in Node. `lume` is browser-only and was not render-tested here.

The reel showed 14 repos; three cards were cut off in the screenshots and couldn't be identified.
