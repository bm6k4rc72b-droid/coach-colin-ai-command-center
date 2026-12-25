# explainer-video: explainer, data and launch films drawn in code

**Use it for** an explainer, a data story or a product launch film drawn entirely in code: numbers that grow into towers, a route across a map, a screen being typed on, a product turning in light. Every frame is a function of time in a page (Canvas, WebGL or three.js), rendered on this computer in both 16:9 and 9:16, with no picture or video model and no credits. **Not for** hand-drawn, painted or filmed looks, a cast that must act, or a one-off picture where an image prompt from the library is enough.

**Licence and install.** The skill is free and open source (MIT, github.com/kaomei/explainer-video). Clone it, run `npm install` in its folder and link its skills/explainer-video folder into the agents' skills folder. It needs Node, Python 3 with NumPy, SciPy and Pillow (for its sound and voice scripts), ffmpeg and Chrome or Chromium. Never use its one-line npx command that renders a GitHub repository straight away: it fetches and runs code in one step. Clone, read, then run.

**Paid and online parts.** None of it is paid. Its built-in voice uses edge-tts, which sends the script to Microsoft's online service; when the words must stay private, or the maker has a chosen voice, give it the maker's own voice file instead.

**How it runs.** Each film is one HTML page that imports the kit's runtime. Scenes are drawn as a pure function of time (no random numbers and no clock), text goes through its text helpers so its read check can find every word, and sounds are listed as events with a time, a name and a gain. Its read check renders both shapes and refuses clipped words, words on words and frozen frames; its film builder mixes the sound to -14 LUFS and renders the MP4.

**On Windows.** Its commands call python3, which on Windows may be the Microsoft Store stub (use the real Python, often "py"); and a script's "am I the main file" check can fail on file:// paths, so the command silently does nothing. Test one shot end to end before a whole film.

## Method inside an Odysseus project

1. **Pick the style first, then the tool.** `find.mjs` and the style's video plan set the brief; this kit is one way to make it. Paste the style's look line and palette into the page.
2. **Voice first, not its 5 s acts.** Odysseus's script, beat sheet and pace decide the timing. Record or make the voice, line it up, and time each scene to the real words (guides/sound.md, "Voice first"). Its fixed 3.5 to 5 s beats are a starting guide only.
3. **Every word through its text helper,** then its read check in both shapes, until it passes. Add `ocr.mjs --overlap --fps 8` on the render as a second check.
4. **Sound names that exist.** Its events may only name its 14 built-in effects (`paper_flip`, `marker`, `whoosh`, `pop`, `click`, `keystroke`, `riser`, `sub_drop`, `chime`, `radar_ping`, `data_tick`, `glitch`, `shutter`, `stamp`) and its 6 beds, or a file bound with `sounddesign.mjs bind`. A name it does not know falls back to a default; check every name before rendering (guides/sound.md, "Cue names that resolve").
5. **No made-up facts about a repository.** A launch film about a GitHub project uses only what was read from it. When GitHub cannot be reached, stop and say so; never fill the gaps.
6. **Finish like any film.** Take its picture without its sound if needed, then `mix.mjs` and `captions.mjs` for the mix and the captions, `sounddesign.mjs verify`, `frames.mjs`, `review.mjs` and the audit. Never `-shortest` when muxing: it cuts the film to the shorter stream and drops the tail of the voice or the picture.

## Numbers from the kit

From explainer-video (MIT). These hold for any code film.

- **Safe areas.** Text stays inside the kit's safe box for each shape and at least 14 px from any frame edge.
- **Words on words.** Two labels may not overlap by more than 32% of the smaller one. Text fading under about 45 to 55% opacity is ignored by the check.
- **Music under the voice.** Ducked by 9 dB while the voice speaks, low-passed at 2.2 kHz so it never sits on the voice, faded in over 0.6 s and out over 1.1 s.
- **Master.** -14 LUFS integrated, -1.5 dBTP true peak. Odysseus's own line (-1.0 dBTP at most, `mix.mjs --check`) still decides.

## Pitfalls

A cue name it does not know, quietly replaced by its default; the npx one-liner; edge-tts for words that must stay private; python3 pointing at the Windows Store stub; a dark dashboard of glowing boxes where a physical picture would carry the idea (guides/direction.md, "One picture per idea"); tiny all-caps labels in every corner; the same camera push on every shot; `-shortest` in the final mux; repo facts invented when GitHub was unreachable.

## Styles it makes best

`kinetic-motion-graphics`, `infographic-explainer`, `animated-infographics`, `kinetic-type`, `bar-chart-races`, `our-world-in-data`, `data-led`, `the-infographics-show`, `saas-product-demo`, `terminal`, `isometric`, `route-map`.
