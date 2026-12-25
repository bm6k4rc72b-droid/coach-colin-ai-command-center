# The steered asset loop: a 3D model from one piece of concept art

Read this when the job is a 3D model built from concept art: a robot, a machine, a vehicle, a prop, a creature or a character, in Blender, by script, good enough for close-ups. Agents do most of the work, including their own review; the maker steps in at a few points with a drawing, a screenshot or a one-word answer. The mechanics that can be code are in `scripts/assetloop.mjs`; this guide is the method. `node scripts/engines.mjs route "build a 3D robot from concept art"` lands here.

The method comes from Kenneth Loebenberg's article on building the Bruiser, a game robot, with Claude agents in Blender, and from his hero-skills repository (MIT). It is rewritten here in our own words; see "Credits" at the end.

## When to use it, and when not

- **Use it** for one hero object that has to hold up close: the object a whole Short is about, a mascot, a product, a machine that moves. The input is one concept sheet (a turnaround: front, side, back, three-quarter), drawn by the maker or made with an image model they chose.
- **Not for** a quick prop in a stylised set (a free library model or a few primitives restyled is faster: `guides/blender.md`), a person who must look real (`guides/tools/metahuman.md`), or a low-poly character from two pictures (`guides/tools/meshy.md`).
- No image-to-3D and no mesh generator for the hero: every part is written as Python, so every round can be rebuilt, compared and reverted.

## Three roles, and who never does what

| Role | Does | Never |
|---|---|---|
| **Builder** (an agent with its own Blender) | Writes the model as Python scripts, part by part. Every round it rebuilds from the scripts and renders the same fixed cameras. Reports what changed, the counts and what is still weak. | Scores its own work. Touches a frozen part. Leaves a shape that exists only in the open scene. |
| **Reviewer** (a new agent every round) | Scores each named part out of 10, then the whole, and lists the top fixes ranked by how much each would raise the score. A **cold** reviewer has seen nothing before and grades the asset; a **progress** reviewer has seen the earlier rounds and grades the direction. | Builds. Reviews a round it built. Reviews cold twice (a reviewer who has seen earlier rounds is a progress reviewer from then on). |
| **Orchestrator** (the main chat) | Writes the briefs, reads the reports, shows the maker pictures, asks short either/or questions. | Sends the maker an essay. Decides what is fine, what is frozen or when it is done. |

The cold reviewer is the asset's blind critic, the same idea as `scripts/critic.mjs` for a film: a judge that owes the work nothing. Give it to a fresh subagent, or to another model run the way `critic.mjs run` runs one (`codex exec` or `claude -p` with only the brief and the pictures). The builder's name is recorded with each round, and `assetloop.mjs review --read` refuses a review it signed.

## Setting up, once

```
node scripts/assetloop.mjs init <asset folder> --concept <sheet.png> --cams 18 --parts "head, chest plate, shoulders, upper arms, drill arm, ..."
node scripts/assetloop.mjs crop <asset folder> c02-front 0,0,800,1200      (where each view sits on the concept sheet)
```

- **The fixed cameras** are saved once in `asset.json`: 18 by default (the concept's hero angle, front, both sides, rear, four three-quarters, top, four high and four low), each with its yaw and pitch. Every round renders every one of them, at the same size, to `rounds/<round>/<camera>.png`. Rounds can then be compared view by view, and the concept beside them from the same angle. `init` refuses to run twice; a macro for an area the maker names is added with `addcam` and rendered from then on.
- **The parts** are named 8 to 12 ways, split by how the object is built; anything the maker has pointed at gets its own name. The reviewer scores each by name: an overall number hides that the head is a 7 and the arm a 4.
- **The folder** holds everything a cold agent needs: the concept, `asset.json`, the build scripts (`src/`), one `.blend` snapshot and one render folder per round (never overwritten), `reviews/`, `briefs/`, `paintovers/`, `frozen/` and `wear-note.md`. Each agent starts cold and reads only this.
- **Blender.** Each builder drives its own Blender: through the Blender connector when the maker has one (`guides/blender.md`, "The route"), else headless (`blender -b --python`). Scripts stay the source of truth; the round's snapshot comes from a clean rebuild. Long renders go through `watch.mjs` like any Blender job.

## One round

1. **Build.** The builder gets its brief (the first from the orchestrator; later ones from `assetloop.mjs take`), works only on the parts the brief names, rebuilds from the scripts and renders every camera.
2. **Register.** `assetloop.mjs round <folder> r03 --builder <its name> [--pass texture]` refuses a round whose renders miss a camera or differ in size, and a texture or wear pass with no world-logic note.
3. **Hold what was accepted.** `assetloop.mjs check <folder> r03` compares every frozen part's crops against the render it was accepted on, and refuses the round when one changed (below).
4. **Sheet.** `assetloop.mjs sheet <folder> r03` writes `rounds/r03/sheet.jpg`: each camera's render beside the concept from the same angle. Send it to the maker unasked, with the views they have commented on first.
5. **Review.** `assetloop.mjs review <folder> r03` writes the cold brief (no history; the parts, the paint-overs, the frozen parts, the fixes the maker already turned down). Add `--progress` for a progress brief with the earlier rounds. The reviewer writes below "## Review" in the set form (a Reviewer line, one PART line per part, OVERALL, up to 8 FIX lines); `review --read` reads it back and refuses a builder's own review, a cold reviewer who saw an earlier round, a missing part, a score outside 0 to 10, or more fixes than the top 8.
6. **The maker picks.** Show the sheet and the ranked fixes in plain words. The list is advice: ask which to take, then `assetloop.mjs take <folder> r03 --fixes 1,3,5`. The next builder brief (`briefs/after-r03-builder.md`) carries only those, the frozen parts and the paint-overs; the fixes left out are recorded so no reviewer asks for them again.
7. **Scores.** `assetloop.mjs scores <folder>` lists the score per round. When the cold score has not risen for 2 rounds it prints STALL and suggests a paint-over. Scores inform the next round; they never decide it.

## Where the maker steers

These are the moments the maker's eye changes the model more than any number. The orchestrator brings each one to the maker as a picture and a short question.

1. **When the score stalls, draw.** Words like "the armour reads as flat plates" do not move a builder. The maker paints over the concept: one colour per mesh, a green line wherever that mesh changes plane. It is a rule an agent can count. Record it: `assetloop.mjs paintover <folder> arm.png --legend "red = forearm shell; blue = elbow cap; orange = wrist ring; green = plane change" --part "upper arms"`. The legend is refused without at least one colour = mesh and "green = plane change". From then on the drawing is in every reviewer's checklist and every builder brief. Expect the design language to change more than the number.
2. **Say what is already fine.** The maker names the one part they care about ("only the centre chest plate"); the next brief works on that part alone. Send drawings for it: the outline with its plane changes, the same as a depth map, a clean crop.
3. **Say when to stop, and freeze it.** When the maker accepts a part: `assetloop.mjs accept <folder> "chest plate" --round r09 --box "c01-hero:410,300,220,180 c02-front:380,280,240,200"` (the part's box in each camera that shows it; without boxes the whole frame is held). The accepted renders are copied to `frozen/`. Every later round runs `check`: a round that changed a frozen part is refused, the change is reverted to the accepted version and checked again. Only the maker unfreezes a part. Megamind gets the refusal as a fault (`guides/megamind.md`).
4. **Look at it in your own tools.** The maker opens the `.blend` (or the GLB) in their own Blender or viewer and turns it around. Their note on what they saw outranks the reviewer's score.
5. **Answer narrow questions narrowly.** The orchestrator asks one either/or at a time ("allow a geometry pass for dents and mud, yes or no?", "should the plate bend at body level?"), never a list of options to read. The maker's "the chains are fine" drops that fix; no reviewer argues it back.
6. **Wear and texture by cause, and point at the picture.** Before any texture or wear pass, write the world-logic note (next section). When the maker's words can mean two things ("make the sockets glow"), the answer is their screenshot with a circle on it, not a longer sentence.
7. **The maker decides it is done.** A target score (say 9 out of 10) is a push for the reviewer, not a finish line. When the maker says it is done, it is done; when they say "not yet" at a high score, it is not.

## The world-logic note

Dirt placed by noise looks like noise. Before the first texture or wear pass, the texture agent writes three things, and `assetloop.mjs round ... --pass texture` refuses to register the pass without them:

```
node scripts/assetloop.mjs wear-note <folder> --does "breaks rock with a drum cutter, feeds the crusher" --been "a hundred years in open-pit iron mines, patched at every repair" --causes "rock dust -> faces toward the cutter; rub marks -> round the shoulder pivots; soot -> above the vents; oil -> below the joints"
```

- **What it does** (its job, what it touches, what touches it).
- **Where it has been** (how long, what weather, what work, who repaired it and how).
- **Each cause and where its wear goes**: two at least. A line that places wear "randomly", "everywhere" or "all over" is refused: say what made it and exactly where. Colour gets a reason too (a coat of iron-rich dust, a repaint at each repair).

The note goes into every texture builder brief. Things the game or the film adds later (mud on the feet as it walks) stay off the model; the maker says which.

## Texture rounds

Texture rounds are rounds like the others: the same cameras, the same review, the same freeze rule (a frozen part's shape is held; a texture pass on it is a change the maker asked for, so accept it again after). Texture follows geometry: after a geometry round the maker will see, run the approved texture stack on the new snapshot and show old and new side by side. A reviewer that says texture alone will top out (near 7 on this geometry) is raising a geometry question; it goes to the maker as an either/or.

## Optional tools: AnyMachine and AnyPainter

Neither is needed: Blender, ffmpeg and these scripts run the whole loop. Install nothing without the maker's yes (`guides/tools/anymachine.md` has both pages).

- **AnyMachine** (Apekshik Panigrahi, MIT): a method and Blender Python helpers for building machines part by part from reference sheets, with hinges, legs and soft goods driven by 0 to 1 controls, and a hard-surface library (dicing panels inside a triangle budget, dents and chips around each impact, bevels on marked seams only). Plain headless Blender Python, no add-on.
- **AnyPainter** (Kenneth Loebenberg, MIT): layer-based PBR texturing in the style of Substance Painter, driven from the command line, a small web studio or an agent. It bakes mesh maps in Blender and evaluates a JSON layer stack (fills, edge wear, cavity dirt, dust on upward faces, drips, decals), so the texture agent writes the stack as data. Needs Blender 5.2, Python 3.12, Node 20, ImageMagick 7 and macOS or Linux (WSL on Windows). Its bundled materials need no account; **a fal key is needed only to generate new materials**, which is a paid service: price first and the maker's yes (`spend.mjs --check`), never by default.
- The free alternatives for textures in Blender: Ucupaint (layered painting, `guides/tools/blender.md`) and Material Maker (`engines.mjs route "procedural textures"`).

## Into the film, and what the brain keeps

- The finished model enters a shot like any Blender asset: the test still beside the references (`lookgate.mjs test`), the kit's check before a render (`bkit.mjs check`), the eight-view sheet (`guides/blender.md`, "Test still, then render"). When the project keeps its assets under `assets/<name>/`, the watchdog's make review runs `assetloop.mjs check` on each asset's newest round.
- After the maker says done, propose what was learned (the paint-over that broke the stall, a freeze that held, a wear cause that worked) as lessons with `brain.mjs note`, and the maker approves them. A spectacular reference model the maker wants studied first goes to the Lab (`guides/lab.md`).

## Pitfalls

- A builder that scores itself, or a reviewer kept for many rounds (it drifts lenient and grades progress, not the asset).
- Describing a shape again instead of drawing it.
- The orchestrator adding "one more tweak" to an accepted part; a small-fixes pass that quietly changes it (that is what `check` catches).
- Taking every reviewer fix: the list is advice, and some of it undoes what the maker likes.
- Wear sprinkled by noise; glow or detail placed from words that meant something else (point at the picture).
- Chasing the number: in the article the maker's drawings changed the robot far more than the score (geometry went from 4.0 to 6.2 over ten rounds, textures 5.2 to 5.9), and the maker called it done below the target.

## Credits

The method is from "How I steered Claude agents to build a 3D robot from one piece of concept art" by Kenneth Loebenberg (@PSDWizzard), part 1 of the Bruiser articles, and his hero-skills repository (github.com/kenneth705/hero-skills, MIT, Copyright 2026 Kenneth Loebenberg), with AnyPainter (github.com/kenneth705/anypainter, MIT, Copyright 2026 Kenneth Loebenberg) and AnyMachine (github.com/apekshik/anymachine, MIT, Copyright 2026 Apekshik Panigrahi). Licences checked on 2026-12-10. Written in our own words; no text or code from them is included. `scripts/assetloop.mjs` is new code.
