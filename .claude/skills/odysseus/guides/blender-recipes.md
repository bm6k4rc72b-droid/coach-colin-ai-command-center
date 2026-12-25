# Blender recipes: 32 shots, 51 small story shots and six story formats

Recipes and numbers checked against the fuckscales Blender skill (no licence stated, so ideas and numbers only, in our own words).

Shots and numbers also checked against two PDFs: The Blender Shot Book (51 prompts, no author or licence stated) and The 4K Shot Recipe Library (40 shots, @fuckscales, a free drop, no licence stated). Ideas and numbers only, in our own words.

Read with `guides/blender.md`, which holds the method, house rules, fixes and budgets. This page holds the build for each named shot: what it shows, length, the key still, build steps, light, the move with frame beats at 30 fps, checks and pitfalls. Swap in the maker's subject and words. Every logo, masthead, seal, note, card frame and name is invented. Finish values are bloom then vignette, compositor amounts from 0 to 1 (for example 0.25 / 0.25). Haze is the density of a thin volume round the set (bkit world_fog_volume, or a cube). A key still names what a renderer can build; never write "cinematic", "epic" or "premium" in it.

<!-- contents -->
**Contents:** A tutorial into a recipe · Objects · Archive and history · Case files · Maps and data · Brand and type · Three-second widgets · Worlds and metaphors · Figures and story beats · Small story shots · Mood passes · Story-Short formats
<!-- /contents -->

## A tutorial into a recipe

A Blender tutorial the maker likes becomes a recipe here, not a video to watch again: `node scripts/brain.mjs study` gives every word with its time and `node scripts/lab.mjs` the measured shots. Write each step as the tool, its numbers and why; build it as one script with those numbers at the top; run `bpycheck.mjs` on it, because tutorials name old versions; render the frame the tutorial ends on and hold it beside theirs. Keep the script and the still with the shot it serves. The steps are ours to use; the tutor's files, text and voice are not.

## Objects

**Callout hero object** (`callout-hero-object`)
- **Shows:** the parts of one thing (a watch, an engine, a camera, a skull, a shoe). 6 s, 180 f, 16:9.
- **Key still:** the object three-quarter on a dark textured plinth, shallow focus. Thin white leaders run to 3–5 two-line labels (a bold name, a lighter detail). Warm key upper left, cool rim behind, faint haze, a charcoal backdrop with soft falloff.
- **Build:**
  - the maker's model, or a hard-surface build, on a bevelled plinth before a curved backdrop;
  - for each callout, an empty holding the dot, the leader and two text objects;
  - Copy Rotation from the camera on each empty.
- **Light:** key area 800 W warm; rim spot at twice the key, cool; fill 10 %. Haze 0.012. Finish 0.25 / 0.25.
- **Move:** orbit 25° plus a push of 8 % across the whole shot, eased.
  - Callout 1: dot pops at f20, the line draws f22–34, the label pops at f30.
  - Each later callout starts 18 f after the one before.
  - All held from f120. Optional focus pull from the object to the first label at f20.
- **Check:** every label is inside the frame at the start, middle and end.
- **Pitfalls:** labels leaving the frame at the end of the orbit; leaders that stop short of the surface; labels too small (capitals under 1.8 % of the height).

**X-ray cutaway** (`x-ray-anatomy-3d`)
- **Shows:** what is inside an animal, an engine or an organ. 6 s, 180 f.
- **Key still:** a translucent cyan glass shell with glowing amber and red insides. A thin horizontal scan line crosses it. Blue-black lab backdrop with haze, two labels.
- **Build:**
  - the maker's model is the outside, as tinted glass with the shadow-ray fix;
  - the insides are separate meshes with emission 2–6;
  - the scan line is a thin emissive plane shrink-wrapped to the body, or a ring travelling along it.
- **Light:** low key, strong cool rim. Bounces raised to 32/16/16. Finish 0.35 / 0.3.
- **Move:** opaque skin f0–30. Skin fades to glass f30–60 (key the mix between the opaque and glass materials). Insides brighten f45–75. Scan sweeps f60–120. Labels at f100 and f120. Slow drift plus a 15° orbit throughout.
- **Pitfalls:** black patches inside (bounces too low); a hand-built animal; insides poking through the shell.

**Exploded view** (`exploded-view`)
- **Shows:** how a product goes together. 5 s, 150 f.
- **Key still:** parts floating apart along one axis with even gaps. Soft grey cyclorama, soft overhead key and rim, crisp floor shadows, three small labels.
- **Build:**
  - parts as separate objects;
  - store each assembled position, then an offset along one axis (local Z or the long axis);
  - wider gaps near the middle.
- **Light:** a big soft area overhead and two strip rims. Finish 0.15 / 0.2.
- **Move:** assembled f0–20. Parts separate f20–70, outer parts first, 3 f apart, each turning up to ±8°. Labels f80–110, then hold. Optional reassembly in the last 30 f.
- **Pitfalls:** parts passing through each other mid-move (draft-check the midpoint, bkit objects_overlap); uneven gaps.

**Globe with a highlighted region** (`globe-region-highlight`)
- **Shows:** where something is: a country, a shipping lane, a spread. 8 s, 240 f.
- **Key still:** Earth from space, night side with city lights, a glowing outline and fill over the region. A thin atmosphere rim, soft mist at the limb, one label, navy space with faint stars.
- **Build:**
  - a UV sphere at subdivision 6;
  - day and night textures from the maker, or a stylised land mask;
  - the atmosphere is a slightly larger sphere with Fresnel emission plus a volume;
  - the region is a projected decal mesh or a mask driving emission, with its outline from the maker's data.
- **Light:** a side sun for a clear day/night line. Finish 0.35 / 0.3.
- **Move:** the globe turns 20°; the camera pushes 15 % toward the region. Outline draws f60–120, fill brightens f110–150, label at f150.
- **Pitfalls:** a planet that looks cut off (mist densest at the surface, thin at the edge); borders drawn from memory.

**Product turntable** (`product-turntable`)
- **Shows:** a hero reveal of one product. 6 s, 180 f.
- **Key still:** the product on a slowly turning glossy black disc. A gradient backdrop from the accent to black, sharp rim highlights, a soft floor reflection, no text.
- **Build:** product plus disc in a glossy dielectric. The backdrop is an emission plane with a gradient texture. For a full 360° loop, use the exact recipe in `guides/blender.md`, Product shots.
- **Light:** two strip rims and one soft key. Finish 0.2 / 0.25.
- **Move:** the disc turns 60–90°, eased. The camera pushes 6 %. A rim light sweeps across f40–100.
- **Pitfalls:** blown reflections (lower the strips); a back that was never modelled.

## Archive and history

**Photo with depth** (`photo-parallax`)
- **Shows:** an archive photo brought to life. 5 s, 150 f.
- **Key still:** the same photograph as a film frame with gentle depth, the front figure slightly apart from the background, warm sepia, soft dust in the air, a light vignette.
- **Build:**
  - 2–4 layers: cut-outs with alpha plus a cleaned background plate, with the hole filled first;
  - place them as image planes at different depths;
  - or one subdivided plane with a Displace from a depth map.
- **Light:** emissive planes (a photo is not relit). Sepia grade with a colour ramp if needed.
- **Move:** dolly 10 % plus a slight sideways drift. The layers stay still; dust drifts.
- **Pitfalls:** stretching at layer edges (keep the move small); holes behind cut-outs; a wide landscape tears sooner than a room or a corridor; a depth map resized smoothly (use nearest), which leaves a halo of in-between depth around every edge. From playbanana3 (MIT).

**Front-page reveal** (`newspaper-front-page-explainer`)
- **Shows:** "the headline that changed everything". 5 s, 150 f.
- **Key still:** a vintage broadsheet on a dark wooden desk. An invented masthead, a huge headline, columns and one halftone photo. Warm lamp key, the headline sharp, dust in the light, paper fibre visible.
- **Build:**
  - the page is a generated image with the exact headline and an invented masthead;
  - it sits on a plane with Solidify and a slight Bend;
  - a wood desk and a lamp practical.
- **Light:** warm lamp key, cold window fill. Finish 0.15 / 0.35.
- **Move:** the page slides in and settles f0–30. The camera starts close on the masthead, pushes and tilts down to the headline f30–120, and the focus follows.
- **Pitfalls:** a real paper's masthead; a misspelt headline; flat paper with no fibre bump.

**Period TV with footage** (`retro-tv-footage`)
- **Shows:** the maker's footage as "broadcast at the time". 6 s, 180 f.
- **Key still:** a 1960s wood-cabinet TV in a dim living room. The curved screen shows the footage with faint scan lines and glow; a warm lamp behind, dust.
- **Build:**
  - a hard-surface TV body;
  - the screen is a curved plane with the footage as a movie texture (source Movie, auto-refresh on, frame count set), plus emission and a scan-line overlay;
  - glass in front with the shadow-ray fix.
- **Light:** the screen is the key (emission 3–6), plus a warm practical lamp and light haze.
- **Move:** a slow push from the room until the screen fills the frame. The screen flickers on f0–12.
- **Pitfalls:** footage too dark through the glass (shadow-ray fix, more emission); video that does not play (`image_user.use_auto_refresh = True`).

**Strategy table** (`war-room-table`)
- **Shows:** plans, battles, heists. 6 s, 180 f.
- **Key still:** a parchment map on a big table, seen high three-quarter. Wooden markers, small flags, red arrows, a hanging lamp pooling light, faces out of frame, smoky air.
- **Build:** the map image on a slightly curled plane, bevelled blocks and flags as markers, arrows as curves that draw on.
- **Light:** one warm spot overhead, everything else falls off. Haze 0.02.
- **Move:** the camera cranes down 10 % and orbits 15°. Markers slide along paths f40–120; arrows draw f60–110.
- **Pitfalls:** markers floating above the map (snap them to the surface); flat overhead light (keep it a pool).

**Terrain flyover** (`terrain-flyover`)
- **Shows:** a journey, a border, a valley. 6 s, 180 f.
- **Key still:** flying low at golden hour, long shadows across ridges, mist in the valleys, a thin glowing route on the ground, haze toward the horizon.
- **Build:**
  - a heightmap (the maker's, or generated) on a subdivided plane with Displace, or the A.N.T. Landscape add-on if installed;
  - mist is a volume with height-driven density;
  - the route is a curve shrink-wrapped to the ground;
  - for an invented land: a 16-bit heightmap, eroded (gullies, scree under 38° slopes), rock on slopes over 36°, trees below about 62 % of the relief, snow above about 72 % (ideas only, from terrabanana).
- **Light:** low warm sun, tinted sky. Finish 0.2 / 0.25.
- **Move:** the camera follows a path curve (Follow Path) low over the ground. The route draws ahead of the camera.
- **Pitfalls:** terrain edges in view (extend past the frame); mist hiding the horizon (keep it in the valleys).

## Case files

**Dossier on a desk** (`case-file-desk`)
- **Shows:** "the file on X". 6 s, 180 f.
- **Key still:** top-down on a worn manila folder on a dark desk. A clipped photo, typed pages, one handwritten red margin note, an invented agency's stamp, a lamp from the left, dust and fibre.
- **Build:** the folder plus 3–4 sheets (image textures with the maker's words), Solidify and curl, a clip, and the stamp as a decal.
- **Light:** lamp key, faint cool fill. Finish 0.12 / 0.35.
- **Move:** top-down, a slow push plus 8° of rotation. The top sheet **slides off** f60–100; the stamp pops at f110.
- **Pitfalls:** flipping a page with things on it; typed handwriting; real agency seals.

**Evidence board with string** (`evidence-board`)
- **Shows:** links between people, places and events. 6 s, 180 f.
- **Key still:** a cork board with pinned photos, index cards and a map scrap. Red string pin to pin, one card circled in marker, moody side light, shallow focus.
- **Build:**
  - cork with a noise bump;
  - items as image planes with pins;
  - each string is a curve between two pin empties, held by Hook modifiers at both ends;
  - 6–9 items at most.
- **Light:** low raking key to show the cork. Finish 0.1 / 0.3.
- **Move:** slide left to right with a slight push. Strings draw on in turn f30–140; the circle draws f140–160.
- **Pitfalls:** strings coming off their pins; too many items.

**Light table collage** (`light-table-evidence`)
- **Shows:** layered evidence (negatives, x-rays, transparencies). 5 s, 150 f.
- **Key still:** top-down on a glowing light table with overlapping negatives, a contact sheet, a loupe and a grease-pencil circle. Cool white from below, dark room.
- **Build:** the table top is an emission plane (1.5–3, no more). Films are image planes with alpha and slight transparency. The loupe is glass with the shadow-ray fix.
- **Light:** the table is the key, little else. Finish 0.3 / 0.3.
- **Move:** films slide in and settle one after another f0–90. The loupe slides over the key frame f90–130.
- **Pitfalls:** everything blown out.

**Figure with floating displays** (`detective-hud`)
- **Shows:** a detective, hacker or analyst surrounded by data. 6 s, 180 f.
- **Key still:** a silhouetted or hooded figure in a dark room. Translucent screens float at different depths showing maps, blurred faces and data columns. Cyan glow on the figure, haze, shallow focus.
- **Build:** the maker's figure or a silhouette. Panels are thin emissive slabs with generated UI, in front of **and** behind the figure, at three or more depths.
- **Light:** panels light the figure cyan; a warm rim from behind. Haze 0.02. Finish 0.35 / 0.3.
- **Move:** orbit 20° plus a push. Panels pop in staggered f10–60 and drift slightly; one panel swings to the front at f100.
- **Pitfalls:** panels as a flat overlay; diagonal wireframe on the face.

**Shattered-glass title** (`shattered-glass-title`)
- **Shows:** chapter and episode titles. 4 s, 120 f.
- **Key still:** a pane of glass bursting into shards before a dark backdrop. Behind it, a light serif title over a bold sans sub-line; shards catch rim light.
- **Build:**
  - fracture the pane into Voronoi cells of varied size (bkit fracture_mesh, or the Cell Fracture add-on if present);
  - rigid bodies baked to keys, or keyed outward drift;
  - the title sits behind.
- **Light:** strong rims to catch the shard edges. Finish 0.3 / 0.3.
- **Move:** intact f0–15. Shatters in slow motion f15–60. The title shows and pushes in 2 % to f120.
- **Pitfalls:** shards all the same size; shards covering the title on the hero frame.

## Maps and data

**Route on a map** (`route-map`, 3D version)
- **Shows:** journeys, trade routes, escapes. 6 s, 180 f.
- **Key still:** a vintage paper map on a desk. A red route from A to B with a small ship or plane at its head, serif place names, paper texture, warm light, focus at the head.
- **Build:**
  - the map image on a plane with a paper bump;
  - the route is a curve with `bevel_factor_end` keyed;
  - the icon rides the same curve (Follow Path), with its offset driven by **the same value** as the draw, so it never leads or lags.
- **Light:** soft warm key. Finish 0.15 / 0.3.
- **Move:** the camera tracks the head with a slight lag. The route draws f20–150; each label pops as the route reaches it.
- **Pitfalls:** the icon out of step with the line; labels in the wrong place.

**Bars rising** (`data-made-physical`)
- **Shows:** compared numbers. 5 s, 150 f.
- **Key still:** 3D bars on a dark glossy floor, muted palette with one accent bar, values on top in bold sans, a thin baseline and grid, soft reflections, haze.
- **Build:**
  - bevelled cubes with the origin at the bottom, scaled in Z by the data;
  - values are a baked count: one text object per shown value, stepping every 2 f.
- **Light:** an emissive rim on the accent bar. Finish 0.25 / 0.25.
- **Move:** bars rise one after another f10–90 with overshoot, numbers counting with them. The camera pushes 8 % and orbits 10°.
- **Pitfalls:** heights not computed from the data; numbers out of frame at the end.

**Line graph drawing** (no style yet)
- **Shows:** a trend over time. 5 s, 150 f.
- **Key still:** a glowing line drawing across a dark grid, a bright head, a soft area fill below, years along the bottom, one annotated spike.
- **Build:**
  - a POLY curve through the data points, smoothed, with a bevel for thickness and `bevel_factor_end` keyed;
  - the area fill is a mesh under the line, revealed by a keyed mask or scale.
- **Light:** line emission 5–10. Finish 0.4 / 0.25.
- **Move:** the line draws f15–120. The camera follows the head a little; the note pops as the head passes the spike.
- **Pitfalls:** a jagged line (more points, smoothing); labels colliding.

**Timeline rail** (`timeline-rail-3d`)
- **Shows:** a sequence of dates. 6 s, 180 f.
- **Key still:** a long glowing rail receding into depth, date markers with a small card above each, the camera low and close, dark, haze, bloom on markers.
- **Build:** the rail is a long thin emissive mesh, with markers at intervals. Cards have Copy Rotation from the camera.
- **Light:** the markers are the lights. Haze 0.015. Finish 0.35 / 0.3.
- **Move:** dolly along the rail. Each card pops as the camera arrives; dates flicker on. Give each card 1.5–2 s.
- **Pitfalls:** cards rushing past unread.

**People as numbers** (`crowd-statistic`)
- **Shows:** "1 in 5 people…". 5 s, 150 f.
- **Key still:** high three-quarter on a grid of simple matte figures on a pale floor, some lit in the accent, a big number above in bold sans, soft shadows.
- **Build:** one figure (a capsule body and a sphere head) instanced on a grid (Geometry Nodes Instance on Points, or linked duplicates). The accent material goes on the chosen subset, counted in code.
- **Light:** soft daylight. Finish 0.15 / 0.2.
- **Move:** figures pop in as a wave f0–60. The subset lights f70–100; the number pops at f100. The camera pulls back 10 %.
- **Pitfalls:** copies instead of instances (a slow file).

## Brand and type

**Logo sting** (`logo-sting`)
- **Shows:** the maker's own or an invented logo. 4 s, 120 f.
- **Key still:** the logo as a brushed-metal 3D emblem coming out of darkness, a light sweep across its bevel, haze behind, an accent rim.
- **Build:** import the SVG (`bpy.ops.import_curve.svg`), extrude 0.05–0.1, bevel. Brushed metal with noise roughness.
- **Light:** a moving strip light makes the sweep; an accent rim. Finish 0.3 / 0.35.
- **Move:** the logo comes out of the dark as the key fades up f0–40. Sweep f40–80. A tiny push of 2 %.
- **Pitfalls:** a company's logo that is not the maker's; SVG holes filled wrongly (check the curve fill mode).

**Kinetic quote** (`kinetic-quote-3d`)
- **Shows:** a quote or hook line, word by word. 5 s, 150 f.
- **Key still:** a short quote in large type with one key word in the accent, the words at slightly different depths in a dark hazy space, a light serif with a bold sans attribution.
- **Build:** one text object per word at slightly different depths (small offsets, so the line still reads). The key word in the accent with emission. The attribution in bold sans comes last.
- **Light:** soft key. Finish 0.3 / 0.3.
- **Move:** words pop on the voice timing, 5–8 f apart. The camera drifts so the depth shows.
- **Pitfalls:** depth that breaks the sentence; a quote given to a real person who never said it.

**Lower third over footage** (`lower-thirds`, 3D version)
- **Shows:** a name and role bar. 4 s, 120 f, transparent.
- **Build:** transparent film on. A thin bevelled slab, name in bold sans, role in a lighter sans, an accent stripe. No backdrop, haze or vignette (bloom 0.15, vignette 0).
- **Move:** the stripe wipes in f0–10, the bar slides f6–20, the text slides f12–26, then hold. The exit is the same steps reversed in the last 12 f.
- **Deliver:** PNGs with alpha, plus ProRes 4444 if asked (`guides/blender.md`, Special shots).
- **Pitfalls:** an MP4 (no alpha); text near the frame edge.

**Phone screen** (`phone-screen-3d`)
- **Shows:** an app or screen in a floating 3D phone. 5 s, 150 f.
- **Key still:** an unbranded phone floating at a slight angle in a soft gradient space, its screen showing the maker's screen, glossy edges catching light, a soft shadow below.
- **Build:** a bevelled rounded body. The screen is an emission plane (1.5–2.5) with the maker's screenshot or recording as a movie texture, plus glass with mild reflection.
- **Light:** strip rims. Finish 0.2 / 0.2.
- **Move:** the phone turns 15° and rises slightly. The screen scrolls (a UV offset) or plays.
- **Pitfalls:** a real brand's design or logo; a dark screen.

**Versus** (`versus-split-3d`)
- **Shows:** A against B. 5 s, 150 f.
- **Key still:** A on the left lit warm and B on the right lit cool, a glowing upright divider, "VS" in bold condensed type in the middle, one stat under each, a dark hazy backdrop.
- **Build:** two subjects of matched size on plinths, a glowing vertical divider, "VS" in bold condensed type, one stat under each.
- **Light:** warm key left, cool key right. Finish 0.3 / 0.3.
- **Move:** the divider draws f0–20. The sides slide in f15–45. VS slams in at f45 with overshoot. Stats count up f70–110.
- **Pitfalls:** one side heavier than the other (match the sizes); unreadable stats.

## Three-second widgets

**All widgets:**
- 3 s (90 f). Pop in with overshoot by f15, do one thing, shrink away in the last 8 f.
- Usually transparent so they sit over footage; otherwise a dark blurred backdrop.
- A plain medium sans, one accent, thin strokes, 2–3 layers at different depths. Finish 0.35 / 0.
- **A pack of widgets:**
  - build each in its own collection in one `.blend`;
  - for each widget, hide the others from the render and point the output at `frames/<widget>/`;
  - render and encode each, then join them only if asked.

**Fingerprint scan** (`ui-scan-widget`)
- **Build:** the print as concentric arcs with gaps (curves). The scan line is an emissive plane clipped to the card (parented, masked by a boolean or geometry). The ring is a curve circle with `bevel_factor_end` keyed.
- **Beats:** pop f0–15, scan f15–60 with the ring filling alongside, "SCANNING…" swaps to the result ("MATCH 98%") with a flash at f62, exit f82–90.
- **Pitfall:** the scan line spilling past the card.

**Radar** (no style yet)
- **Build:** a disc, rings and a crosshair over a dark stylised map. The sweep is an emissive wedge with a gradient alpha. Blips are emissive dots.
- **Beats:** the sweep turns 1.2 times f10–80. Each blip flashes when the sweep passes; work out its angle so it never lights early. Monospace coordinates change every 3 f.
- **Pitfalls:** blips lighting early; real military insignia.

**Six-digit code** (`code-entry-widget`)
- **Build:** six bevelled boxes and digit text objects centred both ways (`align_x` and `align_y` = `"CENTER"`). The active outline is a slightly larger box with emissive edges.
- **Beats:** digits at f15, 22, 29, 36, 43 and 50; all flash at f58; a check draws f60–72.
- **Pitfall:** digits off-centre in their boxes (set both alignments).

**Lock to unlock** (`lock-unlock-widget`)
- **Build:** body plus shackle (a curve or torus segment). Colour by keyed emission.
- **Beats:** shake f15–30, the shackle lifts f35–50, the colour shifts f40–55, the label ("ACCESS GRANTED") at f55.
- **Pitfall:** red and green as the only signal; change the icon too, for colour-blind viewers.

**Counter** (`counter-widget`)
- **Build:** bake the count. One text object per shown value, each shown only for its frames by keying `hide_render` and `hide_viewport` with constant interpolation. A thin bar fills in step.
- **Beats:** an ease-out count f10–70, then hold and exit.
- **Pitfall:** a frame-change script that works in the viewport and not in the background render.

## Worlds and metaphors

**City at night** (`night-city-aerial`)
- **Shows:** scale, "a city of millions". 6 s, 180 f.
- **Key still:** a dense city at night from high above, warm window grids, streets as threads of light, light fog between towers, one district glowing in the accent, the camera high and slowly sinking.
- **Build:**
  - blocks of varied size from a Geometry Nodes grid with random heights, or a script;
  - windows from a brick or Voronoi texture into emission, with 30–60 % lit at random;
  - streets as emissive lines.
- **Light:** a very low blue moon key; the windows do the work. Haze 0.01. Finish 0.4 / 0.3.
- **Move:** a slow descent with a forward drift. The accent district brightens f90–130.
- **Pitfalls:** every window lit; a visible repeat (vary the block sizes).

**Network of glowing nodes** (`neural-network-glow`)
- **Shows:** AI, networks, ideas spreading. 5 s, 150 f.
- **Key still:** a 3D network of glowing nodes joined by thin lines, pulses of light running along the lines, near nodes blurred by depth of field, dark hazy space.
- **Build:** points in layers or a cloud. Edges to the nearest neighbours as curves, at most 3–4 per node. Pulses are small emissive spheres on the curves (Follow Path, keyed offset).
- **Light:** emission only, at varied brightness. Finish 0.45 / 0.3.
- **Move:** the camera drifts through; pulses fire in waves.
- **Pitfalls:** too dense; everything equally bright.

**DNA helix** (`dna-helix-3d`)
- **Shows:** biology, "it's in your DNA". 6 s, 180 f.
- **Key still:** a glossy double helix turning in dark blue space, base pairs in four soft colours, depth of field, floating light specks.
- **Build:** two backbones as curves on a parametric **right-handed** helix. Base-pair cylinders join both strands, in four soft colours (Array plus Curve, or a script).
- **Light:** soft key, cool rim, floating particles. Finish 0.3 / 0.3.
- **Move:** the helix turns 90° while the camera tracks along it.
- **Pitfalls:** a left-handed twist (DNA is right-handed); pairs that miss a strand.

**Domino chain** (`domino-chain`)
- **Shows:** a chain reaction. 6 s, 180 f.
- **Key still:** a low view of a long curving line of dominoes falling one after another on a dark polished floor, the last one huge, warm key, shallow focus.
- **Build:**
  - dominoes along a curve (Array plus Curve, then apply), growing toward a huge last one;
  - a rigid-body sim **baked to keys** (Object > Rigid Body > Bake To Keyframes, a UI step; headless, step the frames in order and key each tile's `matrix_world`), or keyed rotations offset per tile.
- **Light:** warm low key, rims on the edges. Finish 0.2 / 0.3.
- **Move:** track along the fall. The last giant tile falls in slow motion.
- **Pitfall:** an unbaked sim that renders differently in the background.

**Money stacks** (`money-stacks`)
- **Shows:** wealth, cost, scale. 5 s, 150 f.
- **Key still:** tall stacks of invented banknotes on a dark marble table, one stack rising above the rest, warm overhead light, dust in the air.
- **Build:** one note mesh with a generated, invented banknote texture, instanced into stacks. Heights come from the maker's numbers; each note gets a slight random turn.
- **Light:** a warm spot overhead. Haze 0.015.
- **Move:** stacks grow from the table f10–90 (scale Z, origin at the base). The camera cranes up with the tallest.
- **Pitfalls:** real currency; an obvious repeat.

## Figures and story beats

**Figure adrift with a game menu** (`figure-adrift`)
- **Shows:** "game over", isolation. 6 s, 180 f.
- **Key still:** a lone astronaut drifting slowly in deep space with Earth's edge below, an old game menu floating beside them at another depth, cold rim light, faint stars.
- **Build:** the maker's astronaut, or a silhouette. The menu is emissive panels with pixel-font words ("GAME OVER", "CONTINUE? 9"), at a different depth from the figure.
- **Light:** a hard sun from one side, an Earth-glow fill. Finish 0.35 / 0.3.
- **Move:** the figure turns slowly and unevenly on two axes; the camera drifts. The menu flickers on at f40; the countdown digit changes every 30 f.

**Collectible card** (`collectible-card-reveal`)
- **Shows:** a person or item introduced as a card. 5 s, 150 f.
- **Key still:** a glossy card floating at an angle, a holographic foil sheen, original art of the subject, a name, stat lines and a rarity badge, a dark hazy backdrop, rim light along the edge.
- **Build:**
  - a thin bevelled slab with **both faces designed** (generated art, an invented frame, name, stats, rarity badge);
  - the foil is Layer Weight (Facing) into a rainbow colour ramp, mixed into the surface.
- **Light:** a moving rim. Finish 0.3 / 0.3.
- **Move:** spins in f0–40 and settles facing the camera, then a slow tilt shows the sheen f40–150.
- **Pitfalls:** a blank back; a real card brand's frame.

**Holo foil card, layered** (`collectible-card-reveal`, `trading-card`, `holographic-print`)
- **Shows:** a collectible card tilting in the hand, its art floating at different depths, a rainbow foil sweeping across it. 4 s, 96 f at 24 fps (120 f at 30).
- **Key still:** the card square-on, slightly tilted, a foil band across the art, a few cold sparkles, the edge catching gold.
- **Layers first:** four aligned PNGs of exactly the same size, at least 256 px: subject (real transparency), background, lineart (black lines on white), text (real transparency). Check them before building: at least 1 % of the subject and text pixels transparent and at least 0.1 % solid; the lineart's darkest value 80 or less and its brightest 230 or more.
- **Build:**
  - card body: a rounded rectangle 6.3 × 9.45 units, corner radius 0.20, thickness 0.045. Black metal edge (roughness 0.32), a thin gold ring (base colour 0.63, 0.37, 0.10, roughness 0.29), a dark navy back. Design the back; never leave it blank.
  - one shared parallax node group for every layer: take the UV, subtract 0.5, scale, add 0.5; add the object-space view vector with Z zeroed, times depth × 0.14 divided by the larger of |facing| and 0.35 (the floor stops the art sliding off at grazing angles). Subject scale 1.25 and depth 0.4, background depth −0.25, text depth 0, so it stays put and readable.
  - foil group: the view vector × 2.4 added to the UV, a Mapping turned 32°, a Wave texture (bands, scale 0.55, distortion 7, detail scale 1.5) multiplied by Noise (scale 94, detail 2) at 0.55, plus 0.12, into a ramp: magenta (0.7, 0.10, 0.34) at 0, gold (1, 0.68, 0.16) at 0.35, blue (0.10, 0.48, 1) at 0.68, white at 1. A second ramp from 0.76 to 0.94 makes the bright sweep mask.
  - subject: Principled, metallic 1, roughness 1, the foil overlaid at about 0.14 and the sweep as emission at about 0.10. Stronger and the face goes chrome.
  - lineart glow: the lineart thresholded (white at 0.06, black at 0.25), times the sweep mask, as a faint emission (about 0.006 of strength 40). Lines light up only where the foil passes.
  - sparkles: Voronoi distance-to-edge at scale 105 through a ramp from 0.012 to 0.04, gated by 4D Noise at scale 165 through a ramp from 0.70 to 0.79, with the Noise W keyed 0 to 2 over the loop so the flecks twinkle and the loop closes. Cold white (0.70, 0.88, 1), strength 5.
  - text: a plane in front at zero parallax with a small emission, kept inside a safe area (scale 1.12, offset −0.06, −0.085) so it never touches the edge.
  - pack the images into the .blend so it opens anywhere.
- **Light:** three disk area lights of about 1000, 800 and 380 W, sizes 9, 8 and 5. Dim navy world (0.045, 0.065, 0.10), strength 0.4. AgX Medium High Contrast. Fog Glow, high quality, threshold 1.5.
- **Camera:** orthographic, scale 11.25, square-on from 20 units away. 1080 × 1500 is the card's own shape; for a Short, set it in a 1080 × 1920 frame.
- **Move:** a pivot empty keyed (tilt X, roll Z) at frame 1 (−3°, −14°), 25 (2°, 0°), 49 (4°, 14°), 73 (−2°, 0°) and 96 back to (−3°, −14°). The seamless loop rules apply (`guides/blender.md`, Special shots).
- **Pitfalls:** text that drifts with the art (give it zero depth); foil so strong it hides the face; sparkles everywhere (keep the gate ramp narrow); a real card game's frame, logo or set symbol; mirrored text on the back.

**Lenticular flip card** (`lenticular-print`, `trading-card`)
- **Shows:** a card that changes from picture A to picture B as it tilts, fine ribs catching the light. 4 s, 96 f.
- **Key still:** the card at the half-way angle, both pictures faintly there, the ribs as thin highlights.
- **Pair first:** A and B the same size, longest side 2048 at most, fitted the same way (cover, or contain on a blurred copy of itself, blur radius = size / 40). Check they line up: edge maps at 64 × 96, Pearson correlation 0.25 or more is lined up, 0.15 to 0.25 is a strong change to check by eye, below 0.15 the subject drifts and the flip reads as a cut. A mean difference under 0.02 means the flip will not show.
- **Build:**
  - flip angle from the view vector: atan2 of view X over the larger of view Z and 0.05, in degrees, plus (u − 0.5) × sweep so the change runs across the card. p = |angle| / flip angle; the blend factor is a smoothstep around 0.5 ± softness, with a stripe term (lens × stripe × 0.5) so the change comes in thin bands.
  - starting values: flip 14°, softness 0.30, pitch 120 ribs across the card, stripe 0.35, sweep 6, refraction 0.3, ridge 0.5, depth 0.08. For a crisp showpiece: 18°, 0.22, 120, 0.22, 4, 0.3, 0.5, 0.03.
  - refraction: shift the UV by lens × refraction / pitch, so each rib bends the picture a little.
  - ghost dip: darken by up to 6 % in the middle of the change (1 − 0.06 × (1 − |2m − 1|)), as real lenticulars do.
  - ribs: a bump with height 1 − 4c² across each rib, strength min(1, 0.5 × ridge), distance 0.012, fed into the **Coat Normal only** (coat weight 0.3, roughness 0.12, IOR 1.5). The picture stays sharp; only the clear coat ripples. Face: metallic 0.15, roughness 0.38.
  - optional effects (foil, lines, particles) on their own planes a few millimetres in front (about −0.008, −0.017 and −0.027), each with a small coverage.
- **Light:** key about 520 W, fill 360 W, back 180 W, plus a 240 W light from the side to bring out the ribs. Cycles at about 48 samples, transparent bounces 32.
- **Camera:** perspective, 75 mm, 24 units away. Tilt the card to the larger of flip × 1.6 and 18°, keys at frames 1, 24, 48, 72 and 96, eased in and out. Test stills at frame 1 (one side), 24 (A) and 48 (the flip).
- **Pitfalls:** two pictures that do not line up (run the pair check first); stripes that shimmer (in a web viewer, fade them by their width on screen); a face cut in half by the change (keep an oval round the face out of the stripes); a tilt too small to reach B.

From holo-card-studio (MIT): the two card recipes above, rewritten in our own words.

**Puppet strings** (`puppet-master-hand`)
- **Shows:** control, "who pulls the strings". 6 s, 180 f.
- **Build:** a **supplied** hand model, or a silhouette, holding a wooden control bar. Strings are curves hooked at both ends (bar and subject). A callout follows the subject through an empty.
- **Light:** hard top light. Haze 0.02.
- **Move:** the bar tilts, the strings follow, the subject jerks slightly, and the callout follows.

**Miniature room** (`miniature-room-cutaway`)
- **Shows:** "inside the life of…". 6 s, 180 f.
- **Key still:** a tilt-shift view of a cut-away miniature room on a pedestal: tiny furniture, a warm lamp inside, window glow, books and a mug, very shallow focus, a soft studio backdrop.
- **Build:** a room box missing one wall and the ceiling, on a pedestal, full of small props (books, a mug). f/1.4 at a short focus distance.
- **Light:** an interior practical plus a soft outside key. Finish 0.25 / 0.3.
- **Move:** a slow 30° orbit. The lamp flickers on at f20.
- **Pitfalls:** weak depth of field (the miniature look comes from it); an empty room.

**Tiny figures in a huge set** (`giant-set-tiny-figures`)
- **Shows:** scale, being lost. 6 s, 180 f.
- **Build:** the set from instanced modules. Figures are decimated simple models with spot lights parented as torches.
- **Light:** a dim cold ambience with warm torch pools. Haze 0.02 so the beams show.
- **Move:** crane up and back. Figures stand and look around (never walk), offset in time. The beams sweep with jitter; the light leads and the body follows.

## Small story shots

Six seconds each, one thing that breaks a pattern. The method, the four kinds and the mechanism tools are in `guides/blender.md`, Small story shots. Frame numbers are at 24 fps with 30 fps in brackets where the shot names frames; every other shot is 6 s (144 f at 24 fps, 180 f at 30). Every line ends with the shot's Check.

**A product doing one thing**
- **The missing can.** Glass-front fridge, two rows of six plain cans with rims and tabs, back wall pale mint, framed square-on, one empty slot at the right. From 1 s to 4 s the nearest can slides into the gap, one at a time; at 5 s a red can rises into the last hole; hold. Check: after every slide there is exactly one gap.
- **A zip changes the season.** Macro of a navy zip on fabric; teeth as two offset rows of linked copies. A brass pull runs down; above it, shape keys part the edges to show orange lining with a sun. The teeth below stay shut; a thin highlight follows the pull. Check: the opening grows only behind the pull and stops where it stops.
- **Foam memory.** One ear pad (a flattened torus, dark fabric) and a rounded silicone probe. For 2 s the probe presses one side; a keyed shape key dents only the contact patch. The probe lifts fast, the dent returns slowly; side light makes the dent a moving crescent of shadow. Check: at the deepest point the probe touches and never passes through.
- **Three clicks.** A cream radio face, a ridged red knob, 3 black ticks, 1 white notch, 85 mm. Three clicks with short holds, each overshooting 2 degrees; a small amber light comes on at the last. The housing does not move. Check: at each stop the notch points at the right tick.
- **Magnetic lid.** Matte plum box, separate lid, four small inset silver discs. The lid floats a few centimetres up, slightly twisted; it turns into line, pauses, drops the last distance in 4 frames (5 at 30 fps), one small rebound. Low three-quarter view, a long white reflection across the seam. Check: on the last frame the seam is even on every visible side.
- **The torn seal.** Kraft carton, a blue paper band over the word OPEN. The loose tab is a rig of 6 short segments; its free end curls toward the lens as the peel line crosses the word. Orthographic close-up; the strip ends resting beside the box. Check: halfway through, part of the word is still covered.
- **Pocket umbrella.** 8 ribs round a shaft, one triangular panel per pair, each panel with folded and open shape keys. The runner rises and the ribs go from near-vertical to a shallow angle. Shot from below: a dark sliver grows into alternating lemon and cream wedges that fill the frame. Check: fully open, neighbouring panels meet edge to edge.
- **The last pump.** Side view of a blue soap pump on a warm tile shelf. The plunger goes down, a drop grows at the nozzle, breaks off at full size and falls into a shallow dish; on contact it is swapped for a flat oval with a short streak above it (an exclamation mark). The plunger returns slowly. Check: the drop leaves the nozzle before it appears in the dish.
- **Reversible sequins.** A fabric patch with a 12 by 8 grid of linked discs, teal on one face and silver on the other. A rounded brush crosses left to right; each column flips on its own horizontal axis as the brush passes (fixed geometry, staggered keys). It ends with grazing light on the silver. Check: mid-sweep shows two colour areas and one narrow band where they meet.
- **Lens cap eclipse.** A ribbed black cap with an embossed ring, upright on a studio sweep. It rolls across a diagonal stripe of light, its turn matched to the distance travelled; it slows, wobbles on its rim and settles face up. The camera stays near the floor until a last tilt shows the ring. Check: the rim touches the floor the whole roll.

**A miniature gag (pattern, pause, payoff)**
- **One desk too many.** A toy office: 6 desks, a door, a yellow tile aisle, seen from high at a slight angle. The desks slide into place one by one; the last drifts across the aisle; a small wheeled chair rolls down the path and stops against it. Hold on the gap it needed. Check: at phone size the blocked path reads with no label.
- **The slowest checkout.** Two lanes with different belt colours, capsule shoppers: 2 in the near lane, 6 in the far one. The far lane clears in three quick pairs; as the last near shopper steps forward, the near cashier lifts a CLOSED sign. Wide enough for both lanes. Check: count at each exit; nobody vanishes while still in line.
- **The empty lift.** A lift alcove with two sliding doors, a side corridor, a blue coat and a yellow coat, camera locked on the doors. Blue leaves the lift and exits left, the doors close, yellow arrives from the right a few frames too late; the finger reaches the button as the floor number ticks up. Hold on the finger. Check: during the miss, both door edges and the waiting figure are in frame.
- **The last seat.** Three stepped rows of five red seats, the middle seat of the middle row teal, each cushion parented to a hinge at its back edge. All down to frame 24 (30); the red ones fold up in a short stagger; teal stays down to 88 (110), snaps up, overshoots once and settles by 115 (144); end 144 (180). Fixed high three-quarter camera. Check: at frame 72 (90) only the teal cushion is down.
- **Wrong suitcase.** A straight stretch of carousel, its return hidden behind a wall, two navy cases, one with a small yellow tag. A mitten hand takes the untagged case, puts it back, takes the tagged one. Lens at belt height; the foreground kept for the tag swinging in. Check: frame by frame, the tag stays on the same case.
- **A table for one.** Start close on a plate as a knife and fork slide in; pull back past 6 identical settings and a tall vase to the last place, where a wind-up toy mouse (ellipsoids and a brass key) climbs a book used as a step; the key turns as it stops at its plate. Check: the last plate and the mouse share the frame long enough for the size joke.
- **Five more minutes.** Nightstand, digital clock with a red face, pillow edge, a cut-out hand with three finger joints. The hand reaches and the clock steps sideways; again, faster; then pull back to show its tiny wheels. Level horizon. Check: the wheels stay hidden until the pull back.
- **The plant gets the window.** A window, desk, small potted plant, 3 boxes. A bright rectangle of sun travels across the desk; the plant slides after it, and each box moves only when touched. It ends with the plant in the last sun and the boxes stacked at the far end. Shot from the window side so the shadows show the motion. Check: the pot stays on the desk all the way.
- **The tiny stagehand.** A tiny jointed figure between a small hard lamp and a cream backstage curtain, holding a square prop that throws a bold shadow. Open on the moving shadow; track sideways to show the worker lifting the prop near the lamp. A simple frame round the curtain gives the scale. Check: the shadow moves the same way as the prop.
- **The stubborn stamp.** Mailroom counter, kraft parcel, a stamp with a bright wooden handle. A gloved hand presses and lifts its fingers, but the stamp stays planted; on the second try a slight tilt shows parcel and stamp rising together (one object from contact on). Check: exactly one ink mark when the stamp finally comes free.

**How something moves**
- **Off-centre wheel.** A flat plywood disc on an off-centre axle; a flat follower plate resting on top with a striped flag; front orthographic camera. One full turn in 4 s; the plate height = the disc centre's height + its radius; a fixed pencil mark at the flag's top point. Check: the follower touches the disc all the way round, and the flag reaches the mark once.
- **A drawer catches itself.** A cabinet with one side cut away, a coloured catch inside, a matching pin on the drawer. One quick push most of the way; as the pin meets the catch, both ease through the last stretch together. Camera level with the runner; replay the last stretch once in close-up. Check: the catch starts moving on the frame the pin reaches it.
- **One belt, two speeds.** Two pulleys and a tight belt, the big one exactly twice the radius, a painted dot on each rim, camera square to the faces. The small one turns twice while the big one turns once, same direction; the belt outline stays steady. Check: at half time the small dot is back at the top and the big dot is at the bottom.
- **Where the tape goes.** A clear cassette shell, two spools, the tape a dark ribbon round fixed lower guide posts. A short white stripe runs along the bottom stretch left to right; the left pack shrinks a little and the right grows; the stripe ends inside the right pack. Check: the stripe follows the tape round the guides and never cuts through a post.
- **A toggle snaps shut.** A small case: hinged lid, fixed base plate, two-link latch, seen from the side. The loop seats on the lid's hook, then the handle rotates down; empties at the hinge pivots, loop ends pinned to the moving anchors. Ends with the handle flat and a thin shadow under its lip. Check: the loop stays on the hook while the handle closes.
- **The sharpener bin.** A desk sharpener side-on, one pencil, a clear removable bin. The pencil turns slowly; inside the bin a tapered wood-coloured spiral grows (curve bevel factor); at the end a finished curl drops and tips into the tray. Moving parts big enough for a phone. Check: the shaving starts at the pencil and the curl lands in the bin.
- **A ruler becomes a bridge.** 4 equal wooden slats, round brass pins at alternating ends, folded at the left edge of a gap. Each slat is parented to the hinge before it; they unfold in turn until the tip rests on the far ledge. From above with a slight tilt so the layers show. Check: no hinge slides along a slat; the tip rests on the far ledge.
- **The paper punch.** A cutaway punch with two aligned pins. A blue card slides to the stop, the lever comes down, both pins move together; while they cover the spots, swap in a pre-cut card; two blue discs drop into a tray; the pins lift; the card slides toward the lens. Check: the discs match the holes in size, place and colour.
- **Roll up the blind.** A window, a top roller, a hanging blind with one bright horizontal stripe. The bottom rail rises; a moving texture offset with a fixed clip edge at the roller lifts the stripe with the rail until it vanishes; the visible end cap turns as it winds. Daylight shows below the rail. Check: the stripe stays the same height above the rail until it reaches the roller.
- **The self-inking stamp.** An open-sided housing, a rectangular pad face-up against an ink pad at the top. It comes down while turning half a turn and presses flat on a blank card; a one-word print appears under the pad during contact; it lifts and goes back. Check: the word faces the reader and appears only after contact.

**Numbers you can see** (count the objects in code; the screen and the objects must agree)
- **Find the middle.** 5 numbered tiles, 12, 3, 19, 7, 4, laid out in that order on a dark table, overhead camera. They move into ascending order along staggered lanes so none overlap; the middle tile rises, turns coral, and the label "median" appears. Check: the final order is 3, 4, 7, 12, 19 and only 7 is raised.
- **Same average, different days.** Two rows of 5 trays, overhead, locked. Row A has 2 blocks in each; row B has 0, 0, 0, 0, 10. The rows are labelled A and B, the columns Mon to Fri; "2 per day" appears beside both rows at once. Check: each row holds exactly 10 blocks over 5 days.
- **Three of twenty.** A facade of 4 rows of 5 equal windows, square-on. 3 windows light in turn while 17 stay dark; the camera eases back to show the whole building; "3 / 20 = 15%" appears under it; hold 1 s. Check: exactly 3 windows are lit while the figure shows.
- **An order joins the line.** Overhead till and a narrow lane, 3 numbered baskets waiting. One goes through and out; two join at the back; small gaps between baskets at rest. A "waiting" counter changes only when a basket crosses a marked entry or service line. Check: the count runs 3, 2, 3, 4.
- **The empty reading.** 6 standing cards for hours 1 to 6 with values 18, 19, 21, missing, 20, 19 degrees; coloured columns behind the cards that have values; hour 4 has no column and a small grey dash. A thin light sweeps across all six. Check: hour 4 has a dash and no column, so it cannot read as zero.
- **Every second box.** 8 numbered boxes on a slow belt, camera slightly down, a fixed scanner over the lane. Each even box turns its side tag teal as it passes; odd tags stay cream; pull back to all 8 and "4 of 8 sampled". Check: only boxes 2, 4, 6 and 8 are teal.
- **Two clocks, one race.** Two parallel lanes with the same start and finish, overhead. Two parcels leave together at frame 1 (time zero); the top one stops at frame 49 (61 at 30 fps), the bottom at 97 (121); a small timer above each finish freezes on arrival. Check: the timers read 2 s and 4 s and both parcels stop at the same line.
- **What fits in the crate?** A shallow open crate with a 3 by 2 grid, 8 equal cubes beside it. 6 are lifted in one at a time; the 2 extras come up to the outside edge; overhead, low sides; "6 packed / 2 left". Check: all six filled cells can be counted one by one.
- **Double it twice.** One teal block centred; on the first beat it doubles and the pair separate; on the second both double into a square of 4. The original keeps a small white dot; a count under the table changes on each beat. Check: the count reads 1, 2, 4 and the dot stays on one block.
- **Follow one order.** One parcel crosses three stations, Pick, Pack and Wait, with a timeline strip underneath: Pick 1 s, Pack 2 s, Wait 3 s, coloured like the stations, filling at a constant rate. Show the full strip at the end. Check: the segments are 1:2:3 and match where the parcel is.

**Places and transitions**
- **A street in a puddle.** Shallow puddle on a dark pavement, a bright striped awning above. Start low with the stripes filling the frame; tilt up past the real kerb to the awning; Cycles reflections, the real awning placed so it reflects into the lens; one soft ripple near half time. Check: the reflection shows the same number and order of stripes as the real awning.
- **Receipt to skyline.** A long receipt with a barcode of 12 unequal bars filling the frame; in a second scene, 12 rectangular buildings placed at those exact screen positions, each as wide as its bar. Cut as a passing shadow darkens the page, then pull back to the street. Check: overlaid, the left and right edges of each bar line up with its building.
- **The room behind the mug.** A chunky mug near the lens, a breakfast table behind. Slide sideways until the mug fills the frame; swap the set to a late-night desk, keeping the mug, lens and move; keep sliding to show the same mug by a keyboard. Check: at the swap the mug covers every edge of the image.
- **Blue hour in six seconds.** A small apartment block, each window its own material, camera locked across the street. The sky fades from dusty blue to midnight while windows go off in uneven clusters; one warm kitchen window stays lit, and in the last second a small figure crosses behind its curtain. Check: after the last switch-off only one window gives light.
- **The long way home.** A map of three joined panels, each with a painted road; the middle one flat, the outer two unfolding from shallow folds and lying flat before the bike reaches either seam. One overhead camera follows the cyclist with a gentle pan from panel one to three. Check: the tyres cross both seams while the panels near them are flat.
- **A suitcase opens onto the beach.** A hinged case with a diorama in the lower shell: gently sloped sand, a narrow moving foam curve at the shore. Start on the shut lid, open it, push toward the tiny beach umbrella; the foam comes in once after the lid stops. Check: water and foam stay inside the shell even close up.
- **Through the laundromat.** A washer's round rim, square-on, blue cloth turning inside. Match it to a round train-door window in a second set and cut when the blue fills the glass; the blue carries on as a wall passing outside the train; pull back to the handle and carriage. Check: both rims have the same screen centre and diameter on the cut frames.
- **One room, two sizes.** A simple studio flat: door, chair, floor tiles. Start at chair height so it reads full size; pull back through an open wall to show it is a tabletop model; a pencil beside it for scale, out of the first frame. Check: the pencil and the model's edge appear only after the camera clears the wall.
- **The corner shop wakes up.** A shallow shop diorama: roller shutter, hanging sign, crate of oranges, camera just above the pavement. The shutter rises first, the sign turns from Closed to Open second, the crate slides out third; end on the open door with warm light spilling out. Check: each action finishes before the next starts, and Open faces the lens at the end.
- **Postcard parallax.** A beach postcard from flat coloured meshes at three depths (a railing in front, a row of beach huts, a far hill), perspective camera. Start exactly head-on so it reads as a flat print; truck right just far enough to show the depth; come back to the exact start. Check: the railing shifts more than the hill, and the first and last frames match.
- **One circle, three worlds.** Three sets, coffee on a table, a bike against tile, a moon over roofs, each with its own camera; the cup rim, wheel rim and moon share one screen centre and diameter. Cut at 2 s and 4 s (frames 48/49 and 96/97 at 24 fps; 60/61 and 120/121 at 30). One small motion in each: steam, a highlight passing over a spoke, a drifting cloud. Check: overlaid at both cuts, the circles line up with no jump.

## Mood passes

Apply a mood after the set is lit and before the weather. A rainy night goes in this order: night light and fog (visibility 200 to 500 m), rain, wet surfaces and puddles, then lightning. Wet surfaces reflect every practical; that is what sells it. Numbers for fog, rain and lightning: `guides/blender.md`, Making it look filmed and Weather and atmosphere shots.

- **Neon night** (`cyberpunk`, `neon-sign-light`). Moonless; a magenta and cyan rim pair; fog at 150 m visibility hugging 10 m height; a magenta city glow. Grade AgX - Punchy, bloom 0.6, saturation 1.1. Wet streets are half the look (wetness 0.7, puddles 0.5). Neon signs at emission 10 to 30, their spill on a light linked to the street. Check: every sign shows in a puddle.
- **Neon city dressing** (`cyberpunk`, `cyberpunk-neon`, `night-city-aerial`). The look is in the clutter. Sagging cables between poles and buildings: 2 cm thick, sag about 0.12 m plus 2.5 to 5 % of the span. Rooftop AC units and water tanks; a glowing vending machine; shop shutters; red paper lanterns. Litter at true size: cigarette butts 17 cm, wet newspaper 55 cm, cups 15 cm, receipts 17 cm, petals near trees. Layers of depth across the frame: an elevated rail at 14 m and an expressway at 22 m, with far towers 150 to 520 m tall in a ring 450 m to 1.5 km out, windows only partly lit. Traffic signals on a 30 s cycle (green 14 s, amber 3 s), cars braking for the car ahead, never all moving at once. (From cybercity, no licence stated, so ideas only.)
- **Horror** (`horror-low-key`, `fog-light`). Night; a low moon at 12° in a sickly cyan; fog at 35 m visibility hugging the ground (1.5 m). Grade AgX - High Contrast, saturation 0.55. One motivated source, such as a bulb whose strength is keyed with noise, within the three-flashes-a-second rule. Fog between the lens and the subject, the threat in silhouette. Check: one light source you can name.
- **Underwater** (`underwater-sun-rays`). Sun at 70° through the surface; an even teal volume at 30 m visibility (8 m when murky), anisotropy 0.85. Grade AgX - Base Contrast, saturation 0.9. Fake caustics: an animated Voronoi driven by the frame, added as brightness on the floor or on a gobo in front of a spot. Floating dust and a blurred background. Check: the caustics move and the far wall fades to teal.
- **Desert.** Sun at 45°, warm haze at 3 km, sand albedo 0.4 to 0.6 (sRGB). Grade AgX - Medium High Contrast with a warm white point. Heat shimmer: a Displace node in the compositor driven by small animated noise. Check: the shimmer sits only over hot ground, low in the frame.
- **Grade order** (5.x compositor; options are input sockets): Render Layers, Glare (Bloom or Fog Glow, threshold 1), Color Balance (white point), Hue/Saturation, optionally Lens Distortion dispersion 0.01 to 0.03, Group Output.
- **Pitfalls:** below the horizon the sky texture draws a dark ground: extend the ground or keep the horizon out of frame. Judge every mood on a render, not the viewport.

Mood passes checked against EL4CTEO/blender-skills (MIT, v1.2.0), rewritten in our own words.

## Story-Short formats

Narrated Shorts of 30 to 90 s with many cuts. **All six** follow the normal Odysseus road: script and beat sheet approved before any build, the voice tool asked, word timings, shot list (frame = round(time × 30)), one `.blend` with markers bound to cameras, 1080x1920, draft stills on 4–6 frames, captions, mix at −14 LUFS, contact sheet, audit (`guides/blender.md`, A whole Short in Blender). Additions:
- **Numbers twice.** Write each spoken number in caption form ("11:58 PM") and in spoken form ("eleven fifty-eight P M") for the voice (`guides/script.md`).
- **On the contact sheet**, also look for a cut that lands mid-word and any word spelt wrong.
- **Deliver** with a title that hides the ending and a first comment.
- **Every pitch is the maker's own story**, never a remake of an existing video.

### Block-town story

Blocky-avatar Shorts; nearest style `block-avatar-world`.
- **Look:** an invented town of plain parts in saturated flat colours, like a recorded block game, with no game logos, faces or assets.
- **Characters:**
  - bevelled cubes, bevel 0.04: head 1×1×1, torso 2×2×1, each limb 1×2×1;
  - faces are flat black shapes just in front of the head (flattened sphere eyes, a curve mouth);
  - an expression change swaps face sets by keying `hide_render` (constant).
- **Set:** two-tone noisy grass #3D8C21 → #4FA32B. Sky #B8D9FF at the horizon to #3378F7 overhead. Warm sun at 3–4, about 42° up.
- **Render:** EEVEE, Standard view, no motion blur, no depth of field.
- **Voice:** a kid in first person, fast (about 210 words a minute), saying sound words aloud ("Pop!").
- **Captions:**
  - one word at a time in Title Case, no full stops;
  - a heavy geometric sans at about 104 px, white, a 13 px black outline and a soft shadow;
  - key nouns red #EC1C24 (ASS colours are written BGR: `&H241CEC&`);
  - centred at 64 % of the height (y ≈ 1229), each word popping from 118 % to 100 % in 90 ms.
- **Shape** (30–60 s, cuts every 0.6–2.5 s, median about 1.2 s):
  1. The town's rule in one line ("In this town, if you ___, you ___") over someone already paying for it.
  2. Two or three quick examples.
  3. "Me? I'm the ___", with the narrator snapping into a pose on his word.
  4. The incident in three fast shots, the consequence landing on its word with a white puff.
  5. Three escalating cuts.
  6. At 60–70 %, a reveal of a new place or crowd in one slow slide.
  7. Music drops for 1–2 s while one sound lands.
  8. The twist, then a last line that loops back to the first.
- **Motion:** a block walk swings the limbs ±35°, snappy, with a body bob. Arrivals get a white poof (small emissive spheres scaling out).
- **Night or horror version:**
  - sky #212B54 → #060917, a cold moon, warm practicals (streetlamps, windows #FCC773) doing the real lighting;
  - the threat is one very tall, thin, matte-black figure with a glowing white face of your own design;
  - a deep, serious third-person narrator, no sound words.

### Voxel drama

Dialogue Shorts; nearest styles `voxel` and `minecraft`.
- **Look:**
  - 1 m cubes with 16×16 textures made in code (grass, dirt, stone, planks, leaves, water, ore), Closest sampling (`guides/blender.md`);
  - invented skins, each character owning one colour (purple, orange, pink) for borders, a headset and caption key words;
  - sky RGB 178,214,255 → 96,156,245, flat white box clouds, a warm sun;
  - EEVEE, Standard view, no blur or depth of field.
- **Voice:** dialogue only, one voice per character, no narrator.
- **Captions:** one word at a time, UPPERCASE, heavy sans at 96 px, white with a 12 px black outline, key words in the speaker's colour.
- **Shape** (25–60 s, cuts every 0.7–2.3 s):
  1. The mean character is already in danger and screams for help.
  2. Helper 1 arrives (low angle) and hints at what he did.
  3. A **flashback** (sepia grade and a tag) in a new place: he does the mean thing, with a big physical payoff.
  4. Back to now, and helper 1 leaves.
  5. Repeat with helpers 2–3.
  6. A last-second twist, ending on a line that asks the viewer to choose.
- **Split screen (optional):**
  - top 640 px: the speaker's talking avatar in a dark gaming room, bordered in their colour;
  - bottom 1080×1280: the action;
  - two cameras into two frame folders, joined with ffmpeg `vstack`.

### 2.5D cartoon story

Flat characters in a 3D toon world.
- **Look:** flat 2D people (white round heads, dot eyes, simple bodies, a dark ink outline) acting in lit, dressed 3D toon sets. One camera that **travels** rather than cuts.
- **Sets:**
  - one connected world per story, built from boxes, cylinders and extrusions;
  - EEVEE toon ramp and Solidify outline as in `guides/blender.md` (outline thickness −0.03, colour #2a2230);
  - every corner dressed, with clutter instanced.
- **Characters:**
  - flat cut-outs: curve shapes filled on both sides with an emission material, or drawn image planes;
  - parented part by part (head, torso, arms, legs) to an empty "rig" to pose and walk;
  - a Locked Track constraint on Z keeps each one turned to the camera's side;
  - not Grease Pencil (the API changed in 4.3).
- **Render:** Standard view, warm sun plus soft sky fill.
- **Voice:** one warm, conversational storyteller at 165–180 words a minute.
- **Captions:** 1–2 words, bold rounded sans, white with a dark outline, lower third.
- **Story:** true and little known. Someone does something that looks ridiculous; someone mocks them; the reveal flips who was smart (a trick, a loophole, revenge). The hook is one sentence, never "once upon a time", never a year as the first word.
- **Shape** (45–75 s): hook over the "ridiculous" act → who they are (5 s) → the mocker and the stakes → the plan in motion (the camera travels between places) → the reveal → the consequence → a last line that recasts the first.
- **Camera:**
  - push in on the word that matters;
  - travel to the next place instead of cutting;
  - never pass through a wall or a head; draft-still every travel.

### Documentary cutaway explainer

- **Look:** 6–12 shots from this page (x-rays, callouts, maps, charts, titles) sharing one palette and finish. 16:9 4K for YouTube, or 1080x1920 for Shorts with each shot recomposed.
- **Voice:** a calm, confident documentary narrator.
- **Captions:** none burned in on 16:9; for Shorts, 2–3 clean words in the lower third.
- **Shape** (45–90 s): a cold-open hero shot with the hook question → 3–5 "what's inside, how it works" shots, each answering one sub-question → the surprising fact (the shot that earns the share) → back to the hero shot, now understood → end line.
- **Build:** each shot is its own collection and camera in one `.blend`, sharing materials and light. Render each range separately, then join to the voice.

### Map story

Nearest styles `map-led` and `route-map`.
- **Look:**
  - a vintage paper map for wide views: ocean #A9C2C4, land #ECE2CA, muted pastel regions, dashed borders, serif labels;
  - terrain (Terrain flyover above) for close-ups;
  - a red marker #D9291D that draws on and "boils": redraw its wobble every 3–4 frames;
  - physical paper callouts: cream tags with tape, torn strips with a highlighter swipe, a rubber stamp.
- **Voice:** curious, fast documentary, about 175 words a minute.
- **Captions:** none word by word; the information lives on the paper tags.
- **Shape** (30–45 s, **one continuous camera, no hard cuts**):
  1. Open tight on the place with the hook ("From this ___, you can ___") while a marker circle draws on the key word.
  2. Pull out to the map as tags slap on to name places.
  3. The route or border draws.
  4. The surprising consequence.
  5. Push back in to the start point, which now means something new.
- **Data:** shapes and coastlines come from the maker's data or a cited public-domain source. Check every fact before the script.

### Pop-up paper diorama

From papercraft (MIT). Its Blender notes are marked untested by its author; prove them on one test card first.

Nearest styles `pop-up-book-explainer`, `papercraft-render`, `handcrafted-miniature-world-tilt-shift-diorama`.
- **Cards:** curves or meshes from cut outlines, Solidify at 1.5 to 3 % of the hero's height, the rim on its own material slot, darker than the face. Origin on the fold line, so each card turns on its crease.
- **Material:** Principled BSDF, Roughness 1, Specular IOR Level 0, Sheen 0. A little translucency (0.1 to 0.3, warm by day, weak and cool at night) for back-lit glow. The print and the cut edge (thin dark line, pale highlight on the lit side only) are painted into the face texture.
- **Light:** an Area key about a quarter of the scene's size, 45 to 65 degrees off the camera axis and 45 to 55 degrees up, and a warm frontal fill at a quarter to a third of it. Shadows take the world's colour, never grey.
- **Lens:** 35 to 48 mm on the default 36 mm sensor at 16:9 (24 to 32 degrees vertical), 40 to 55 degrees down, the ground past every edge. Depth of field at a low f-stop on the subject; for a stronger tilt-shift band, a compositor Defocus node driven by a gradient mask mixed with Z.
- **Motion:** keyframe each pivot's X rotation. Rise upright on frame 6 or 7, peak on frame 7, first dip on frame 9 or 10, still by frame 25 or 26 at 24 fps (frame 8, 8 or 9, and 31 or 32 at 30 fps). Fall: first contact on frame 14 (small) to 17 (large), still by frame 18 to 21. Wind sway from an F-curve noise modifier, 0.5 to 2.5 degrees.
- **Grade:** AgX (or Filmic) Medium Low Contrast, then the mood's white-balance tint, a warm vignette (0.03 by day to 0.12 at night) and about 1 % grain.
- **Shape:** as in `guides/tools/papercraft.md` "Films with it": flat print, ink-in, rises, idle life; reveal once; one committed move per shot.

### Stickman survival series ("Day 1")

- **Look:**
  - real 3D low-poly sets with real light and shadow; mood comes from one warm practical, one cold fill and one strong accent (a door gap, a screen, a siren);
  - the stickman is flat: a light body, a thick dark outline, round strokes, dot eyes, no mouth, and one mark (a scar, a cap, a colour) so callbacks read;
  - he is built from round-capped curves parented to an empty rig.
- **Overlay** (ffmpeg, or text on a plane parented to the camera):
  - a monospace HUD top left with DAY and a clock that moves forward;
  - chunky 1–3 word captions with accent key words;
  - a tilted rule sticker with a big condensed title;
  - phone screens drawn flat.
- **Render:** Cycles at 32–48 samples for the shadows, or EEVEE for speed.
- **Voice:** second person, tense, about 170 words a minute.
- **Shape** (60–90 s, a new shot every 1.5–3 s):
  1. "Imagine you…" with a time stamp in the first 3 s.
  2. Three or four RULES, each paid off on screen.
  3. The threat escalates, mostly shown, not told; scary parts through a door, window, phone or peephole.
  4. A twist that makes one rule impossible.
  5. A two-choice ending ("DO YOU OPEN IT?", a green and a red option, both bad).
  6. "COMMENT BELOW" plus "FOLLOW FOR DAY 2".
- **Series:** change the setting each episode (apartment, subway, school at night, hospital, cabin, motel).
