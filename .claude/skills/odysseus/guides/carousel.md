# Carousel and image posts

Turn a finished video or a script into swipeable image posts (carousels, photo mode, long images) for image-first platforms. Free and local: `scripts/carousel.mjs` needs only ffmpeg.

Sizes it makes (`--for`): `instagram` 1080x1350 (4:5, up to 20 slides), instagram-square 1080x1080, `tiktok` photo mode 1080x1920 (up to 35), `xiaohongshu` 1080x1440 (3:4, up to 18), `linkedin` 1080x1350 (up to 20). Each run writes `slide01.png`, `slide02.png`..., a `slides.md` with one caption per slide, and a `slides.json` the check reads.

## From a finished video

Use when a film is done and you want a carousel cut from it (Instagram, Xiaohongshu, TikTok photo mode).

`node scripts/carousel.mjs from-video film.mp4 --slides 8 --for instagram --hook "Words on slide 1" --out carousel`

It finds the cuts (ffmpeg scene detection), takes the strongest cut in each stretch of the film so the slides spread over the whole story, drops near-duplicates and black frames, then crops to the platform size. When cropping would lose more than 40% of the picture (a wide film on a tall post) it pads with the brand background instead; force either with `--fit crop|pad`. `--hook` puts the hook on slide 1 in a dark box. Captions come from a `.srt` or `.vtt` next to the film when there is one; otherwise `slides.md` marks each slide's time for you to write a line. Prints the slide count, crop or pad, and the cuts found. Safety: local only, nothing is sent.

## From a script

Use when the post starts from words: a script, a thread, a blog post, a list of points.

`node scripts/carousel.mjs from-script script.md --for xiaohongshu --brand brand.json --out cards`

One card per paragraph (blank lines split them; markdown marks are dropped). The first card is the hook (cover), the last is the call to action (end). A paragraph that opens with a quote mark becomes a quote card, one that opens with a figure (73%, $40K, 3x) a number card; force a layout with `[quote]`, `[number]`, `[point]`, `[cover]` or `[end]` at the start. Text wraps and shrinks to fit, never below the brand's `minFont` (44 px by default). When a card's text is still too long it refuses before drawing anything and names the slide: shorten it or split the paragraph. Chinese, Japanese and Korean text wraps by character and uses a CJK font when one is installed. Safety: local only.

## Brand pack and locked layouts

`brand.json` (every field optional; the default pack is a dark card with warm text and a gold accent):

```json
{ "font": "C:/Windows/Fonts/arialbd.ttf", "colors": { "background": "#111418", "text": "#F4F1EA", "accent": "#E8B04A" },
  "margins": 96, "logo": "logo.png", "handle": "@yourchannel", "minFont": 44 }
```

The five layouts are fixed so a set always looks like one series: **cover** (big centred hook with an accent bar), **point** (slide number in the accent, the point left-aligned), **quote** (large quote mark, the words), **number** (one big figure, its meaning below), **end** (the call to action and your handle). Every point, quote and number card shows `n/total` and the handle at the foot. The logo sits top right when given.

## Long image

Use for long-image posts (Xiaohongshu, Weibo, LinkedIn) or a one-picture summary of a film.

`node scripts/carousel.mjs long cards --out long.png` (a slides folder) or `node scripts/carousel.mjs long film.mp4 --slides 8 --out long.png` (frames picked as above). Stacks the pictures top to bottom at 1080 wide and prints the final size.

## Year in review

Use at the end of a year for a recap set from a channel export (a CSV with `title,views,published`, such as YouTube Studio's export trimmed to those columns).

`node scripts/carousel.mjs recap data.csv --year 2026 --for instagram --out recap`

Six cards: the year, total views, videos posted, the top three videos, the best month, a thank-you. It prints the numbers first so you can check them. The design is plain and neutral on purpose: no streaming-service colours, logos or the word "Wrapped", which belong to others.

## Check before posting

`node scripts/carousel.mjs check cards --for instagram`

Every picture is the exact platform size, the count is between 2 and the platform's maximum, and (when `slides.json` is there) every text block sits inside the platform's safe margins (TikTok keeps clear of the caption and buttons at the bottom and right). Lists each problem and exits 1, or says all is fine.

## Posting

Nothing here posts. The maker posts by hand, or hands the folder to `upload.mjs queue` to schedule it as a draft; publishing stays the maker's press. Label AI pictures where the platform asks.
