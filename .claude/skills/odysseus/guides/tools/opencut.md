# OpenCut: a free, CapCut-like editor for a hand pass

**Use it for** a maker who knows CapCut and wants to trim, reorder or caption a reel by hand, for free, in the browser or on the desktop. **Not for** a professional grade or mix (Resolve), or a cut that must reopen as the same timeline (Resolve, Kdenlive and Final Cut take EDL, OTIO or FCPXML; OpenCut opens no timeline file).

**Licence and install.** Free and open source (MIT): https://opencut.app, source at https://github.com/OpenCut-app/OpenCut. Runs in a browser with nothing installed; projects stay on the maker's own computer.

**How Claude drives it.** OpenCut cannot be handed a timeline, so Claude hands it everything in order: `node scripts/handoff.mjs <project> --format opencut` copies the newest version of each shot into `edit/opencut/` as `01_shot01.mp4`, `02_shot02.mp4` and so on, adds the mix, and writes `cut.txt` with each shot's start time and length.

## Method

1. `handoff.mjs --format opencut` on the project (the shots in `make/`, the mix in `sound/mix.wav`).
2. In OpenCut: a new project at the film's shape (9:16 for a reel), import everything in `edit/opencut`, drop the shots on the timeline in name order end to end, the mix on a sound track at the start. `cut.txt` says where each one starts, to check by.
3. The maker trims, reorders and adds captions by hand.
4. Export at the film's size and frame rate, then `qc.mjs` and the loudness check on the export.

## Pitfalls

Shots dropped out of order (the numbers are the order); a project shape that is not the film's, which letterboxes the shots; captions made twice (once here, once by `finish.mjs`); the mix left off, so the export has the clips' own sound.

## Styles it makes best

`jump-cut-vlog`, `talking-head`, `beat-sync-edit`, reels cut by hand.

Built from: [OpenCut-app/OpenCut](https://github.com/OpenCut-app/OpenCut) (MIT): the editor itself; the numbered-folder handoff is our own code.
