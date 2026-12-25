# OpenScreen: screen recordings that look like polished demos

**Use it for** product demos, tutorials, app walkthroughs and "how I made this" clips recorded from a real screen: auto zoom that follows the cursor, smooth cursor, click effects, a webcam bubble, a wallpaper behind the window, captions made on the computer. **Not for** fictional apps drawn in code (`fictional-app-demo` is drawn, not recorded).

**Licence and install.** Free and open source (MIT) for personal and commercial use, no watermark: https://github.com/getopenscreen/openscreen. Windows, macOS and Linux. It is young and changing; its project format and command line may change between versions.

**How Claude drives it.** A command line runs it without windows: `openscreen record --duration 20 --project demo.openscreen --json`, then edit the project file (zooms, trims, notes on screen) and `openscreen export demo.openscreen -o demo.mp4 --json`. It also has a demo skill (`npx skills add getopenscreen/openscreen --skill openscreen-demo`) and a chat editor inside the app. Recording the maker's screen records whatever is on it: say so, and ask before the first recording.

## Method

1. **Clean the screen first:** close other windows, hide notifications, use made-up data. Nothing private in frame.
2. **Plan the clicks** against the script: one action per line of the voice.
3. **Record, then zoom with intent:** keep zooms on the one thing the voice names; delete the automatic ones that wander.
4. **Export at the film's shape** (9:16 for Shorts) and lay it into the edit, or post it as it is.

## Screen, camera and voice as separate files

So the edit can cut between them: one ffmpeg command records them on one clock, and they start together. Windows: `ffmpeg -f gdigrab -framerate 30 -i desktop -f dshow -i video="<camera>":audio="<microphone>" -map 0:v -c:v libx264 -preset ultrafast -crf 18 screen.mkv -map 1:v -c:v libx264 -preset ultrafast -crf 18 camera.mkv -map 1:a voice.wav` (`ffmpeg -list_devices true -f dshow -i dummy` names the devices; `-i title="<window>"` records one window). macOS uses `avfoundation`, Linux `x11grab` and `v4l2`. Stop with q. Clap once at the start, so the peaks can be lined up in the edit if one drifts. It records whatever is on the screen: ask first.

## Phones and terminals

- **An Android phone or emulator:** scrcpy (free, Apache-2.0) mirrors the phone to the computer and records it clean with `scrcpy --record app.mp4` (no notification bar tricks needed: turn on Do Not Disturb first). The Android emulator from Android Studio records with `adb shell screenrecord /sdcard/demo.mp4`. An agent can drive the app with `adb shell input tap x y` and `input text`, so the demo is the same every take. The idea of agent-driven phone footage is from simutil (MIT).
- **An iPhone simulator** (on a Mac with Xcode): `xcrun simctl io booted recordVideo demo.mov`; a real iPhone records itself from Control Center.
- **A terminal:** VHS (free, MIT) turns a small script of what to type and when into a clean video or GIF at any size and font, the same every time; asciinema (GPL-3.0) records a real session to replay. Use a large font (20 pt or more), a plain theme and a short prompt. The idea of agent-driven terminal footage is from agent-tty (Apache-2.0).
- For all three: clear names, emails, keys and notifications out of the screen first; record at the film's shape, or at least at a size the edit can crop to it.

## Pitfalls

Zooms on every click (seasick); a cursor racing across the screen (slow down and use its smoothing); passwords, email addresses or other people's names in the recording; a busy desktop behind the window.

## Styles it makes best

`screencast`, `screen-zoom-edit`, `saas-product-demo`, `tutorial-or-worked-example`, `desktop-documentary`.
