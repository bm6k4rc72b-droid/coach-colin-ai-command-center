# Sculta: exact mechanical props from a few lines of text

**Use it for** a prop that has to be mechanically right: a gear train that really meshes, a lock, a bolt with a real thread, a machine part with measured holes, for an explainer that shows how a thing works. It writes watertight parts from a short script in milliseconds, with a four-view preview, and exports `.glb` for Blender. **Not for** characters, sets, organic shapes or anything the inked world draws by hand: Blender stays the pipeline, and for most props Blender does the job too.

**Licence and install.** Free and open source, GPL 3 or later: https://github.com/wrong-nebula/sculta. Use it as a tool only. Never copy its code, grammar or examples into Odysseus: GPL code inside Odysseus would force Odysseus under the same licence. It runs as a node package with a small WebAssembly engine and no GPU; install only after a yes.

**How Claude drives it.** Write the part as a script (units, primitives, cuts, materials), run `eval --strict --scene --out part.glb --render part.png`, look at the four views, import the `.glb` into the shot's Blender file, then give it the film's materials and ink there.

## Method

1. Measure first: what the part must do (mesh, turn, fit) and its sizes in mm.
2. Model the working faces (teeth, bores, threads) before any bevel or decoration.
3. Read every part's line in the output (watertight, size, position), and check by numbers that each part touches what holds it: its lint passed a lamp handle hung 5 mm over its cap, because a part that touches nothing is not an error to it.
4. Import into Blender and run `bkit.mjs check` like any shot.

## Pitfalls

Trusting the clean lint for an assembly (see 3); cutters the same height as the plate they cut (make them taller); two parts kissing at an exact plane instead of overlapping a hair; its plain studio preview standing in for the film's look.

## Styles it makes best

`exploded-view`, `exploded-isometric-assembly`, `patent-drawing`, `real-engineering`.

Same job, other ways: `guides/tools/blender.md` (modelled by hand or with the add-on's boolean and kit tools).

## What Odysseus took from it (2026-12-10)

Ideas only, rewritten in our own code: the Blender placement audit now counts an object resting on another object's top as supported, not floating, so a cup on a table no longer needs `--ignore` and a lid that really hovers is still caught (sculta's contact graph is where that came from).
