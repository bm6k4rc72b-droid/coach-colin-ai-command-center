# Model notes

**Checked: 2026-12-05. Refresh every 30 days.** Video and image models change every few weeks: new versions, new limits, new prices. Everything that goes out of date fast lives in this file and in `scripts/fresh.json`, so the other guides can stay the same. `node scripts/doctor.mjs` says when this file is older than 30 days.

Free and local: open models on the maker's own graphics card (Wan 2.2, FLUX.1 schnell, Z-Image, Qwen-Image, ACE-Step) are in `guides/local-ai.md`, with what fits which card and each model's licence; `node scripts/local.mjs check` says what this computer can run.

How to use it: pick the way of making from `guides/plan.md` first, then come here to choose a tool. Never trust a price written here; open the tool's own price page and run its estimate before spending (see `guides/ai-video.md`, "Credits").

## What held true in real use

These are notes from making real videos, not from the makers' own claims. Each says what the tool was used for and what went wrong.

| Tool (kind) | Used for | Good at | Watch for |
|---|---|---|---|
| Grok Imagine (video, image to video, extend) | 6 second 720p clips from an approved still; timelapses with a fixed camera made longer with Extend | Fast, cheap with a subscription, holds a fixed camera well | Faces drift toward a generic model face, glasses and other details drop out: check every frame against the face close-up (`guides/characters.md`) |
| Seedance 2 and its mini version (video) | Short image-to-video shots in 9:16 | Clean motion, follows a simple action | Costs a lot per clip at higher resolution: estimate first |
| Wan 3 (video) | Image-to-video when the others drift or refuse | Good value at 720p | The premium tier costs much more for small gains: test the normal one first |
| Kling (video) | Short clips at 720p | Physical motion, cloth and water | Prices differ between the maker's own app and other apps that resell it: compare |
| Google Flow with Veo (video) | Image to video from a start still that already shows the face | Kept a face closer to the still than the others in our tests | A monthly credit cap: plan the shots before you start |
| GPT Image 2 (stills, in chat apps and through APIs) | Editorial stock-style photos, boards, start stills, style pictures | Real skin, real light, readable layout, follows long prompts | Refuses some prompts that mix young people with horror or crime; avoid outfits and scenes that look like a famous film or show |
| Grok and ChatGPT image makers in chat (stills) | Storyboard mock-ups and style tests | Free within a subscription you may already pay for | One picture at a time; download and rename each one (`shot01.png`) |

## Rough prices, for a first quote only

When the maker asks for a total before the tool's own estimate can run, quote from this table, say it is a rough figure from 2026-12, and run the tool's estimate before any spend. Never write a placeholder price.

| Tool | Rough price (2026-12) |
|---|---|
| Wan 3, 720p, through Magnific | about 500 credits per 5 s clip |
| Seedance 2.5 through Magnific | about 2,200 credits per 5 s clip |
| Kling, 720p, through Magnific's connector | about 140 credits per clip |
| Grok Imagine (SuperGrok subscription) | no extra cost within the plan's limit |
| A dubbed voice (ElevenLabs or Fish Audio) | about $1 to $5 per minute of speech per language, by plan |

## Your own art as the reference

For "redraw" (`parts/make.md`, "Bring your own art"), use an image model that takes a reference image and keeps its shapes: GPT Image 2 (in ChatGPT or through its API), Google's Nano Banana image model (in Gemini or Flow, which also takes several references), or a restyle tool that keeps the layout (Magnific's restyle, Flux Kontext). Give the maker's drawing as the reference, not as a loose "inspired by". Make one picture, compare it with the drawing side by side, and only then the rest. To move it, animate the approved picture with an image-to-video model from the table above, or cut it into parts and move them in code (free, and the shapes never drift).

**A painted layout as the reference.** For a map, a set from above or a room plan, paint flat colours, one per kind of thing, and write the legend into the prompt ("grey: bare rock ridges; dark green: dense forest"). Ask that every region keep its place, size and shape, and that the rough painted edges become natural edges. Use the same legend every time, so one file holds the brush colours, the prompt lines and anything that reads the layout back. Ideas only, from terrabanana.

## A camera-reference video (a recorded 3D move the model copies)

Checked 2026-12-09 in the connectors' own model lists. This is the "block it with cubes, record the camera, let the model copy the move" method (study #6).

| Route | Takes a reference video? | Notes |
|---|---|---|
| Seedance 2.5 through Magnific (`bytedance-seedance-pro-2.5`) | Yes, up to 10 videos (2 to 30 s, mp4 or mov, at least 24 fps), plus up to 30 images | The best route. A start frame cannot go with references, so give the start picture as an image reference and say in the prompt what each reference controls. Video references raise the price: estimate first. |
| Seedance 2.5 Flash, 2.0, 2.0 Fast, 2.0 Mini through Magnific | Yes, up to 3 to 5 videos | Cheaper drafts of the same method |
| MiniMax H3 Max through Magnific | Yes, up to 3 | Fast drafts; Magnific itself prefers Seedance for the final look |
| Runway (seedance-2.5, seedance-2.5-flash, minimax-h3, happywan) | Yes | Same models; check the workspace has credits (`whoami`) |
| vidIQ `vidiq_generate_video` | Only minimax-h3 (up to 3) and gemini-omni-flash (1, no images) | Not Seedance: use Magnific or Runway for this method |

The whole route, step by step with its real prices: guides/ai-video.md, "Camera reference"; the move itself comes from `scripts/blockout.mjs`.

Without a reference video, the fallback is a start frame plus one written camera move (Seedance's `cameraMotion` values such as `orbitLeft` or `pushIn`), which is less exact.

## Depth, normals and masks from one picture

Some image models also return maps of a picture: depth, surface normals, an object or region mask, and the background with the front objects removed. Paid: Nano Banana 3 on fal, through its dense-perception and layer-decomposition endpoints, one call per map (4 calls for a picture plus depth, normals and one mask). Free: a depth template in ComfyUI on this computer (`guides/local-ai.md`); it gives gray depth with no scale, which is enough for a small move.
- **Ask for what the shot needs, no more:** depth always, normals for sharp edges and light, a mask only where something has to be separated.
- **Say what depth means here.** For a view straight down, depth is height: the highest ridges are nearest. Tell the model that height comes from the shape of the land, never from how light or dark a patch is (white ground can be low, dark trees can be high), or the map copies the colours.
- **Read masks from the picture that was made,** not from the layout given to the model: the model decides where the shore and the river really are.
- **Mind the input limit.** One endpoint refuses inputs over 20 MB; recompress to JPEG under 19 MB first.
- **Keep the seed** with every map, so a redo matches.

Ideas only, from terrabanana; map list from playbanana3 (MIT).

## Comparing models fairly

From scenario-labs/skills (MIT).

- **Write the pass and fail lines first,** for 3 to 5 models.
- **The same prompt, byte for byte,** with prompt rewriting off. Seeds do not carry from one model to another.
- **Two rows:** each model on its defaults, then each tuned.
- **Compare at the same price,** not at the same tier name.
- **Budget:** spent plus the next run plus what is held back stays under the cap.
- **Look at a grid first, then at full size.** Video is compared on contact sheets.
- **Evidence that could go either way** is "unverified". A winner wins for this brief only.

## Before you pick a model, every time

1. **Make the still first** and approve it (`guides/ai-video.md`). The still decides the face, the light and the framing; the model only moves it.
2. **Run one pilot clip** of the hardest shot before a batch.
3. **Estimate the whole batch** with the tool's own calculator, times the tries you expect (`brief.mjs --budget`). Check what the same tool really cost before: `spend.mjs --price "seedance 720p"` reads every past spend across projects. A table price can be far off (a video reference doubled a Seedance clip).
4. **Write down what happened**: `spend.mjs <project> --add <real> --tool "<tool and resolution>" --quoted <what you said>` logs it to the project and to the price memory, and says out loud when the quote missed by more than 20%. Tries per shot go in the project's `budget.txt`.
5. **When a paid step fails**: `spend.mjs <project> --failed timeout|refused|error|bad|charged --tool "..." --what "shot 3"` prints the next steps in order (look in the tool's history first, log what was charged, tell the maker; `--json` for a script). A timed-out call is never sent again unseen, a retake waits for the price and the yes, and the third failed try of one shot says to change the shot.

## Refreshing this file

Once a month, or when a tool changes:

- Re-run the pilot shot from `examples/project-molasses/script.txt` (shot 03) on each tool you use and compare.
- Update the table: drop tools you stopped using, add one line per new tool, from real use only.
- Change the date at the top and in `scripts/fresh.json`.
