# Remotion: when the film is built in React

Read this only when a film is built in Remotion (2D motion, collage, kinetic type, a Vox-style explainer). Films drawn with `kit.js` or `film.mjs` do not need it. The official Remotion skill (`npx skills add remotion-dev/skills`) goes deeper; these are the rules that most often break a render.

- **Every move comes from the frame.** Drive motion with `useCurrentFrame()` and `interpolate()` or `spring()`. CSS transitions, CSS animations and Tailwind animation classes do not render: the frames come out still or jumping.
- **Times in seconds, written with fps.** `const { fps } = useVideoConfig()`, then `from={2 * fps}` or `trimBefore={4 * fps}`, so a change of frame rate does not break the timing and the editor can read it.
- **Read the frame low in the tree.** Call `useCurrentFrame()` in the smallest component that moves, not at the top of the scene, so a render does not redraw everything on every frame.
- **Files from `public/`.** Put footage, pictures, fonts and sound in `public/` and load them with `staticFile()`. Use `<OffthreadVideo>` (or `<Video>` from `@remotion/media`) for footage and `<Audio>` for sound; `<AnimatedImage>` for GIF, APNG, animated WebP.
- **Fonts loaded before the first frame.** Load with `@remotion/google-fonts` or `@remotion/fonts`; a font still loading shows the fallback in the first frames.
- **Add packages with `npx remotion add <package>`**, so their version matches Remotion's.
- **Captions as data.** Keep word timings as `{ text, startMs, endMs }` in milliseconds and draw them from the frame; check them with `qc.mjs` like any other captions.
- **Render by composition name.** `npx remotion compositions` lists them; `npx remotion render <Id> out.mp4`. Look at stills first: `npx remotion still <Id> --frame=90` or `render --frames=0,30,90`. Run long renders under `watch.mjs`, with `--concurrency` set to what the machine can hold.
- **Grain that holds on still shots.** An overlay grain moved to a new random spot every frame kicks a near-still shot. Make `grain.json` from the base render (`node scripts/grainhold.mjs base.mp4 --out public/grain.json`, guides/audit.md 1b): one number per frame, the grain frame to show. Pick the grain offset from it, never from the frame itself: `const g = grain[frame] ?? frame; const x = (g * 7919) % 512, y = (g * 104729) % 512;` (any steady hash of g). Same g as the frame before = the grain stays put. Every grain layer changes every frame or holds: never on 2s or 3s (motioncheck CADENCE).
- **Sound goes on after.** Render the picture `--muted` when the mix is made apart (`sound.mjs` or `mix.mjs`), then mux it with ffmpeg and level it for the platform.
- **Licence.** Remotion is free for people and small companies; larger companies need a company licence. Say so to a maker who works for one.

## Fast revisions

A first cut is quick because every step runs once. Revisions get slow when each fix renders the whole film again, so:

- **Rebuild only what changed.** Write a `rebuild.json` beside the project: the Blender or code render, the Remotion overlay, the mix and the final file, each with its command and inputs (`scripts/rebuild.mjs` shows the shape). `node scripts/rebuild.mjs plan rebuild.json` lists the stale steps and why; `run` rebuilds those and what follows them, and reuses the rest. A step that reads files the recipe cannot list gets `"refresh": true`.
- **Test a fix on its frames, not the film.** `npx remotion render <Id> seg.mp4 --frames=800-870` renders only the stretch the note is about; check it there (frames, motion, pathcheck against the source frames) before the full render.
- **Keep the public folder small.** Remotion copies the whole `public/` folder at the start of every render, tests included. A folder that holds every past film's assets (gigabytes) adds minutes to each run: give each film its own small `public/` (or `--public-dir`) with only the files it uses.
- **Splice instead of re-rendering.** When a fix touches one stretch of a long render, render that range and put it back in with ffmpeg (same codec, cut on a keyframe or re-encode only the joined stretch), then run the frame audit across both joins.
