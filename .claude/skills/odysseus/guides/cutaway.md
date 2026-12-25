# Cutaway films: machines that open up to show every part

`scripts/cutaway.mjs` draws a real machine as a careful technical illustration: an isometric view, solid parts shaded flat
with ink outlines, cut faces hatched, labels on leader lines, arrows for what flows through it. A sequence assembles it,
opens the casing, labels the parts as the voice names them, runs the air, fuel or current through it and explodes it
along the way it really comes apart. Everything is drawn in code from a JSON spec: no AI pictures, no credits, no network.

The ideas come from the MIT-licensed anatomy skill (github.com/wheresryan22/anatomy): the object is the explanation, many
small precise parts beat a few big ones, every line ends on something, one accent colour, explode along the real
disassembly direction, fill about 60% of the frame, the truth goes in the notes. No code was copied from it.

<!-- contents -->
**Contents:** Commands · Framing, label dots, 9:16 · The spec · Look (guides/no-slop.md applies) · Weak spots
<!-- /contents -->

## Commands

```
node scripts/cutaway.mjs example <jet-engine|phone|heart-pump|all|list> [--out <folder>]
node scripts/cutaway.mjs make <spec.json|folder> --out <folder> [--size 1920x1080] [--fps 24] [--seconds S] [--seed N] [--theme manual|slate|mono]
node scripts/cutaway.mjs check <spec.json> [--size 1920x1080] [--seconds S] [--step 0.25] [--theme ...]
node scripts/cutaway.mjs test
```

`make` writes `film.html` (the `window.film` contract: `seconds, fps, ready, draw(t), params, set()`; painted on a canvas),
`spec.json` and `poster.svg` (a vector copy of the busiest frame), runs `check`, and prints the render line:

```
node "…/scripts/render.mjs" "…/film.html" "…/cutaway.mp4" --fps 24 --shape 1920x1080
```

Live settings on the page: `theme`, `labels`, `flows`, `explode` (0.5 to 2 times the spec's distances), `seed` (paper grain
and the phase of the flow arrows). Same seed, same film; `draw(t)` gives the same picture for the same `t` after any jump.

`check` walks the film in steps and lists, once each with the first time it happens: a part off the frame, the machine too
small (under 60% of the drawing area's tighter side for 1.5 s or more, outside assembly and fades), a label leaving the
frame, a label written over the drawing, a label whose dot is not on its own part as drawn (another part, the blur of a
spinning part, or empty paper), a leader running backwards, labels overlapping, leaders crossing. Fix every one before rendering. The usual fixes: give the part an `anchor` (a point on
it, in the spec's units), give the label a `side` (`left`/`right`), or spread the label cues further apart.

## Framing, label dots, 9:16

- **Framing follows the film.** The camera fits what is on show at each moment (opened, exploded, lifted; hidden parts left
  out) to about 88% of the drawing area's tighter side, zooms out with an explode (0.7 s ahead) and eases, so a small
  machine is never lost in a frame sized for its exploded state. Assembly fly-ins are shortened to start inside the frame.
- **Dots on their part.** A label's dot goes at the heart of the biggest patch of its part that stays painted on top for
  the label's whole life. A part that turns while the label shows counts as its whole blur, so nothing is labelled through
  a spinning fan. Parts that turn and come apart together (a rotor and its vanes) count as one body. Spins end on a whole
  number of blade pitches, so a dot set on a blade is on a blade again once the part stops. If no spot works (a stage
  wholly behind a spinning fan), label it later, when the casing is off or the machine is exploded.
- **Labels near their part.** Touching labels settle as a block on the mean height of their parts; a crowded column hands
  its middle-most label to the other side.
- **9:16 (any frame taller than 1.15 times its width).** The machine takes the full width in the upper part, sitting low;
  the labels go in two columns in a band beneath it, each leader dropping to its own rail in the outer gutter (deeper
  labels further out). Title and subtitle wrap; the flow key is one row above the caption.

## The spec

```json
{
  "title": "Heart pump, cut open", "subtitle": "…(mm)", "units": "mm", "seconds": 27,
  "camera": { "azimuth": 38, "elevation": 24 },
  "parts": [ { "id": "housing-top", "shape": "lathe", "axis": "z", "at": [0, 0, 0],
               "profile": [[2, 27, 25.4], [8, 27, 25.4], [12, 22, 20.4]], "colour": "titanium",
               "cut": { "width": 115 }, "layer": "casing", "explode": [0, 0, 26],
               "label": "Pump housing", "note": "Titanium, polished inside" } ],
  "flows": [ { "id": "blood", "kind": "blood", "label": "Blood", "on": "housing-top", "points": [[40, 0], [10, 0], [0, 15]] } ],
  "sequence": [ { "at": 0, "do": "assemble", "dur": 3, "layer": "core" },
                { "at": 4, "do": "open", "dur": 1.6, "layer": "casing" },
                { "at": 6, "do": "labels", "gap": 0.7, "parts": ["rotor", "housing-top"] } ]
}
```

Use real sizes in one unit and real part counts (blade rows, stages, nozzles, lenses). Write the units in the subtitle.

**Part fields.** `id`, `shape`, `axis` (`x|y|z` or a vector), `at`, `colour` (a material or a hex), `layer`, `label`,
`note`, `explode` (the offset when exploded), `from` (where it flies in from on assemble), `lift`, `cut` (`true` or
`{ width, turn }` in degrees: the wedge removed when the part opens, centred towards the viewer), `repeat`
(`{ count, axis, at }` copies round an axis: nozzles, bolts, stator coils), `rotate`, `anchor`, `side`, `spinAxis`, `spinAt`.

**Shapes.** `lathe` (a `profile` of `[s, rOuter, rInner?]` turned round the axis: drums, casings, discs, cannulas; the only
shape that cuts open with hatched faces), `cylinder`, `cone`, `ring`, `box`, `slab` (rounded rectangle, optional wall
frame: phone frames, boards, glass), `sphere`, `tube` (a bent pipe through points), `coil` (a helix), `blades` (a blade row,
or several with `rows: [[s, rHub, rTip], …]`; `count`, `twist`, `chord`, `chordTip`, `camber`, `stagger`, `thick`), `vanes`
(centrifugal impeller vanes with `sweep`).

**Materials.** steel, darksteel, aluminium, titanium, nickel, brass, copper, chrome, gold, glass, rubber, plastic, white,
ceramic, paint, pcb, silicon, battery, fabric, tissue, foam, carbon. **Flow kinds** (fixed colours): air, bypass, fuel,
hot, exhaust, current, blood, venous, water, oil, heat, signal. A flow's `points` are world points, or `[s, r]` on the
`on` part's cut plane (the flow then runs just in front of the cut face you see).

**Actions** (`do`): `assemble`, `explode`, `collapse`, `open`, `close`, `label`, `labels` (one after another, `gap`
apart), `unlabel`, `highlight` (dims everything else), `flow`, `unflow`, `spin` (`speed` in turns a second), `stop`,
`camera` (`azimuth`, `elevation`, `zoom`, `target`, `reset`), `caption` (`text`), `hide`, `show`. A step names its parts by
`part`, `parts` or `layer`; `at` and `dur` in seconds; `for` holds a label or caption.

## Look (guides/no-slop.md applies)

- Paper `#e5e7e2` (manual), dark `slate` or `mono`; never cream, pure white or pure black. Faint seeded grain, still.
- Flat shading in steps, one light from the upper left, heavy ink silhouettes, light creases, cut faces hatched.
- Labels in two columns outside the drawing, name bold, one-line note muted, dot on the part, leader with one elbow.
  Leaders draw on, then the text fades in. No pills, no boxes, no glow, no bounce.
- One flow colour per thing that moves; the key sits bottom right only while a flow runs.
- Motion eases in and out; explode distances follow the real order of disassembly.

## Weak spots

- A painter's sort, not a depth buffer: two long parts that pierce each other can draw in the wrong order for a frame.
  Split the long part or move the camera a little.
- Label dots stay put while a part spins (the dot sits in the part's blur), then land back on a blade when it stops.
- Only `lathe` parts cut open; a box or slab opens by `explode`/`lift` or `hide`.
- About half a second a frame at 1920x1080 for the 25 000-facet jet engine (a 33 s film renders in about 6 minutes).
- In 9:16 the leaders are long diagonals across the drawing to the gutter rails; with many labels (the phone has 13) they
  fan out widely.
- `check` on the 25 000-facet jet engine takes about 17 s (finding good label spots is the slow part).
