# Archive and reuse guide

A finished video leaves behind more than the video: a character you can use again, a sound that worked, a template, a look, the licences that prove you may use them, and the numbers that say what to make next. Makers who keep these make the second video in half the time of the first; makers who don't start from nothing every time, and lose the proof they need when a claim arrives. This is the stage that closes the loop back to the idea.

```sh
node scripts/archive.mjs --pack project-folder                    # archive.json: every file with its size and checksum, the picks, results, licences; heavy files listed
node scripts/archive.mjs --keep make/hero.png --as character --name "Mara" project-folder   # put a reusable part into your library
node scripts/archive.mjs --library ../_library                    # everything in the library, by kind, with where it came from
node scripts/archive.mjs --next project-folder                    # the next videos: a series, a sequel, the same format on a new topic, other languages
```

## What to keep

| Keep | Why | Where |
|---|---|---|
| The final export per platform | Reposting, compilations, a reel of your work | `out/` |
| The project file (edit, Remotion, HyperFrames, Blender) and the script | Fixing an error, a new cut, a translation | the project folder |
| The rights sheet and proofs | A claim can arrive a year later | `rights.md`, kept with the project |
| Reusable parts: characters, voices, music cues, sounds, titles, templates, looks | Speed and a recognisable channel | your library (`--keep`) |
| The numbers and the lesson | The second brain | `project.json` (`project.mjs log`, `learn`) |

What not to keep forever: dozens of failed generations, render caches, raw proxies. `--pack` lists the biggest files so you choose what to delete; it never deletes anything.

## Backups

The 3-2-1 rule: three copies, on two kinds of storage, one away from home (a cloud drive or a disk somewhere else). Your working drive is one copy. A video that exists in one place doesn't really exist.

- Back up when a stage is done, not once a year.
- Keep heavy raw files on an external or second drive; keep the project small and the library on the backup.
- Check a backup by opening a file from it now and then.

## The library

One folder next to your video folders (`_library/` by default), with a `library.json` index. Each part keeps its kind, its name, the project it came from, and the licence row from that project's rights sheet, so it can't lose its proof.

Kinds: character, voice, music, sound, title, template, look, footage, prompt, other.

- **Characters** keep their reference pictures, prompt and any model or seed, so the next video's character matches (`guides/ai-video.md`).
- **Looks** keep the style slug, the grade (`grade.mjs` LUT or settings) and the caption style.
- **Templates** are things you rebuild every time: an intro, a lower third, an end screen, a thumbnail layout.

## From one video to the next

`--next` turns a finished video into follow-ups:

- **Part 2:** the question the comments asked most.
- **The opposite:** if it explained why something works, why something fails.
- **The same format, a new topic:** the shape that worked, on the next idea in `ideas.txt`.
- **The deeper cut:** one moment of this video, as a whole video.
- **The series:** 3 to 5 videos with the same opening, look and promise.
- **Other languages:** dubbed or subtitled versions where your analytics show viewers.
- **Other shapes:** a Short from a long video, a long from a series of Shorts (`promote.mjs --cuts`).

Then write the best one into `ideas.txt` and start stage 1 again, with the lessons from `project.mjs learn`.

## Three levels

- **First video:** copy the project folder to a second drive and write one line: what you would do differently.
- **Getting good:** a library with your character, your sounds and your thumbnail template; 3-2-1 backups; `--next` after every video.
- **Pro:** every project packed with checksums, the library versioned, a series planned from the numbers, and parts reused on purpose so the channel looks like one maker.

## No slop

- Reusing parts is good; reposting whole videos with a new title is not. The platforms call it reused content.
- A library of generic stock clips makes every video look like everyone else's. Keep what is yours.

**Hand on:** `archive.json` from `archive.mjs --pack`, the backups made, reusable parts in the library, and the next idea written into `ideas.txt`.
