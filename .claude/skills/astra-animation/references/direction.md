# Direction and sound

## Choreograph a single journey

Anchor each shot with a **subject**, **verb** and **destination**. For a sharing story the sender selects a companion, the companion carries the work across the space, the recipient recognizes it and uses it. The flight earns its duration because the audience understands what changed hands. Keep access scope and result legible. Reuse the same face and prop before and after.

Sketch a short table before building a complex move.

| Moment | Picture and lens | Sound and handoff |
| --- | --- | --- |
| Anticipation | Approach the sender's control, focus on fingertip or pointer. Keep the recipient visible. | Pull back the lead vocal for the key word. Let the switch compress before its release. |
| Launch | The selected badge lifts out of its socket. Unproject its center at the surface depth, match orientation and scale, then move into a curved 3D path. | A recorded release starts the flight. Let the music supply most of the acceleration. |
| Flight | Lead the subject, pass through a foreground arc and roll gently with the turn. Keep the face readable against a quieter field. | Put the strongest gesture on the hook. Move the air sound across the stereo field with the travel. |
| Arrival | Land inside the receiving card, compress briefly and let ears, tail and loose props follow. Show the recipient's next action. | Contact falls on the beat. Leave room for the response. Reuse the arc as the next camera guide. |

Use this pattern only when it serves the product. An elegant analytics launch may follow a data point with no mascot. A complex workflow benefits from a moment of stillness once a result appears.

## Build the move

- In Three.js or Blender, define world scale, a stable up axis, lens, focus distance, camera position and look target. Start with a moderately long lens for intimate faces. Widen gradually for the room. Check the horizon and the projected size of type at both ends.
- Position neighboring sets on a common path or match their projected anchors. For a parent change, retain the object's world transform, then convert to the new parent's local space. Sample exactly one visible instance per frame. A handoff fails if a duplicate peeks through or the silhouette changes before contact.
- Choose one primary motion. Bank and pan should help track it. If every stop eases to zero, the sequence feels like separate clips. Use nonzero through-velocities at traveling joins and a gentler residual drift under text. Ease focal distance with the same care as position.
- Draw the pointer from one hotspot in the same coordinate system as its click target. Project it with the panel transform, hold for the press, then release. Keep name tags clear of the control. Check for a second cursor baked into screen recordings.
- Use the same rig, proportions, eye highlights and material response in close-up and badge form. Lead a glance with the eyes, follow with the head and body, and trail the soft parts by a few frames. Give blinks and waves an intention. Keep the effort asymmetric. Sample every frame, including tiny emblems and render-to-texture views.
- Build believable contact before dressing a set. A monitor needs a base and a desk. The laptop screen pivots behind recessed keys, the trackpad sits in the palm rest and the scale of keys matches the chassis. Check occlusion from the actual lens. Vary leaf thickness, curl and vein response. Use bevels, roughness, soft key and rim lights, reflected strips and plausible contact shadows. Put texture in the light response. Reserve high geometry density for visible silhouettes and close-ups.
- Keep the brightest moving accent near the subject. Evaluate the image as a thumbnail. If three objects compete, dim peripheral highlights, simplify the background or delay secondary animation. Read the smallest essential line at playback size.

## Sample the music and camera

Use the delivered track to locate the pickup, kick, snare, vocal phrases, breaks and last resolution. Count against several phrases to check tempo drift. For live timing or edited tracks use measured markers per section. A constant grid works when the track follows one tempo. Treat motion accents as punctuation. A camera move can span several bars.

Copy [motion.mjs](../scripts/motion.mjs) into the scene's module tree or import it from a permitted local path. Its functions are deterministic and support fractional sample times. This example places contact on beat 12 with a short rebound. Times use seconds and positions use Y-up scene units.

```js
import { beatFrame, samplePath, flight } from './motion.mjs'

const fps = 60
const contact = beatFrame(12, 120, fps, 0.2)
const cameraKeys = [
  { t: 5.3, p: [-1.1, 1.2, 5.8] },
  { t: 6.0, p: [0, 1.4, 4.5] },
  { t: 6.7, p: [1.3, 1.1, 3.9] }
]
function pose(frame) {
  const eye = samplePath(cameraKeys, frame / fps)
  const u = (frame - (contact - 24)) / 30
  const badge = flight(u, [-1, 0, 0], [1, 0, -1],
                       { height: 0.7, side: -0.12, bounce: 0.06 })
  return { eye, badge }
}
```

Beat zero is the measured offset. Round absolute beat positions once. With bounce enabled, contact is at 80 percent of the flight and settlement at 100 percent. For this 30-frame interval, launch is frame 348, contact is 372, and the settled pose is sampled at 378. Include that next sample in the hold or following shot. With zero bounce, contact is at 100 percent. For unequal path intervals use increasing `t` and optional explicit `v` vectors in scene units per second. Sample a separate path for the look target. Preview the path from the actual camera.

## Direct the soundtrack

- Use an approved song master or make a new arrangement. Keep the source, credits, rights status and any preview limitations with the project. Avoid carrying preview watermarks into the release. Request a clean licensed copy or use a permitted replacement.
- For narration, choose a single voice, record a connected performance with clear phrase intentions, and keep the direction and signal chain consistent for pickups. Compare pitch, pace, breaths and room tone on both sides of edits. Do not label generated vocals as a human recording.
- Separate lead vocal and speech in time. A short sung response can carry the idea after the speaker pauses. Dip the backing under intelligible consonants and release smoothly into the next musical phrase. An unnarrated vocal-song version can retain the singing and effects.
- Build physical hits from compatible recordings. A switch can have a quiet downstroke, a distinct return and the desk resonance. Use small variations for repeated keys. Preserve quiet pockets. A recurring opening sound at the end can tie the film together.
- Listen to the decoded export at normal speed, low volume and in mono where possible. Check for clipped transients, cut syllables, robotic repetition, pumped music and competing words. Judge loudness against the intended platform. Keep synchronized stems at a common zero and a consistent sample rate.