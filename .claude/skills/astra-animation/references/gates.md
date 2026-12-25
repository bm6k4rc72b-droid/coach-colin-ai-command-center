# Gates: prove the film before and after the render

`check_film.py` passed the first blind-test film with no flags. An independent judge gave it 6 out of 10. File checks prove the file. These gates test the film. Run them in order, because each one is cheaper than the next.

| Gate | When | Passes when |
| --- | --- | --- |
| 1. Shot sheet | Before any scene work | Every line of the sheet below is filled in |
| 2. Style frame | Before animating | One lit frame of the key action clears the light and object tests below. Show it to the user if they are around |
| 3. Motion | On the grey blocking, and again after every retime | `motion_check.py` exits 0, or each flag has a written reason |
| 4. Handoff strip | Before the full render | Frames through the transfer, two either side of contact, show touch, contact and reaction |
| 5. Judge | On final-quality stills, then on the finished film | 8 out of 10 or better from someone who did not build it |
| 6. File | On the delivered file | `check_film.py` exits 0 and the file was watched with sound |

Scale it to the piece. A single shot of a few seconds needs gates 2, 3 with `--shot`, 4 and 6. A film with a brand on it needs all six.

## Gate 1: the shot sheet

Write one answer for each. A blank is a gap the judge will find later at a much higher price.

- **Action:** who does what, and what someone can do afterwards.
- **Hero object:** the part of the product that leaves the screen as a solid object, its bevel and thickness, and where it lands.
- **Carry:** what touches the object on every frame, and the frame where it changes hands.
- **Light:** key, fill and rim, the accent hue, and what else in the set was stripped of that hue.
- **Turn:** the moment the world's light changes, and why.
- **Cameras:** at least two grammars, with the frame where one becomes the other.
- **World:** three fixed things the hero passes, one of them near the lens.
- **Ending:** the frames for the result and for the brand lockup, at least one second for the brand.

## Gate 2: light and object, on one still

- Shrink it to 240 pixels wide in greyscale. The subject must still separate from the background. If it does not, the light is flat.
- The lit side of the face or hero object is clearly brighter than the shadow side, and a rim marks the edge against the background.
- Count what carries the accent hue. Only the product action should.
- Cover the screens in the scene. If the product disappears with them, it is still behind glass.

## Gate 3: motion, measured

[motion_check.py](../scripts/motion_check.py) needs only sampled positions, so it runs on grey boxes in seconds. Its header documents the JSON.

From Blender, without rendering or saving:

```sh
blender -b scene.blend --python-exit-code 1 -P scripts/export_motion.py -- --out motion.json --hero Head --item Parcel --grips Hand.L Hand.R --world Lamp Shelf Door --contacts 60 90 210 --carry 62 240 --journey 90 210 --result 300 359 --brand 360 450
python -B scripts/motion_check.py motion.json
```

From Three.js, return the camera, hero, item and grip positions from the function that poses the frame, as `animate` does in [the lesson](../examples/handoff/shot.mjs), and write them out. `python -B scripts/render_lesson.py ../mote.json --motion` shows the whole route.

| Flag | What the viewer sees | Fix |
| --- | --- | --- |
| Velocity jumps | A tick or a pop | Match tangents. List real launches, catches and landings as contacts |
| Grip slides | The object floats off the hand | Parent it to the hand for the whole carry. Release only on the frame it touches the target |
| World passes too slowly | Hovering | Bring set pieces near the lens, let the hero lead the camera, shorten the crossing |
| One camera grammar | A demo reel of one move | Change the kind of move at the story's turn |
| No result or brand | A film that just stops | Give both their own frames |

End the carry span on the release frame. A span that ends early hides the most common fault, the item leaving the hand before it reaches the target. Read `not_checked` too: those things were not measured.

The world-speed limit of 0.35 frame widths a second sits between two films: 0.28 was judged to hover, 0.63 was not. Treat it as a prompt to look, and pass `--world-min` when a slow move is the point. The check cannot see light, faces, meshes intersecting or taste.

## Gate 5: the judge

Use a fresh agent or a person with no knowledge of your plan. Give them the frames at full size (opening, each action's extreme, the transfer, the result, the ending), the target frame, and only this:

> Score this film against the target out of 10: composition and camera (0-3), light and colour (0-3), objects, materials and type (0-3), detail (0-1). Then answer yes or no, with the frame that shows it: Is the product a solid object at the key moment? Is the carried object held on every frame until it lands? Is there a visible key, fill and rim, and one reserved accent colour? Does the world pass under the journey? Does it end on a brand object with depth? Each "no" caps the total at 7. List every gap as a cause and a fix. Do not round up.

Use the user's approved style frame or reference as the target. With neither, use the [V21 frame sheets](../docs/media/v21-03-sharing.jpg) for finish only, never for characters or brand. Fix the lowest category first and judge again. If two rounds gain less than a point, change something large: the camera, the lighting setup or the hero asset. Still stuck, show the user the score and the gaps. If no independent judge is available, say so in the report.
