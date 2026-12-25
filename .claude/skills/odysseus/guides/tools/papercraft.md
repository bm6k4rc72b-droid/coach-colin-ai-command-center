# papercraft and Papertrails: pop-up paper worlds made in code

**Use it for** anything that should look, move or sound like paper or card: a pop-up book explainer whose scenes fold up from the page on each step, a paper diorama of a city waking up, a vertical Reel of a paper town at dawn, a storybook landing page. Printed cardstock pieces with thin cut edges fold up on hinges from a printed ground, soft shadows take the world's colour, and a tilt-shift macro lens looks down into it, all built in the browser with three.js (or Canvas, SVG and CSS for flat paper), with no image model needed. **Not for** real folding patterns or printable craft templates, flat paper textures on an otherwise 3D film, or a still where an image prompt from the library is enough.

**Licence and install.** Both are free and open source (MIT) by the same author. The papercraft skill (github.com/xikhar/papercraft) is bundled in Odysseus at `vendor/papercraft/`: read its `SKILL.md` there and run its scripts from that folder, nothing to install. Its capture script needs Python with Playwright and Chrome, and ffmpeg for MP4. Papertrails (github.com/xikhar/papertrails) is the finished three.js game the skill's numbers come from, an endless paper world with a traveller, animals, lanterns and day and night; play it at xikhar.github.io/papertrails, or run it locally with `npm install` and `npm run dev` (its only package is three.js). After installing, `node scripts/toolbox.mjs scan` files the skill under the make department.

**How it runs.** The agent writes a paper spec before any code (the world's palette, the ground, the pieces and how each one is built: slotted crosses, layered flats, folded boxes and prisms, domes, printed water, decks and stairs), then builds the scene in three.js on the skill's plumbing (paper material, cards with thickness, the layered print, hinges, light, lens, walking, life). `capture.py <project> --size reel "clip:timeline=8,30" --audio` renders a 9:16 clip with its paper sounds and encodes the MP4; `--size square` and `--size 4k` give the other formats, and the lens keeps to the frame's short side so a vertical frame comes closer and keeps the subject clear of the captions.

## Method inside an Odysseus project

1. **Pick the style first, then the tool.** The style's video plan sets the one action, what must show and what to avoid; papercraft is how it gets made. Its palette comes from the brief or the maker's references, never from the gallery.
2. **Papertrails is the quality bar, not the content.** Hold the first frame beside a Papertrails frame: matte paper, a thin dark cut edge with a pale lit edge, shadows tinted by the world, chunky dense pieces. Its villages, animals and traveller are the author's designs: rebuild the maker's own subject in paper, do not copy them. The skill also ships a gallery: five worlds with the prompts that made them, plus sixteen direction frames of other subjects (a reef, a rainy city, an interior, a figure sheet). Use them for the bar and the range, never for content or colours.
3. **Footage from Papertrails** (a walk through the paper world as a background plate or B-roll) is allowed by its MIT licence: record it at the film's size, keep the licence line in `rights.md` (Papertrails, MIT, Copyright (c) 2026 Shikhar, link to the repo) and credit it in the description.
4. **One finished frame before any motion**, then `capture.py` with `--verify-frames`, then the usual sound, captions, `frames.mjs`, `review.mjs` and the audit. Paper moves by turning on its creases: it rises fast with one small overshoot and a short quiver, falls softer with one small slap, and never scales, stretches, spins or fades in.

## The look in numbers

From papercraft (MIT). Starting values that held up in a shipped paper game; the brief wins over them.

- **Card.** Every piece is a flat sheet 1.5 to 3 % of the hero's height thick. Thinner reads as a sticker, thicker as foam board. Upright round things (trees, posts, cacti) are two printed cards slotted at 90 degrees; buildings are folded boxes; low things (grass, rocks) are single or layered cards facing the camera. No card is ever seen edge-on.
- **Matte.** Diffuse light only, a soft terminator, no specular, no reflections. Under 1 % of the pixels clip.
- **Light.** One key 45 to 65 degrees off the camera axis and 45 to 55 degrees up (20 to 35 at golden hour and dusk), so shadows fall sideways and behind. A frontal fill at a quarter to a third of the key. Shadows are crisp where a card meets the ground and widen with the gap (penumbra 0.2 to 0.3 times the gap).
- **Shadow colour.** From the world: warm amber on a warm ground by day, lilac-blue on snow, deep teal under water, navy at night. Never grey or black, and never a coloured fog or filter over the frame.
- **Cut edge.** A thin dark-brown line at the silhouette, 1.5 to 2.5 px on screen, and a pale highlight just inside it only on the edges facing the light. No even white band all round, no glow, no torn edges, nothing along a fold.
- **Prints.** Each piece is a small paper collage: 3 to 5 inks in 3 or more value steps, one ornament, and accents that contrast with the base. Each layer drops a short soft shadow and shows a thin pale lip on its lit side. No line thinner than 2 to 3 % of the piece; motifs big enough to count (a tree crown: 15 to 25 leaves).
- **Lens.** 24 to 32 degrees vertical field of view, 40 to 55 degrees down. The ground runs past every edge: no sky, horizon, table or book edge unless the brief is a book. One sharp band over the subject, 36 to 45 % of the frame, with blur growing to 12 to 18 px at 1080p above and below. Big blurred pieces along the bottom edge sell the scale.
- **Palette.** From the brief, never from the gallery. The ground is 0.16 to 0.22 brighter and 0.16 to 0.25 less saturated than the cards, unless the brief names a dark floor. Muted paper greens, cream instead of white, a dark ink instead of black.
- **Density.** 100 to 250 pieces of about 20 kinds in frame, in groups of 4 to 8 different pieces, at most 3 identical props in view. The ground stays flat: height comes from 3 to 5 nested hill cards stepped 10 to 15 % in value, never a raised block.
- **Hinge motion.** Rise to upright in 0.2 to 0.3 s with an 8 to 15 % overshoot and a 4.5 Hz quiver, still by about 1 s. Fall softer, still by 0.5 to 0.8 s, one bounce under 3 %. A piece's parts 0.05 to 0.1 s apart; across a scene about 0.02 s per unit of distance. The card lying on top when flat rises first; closing is the exact reverse. Idle sway 0.5 to 2.5 degrees at 0.4 to 0.8 Hz.
- **Life.** 3 to 5 kinds of life from the place and the hour (falling leaves, birds, chimney smoke, cloud shadows, grazing creatures), all paper, small and slow, never filling the air.

## Films with it

From papercraft (MIT). A game is played for hours and wants calm; a film is watched once and wants things going on. One paper film that held each scene 6 s behind a swaying camera was called "slow motion"; the next, moving in every shot, was accepted.

- **Shot.** 4 to 8 s, hooks 3 to 4 s. First 0.5 to 1 s of the flat print (it already shows what will rise), then a 0.45 s ink-in, then the rises over 1 to 1.5 s, then at least 2 s of idle life.
- **Reveal once.** Only the first shot rises from fully flat. Later shots open already risen and alive.
- **Camera.** One committed move per shot (a crane, a truck beside the subject, an orbit, a dolly, a boom up), eased in and out. A locked frame only when the brief asks. Cut on the bars of the music. The page edge, a void or a horizon never shows.
- **Subject size.** 10 to 15 % of the frame in a travelling shot, up to a third in a close pass. Measure it on a still of every shot.
- **Focus per shot.** When the camera moves close, widen the sharp band so the subject and the shot's landmark are sharp together.
- **Pace.** Holds of 2 to 3 s at most. Several things move in every frame. On a contact sheet at 2 frames a second, no two neighbours look alike.
- **Light that changes.** Blend from one mood to the next (key, fill, shadow colour, lamps, haze and grade together) with an eased value, and bring lamps on one by one.
- **Stills first.** `capture.py <project> shot3:time=15.5` is the film's frame at 15.5 s. One still per shot is the review set before any video.
- **Loops.** Make every motion a function of the loop time (t mod L), because the kit's springs start from rest and do not return to it. Compare the still at 0 s with the one a frame before L, and export with `--loop` (no fade at the end).
- **Clips for an edit.** Capture world sound and no music, so the edit carries one music track. For a single deliverable, `--audio` mixes the score in. For social, add `--lufs -14`: the script's default is −16.
- **Edit graphics.** Titles and overlays slide or fold in like paper. A slow scale-up of cards was rejected as "slow and bad looking".
- **Motion blur.** A light 180-degree shutter (4 to 8 sub-frames averaged) is fine; keep the quiver crisp.
- **Stop-motion, only when the brief asks.** Hold each pose 2 frames at 24 fps. Give each card a seeded per-pose error: a turn of 0.2 to 0.5 degrees about its hinge and a slide of 0.1 to 0.3 % of its size, never lifting off the page. Exposure flicker 0.5 to 1.5 % per pose, grain re-rolled per pose, idle sway halved.

## Pictures and cutout sheets with an image tool

From papercraft (MIT). Only when the maker asks; the build never waits on it.

- **Words alone fail for paper.** In two film projects, all 8 frames made from a careful style description came back as sculpted felt or foam toys. With three gallery stills attached as style inputs, 2 of 4 came back as thin printed cards; with the first good frame added as the main input, 4 of 4.
- **Attach 2 or 3 gallery stills** from different worlds (a night still for dusk or night). Say: copy only the craft (thin die-cut cards, crossed cards for round things, folded boxes, the printed illustration with its dark cut line, the matte fibre ground, the long lens and one sharp band); do not copy the scenes, layouts, palettes or subjects, and leave out the small figure in the straw hat.
- **Then make the first good frame the main style input** for the rest of the set, named first, with one gallery still beside it. Add "the same toy scale and camera distance as the first image", or a town comes back as thick blocks.
- **Say what may be printed on each kind of piece.** The gallery's leaf ornament leaked onto a viaduct's piers and onto train carriages.
- **Name what it is not:** nothing sculpted, rounded, moulded, clay, foam or felt. "Chunky" alone returns moulded toys.
- **Reject and regenerate:** a page or board on a table; a border; flat vector art; a glossy render; soft felt or deckled sheets where the work wants crisp card; thick sculpted blocks (a build cannot reach them); a white rim round every piece; text or logos. After a second miss, keep the best and fix the gap in the build.
- **Generated images are idealised.** In the source project, blind critics picked the generated frame over the build nearly every time. Steer by them; the finish line is the maker's eye.
- **Cutout sheets** (art for cards, only when the maker wants generated art inside the work): one kind of piece per sheet, flat and frontal, in a grid with a known count and wide gaps, on one flat key colour that appears in no piece. No cast shadow, perspective or glow; a flat base on anything that stands. Cut with `python scripts/extract_cutouts.py sheet.png --out cutouts --names a,b,c --sheet-preview` (`--despill` keeps dark outlines dark; `--punch-holes` only on a white or grey key). Check the count, the order, no key colour inside, and thin parts still there before swapping anything in.

## Pitfalls

Glossy or plastic paper (it is matte); cut edges missing or too thick; grey shadows (tint them with the world's colour); a sparse world of thin flat cards (chunky, dense pieces read as a photographed model); busy or bouncy idle motion, or rises that overshoot more than once; a character whose cards cut into each other (`capture.py` reports it).

## Styles it makes best

`pop-up-book-explainer`, `papercraft-render`, `papercraft-game-paper-mario-tearaway`, `paper-cut-outs`, `paper-cut`, `paper-cut-multiplane`, `paper-cut-layered-map`, `kirigami`, `dioramas`, `handcrafted-miniature-world-tilt-shift-diorama`, `cardboard`, `cardboard-stop-motion`.

## Folding from a crease pattern

Rabbit Ear (github.com/rabbit-ear/rabbit-ear, GPL-3.0) is a JavaScript origami library: it reads a crease pattern and computes the folded shape. Use it as its own tool to work out a fold and its steps; because of its licence, none of its code goes into a film page that ships with Odysseus.
