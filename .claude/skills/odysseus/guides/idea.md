# Idea guide

The idea decides most of a video's views before a frame is made. A great edit cannot save an idea nobody wants to click, and a plain edit of a great idea still travels. This guide covers where ideas come from, finding outliers, angles, testing an idea before you make it, series, and choosing, at three levels.

```sh
node scripts/ideas.mjs --angles "octopus intelligence"   # 16 ways into one topic, each with a draft title and a hook stance
node scripts/ideas.mjs --series "castles"                # repeatable formats for a topic or channel
node scripts/ideas.mjs --outliers videos.csv             # videos that beat their channel's usual views, and what they share
node scripts/ideas.mjs --formats videos.csv              # channels whose format works every time, judged by the worst video
node scripts/ideas.mjs --spread "topic" --n 12 --kind hooks   # a step that pulls answers from the unlikely end, not twelve near-twins; then --spread-check list.txt (exit 2 on near-twins)
node scripts/ideas.mjs --score ideas.txt --for shorts    # rank your list: clear, gap, specific, stakes, plus your own scores
```

<!-- contents -->
**Contents:** What a good idea is · Where ideas come from · Demand · Outliers · Proven formats · Niche teardown: from what is blowing up to the maker's scripts · Their own words · Angles: many ways into one topic · Options that are really different · Sharpen the idea · Test before you make · Scoring a list · Series · Short-form ideas · No slop in ideas · Check before you move on · Levels
<!-- /contents -->

## What a good idea is

A good video idea is a **promise to a particular viewer** that they want kept. Say it in one sentence:

> For **[who]**, this shows **[what they will see or learn]**, which matters because **[what they get or feel]**.

Then test it with five questions. A strong idea gets a clear yes to all five.

| Question | Asks | Weak | Strong |
|---|---|---|---|
| Who is it for? | A viewer you can picture | "Everyone interested in science" | "People who've used GPS and never wondered how it works" |
| Would they click? | Is there a gap between what they think and what is true? | "Facts about the ocean" | "Why the ocean is blue (it isn't the sky)" |
| Can you show it? | Is there a picture, an object, a test, a map? | "The history of economics" | "The man who sold the Eiffel Tower twice" |
| What is your edge? | What do you know, have or can do that others can't? | A summary of other videos | Your own test, your trade, your place, your archive |
| What does it promise? | Can the video keep the promise? | A title the video can't pay off | A title the last minute proves |

## Where ideas come from

1. **Your own questions.** Keep a note on your phone. Every time you think "wait, why…?", write it down. These are the ideas only you have.
2. **Your viewers' comments.** Questions under your videos and in your niche are ideas people have already asked for.
3. **Outliers.** Videos that did far better than their channel usually does (next section). They show an itch that the audience has right now.
4. **Search.** What people type into YouTube or TikTok search: the search bar's suggestions, "people also ask", and keyword tools. Search ideas keep earning views for years.
5. **Old ideas, new angle.** A topic that worked ten years ago, told with a new picture, a new test or new facts.
6. **Things in the news, explained.** The question behind the headline ("why does this keep happening?"), not the headline itself.
7. **Your life and work.** Your job, your town, your hobby: the details insiders know and outsiders don't.

## Demand

Before scoring a list, ask whether anyone is looking. `node scripts/demand.mjs "the odyssey" "ramayana"` (or `--file ideas.txt`) is free and needs no key:

- **Searched**: what YouTube's search box completes the topic to. These are the words people type, so they are the title's words. ASKED means six or more completions keep the topic's words, NICHE two to five, QUIET none.
- **Interest**: the topic's Wikipedia article, its readers a day over the last 30 days against the same days a year before (rising, steady, falling), and its busiest day in the last 90. A busy day 3x or more a normal one points to a film, an anniversary or a news story: ride it.

It says where each number came from and never guesses one. For volume and competition numbers, vidIQ's keyword research is the paid next step (ask before spending its credits). What is rising today across platforms: `node scripts/listen.mjs rising` (guides/listen.md).

## Outliers

An outlier is a video that got far more views than its channel's usual video. It shows that the **idea and packaging**, not the channel's size, did the work, so it is the most useful thing to study.

1. **Collect** 20 to 50 recent videos from 5 to 10 channels in your niche, with title and views: from YouTube Studio, a spreadsheet, or a tool such as vidIQ or NexLev. Save as `title,views,channel`.
2. **Run** `node scripts/ideas.mjs --outliers videos.csv`. It divides each video's views by its own channel's middle (median) views, lists those at 3 times or more (`--times 2` for a gentler cut), and shows what the outliers share against the rest: questions, numbers, "why/how/what if", personal "I", money, superlatives, versus, names, title length and words.
3. **Ask of each outlier:** what itch did it scratch, for whom, and what was the picture? Write the itch in one line ("people want to see a thing everyone says is impossible").
4. **Find your own angle on the same itch** with `--angles`. Never copy the video, its title or its thumbnail.

**Example (Veritasium, 30 videos, December 2026).** At 1.5 times the median, the six outliers had no questions and no numbers in their titles, while a third of the other videos had each. They were bold statements of something hard to believe ("The Closest Thing We Have to Alien Technology", 6.9 times; "There Is Something Faster Than Light", 1.7 times) or a personal first-hand promise ("I finally saw quantum physics with my own eyes", 2.3 times). For that audience, a confident impossible statement beat a question. Six outliers is a hint, not a rule; check it on your own niche.

## Proven formats

An outlier is one video that beat its channel. A **proven format** is a whole page where every video did well, which says the format itself is wanted, not one lucky title. For starting a channel, the format matters more than any single hit.

1. **Judge a page by its worst video.** Save the page's videos as `title,views,channel` and run `node scripts/ideas.mjs --formats videos.csv` (`--floor` is the views every video must pass, 50,000 by default). A young page (30 videos or fewer) where even the weakest passed the floor is **steady**: worth studying. A page with a few giant hits among many flops is a **lottery**: skip it, however big the hits.
2. **Move it, don't copy it.** Take the format and its itch, then change one of these:
   - **The place or the year.** A format that worked on one platform, or a few years ago, and barely exists where you post: an old picture-slideshow story rebuilt as an animated video, a vertical trend made as a long video, a format from another language.
   - **The look.** The same shape in a style nobody in that niche uses (a "what if" told in a blocky game look, a story told in low-poly 3D). `find.mjs --like <slug>` finds a neighbour look.
   - **The topic.** Keep the shape people love and swap the subject ("how to survive X" with an X nobody has done).
   - **The audience.** The same format for viewers who have never seen it (a gaming format for a sports crowd).
   - **The question.** "What if X" becomes "why X", "how X", or "X vs Y".
3. **Check the gap.** Search the platform for the moved version. If it already has a dozen steady pages, move it again.

**Event waves.** Before a big release (a game, a film, a phone, a sports final), new pages appear around it and many grow in weeks. The formats that repeat: everything to know before it comes out, what the new one can do that the old one could not, how big it is (maps or objects compared), the history of how it was made, an hour-by-hour first day, the last day with the old one, fan-made extras (a radio station, a loading screen, a poster), and "what if" shorts set in its world. Start before the date, use only footage and names you have the rights to (`guides/rights.md`), and expect the wave to fade within weeks of release.

(The ideas in this section are credited in `CREDITS.md`.)

## Niche teardown: from what is blowing up to the maker's scripts

When the maker wants to know what works in their niche and wants scripts built on it, work like a forensic analyst first and a writer second: trust data, doubt every result, never trust a fluke. **A wrong number is worse than a missing one**: write "not available" and move on, and mark every claim DATA (from a tool, with its date) or GUESS.

1. **Ask first** (the intake already covers it): the niche in one line, their channel link or "none yet", Shorts, long or both, who the viewer is and what they want, and the goal in 30 days (views, subscribers or sales).
2. **Search like a viewer.** Eight phrases a viewer would type (questions, "how to", "vs", mistakes, results). For each, the top videos of the last 30 days and of all time, from the stats tool the maker has (vidIQ, YouTube search, a spreadsheet): about 40 videos with title, channel, views, likes, comments, published date, length, link and the channel's middle views over its last 10 videos. Save as `videos.csv`. With a free YouTube key, `node scripts/niche.mjs fetch "<phrase>; <phrase>" --channels @a,@b` makes that file by itself, each channel's real middle views included.
3. **Rank the outliers:** `niche.mjs rank videos.csv --mine <their subscribers> --out outliers.txt`. OUTLIER SCORE = views / the channel's middle views over its last 10 videos; views per day so old videos do not win by age; a big number from a big channel is scale, not an outlier; channels near the maker's size win ties. Fewer than 6 real outliers: say so and do not stretch the conclusions.
4. **Tear down the top 10:** `niche.mjs teardown <folder>` writes one file per video. Fill each from the page, transcript and comments: the exact title and its trigger, tags, thumbnail, the first 30 seconds word for word and the hook type, the beats with timestamps, length, where the payoff lands, how often a new idea starts, sound, the top 20 comments grouped, and two sentences on why it worked, from this data only.
5. **Patterns:** `niche.mjs patterns <folder>`. What repeats in 4 or more of 10 is a PATTERN, 2 or 3 a SIGNAL, once is noise. For each pattern: the count, one exact example and the rule to copy (title formula, hook type, structure, length).
6. **Gaps:** `niche.mjs gaps comments.txt --answered titles.txt`. Questions asked many times and answered by none of the videos: demand with no supply, the best topics, with the number of comments behind each.
7. **The maker's voice** (`guides/script.md`, "Voice DNA") before a word is written.
8. **Packaging lab, retention map, scripts:** titles and thumbnails as in `guides/publishing.md` ("Packaging lab"); scripts from the maker's raw material on the retention arc, a new idea at least every 45 to 60 seconds in long videos and no stretch over 90 seconds without one. Copy the mechanic, never the content: no reused sentences, examples or titles.
9. **Audit before showing:** a table `claim | source | DATA or GUESS | passed` checked with `niche.mjs audit claims.md`; a hook not from the data, a copied sentence, an unsourced number, a title over 60 characters or a line that breaks the voice rules fails and is rewritten.
10. **The plan:** which video goes first and why, what each links to, the one number per video that decides after 7 days whether to make more (click rate, average view duration, new subscribers), and two Short cut-downs per long video (the line to start on, the line to stop on, the on-screen hook). End with **WHY THIS COULD FAIL**: each risk in one line, with its fix.

Every file starts with its date and the source of its data. Nothing is posted, uploaded, changed or deleted without the maker's yes.

## Their own words

Titles, hooks and first lines land when they use the words your viewer already uses, not the words you would use to describe it.

1. **Read where they talk without a filter:** comments under the top videos in your niche, the subreddits and forums they use, one- to three-star reviews of the thing you are explaining, the "people also ask" questions.
2. **Copy phrases word for word** into `words.md` in the project, each with where and when you found it. Mark how often a phrase comes back and how strongly it is said.
3. **Use the most repeated phrase** in a title, the hook or the first line, and the words they avoid nowhere. Never invent a quote and never put a real person's words on screen without the source in `facts.md`.

(After the customer-research and product-marketing skills of Corey Haines' marketingskills, MIT.)

## Angles: many ways into one topic

A topic is not an idea. "Octopuses" is a topic; "why octopuses die right after they have babies" is an idea. `--angles` gives 16 ways in:

| Angle | Ask |
|---|---|
| The myth | What do most people believe that is wrong? |
| The real reason | Why is it the way it is? |
| How it works | What is the mechanism, step by step? |
| What if | What happens if it is pushed to an extreme? |
| The cost | What is the price, the waste or the money behind it? |
| The origin | Where did it start? |
| The person | Whose life did it change? |
| The mistake | What error do almost all people make? |
| The failure | When did it go wrong? |
| Ranked | Every kind, from worst to best |
| Versus | Two of them side by side |
| The scale | How big, small, old or fast is it really? |
| Inside | Where do cameras not usually go? |
| I tried | What happened when you did it yourself? |
| The future | Where is it going? |
| The one detail | Which small thing explains the whole? |

Write five or six angles for your topic, then pick the one that only you can make best.

## Options that are really different

From scenario-labs/skills (MIT). Before showing choices, write the obvious answer down, and the answer that only dodges the obvious. Neither goes on the list.

- **Keep the plain version** as a control, so each option is judged against it.
- **Ways to move away from it:** flip a limit, add a limit, join two unrelated worlds, keep the purpose and change the surface, follow a chain of associations a few links out.
- **Write 5 to 10, drop the most likely ones,** and keep options from near, middle and far.
- **Show 3 or 4 that rule each other out,** on a named axis, with labels of the same form. No filler option.
- **Each option:** a title, what it aims for, when it wins, when it fails, and how likely it is to work.
- **Show what you threw away,** offer "none of these", and ask for the pick before the reason. Ask what they would steal from the others.
- **Change the order** of options each round, so the first is not always picked.

## Sharpen the idea

A first idea is usually too broad. Make it:

- **Smaller.** One thing, one place, one person, one moment. "The history of castles" becomes "how one castle survived 14 sieges".
- **Specific.** A number, a name, a date, a place. Specific is believable; vague sounds like everyone else.
- **Surprising.** Put the gap in words: "most people think ___, but really ___" (see the triple hook in `guides/script.md`).
- **Visual.** Name the picture: the object, the test, the map, the face. If you can't picture the thumbnail, the idea isn't finished (see `guides/publishing.md`).
- **With stakes.** What is won, lost, risked, the biggest, the worst, the first, the last?

## Test before you make

Write the packaging first. Before any script, write **three titles and sketch one thumbnail**. If none of them makes you want to click, change the idea, not the title.

- **Title test:** would your viewer click this over the two videos beside it in their feed?
- **Thumbnail test:** one picture, readable at the size of a stamp (`thumb.mjs` makes a test sheet).
- **Explain test:** say the idea to a friend in one sentence. Do they ask a follow-up question? Good. Do they say "cool" and move on? Sharpen it.
- **Search test:** type the idea into YouTube. If the top results are old, thin or poorly made, there is room. If they are great, you need a much better angle, not the same video again.
- **Pay-off test:** can the last minute prove the title? If not, the video breaks its promise and viewers leave.

## Scoring a list

Keep a list of 20 or more ideas. Score each 1 to 5 on three questions that only you can answer:

- **click:** would my viewer click this?
- **make:** can I make it well, with what I have?
- **edge:** do I know, have or can I do something others can't?

```
# ideas.txt
Why octopuses die right after they have babies | click 5 | make 4 | edge 3
The man who sold the Eiffel Tower twice | click 5 | make 4 | edge 4
Interesting facts about octopuses | click 2 | make 4 | edge 2
```

`node scripts/ideas.mjs --score ideas.txt` ranks them. Your scores count twice as much as the text signals the tool reads from the words: how clear (short, plain), the gap (why, how, what if, the mistake, a character who did something), how specific (numbers, names; vague words lose points) and the stakes. Chatbot phrases ("ultimate guide", "everything you need to know", "fun facts") are marked slop. It prints what to sharpen in the top ideas. The text signals only read words; your scores, and the five questions, decide.

## Series

A series is one promise kept many times: the same shape and look, with a new subject each time. Viewers who liked one come back for the next, and you get faster at making them.

- `node scripts/ideas.mjs --series "castles"` lists 12 formats (explained in 60 seconds, every one ranked, the real story of, what if, cheap vs expensive, day by day, map of, answering your questions, before and after, mistakes, the timeline, small detail).
- **Write 10 episode titles before you start.** If you can't, it isn't a series yet.
- **Same shape, new surprise.** Keep the format fixed; change the subject and the twist every time.
- **A character series:** one cast, one set, a small new situation each episode. Keep the set and the cast; change only the situation. Wordless actions (a baby, a pet, an old couple doing something) travel to every language, and a returning cast gives people a reason to come back (`guides/characters.md` keeps them the same).
- **Let the numbers choose.** After five episodes, make more of the kind that did best.

## Short-form ideas

- **One idea, one picture, one surprise.** If it needs a minute of set-up, it is a long video.
- **The idea must show in the first second,** with no sound (most people scroll muted).
- **Loopable ideas** (the end leads back to the start) and **"wait, what?" ideas** (a picture that makes no sense until the end) travel furthest.
- **A Short can test a long idea.** If the Short does well, make the long version.

## No slop in ideas

- No idea you could get by asking a chatbot for "video ideas about X". Sharpen it until it could only come from you.
- No "top 10 facts", "everything you need to know", "ultimate guide" or list of things anyone can find.
- No title the video can't pay off. Bait loses viewers in the first 30 seconds and teaches the platform to stop showing you.
- No copying an outlier's title, thumbnail or script. Take the itch, not the video.
- No trend chasing in a niche where you have no edge.
- No idea without a viewer: "for everyone" means for no one.

## Check before you move on

1. The idea is one sentence: who, what they see, why it matters.
   - **It earns its place:** it has at least one of the maker's depth, the maker's access (they were there, they have the thing), or a contrarian take they can back. None of the three: it is not different enough to make.
   - **Not a repeat:** check it against the channel's past topics (`project.mjs` history, the brain). A topic already covered comes back only with something new (more depth, a new format, an update, an answer to comments, another platform); "the same, made better" is not enough, and a past hit (1.5 times the channel's usual or more) raises the bar.
   - **The brief has six lines:** the video in one sentence, why now, what only this maker brings, two or three opening lines to test (a statement, a command, a question; statements and commands open most hits), where it sits (finds new viewers, builds trust, or asks for the sale) with its one call to action, and how it is cut down for other places.
2. It passes the five questions: who, click, show, edge, promise.
3. You have three titles and a sketch of the thumbnail, and you'd click one.
4. You know the picture that carries it.
5. You know how the last minute keeps the promise.

**Hand on to research (`guides/lifecycle.md` stage 2):** the idea in one sentence, the promise, the angle, and the one fact that needs checking first.

## Levels

**First video.** Finish the sentence "most people think ___, but really ___". Make sure you can show it. Write three titles before anything else.

**Getting good.** Keep an idea list of 20 or more. Score it with `ideas.mjs --score` and your own click, make and edge scores. Run `--angles` on your best topic and pick the angle only you can make. Check the search results before you commit.

**Pro.** Study outliers in your niche every month with `--outliers` and write down each itch; before starting a new channel, find a steady format with `--formats` and move it. Build series around the formats that work for you. Test ideas as Shorts before long versions. Keep a record of every idea's scores beside its real results (`guides/lifecycle.md` stage 16), so your scoring gets better each month.
