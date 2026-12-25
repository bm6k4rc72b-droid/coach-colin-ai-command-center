# Ardour: a full mixing studio for sound design by hand

**Use it for** building a film's sound by hand in layers (voice, room tone, footsteps and actions, hits, music) and mixing it on faders, with automation, sends and plugins. It is the free, open-source way to do what Resolve's Fairlight or Pro Tools do. **Not for** a quick level and loudness pass (`mix.mjs` and `soundcheck.mjs` do that in code), or writing music (LMMS or MuseScore).

**Licence and install.** Open source (GPL-2.0): https://ardour.org. The source is free. The ready-made Windows and Mac builds on ardour.org are pay-what-you-want; the free demo build plays a short silence every so often. On Linux the distribution's package is free. Odysseus never pays for it on the maker's behalf.

**How Claude drives it.** Claude prepares everything outside it: one WAV per layer, each starting at 0:00 and as long as the film, so they line up the moment they are imported. Ardour has Lua scripting (Window > Scripting) and OSC control; Claude can write a Lua script that imports the stems onto named tracks. The maker mixes by ear; Claude measures the result.

## Method

1. **Stems from the plan.** The spotting sheet in `guides/sound.md` (from the pins) says every sound and its frame. Claude builds the layers with ffmpeg: `voice.wav`, `room.wav` (room tone under every shot), `foley.wav` (steps, cloth, objects set down), `hits.wav` (impacts, whooshes, risers), `music.wav`. Same sample rate (48 kHz) and length for all.
2. **One track per layer** in a new session at 48 kHz, plus the film itself as a video track (Session > Open Video) so every sound is placed against the picture.
3. **Place and shape each sound on its frame.** Footsteps and small actions stay quiet but present; a fall, a bow shot or a flight gets its own hit. Nothing lands before the picture does.
4. **Buses:** voice, effects, music. Duck the music and effects under the voice with a sidechain compressor or automation.
5. **Export** the stereo mix as 48 kHz WAV (Session > Export), plus the stems if the edit may change.
6. **Check in numbers:** `node scripts/soundcheck.mjs film.mp4` after `mix.mjs` lays the WAV under the picture. Loudness, the bed under the voice, air under every shot and clipping must pass.

## Pitfalls

Stems with different lengths or start times (everything drifts); a sample rate other than 48 kHz; mastering twice (here and again in `mix.mjs`); the demo build's silence left in an export; sounds placed by eye on a waveform instead of against the picture.

## Styles it makes best

Any film with a story told in sound: explainers with action beats, cinematic Shorts, trailers, horror, documentary.
