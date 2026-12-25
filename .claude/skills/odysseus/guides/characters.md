# Character guide

A character the viewer remembers is designed once and then kept the same in every shot, every video and every tool. This guide covers designing one, writing it down, and keeping it consistent: drawn in code, made with an image model, animated with a video model, or played by you. It has three levels and its own no-slop rules. Read `guides/ai-video.md` for the video-model steps and `guides/no-slop.md` for the default look to leave out.

```sh
node scripts/find.mjs "character design"                      # line-ups, turnarounds, expression and costume sheets
node scripts/make.mjs --video script.txt --style <slug> --character card.txt --light "..." --out prompts.md
node scripts/project.mjs pick character "Mara, the lighthouse keeper" <folder>
```

<!-- contents -->
**Contents:** 1. Design: before anything is drawn · 2. The character bible · 3. Keeping it the same, by way of making · 4. Check before you make the next shot · Never · Three levels
<!-- /contents -->

## 1. Design: before anything is drawn

A character is a shape, a colour and one want. Get those right and the face can be simple.

- **Silhouette first.** Fill the character in black. If you can't tell who it is, or what they feel, change the shape before adding detail. Each person in a cast needs a different silhouette: tall and thin, short and round, square.
- **Shape language.** Circles read friendly, squares steady and stubborn, triangles quick or dangerous. Pick one main shape and repeat it in the head, body and props.
- **Two colours and one accent.** A character is known by colour before face at phone size. Keep the accent for one thing (a scarf, a jacket, glasses), and never give it to anyone else.
- **One detail people remember.** Round glasses, a scar, a bright jacket, a limp. It is what holds the character together when a model drifts.
- **A want and a flaw.** What they want in this video, and what gets in the way. The pose, the walk and the face follow from it.
- **Age, build and culture on purpose.** Write them down. Models fill blanks with the same young, slim, smooth-faced default (see no-slop).
- **Invented, always.** No lookalikes of real people, famous characters, mascots or a living artist's characters. Change shape, colour and detail until it stands alone.

## 2. The character bible

Make it once and save it in the project folder (`assets/characters/<name>/`). Every later step pastes from it, word for word.

| File | What it holds |
|---|---|
| `card.txt` | One fixed sentence: age, build, skin, face shape, hair, clothes with colours, the one detail. About 40 words. Never paraphrased. |
| `sheet.jpg` | Sheet 1, every character: three panels side by side, close-up of the face, full body from the front, full body from the back, on plain mid-grey. |
| `face.jpg` | Sheet 2, main characters only: the face at three-quarter and in profile, same grey, same light. |
| `face-close.jpg` | A sharp close-up of the face, the reference that fixes drift. |
| `expressions.jpg` | Six faces: calm, happy, angry, afraid, sad, surprised. |
| `outfits.txt` | Each outfit with the scenes it is worn in. One outfit per story day. |
| `never.txt` | What the character never looks like: "no beard, no hat, never slim, glasses always round". |

**The sheet rules** (from creators who make character-consistent AI video for a living):
- **Three panels, not twenty poses.** Close-up, front, back. A cluttered sheet of random poses and props gives the model too much to average; three clean panels give it the face, the outfit and the back it would otherwise invent.
- **Grey, never white.** White kills the light: the model reads a white sheet as studio light and brings it into every shot. Use flat mid-grey (or a muted blue, green or purple when grey clashes with the outfit). `cast.mjs check` refuses a sheet whose corners are near white.
- **Main characters get a second sheet**, the face at three-quarter and in profile, on the same grey in the same light. Keep it separate: two clean sheets beat one crowded one. Side characters need only sheet 1.
- **Expressions only when the story needs them.** Write "none" in the Expressions line and `cast.mjs check` stops asking for the sheet.
- **Every place that recurs gets a sheet too** (`cast.mjs new <project> "Kitchen" --role place`): a wide view, the reverse view and the details (fixtures, the window, where each prop lives), so a new angle still reads as the same room.
- **Every sheet prompt names the camera**: lens, light, film stock, digital or film, and aspect ratio (every prompt `find.mjs` writes carries a CAMERA line, fitted to the style: a drawn style says its medium is neither film nor render; `make.mjs --lint --still` refuses a still prompt without them).
, 58, broad and short, weathered brown skin, square jaw, grey hair in a low knot, round steel glasses, navy wool coat over an orange knitted jumper, black rubber boots."*
A weak card: *"an old woman with a kind face in warm clothes"*. Every word is a blank the model fills differently each time.

**For a near-real person (an AI creator, a UGC presenter), build the bible in three pictures, in this order:**

1. **Face lock.** Describe more than feels needed: age, bone structure and face shape, skin tone and texture (pores, freckles, stubble, a small mark), eye colour and shape, brow shape, hair colour, length, texture and parting, and glasses down to the frame shape, colour and thickness. Add the maker's reference photos if the character is based on someone who agreed to it. Make one close-up: head to upper chest, square to the camera, plain background, soft even light. Approve it before anything else. Texture words (pores, fine lines, a little asymmetry) keep the face from the smooth, waxy look that gives AI away.
2. **Full body from the face lock.** Give the approved close-up as the reference and ask for the same face, then add height, build, proportions, the outfit down to the shoes, and a natural stance. Same light and background as the face lock, so the two read as one photo shoot.
3. **The sheet.** Front, back (head visible), side profile and the face close-ups on one sheet. It is the reference for every later picture and clip, in every campaign.

**Locations decide the light on the face.** A bad set makes a good character look wrong:
- No dramatic sunbeams, light rays or blown-out windows: once in a reference, the model repeats them in every shot.
- Check the set picture for stray people, signs and objects. Whatever is in it ends up in the video.
- Shoot rooms at a three-quarter angle with two walls in view. Head-on flattens the space and hides half of it.
- Keep one set per story day, like the outfit, and save it beside the character as `assets/sets/<name>.jpg`.

- **Give each sheet an ID** (C1, C2, C3, C4) and use the ID in every scene prompt next to the card.
- **Fewer people than sheets?** Make the same person at another age (C1 at 20, C1 at 60). Never invent a person the story does not have.

## 3. Keeping it the same, by way of making

**Made locally (open models on the maker's own card):** train a LoRA on the approved pictures (`guides/local-ai.md`, "Character LoRA"; `lora.mjs`) so the face holds in every local shot.

### Drawn in code (free, exact)
One function draws the character from its card: the same proportions, colours and detail in every frame (`scripts/kit.js` `figure`, the examples in `examples/`). Change pose and expression with parameters, never by redrawing. Consistency is free here; this is why code films never drift.

### Image models
- **Start from a reference, not from words.** Give the turnaround and the face close-up as references wherever the tool accepts them; the card alone drifts.
- **Make the face first, then the scene.** A still with the face sharp and lit like the scene is the start of every shot.
- **Edit, don't regenerate.** To change pose, place or clothes, edit the approved picture. A fresh generation is a new person.
- **Check against the bible every time.** Lay the new picture next to `face-close.jpg`: jaw, nose, eyes, hairline, the one detail. If two of those differ, it is a different person.
- **One or two people per picture.** Each extra person raises the chance that faces mix.

### A 3D character from two pictures
For a cast that must hold in a Blender or game-engine film: a front T-pose picture and a top view with spread fingers, turned into a low-poly textured mesh in Meshy (about $0.15) and rigged free in Mixamo. The same model in every shot, so it never drifts. `guides/tools/meshy.md`.

#### 3D body checks
- **Proportions** (front and side orthographic views against a 1.75 m reference): about 7.5 heads tall for realistic, 8 to 8.5 heroic, 5 to 7 stylised, 2 to 4 chibi; a head is about 0.22 m. Half the height falls at the crotch; the elbow is at the waist, the wrist at the crotch, and the arm span about equals the height. The eyes sit at half the head height, one eye-width apart.
- **Rigging:** model in an A-pose of 30 to 45° (shoulders deform better). Joints sit at the pivot inside the limb, not on the surface; elbows and knees get a slight bend in their natural direction so IK bends the right way. At most 4 bone influences per vertex, normalised; a 50/50 blend at the joint fading over one or two edge loops; rigid props 100 % on one bone. Rigify only generates with the metarig selected and active. If heat weighting fails, check scale, non-manifold parts, or copy weights from a simple proxy. Test arms above the head, an elbow at 140° and a knee at 150° before animating. The Armature modifier goes before Subdivision; Corrective Smooth after the Armature.
- **Clothes:** ease off the body 5 to 10 mm for fitted cotton, 10 to 20 for jackets, 15 to 30 for armour; thickness 2 to 4 mm for cloth, 5 to 10 for leather. Copy every layer's weights from the body, not from the layer below. Hide or delete the body under a garment, keeping one ring of skin under cuffs and collars. Check for poke-through in every test pose.
- **Hair** (Principled Hair): melanin black 1.0, dark brown 0.8, brown 0.65, light brown 0.45, blond 0.25, platinum 0.1; red 0.5 with redness 0.9. Roughness 0.25 to 0.35 glossy, 0.5 dry. Strand radius about 0.05 mm; 30k to 150k rendered strands from 300 to 3,000 guides. Clump and curl distance about 10 % of the hair length (the 0.1 m default turns a head into a few tufts). The scalp needs UVs, and grooming comes last: a topology change breaks it. Hair reads from its highlights, so judge it under the final lights. Bake hair dynamics before an animated render.
- **Face shapes:** ARKit names exactly as listed, one action per key, left and right split; a combination shape is driven by the product of its two parents (a × b). No topology change after the keys exist.

3D body numbers checked against EL4CTEO/blender-skills (MIT, v1.2.0), rewritten in our own words.

### A photo redrawn in a style (image to image)
To turn a photo of a person into a drawn style, give the model two pictures: **IMAGE 1, a finished picture in the style** (for the hand-inked look, a portrait like `painted-ink-graphic-novel-portrait`), and **IMAGE 2, the photo**. Say plainly that the photo decides who it is, the build, pose, expression, clothes and framing, and IMAGE 1 decides only the ink and colour. In tools with a style slot, IMAGE 1 goes there. Add a sharp face crop of the same person as IMAGE 3 when the face drifts. Keep the photo's own shape, then check the result against the photo at full size: marks, scars, glasses and the hairline in the right places.

Realism words pull a drawn style back to a photo. In a redraw prompt, swap them:

| Instead of | Write |
|---|---|
| ultra-realistic, cinematic realism | anatomically precise 2D drawing, graphic novel look |
| detailed skin pores | skin marks drawn one by one |
| realistic hair strands | fine tapered ink strokes for hair |
| realistic textures, realistic shading | drawn material detail, painterly cel shading with clear shadow shapes |
| dramatic firelight | restrained warm colour accents |
| 8K hyper-detailed, masterpiece digital painting | precise hand-inked illustration |

The failure to look for: a near-photo concept painting with hair and beard drawn as fibres, pores on the skin, no clear ink outline and a heavy orange wash. If you see it, remove every realism word and redo it from IMAGE 1.

### Video models
- **Still first, with the face in it.** Approve a start still that already has the right face; then animate it with one move and one action (`guides/ai-video.md`). Text-to-video invents a new person each clip.
- **Chain clips by the last frame.** The last frame of an approved clip is the start still of the next one in the same scene.
- **Hide what drifts.** Turn faces away, use backs, hands and silhouettes in wide shots, and cut to the close-up made from the approved still. Short clips drift less than long ones.
- **Check every frame against the face close-up,** first and last frames especially. Models slide toward a generic attractive default: smoother skin, a slimmer face, a different nose, glasses dropped. Reject the clip and try again from the still, rather than fixing it with a face swap; swaps flicker.
- **Same light, same lens.** Faces change more between lights than between clips. Keep the light card (`guides/lighting.md`) and the lens the same within a scene.

### You, on camera
- **Wardrobe lock:** photograph the outfit, hair and props at the start of each filming day and match them on every pick-up.
- **Continuity notes per scene:** which hand holds the cup, sleeves up or down, the time on the clock.
- **Same height of camera** for the same person in the same scene, unless the shot means something by changing it.

## 4. Check before you make the next shot

Put the reference and one frame of every second side by side and look at them together:

```sh
ffmpeg -i film.mp4 -vf "fps=1,scale=-2:360,tile=8x2" -frames:v 1 frames.jpg
ffmpeg -i assets/characters/mara/face-close.jpg -i frames.jpg -filter_complex "[0]scale=-2:720[a];[1]scale=-2:720[b];[a][b]hstack" check.jpg
```

Pass only if, in every frame: the face shape, nose and hairline match the close-up; the one detail is there; the clothes and colours match the outfit for that day; the age and build have not changed; and no second person shares their face.

**Drift or animation?** Judge each frame part by part against the card. A named part that appears, disappears, changes colour or changes shape is drift. A part that moves with the action (a cloak swinging, a strap bouncing) is animation and passes.

**Only approved pictures enter the bible.** Every later picture copies from it, so one off-model picture spoils every later pull. After a redesign (new hair, new outfit), make a new hero, rebuild the views from it, and move the old views out. Keep one image model per character, because each model treats references differently. Keep the prompt identical between pictures and change only one final clause; a change every picture must carry becomes a new hero, not a clause. A seed repeats one picture; it doesn't make two prompts match.

**When a LoRA pays back:** one character across hundreds of pictures, four or more people sharing scenes, or one look on every subject. Train one per character and a separate one for the style. Make crowded scenes by placing people made one at a time, not all in one generation. (From scenario-labs/skills, MIT.)

## Never

- the same smooth, young, symmetrical "AI face" on everyone
- a character who changes age, build or skin from shot to shot
- the memorable detail dropped halfway (glasses, scar, jacket)
- famous characters, mascots or real people, renamed
- a cast that is all one shape and size
- clothes with fine patterns or text that crawl and change in motion

## Three levels

**First video.** One character, a card of one sentence, one outfit, and a face close-up made before anything else. Wide shots from behind, close-ups from the approved still.

**Getting good.** A full bible (card, turnaround, expressions, outfits, never list) saved in the project, references given to every model, clips chained by the last frame, and the frame check before each new shot.

**Pro.** A cast designed as a set (different silhouettes, shapes and colours), a bible kept across a series, the character drawn in code where exactness matters, shots planned around what drifts, and a record of which tools keep which character best.
