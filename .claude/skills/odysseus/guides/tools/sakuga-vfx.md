# Sakuga VFX: anime smoke and impact on page controls

**Use it for** app and product films where the interface itself should feel alive: a button that squashes and bursts with drawn smoke, a toggle that splashes, a progress bar with a storm cloud riding it, Japanese impact lettering on a confirm. Also a source to study for drawn effect timing (squash, overshoot, a one-frame invert, puffs that roll off). **Not for** full anime scenes or characters.

**Licence and install.** Free and open source (MIT): https://github.com/finktheartist/sakuga-vfx. Twelve controls (button, toggle, slider, checkbox, radio, input, tabs, progress, rating, toast, tooltip), one file each, no other packages. Copy a file into the project, or `npx shadcn add finktheartist/sakuga-vfx/button`. A live gallery is linked in its README.

**How Claude drives it.** Load the file with a script tag and use its element (`<sakuga-button>`). The colours are CSS variables, so they take the film's palette. The effects run on the browser's own clock and react to the pointer.

## Method

1. **Build the screen** as a real page (a fictional app, never a real brand's screens).
2. **Set the palette** through its CSS variables.
3. **Capture it in real time:** because it follows the browser's clock, not the film's `t`, record the page playing (`guides/tools/openscreen.md`, or a headless browser recording) and cut that clip in, rather than rendering it frame by frame. Test one render of the moment first; if frames stutter, record instead.
4. **One effect per beat:** the burst lands on the word that matters in the voice, not on every click.

## Pitfalls

Every control bursting at once (noise, not emphasis); the default lavender and pink when the film has its own palette; Japanese lettering on a film where it means nothing to the viewer (keep it only when the anime look is the point).

## Styles it makes best

`fictional-app-demo`, `saas-product-demo`, `anime-sakuga-animated-on-ones-key-animation-showcase`, `impact-shake`.
