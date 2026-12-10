# MifBlender

[mifsopo1/MifBlender](https://github.com/mifsopo1/MifBlender) 1.5.4 lets Claude build inside a running Blender: modeling,
sculpting, materials, UVs, rigging, animation, simulation, rendering, game-ready cleanup and export to Unreal, Unity and
Roblox, through 741 typed tools. Each call is checked before it runs, reports what it changed, and is one undo step.
Free for any use including commercial work; runs on your computer.

## On your computer (Windows / Mac)

With Blender closed: `tools/mifblender/setup.sh --desktop` (same as `uvx mifblender-mcp==1.5.4 setup`). It finds Blender and
your AI apps (Claude Code, Claude Desktop, Cursor…), shows its plan, asks first, installs the add-on and connects the apps.
Restart the AI app, open Blender, and ask for something: "add a rounded cube with a brushed metal material and render a preview".

## In cloud sessions

```bash
tools/mifblender/setup.sh                    # pinned package into tools/mifblender/.venv
tools/mifblender/blender-headless.sh start   # Blender on a virtual display, add-on listening on 127.0.0.1:8792
```

The `mifblender` MCP server in `.mcp.json` then connects to it (restart the session to load it). Tested here on Blender
4.0.2: health check, a bevelled cube with a metal material, studio lighting and an EEVEE render, all through MCP.

## Settings

- `MIF_HINTS=off` is set in `.mcp.json`: it stops the replies that advertise the author's paid MifBridge product.
- `run_python` (any Python inside Blender) is on by default; untick **Allow run_python** in the add-on preferences to limit
  Claude to the typed tools.
- No telemetry. Network calls happen only for opt-in features you configure with your own keys (Roblox Open Cloud, Epic,
  cloud 3D generators, a ComfyUI you run).
- Licences: add-on MIT; MCP server free to use but not open source (share only via the official links, no modified copies);
  the bundled book CC BY-NC-ND 4.0.
- Alongside it, `tools/blender/` (ahujasid/mcp-for-blender, port 9876) still works; they use different ports.

## Models built with it

- `models/longship.py`: the Raven's Creed longship. Run it in Blender (MifBlender's `run_python` with `file`, or
  `blender --python`), add a Solidify modifier (0.07 m, offset -1) to `Longship_Hull`, export the `Longship_*` objects to
  GLB with modifiers applied, then `npx gltf-transform meshopt in.glb ../../ravens-creed-web/assets/longship.glb`.
  MifBlender only writes to temp folders by default, so export to `/tmp` and copy.
- `models/bjorn_rig.py`: skins the generated Bjorn model (Higgsfield image-to-3D, A-pose) to Raven's Creed's bone names
  with automatic weights, bakes the rune-glow mask, and exports a skinned GLB; the header lists the two
  `gltf-transform` steps that produce `ravens-creed-web/assets/bjorn.glb`.
- `models/char_rig.py`: the generic version for any generated A-pose humanoid. It normalizes the mesh to 1.78 m, finds
  the leg and arm joints from mesh slices (a long robe or dress gets proportional legs), skins it to the same bone names,
  writes `<name>_j.json` with the joint positions, and exports a skinned GLB. Used for the Raven's Creed cast
  (`ravens-creed-web/assets/{eirik,thorvald,hild,sigrid,ulfhild,grani,cutthroat,wolfhead,berserker}.glb`).
