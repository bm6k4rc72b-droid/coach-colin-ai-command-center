# Publishing guide

How to package and post a video: the thumbnail or cover, the title, the description, tags and hashtags, the caption, and the checklist for each platform. The packaging is the promise the viewer clicks on. A great video with weak packaging is a video nobody sees.

The tools:

```sh
node scripts/thumb.mjs --pic frame.jpg --text "Most people|rinse rice|*WRONG*" --look yellow-box out
node scripts/thumb.mjs --fonts out --text "MACH 3.2" --match "black|bold|condensed"   # the hook words in every heavy font on this computer, on one sheet
node scripts/thumb.mjs --qr "https://your.link" out --pic logo.png   # a QR code for an end card or a poster, read back before it is handed over
node scripts/publish.mjs --plan --for youtube,shorts,reels,tiktok,facebook
node scripts/publish.mjs --check package.txt
```

`thumb.mjs` makes a YouTube thumbnail and a vertical cover from one picture, in a chosen look, inside each platform's safe area, and a test sheet that shows them at the size people really see them. `publish.mjs --plan` prints the checklist for each platform; `--check` checks your title, description and hashtags against the limits and against slop.

<!-- contents -->
**Contents:** Write the packaging first · Platform table · Thumbnails and covers · Titles · Descriptions and captions · Tags and hashtags · Post it · Promote · Measure · Levels
<!-- /contents -->

## Write the packaging first

Write the title and sketch the thumbnail before the script, not after the edit. If you cannot make a title and a picture that you would click, change the idea, not the packaging. Then check them again when the video is done: they must promise what the video gives, no more.

## Platform table

Numbers change; check in the app before you post.

| | YouTube long | YouTube Shorts | Instagram Reels | TikTok | Facebook Reels |
|---|---|---|---|---|---|
| Shape | 16:9 | 9:16 | 9:16 | 9:16 | 9:16 |
| Thumbnail or cover | 1280x720 or larger, under 2 MB from a phone | Chosen frame, or an upload in Studio on a computer | 1080x1920, shown cropped to 3:4 on the profile | Chosen frame with text, or an upload | Chosen frame, or an upload |
| Where people see it | Home, search, suggested: as small as a stamp | Shorts feed shows the video, not the thumbnail; the cover shows in search and on the channel | Profile grid (3:4 crop), Explore, feed | Profile grid, search | Feed, Reels tab |
| Title or caption | Title up to 100 characters, about 60 to 70 seen; description up to 5,000, about 150 seen | Title up to 100 | Caption up to 2,200, first line seen | Caption, first line seen | Caption, first line seen |
| Hashtags | 3 to 5; the first three show above the title; too many and all are ignored | 2 or 3 | 5 at most (since December 2025) | 3 to 5 | 1 to 3 |
| Keep words out of | The bottom right corner (the time) | Top and bottom bands, right edge (buttons) | Top 15%, bottom 35%, right edge | Top 15%, bottom 35%, right edge | Top 15%, bottom 35%, right edge |

### Chinese platforms

`node scripts/publish.mjs --plan --for douyin,xiaohongshu,bilibili,kuaishou,channels` gives the checklist for Douyin, Xiaohongshu (RedNote), Bilibili, Kuaishou and WeChat Channels, and `--check` checks a package against their title and caption limits. China's rules for labelling AI content (from 1 September 2025) need a visible AI label on AI-made pictures, voices and video, and each platform has an AI-generated declaration to tick when posting: tick it every time AI made any of it. The limits change often; `scripts/fresh.json` says when they were last checked. Image posts for Xiaohongshu: `node scripts/carousel.mjs` (guides/carousel.md).

## Thumbnails and covers

### What makes one work

1. **One subject.** One face, one object, one place. Two at most, if the video is a comparison.
2. **One feeling.** Surprise, fear, joy, doubt. A face showing it, close and big, beats any text.
3. **Three or four words at most.** They add to the title; they never repeat it. Title "I lived on one dollar for a week", thumbnail "Day 3..." not "One dollar for a week".
4. **The brightest spot is where the eye goes first.** Put the most important thing there: the face, the word, the object.
5. **Big contrast.** Light on dark or dark on light. A thumbnail that is all mid-tones vanishes.
6. **Readable as a stamp.** It must still work at 168 pixels wide and in black and white. `thumb.mjs` makes that test sheet; look at it every time.
7. **A gap.** Show the moment before the answer: the lid half open, the face before the reveal, the X on the map.
8. **A series look.** The same type, colour and layout across a series, so people know it is you before they read.

### The yellow-box look

The layout that many top channels use, studied from a reel comparing two thumbnails (one got about 7 times the views of the other):

- A dark, plain wall behind (charcoal, a soft vignette), not a busy bright room.
- The face on the right, 40 to 45 percent of the width, close, looking into the lens with a strong expression.
- Three short lines on the left, white, extra heavy, lowercase, left-aligned. Each line is about a fifth of the frame's height.
- The **whole last line** in a solid **yellow box (about #FFEE00) with black text**, not just one word.
- A soft dark shadow under the words and the box, so they lift off the wall.

Frame by frame, the losing version had a bright office, a calm face, title case and a red box on one word.

Why yellow: on a screen yellow is almost as bright as white (about 93 against white 100, red 21, blue 7), so a yellow box is the brightest patch and is read first, even before the face. Treat this as a rule of brightness, not magic: the test was not controlled, and channel size, expression and wording also differ. Use one accent colour only; if the room is yellow, the box must be another colour that is still the brightest patch.

### Not everything is yellow

The yellow box is one tested layout for one kind of video (a person giving advice). The rule underneath is **one bright accent that stands apart from the picture**. Other strong channels never use yellow:

- **Picture only:** no words at all; a striking frame, one subject, strong light (documentaries, travel, art).
- **Illustrated:** the video's own drawn style, a character and an object, no photo (animation and explainers).
- **Map or diagram:** one place or one part circled, the rest quiet (history, geography, engineering).
- **White type on black,** small and calm (essays, film channels).
- **A colour that belongs to you:** the same accent on every video, so people know it is you before they read.

`thumb.mjs` now picks the accent from the picture when you do not give one: the bright colour furthest from the picture's own colours (orange on a blue sea, cyan on green, lime on purple). Give your own with `--accent "#hex"`, or `--accent auto` to let it choose. Only the yellow-box look keeps yellow by default.

Make it: `node scripts/thumb.mjs --pic face.jpg --text "I tried|living on|*\$1 A DAY*" --look yellow-box out`

### The looks in thumb.mjs

| Look | For | Text |
|---|---|---|
| yellow-box | Talking heads, advice, stories with a face | 2 or 3 short lines, the last in a box |
| big-word | One strong word over a strong picture | 1 or 2 words |
| number | A price, a count, a record | A number and 1 or 2 words |
| versus | Two things compared | Two labels; needs `--pic2` |
| before-after | A change: repair, makeover, progress | Two labels; needs `--pic2`; the first picture is dulled |
| question | A mystery, a "why" | A short question in a band |
| quote | Interviews, true stories, essays | The quote, then `*who said it*` |
| top-hook | The first frame of a reel or TikTok | A hook in capitals at the top |
| clean | Documentary, art, calm channels | One small line, or none |
| circle | Pointing at one detail in a wide picture or a map | 1 to 3 words; `--point x,y` |

Add `--badge "PART 2"` for a series or length badge in the top corner, away from the time stamp. Use your own brand font and colours: `--font brand.ttf --accent "#00E0B0"`.

Every look has a page with a picture and a prompt in the style list "Thumbnails and covers", for example `yellow-box-thumbnail`, `versus-thumbnail`, `top-hook-cover` and `reel-grid-covers`:

```sh
node scripts/find.mjs thumbnail --section "Thumbnails and covers"
```

### What changed views

When creators changed a thumbnail and views rose (a study of the biggest lifts on YouTube), the new one almost always had:

- **Fewer things:** one face or one object instead of a busy frame or a screen recording.
- **Bigger faces,** closer, with a clear feeling.
- **Fewer, more concrete words:** "Left her for the TRAIN!" beat a vaguer line on the same picture.
- **One device:** an arrow, a badge, a band or a versus bar, never all of them.

When the title changed, the winners led with a feeling or the problem ("No power for weeks? 9 ways to still get safe water"), spoke as "I" or to "you", and named things exactly. Views rose after the change; the change is not proven to be the cause. Test your own.

### Covers for vertical video

- Make a real cover, not a random frame. The profile grid is how people decide to watch a second video.
- Keep the face and the words inside the middle: the grid shows only the 3:4 middle of the 9:16 cover.
- Same look on every cover of a series, so the grid reads as one channel.
- On Shorts the feed shows the video itself, so the first frame is the real thumbnail: open on the clearest picture of the topic.

### Hooks per platform

The first second is the thumbnail of a vertical video. In a study of breakout education reels and TikToks, small accounts (1,000 to 16,000 followers) reached 100 to 3,000 times their usual views with these, so the format and hook matter more than size:

| Platform | First frame | First words |
|---|---|---|
| YouTube long | The thumbnail does the work; the first frame shows its promise at once | Restate the promise in the first 5 seconds, then the first payoff by 30 seconds |
| YouTube Shorts | The topic itself, large, no logo or title card | A why or how question, or an odd fact as a statement |
| Instagram Reels | The hook in capitals at the top, the topic already visible below (`--look top-hook`) | The same as the text, said out loud in the first second |
| TikTok | Like Reels; text out of the right-hand buttons and the bottom caption | Fast: the first sentence ends before 2 seconds |
| Facebook Reels | Like Reels; a little slower, a face helps | Say who it is for: "If you own a dog..." |

Formats that broke out again and again: a map that moves, a 3D cutaway of an object, stick figure animation, archive pictures over a speaker, a split screen. Most had fast cuts, moving captions and sound effects, and several were built to loop.

### Still sizes

From scenario-labs/skills (MIT). Make each at or above its size and crop to fill; measure the real output, since models change the shape without saying so.

| Use | Size (px) | Shape |
|---|---|---|
| YouTube thumbnail | 1280x720 | 16:9 |
| Shorts, Reels and TikTok cover | 1080x1920 | 9:16 |
| Instagram feed post | 1080x1350 | 4:5 |
| Square post | 1080x1080 | 1:1 |
| Link preview (open graph) | 1200x630 | about 1.91:1 |
| X (Twitter) post picture | 1600x900 | 16:9 |
| Pinterest pin | 1000x1500 | 2:3 |

### A thumbnail brief in fixed fields

Method rewritten from prompts collected in samuxbuilds/awesome-prompts (MIT; each prompt credited to its own author there). Before making a thumbnail, fill these fields:

- **Layout:** split, scale (a tiny person at the foot of something huge), buried-in (one repeated item to the neck), cutaway (lit rooms in dark earth), grip close-up, danger point of view, stunt peak, or waterline split.
- **The one contrast it sells:** size, quantity, value, danger, or before and after.
- **The subject's place and expression.**
- **The light split:** the "bad" side dim and desaturated, the "good" side bright.
- **The words:** three at most (the rule above wins over two-line hook templates).
- **One arrow or circle,** on a detail that is really in the video.

For the maker's own face, give their photo as the reference and never describe the face in words instead. No real brand badges, and saturation stays inside the no-slop rules.

### No slop in thumbnails

- No AI faces with wax skin and too many teeth. Use a real frame, your own face, or an illustrated character in the video's own style.
- No "shocked face plus red arrow plus fire emoji" pile. Pick one device.
- No text that repeats the title, no long sentences, no tiny words.
- No glow on everything, no purple-to-blue gradient by default, no 3D chrome text.
- The thumbnail must show something that is really in the video.

## Titles

### Rules

- **The promise in plain words,** in under 60 characters if you can, so it is not cut off.
- **Words people search** for long videos; words people feel for Shorts and reels.
- **A gap they want closed,** but no lie.
- **The strongest word first.** People read the first three words.
- **Write 10, pick 1.** Read the best three next to the thumbnail. Title and picture should say different halves of one idea.

### Shapes that work

| Shape | Example |
|---|---|
| How or why | Why ships have round windows |
| Number | I visited 7 abandoned towns in one week |
| Result | This $80 room looks like a hotel |
| Mistake | Stop storing bread in the fridge |
| Versus | Cheap knife vs expensive knife after one year |
| Story | The boat that ended up on a roof |
| Challenge | I only ate food from 1850 for a day |
| Truth | Goldfish do not have a 3 second memory |

### Packaging lab

For each idea: five titles from the formulas the niche teardown found (never a copied title), each under 60 characters, scored 1 to 5 on curiosity, clarity and honesty; keep the best three. Then two thumbnail concepts: what is on screen, how many words, where the face looks, which one colour pops. Title and thumbnail tell one story together and never repeat each other. To choose between the best few, ask a panel: `coldread.mjs panel titles.txt --audience "..."` writes five briefs, one per kind of viewer (the commuter, the expert, the newcomer, the skeptic, the teenager), each with the options in another order and each for its own fresh subagent; `coldread.mjs panelcheck titles.txt` counts the vote. It refuses a split vote, a missing viewer and two answers in the same words, and an option two viewers call misleading cannot win. Lines can be titles, thumbnail words, hooks or picture paths. The maker still chooses.

### No slop in titles

- No "Unlock the secrets of", "You won't believe", "The ultimate guide to", "Everything you need to know", "Game-changer".
- No ALL CAPS sentences; one word in capitals at most.
- No emoji chains. One emoji at most, and only if your channel uses them.
- Never promise what the video does not deliver. Viewers leave, and the platform notices.

## Descriptions and captions

### YouTube description

```
Line 1: what the video is, with the main search words, in one sentence.
Line 2: why to watch, or the surprising fact.

Chapters
0:00 The roof
1:12 The night the volcano woke
...

Sources
- the first source, with a link

Links: your next video, your playlist.
#hashtag1 #hashtag2 #hashtag3
```

Only the first two lines show before "more". Chapters help people and search.

### Captions under vertical videos

- **First line is a second hook:** a fact or question that is not in the video's first second.
- One or two more lines of value or context.
- One clear ask: "Part 2 tomorrow", "Which one would you pick?"
- Then the hashtags, a few and exact.

### On-screen captions and subtitles

- Upload a subtitle file (SRT) on YouTube and Facebook, so search can read the words and deaf viewers can follow.
- Burned-in captions for vertical video: big, high contrast, two lines at most, inside the safe area (above the bottom 35%).
- Check every name and number; auto captions get them wrong.

## Tags and hashtags

- **YouTube tags** (up to 500 characters) matter little; use them for spellings and the exact topic name.
- **Hashtags** are for topic, not for reach. Three to five exact ones beat thirty broad ones. Instagram allows five at most.
- Use one series hashtag of your own on every post.
- **Link the parts both ways.** After posting part 2, set its Related video to part 1 and pin a comment linking it; then pin a comment on part 1 linking forward. The description names the earlier part and teases the next.
- No unrelated trending tags: they show your video to the wrong people, who swipe away, which hurts the next ones.

## Post it

`node scripts/publish.mjs --plan` prints a checklist per platform. The parts that are always on it:

1. Final file in the right shape and length for that platform.
2. Thumbnail or cover from `thumb.mjs`, checked on the test sheet.
3. Title, description or caption, hashtags, checked with `--check`.
4. Subtitles file, chapters (YouTube long), end screen and cards (YouTube).
5. A pinned comment that starts the talk: a question, a correction, a link to part 2.
6. Post when your viewers are online (your analytics show the hours).
7. Stay for the first hour: answer comments.

### Testing

- YouTube can test up to three titles and thumbnails against each other. Test one change at a time.
- On other platforms, keep a log: what you changed, and what happened to views and watch time.

### Know which post sent them

`node scripts/publish.mjs --links https://their-site.com/page --name "molasses flood"` writes one tagged link per platform and place (the description, the pinned comment, the bio), and `stats.mjs ga4` shows which one brought people. It makes none where a link cannot be clicked. A short address with its own click count: [shrtnr](https://github.com/oddbit/shrtnr) (Apache-2.0) on the maker's own free Cloudflare account.

### A podcast feed

`node scripts/feed.mjs new <folder>` and `feed.mjs make <folder>` write the feed every podcast app reads, from `show.json`, the cover and the MP3s. It refuses art that is not a 1400 to 3000 pixel square, a shouting or whispering episode, a missing date (the maker gives each one) and chapters that do not add up. The maker uploads the folder to any host and gives the apps the feed's address once.

### A page, a book

One long piece as a page that tells its story while the reader scrolls: [Papermorph](https://github.com/DozenTwelve/Papermorph) (MIT, free); the facts sheet and the Shorts stay ours. A whole illustrated book, cover to back, from one topic: [book_skill](https://github.com/chesley-veko/book_skill) (MIT, free; it uses the Typst layout program, and the picture model you give it may cost). Pages with panels are already here: `panels.mjs`.

## Promote

The full guide is `guides/promote.md`. In short:

- Cut one short from every long video, and point it to the long one.
- Post the same idea natively on each platform (its own shape, cover and caption), not one file pasted everywhere with another platform's watermark.
- Share where your viewers already talk, in their words, with something useful, not just a link.
- Reply to comments with short videos where the platform allows it.

## Measure

The full guide is `guides/measure.md`. In short:

| Number | Healthy range (varies by channel) | If low |
|---|---|---|
| Click-through rate, YouTube | about 2 to 10 percent | Change the thumbnail first, then the title |
| Viewed vs swiped away, Shorts | 60 percent viewed or more is good | Change the first second |
| Average percentage viewed, Shorts and reels | over 70 percent is strong | Cut the slow part where the line drops |
| Average view duration, long | over 40 percent of the length is good | Fix the drop at the first big dip |
| Shares and saves | any is a signal | Give more value, fewer words |

### When reach drops, or the account is restricted

1. **Is it the platform or the video?** Compare the last ten posts with the ten before, same kind only. One weak post is a weak post. All of them down on the same day, with almost nothing from people who do not follow, is a sign of a limit.
2. **Look where the app says so,** before guessing: Instagram, Account Status in the settings; TikTok, Account check and the notice on the post; YouTube Studio, the Restrictions column and the channel's violations page; Facebook, Page or Profile status. The apps move these screens: search the settings for "status" or "violations". No notice means no proof of a "shadowban": say that.
3. **Stop adding to it:** no new posts of the kind that was flagged, no reposts of the removed one, no bought followers or engagement groups, no second account to get round it.
4. **Appeal once, in the app, by the maker:** which post, which rule they named, one sentence of fact on why it does not break it (or that it did, and what was changed), and the proof (own footage, licence, the AI label that was on it). No anger, no legal threats, no made-up reasons. The same appeal sent again and again does not help.
5. **While waiting:** post the safest thing the account does well, keep the files, and write in the project what was flagged so the next brief avoids it. Odysseus drafts the appeal; the maker sends it. Anyone selling an unban is a scam.

## Levels

- **First video:** one picture, one feeling, three words; a title under 60 characters; three hashtags; the test sheet checked.
- **Getting good:** a series look, a cover for every reel, the description template, a pinned comment, the first hour spent answering.
- **Pro:** packaging written before the script, three thumbnails tested, a log of every change and its result, and each platform posted natively.
