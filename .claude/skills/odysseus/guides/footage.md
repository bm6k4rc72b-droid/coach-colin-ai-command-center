# The maker's own footage: log it once, find it, cut it, check it

**Use it for** a film cut from real clips: the maker's own camera or phone footage, screen and phone recordings, or footage someone else filmed that the film uses as proof. **Not for** made shots (AI, Blender, code films): those have their own checks (`scripts/dailies.mjs`).

Everything here is free code; only ffmpeg is needed, and nothing is installed without the maker's yes.

## Log the footage once

`node scripts/footage.mjs log footage/` reads every clip once and writes a small file beside it (`clip.mp4.footage.json`): its facts (length, frame rate, when and on what it was filmed), and for every second whether it is usable (sharp, steady, not too dark or blown out). The next run skips every clip it has already read, so long footage is never watched twice. The scores are made for camera footage: a graphic or a drawing on a white page counts as blown-out white and comes out unusable, so don't log made shots with it.

Then `node scripts/footage.mjs describe footage/` makes one contact sheet per clip that has no description yet. Look at each sheet once and write what is in it (who, what, where, the action) and a few tags into its file. That one description is what every later search and pick reads; nothing is guessed for you.

## Find a shot

- **By words:** `node scripts/footage.mjs search "dog running on the beach" footage/` ranks the clips by their description, tags, spoken words and name, with the best usable stretch of each.
- **By a picture:** `--like screenshot.png` finds the clip that looks most like a still (a frame from a reference, a screenshot). It compares colour and layout, not meaning: it finds the same place or shot, not "any dog".

## A clip for every line

`node scripts/footage.mjs pick script.txt footage/ --edl edit/cut.edl` gives each line of the script the clip that matches it best, cut to the line's length from that clip's best usable stretch, and a clip is used twice only when nothing else fits. Check `picks.json` (each pick says why) and open the EDL in the editor as the rough cut.

## Hand the cut to an editor

`node scripts/handoff.mjs <project> --format all` writes the cut three ways: an EDL (any editor), Final Cut XML (`cut.fcpxml`: Final Cut Pro and DaVinci Resolve) and OpenTimelineIO (`cut.otio`: Resolve, Kdenlive and others). Fix the last details there by hand; the free DaVinci Resolve is enough.

CapCut and JianYing have no open import format, so there is no draft file for them: export the film and its captions (`.srt`) and lay them in CapCut.

## A look made from the footage

`node scripts/tracklook.mjs clip.mp4 --look green` finds what moves in the clip and draws the "machine vision" look over it: corner brackets that follow each moving thing, its id and speed, a scan line and a frame counter. The readouts are true measurements of the clip; it never invents labels like "PERSON 98%". It is made for filmed footage with real movement (a street, a crowd, traffic, a drone shot); on a drawn film on a plain white page it puts boxes in empty space, so check a few frames before using it there.

## Putting something new into real footage

A new object or person added into a filmed shot so it moves with the camera: track the shot first (Blender's motion tracker, free), solve the camera, put the object in the solved 3D scene, light it to match and render it over the plate with a shadow catcher (`guides/blender.md`). An AI video edit can do it in one step on short clips, but check every frame for drift (`guides/ai-video.md`). The idea of inserting with matched motion is from PISCO (Apache-2.0).

## The maker's editing style, kept

When a channel has a look the maker likes (caption style, cut rhythm, keyword cards, sound), measure three finished reels the same way with `scripts/study.js`, write the numbers down once as the channel's house style, and check every new cut against them with `scripts/pace.mjs` and `scripts/edit.mjs` (the recipe for that kind of video). A finished film made in code is already a template: its words, clips and colours are inputs, so a new version swaps those and renders again with no new writing. The ideas are from video-editor-architect and leclap (both MIT).

## Footage someone else filmed

Before a viral clip or a photo is shown as proof, check where it came from: `node scripts/footage.mjs verify clip.mp4` prints the file's own facts (date, device, the app that last saved it, a location if there is one) and saves keyframes to drop into a reverse image search (Google Lens, Bing Visual Search, Yandex Images). Then answer by hand:

1. Where was it first posted, by whom, and when? The earliest copy is the one to credit.
2. Does the place match (signs, roads, buildings, the skyline)?
3. Does the weather match the date? `node scripts/weather.mjs <place> <date>`.
4. Do the shadows match the time of day (`guides/lighting.md`, "The hour is the sun's height")?
5. Has it been cut, slowed, mirrored or cropped from a longer clip?

A clip that fails any of these is not shown as evidence. One that passes carries a source and date tag on screen (`guides/captions.md`, "Evidence tag on real footage") and is cleared for use (`guides/rights.md`).

## Recording screens, phones and terminals

Desktop screen recordings: `guides/tools/openscreen.md`. Phones and terminals: the same guide, "Phones and terminals".
