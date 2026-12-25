# Sam · From a textured GLB to a Blender head

This example documents an offline replay with Sam’s existing expression references and Tripo mesh. The replay made no new Tripo request. This folder contains [Sam’s landmark coordinates and fit settings](points.json). To exercise the pipeline without the original assets, run `python tests/smoke.py --scan --keep ../demo` with the synthetic test subject.

## 1. Generate, split and review the sheet

For every new portrait, start with the [skill workflow](../../SKILL.md). Run commands from the repository root. Replace `JOB` with the absolute job path and `PORTRAIT` with the source image.

```sh
python scripts/sheet.py init JOB --image PORTRAIT
```

Use `JOB/input.png` and the generated `JOB/prompt.txt` with the image tool to produce a single horizontal sheet. Save it as `JOB/candidate.png`, then split it.

```sh
python scripts/sheet.py split JOB --sheet JOB/candidate.png
```

Sam’s three panels were each 724 × 724 pixels, ordered **smile, closed mouth, open mouth** from left to right. All three faces look directly at the camera. A separate front, three-quarter and profile sheet helped check the silhouette only.

Show the user the three individual PNGs and `JOB/review.html`. **Wait for explicit approval of this revision.** After approval, use the exact revision digest printed by `split` in place of `SHA256`. Keep the middle image as the default. Repeat the review if any panel changes.

```sh
python scripts/sheet.py approve JOB --default closed --revision SHA256
python scripts/sheet.py verify JOB
```

## 2. Prepare the initial mesh

Sam’s existing front-facing, static GLB had a single mesh with about 4.8 million triangles and embedded base color, metallic-roughness and normal maps. For a new subject without a mesh, the [optional Tripo route](../../references/tripo.md) requires separate approval to send only the closed-mouth image and incur any charges. The [local approximation](../../references/fitting.md) also works offline.

The replay used optional simplification to preserve detail around the eyes and lips on a working copy. This step requires Node.js 22+. Replace `sam_face.glb` with your own GLB path.

```sh
npm ci --ignore-scripts
python scripts/run.py inspect JOB --mesh sam_face.glb --reduce 520000
```

## 3. Fit, refine and verify in Blender

Sam’s coordinates depend on the exact image sizes, framing, orientation and lip seam. For another subject, [measure new landmarks](../../references/fitting.md) in `JOB/points.json` and omit `--points examples/sam/points.json` from both commands that use it.

```sh
python scripts/marks.py JOB --points examples/sam/points.json
```

Open `JOB/landmarks.html` to check the marks. Sam’s fit used an estimated pupil distance of 63 mm, `fit_strength` of 0.96 and `reference_mix` of 0.65. Trimming the bottom 14 mm removed scan fragments at the neck. Start with zero trim on a different mesh.

```sh
python scripts/run.py build JOB --points examples/sam/points.json --version v01 --size 800 --samples 12
python scripts/run.py verify JOB --version v01
```

Compare the three expressions and the 35° and 90° views in `JOB/v01/compare.html`. Check the lip seam, tooth exposure and profile. Adjust the landmarks or settings, rebuild under a new version label and verify the saved `Head.blend` again before delivery.

## Sam replay results

| Blender 5.2.5 check | Result |
| --- | --- |
| RMS error at the marked 2D points | 1.748 mm before fitting → 0.085 mm after fitting |
| Lip seam and central opening | 178 seam points, 18.77 mm opening |
| Mouth geometry | 28 tooth crowns and a tongue that moves with the jaw |
| Final head mesh | 256,596 vertices and 518,543 triangles |
| Reopened file | 6 packed images, zero flipped triangles across 7 tested poses |

These measurements describe the skill’s `Head.blend` with editable `smile` and `jawOpen` shape keys.

## Sam V2 showcase

The [360° demo](https://raw.githubusercontent.com/CharlieDreemur/Anyone3D/main/media/sam-360.mp4) uses a custom scene refined against front, three-quarter and profile references. The five controls drive 23 animation channels. We checked all 240 frames of the control curves and compared the evaluated mesh and vertex colors at 12 frames across both Blender versions.

Download [Sam V2 for Blender 4.5 LTS · 237 MB](https://github.com/CharlieDreemur/Anyone3D/releases/download/sam-showcase-v2/Sam_360_ThreeView_v2_LTS45.blend) or [Sam V2 for Blender 5.2 LTS · 233 MB](https://github.com/CharlieDreemur/Anyone3D/releases/download/sam-showcase-v2/Sam_360_ThreeView_v2.blend). The [three-view preview and controls](../../README.md#download-the-sam-scene) show the same rig.
