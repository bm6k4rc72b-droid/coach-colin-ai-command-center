# Motion Canvas: explainer animation in code, timed to a voice

**Use it for** code-made explainers: diagrams that build, shapes that move and morph, code on screen, charts, arrows and labels, all timed exactly to a voiceover. **Not for** characters with acting (OpenToonz, Synfig, Blender) or 3D.

**Licence and install.** Free and open source (MIT). Needs Node: `npm init @motion-canvas@latest` makes a project; `npm start` opens the editor in a browser with a timeline and the audio waveform.

**How Claude drives it.** Scenes are TypeScript generator functions: each `yield*` is a step in time (`yield* circle().scale(2, 0.6)` animates for 0.6 s). Claude writes the scenes; the maker can scrub them in the editor.

## Method

1. **Script and voice first.** Put the voiceover in the project (`audio` in the project file) and get word times (`whisper` or `mfa`, `guides/captions.md`).
2. **One scene per beat** of the script. Use `waitUntil('label')` with time events named after the beat, so changing the voice moves the animation with it.
3. **Layout** with the layout engine (rows and columns like web pages), one accent colour for the point being made, the rest neutral.
4. **Moves:** ease every tween (`easeInOutCubic` is the default feel); stagger groups 3 to 6 frames apart; hold a finished diagram long enough to read twice.
5. **Render** from the editor's render panel to an image sequence, or with the FFmpeg exporter plugin to MP4. Check the first frames.
6. **Finish:** `finish.mjs`, `qc.mjs` and the mix.

## Pitfalls

Timing by hand-typed seconds instead of time events (the edit breaks on a new take); too many things moving at once; text too small on a phone (check a 9:16 frame at phone size).

## Styles it makes best

`3blue1brown`, `kinetic-type`, `wikipedia-diagram`, `scientific-american-diagram`, `transit-diagram`, `circuit-diagram`, `vector-icons`.
