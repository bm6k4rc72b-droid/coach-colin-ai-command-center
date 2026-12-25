# Astra Animation · Directing a continuous 3D product film

This is a working brief for any language model that can read text. Use it to produce an original film in the spirit of *Everyone Gets a Team*, the Pragma launch film made with Astra 6.3. You do not need prior conversations or a particular model. The user's product, approved copy, assets and delivery format take precedence over this example.

## How to start

Act as director, animator, sound editor and reviewer. First write a sentence you can illustrate without narration.

> Someone does ___ to a visible object. It travels or changes because ___. Someone can now ___, and we see the result when ___.

Pragma's example is concrete. Maya selects Leo and limits access to the launch folder. Fenn physically carries the folder across the city. Leo asks for the signup count and receives a chart. A confirmation check alone would have left the benefit invisible.

Pick the hardest three to six seconds of that action. Build those seconds first with the actual lighting and score. Check them muted, at normal speed with sound and one frame at a time. Fix the biggest break in the viewer's attention. Build the rest around that tested move.

If you can execute code, render and inspect a playable result. If you can only return text, supply a self-contained scene specification and executable source for the user's chosen engine, with dependency versions and a render command. If you cannot inspect motion or sound, mark the corresponding checks as pending. No video input is required to use the timing examples below.

## Make the shot measurable

For each shot record the start, contact and exit frame, subject, screen position, visible state change, lens, camera path, focus target, music accent, physical sound and next anchor. Include a frame where the result can be read. Draw a simple before and after if the object changes parent or scale.

1. **Block in grey.** Use boxes, a sphere, a light and two landing points. Set scale from the hero object. Establish a lens and horizon. Sample the actual camera. Make sure the destination enters view before the object arrives. A still frame at the apex should explain the direction.
2. **Time from impact.** Mark the actual transient. Work backward to the release, then the anticipation. Set sample time to `frame / fps`. For a regular song, `frame = round((beatZeroSeconds + beatIndex * 60 / BPM) * fps)`. Use fractional beats and round once. For a live track, map real transients instead of forcing a grid. At 60 fps and 48 kHz each frame covers 800 samples.
3. **Compose in depth.** One foreground edge can pass close to the camera. Put the primary action on a clear plane and give the distant set slower parallax. Let the camera begin tracking the object before it releases and continue gently after landing. Move the lens toward the subject to change perspective. Cut distracting background contrast before adding lights.
4. **Pose with weight.** Look toward the destination first. Brace against the support, compress around the planted feet, lift, extend, bank, contact, compress and recover. Delay ears, antenna or fabric. A contact shadow should tighten under a resting foot and diffuse with height. Preserve the volume and identity of the face through the pose. Keep a readable face or mark near the high point.
5. **Make the surface tell the story.** Give plastic a rounded edge that can catch a broad reflection. Vary roughness across lacquer, satin, glass and cloth. Use a narrow moving highlight on the moving edge. Keep eyes readable and use restrained rim light to separate similar colors. Inspect a close crop for intersections and a thumbnail for clutter. Extra props need a reason to exist.
6. **Settle into a result.** Let contact change the destination's light, text or shape. The next action should emerge from that physical consequence. Leave time to understand it. Save the strongest gesture, contrast change or refrain for the feature the user wants remembered.

## A four-second exercise

[Watch the worked example](../examples/handoff/Mote.mp4) or read the table. It teaches timing, weight and camera tangents only. Its even light, many bright colours, single camera grammar and missing brand ending are exactly what [the next section](#five-things-models-miss) warns about. The subject is a courier carrying a message between two desk terminals. The spatial idea works for a shared document, payment, design approval or a new object of your own.

| Frame at 60 fps | Direction | Reason and sound |
| --- | --- | --- |
| 0–69 | Frame the occupied Outbox and hint at the destination. Let the courier glance across. | Establish ownership and eye line. The track sings “Pass it on.” |
| 70–89 | Lower the body, keeping feet planted. The strongest crouch is at 85. | Store energy before release. A quiet switch gives the gesture a physical origin. |
| 90 | Break contact. Follow the courier, allowing space in front of it. | The downbeat is at 1.50 seconds in this excerpt. A short release marks the instant. |
| 120 | Reach the top of the arch. Both terminals are visible. Spread the wings. | At 2 seconds, the audience can see both the route and the recipient. |
| 150 | Touch the Inbox and change its illumination. Keep the camera moving. | At 2.50 seconds the latch and switch make one landing. |
| 157.5–165 | A small bounce peaks between two sampled frames. The base settles first. | Let the antenna lag. The glint belongs to the recovery. |
| 170–193 | Bring up confirmation once the landing reads. | Separate receipt from proof of receipt. |
| 194–239 | Hold the label and check mark. Allow a small reaction. | Finish the thought without another attention grab. |

### Implement it in any engine

Use a Y-up world here. Translate axes for other applications. Sample continuous time, including fractional frames for motion blur. Let A and B be the two rest positions. `mix` means linear interpolation and `clamp01` clamps its input to zero through one.

```text
if frame <= 150
    t = clamp01((frame - 90) / 60)
    ease = t*t*(3 - 2*t)
    arch = 16*t*t*(1-t)*(1-t)
    position = mix(A, B, ease) + arch * (-0.068, 1.58, 0)
else
    t = clamp01((frame - 150) / 15)
    position = B + (0, 1.58 * 0.067 * 16*t*t*(1-t)*(1-t), 0)
```

These numbers fit the example's scene scale. The first curve leaves and arrives with zero slope while the rig supplies the impact. With equal endpoint heights the apex falls at the midpoint. For a raised or lowered destination and a positive lift height, the maximum Y occurs at `clamp01(0.5 + 3 * (B.y - A.y) / (32 * height))` of the pre-contact journey. Retarget the camera accordingly. A heavy metal object should rebound less. For a fast badge that should retain downward velocity on impact, use a cubic Bézier with a descending end tangent and a separate contact response. See the badge lesson below.

For the camera, store increasing time keys for **eye** and **target** on separate tracks. Use a cubic Hermite curve through both. At a traveling key, use the same velocity on its incoming and outgoing segments. On each axis set a turning point's velocity to zero when the direction reverses. For neighboring slopes of the same sign, a duration-weighted harmonic mean limits overshoot. Multiply velocity by the segment's duration in the Hermite formula. Then aim from eye to target and add a little roll proportional to the turn. Check the result in projection. A mathematically smooth camera can still whip past a near object.

In Three.js, the [motion module](../scripts/motion.mjs) and [worked scene](../examples/handoff/shot.mjs) implement this. In Blender, put the body root at the contact pivot and animate the camera and look target independently. Bake the same sampled positions or use equivalent curves and inspect the tangents. In a compositor, use true 3D layers for the camera move and render rotating geometry in a 3D engine. Keep screen textures synchronized with the camera clock.

**Transfer test.** Change the destination height and move the impact to a different beat. Compute a new apex and release. Animate a different object with appropriate weight. Do not reuse the original logo, character or product claims for an unrelated brand. Verify that showing the result still works on mute.

## Five things models miss

A fresh model given only this skill made a good 8-second film: a believable toy world, a readable character, a frame-accurate plan, screen states that change on cue. An independent judge still scored it 6 out of 10 against V21, for five reasons. Check every film against them before you render the full sequence. [Gates](gates.md) turns them into a shot sheet, measurements and a judge's prompt.

### 1 · Take the product off the glass

A screen texture is not a hero. In V21 the interface becomes chunky physical objects: keycaps, badge cards that lift out of their sockets, a share card with thickness, a raised publish button, a 3D chart. The key product moment must leave the screen as a lit object with real depth, bevels and a contact shadow, then return to the interface where it lands. Never end the story on a flat screen illustration. If the screen shows the result, give it a physical companion: a card that rises out of it, a stamp that presses, a part that clicks into place.

### 2 · Keep the handoff in the hands

When an object passes between characters, places or devices, grip is continuous. On every frame of the carry the object touches the hand or paw that holds it, with matching contact shadows and no gap. At the transfer, show the frame where the object meets the target, then the target's reaction: the slot glows, the card compresses, the row appears because the object arrived. An object that drifts off the paws, overlaps a face or vanishes between two frames breaks the promise of the film. Step through the transfer frame by frame before rendering anything else.

### 3 · Shape the light and save one colour

Even, high-key light makes a scene look like a product catalogue. Set a key light, a softer fill and a rim that separates the hero from the background, and keep the key-to-fill ratio visible on the face. Give the background less contrast than the subject. Reserve one accent hue for the product action and keep it out of the set dressing; if the walls, plants and a phone case all share the same green, nothing reads as important. At the story's turn, change the world: V21 moves from a warm daytime office to a purple night sky when the companion flies. A change of light tells the audience something new is happening.

### 4 · Let the world pass under the journey

A camera locked to a travelling character makes the leap read as hovering, because the background barely moves. During a carry, let the world slide beneath and behind the subject: foreground objects pass close to the lens, the destination grows, the horizon tilts with the bank. Use at least two camera grammars in a film, for example a push-in that reveals, then a side-tracking flight, then a settling crane. A motion ribbon, ring or trail can draw the path when the distance would otherwise be invisible. The arc should read in a single still frame from the middle of the flight.

### 5 · End on the brand

Even an eight-second film needs a brand moment. Finish on a 3D lockup: the logo or wordmark as an object with depth and light, one line of type, and a short hold. Type in V21 is physical too: headline words sit in the scene, catch the light and move with the camera. A film that ends on the last product state, with no name, is a demo, not a launch.

## Study the V21 choices

The [reference film](https://trypragma.xyz/#team-film) runs on a 60 fps timeline, and the [soundtrack download](https://github.com/systoai-design/astra-animation/releases/tag/soundtrack-v21) has both mixes. The frame sheets use the presentation clock. The original Three.js stage offsets its pose time by five seconds and smoothly retimes selected accents. Do not add another five seconds to the editor's marks.

### 1 · Begin with a cause

![Pip wakes and the camera reveals the office](../docs/media/v21-01-awakening.jpg)

At frame 36 the logo is an unlit key. By 101 it transmits light. The spark reaches Pip around 223. Eyes open, then the wave peaks at 312, precisely 5.20 seconds. At 353 the monitor takes priority and Pip remains at the edge to preserve scale. By 706 the keyboard, tower, desktop and room explain the space. The camera gives us a new fact at each distance.

Try this with a switch, paper stamp or status light. Let the first sound create a visible action. A contact followed by a reaction is often enough to introduce the character. Preserve little cues like key legends, hinge depth and grounded cables. Keep those details out of the face's silhouette.

### 2 · Move through the seam

![Cards give way to keys and three badges leap into the next control](../docs/media/v21-02-badges.jpg)

At 1452 the outgoing cards and incoming keys share the frame. The camera already has downward momentum. At 1597 the marks still read as part of the keys. At 1606 they gain rims and lift. By 1638 the receiving sockets are visible below. The badges settle and the first typed letter appears by 1655.

For a moving parent, compute the source and destination anchor positions in world space at the current sample. Start the flight in the source orientation. Interpolate the world rotation toward the destination, then transform the result by the inverse parent matrix. Transfer apparent size with the same care. Draw one badge. A one-frame duplicate, doubled shadow or pivot reset creates a visible tick.

The actual badge rig staggers launches by 0.058 seconds, travels for 0.689 seconds of pose time and gives the receiver a brief second response. The stage samples three or five nearby subframes during fast sweeps. Fix the path before introducing blur. Type and static edges should stay readable.

### 3 · Let one action carry the promise

![Maya shares Fenn with Leo, who receives a useful result](../docs/media/v21-03-sharing.jpg)

Frames 2997 and 3120 establish the recipient and access scope. The Share click lands at 3192, or 53.20 seconds. The outgoing card falls away as Fenn lifts at 3207. A small figure becomes a close portrait without breaking the travel direction. The folder remains visible. Fenn winks at 3252. Leo's purple ring appears at 3284. A receipt appears at 3314. At 3498 the signup answer proves the transfer worked.

The soundtrack carries the edit. The narrator leaves room for a sung pickup at 52.535 seconds. A press at 53.200, shutter at 53.207, low latch at 53.213 and return at 53.317 feel like a single mechanism. Keep these sub-frame audio offsets. The middle of the flight is a face and an object against negative space. Much of its impact comes from removing the form at the right moment.

### 4 · Finish the thought

![Physical controls, publishing, phone, teams, logo and separate credit](../docs/media/v21-04-payoff.jpg)

At 3708 the connected computers share a desk. At 4142 a raised publishing button has room to move. At 4380 an actual site and completed checklist explain the click. At 4704 the opening character returns. Small groups fill the frame, then the final mark takes over. The credit has its own quiet hold. Keep that credit specific to this film.

## Review like an editor

Run an uninterrupted pass first. Then review the hardest crossing at quarter speed and step through contact with at least two frames on either side. Look for a precise symptom before changing anything.

| Symptom | Test | Correction |
| --- | --- | --- |
| A skipped beat | Check presentation timestamps, then measure the projected center of the hero in successive frames. | Fix a missing frame or stale texture first. If frames exist, match the path tangent and apparent scale at the join. |
| Floaty landing | Hide particles and examine the gap, shadow and pivot. | Tie first surface contact to the sound. Compress through the support and damp secondary motion. |
| Camera feels like slides | Look for simultaneous pauses in eye, target and hero at each boundary. | Continue one trajectory across the boundary and bring the next anchor into the same frame. |
| Mascot feels off-model | Compare the small badge to the close-up at matched orientation. | Share the same rig, face proportions, shader and evaluation clock. |
| Scene feels busy | Mute and view at a quarter of output width. Ask what moved first. | Give the hero the strongest contrast. Delay or remove competing motion. |
| Sound feels artificial | Listen without the picture, then isolate effects. | Remove redundant risers. Use a physical attack, body and return. Leave a gap for speech. |
| Beautiful but unclear | Ask who did what and what became possible. | Show the result in use before the next feature. |

Finish with evidence. Name the artifact, report what was rendered, what was viewed and what was only inferred. Automated checks establish file integrity and timing. They cannot assign a creative score. If a test fails, correct the cause and inspect the same moment again.