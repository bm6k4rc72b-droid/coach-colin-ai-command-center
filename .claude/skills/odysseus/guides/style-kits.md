# Style kits: measured numbers for eight looks

Creators share and sell small kits for one look each. This page keeps what they measured that Odysseus did not already say: numbers, timings and checks, in our own words, with a credit line on each. No kit's text, code, faces, fonts or files are copied. Where a kit's number fights an Odysseus rule, the section says which one wins. The general rules (stills first, -14 LUFS, a word never on screen before it is said, the audit) still apply to every look here.

The Ricks Clips continuous-flight look has its own page: `guides/flight.md`.

<!-- contents -->
**Contents:** Flat-ink 2D world, 3D camera (pinned keyframes for AI video) · Pixel science explainer (the Science in 8-bit look) · Zack D. Films look: the measured numbers · Blocky game-world story Shorts (Minecraft-like) · Night toy-world explainer (three.js) · Block diorama story reel (built in Blender) · Second-person diorama chain story ("If you…") · Picture-book science Short (living stills and matched pairs) · Clipping someone else's stream · Faceless stick-figure reels · Pixel stick theater, live whiteboard and minimal line art (code-drawn stick figures) · Hand-inked caricature story (five pictures per clip) · Vox-like map explainer (five looks) · Journal story Shorts (The Bringer Journal)
<!-- /contents -->

## Flat-ink 2D world, 3D camera (pinned keyframes for AI video)

From the free zelva-style-story kit. The look is credited to Zelva Studio and the pinned-keyframe method to Samarth (@samarthg1911). No licence is stated, so ideas and numbers only.

Nearest library styles: `comic-book-2d-3d-hybrid-spider-verse`, `flat-comic-realism-tv-archer`. Plan line: the camera pushes through blurred foreground leaves into a face as the eyes narrow | thin wobbly ink, flat matte fills, one skin pink, one colour wash, blurred near foreground | 3D gloss, soft shading, pastel, a parked camera.

- **Takes, not shots.** Group shots into takes of 3 to 7 s. Pin a keyframe about every 0.7 s, or every 0.5 s in action. A shot's first pin is its first frame. A take carries at most 9 pictures, pins and character sheets together. Ask for the take's length plus 0.4 s, rounded up, between 4 and 15 s.
- **Write the prompt as a list of pictures.** Say "picture 3 is a keyframe of shot 2 at 1.6 s". Say each sheet is a sheet, not a frame, so the model does not copy its white background. Put hard cuts inside a take at exact times. Name the character in every pin that shows them, even a hand, or a stranger appears.
- **Land every pin on its word.** Find the clip frame most like each pin, searching only 1.2 s either side of where it was planned. Remap time in straight segments so each pin lands on its narration second. Where the clip would play slower than 0.7x, make motion-warped in-betweens, not blends.
- **Whip pans in the edit.** Use the 4 frames round the cut. Blur them sideways by 40, 120, 120 and 40 px and shift them 60, 220, −220 and −60 px in the whip's direction.
- **Look.** Every character has the same flat skin (#EB949E). Thin, slightly wobbly black ink with short scratchy ticks, flat matte colour with at most one hard shadow tone. Dark, rich values; only the sky and lights glow. One colour wash per scene (sunset orange, or navy and teal at night). Something blurred in the near foreground. Close shots sit on a soft long-lens backdrop with no outlines.
- **Captions.** Golden yellow (226, 176, 16) with a heavy black outline, lowercase as spoken, 1 to 3 words (about 13 characters at most), broken at punctuation. 74 px on a 1080 px-wide frame, at 78.5 % of the height.
- **Finish.** 24 fps. Voice speed 1.05 to 1.1. Mean voice level −14 dB, then a limiter at 0.95.
- **Cost.** About $0.10 per finished second at 2K, so about $3 for a 30 s story. State it before any clip.

## Pixel science explainer (the Science in 8-bit look)

From the free science-8bit-style kit, drawn entirely in code. No author or licence is stated, so ideas and numbers only. The look is credited to the channel Science in 8-bit. Make it with `guides/tools/pixelcore.md` or the built-in kit.

Nearest library styles: `pixel-game-explainer`, `dithered-pixel-illustration`, `8-bit-pixel-nes`. Plan line: the camera eases in on a dithered organ and a yellow number pops in on its blip | x3 square pixels, 4x4 dither, navy-to-violet sky, cream caps with yellow keywords | smooth gradients, blurred pixels, captions that zoom with the world, a subject alone on the gradient.

- **Canvas.** Draw at 360x640 and scale ×3, nearest-neighbour.
- **Sky.** A navy-to-violet gradient (#151a45 to #2a1a4a), a purple glow (#5a2a6a) behind the subject, slow drifting star specks.
- **Finish order.** Glow first (blur radius 6). Then snap each colour channel to 22 levels through a 4x4 Bayer dither. Then scale up. Round shapes get a dark pixel outline and one small highlight.
- **The world zooms, the words do not.** Captions sit on a fixed layer above the camera. Ease the zoom in log space so it feels even. A tiny constant drift, never shake.
- **Type.** A 5x7 pixel font in capitals with a drop shadow (#120c24). Words are cream (#f4efe2); keywords and numbers are yellow (#ffd23f). A big number gets its own line at 4 to 6 times size. Captions fade in over 0.15 s. Keep 16 px margins. Cards: fill #f2ecd8, border #2b2140.
- **Between scenes.** A dither dissolve of about 0.3 s.
- **Sound made in code** (mono, 44.1 kHz, the mix peaking at 0.7): coin 988 Hz for 0.07 s then 1319 Hz for 0.22 s; zip a square sweep 400 to 1600 Hz over 0.35 s at 25 % duty; buzz 110 and 116 Hz squares for 0.28 s; charge 200 to 2000 Hz over 0.22 s; zap noise plus a fall 1600 to 90 Hz over 0.7 s; ding 1568 and 2093 Hz triangles for 1.2 s; whoosh 0.45 s of noise rising and falling; cascade 16 rising blips 0.085 s apart.
- **Never a bare subject.** Put a world round it (vessels, bones, a ground line, particles). Characters bob slightly on a sine so nothing freezes.
- **Pace.** A new scene or a big camera move every 3 to 5 s. This is the style's own pace, slower than the explainer default of 1.5 to 3 s. Render takes about 1.5 s per second of film.

## Zack D. Films look: the measured numbers

From the zack-d-films-style kit (author not named; its credits allow free use in videos and name the parts' licences: MakeHuman CC0, three.js MIT, Fredoka OFL). Numbers in our own words. The style is `zack-d-films`; the installed zach-d-films skill is a separate maker.

- **Look.** The backdrop is a radial gradient in screen space, #98bfd0 in the middle to #58abc5 at the edges, with no floor line and no horizon. Fog #6db3ca from 2.2 to 7.5 m. Sky light #f4fbff over #9a8478 at 0.8; a warm key (#ffe8d0, 2.0) from high front left; fill #dff2ff at 0.85. Light bloom (strength 0.1, threshold 0.92), saturation 1.08, a very faint grain (0.012), vignette 0.93. The kit's men are realistic with eyes that follow the action; the library entry's "plastic mannequin" is the simpler version of the same look.
- **One lens.** 42° vertical for the whole film. The subject sits at 44 % of the frame height so captions at 78 % stay clear. Frame closer by changing the subject's size, not the lens.
- **Fill.** Measure framing as subject width ÷ frame width: 0.5 is half the frame, 1.0 edge to edge, 1.5 and up is macro. Open on a macro of the smallest detail (1.5 to 1.8). Pull-back 1.5 → 0.55, push-in 0.5 → 0.85, held shot 0.62 → 0.74. A reveal starts level with the cut face and rises to about 24°.
- **Moves.** Travel 0.6 s between subjects, 0.45 s on the same subject, never more than 45 % of the line. A whip travels in 0.28 s with 1.5x motion blur. A change of place (going inside the body) is a card flip: 0.16 s out, 0.25 s in. Never the same move three lines running, flips aside.
- **Stations.** Build insides (joints, organs, vessels) as separate models far from the set, filling 60 to 90 % of the width. Real scale: a glass is 12.5 cm, a table top 0.75 m.
- **Hands on props.** Measure contact: no finger point more than 1 mm inside the object, and while holding, the nearest finger within 4 mm of the surface. Solve the grip at the pose where it is used, then move the prop with the wrist.
- **Words.** No text in the 3D scene. Captions: at most 3 words, lowercase as spoken, white with a dark outline (Fredoka 600, 70 px, 7 px outline), centred at 78 % of the height.
- **Blur and focus.** 180° shutter. Aperture 0.0042 on a macro down to 0.0005 on a wide. 4 sub-frames per frame for preview, 16 for the final.

## Blocky game-world story Shorts (Minecraft-like)

Numbers checked against the Minecraft-Animation kit by MIRFAN Studios (@mirfanstudios; single-user licence, all rights reserved). Techniques and numbers in our own words; nothing copied. Ship no game textures, logos or known characters: invent the world in the blocky look (`minecraft` style).

Nearest library style: `minecraft` (its plan keeps "no known player skin or monster"). Plan line: a villager narrator states one odd village rule while a stranger breaks it | cube-grid sets, unfiltered textures, hard sun or torch-lit cave, one lowercase word on screen | body lean, smooth bevels, known game characters or logo, gore.

- **Moving like the game.** Arms and legs swing in opposite pairs; bodies never lean, even at a run. Match body speed to the leg cycle: about 2.6 blocks a second walking, 3.4 running (faster legs read as slipping). A walker faces where it is going (turn = atan2(dx, −dy)). A character with fixed arms acts with its head.
- **Framing in 9:16.** Hook: camera about 0.3 blocks off the ground, 7 back, looking up, 27 mm. One face: 2 to 2.6 blocks away at eye height 1.7, 40 to 45 mm. Two people: 4 to 5 blocks away, 27 to 30 mm, no more than 2.2 blocks apart. Crowd: 2.5 to 4 blocks high, 24 to 28 mm. Push in a little on every shot. Shake 0.01 to 0.03, more only on the one or two impact frames.
- **Light by beat.** Hard sun by day, purple dusk for an opening, orange sunrise for a return. Caves have no sun: warm torches, cyan ore glow, a green fill near monsters. A cave too dark on a phone gets more torches, never a global brighten.
- **Pace.** Voice sped 1.15 to 1.2x with pauses capped at 0.17 to 0.25 s: 3.3 to 3.8 words a second. Cut on the first word of a sentence. No shot past about 3.5 s. A run of three beats gets three equal short shots.
- **Captions.** One lowercase word in a block font, about 126 px, white with a 6 px dark stroke and a 9 px drop shadow, about 60 % down the frame. Hold each word to the next when the gap is under 0.4 s, otherwise 0.2 s after it is said.
- **Finish.** Screen-blend a blurred copy of the highlights (threshold 0.72, blur sigma 22, 45 %), then saturation 1.12 and contrast 1.05. Level the voice with gain and a limiter only.
- **Blender traps.** Pose every character in a set on every frame from one idle pose, because keys blend across shots. Park unused characters far away and below ground, never at ground level, where they show as specks. Keep sets hundreds of units apart. Offset faces that share a plane by at least 0.03. Turn off shadows on lights inside solid blocks. Never hide a thing by scaling it to zero across a cut with motion blur on (it vanishes for one frame).

## Night toy-world explainer (three.js)

Numbers from the Night 3D Explainer Style kit by MIRFAN Studios (@mirfanstudios; single-user licence, all rights reserved; the look credited there as inspired by @wanted.engineer). Our own words; nothing copied.

Nearest library styles: `low-poly`, `toys`, `starlight-night`. Plan line: the camera glides without a cut from a lantern-lit toy ship up to a floating globe as a label draws out | teal-violet sky, amber lamps with a cyan rim, faceted toy props, gold leader-line labels | flat colours, hot bloom, hard cuts, a still camera, real photos.

- **Render.** Average 48 sub-frames into each frame: motion blur, soft shadows and clean edges in one step. Use 4 to 8 for previews and 16 for stills. Expect about 1.1 s a frame on a fast laptop, so about 30 minutes for 50 s.
- **Camera.** One 52° lens on one path that never stops (this style overrides "hold still for the rest"). Blend the eased move 55 % with a straight line so it keeps drifting. Bank at most 0.08 rad into a turn. Each move lasts 2 to 6 s. Put far-away places high above the stage and fly there with one whoosh.
- **Light.** The moon key (0.62, 0.74, 1.0 at 2.6) is the only shadow caster. A warm fill (1.0, 0.6, 0.28 at 1.7) and a cyan rim from behind (0.3, 0.92, 1.0 at 1.0). Lanterns #ff9a3c at 1 to 1.6, flickering on three slow sines. Sky (linear) horizon 0.011/0.045/0.07, zenith 0.012/0.004/0.04; fog exp2 0.0085. Bloom low (0.3 strength, 0.45 radius, threshold 1.0): lamps glow, nothing burns. Grade: saturation ×1.28, a gentle S-curve (0.22), teal shadows, warm highlights, grain 0.022.
- **Labels.** The leader line draws out in 0.16 s and the card pops with a small overshoot; everything shrinks away 0.25 to 0.3 s after its idea. 1 to 3 words, clear of the caption band and the bottom 320 px. A number (about 168 px) counts up and lands on its spoken word, never before it.
- **Picture per line.** A thing gets a glide and a label. A number gets a big numeral. A far place gets a fly-up. An angle gets dashed lines and a filling arc. A problem turns red with a click. The answer turns gold and the camera settles. The last line pulls back to the hero object.
- **Sound.** Duck the music with a sidechain (threshold 0.02, ratio 5, attack 20 ms, release 350 ms). Effects 15 to 17 dB under the voice, one per visible event. Final limiter −1.5 dB. On ffmpeg 8, place each layer by shifting its timestamps (`asetpts`) and padding with silence: `adelay` into `amix` sometimes drops the delay.
- **Captions.** Top of the frame, at most 5 words on 2 lines, grey turning white as each word is said. Only keywords and numbers get a box; never a box on every line.

## Block diorama story reel (built in Blender)

Numbers from the "Oogway" Roblox Style kit by MIRFAN Studios (@mirfanstudios; single-user licence, all rights reserved). Our own words; nothing copied. Made in Blender, not Roblox Studio, with no Roblox assets or logo.

Nearest library styles: `block-avatar-world`, `isometric-room`, `dioramas`. Plan line: the camera orbits a cut-away island house and pushes in as a yellow block father looks up | dot-eye block people, open-front house on a grass island, soft day or pink sunset, small white phrase captions | game logos or real avatars, a still camera, crowded sets, pop sounds.

- **Shape.** Calm 35 to 60 s reels about family, time or habits: a question ("Have you ever…"), the past ("When you're…"), the turn ("But then…"), the ask ("So today…"), the comment word. The triple hook and story arc still apply.
- **World.** Yellow block people with dot eyes and a thin mouth, in cut-away houses on floating grass islands with earth sides. A person is about 5.3 units tall (eyes at 4.6 standing, 4.0 sitting); a child is the same rig at 0.6 to 0.68. Keep people 3+ units from furniture and each other.
- **Faces.** Swap the face decal on the spoken word. For talking, flip between the talk and smile faces 8 times a second.
- **Camera.** Every shot moves (this style overrides "end on stillness"): an orbit, a crane or a push. Open wide on the island and reach the hero within 3 s. Rise from low to make someone feel big; pull up and away for endings. Night and sunset shots start outside and drift in. Lens 30 to 42 mm, f/3 to 5 close, about f/8 wide. Each shot starts on a unique phrase of 2 or 3 words, never "And", and first resets every object to its rest pose.
- **Render.** EEVEE, 24 samples, motion blur at shutter 0.5, fast GI as ambient occlusion only (distance 3), raytracing off, Standard view with the Medium High Contrast look, vertical 36 mm sensor.
- **Finish.** Copy the frame, keep only the highlights (input black at 0.7), blur with sigma 24 and screen it back at 30 %. Saturation ×1.08. x264 CRF 20, maxrate 4M.
- **Captions.** Bold white, 54 px, a 4 px dark outline and a soft shadow, at about y 1330. Break at punctuation, after 4 words, or at a pause over 0.25 s. Hold a phrase to the next when the gap is under 0.5 s, otherwise 0.3 s after its last word.
- **Sound.** Voice sped about 1.15x with a 1 s tail; gain and a limiter only. Music about 22 dB under. No pops. One footstep per stride, panned (running steps every 0.145 s); one key click per typed letter and a ding when a reply lands; a shimmer for a glow.

## Second-person diorama chain story ("If you…")

The numbers come from a study of two diorama story reels (93 and 88 s) in the Diorama Story Studio kit. That kit has no licence, so this section holds its ideas and numbers only, written fresh: no text, code, story, format name or character of the kit is here. A study of two reels is thin, so every number is a place to start, not a rule.

Nearest library styles: `dioramas`, `handcrafted-miniature-world-tilt-shift-diorama`. Sits beside the block diorama above: that one is a calm family reel, this one is a fast chain of cause and effect told to "you".

- **Shape.** The viewer is the one who acts. Line one is a condition that leaves a question open ("If you lend thirty thumb-high people one ladder…"), and nobody says hello first. After that the story is a chain: you act, something follows, what follows is the new trouble, you patch it, and round again. No sentence stands alone: it is either the result of the one before or the reply to what that one left open. Four endings work: the tiny cast turns the tables on you (they walk out, beat you, or end up running the room); the opening question gets its reply; the first noun comes back; or a single fault remains and the narrator states it without feeling. Keep the closing sentence to five words or fewer, and let it ask the viewer for nothing.
- **Three formats** (the names are ours). *Hand over the table:* a small crowd lives on a model set at your place and there is not enough of some single thing. Whatever you do to help, they answer by making up something social (a law, a trade, money, a feud), and by the final beat they hold the power, not you. *Patch by patch:* something has to get through a danger that is given as a figure. Every patch is one part, shown with its name and its cost on screen, and every patch exposes a new weak spot; then the danger comes, and a single sentence settles the opening question. *Three-line turn* (10 to 30 s): how things stand, what someone always does, the day they do not. Three lines at most, and it also works with no words.
- **Length.** 15 s is 55 to 60 words and one turn; 30 s is 115 to 125 and two; 60 s is 230 to 250 and four; 90 s is 340 to 375 and five to seven. So the pace sits between 3.8 and 4.2 words a second (the two reels: 357 words in 93.4 s = 3.8, 375 in 88.5 s = 4.2). Sentences run 6 to 12 words, in the present tense, with exact numbers ("thirty people, one ladder"). Pause only between turns, for 0.3 s up to 0.5 s.
- **Check.** `node scripts/rigcheck.mjs chain script.txt --seconds 60` counts what can be counted: it opens on "If", says "you", has a turn (a sentence starting so, but, then, now, until, except, meanwhile) for every 60 words, no sentence over 12 words, a closing sentence of five words or fewer that asks for nothing, and a pace between 3.8 and 4.2 words a second. It does not judge whether each turn causes the next. A channel with its own set pace keeps it: leave `--seconds` off and the pace is not checked. `script.mjs --check` still runs on every script.
- **Camera.** A single take that keeps moving the whole time, slowly more often than not. To get to another place or another size, fly the lens into a dark opening and come out somewhere else: a doorway of glass, a monitor, brickwork, the front glass of a car. Four scales turn up: the big room, the model town on its table, a single house with one side taken off, and a single object seen close or from within. To show how small the town is, let a hand or a full-size person come down into the shot from above.
- **Words in the world.** Put readable text on two or more things in the set or over it: a shop front, a market board, a flag, the side of a van. When the tiny cast trade, a speech bubble shows it with two or three little drawings and an arrow from one to the next. A thin line from a part to its name labels it. A small fast-forward mark shows time passing. Hide one small joke at the back of the set and never let the narrator point at it.
- **Captions.** A single word per caption for three captions in four and a pair of words for the fourth, each on screen about 0.3 s, starting at 0.0 s and never leaving a gap before the film ends. Plain rounded type with a soft shadow and no box, near 70 % of the way down, about 6 % of the frame width tall (44 px when the frame is 720 px wide). An article stays with its noun.
- **Where the kit's numbers lose:** loudness is −14 LUFS, not a mean near −17 dB. A fact in the story still needs its two sources (`guides/research.md`); a made-up number is never presented as real.

## Picture-book science Short (living stills and matched pairs)

Method and numbers from the 3D science shorts kit (MIT; © 2026 Portrait science and history kit contributors and map-story-explainer contributors). Our own words; `scripts/living.mjs` is our own code, written from the idea.

- **A living still** is a finished picture that moves only where material already flows: the jet out of a hose, steam, lava, waves, clouds, a glowing seam. It costs nothing and needs no video model. `node scripts/living.mjs make still.png --areas areas.json --out clip.mp4` takes a list of boxes, each `[left, top, right, bottom]` as shares of the picture, with a kind: `flow` (with a direction, `[right, down]`), `shimmer` (still water, heat) or `glow` (only the bright parts of the box pulse). Everything outside the boxes is the still on every frame, and the clip loops.
- **What to mark.** Trace the stream from where it starts to where it lands, and point the flow the way the thing really goes: lava downhill, spray away from the nozzle, waves to the shore. Keep the hand, the nozzle, faces, signs, wall edges and their contact shadows outside every box, with a margin. Split a slanted stream into smaller boxes where it passes a person. Measure fresh boxes for every picture.
- **What it cannot do.** A grip that changes, a wheel that turns, a person who walks or a new viewpoint is a real shot, not a living still. Watch the clip at its start, middle and end before it goes in the edit: a box that touches a hand or an edge shows there.
- **A matched pair shows a cause.** Two shots from one saved camera, same angle and scale, where the only difference is the cause: before and after, with and without, try one and try two. `node scripts/living.mjs pair a.png b.png` fails the pair when under half of the picture stays put or when nothing changed. It is made for renders from one camera; two pictures drawn apart by an image model will not pass. On a pair, use no camera move on either shot.
- **Telling the tries apart at phone size.** The hidden thing (the germs, the heat, the dye) gets one strong colour that nothing else in the film uses, so the amount of colour reads as the amount of the thing. Each try has one clear difference in clothes or props, kept through all its shots. The result shots share one framing; only the amount changes. Every spoken noun is on screen while it is said.
- **The test-and-rank shape,** from one studied Short (25 s, 73 words, so 73 / 25 = 2.9 words a second; 17 camera setups, three plain cuts): the first try already happening and the hidden thing shown from an angle only a film can take (0 to 2.5 s); try one (to 4.5 s); try two on the same set (to 7 s); try three, fastest (to 9 s); all tries in one frame (to 11.5 s); how it was measured, with the tool and an extreme close view (to 13.5 s); one result shot per try in the same framing, most to least, each number landing on its spoken word, the winner last and held about four seconds (to 21 s); then what the viewer should do, ending on a shot that can loop into the opening (to 25 s).
- **Sources.** Two sources for every measured value, with its unit, is already the rule here (`guides/research.md`, `facts.mjs --check`). The kit adds one habit worth keeping: beside the sources, write what in the pictures is illustration (colours, exact positions, time pressed together), so nobody reads a drawing as the record.

## Clipping someone else's stream

Numbers from GTA 6 Clipper by MIRFAN Studios (@mirfanstudios; all rights reserved). Our own words; nothing copied. For cutting your own long video into Shorts, see `guides/pins.md`.

Nearest library styles: `streamer-overlay-gameplay`, `livestream-frame` (those draw an invented stream; this is the edit of a real one).

- **Rights first.** Only clip streamers who run a clipping campaign or allow fan clips, and follow its rules. Permission is not monetisation: YouTube still refuses reposted clips with no story of their own, and Instagram does not count a watermark, crop or credit as a change. Game publishers usually allow non-commercial fan videos only. Never post a cutscene on its own, a full trailer or leaked footage. Skip moments with music in them. See `guides/rights.md`.
- **Find the moment.** Best signal first: the stream's own viewer clips with the most views, then chat spikes, then the most-replayed graph, then the transcript. Chat reacts 5 to 20 s late, so move each spike back about 10 s. Take 25 to 35 s before the reaction and 10 to 12 s after it.
- **Cut it.** Start on the line a stranger needs, not the build-up. End 1 to 3 s after the biggest reaction, on the laugh. Aim for 15 to 45 s. A running joke can join 2 or 3 moments into a 30 to 60 s story clip.
- **Lay it out.** Facecam panel on top at about 42 % of the height (35 to 50 %), gameplay below zoomed 1.2 to 1.5, captions on the seam. Punch in on the face panel only. `node scripts/clips.mjs stream.mp4 --words <file> --cut 1 --stack 0.02,0.62,0.24,0.36` builds it: the four numbers are the face camera's box in the picture (left, top, width, height as parts of 1), read off a still; `--share 0.42` sets the face panel's height. Idea from [arcticloud/ai-stream-clipper](https://github.com/arcticloud/ai-stream-clipper) (MIT).
- **The hook text.** The most extreme version that is still true, a person first, past tense, one question left open. 6 to 12 words on two lines, on screen 3 to 5 s, never repeating the first spoken line. No labels like "Day 3".
- **Sound-word tags.** When something happens with no words, name it in asterisks (`*CRASH*`): 1 to 4 per clip, about a second each. No emoji.
- **The money.** Campaigns pay about $1 per 1,000 counted views, usually from a $2 minimum to a $35 to $300 cap per clip, minus a 10 % fee; expect 20 to 30 % of views not to count (figures as of November 2026; check the campaign).

## Faceless stick-figure reels

Numbers from Stick Figure Studio by MIRFAN Studios (@mirfanstudios; all rights reserved). Our own words; nothing copied. A variant of `stick-figure`: no eyes or mouth, white lines on near-black, one accent colour only on the thing that matters. Feeling comes from head tilt, arms, posture and walking speed. Loudness stays at Odysseus's −14 LUFS.

Nearest library styles: `stick-figure`, `isolated-in-a-crowd`. Plan line: a blindfolded crowd walks toward an edge and one brighter figure stops, drops its blindfold and turns | faceless white lines on near-black, one accent colour, back rows smaller and dimmer | eyes or mouths, shading, cuts, more than two lines of text.

- **Metaphor short (8 to 15 s, no voice, no cuts).** One place, one idea. A crowd of 3 to 5 rows by 4 to 6 columns walks at 100 to 150 px a second; back rows smaller, greyer and see-through. Every crowd figure wears the same tag that names the metaphor (a blindfold, a phone). The hero is in the front row, brighter, softly glowing; dropping the tag is the turn. Beats come 0.7 to 1.5 s apart. The camera pushes in 8 to 16 % over the whole shot. Two typed lines of 3 to 7 words: the situation at about 0.5 s, the lesson on the turn. The last frame looks like the middle so the replay runs on.
- **List reel.** 3 to 12 items, the number said first while a counter climbs to it. With no voice: hook 3 s, each item 3.5 to 4 s (never under 2.5 s, its payoff at least 1.2 s in), cards 1.8 s. End on "pick two, save this".
- **Two-choice compare.** 3 to 5 steps, one every 1.8 to 2.4 s, numbers counting between them. The verdict, then "1 or 2?" 1.5 to 1.8 s later. Judge the habit, never the person.
- **The ask.** One comment prompt with a one-word or one-number answer, about two thirds in, held 1.5 to 1.8 s inside a voice pause. One ask per video.
- **Text cards.** One big key phrase every 8 to 10 s in voiced videos, 0.6 to 1.4 s, only in pauses.
- **Effects.** 4 to 8 per video, at most one impact and four pops, never on the first word of a line.
- **On video models.** The figure card says: hollow round head, no face, no clothes, uniform medium lines, exactly two arms and two legs, each limb only in its current pose, figure one colour, accents only on props. Paste it word for word into every clip. For the light version: flat pure white, no texture, gradient or depth. From stickman-video-director (MIT).

## Pixel stick theater, live whiteboard and minimal line art (code-drawn stick figures)

From stickman-video-director (MIT). Its music (CC BY 4.0) and fonts keep their own licences; none are copied. Made in code: `guides/tools/directing-stickman-videos.md`, or the built-in kit.

**Pixel stick theater.** Nearest library styles: `stick-figure`, `pixel-game-explainer`, `8-bit-pixel-nes`. Plan line: a white pixel stick figure presses a giant button and the years flip while his feet stay planted | 1 px white limbs with a dark offset shadow, bitmap captions, whole-number scaling | blurred pixels, rotated sprites, smooth vector edges.
- **Canvas.** 320x180 scaled 6x to 1920x1080; portrait recomposed at 180x320, also 6x. Lines and circles on whole pixels; zoom only by nearest neighbour.
- **Body.** Head outer radius 5, white inner radius 4. Torso 12; shoulder to head 8; each leg segment 9; each arm segment 7.3. Solve the pose with fixed bone lengths, then round to the grid. Resting feet within 2 px of the hips; the ground 17.85 below the hip.
- **Colour.** White 1 px limbs; a 1 px shadow to the right (#0c101c); far limbs #c7cbd2; head outline #080e1c. One or two small job accessories per figure (a chef's hat and apron, a courier's cap and satchel).
- **Type.** A 7-row bitmap font, 1 px between letters, shadow offset 1 px right and 1 down. Cream #fff0cc, teal #71c4c0 for emphasis. Landscape captions: baseline top at y 165 of 180, one line. Portrait: about 60 % of the width, at most 65 %, at least 17.5 % margin each side; never shrink the letters to fit.
- **Ending.** A typewriter line in the sky; each line's start stays fixed while it types.

**Live whiteboard.** Nearest library styles: `whiteboard`, `corporate-whiteboard-hand`. Plan line: one black pen draws a figure, labels it, then a cursor drags the label to its cause | one pen at a time, strokes drawing on, visible select and drag | typed text appearing whole, several pens at once.
- 1280x720: letters 26 px tall, stroke 1.45 px, baseline at y 664. 1080x1920 from a 360x640 canvas: letters 39 px tall, stroke 2 px.
- The drag has to read at phone size: start, middle and end positions clear, the cursor holding what it moves.

**Minimal line art.** Nearest library styles: `stick-figure`, `whiteboard`. Plan line: a slender ink figure reaches for a step icon as the step's words write themselves beside it | near-white paper with a faint grid, thin ink, one line of captions | beige parchment, heavy texture, full-screen pictures with a slow zoom.
- Paper #FDFDFC with a faint 64 px grid (rgba(76,90,105,0.036), 0.8 px lines); a plain band across the bottom 110 px for captions. At 1280x720: Noto Sans 600, 34 px, baseline at y 660. Portrait captions at 64 units on a 1080-wide frame, which is about 16 px on a 320 px phone.
- Music very low, under the voice; Odysseus's music level (16 to 20 dB under the voice) still decides.

**Rules for all three.** Never a slideshow of full-screen pictures with a slow zoom: everything is drawn and moves. Nothing important sits still for more than 2.5 s (a caption change or a whole-frame zoom does not count). Watch the whole portrait cut at 1x in a window 320 to 480 px wide before calling it done.

## Hand-inked caricature story (five pictures per clip)

From a free public guide by @AiwithVinay (no licence stated, so ideas and numbers only). A sibling of the flat-ink Zelva look above. Zelva pins keyframes about every 0.7 s inside one take and lands each pin on its word; this look gives each picture its own 3 s shot, five shots per 15 s clip, joined by hard cuts and never morphed. It is simpler and cheaper, and less exact.

Nearest library styles: `european-graphic-novel-animation-bande-dessinee`, `caricature-european-feature-triplets-of-belleville`, `painted-ink-graphic-novel-portrait`, `editorial-cartoon`. Plan line: an old inventor looks up from a failed model as candle light flickers and dust drifts | thin uneven ink, caricature nose and brows, flat cel colour, amber light on navy shadow, paper grain, a period room in three depths | 3D gloss, anime eyes, photo skin, morphing between shots, text in frame.

- **Story.** 170 to 200 words in the four-step legacy arc (`guides/script.md`), 20 to 30 scenes, four character sheets C1 to C4 (age variations before invented people).
- **Look.** Thin, uneven black ink lines; flat colour with a textured cel shadow; faces pushed into caricature (nose, jaw, brows) on natural bodies; wrinkles, stubble, freckles and folds drawn in; hair with solid ink areas and a few coloured highlights; muted earthy colours, warm amber light against deep navy shadow; light paper grain; detailed drawn places with clear near, middle and far layers.
- **Never.** 3D, Pixar-like gloss, photo realism, anime or manga faces, vector minimalism, plastic skin, neon, heavy gradients, text or logos in the picture.
- **Clips.** Five pictures per 15 s clip: `guides/ai-video.md`, "Several pictures in one clip". Find any missing picture with the numbered contact grid (`guides/storyboard.md`).
- **Edit.** Voice first, split each clip into its shots with `framegate.mjs cuts`, rebuild the sound from the shot lines (never the model's audio), -14 LUFS and -1 dBTP, a CRF 17 to 18 master at the clips' own frame rate. Captions stay on, as Odysseus always does for vertical video; leaving them off is the maker's call, written in the brief.

## Vox-like map explainer (five looks)

From the free finn-vox-maps kit (no author or licence stated, so ideas and numbers only, in our own words).

Nearest library styles: `vox-atlas`, `satellite-zoom`, `shaded-relief`, `route-map`, `3d-map`. Plan line: the camera glides low over a sharp satellite strait as a thin amber border draws down the water and two pins rise on their words | tilted satellite, ivory atlas paper with real hillshade, framed archive photo beside boxed key words, one giant number to close | a flat map held for 8 s, HUD clocks or coordinates, thick neon lines, hype.

- **Five looks, cut between them every 2.5 to 5.5 s.** (A) A tilted satellite map with a blurred horizon and near edge. (B) Printed atlas paper with real hillshade. (C) A framed archive photo on one side, words building on the other. (D) Grey relief with fine white routes. (E) One giant number over a red-washed map. Never hold one flat map for 8 s or more.
- **Script.** 65 to 95 words for 30 to 35 s, calm and curious, no exclamation marks. 5 to 8 beats: hook, scale contrast, zoom to ground level, archive proof and key number, trade or impact routes, tension, closing number. A 0.25 to 0.45 s breath between clauses.
- **Timing.** Every cut, pin, word box and boom lands on its spoken word to within 0.05 s, with word times from forced alignment (MFA or whisperX), not from silences.
- **Where the kit's numbers lose:** loudness is −14 LUFS, not −15; music sits 16 to 20 dB under the voice, not 10 to 14; routes are drawn in screen space at a constant width, never painted into the map texture; every number on screen needs two sources.
- **Rights.** Satellite and relief tiles from Esri's services come under Esri's terms: read them before a monetised post, and show the attribution their service page asks for on screen and in the description. Natural Earth is public domain. Each archive photo goes on the fact sheet with its author and licence.
- **The rest of it:** tilted-map camera numbers in `guides/camera.md`, map palettes in `guides/colour.md`, map labels and number panels in `guides/captions.md`, the bed and cues in `guides/sound.md`, the tile and texture method in `guides/tools/threejs.md`, and the checks in `guides/qa-checklist.md` (D).

## Journal story Shorts (The Bringer Journal)

The maker's locked look for a one-minute true story told in photographs (approved master *The Other Page* v2, 60.4 s; sent 2026-12-15). Use it for every episode unless the maker asks for a change; each story gets its own project and exports, and the master is never edited.

Nearest library styles: `photojournalistic-montage`, `scrapbook`, `photo-parallax`. Plan line: a paper-bordered print tilts onto plum paper as a date stamp lands on its word | plum, ivory, rust, gold

- **Facts before words.** The timeline, names, quotes and the central claim are checked before writing; sources and picture licences are saved. Secondhand accounts are attributed. No invented conversation, thought or motive to make the ending stronger.
- **One minute, six beats** (moved to fit the story): 0 to 3 s a short spoken question over the strongest picture, no logo intro; 3 to 7 s a concrete detail that makes the question matter; 7 to 12 s a surprising change or consequence (the three hooks tell one story); 12 to 35 s who was there and what was at stake, in actions, objects and dates a viewer can picture; 35 to 48 s the detail that changes how the opening reads, given room to land; 48 to 60 s the spoken answer to the opening question over a familiar picture, then about 2 s for picture and music to fade.
- **Frame, 1080 x 1920** (starting points in px from the top left; type moves to keep margins and faces clear):
  - Header: "The Bringer Journal" in Liberation Serif about 58 px from x 85 near y 122, balanced by the italic episode title at 43 px near x 840; a fine rule at y 177.
  - Pictures: full-frame portraits alternate with gently tilted, paper-bordered prints on plum or ivory; the subject stays big enough for a phone; full-frame photos darkened at the lower edge for the captions.
  - Colour: 60% of the original colour blended with 40% toned monochrome; realistic monochrome illustrations for symbolic details. No green in the palette.
  - Captions: Playfair Display centred near x 524 within 888 px, bold 94 px at y 1365 and an italic emphasis line about 112 px at y 1517. Shorten before shrinking, break on meaning, and keep the key word for the second line.
  - Source label about 22 px at y 1710, quiet but readable, saying which pictures are photographs and which are AI illustrations; a thin progress line at y 1790.
- **Palette:** paper `#F5F0E4`, warm ivory `#FFF5DE`, charcoal `#201B21`, plum `#442F41`, muted rust `#903F32`, gold `#FFCE8C`. Ivory and gold on dark grounds, charcoal and rust on light ones.
- **Pace:** in fast passages a visual detail changes every 1 to 2 s; a push-in, page turn, date stamp or type reveal lands on its word; moments of grief or recognition are held longer.
- **Voice:** Kokoro, a mix of 64% `af_heart` and 36% `af_bella`, starting near 1.095x speed and easing to about 1.04x for the close; names checked by ear (`say.md`). `light.mjs` takes one Kokoro speaker; the mix needs a Kokoro runner that blends voices (Kokoro-FastAPI or kokoro-onnx take `af_heart(0.64)+af_bella(0.36)`). Whole sentences are rendered, the narration is laid first and the shorter captions are timed to it; never a pause only because a caption changes.
- **Sound:** a piano and strings cue made for the story, building under the setup, pulling back for the reveal and resolving softly over the last picture, always under the voice; paper slides, a shutter or a pencil only on actions seen; silence where the story needs it. **−15 LUFS integrated, −1.4 dBTP true peak** (this series keeps its approved −15; Odysseus's own default is −14).
- **Export:** H.264 MP4, 1080 x 1920, 30 fps, yuv420p, fast start; stereo AAC 48 kHz about 192 kbps.
- **Before it goes out:** watch the whole encoded file against the master (opening, transitions, final hold); the opening question is answered and the last line ends before the fade; caption timing, margins, faces, spelling, dates and source labels; no clipped word, odd pause, loud effect or cut-off music tail (`transcript.mjs`, `captions.mjs`, `review.mjs`); a cover, the posting caption, sources, photo credits and licences saved beside the MP4; the file plays and downloads.

Roblox story Shorts filmed in Roblox Studio (places, R6 cast, drawn faces, camera numbers, frame capture, checks): `guides/roblox.md`.
