# EffectCraft: a free compositor (like After Effects) that an agent drives

**Use it for** titles, compositing, effects, 3D cameras over layers and a render queue, when the maker wants a project file they can open and adjust by hand afterwards (`.ecproj`), or is leaving After Effects. **Not for** a film Odysseus can draw as a page from t (the built-in route is lighter and fully checked), or a maker who wants nothing new installed. It is young: try it on a copy of the work first.

**Licence and install.** Free and open source (Apache 2.0 or MIT), written in Rust, part of the ArtCraft suite (storytold). Installing it is the maker's call: the releases are on https://github.com/storytold/effectcraft/releases. `node scripts/advise.mjs` notices the effectcraft-cli program once it is on the PATH.

**How Claude drives it.** Every action is an engine command with an id and JSON parameters, so an agent can do whatever a user can. Two ways in:
- **MCP** (`effectcraft-cli mcp`): one session for a whole job. With the ArtCraft Launcher's "Let AI agents use Craft apps" switch on, edits go to the open window; otherwise `--headless`. Confine it to the project: `--automation-read-root <project>/assets` and `--automation-write-root <project>/make`.
- **CLI** (`effectcraft-cli exec`, `get`, `set`, with `--json`): one-shot steps from a script.

## Method

1. **Look before editing:** `get_project`, then `get_comp`. Keep the item and layer ids it returns: names can repeat, and layer numbers change when layers move.
2. **Ask the installed version, never memory:** `list_commands` with a filter, then `describe_command` for its parameters. The catalog changes between releases.
3. **Build:** `comp.new`, then layers (`layer.newText` and the rest). For each property, read it (`get_property`), set it (`prop.set`), read it back. Numbers for numeric properties; the returned options for menus.
4. **Animate:** `prop.addKey` with `time` and `timeBase: "comp"`, so a key lands at the film's second even on a shifted or stretched layer. Time comes from the edit's beats (`guides/pins.md`), never by eye.
5. **Check, then render:** `render_preview` at the moments that matter and look at them (the key still first, as on any route). Save the `.ecproj` inside the write folder. For the film, `renderQueue.add`, the output settings with an explicit path, `renderQueue.render`, then read each queue item's result and errors before calling it done.
6. **Our checks still run** on the rendered file: `framegate.mjs`, `qc.mjs`, `ocr.mjs` and the watchdog, the same as for any engine; `provenance.mjs record` names the `.ecproj` it came from.

**More effects.** qwertyonek/craft-plugins (MIT, not tried here) adds glow, chromatic aberration and displacement plugins to EffectCraft; ask `list_commands` after installing, never memory.

## Pitfalls

Layer ids taken from a name; a key placed in layer time on an offset layer; an export reported done without reading the queue's errors; footage outside the read folder (it will not load); a Lottie export that silently drops effects, cameras or sound (read its warnings and keep the `.ecproj` as the master).

## Styles it makes best

`kinetic-type`, `explainer`, `3d-map`, `abstract-looping-3d`, `generative-art`.
