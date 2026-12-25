# Every stage of the craft

Part of the Odysseus skill. Commands are written from the skill's folder (the one with SKILL.md); when the shell starts elsewhere, give node the script's full path instead of cd. Read SKILL.md first: its rules always apply.

<!-- contents -->
**Contents:** Direction · Script · Storyboard · Edit · Sound · Ideas · Research and facts · Plan · Camera · Make: filming and video models · Finish: colour, effects, captions, export · Audit: jitters, dead frames, pauses, story (every film, before the maker sees it) · Publish · Promote and measure
<!-- /contents -->

## Direction

Direction comes before the script: the style decides how a video looks, the director decides what is shown, in what order, from where, for how long and how it sounds. Help the user write a one-sentence vision first (what it means, not the topic). Then offer directors: `rank.mjs` ranks all 51 for the idea, and

```sh
node scripts/find.mjs --director list
node scripts/find.mjs --director nolan
node scripts/find.mjs --video <style> --subject "..." --director nolan
node scripts/find.mjs --prompt <style> --subject "..." --director nolan   # a still framed, lit and shot as Nolan would
node scripts/grade.mjs film.mp4 out.mp4 --look nolan --strength 0.7    # footage in the director's palette
node scripts/script.mjs --director nolan --seconds 60
```

A director changes the story beats (Nolan: the effect first, timelines cross-cut, a hidden fact paid off at the end), adds camera, cut and sound rules, the director's format, lens, light and a one-frame story clue in every still prompt, a colour palette and grade, and checks. Use one director per video, two at most. Borrow the method, never their scenes, characters, music or titles. Read `guides/direction.md`.

## Script

Every script, whatever its shape, holds Chekhov's gun: plant each set-up early and pay it off later, marked `[PLANT: x]` / `[PAYOFF: x]`, and cut any detail that goes nowhere. Then check it against the full Story rules list in `guides/script.md` (set-up and payoff, shape, tension, character, telling, traps) and note which ones it uses.

Before any film with words, write the script with `guides/script.md`, from the maker's own raw material (`raw.md`: notes or a voice memo), never from nothing: the model shapes and times their words and leaves `[YOU: ...]` where only they can answer, and they lead at least two read-aloud rounds. Open with the triple hook, then pick a method:

```sh
node scripts/script.mjs --list
node scripts/script.mjs --method modern-arc --seconds 60
node scripts/script.mjs --check script.txt --seconds 60 --topic "Odyssey"
```

Write each line as SEE and HEAR, labelled with its beat. Fix everything `--check` flags, then show the script before building. For dialogue, follow the dialogue rules in the guide.

## Storyboard

Before building or spending credits, board the script with `guides/storyboard.md`. Give each block a `SHOT:` line (size, angle, move), then:

```sh
node scripts/board.mjs script.txt boards --shape 9:16 --style <slug>
node scripts/render.mjs boards/animatic.html boards/animatic.mp4 --shape 9:16
```

It writes `shots.md` (shot list, problems to fix, and a prompt per shot with `--style`), `boards.html` (printable) and `animatic.html`. Put pictures in `boards/pics` as shot01.png, shot02.png and run it again. Show the user the boards or the animatic and get a yes before making finished shots.

## Edit

Each kind of video is cut differently: a cartoon is not cut like a podcast. Read `guides/editing.md`, then print the recipe and a timed cut list for the user's kind of video, and show the mockup:

```sh
node scripts/edit.mjs --list
node scripts/edit.mjs cartoon-story --seconds 180
node scripts/edit.mjs podcast-clip --png edit.jpg
node scripts/edit.mjs podcast-clip --mock edit.html
node scripts/render.mjs edit.html edit.mp4 --fps 30
```

Follow its pace per section, cut rules, words and nevers. If the style's own video plan disagrees, the kind of video sets the pace and the style sets how each shot looks. The lines a cut is checked against (retakes, fillers, gaps, trims, caption zones, loop seams, shot sizes, hits on cuts) are in `guides/numbers.md`; a row that says "eye" is checked on the department sheet, and a number the maker measures replaces the one there.

Before the lock, in the same message that asks for it, never after: every shot where nothing changes for over 4 s is put to the maker as a trim with the seconds proposed, and every glitch (a melt, a pop-in, a hand gone wrong) goes to `reshoots.md` (shot, why, how) and back to make, or is cut around; speed never hides it. The lock comes only once the maker has answered both.

## Sound

For voice, music, effects or the mix, read `guides/sound.md`. Mix and check:

```sh
node scripts/mix.mjs --voice voice.wav --music song.mp3 --sfx effects.wav mix.wav --for reels
node scripts/mix.mjs --check film.mp4 --for youtube
```

## Ideas

When the user has a topic but no sharp idea, or a list of ideas to choose from, read `guides/idea.md`. Write titles and hooks in their own words: phrases copied word for word from comments, forums and reviews, saved with their source in `words.md` (`guides/idea.md`, "Their own words"). Test every idea with the five questions (who, click, show, edge, promise) and write three titles before any script:

```sh
node scripts/ideas.mjs --angles "topic"           # 16 ways into a topic
node scripts/ideas.mjs --outliers videos.csv      # what beat its channel's usual views, and what those videos share
node scripts/ideas.mjs --score ideas.txt          # rank a list (lines: idea | click 4 | make 3 | edge 5)
node scripts/ideas.mjs --series "topic"           # repeatable formats
```

## Research and facts

Any video with facts in it needs a fact sheet. Read `guides/research.md`: two independent sources for every number, date, name and quote, a primary source for numbers, chatbots only as leads, every citation opened:

```sh
node scripts/facts.mjs --sheet "topic" facts.md
node scripts/facts.mjs --check facts.md
node scripts/facts.mjs --script script.txt --facts facts.md   # anything in the script not on the sheet
```

## Plan

Before the script, read `guides/plan.md`: a one-page brief, the way of making per part (cheapest way that keeps the promise), a budget with tries and 20% for fixes, and a schedule worked back from the post date:

```sh
node scripts/brief.mjs --brief brief.md && node scripts/brief.mjs --check brief.md
node scripts/brief.mjs --budget budget.txt --have 5000      # start with --budget new
node scripts/brief.mjs --schedule --post 2026-12-20 --for shorts --seconds 60 --way code --level first
```

## Camera

For shot sizes, angles, lenses, moves, rigs, focus, composition, coverage and vertical framing, read `guides/camera.md`. Every move needs a reason; the default is eye level, a normal lens, still:

```sh
node scripts/camera.mjs --pick interview            # recipe for a feeling or job (--pick list)
node scripts/camera.mjs --say "MCU, low, slow push in, 35mm"   # plain sentence for a video model
node scripts/camera.mjs --check script.txt          # jump cuts, fighting moves, too much motion
```

## Make: filming and video models

For filmed parts read `guides/shooting.md` (gear by budget, settings, light and sound on set, b-roll, permission); for video-model shots read `guides/ai-video.md` (still first, then one move and one action; character cards; credits). For any recurring person or creature read `guides/characters.md` first: design, the character bible, and keeping the face the same in every shot. Use a video model only for shots nothing cheaper can make:

```sh
node scripts/make.mjs --shoot script.txt --out shoot.md          # filming order by place and set-up
node scripts/make.mjs --video script.txt --style <slug> --character card.txt --shape 9:16 --cost 140 --out prompts.md
node scripts/make.mjs --lint "motion prompt"
node scripts/make.mjs --code script.txt --style <slug> --shape 9:16 --bpm 120   # one prompt for a code model to write the whole film (guides/code-film.md)
```

## Finish: colour, effects, captions, export

Before export, read `guides/colour.md` (correct, then match, then the look), `guides/vfx.md` when a shot needs an effect, and `guides/captions.md` for words on screen and export:

```sh
node scripts/grade.mjs --check film.mp4
node scripts/grade.mjs film.mp4 graded.mp4 --balance --look warm-film --strength 0.6
node scripts/captions.mjs --demo demo.jpg --pic frame.jpg --shape 9:16
node scripts/captions.mjs words.srt caps --style bold --shape 9:16 --video graded.mp4
node scripts/export.mjs graded.mp4 out --for youtube,shorts,reels,tiktok,facebook --subs words.srt
node scripts/export.mjs --check out/reels.mp4 --for reels
node scripts/translate.mjs --sheet words.srt --to es,hi     # other languages: one subtitle file each, then --check <file> --from words.srt (reading speed, nothing left untranslated); --sheet also writes translate.md in that folder: how to put each language out on each platform
```

Choose the look from the script's feeling and the caption style from the kind of video, never by default. Get word timings with `whisper-cli -ml 1` and fix every name and number before burning captions in. Look at the `--check` lists and at the cropped vertical exports before handing anything over.

## Audit: jitters, dead frames, pauses, story (every film, before the maker sees it)

Read `guides/audit.md` and run it end to end: frames (`node scripts/frames.mjs <frames or film> --sheet flags.jpg`, then look at every flag and every big jump), picture against line on a 1-per-second sheet, the finished file (frame count, no silence over 0.3 s, -14 LUFS, `pace.mjs`, `qc.mjs`), names said right, story beats sounded. Numbers say where to look; the eye decides. Run it again after every fix.

## Publish

When the video is done, or when the user asks for a thumbnail, cover, title, description, caption or hashtags, read `guides/publishing.md`. Write the title and sketch the thumbnail early, then:

```sh
node scripts/thumb.mjs --pic frame.jpg --text "Most people|rinse rice|*WRONG*" --look yellow-box --title "the title" out
node scripts/publish.mjs --plan --for youtube,shorts,reels,tiktok,facebook
node scripts/publish.mjs --check package.txt
```

Use a real frame of the video or the user's own photo for `--pic`, not a made-up face. Look at `out/check.jpg` (the thumbnail at the size people see it, and in grey) before giving it to the user. Use their font and colour with `--font` and `--accent`. To show the user the choices, list the thumbnail and cover styles with `node scripts/find.mjs thumbnail --section "Thumbnails and covers"`; each has a picture on the site. For Reels and TikTok, the first frame is the cover: use `--look top-hook`.

## Promote and measure

**Distribution plan: where every version goes.** With the brief, before anything is made, write one line per version: where it goes, whether that channel is owned (a list, a site, a community), rented (a platform) or borrowed (a collaboration, press, a festival), when, and what it points to (`guides/promote.md`). Every version points to one owned channel.

After posting, read `guides/promote.md` (the first hour, cut-downs, native posts, communities, collaborations) and `guides/measure.md` (which number judges which part, the retention line, one change at a time):

```sh
node scripts/promote.mjs --plan <project folder>            # dated plan from two days before posting to two months after
node scripts/promote.mjs --cuts script.txt --n 3            # moments of a long video for short cut-downs
node scripts/promote.mjs --check post.txt                   # spam, engagement bait and slop in a share post
node scripts/measure.mjs --read "Table data.csv"            # each video against the user's usual; the part to fix next
node scripts/measure.mjs --retention curve.csv --seconds 600 --script script.txt
node scripts/measure.mjs --log experiments.csv              # which changes really worked
node scripts/comments.mjs comments.txt --channel <channel>   # sort comments (questions, corrections, requests, praise, spam, abuse), what each reply must do; requests become trends
```

Draft every reply in the maker's own voice and show them all at once; never post a reply yourself. Check every correction against the fact sheet before answering it.

Never suggest bought views, follow-for-follow or engagement bait. Judge numbers only against the user's own usual, after at least a week, and change one thing per video.
