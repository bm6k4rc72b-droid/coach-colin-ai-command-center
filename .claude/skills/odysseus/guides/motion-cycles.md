# Movement: walk, run, jump, fight and every other action

How a body moves, action by action, for any way of making it: a pixel sprite sheet, a drawn or cut-out cartoon, a rigged 3D character, a code-drawn figure, or a prompt to a video model. Each action has its key poses in order, the frames and speed that look right, and what breaks it. `node scripts/cycles.mjs` measures a sprite sheet, a GIF or a clip against these rules (below).

**Contents:** The rules for every action · Speed and frame counts · Walk · Run · Idle · Jump · Fall and land · Punch · Kick · Weapon swing · Hit reaction · Knockdown and get up · Block and dodge · Crouch and sneak · Climb · Turn · Talk and gesture · Quadrupeds, robots and fantasy bodies · Sprite sheets · Video models · The check

<!-- contents -->
**Contents:** The rules for every action · Speed and frame counts · Walk · Run · Idle · Jump · Fall and land · Punch · Kick · Weapon swing · Hit reaction · Knockdown and get up · Block and dodge · Crouch and sneak · Climb · Turn · Talk and gesture · Quadrupeds, robots and fantasy bodies · Sprite sheets · Video models · The check
<!-- /contents -->

## The rules for every action

1. **The character reference is the truth.** Identity, proportions, silhouette, hair, clothes, accessories and colours stay as the character sheet shows them (`guides/characters.md`) in every frame. A frame that changes the costume is a bad frame, however good the pose.
2. **Key poses first, in-betweens after.** Draw or pose the key poses listed for the action, check them as a set, then fill between them. In-betweens are real poses, never a copy of a neighbour and never a blur.
3. **Arcs.** Hands, feet, head and the hips travel on curves, never straight lines or zigzags. Track one joint through every frame: its path is a smooth arc.
4. **Weight.** The body rises and falls with each step and settles after every landing. Heavy things start slowly and stop slowly; light things snap. Nothing floats unless the story says it does.
5. **Anticipation, action, follow-through.** Every big move winds up the other way first (a crouch before a jump, a pull back before a punch), happens fast, then overshoots and settles. Hair, cloth, tails and loose gear arrive a few frames after the body (overlap).
6. **Limbs keep their length.** Upper arm, forearm, thigh and shin are the same length in every frame; elbows and knees bend only the way joints bend. No extra, missing, duplicated or swapped limbs.
7. **Near and far.** In a side view, the limbs nearer the camera are a little brighter or stronger in line; the far ones are a little darker. They never swap mid-cycle.
8. **Contact is real.** A foot on the ground stays planted (no sliding) until it lifts; a hand on a ledge stays on the ledge; a punch touches what it hits. The ground line is the same in every frame.
9. **One camera.** For a cycle: a fixed camera, the same scale every frame, an orthographic or locked view, the pelvis at a steady height except for the bounce the action has.
10. **Loops close.** The last frame leads into the first like any other pair: no pop, no hold, no repeated frame at the seam.
11. **Opposites alternate.** Left and right steps are mirror moves, not the same frame twice. Arms swing against the legs (right leg forward, left arm forward).
12. **Inspect before claiming it works.** Look at every frame, compare neighbours, track the shoulder, elbow, wrist, hip, knee and ankle, check the loop seam, watch it at normal and half speed. Fix the bad frames and look again. Never call a cycle checked when it was not.

## Speed and frame counts

The speed of the action stays the same when frames are added: twice the frames means twice the frame rate, not a slower walk.

| Frames in the cycle | Playback for the same 0.64 s walk |
|---|---|
| 4 | 6.25 fps |
| 8 | 12.5 fps |
| 16 | 25 fps |
| 32 | 50 fps |

When a cycle is expanded, the approved key frames stay as they are and new in-betweens are made between them. Typical lengths at 24 to 25 fps (on twos for drawn styles, on ones for 3D and smooth pixel art):

| Action | One cycle or the whole move | Frames (sprite) |
|---|---|---|
| Walk | 0.9 to 1.1 s for two steps (a brisk walk 0.64 s) | 8 or 16 |
| Run | 0.5 to 0.7 s for two strides | 6 or 8, up to 16 |
| Sprint | 0.4 to 0.5 s | 6 to 8 |
| Idle breath | 2 to 4 s | 4 to 12 |
| Jump (on the spot) | 0.8 to 1.2 s | 8 to 12 |
| Punch | 0.3 to 0.5 s | 5 to 8 |
| Kick | 0.4 to 0.7 s | 6 to 10 |
| Weapon swing | 0.5 to 0.9 s | 6 to 12 |
| Hit reaction | 0.3 to 0.6 s | 3 to 6 |
| Knockdown and get up | 1.5 to 3 s | 12 to 24 |

## Walk

Eight key poses for two steps, starting with the right foot forward. Sixteen frames puts one in-between after each.

1. **Right contact:** right heel touches the ground ahead, left toe behind; legs at their widest; arms at their widest, left arm forward.
2. **Right down:** the right leg bends to take the weight; the body is at its lowest.
3. **Right passing:** the right leg straight under the body; the left leg passes it, knee bent, foot clear of the ground; arms pass the body.
4. **Right up:** the body at its highest; the right foot pushes off on its toe; the left leg swings forward.
5. **Left contact**, 6. **Left down**, 7. **Left passing**, 8. **Left up:** the mirror of 1 to 4.

- Heel strike, then the whole foot, then the toe-off: three distinct moments of the supporting foot.
- The hips tilt and twist against the shoulders; the head bobs with the body (lowest at down, highest at up).
- The supporting foot never slides. In a side view on the spot, it moves back along the ground at the walking speed, the same distance every frame.
- Character comes through the walk: a proud walk leads with the chest, a tired one with the head, a sneak with the knees.

## Run

Like a walk with a moment when both feet are off the ground.

1. **Contact:** the front foot lands under the knee (not far ahead), body leaning forward.
2. **Down (squash):** the landing leg bends deeply; the body at its lowest.
3. **Push-off:** the back leg drives the body up and forward, fully stretched.
4. **Flight:** both feet off the ground; the front knee high, the back heel kicking up behind; the body at its highest.
5. to 8. the mirror.

- The lean grows with speed. Arms bend near 90 degrees and pump hard, fists loose.
- Fewer frames than a walk; every one must read as part of the push or the flight.

## Idle

The character standing still is never frozen.

- Breath: the chest and shoulders rise and fall by a pixel or two, a slow loop.
- One small weight shift or a blink every few seconds, never in sync with the breath.
- A fighting idle bounces on the balls of the feet, fists up, at a steady beat.

## Jump

1. **Anticipation:** crouch, arms back, weight low. The longer the crouch, the bigger the jump.
2. **Take-off:** legs and arms stretch upward; the feet leave last (toes).
3. **Rise:** the body stretched, slowing as it rises.
4. **Apex:** a held moment, limbs tucked or spread, the slowest frames of the jump (a gravity arc: spaced close at the top, far apart near the ground).
5. **Fall:** limbs reach down for the ground.
6. **Landing (squash):** knees bend deeply, arms forward for balance.
7. **Recover:** back up to the stance.

- The path of the hips is a parabola, never a triangle. The height and the time in the air must agree (a 1 m jump takes about 0.9 s).

## Fall and land

- A fall accelerates: each frame further than the last. Hair and cloth stream upward.
- A landing absorbs the fall in the knees, hips and arms over several frames; a hard landing touches a hand or knee down. No landing that stops in one frame unless the character is a rock.

## Punch

1. **Guard:** fists up, stance set.
2. **Anticipation:** the shoulder and hip turn back, the fist pulls in slightly.
3. **Strike:** the hips turn first, then the shoulder, then the arm extends; the fist lands at full reach, the arm nearly straight. One to two frames, the fastest of the move.
4. **Impact:** a held frame (a hit-stop of 2 to 4 frames in a game) with the body behind the fist.
5. **Recoil:** the arm comes back along the same line, a little slower.
6. **Guard** again.

- Power comes from the feet and hips, not the arm alone: the back heel lifts as the hips turn.
- The other fist stays up guarding the face.

## Kick

1. **Chamber:** the knee lifts high and folds; the arms balance.
2. **Extend:** the leg snaps out from the knee (front kick) or turns over the hip (roundhouse); the supporting foot pivots.
3. **Impact:** a held frame at full extension.
4. **Re-chamber:** the knee folds back before the foot comes down.
5. **Land** in stance.

- The supporting leg stays grounded and bent; the body leans away from the kick to balance.

## Weapon swing

1. **Wind-up:** the weapon goes back and high, the body coils.
2. **Swing:** a fast arc led by the hips and shoulder; one or two smear frames are allowed in drawn styles, never motion blur in a pixel sprite.
3. **Contact or follow-through:** the weapon carries past the target.
4. **Recovery:** weight settles; the weapon returns to guard.

- A heavy weapon has a longer wind-up and recovery; a light one is quick both ways. The grip and the weapon's length never change.

## Hit reaction

1. **Impact:** the head or body snaps away from the blow, a held frame.
2. **Recoil:** the body bends around the hit, a step back.
3. **Recover** to guard, or carry on into a knockdown.

- The reaction comes from where the blow landed: a hit to the jaw turns the head, a hit to the body folds the waist.

## Knockdown and get up

- Off balance, the body pivots around the feet and falls back; the head trails, the arms fly out.
- It hits the ground hips first, then the back, then the head, with a small bounce and a settle.
- Getting up: roll to one side, a hand pushes, one knee under, then stand. Never straight up like a hinge.

## Block and dodge

- **Block:** arms or weapon come up into the line of the attack; the body braces, weight back; a small push back on impact.
- **Dodge:** the head and shoulders lead out of the line, the feet follow; a duck bends the knees, not only the waist.

## Crouch and sneak

- A crouch lowers the hips by bending the knees, not by squashing the body.
- A sneak walk is slow with long holds on each foot, the weight kept over the back foot until the front one is sure, the body low.

## Climb

- Three points of contact at all times: a hand reaches only while both feet and the other hand hold.
- The body pulls up close to the wall; the legs push. Each reach is a little arc.

## Turn

- The eyes turn first, then the head, then the shoulders, then the hips and feet.
- A turn in a sprite set needs its own frames (front, three-quarter, side, back), not a flip of the side view when the character is not symmetrical (a sword on one hip, a parting in the hair).

## Talk and gesture

- Gestures land on the stressed word; the hands rise a few frames before it.
- The mouth shapes follow the sounds (`guides/characters.md`, mouth shapes); the head moves with the phrase, not every syllable.

## Quadrupeds, robots and fantasy bodies

- **Four legs:** a walk lifts the feet in the order back left, front left, back right, front right; a trot moves diagonal pairs together; a gallop has a moment of flight. The spine flexes with the stride.
- **Robots and machines:** joints move in their designed ranges, with a small settle at each stop instead of a soft overlap; heavy parts lag.
- **Wings, tails, many limbs:** every extra part follows the body with overlap and keeps its length; wings beat with a slow down-stroke and a fast up-stroke (or the reverse for lift, but the same every beat).
- The same eight walk phases hold for any two-legged body; only the proportions and the character change.
- **Legs that walk by themselves** (a spider, a robot, uneven ground, no hand keys): each foot holds its spot on the ground while the body moves; when the body has gone further than one step length from it, that foot lifts and lands ahead of the body, and never while its diagonal partner is in the air. The body's height and tilt follow the average of the planted feet. Ideas from [Sopiro/Unity-Procedural-Animation](https://github.com/Sopiro/Unity-Procedural-Animation) (MIT), [CBerry22/Godot-4.0-Procedural-Animation](https://github.com/CBerry22/Godot-4.0-Procedural-Animation) (MIT) and WeaverDev/Bonehead (no licence, so the idea only).

## Sprite sheets

The default deliverable for a game or a pixel film:

- One horizontal strip per action (or one row per action on a sheet), equal-sized cells with padding, the same ground line in every cell, the same scale, a transparent background.
- Crisp pixel edges, the character's palette only, no motion blur, no text, no scenery, no borders inside the cells.
- Delivered as: the transparent PNG sheet, a looping GIF preview, and a note of the frame count, cell size, frame rate and cycle length.
- Default when the maker says only "animate this character": a right-facing side view, 16 frames, 25 fps, 0.64 s, a seamless loop.
- A sprite engine and drawing method that keeps every frame consistent: `guides/tools/pixelcore.md`.

## Video models

A video model does not know these poses by name, and fills in a generic movement. For an AI clip of a person moving:

- One action per clip, described by its key poses in order ("he crouches, springs up, tucks his knees at the top, lands with bent knees and arms forward"), never "an epic jump".
- The camera is fixed or moves slowly; the lens, light, film stock, digital or film and the aspect ratio are named (`guides/ai-video.md`).
- Audit it at 4 frames a second: sliding feet, extra limbs, limbs that change length, a landing with no bend, a hit with no contact are all rejected (`gate.mjs`).

## The check

```
node scripts/cycles.mjs sheet.png --cells 16 [--fps 25] [--loop yes]
node scripts/cycles.mjs walk.gif
node scripts/cycles.mjs frames/            (a folder of numbered PNGs)
node scripts/cycles.mjs test
```

It reads every cell (or frame) and fails (exit 2) on:

- **scale:** the character's height changes by more than 6 % between frames (outside a jump or crouch, which can pass `--kind jump`);
- **ground:** the lowest solid pixel (the feet) leaves the shared ground line by more than 2 px in a walk, run or idle;
- **drift:** the body's centre wanders sideways by more than 8 % of its width in a cycle on the spot;
- **duplicates:** two neighbouring frames that are the same picture (a copied frame instead of an in-between);
- **seam:** the last-to-first change is more than twice the usual change between neighbours, or zero (a held frame at the loop);
- **cells:** a sheet whose width is not a whole number of cells, or a cell touching its edge (no padding);
- **speed:** frames and fps that do not give the intended cycle length (`--seconds`).

It writes a frame strip with the ground line and each frame's box drawn on it, for the eye: the numbers say where to look, the eye decides (`guides/audit.md`). The joint-by-joint review (rule 12) is still done by looking.
