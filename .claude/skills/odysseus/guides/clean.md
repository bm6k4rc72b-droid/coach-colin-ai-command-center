# Clean up, sharpen, smooth, cut out, and make the background

**Use it for** the finishing jobs on pictures and clips: making them bigger and sharper, restoring an old photo, smooth slow motion, cutting a subject out, a ready moving background, product photos for a shop, and making AI pictures and clips on a Mac or without a strong graphics card. Free tools first; nothing is installed without the maker's yes.

## Bigger and sharper

- **Upscale last, once, on the finished cut** (`guides/local-ai.md`, "Upscale last"): `node scripts/local.mjs upscale final.mp4 --ref cast/face.jpg` refuses a result that loses frames, gains no size, blends frames or moves the face.
- **Drawn styles** (anime, cartoon, flat art) upscale best with models made for lines and flat colour: Real-CUGAN and Anime4K, both free; Waifu2x-Extension-GUI puts them behind one button on Windows. A photo model on drawn art makes waxy edges.
- **Filmed and AI clips to 4K**: SeedVR2 in the maker's own ComfyUI template is the strongest open one (`guides/local-ai.md`); vapourkit is a free app that does the same on any graphics card.
- **Small source art only**: Real-ESRGAN was tried as a way to render smaller and upscale, and rejected (slower than rendering, faces go waxy). Keep it for enlarging a small picture that is all you have.
- **Old photos and archive frames**: FaithDiff (free, MIT) restores while keeping the picture faithful. Every upscaler and restorer draws detail that was never there, so a restored archive picture shown as real is labelled as restored (`guides/vfx.md`, "Effects from AI tools").
- **Without Python**: a light upscaling model exported to ONNX can run in the browser Odysseus already drives; AM-Studio runs local generation and upscaling on any graphics card with no Python install.

## Smooth slow motion

Made-up in-between frames are off by default: they smear and read slow (`guides/pins.md`). When a shot truly needs them (smooth slow motion, a low-frame-rate source), say why:

`node scripts/fit.mjs smooth clip.mp4 --fps 60 --why "<what, why, and what was checked>"`

It uses **RIFE** when it is installed (rife-ncnn-vulkan, free, MIT: one program, any graphics card, no Python; `--model rife-anime` for drawn clips), and ffmpeg's own interpolation otherwise, which warps edges more. Get RIFE from github.com/nihui/rife-ncnn-vulkan/releases, unzip it, and put its folder on the PATH (or set `RIFE` to the program). Then watch the shot at normal speed: if hands, edges or faces warp, use real frames instead. GIMM-VFI and enhancr do the same job with newer models; the rule is the same.

## Cut out without Python

- **Stills**: rembg with BiRefNet is the default: `node scripts/cutout.mjs <picture or folder> --kind person|drawn|thing` picks the model, writes each cut-out with a check sheet on dark and light, and fails when the edge still carries the old background (`--matting` for hair and fur). Without Python, bg0 (Apache-2.0) removes backgrounds inside the browser, privately, with nothing uploaded; @imgly/background-removal is AGPL, so an optional install only, never bundled.
- **Whole clips**: keying a still frame by frame makes the edge crawl. A video matting model keeps edges steady across frames; for several objects through one shot, track each with SAM 2 in the maker's ComfyUI and export the mattes (the idea MatteDesk wraps in an app). BEN3's code has no licence, so it is not used.
- **Check the edges** in motion at normal speed, against a dark and a light ground (`guides/vfx.md`).

## Backgrounds that move

- `node scripts/bgloop.mjs looks` lists ready shader backgrounds (soft colour fields, silk, chrome, grain gradients, flowing noise) that loop perfectly, in the style's own colours: `node scripts/bgloop.mjs make chrome --out bg/ --palette "#1d2b3a,#8a93a0,#efe6d2"` writes a `film.html` and prints the `render.mjs` command for the MP4 (it needs a real browser; set `FILM_GPU=1` for large sizes). Chrome and grain are the strongest looks; silk is soft and out of focus, good behind text; aura's soft blobs are close to a common default look, so give it the style's own palette. Frame 0 and the last frame are the same, so it loops with no seam.
- `node scripts/bgloop.mjs tiles sample.png --out tile.png --wrap yes` grows a larger pattern from one small sample picture (wave function collapse), seamless when it repeats. It works best on small, texture-like samples (bricks, weave, pebbles); shapes taller than the window (`--n`, 3 by default) come out as strips.
- **Paper that behaves like paper** (peels, folds, unrolls, burns) for papercut and collage films: Paperlab (Apache-2.0, a React component) next to the bundled papercraft skill (`vendor/papercraft/`).
- The ideas are from lumenshaders, fluid and noisemaker (all MIT) and mxgmn/WaveFunctionCollapse; the code is our own.

## Product photos for a shop

`node scripts/shopcheck.mjs check product.png --market amazon` checks a main product photo before an ad or listing uses it: a pure white background, the product filling enough of the frame, the size and the shape the market asks for. Each fault comes back as one plain line. Etsy's and Shopify's rules are from their own help pages; Amazon's page needs a seller login, so its numbers (pure white, about 85% fill, 1000 px for zoom, square) come from seller guides and are marked "unconfirmed rule": check them in Seller Central before a big shoot. A soft contact shadow counts as part of the product, and a white product on white is hard to find, so look at the picture too.

## Scores for AI clips

The face, hands, physics, realism and match checks already run on every AI clip (`guides/ai-video.md`). VBench (Apache-2.0, Python, a strong graphics card) adds numbers for picture quality, aesthetics and how steady the subject and background stay; use it to compare two models or two prompts on the same shot, never instead of watching the clip.

## No strong graphics card, or a Mac

- **A Mac**: mlx-gen (MIT) makes pictures and clips locally on Apple silicon, free.
- **No strong graphics card**: a free Google Colab notebook runs the same open models on a borrowed GPU for a few hours a day. Upload only what the maker is happy to put on Google's machines, and download the results before the session ends.
- Or the paid routes the maker already has (`guides/engines.md`); `node scripts/advise.mjs --problem "<what is slow>"` picks.

## Also

- **After Effects**, for makers who own it: an MCP connector lets Claude build comps and render them (after-effects-mcp, MIT).
- **Encoding without ffmpeg**: browsers can encode MP4 themselves (WebCodecs, the idea behind mediabunny); Odysseus still uses ffmpeg for every render and check, because the checks need it.
- **Long jobs that run on their own** (a batch of renders, an upscale overnight): start them in the background, check back on a timer, and ask the maker only when a choice is truly theirs (the idea from agent-autoloop).
