# Theatre.js: a keyframe editor for motion in the browser

**Use it for** shots where the maker wants to set timing and curves by hand, like in After Effects, but on a web page: a three.js camera move, a title sequence, a product turn, tweaked on a timeline with a graph editor and saved as a file the render reads. **Not for** a film made entirely by Claude with no hand pass (keyframes in code are simpler), or 2D drawing.

**Licence and install.** Free and open source (Apache 2.0): https://github.com/theatre-js/theatre. `npm install @theatre/core @theatre/studio`; the studio (the editor panel) runs in the browser while working and is left out of the render. It works with plain HTML and with three.js (its `r3f` package for React Three Fiber).

**How Claude drives it.** Claude sets up the project and its objects (camera, lights, titles) with the values that can be keyed, and writes rough keyframes. The maker adjusts them in the studio panel and exports the state as JSON. The film page loads that JSON and, in `draw(t)`, sets the sequence position from `t` (`sheet.sequence.position = t`), so every frame renders the same.

## Method

1. **Claude blocks it out:** objects, rough keys on the beats of the voice.
2. **The maker polishes** timing and curves in the studio; Claude never edits the exported JSON by hand.
3. **Render from the saved state** with the studio not loaded, still sheet first, then the full render.

## Pitfalls

Rendering with the studio loaded (its panel ends up in frames, and its own playback ignores `t`); keys saved only in the browser's storage, not exported to the project; a dozen keyed values on one shot, which nobody can maintain.

## Styles it makes best

`product-turntable`, `low-poly`, `keynote-product-film`, `kinetic-type`.
