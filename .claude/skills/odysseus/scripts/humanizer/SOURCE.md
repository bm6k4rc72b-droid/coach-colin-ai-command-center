# Where the humanizer comes from

`humanizer.md` is the humanizer skill 4.0.0 by Siqi Chen (https://github.com/blader/humanizer, commit a32f24407364,
taken 2026-12-09), copied unchanged except for its file name (it was SKILL.md; renamed so no assistant loads it as a
second skill inside Odysseus). It is MIT licensed, copyright (c) 2025 Siqi Chen; the licence is `LICENSE` beside it.

What Odysseus adds is outside this folder: `../humanize.mjs` finds the 23 patterns in a file and gives the verdict the
skill describes, and `../../guides/humanize.md` is the rewrite method for scripts, voiceover, dialogue, captions,
titles, descriptions, posts and replies, with the exceptions a spoken video needs (a contrast in the hook or snapback,
a row of words each cut to its own picture).

To update: replace `humanizer.md` with the newer SKILL.md (renamed), compare its pattern list with `PATTERNS` in
`../humanize.mjs`, and run `node scripts/humanize.mjs test`.
