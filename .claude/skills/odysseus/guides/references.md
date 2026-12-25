# References guide

A described look comes out generic; a shown look comes out right. When a maker says "I want this exact look" and gives a picture, a prompt written from every detail of that picture (medium, marks, the real colours, the light, what it leaves out) gets far closer than any style name. The same holds for every department: a voice they love, a track, a thumbnail they would click, a video whose pace they want. So every stage asks for references, and every agent works from them.

<!-- contents -->
**Contents:** When to ask · What to ask for, stage by stage · Keep them · Match a picture · Image inputs and their roles · Build to a target picture · Match a sound · A moodboard · Rules
<!-- /contents -->

## When to ask

- **At the intake,** in the same message as the other questions: "Send as many references as you like, for any part: pictures or videos of the look, thumbnails you would click, a story or video you love, voices, music, sound effects." More is better: three pictures of one look pin it down far better than one.
- **At each stage,** the agent asks only for what that stage needs and only if none were given, inside the stage's one message of questions (never an extra pop-up). The maker can always say "none, you decide": then the stage goes on from the library and the brain.
- **Whenever a result misses,** ask for a reference before trying again: "Show me one picture that is closer." One reference beats three rewrites.

## What to ask for, stage by stage

| Stage | Ask for |
|---|---|
| purpose, idea | videos they wish they had made; channels they watch; ideas they keep coming back to |
| research | sources they trust; a video that explains this well |
| script | a script, a video or a speaker whose telling they love; their own notes or voice memo (raw.md) |
| board, camera | frames, shots or camera moves they love; a film or video to borrow framing from |
| look, make | pictures or stills of the exact look; as many as they have; one picture they do not want |
| light | stills with the light they want (time of day, mood) |
| crew, locations | people, faces or places like the ones they picture |
| edit | a video with the pace and cuts they want |
| sound | a voice they love, a track or a playlist for the mood, sound effects or a video whose sound they like |
| finish | a grade, a caption style, an end card they like |
| package | thumbnails and titles they would click, from their niche |
| publish, promote | posts, descriptions or channels whose way of posting they like |
| measure, money | channels whose numbers or income model they want |

## Keep them

```sh
node scripts/refs.mjs add <project> ref.jpg --for look --note "the grain and the green shadows"
node scripts/refs.mjs add <project> https://youtu.be/... --for edit --note "cuts on every beat"
node scripts/refs.mjs list <project> --for look
```

Files are copied into `refs/<stage>/`, links are listed; the note says what the maker loves about it, which matters more than the file. Each agent's brief lists the references for its stage.

**Which one was it in?** `node scripts/brain.mjs find "ringing the bell"` searches the words and shot notes of every video studied so far and gives the video and the second to jump to. It matches words, not meaning. A wall of pictures, clips and notes the maker and the agent both see change live: [pmx-canvas](https://github.com/pskoett/pmx-canvas) (MIT, free, runs on the maker's computer). Motion pieces to learn from, each with its maker named and often its prompt: [awesome-ai-motion](https://github.com/guanmo-ai/awesome-ai-motion) (free to browse; no clear licence, so study, never copy).

## Match a picture

```sh
node scripts/refs.mjs match ref.jpg
```

It reads the real colours (biggest areas first, as hex), the key, contrast, saturation and warmth, then prints the sheet to fill from the picture: medium, marks and edges, palette, light, camera, composition, shapes and people, surface, and what is not there. Fill every line in exact words before writing the prompt; each thing the picture avoids becomes a NEGATIVE. Then:

1. Write the prompt from the sheet (`find.mjs --prompt` for the closest library style is a good frame; replace its lines with what the reference shows).
2. If the image tool takes reference pictures, give it the reference too, as a style reference only.
3. Make one and put it beside the reference, seen from the same angle. Score ten parts **Match**, **Close** or **Miss**: framing and angle, shapes and proportions, medium and marks, surface detail, palette, values (how dark the darks are), light direction, atmosphere, finish (grain, grade), and what the picture leaves out. It passes at 8 of 10 Match or Close. Give each Miss one fix and change only those. After three rounds, stop and show the maker the sheet with the gaps that remain, named honestly, rather than going round again.
4. Save the prompt that matched with the project (and `brain.mjs note loved`), so the next video starts there.

Several references of one look: fill the sheet for each and keep what they share; that is the look. Mixed references: ask which one wins.

**Intent or accident.** Before copying a property of the reference, decide whether its maker meant it. Blur, grain, compression blocks, lens distortion and vignette are usually the medium: drop them. A watermark, caption, app chrome or cursor is not the picture: drop it and list it as a NEGATIVE. Blown highlights and crushed blacks are exposure: restore the range. One hue over everything is the mood only if the maker's words say so; otherwise keep the materials' own colours and put the hue in the light. Shadows painted into a still are light: describe them as the light, not as the surface. List what was dropped with the prompt, so a later round does not "fix" the picture back toward it. From pixelcore (MIT).

## Image inputs and their roles

From papercraft (MIT). When an image tool takes pictures as inputs, give each one a single role and say in the prompt what to take from it and what not.

- **Style:** copy its craft (marks, edges, surface, material), not its perspective, scene, light or subjects.
- **Content or layout:** keep its pieces, their places and their count, and redraw them in the style. Add, remove and merge nothing.
- **Palette and mood:** take its colours and its light, nothing else.
- **The first frame that lands becomes the main style input** for the rest of the set, named first, with one original reference beside it. Add "the same scale and camera distance as the first image".
- **Ornament spreads.** An ornate input puts its pattern on everything. Say what may be printed or drawn on each kind of thing.
- **Check how the tool reads inputs** before the first batch: some command-line tools read every argument after the image flag as another image, so the prompt goes first.
- **Words and pictures together.** For crafted looks (paper, clay, felt), a style picture with one short line naming the material beat words alone by a wide margin: in two paper projects, 8 of 8 frames from words alone came back as felt toys. Keep that one material line; cut any longer list of style words, which fights the picture (as in A moodboard below).

## Build to a target picture

From dream-loop (MIT). For a shot that is built (Blender, three.js, a game engine, code), not generated, make the target first: one still of exactly the frame the build has to reach. It is a reference only and never goes into the film.

- **Ask for a real frame of that medium:** "a frame rendered in the game", "a still from the Blender film". Never "concept art", a painting or a poster: the build has to be able to reach it. No hype words.
- **A shot that already exists:** capture its current frame and give it to the image tool as the base, asking for the improved version. The target then refines the shot instead of replacing it.
- **Lock it.** Save it as `look/target.png` and get the maker's yes, as for any test still (`lookgate.mjs test <project> <render> --beside look/target.png`).
- **One round:** build, check it runs, capture the frame from the same camera, then give a blind judge with a fresh context (`critic.mjs` or another model) the capture, the target, and the last round's capture and verdict.
- **The judge scores out of 10:** framing and layout 0 to 3, light 0 to 3, surfaces 0 to 3, small detail 0 to 1. Each gap is named with its fix ("the bark has no normal map: add one"), never "looks fake". A round that got worse scores lower.
- **Done at 8 of 10.** If a real-time scene then runs under its frame rate, speed it up with lossless changes first and judge again, to prove nothing was lost.
- **Stall rule.** If the best score has not risen a full point in 2 rounds, or the same gap is named twice in a row, stop tweaking. Change one big thing: the assets, where the camera stands, or the whole light. If that does not lift the score, stop and ask the maker.
- **Three rounds, then show the maker** the best round and the gaps left, as in Match a picture. Go on only with their yes.
- **A time limit** starts when the target is locked. Check the clock between rounds. Never trade the look for time: at the limit, show the best round.

## Match a sound

- **A voice:** describe it (age, pitch, pace, warmth, accent, energy, how close to the mic) and pick the nearest voice from the voice tool. Never clone a real person's voice without their written consent.
- **Music:** write down tempo (`beats.mjs` on the track), instruments, mood and where it builds, and brief a track from that. A reference track is a brief, not a track to use: use it only with a licence.
- **Sound effects:** list what each sound is made of (dry or roomy, close or far, real or cartoon) and find or make sounds to that list.

## A moodboard

From scenario-labs/skills (MIT).

- **10 to 25 pictures**, plus 2 or 3 the maker hates for every 4 to 8 they love.
- **Each picture gets a line:** its job (light, palette, line, surface, staging), why it is there, and what to take.
- **One source per job.** Light from one world, line from another; no single film or artist owns the board.
- **Keep a matched pair:** one picture that is the look and one close to it that is not, so the difference is named.
- **Give the model 3 to 6 of them,** never the whole board.
- **Turn each hate into a want:** "no glossy skin" becomes "matte skin with pores".
- **With a style picture attached, keep style words short:** one line naming the material, no list of style words; a long list fights the picture.
- **Score results against the board** on light, palette, line and surface, then in grey (does the value structure still read?) and at thumbnail size.
- **Write the recipe down** once a result passes: the pictures, their jobs, the prompt and the model.
- **Pinterest blocks agents.** Ask the maker to save the pictures. Open sources (museum CC0 collections, Openverse) keep their source links on the rights sheet.

## Rules

- Borrow the look, the pace or the feel; never the characters, logos, exact scenes, footage or music (`guides/rights.md`).
- The maker's note on a reference outranks the agent's reading of it.
- A reference that clashes with the style or the brief is asked about, not quietly dropped.
