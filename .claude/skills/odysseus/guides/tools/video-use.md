# video-use: raw clips in, a finished edit out

**Use it for** filmed footage: talking heads, interviews, tutorials, travel clips, montages. Point it at a folder of raw takes and it cuts filler words, false starts and dead air, grades each part, fades the sound at every cut, burns captions, adds animated overlays and checks its own render at every cut before showing it. **Not for** films drawn in code or Blender (there is no raw footage to cut).

**Licence and install.** Free and open source (MIT): https://github.com/browser-use/video-use. It is a skill for Claude Code and other agents. It needs Python (installed with `uv`), ffmpeg, and an ElevenLabs key for its speech-to-text, which is a paid service with a free tier: quote the cost before using it (`spend.mjs`). Install only after a yes.

**How Claude drives it.** In the folder with the footage, ask for the edit ("cut these into a 60-second tutorial"). It lists the sources, proposes a plan, waits for the maker's OK, then writes `edit/final.mp4` next to the footage and keeps notes in `project.md` for the next session. Overlays come from HyperFrames, Remotion or Manim.

## Method

1. **Odysseus plans, video-use cuts.** Run the intake, script and shot plan here first, so it cuts towards a story, not just a shorter video.
2. **Approve its plan** against the script before it renders.
3. **Check the cut** with this skill's own review (`review.mjs`, `qc.mjs`) and the maker's notes, then finish the sound and captions here if they need the house look.

## Pitfalls

Trusting the filler cuts on names and numbers (check the transcript); its default caption look on a channel with its own; footage the maker does not own.

## Styles it makes best

`talking-head`, `jump-cut-vlog`, `cinematic-podcast-edit`, `podcast-clip-explainer`, `tutorial-or-worked-example`.

Same job, other ways: `guides/tools/scarlet.md` (a desktop app the maker clicks through), the Herk cut-silence and cut-mistake skills if installed, or Resolve by hand.
