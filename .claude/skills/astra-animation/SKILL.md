---
name: astra-animation
description: Teach, create, render or review cinematic 3D product films and SaaS launch videos in the Astra 6.3 style. Use for continuous camera movement, expressive mascots, physical UI handoffs, beat-synced motion, original songs, narration, recorded sound effects, mixing, and checking renders before delivery.
---

# Astra Animation

Make the product action legible on mute. Give the audience one thing to follow as the camera moves and one emotional payoff when it lands. When asked for a finished film, deliver playable media and verify it.

## Learn the motion first

This folder is a portable brief for any model. Read [the motion lesson](references/teach-motion.md) when learning the style, teaching another model or starting a new animation. Follow it even if no rendering tools are available. Then work through [the four-second exercise](examples/handoff/LESSON.md) for timing, weight and camera tangents. It is a study, not a finished film: do not copy its lighting, colour or ending. Study the [reference film](https://trypragma.xyz/#team-film) and the frame sheets in `docs/media`. Transfer the principles to the user's own product. Never reuse Pragma's characters, brand, soundtrack or claims for another product.

## Pass the gates

A film can pass every file check and still be a 6 out of 10. [Gates](references/gates.md) holds the shot sheet, the still test, the measured motion check, the judge's prompt and the pass bar. They enforce [Five things models miss](references/teach-motion.md#five-things-models-miss):

1. **Take the product off the glass.** The key product moment is a solid, lit object.
2. **Keep the handoff in the hands.** The carried object is held on every frame until it lands.
3. **Shape the light and save one colour.** Key, fill and rim, with the accent hue kept for the product action.
4. **Let the world pass under the journey.** Near set pieces slide by, and the camera uses at least two kinds of move.
5. **End on the brand.** A 3D lockup with its own hold.

Fill in the shot sheet before building. Run [motion_check.py](scripts/motion_check.py) on the grey blocking, before any lighting or full render. Hand final-quality stills to an independent judge and rework until they score 8.

## Choose the job

- **Continue a render.** Identify the last approved picture, audio, timeline, project and pending changes. Inspect running jobs and actual outputs. Preserve approved files. Resume missing sections where the source and render settings match. Keep timing, voice, credits and mixes unless the brief changes them.
- **Review or revise.** Find the exact cut. Watch with sound at speed, inspect suspect frames and listen again without the picture. Link each proposed change to a time, a visible or audible symptom and a way to check the result. Distinguish missing frames, duplicated poses, discontinuous camera velocity and playback overload. If only stills or silent tracks are accessible, say which evidence you used. Apply changes only when requested.
- **New film.** Establish the audience, product truth, one defining action and why it matters. Match the actual interface, assets, brand, licensing and requested duration. Use Three.js when the scene is mostly interface and hard surfaces or must rebuild quickly, and Blender when fur, cloth, soft light or acting carry the film. Follow the user's choice if they made one. Resolve routine creative choices from the brief. Select or build a score and choose where the refrain, reveal and final hold land. Write a compact beat sheet with time, action, point of view, camera movement, sound and handoff to the next scene.

## Direct the film

For new animation or significant changes, use [Direction and sound](references/direction.md). Start with the hardest handoff and one close-up at delivery size. Evaluate silhouette, eye line, timing and readability before extending the setup.

1. Give the opening a cause and a reaction. Let a physical action awaken the product or character. Reveal the larger space through the same move.
2. Carry a recognizable object, gesture or line of travel into each transition. Preserve screen-space position, size, velocity, gaze and lens continuity across scene changes. Put the sharpest acceleration in the travel and let the audience read at the landing.
3. Give the main capability more screen time and a clearer outcome than supporting features. Show the state before, the action, who receives it and the new capability in use. Keep detail subtle and subordinate to the active face, text or control.
4. Sample camera, rigs, interface, pointer and effects from one absolute film clock. [Motion helpers](scripts/motion.mjs) supply frame-accurate beats, continuous 3D paths and a controlled arch with optional rebound. Use a shared rig and actual depth, contact, parallax and light response for hero shots.
5. Keep dialogue, lead vocal, instrumental, room tone and foley on separate stems when available. Time contacts to measured transients. Listen for word collisions, repeated stock hits and changes in voice. For variants, lock the picture and switch only the requested audio and caption tracks.

## Make the sound

Follow [the sound recipe](references/audio.md): how the V21 song was written, generated, separated and fitted to the picture, how the narration was directed, how recorded effects were placed and how it was mixed, with the settings used. Use it to make an original soundtrack for the new film. The tools here are [spoken lines](scripts/speak_film.py) and [mixing to any duration](scripts/mix_film.py). Listen for intelligibility, confirm the transients against the picture, and close the mix around the main product action.

## Render and verify

Use [Render and delivery](references/delivery.md) for offline capture, exact reel joins, exporting and troubleshooting. Render in short batches that can resume, so a crash costs one batch. Run [check_film.py](scripts/check_film.py) for constant-frame-rate masters. A timestamp check cannot establish smooth motion by itself. Inspect real decoded frames, listen through transitions, and test the delivered files in their intended player.

Keep the approved version and reproducible sources. Remove only expendable intermediates from the current job after verification, within the user's cleanup scope. Deliver clear links to the requested cuts and any review player. Report what changed, the judge's score and open gaps, actual dimensions, duration, frame rate, tests and remaining limitations. Distinguish rendered 3D resolution from embedded raster assets.
