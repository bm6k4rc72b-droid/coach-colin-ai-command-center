# Meshy: a rigged 3D character from two pictures

**Use it for** a game-ready, low-poly (about 7,000 to 20,000 triangles), textured character with a full skeleton, hands included, in about 15 minutes: a hero for a Blender or game-engine film, a mascot, a cast for a series. **Not for** a talking face (generated characters come out with the mouth sealed; key a jaw bone at most), a real person's likeness, or a character that must match an existing one exactly (model it, or use MPFB).

**Licence and cost.** Meshy is a paid website (https://www.meshy.ai), not open source: about 30 to 35 credits a character (20 to 25 for the mesh, 10 for the texture), roughly $0.15. Quote it and get the maker's yes (`spend.mjs --check`). The two pictures (any connected image model, or free in Gemini or ChatGPT) and the rig (Mixamo, `guides/tools/mixamo.md`) cost nothing. Claude cannot log in for the maker: the Meshy and Mixamo steps are theirs unless a connector does them.

## Method

1. **Front picture.** One character, full body, straight-on front view in a strict T-pose: arms straight out and level at the shoulders, hands open and flat with palms down, legs straight with a gap between them, feet shoulder-width apart, hands empty (weapons and bags worn on the body), loose cloth hanging still. Long lens with no perspective, the whole body with an even white margin, square, pure white background with no floor or shadow, soft even light, no text or other figures. Paste the character card word for word; add one art style line (painted, anime, stylised 3D, realistic, chibi or low poly). The card decides what the character looks like; the style only decides how it is drawn; the pose and background rules win over both.
2. **Top picture.** In the same chat (or with the front picture attached): the same character, same style, seen from directly above while still standing in the same T-pose, front facing the bottom of the image, at the same scale. Hands flat with the backs up and **all five fingers spread wide with white between them**, thumbs well away. This picture is what keeps the fingers apart: from the front they overlap, the mesh fuses them, and the rig's finger bones have nothing to bend.
3. **Check both before paying.** Arms level, the whole body in frame, five spread fingers on each hand, the top of the head (not the face) in the top view, nothing touching the edges. Fix a miss by editing in the same chat, not by starting again.
4. **Mesh.** Meshy, Image to 3D: the front picture, Multi-view on, add the top picture. Turn on Low-Poly with the "more faces" setting for 7k to 20k triangles (fewer goes too low for a hero).
5. **Texture** with the same front picture: PBR on, 2K.
6. **Through Blender, then Mixamo.** Import the FBX or GLB into Blender and export it again as FBX (selected objects, path mode Copy, embed textures). Meshy's own file errors in Mixamo. Then rig with the Standard Skeleton (65 bones) as in `guides/tools/mixamo.md`, and import the rigged FBX back into Blender.

## Extras

- **Toon look** for anime and stylised characters (EEVEE): Principled BSDF into Shader to RGB, into a Color Ramp set to Constant with a white stop near 0.045, as the factor of a Mix. Feed the texture through two Hue/Saturation/Value nodes, value about 1.8 for the lit side and 0.4 for the shadow side, into the Mix. Match the finish to the film's look (`guides/blender.md`).
- **Extra bones** (a tail, a cape, a jaw or beak): add them on top of the Mixamo rig and leave every `mixamorig` bone untouched, so stock motions still fit.

## Props through the API (no website)

For a prop rather than a character, Meshy has a REST API (facts checked against the kevinbadi/blender-skills repo; the v2 routes and download checks also from arjun988/blender-skills, MIT, in our own words). It costs credits like the website: quote and get a yes first (`spend.mjs --check`). The key lives in the `MESHY_API_KEY` environment variable, never in a file or a chat.

- **One picture:** POST `https://api.meshy.ai/openapi/v1/image-to-3d` with `image_url` (a public link or a `data:image/png;base64,…` data URI).
- **Up to four pictures of the same object:** POST `…/openapi/v1/multi-image-to-3d` with an `image_urls` array of 1 to 4. Front, back and both sides are best, with the same light and a plain background. More than four gains little.
- **Settings:** `ai_model` meshy-6 (or meshy-5, `latest`); `enable_pbr: true`; `should_texture: true` (texturing costs extra); `topology` `triangle` (default) or `quad`; `should_remesh` with `target_polycount` 100 to 300,000 (30,000 is a good prop); `symmetry_mode` auto; `remove_lighting: true` (no light baked into the texture); `target_formats: ["glb"]`. Image-to-3D also takes `model_type: lowpoly`; multi-image also takes `image_enhancement`.
- **From words, or a new skin:** text to 3D is POST `…/openapi/v2/text-to-3d`. Retexturing an existing model is POST `…/openapi/v2/retexture`: it needs one source (`input_task_id` or `model_url`), one texture input (`texture_prompt`, `texture_image_url` or `multiview_image_urls`) and an explicit `texture_model` (for example meshy-7). v2 jobs are polled at `…/openapi/v2/tasks/<task id>`, v1 jobs at their own path plus the ID. Use `should_texture`, not the old preview-then-refine pair.
- **Keep the task ID.** If polling times out, the job still runs and is still charged: poll the same ID again rather than sending a new request.
- **Safe download:** never send the key to the file link or on a redirect; accept only https; check the file starts with "glTF", version 2, and that its length matches the header; never overwrite an existing file. Do the network calls outside Blender so it doesn't freeze, then import the checked file.
- **Big requests:** base64 pictures are too long for a command line. Write the request to a JSON file and post it with `-d @request.json`.
- **Polling:** the reply is `{"result": "<task id>"}`. GET the same path plus `/<task id>` every 10 to 15 s. PENDING shows the queue position in `preceding_tasks`, IN_PROGRESS shows `progress` in percent, SUCCEEDED gives `model_urls.glb`, FAILED gives `task_error.message`.
- **Errors:** 402 is out of credits (tell the maker; never top up), 429 is rate limited (wait and retry), 400 is a bad picture count, format or link.
- **After download:** `glb.mjs info` and `glb.mjs blender --height` (`guides/tools/blender.md`), then fix the dotty normal maps (`guides/blender.md`, Product shots).

## Pitfalls

Fingers fused into a mitten (no top view, or fingers not spread in it); a mesh too heavy to animate (use the low-poly option); a weapon in the hand at T-pose (it fuses to the hand: sheathe it, add it as a prop later); a different character in the top view (check it against the front before the mesh); knees and elbows that crumple when bent (clean the topology with QRemeshify before rigging, `guides/tools/blender.md`).

Every Meshy or other generated model goes through the cleaning order in `guides/blender.md` (Building it, "Cleaning a generated or downloaded model"), then the eight-view sheet, before it is lit (EL4CTEO/blender-skills, MIT, in our own words).

Why the picture rules matter for any image-to-3D tool: two figures in one picture (a turnaround) come back as two fused bodies; a cropped subject comes back as a cut-off mesh; a busy background is matted into the outline as lumps; a cast shadow is baked into the colour for good, under every later light. A prop picture needs the same: one object alone, whole in frame with a margin, plain white, no shadow. Then check the result for a floor sheet and its facing (`guides/game.md`, "A generated or downloaded model"). From GameFactory-3A (Apache-2.0), in our own words.

## Styles it makes best

`low-poly`, `game-engine-scenes`, `machinima-real-time-engine`, `giant-set-tiny-figures`.
