# Roblox Studio story Shorts (narrated "In this town" rule stories)

**Use it for** a vertical narrated story filmed inside Roblox Studio: real block avatars acting in real-looking Roblox places while a narrator tells a strange little story ("In this town, everyone ... except me"). Claude builds the places, dresses the cast, plans the camera to the spoken words and renders the film frame by frame. No AI video and no Blender: every frame is Studio, made by code the maker owns. **Not for** a Roblox-look still or thumbnail (an image prompt from the library is enough: `roblox`, `block-avatar-world`), a block diorama made in Blender (`guides/style-kits.md`, "Block diorama story reel"), or a Minecraft-like world (same page, "Blocky game-world story Shorts").

The look is the Roblox town story Short (not in the style library yet; nearest library styles `roblox` and `block-avatar-world`). The triple hook, the story arc, stills first, -14 LUFS, a word never on screen before it is said, and the audit still apply. Where a number here fights an Odysseus rule, the line says which one wins.

<!-- contents -->
**Contents:** What Odysseus needs installed · The story format · Building the place · Characters and avatars · Acting and effects · Camera and filming · Recording · Voice, captions, sound · Edit · Checks · Pitfalls · Rights · Credit
<!-- /contents -->

## What Odysseus needs installed

- **Roblox Studio** (free, not open source) with its built-in MCP server switched on: Studio's Assistant settings, "MCP Servers" (Roblox's guide: create.roblox.com/docs/studio/mcp). On Windows the server is `StudioMCP.exe` in `%LOCALAPPDATA%\Roblox\Versions\<newest>\`.
- **Python 3.10+** and **ffmpeg**. Pillow for faces and captions. For a free voice: kokoro-onnx; for word times: faster-whisper. Both download a few hundred MB of models on first use.
- **One place file** saved under a clear name. Set `StarterPlayer > AvatarJointUpgrade` to **Disabled** once, by hand, in the Properties window. A script cannot set it, and code poses do nothing without it.
- **Tools the MCP gives Claude.** The core three are `list_roblox_studios`, `execute_luau` (`datamodel_type` "Edit") and `screen_capture` (a JPEG of the viewport; it can take `camera_position` and `look_at_position`). Newer Studio builds add more (`video_capture`, `start_stop_play`, `insert_asset`, `search_asset`, `list_roblox_skills` and others). Before a Roblox job, call `list_roblox_skills` and load the skill that fits; check an API you are unsure of with rbx-docs-search, not from memory. `video_capture` is untested for this pipeline: the method below renders frame by frame.
- **Studio stays on screen** while stills and renders run. A covered or minimised window gives white or empty frames, and after a while every call times out, even `return 1+1`. Bringing Studio to the front fixes it at once.
- Optional skill: roblox-in-this-town (`guides/tools/roblox-in-this-town.md`).

### Rule packs and helpers for Studio work

Skills and references a maker can add beside Studio's own MCP skills. Licences read on GitHub on 2026-12-21; none of these has been run here yet, so try one on a copy of the project first.

- **Luau and Studio rules:** [nonlooped/roblox-suite](https://github.com/nonlooped/roblox-suite), [EL4CTEO/roblox-skills](https://github.com/EL4CTEO/roblox-skills), [AshExplained/roblox-skills](https://github.com/AshExplained/roblox-skills), [MSayib/roblox-dev-skill](https://github.com/MSayib/roblox-dev-skill), [TabooHarmony/roblox-brain](https://github.com/TabooHarmony/roblox-brain) (all MIT). Roblox changes its API often: when a pack and Roblox's own documentation disagree, the documentation wins.
- **Builds, effects and trailer recipes:** [zriptic/roclicks-skills](https://github.com/zriptic/roclicks-skills) (MIT); art, UI and effect references: [isaiahagi/roblox-ai](https://github.com/isaiahagi/roblox-ai) (MIT); stud-style UI: [TemporaryLooker22/Stud-UI-Clean-Roblox](https://github.com/TemporaryLooker22/Stud-UI-Clean-Roblox) (MIT).
- **A reference picture into a part-split low-poly model for Roblox** (through Blender, FBX out): [VynoxGames/claude-roblox-blender-skill-uiverse](https://github.com/VynoxGames/claude-roblox-blender-skill-uiverse) (MIT).
- **Luau logic tested with Studio closed:** [Anime-Vanguards/roblox-engine-emulator](https://github.com/Anime-Vanguards/roblox-engine-emulator) (GPL-2.0: a tool to run, not code to copy). It tests scripts; pictures still come from Studio, on screen.

### The toolkit (built once per maker, reused for every film)

Build small, testable pieces in the project, in this order, and check each with a picture:

1. **A Studio client** in Python that owns the MCP connection (JSON-RPC 2.0, one JSON object per line over the process's stdin and stdout). Only one process may own it; if several scripts need Studio, put a tiny local HTTP bridge in front. Always pick the Studio window **by its place file name**, never "the first one", and pass its `studio_id` on every call. A Luau error comes back as text with `isError`.
2. **Luau modules:** core helpers, kit loading, light presets, place builders, cast, animation, effects, camera, and the plan reader.
3. **A plan resolver** (word anchors to seconds, plus the plan checks below).
4. **A stills tool:** pose the film at a list of times, capture each, and lay them on one sheet with the time under each picture. It is the most used piece.
5. **A render loop**, **assembly**, **a voice tool** and **a quality report**.
6. **A "load everything" command.** `_G` state dies when Studio restarts or crashes (graphics driver resets happen): one command must reload every module and rebuild places, cast and plan from files.

Run a two-sentence story through the whole chain once before the first real film. It finds every broken joint in minutes.

Then write a one-page **`TOOLS.md`** beside the tools: every command with its measured time; each place with its named anchors and layout facts (which axis the street runs along, road and sidewalk widths, where trees and lamps stand, room sizes); the cast; the plan defaults; the chosen colour look and its saturation range; and one-line helpers (run a Luau snippet and print the result, a character's position at time t, the camera at time t). Every later chat reads this page, never the source.

## The story format

**The voice is the clock.** Script, then voice, then word times, then a plan whose every event hangs on a spoken word.

**Shape of a rule story** (it sits inside the modern story arc of `guides/script.md`; short stories merge steps):
1. **The rule**, said as if normal, in the first line: "In this town, ..." (or "In this school ..."). Very often "... except me".
2. **How it works:** one concrete example with a number.
3. **The stakes:** a small case and a huge case of the rule.
4. **Town life** under the rule: a legend, a habit, what people do.
5. **"And me":** the hero's place in it, often the exception.
6. **A person** we will meet again, with details that come back (a name, an item, a habit).
7. **The problem**, three tries that fail, the last chance.
8. **The big moment**, then **the twist**: an ending that flips the first line or shows what the planted details meant.

What the hits had and weak videos lacked (measured November 2026, small samples, read as tendencies): a whole story with named people, exact numbers, dialogue, one big event and a flip at the end, against a moment or a list of weird things. Genres that work: eerie and horror, rule worlds, dark hero stories, warm stories, classic tales retold. Length follows the story: 56 to 180 s, median about 100 s. Comment bait that fits the rule ("type your name the way my town says it" drew 35k comments on 624k likes), or "Part 2 soon". The same channel and look got 140k likes for one story and 5.5k for the next: the story decides; the baseline below only stops a good story failing.

**Formats move every few weeks.** Since early November 2026 this format is flooded with one-click AI videos. Before a series, look at what went viral in the last 1 to 2 weeks **in the same look** (a Studio look and soft Blender renders are different worlds) and check these numbers against them.

**Writing rules:**
- One sentence per line in `script.txt`. Estimate length at about 3.7 spoken words a second.
- **Numbers as words** ("eighteen thirty-one"). Digits make text-to-speech slow and put digits in the captions.
- Names and exact numbers over vague words. Dialogue in quotes makes scenes.
- Every sentence must be showable. If it cannot be seen, rewrite it or plan an insert (a sign, a phone, a clock).
- Plant 2 or 3 details early that come back (`[PLANT: x]` / `[PAYOFF: x]`, `guides/script.md`).
- **Hook check before anything is built:** which character is big on screen by 1.5 s, and does the first line show the rule on them? Is the first picture clean (not an empty place, not a dark frame)?
- Show the maker the script, the estimated length, the places and cast it needs and the plants. Build after their yes. Change nothing in their story without a yes.

**Directing never adds story.** No new events, places, lines or characters with a role. The freedom is how each sentence is shown: **show it, then top it** ("a big chicken" becomes a chicken taller than the houses; "everyone loved burgers" becomes a counter piled with burgers and a queue out of the door). For each sentence, think of 2 or 3 ways (literal and over the top; the rule on an everyday thing in this place; contrast, such as calm narration over chaos or a deadpan face beside it; who reacts, and differently from the hero; text in the world that says it) and pick the most surprising one that still reads on a phone with the sound off. Write it as the shot's `why`. Show the maker a short list of the biggest staging ideas with the plan for the first place.

By feeling:
| Feeling | What works |
|---|---|
| Funny | scale and numbers pushed (a mountain, not one); two normal reactions and a third absurd one; a deadpan face beside chaos, held 1 s; a running gag repeats with the same sound and pose; things popping into or out of frame; a sticker on the word; body comedy in a wide, a 0.3 to 0.6 s pause before the payoff, a 1 s hold after |
| Exciting | a ticking clock or countdown in the world; a 2 to 4 s push-in on the decision; a short shake on impact; slow motion once at the peak; each failed try bigger than the last |
| Mysterious | the reactions before the thing; the thing only in part (a shadow, a glow behind a door); a pull-back that reveals; text in the world that makes sense later |
| Eerie | everyone stops at once and room sound drops; many identical people doing the same thing (here twins are the effect); all faces turning to the camera together; one practical light, a slow red pulse |
| Warm | golden light, slower moves, a small gesture, the one close-up on the key reaction |

## Building the place

- **Look:** places that look like real Roblox games, built from free **Creator Store** models (modular buildings, shops, interiors, furniture, realistic trees, vehicles, street props). Self-made pastel blocks read as a toy world; big ready-made whole maps look like boxes up close. A deliberate different world (retro, one colour, horror) is the maker's choice: keep it the same from place to place.
- **Finding kits:** the public store search returns votes, script count and triangle count: `apis.roblox.com/toolbox-service/v2/assets:search?searchCategoryType=Model&query=...`. Make a thumbnail sheet (`thumbnails.roblox.com/v1/assets?...`) and pick by eye. Prefer well-voted models; a high triangle count is fine for film. The API rate-limits (HTTP 429): search with a short delay.
- **Loading kits safely:** `game:GetObjects("rbxassetid://<id>")`, then **strip everything that can run or make noise** before use (one cafe model carried 50 scripts), anchor every part, keep the model in `ServerStorage` and clone pieces into the scene:

```lua
local STRIP = { "LuaSourceContainer", "ClickDetector", "ProximityPrompt", "Sound", "RemoteEvent",
  "RemoteFunction", "UnreliableRemoteEvent", "BindableEvent", "BindableFunction", "Tool" }
local function cleanKit(model)
  for _, d in ipairs(model:GetDescendants()) do
    for _, cls in ipairs(STRIP) do
      if d:IsA(cls) then d:Destroy(); break end
    end
    if d:IsA("BasePart") then d.Anchored = true end
  end
  model.Parent = game:GetService("ServerStorage")
end
```

- **2 to 5 places per story, revisited from new angles** (a main street, a home, a school or workplace, a shop or cafe, one special place for the twist).
- **One builder function per kind of place** (`build_street`, `build_room(kind)`), everything under one folder, safe to run again. Walls and solid buildings go in a `Buildings` sub-folder (the camera's collision check reads only that); furniture and props in another. Give rooms **explicit positions**: "next free spot" counting breaks after a place is deleted.
- **Interiors are film sets:** one open side (no fourth wall) where the cameras stand; real materials (wood planks, fabric, plaster); windows with daylight, or dark blue at night; one warm practical lamp; a floor apron in front of the open side so wides do not show the void; **an invisible blocker in every window opening**, or the camera check slips outside and films through the glass.
- **Named anchors** for every spot the story uses (`cafe_front`, `bed`, `desk`, `door`, `seat1`). The plan says "hero at bed_side", never coordinates.
- **Ground height by a downward raycast at each spot.** Roads sit lower than sidewalks; one height per place made characters float over the road.
- **Clear the camera path like a film set:** move street trees, newspaper stands and similar pieces near the action into an archive folder (never delete them). Trees covered every high wide of a test, and a camera move went straight through a newspaper stand. Look at generic rooms from the camera side and move what is in the way (a dining table in front of the counter, book shelves in a restaurant).
- **After building, take 3 or 4 stills** from where cameras will stand, before planning anything.
- **Terrain snaps to 4-stud cells** and pokes through roads: carve it under roads, or build with parts only.

**Every place has its people** unless emptiness is the story. Before planning shots, write down who belongs in each place and what they do (customers queueing and eating, coworkers behind the counter, people at the bus stop). Stage them in depth (front, middle, back) so the base camera always sees some. Target: **two or more people in frame 40 to 60 % of the time.** Each does the place's activity in a loop; one or two come and go. They never cheer, dance or run into the lens; they react to the event together, head first, 0.25 s after it, a little staggered, and calm down during the punchline. Streets get walkers and 1 or 2 cars on top. Check every walker lane against the story characters' marks, or a walker passes through the hero.

**Crowds** ("a thousand people"): clone the extras already built (no animation, joints reset), place them in rows or groups, and switch the whole crowd between a few states on the beats (queue, eating, cheering, working): a face, a pose and a prop per state, all as a function of time. About a hundred clones render fine.

**Story props are code:** built in a dressing step per story (burgers on the counter, a menu board), simple parts where possible (a laser gun from five blocks, bread from two), no upload and no Toolbox scripts. Props tell the story; no random clutter. **One landmark per place** the viewer recognises when the story returns. A place the story revisits shows what changed (the mess, other light, the crowd in a new state). **Giant things:** `Model:ScaleTo`, placed close, camera low looking up: at 40 studs a giant looked normal size, at about 28 studs from a low camera it looked huge.

**Text in the world** (signs, calendars, clocks, phone screens): a `SurfaceGui` with `LightInfluence = 0`. Check its front face in a still (a GUI facing the wall is blank). `TextScaled` stops growing at 100 px, so with a high `PixelsPerStud` long words are cut: lower `PixelsPerStud` until the longest word fits (about 48 instead of 140).

### Light per place

One preset per place, changed only on a story turn. Use Lighting's realistic technology with quality priority. Starting values; check each with a test frame:

| Mood | When | Lighting | Atmosphere | ColorCorrection / Bloom |
|---|---|---|---|---|
| Day | normal life, comedy | ClockTime 13 to 15, Brightness 2.5 to 3.5, Ambient 70,70,80, OutdoorAmbient 128,128,140, ShadowSoftness about 0.3; sun high enough that streets are lit | Density 0.30, Offset 0.25, Haze 0.5, Color 200,215,235 | Sat 0.10, Contrast 0.10 / 0.4, 24, 1.5 |
| Golden hour | cosy, nostalgic, happy end | ClockTime 17.3 to 17.8, Brightness 2.5, Ambient 90,60,45, OutdoorAmbient 150,110,85, ColorShift_Top 255,180,110, sun from the side | Density 0.35, Offset 0.1, Haze 1.5, Glare 0.5, Color 255,200,150, Decay 120,90,120 | Tint 255,235,215, Sat 0.15, Contrast 0.15 / 0.6, 28, 1.0 |
| Blue hour | calm, sad, "before it happened" | ClockTime 18.6 to 19.0, Brightness 1.5, Ambient 50,55,80, OutdoorAmbient 80,90,130; warm windows and lamps 255,180,110 | Density 0.35, Haze 1, Color 120,140,190, Decay 60,50,90 | Tint 225,232,255, Sat 0, Contrast 0.15 / 0.5, 24, 1.2 |
| Night | mystery, horror | ClockTime 0 to 2, Brightness 0.5 to 1, Ambient 20,22,35, OutdoorAmbient 35,40,60; key only from lamps (Range 30 to 40) plus the camera fill | Density 0.45, Offset 0, Haze 2, Color 60,70,110 | Tint 210,220,255, Sat -0.1, Contrast 0.2 / 0.5, 24, 1.0 |
| Overcast | sad, tense | ClockTime 13, Brightness 1.2, ShadowSoftness 0.8, Ambient 110,110,115 | Density 0.45, Haze 2.5, Color 180,185,190 | Tint 235,240,245, Sat -0.3, Contrast -0.05 / off |
| Warm interior | home, secrets | interior ambient, practical lamps as key | | |
| Cold room | freezer, hospital | interior ambient, one cold lamp, the camera fill | | |
| Danger | twist, climax | red-orange practicals pulsing 1 to 2 Hz, key to fill about 8:1, or a full-frame red tint for 1 to 3 s in the edit | Density 0.4, Haze 1.5, Color 255,150,110 | Contrast 0.3, Sat 0.1, Tint 255,225,215 / 0.8, 24, 0.9 |

Engine defaults for reference: OutdoorAmbient 127,127,127, ShadowSoftness 0.2, ExposureCompensation 0 (range -5 to 5).

- **Faces stay readable in every mood.** Real night light left faces almost black. The **camera fill**: a `PointLight` (`Shadows = false`, Range about 16, Brightness about 1, slightly cool white) on an invisible part moved every frame a few studs in front of that frame's camera, towards the subject. Use it at night, in dark rooms and cold rooms. Phone floor: mean brightness at least 0.15 at night, faces at least 0.35.
- **A night room in a day place file** shows the daytime sky in its windows: dark window panes (a few small neon dots for city lights), daylight spots off, and shiny dark objects at `Reflectance` about 0.04 (a black ball at 0.22 mirrored the sky and read as blue).
- **Story lights get `Shadows = false`** unless the shadow matters. Many lamps plus high brightness blow a room out: fewer lamps, lower brightness, one still to check.
- **No depth of field and no blur anywhere** (Lighting or camera). They soften characters near the camera and switch anti-aliasing off, so edges crawl. A soft background, if wanted, is made after Studio. When a preset is applied, switch off **every** post effect it does not own (plugins and other tools leave theirs), keep **exactly one** Atmosphere and one ColorCorrection, and check before every render:

```lua
local OWNED = { PresetCC = true, PresetBloom = true, PresetRays = true }
for _, root in ipairs({ game.Lighting, workspace.CurrentCamera }) do
  for _, fx in ipairs(root:GetDescendants()) do
    if fx:IsA("PostEffect") then
      local banned = fx:IsA("DepthOfFieldEffect") or fx:IsA("BlurEffect")
      if banned or not OWNED[fx.Name] then fx.Enabled = false end
    end
  end
end
```

- **Colour:** pick the look with a picture, not words. Build one sample corner with one character, render the same frame three ways on one sheet, and ask "Which one feels like your channel?" **Bright game** (daylight, many clear colours on real materials; saturation 0.50 to 0.75; current Studio-look hits 0.53 to 0.76). **Natural** (real kit materials, afternoon, golden hour or evening light, calmer colour; 0.40 to 0.50). **Film mood** (darker, one colour world per place, strong practical lamps, haze; horror, drama). Not offered: the **toy look** (smooth plastic, flat noon light, empty places, 0.24 to 0.30): it read as dead, and more colour fixed it only half; real kits and natural light fixed it. Inside a look, one colour world per place (warm red-orange, cold blue, green-gold), saturation 0.45 to 0.75. A neon world is a look of its own; neon mixed with pastel reads shrill. Change `ColorCorrection.Saturation` in steps of 0.05: at 0.4 under warm light every shadow clipped to pure red, 0.2 kept them orange; a warm backlit sun turned everything red. Save the choice and its saturation range in `TOOLS.md`; ask again only when a story needs another mood.
- Plan a **colour script** (one small frame per beat) so the light follows the story; tween light changes over 1 to 2 s inside a shot, never across a cut. Key 30 to 45 degrees off the camera axis and 30 to 45 degrees high; key to fill 1:1 to 2:1 for comedy and day, about 8:1 for drama and mystery. Character against background at least 1.3:1 in brightness (squint test).

## Characters and avatars

- **Body: R6** (six blocks), the classic look of the genre and simple to pose; Roblox's own R6 animations fit it. R15 is possible but needs its own rest-pose table and animation ids.
- **Dress by code like the avatar editor:** a `HumanoidDescription` (skin colours, classic `Shirt` and `Pants` ids, accessory id strings for `HairAccessory`, `HatAccessory`, `FaceAccessory`, `NeckAccessory`, `BackAccessory`), then `Players:CreateHumanoidModelFromDescription(desc, Enum.HumanoidRigType.R6)`. Remove the generated `Animate` script; keep the `Animator`.
- **Find items** with the public catalog search (`catalog.roblox.com/v1/search/items/details?Category=...&Keyword=...`) and a thumbnail sheet. Look at every shirt thumbnail: no text, no wrong cuts (a crop top).
- **R6 silently drops** layered clothing, "3.0" items and many newer hair items. After building, **count the accessories** against the order and swap missing ones for rigid items or classic shirts. Wrong hair or hat colour: clear the mesh texture and set the part colour.
- **Prefer items made by Roblox itself**; other creators keep the rights to theirs. **Never load a real player's avatar, never use Toolbox characters** (hidden scripts, someone else's look), never copy another channel's cast.
- **A recurring hero** (the hits have one; an anthology channel may not): build 2 or 3 options in the maker's style, show them as a sheet (whole figure plus head portrait, in a real place, in its real light), save the pick (`my_cast.json`) and reuse it in every film. One signature: one colour, one emblem or one iconic piece. On R6 only hair, face and colour tell gender: short hair or a cap reads male; long hair or a ponytail with the female face (small lashes, finer brows) reads female. A soft-featured hero with no cap was read as a woman.
- **Colour per character:** each main character owns one strong, saturated colour, different from the others and from the place's colour world, so they are found at a glance. Side characters and the place's people wear calmer tones. Vary skin tones. No neon, no pattern mixes, no shirts with text.
- **Side characters** read from one piece (chef hat, police cap, top hat with sash, party hat, nightcap and glasses). **Archetypes:** each has an attitude shown by its default face (bored, smug, calm grandma smile, blank dad stare): plain clothes in 1 or 2 colours, exactly one telling detail. Current avatar fashion (messy hair, plaid shirts, hoodies, headphones) makes them feel like real players.
- **1 hero plus 1 or 2 partners** on screen most of the time; side characters come back instead of new faces (weak videos had 15 new faces in 50 shots).
- **Keep the face free:** no bangs over the eyes, no moustache or glasses accessory. Draw glasses or a moustache into the face texture.
- **Place by the feet:** the hip is about 3 studs above the feet; positioning by the head sinks them. R6 for camera maths: legs 0 to 2 studs, torso 2 to 4, head about 3.9 to 5.15 (1.25 tall), eyes at about 4.65. Seated heads are about 1.5 studs lower.

### Faces: draw your own set

Roblox moved its classic faces to 3D heads in March 2026, so classic face ids are no longer reliable. Draw a set in code (Python and Pillow):
- **1024 x 1024 transparent PNG**, features inside the middle 70 %, eyes at 40 to 45 % of the height, mouth at 62 to 68 %.
- Default look: solid dot or oval eyes with a tiny highlight, strong brows, simple mouth lines; the expression lives in brows and mouth. Draw thick strokes as **filled polygons**, not wide lines (wide lines go jagged). Check every face at phone size (about 96 px).
- **25 to 30 expressions:** neutral, talk_a, talk_b, talk_c (only the mouth changes), blink, smile, grin, laugh, happy, smug, side_eye, bored, worried, sad, cry, angry, furious, shocked, scared, surprised, suspicious, determined, nervous, sleepy, evil, confused, embarrassed, love, dead. A male and a female variant. Optional: a few exaggerated meme faces for rare punches, drawn new, never a known meme image or another creator's face.
- Bigger than life, because a block head has nothing else: tiny pupils for shock, huge eyes for love, a sweat drop, blush marks, a tear streak, sharp villain brows, heavy tired lids. Each main character gets one face of its own (a smug half smile, a permanent bored stare).
- **Sharp in Studio:** decals render blocky in close-ups. Show the face as an image on a `SurfaceGui` (`PixelsPerStud` about 400) on an invisible thin part 0.62 studs in front of the head, joined with a classic **`Weld`** (a `WeldConstraint` drew a glowing green square on every nose in captures). Hide the original decal.

```lua
local function faceCard(head, image)
  local card = Instance.new("Part")
  card.Size = Vector3.new(1.25, 1.25, 0.05)
  card.Transparency, card.CanCollide, card.Massless = 1, false, true
  local weld = Instance.new("Weld")
  weld.Part0, weld.Part1, weld.C0 = head, card, CFrame.new(0, 0, -0.62)
  weld.Parent = card
  card.Parent = head
  local gui = Instance.new("SurfaceGui")
  gui.Face = Enum.NormalId.Front
  gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
  gui.PixelsPerStud = 400
  gui.Parent = card
  local img = Instance.new("ImageLabel")
  img.BackgroundTransparency, img.Size, img.Image = 1, UDim2.fromScale(1, 1), image
  img.Parent = gui
  return img
end
```

- **No upload needed:** copy the PNGs into Studio's own content folder (`<Studio install>/content/textures/<folder>/`) and use `rbxasset://textures/<folder>/<name>.png`. Each Studio update installs into a new version folder: copy again after every update. Uploading images to Roblox goes through the maker's account and moderation: only with their yes, never other people's images.
- **Preload every face texture and render one warm-up frame**: a swapped texture shows one capture late.
- **Dosing:** a calm talking face most of the time, blinks, mouth shapes switching every 0.12 s on spoken lines. Shock at most about twice a film (59 % shock faces felt traumatic, not funny). Faces switch on the beat word. **Talking-mouth faces are friendly**, so a screaming character smiled and effort grunts ("hngh") looked like random faces: use one strong face (gritted teeth, a scream) for shouts and effort sounds; keep mouth swaps for real dialogue.

## Acting and effects

**Every frame is posed from scratch as a pure function of time t** (`frame(t)` places every character, sets animations, faces, poses, effects and light, and returns the camera). Nothing carries over between frames, so any frame renders alone and renders resume.

- **Roblox's own R6 animations:** walk 180426354, idle 180435571, idle2 180435792, wave 128777973, point 128853357, laugh 129423131, cheer 129423030, dance 182435998, jump 125750702, sit 178130996. Load once per character with `Animator:LoadAnimation`. Each frame: `Play(0)` if needed, `AdjustSpeed(0)`, set `TimePosition`, then `Animator:StepAnimations(0)`. **Stop every track not used this frame** (tracks from earlier runs blend in), and reload tracks after rebuilding characters. Walk playback rate = studs per second / 14.5.
- **Code poses go on `Motor6D.C0`** (rest C0 times an offset), never on `.Transform` (the animator overwrites it). Keep a fixed table of R6 rest C0 values; never read the rest pose back from the model (the last pose becomes the new rest).
- **No arm poses during a walk** (they fight the walk); start a walk 0.2 s after a pose ends. Carried props attach to the torso. **A walk ends before the next turn** (a walk still running when a turn began made the body jump 59 degrees in one frame). Switch to a big animation (dance, fall) exactly on a cut.
- **Prop in the hand:** the prop's grip at its pivot; after posing, every frame `prop:PivotTo(rightArm.CFrame * CFrame.new(0, -1.05, 0) * CFrame.Angles(math.rad(-90), 0, 0))`. Park it far away outside its time window.
- **Lying down:** after the animation, rotate the whole model about its feet, `k` from 0 to 1 over about 0.35 s with an ease-out (and back to stand): `model:PivotTo(CFrame.new(feet) * CFrame.Angles(0, yaw, 0) * CFrame.Angles(math.rad(90 * k), 0, 0) * CFrame.new(0, 3, -0.5 * k))`.
- **Activity, not idle:** everyone does what the place is for as a time loop (packing, flipping, typing, sweeping, eating with the food at the mouth, scrolling a phone with head down and screen light on the face). Arm loops on `Motor6D.C0` with the shoulder `Transform` cleared so the idle does not swing them.
- **Pose to pose:** 1 to 3 key poses per sentence. Anticipation 4 to 8 frames the other way, the move 4 to 8 frames, 10 to 20 % overshoot for 2 to 4 frames, settle 6 to 12 frames, then a **moving hold** of 12 to 36 frames (drift 1 to 3 degrees, breathing), never a dead freeze. Nothing under about 4 frames reads. Useful poses: arms up, shock (arms out, lean back), point, shrug, hand to mouth, facepalm, head down, look up. Lean the torso 5 to 15 degrees with the intent (forward for interest or anger, back for shock or fear); tilt the head 10 to 20 degrees for feeling.
- **Reactions start 6 to 8 frames after the event:** head first (3 to 4 frames), body 3 to 6 frames later, feet last. A double take: first glance, 12 to 20 frames looking away, snap back in 3 to 4 frames, hold 15 to 30. A slow realisation may wait 0.5 to 1.5 s with a moving hold.
- **Silhouette:** block arms in front of the torso vanish; lift them away or show the pose three-quarter. Comedy in the wide, feelings in the close shot, hold at least 1 s after a punchline. A face swap at most once per shot except for talking.
- **Extras:** random phase, about 50 % of the hero's motion, never in sync (twins), calm or frozen during the hero's key pose and punchline, at most 1 or 2 visibly moving random extras in frame, never looking into the lens unless that is the joke. The place's own people keep calmly doing the place's activity.
- **Character state belongs to a place.** When someone vanishes, teleports or comes back elsewhere, reset their look target, pose and talking. Park hidden characters far away and never let others look at them (heads turned away to the parked spot). After a vanish, others look at fixed points.

**Effects without glitches**
- **Never partial transparency on body parts.** Roblox sorts half see-through parts wrongly: bodies flicker frame to frame, and hair near 0.1 loses its front layer.
- **A vanish that works:** in the 0.8 s before, 3 or 4 single-frame white blinks with a tiny sideways jump (a `Highlight` on the character); then 0.2 s turning fully white (Highlight fill to 0); then the body goes and bursts into glowing neon cubes of 0.35 to 0.6 studs that drift out and **shrink to nothing** (size, never transparency). Keep the body until the burst starts. Reset reused effect parts to opaque every frame.
- Auras, glows, danger: a coloured `Highlight`, a `PointLight` on the character, particle emitters frozen per frame (`TimeScale = 0`, emit by hand).
- **One effect at a time** with space round it. Busy effects confuse: more detail is not better (the author's biggest lesson).
- **Stickers** (speed lines, "ZZZ", "???", "!", a ticking clock, "1 HOUR LATER", a label on a door): one at a time, 0.5 to 2 s, never over a face. **`BillboardGui` does not show in `screen_capture`.** Build stickers as parts with a `SurfaceGui` turned to each frame's camera (orient them after that frame's camera is known), or draw them in the edit from screen positions exported per frame. Speed lines: 15 to 25 thin white neon bars round the upper body in the plane facing the camera, starting outside the head, length and angle jittered about 15 times a second. Rising Z: three letters drifting up and sideways from the head, growing, fading only at the end (text transparency is fine; the rule is about bodies). A repeated gag does not need a face punch-in every time: a sticker or an action carries it.
- Full-frame effects (white flash, black, red tint, shake) go in the edit, timed to words.

## Camera and filming

**Places, not shots.** Stay in a place and travel through it, showing the next thing the narrator names. Hits keep 49 to 83 % of cuts inside the same place; weak videos 18 to 33 %. Camera numbers alone do not separate hits from flops (moving 82 to 96 % of the time, 34 to 73 % in moves of 3 s or longer, median shot 1.35 to 2.6 s, in hits and weak videos alike): staying in a place, the right picture on the right word and a world worth looking at do.

**The base camera is a player camera, not an interview.** One person at eye level with a long lens, sentence after sentence, made a test feel dead (66 % of the time one person, 3 % two, 54 % close or medium close, FOV 40). Re-shot as a player camera with the place's people, two or more in frame went from 0 to 44 % and close-ups from 70 to 7 %.

| Base framing | Value |
|---|---|
| Field of view (vertical) | 55 to 70 degrees (Roblox's own camera is 70) |
| Height | 7 to 13 studs above the floor (2 to 6 above heads), looking down 15 to 30 degrees |
| Distance | 9 to 16 studs from the main subject |
| In frame | the subject plus the place and the people who belong there |

Shoot over something (a shoulder, the counter edge, a door frame) in the lower third for depth. Long lenses (FOV 30 to 45) and close-ups are accents for punchlines, shocks and the one key reaction: about 10 to 15 % of the time (drama and horror use more).

**Shot size by what the sentence is about:**
| The sentence is about | Size |
|---|---|
| A new place, a new day, scale, a crowd | Wide (head about 6 % of frame height) or drone; a new place gets a wide within its first 2 s |
| What a body does (walks, falls, waves), body comedy | Full (head about 12 %) |
| Normal narration, two characters together | Medium (head about 20 %), two-shot |
| A feeling, a decision, a reaction, a spoken line | Medium from the base camera, pushing in; medium close-up (about 30 %) only for the key reaction |
| The punchline face, shock, the twist | Close-up (about 45 %), a punch-in of at most 1 to 1.5 s, never two in a row |
| A thing the narrator names | Insert of the object |

Mix over a film: 45 to 55 % wide and full, 30 to 40 % medium, 10 to 15 % medium close and close, 5 to 10 % inserts. **The hook is the exception:** a character big, sharp and readable by 1.5 s (11 of 12 hits, 0 of 5 weak videos), best from frame 0, the rule visible on them with the sound off, centred and clear, at medium (head 10 to 15 %) or close and pulling back within about 1 s. Weak openings: an empty place, a dark frame, tiny people, an object, two close-ups in a row, an aerial with a tree in front.

**Distances for a 5-stud R6 in 9:16.** `Camera.FieldOfView` is the vertical angle (1 to 120). Frame height at the subject `H = 2 d tan(FOV/2)`, so `d = H / (2 tan(FOV/2))`; frame width = 0.5625 H. Lens feel: `f ≈ 18 mm / tan(FOV/2)` (70 ≈ 26 mm, 50 ≈ 39, 40 ≈ 50, 30 ≈ 67, 25 ≈ 81). A level camera sits at `4.65 − 0.167 H` (shoulder height for mediums), never below about 2.2.

| Size | Head share | H | FOV | Distance | Height |
|---|---|---|---|---|---|
| Player camera | 8 to 15 % | | 55 to 70 | 9 to 16 | 7 to 13, pitch −15 to −30 |
| Extreme close-up | 78 % | 1.6 | 25 | 3.6 | 4.4 |
| Close-up | 45 % | 2.8 | 30 | 5.2 | 4.2 |
| Medium close-up | 30 % | 4.2 | 35 | 6.7 | 3.9 |
| Medium | 20 % | 6.3 | 40 | 8.7 | 3.6 |
| Full | 12 % | 10 | 45 | 12.1 | 3.0 |
| Wide | 6 % | 20 | 50 | 21 | 6 to 15, pitch −10 to −20 |
| Drone | 2 % | 60 | 60 | 52 | 25 to 60, pitch −15 to −35 |

Define sizes by head share: an R6 head is a quarter of the body, so a "medium" already shows almost all of it. **FOV over 45 at medium close or tighter** puts the camera 2 studs from the face and distorts it; use it only when the distortion is the joke. Angles: low camera (1 to 2 studs, pitch +10 to +20) for power or scale; high (−25 to −45) for small and vulnerable; Dutch 8 to 15 degrees rarely.

**Keep moving or cut.** Keep gliding from station to station (one framing per sentence) in 1.5 to 3 s while the narration stays in the place and the next subject is within about 30 studs. **Cut** when the place or time changes (hard cut or whip); on a punchline or reveal (on the stressed word, then hold at least 30 frames); for a different character's reaction (0.8 to 1.5 s); for an object to read (0.5 s plus 0.25 s per word of text, at least 0.6 s); or when the next framing needs more than 90 degrees of turn or a 3x size change in under 1 s. Cut rules:
- The new picture lands on the word that names it, 0 to 3 frames early.
- Same subject: at least 30 degrees of camera direction or 1.5x in size, else it is a jump cut. A punch-in on the same axis is fine at 1.6x or more on a stressed word.
- Cut during movement (a turn, a door opening), at its fastest point, with no repeated or missing frames.
- **180-degree line** per scene (between two characters, a character and what they watch, or along the travel): every camera stays on one side; cross only with a continuous move, a shot exactly on the line, or an insert. Screen direction holds until we see someone turn.
- At least one visible change per sentence (cut, new move phase or new pose), and every 2 to 3 s at the latest; no still picture over 3 s unless stillness is the point. Wides with life may run 3 to 6 s.
- **A state change inside a running shot pops** (sitting to standing, a prop gone, a teleport): put a cut exactly on it.
- Hold the camera still in a back-and-forth dialogue and cut between speakers.
- J-cut the next place's sound 6 to 12 frames before its picture; L-cut the picture on the listener while a line finishes.

**Moves:**
| Move | Use | Numbers |
|---|---|---|
| Drone or crane in | opening a place, scale | 2.5 to 5 s, from 25 to 60 studs up |
| Glide (track) | follow a walker, travel between stations | as long as the walk, camera lags 0.2 to 0.4 s, lookahead 0.3 to 0.5 s |
| Push-in | tension, "this matters" | 2 to 4 s, frame shrinks 20 to 35 % |
| Pull-back | reveal, loneliness | 1.5 to 3 s, frame grows 2 to 4x |
| Orbit | a still moment that should feel big | 20 to 60 degrees in 2 to 4 s, never over 90 |
| Whip | new place or time | 6 to 10 frames, cut mid-blur |
| Shake | shock, impact | 1 to 3 degrees, 0.05 to 0.2 studs, 8 to 15 Hz, decays in 0.3 to 0.6 s (smooth noise scaled by trauma squared) |
| Hold | after a punchline | 0.6 to 1.5 s, nearly still |
| Crash zoom (FOV) | comic punch-in | 3 to 5 frames, frame height ÷ 1.5 to 2 |
| Slow motion | the peak of a fall or reveal | 0.25 to 0.5x for 1 to 2 s, once a film at most |

Every move has a reason (a walk, a turn, a sound, a reveal) written next to it. Move the camera, do not zoom (parallax makes the place real); FOV zoom only for crash zooms. Ease in and out over at least 8 frames (or 20 to 30 % of the move), never linear. During a close-up: under 0.3 studs a second and 2 degrees a second. **Frames rendered one by one have no motion blur**, so a pure pan between about 4 degrees a second and a whip strobes: travel with the subject, turn slowly, or whip; keep turns under 90 degrees per sentence. **Between far-apart subjects** stay on the old framing, then swing in about 0.27 s (whip) or 0.6 s (turn); a slow drift shows parked cars and empty pavement. Let the camera style rise with the story (calm while stable, rougher at the peak).

**A route through a place:** one station per sentence (size, subject, side of the line, look target), timed to the sentence's first word; positions on a smooth curve (Catmull-Rom); speed never zero between stations, only at the end or on a hold; stations follow moving subjects (resolve at the current time). **Blend the look direction as yaw and pitch angles**, never as vectors (opposite vectors cancel and the view tips into the sky or the floor):

```lua
local function yawPitch(v)
  local u = v.Unit
  return math.atan2(-u.X, -u.Z), math.asin(math.clamp(u.Y, -1, 1))
end
local function blendDir(a, b, s)
  local ya, pa = yawPitch(a)
  local yb, pb = yawPitch(b)
  local dy = (yb - ya + math.pi) % (2 * math.pi) - math.pi
  local yaw, pitch = ya + dy * s, pa + (pb - pa) * s
  return Vector3.new(-math.sin(yaw) * math.cos(pitch), math.sin(pitch), -math.cos(yaw) * math.cos(pitch))
end
```

Two stations on the same subject from very different angles swing it out of frame mid-move: blend the look-at point instead, or cut. "Front" and "three-quarter" are relative to where a character faces, so after a turn use a fixed camera position. Lower the camera for seated characters. A ground anchor used as a camera position puts the camera at foot height: lift it to eye height.

**Framing in 9:16 (1080 x 1920):**
- Safe box for faces, props that matter and captions: **x 120 to 900, y 240 to 1260** (TikTok's own template: top 240, bottom 660, a 180 px button column on the right). Feet may sit in the bottom band.
- Eyes on the upper third; a medium close-up has its eyes at 0.30 of the height. Look room: a character looking right at x 0.38 to 0.42, looking left at 0.52 to 0.56.
- **Two characters:** a profile two-shot facing each other, 2.5 to 3 studs apart (head 13 to 15 %, H about 8 to 9.3). Side by side facing front only as a wide (H about 17.8). Over the shoulder: camera 1.5 to 2.5 studs behind A and 0.8 to 1.2 to A's outer side, B at medium close, A's shoulder at most a third of the width. Widen any two-shot until both fit. Friends, coworkers and family stand 3 to 6 studs apart so they share a frame.
- **Flat faces vanish in profile.** For a meeting, stage it like a photo (side by side, turned three-quarters to the camera) or over one shoulder. Whoever speaks or reacts faces the camera at about 45 degrees; an argument in pure profile hides both faces. Groups open towards the camera in a horseshoe, never a closed circle, and turn to the camera on their reaction. Look targets within about 35 degrees of the body direction. A twisting pose (point, throw) is filmed from the side it twists towards.
- Escape paths and walkers go away from the camera, to the sides, never through the lens. Props go on the side away from the cameras.
- Depth stacking suits the tall frame: near character lower and bigger, far character higher and smaller.

**Keeping the camera out of things** (in the camera code, then checked on stills):
- Line of sight from the subject's head to the camera free of walls and props (cars, signs, furniture). **Tree crowns and lamp posts do not count** (treating them as walls pulled the camera far too close).
- Wanted side blocked: try 35, 70 and 110 degrees round the subject, then the opposite side, before pulling in. Interiors have one open side; cameras stand there.
- Never closer than about 2.5 studs to a head (inside a head is a white frame), never within 1.2 studs of a prop (a pillow filled half the frame), never below about 2 studs high (raise very wide framings, whose level-height formula goes negative).
- Raycast every camera key to the head; more than 20 % blocked fails.

## Recording

- **Claude plans, a script renders.** A film is thousands of frames: posing and capturing them is a background loop, never one tool call per frame. About **0.3 to 0.9 s a frame**, so a 60 to 75 s film at 30 fps takes 15 to 35 minutes. Start it, wait for it to finish, do not poll.
- Before the loop: `settings().Rendering.EditQualityLevel = Enum.QualityLevel.Level21` ("Automatic" drops detail by itself); no enabled DepthOfField or Blur; one Atmosphere. Render **one warm-up frame**.
- **Name frames by global index** and skip existing ones, so a crash resumes and a fix re-renders only the frames it touches. Retry a failed capture up to 5 times.
- **Always** put the camera back afterwards, even on error: `workspace.CurrentCamera.CameraType = Enum.CameraType.Fixed` and edit quality back to Automatic. A camera left `Scriptable` saves with the place and blocks the maker's mouse look.

```python
luau("settings().Rendering.EditQualityLevel = Enum.QualityLevel.Level21")
capture(luau(f"return frame({first_t})"))                 # warm-up, thrown away
try:
    for i in range(first, last):
        if frame_file(i).exists(): continue
        cam = luau(f"return frame({i / FPS:.4f})")         # returns "cx,cy,cz,lx,ly,lz"
        save(frame_file(i), capture_with_retry(cam, tries=5))
finally:
    luau("workspace.CurrentCamera.CameraType = Enum.CameraType.Fixed; "
         "settings().Rendering.EditQualityLevel = Enum.QualityLevel.Automatic")
```

- **Frame rate 30 fps, delivered 1080 x 1920.** The capture is the viewport (for example 1067 x 949). **Measure its height every session** (it changes after a restart), crop 9:16 from it, scale to 1080 x 1920. That crop is only about 534 px wide, so frames are a little soft. A bigger Studio window, a portrait or high-resolution monitor, or a high-resolution device in Studio's Device Simulator should be sharper; none is tested yet, so test one on a still before a film.
- Slow render (0.8 s a frame or more): many characters, neon and shadow-casting lamps. `Shadows = false` on story lights, archive unused characters.
- **Studio crashed ("Device removed")** is a graphics driver reset: let the maker press OK, never force-close Studio, save the place often, then run "load everything".

## Voice, captions, sound

**Ask the maker which voice** (a free local voice, their own recording, or an AI voice they have rights to), and which language for voice and on-screen text; keep it for the series.

- **Local and free:** Kokoro (kokoro-onnx) for a placeholder or final voice. Word times with faster-whisper (`word_timestamps`); decode audio with ffmpeg and pass the samples, because faster-whisper's own decoder breaks with some PyAV versions.
- **A recording:** transcribe, then align the heard words to `script.txt` with a sequence matcher: keep the heard timing and the script's spelling, spread unmatched words over their section. Under a 90 % match, the speaker changed words: edit `script.txt` to what was said and align again.
- **`words.json`** = `[{"w": word, "s": start, "e": end}]`. Report words per second and the longest pause. Make `words.json` and `voice.wav` together, and make assembly refuse a pair that does not match.
- **Pace (style override):** hits run a lively narrator at **3.5 to 4.7 words a second**, no pause over 0.8 s, median pitch 170 to 213 Hz. This is the style's own pace, faster than the Odysseus default of about 2.5. A flat, eerie narrator (where the format started) is slower and lower and fine on purpose; a flat voice by accident is dull.
- **Word anchors:** every plan event names a word: `vanishes#1` is the first time "vanishes" is said, plus an optional offset. **Common words** ("we", "the", "next") **hit the wrong sentence** (a "NEXT" sign appeared three sentences early). Make the resolver print every anchor with its time and sentence, keep a "word to all its times" list while planning, and use `word#2`, `word#3`.

**Captions** (every hit has them, every word in sync):
- Default for this look: **small bold text, 1 to 3 words**, below the faces, the **stressed word in yellow**. The other seen style is one big word in the middle (soft-render channels): keep faces out of the middle band (about y 0.50 to 0.62) then.
- Keep captions inside the safe box (to y 1260, about 65 % of the height). The source kit says "lower third, 55 to 80 % of the height", but 80 % falls under the app's buttons: the safe box wins. A close-up keeps the chin above 0.55; close-ups that overlap a caption are short punch-ins (1 s or less) or move the caption for that shot.
- Every spoken word exactly once and in sync: **assert it in code before rendering.** Break chunks at punctuation. A bold font that exists on the machine or a free font file in the project.

**Sound:**
- Never publish silent. Loudness: the Odysseus target wins, **−14 LUFS, −1 dBTP** (hits measured −14 to −16). Music at least 16 dB under the voice (Odysseus's `mix.mjs` ducking is fine), effects on visible events only.
- Many makers add music in the app's sound library: then deliver voice only, and say so. Never put a copyrighted song in the file; only sounds the maker has rights to.

## Edit

- Crop and scale the frames, draw captions per frame (Pillow is enough), add full-frame effects (flash, black, tint, shake) on their words, pipe raw frames into ffmpeg (x264, CRF about 16, yuv420p, 30 fps), mux the voice. Then level the sound (the repo's line, set to the Odysseus target): `ffmpeg -i in.mp4 -c:v copy -af loudnorm=I=-14:TP=-1:LRA=11 -ar 48000 -c:a aac -b:a 192k out.mp4`, or use `mix.mjs`.
- Make a **phone copy** (CRF 23 to 26, under about 30 MB) so the maker can watch it on a phone at once.
- Keep every version; never overwrite an approved one.

## Checks

**The working order per film** (one fresh chat per film: long chats re-read everything and get slow and costly):
1. Script, **maker's yes**.
2. Voice and word times.
3. Places and cast this story needs (reuse, add what is missing), each place with its people and props.
4. Plan **the first place only** (5 to 15 s): per sentence what we see and the idea, the camera route, each character's beats, effects.
5. Measure composition and take **one stills sheet** for that place; fix everything seen in one pass.
6. Render and assemble the first place, look yourself, **maker's yes**. While they watch, build and check place 2 (do not render it).
7. Plan the other places the same way, render them in the background, assemble, run the quality report, fix, show.

Measured: with the toolkit built, a 74 s film (4 places, 46 shots) took 30 minutes to the first approval and 76 minutes in all, 32 of them rendering. A whole 50-shot plan in one message was the biggest single cost. Write plans short through good defaults (the scene code's default framing is the player camera; write sizes only for accents) and fix them with small edits, not by rewriting the file.

**The plan** (JSON, written after the voice exists): `places` (place, mood, life: groups that react, walkers, cars); `cast` (ids and where each look comes from); `shots` (from and to, a `why`, a route of stations with size, subject and side, or an explicit position and look target, and whip or turn timing); `beats` per character (start anchor, walk paths, animation, face, pose and until when, look at, turn to, effects, talking); `post` (flashes, black, tint on words). Each story needs something the general code lacks (a burger pile that grows, a phone in a hand, stickers): give the scene a per-story hook that runs every frame after posing, as a pure function of t, written with word placeholders like `@T(huss#10)` that a tiny script fills from `words.json`, so a new recording moves the props with the words.

**Plan check before loading:** unknown characters; shots without a `why`; two close-ups in a row; a single still station over 3 s; FOV over 45 when the head is over 25 % of the frame; consecutive shots under 30 degrees and under 1.5x; a camera crossing the scene's line without a move, a neutral shot or an insert; moves without a reason or reversing within 1 s; a cut under 30 frames after a punch line; a reaction under 6 or over 20 frames after its event (unless marked delayed); twin extras, or more than 2 random extras moving during a punch; no frame under 8 % head share in a new place's first 2 s; roll not zero on shots not marked as an angle. A plan for one place ends with a shot running to the end of the voice: limit warnings to the planned range.

**Composition, measured from the plan in Studio** (no capture, every 0.5 s): pose the frame, project every visible head into the 9:16 crop (skip heads behind walls), and report people in frame (0, 1, 2+), the biggest head's share of frame height (close 30 % and up, medium close 18 to 30, medium 10 to 18, full 5 to 10, wide under 5), FOV and camera height. It runs in seconds and finds "too close, always one person" before a 15-minute render. It is the measure that explained why a clean film felt lifeless.

**Stills:** one sheet per place, 8 to 12 frames, about 1400 px wide; fix everything in one pass, then confirm only the changed frames. Look for the camera inside a tree, wall or person, and faces turned away (profiles, backs of heads): the two most common failures. Plus the first 3 s as a 0.25 s strip and faces at full size.

**Quality report on the finished film** (read it as text first; use the same measuring method for references and your own films, because two methods once made a fine film look broken): resolution and fps; first cut or strong motion by 1.5 s; median shot length (target 1.4 to 2.6 s); share of time moving; share in shots of 3 s or longer; median saturation (mean of (max − min) / max over the pixels of a small downscale) against the chosen look; mean brightness; single-frame flashes, black frames and unplanned jumps; loudness and true peak; silence. Add a contact sheet (one frame per shot) and the first-3-s strip. Then the Odysseus audit as for any film. Numbers never replace watching: show the maker the clip.

**Before rendering, as a director:** with the sound off, can a viewer tell what happens in every shot? Does every big idea come from a line of the script? Is there one moment per place someone would send a friend? If not, push the strongest sentence further.

**Style numbers the checks read** (set them with the maker when the style changes):
| Value | Default | In hits |
|---|---|---|
| Close and medium close share | 10 to 15 % | 7 to 15 % in everyday and comedy, about a third in drama |
| Two or more people in frame | 40 to 60 % | 25 to 60 % |
| Longest still picture | 3 s | a slow horror shot may hold on purpose |
| Close-ups in a row | none | a reaction rhythm on purpose |
| Big shock faces | about 2 a film | more turns grim |
| FOV for close faces | 30 to 45 | wider only as the joke |
| Narrator | 3.5 to 4.7 words a second, lively | flat and eerie is slower |
| Saturation inside a place | 0.45 to 0.75 | neon or washed-out is its own look |

**Talking to the maker:** ask about feelings and choices they can judge ("should the shock feel bigger?", "which hero?"), never technique; give one recommendation. After criticism, measure and look first, change one thing, show the same moment again.

## Pitfalls

| You see | Why | Fix |
|---|---|---|
| Characters near the camera soft, background sharp; edges crawl | a depth of field or blur effect left by a plugin; "Automatic" quality | switch off every post effect the preset does not own; edit quality 21 |
| Blocky faces; a green square on every nose | decals render coarse; a `WeldConstraint` is drawn in captures | face on a SurfaceGui card, joined with a classic `Weld` |
| Colours doubled or odd | two colour corrections or two atmospheres | exactly one of each |
| Bodies flicker; hair loses its front | half-transparent body parts | no transparency on bodies; vanish with blinks, Highlight, cubes that shrink |
| Pixel burst invisible | reused parts kept an old transparency; body removed too early | reset effect parts to opaque each frame; keep the body until the burst |
| Stickers missing in frames | `BillboardGui` does not show in `screen_capture` | camera-facing SurfaceGui parts, or 2D overlays in the edit |
| A hat, hair or dress missing | R6 drops layered, "3.0" and many newer hair items | count accessories; rigid items, classic shirts |
| Poses do nothing | Avatar Joint Upgrade on | `StarterPlayer.AvatarJointUpgrade = Disabled` by hand |
| Arms do odd things on a walk | code poses fight the walk animation | no arm poses during walks; walk 0.2 s after a pose |
| Old animations keep playing | tracks from earlier builds | stop foreign tracks each frame; reload after rebuild |
| Character sinks or floats | placed by the head, or one ground height for the place | place by the feet (+3 to the hip); raycast the ground per spot |
| The old face shows for one frame | a swapped texture shows one capture late | preload textures, warm-up frame |
| A screamer smiles; grunts look random | talking faces are friendly and reset eyes | one strong face for shouts and effort sounds |
| Camera inside a tree, wall, person or chair | station too close or wrong side | stills at every station; 12 to 14 studs for full shots; collision rules |
| View swings into sky or floor on a turn | look vectors blended | blend yaw and pitch angles |
| Camera films a room from outside through the window | the ray slipped through the opening | invisible window blockers; nearest free angle; face the open side |
| Two-shot of two backs, or inside a crowd | the auto two-shot went "where both face" | stage the meeting for the camera with a fixed position |
| A wide looks up from under the floor | level-height formula negative for wides | raise the camera; never under about 2.2 |
| Head cut off at the bottom | framing assumes standing people | lower the camera for seated characters |
| Text or a prop appears too early | the anchor hit an earlier common word | check each anchor's sentence; `word#2` |
| Captions drift | `words.json` not from this `voice.wav` | make both together; assembly refuses a mismatch |
| Numbers slow and captions show digits | digits in `script.txt` | numbers as words |
| "Failed to parse command code" for a whole chunk | a `--` comment followed by `end` on the same line | comments only at line ends |
| "attempt to index function" after an update | an old version left a function where a table now belongs | modules overwrite non-table leftovers on load |
| Commands go to the wrong Studio | several windows open | pick the window by its place file name |
| Everything gone after a restart | `_G` lives in memory | one "load everything" command |
| Faces missing after a Studio update | new version folder | copy the faces into the new content folder |
| White frames, or every call times out | Studio covered or minimised | keep Studio visible and in front |
| Mouse look dead after a render | camera left Scriptable | set it back to Fixed after every run |
| Catalog search HTTP 429 | rate limit | wait, retry, search less at once |
| Long words cut off a sign | `TextScaled` stops at 100 px | lower `PixelsPerStud` until the longest word fits |

## Rights

- **Roblox's terms** let creators make and monetize videos of Roblox content (the source kit says so too). Read the current Roblox Terms of Use and community standards before a series, because they change.
- **Roblox and Roblox Studio are trademarks of Roblox Corporation.** No Roblox logo or name as the channel's brand, in its logo or as a thumbnail mark, and nothing that suggests Roblox made or endorses the film. Mentioning that it was made in Roblox is fine.
- **No real users:** never load a real player's avatar, never show a real username or display name (blank name plates), no real players' places presented as yours.
- **Only what the maker may use:** stories and characters of their own; never copy another channel's characters, videos or look one to one. Prefer catalog items made by Roblox; other creators keep the rights to their items and models, so a Creator Store kit is used under Roblox's terms for that store, stripped of scripts, and listed in `rights.md`.
- **Nothing uploaded to Roblox without the maker's yes**, never images they do not own. Music and sound effects only with rights; a copyrighted song never goes in the file.
- The finished film is not AI video, but if any AI voice or picture is used, label it where the platform asks.

## Credit

Built from roblox-in-this-town by laSenu (github.com/laSenu/roblox-in-this-town, MIT; "Copyright (c) 2026 the roblox-in-this-town contributors"). Its measurements, numbers and methods are kept here in our own words, with the Luau snippets rewritten. Its film-craft research cites StudioBinder, No Film School, RED, Unity Cinemachine, GDC (Eiserloh), the twelve principles of animation and Roblox's API documentation.
