# DaVinci Resolve (free): the hand pass, grade and mix

**Use it for** the maker's own hand pass over a finished cut: trims, a professional colour grade, a sound mix (Fairlight), and edits of filmed footage, talking heads and vlogs. **Not for** making animation; it finishes it.

**Licence and install.** The free version is free for any use, not open source: https://www.blackmagicdesign.com/products/davinciresolve. Studio (paid) adds some effects, noise reduction and higher resolutions. Several GB; a graphics card helps.

**How Claude drives it.** Resolve has a scripting API (Python or Lua; external scripting needs Studio, the free version runs scripts only from inside its own console). The usual route: Claude hands over an edit list Resolve can import (an EDL, FCPXML or OTIO timeline) with the media, and the maker grades and mixes by hand.

## Method

1. **Hand-off:** the cut as an FCPXML or EDL plus the picture and sound files, or the finished MP4 for a grade only.
2. **Grade:** a node per job (balance, look, power windows); one look across the film; check skin and the brand colours on a scope.
3. **Mix:** dialogue, music and effects on separate tracks; levels to the platform target (`guides/sound.md`).
4. **Deliver** at the platform's size and loudness, then run `qc.mjs` on the result like any film.

## Pitfalls

Grading per shot without a shared look; exporting at the wrong colour space (Rec.709 for the web); loudness left to the default.

## Styles it makes best

`talking-head`, `cinematic-photorealism`, `desaturated-war-grade`, `faded-matte-grade`, `seventies-warm-grade`, `cold-clinical-grade`, `jump-cut-vlog`.
