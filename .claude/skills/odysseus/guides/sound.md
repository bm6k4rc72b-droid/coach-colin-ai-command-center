# Sound guide

People forgive a soft picture. They do not forgive bad sound: they leave in seconds. This guide covers the voice, dialogue, music, effects, ambience and the mix, for every platform, at three levels. Check the finished sound with:

```sh
node scripts/mix.mjs --voice voice.wav --music song.mp3 --sfx effects.wav mix.wav --for reels
node scripts/mix.mjs --check film.mp4 --for youtube
```

<!-- contents -->
**Contents:** The five layers · 1. The voice · 2. Dialogue · 3. Music · 4. Effects, foley and ambience · Sound design: as important as the mix · 5. The mix and loudness · A sound placed around the head · Against a reference track · Sound per platform · No slop in sound · Check before you post · Levels
<!-- /contents -->

## The five layers

Every soundtrack is built from five layers. Plan them in the script's HEAR column (see `guides/script.md`), not at the end.

| Layer | What it is | Its job | Loudness in the mix |
|---|---|---|---|
| Voice | Narration, dialogue, the speaker | Carries the story; always clear | Loudest, steady |
| Music | Score, a song, a beat | Feeling and pace | Under the voice, up in the gaps |
| Effects | Hits, whooshes, clicks, impacts | Points at things, sells motion | Short, under the voice by 8 to 14 dB (section 5) |
| Foley | Steps, cloth, cups, hands | Makes the picture feel real | Low, felt more than heard |
| Ambience | Room tone, wind, city, sea | Tells you where you are; fills silence | Low, under everything |

A sound for every picture is slop. A picture with no sound at all feels dead. Choose.

## 1. The voice

### Recording a voice

1. **Room first.** A small room with soft things (bed, curtains, clothes) beats a bare room with a good microphone. Never record in a kitchen or a bathroom.
2. **Close to the microphone.** A hand's width (15 to 20 cm) from a microphone, a little to the side so breath does not pop. A phone held the same way is fine to start.
3. **Level.** Talk at your loudest line and set the gain so it peaks around -10 dB. Never in the red.
4. **Ten seconds of silence** at the start of every take: room tone, to fill gaps later.
5. **Stand or sit up,** smile on happy lines, read it like you are telling one friend.
6. **Three takes** of the hook. Pick the one with energy, not the cleanest.

### Cleaning a voice

The order matters. `mix.mjs` does a gentle version of steps 1 to 4:

1. **Low cut** at 80 Hz (a deep voice 60 Hz): removes rumble.
2. **Noise reduction,** light. Too much makes the voice watery and robotic. Better to record again.
3. **De-ess:** tames sharp s and sh around 5 to 8 kHz.
4. **Compression:** about 3:1, so quiet and loud words sit closer.
5. **EQ by ear:** cut muddiness around 200 to 400 Hz if it sounds boxy; a small lift around 3 to 5 kHz for clarity.
6. **Cut breaths** that are loud, but keep some: a voice with no breaths sounds fake.

### An AI voice

Allowed, if you say so where the platform asks, and if the words are yours. Make it sound human:

- Write for speaking: short sentences, contractions, a question now and then.
- Generate line by line, not the whole script at once, and choose the best take of each.
- Add pauses where a person would breathe or think. Speed up lists, slow down the reveal.
- **Names first.** Before voicing, list every name and how it is said (`node scripts/say.mjs <project>`), and give the voice the spoken spelling (Circe becomes "Sir-see") while the captions keep the real one. Listen to every name once the voice is made.
- **One wrong word: re-voice that line only,** with the same voice and model, and splice it into its old slot, each piece padded and trimmed to its exact length (ffmpeg `apad,atrim`). Check the whole voice is still exactly as long, so nothing after it drifts out of sync.
- Never use a real person's voice without their written yes.
- An AI voice reading stock pictures with no point of view is what platforms now refuse to pay for ("inauthentic content" on YouTube since July 2025). The voice is a tool; the thinking must be yours.

### Local voices

Open voice models run free on the maker's own graphics card in ComfyUI (`guides/local-ai.md`). They are one more choice next to a recording, the computer voice and a paid tool. The maker still picks the voice tool for every video.

- **A designed voice** comes from a description ("warm, low, slow"). **A clone** copies a real person's voice from a recording, and `local.mjs` refuses a clone until that person's consent is a row under People and voices in rights.md (`--project <folder> --who "<name>"`).
- **Templates are the maker's own:** add the exported workflow once, for example `node scripts/local.mjs templates add voice-clone <file> --slots prompt=<node>.text,voice=<node>.audio`, then `local.mjs run --template voice-clone --prompt "<the line>" --line "<the line>" --out vo`.
- **Length check:** `--line` compares each take with the line at about 2.5 words a second (`--wps` to change it). A take that is too short dropped or rushed words; one that is too long has dead pauses. Either way, listen and make it again.
- **Split a mix** into dialogue, music and effects with a split template (`--audio mix.wav`), to remix or to replace one part.
- **Check the licence of the weights, not only the code.** Some voice models' weights are non-commercial, and Microsoft withdrew VibeVoice's weights after misuse. guides/local-ai.md, "Licences".

Built from: [Saganaki22/ComfyUI-OmniVoice-TTS](https://github.com/Saganaki22/ComfyUI-OmniVoice-TTS) (Apache-2.0), designed and cloned voices; [wildminder/ComfyUI-VoxCPM](https://github.com/wildminder/ComfyUI-VoxCPM) (Apache-2.0); [Saganaki22/ComfyUI-Breeze-TTS-2](https://github.com/Saganaki22/ComfyUI-Breeze-TTS-2) (Apache-2.0); [gokhaneraslan/chatterbox-finetuning](https://github.com/gokhaneraslan/chatterbox-finetuning) (Apache-2.0), tuning a voice; [hiroki-abe-58/ComfyUI-DBS](https://github.com/hiroki-abe-58/ComfyUI-DBS) (MIT), the three-way split; [Enemyx-net/VibeVoice-ComfyUI](https://github.com/Enemyx-net/VibeVoice-ComfyUI) (MIT) and [wildminder/ComfyUI-VibeVoice](https://github.com/wildminder/ComfyUI-VibeVoice) (MIT), two speakers in one take (check the weights' status first); ideas only: [fishaudio/fish-speech](https://github.com/fishaudio/fish-speech) (weights non-commercial), [diodiogod/TTS-Audio-Suite](https://github.com/diodiogod/TTS-Audio-Suite) (lines timed from subtitles), [PedroMarinhoDev/ComfyUI-Drama3](https://github.com/PedroMarinhoDev/ComfyUI-Drama3) and [T8mars/Comfyui-Drama-3](https://github.com/T8mars/Comfyui-Drama-3) (GPL-3.0), [Saganaki22/Moss_TTS-ComfyUI](https://github.com/Saganaki22/Moss_TTS-ComfyUI) (no licence).

### Designing a voice in words

For a character with no real person behind it, in any tool that makes a voice from a description. A voice is a person in a room, so say these, in this order, and leave out what does not matter:

1. **Who:** age and sex by ear, not by birthday ("a man who sounds about sixty").
2. **Pitch and weight:** low, middle or high; thin, full or heavy in the chest.
3. **Grain:** one word only: clear, breathy, husky, gravelly, nasal, creaky, silky.
4. **Accent:** the place and how strong ("soft Glasgow", "neutral British, a trace of Welsh"). A place, never "exotic".
5. **Pace and rhythm:** slow, measured, quick, clipped, drawling; where they stop for breath.
6. **Manner:** who they talk to and why ("telling a secret to one friend at a kitchen table").
7. **The room:** close to the microphone and dry, or a hall. "Studio quality, no background noise" for a narrator.

Example: "A woman who sounds about seventy. Low, warm, a little husky. Soft west of Ireland accent. Slow, with long stops, as if choosing each word. Telling her grandchildren a story she half believes. Close to the microphone, dry room."

- **Say what it is, not what it is not,** and never name an actor or a real person: that is a clone without a yes.
- **Two words that fight** ("deep, high energy whisper") come out as neither. One mood per voice; the mood of a line goes in the line direction.
- **Try it on a line from the film** with a name, a number and a question in it, 100 characters or more. Make three, pick by ear with the picture running, then change one word at a time.
- **Keep it:** the description, the tool, the seed or voice number and one take, with `archive.mjs --keep <take> --as voice --name "Mara"`, so the next episode has the same person.
- **A cast:** put the voices side by side and change pitch, pace and grain between them. If two can be mixed up with the eyes shut, change one.

Shaped by the [voice-design-prompt-guide](https://github.com/3265807971-cloud/voice-design-prompt-guide) (CC BY 4.0), rewritten and changed.

### Line direction

A narrator reads a direction; a reader reads words. Before the session, `direct.mjs sheet script.txt --out sound/voice-direction.md` writes one entry per spoken line with first guesses from the punctuation: the pace (slow, measured, normal, quick, rushed), the one stressed word (it must be in the line), the pause before it, the feeling in one or two words a person can act. Change what is wrong, then `direct.mjs check`: a blank, a stressed word not in the line, or one pace for every line over five lines is refused. `direct.mjs prompt` prints the lines with their directions in brackets for a voice tool that reads them; for a tool that does not, direct the take line by line and retake the lines that do not match.

### Voice first

The voice is the clock. Every picture, cut and sound is timed to it, never the other way round.

- **One take, one voice.** The whole narration is one voice from one tool with the same settings. A fixed line is re-voiced in that voice and spliced in (see "An AI voice").
- **Never bend speech to fit a shot.** No slowing, speeding, padding or re-recording a line because a shot is too long or too short. The pictures move to the voice: hold a frame, cut the shot or re-time the clip (`fit.mjs`, which refuses the voice file).
- **Air at the ends.** About 0.15 s before the first word and 0.35 s after the last.
- **The voice tool's style box stays empty** unless the line needs acting. When it does, set stability around 30 to 40 % for a tense line and 65 to 75 % for a steady explaining one, and test one short line before voicing the script.

From stickman-video-director (MIT).

## 2. Dialogue

- **Record on set with a microphone near the mouth** (a clip-on or a boom just out of frame), never only the camera's microphone.
- **Same room tone under every cut** of a scene, so the background does not jump.
- **Overlap cuts:** let the sound of the next shot start before its picture (J cut) or the sound of the last shot carry over (L cut). It makes dialogue flow.
- **Re-record** lines that are lost to noise (ADR): in the same kind of room, watching the picture, matching the mouth.
- For lip-sync with AI video, make the voice first, then animate to it. See `guides/script.md`.

## 3. Music

### Choosing

1. **Pick the feeling for each section,** not one song for the whole video. The music changes when the story turns.
2. **Tempo fits the cutting.** Fast cuts: 110 to 140 beats per minute. Calm explainers: 70 to 100. Find the beats with `node scripts/beats.mjs song.mp3` and cut on them (see "Song sections and cutting to the beat").
3. **No singing under narration.** Words fight words. Use songs with vocals only where nobody speaks.
4. **Leave room for the voice:** music with a lot of energy in the middle frequencies (guitars, synth pads) muddies speech. Simple music works best.
5. **Silence is music too.** Drop it out one beat before the big reveal.

### Songs on your own machine

A song with vocals, a score or a bed, made free on the maker's own computer, with nothing uploaded:

```
node scripts/music.mjs make --prompt "warm lo-fi bed, soft drums, no vocals" --seconds 60 --takes 3 --out music
```

- **The engine:** a ComfyUI template named `song` (ACE-Step 1.5, YuE, HeartMuLa: export the workflow, then `local.mjs templates add song <file> --slots prompt=...,lyrics=...,seconds=...,seed=...`), or any music program set in `ODYSSEUS_MUSIC_CMD` as a JSON list with `{out}`, `{prompt}`, `{lyrics}`, `{seconds}` and `{seed}` in it (acestep.cpp needs no Python). `--lyrics lyrics.txt` for a song with words.
- **Takes, ranked:** each take is measured for length against the ask, long silences, loudness and clipping. `best.wav` is kept and `song-card.md` says why each other take lost. Listen to the best before it goes under the film.
- **Stems:** `node scripts/music.mjs stems best.wav` splits the vocals from the rest with Demucs (free, Python; ask before installing), for lyric timing and for a bed under a voice.
- **A track from your own library:** `node scripts/music.mjs find <folder> --bpm 120 --seconds 30 --money yes` picks the track nearest the tempo that is long enough and that `licences.csv` (file, licence, source, commercial) allows. A track with no row is never picked.
- **Licences:** each music model has its own; check its row in guides/local-ai.md before money is made, and keep the song card with the rights sheet.

Built from: [AgriciDaniel/claude-music](https://github.com/AgriciDaniel/claude-music), [kanaworksai-hue/audio-studio-mcp](https://github.com/kanaworksai-hue/audio-studio-mcp), [HamSanders/soundbox](https://github.com/HamSanders/soundbox), [inikolax/remiqora](https://github.com/inikolax/remiqora), [rabbitfiremediacreation/music-generator](https://github.com/rabbitfiremediacreation/music-generator) (acestep.cpp, no Python), [scragnog/HOT-Step-CPP](https://github.com/scragnog/HOT-Step-CPP), [timoncool/YuE2-Studio](https://github.com/timoncool/YuE2-Studio), [barbarabax/sonora-studio](https://github.com/barbarabax/sonora-studio), [victorcampeanu/OpenSuno-YuE2](https://github.com/victorcampeanu/OpenSuno-YuE2), [strnad/HeartMuse](https://github.com/strnad/HeartMuse), [DamaizLabs/lanternist](https://github.com/DamaizLabs/lanternist), [hamen/app-promo-reel](https://github.com/hamen/app-promo-reel) (ranking takes), [rsxdalv/TTS-WebUI](https://github.com/rsxdalv/TTS-WebUI), [adambenhassen/minimax-music-ui](https://github.com/adambenhassen/minimax-music-ui), [aivrar/LocalSoundsAPI](https://github.com/aivrar/LocalSoundsAPI), [AaronZ345/VersBand](https://github.com/AaronZ345/VersBand) and [js713-lab/sonic-match-mcp](https://github.com/js713-lab/sonic-match-mcp) (licence-safe picks) (MIT); [leemysw/yovoice](https://github.com/leemysw/yovoice), [multimodal-art-projection/YuE](https://github.com/multimodal-art-projection/YuE), [HeartMuLa/heartlib](https://github.com/HeartMuLa/heartlib), [prabal-rje/latentscore](https://github.com/prabal-rje/latentscore) and [NoizAI/YuE2-Turbo](https://github.com/NoizAI/YuE2-Turbo) (Apache-2.0); ideas only: [pierrecinema/ai-music-studio](https://github.com/pierrecinema/ai-music-studio) (GPL-3.0), [calesthio/Resonant](https://github.com/calesthio/Resonant), [igrbible/Ruach_Studio](https://github.com/igrbible/Ruach_Studio) and [MAz-Codes/Fragmenta](https://github.com/MAz-Codes/Fragmenta) (AGPL-3.0), [fspecii/ace-step-ui](https://github.com/fspecii/ace-step-ui), [derek-zhuolin/motion-skill](https://github.com/derek-zhuolin/motion-skill), [yeufonic/yeufonic](https://github.com/yeufonic/yeufonic), [Akillll-DuoHe/fy-code-animation](https://github.com/Akillll-DuoHe/fy-code-animation), [innermost47/obsidian-neural](https://github.com/innermost47/obsidian-neural) and [mainza-ai/milimomusic](https://github.com/mainza-ai/milimomusic) (no clear licence).

### A score in notes

A score written as notes, free and offline, that stays editable: change a chord, not a whole song.

```
node scripts/compose.mjs make score.json --out score
```

- **The score:** `score.json` holds the tempo, the beats a bar and the parts: chords (one symbol a bar, such as `C G Am F`), a melody (`C5 1, E5 1, G5 2`: note and beats, `r` for a rest) and a drum bar (`k.s.k.s.`). Waves: sine, triangle, square, saw, pulse (chiptune) and pluck.
- **What comes out:** `score.mid` for any DAW or notation program, `score.wav` on the built-in instruments, one stem a part in `stems/`, and the loudness (`mix.mjs` sets it under the voice).
- **Hits:** `"hits": [3.0, 7.5]` adds a low boom and a crash on the film's big moments, by the second; the rest of the track is untouched.
- **Read a MIDI file:** `node scripts/compose.mjs read theme.mid` gives its tempo, length, notes, range and key.
- **Hum it:** `node scripts/compose.mjs hear hum.wav` hears a sung, hummed or played single line as notes and writes a MIDI file.
- **Real instruments:** open `score.mid` in a DAW (see "Driving a DAW") or a free one such as MuseScore, and play it on its instruments.

Built from: [owoevan-dev/music-skill](https://github.com/owoevan-dev/music-skill) (MIT), a score as editable notes with stems; [claw-works/muser](https://github.com/claw-works/muser) (Apache-2.0), JSON to WAV and MIDI with a loudness report; [djgene01/ChipTuneStudio](https://github.com/djgene01/ChipTuneStudio) and [uilianks/chirp](https://github.com/uilianks/chirp) (MIT), chip waves; [Metacreation-Lab/MIDI-GPT](https://github.com/Metacreation-Lab/MIDI-GPT) (MIT) and [asigalov61/tegridy-tools](https://github.com/asigalov61/tegridy-tools) (Apache-2.0), multitrack MIDI; [tskovlund/mcp-score](https://github.com/tskovlund/mcp-score) and [ghchen99/mcp-musescore](https://github.com/ghchen99/mcp-musescore) (MIT), notation; [brightlikethelight/music21-mcp-server](https://github.com/brightlikethelight/music21-mcp-server) (MIT), reading keys and chords; [emicklei/melrose](https://github.com/emicklei/melrose) (MIT), a melody written in code; [cloudoyx/any-audio](https://github.com/cloudoyx/any-audio) (MIT), a multitrack score; [DECRUX9812/hermes-plugin-gameforge](https://github.com/DECRUX9812/hermes-plugin-gameforge) (MIT), mood to chords, melody and stems; ideas only: [vkfolio/tonefold](https://github.com/vkfolio/tonefold), [the0cp/beatflow-skill](https://github.com/the0cp/beatflow-skill), [micooz/ossia](https://github.com/micooz/ossia), [4321ba/MeloMIDI](https://github.com/4321ba/MeloMIDI) and [rrampoldi/PDida](https://github.com/rrampoldi/PDida) (GPL-3.0); [renoise/pattrns](https://github.com/renoise/pattrns), [linxule/mcp-music-studio](https://github.com/linxule/mcp-music-studio) and [p-poss/dj-claude](https://github.com/p-poss/dj-claude) (AGPL-3.0); [jjazzboss/JJazzLab](https://github.com/jjazzboss/JJazzLab) and [monetjoe/EMelodyGen](https://github.com/monetjoe/EMelodyGen) (LGPL); [xiaoyang111222/timeline-bgm](https://github.com/xiaoyang111222/timeline-bgm) and [YuriSizov/gdsion](https://github.com/YuriSizov/gdsion) (no clear licence).

### Driving a DAW

For a score that needs real instruments, mixing by hand or a producer's polish, hand it to a DAW, and let an assistant drive it where the DAW has an MCP server.

- **The hand-off:** `compose.mjs make` writes `score.mid` (one track a part) and `stems/`; open the MIDI in the DAW and put instruments on each track.
- **Free first:** REAPER (a free, full trial; reaper-mcp drives it), Bitwig's open alternative openwig, or MuseScore for notation. **Paid, opt-in:** Ableton Live (ableton-mcp servers, AbletonBridge), Logic Pro (logic-pro-mcp), the Serum synth (serum-mcp). Odysseus only plugs into what the maker already has.
- **Open source:** Ardour builds and mixes the whole film's sound in layers against the picture (`guides/tools/ardour.md`); LMMS writes and plays the score on its own instruments (`guides/tools/lmms.md`); Audacity hand-edits one recording (`guides/tools/audacity.md`, optional).
- **Back to the film:** export stems from the DAW, then `mix.mjs` sets them under the voice and `beats.mjs` checks the cuts still land.

Built from: [xiaolaa2/ableton-copilot-mcp](https://github.com/xiaolaa2/ableton-copilot-mcp), [Goldwaterfung/Stratawright](https://github.com/Goldwaterfung/Stratawright), [TwelveTake-Studios/reaper-mcp](https://github.com/TwelveTake-Studios/reaper-mcp), [MongLong0214/logic-pro-mcp](https://github.com/MongLong0214/logic-pro-mcp), [wstierhout/ableton-live-mcp](https://github.com/wstierhout/ableton-live-mcp), [glincker/ableton-skills](https://github.com/glincker/ableton-skills), [Celian-mrc/serum-mcp](https://github.com/Celian-mrc/serum-mcp) (MIT); ideas only: [miskibin/synkopa](https://github.com/miskibin/synkopa) (AGPL-3.0), [Conceptual-Machines/magda-core](https://github.com/Conceptual-Machines/magda-core), [Axyom/openwig](https://github.com/Axyom/openwig) (GPL-3.0), [hidingwill/AbletonBridge](https://github.com/hidingwill/AbletonBridge) (no clear licence).

### Prompting a music model

A song prompt is a style line and, for a song with words, lyrics marked in sections:

```
warm indie pop, 120 bpm, piano and soft drums, breathy female voice
[Verse]
I walked the road alone
[Chorus]
I kept your letter close
```

- **The style line:** genre, tempo (bpm), two or three instruments, the voice and the mood. ACE-Step reads it as comma-separated tags.
- **Sections:** `[Verse]`, `[Chorus]`, `[Bridge]`, `[Outro]` give the song a shape and bring the chorus back.
- **No artist names:** models refuse or copy them; describe the sound instead. What to leave out goes in Suno's Exclude styles box, not in the prompt.
- **Check it:** `node scripts/make.mjs --lint prompt.txt --model suno` (or `acestep`) flags missing sections, artist names, no tempo and no instruments. Keep the prompt on the song card (`music.mjs make` writes one).
- **A longer prompt that shapes the track:** end the style line with `BPM: 72, Key: D minor`; give each section tag its bars, its instruments and its energy out of 10 (`[CHORUS] 8 bars, full drums, strings, energy 8`); write what enters when (`solo cello at 0:00 → piano at 0:15 → strings at 0:30`, three to five things a stretch); add a `NEGATIVE:` line ("no muddy low end, no harsh sibilance, no over-compressed dynamics").
- **Starting points** (genre, what makes it, tempo): piano ballad, quiet verse to soaring chorus, 72 BPM; lo-fi, tape warmth and organic drums, 115 BPM; boom bap, vinyl crackle and jazzy piano, 88 BPM; trap, hard 808s and hi-hat rolls, 75 BPM; festival EDM, sidechained drops, 128 BPM; classic soul, live horns and organ, 95 BPM; smooth jazz, brushed drums and upright bass, 92 BPM; amapiano, log drum and maj9 piano, 115 BPM; drift phonk, half-time 140 with off-beat cowbell; cinematic trailer, one instrument building to full orchestra, 72 BPM.

Built from: [naqashmunir21/awesome-suno-prompts](https://github.com/naqashmunir21/awesome-suno-prompts) (CC0); its paid packs and its prompts that name artists are left out.

### Real instruments from code

A bed played on real recorded instruments, written as notes, free: the samples are public-domain recordings, fetched only when used.

- **Odysseus first:** `compose.mjs make` writes the notes and `score.mid`. For real players, take the MIDI to one of these, each installed only with the maker's yes:
  - **XSXB-Band** (sparklecatta-lang/XSXB-Band, MIT; Node 22): a score of tracks and notes rendered headless to `mix.wav` and stems. It fetches each instrument it plays, about 1.5 GB if every instrument is used, all CC0 except its amp models (GPL-3.0, leave them off).
  - **real-music** (wish-motion/skills, MIT; Python): harp, marimba, cello, piano and music box from the CC0 VCSL and VSCO-2-CE sets, with a hall and a "promo drop" (everything stops on one beat, the reverb hangs). The smallest useful set is harp, marimba and cello sustain, about 175 MB.
- **What carries over:** pick the nearest recorded note, resample it to pitch, trim the silence before the attack, a few ms of human timing, then a hall. The bed goes under the voice with `mix.mjs` like any other.

### Effects made full: layers, takes and loops

A recording alone sounds thin and a stamped sound sounds cheap. `scripts/sfxlayer.mjs` does the three fixes sound designers make, with ffmpeg only.

- `sfxlayer.mjs hit body.wav full.wav [--click]` stacks the recording (the body) on a low thump 12 dB under it, an optional 3 ms click laid right on the start (never a click then silence) and a short room tail.
- `sfxlayer.mjs vary hit.wav takes/ --n 3` makes takes 20 to 40 cents apart for a cue heard more than once.
- `sfxlayer.mjs loop rain.wav rain-loop.wav --seconds 8` makes a bed with no seam: two parts of the recording crossfaded on an equal-power curve, end into start.
- Material is in the decay: wood dies fast, glass rings, steel rings longest. Loudness by kind: interface sounds about -20 LUFS, hits -15, explosions -14.

Built from: [owoevan-dev/sfx-skill](https://github.com/owoevan-dev/sfx-skill) (MIT), the layer rules; ideas only from [maximilianfeix/plinkfx](https://github.com/maximilianfeix/plinkfx) (MIT code, CC0 sounds), its recipes and loudness per kind; [wish-motion/skills](https://github.com/wish-motion/skills) and [sparklecatta-lang/XSXB-Band](https://github.com/sparklecatta-lang/XSXB-Band) (MIT), real-instrument beds.

Built from: [bitwize-music-studio/claude-ai-music-skills](https://github.com/bitwize-music-studio/claude-ai-music-skills) (CC0), [Vocaler-AI/music-skills](https://github.com/Vocaler-AI/music-skills) (MIT); ideas only: [mttkllr/suno-field-guide](https://github.com/mttkllr/suno-field-guide) (no clear licence).

### Where it is allowed

| Source | Safe for | Watch out for |
|---|---|---|
| Your own music, or music made for you | Everything | Keep the contract |
| The platform's own library (YouTube Audio Library, Instagram and TikTok sound libraries) | That platform | Business accounts on Instagram and TikTok can only use the commercial library |
| Paid libraries (subscription) | Everything while you pay | Check the licence covers the platform and adverts |
| Trending songs inside Reels and TikTok | That post on that app only | Cannot be used in YouTube videos or adverts |
| Music you found online | Nothing | Copyright claims, muted videos, strikes |

An AI music generator: read its terms. Some give you the rights, some do not, and some songs come out close to real ones.

### A song that is the film (music videos)

From scenario-labs/skills (MIT).

- Measure the tempo yourself with `beats.mjs`. A label can be wrong: one "130 BPM" track measured 98, because the drums ran at double time.
- For sung words, split out the vocal first, then time the words on the vocal alone. Run it twice, once plain and once with the lyric words as hints, then fix by hand. A held note pulls the next word early. Move any start that sits in silence (0.1 s or more) to where the voice really begins.
- Song models mangle names. Spell a hard name the way it sounds in the sung sheet, and keep the real spelling in the captions.
- A song model treats length as a hint: 2:00 asked can come back as 3:04. Read the real length with ffprobe before you plan cuts.
- Cut a song between downbeats. Trim inside the filter, then fade (0.02 s in, 0.6 s out). An output-side seek can leave a silent file.
- Edit audio in WAV, never mp3 (mp3 adds a delay at the start). Make the smallest edit, with 10 to 30 ms crossfades, and match the level locally. Give a lip-sync model vocal slices of 9.9 s or less.
- The final mix still meets −14 LUFS and −1 dBTP (`mix.mjs --check`).

### Mixing music under a voice

- **16 to 20 dB under the voice** while someone speaks; up between lines. `mix.mjs` dips it automatically (`--duck 10` is the default, more for busy music).
- Fade in over half a second, never a hard start unless it is a hit.
- End the music on the end of a phrase, not in the middle of a bar.

### Song sections and cutting to the beat

- **Sections:** `node scripts/beats.mjs song.mp3 --sections` marks the intro, verse, chorus (or drop) and outro from each bar's loudness and colour, and draws an energy line per bar. Land the film's peak on the chorus or the drop; keep the hook out of a quiet intro. `--json beats.json` keeps the sections and the energy for the edit.
- **Cut on the beat:** `node scripts/beats.mjs cut song.wav clips/ --every 4 --out cut.mp4` cuts the clips every 4 beats (`--every 2` for a fast montage, 8 for a calm one), the stillest clips on the quiet parts and the most moving on the loudest, and lays the song under it. It is a first cut: watch it once, since a cut on the beat that lands on the wrong action is still wrong.

Built from: [chosuicide/beatscope](https://github.com/chosuicide/beatscope), [JohnBreault/xlights-mcp-server](https://github.com/JohnBreault/xlights-mcp-server) and [ZiadAbdelkarim/beat-synced-edit](https://github.com/ZiadAbdelkarim/beat-synced-edit) (MIT); ideas only: [dennisvdang/chorus-detection](https://github.com/dennisvdang/chorus-detection) and [gustavomenani/editing-gameplay-montages](https://github.com/gustavomenani/editing-gameplay-montages) (no clear licence).

**When the film is locked to a voice,** the cuts cannot move to the music, so the music moves to the cuts: `beats.mjs fit song.wav --cuts 3.2,7.5,11.9` checks the beat on the kick drum and says where in the song to start, with how far each cut then sits from a beat.

## 4. Effects, foley and ambience

### Effects

- **One sound per real event:** a swipe, an impact, a pop as a word lands; a cut with no event under it gets no sound.
- **Whoosh only for real fast movement** of the camera or a thing. A whoosh on every slide is the first sign of a cheap edit.
- **Layer an impact:** a low thump, a mid hit, a high click. Three quiet sounds beat one loud one.
- **Land it a frame early.** Sound that arrives with or just before the picture feels right; late sound feels broken.
- Rise (a short swell) before a reveal, then cut it to silence on the reveal.

### A cleared library, already here

`vendor/sound-effects` holds 109 recorded effects (whooshes, clicks, pops, risers, impacts, transitions, dings, glitches, typing, room tone), every one CC0, so nothing is owed and nothing has to be cleared. `sounddesign.mjs bind spots.json --library vendor/sound-effects` finds each cue's file and places its hit, not its start, on the moment. A cue it has nothing for is made in code (`foley.mjs`) or recorded; never filled with a near miss.

### Foley

Record it yourself: steps on the same floor as the picture, a jacket rubbed near the microphone, a cup set down. Real foley is what makes code animation or AI video feel physical.

### Ambience

- Every place has a sound: a room hum, birds, traffic, the sea. Put one under each scene, quietly.
- Change it when the place changes; it tells the viewer you moved before the picture does.
- Room tone fills every gap in the voice track, so the silence never sounds like a dropout.

### Paper and card sounds

From papercraft (MIT). Tuned by ear in a shipped paper game over four rounds; every round asked for less.

- **Soft, dry, low, quiet, sparse.** Music leads; paper punctuates. One sound per gesture, then silence.
- **Made from noise, not tones or samples.** Fibre crackle (sub-millisecond grains), a short band-passed ring, a brush bed, a tick on rising and a pat on landing. Oscillators sound like toys; samples repeat.
- **Approved levels against the first build:** flap gain 0.13 (−15 dB); band limit 1.62 kHz (crisp 2.6, soft 1.38); pitch 0.45 to 0.74 (about 9.5 semitones down); footsteps 16 dB under the flaps.
- **Spacing.** Group a piece's fold events within 0.5 s and voice one. About 0.55 s between flaps (0.35 to 0.75 s with jitter), so at most about 2 a second. Nearest and largest win; drop the rest.
- **Under music.** Paper peaks 16 to 20 dB below the music's peak (18 is the default). At least 80 % of its energy sits under 1.5 kHz. Paper without music is never normalised.
- **Room.** A 50 ms "book on a small table" reflection, not a reverb wash. No compressor: it flattens the 2 to 4 ms onset.
- **Rewards.** A pickup gets one quiet note that belongs to the chord playing now, not a new effect.

### Effects that stay out of the way

- Keep the bed and the effects apart: low-pass the music around 4 kHz and high-pass effects around 800 Hz.
- Calm films carry 0 to 3 effects per 10 s, busy ones 6 to 9; then cut a third to a half of the first cue list. No more than two effects at once; leave 0.2 s of quiet before a logo hit.
- Effects stay under half a second and at least 0.2 s apart; impacts land 1 to 2 frames after contact. (A whoosh into a cut still follows `guides/numbers.md`: it starts 0.2 to 0.6 s before.)
- Rank the cues: clicks, typing, focus changes and logos first; entrances, exits, success and scene changes next; hovers, ticks and ambience last.
- Match the sound to the material on screen: paper looks get wood and soft sounds, dark tech gets metal, hand-drawn gets cartoon. A film under 10 s usually needs no music.
- Sync a sound to the moment the viewer feels (contact, settle), not the frame the code starts the animation.
- Let one continuous stretch of the music run across cuts; cut inside the music only at a chapter change or a deliberate stop, and on a phrase.
- An effect prompt describes the physical event, then the style, then what to leave out ("no reverb").

From huashu-design (MIT); from OpenMotion (Apache-2.0)

### Cue names that resolve

Every cue in the plan names a sound the library really has. A name the library does not know stops the build; it is never filled with a silent default or a random file. One kit we studied had 21 of its 100 styles calling a music bed that did not exist, and about 80 cues falling back to the same stamp sound: the films played, and sounded like nobody chose.

- `sounddesign.mjs bind sound/spots.json --library <folder>` finds each cue's file (its catalog if it has one, else the file names), writes "no match" for a cue it cannot place, and stores the file, its fingerprint, licence and credit with the cue.
- `sounddesign.mjs check` then fails while any cue has no file. Rename the cue to what the library has, add a file, or make the sound.
- `sounddesign.mjs verify sound/spots.json film.mp4` hears every bound hit in the final mix within 2 frames of its time.

From explainer-video (MIT).

### Foley from words

The free first choice for a cue with no file. earshot (Leonxlnx/earshot, MIT) reads a cue's words ("a heavy wooden door slams in a stone hall") and renders a fresh take from CC0 and public-domain recordings kept as numbers: no AI model, offline, free for any use with no credit.

1. Install once, only with the maker's yes (Python 3.12, about 350 MB with its libraries): `uv tool install --python 3.12 "earshot @ git+https://github.com/Leonxlnx/earshot"`.
2. `node scripts/sounddesign.mjs make sound/spots.json --project <folder>` renders every unbound cue into `assets/sounds/earshot/` with a catalog and a CC0 row on rights.md. Cues with the same words get different takes, so no stamp repeats.
3. A cue earshot has no sound for, or whose take fails the check below, is left for `find` (Openverse) or the maker's library. Then `bind --library assets/sounds/earshot`.

**Free libraries, fetched when needed.** `node scripts/sounddesign.mjs kit get sfx-kit` downloads wyzowl/sfx-kit (320 effects in 28 kinds, CC0, about 55 MB) into the brain (`~/.odysseus/sounds/`) once and writes its catalog; `kit get plinkfx` does the same for 303 game and interface sounds. Then `bind --library ~/.odysseus/sounds/sfx-kit`: each sfx-kit sound carries its own sync point (the frame its moment lands), which bind uses instead of guessing. Neither is ever bundled with Odysseus. soundza/soundkit's 250 CC0 recordings come one file at a time from soundza.com, only with the maker's yes.

**Every effect file is checked** (`node scripts/sfxcheck.mjs <file or folder> [--hit]`, from earshot's model-free check): silent; a loud first or last sample (a click at the cut); clipping; DC offset; a gap of digital silence inside the sound; a cut tail (still dying away when it stops); a lone click. With `--hit`, impacts also fail a build-up over 100 ms or a second attack stacked on the first. `make` runs it on every take; run it on any downloaded or recorded effect too.

### Free effects before paid ones

Look here before you generate or buy a sound. Licences change and differ from file to file: read the licence on the page of each sound you use, and write it in `facts.md` beside the file name.

| Where | What it is good for | The licence to check |
|---|---|---|
| `scripts/sound.mjs` (this skill) | Pops, whooshes, hits, thuds, wind, scratches and a made score, drawn in code from the film's own cue list | Yours: made on your computer |
| Your own recording | Foley, rooms, streets, weather: the most real and the most yours | Yours. Ask before recording people |
| Freesound (freesound.org) | The biggest free library: almost any real-world sound, recorded by its users | Per file: CC0 (no credit), CC BY (credit the maker) or CC BY-NC (not for monetised videos) |
| Pixabay sound effects | Clean everyday effects and short ambiences | Pixabay's own content licence; read it for each use |
| Openverse (openverse.org) | One search across millions of openly licensed images and sounds, with a public API (api.openverse.org) | Per file, shown on each result: CC0, CC BY, BY-SA or NC; keep the credit line it gives |
| Mixkit sound effects | Short game, interface and transition sounds | Mixkit's free licence |
| YouTube Audio Library | Effects and music cleared for YouTube videos | Some tracks need a credit line; meant for YouTube |
| Sonniss GDC bundles | Large professional packs released free each year | Royalty-free for commercial use; read the pack's licence |
| Kenney audio packs | Interface, impact and game sounds | CC0 |
| BBC Sound Effects archive | Decades of real recordings: places, machines, history | Personal, educational and research use only, unless you buy a licence: not for a monetised channel |

Generate an effect only when none of these has it, and price it first (a single generated effect can cost as much as a whole minute of voice). Most stories need a few exact sounds, such as a tank groaning or rivets popping, and many quiet common ones that are free.

### A map explainer's bed and cues

From the free finn-vox-maps kit (no author or licence stated, so ideas and numbers only, in our own words).

- **Voice polish before the mix:** atempo 1.12 to 1.15 (only if the read is slow), high-pass 75 Hz, +2.2 dB at 3.2 kHz (Q 1.2), compressor −18 dB at 2.5:1 with a 10 ms attack and 120 ms release. Then mix to −14 LUFS as usual.
- **Bed:** 102 bpm, a new chord every 4 beats: D3 A3 C4 E4, then Bb2 F3 A3 D4, then C3 G3 C4 E4, then A2 E3 A3 C4. Each chord has a bass note an octave below, a soft pluck on the off-beats and a tick on every beat (2,600 Hz on the beat, 3,400 Hz off it). Fade in over 0.5 s and out over 1.2 s, 16 to 20 dB under the voice.
- **Cues:** a paper flip (0.22 s) on each map cut and a high tick (1,700 Hz) on each pin. One sub-boom only, on the closing number: a sweep from 104 to 36 Hz over 1.8 s. In `sound.mjs` terms: scratch or pop for the flip, pop for the pin, thud for the boom.

### Asking a tool for sound or music

From scenario-labs/skills (MIT). State the price before each paid generation.

- **An effect:** name the source, the material, the action and the space, then what to leave out ("no music, no reverb"). One event per clip. Use physical words (hollow, muffled, punchy), not moods. Make variations as separate runs.
- **A music bed:** give the genre, mood, tempo and instruments. Use the tool's own tempo and key fields when it has them. A bed comes back at its own length (10 s asked, 19 s back), so ask for a few seconds more and trim. Start it in a part with energy. Shift it so its lift lands within 0.3 s of the payoff, and end it on a bar. Each hit's peak should sit at least 4 dB over the music's peak in the same 50 ms.
- **A song:** the style goes in the style field and the words in the lyric field, never mixed. Section tags go on their own line: [Intro], [Verse], [Chorus], [Bridge], [Inst], [Outro]. Two to four lines per section; a blank line is a pause; performance cues go in brackets. End on [Outro] so the song resolves. Use the tool's instrumental switch, not "no vocals" in the prompt.
- **Voice tags:** each tool reads its own spelling ([whispers], <sigh>, (sighs)), and some read none. A wrong tag is spoken aloud. Never write "say this angrily" in the text. A tag is a request: listen to the take.
- **Takes:** the same seed and settings give the same take; change the seed for a new one. At most two speakers per take.
- **Video-to-sound tools:** the picture sets the timing. A music pass that keeps only speech also wipes the foley and the ambience. Make the effects and the music as separate tracks and mix them yourself.
- **Dubbing** replaces the sound, not the lips. Give it the names that must not change. The free local way: `guides/dub.md`.
- **Sample rate:** keep every file at 48 kHz. One master came out at 44.1 kHz, and a 192 kHz source made a 96 kHz one.
- **Thunder arrives late.** Delay = distance ÷ 343 m/s: a strike 1.5 km away is heard 4.4 s after the flash, at 7.5 km 22 s after. Far thunder is quieter and duller: low-pass about 7 kHz at 1.5 km, falling to about 350 Hz by 9 km (7000 × e^(−(distance − 1500) ÷ 2500)). A flash is 1 to 4 pulses of 50 to 170 ms, 60 to 280 ms apart (the three-flashes-a-second rule still wins). In heavy rain, a strike every 9 to 31 s is plenty.
- **Inside a car,** low-pass the whole outside world; rain on the roof and the engine are their own layer, unfiltered.
- **Every steady source sits in its place:** a sign's hum, a gutter, a shop doorway, a vending machine. Only the nearest few play, within about 20 m. Crowd murmur low-passed near 4 kHz; footsteps, splashes and sirens get a little room (10 to 55 % reverb send). Pausing ducks everything to about 60 %. (These three from cybercity, no licence stated, so ideas and numbers only.)

## Sound design: as important as the mix

The mix makes the sound clean and loud. Sound design makes it tell the story. Play a film with only its music, then with only its sound design: both work, together they are a different film. Plan it before mixing, and measure it after.

```
node scripts/sounddesign.mjs spot order.json --palette "gritty bass hits, glitch whooshes" --out sound/spots.md
node scripts/sounddesign.mjs check sound/spots.json film.mp4 --voice voice.wav --music music-as-mixed.wav
```

The spotting sheet comes from the pins. Every action heard, every place heard, every fast move with its whoosh, every reveal with its rise and the silence after. The check measures the film: planned sounds heard within 2 frames (90 %), impacts layered across low, mid and high (60 %), no sample repeated unchanged more than 3 times, sounds panned to their side (70 %), planned silences dropping 10 dB, the voice's pocket in the music (3 dB in 1 to 4 kHz), and the music ending on a tail. The sound stage will not finish without the sheet.

- **Layer by frequency.** A big move or impact is three or more quiet sounds: a low thump under 150 Hz, a mid body, a high crack. One deeper whoosh still lacks weight; a stack has it.
- **3 to 5 layers a shot.** The place (ambience), the action, an accent, a sound for what is not seen (a siren, radio chatter, a gun loading off screen), and the body close up (breathing inside a helmet, though no one could hear it from there). They tell a fuller story than the picture.
- **Sound for what the cut hides.** A punch we never see, heard on the cut, sells the transition. A car heard before it enters the frame pulls the eye into the next shot (a pre-lap); the new place's ambience starts 0.5 s before its cut.
- **One palette per video.** Take every effect from one family that fits the look: gritty bass hits for sport, clean bells for corporate, glitch for tech. Random sounds from mixed packs sound like nobody chose.
- **Emotional realism (a choice, not the default).** Swap the literal sounds for one family that says how it feels: coffee grounds as cracking icebergs, a pour as an ocean wave. Say it in the sheet (--realism emotional:"nature sounds").
- **Invent the impossible.** Things that make no real sound get two real sounds layered and shaped: an exploding strawberry is a man chewing plus bones breaking, both low-passed, for wet and mushy. A pool-ball hit made powerful is three impacts with a riser.
- **Shape with filters.** Low-pass for underwater, far away or muffled; high-pass for small and thin; an EQ dip in the mids for hollow. No riser? Reverse an impact.
- **Pan with the picture.** A thing on the right is heard on the right; a bird crossing left to right moves left to right. Keep one layer centred for weight. Check on headphones too.
- **Carve the voice's pocket.** Do not only turn the music down under the voice: cut a dip in its mids (1 to 4 kHz, a dynamic EQ keyed to the voice) so the voice sits in it.
- **Music in and out like a trailer.** In: the song's first beat reversed (or its tail reversed) as a riser, with a swell or a suck-back under it. Out: cut before the next beat, put a large-hall reverb on the last one so it rings, and an impact under it. Never a song that stops like slammed brakes.

### Sound script: cause, place, reason

Write the sound plan beat by beat before fetching a single sound. A sound picked from a library before its reason is written is a sound nobody chose.

```
node scripts/sounddesign.mjs script order.json --text script.txt --out sound/script.md
```

- **A bed per scene.** One quiet bed under each scene (room tone, street, wind, a machine). It changes only when the place, the time of day or a machine changes, never at every cut.
- **Every cue says four things.** The cause (what made it), the place (near, far, behind a wall, through a phone), the material (wood, metal, glass, cloth, water, body) and why it is there. Times stay "pending alignment" until the real voice is lined up; then run it again.
- **Three jobs.** A cue tells the place (where are we), the contact (what touched what) or the feeling (how it should land). If it does none, cut it.
- **Contact, body, tail.** A hit is the contact, then the body of the sound, then its tail. Line up the hit inside the file with the contact on screen, not the start of the file: `sounddesign.mjs bind` measures where the hit starts in each file and places it that much earlier.
- **A returning sound keeps its voice.** The same door, machine or character's sound comes back from the same family, pitched or trimmed, never a new sample each time.
- **Priority.** Each cue is front, support or back. Front ducks support, support ducks back; the voice ducks everything.
- **Save the biggest hits** for 2 or 3 earned moments. A film that booms on every cut has no peaks.
- **An AUDIO CUT is written like a cue.** Say which layers stop, what stays (often only the room tone or one held note), how long the silence lasts and what brings the sound back. In spots.json: kind "silence", with t, dur, why and back. `sounddesign.mjs check` fails a gap of 2.5 s or more that has neither music nor a planned silence.

**A palette per genre** (one line each, then stay in it):

- **Comedy:** dry, close, cartoon timing; pops and boings on the beat, real sounds a little too loud.
- **Warm:** soft room tone, wood, cloth, light bells, nothing harsh.
- **Science and business:** clean clicks, soft whooshes, gentle ticks under numbers, a tidy bed.
- **Sci-fi:** synthetic hums, servo moves, filtered air, glitch accents.
- **History:** paper, quill, stone, distant crowds, period instruments, no modern interface sounds.
- **Suspense:** low drones, sparse ticks, held breath, long silences before the hit.
- **Product ads:** the product's own click, a hand on a surface, the material it is made of; no trailer booms.

### When the sound feels thin

Do not add more sounds first. Find the fault:

1. List what you actually hear in the export, layer by layer.
2. Solo each layer (voice, bed, effects, music) and play it against the picture.
3. Name the fault, from this list only: the wrong source, a weak contact, masked by the voice, the wrong distance, a gap between cause and result, the same sample repeated, or no quiet before the loud moment.
4. Fix only those. Then compare the old and new mix at matched loudness, never louder against quieter.
5. Never peak-normalise each cue: it makes every sound as loud as every other and flattens the mix.

From stickman-video-director (MIT).

## 5. The mix and loudness

### Levels

| What | Where it sits |
|---|---|
| Voice peaks | Around -6 to -10 dBFS before the final loudness step |
| Music under voice | 16 to 20 dB below the voice, never closer than 16 (`voiceclear.mjs`) |
| Effects | Peaks under the voice: impacts 8 dB, whooshes 12, clicks and foley 14; one joke hit may come within 3. `soundcheck.mjs --effects effects.wav --against voice.wav` refuses one that shouts or cannot be heard |
| Ambience | 25 to 30 dB below the voice |

### Loudness per platform

Platforms turn every video to the same loudness. Too loud and they turn it down, squashing your peaks; too quiet and most do not turn it up enough.

| Platform | Integrated loudness | True peak |
|---|---|---|
| YouTube, Shorts | -14 LUFS | -1 dBTP |
| Instagram, Facebook, TikTok | about -14 LUFS | -1 dBTP |
| Podcasts | -16 LUFS | -1 dBTP |
| TV (EBU R128) | -23 LUFS | -1 dBTP |
| Cinema | about -24 LUFS dialogue | -2 dBTP |

`mix.mjs` sets this in two passes. `--check` measures a finished file and lists problems: too loud or quiet, peaks over the limit, too squashed or too uneven, silence at the start, long dead gaps.

TV apps and streaming ads (CTV) are a separate audio pass: −24 LKFS ±2, true peak −2 dBTP. The picture must be at least 1920x1080 at a constant frame rate. Social and web stay at −14 LUFS and −1 dBTP. (From scenario-labs/skills, MIT.)

### Listen three ways

1. **Phone speaker:** can you hear every word? Bass disappears here.
2. **Cheap earbuds:** is anything harsh or too loud?
3. **Good headphones:** clicks, hum, cut breaths, music edits.

Then watch once with the sound **off**: many people do. The captions and pictures must still tell the story.

To compare two mixes, match their loudness first, play them one after the other from the same spot, and keep the original untouched: the louder one always seems better. Waveforms that line up prove timing, not feeling; if nobody has listened, write "not listened". From OpenMotion (Apache-2.0)

## A sound placed around the head

For viewers on headphones a sound can sit to one side, behind, or cross the head: a step behind the viewer, a whisper at one ear. `node scripts/foley.mjs place step.wav --az 110 --dist 2 --out placed.wav` (0 ahead, 90 right, -90 left, 180 behind; `--to` moves it there over its length). The far ear gets it up to 0.66 ms later, up to 8 dB quieter and duller, and distance halves the level each time it doubles.

- It takes a 16-bit 44.1 kHz WAV; the command prints the ffmpeg line that makes one.
- It reads as left, right and far. Up and down, and front against behind, need measured head data this does not have: say so if a scene depends on it.
- On a phone speaker it is only a pan. Check the mix in mono too, and never place the voice that carries the story.

Built from: the idea of [nicross/syngen](https://github.com/nicross/syngen) (Unlicense); written fresh.

## Against a reference track

"Make it sound like that film" becomes numbers: `node scripts/soundcheck.mjs film.mp4 --like reference.wav` compares how the sound is shared between six bands (sub, bass, low mids, mids, presence, air) with the overall level taken out, and refuses a band more than 6 dB from the reference with the way to move it (`--tilt` sets the limit).

- The reference is only measured, never copied or used in the film. Pick one of the same kind: a voiced explainer against a voiced explainer.
- A boomy room, a thin phone recording and a dull voice all show as one band out of line. Fix it in the mix (an EQ move on that band), then run the plain `soundcheck.mjs` again.
- Which sounds hide the voice is a different check: `voiceclear.mjs` measures the music against the voice.

Idea: [fadelabs/phantom](https://github.com/fadelabs/phantom) (licence unclear: nothing of it is used).

## Sound per platform

| Platform | What matters most |
|---|---|
| YouTube long | Clear voice for minutes on end; music that changes per section; no ear fatigue |
| Shorts, Reels, TikTok | Sound from frame one; the hook said in the first second; captions on screen because many watch muted; a sound that loops cleanly if the video loops |
| Reels and TikTok trends | A trending sound can help reach, but only if it fits; your own voice over it beats lip-syncing someone else |
| Facebook | Most watch muted in the feed: captions are not optional |
| Podcasts and talking heads | The voice is the product: room, microphone, compression, -16 LUFS |

## No slop in sound

- No epic trailer drums under a calm explainer. Match the music to the feeling, not to "make it exciting".
- No whoosh, ding, pop and riser on every cut. One sound per event.
- No music louder than the voice. No singing under narration.
- No flat AI voice reading for ten minutes with no pauses, no stress and no point of view.
- No over-cleaned voice that sounds underwater. No total silence between lines.
- No sound effects from the same free pack everyone uses, unchanged: layer, pitch and trim them.
- No song you do not have the rights to.

## Check before you post

1. Every word is clear on a phone speaker.
2. The first sound starts on the first frame.
3. Music dips under every line and breathes in the gaps.
4. Every effect is tied to something on screen.
5. `node scripts/mix.mjs --check film.mp4 --for <platform>` shows no problems.
6. The music and effects are yours, licensed, or from the platform's library for that platform.

## Levels

**First video.** Phone close to your mouth in a soft room, ten seconds of room tone, one song from the platform library, `mix.mjs` to mix and check. Listen on a phone.

**Getting good.** A real microphone (a clip-on or a small USB one), takes chosen line by line, music changed per section and cut on beats with `beats.mjs`, layered impacts, room tone under every gap, J and L cuts in dialogue.

**Pro.** Recorded foley, ambience per place, a full voice chain by ear, music written or edited to the cut, stems kept apart (voice, music, effects) so you can make versions for other languages and platforms, and a loudness check of every export.
