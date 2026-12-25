# Frame study: one move read to the frame, rebuilt, and checked

`brain.mjs study` measures a whole film: cuts, pace, words, sound. The Lab (`guides/lab.md`) measures a whole shot: the camera, the grade, the grain. This guide is for the smaller, harder thing: **one moving element copied exactly**. A title that slides in, a logo sting, a transition, a counter, a UI widget, a hover on a web page. The tool is `node scripts/framestudy.mjs`, one script with subcommands, and its numbers decide, not the eye.

It was ported from the reanimate skill (credit at the end). Nothing to install: Node, ffmpeg and, for web pages only, Chrome or Edge.

<!-- contents -->
**Contents:** The rule: frames, not memory · The commands · The motion spec (spec.md), written before any rebuild · Where each number comes from · The frames-only rule (easing without a value track) · The patterns (name the spec's Pattern from this table) · The virtual clock (web capture) · Verify: compare until it matches · Canvas and WebGL (method only: not ported) · Where it plugs in · Credit
<!-- /contents -->

## The rule: frames, not memory

Every number in a motion spec comes from a frame, a track or the page's own declarations, and says which. Never write "ease-out, about half a second" from watching it play once. Playback hides everything that matters: the first frame that moves, the frame it settles, the overshoot that lasts two frames, the stagger between letters.

Read in this order, and stop at the first source that answers:

1. **What the page declares** (web only): `inspect.json` from `capture` lists every CSS and Web Animations animation with its duration, delay, easing, iterations and keyframes, plus the `@keyframes` rules, fonts and libraries. A declared value beats a measured one.
2. **A value track**: `track.json` (`capture --track` for a page, `track` for a video) gives a position, size or opacity on every frame. `ease` fits it.
3. **The frames alone**: `activity` says when the picture changes and how the change is spread over time. Use this when nothing can be tracked (a texture, a wipe, a shader).

## The commands

| Step | Command | What it gives |
|---|---|---|
| Probe | `framestudy.mjs frames ref.mp4 --probe` | size, frame rate and length |
| Frames | `framestudy.mjs frames ref.mp4 --out f --fps 25 --start 0:03 --end 0:05 [--crop x,y,w,h]` | `f/0001.png ...` and `frames.json` (frame i is at start + (i-1)/fps) |
| Sheets | `framestudy.mjs sheet f --out sheet.jpg` | contact sheets, 36 frames a page, each labelled with its number and time |
| Web capture | `framestudy.mjs capture <url or page.html> --out cap --selector ".hero" --track ".hero h1, .hero .cta" --trigger load` | `cap/frames/`, `inspect.json`, `track.json`, `capture.json`, `video.mp4`, on a virtual clock (below) |
| Track a video | `framestudy.mjs track ref.mp4 --out track.json [--region x,y,w,h] [--bg auto]` | the centre, box, area and brightness of what moves against the ground, every frame |
| Easing | `framestudy.mjs ease --track track.json --prop cx` (page: `--selector ".hero h1" --prop translateY`) | delay, visible duration, overshoot, the easing family, the five best named curves with their fitted duration and start |
| Activity | `framestudy.mjs activity ref.mp4 [--region ...]` | how much changes each frame, as bars; the motion window; the family by the frames rule |
| Spec | `framestudy.mjs spec spec.md --from cap` (or `--from ref.mp4`) | the motion spec, rows filled from what was measured |
| Compare | `framestudy.mjs compare ref.mp4 mine.mp4 --out cmp --sheet cmp/sheet.jpg` | the timing offset, start, end and duration errors, the two families, where they diverge; exit 2 on a miss |

`brain.mjs study` now also writes `spec.md` beside `study.md`: one row per shot with where its motion starts, how long it runs and its easing family, read from the frames. It is the starting point; name each element and fill its from and to before any rebuild.

## The motion spec (spec.md), written before any rebuild

```
# <name> motion spec
Target: <url, file and the element>   Viewport: 1440x900   Fps: 25
Destination: <where the rebuild lives: a Remotion comp, a film page, Blender, a web component>
Fidelity: motion-faithful | pixel-faithful | mixed

## Structure (static)
| element | role / selector (ref -> rebuild) | box at rest (x,y,w,h) | notes (overflow, z-index, origin, clip) |

## Timeline (t = 0 is the trigger)
| # | element | property | from -> to | start ms | duration ms | easing | stagger / repeat | source |
| 1 | h1 .line:nth-child(1) | translateY, opacity | 40px -> 0, 0 -> 1 | 120 | 800 | cubic-bezier(0.22,1,0.36,1) | +80 ms per line | inspect.json |

Trigger: load | enters viewport | hover | click | scroll-linked | loop every N ms
Total length: N ms   Last visible change: N ms
Pattern: <a name from the table below>
## Style facts needed for the motion
## Additions (mixed only)
```

The **source** column is not optional: `inspect.json`, `track.json + ease`, `frames (activity)` or `sheet, frames 12-31`. A row whose source is "watched it" is not finished. Every row becomes a check later: its start and duration against `compare`, its curve against `ease --compare-track`.

## Where each number comes from

- **Start** (ms after the trigger): the last frame at rest, then the fitted start between it and the first frame that moved (`ease` prints both). On a sheet: the first frame where the element differs from the one before.
- **Duration**: the fitted duration from `ease`, not the visible one. Expo and quint curves spend their last fifth within one per cent of the end, so the visible duration reads short; the fit searches 0.8 to 2 times the visible length and four start points inside the first frame gap.
- **From and to**: the first and last values of the track (px, opacity, scale). Transforms are read from the computed matrix, so a rotate and a translate come apart.
- **Easing**: the family by the frames rule, then the best named curve. Overshoot over 2 % of the travel means a back curve or a spring, whatever the fit says.
- **Stagger**: the start of each sibling minus the one before. Equal steps are a stagger; growing steps are an eased stagger.

## The frames-only rule (easing without a value track)

Take the motion window (first changed frame to last) and ask how far the move has got at one third and at two thirds of its time. With activity, "how far" is the share of all change seen so far; with a track, it is the share of the travel.

| at 1/3 | at 2/3 | family |
|---|---|---|
| about 0.33 | about 0.67 | linear |
| low (under 0.27) | high, the two adding to about 1 | ease-in-out |
| more than half the way | nearly done | ease-out |
| little | still under half | ease-in |

Exact references: an ease-in cubic is at 0.04 and 0.30, an ease-out cubic at 0.70 and 0.96, an ease-in-out cubic at 0.15 and 0.85, linear at 0.33 and 0.67. The rule reads the family; a named curve needs a track. It works when one thing moves over a plain ground; a busy background, a camera move or two elements at once need `--region` around the one element.

## The patterns (name the spec's Pattern from this table)

| Pattern | What the frames show | How to rebuild it |
|---|---|---|
| fade-up stagger | siblings rise 8 to 40 px while fading in, each a fixed step later | one tween per item, delay = index x step |
| text reveal | letters, words or lines enter one after another, often from under a mask | split the text, the same tween with a stagger; a clip on the parent for "from under" |
| clip/mask reveal | an edge sweeps across: the element is uncovered, not moved | animate a clip-path inset or a mask position, never the element |
| scale-in | grows from 0.8 to 0.95 to 1 with a fade, often a slight overshoot | scale plus opacity; a back curve if it passes 1 |
| hover lift | on hover: up 2 to 8 px, a shadow grows, 150 to 300 ms; back on leave, often faster | two states with a transition; measure enter and leave apart |
| marquee | a constant-speed loop, no easing, seamless at the wrap | translate by one copy's width, linear, repeated |
| scroll-linked | progress follows the scroll position, not time; stops when the scroll stops | drive it from scroll progress; capture with `--trigger scroll` at several steps |
| pinned | the section stays still while the page scrolls, its inside animates | sticky position plus scroll progress |
| parallax | layers move at different speeds against the scroll | per-layer speed factors; read them from the tracks |
| count-up/typewriter | a number or text changes in steps | stepped changes; read the steps and their spacing from the sheet |
| spring | overshoots, settles in one to three decaying swings | a spring (stiffness, damping) or a back curve when it swings once |
| loader pulse | a loop of scale, opacity or rotation with a fixed period | the period from the activity peaks; ease-in-out inside it |
| page transition | the old view leaves, the new one enters, often overlapping | two timelines with the measured overlap |
| shader clock | a continuous, procedural change (noise, waves) with no keyframes | a time uniform; match its speed, not frames |
| uniform tween | a shader value eased between two states (a dissolve, a ripple) | tween the uniform with the measured curve |
| pointer lag | an element follows the pointer with delay and smoothing | lerp each frame; the factor from the lag in the track |
| keyframed glTF | a 3D model plays baked keyframes | play the clip; match its start and speed |

## The virtual clock (web capture)

`capture` installs a clock in the page before the page's own scripts. Timers, `requestAnimationFrame`, `performance.now`, `Date`, `document.timeline`, every CSS and Web Animations animation and every `<video>` follow it, and it only moves when the capture advances it by one frame. So frame 17 is the page at exactly 17 / fps seconds after the start, every time, however slow the machine. `Math.random` is seeded, so a random layout repeats. Input (hover, click, a pointer path, a drag, stepped wheel scrolls) is sent at fixed virtual times, so it lands on the same frames on every capture.

Triggers: `load` (from the first frame), `none` (no input; with `--wait-before` the page settles first), `hover`, `leave` (pre-hover with `--pre-hover`, then move away), `click`, `move` and `drag` (along `--path "fx,fy;fx,fy"` inside `--target`), `scroll` (`--scroll-to <css or px>`, `--scroll-steps`, `--scroll-ms`). `--pre-roll` (default 200 ms) records a few frames before the trigger, so "nothing moves before t = 0" can be checked. `--pre-js` runs code first (accept a banner, open a tab).

Capture the reference and the rebuild the same way (same viewport, fps, trigger, duration and pre-roll). `compare` warns when their `capture.json` files differ.

## Verify: compare until it matches

1. Render or capture the rebuild at the reference's size, frame rate and length, cropped to the same element.
2. `framestudy.mjs compare ref mine --out cmp --sheet cmp/sheet.jpg`.
3. It lines the two up on the first frame each one moves (with no motion on one side, on the best match of their activity curves), then reports:
   - **Timing**: start, end and duration errors, rebuild minus reference. Pass: every one within 0.08 s (`--motion-threshold`).
   - **Easing**: the two families by the frames rule. Pass: the same family.
   - **Pixels**: the mean share of pixels that differ once lined up, and the stretches where they diverge. A trend for a motion-faithful copy; a pass mark with `--pixel 0.02` for a pixel-faithful one.
4. Exit 0 is a match. Then read the compare sheet (reference, rebuild and their difference, side by side, lined up) state by state.
5. For a curve: `ease --track ref-track.json --compare-track mine-track.json --prop ...` must stay under 5 % of the travel.

Fix the smallest thing the numbers point at, render again, compare again. Two to five rounds is normal. Never widen a threshold to pass.

### Reading failures

| The report says | The likely cause | Fix |
|---|---|---|
| offset of a few frames, everything else passes | the trigger or the delay | move the start by the offset |
| start passes, duration fails | the duration, or a curve with a different tail | take the fitted duration from `ease`, not the visible one |
| families differ | the wrong curve | refit with `ease` on the reference track; use its best named curve |
| end fails only | an overshoot or a settle missing (or added) | look for overshoot in `ease`; add or remove the back curve |
| diverges in one stretch only | one staggered item, or one keyframe | find the frames on the compare sheet; fix that item |
| everything passes, pixels high | layout, font or colour | fine for motion-faithful; fix the style facts for pixel-faithful |
| activity is flat on one side | the rebuild did not move, or the crop missed it | check the crop and the trigger |

## Canvas and WebGL (method only: not ported)

reanimate traces WebGL, WebGPU and 2D canvas calls (shaders, uniforms, draw calls, textures, glTF loads) by hooking the page's graphics context. That tracer is not ported to Odysseus: it is about a thousand lines of in-page instrumentation, written for its own capture, and a partial port would read wrong without saying so. What `capture` does for a canvas: `inspect.json` lists every canvas with its size and the 3D libraries it finds (three.js, pixi, babylon, playcanvas, spline, rive, 3D model files), and the frames, track and activity work on its pixels like any video. For a canvas, then:

- read the motion from the frames (`activity`, `track --region` around one object) and name the pattern (shader clock, uniform tween, keyframed glTF, pointer lag);
- find the library in `inspect.json`, and the shader or model files in the page's network list (the browser's developer tools), and read them by hand;
- match speed and period, not single frames: a shader clock has no keyframes to copy.

When the reanimate skill is installed, its `gl` command does the full trace; use it for that one step and bring the numbers back into `spec.md`.

## Where it plugs in

- `brain.mjs study` writes `spec.md` (per shot, from the frames) beside `study.md`.
- The look, camera, make and edit agents read `spec.md` and keep its rows; the watchdog runs `framestudy.mjs compare` on any remake that copies a move.
- `guides/remake.md` sends a single element here; `parts/loop.md` ("A link", step 6) says when.

## Credit

The method, the spec template, the easing table, the virtual clock, the compare and the pattern table are ported from **reanimate** by Niaz Morshed (MIT licence, Copyright (c) 2026 Niaz Morshed). `scripts/framestudy.mjs` carries the full licence notice in its header. Rewritten for Node with ffmpeg and Odysseus's own browser driver instead of Bun, Playwright, pngjs and pixelmatch.
