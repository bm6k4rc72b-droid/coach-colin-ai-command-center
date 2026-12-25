# playbanana3: one picture turned into a small 3D set you can orbit and relight

**Use it for** a photo-with-depth shot that needs more than layers: a slow drift a few degrees off a room photo, a lamp or torch moving through a still, a flashlight sweep in a dark interior, or a quick 3D blockout of a generated room to export to Blender as a GLB. It reads a picture plus its depth map (normals, segments and an emptied background are optional) and rebuilds the surface itself in the browser. It cuts the mesh where depth jumps and fills the gap behind with the background layer. It ray-marches shadows against the depth map and adds up to 8 coloured point lights. **Not for** wide landscape views (they tear as soon as the camera swings), large orbits, or anything the camera never saw.

**Licence and install.** Free and open source (MIT, github.com/xikhar/playbanana3). It needs Node and a browser: clone it into its own folder, `npm install`, `npm run dev`, then open http://localhost:5183. It has no account and no key. Its maps come from wherever you like: the samples were made with Nano Banana 3 on fal (paid), but any gray depth map works, for example from a free depth template in ComfyUI (`guides/local-ai.md`); set the encoding under Geometry.

**How it runs.** Drop the picture and its maps anywhere on the page; they are sorted into their slots by file name and pixels. The first view is the photo itself, from its own camera and lens. Orbit, relight and place lights, then export the surface as a GLB (positions in metres for Nano Banana 3 depth, normals, the picture as vertex colours on an unlit material). For a film, use the page's scripted hook (`window.__manual = true`, then `tick(dt)` once per frame) so frames step by the film's clock, not the wall clock. Test this on one shot before relying on it.

## Method inside an Odysseus project

1. **Pick the style first.** `find.mjs` and the style's video plan set the move: usually one slow drift or one moving light, never both.
2. **A room or a corridor, shot straight on.** Most surfaces should face the camera. Get the emptied background with the same framing.
3. **Depth with normals when you can.** Normals fix the depth's offset and sharpen edges; without them, keep the move smaller.
4. **One finished frame first,** beside the source photo (`lookgate.mjs test`): the first frame must be the photo.
5. **Record frame by frame, or export the GLB** to Blender for the shot and render there (`guides/blender.md`). Then finish like any film: `frames.mjs`, `review.mjs` and the audit.

## Pitfalls

An orbit of more than a few degrees (edges tear); a landscape view (tears first); depth maps resized smoothly (halos at every edge: use nearest); paint splats on cluttered or grazing surfaces (they smear); glow balls that light the room but cast no shadow; a frame stepped by the wall clock (use the tick hook).

## Styles it makes best

`photo-parallax`, `2-5d-parallax-photo-animation`, `layered-depth`, `parallax-slide`, `point-cloud`, `depth-pass`, `dioramas`.
