# Lighting guide

How to light a picture or a film, from the first decision to the last check. Names in `code` are styles in this library. Print one with `node scripts/find.mjs --prompt <slug>`, or put its light on another style with `--mix`.

<!-- contents -->
**Contents:** The eight decisions · Seven rules · Direction and what it says · Contrast table · Colour of real light · Hard, soft and the tool that does it · Pick by feeling · Pick by job · Product lighting, measured (Blender area lights) · Light across a whole film · Keeping shots consistent · Writing light for an AI model · Light for signature shots · Light numbers for 3D shots · Light rigs in code (three.js), measured · Free ways to make light · Check before you accept · Common faults
<!-- /contents -->

## The eight decisions

Decide these in order. Write the answers down once and repeat them word for word in every shot of the scene.

1. **Feeling.** One word for what the viewer must feel. If the light does not serve the word, change the light.
2. **Source.** What in this world makes the light: sun, window, lamp, screen, fire? Name a real thing. "Moody" is not a source.
3. **Direction.** Where it comes from, as seen from the camera: front, three-quarter, side, back, above, below.
4. **Quality.** Hard or soft. A source that is small or far away is hard. A source that is large or close is soft.
5. **Contrast.** How much darker the shadow side is (see the ratio table).
6. **Colour.** The colour of the key, and the colour of the shadows.
7. **Where it falls.** What is lit, what is dark, and what the brightest spot is. The eye goes there first.
8. **Change.** What the light does during the shot or over the film. Often nothing. If it changes, it changes on a story beat.

## Seven rules

- **Light from a reason.** If a lamp is in the picture, the light must look as if it comes from that lamp.
- **One key.** Two equal keys give two nose shadows and no shape.
- **Light the far side of the face.** When the key comes from the side away from the camera, the shadow faces us and the face looks round. See `upstage-key` and `short-lighting`.
- **Separate by tone.** Light against dark, dark against light. See `checkerboard-lighting`.
- **Take light away.** Dark is made, not left over. See `negative-fill` and `flagged-light`.
- **Eyes last.** Check for one small reflection in each eye, unless you hide the eyes on purpose. See `catchlight-eye-light`.
- **Skin is the anchor.** Keep skin believable for that person, dark or light, then push the colour of the place.

## Direction and what it says

| From | Looks like | Says | Try |
|---|---|---|---|
| Front | Few shadows, flat | Open, young, comic, plain | `flat-front-light` |
| Three-quarter front | Round, clear | Normal, trustworthy | `loop-lighting` |
| Side | Half and half | Conflict, secrets, strength | `split-lighting` |
| Three-quarter back | Shadow toward us, bright edge | Cinema, depth, thought | `three-quarter-back-key` |
| Back | Edges and shapes | Mystery, romance, arrival | `double-rim-light` |
| Above | Hidden eyes | Power, pressure, tiredness | `top-light` |
| Below | Upside-down face | Fear, fire, screens | `underlight` |

## Contrast table

Ratio here means the lit side compared with the shadow side of a face. One stop is double.

| Ratio | Stops | Use for | Style |
|---|---|---|---|
| 1 to 1 | 0 | Sitcom, catalogue, beauty | `flat-sitcom-lighting` |
| 2 to 1 | 1 | News, comedy, corporate | `ratio-2-to-1` |
| 4 to 1 | 2 | Drama, interviews | `ratio-4-to-1` |
| 8 to 1 | 3 | Thriller, crime | `ratio-8-to-1` |
| 16 to 1 | 4 | Horror, graphic looks | `ratio-16-to-1` |

Small phone screens lose dark detail. For vertical video, stay at 4 to 1 or lower on the face in the first two seconds, unless the dark itself is the hook.

## Colour of real light

| Source | About | Looks |
|---|---|---|
| Candle, match | 1,900 K | Deep orange |
| Sodium street lamp | 2,000 K | Orange, other colours vanish |
| House bulb | 2,700 K | Warm amber |
| Warm LED, halogen | 3,000 K | Soft warm white |
| Film tungsten | 3,200 K | Warm white |
| Office tube | 4,000 K | Plain white, can go green |
| Neutral LED street lamp | 4,000 to 4,500 K | Plain white |
| Moonlight, physically | about 4,100 K | Rendered cooler, because dim light reads blue |
| Noon sun | 5,600 K | White |
| Overcast sky | 6,500 to 7,500 K | Cool white |
| Lightning | about 8,000 K | Cold white flash |
| Open shade, blue sky | 8,000 to 10,000 K | Blue |
| Blue-hour sky | 9,000 to 12,000 K | Deep blue |

Moonlight is sunlight reflected by the moon. Films paint it blue because the eye reads dim light as cool.

Two colours work when one is the key and one is the shadow: `teal-and-orange`, `mixed-colour-temperature`, `candle-warm-against-moon-cold`. Three or more need a reason you can see, such as signs or stage lamps.

## Hard, soft and the tool that does it

| You want | Tool in real life | Style |
|---|---|---|
| Sharp shadow | Bare bulb, sun, small spot | `hard-light` |
| Melting shadow | Big softbox, window, bounce | `soft-light` |
| Softest wrap | Light bounced, then through cloth | `book-light`, `cove-light` |
| Soft face, dark room | Softbox with grid | `grid-honeycomb-light` |
| A long edge | Strip box | `strip-box-light` |
| Glow with bite | Beauty dish | `beauty-dish-light` |
| Pattern | A cut-out in front of a small hard lamp | `venetian-blind-shadows`, `leaf-shadows` |
| Visible beams | Back light plus thin haze | `haze-beams` |

## Pick by feeling

| Feeling | First choice | Also |
|---|---|---|
| Hope | `light-as-hope` | `dawn-light`, `stepping-into-light` |
| Love | `golden-hour-backlight` | `romance-glow`, `china-ball-light` |
| Lonely | `pool-of-light` | `vending-machine-light`, `blue-hour` |
| Fear | `horror-low-key` | `light-under-the-door`, `flickering-fluorescent` |
| Threat | `approaching-shadow` | `top-light`, `car-headlights` |
| Secret | `split-lighting` | `slit-of-light`, `eye-band-light` |
| Memory | `low-contrast-veil` | `amber-and-green-nostalgia`, `curtain-glow` |
| Grief | `cool-daylight-interior` | `dead-lamp`, `sunlight-on-one-hand` |
| Power | `face-hidden-until-the-line` | `light-changes-sides` |
| Wonder | `fantasy-ray-light` | `aurora-light`, `forest-shafts` |
| Truth | `truth-under-white-light` | `white-light-intrusion` |
| Comedy | `rom-com-bright` | `fridge-light` |
| Energy | `music-video-light` | `strobe-light`, `concert-back-light` |
| Trust | `three-point-lighting` | `background-halo`, `ratio-2-to-1` |

## Pick by job

| Job | Light |
|---|---|
| Talking head, phone | `vlog-window-light`, then a lamp far behind |
| Podcast | `podcast-studio-light` |
| Serious interview | `far-side-window-key` or `true-crime-interview-light` |
| Beauty, skincare | `clamshell-lighting`, `commercial-beauty-light` |
| Food | `food-side-window`, `steam-glow` |
| Glass and drinks | `dark-field-glass-light`, `backlit-bottle` |
| Watch, car, metal | `metal-strip-reflections`, `car-rim-light` |
| Product reveal | `product-silhouette-to-light` |
| Explainer with a host | `four-point-lighting`, `green-screen-lighting` |
| Map or history scenes | `table-lamp-light`, `oil-lantern-light`, `candlelight` |
| Anime | `cel-two-tone-light`, `anime-night-light` |
| 3D and games | `hdri-sky-light`, `emissive-world-light` |

## Product lighting, measured (Blender area lights)

Product numbers checked against the kevinbadi/blender-skills repo (no licence stated, so numbers and facts only, in our own words).

Four area lights. Key at (2, −2, 3), size 3 m. Fill at (−2.5, −1, 2), size 4 m. Rim behind at (0, 2, 2.5), size 2 m. Bounce from below at (0, 0, −1), size 5 m, pointing up. World a dark neutral (0.15, 0.15, 0.18) at strength 0.3, so it adds reflections, not light.

| Look | Key | Fill | Rim | Bounce |
|---|---|---|---|---|
| Studio | 350 W | 250 W | 250 W | 100 W |
| Dramatic | 500 W | 80 W | 400 W | 50 W |
| Soft | 200 W | 200 W | 150 W | 150 W |

These watts suit a product about half a metre tall; scale power with the square of the distance. Tint the key slightly warm (1.0, 0.95, 0.9) and the fill slightly cool (0.9, 0.95, 1.0) for depth. For a warm "golden" product look, put the colour on the lights, never on the world or the materials: key 2,000 W at 3 m size, colour (1.0, 0.78, 0.45); fill 1,000 W at 5 m; overhead wash 800 W at 8 m; rim 800 W behind; a low side glow 600 W. Not for DIY reels, which use plain light only.

### Pick the sky by contact sheet

Before lighting a product shot, render the same frame under four to six Poly Haven skies (CC0) at 1k, Cycles 64 samples, and pick one by eye. A good material holds up under all of them.

- Studio: `studio_small_09` (clean white), `studio_small_08` (warm), `studio_small_03` (soft), `photo_studio_loft_hall`.
- Outdoor: `kloppenheim_06_puresky` (overcast), `meadow_2`, `snowy_park_01` (cool daylight), `venice_sunset`.
- Drama: `industrial_sunset_02_puresky` (golden hour), `royal_esplanade` (grand interior), `abandoned_tiled_room`, `moonless_golf`.

Use strength 0.3 to 1.5. Turn the sky with a Mapping node's Z rotation until its brightest part sits where the key should be.

## Light across a whole film

Give the light a small arc, like a character.

- **Start:** one normal light for the ordinary world.
- **Trouble:** raise contrast or lose a source.
- **Lowest point:** the least light, the coldest colour or the smallest pool.
- **Turn:** a new source arrives. Show it arriving.
- **End:** return to the first light with one difference.

Keep one light motif if you can (a lantern, a window, a sign) and change it three times: `light-motif-object`.

**Vary the light by act, not the look.** In a film of several acts, each act may get its own light (daylight gallery, then a dark room, then dawn), while the style, palette family and line stay the same. Changing the look itself between acts reads as a different film. From explainer-video (MIT).

## Keeping shots consistent

Write a light card for each scene and paste it into every prompt of that scene:

```
LIGHT: late sun through the left window, hard, 30 degrees above the horizon, warm amber.
SHADOW: cool blue-grey, two stops under the key, soft edge.
SECOND SOURCE: small desk lamp on the right, warm, only on the paper.
BRIGHTEST: her hands. DARKEST: the doorway behind her.
AIR: thin dust in the beam. NEVER: front light, blue moon, second nose shadow.
```

- Fix the side of the key to the room ("from the window wall"), not to the frame, so it stays true when the camera turns round.
- Make the widest shot first. Its light rules the close shots. Close shots may be softer, never from another side.
- Between night shots keep the same blue. Between day shots keep the same sun height.

## Writing light for an AI model

- Name the source, the direction and the quality in plain words. A visible lamp, window or fire is the clearest instruction, because the model draws the lamp and its light together.
- Say what is dark. Models fill shadows unless told not to.
- Put the light before the style words and keep it under about 40 words.
- Do not stack moods ("cinematic, dramatic, epic lighting"). They pull toward the same glossy average.
- For video, say what the light does: "the light does not change", or "at second 3 the lamp goes out".
- Use the first frame to lock the light. Video models follow a lit still better than a sentence.
- For change inside one shot, make the first and last frames and let the model move between them.

## Light for signature shots

When the camera plan names a signature shot (`sig:` in a SHOT line), the light agent's brief lists what that shot needs; the full recipe is `node scripts/camera.mjs --shot <name>`. The common ones:

- **Super-speed, slow motion, glambot, splash:** bright, even, flicker-free light. Slowed flicker shows as pulsing.
- **Orbits, bullet time, oners, fly-throughs:** the camera sees every side, so no stands in frame: light from above, from practicals, or built into the set.
- **Silhouette:** light only the background; nothing on the camera side of the subject. **Chiaroscuro:** one hard side light, little fill.
- **Dolly zoom:** light fixed to the set, never to the camera, so it does not change as the camera moves.
- **Practicals, light sweeps, god rays, lightning:** every one has a source you can point at. Lightning flashes at most 3 a second (qc.mjs refuses more).

## Light numbers for 3D shots

Starting values for Cycles at 30 fps; adjust on the test still. The full table is in `guides/blender.md`, Making it look filmed.
- **Three-point for a hero object:** a warm area key of about 800 W, a cool rim spot at twice the key, fill 10 percent of the key.
- **Glowing things:** a phone screen 1.5 to 2.5; a light table 1.5 to 3 (never more, or it blows out); an old TV screen 3 to 6, used as the key; inner parts in an x-ray 2 to 6; a drawn data line 5 to 10.
- **Haze:** 0.01 for a city, 0.012 for a product set, 0.015 for rails and stacks, 0.02 for a pool of light over a table, panels round a figure, torch beams or a puppet. Thicker greys the frame.
- **Pools, not floods:** a war-room table, a desk or a giant set has one warm pool and everything else falls off.
- **Raking light for texture:** cork, paper and foam dents read only with a low side light.
- **Sweeps:** a strip light moving across a bevel or rim over 40 to 60 frames.
- **Many small lights:** windows from an emissive texture with 30 to 60 percent on, never one lamp each and never all on.
- **Two sides, two temperatures:** in a versus shot, warm key on the left subject and cool on the right.
- **The same light at both scales:** for a scale reveal, a practical inside the model and one steady key outside.
- **Practicals at night** (set each light's colour from its temperature): an office tube is an area light 1.2 by 0.1 m at 6,500 K, 50 W, one every 3 m of ceiling; a bare bulb is a point light at 2,800 K, 100 W; a TV glow is a low area light at 5,000 K, 20 W, tinted slightly green; an exit sign is a small green spot of 30 W.
- **Moonlight:** world strength 0.1, plus one area light at 8,000 K, 20 W.
- **Toon shading in EEVEE sees direct light only.** Shader to RGB ignores world and bounce light, so the dark side goes flat black, and turning on ray tracing does not fix it. Add a world that only the camera sees (two Backgrounds mixed by Is Camera Ray) or a large shadowless area fill of 300 to 500 W. Ideas and numbers only, in our own words (dsh-blender-plugin EEVEE notes, from a source with no clear licence).
- **Golden hour:** a sun at 3,000 K, 5° above the horizon, sky strength 0.3, haze 0.01.
- **Flicker:** a Noise modifier on the light's strength, scale 0.5, swing ±30 %. One or two lights only; a whole room flickering reads as a fault.
- **Haze range:** 0.01 to 0.1, anisotropy 0.3 to 0.8 (higher throws more light forward into visible beams).

Night, horror and golden-hour numbers from arjun988/blender-skills (MIT), in our own words.

**Sun and sky by sun height** (Blender's 5.x sky, multiple scattering; sun strength in W/m² before any exposure balance):

| Sun height | Sun colour (RGB) | Sun W/m² | Sky light ÷ sun light |
|---|---|---|---|
| 60°, noon | 1.00, 0.86, 0.68 | 4.0 | 0.12 |
| 35°, afternoon | 1.00, 0.83, 0.61 | 3.7 | 0.16 |
| 20°, morning | 1.00, 0.78, 0.49 | 3.2 | 0.26 |
| 6°, golden | 1.00, 0.55, 0.16 | 1.4 | 0.98 |
| 1°, sunset | 1.00, 0.22, 0.00 | 0.19 | 17 |
| −4°, blue hour | no direct sun | 0 | sky only |
| below −12°, night | none | 0 | moon and practicals |

The sky's share is why golden-hour shadows are blue and noon shadows deep.
- **Sun angle** 0.5° for sharp shadows, 2 to 5° for softer ones. Hazy day: aerosol density 2 to 5. Crisp mountain air: altitude 2,000 m or more, aerosol 0.3. Ozone deepens the twilight blue.
- **Choose the direction before the time:** side or back light, about 135° from where the camera looks, shows form; front light flattens it.
- **How bright a lamp is at a distance:** a sun of strength S gives S; a point light of P watts gives P ÷ (4πr²); a small area light on its axis gives P ÷ (πr²). An 18 % grey card reads mid-grey when it receives about 3.14 at exposure 0.
- **More practicals:** table lamp, a point light of 30 to 60 W, radius 5 cm; street lamp, a spot of 200 to 600 W, 2,000 to 4,000 K, cone 100 to 140°; lit window, an area light in the opening or emission 2 to 10; neon, emission 5 to 30 on the tube plus a weak area light for the spill; car headlight, a spot of 300 to 800 W, blend 0.3, 5,000 K. Set overall brightness with exposure, not lamp power.
- **Brightness targets by time** (a grey card, noon = 1): golden 0.85, sunset 0.7, blue hour 0.35, night 0.2, moonless 0.1. Scale sky and sun to the target; lamps keep their real watts.
- **Interiors:** sky or an HDRI through the windows, portal lights in the openings, 4 or more bounces, then practicals at real wattage.
- **Night that reads as night** (`moonlight`, `starlight-night`, `anime-night-light`): contrast, not darkness. One hard key (the moon, sharp shadows), warm pools from practicals, backgrounds falling to silhouette; a uniformly dim blue frame reads as underexposed day. A cool moon (about 0.72, 0.82, 1.0, or 7,000 to 9,000 K; physically about 0.3 W/m² at 35°) against warm practicals (2,000 to 3,000 K). Saturation 0.7 to 0.85 in the grade. Night skies from photos often carry city glow; a drawn dome is cleaner for wilderness. The moon disc does not render: use a far textured plane. A longer shutter (motion blur 0.5 or more), a wider aperture and a little grain. Turn lights on one at a time: a scene with ten often needs three.
- **Blue hour** (`blue-hour`): the sun 4 to 6° below the horizon, sky only, no shadows; the best moment is when practicals balance the sky without blowing out.
- **Golden hour** (`golden-hour-backlight`): backlight the subject, warm key against a cool sky fill, bloom from a Glare node at threshold 1, warm haze at 2 to 5 km visibility.
- **Look-dev:** for material approval, put an 18 % grey sphere and a chrome sphere beside the asset and judge under Khronos PBR Neutral or AgX (one per film).
- **Light linking** lets a hero rim light the subject without touching the backdrop (API in `guides/blender.md`, Blender 5 traps).
- **Fireflies:** a small, very bright area light makes them. Make it bigger and lower its power.

Sun, sky, lamp, night and colour-temperature numbers checked against EL4CTEO/blender-skills (MIT, v1.2.0), rewritten in our own words.

## Light rigs in code (three.js), measured

Starting rigs for three.js scenes. Values assume ACES Filmic at the stated exposure; directional and hemisphere intensities are three.js units, point and spot lights are candela with decay 2. Change the exposure and every number changes with it. Shadow fitting, area-light setup and the other engine rules are in `guides/tools/threejs.md`, "Make it look made".

**The hour is the sun's height.** Shadow length = caster height × cot(elevation): 5° gives about 11 times the height, 25° about 2, 60° about half. Put one 1 m post in the scene and check its shadow against the row (within about 10 %) before dressing anything. Keep the sun 30 to 70° off the camera axis so shadows cross the frame. Declare the sun once and drive the key, the rim and any painted shading from that one value.

| Hour | Elevation | Azimuth | Key colour, intensity | Sky fill | Shadow × height |
|---|---|---|---|---|---|
| Dawn | 5° | 95° | #ffd2b0, 1.6 | #8fa8d8 | 11.4 |
| Morning | 25° | 120° | #ffe4c4, 2.8 | #9db8e0 | 2.1 |
| Noon | 60° | 180° | #fff4e5, 3.6 | #b8cbe8 | 0.6 |
| Afternoon | 35° | 240° | #ffe0b8, 3.0 | #a6c0e4 | 1.4 |
| Golden hour | 8° | 255° | #ffb46b, 3.2 | #6f8fc9 | 7.1 |
| Blue hour | −2° | 265° | no key | #4a6ba8 | none |

Fill is a hemisphere light, ground #4a3a2a at 0.5, ACES Filmic at exposure 1.0. Blue hour is a bright sky fill with no cast shadow and a warm band at the horizon, never a dim sun. Never noon height with golden-hour colour. To animate the day, move elevation and azimuth along the arc and drive colour and intensity from the same parameter.

**Mood rigs** (key, fill, extras; exposure):
- **Dawn** (`dawn-light`): key #ffd6b8 at 2.4, 8° up; hemisphere sky #6d84b8, ground #4a4640, 0.7; cool rim 0.5 with no shadow; FogExp2 0.03 in mauve-grey; exposure 1.05. The ambient stays cool and the key pale: reverse that and it reads as sunset. Mist goes on a low plane, not as thicker global fog. No saturated orange anywhere.
- **Golden hour** (`golden-hour`): key #ffb46b at 3.2, 6° up, azimuth 250°; hemisphere sky #6f8fc9, ground #4a3a2a, 0.5; a weak opposite rim 0.8 with no shadow; fog #e8b07a at 0.02 in the horizon colour; exposure 0.9. Pay for the warmth with a cool fill, or it reads as an orange filter.
- **Fog shafts** (`forest-shafts`, `haze-beams`): key 4.5 at 12° behind an occluder with gaps; a spot of about 600 cd at 22° along the same line for the beam; FogExp2 0.06; exposure 0.95. Above about 0.08 the far field vanishes before the beams get any clearer. Every shaft must land as a bright patch on a floor or wall. 200 to 400 motes inside the beam at 0.02 to 0.06 m/s.
- **Night lanterns** (`pool-of-light`, `oil-lantern-light`): point lights of 60 cd at 2.4 m high, 3 to 4 m apart, pools overlapping by about a third; a matching emissive bulb on each; moon 0.15 with no shadow; hemisphere 0.12 (sky #16233f); at most two lanterns cast shadows (a point shadow is six renders); bloom threshold 0.9; exposure 1.15. The darkest pixel is tinted dark blue, never black.
- **Noir** (`film-noir-key`, `ratio-8-to-1`): one spot of about 900 cd, cone 28°, penumbra 0.15, 62° up; hemisphere 0.1 and no rim; AgX at exposure 0.85; grain 0.08 to hide banding. Key to fill 8:1 or more on a grey card (12:1 still fits). Exactly one set of shadows. Hold the black at 3 to 6 % linear: if a sample reads zero, raise the fill 0.02 at a time, not the exposure. Background a dark gradient, not flat black.
- **Overcast** (`overcast-light`): hemisphere 1.2 carries everything; any directional under 0.6 with no shadow; RoomEnvironment 0.35 so smooth surfaces still show a gradient; ambient occlusion on, because it replaces the missing shadows; fog #cfd6dd at 0.035; bloom almost off (threshold 1.2, strength 0.1). Total contrast stays under 2:1, but the subject still differs from the ground.
- **Underwater** (`underwater-sun-rays`): key cyan #4fa3c9 at 2.2, 78° up (light only from above, nothing from below); FogExp2 0.08 in the deep tone (about 10 to 15 m visible); two scrolling caustic textures on horizontal surfaces at 0.11 and 0.17 uv/s; god rays at 0.2 to 0.25 weight; particles at 0.05 to 0.15 m/s and any sway slower than 4 s; no environment map.
- **Dark studio product** (`metal-strip-reflections`): three rect-area lights sized in metres (key 1.2 × 1.8, fill 2.0 × 1.2, rim strip 0.4 × 1.6), key to fill about 3:1; RoomEnvironment 0.15 for the small reflections between panels; background a vertical gradient #0d0f12 to #1c2026; bloom threshold 1.3 so the panels stay shapes. Turn the product 360°: no edge may merge into the background.

From 3dviz-pro-max (MIT).

**Neon rain night in code** (`neon-noir`, `rain-night-light`, `neon-sign-light`, `cyberpunk`, `cyberpunk-neon`). AgX, exposure 0.82.
- **Bloom only on what is truly bright:** threshold 1.0, strength 0.32, radius 0.7, so only tubes, lamps and their reflections bloom. A faint horizontal streak from the brightest cores, about 6 %, tinted blue.
- **Keep neon coloured.** Plain AgX turns saturated tubes white too early. Tone-map the brightest channel alone, scale the colour by it, and blend 45 % of that into the normal result: only the hottest cores go white.
- **Fog:** the first 14 m clear, then height fog, density 0.0022 at street level, thinning by 0.028 for every metre up, never over 98.5 %. Fog colour is the sky's horizon colour. Mist near the street is up to 18 % brighter (neon-lit), fading over the first 35 m of height. Rain thickens it by about a third.
- **Haze round far lights:** mix in a blurred copy of the frame by 1 − e^(−0.006 × distance in metres), at most 16 %. Far signs soften; near ones stay sharp.
- **Sky:** a low cloud deck lit from below by the city. Thick cloud is brighter than thin (0.35 to 1.5 times the haze colour), with magenta, orange and blue glows low at different compass points. Never a black starry sky over a lit city.
- **Ambient:** environment 0.3, hemisphere 0.12 (sky #4a5a9a, ground #1a1020). Build the environment from a small fake city, not a daytime HDRI: dark box silhouettes, about 260 small glowing panels in the sign colours at 3.5 times brightness, a few warm window strips, white strips over the road. Car paint and wet road then pick up neon, not grey.
- **Light budget:** every sign glows, but only the 200 or so nearest the camera carry a real point light, re-ranked as the camera moves. The nearest 28 cars get a red tail light (range 7 m) and the nearest 14 a warm headlight (range 16 m); the rest get fake additive beam cones.
- **Flicker is rare.** Most signs are steady. A few stutter: about every 1.4 s a 28 % chance of a burst, on and off 23 times a second down to 8 %. Others sit dim at 65 % or breathe ±18 % over about 4 s. The sign's light flickers with its tube.
- **Grade, in order:** chromatic aberration only at the frame edges (growing with the square of the distance from centre), exposure, tone map, S-curve 0.42, teal-blue shadows and slightly pink highlights, saturation 1.12, blacks lifted toward blue (never crushed), vignette 0.42, grain 0.028, strongest in the mid-tones and new every frame.

From cybercity (no licence stated, so ideas and numbers only).

## Free ways to make light

- **Real room:** turn off the ceiling lamp, sit beside a window, hang a black shirt on the far side, put a white sheet or page on the other.
- **Drawn in code:** paint the dark first. Add one multiply layer for shadow, one screen layer for the key, one thin edge, then specks in the beam.
- **Edit:** a soft mask that darkens all but the subject does most of what people call cinematic light. Keep its direction the same as the shot.

## Check before you accept

1. Can you point at the source?
2. Do all shadows agree with it?
3. Squint: is the brightest spot the subject?
4. Is the skin believable?
5. Is there one nose shadow?
6. Do the eyes have light, or are they dark on purpose?
7. Does it match the shot before and after?
8. Cover the words: does the light alone give the feeling you chose?

### Measured checks for a 3D light

From scenario-labs/skills (MIT). Check the still in greyscale. Subject against background separation at least 0.10. Value range at least 0.30. Clipped pixels at most 0.5%. Darken the set before you brighten the subject. Moving a light closer beats adding one.

## Common faults

| Fault | Fix |
|---|---|
| Looks flat | Remove the fill, or move the key to the far side |
| Looks like a filter | Colour only one source, keep the shadow a different colour |
| Head melts into wall | Darken the wall, or add a small hair light |
| Muddy night | Keep one bright accent and a clear shape of sky or window |
| Plastic skin | Smaller source, less fill, texture from the side |
| Everything glows | Keep bloom for one thing |
| Two suns | One direction in the prompt, and write "single light source" |
