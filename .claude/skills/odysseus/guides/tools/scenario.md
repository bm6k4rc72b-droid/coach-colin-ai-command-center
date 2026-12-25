# Scenario: many paid AI models in one connector, plus free expert skills

**Use it for** pictures, video, music, voice, sound effects and 3D models from one connector, when the maker already has Scenario credits and wants an exact price before each job. Its free skills also hold measured rules for references, clip lengths, chained shots, lip sync, comics and Blender scripting, most of which are already written into the guides here. **Not for** anything the free road in code, Blender or the maker's own card can make (`guides/local-ai.md`), or a built world that must stay AI-free.

**Licence and cost.** The skills are open source (MIT, by Scenario Inc., github.com/scenario-labs/skills). The generations are **paid**: every job spends the maker's Scenario credits. Use it only if the maker already has an account; never sign up, buy credits or follow referral steps on their behalf. The repo's development hooks install packages on opening, so read its skills as text and do not open it as a project. Some of its skills say to run without stopping; here every paid job still stops for the price and the maker's yes.

**How it runs.** Each tool call names a model and its settings. A dry run returns the exact price before anything is spent. Jobs run on Scenario's servers and are fetched by their id when done.

## Method inside an Odysseus project

1. **Quote first.** Dry-run the job, state the price, run `spend.mjs --check`, and log it with `spend.mjs --add` after.
2. **Stills before clips.** One still approved beside the references (`lookgate.mjs test`) before any paid motion; the face gate for any person.
3. **Set every length.** A length left on auto is billed at the model's maximum.
4. **Fetch, never resend.** A job that times out is fetched again by its id.
5. **Measure what comes back:** the real length, width and height, and the sample rate, before cutting.
6. **Never keep the model's own audio** as the soundtrack; voice, music and effects are mixed in the edit to −14 LUFS and −1 dBTP.
7. **Then finish like any film:** captions, `frames.mjs`, `review.mjs` and the audit; label realistic AI content where the platform asks.

## Pitfalls

Queuing several paid jobs before judging the first; a reference picture shaped beyond 0.4 to 2.5 (the run fails); "no music" or a genre name in a video prompt failing the sound filter; prompt rewriting left on when exact words are in the picture; an AI background put into a drawn or built world.

## Styles it makes best

`ugc-ad`, `product-ad-edit`, `3d-product-animation`, `product-turntable`, `kinetic-type`, `lyric-video`, `comic-strip`, `motion-comic`, `game-engine-scenes`, `gaussian-splat`.
