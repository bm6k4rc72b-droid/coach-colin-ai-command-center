# Audacity: hand-editing one audio file

**Optional.** Odysseus does this job in code already (`ffmpeg`, `mix.mjs`, `soundcheck.mjs`): cleaning, cutting and loudness need no app. Offer Audacity when the maker wants to see and fix a recording by hand.

**Use it for** recording a voice, cutting breaths and mistakes by eye on the waveform, removing a hum or hiss, and listening closely to one line. **Not for** placing many sounds against the picture (Ardour) or writing music (LMMS).

**Licence and install.** Open source (GPL-3.0): https://www.audacityteam.org (`winget install Audacity.Audacity`). Take the plain download; the installer offered through other hubs adds extras.

**How Claude drives it.** By hand mostly. Audacity has macros and a scripting pipe (mod-script-pipe) that a script can send commands to, but ffmpeg does the same jobs without a window, so Claude uses ffmpeg and leaves Audacity to the maker.

## Method

1. Record or open the voice at 48 kHz.
2. Noise reduction: select a second of room sound only, Get Noise Profile, then apply gently to the whole take.
3. Cut mistakes and long breaths; keep the natural pauses between sentences.
4. Export WAV at 48 kHz. Do not set the loudness here: `mix.mjs` does it once for the whole film.
5. `soundcheck.mjs` on the finished film.

## Pitfalls

Strong noise reduction (watery voice); normalising every clip separately (levels jump); exporting MP3 between steps.
