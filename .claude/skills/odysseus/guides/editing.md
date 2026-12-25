# Editing guide

Editing decides what the viewer sees, for how long, in what order and with what sound. The same footage cut as a podcast and cut as a cartoon are two different videos. So the first editing choice is not a transition or an effect: it is **what kind of video this is**. A cartoon story cut like a podcast clip (jump cuts, zoom punches, word-by-word captions) looks wrong, and so does a podcast cut like a trailer.

This guide gives a recipe for 26 kinds of video, each with its pace, cuts, transitions, zooms, b-roll, words, sound, music, what never to do, the editing styles that fit, and a mockup of its timeline drawn in code.

```sh
node scripts/edit.mjs --list
node scripts/edit.mjs cartoon-story --seconds 180
node scripts/edit.mjs --for shorts --goal explain --idea "why bridges collapse"
node scripts/edit.mjs podcast-clip --mock edit.html
node scripts/render.mjs edit.html edit-mockup.mp4 --fps 30
node scripts/edit.mjs podcast-clip --png edit.jpg
```

`edit.mjs <kind>` prints the recipe, a table of sections with their times and shot lengths, a cut list (shot by shot, with what goes over each shot) and checks. `--mock` writes a page that draws the frame, the recipe and a moving timeline; render it to see the edit play before you cut anything. `rank.mjs` ranks the kinds of edit for your idea, then ranks the editing styles to fit the one on top.

<!-- contents -->
**Contents:** What editing decides · The kinds of video · Pace · Cuts · Continuity across the cut · Sound on the cut · Reworking a finished cut · Transitions · Signature edits · Zoom and camera in the edit · Cover and b-roll · Words on screen · Sound in the edit · Edit to the style · The order of work · One build, every cut (two Shorts and a long form) · Documentary montage: real footage for each line · Tools · Levels · No slop in editing
<!-- /contents -->

## What editing decides

| Decision | The question | Bad default |
|---|---|---|
| Kind | What kind of video is this, and how is that kind cut? | One edit template for every video |
| Pace | How long does each shot stay, section by section? | Every shot the same length |
| Order | What does the viewer learn first, what is held back? | The order it was filmed or written |
| Cut | Where exactly does each cut land: on action, on a word, on a look, on a beat? | Wherever the clip ends |
| Cover | What is on screen while the voice talks? | Stock footage that only repeats the words |
| Words | Captions, titles, labels: which, where and how big? | Word-by-word pop captions on everything |
| Sound | What is heard before it is seen, where is the silence? | Music from start to end, a whoosh on every cut |
| Look | Do the shots match each other, and then what is the look? | A preset grade over unmatched shots |

## The kinds of video

| Kind | Shape | Seconds per shot | Cut on | Captions | Never |
|---|---|---|---|---|---|
| Podcast or interview (long) | 16:9 | 8 to 20 | the answer and the reaction | subtitle file | zooming every sentence |
| Podcast clip (Short) | 9:16 | 2 to 4 | every pause removed | burned in, high | captions under the buttons |
| Talking-head YouTube video | 16:9 | 4 to 8 | jump cuts with two framings | key words only | a whoosh on every cut |
| Animated explainer (long) | 16:9 | 4 to 7 | the narration's full stops | labels in the art | pictures that repeat the words |
| Faceless explainer (Short) | 9:16 | 1.5 to 3 | every phrase | two to four words, high | a stock photo slideshow |
| Cartoon story or animated short | 16:9 | 3 to 6, action 1 to 2 | action, looks, shot and reverse shot | none on screen | podcast jump cuts and punch-ins |
| Cartoon Short or animated reel | 9:16 | 1.5 to 3 | action, a smash cut for the twist | optional, high | slow establishing shots |
| Preschool cartoon or kids' song | 16:9 | 4 to 8 | the beat in songs | single words taught | flashing and scary stings |
| Documentary or video essay | 16:9 | 5 to 12 | J and L cuts into evidence | names, dates, places | fake archive shown as real |
| True crime or mystery | 16:9 | 4 to 8 | timestamps and clues | times and names | re-enacted gore |
| Vlog or day in the life | 16:9 | 2 to 6 | jump cuts, montage beats | places and times | a grade that hides the real day |
| Travel film | 16:9 | 0.5 to 3 | the beat, matched motion | place names | every transition a whip |
| Tutorial or screen recording | 16:9 | 5 to 10 | each step, waits removed | step numbers, menu paths | music over instructions |
| Product review or tech video | 16:9 | 3 to 6 | each claim to its test | numbers and specs | claims without a test |
| Gaming commentary | 16:9 | 3 to 10 | reactions, dead time removed | jokes and counters | ten-minute walks |
| Top 10 or countdown list | 16:9 | 3 to 5 | a number card per entry | number and name | a new transition per entry |
| Reaction or commentary | 16:9 | 3 to 10 | the pause to comment | source credit | long unedited source |
| Comedy sketch | 16:9 | 2 to 5 | reactions, the punchline | little or none | laugh tracks, holding after the button |
| Short film or drama | 2.39:1 or 16:9 | 4 to 10 | the look and the reaction | subtitle file | cutting away from the best take |
| Music video | 16:9 or 9:16 | 1 to 8 beats | the beat and the lyric | none | lips out of sync |
| Fan edit or beat edit | 9:16 | 0.2 to 1 | every beat and accent | styled lyric | cuts off the beat |
| Ad or UGC ad | 9:16 | 1 to 2 | each benefit | one benefit at a time | a logo before the hook |
| Trailer or teaser | 16:9 | 5 down to 0.5 | the sound design | short cards | showing the ending |
| Recipe or food video | 9:16 | 1 to 2 | each step | amounts | music hiding the sizzle |
| Sports highlight or hype | 16:9 or 9:16 | 0.5 to 2 | the beat, slow into impact | names, score | slow motion on everything |
| Wedding or event film | 16:9 | 3 to 6 | vows as voice-over | names and date | unlicensed songs |

### What the mockups show

Each mockup has three parts. The frame on the left shows the current shot as the viewer sees it: subject, captions, lower thirds, titles and the safe area for 9:16. The card on the right names the section, the pace, the cut rule and three nevers. The timeline at the bottom shows the tracks of that kind of video (angles or shots, b-roll, words, zooms, voices, effects, ambience, music) around the playhead, and a strip with the whole video and its sections.

![Cartoon story edit mockup](edits/cartoon-story.jpg)

![Podcast clip edit mockup](edits/podcast-clip.jpg)

![Animated explainer edit mockup](edits/explainer-long.jpg)

![Faceless explainer Short edit mockup](edits/explainer-short.jpg)

![Documentary edit mockup](edits/documentary.jpg)

![Tutorial edit mockup](edits/tutorial.jpg)

Compare the cartoon and the podcast clip: the cartoon has no caption, zoom or b-roll track at all, and its sound is dialogue, foley, ambience and a score that falls silent in the worst moment. The podcast clip has a caption every second, zoom punches, a voice that never stops and a music bed ducked under it.

## Pace

- **Shot length is the strongest choice you make.** Long shots ask the viewer to look; short ones push them on. Set it per section, not per video.
- **Change pace with the story.** Faster in action and lists, slower for the big idea, the reveal, the worst moment and the ending.
- **Shorts change picture every 1.5 to 3 seconds;** long videos breathe more, but something should change (a cut, a move, a graphic) at least every 10 seconds in an explainer.
- **Hold the most important shot longer than feels safe.** But any hold over 2.5 s must move: a slow push, a drift, the cast doing something.
- **One picture per line, in story order,** each locked to the word that strikes. A line over about 4 seconds becomes two shots.
- **Re-render only what changed.** Back up the timings, rebuild, move only the changed frames out and render those. And when a film has been patched for days, one clean rebuild on the template usually beats more patches.

## Cuts

| Cut | What it is | Use it for |
|---|---|---|
| Straight cut | One shot ends, the next begins | Almost everything |
| Cut on action | The cut lands in the middle of a movement | Stories, cartoons, any action |
| Shot and reverse shot | Alternate between two people talking | Dialogue in stories and sketches |
| Jump cut | A cut inside one shot of the same person | Talking heads, vlogs, clips; never in a cartoon |
| J-cut | The next sound starts before the next picture | Documentaries, stories, interviews |
| L-cut | The old sound carries over the new picture | Voice-over across b-roll, vows over moments |
| Match cut | A shape, move or sound links two shots | Explainers, travel, time passing |
| Cutaway or insert | A detail or proof shot inside a scene | Reviews, tutorials, documentaries |
| Smash cut | A sudden cut from calm to loud, or the opposite | Comedy, the twist of a Short |
| Cross-cutting | Two places or times alternate | Tension, non-linear stories |
| Montage | Many short images compress time | Training, a journey, a build |

### Cutting a story from multi-shot clips

- **The voice is the clock.** Lay the voice first and never speed it up or cut it to fit. Pictures move to the voice, never the other way round.
- **Split every clip into its shots first.** A batch clip holds several scenes. Run `node scripts/framegate.mjs cuts clip01.mp4 --into edit.json --name c01` on each clip so every piece you take stays inside one shot (`framegate.mjs edl` refuses any that does not). Never just join the clips end to end.
- Place each shot under the words that mean it. Trim the morph or transition frames at each cut. Hold longer on the moments that hurt, go faster on action and wins, and let the last shot hold a beat after the last word.

### Cutting a music video

From scenario-labs/skills (MIT).

- Cuts get denser as the song builds: verse every 2 bars, pre-chorus every bar, drop every bar with hits on the beats, build every beat or half beat.
- Tie each layer to one part of the music: kick to a punch-in (about 0.035 of scale), snare to a shape or glitch, vocal to the type, bass to the glow.
- Hold a sung word on screen at least 20 frames at 60 fps (12 if it repeats). Hold a line at least one beat after its last word.
- Use two to four looks and switch on downbeats. Never give two lines in a row the same type treatment.
- Fade through a colour, never through grey. #0B0B0B is not black.
- The first 3 s must work with the sound off.

## Continuity across the cut

The script supervisor's ledger (`continuity.mjs sheet script.txt`, then `check`) carries what every scene inherits: who is there, what they wear and hold, which side the light comes from, which way they face, the time of day. Every change between scenes needs a Note that says how it happened on screen (she sets the hammer down; a caption says four hours later). The editor checks both sides of every cut against it: outfit, direction, stage of work and light side agree, or the jump is one a viewer can account for. Big films ship continuity errors because this sheet was skipped on the day; here the watchdog refuses a board without it.

**The join check, at every cut.** Play the last second of the outgoing shot and the first second of the incoming one, and check four things: the action is at the same phase (a hand mid-swing stays mid-swing), the body and every prop are in the same state, the camera's momentum carries on (a push does not meet a sudden pull), and the rhythm sits on the locked voice and music. An insert has two joins, its way in and its way out: check both. A dissolve does not hide a mismatch; it only blurs it for half a second. From stickman-video-director (MIT).

## Sound on the cut

A cut the ear does not feel is a cut that is not there. `cues.mjs film.mp4` finds the sound's own hits (sudden rises in level) and matches them to the picture's cuts: when fewer than half the cuts of a film with more than four have a hit within four frames, it refuses. Cut on the action and let the Foley land on the frame of contact; a hit two frames off is a sin the watchdog counts.

## Reworking a finished cut

From scenario-labs/skills (MIT). Pull the music bed out first. Find the cuts on a frame sheet, checking the frame count against ffprobe, because extracted frames can come back out of order. Split at the cuts. Regenerate only the shot whose content must change; a longer shot is extended from its last frame. After joining again, check the picture and sound streams are the same length and a visible hit lands on its sound. Then lay the bed back, trimmed. Overlays get hard in and out points, not fades: check the frames just before, at and after each one. An overlay that ends exactly on a cut shows on the next shot's first frame.

## Transitions

A straight cut is a transition. Most good videos use cuts and one or two kinds of transition, kept consistent: a dissolve for time passing, a fade to black between acts, one number card in a list, a whip pan between places in travel. A different spin, glitch or slide on every cut is the clearest sign of a template edit.

**Every transition has its own sound.** A transition with no sound looks pasted on; the same whoosh under every one sounds like a template. Pick the sound from what the transition shows, start it a frame or two before the change and let it end as the new shot settles. `sounddesign.mjs spot` cues it from the shot's `transition` in order.json, and `sounddesign.mjs find` fetches a licensed one from Openverse.

| Transition | Its sound |
|---|---|
| Grid swap (the frame splits into tiles that flip to the next shot) | quick phone typing or key clicks, one per tile |
| Spiral unwind (a spiral wipes the frame) | one long swoosh that turns with the spiral |
| Cursor swipe (an arrow drags the next shot in) | a mouse click, then a light slide |
| Film erase (the frame wipes away like old film) | a camera shutter |
| Light leak or lens flare | a soft shimmer or a riser |
| Whip pan | a whoosh peaking on the cut |
| Glitch | a short digital stutter |
| Page turn or paper fold | a paper flip |
| Zoom through (into an object, out into the next place) | an air rush, low end rising |
| Dissolve, fade to black | none, or the music carries it |

Keep one family per video: two or three of these, each with its one sound, used the same way every time.

## Signature edits

Some tricks are made in the edit. Each has a full recipe (`node scripts/camera.mjs --shot <name>`, see "Signature shots" in `guides/camera.md`), and the edit agent's brief lists the ones the camera plan names:

- **Cuts:** match-cut (the shape sits in the same place on both sides), smash-cut (sound changes on the same frame, no fade), j-cut and l-cut (sound leads or trails by 0.5 to 2 s), jump-cut, cross-cut, montage, cut-on-action, eye-trace-cut, split-screen, dissolve (rare).
- **Whip pan as a transition:** 4 to 8 frames, both whips the same direction, the cut hidden on the blurriest frame, a whoosh peaking on the cut.
- **Speed ramp:** render 2 to 5 times the timeline rate, ramp 1x to 0.25x to 1x, the slowest frame on the contact.
- **Freeze frame:** pick a sharp frame with eyes open, hold 1 to 3 s; room tone drops out.
- **Hidden cuts in a oner:** join only where the whole frame is dark, blurred or covered by something passing, with one sound bed across.
- **Match-cut check:** export the last frame before and the first frame after every match cut and lay them over each other at half opacity (`guides/blender.md`); a double outline means the incoming shot moves. For three worlds cut at 2 s and 4 s, check both pairs.
- **Action replay:** a mechanism's last stretch can be shown once more in close-up, at the same speed, after the wide.

## Zoom and camera in the edit

- **Punch-ins** (a digital zoom to about 115 to 130 percent) belong to talking heads, podcasts and clips: they hide jump cuts and stress a word. Not on every cut.
- **Multicam from one take:** cuts in the breaths between static framings (punch-in, side crops, a wide reframe), the last back to the original; `multicam.mjs` plans, checks and cuts it for free, or writes the prompt for a model that invents new angles (`guides/talking-head-ai.md`).
- **Cartoons, films and drawn explainers move the camera in the shot**, for a reason the character or the idea gives. A digital zoom on a drawing looks like a mistake.
- **Slow pushes across stills** (photos, documents, maps) keep a held image alive in documentaries and true crime.

## Cover and b-roll

Every cover shot must add something the words do not say: the proof, the thing named, the detail. Stock footage that only illustrates the sentence ("money" over a shot of money) is filler. Cartoons and films have no b-roll; inserts there are story details.

## Words on screen

| Kind of words | Where |
|---|---|
| Burned-in captions, two to four words | Shorts and clips; high in the safe area, out of the buttons |
| Subtitle file | Long videos, stories, films; turned on by the viewer |
| Key words and numbers | Talking heads, explainers, reviews |
| Lower thirds | Names in interviews and documentaries, once per person; in over 0.3 to 0.9 s, out in 0.4 s (see `guides/captions.md`) |
| Labels inside the art | Drawn explainers |
| Title and chapter cards | Long videos, lists, trailers |

## Sound in the edit

Edit the sound as carefully as the picture: room tone under every cut, sound that leads into the next scene (J-cuts), effects for things that move or appear (not for every cut), the music changing when the story turns, and one silence that matters. See `guides/sound.md` and mix with `node scripts/mix.mjs`.

## Edit to the style

The look of a style (`node scripts/find.mjs --video <slug>`) also has its own cut rules: a stick figure film holds drawings for two frames, a woodblock film cuts like a print being turned, a podcast edit cuts on the answer. Use the style's plan for how each shot moves and this guide for how the whole video is cut. If they disagree, the kind of video wins for pace and the style wins for how a shot looks.

## The order of work

1. **Assembly:** every usable piece in story order, too long.
2. **Rough cut:** the story works; sections in the right order; pace roughly right.
3. **Fine cut:** every cut placed on the frame; J and L cuts; b-roll and words in.
4. **Picture lock:** nothing moves after this.
5. **Sound, colour, captions, export:** in that order. See `guides/sound.md`.

Watch the locked cut once with the sound off (does the picture tell it?) and once with your eyes closed (does the sound tell it?).

## One build, every cut (two Shorts and a long form)

A story worth a long video is built once and released three ways, so a fix made in one cut reaches the others without starting over.

| | Short, Part 1 | Short, Part 2 | Long form |
|---|---|---|---|
| Shape and length | 9:16, under 2 min | 9:16, under 2 min | 16:9, 3 to 4 min |
| Opens with | the triple hook | a 3 s "last time..." bridge, then its own triple hook, so it works alone | one triple hook in the first ~15 s |
| Ends with | a cliffhanger on the biggest open question, then a pointer to Part 2 | the payoff, then a tease for the next story | the payoff, a short reflection, a tease |
| A turn (peak or release) | every 10-15 s | every 10-15 s | every 20-30 s, a strong re-hook at each new act; never 30 s without one |
| Pace | about 3 words a second | about 3 | about 2.6-2.8, room for a held shot |

The long form is both halves told as one story: Part 1's cliffhanger becomes a mid-film re-hook ("...and that's when it all went wrong"), never "watch Part 2", and the bridge in the middle must not sound like an ending. Setup lines are allowed in the long form only when each leads to a payoff.

**How it is built:**
- **One scene list** (`scenes.json`): each scene is one moment with an id such as "cyclops-eye": set, cast, props, camera move, map state. Every cut takes its pictures from it, so fixing a scene fixes it everywhere.
- **Every scene staged safe for both shapes:** the action in the centre third, so it renders at 9:16 and 16:9 with no one cut off.
- **Three scripts,** each line naming its scene (`BEAT|intensity|strike word|line|scene id`). The long script is mostly the two Shorts joined, with the cliffhanger and "last time" lines swapped for a bridge. The maker approves all three together, before any voice. One voice take per script.
- **The edit comes from the script:** each line's words point at its scene, so rewording changes only the timing, never the staging.
- **Frames are cached by scene, time and shape:** a rebuild renders only new or changed frames, never the whole film because one Short line moved.
- **Captions, overlays, sound effects and the mix are generated per cut** from the same data, never copied by hand.
- **Checks per cut:** the script against the table before any voice, `pace.mjs` with that cut's limits, and the full audit (`guides/audit.md`) on all three.

Why: built separately, Short fixes never reached the long form, a copied piece kept the Short's own camera, and the long form's frames went stale after an interrupted render.

## Documentary montage: real footage for each line

For an explainer or a story told over real pictures, find real footage line by line before reaching for a model.

1. For each script line, write what a camera would have seen (the harbour at dawn, not "a new beginning"). Search with those plain words: `node scripts/stock.mjs search "harbour at dawn" --project <folder> --money yes`. No key: Wikimedia Commons, the Internet Archive, Prelinger and newsreels, NASA, Openverse, The Met, Cleveland. Free keys add Pexels (`PEXELS_API_KEY`) and Pixabay (`PIXABAY_API_KEY`).
2. Look at the previews. A pick must show something the words do not; a picture that only repeats the line is cover, and cover is cut.
3. `node scripts/stock.mjs take <folder> <number> --line "the line"` saves the preview, writes the rights row (source, licence, credit) and logs the pick beside its line in `stock/picks.md`. A non-commercial licence in a film that makes money is refused; an item with no stated licence never shows.
4. Get the full file from the page at the size the edit needs, then cut as usual: one idea per shot, hold a strong one, cut on action, match the grade across sources (`guides/colour.md`).
5. `rights.mjs --check rights.md --money yes` before the hand-in. CC BY needs the credit in the description or end card; ND means no crop, grade or cut inside it.

Built from: [OpenMontageInc/OpenMontage](https://github.com/OpenMontageInc/OpenMontage) (AGPL-3.0, so the idea only, in our own words): a real-footage route that searches open archives per line and keeps the source with every pick.

### The whole script at once

`node scripts/stock.mjs lines script.txt --project <folder> --money yes` searches every spoken line and writes `stock/lines.md`: per line its search words and up to three licensed candidates, no candidate offered twice. Take one with `stock.mjs take <folder> L4.2` (line 4, candidate 2); the line goes into picks.md with it.

- **The words a camera could film:** names first, then concrete nouns; idea words (truth, reason, moment) are dropped. A line of pure ideas gets no search and the note "draw it": a diagram, a title or the speaker, never a vague stock shot.
- **Steer a line:** write `{b-roll: lifeboat night sea}` on it and those words win.
- **Pick well:** prefer a clip at least as long as the line's voice and in the film's shape (within a fifth of the frame); keep at least a second to trim; three queries at most a shot, eight candidates at most to look at.
- **Sources, all free with no key:** Commons, the Internet Archive, the Prelinger ephemeral films and Universal Newsreels (only items with a stated licence, most of them public domain), NASA, Openverse, and CC0 artworks from The Met and the Cleveland Museum of Art (paintings, prints and photographs for history lines). `--sources gibs` gives the Earth from orbit on a chosen day (`--date`, `--bbox`; words pick true colour, night lights or fires); `--sources vibegif` gives small animated CC0 overlays with transparent backgrounds. A GIBS picture under about 5 KB means no data for that day: pick another date.

Built from (all MIT, in our own words): [chenwr727/ShortDeck](https://github.com/chenwr727/ShortDeck) (concrete search terms, scoring by fit), [WhiteTowerAI/cut-as-code](https://github.com/WhiteTowerAI/cut-as-code) (no repeats, length and trim checks), [louisedesadeleer/b-roll-finder](https://github.com/louisedesadeleer/b-roll-finder) (an idea line gets a graphic, not a stock shot), [DojoCodingLabs/remotion-superpowers](https://github.com/DojoCodingLabs/remotion-superpowers), [edigeh/broll-mcp](https://github.com/edigeh/broll-mcp) (trusted archive collections, provenance on every pick), [TheMarco/claude-music-video](https://github.com/TheMarco/claude-music-video) (mood words made concrete), [datalayer/earthdata-mcp-server](https://github.com/datalayer/earthdata-mcp-server) (BSD-3), [direct-img/vibegif.direct-img.link](https://github.com/direct-img/vibegif.direct-img.link) (CC0 overlays), [metmuseum-mcp](https://github.com/mikechao/metmuseum-mcp), [ChefZihengChen/text-to-collage](https://github.com/ChefZihengChen/text-to-collage) and [dev-isaacmello/extreme-motion-design](https://github.com/dev-isaacmello/extreme-motion-design) (open museum pictures); ideas only: [engenheirodevideo/get-brolls](https://github.com/engenheirodevideo/get-brolls) (AGPL-3.0: remember which source answered which kind of line).

### A codebase growing, as a film

For a film about software or a team, the history of a git repository played as a growing tree is real footage of the work. gource (free, GPL; installed with the maker's yes) draws it, ffmpeg records it:

```
gource --output-custom-log repo.log <repo>
gource repo.log --seconds-per-day 0.12 --auto-skip-seconds 0.5 --camera-mode overview --hide usernames,mouse,date,filenames --bloom-multiplier 1.2 --1920x1080 --stop-at-end -r 60 -o - | ffmpeg -y -r 60 -f image2pipe -i - -c:v libx264 -pix_fmt yuv420p -crf 22 gource.mp4
```

Hide user names unless the people in the history agree to be shown. On Windows gource opens a window while it records. From [utensils/Envisaged](https://github.com/utensils/Envisaged) (MIT), the settings that read well.

## Tools

| Level | Tools |
|---|---|
| First video | CapCut, iMovie, the phone's own editor |
| Getting good | DaVinci Resolve (free), Premiere Pro, Final Cut Pro |
| Pro | Resolve or Premiere with proxies, multicam, a sound editor, colour management |
| In code | `scripts/film.mjs` and `scripts/render.mjs` for drawn films, HyperFrames or Remotion for motion graphics |

**Finish a code or Blender film by hand.** `node scripts/handoff.mjs <project> [--fps 24] [--sound sound/mix.wav]` writes `edit/cut.edl`, a timeline that DaVinci Resolve, Premiere Pro and most editors open with every shot in place (the newest version of each shot, in name order). Import the shot files and the sound first, then the EDL (Resolve: File > Import > Timeline). Use it when the maker wants to trim, grade or mix in their own editor without rendering the film again. It carries cuts only: one picture track and one sound track.

## Levels

**First video.** Pick your kind with `node scripts/edit.mjs --list`. Cut out every pause and every line the viewer does not need. Straight cuts only. One music track, quieter than the voice.

**Getting good.** Follow the recipe's sections and shot lengths. Cut on action, J and L cuts, cover that adds proof, captions that fit the kind. Render the mockup and compare your timeline with it.

**Pro.** Assembly, rough, fine, lock. Pace planned per section and checked against retention. Sound edited with the picture. A look matched across every shot. Your own house rules, so viewers know your edit without your name on it.

## No slop in editing

- No podcast edit on a cartoon, and no cartoon edit on a podcast.
- No whoosh, zoom or glitch on every cut.
- No word-by-word pop captions on a film or a long video.
- No stock clip that only repeats the words.
- No music at one level from start to end.
- No AI clips joined in the order they were made: every shot has a place in the cut list.
