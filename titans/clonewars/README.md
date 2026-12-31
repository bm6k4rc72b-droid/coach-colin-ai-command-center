# Clone Wars: Geonosis

A personal browser squad shooter. You lead Rex, Cody, Echo and Fives on a Geonosis desert assault. Orders go in by voice, by typing (Wispr Flow and similar dictation apps work in the talk box), or by the order wheel.

This game reuses Ombra Protocol's ideas: squad orders, trust, skill training, memory, terminal hacking, alarm and reinforcements, a gunship threat, and Rapier debris. Ombra's own files are unchanged. The shared titans renderer is not included, because that renderer turns tone mapping off. This game turns ACES on.

Star Wars names are used here because this is a personal project.

## Play

```
cd titans
npm install
node build.mjs clonewars
```

Open `titans/clonewars/clonewars.html` in Chrome. The published copy is meant to live at `/clonewars/`.

- Deploy, then pick Jedi (blue or green saber) or a clone. Armour and weapons come before the canyon.
- WASD move, mouse look, click to fire, F to hack or swing the saber, right mouse to help deflect bolts.
- 1 saber or rifle, 2 DC-15S, 3 thermal detonator, 4 rocket.
- X or Q opens the order wheel. T opens the talk box. V starts the microphone.
- Two ways through: rocket or breach the tower, or hack the bunker terminal on the left.

## What works

- Title, kit screen, desert mission, squad HUD, compass, order wheel, typed orders, Web Speech orders.
- Rex, Cody, Echo and Fives with roles, trust, skill training and a short memory of orders.
- B1 battle droids, B2 super battle droids, turrets. They hold until you close, fire, or raise the alarm.
- Alarm, reinforcements, a friendly LAAT pass, and a Separatist gunship after the alarm.
- DC-15A, DC-15S, rocket, thermal detonator, lightsaber melee and bolt deflection.
- Tower collapse from a rocket or from the hack, with Rapier debris, fireball, dust, camera kick and slow motion.
- ACES tone mapping, bloom, n8ao contact shadows, desert haze. Bolts, sabers and explosions stay bright in the haze.
- Motion matching from Ombra's `motion.bin` when the pack loads. Otherwise a procedural walk.
- Adaptive score and synthesised blaster, saber, droid and explosion sounds.

## What is stubbed

- The clone armory is a stub screen. The desert kit already carries the weapons.
- The Geonosis droid foundry level is not in this pass.
- Characters are procedural models that read as clones, a Jedi, B1s and B2s. They need a Blender art pass.
- Droid voices are captions plus short synth barks, not recorded "Roger roger" lines.
- Choices carry in `store.path` for the next mission, but there is only one mission so far.
- Webcam hands, phone gun, and Ombra's in-browser language models are not ported.

## Next passes

1. Geonosis droid foundry: catwalks, molten glow, destructible crates, turrets, live squad roles.
2. Blender character art for Phase I clones, Jedi robes, B1 and B2 silhouettes.
3. Clone armory with parts, like Ombra's weapons lab.
4. Recorded squad and droid lines, and a fuller adaptive score.

## Test

```
cd titans
node tests/clonewars.mjs
```

`SHOT=/opt/cursor/artifacts node tests/clonewars.mjs` writes the smoke-test pictures.
