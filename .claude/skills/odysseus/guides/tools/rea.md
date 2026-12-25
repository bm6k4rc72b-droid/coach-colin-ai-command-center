# rea: how a website or app does what it does, read from its code (not a video tool)

**Use it for** the rare reference that is software, not a video: a site's scroll effect, a web game's rule, an app's animation timing, where the question is "what does the code do" (the easing curve, the speed rule, the order of events), not "what does it look like". It reads the shipped JavaScript, Electron app or program and returns the code behind the feature, what it saw and what it could not see. **Not for** studying, copying or remaking a video: that is `brain.mjs analyze`, `crew`, `reverse` and `compare` (`parts/loop.md`, "A link"); a single moving element copied exactly goes to `framestudy.mjs` (`guides/frame-study.md`). If the Craft Anything connector is already set up, it does the same kind of investigation: try it first.

**Licence and install.** Free and open source (MIT, github.com/morluto/rea). Nothing to install for a one-off: `npx -y rea-agents@latest analyze-javascript-application <absolute path> --detail summary --json > evidence.json`, run from a folder outside the project. The full agent setup (`npx rea-agents setup`) edits the agents' connector settings (after a backup and a plan you approve) and can offer to install Hopper; on Windows only the JavaScript route is solid, native analysis is experimental. Its runtime tools launch and attach to programs and drive a browser: use them only on sites and apps the maker owns or may examine, and keep them off the main video machine when one `npx` command will do.

**How it runs.** You name the target (a saved site folder, an `app.asar`, a program). rea parses it on this computer with no account, no credits and no AI model, and returns evidence: the modules, the code path behind the feature, every limitation and what is still unknown, each with an ID.

## Method inside an Odysseus project

1. **Video first.** If the reference can be screen-recorded, study the recording the usual way. Reach for rea only when a number cannot be read off frames (an exact easing, a random seed, a rule).
2. **Save the site or app, then analyse the copy,** never a live page you do not own.
3. **Copy the rule, not the code.** Write the rule in plain words and numbers in `study.md`, tagged seen with its evidence ID (`guides/remake.md`), then build it in our own kit. Never paste their code or assets.
4. **Check it like any remake:** the rebuilt motion beside the reference with `compare`, or with `framestudy.mjs compare` for one element.

## Pitfalls

Using it on a video (it reads software only). A big app returned in full (start with `--detail summary`). Treating "not found" as "absent". Running the target to "see" it: rea reads, it does not watch.

## Styles it makes best

None directly: it is a research tool. Useful behind web-native looks whose motion lives in code, such as scroll films, web-game explainers and UI or app demos.
