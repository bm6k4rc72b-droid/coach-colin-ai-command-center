# Rig and path checks

Measured checks for a coded or rigged shot, run before the full render. `pathcheck.mjs` and `motioncheck.mjs` still judge the finished picture. These judge the contacts, the camera path, the head, a character swap, the hardest-shot brief, and an optional comedy shape.

```sh
node scripts/rigcheck.mjs feet contacts.json
node scripts/rigcheck.mjs camera path.json
node scripts/rigcheck.mjs head heads.json
node scripts/rigcheck.mjs swap a.json b.json
node scripts/rigcheck.mjs brief brief.json
node scripts/rigcheck.mjs story story.md
node scripts/rigcheck.mjs test
```

When a fault shows up that no check covers, first build the measurement, then fix, then measure again.

Each check exits 2 when it fails and prints the frame of the worst number.

<!-- contents -->
**Contents:** Feet · Camera path · Head · Character swap · Camera brief for the hardest shot · Eight-beat comedy (optional) · What we did not take
<!-- /contents -->

## Feet

A planted foot stays on its spot **on the ground**. Slip is under 2 px on screen, even while the camera moves. Measure from the rig contacts (heel and toe), not from a glance at the sheet. A sliding knee that looks planted is this fault.

While the camera moves, the ground crosses the screen. A planted foot crosses with it. A foot that sits still on screen while the ground moves under it is sliding. So the check needs the ground:

```json
{ "frame": [1080, 1920],
  "contacts": [
    { "frame": 12, "actor": "hero", "side": "L",
      "heel": [498, 1610], "toe": [466, 1622],
      "ground": { "heel": [498, 1610], "toe": [466, 1622] } }
  ] }
```

- `heel`, `toe`: where they are on screen that frame, in px.
- `ground`: where the two spots they first touched are on screen that frame. In three.js: keep the heel's and the toe's world position from the first planted frame, and project both through the camera every frame. Two spots, not one: when the camera pushes in, a planted foot grows on screen, and one shared point would read that as a slip.
- A camera that does not move: leave `ground` out and write `"camera": "locked"` at the top. With neither, the file is refused; the check does not guess.
- A lifted foot: `"planted": false`, or leave the frame out. The next contact is a new plant on a new spot. A `plant` number is optional.
- `frame` (the picture size) is optional. With it, a contact whose heel and toe are both outside the picture is counted as off screen and not measured. When no planted foot is in the picture the line says so and that nothing was measured.

A file with no planted foot, or no foot held for two frames running, fails: nothing was measured.

## Camera path

Refuse an isolated jerk or rotation spike on the camera path **before** rendering. A smooth ease is fine. A one-frame hitch is not.

How it is measured: every frame should sit on the line its four neighbours draw (two before, two after). The check reads how far off it sits.

- **Jerk:** the position is off by under 5 % of the shot's biggest one-frame step.
- **Rotation:** the aim is off by under 0.1 degree. With `roll` (degrees) on every frame, the roll too.
- A position spike that turns the aim point by under 0.01 degree (about half a pixel) is not counted, so a path written with 3 decimals does not fail on its own rounding.

This also refuses a move that starts or stops dead in the middle of a shot, and a whip of under about 7 frames out of a hold. Ease it, or start it on the cut.

```json
{ "fps": 24, "shots": [
  { "name": "shot 3", "frames": [ { "eye": [0, 1.1, 4.1], "look": [0, 1.5, 0], "roll": -2.8 } ],
    "planned": [ { "from": 0, "to": 13, "why": "the hit shakes the camera, fading" } ] } ] }
```

One entry in `shots` per shot (a cut is not a jerk), or `frames` alone for one shot. Sample every frame. A shake you planned goes in `planned` with its frames (counted inside the shot) and why; frames with no `why` are refused, and a plan that leaves nothing to measure is refused. The line says how many frames were measured and how many were left out.

Every frame needs the point the camera looks at: `look` (`target` and `lookAt` are read too). A path with only a position and a `rot`, `rotation` or `quaternion` is refused with "rotation not measured", because the turn is read off the aim point. From three.js, write out the eye plus `camera.getWorldDirection()`.

Not measured: a zoom (field of view) pop, and whether the move suits the shot.

## Head

Measure head **width against height**, never two widths. A stretched face can grow both widths and still pass a two-width test. Give `{ name, width, height, band: [lo, hi] }`; `band` may sit once at the top of the file. Take the band from the approved character sheet (its width divided by its height, with the play you allow). A head with no band is refused: without a target any stretch would pass. Measure frames at rest: a squash planned on a hit changes the ratio on purpose and will fail here. A check that only compares two widths is refused.

## Character swap

Same scene, same rig, same camera, same light, new character. The feet must land on the same spots: the same frames and sides, heel and toe under 2 px apart on screen. The new character may have a new name; characters are matched in the order they first appear. Each file must pass the feet check on its own first. Then check the head ratio of the new character.

## Camera brief for the hardest shot

Before building the rest, write the hardest shot (fast, long, or many cues):

1. Where the camera **starts**.
2. What it **follows**.
3. Where it is on each **key word**, with the word time.
4. The **end** frame.
5. One **visible test** for success.

`brief.json` needs `start`, `follow`, `keys` (`word`, `t` in seconds, `where`), `end` and `test`. The key words go in time order. In a shot with no voice, the cue (the hit, the beat) stands in for the word. Then one draft of that shot only.

## Eight-beat comedy (optional)

An optional script shape, not a replacement for the other story methods:

1. A crazy action that is secretly smart.
2. "You see," and the stakes.
3. A doubter with a joke line.
4. A rival who looks smarter.
5. Escalation.
6. The disaster, on screen.
7. "Wait, what?" and the real mechanism, with an everyday object.
8. A last line that calls back.

Write the story as eight numbered lines, `1.` to `8.`, one beat each. `rigcheck.mjs story` checks what can be counted: eight beats in order, each of four words or more, "wait, what?" on beat 7, and a word of four letters or more shared by beat 8 and beat 1 (the callback). It does not judge whether a beat does its job; its PASS line says so. Use it only when this shape was chosen.

## What we did not take

No rim-light brightness rule (our inked faces stay unlit; a pale rim is forbidden). No bean cast. No second skill beside Odysseus. No voice-key step. Comparing a render from another engine waits for the maker's yes.
