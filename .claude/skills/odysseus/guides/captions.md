# Captions and export guide

Words on screen and the file you upload are the last two steps, and both are easy to get wrong in a way that costs views: captions under the app's buttons, subtitles too fast to read, a file that plays dark, soft or cropped. This guide covers on-screen captions, subtitle files, titles and labels, and export settings for every platform, at three levels.

```sh
node scripts/captions.mjs --styles                        # the caption styles and what each is for
node scripts/captions.mjs --demo demo.jpg --pic frame.jpg --shape 9:16   # all of them on your own frame
node scripts/captions.mjs words.srt caps --style bold --shape 9:16 --video film.mp4   # styled, burned in, plus an SRT to upload
node scripts/captions.mjs --check caps.srt                # reading speed, line length, timing, line breaks
node scripts/export.mjs film.mp4 out --for youtube,shorts,reels,tiktok,facebook --subs words.srt --style bold
node scripts/export.mjs --check out/reels.mp4 --for reels
node scripts/export.mjs --specs                           # sizes, lengths and bitrates per platform
```

<!-- contents -->
**Contents:** Captions, subtitles and titles · Getting the words · Choosing a caption style · Reading rules · Where captions go · Titles, labels and callouts · Export · A link preview that moves · Sung lyrics · No slop in captions and titles · Check before upload · Levels
<!-- /contents -->

## Captions, subtitles and titles

| Kind | What it is | Where it belongs |
|---|---|---|
| Subtitles (a file) | The words spoken, in an SRT or VTT file, turned on by the viewer | Every long video: search reads them, deaf viewers need them, other languages start from them |
| Burned-in captions | The words drawn into the picture | Vertical video, where most people watch muted and autoplay starts silent |
| Titles and labels | Names, places, dates, numbers, chapter cards | Any video; they carry facts, not speech |
| Callouts | An arrow, a circle or a word pointing at one thing | Explainers, tutorials, reviews |

Make the subtitle file for every video, even when you burn captions in. `captions.mjs` always writes a clean `.srt` beside the styled `.ass`.

## Getting the words

1. **Transcribe** with whisper (free, on your machine): `whisper-cli -m ggml-small.en.bin -f voice.wav -osrt` for subtitles, or add `-ml 1` for one word per line, which gives exact word timings for short-form and karaoke captions.
2. **Correct every name, number and technical word** against the script. Automatic captions get them wrong, and a wrong name in big letters is the first thing commenters point out.
3. **Keep the speaker's words,** but cut "um" and false starts. Never change the meaning.

**Do not trust the words blindly.** `node scripts/transcript.mjs trust film.mp4.transcript.json` names words written down over silence ("thanks for watching" with nobody speaking is the classic one), a line stuck in a loop, and the words the listener was least sure of, with their times: listen to those first. It refuses a transcript with more than a tenth of its words heard in silence.

## Choosing a caption style

| Style | Use it for | Never for |
|---|---|---|
| `film` | Films, stories, interviews, long videos: classic subtitles | A loud Short that must grab in a second |
| `doc` | Documentaries, news, explainers: white on a soft box, readable over anything | Clean minimal brand films |
| `bold` | Shorts, Reels, TikTok talking heads: two or three words, heavy, high in the safe area | Films and long videos |
| `karaoke` | Podcast clips and fast talk: the word being said lights up | Calm stories; anything without exact word timings |
| `boxed` | Hooks and key lines: dark words on an accent bar | Every line of a video |
| `pop` | Fast money and business talking-head Shorts with punch-in zooms: one big word at a time, numbers in the accent colour | Anything else: on every video it is the default AI-video look |
| `quiet` | Calm vlogs, personal and aesthetic films: small, lowercase, low | Anything watched on a busy feed |

Each style is also in the library with a picture, so it can be found and ranked like any other look: `subtitles` (film), `documentary-box-captions` (doc), `bold-short-form-captions` (bold), `kinetic-caption-karaoke` (karaoke), `label-bar-captions` (boxed) and `quiet-lowercase-captions` (quiet). Try `node scripts/find.mjs captions`.

Pick by the kind of video (see `guides/editing.md`) and the style of the film, not by what is trending. A cartoon story with karaoke captions, or a podcast clip with film subtitles, both look wrong. Use the brand's font and colour with `--font` and `--accent`. `--demo` shows every style on a real frame of your video before you choose:

![The six caption styles on a vertical frame, in the safe band above the bottom third](finish/captions-vertical.jpg)

![The six caption styles on a wide frame](finish/captions-wide.jpg)

### Styles that come from the film

The best captions look like they belong to the film's world: chalk words in a chalkboard film, stamped letters in a risograph, handwritten notes in a sketchbook, a typewriter in a noir. In code films draw them with the kit's `text`, in the style's own marks. Use `captions.mjs` for speech; draw titles and labels in the style.

## Reading rules

| Rule | Subtitles | Short-form captions |
|---|---|---|
| Lines | Two at most; one when it fits | One or two short lines |
| Line length | 42 characters at most (about 22 on a vertical video) | Two to four words |
| On screen | At least 0.83 s, at most 7 s | With the words as they are said |
| Reading speed | Under 17 characters a second, never over 20 | Follows the voice |
| Line break | After punctuation, never after "the", "a", "to", "of", "and" | Never split a name or a number |
| Gaps | Join captions less than 2 frames apart, or the text flickers | Same |
| Case | Normal sentence case | Capitals are fine when short |

`captions.mjs --check` tests all of these, and `--for shorts` uses the vertical line length.

- **Phone check.** Watch the finished portrait cut at normal speed in a window 320 to 480 px wide. A caption designed at 64 to 72 units on a 1080-wide frame lands at about 16 to 18 px there; smaller is too small. From stickman-video-director (MIT).
- **Contrast check.** A caption keeps 4.5:1 or more against the picture behind it. Check it on the brightest frame under each caption, not a typical one, and add a shadow or a plate where it fails (size floors in `guides/numbers.md`; from huashu-design, MIT).

### Break by meaning

A caption ends where a thought ends, not where the line runs out of room.

- Keep together: a name (Captain Nemo), a number and its unit (42 km, 30 %), a verb and its object, and a phrasal verb (pick up, give in).
- Never end a caption on "a", "the", "of" or "to".
- Each caption starts on its own first word: no word carried over from the last one.
- Too wide? Break somewhere else or split the caption in two. Never shrink the type to fit.
- Check the burned-in frame at phone size, not the caption file.

`captions.mjs --check` warns when a number ends one caption and its unit starts the next, and when a two-word name is split across two captions. From stickman-video-director (MIT).

### Size, casing and other languages

From scenario-labs/skills (MIT).

- On vertical video, set the caption size by hand: 60 to 90 px on a 1920-tall frame. Automatic sizes came out near 30 px, which is unreadable on a phone. Judge one frame at phone size.
- Styles can change the casing, for example to all capitals. Check product names and mixed-case words ("LoRA") on a real frame.
- Keep body text white. Spend the accent colour on one thing.
- Chinese, Japanese and Korean fit about a third as many characters per line. Set the line length again for each language.
- Never end a word-reveal caption on a one-letter word ("I", "a"): it flashes for about 70 ms.
- Set the music level under the voice before transcribing. The transcriber hears the music too.
- Give whisper the names and jargon as a hint (`--prompt`), then still check every name. Use a larger model for noisy audio or strong accents.
- A one-word-per-line SRT made for karaoke is re-chunked before it is uploaded as subtitles.
- Legal lines, prices and offers are cards, not captions. They have locked wording, size and time on screen. A subtitle track the viewer can turn off does not count as shown.

## Where captions go

**Vertical video (Shorts, Reels, TikTok, Facebook):** the app puts buttons down the right side and the caption, name and music across the bottom. Keep words out of:

- the bottom third (about 35%),
- the right edge (about 14%),
- the top 12% (the app's header and search).

The safe place is the middle band, a little above centre or a little below the subject's chin. `captions.mjs` puts them there. Never put them in the dead centre over the face, and never in the bottom where the app covers them.

**Horizontal video (YouTube):** captions sit low, about a tenth of the height from the bottom; the subtitle file is drawn by the player and moves up when the controls show.

**Every format:** never cover the subject's mouth or the thing being explained. Move a caption up for one shot rather than hide what matters.

## Titles, labels and callouts

- **One idea per title,** on screen long enough to read twice.
- **Type set like print.** Real quote marks and apostrophes (“ ” ’), never the straight typewriter ones; one space after a full stop; a range of numbers takes an en dash (1914–1918); thousands get their comma (12,500). Capitals for a few words at most, with a little letter spacing; two typefaces at most, one for titles and one for reading; never stretch or squash letters to fit, change the size. Ideas from Practical Typography as gathered in danium/practicaltypography (MIT), written fresh.
- **Chinese, Japanese and Korean words** need a font that holds them, or they show as empty boxes: Noto Sans CJK or Source Han Sans (the same design under two names; SIL Open Font License 1.1, free, commercial use allowed), with Noto Serif CJK for a bookish title. Pass it with `--font`. A font that came with the computer is licensed for that computer, not always for a video that earns money: read its licence first.
- **Arabic, Persian, Urdu and Hebrew** run right to left and Arabic letters join: burn them with libass (`captions.mjs` burn; it orders and joins the letters), bring words on from the right, a word at a time, and never letter by letter or with letter spacing, which breaks the joins. Look at one burned frame with a reader of the language before the rest. Not tried here on a real film.
- **Lower thirds** (name and role): left side, the lower third of the frame, inside the safe area on vertical video.
- **Numbers and facts** big and simple; say the source on screen when it matters ("Source: WHO, 2024").
- **Evidence tag on real footage:** every archive or news clip shown as proof carries a small tag with where it is from and when ("CCTV, Dover, 3 March 2019"; "BBC News, 2011"), in a corner inside the safe area, small type in the film's ink on a plain bar, on screen for the whole clip. A clip whose source or date is not known is not shown as evidence. (The idea of a per-shot source and date tag comes from trustfuture/simon-skills, MIT.)
- **Callouts** point at one thing at a time and leave when the voice moves on.
- **Animate on purpose:** the text arrives when the voice says it, in the film's own motion (see `guides/no-slop.md`), and leaves cleanly.
- **Label size in 3D:** capital letters at least 1.8 percent of the frame height at 4K, and still readable on a phone.
- **Lower third timing (30 fps):** accent stripe 0 to 10 f, bar 6 to 20 f, words 12 to 26 f, hold, and the same moves in reverse over the last 12 f. Over footage it is delivered with alpha (PNG or ProRes 4444), never an MP4.
- **Word by word:** each word arrives on the voice, 5 to 8 frames apart; the attribution comes last.
- **Cards along a moving camera:** 1.5 to 2 s per card, or they cannot be read.
- **Counting numbers:** ease out as they count; the last value is the exact figure and holds.

### Burst words, hook lines and cards

From scenario-labs/skills (MIT).

- **Burst word:** heavy rounded or condensed type, 250 px or more. Keep it under 800 px wide on a 1080 frame and out of the right-hand buttons.
- **Hook line:** two lines tilted 2 to 4 degrees. Key words at 150 to 190 px, the second line at 70 px or more. It is gone by 2.5 s.
- **Outline plus gradient:** stack two copies of the word in the same box. The back copy is solid in the outline colour and carries a stroke about 8 to 10 percent of the type size (at least 5 px) and the shadows (a hard offset first, then a soft one). The front copy has the gradient fill and no stroke. A stroke on the gradient copy paints over the fill; a text-shadow shows through a clear fill; a fixed 12 px stroke fills in words under about 90 px.
- **Crop:** cut the PNG tight with 24 px of padding, so a grow-in starts from the word's own centre.
- **Fonts by meaning:** heavy condensed sans shouts (hooks, prices, calls to action). Light geometric sans reads neutral and premium (legal lines, lower thirds). Serif reads editorial or old. Rounded reads friendly. One family per card; build the hierarchy with weight and size.
- **Other languages:** keep every changeable word in a variable. German runs about 30 percent longer than English. Right-to-left languages mirror the alignment and the direction of motion.
- **Render and preview:** render cards at the final canvas size; scaling them later makes them soft. Inline the fonts and pictures so the card renders the same offline. Preview light text over a dark backdrop, because on a transparent preview it looks blank.
- **Plan the space:** ask the picture or clip for a plain, text-free zone where the card will sit, for as long as it is up.

### Map labels and number panels

On-screen cards, not captions (from the free finn-vox-maps kit; no licence stated, so ideas and numbers only).

- Country names: 900-weight capitals at 42 px, white #f7f4ec on a black strip #17181c, 54 px tall with 18 px side padding, tilted −6° to +4°.
- Panel words: 64 px bold, tracking −0.025 em, line height 1.13. Each word fades in over 0.22 s with a cubic ease-out and a 10 px rise, on its spoken word.
- Only the 2 or 3 key numbers and nouns of a panel get an ivory box (#f6f2e8 with crimson #b52b27 text). A big number is 132 px at weight 900 and scales 0.86 → 1. Boxing every line breaks the no-slop rule.
- Closing number: 218 px at weight 900, tracking −0.045 em, rising 0.90 → 1 over 0.36 s, with two boxed tags under it at 30 to 34 px, each on its own word. Source line top left at 15 px and 74 % opacity.
- Photo frame: 920 × 590 with a 6 px ivory #f4f1ea edge; the photo drifts in scale 1.02 → 1.10 over the cut. Caption strip: 15 px capitals, 0.08 em tracking, a 4 px #f5d142 rule on the left.
- Never HUD clocks, fake coordinates or corner data on a map.

Caption timing comes only from measured speech: the voice tool's own timing data, or the voice made one sentence at a time and measured with ffprobe and silencedetect. Never guess the split points inside one long take. Leave captions off where big on-screen words already carry the same line. From OpenMotion (Apache-2.0)

## Export

The finished film needs one file for each platform: its own shape, length, frame rate and loudness. `export.mjs` makes them all from one master:

| Platform | Size | Longest | Notes |
|---|---|---|---|
| YouTube | 1920x1080 (4K from a 4K master is sharper) | none worth worrying about | SRT, chapters, end screen |
| Shorts | 1080x1920 | 3 minutes | Words out of the bottom third and the right edge |
| Reels | 1080x1920 | 3 minutes | The feed crops to 4:5 and the grid to 3:4: keep the subject in the middle |
| TikTok | 1080x1920 | 10 minutes in the app | Words out of the right-hand buttons and the bottom caption area |
| Facebook | 1080x1920 (or 4:5, 1:1) | none worth worrying about | Most people watch muted: captions burned in or an SRT |

Platform limits change: check the platform's own help page before a big launch.

What every export gets, and why:

- **H.264, high profile, yuv420p:** plays everywhere. Other pixel formats can play wrong or be refused.
- **Rec. 709 colour tags, TV range:** without tags, players guess, and the video looks darker or washed out than it did in the editor.
- **The frame rate you made it at,** up to 60. Never convert 24 to 30 or the motion stutters.
- **A master with room to spare:** H.264 at CRF 17 to 18 rather than a fixed bitrate, AAC at 320 kbps and 48 kHz. No frame interpolation, no added sharpening. The platform compresses again, and a clean master survives it better.
- **A high bitrate** (8 to 12 Mbps at 1080p): the platform compresses again, and a better source survives it.
- **AAC, 48 kHz, -14 LUFS:** the platforms' loudness. For the best result, mix and set loudness with `mix.mjs` first.
- **Fast start:** the video plays before the whole file has downloaded.

### Changing the shape

A 16:9 film made into 9:16 loses two thirds of the picture. `export.mjs` crops around `--focus` (0 is the left edge, 1 the right), or with `--fit pad` puts the whole frame on a blurred copy of itself. Both are second best: a real vertical edit (reframed shot by shot, words placed for the vertical safe area) always wins. Watch every cropped export from start to end.

### Shape ladder, alpha and colour tags

From scenario-labs/skills (MIT).

- **The ladder.** Take the first step that fits: (1) the same shape: resize; (2) a tighter shape whose edges can go: crop; (3) more canvas: expand; (4) recomposed around the subject: a generative reframe; (5) a far shape (16:9 to 9:16, banners): make it again for that shape, with the master as the reference.
- **Order.** Never stretch. Make every shape from the master, never from another copy. Reshape first, then grade, then grain. Reframe before any upscale. Put lettering on last, per shape.
- **Measure the output.** A 4:5 request came back 29:36. Measure it and land the exact size with a resize.
- **Alpha.** WebM alpha is lost by ffmpeg's built-in VP9 decoder: put `-c:v libvpx-vp9` before `-i shot.webm`. ffprobe reports such a file as yuv420p with alpha_mode=1. Crop each moving overlay to the box it moves in: an 8 s hand track fell from 24.5 MB to 6.6 MB.
- **Colour tags.** End the filter chain with `setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv`. The flags alone left primaries untagged on ffmpeg 7.
- **Thin lines.** Thin saturated lines lose the most in 4:2:0. Thicken them.
- **`-shortest`.** With sound slightly shorter than the picture, `-shortest` drops the last frame and breaks a loop. Pad the sound instead.

### Captions per shape

Give `export.mjs` the `.srt` (or whisper JSON) with `--subs`, and it makes captions for each shape: `bold` on vertical, `film` on horizontal, or the `--style` you choose. A ready `.ass` file is burned as it is, so make one for each shape.

### Special masters

Beyond the web exports, `masters.mjs` makes four special copies of a finished film. Each one keeps every frame and is checked after it is made.

- **VR (side-by-side 3D):** `node scripts/masters.mjs vr film.mp4 --depth depth.mp4`. Each eye gets its own picture, shifted by a depth clip (white near, black far) from any depth model, for example a depth template in ComfyUI. Watch it in a headset before posting; too much depth strains the eyes (`--strength`).
- **A flat shot from 360 footage:** `node scripts/masters.mjs 360 pano.mp4 --view 90,0,80 --size 1080x1920` points a virtual camera inside a 360 clip (yaw, pitch, width in degrees). One 360 take gives many framed shots, including vertical ones.
- **HDR10:** `node scripts/masters.mjs hdr film.mov --sdr film.sdr.mp4` makes a 10-bit BT.2020 PQ master and a normal (SDR) copy, then checks the copy's brightness against the film. From an SDR film the master is not brighter. Real HDR needs a source with more range: linear renders or camera log (`--from pq|hlg`).
- **Film colour (ACES, EXR):** `node scripts/masters.mjs aces frames/ --fps 24` turns linear EXR renders (Blender, Unreal) into a Rec. 709 film. `--ocio config.ocio` uses a studio's own colour config, so renders, AI clips and camera footage meet in one colour space (guides/colour.md).

Built from: [yushan777/ComfyUI-Y7-SBS-2Dto3D](https://github.com/yushan777/ComfyUI-Y7-SBS-2Dto3D) (MIT), side-by-side from depth; [ProGamerGov/ComfyUI_pytorch360convert](https://github.com/ProGamerGov/ComfyUI_pytorch360convert) (MIT), 360 to flat; [FXTD-Studios/radiance](https://github.com/FXTD-Studios/radiance) (Apache-2.0), HDR masters; [SlavaSexton/ComfyUI-OCIO](https://github.com/SlavaSexton/ComfyUI-OCIO) (Apache-2.0), OCIO and ACES.

### A copy small enough to send

A chat app or an email takes a small file (WhatsApp about 16 MB, Discord 10, most email 25; check the app, limits change). `node scripts/export.mjs film.mp4 --fit-mb 16` makes one copy under the size: two-pass H.264 at the bitrate the size allows, a smaller frame when the bits would be spread too thin, then the copy is measured against the source (SSIM: 1 is the same picture, under 0.92 looks soft). A size that cannot hold the film is refused, and a film that already fits is left alone. It is a copy to send to a person, never the file to upload to a platform.

Built from: the idea of YKLovePython/halfsize (MIT): a target size with a measured quality score. Written fresh on ffmpeg.


## A link preview that moves

`node scripts/export.mjs film.mp4 --og <folder> --from 4 --seconds 6 --url https://your.site/page/` makes og.mp4 (a short silent loop that ends on its own first frame), og.jpg (that first frame) and og.html (the og:image and og:video tags for the page head). Where an app plays og:video the link preview moves; where it does not, it shows the picture, which is the same frame. Refused: a clip that runs past the end, an address that is not https. Check the link in each app you care about before promising it. Idea from og-video-preview (hubeiqiao, MIT), written fresh.

## Sung lyrics

Lyric captions for a song, a music video or a rap Short: the real words, on the moment they are sung.

```
node scripts/music.mjs stems song.wav
node scripts/lyrics.mjs time lyrics.txt --song song.stems/vocals.wav --out lyrics.ass --srt lyrics.srt
```

- **The words are yours, the times are heard.** A recogniser mishears sung words; `lyrics.mjs` keeps your lyric text and takes only the times, matching each lyric word to what whisper.cpp heard in order (a near spelling counts: "son" for "sun").
- **Split the vocal first**, so drums and guitars are not heard as words.
- **Gaps are filled, then named.** A word not heard is timed between its heard neighbours; a whole line with nothing heard is named in the report with guessed times. Fix it by ear.
- **Karaoke:** the .ass gives each word a beat (`\k`) so the word lights as it is sung; `[Chorus]` lines in the lyric file are section marks and are left out.
- **Check:** `captime.mjs lyrics.ass film.mp4` measures each line against the film.

Built from: [Yari-tuber/mv-director](https://github.com/Yari-tuber/mv-director), [EGSECDA/vocaloid-style-mv-pipeline](https://github.com/EGSECDA/vocaloid-style-mv-pipeline), [zexuanw958-svg/paper-collage-mv](https://github.com/zexuanw958-svg/paper-collage-mv), [10291124jcjc-dotcom/ancient-rap-battle](https://github.com/10291124jcjc-dotcom/ancient-rap-battle), [Yari-tuber/math-rap-video](https://github.com/Yari-tuber/math-rap-video) (MIT); ideas only: [0xpratzyy/subtle](https://github.com/0xpratzyy/subtle) (no clear licence).

## No slop in captions and titles

- No word-by-word pop captions in the middle of the frame on every video. That is the default AI-video look.
- No captions under the app's buttons, or over the speaker's mouth.
- No highlighter box swiping behind a keyword on every line, no word in a red pill, no emoji in captions.
- No captions that do not match the words said, and no wrong names.
- No AI-sounding words in captions, titles or on-screen text (guides/humanize.md). Captions follow the voice word for word, so fix the script before recording, never the captions alone; check a title with `humanize.mjs check titles.txt --kind title`.
- No subtitles faster than people can read.
- No title that fades in, scales up and glows: the stock template move.
- No export with the wrong shape, a black border, a stretched picture or another app's watermark.

## Check before upload

1. `node scripts/captions.mjs --check caps.srt` shows no problems, and every name and number is right.
2. Watch the vertical version on a phone, in the app's preview: nothing important is under the buttons.
3. Watch once with the sound off: the story still makes sense.
4. `node scripts/export.mjs --check file.mp4 --for <platform>` says ready.
5. The subtitle file is uploaded with the video (YouTube, Facebook).
6. On a real frame at phone size, captions are readable (60 to 90 px on a 1920-tall frame), and product names and mixed-case words keep their casing.
7. Every legal line, price and offer is a card with its locked wording, never only a caption the viewer can turn off.
8. Every shape was made from the master and measured to its exact size, with the colour tags set and nothing cut off by `-shortest`.

## Levels

**First video.** Transcribe with whisper, fix the names, then run `captions.mjs` with the style that fits your kind of video. Then `export.mjs` for each platform you post on, and watch each export on a phone.

**Getting good.** Word timings (`-ml 1`) for short-form, your brand font and colour, titles and labels drawn in the film's style, a real vertical edit instead of a crop, and a check of every export. Upload SRTs everywhere they are accepted, and translate them for your biggest other-language audiences.

**Pro.** Caption design as part of the film's look, from the storyboard on. Subtitles made to broadcast rules (timing to shot changes, speaker labels, sound descriptions for the deaf and hard of hearing), versions per language and platform from one master and stems, and every export checked before it goes out.

Caption presets measured from style kits (golden lowercase, block-font one word, phrase captions at y 1330, keyword-only boxes, stream clip seams) are in `guides/style-kits.md`. Block-town, voxel, 2.5D cartoon and stickman-survival caption presets are in `guides/blender-recipes.md`, Story-Short formats.
