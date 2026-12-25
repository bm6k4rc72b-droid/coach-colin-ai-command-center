# The voice of the video

**Use it for** the narration and the characters' voices of any video: picking a free voice model that fits the maker's machine and language, reading the script line by line, saying one sentence again without redoing the rest, picking the best take by measuring, copying a voice only with that person's yes, keeping each character's voice across episodes, and finding who speaks when in a recording. Everything here runs on the maker's own machine and costs nothing. A finished film in another language is `guides/dub.md`; the mouth on screen is `guides/talking-head-ai.md`.

Ask the maker which voice, every time: the computer's voice, Kokoro, a local model below, their own recording, or a paid tool they have (ElevenLabs, Fish). Never pick it for them.

<!-- contents -->
**Contents:** Pick the voice · Hear them side by side · Read the narration · Pick the best take · Copy a voice · Your own voice, free · Several characters · A paid voice tool · Who speaks when · Words, mouths and faces from the voice · Next to the voice
<!-- /contents -->

## Pick the voice

`node scripts/voice.mjs engines` lists the free voice models with their licence, what they run on, whether they need Python, and a command to start from. Narrow it down:

- `--lang ar` for a language (Arabic, 92 African languages, Korean, Japanese and others each have their own model)
- `--clone yes` to copy a voice from a sample, `--design yes` to describe a new voice in words
- `--dialogue yes` for two or more speakers in one go, `--timed yes` for a read that is told how long to take
- `--python no` for the ones with no Python, `--on cpu|mac|windows` for what the machine has

Set the one picked as `ODYSSEUS_VOICE_CMD`, a JSON list with `{textfile}` (or `{text}`) and `{out}`; `{lang}`, `{voice}`, `{ref}`, `{seconds}` and `{seed}` are filled in when the model takes them. A model with no plain command line gets a small wrapper script that reads the text file and writes the wav. Nothing is installed without the maker's yes, and the model weights' own licence is read before money is made from the video: some are research-only.

Edge's neural voices (edge-tts, lobe-tts) are free and natural with no key, but they need the internet and their terms for commercial use are unclear. Say so and let the maker decide.

Built from: [OpenBMB/VoxCPM](https://github.com/OpenBMB/VoxCPM) (Apache-2.0), voice design and cloning in 30 languages; [alexturkey/voxcpm2-turkce-ses-tasarimi](https://github.com/alexturkey/voxcpm2-turkce-ses-tasarimi) (Apache-2.0); [nyosegawa/speech.cpp](https://github.com/nyosegawa/speech.cpp) (MIT); [gabriele-mastrapasqua/qwen3-tts](https://github.com/gabriele-mastrapasqua/qwen3-tts) (MIT); [elbruno/ElBruno.QwenTTS](https://github.com/elbruno/ElBruno.QwenTTS) (MIT); [NanmiCoder/creator-pipeline](https://github.com/NanmiCoder/creator-pipeline) (MIT); [bilibili/GPT-SoVITS](https://github.com/bilibili/GPT-SoVITS) (MIT); [KakaruHayate/gsv.cpp](https://github.com/KakaruHayate/gsv.cpp) (MIT); [chinokikiss/GSV-TTS-Lite](https://github.com/chinokikiss/GSV-TTS-Lite) (MIT); [High-Logic/Genie-TTS](https://github.com/High-Logic/Genie-TTS) (MIT); [Turing-Mirror/GPT-SoVITS-Fabric](https://github.com/Turing-Mirror/GPT-SoVITS-Fabric); [OpenMOSS/MOSS-TTS-Nano](https://github.com/OpenMOSS/MOSS-TTS-Nano) (Apache-2.0); [OpenMOSS/MOSS-TTS](https://github.com/OpenMOSS/MOSS-TTS) (Apache-2.0); [inclusionAI/Ming-3.0-tts](https://github.com/inclusionAI/Ming-3.0-tts) (MIT), acting directions; [Zyphra/ZONOS3-Mini](https://github.com/Zyphra/ZONOS3-Mini) (MIT); [manascb1344/zonos-api](https://github.com/manascb1344/zonos-api) (Apache-2.0); [resemble-ai/chatterbox](https://github.com/resemble-ai/chatterbox) (MIT); [netease-youdao/EmotiVoice](https://github.com/netease-youdao/EmotiVoice) (Apache-2.0); [herimor/voxtream](https://github.com/herimor/voxtream) (Apache-2.0); [HoppouAI/Breeze-TTS-2.cpp](https://github.com/HoppouAI/Breeze-TTS-2.cpp) (Apache-2.0); [Blackwood416/AstraTTS](https://github.com/Blackwood416/AstraTTS) (MIT); [0xShug0/audio.cpp](https://github.com/0xShug0/audio.cpp); [Dicklesworthstone/franken_tts](https://github.com/Dicklesworthstone/franken_tts), no Python or GPU; [Hiruynk/AnifLive-TTS](https://github.com/Hiruynk/AnifLive-TTS), TensorRT speed; [tetsuo-ai/voice_clone_lab](https://github.com/tetsuo-ai/voice_clone_lab) (Apache-2.0); [jceronch1/Clonar-voz](https://github.com/jceronch1/Clonar-voz); [Suraj64x/VoiceBird](https://github.com/Suraj64x/VoiceBird); [Jane-xiaoer/paper-collage-ad-codex](https://github.com/Jane-xiaoer/paper-collage-ad-codex) (MIT), IndexTTS-2 for the maker's own voice; [vatavale/folivox](https://github.com/vatavale/folivox) (Apache-2.0); [izwi-ai/izwi](https://github.com/izwi-ai/izwi) (Apache-2.0); [kadirnar/voicehub](https://github.com/kadirnar/voicehub) (Apache-2.0); [timoncool/speech-studio](https://github.com/timoncool/speech-studio); [Saganaki22/Higgs-Audio-v3-Studio](https://github.com/Saganaki22/Higgs-Audio-v3-Studio); [EvilFreelancer/docker-fish-speech-server](https://github.com/EvilFreelancer/docker-fish-speech-server) (MIT); [appautomaton/mlx-speech](https://github.com/appautomaton/mlx-speech) (MIT); [PowerBeef/Vocello](https://github.com/PowerBeef/Vocello) (MIT); [IAHispano/Applio](https://github.com/IAHispano/Applio) (MIT), voice conversion; [sahilmahendrakar/paradee](https://github.com/sahilmahendrakar/paradee) (Apache-2.0); [ayutaz/piper-plus](https://github.com/ayutaz/piper-plus) (MIT); [k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache-2.0); [rany2/edge-tts](https://github.com/rany2/edge-tts); [andresayac/edge-tts](https://github.com/andresayac/edge-tts) (GPL-3.0, ideas only); [lobehub/lobe-tts](https://github.com/lobehub/lobe-tts) (MIT); [nipponjo/tts_arabic](https://github.com/nipponjo/tts_arabic) (MIT); [AfriSpeech/africa-tts](https://github.com/AfriSpeech/africa-tts) (MIT); [Aivis-Project/AivisSpeech](https://github.com/Aivis-Project/AivisSpeech) (LGPL-3.0); [anhnh2002/XTTSv2-Finetuning-for-New-Languages](https://github.com/anhnh2002/XTTSv2-Finetuning-for-New-Languages), a language no model speaks yet; [dectalk/dectalk](https://github.com/dectalk/dectalk), the retro robot voice; [wildminder/awesome-ai-voice](https://github.com/wildminder/awesome-ai-voice) (MIT), the checked shortlist; [jakemanger/whatmodel](https://github.com/jakemanger/whatmodel) (MIT), keeping the list current.

## Hear them side by side

The maker picks the voice by ear, never from a name. `node scripts/voice.mjs audition "One line of the script" --voices alloy,ash,coral --tones "calm|warm, slow" --out audition` (the model's own voice names: a recording is never auditioned, a copied voice goes through its person's yes) reads the one line in every voice and tone (12 at most) and writes `audition.html`: the reads lettered A, B, C in a shuffled order, the names hidden until the maker asks, each one levelled to the same loudness so the loudest does not win. Several models at once: `ODYSSEUS_VOICE_CMDS` as for `compare`. Tones need `{tone}` in the voice command (OpenAI's voice takes them). Nothing is chosen until the maker says a letter; then `node scripts/voice.mjs choose <project> --audition audition --pick C [--who Ana]` writes that voice (and tone) into `voices.json` with "picked by the maker". A paid model is charged for every read: quote the count first.

Built from: openai.fm, one line in many voices and moods side by side; [MbBrainz/ttslab](https://github.com/MbBrainz/ttslab) (MIT).

## Read the narration

1. Direct the lines: `node scripts/direct.mjs sheet script.txt --out voice-direction.md`, then `check` (pace, the stressed word, the pause before, the feeling).
2. `node scripts/voice.mjs narrate <project> --takes 2` reads every `HEAR:` line of `script.txt` as its own clip, keeps every take, and joins them into `<project>/voice/narration.wav` with the pauses from the direction sheet and a short fade at every seam, at -16 LUFS. `voice/clips/review.html` has every take to listen to.
3. **Say one sentence again:** change its words in `script.txt` and run `narrate` again: only that line is made; the rest are kept and the narration is joined again without a click at the seam. To try a line again with the same words: `--only 4 --takes 3`. To go back to an earlier take: `dub.mjs pick <project>/voice/clips 4=2`, then `voice.mjs stitch <project>`.
4. A model that can be told how long to take (IndexTTS-2, T5Gemma-TTS: `voice.mjs engines --timed yes`) gets `{seconds}`, the slot planned for the line. A read that has to land on a cut is easier to make right than to speed up after.

Built from: [CommentOut64/neo-tts](https://github.com/CommentOut64/neo-tts) (Apache-2.0), one sentence redone and blended at the seams; [index-tts/index-tts](https://github.com/index-tts/index-tts), a set length per line; [Aratako/T5Gemma-TTS](https://github.com/Aratako/T5Gemma-TTS) (MIT); [Finrandojin/alexandria-audiobook](https://github.com/Finrandojin/alexandria-audiobook) (MIT), lines rendered and redone one at a time.

## Pick the best take

`node scripts/voice.mjs score <project>/voice/clips [--repick yes]` measures every take: its length, words a second (about 2.6 is a calm narrator), its peak (a clipped take is refused), long gaps inside the line, and a take that said nothing. With `--repick yes` the take with the fewest faults is used. Two numbers can be added by any local model the maker has: naturalness (`ODYSSEUS_VOICE_SCORE_CMD`, a predicted MOS like UTMOS, `{audio}` in, a number out) and likeness to the copied voice (`ODYSSEUS_VOICE_SIM_CMD`, `{audio}` and `{ref}`, with `--ref sample.wav`). The numbers help; the ear decides, and the maker hears the one used.

Before choosing a model at all: `ODYSSEUS_VOICE_CMDS='{"kokoro": [...], "piper": [...]}'` and `node scripts/voice.mjs compare "One line of the script"` reads the same line through each one and writes `compare.html`, with how long each took.

Built from: [Blinorot/utmos-pytorch](https://github.com/Blinorot/utmos-pytorch) (MIT), predicted naturalness; [Nanboy-Ronan/RVCBench](https://github.com/Nanboy-Ronan/RVCBench) (CC0-1.0), likeness to the reference; [syydaniel/kaikou](https://github.com/syydaniel/kaikou), the best of several takes per line; [MbBrainz/ttslab](https://github.com/MbBrainz/ttslab) (MIT), side by side; [coval-ai/benchmarks](https://github.com/coval-ai/benchmarks), measured accuracy and speed.

## Copy a voice

Only the maker's own voice, or a person who said yes in writing to that use (`guides/rights.md`, "People and voices"). The same check as a face (`lora.mjs` reads it for every gate): a row in `<project>/rights.md` with the person's name and, in Consent, their yes with its date: `yes, 2026-12-01`, `Yes, signed on 2026-12-01`, `Yes, emailed 2026-12-01`, `Yes - signed model release 1 Dec 2026` or `yes, until 2027-06-30`. A bare "yes" is a note to ask, not a record, and is refused. A yes that names only the face ("yes, face only", "yes, photos") does not cover the voice. Any word saying no ("not yet", "pending", "withdrawn", a date that has passed) is a no. "invented" is no answer for a recording: a sample is a real person's voice.

In `<project>/voices.json`, the speaker's sample: `{ "Ana": { "ref": "ana.wav" } }`; for the narrator, `{ "default": { "ref": "me.wav", "person": "Your Name" } }`. `narrate` refuses a sample without that row, every run, so a yes taken back stops the next read. A sample is 5 to 30 s of the person speaking alone, in a quiet room, at the energy the video needs.

A real person's voice is never made to say what they did not say, and the video is labelled as AI voice where the platform asks (`rights.mjs --disclose`).

Built from: [svayatta/pratidhvani](https://github.com/svayatta/pratidhvani) (Apache-2.0), consent records with the clone; [Zyphra/ZONOS3-Mini](https://github.com/Zyphra/ZONOS3-Mini) (MIT); [resemble-ai/chatterbox](https://github.com/resemble-ai/chatterbox) (MIT).

## Your own voice, free

`node scripts/voice.mjs clone <project> --person "Your Name" --sample me.wav [--gender F|M]` turns one clean recording (10 seconds at least; 1 to 3 minutes is better, one voice, no music) into a voice style for Supertonic 3, a small model that reads 31 languages fast on a CPU from Node. Their dated yes is checked first, and again on every narration that uses the style. Nothing is installed: it prints the steps (supertonic3-voice-clone, Python, 6 to 30 minutes of tuning on a GPU, slower on a CPU). With `ODYSSEUS_SUPERTONIC_CLONE_CMD` set to a command that runs it and copies the style to `{out}`, `--run yes` makes it and writes `voices.json` (`"clone": "supertonic"`). It keeps who the voice is better than how they act. Supertonic is archived (no more updates), and its model licence (OpenRAIL-M) asks for the person's permission, no deception, and saying the voice is AI.

Built from: [saurabhv749/supertonic3-voice-clone](https://github.com/saurabhv749/supertonic3-voice-clone) (MIT), a style tuned to one recording; [supertone-oss-archive/supertonic](https://github.com/supertone-oss-archive/supertonic) (MIT code, OpenRAIL-M model).

## Several characters

Write the speaker before the line: `HEAR: Ana: Wait for me!`. Each name gets its own entry in `voices.json` (`"voice"` for a fixed voice, `"ref"` for a copied one). `--show <name>` keeps the cast in the brain, so episode 7's Ana sounds like episode 1's without setting her again; the project's own `voices.json` wins when both say something. A two-person podcast or audio drama is the same script with two names; a model with `--dialogue yes` reads the turns together, with natural overlap.

A document or a set of links into a two-voice podcast: write the conversation first (`guides/talking-head-ai.md` for the shape), then `narrate` it with two speakers.

Built from: [dudarenok-maker/Castwright](https://github.com/dudarenok-maker/Castwright), one voice per character across episodes; [Finrandojin/alexandria-audiobook](https://github.com/Finrandojin/alexandria-audiobook) (MIT); [OpenMOSS/MOSS-TTSD](https://github.com/OpenMOSS/MOSS-TTSD) (Apache-2.0), dialogue with turn-taking; [JaySpiffy/draft-to-take](https://github.com/JaySpiffy/draft-to-take) (Apache-2.0), audio dramas with emotion; [fluxions-ai/vui](https://github.com/fluxions-ai/vui), conversational context; [mozilla-ai/document-to-podcast](https://github.com/mozilla-ai/document-to-podcast) (Apache-2.0); [synrise25/rss-pod](https://github.com/synrise25/rss-pod) (MIT); [timoncool/speech-studio](https://github.com/timoncool/speech-studio).

## A paid voice tool

When the maker picks ElevenLabs v3, `node scripts/voice.mjs tags voice-direction.md` turns the directions into its audio tags (`[whispers]`, `[deadpan]`, `[warmly]`). One tag a line at most, and tags on no more than a third of the lines: a tag on every line sounds acted. Feelings with no tag are left as plain reads and named. Quote the price before the read.

**OpenAI's voice, paid and opt-in.** `voice.mjs engines --paid yes` lists it; it is never offered unasked. Fixed voices (alloy, ash, coral, nova and others; it copies no one) told how to speak ("calm, warm, a little slow") by gpt-4o-mini-tts. The text goes to OpenAI.
1. `node scripts/voice.mjs openai quote <project>` prices the whole script (by the minute for gpt-4o-mini-tts, by the character for tts-1 and tts-1-hd). Prices change: check openai.com/api/pricing and quote the maker.
2. Without `--pay yes` every read is a dry run that sends nothing. After the maker's yes and a cap (`spend.mjs <project> --cap 5 --unit dollars`), the voice command is `["node","scripts/voice.mjs","openai","{textfile}","{out}","--project","<project>","--voice","{voice}","--tone","{tone}","--pay","yes"]`: each read checks the cap first (with room for a slow tone) and is logged at the real length of the audio the moment OpenAI answers. A saved paid command never spends on its own: `audition`, `narrate` and `compare` say how many paid reads they would make and need their own `--pay yes`. The key is the maker's `OPENAI_API_KEY`, set in their environment, never typed into chat.
3. Viewers are told the voice is AI (OpenAI's terms ask it; `rights.mjs --disclose`).

Built from: [aligh98/tts-director](https://github.com/aligh98/tts-director) (MIT), directions as v3 tags with a tag budget; OpenAI's speech guide (platform.openai.com/docs/guides/text-to-speech), and the bundled anidoodle narrator's OpenAI provider.

## Who speaks when

For a podcast, an interview or any recording with two or more people: a free diarizer (sherpa-onnx, speech.cpp, NeMo's speech.cpp, FunASR, speech-core) writes an RTTM file; set it as `ODYSSEUS_DIARIZE_CMD` with `{audio}` and `{out}`, or pass its file with `--rttm`. `node scripts/voice.mjs speakers talk.wav --words talk.wav.transcript.json` writes the turns (short gaps joined), each person's talk time and every word labelled by speaker. Listen and give the speakers their names. Clipping then follows the turns: a crop on whoever is speaking, a two-person stack with the captions on the seam, and cuts on a change of speaker (`clips.mjs`, `tighten.mjs`).

Built from: [modelscope/FunASR](https://github.com/modelscope/FunASR) (MIT); [k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (Apache-2.0); [NVIDIA/NeMo-Speech.cpp](https://github.com/NVIDIA/NeMo-Speech.cpp) (Apache-2.0); [soniqo/speech-core](https://github.com/soniqo/speech-core) (Apache-2.0); [nyosegawa/speech.cpp](https://github.com/nyosegawa/speech.cpp) (MIT); [lukeewin/AudioSeparationGUI](https://github.com/lukeewin/AudioSeparationGUI); [alperensumeroglu/ai-clips-maker](https://github.com/alperensumeroglu/ai-clips-maker); [GML-MMGroup/ClipTalk](https://github.com/GML-MMGroup/ClipTalk), who is talking, not just who is visible; [ghost1412/shortsflow](https://github.com/ghost1412/shortsflow) (MIT); [mutonby/openshorts](https://github.com/mutonby/openshorts) (MIT); [ultralytics/skills](https://github.com/ultralytics/skills) (AGPL-3.0, ideas only), tracking the speaker for 9:16.

## Words, mouths and faces from the voice

- **Word times:** `transcript.mjs` hears the finished voice and times every word to the script (whisper.cpp, local). A model that gives the times as it speaks (HeadTTS) saves that step; a pure-Node aligner (echogarden) does it with no Python.
- **Mouth shapes:** the voice alone goes to the lip-sync step (`guides/talking-head-ai.md`); HeadTTS gives voice, word times and mouth shapes in one go.
- **A face's feeling from the line:** the direction sheet's feeling per line can drive a Blender character's expression keys, the same way the stressed word drives a beat.
- **A talking face from one photo:** a paid or local avatar tool, only for the maker's own face or a consented one, labelled as AI.

Built from: [echogarden-project/echogarden](https://github.com/echogarden-project/echogarden); [met4citizen/HeadTTS](https://github.com/met4citizen/HeadTTS) (MIT); [AaBb-coder/LumenAct](https://github.com/AaBb-coder/LumenAct), expressions from the script's emotion; [wladradchenko/wunjo.wladradchenko.ru](https://github.com/wladradchenko/wunjo.wladradchenko.ru) (GPL-3.0, ideas only); [SamurAIGPT/AI-Faceless-Video-Generator](https://github.com/SamurAIGPT/AI-Faceless-Video-Generator) (MIT); [puntorigen/avatar-skills](https://github.com/puntorigen/avatar-skills) (MIT).

## Next to the voice

Finds that came with the voice work, each on the route that does it:

- **Comic pages into a narrated recap:** `panels.mjs cut` splits a regular page grid into panels (an uneven comic page is cut by box, by hand), `ocr.mjs` reads the bubbles, the recap is written as `HEAR:` lines and read with `narrate`. A long video into a recap: `study.js` measures it and hears its words, the commentary is written from that, then read the same way. ([aashish254/Aniflow](https://github.com/aashish254/Aniflow) (MIT); [ops120/video-recap-skills-plus](https://github.com/ops120/video-recap-skills-plus) (MIT))
- **A drawing that draws itself on the words, stroke by stroke:** `drawon.mjs`, timed to the voice words; Chinese characters in their real stroke order the same way. ([ChenShuo2004/cs-board](https://github.com/ChenShuo2004/cs-board) (MIT); [Mr-funny/hbg-hanzi-chaizi-video](https://github.com/Mr-funny/hbg-hanzi-chaizi-video) (MIT))
- **Words and graphics behind the speaker's head:** `cutout.mjs --kind person` lifts the person out of a folder of frames (ffmpeg splits the clip, one picture a frame); the words go between the background and the person, and the frames are joined again. Slow on a long clip: use it for the shots that need it. ([aaksa/facecammaxxing](https://github.com/aaksa/facecammaxxing); [artemnovitckii/claude-editing-skills](https://github.com/artemnovitckii/claude-editing-skills))
- **The cut handed to CapCut:** `handoff.mjs` (the editors work adds CapCut drafts). ([harveyzhang/jianying-editor-skill](https://github.com/harveyzhang/jianying-editor-skill))
- **A free hosted video model as a clip source** for a maker with no credits, while it stays free: added through `ways.mjs` like any connected tool, the price checked on the day. ([lcy362/agnes-video-generator](https://github.com/lcy362/agnes-video-generator) (MIT); [liangdabiao/story-handdrawn-video](https://github.com/liangdabiao/story-handdrawn-video))
- **Who said a quote, across YouTube and podcasts:** a search connector the maker has, then `study.js` on the video found. ([arcmira/mcp](https://github.com/arcmira/mcp) (Apache-2.0))
- **Testing the paid paths for free:** the harness checks spend gates and connector calls against recorded answers, never the real service. ([CopilotKit/aimock](https://github.com/CopilotKit/aimock) (MIT))
