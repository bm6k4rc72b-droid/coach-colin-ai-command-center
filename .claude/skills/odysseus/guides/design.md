# Design: pages, ads, thumbnails and on-screen text

Odysseus makes more than films. A thumbnail, an ad card, a film's landing page, a title card and the captions all show the project's design, and the same rules from `guides/no-slop.md` hold: nothing that could come from any other AI page. This guide is how the design is decided once and kept. `scripts/design.mjs` checks it.

Ideas from the superdesign projects, written here in our own words: superdesign-skill (MIT licence) for the design file, variations by direction and replicate before change; superdesign-prompts (code MIT, prompt content CC0 1.0) for the spec format below. Nothing was copied from superdesign itself (AGPL), and none of their preview pictures are used.

## The design file: design.md

Written once, at the look stage, in the project folder: `node scripts/design.mjs init <project>`. It takes the palette from the project's look when the library has one, and leaves blanks for the rest. Every later stage that makes a page, card, caption or thumbnail reads it and changes nothing in it on its own. `node scripts/design.mjs check <project>` must pass (the look and package gates run it whenever the file exists).

| Section | What goes in | Refused |
|---|---|---|
| Product context | what it is, who it is for, the one feeling, the look's slug | fewer than two filled lines |
| Palette | each colour as a role and a hex: background, surface, text, muted, accent, line | a colour with no hex; the default framework look (Tailwind indigo or violet, the stock Bootstrap blue) |
| Type | a display and a body font, each with its weight (100 to 900), tracking, leading and a free substitute | a missing weight, tracking or leading; no substitute; Arial, Helvetica, system-ui or a bare serif as the font or its substitute |
| Spacing | a scale on the 4/8 px grid (4 8 12 16 24 32 48 64 96) | any step that is not a multiple of 4 |
| Radii | each in px (0 is a choice) | none |
| Borders | a hairline, 1px or 0.5px | none, or heavier only |
| Motion | named tokens: duration, easing curve, property | vague words (smooth, subtle, snappy) instead of numbers |

The maker's own brand comes first: when they bring fonts and colours (`.agents/brand.md`, a logo, a site), they go in design.md and the look's palette gives way.

## Fonts: never a silent fallback

Name the font and a free substitute for it, on the same line: "Fraunces 600, tracking -0.02em, leading 1.05 (substitute: Fraunces)" when it is free, or "GT Sectra 500 ... (substitute: Fraunces)" when it is not. A page with no font loaded falls back to Arial without anyone choosing it, and that is how a design starts to look like every other one. Load the font before the first frame or paint (`guides/remotion.md`, "Fonts loaded before the first frame"), and record its licence in rights.md.

Avoid the default framework look in every piece: indigo or violet buttons, the stock component kit with its grey cards and soft shadows, a gradient hero. Name the look in the project's own words instead.

## Motion: duration, curve, property

Every move on screen is written as one token, the way an engineer would set it, never as an adjective:

```text
700ms cubic-bezier(0.16,1,0.3,1) clip-path     a title wipes on, fast start, long settle
160ms ease-out color                           a hover
240ms cubic-bezier(0.7,0,0.84,0) opacity       an exit, slow start, quick finish
0.4s steps(4) transform                        a stepped, hand-made move
```

`node scripts/design.mjs motion "<token>"` reads one and prints its CSS. Briefs for captions, title cards, lower thirds and pages use these tokens from design.md, so the edit, the finish and the page move the same way. Durations over 1 s are rare on UI and text; the curve says more about the feeling than the duration does.

## Variations by direction

When a page, ad or thumbnail is designed, make two or three versions that differ by a one-line direction, not by hand-picked colours: "dark editorial", "brutalist", "minimal", "archival print". Each version uses design.md as it is; the direction decides layout, scale, density, texture and which palette role leads.

```sh
node scripts/design.mjs vary <project> --for thumbnail --directions "dark editorial, brutalist, minimal"
node scripts/design.mjs pick <project> 2
```

`vary` refuses one direction, four, or a direction that is a colour. Show the versions together at the size people see them (a thumbnail at phone size). The maker picks; refine the pick in place, in its own folder, one named change at a time. The others stay untouched, so a "go back" costs nothing. Tell the brain which direction won (`brain.mjs note loved`).

## Replicate before change

When the maker brings an existing page, thumbnail or ad to improve, first rebuild it exactly: the same size, every word as written, the same fonts or named substitutes, colours sampled in hex, spacing and radii measured. Put the copy beside the original in one picture and look for any difference. Only then change what the maker asked, and nothing else.

```sh
node scripts/design.mjs replicate <project> --of old-thumb.jpg --ask "bigger title, keep the face"
```

It writes `design/replicate.md`. `design.mjs check` refuses until its line reads "Rebuilt exactly: yes, <the side-by-side picture>" and that picture is in the folder. A redesign that starts from a description instead of a copy changes things the maker never asked about, and they notice.

## The spec format for a page

A page brief is a spec, not a mood. The superdesign-prompts library writes each of its page and UI designs in the same parts, and Odysseus briefs for a film page, a link page or an ad landing page use them too:

1. **Summary.** What the page is and the one thing a visitor does on it, in two sentences.
2. **Style.** The direction in one line, and what it means for layout, density and texture.
3. **Palette.** Every colour as a role and a hex, from design.md.
4. **Type.** The display and body fonts with weights, sizes for each level, tracking and leading.
5. **Motion.** Each move as a token: what enters, in what order, with what delay; what reacts to hover or scroll.
6. **Sections.** The page from top to bottom, one line each: what it holds, how it is laid out, which part moves.

A brief with all six can be built by any model or person and checked line by line. Their library holds about 140 such specs under CC0. They are not part of the style library here: those styles are pictures and films, each with its own sample picture and film plan, and some of the specs carry reference code from other sites. Read one there for an example of the format when that helps; write the project's own spec from design.md.

## Ornament borders

For a chapter card, a title, a map or a quote in an old or storybook world, grown in code as clean vector shapes, with no picture model:

    node scripts/ornament.mjs vine --out border.svg --size 1080x1920 --ink "#1d2b22" --leaf "#3d6b4a" --accent "#b8452f"
    node scripts/ornament.mjs key --film card --seconds 3 --paper "#f3ead7"

Four kinds: `vine` (stems, curls, leaves and flowers), `laurel`, `key` (the Greek key) and `wave` (the running wave). Take the three colours from the film's palette. The same `--seed` gives the same border, so every card of a series matches; change it for a new chapter. The script prints the free box for the words: keep the title inside it. `--film` writes a page that grows the border from the bottom up in the seconds you give. One border on one card is an event; one on every shot is wallpaper.

## The check before anyone sees it

- `design.mjs check` passes.
- Could this page or thumbnail come from any other AI tool if you covered the words? If yes, it is not done.
- Every font named is the one on screen (look at the rendered piece, not the code).
- Every move matches a token in design.md.
- The thumbnail reads at phone size (`guides/publishing.md`).
