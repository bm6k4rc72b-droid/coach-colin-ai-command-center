# Kits: ads, campaigns, films and series

Every project goes the same road (guides/lifecycle.md) and the same loop (guides/loop.md). A kit changes what some stages mean, which numbers score it, and what the box-office call means. Start the folder with its kind:

```sh
node scripts/loop.mjs channel <dir> --name "Acme spring" --for reels --kind ad
```

Kinds: `video` (the default), `ad`, `campaign`, `film`, `series`. The kind sets the numbers it is scored on and the parts it tests.

| Kind | Scored on | Tests | A hit means |
|---|---|---|---|
| video | how long people stayed (Shorts) or click rate and watch time (long) | hook, length, look, thumbnail, title | sequel, then a universe |
| ad | click rate and sales (`--conv`, percent who buy or sign up) | hook, offer, look, length, cover | scale it: more budget, variants of the winning hook and offer |
| campaign | click rate and sales across every piece | hook, offer, look, headline | the next wave, in new places |
| film | views and watch hours (`--watch`) | hook, look, length, poster, title | a sequel, a series or a universe |
| series | how long people stayed, and views per episode | hook, look, length, cover, title | renew it; spin off the favourite characters |

Log money with any result: `--spent` and `--earned` are totals so far. Something that earns more than it costs is never scrapped; it is rebooted instead. `loop.mjs money <folder>` shows profit per project.

<!-- contents -->
**Contents:** Ad · UGC ad (an AI creator holding the product) · Campaign · Film · Series · Universe bible
<!-- /contents -->

## Ad

- **Stage 0 (what is it for):** one product, one buyer, one action (buy, sign up, book). Write the offer in one line and the single thing the buyer must believe.
- **Stage 1 (idea):** three angles: the problem, the result, the proof. Pick one per ad; test the others later.
- **An ad that does not read as an ad: the size gap.** Make the product the giant thing in a tiny world that reacts to it (a bottle towering over a little beach town, people walking round it, a lifeguard waving up at it). The gap hooks before a word is read, and the product is on screen the whole time. Style: `giant-set-tiny-figures`, or `handcrafted-miniature-world-tilt-shift-diorama` for a softer look.
- **Stage 3c (rights and safety):** every claim must be true and provable; no fake reviews, no before/after the product cannot deliver, no real people or brands without permission. Check the platform's ad rules for the category (health, money, alcohol and dating are restricted).
- **Stage 4 (script):** hook in the first second, the offer by the middle, one call to action at the end, said and shown. 15 to 30 seconds.
- **A card reel** (a true story as photo cards): one look locked with the maker's yes, then every reel reuses it; 25 to 35 s, 3 to 4 s a card, a face and a question first, the payoff on its own card (`cardreel.mjs`, guides/card-reel.md).
- **A lookbook ad from one product photo** (worn products only): a frozen 10 s timeline of 15 hard cuts on a 120 BPM grid, a 1.25 s hero and a 2.0 s end card, no fact without a source found this session, every on-screen word dictated (`lookbook.mjs`, guides/talking-head-ai.md, "Lookbook ad").
- **Stage 13 (package):** the cover, the headline, the button text, and every size the platform needs (9:16, 1:1, 16:9).
- **Stage 14 (publish):** the maker launches it in their ad account; nothing is posted or paid for by the agent. Log `--spent` and `--earned` at each check-in.

- **A client's ads end to end** (their brand off their site, one ad per car in stock, variants, competitor research, the paid side read and planned): `guides/ads.md`.

### Brief, board and variants

From scenario-labs/skills (MIT).

- **Brief first:** the goal, the one message, the placement and its length, the brand rules, the claims allowed (with their proof), what must never appear, and the deliverables. A missing fact is `[NEEDS FACT]`.
- **Board before footage:** one panel per beat with the shot, the line, the text card and the seconds. The maker approves the board before any paid clip.
- **Variants change one thing:** the hook, the opening shot or the call to action, with the rest held still, so the result tells you which change worked. Name each file by the change.
- **Cutdowns are edited, not regenerated:** a 30 s master gives the 15 s and the 6 s bumper. Each keeps the brand before 5 s and its own end card.
- **Every size from the master** (see the shape ladder in `guides/captions.md`), and the price, legal lines and logo laid on per size in the edit.

## UGC ad (an AI creator holding the product)

A UGC ad looks like a person filmed on a phone talking about a product. Style: `ugc-ad`. The prompts, performance and screen references, the formats beyond the selfie and the fixes: `guides/ugc.md`. With an AI presenter:

0. **The brief, from facts only:** the product, who it is for and in what moment, the verified features with where each is proved (product page, photos, a real demo), and one next step. Pick one everyday problem, one feature that can be shown, one action. Any fact not supplied is marked `[NEEDS FACT]`, never filled in.
1. **Start from a format that already works.** Search the niche (skincare, a fitness app, a study app) in a library of viral UGC clips or the platform itself, sort by views, and pick one that hooks in the first two seconds; `ideas.mjs --formats` checks that the account behind it is steady. Write down four things: where they are (bed, car, kitchen, mirror), how the phone is held (selfie at arm's length, or propped up), what they hold and on which line they show it, and how the first line is built. Rebuild that structure with your presenter, product and words; never copy the video, its script or the person.
2. **The presenter's bible, once** (an everyday adult, 25 or older, casual clothes, small imperfections; invented, or a real person who has agreed in writing): face lock, full body, sheet (`guides/characters.md`). Six panels serve well: full body front, side and back, and the face front and at three-quarter left and right, all in the same soft daylight on plain grey, with real skin (pores, freckles, flyaway hair, little make-up) and a phone-photo look, not studio light. Reuse it in every ad for that brand: the hundredth video costs the same effort as the first.
3. **The product picture**, clean and sharp, saved under the exact name the script uses, with its real size written down so it is held at a believable scale.
4. **The start frame.** Choose the camera first: a phone propped at eye level (steadiest, best for talking and demos) or a hand-held selfie at arm's length from just below eye level (one arm partly in frame). The sheet is the only identity reference; rebuild the first frame of the chosen format at 9:16, in a real lived-in room (three-quarter angle, window light, no sunbeams, nothing stray in frame), two everyday details behind (a used mug, a notebook), not a room of props, the product at chest height with the label to the camera and fingers supporting it from the side and base, mouth a little open as if mid-sentence. Put the product in by editing the approved still with the product photo, changing nothing else. Lay it beside the sheet's close-ups; if the face changed, fix the still, never the clip. Approve the still before any credits go on motion.
5. **The script, as people talk:** 45 to 60 spoken words for a 20 to 30 second ad, written as a table of spoken line, visible action and seconds, one action per shot. A hook of at most eight words in the first two seconds, said and on screen; then one concrete demonstration; then a low-pressure next step. Contractions, short sentences, one fragment; no slogans ("game-changer", "you need this"), no hype; read it aloud and cut what trips; leave a beat of silence before and after each line so the edit has room. Hooks to test (keep the demo and the ending the same): problem first ("Still [the everyday friction]?"), demo first ("Here's how [the action] works"), detail first ("This is the part to look at: [a verified detail]"), question first ("Would [the feature] fit your [use]?"). Judge them by the number the ad is for (clicks, sales), not views.
   **An AI presenter shows; it does not testify.** No "I've used this for two weeks", no results on their own skin or life, no invented reviews, prices, offers or scarcity. Write "here's how it fits a morning routine", not "it changed my mornings". A real customer's words only as a supplied, approved quote, shown as a quote.
6. **The clip**, in a video model that can speak, one short take first to check the lip sync and the face before making more, quoting the credits first (or a licensed or the maker's own voice with lip sync, or the voice over cutaways): 8 to 15 seconds, the start frame as the only identity reference, the product photo as a second reference if the model takes one. Ask for talk straight to the camera with natural pauses and small head and brow moves, the hand-held phone moving a little all the time with the background moving with it, the product brought to the lens on the second line, and only her voice with a little room echo, no music, no cuts, no text. A motion reference clip, if the tool takes one, steers only the camera and pace, and must be footage the maker shot or may use. One clip, one idea, one short line: a longer ad is two or three clips from new start frames, cut together. **Product cutaways** carry the demo: the product on the same counter in the same light, a hand entering to do one action (open, place, tilt, fold), each action its own clip, ending still so it cuts cleanly. Use **real footage of the real product** wherever the shape or lettering must be exact; for an app, a real screen recording (`guides/tools/openscreen.md`), never generated screens; for skincare, the real packaging, never invented skin results. Or film a real person.
7. **Spend little while choosing:** five-second tests at low resolution, three hooks tried on the same start frame and the most natural kept, one change at a time when a clip fails; full quality only for the clip that goes out.
8. **The realism check, on every clip, before the maker sees it:**
   - The camera is somewhere: held (the frame and background move together) or clearly propped. A floating, perfectly still camera gives it away.
   - Skin and hair are imperfect: pores, flyaways, uneven light; no beauty-filter smoothness.
   - It sounds spoken, not written.
   - The hook lands in the first two seconds, heard and read.
   - The product is the same in every clip: label, colour, size, held in hands with the right number of fingers.
   - The face, glasses and outfit match the sheet; hands look right even in a paused frame; the mouth matches the words, nothing clipped.
   - Captions are correct and clear of the face, the label and the platform's buttons; the ad works on a phone with the sound on and off; it is a 1080 x 1920 MP4 whose first and last words are not clipped.
   - The script holds no invented result, price or testimonial.
   Then mark it as an AI presenter in the video and label it where the platform asks.
9. **Small fixes beat longer prompts:**

| Problem | Fix |
|---|---|
| Plastic skin | Fewer styling words and less exaggerated texture; fix the still before animating |
| The face drifts | The same approved reference, clothes and light every time; check every clip |
| Warped label | Real product footage, or the approved artwork laid on in the edit; more adjectives will not fix lettering |
| Broken hands | A simpler, still grip; speaking, opening and turning in separate shots |
| Stiff delivery or bad lip sync | A shorter line, one pause, one gesture; or the voice over cutaways |
| Camera drift | Start from a propped-phone frame with little movement; steady it in the edit | Never present an AI presenter as a real customer's review.

10. **Avatar props and timing** (from scenario-labs/skills, MIT): a talking-avatar model speaks 1.76 to 1.94 words a second, so a 60-word script runs over 30 s; time the returned clip and trim silences. Some avatar models write captions no prompt removes: check a frame and pick another model if they appear. The product is put into the still, never asked of the avatar model, which redraws it.

### Fan cam

A fan cam is a vertical edit of one person or character cut tight to a song, with a recut every beat at the drop. It uses only footage the maker owns or may use, and a song they have the rights to; a real person's likeness only with their consent. Cut on the downbeats (`beats.mjs`), and follow "Cutting a music video" in `guides/editing.md`.

## Campaign

A campaign is a set of pieces on one idea, run over weeks.

- **Stage 3 (plan):** the idea in one line, the waves (teaser, launch, proof, last call), the dates, the budget per wave and the places (each platform, email, site).
- **One project per piece**, all in one campaign folder made with `--kind campaign`, so every piece is scored against the others.
- **After each wave:** `loop.mjs board` shows which pieces earn; move the money to them, and make the next wave from the best one with `loop.mjs next <folder> --from <piece>`.

## Film

- **Stage 1 (idea):** a logline (who wants what, what stops them, what is at stake) and a one-page treatment.
- **Stage 3 (plan):** a scene list with page counts (one page is about one minute), the cast, places and the budget per scene.
- **Stage 4 (script):** screenplay layout: scene headings, action, dialogue. Read it aloud for timing.
- **Stage 5 (storyboard):** key scenes only; a shot list for the rest.
- **Stage 12b (test screening):** a small audience before release; fix where they got lost or bored.
- **Stage 14 (publish):** festivals, a platform, or a premiere; record where and when with `loop.mjs publish --approve --url`.
- **The call:** a hit gets a sequel or a series; two hits on one idea make a universe (`loop.mjs universe`).

## Series

- **Before episode 1:** the series bible: the premise, the characters (characters.md), the world and its rules (world.md), the fixed format (length, opening, how an episode ends) and the arc of the season.
- **series.json, the one file every episode reads:** the style prompt, each character card and location card (the exact words pasted into every prompt), the approved reference pictures, the price of a clip and every episode's shot list. `loop.mjs channel --kind series` makes it; `series.mjs new` makes one for a folder that has none.

```sh
node scripts/series.mjs check <series>                  # refuses a blank card, a character or place with no approved picture, a shot naming someone not in the bible
node scripts/series.mjs approve <series> C1 refs/c1-sheet.png   # after the maker's yes on that picture
node scripts/series.mjs threads <series>                # set-ups and pay-offs: what is planted, paid off, still open
node scripts/series.mjs budget <series> --have 30000     # clips x price x expected retakes, per episode and in all
node scripts/series.mjs budget-ok <series>               # the maker said yes to that total
node scripts/series.mjs episode <series> 1 --out <episode project>   # episode.md: cards word for word, pictures, shots and prompts, the cost
```

- **The budget comes before episode 1.** `episode` refuses until the maker has seen `budget` and said yes, and again if the bible grows more than a tenth past that yes. Episodes with no shot list yet are priced from the planned ones. Real numbers change the plan: eight 60-second episodes of Seedance 2.5 at 720p with a video reference and two tries a clip come to about half a million credits, so most series mix a few camera-reference shots with cheaper ones (stills with a camera move, a cheaper model, shots held longer).
- **A card changes in the bible, never in an episode.** Every episode.md is copied out of series.json; a fix made in one episode is lost in the next.
- **Set-ups and pay-offs.** A thing planted in one episode (a hidden letter, a promise, a running joke) goes in `"threads"`: `{ "id": "T1", "what": "the letter under the till", "planted": 1, "paid": 6 }`, or `"by": 6` (the latest episode), or `"open": "why it stays open"`. `check` refuses a set-up nobody pays off, a pay-off before its set-up and a deadline passed; every episode.md says what to plant, what to pay off and what is still open. No `threads`, no check.
- **Between episodes** (`guides/series.md`): the last episode's open promise paid in the first 10 s, a recap of 3 s at most, every episode ending on a question, the cast locked, a sound per main character, the running map, covers in one layout, and the quality ladder (1080p clean, 2K acting, 4K directed, IMAX a world) climbed one rung a season.
- **One project per episode**, made with `loop.mjs next <series> --from <last episode> --as keep`, so characters and world carry over.
- **Watch the drop between episodes:** if views fall by more than half from one episode to the next, the opening of the series is the problem, not the episode.
- **The call:** renew for a new season, spin off a favourite character into its own series, or end it well.

## Universe bible

When two projects on one idea are hits, `loop.mjs universe <folder>` writes universe.md: every idea family (the original and all its sequels, retellings and reboots), its hits, and the newest characters and world. Every new story in that universe obeys it: the same faces, the same rules of the world, a fixed format. Spin-offs start with `loop.mjs next <folder> --from <project> --as sequel` and a new title.

A kit can also be the maker's own manual or brand book, distilled with `distill.mjs` (guides/research.md, "Your own manuals").
