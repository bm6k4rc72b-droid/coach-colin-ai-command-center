# Kdenlive and Shotcut: light free editors for a hand cut

**Use it for** a maker who wants to trim, reorder or caption a cut by hand on a light machine, without learning Resolve. **Not for** a professional grade or mix (Resolve).

**Licence and install.** Both free and open source (GPL): https://kdenlive.org and https://shotcut.org. Small installs, run on modest machines.

**How Claude drives it.** Both save projects as MLT XML, a text format Claude can write: a rough cut with clips in order, so the maker opens it and adjusts. Both render with the MLT engine (`melt` on the command line).

## Method

1. Claude writes the rough cut: `node scripts/handoff.mjs <project> --format mlt` for Shotcut (`edit/cut.mlt`, File > Open) or `--format otio` for Kdenlive, or hands over the finished MP4. Every editor and app: `guides/tools/editors.md`.
2. The maker trims and adjusts by hand.
3. Export with a web preset (H.264, the film's size and frame rate).
4. `qc.mjs` and the loudness check on the export.

## Pitfalls

Proxy files exported by mistake instead of the full-quality media; a frame rate that differs from the source; captions burned in twice (once here, once by `finish.mjs`).

## Styles it makes best

`jump-cut-vlog`, `talking-head`, `beat-sync-edit`, `head-stack`.
