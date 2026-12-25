# LMMS: making your own music, free

**Use it for** writing a film's score yourself: beats, synths, pads and simple instrument parts on a piano roll, and turning `compose.mjs`'s `score.mid` into finished music on its built-in instruments. A free path when you don't want generated or licensed tracks, and the rights are yours. **Not for** recording live instruments or voices (Ardour or Audacity), or mixing the whole film's sound (Ardour).

**Licence and install.** Open source (GPL-2.0): https://lmms.io (`winget install LMMS.LMMS`). Comes with synths, drum kits and samples you may use in your own music.

**How Claude drives it.** LMMS imports MIDI, so `compose.mjs make` hands its `score.mid` straight in. Projects (`.mmp`) are XML. It renders without opening the window: `lmms --render project.mmp --output score.wav`. Claude writes the notes and the render command; the maker picks sounds and adjusts by ear.

## Method

1. **Tempo and length from the film.** The beats and cut times come from `beats.mjs`; set the project tempo so the hits land on cuts.
2. **Import `score.mid`** (Project > Import), one instrument per track, or write the parts on the piano roll.
3. **Choose sounds** to fit the look card: soft pads for calm, plucks for curiosity, low drums for weight. Keep it sparse under a voice.
4. **Render** to WAV at 48 kHz, plus each part as a stem (`File > Export Tracks`).
5. **Into the film:** `mix.mjs` sets the music under the voice; `beats.mjs` checks the cuts still land.

## Pitfalls

A busy track that fights the voice; a tempo that drifts from the cut list; samples from outside LMMS whose licence is unknown; rendering at 44.1 kHz when the film is 48 kHz.

## Styles it makes best

Electronic, lo-fi, chiptune and ambient scores; explainers, game-style videos, loops.
