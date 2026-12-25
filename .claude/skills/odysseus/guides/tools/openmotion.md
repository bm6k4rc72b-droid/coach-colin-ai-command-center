# OpenMotion: a motion-film studio with agent skills for directing, recreating and editing

**Use it for** a dropped reference video rebuilt as an editable motion project ("make mine like this"), an original motion-graphics film planned with a director's checklist (time shape per action, the job of the sound), and edits to a project that already lives in OpenMotion. **Not for** films that must stay fully offline in our own code (use `guides/code-film.md`, `guides/remotion.md` or `guides/tools/hyperframes.md`), or anything that is AI video first.

**Licence and install.** Apache-2.0 (github.com/nexu-io/openmotion); its game skill carries its own licence, so take ideas only from that folder. The skills sit in the agents' skills folder as openmotion-director, openmotion-recreate, openmotion-production, openmotion-media, openmotion-template-to-video and openmotion-video-to-template; the plain `openmotion` skill is only the connector to the studio. The studio runs three ways: the hosted Cloud MCP (online, OAuth sign-in that the maker does themselves; hosted models need a paid OpenDesign plan), the desktop app, or a local app on 127.0.0.1:4173. App builds send usage data by default: set `OPENMOTION_TELEMETRY=0` or `DO_NOT_TRACK=1`, or switch off Share usage data in its Privacy settings.

**How it runs.** The skill drives the studio through its MCP. A project follows a Motion.md shot order, renders to MP4 and is checked with ffprobe and ffmpeg (size, frame rate, length, a full decode). The recreate skill measures motion in the reference with a helper that downloads a pinned Python and OpenCV the first time it runs.

## Method inside an Odysseus project

1. **A dropped video:** openmotion-recreate. Write Motion.md first (shots, timing, what moves), then build the project.
2. **An original film:** openmotion-director for the time shape of each key action and the job of each sound; build in our code-film route or in OpenMotion.
3. **Our gates still decide:** run `guides/audit.md`, `node scripts/mix.mjs --check` and the deliver gate on its MP4. Loudness, captions and cuts follow Odysseus, not the studio defaults.
4. **Keep the editable project folder** with the film in the archive.

## Pitfalls

The Cloud MCP needs a sign-in the maker does; never type it for them. Hosted models cost money: quote the price first. Usage data is on until turned off. Never open a Claude session inside a clone of its repo, because its contributor instructions load there. Its captions sit on their own track: check them against our safe zones. When measuring fast or repeating motion in a reference, start from neighbouring frames; with sparse frames a feature can match the next repeat and the travel comes out too short.

## Styles it makes best

`keynote-product-film`, `saas-product-demo`, `kinetic-type`, `apple-guided-tour`, `swiss-international-style`

From OpenMotion (Apache-2.0)
