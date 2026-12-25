# GSAP: smooth timelines for anything on a web page

**Use it for** precise, eased motion on HTML, SVG and canvas elements: titles that build, icons that bounce in, lines that draw, morphs, text split into letters, scroll scenes. It is the engine behind HyperFrames compositions and fits any code film. **Not for** 3D worlds on its own (pair it with three.js) or drawn character animation.

**Licence and install.** Free, including every plugin (SplitText, MorphSVG, DrawSVG and the rest), under GreenSock's own no-charge licence: not an open-source licence, so read its terms before building a product that competes with it: https://gsap.com. `npm install gsap` or load it in the page.

**How Claude drives it.** Build one paused timeline (`gsap.timeline({ paused: true })`) with every tween placed on it, then in the film's `draw(t)` call `tl.seek(t)`. The page then depends only on `t`, so `render.mjs` captures the same frame every time. In HyperFrames the CLI drives the timeline for you (`guides/tools/hyperframes.md`).

## Method

1. **Key frame first:** the most important moment as a still page.
2. **One timeline, labelled by beat** (`tl.addLabel('hook', 0)`), tweens placed on the voice's word times.
3. **Easing with intent:** fast in and soft out for arrivals, a small overshoot (`back.out`) only for playful looks; never the same ease on everything.
4. **Seek, never play:** no `tl.play()`, no `repeat: -1` running on the clock in a render.
5. Still sheet (`render.mjs --still`), then the full render.

## Pitfalls

Tweens started on the clock (`gsap.to` outside the paused timeline) that drift from the render; every element arriving with the same bounce (the motion-graphics slop tell, `guides/no-slop.md`); text split into letters before the font has loaded.

A fromTo tween draws its start state at once unless `immediateRender: false` is set; that is why an effect can show up before its time. After moving a proxy tween, call the draw function once at time 0. The working eases: expo-out `cubic-bezier(0.16, 1, 0.3, 1)` for most arrivals; a gentle overshoot `(0.34, 1.56, 0.64, 1)` only on toggles and switches; power3 in-out `(0.65, 0, 0.35, 1)` for deliberate camera moves; sine for drift. Before a render, search the page for `transition:`, `animation:` and `.animate(`: any hit breaks seeking. From huashu-design (MIT)

## Styles it makes best

`kinetic-type`, `stretch-type`, `kinetic-caption-karaoke`, `vector-icons`, `flat-corporate-vector`, `saas-product-demo`.
