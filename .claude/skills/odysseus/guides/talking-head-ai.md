# One take, four methods: multicam, kinetic supers, collage reel, lookbook ad

Four ways to get a lot more out of very little footage. Three start from one talking-head take; the fourth starts from one product photo. Each has a free way in code and, where only a model can do it, an AI way behind the usual price-and-yes gate (`spend.mjs --check`, then the maker's yes; the hardest shot first).

Routing: `node scripts/ways.mjs --ask "<the maker's words>"` names the method ("make my talking head look multicam", "add kinetic text", "collage reel from my video", "lookbook ad from this product photo").

Word times come from what Odysseus already makes: `transcript.mjs` (whisper.cpp, free, offline) writes `film.mp4.transcript.json`; a whisperX word list or any list of `{word, start, end}` works too. `multicam.mjs` reads all three. Nothing here needs Python.

*Credit:* the four methods are rewritten in our own words from The Creator Stack by Paulo Shimas: the multicam, kinetic-multicam, motion-hack and lookbook-ad Claude Code skills (github.com/aipauloshimas, each under the MIT licence, checked 2026-12-10). None of their templates, prompts or code is included; their measured limits of the models (below) are credited where used.

## Multicam from one take

One camera, one take; the edit makes it look like several cameras filmed the same moment.

**The rules** (`multicam.mjs check` refuses a plan that breaks any of them, exit 2):

- Cuts land in a breath (at the start of a silence of 0.25 s or more, rounded up to the tenth) or at a phrase start; never mid-word, never between the two halves of a hyphenated word.
- The opening, on the original framing, holds 0.8 s or more before the first cut.
- Each shot holds about 1 to 2.5 s (0.7 s at the least). A shot longer than 2.5 s with a clean boundary inside it is cut there.
- The last cut returns to the original framing and leaves at least 1 s; the video ends where it began.
- Angles are static positions. No zoom, pan, dolly, orbit or move inside a shot: the change of angle is the cut itself.
- Each framing differs from the source and from its neighbours, by side or by size. A near-centred, near-source framing reads as no cut at all.
- The key phrase gets the longest hold; a take over 15 s works less well (say so), and under 4 s offer fewer cuts.

**Plan:** `node scripts/multicam.mjs plan take.mp4.transcript.json --video take.mp4 --out plan.json` prints the cut list, each cut with why it sits there (in the breath after a word, at a phrase start) and what is said in each shot. It is a first draft: move cuts to the meaning, then `multicam.mjs check plan.json --words <words>`. Show the maker the cut list and the angles in one message before anything is rendered or generated.

**Angles** (static only): original, punch-in (125 %), tight (150 %), wide, left, right; for the AI route also high, low, top-down and eyes.

**Way A, free in code: virtual angles from the real footage.** `node scripts/multicam.mjs angles take.mp4 plan.json out.mp4` cuts each shot from the take with ffmpeg: a punch-in and a tight crop centred on the face (`--face 0.5,0.4` moves the centre), side crops for left and right, and a wide reframe (the frame smaller over a blurred copy of itself). The original audio is copied untouched, so lip sync cannot drift. No AI, no credits. It warns when a crop goes soft: punch-ins past about 130 % want a 4K source (the punch-in signature shot, `camera.mjs --shot punch-in`).

**Way B, AI: new camera positions invented by a video model.** `node scripts/multicam.mjs prompt plan.json --model omni --subject "the woman"` writes the prompt: keep the uploaded take exactly (face, room, audio, lip sync, length), change only which camera we see, instant hard cuts at the planned times. Never describe the scene or the person in a fresh paragraph: a description invites the model to remake them, and the face drifts. Upload the take itself, paste the prompt. Price first.

**After an AI generation** (measured by the original author on Google Omni, August 2026: the model asks less than it obeys): `node scripts/multicam.mjs measure result.mp4 plan.json --source take.mp4 --out fixed.mp4`.

- It finds the real cuts with ffmpeg's scene filter (threshold 0.06; 0.25 misses the softer angle changes) and sets them beside the plan. Cuts drift by a tenth or two: time captions and supers to the measured times it writes to plan.measured.json, never to the plan.
- It flags a 720p result: upscale last, once (free: `-vf scale=-2:1920:flags=lanczos` on a vertical clip).
- The model may re-make the audio (dropped words, a tail shifted 0.1 to 0.4 s). It lays the take's own audio back over the result. The mouths were drawn to the model's audio, so watch the closest shot for lip sync before keeping the swap, and run `transcript.mjs` on it when the words matter.

## Kinetic supers

Bold on-screen callouts cut from what the speaker says, with an optional fast camera whip between blocks.

- **Words:** 2 to 6 words actually spoken in that block, in that order (the tightest crop that keeps the meaning, 2 to 4 is best); drop leading and trailing filler, keep a "don't" (dropping it flips the message). Never reword, translate or add. ALL CAPS, no commas or final full stops.
- **Density:** about one super every 1.5 to 2 s. A super must earn its place (the offer, a number, a kept negation, the payoff); filler blocks stay camera-only.
- **Place:** inside the central safe band (13 % to 78 % of the height, left of 89 % of the width on a 9:16 frame), never over the face: above the head, below the chin, or behind the body as if the words stood in the room.
- **Blocked words, before anything is generated:** video models refuse some words (profanity, and ordinary ones such as "pills"), and a super cut from the speech can sink a paid generation. `multicam.mjs supers` scans every draft against a starting list (plus the maker's own with `--blocked words.txt`) and flags hits; the maker chooses another crop, a camera-only block, or keeps it knowingly (`"keep": true`). Never respell or mask a word to slip past a filter.

`node scripts/multicam.mjs plan <words> --kinetic --out plan.json` (4 blocks up to 10 s, 5 up to 15 s, 6 beyond; the opening holds about 0.8 to 1.2 s, never longer), then `multicam.mjs supers <words> plan.json --out supers.json`, then `multicam.mjs supers --check supers.json --words <words> --plan plan.json`.

**Free way:** draw the supers in the edit at the measured times (`captions.mjs`, Remotion or HyperFrames), and for the whips, `multicam.mjs angles ... --whip`: it follows the whip pan signature shot in scripts/shots.json (a hard horizontal blur over about 3 frames each side, the cut in the blurriest frame; a whoosh peaking on the cut, from `guides/sound.md`). **AI way:** `multicam.mjs prompt plan.json --supers supers.json --model seedance`: each move is a quick motion-blurred whip that lands and locks off, never a slow drift and never an invisible jump (a model reads "instantly snap" as a plain cut, the author found), and each callout is given letter for letter. The author found Seedance 2.0 Fast held this far better than Omni (July 2026). Text a model draws can still warp: when it does, put the supers in the edit instead.

## Collage reel

A talking head re-made as a cut-paper (or any other) motion-graphics reel, a new look per beat, the speaker still recognisable.

- **Identity anchor first.** `node scripts/multicam.mjs anchor take.mp4` pulls three real frames; write the traits they show (hair and parting, facial hair, glasses, skin tone, clothes, one detail) into the plan's "anchor", word for word into every beat. Never guess them. Abstract looks (cubist, pixel, glitch) lose the face fastest: anchor hard, or push the abstraction to the background.
- **Beats of 1.4 s or more**, cut on pauses and phrase ends, one style per beat (`multicam.mjs collage <words> --out collage.json`; pick looks with `find.mjs "collage"` or the maker's references). Fewer beats beat rushed ones.
- **Full frame, every beat:** the style fills the frame edge to edge, background included; never a stylised patch on normal footage. Say it per beat, not once.
- **Animated transitions** (a paper tear, a shuffle, a spray wipe, a fold), never a hard cut. Graphics that show the words enter on their word, in the beat's own material.
- **Lip sync on every beat**, to the original audio. Give the model the whole spoken line once and say which phrase each beat carries; never write a warning that the on-screen text is not the speech (the author found the model then speaks only the captions). Words on screen stay short, above the head or below the chin, in the safe band; long words warp, so add them in the edit. No engineering numbers in the prompt (percentages, pixels, degrees), only the beat times. Never ask the model to show the real footage inside a graphic.
- `multicam.mjs collage --check collage.json` refuses a missing anchor or frames, a beat under 1.4 s, two styles in a beat or the same style twice running, a patch instead of a full frame, and a cut where a transition belongs.

**The defect ledger is Megamind.** After each generation ask the maker in one line what misbehaved. Log each with the date and the model: `megamind.mjs fault "<model>: <what went wrong>" --project <p> --stage make`, and the fix with `megamind.mjs fix`. It becomes a rule only when the maker agrees: propose it with `brain.mjs lesson "..."`, and it steers later work only after `brain.mjs approve lesson` (guides/megamind.md). No separate ledger file.

## Lookbook ad

One product photo to a 10 s lookbook film: a stills photographer's montage of hard cuts on the beat, one hero shot with eye contact, a still end card.

- **Worn products only:** footwear, clothes, headwear, eyewear, watches and wrist pieces; the body holds the product's size across 16 camera setups. Bags, bottles, gadgets and anything held or carried drift in size: say it does not fit and offer a slow macro-first film instead. `node scripts/lookbook.mjs fits "<what it is>"`. Belts, scarves, gloves and backpacks are worn but untried: say so.
- **The timeline is frozen** (scripts/lookbook.json): 16 setups, 15 hard cuts on the eighth-note grid of a 120 BPM bed (every time a multiple of 0.25 s), a motor-drive burst at 1.00, 1.25 and 1.50 s, a 1.25 s hero at 6.75 s, a 2.0 s end card at 8.00 s, exactly 10.00 s. A product changes what happens inside a shot, never a time. `lookbook.mjs timeline` prints it; `lookbook.mjs check` refuses any change that breaks the sum or the grid.
- **No fact without a source found this session.** Every product claim and material or technology name not visible in the photo has a link found in this session's research (memory is not research); a fact without one stays out of the prompt. A claim is shown only if a source confirms it (water beading on a shell the brand calls waterproof). An old slogan needs the maker's yes; a current campaign line, sourced, is fine. The research route is `guides/research.md`; `facts.mjs` and `sources.mjs` check a fact sheet.
- **Every word on screen dictated verbatim**, from a source or from the maker, never left to the model; with no current tagline, offer ten plain options in the brand's register and a logo-only card. Re-roll a misspelled card before editing the prompt; three misses, simplify the lettering and lean on the logo reference.
- **Separation palette:** the set and the outfit are chosen against the product, so the product is the only mass of its tone in frame; add "the product blending into the background" to the negatives.
- **State arcs:** any part that changes (a zip, a hood, a clasp) gets one declared state per shot ("hood down 1-10, raising 11, up 12-15"); without it, it flickers between cuts.
- **The model and the face:** a photo of a person becomes the identity lock; with none, cast one in words, and say a re-roll makes a different person.

Write the dossier (format at the top of scripts/lookbook.mjs: FACT, ON SCREEN, PALETTE, STATE, CATEGORY lines), run `node scripts/lookbook.mjs dossier dossier.md` until it passes, then write the prompt in English shot by shot from the timeline, attach the product photo (and logo, and person) as references, price it, and ship it with its sources and a checklist: 10.0 s, 15 cuts and the card, no dissolves; the product identical in every shot; the card letter-perfect; the separation holds; the states follow their arc; five fingers, no hand over lettering; eye contact only in the hero.

## Checks before delivery

Everything here still goes through the usual gates: `face.mjs` on the AI result against the take, `transcript.mjs` on the words, `ocr.mjs` on any drawn text, `captime.mjs` on supers drawn in the edit, `real.mjs` on gloss, `framegate.mjs` on the delivered file, and the maker posts (label AI where the platform asks).
