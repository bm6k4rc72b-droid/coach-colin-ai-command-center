# HyperFrames: HTML pages turned into video

**Use it for** quick motion graphics, title cards, lower thirds, captions, social cards, data cards and anything a web page can show, rendered frame by frame. **Not for** 3D worlds or characters.

**Install.** Free; Node: `npx hyperframes` (the HyperFrames CLI). If the maker has the HyperFrames skills, use them for the details.

**How Claude drives it.** A composition is an HTML file with timed elements (data attributes for start and duration) and GSAP tweens on its timeline; the CLI previews it and renders it to MP4 in a headless browser.

## Method

1. **Key frame first:** the card or title as a still HTML page, approved.
2. **Time from the timeline**, never `setTimeout` or the clock, so every frame is repeatable.
3. **Fonts** loaded before the first frame; sizes checked at phone size for 9:16.
4. **Render** with the CLI at the film's size and frame rate; check the first frames.
5. **Finish** with `finish.mjs` or lay the clip over footage in the edit (a transparent render for overlays).

## Pitfalls

CSS animations that do not follow the render clock; a font that falls back on the first frames; text in the platform's covered zones (`guides/captions.md`).

## Styles it makes best

`kinetic-type`, `kinetic-caption-karaoke`, `lower-thirds`, `news-title-opener`, `fictional-app-demo`, `stretch-type`.

Remotion does the same job in React (`guides/remotion.md`); this skill's own `kit.js` does it on a canvas with nothing to install.
