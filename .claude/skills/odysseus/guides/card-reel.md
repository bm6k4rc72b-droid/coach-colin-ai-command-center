# Card reel: a true story as photo cards

A 25 to 35 s vertical reel for a true story: eight to eleven cards, each its own real photo in the top 60 % with a slow push-in, the line under it, the spoken words three at a time, and the payoff on its own card. Free from end to end: the photos come from Wikimedia Commons with their licence checked, the cards are drawn in code, the score is written in code, and the sounds are CC0 from the skill's own sound pack. The voice comes from whichever voice tool the maker picks.

The rules come from a channel that made these reels for weeks; the ones that held up are now checks that refuse (`cardreel.mjs check`, exit 2):

| Rule | Checked |
|---|---|
| Card 1 is a face and a question | `"face": true` with where the face is (`fx`, `fy`), and the line ends with "?" |
| 25 to 35 s spoken, or the length the maker asked for within 10 % (`new --seconds 20`) | estimated at 2.6 words a second before the voice; measured on the voice at build |
| 3 to 4 s a card | the same, spoken time only (the payoff card's 2 s hold at the end does not count) |
| Every card its own real photo | a photo on two cards is refused; a card with no photo is refused |
| The payoff on its own card | exactly one card has `"payoff": true`, never card 1 |
| A licence row for every photo | `photos/<key>.jpg` must have a row in rights.md (the photos step writes it) |
| One look, locked once | no build before the maker's yes is locked into a template; a reel that drifts from its template is refused |
| At most two renders | a render counts the moment it starts; a third is refused; `--keep-picture` remakes the sound, cover and caption only, and only for a voice timed the same as the picture |

Routing: `node scripts/ways.mjs --ask "a card reel about ..."` names it; a tips or list reel is `listreel` ("Tips and lists" below).

## The steps

1. `node scripts/cardreel.mjs new <reel> --look journal --channel "Name"` makes the folder: reel.json (the cards), photos/, sound/, rights.md and project.json with `"format": "card-reel"`, so the send check runs in its card-reel mode. With a locked template, `--template <template.json>` instead of `--look`.
2. Fill reel.json. Each card: `say` (the spoken line, 8 to 10 words), `big` (the line on the card), `img` (a photo key), optional `small` (a second line). `photos` maps each key to its Commons file name ("File:....jpg"). Facts go through `facts.mjs` as on any video, and the words through `humanize.mjs check`.
3. `cardreel.mjs photos <reel>` fetches every photo from Commons, refuses any licence that is not CC0, public domain, CC BY or CC BY-SA, and writes the author and licence into rights.md and the caption.
4. `cardreel.mjs check <reel>`: every rule above, before anything is made.
5. `cardreel.mjs preview <reel>` writes preview.jpg, one still a card. It is free and not a render. Show it; on the maker's yes, `cardreel.mjs lock <reel> --to <template.json> --yes "<their words>"`. Every later reel starts from that template and keeps its look, mood, accent and channel name.
6. The voice: sound/script.txt is written by the build (or write the lines yourself); the maker's voice tool reads it into sound/voice.wav or voice.mp3.
7. `cardreel.mjs build <reel>` hears the voice (`transcript.mjs`, whisper.cpp; or `--words` with a whisperX or `{word, start, end}` list), starts each card just before its first words, checks every rule again on the real timing, renders the picture (render 1 of 2), mixes the voice over a ducked piano bed with room tone and a sound on each cut, and writes out/<reel>.mp4, out/cover.jpg (the first card: a face and a question) and out/caption.txt with every photo credited. qc.mjs runs on the result.
8. The send check (card-reel mode), the maker's eye, then the maker posts. Nothing here posts.

## The looks

journal (dark, Cormorant, hard cuts), newspaper (paper, halftone grey, a slide), scrapbook (warm paper, Caveat, a page lift), film (sepia, Oswald, a roll), letter (sepia paper, a dissolve), museum (dark wall, Bodoni, a pan), ledger (black and white with a red wipe). The layout is the same in all seven: the rules decide where things go, the look only changes paper, ink, type, the photo treatment, the cut and the grain.

## Tips and lists

A tips or list reel ("5 money mistakes", "3 reasons to learn Spanish", "card style") is the same engine with one card a point. `ways.mjs --ask` names it `listreel`.

| Rule | Checked |
|---|---|
| One card a point | `--points 5` makes five cards; a reel with any other count is refused |
| The asked length | `--seconds 20`; before the voice, the words at the voice's pace must fit (the check says how many words to cut or add); after it, the reel is within 10 % of the ask, measured |
| A title on every card | `"title"`, the hook ("5 money mistakes keeping you broke"); it is also the cover |
| A source for every fact | a line with a number, a percentage, a study, experts or "most people" needs `"sources"` (a link or a book), asked of the maker, or the line reworded as plain advice |
| At least 2 s a card | enough to read it |
| Photos are optional | a card with no photo shows its number large in the look's accent; a card with a photo follows the photo rules above |

1. `node scripts/cardreel.mjs new <reel> --points 5 --seconds 20 --voice computer`. It says how many words a spoken line can have.
2. Fill reel.json: `title`, then each card's `say` (the spoken line) and `big` (the few words on the card); `sources` when a line states a fact.
3. `cardreel.mjs build <reel> --voice computer`. The free computer voice reads each card; the pauses between cards, then the pace (0.85 to 1.2 times), fit it to the asked length, and it stops with a word count when it cannot. Then the picture (one of two), the sound, the cover and the caption, then qc, `delivercheck.mjs` (it plays to the end, the length, the size, the loudness) and the build record (`provenance.mjs record`), all run by the build. Any failure prints REFUSED and nothing goes to the maker. A reel that passes prints one plain line for the maker, beginning "For the maker:".
4. The maker's own voice instead: put it in `sound/voice.wav` and build without `--voice`; it is timed by ear (`transcript.mjs`) and refused when it is more than 10 % off the asked length.

A one-off tips reel needs no locked look. A channel that makes them every week locks its look once, as above.
