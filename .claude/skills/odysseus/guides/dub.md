# The finished film in another language

**Use it for** a film that is done and should speak another language: a new voice on the original's times, the same music and effects under it, the words on screen redone. It runs on the maker's own machine and costs nothing. Subtitles alone are `translate.mjs`; stop there when they are enough.

## Dub a finished film

1. **Translate.** `node scripts/translate.mjs --sheet words.srt --to es`, replace every [TRANSLATE] line, then `--check` until it passes. Write for the mouth, not the page: a spoken line has the same time as the original, and most languages need more words than English, so cut.
2. **Voice it.** `node scripts/dub.mjs voice words.es.srt --from words.srt` makes one clip per line and `review.html`, with both languages and every take side by side. A line too long for its time is refused with how many words to cut.
3. **Put it on the film.** `node scripts/dub.mjs join film.mp4 words.es.srt --clips words.es.dub --bed bed.wav` writes `film.es.mp4`, the voice alone (`film.es.voice.wav`) and `film.es.dub.md`, the list of what is left to do before posting.
4. **Words on screen.** "Redo the words on screen", below.
5. **Listen once, start to end,** and have a native speaker do the same. Say so when no one did.

A line may run on into the pause after it, and is sped up by 15% at most. It is never slowed down and never cut off. Longer than that, change the words.

## Pick the voice

Ask the maker which voice, every time.

- **A local voice model:** set `ODYSSEUS_VOICE_CMD` to its command as a JSON list. `{textfile}` (or `{text}`) and `{out}` are needed; `{lang}`, `{voice}`, `{ref}`, `{seconds}` and `{seed}` are filled in when the model takes them. Example: `["python","speak.py","--file","{textfile}","--lang","{lang}","--ref","{ref}","--out","{out}"]`. Check that model's licence before money is made from the video; nothing is installed without the maker's yes.
- **The computer's own voice:** used when no model is set and the system has a voice for that language. Free and instant, and it sounds like a computer: good for a test, rarely for the post.
- **A paid voice tool:** `translate.mjs --dub words.es.srt` writes the lines to send. Quote the price first. Save the clips as `cue_001.wav` and so on, then `dub.mjs join` as above.

**Several speakers, and the maker's own voice:** `--voices voices.json`, one entry per person.

```json
{ "default": { "voice": "narrator-es" },
  "Ana": { "ref": "ana.wav", "consent": "Ana, by message, 2 May", "lines": "3,7-9" } }
```

A voice is copied from a sample only with that person's yes, written down in `consent`. Without it the command stops. Never write a consent the maker did not report.

## One line again

Change its words in the subtitle file and run `voice` again: only changed lines are made. `--only 4 --takes 3` says line 4 three more times with the same words; every take is kept, and `dub.mjs pick words.es.dub 4=2` goes back to an earlier one. This works for a long narration in its first language too, so one bad line never means a whole new recording.

## What goes under the voice

While a line is spoken, `join` measures the music against the voice and lowers the music until it sits 16 LU under it (the report gives both numbers). A mix already there is left alone. `--under 0` switches the check off; `--under 20` asks for more room.

For a stereo dub, add `--positions dialogue.wav` to `join`. Use the isolated original stereo speech starting at film time zero. Each line inherits its original left/right energy balance. The dub report lists both gains. Check any speaker who moves within a line or overlaps another speaker.

For a visible speaker, use the matching segment of the voice-only WAV with [Relip a clip](local-ai.md#relip-a-clip) after checking face and voice permissions. Use the corrected picture with the final dub mix so the music and effects stay in.

- **`--bed`, the music and effects without the voice.** Best by far, and free when the film was mixed here: mix it once more without the voice.
- **`--split yes`** lifts the old voice out with Demucs (free, local, `music.mjs stems`). Effects close to a voice can go with it. The result is kept as `film.es.bed.wav`: listen to it alone for leftovers.
- **`--over yes`** leaves the original quietly underneath, the news and documentary way for a person on camera. Not for a narrated film: two narrators at once.

`--keep yes` keeps the original sound as a second track, for a player that lets people choose. Most platforms play only the first; YouTube takes extra languages as separate audio tracks.

## Redo the words on screen

The best way is to render the film again with the new words. When only the finished file is left:

1. `node scripts/ocr.mjs film.mp4 --project <folder> --fps 4` reads the words on screen.
2. `node scripts/dub.mjs cover film.mp4 --ocr film.mp4.ocr.json --band 0.7,0.9` blurs the captions in that band of the height, only while they are there. `--how fill --colour 101010` puts a plain bar there. `--box x,y,w,h` covers a place you name.
3. `captions.mjs` burns the new ones into the same place, so the cover does not show.

Cover captions and labels only. Never cover a watermark, a credit or someone else's name: that is theirs to keep.

## Many films or languages at once

`node scripts/dub.mjs batch jobs.csv`, with the columns `film,srt,bed,voices,out`. In `bed`, write a file, `split` or `over`. A row that fails says why and the rest go on.

## The mouth

A dub changes the sound, not the lips. A narrator off screen needs nothing more. For a face on camera, a translated voice over the old mouth reads as a dub, which most viewers accept; keep the line's start on the mouth's start. `film.es.voice.wav` is the file to give any tool that re-draws a mouth (`guides/ai-video.md`, "Lip sync and dubbing").

## Before it goes out

- The AI voice is labelled where the platform asks: `rights.mjs --disclose --for <platform>`.
- The music licence covers the new version and its country.
- The title, description and thumbnail are in the new language too.
- It is the maker's own film, or they have the right to translate it.
