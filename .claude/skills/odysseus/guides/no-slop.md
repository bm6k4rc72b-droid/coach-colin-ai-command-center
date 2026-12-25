# No slop

A film made with this skill must not look like every other AI-made video. Most of them look the same because someone asked for "an animation" and kept whatever came out first. The style's plan is the cure: it says how the style is really made. This guide lists what to leave out and what to bring in.

## The default look: leave it out

Unless the chosen style truly calls for it, none of these may appear:

- **Backgrounds:** a cream or beige page, a faint grid, a near-black card on near-black, a soft radial glow behind the subject.
- **Type:** a heavy sans headline with one word in italic serif, a word in a red or orange pill, a highlighter box swiping behind a keyword, captions that pop in one word at a time in the middle of the frame.
- **Shapes:** rounded cards with soft drop shadows, phone or browser mockups, progress bars, tick lists, a counter that rolls up, a line chart that draws itself with a dot at its tip.
- **Mascots and icons:** a pixel critter, a blob with dot eyes, emoji, stock icons, a glowing sphere of dots.
- **Colour:** one orange or coral accent on cream or charcoal; purple to blue gradients; neon on black with no reason.
- **Motion:** everything springing in with the same overshoot, the same stagger on every list, a slide plus fade on every cut, a flash or whoosh on every cut, a slow push-in on every shot, nothing ever leaving the frame.
- **Sound:** a whoosh on every cut, a generic synth bed that never changes, hits that land on round seconds instead of on the music.
- **2026 defaults:** a cream page (#F4F1EA) with a serif and terracotta (#D97757); near-black with one accent; newspaper hairlines; tiny all-caps labels above headings; "A · B · C" lists; a trailing arrow on every link; 01/02/03 on things that are not a sequence; a plain pure black or pure white background. From huashu-design (MIT)
- **Pixel art:** a purple and pink synthwave sunset with a striped sun and palms, a neon-rain alley, a glowing-mushroom forest, a cosy cottage with fireflies, a knight with a slime and a treasure chest, big-head chibi figures; a 1 px black outline round everything; airbrushed glows and lens flares; scanlines, colour fringing or grain over the pixels; a fixed 16-colour console palette with pure black and white; god rays and floating dust as decoration rather than as a light story. Fine when the brief asks for one; never as the starting point. From pixelcore (MIT).

## What to bring in

1. **The user's own world.** Before building, read `.agents/brand.md` or `.agents/design.md` if the folder has one; otherwise ask once for brand files: fonts, colours, a logo, reference pictures or films they like, and past work. Use their fonts and colours, but in the style's materials (their red as ink, as thread, as neon tube). If they have none, take colours from the style's palette, never from the default look above. A project that makes pages, ads, thumbnails or on-screen text keeps all of this in its own design.md, with a free substitute named for every font and motion written as duration, curve and property (`guides/design.md`).
2. **The user's own music.** If they have a track, use it and do not make music. Run `node scripts/beats.mjs track.mp3`. Put cuts on bar lines and the biggest moves on the hits it prints, or on the times the user names ("title 1.85, map 6.40"). Mix: `ffmpeg -i track.mp3 -i sound.wav -filter_complex "[0][1]amix=inputs=2:normalize=0" mix.wav`, then finish with `--audio mix.wav`. Without a track, write a score in `music` that changes when the story turns.
3. **Real texture.** Every mark should look made by something: a bristle brush, chalk, ink spreading in paper, a misregistered print plate, thread, clay with thumbprints. `kit.js` gives boil and grain. Paint with the examples' brushes (`inkwash.html`, `watercolor.html`, `crayon.html`) rather than flat fills. Open-source libraries such as p5.brush are fine when their licence allows it. Say which one you used.
4. **One idea per shot.** Each shot needs one picture that explains the line better than words would: a metaphor, a cutaway, a map, an object. If a shot only shows the words being said, it is slop.
5. **Varied rhythm.** Mix shot lengths, slow and fast moves, a held still, a cut on action, a match cut. Some things leave the frame. Not every cut needs a sound.

6. **The maker's hand.** Every prompt this skill writes, for a picture, a clip or a script, is a draft until the maker has put in what only they have: a real detail they saw, the feeling or joke in their words, a picture they love and one they hate. `find.mjs --prompt` and `--video` end with these questions; ask them, all at once, before spending anything. Then iterate the way people do: a few versions, the maker picks one and names one thing wrong, change only that.

## Pages and screens

The same default look shows up in every page Odysseus makes: a film's landing page, a link-in-bio page, a sponsor one-pager, an app screen in a demo. Fix it the way a designer redlines a screen, in passes, never all at once:

1. **Find the slop first and list it**: purple gradients, glows, emoji as labels, shouty copy (capitals, exclamation marks, "unlock", "supercharge"), every card the same, uneven spacing.
2. **Set one direction from the product itself** (what it is, who uses it, the channel's style), before changing a pixel. Not from a trend.
3. **Then fix pass by pass**: type (sizes with a clear step between them, one or two faces), spacing (one scale, used everywhere), colour (the style's palette, one accent), copy (plain words a person would say), and last the details. Look at the screen after each pass.
4. **A live site works too**: a full-page screenshot from its link (`scripts/browser.mjs`) is enough to list the slop.

The before and the after, cut together pass by pass, is itself a good short video for a design channel. The method is from unslop (heydamir, CC-BY-4.0), used as ideas with credit; `scripts/slopcheck.mjs` checks a film's own code.

## The check

On the key frame (step 4) and on the picture sheet (step 6), ask each of these. Any "yes" means fix it before going on.

- Could this frame come from any other AI explainer if you covered the words?
- Does anything in it come from the default look list above?
- Are the fonts and colours the user's or the style's, or are they just what came first?
- Do the big moves land on the music, or on round seconds?
- Would someone who makes this style by hand say the marks look right?

## The slop check in code

For a code film (film.html, kit.js, Remotion), `node scripts/slopcheck.mjs <project>` reads the CSS and JS for the list above before anyone watches. `agents.mjs gate look` and `gate edit` run it and refuse the hand-in on a stop.

- **FLOOR, never ships:** a purple to blue gradient, emoji in the film, a phone or browser mockup.
- **REFLEX, unless the style calls for it:** a cream or beige page, near-black cards on near-black, a soft radial glow, a faint grid, one italic serif word in a heavy sans headline, a word in an orange pill, one easing or one stagger on every entrance. When the style truly needs one (a 1950s recipe card is cream), write why in project.json: `"slop_ok": { "cream": "printed on cream card stock, as the style's references are" }`. The reason is printed with every check.
- **FINISH, notes for the watchdog:** soft-shadow rounded cards, a counter that rolls up, a chart line with a dot at its tip.

It reads code, not pictures: the frames still get the questions above.

Built from: [Nutlope/hallmark](https://github.com/Nutlope/hallmark) (MIT), its Floor, Reflex and Finish tiers, rewritten for films. For a campaign landing page, hand the page itself to the installed Hallmark skill (`toolbox.mjs pick "landing page"`).
