# Lottie: After Effects animations played in a page

**Use it for** ready-made vector animations (icons, small characters, loaders, transitions, stickers) made in After Effects and exported as Lottie JSON, laid into a code film or a page. **Not for** making the animation in the first place: Lottie only plays what someone animated.

**Licence and install.** The player, lottie-web, is free and open source (MIT): https://github.com/airbnb/lottie-web. Load it in the page (`npm install lottie-web`). The animations themselves have their own licences: one from a library such as LottieFiles is usable only under the licence its page states. Check it before it goes in a film (`guides/rights.md`).

**How Claude drives it.** Load the JSON with `autoplay: false` and `loop: false`, then in `draw(t)` call `anim.goToAndStop(frame, true)` with the frame worked out from `t`. That makes every frame repeatable, so `render.mjs` captures it exactly like the rest of the film. Use the canvas or SVG renderer; SVG stays sharp at 4K.

## Method

1. **Find or make the animation.** A maker with After Effects exports with the Bodymovin plugin; otherwise pick one whose licence allows it.
2. **Match the frame rate.** Read the file's own rate (`fr` in the JSON) and convert: `frame = t * fr`, wrapped for a loop.
3. **Recolour to the film's palette** before the render (edit the colours in the JSON, or the layer fills), so it does not look pasted in from another film.
4. **Still first** (`render.mjs --still`), then the full render.

## Pitfalls

Playing it with `play()` (it follows the clock, not `t`, and frames drift); After Effects effects Lottie does not support (some blurs, expressions, 3D layers) silently missing; a stock animation everybody has seen, which reads as template slop (`guides/no-slop.md`).

## Styles it makes best

`vector-flash-animation`, `flat-corporate-vector`, `vector-icons`, `saas-product-demo`, `fictional-app-demo`.
