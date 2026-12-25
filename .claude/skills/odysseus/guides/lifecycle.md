# The whole road

Every video goes through the same 21 stages, from a thought in your head to the money it earns and the next video it leads to. This page is the map. Each stage has one job, one thing you hand to the next stage, three levels (first video, getting good, pro) and one rule against slop.

Do the stages in order the first time. Later you will loop back: the numbers at the end send you to the idea at the start.

Names in `code` are styles in this library. Guides named here are in `guides/`.

To keep track, make one folder per video with `node scripts/project.mjs new "title"`; `project.mjs status` shows which stages are done and `project.mjs next` says what to do now. `examples/project-molasses/` is a first video taken through stages 0 to 7; `examples/project-launch/` is the real launch film taken through all 21 stages.

<!-- contents -->
**Contents:** Stage 0. What is it for? · Stage 1. Idea · Stage 2. Research · Stage 3. Plan · Stage 3c. Rights and safety · Stage 4. Script · Stage 5. Storyboard · Stage 6. Look · Stage 7. Camera · Stage 8. Light · Stage 9. Make · Stage 10. Edit · Stage 11. Sound · Stage 12. Finish · Stage 12b. Test screening · Stage 13. Package · Stage 14. Publish · Stage 15. Promote and distribute · Stage 16. Measure and learn · Stage 17. Make money · Stage 18. Archive and reuse · Run it with agents · The short version · The loop · A team per stage
<!-- /contents -->

## Stage 0. What is it for?

**Job:** know why the video exists before anything else.

**Always asked first.** Before any style, script or picture, the skill asks the questions in `project.mjs questions`, all at once, with options and "you decide": what it is about, who it is for, where they watch, what they should feel or do, how long, what you already have, what will make it better than the rest, direction, budget, whether it earns money, your level and the post date. Nothing is made before the answers, because they decide everything after. Anyone who is not sure gets a link to read first: the style gallery (https://shihaanhussain.github.io/odysseus/), this guide online (https://shihaanhussain.github.io/odysseus/lifecycle-guide/) and the worked examples on GitHub. `project.mjs new` writes the answers into the brief. As one form the maker clicks through instead of a list in the chat: `node scripts/pick.mjs ask --open yes` (the answers come back in answers.json).

Answer five questions in one line each:

1. **Who** is it for? One real kind of person ("people who just bought their first car"), not "everyone".
2. **Where** will they watch it? YouTube long, YouTube Shorts, TikTok, Instagram Reels, Facebook, a website, a class, a client.
3. **What** should they feel or do at the end? Laugh, learn one thing, buy, follow, share, trust you.
4. **How long?** Pick from the platform table below.
5. **What do you already have?** Your face, your voice, footage, brand colours, music, money, time.

| Platform | Shape | Usual length | The first seconds |
|---|---|---|---|
| YouTube long | 16:9 | 8 to 20 minutes | Title and thumbnail promise, kept in the first 30 seconds |
| YouTube Shorts | 9:16 | 20 to 60 seconds | Topic said and shown in the first second |
| TikTok | 9:16 | 15 to 90 seconds | Movement or a face in frame 1, text on screen |
| Instagram Reels | 9:16 | 7 to 60 seconds | A picture that stops the thumb, works without sound |
| Facebook | 9:16 or 1:1 | 15 to 60 seconds | Works muted, big captions, clear payoff |

- **First video:** write the five answers on a sticky note. Keep it beside you.
- **Getting good:** look at ten videos your viewer already watches. Write down what they share.
- **Pro:** write one sentence: "This is for ___ who want ___; after watching they will ___." Every later choice is checked against it.
- **No slop:** "for everyone" and "to go viral" are not answers. A video for nobody in particular looks like every other video.

**Hand on:** the five answers.

### Rank every choice before you start

With the five answers, get a ranked list for the whole road, from SS (best fit) to F (avoid): hook stance, story method, visual style, camera, light, editing, sound and thumbnail or cover.

```sh
node scripts/rank.mjs --idea "why ships vanish in the Bermuda Triangle" --for shorts --goal explain --face no --budget free
```

Read the reason on each line. The ranks come from rules and the style data, so they are a start, not a verdict. F means it reads as slop or fights the brief. An original choice that no list expected is allowed to outrank the safe ones.

### Originality wins

When makers ask strangers to judge a faceless channel, the answers repeat: too crowded, generic AI pictures, a flat AI voice, nothing that could only come from this maker. YouTube stopped paying for mass-made, template and near-identical videos in July 2025 ("inauthentic content"). AI is allowed; AI as the whole process is not what people watch.

What wins instead:

1. **The right niche:** a small group of people with a real itch, not "everyone".
2. **An angle only you have:** your test, your trip, your trade, your opinion with proof.
3. **Visible effort:** research, a real voice, a look you built, shots you planned.
4. **Something new:** a format, a style or a mix of styles the niche has not seen. Use `node scripts/find.mjs --surprise 5` and the style mixer to find one.
5. **AI as a tool inside your process:** for boards, tests and parts, checked and changed by you.

## Stage 1. Idea

**Job:** find one idea worth the viewer's time.

- **First video:** finish this sentence: "Most people think ___, but really ___." That gap is your idea.
- **Getting good:** make a list of 20 ideas. Score each 1 to 5 on: would my viewer click, can I make it well, do I know something others don't. Keep the top three.
- **Pro:** look for outliers: videos with far more views than their channel usually gets. Ask why that one worked, then find your own angle on the same itch. Never copy the video itself.
- **No slop:** if the idea could come from typing "video ideas about X" into a chatbot, sharpen it until it could only come from you.

Read `guides/idea.md`. Tools: `node scripts/ideas.mjs --angles "topic"`, `--outliers videos.csv`, `--score ideas.txt`, `--series "topic"`.

**Hand on:** one idea in one sentence, and the promise it makes.

## Stage 2. Research

**Job:** get the facts right and find the surprising ones.

- **First video:** write down three facts, and where each came from.
- **Getting good:** two sources for every number, name or date. Keep a source list. Note the one fact that surprised you most; that is your hook.
- **Pro:** go to first sources (the study, the archive, the person). Look for the detail nobody else used: the exact number, the odd object, the quote.
- **No slop:** never let a chatbot be your only source. Made-up facts are the fastest way to lose trust. Check every name, date and number.

Read `guides/research.md`. Tools: `node scripts/facts.mjs --sheet "topic" facts.md`, `--check facts.md`, and `--script script.txt --facts facts.md` once the script exists.

**Hand on:** a fact sheet with sources and one surprise.

## Stage 3. Plan

**Job:** decide how it will be made before you make it.

Write a one-page plan:

- the promise (stage 1), the length and shape (stage 0)
- the vision in one sentence: what it means, not what it is about
- the direction: who you direct like, if anyone, from `node scripts/find.mjs --director list` (see `guides/direction.md`); it sets the story order, camera, cuts and sound
- the look: one style from this library, found with `node scripts/find.mjs`
- the way: filmed, drawn in code, made with a video model, or cut from footage
- the voice: your own, a voice tool, text only, or no words
- the music: your track, a made score, or none
- the money: what is free, what costs credits, and the total
- the date it goes out, then work backwards

- **First video:** one style, free tools, one sitting.
- **Getting good:** a test of one shot before the whole film.
- **Pro:** a budget line for each paid step, and a backup for each.
- **No slop:** choose the look on purpose. The default AI look is what you get when you skip this.

Read `guides/plan.md`. Tools: `node scripts/brief.mjs --brief brief.md`, `--check brief.md`, `--budget budget.txt --have <credits>`, `--schedule --post <date> --for <platform> --seconds <n> --way <code|ai|film|footage|mixed>`.

**Hand on:** the plan page.

## Stage 3c. Rights and safety

**Job:** make sure everything in the video is yours or has permission, and that nothing in it gets it struck.

- One row per asset in `rights.md`: what it is, where it came from, the licence, proof, and the credit line.
- Consent from every recognisable person and every cloned voice or face.
- The AI label and the paid-promotion label decided now, set at upload.
- **First video:** only your own work, YouTube Audio Library music and CC0 pictures.
- **Getting good:** the licence ladder by heart, releases from everyone you film.
- **Pro:** licences filed with the project, contracts that say who owns what.
- **No slop:** "no copyright intended" is not a permission; reposted clips with a voice on top are reused content.

Read `guides/rights.md`; `rights.mjs --sheet`, `--scan`, `--check` and `--disclose --for <platform>`. Check it again the day before posting.

**Hand on:** `rights.md` that passes.

## Stage 4. Script

**Job:** write every word the viewer hears or reads, and what they see while they hear it.

Read `guides/script.md`. Pick a method there (triple hook to open, then a story shape), write it, then run `node scripts/script.mjs --check script.txt`.

- **First video:** three parts: hook, the middle, the payoff. Read it out loud.
- **Getting good:** a two-column script (what we see, what we hear), timed by words per second.
- **Pro:** every line labelled with its beat, a rehook every 10 to 15 seconds, a table read, and two drafts cut by a third.
- **No slop:** no chatbot phrases ("let's dive in", "in today's fast-paced world"). The checker lists them.

**Hand on:** the script with times.

## Stage 5. Storyboard

**Job:** draw every shot before making any of them.

Read `guides/storyboard.md`, then run `node scripts/board.mjs script.txt boards` for a shot list, boards and an animatic.

- **First video:** stick figures in boxes, one per line of the script.
- **Getting good:** for each shot: size, angle, move, what changes. Use the camera styles (list page Camera and shots).
- **Pro:** an animatic: the boards cut to the voice track, so timing problems show before anything costs money.
- **No slop:** each board must show one idea that the words do not already say. A board that only shows the line being spoken is a wasted shot.

**Hand on:** a board per shot, or an animatic.

## Stage 6. Look

**Job:** choose and lock the style.

- **First video:** one style from this library. Print its prompt with `node scripts/find.mjs --prompt <slug>`.
- **Getting good:** mix two with `--mix`, and write a style card (colours, textures, lines, what never appears).
- **Pro:** a key frame approved before anything moves. Every later frame is compared with it.
- **No slop:** read `guides/no-slop.md`. Use your own brand colours and fonts inside the style's materials.

**Hand on:** the key frame and the style card.

## Stage 7. Camera

**Job:** decide size, angle, lens and move for each shot.

Read `guides/camera.md`. Get a recipe with `node scripts/camera.mjs --pick <feeling or job>`, write a camera card per scene, and check the board script with `node scripts/camera.mjs --check script.txt`. Use the camera styles in the library (for example `dolly-zoom`, `over-the-shoulder-shot`, `extreme-close-up`).

- **First video:** wide to set the place, close for feeling, one move at most per shot.
- **Getting good:** each move has a reason: reveal, follow, press in on a thought.
- **Pro:** plan the cut between shots: match cuts, eyelines, the 180 degree line.
- **No slop:** not every shot pushes in slowly. Mix still shots, moves, lengths.

**Hand on:** a shot list with size, angle and move.

## Stage 8. Light

**Job:** make the light tell the feeling.

Read `guides/lighting.md`. Write one light card per scene.

- **No slop:** light from a source you can point at. "Cinematic lighting" is not a light.

**Hand on:** a light card per scene.

## Stage 9. Make

**Job:** turn boards into pictures and sound.

Filmed: shoot the widest shot first, record clean sound, keep a slate or clap at each take. Drawn in code: follow the style's video plan (`node scripts/find.mjs --video <slug>`). Video model: approved still first, price agreed, then the clip.

- **First video:** one take you are happy with beats ten you are not.
- **Getting good:** shoot extra: a cutaway, a reaction, room sound.
- **Pro:** a check sheet after each scene, compared with the key frame.
- **No slop:** look at every frame before you accept it. Extra fingers, melting text and swimming faces are not "fine at phone size".

Read `guides/shooting.md` for filmed shots, `guides/ai-video.md` for video-model shots and `guides/characters.md` for any person who appears in more than one shot. Tools: `node scripts/make.mjs --shoot script.txt`, `--video script.txt --style <slug>`, `--lint "prompt"`.

**Hand on:** all shots, named by scene and shot number.

## Stage 10. Edit

**Job:** shape the pieces into the story.

Each kind of video has its own edit: read `guides/editing.md` and print yours with `node scripts/edit.mjs --list`, then `node scripts/edit.mjs <kind>` for its pace, cuts, words and a cut list. Add editing styles from the list page Video editing that fit that kind.

- **First video:** cut out every pause and every line the viewer does not need.
- **Getting good:** cut on action, J and L cuts, a change of picture every few seconds in short videos.
- **Pro:** a rough cut for story, a fine cut for rhythm, a lock. Watch it once muted and once with eyes closed.
- **No slop:** not the same transition and whoosh on every cut. Let some cuts be plain.

**Hand on:** a locked cut.

## Stage 11. Sound

**Job:** voice, dialogue, music, sound effects and the mix.

- **Voice and dialogue:** record close to the mouth in a soft room. Remove breaths only where they distract.
- **Music:** your own track, licensed music or a score made for this film. Find its beats with `node scripts/beats.mjs` and cut on them.
- **Sound effects:** a sound for what we see, not for every cut.
- **Mix:** voice on top. Music under the voice by 16 to 20 dB. Aim for about -14 LUFS for most online platforms.
- **No slop:** the same synth bed from start to end. Let the music change when the story turns.

Read `guides/sound.md`. Mix and check with `node scripts/mix.mjs`.

**Hand on:** a mixed track.

## Stage 12. Finish

**Job:** colour, effects, titles and captions.

- **Colour:** match shots to each other first, then give the look.
- **Effects:** only what the story needs, and few enough that each one is finished.
- **Captions:** big, high on the screen for 9:16 (out of the buttons), short lines, checked spelling.
- **Pro:** export once per platform, at its own shape and length.
- **No slop:** captions that pop one word at a time in the middle of every video are the default look. Choose a caption style that fits the film.

Read `guides/colour.md`, `guides/vfx.md` and `guides/captions.md`. Tools: `grade.mjs` (check, balance, match, looks), `captions.mjs` (styles, burn-in, subtitle file, check), `export.mjs` (a file per platform, and a check).

**Hand on:** the final file for each platform.

## Stage 12b. Test screening

**Job:** watch 3 to 5 fresh viewers watch the finished cut, before anyone else does.

- On a phone, saying nothing first. Note the second each one looks away; ask what it was about, where they got bored or lost, and whether they would send it to someone.
- Two or more drifting at the same moment is a real problem; one is taste.
- **First video:** two people, fix the worst moment.
- **Getting good:** 3 to 5 people from your niche, one re-cut.
- **Pro:** every video, and the drift points compared with the retention line after posting.
- **No slop:** "did you like it?" gets politeness. Ask where they drifted.

Read `guides/screening.md`; `screen.mjs --sheet` and `screen.mjs --read`.

**Hand on:** `screening.md` with real viewers, and the changes made.

## Stage 13. Package

**Job:** the title, thumbnail or cover, description, tags and the first line.

The packaging is the promise. It is written before or with the script, and checked again here. Read `guides/publishing.md`; make the thumbnail and cover with `node scripts/thumb.mjs` and check the words with `node scripts/publish.mjs --check`.

- **Title:** the promise in under 60 characters, words the viewer would search, a gap they want closed.
- **Thumbnail or cover:** one subject, one feeling, three words at most, readable at the size of a stamp.
- **Description:** the first two lines say what it is and why to watch. Then sources, chapters and links.
- **Tags and hashtags:** a few exact ones, not a wall.
- **Pro:** two or three thumbnails tested against each other where the platform allows it.
- **No slop:** the title and thumbnail must not promise what the video does not give.

**Hand on:** title, thumbnail, description and tags per platform.

## Stage 14. Publish

**Job:** put it out at the right time, the right way.

- Post when your viewers are online (your analytics show it).
- Fill every field: chapters, captions file, language, end screen, pinned comment.
- **Pro:** a checklist per platform, so nothing is forgotten.

**Hand on:** the live links.

## Stage 15. Promote and distribute

**Job:** help the right people find it, on every channel it was planned for.

- **Distribution plan:** where every version goes, owned (your list, site, community), rented (the platforms) or borrowed (collaborations, press, festivals), and what each points to. Written with the brief, because it changes what you make.

- Answer the first comments in the first hour.
- Cut a short from the long video, or a long from a series of shorts.
- Share where your viewer already is, in their words, not as an advert.
- **No slop:** no bought views or comment spam. Platforms find out and push you down.

Read `guides/promote.md`; `promote.mjs --plan` lays it out by date.

## Stage 16. Measure and learn

**Job:** read the numbers and decide what to make next.

| Number | What it tells you | If it is low |
|---|---|---|
| Click-through rate | The title and thumbnail worked | Change the packaging |
| Viewed versus swiped away | The first second worked | Change the hook |
| Average view duration and retention | The story held | Look where the line drops and fix that kind of moment |
| Shares and saves | It was worth something | Give more value, fewer words |
| Follows from the video | They want more | Promise the next video at the end |

- **First video:** write down three numbers after 48 hours.
- **Getting good:** compare each video with your last five.
- **Pro:** change one thing per video and keep a log of what you changed and what happened.

Read `guides/measure.md`; `measure.mjs --read` compares each video with your usual and names the part to fix.

**The second brain.** Keep every video in its own folder next to the others, record your choices with `project.mjs pick look film-noir` (also hook, thumb, music, voice, director, title) and log the numbers with `project.mjs log`. Then `project.mjs learn` compares every pick with your usual views, click-through and retention across all your videos and saves `brain.json`: under 3 videos a pick is a hint, 3 or more all the same way and over 10% is a rule (keep it or stop it), anything else is mixed. `project.mjs new` lists what worked and what did worse before you start, and `project.mjs next` shows the lessons for the stage you are on.

## Stage 17. Make money

**Job:** decide how this video earns, and log what it did.

- Five streams: the platform's ad share, affiliate links, sponsors, your own product, client work. Ad share is usually the smallest.
- **First video:** no plan around ad money; one honest affiliate link if you show a tool.
- **Getting good:** a media kit, a sponsor price from your median views, how far the programme is.
- **Pro:** a sponsor calendar, your own product, earnings per video so the second brain shows which kinds pay.
- **No slop:** sponsor reads that hide they are paid, and channels made only for high ad rates with nothing to say.

Read `guides/money.md`; `money.mjs --check`, `--estimate`, `--sponsor`, `--plan`. Log it with `project.mjs log --earned`.

**Hand on:** `money.md` and the earnings logged after a month.

## Stage 18. Archive and reuse

**Job:** keep what the next video needs, back it up, and pick what to make next.

- Pack the project (files, checksums, picks, results, licences), keep reusable parts in a library, back up three copies.
- Turn the video into the next ones: part 2, the opposite, the same format on a new topic, a series, other shapes and languages.
- **First video:** copy the folder to a second drive and write one thing you would change.
- **Getting good:** a library with your character, sounds and thumbnail template.
- **Pro:** every project packed, a series planned from the numbers.
- **No slop:** reuse parts, never whole videos with a new title.

Read `guides/archive.md`; `archive.mjs --pack`, `--keep`, `--library`, `--next`.

**Hand on:** `archive.json`, the backups, and the next idea in `ideas.txt`. Then go back to stage 1 with what you learned.

## Run it with agents

Each project runs only the stages it needs: `node scripts/project.mjs road <folder>` adds the five film-set stages (finance, crew, locations, schedule, deliver; `guides/production.md`) when the project films real people or places, and skips a stage that does not fit with the reason. The maker sees the road at Stop 1.


Each stage can be done by its own agent: a producer, ideas, researcher, planner, rights clearer, writer, board artist, art director, cinematographer, gaffer, maker, editor, sound designer, finisher, test screener, packager, publisher, promoter, analyst, business manager and archivist. The five film-set stages have their own agents too (line producer, casting director, location manager, 1st assistant director, distribution manager): 26 in all. Each one reads the project folder, does only its stage, hands in its files at its gate and stops. A stage whose check passes is approved by that check; the maker says yes only at the two stops (after light, after package) and at posting, and sees everything since the last stop there (`--every` to approve every stage yourself).

```sh
node scripts/agents.mjs list                      # the 26 agents (21 core, 5 film-set), what each hands in and what the maker approves
node scripts/agents.mjs go <folder>               # the whole road in one command, one line per stage (--every: you OK every stage)
node scripts/agents.mjs run <folder>              # which agent works next, or which gate waits for you
node scripts/agents.mjs brief script <folder>     # the full task for the writer: brief, picks, your own lessons, tools, rules
node scripts/agents.mjs gate script <folder>      # what was handed in and whether the check passes
node scripts/agents.mjs gate script <folder> --approve --maker-said "<their words>"
node scripts/agents.mjs gate script <folder> --redo "the hook is too slow"   # the note goes into the next brief
```

In Claude Code the plugin ships one subagent per stage, named after the stage, that runs its brief and stops at its gate. In any other assistant, paste the brief to a helper or follow it yourself. A brief for a stage whose earlier gate is not approved is refused, so no agent runs ahead of the maker. No agent spends credits or money without the maker's yes on the amount, and the maker presses publish.

## The short version

Purpose, idea, research, plan, rights, script, boards, look, camera, light, make, edit, sound, finish, screening, package, publish, promote, measure, money, archive. Then the next video starts at purpose again, with what this one taught.

## The loop

The last stage feeds the first stage of the next video. For a channel, run the stages inside the content loop (`guides/loop.md`, `scripts/loop.mjs`): each video tests one change, the numbers come in at 2, 7 and 28 days, and the formula keeps what wins.

## A team per stage

Board, look, make and sound each host craft agents (the director, costume, makeup, VFX, score, voice, song and the rest) when the film needs them. They work on separate sheets, so they can work at the same time.

- `node scripts/agents.mjs team <stage> <folder>` (or `agents.mjs go <folder> --team`) lists the stage's own agent and every craft that applies, one brief each, to start at once in their own chats or subagents.
- Each department is locked by the chat that took it: a second chat on the same department is refused, the others stay free.
- The stage is handed in once, when `agents.mjs tree <stage>` shows every sheet closed; the watchdog reviews once, after all of them.
- In make: the pilot shot goes first and alone, and the maker approves it. Then free renders of shots that do not depend on each other may run side by side. Paid shots stay one at a time, with the price said and `spend.mjs --check` run on the batch total first.

Built from: [Yeachan-Heo/oh-my-claudecode](https://github.com/Yeachan-Heo/oh-my-claudecode) (MIT): a team of agents started together on one task, each with its own lane, joined at one review.
