# Fit and verify a Blender head

Complete the [reference review](../SKILL.md) first. For each new portrait, generate one sheet with `JOB/prompt.txt`, split it into **smile, closed mouth, open mouth** from left to right, and show all three images. Wait for explicit human approval of this revision, with the closed mouth as the default. Only then choose a starting mesh and fit it.

Run commands from the skill directory. Replace `JOB` with the absolute job path. Use a new version label for each build.

## Prepare the mesh

- **Textured GLB.** Keep the original. Use a static, front-facing head with a short neck, relaxed closed lips and embedded textures. Remove unrelated objects and the body. The head should have no armature, animation or existing shape keys. Run `python scripts/run.py inspect JOB --mesh FILE.glb`. Check the 768 × 768 `scan.png`. If the head faces away, add `--yaw 180`. For a profile, try `--yaw 90` or `--yaw -90`. Each inspection replaces the scan cache. Mark the final preview.
- **Multiple meshes.** Find the face object in `scan.json` and repeat the inspection with `--mesh-name "OBJECT"`. The objects share the overall transformation. Only the selected mesh receives local adjustments, so check the positions of separate glasses, hair and eyeballs.
- **Local approximation.** If there is no GLB, skip inspection, omit the `scan` landmarks and add `--local` to every build. The procedural head estimates its contour and depth from the closed-mouth image. It uses fixed front UVs, an estimated color for the back of the head and geometric expressions. This path needs no Tripo account or proprietary weights.

## Measure the landmarks

Inspect each reference and, for a GLB, `scan.png`. Read the original width and height of each image. Measure pixels from the top left with x increasing to the right and y increasing downward. If a preview is scaled, convert the coordinates back to the original resolution.

Write UTF-8 JSON to `JOB/points.json`. Follow the [example structure](../examples/sam/points.json) and measure fresh coordinates for this person. Each of `closed`, `smile`, `open` and, when present, `scan` requires the first four fields below.

| Field | Format | Placement |
| --- | --- | --- |
| `eyes` | Two `[x, y]` pairs | Pupil centers in screen order, left then right |
| `nose` | One `[x, y]` pair | Center of the nose tip at the same anatomical point in every image |
| `mouth` | Five `[x, y]` pairs | Left corner, quarter point, center, three-quarter point and right corner, with strictly increasing x. Follow the seam for closed lips and the midline between the lips for an open mouth. |
| `chin` | One `[x, y]` pair | Lowest point on the chin, excluding the neck and beard tips |
| `open.gap` | Two `[x, y]` pairs | Inner upper and lower lip edges at the center, spanning any visible teeth |
| `pins` | Optional top-level list | Each entry is `[scan_x, scan_y, closed_x, closed_y, radius_mm]`. Match a brow ridge, nostril edge, cheek, jawline or hairline using a radius of 4–60 mm. |

For a stylized face without a visible nose tip, estimate it 60% of the way from the midpoint between the eyes to the upper lip. Use the same convention throughout and disclose the estimate. For a photograph with major occlusions, closed eyes or a tilted face, correct the references and repeat review.

Run `python scripts/marks.py JOB` and open `JOB/landmarks.html`. Check the pupils first, then the corners of the mouth, lip seam and nose tip. Repeat after edits. Changing landmarks alone preserves the approval. Changing the reference images requires a new review.

## Iterate on the fit

Start with a quick draft.

```sh
python scripts/run.py build JOB --version v01 --size 512 --samples 4
```

Inspect `JOB/v01/compare.html` and `metrics.json` before the next build. Correct marks or settings, then build and verify a new version.

```sh
python scripts/run.py build JOB --version v02 --size 768 --samples 8
python scripts/run.py verify JOB --version v02
```

Add `--points FILE` to a build to select another landmark file. Each build starts from the original scan cache or a fresh local head and saves a settings snapshot. Pick a fresh alphanumeric label if a failed build left a directory behind.

| Symptom | Adjustment |
| --- | --- |
| Face width, hairline or jawline drifts | Check pupil spacing and add matching contour `pins`. Start at 20–35 mm. Watch for hair obscuring the jaw. |
| Stretched nose or uneven forehead | Remove mismatched pins and reduce `fit_strength` (0–1, default 0.93). The default `ipd_mm` of 63 is an estimate unless measured. Local heads require 63. |
| Fragments at the neck | On a GLB, set `trim_base_mm` to cut horizontally 0–35 mm above the lowest point. The default is 0. Avoid trimming when long hair reaches that point. |
| Torn lips or misplaced mouth cavity | Recheck the five seam points and the closed mesh. Try the full-resolution GLB. Repair open, sparse or broken lips in Blender before reimporting. The measured `open.gap` must exceed 3 mm and the scaled opening must stay within 70% of the lip width. |
| Teeth protrude, smile looks exaggerated or triangles flip | Compare the eye centers and mouth corners across expressions. Lower `jaw_strength` (0.3–1.25) or `smile_strength` (0.2–1.25). Both default to 1. |
| Color mismatch or ghosting | GLB builds use fixed UVs for each expression. Check alignment before tuning `reference_mix` (0–1, default 0.35). Set the head’s `Reference color` custom property to 0 in Blender to inspect the scan texture. |

## Verify and deliver

Review the three frontal expressions and the 35° and 90° views in `compare.html`. Zoom in on the lip corners for dark gaps. Check visible teeth, gums, tongue, brows, eyes and profile textures. Read the measured opening, travel and landmark error in `metrics.json`. The error measures the fit to the marked 2D points only.

The build reopens the saved file to check packed images, driver response and triangle orientation at seven shape-key combinations. Confirm that `reopened.json` exists and every value under `flips_smile_jaw` is zero. Inspect other blends for self-intersections. In `Head.blend`, select the main mesh and open **Object Data Properties → Shape Keys**. Zero both sliders for the closed mouth, then test `smile` and `jawOpen`.

To share the comparison page, keep the version folder alongside `references/`. Otherwise share only the approved PNGs and packed project.
