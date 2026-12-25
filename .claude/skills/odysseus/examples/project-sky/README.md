# Why isn't the sky purple? (a finished example)

A 42-second 9:16 Short made from start to finish on the Odysseus road, with both stops approved. Watch it with sound: [why-isnt-the-sky-purple.mp4](https://shihaanhussain.github.io/odysseus/demo/why-isnt-the-sky-purple.mp4) (the file itself is docs/demo/why-isnt-the-sky-purple.mp4; GitHub does not play videos on its file pages).

- **Picture:** watercolor painted in code (`make/film.html`, using `scripts/kit.js`): washes clipped to bands, laid with multiply and a soft blur, with paper grain on top. No AI pictures. `make/key.html` is the key frame approved at Stop 1.
- **Voice:** Fish Audio, voice "Engaging Storyteller", one take per line (648 credits), joined by `sound/join.mjs` into the times in `sound/lines.json`. `sound/voice.mjs` is the free Kokoro way the first draft used. The maker always picks the voice tool.
- **Timing:** each shot cuts in on its line. The film maps its clock onto `lines.json`, so a new voice take keeps every moment on its word.
- **Sound:** effects and a plucked music bed from `film.sounds` and `film.music` (`scripts/sound.mjs`), mixed under the voice to -14 LUFS (`scripts/mix.mjs`).
- **Captions:** `make/words.srt`, three words at a time, burned in with `scripts/captions.mjs --style bold`.
- **Package:** `package/` holds the title, the description (its last line is the removable "Made with Odysseus" credit) and thumbnails cut from a real frame.

Where things are: brief.md (the plan page), ideas.txt, facts.md (every claim with its source), rights.md, say.md (names and how they are said), script.txt (the board script, beat by beat), board/ (shot list, boards, animatic), lights.md (the light cards), make/, sound/, package/.

Not done: screen (it needs real viewers) and posting (the maker posts).

Rebuild it from this folder: `node ../../scripts/render.mjs make/film.html picture.mp4 --fps 24 --hold 2 --shape 9:16`.
