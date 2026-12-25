# Gutterlight

A neon-noir brawler for the browser. The city of Carrow Deep had a lighthouse once. Then the Provost rang his bell and told everyone that light had to be earned.
Pick who carries the lamp, steal the light out of neon signs and fight with it. The world, people, story, signs, levels, sounds and score are original.

Play: <https://bm6k4rc72b-droid.github.io/coach-colin-ai-command-center/gutterlight/>

| | Keyboard and mouse | Gamepad |
|---|---|---|
| Move, look | W A S D, mouse | Sticks |
| Leap, hold in the air to glide | Space | A |
| Strike, in the air: fall on someone | Left click or J | X |
| Turn a blow when the marks close | Right click or K | Y |
| Pole: slow, wide, breaks shields | F | RT |
| Hook a ledge, a person or a drone | E | RB |
| Hold to draw light from a sign | Q | LB |
| Let a cell go | R | Right stick click |
| Slip away, hold to run | Shift | B |
| Keep low, see through walls | C, V | LT, View |

Phones and tablets get thumb controls. Teal cells jump between people, orange cells burst, pink cells mend you, white cells blind the street. A drained sign leaves a dark place, and nobody can see you there.

Eight people can carry the lamp, each with their own weapon and gift: Bjorn, the Cutthroat, the Greenwood Ranger, the Gilded Wing, the Wolf-Shroud, the Wolfhead, the White Pilgrim and the Lamplighter. Press F near a friend to talk; the first time, they give you something.

Eight bells: the roof, Neon Row (the Berserker), Three Keys (the Stormwraith), Skywatch (the Iron Shogun), the Provost, the Winter Queen, the Storm Keeper, and the Fire Under the City. After that, the endless Long Night.

## How it is made

* `tools/kit.py`, `tools/city.py`, `tools/bake.py`: the city, built in Blender and lit with Cycles; `tools/pack.py` packs it for the page.
* `tools/people.py`: the six characters, built in Blender. `tools/moves.py`: their moves, fitted from motion capture.
* `tools/sounds.py`, `tools/score.py`, `tools/voices.py`, `tools/soundlist.py`: every sound from recipes, the score, the voice lines.
* `tools/giants.py`: gives the three giants bones. `src/bosses.js`: their arms reach with two-bone inverse kinematics. `src/fx.js`: branching lightning, and ground that breaks along Voronoi cells on the graphics card.
* The Raven's Creed people come from the owner's own game in `ravens-creed-web/`.
* `src/`: the game. `npm install --legacy-peer-deps`, `npm run build`, `npm test`.

## Thanks to

three.js, postprocessing, n8ao and Rapier for drawing and physics; Blender; MakeHuman base meshes (CC0); Quaternius Universal Animation Library (CC0) and the CMU Graphics Lab Motion Capture Database for movement;
Poly Haven surfaces (CC0); Kokoro-82M voices (Apache-2.0); the MuseScore General sound bank (MIT) through FluidSynth; Chakra Petch and Six Caps typefaces (OFL).
