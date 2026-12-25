# Scarlet: an AI video editor the maker can watch

**Use it for** the tedious part of editing filmed talk: ums, dead air, retakes, framing and captions, in a desktop app where the maker sees every change, hears it before and after, and keeps the creative calls. Good for long recordings (podcasts, lessons, streams) because it re-renders only the seconds that changed. **Not for** films drawn in code or Blender.

**Licence and install.** Free and open source (MIT): https://github.com/Forward-Future/scarlet. A desktop app for macOS, Windows and Ubuntu, from its releases page. It runs the maker's own Claude Code, Codex or Gemini plan (or a local model), so it needs no separate AI bill. Install only after a yes.

**How Claude drives it.** The maker imports the footage and asks for edits by text or voice, or runs its built-in skills; Scarlet's agent works on the cut list. Questions and uncertain cuts wait in "Needs review" for the maker. It exports MP4, captions, or a hand-off folder for another editor. The original footage is never changed.

## Method

1. **Script and plan here first** (the intake, the beats, what must stay).
2. **First pass in Scarlet:** dead air, ums, retakes. Clear "Needs review" with the maker.
3. **Creative pass** (order, pace, overlays, B-roll) here or in Scarlet, then finish sound and captions to the channel's look and run `qc.mjs` before posting.

## Pitfalls

Cutting breaths so tightly that the speaker sounds breathless; accepting every judgement call unheard; captions in its look instead of the channel's.

## Styles it makes best

`talking-head`, `multicam-podcast-edit`, `cinematic-podcast-edit`, `jump-cut-vlog`, `head-stack`.

Same job, other ways: `guides/tools/video-use.md` (runs in the chat with no app), or Resolve by hand.
