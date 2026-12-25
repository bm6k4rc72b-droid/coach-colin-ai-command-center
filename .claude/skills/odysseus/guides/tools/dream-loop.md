# dream-loop: build a 3D or code shot to a locked target picture

**Use it for** any shot that is built, not generated (a Blender set, a three.js or game-engine scene, a code film) when it looks flat or fake next to the plan and has been tweaked by eye with no end. It locks one target picture of the finished frame, then runs build rounds that a blind judge scores against it, with a pass mark, a stall rule and a stop for the maker. **Not for** AI video clips (they follow `guides/ai-video.md`), or a shot that already matches its board.

**Licence and install.** dream-loop is a free, open-source Claude skill (MIT, by Anshu Chimala, github.com/achimala/dream-loop). It is a method, so nothing has to be installed to use it here: the loop is written out in `guides/references.md`, "Build to a target picture". Its optional helper sends pictures to fal.ai to make 3D models (paid, about $0.30 for a hero asset and $0.02 for a small one); use it only with the price stated and the maker's yes, and never resend a job that timed out. Its preview server listens only on this computer. No hooks, no telemetry.

**How it runs.** One target picture is made first: a real frame of the medium ("a frame rendered in the game"), never concept art. Each round builds, checks the build runs, captures the frame from the same camera, and hands a judge with a fresh context the capture, the target and the last round. The judge scores out of 10 (framing 3, light 3, surfaces 3, detail 1) and names each gap with its fix. 8 passes.

## Method inside an Odysseus project

1. **Board and look first.** The target is made from the approved board panel and the style's look line, and saved as `look/target.png`. Get the maker's yes (`lookgate.mjs test <project> <render> --beside look/target.png`).
2. **The judge is blind.** Use `critic.mjs` or another model that has read nothing else about the project.
3. **Stall rule.** No full point gained in 2 rounds, or the same gap named twice: change one big thing (the assets, the camera position, the whole light). Still stuck: ask the maker.
4. **Three rounds, then the maker** sees the best round and the gaps left. Go on only with their yes.
5. **Props:** cut each one from the target as its reference; a free library model first, then one made on the maker's card, then a paid service only with a yes (`guides/tools/blender.md`).
6. **Then finish like any film:** sound, captions, `frames.mjs`, `review.mjs` and the audit.

## Pitfalls

A target that is a painting the build cannot reach; a judge that has seen the earlier rounds' reasoning; tweaking one light for the fifth time instead of changing one big thing; an AI sky or backdrop dropped into the built world (`lookgate.mjs plan` refuses it); a paid model job sent twice.

## Styles it makes best

`game-engine-scenes`, `low-poly`, `voxel`, `isometric-room`, `isometric-action-rpg`, `diablo`, `elden-like-golden-ruins`, `soulslike-architecture`, `product-render-hero`, `dioramas`, `kinetic-quote-3d`.
