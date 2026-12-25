# raea: a GPU engine for films, motion graphics, 3D and games written as React

**Use it for** a maker who wants films, motion graphics, 3D scenes and small games from the same React and TypeScript code, rendered fast on their own graphics card, and who will put up with a young tool. Code written for Remotion's API (`useCurrentFrame`, `interpolate`, `Composition`) is close to what raea takes. **Not for** a maker on Windows or Linux who needs it to work today (its own notes say those builds are rough), or one who wants nothing new installed: Odysseus's own route (a page drawn from t, `render.mjs`, ffmpeg) does the same jobs with no install.

**Licence and install.** The engine and the app are free; paid plans add cloud storage and publishing. Its licence is the Functional Source License (FSL-1.1, each version becoming Apache-2.0 two years after its release): free for the maker's own work, but its code and guides may not be copied into a product that competes with it. Odysseus copies none of it. Installing it is the maker's call, never ours: the installer is run from its website (raea.io) and also adds raea's own skills to `~/.claude/skills`. It needs a DirectX 12 or Vulkan graphics driver on Windows. It sends nothing on its own; `RAEA_OFFLINE=1` refuses all network use.

**How Claude drives it.** Claude writes a `.tsx` composition; `raea render film.tsx -o film.mp4` renders it, `-o frame.png --frame 45` renders one frame to look at, `raea play` runs it live as a game, and `raea check film.mp4` checks the result. Check the installed version first (`raea --help`): it releases often and changes.

## Method

1. **Key still** first: one frame with `--frame`, judged beside the look before anything moves.
2. **Every frame from the frame number.** Work everything out from `useCurrentFrame()`; no state kept between frames, no clock, seeded random numbers.
3. **Render whole, then look:** stills at the moments that matter, then the full render under `node scripts/watch.mjs`.
4. **Our checks still run:** `framegate.mjs`, `qc.mjs`, `ocr.mjs` and the watchdog judge the delivered mp4 the same as any other engine's. raea's own `raea check` is extra, not a substitute.
5. **Finish:** `finish.mjs`, the mix, `provenance.mjs record` naming the `.tsx` it came from.

## Pitfalls

A Windows or Linux build that will not start (try the built-in route instead, and report it with `raea bug`); code from an older release; text drawn into the 3D world instead of over it; a render that differs from one run to the next (state kept between frames).

## Styles it makes best

`kinetic-type`, `explainer`, `3d-map`, `generative-art`, `abstract-looping-3d`.
