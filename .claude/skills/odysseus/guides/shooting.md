# Shooting guide

Filming yourself, your hands, a product or a place is often the cheapest, most trusted and most original part of a video: nobody else has your shots. This guide covers gear by budget, camera settings, framing, light and sound on set, talking to camera, b-roll, coverage, the shooting order, files, permission and safety, at three levels. For shot sizes, angles, lenses and moves read `guides/camera.md`; for light, `guides/lighting.md`.

```sh
node scripts/make.mjs --shoot script.txt --out shoot.md     # filming order by place and set-up, widest first, with a checklist
node scripts/camera.mjs --pick talking-head                 # size, angle, lens, move and rig for a kind of video
```

<!-- contents -->
**Contents:** Gear by budget · Camera settings · Framing · Light on set · Sound on set · Talking to camera · B-roll · Coverage and continuity · The shooting order · Files · People, places and permission · Safety · No slop when shooting · Check before you leave the set · Levels
<!-- /contents -->

## Gear by budget

Buy in this order; each step fixes the biggest remaining problem.

| Step | Buy | Fixes |
|---|---|---|
| 0 | Nothing: the phone you have, a window, a quiet room | Most first videos |
| 1 | A tripod or phone clamp | Shaky, crooked, "amateur" pictures |
| 2 | A microphone (a clip-on wireless mic or a wired lavalier) | Echo and distant voice: viewers forgive picture, not sound |
| 3 | One soft light (an LED panel with a diffuser, or a lamp with a shade) | Dark or flat faces on cloudy days and at night |
| 4 | A small gimbal | Smooth walking shots |
| 5 | A camera with a larger sensor and a fast lens | Background blur, low light, more control in the grade |

Buy a better camera last, after the sound and the light in this list.

## Camera settings

- **Resolution:** 4K if the phone or camera handles it without overheating; it lets you crop and reframe vertical versions. 1080p is fine for Shorts.
- **Frame rate:** pick one for the whole video, usually 30 (24 for a film look, 25 in Europe). Shoot 60 only for slow motion.
- **Shutter:** about double the frame rate (1/50 at 24 or 25, 1/60 at 30). Most phones do this in their video or "pro" mode; a faster shutter makes motion stutter.
- **Lock focus and exposure** on the subject (tap and hold on most phones) so they don't hunt mid-shot.
- **White balance:** set it, or at least don't mix daylight and warm bulbs on the same face (`guides/lighting.md`).
- **HDR and "cinematic" modes:** off unless you will grade and export HDR (`guides/colour.md`). Portrait-mode blur often cuts hair and edges badly.
- **Stabilisation:** on for handheld phone shots; off on a tripod.
- **Lens:** the phone's 2x or 3x camera for faces, the main camera for places, the ultra-wide almost never on people.

## Framing

- **Eyes on the upper third**, a little headroom, a little more space on the side the person looks toward.
- **Lens at eye height** for people talking to camera. A phone held low looks up the nose; held high looks down on them.
- **For vertical video**, keep faces and key action in the middle band, out of the app's buttons and captions (`guides/captions.md`). If you need both shapes, shoot 4K horizontal with the subject centred, or shoot two takes.
- **Background:** depth (the subject away from the wall), one or two objects that say something about the person, nothing bright behind the head.

## Light on set

- **Face a window** or sit beside it; the window is a big soft key light. Turn off the ceiling light.
- **Put the subject a step away from the wall** so their shadow falls out of frame.
- **One side brighter than the other** gives shape (`guides/lighting.md`); a white board or sheet fills the dark side if it is too dark.
- **Don't mix colours** on the face: daylight from the window and a warm bulb together give orange and blue patches.
- **Check on the phone screen at full brightness and at half:** no blown-out forehead, no black eyes.

## Sound on set

Sound decides whether people keep watching. Get it right here; it can't be fully fixed later (`guides/sound.md`).

- **Mic close to the mouth:** a clip-on mic 15 to 20 cm below the chin. The phone's own mic at arm's length sounds like a bathroom.
- **A quiet, soft room:** curtains, a bed, a sofa, clothes in a cupboard. Hard empty rooms echo.
- **Turn off** fridges, fans, air conditioning and notifications.
- **Record 30 seconds of room tone** at each place, with nobody speaking. The edit uses it to fill gaps.
- **Watch the levels:** loud parts should not hit the top. Do a test line and play it back with headphones.
- **Wild lines:** if a line got lost under noise, record it again on the spot, at the same distance.

## Talking to camera

- **Talk to one person.** Look into the lens as if it were a friend's eyes.
- **Short sections, many takes.** Do one idea at a time, then the next. Start each take with a beat of silence and end with a beat, so it can be cut.
- **Bullet points, not a script read aloud,** unless you use a teleprompter app placed right beside the lens.
- **Energy is a notch above normal.** The camera flattens people; what feels too much on set reads as normal on screen.
- **Change the size between points** (medium, then medium close-up) by moving the camera or by shooting 4K and punching in later (`cut-in-shot`).

## B-roll

B-roll is the pictures under the voice. Shoot more than you think:

- **The five-shot sequence** for any action: a close-up of the hands, a close-up of the face, a wide, over the shoulder, and one unusual angle. Together they cut into a smooth scene.
- **Details:** the object, the texture, the screen, the label, the place's sign.
- **Hold each shot for 10 seconds** without moving, even when you plan a short cut; the edit needs handles.
- **Movement in the frame,** not of the camera: steam, hands, cars, people walking past.

## Coverage and continuity

- **Wide first:** the master shot of the scene, then the closer shots (`guides/camera.md`).
- **Keep to one side of the line** in conversations, and match eyelines.
- **Continuity:** the same clothes, the same cup half-full, the same light direction across a scene. Take a photo of the set before you change anything.
- **Cut on action:** repeat the action in each shot (picking up the cup) so the edit can cut in the middle of the move.

## The shooting order

Film by set-up, not in story order. Every time the camera, the lights or the place change costs time:

```sh
node scripts/make.mjs --shoot script.txt --out shoot.md
```

It reads the board script (add `AT: kitchen` for the place and `WHO: Sara` for who is in it), groups the shots by place and camera angle, orders each group from widest to closest, suggests the lens for each size, and adds a checklist before each set-up and before leaving each place. Tick shots off as you go.

## Files

- **Copy everything to two places** before you format a card or delete from the phone.
- **Rename by date and place,** keep originals, and note the best takes while you shoot (a voice note "take three was the one" saves an hour).
- **Same frame rate and resolution** across every clip in the video.

## People, places and permission

- **People you film:** get a simple written OK (a release) from anyone recognisable who is the subject of a shot, and from parents for children.
- **Private places:** ask the owner. Shops, gyms and offices often say no to filming.
- **Public places:** rules differ by country; be careful with faces of strangers, number plates and screens.
- **Music playing on set** gets videos blocked. Turn it off and add licensed music in the edit.
- **Drones:** follow your country's rules and registration; never over crowds.

## Safety

- No filming while driving. No stunts, heights, roads or water for the shot.
- Check batteries and cables; LED lights get hot.
- Tell someone where you are when filming alone in remote places.

## No slop when shooting

- No handheld wobble without a reason; a tripod costs less than a re-shoot.
- No echoey phone-mic sound.
- No ultra-wide lens on faces.
- No ring light reflected in glasses, no window blown out behind a dark face.
- No unlicensed music playing in the background.
- No "cinematic" filter instead of light.

## Check before you leave the set

1. Every shot on `shoot.md` is ticked, with the best take noted.
2. Room tone recorded at each place.
3. Cutaways and the five-shot sequence for each action.
4. Sound checked on headphones.
5. Files copied to a second place.
6. Releases signed by anyone recognisable who is the subject.

## Levels

**First video.** Phone on something steady, at eye height, facing a window, in a quiet soft room, with the mic as close as you can get it. One idea per take. Hold every b-roll shot for 10 seconds.

**Getting good.** A clip-on mic, one soft light and a tripod. Locked focus and exposure, one frame rate, 4K for reframing. A shooting order from `make.mjs --shoot`, room tone at every place and the five-shot sequence for every action.

**Pro.** A planned look tested before the shoot day, a camera with a larger sensor and lenses chosen per scene, separate sound, continuity photos, a call sheet, releases and permits, and a second person on sound or camera.
