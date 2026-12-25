# The sound of V21 · Passing It On

Use this as a production example for any model: how the soundtrack of *Everyone Gets a Team* was written, sung, voiced, placed and mixed, with the settings that produced it. Apply the method to an original soundtrack for a new brief. The approved V21 audio is a separate download; Pragma's project scripts and source recordings are not part of this skill.

## Listen first

[Download the soundtrack](https://github.com/systoai-design/astra-animation/releases/tag/soundtrack-v21) (114 MB, 24-bit FLAC). It holds:

- The standalone song, with trimmed handles.
- The two film mixes, song with narration and song only. Both start at picture zero and run 97.5 seconds, with matching captions.
- Stems at picture length: band, lead vocal, sung hooks, narration (dry and edited) and effects. All are stereo, 48 kHz, 4,680,000 samples per channel.
- The lyrics and the exact style prompt, and a cue sheet of every sung line on the film clock.

Listen with the picture at [trypragma.xyz/#team-film](https://trypragma.xyz/#team-film), then without it. The download is free to study, not to reuse; make your own soundtrack for your own film.

## How V21 was made

### 1 · Compose and sing

The lyric image is a drawing that acquires eyes, wings and a life of its own, passed from hand to hand. That makes the chorus an invitation to pass something on, which is the film's action. The style prompt asks for bright disco-funk pop, a playful female lead, short rhythmic phrasing, a stacked chorus, muted guitar, syncopated bass, claps, Rhodes and snappy brass. The generation produced singing and instruments together. There was no reference recording, celebrity voice or fixed singer embedding.

The take was generated locally with ACE-Step 1.5 Turbo (the Comfy-Org AIO checkpoint) in ComfyUI: seed 21, 99 seconds, English, 120 BPM, four beats per bar and an E minor hint. The text stage used guidance 2, temperature 0.85, top-p 0.9, top-k 0 and min-p 0. CPU encoding preceded GPU decoding. The sampler used AuraFlow shift 3, eight Euler steps, simple schedule, CFG 1 and denoise 1. The tiled audio decoder used width 128 and overlap 24. The stereo 48 kHz take was peak-scaled and stored as 16-bit PCM.

The vocal was separated with Demucs 4.1.0 (HTDemucs 955717e8), resampled to 44.1 kHz for separation, three shifts at 0.33 overlap, Torch seeded with 9087, then resampled back to 48 kHz. The bed equals the printed performance minus its isolated vocal. A fresh generation or separation can differ, including its words, so always keep the printed take you approved.

### 2 · Arrange the song to the film

The arrangement trims 3.181 seconds so the kick at about 8.38 s lands on Pip's wave at 5.20 s. The badge releases get a backing dip at 26.61 to 27.69 s. A sequenced percussion stem, high-passed at 165 Hz, reinforces selected beats; it was built from 30 single CC0 drum hits, not loops. The guitar intro returns in the phone sequence. A short room extends the resolving chord while the brand holds.

The narrated mix uses the vocal pickup and three selected refrains, taken from different points in the same performance and placed at 12.545 to 16.653, 52.518 to 56.645 and 84.524 to 88.628 s. Gently filtered stereo repeats and short room tails let the singing end cleanly before speech. In the cue sheet, `yes` marks lines heard in both cuts, `no` the song-only cut and `vo` the narrated cut. Cue the words that are actually heard.

### 3 · Direct narration and foley

V21 used Kokoro-82M v1.0 through kokoro-onnx 0.6.1, with one fixed US English stock blend for the whole film: 63 percent `am_michael` and 37 percent `am_fenrir`. Eleven lines, phrase speed from 0.878 to 1.022. Write names the way they should sound ("Fen") and caption them the way they are spelled ("Fenn"). Record a connected thought before cutting its phrases. Listen for the emotional change from the intimate opening question to the enthusiastic sharing reveal and the softer sign-off.

The narration was finished by selecting word boundaries, resampling, adjusting tempo on selected clips, high-passing at 76 Hz, compressing gently, controlling sibilants above 5.61 kHz and fading phrase edges. The centered 24-bit dry host measures about −17.46 LUFS with a −1.38 dBFS sample ceiling. For the narrated cut, three sharing lines were moved earlier by 305, 462 and 642 ms so the chorus could enter without an overlap.

Effects are real recordings, all CC0: cloth, latches, keyboards, switches, cutlery. The first five seconds are built from them, and 152 later contacts come from 50 recordings. For each hit, align a source transient with the on-screen contact, trim the handles, filter, shape the edges, pan, and add a restrained desk reflection. The mix reprises the opening key at 95.603 s. Listen for cause, material and release. Preserve silence for anticipation.

### 4 · Mix and master

The title track is band plus full lead. The song film adds effects. The narrated film swaps the full lead for the short hooks and adds the host. Speech envelopes rise over 329 ms and recover over 496 ms. A shallow reduction between 520 and 4350 Hz under words and a broadband ride give speech space. The main instrumental and hook ride together. Foley comes up in the opening and retreats under the speaker. Two linked peak-control passes follow loudness normalization.

The masters measure about −12.60 LUFS for the standalone song, −14.30 for the song film and −14.52 for the narrated film. These are this production's numbers, not targets. Check the platform's requirements, peaks after encoding, bass and speech on small speakers, and effect timing against the actual picture.

## Make an original soundtrack

1. **Write the song for the action.** One lyric image and a short, repeatable refrain tied to the film's main action. Choose a tempo that leaves room for anticipation and reading. Write the lyrics with section labels and include musical handles.
2. **Generate and keep the take.** Use ACE-Step with the settings above, or any tool that gives you separate music and vocal stems. Try a new take if a lyric, accent, pronunciation or arrangement fails; never assume the prompt is what the singer delivered. Separate the vocal with HTDemucs if your tool does not.
3. **Lock it to the picture.** Mark the strongest measured transients. Trim band and lead by the same amount. Align every bus at time zero, including silent handles, to exactly `round(duration * 48000)` samples. Make a hook stem from complete phrases that fit the narration gaps.
4. **Voice it.** [speak_film.py](../scripts/speak_film.py) renders directed narration from a cue sheet with the V21 voice blend. Install kokoro-onnx, NumPy, SciPy, SoundFile and pyloudnorm, and set `KOKORO_HOME` to a folder with `kokoro-v1.0.onnx` and `voices-v1.0.bin`. The end time is a deadline: an overlong take is kept for revision instead of chopping a word. `caption` is optional and can differ from the spoken text.

```json
{"duration":4.5,"lines":[{"start":0.4,"end":4.1,"spoken":"Ready? Meet Fen, your new teammate!","caption":"Ready? Meet Fenn, your new teammate!","pace":1.0,"level_db":0}]}
```

5. **Add physical sound.** Gather CC0 recordings of the materials on screen (switches, cloth, paper, keys). Place one per contact as described in step 3 of the V21 method, with a quiet downstroke, a distinct return and a little room. Avoid synthetic whooshes and repeated stock hits.
6. **Mix.** [mix_film.py](../scripts/mix_film.py) mixes aligned 48 kHz stems. It uses the length of the band; only `--band` and `--out` are required, and a hook needs a voice. It writes `song.wav` and `vocal-song.wav`, plus `voiceover.wav` when narration is supplied. A speech mask protects words, but listen for clipped sung syllables at the boundaries. Make caption tracks for each mix from the actual vocal and narration edit.

```sh
python -B scripts/speak_film.py voice.json --out ../new-voice
python -B scripts/mix_film.py --band band.wav --lead lead.wav --hook hook.wav --voice ../new-voice/host.wav --effects effects.wav --out ../new-mix
```

The four-second practice film's soundtrack, [lesson.wav](../examples/handoff/lesson.wav), was made this way: a four-second window of the V21 band and its first "Pass it on" phrases, with new effects placed from [the lesson cue sheet](../examples/handoff/audio-cues.json).
