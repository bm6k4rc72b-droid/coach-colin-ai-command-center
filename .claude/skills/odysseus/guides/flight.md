# Continuous-flight cartoon Shorts: the measured bar

From a frame-by-frame study of 19 Ricks Clips Shorts (about 33,000 frames), shared as the free Ricks Clips style kit by @caesarscales (MIT). These are our own words; the numbers are theirs. The style: 2D characters acting in a detailed inked 3D world, filmed as one continuous camera flight and narrated.

<!-- contents -->
**Contents:** The targets (3 in 4 of the studied videos reach them) · Seven motion layers: stack at least four in every shot, always A or D, plus F and G · Camera · Faults the kit paid for once · Story and look · The first frame: the hook is already happening · Hook lines and the story skeleton · Sets that look expensive · Sound: blended under a voice, lifted without one · Inked stop motion
<!-- /contents -->

## The targets (3 in 4 of the studied videos reach them)

| Measure | Target |
|---|---|
| Frames where anything moves | 95 % or more |
| Frames where something moves on its own (not just the camera) | 91 % or more |
| Dead frames (nothing moves) | 4.5 % or less; the longest dead stretch is 0.7 s or less |
| Share of the picture moving | 30 % or more |
| New composition | at least every 2.2 s, made by camera moves, not cuts |
| Hard cuts | 2 or fewer, each on a word |
| Narration | about 3.7 words a second, no pause longer than 0.5 s |
| Camera moving (advice) | 83 % of frames or more: the middle of the 19 videos was 83.5 % |
| Something new starting (advice) | 1.2 times a second or more: a gesture, an entrance, an effect, a prop |
| Camera rolling, pulling back (advice) | 25 % and 14 % of frames or more |

`node scripts/flight.mjs film.mp4` measures all of these on a preview, before the full render. When it fails, add story actions, people reacting, background life and foreground objects for the camera to glide past. Moving the camera more is not the fix. The advice lines never fail a film; they say why a pass still feels locked off (a camera that parks, a tilt that never changes, no reveals) or thin (nothing new starting). Our measurement uses block matching in JavaScript, not the study's optical flow, so treat a NEAR as a borderline. For reference, our approved Odyssey Short scored 28 % dead frames and a new composition every 2.8 s. It is a slower inked explainer, so this bar is for the continuous-flight style, not every film.

## Seven motion layers: stack at least four in every shot, always A or D, plus F and G

A. The story action: the character does what the narrator says, on that word. B. The face changes with the meaning every 0.3 to 0.8 s. C. The body sways and fidgets. D. Other people react. E. Props and effects: sparks, pours, smoke, glints. F. Background life that is always on: water, weather, flames, clocks, birds, crowds. G. Depth: foreground objects slide past the lens.

There is no motion pulsed on syllables. The world moves all the time, and the actions follow what the words mean.

## Camera

The camera never parks. A fast eased move of 0.3 to 0.6 s brings in each picture, then it drifts slowly with 1 to 3 degrees of roll. Transitions are moves: a moving dissolve of 6 to 10 frames with both shots moving the same way, a pull-back from a macro detail, a tilt up to the face, following the object, an orbit, a foreground wipe, pushing through a door or into an object, a look-through (mirror or porthole), a speed whip, or an X-ray dive into the mechanism. Alternate scale (macro, wide, face) and never put two medium shots in a row. Heads are small, about 7 % of the frame width; save close-ups for reactions.

## Faults the kit paid for once

Each of these reached a finished render in the kit's own films before it was caught. Check them on the storyboard and the preview, not after the full render.

- **The camera stays inside the set.** A camera fitted to "show everyone" can back through a wall or rise through a ceiling. Clamp every camera key inside the walls and the ceiling, and look at every key before rendering.
- **Movement in fine steps.** A blend between two poses stepped in tenths shows as ten jumps. Step no coarser than 0.02 (fifty steps), and pass a small moving preview of the whole film through `flight.mjs` before the full render.
- **A still from the middle of every shot.** One sheet of them finds the empty set, the cropped face, the frame that shows only a hat (the camera is looking too high) and the over-zoom. 9:16 pushes people out of frame: keep a pair within about 0.5 to 0.7 m of each other.
- **Never a frame of body parts alone.** A reveal starts on a named story object (the holster, the ticket), with a face or its surroundings still in frame, never on feet or a torso.
- **Only the cast is flat.** Coins, paper, smoke, sparks, flies, lamps and signs are real objects with the same ink line. A flat sticker for an effect reads as cheap beside a 3D set.
- **Small automatic motion is not acting.** Nods on the beat, hops of a few centimetres and swapped hand poses are invisible at phone size. The fix is a story action, someone reacting and background life.
- **Sign text fits its board.** Size the words to the board, and read every sign in the mid-shot stills.
- **Every set gets its own detail pass.** Many sets built in one go and shipped after one round of stills was the biggest drop in quality. Compare each set with the list under "Sets that look expensive" on its own.

## Story and look

- **The idea decides the views, not the craft.** The study found no production measure that predicts views. Every video is a story with a person, a trick and a twist. A title that could be a school lesson flopped ("The Science Behind Slot Machines" got 123K); the same money topic told as a story got millions.
- The first frame shows the hook already happening, and a second visual beat lands by 2.5 s.
- Abstract ideas become labelled props in the world: three to six signs or labels per video that carry a fact or a joke.
- Character faces stay pure white and unlit in every scene. Grade the world, never the faces.
- The ending is the biggest spectacle, then a reaction or an ironic sign, and the film ends about 0.3 s after the last word.

## The first frame: the hook is already happening

Most swipe-aways happen on a slow first frame. In all eight hooks studied:
- frame 0 is already mid-action and shows the hook sentence literally (the spear goes through the shield on "pierce", the ticket glows gold on "winner");
- the camera is already moving fast;
- a second visual beat lands by 2.5 s: a reveal, an impact, a glow, or the camera following a thrown object.

Never open on an establishing shot, an empty set or a slow push. Check it on the storyboard: the first panel has to show the action, not the place.

## Hook lines and the story skeleton

**The first sentence** runs about 3 s, in 8 to 20 words. Four shapes carry almost every studied hook:
1. An action with one absurd detail. Used in 10 of 19. "He sawed gaps into a railroad every 39 feet."
2. A paradox. "Gambling is illegal in Japan, yet there's a gambling hall on almost every street."
3. A challenge to the viewer. "Look at these two scratch cards. One's a winner."
4. A rule or a legend. "There's a button in the middle of town, and nobody's allowed to press it."

**The skeleton nearly every script follows:**
1. The hook.
2. One sentence of context ("You see, …"), or straight into the story.
3. Someone mocks the hero in a short quoted line, written as a joke.
4. It escalates, marked by time: "Weeks later… then one night… then all eight at once."
5. The viewer's confusion is said out loud: "Wait, what's a mirror going to do?"
6. The twist: the hero is proven right, often with a dark or ironic turn.
7. The real explanation, with one everyday analogy (blowing on soup, a car on a hairpin turn).
8. The last line is a short physical image that closes the loop, often a callback to the hook. No call to action.

**Optional eight-beat comedy** (when that shape is chosen): a crazy act that is secretly smart; "You see," and the stakes; a doubter's joke; a rival who looks smarter; escalation; the disaster on screen; "Wait, what?" and the real mechanism with an everyday object; a callback. `node scripts/rigcheck.mjs story story.md` checks eight numbered beats in order, "wait, what?" on beat 7 and a callback word in beat 8; it does not judge the beats. The continuous-flight skeleton above stays the default for this style.

**The voice that carries it:**
- 145 to 246 words, at about 3.7 words a second, with almost no pauses (0.45 s at most). The rhythm comes from short sentences, not silence.
- A joke about every 10 s, usually a comparison pushed too far.
- The story is in the present tense, and it says "you" to put the viewer inside it.
- Exact numbers (39 feet, 15 minutes, 47 scratches) make it real.

The strongest idea lane in the study was money, gambling and betting tricks (6 of 19). After that came old inventions that sound crazy, the brain and odd rules or institutions. Each is told as a small heist or mystery.

## Sets that look expensive

From a frame-by-frame study of one 68 s cartoon Short whose sets read as high-budget (the kit's second study). Hold every set to it before rendering:
1. **Real architecture, not boxes.** Every building has 6 to 10 parts: framed windows with trim, panelled doors, steps, porches, roof overhangs, brick or board textures.
2. **No flat ground.** The ground is a painted texture with 3D clutter on top: ruts, tufts, pebbles, puddles, hay.
3. **Clutter everywhere.** Barrels, crates, sacks, lanterns, posters layered on posters. No empty wall or floor in frame.
4. **Something alive in every set.** Birds, animals, a dog crossing.
5. **Atmosphere.** Haze that fades the distance, a low sun with long soft shadows, shading in the corners, dust in light beams, a soft background on dialogue.
6. **Light follows the story.** Day, rain at night, a red sunset, moonlight. The characters take the scene's tint.
7. **Deep backgrounds.** Every exterior shows four layers: near street, middle buildings, far town and sky. Every interior has a window or a doorway onto more world.
8. **Hero props up close.** A poster with full print, an engraved plaque, a glint on a badge. Each is held 1 to 2 s with a slow push.
9. **The analogy becomes a character.** "Like hiring a fox to guard the henhouse" is shown literally: a designed fox in its own dressed set.
10. **Words live in the world.** Signs, plaques and posters in a period typeface, aged and weathered, never clean text on a coloured rectangle.

**How a set usually falls short:** flat untextured floors and walls, boxes for buildings, clean rectangle signs, empty walls, no haze, nothing alive, one light for every scene, no depth of field.

## Sound: blended under a voice, lifted without one

- **With a voice:** the music sits about 20 dB under the voice and never drops to silence. Effects land about 8 times every 10 s, around 12 dB under the voice: whooshes on moves, chimes on reveals, and foley locked to every action (footsteps, scrapes, thuds, a door, a cash register). `mix.mjs` ducks the music, and `voiceclear.mjs` checks that the voice stays on top.
- **Without a voice:** the music and effects carry the film, so lift them to lead level, and still master to the platform's loudness.
- **Always:** room tone or quiet air (a little noise, never digital silence) under every shot, and the small sounds the picture needs, such as footsteps, cloth, wind and a cup set down. Master at −14 LUFS with true peak at −2 dBTP (`mix.mjs --check`).
- **Before delivery:** run `flight.mjs`, then the frame gates (`framegate.mjs audit`: skips, flashes, strobes), `pace.mjs` (pauses, dead stretches) and `mix.mjs --check`.

## Inked stop motion

Draw one figure per picture at the largest available size, filling 85 to 95% of the frame. Use the last accepted pose as reference. Draw close-ups separately and let the frame crop the shoulders. Inspect eyes, fingers, joints and edges at 100% on black, grey and a bright background. Cut from the original alpha, scale down once with a high-quality filter and never display above 100%. Keep glow and sparks on separate layers.

Use Krita and Blender for free, or generate each pose with a paid image model and composite in After Effects. Match body and face size and pin the feet. Swap whole drawings every 2 to 8 frames without blending. Ease the camera and effects through the hit, hold and reaction.
