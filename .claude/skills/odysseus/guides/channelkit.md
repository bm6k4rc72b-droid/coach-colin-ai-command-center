# Channel branding kit

Give a new channel its name ideas, a brand mark and every platform's avatar, banner and icon from one mark, free and local with `scripts/channelkit.mjs` (no AI, no key; it needs a browser, Edge or Chrome, to draw the pictures, and ffmpeg to shrink the small icons cleanly and to check the pixels; without ffmpeg the small icons are drawn at size and the pixel check is skipped, and it says so).

Built from two coverage finds, written fresh: generalizingai/shadowcast (MIT), a new channel's branding kit plus an upload calendar, and MohamedAbdallah-14/prompt-to-asset (MIT), one brand mark fanned out to every platform size with vectorizing. Nothing here posts, uploads, signs in or checks a handle online.

## Name ideas

Use when the channel has a topic but no name.

    node scripts/channelkit.mjs names "space facts for curious kids" --words "tiny,orbit" --count 12

Lists short, sayable names (no digits, no long consonant runs, five syllables at most) made from the topic and your words, each with its handle forms: plain, with underscores (X takes only underscores), and with "the" in front for when the plain one is taken. A name close to a big brand (Disney, Netflix, NASA, MrBeast and others in a small built-in list) is marked CLASH: pick another. The list is a start, not a legal check. Availability is never checked here: the maker searches each name on every platform, and does a trademark search, before settling.

## A brand mark

Use when there is no logo yet.

    node scripts/channelkit.mjs mark --name "Tiny Orbit" --shape hexagon --out mark.svg

Draws the initials (or `--initials TO`) inside a shape: circle, squircle, hexagon or shield, as a plain SVG drawn in code. Colours and the heading font come from the brand file the other stages share (.agents/brand.md in the folder, or `--brand <folder>`; draft one with scripts/brand.mjs). Without one, pass `--colors "#base,#ink,#accent"`, or the default dark pack is used. The shape takes the accent colour and the letters take whichever of base or ink reads better on it.

## Your own logo

Use when the maker already has a logo.

    node scripts/channelkit.mjs logo my-logo.png --out kit-source [--threshold 128]

An SVG is kept as it is. A PNG is traced to SVG when potrace is installed: ffmpeg flattens it onto white and makes a black-and-white bitmap at the threshold, then potrace traces it in the brand's ink colour. potrace is GPL, so the script only calls it as a separate program and copies none of its code. Without potrace the PNG is kept and used as it is (fine when it is at least 800 px); the message says how to install potrace (scoop, brew, apt, or the zip from its site). Logos with gradients or photos trace badly: keep the PNG for those.

## Every platform size

    node scripts/channelkit.mjs fanout mark.svg --name "Tiny Orbit" --tagline "Space, explained small" --out kit [--only youtube,x]

Takes a mark, an SVG logo or a PNG logo and writes one named PNG per size, plus the SVG of each in svg/:

| File | Size | Fit |
|---|---|---|
| youtube-avatar | 800x800 | round crop |
| youtube-banner | 2560x1440 | name inside the middle 1546x423 |
| youtube-watermark | 150x150 | square |
| tiktok-avatar | 200x200 | round crop |
| instagram-avatar | 320x320 | round crop |
| x-avatar, x-header | 400x400, 1500x500 | round crop; header keeps clear of the photo |
| facebook-profile, facebook-cover | 720x720, 1640x624 | round crop; cover inside the phone crop |
| twitch-avatar, twitch-banner | 256x256, 1200x480 | round crop; banner centred |
| linkedin-avatar, linkedin-banner | 400x400, 1584x396 | round crop; banner keeps clear of the photo |
| favicon-32, favicon-48 | 32x32, 48x48 | square |

The name (and tagline) goes on banners only, never on avatars. Avatars keep the whole mark inside the circle each platform crops to. A name too long for a safe area stops the run before anything is drawn. The SVGs are drawn with a headless Edge or Chrome (set ODYSSEUS_BROWSER for another), tiny sizes drawn large then shrunk with ffmpeg. It also writes contact-sheet.png (every file on one sheet, round crops and safe areas dashed), kit.md (each file, its size and where to upload it) and kit.json (the layout the check reads). Look at the contact sheet before uploading anything.

## Check the kit

    node scripts/channelkit.mjs check kit

Each file has the right pixel size; each avatar has nothing but background outside the circle (from the pixels, not only the plan); each banner has its name and mark inside the safe area (from kit.json and from the pixels: outside the safe area there is only background and the accent stripe). fanout runs the check itself; run it again after editing any file by hand. Exit 1 with a list when something is off.

## Upload calendar

The kit does not post. To plan the first uploads across platforms, use the queue that already exists: `node scripts/upload.mjs queue add final.mp4 --at 2026-12-20T18:00 --platform youtube`, then `queue due` lists what to post yourself and when. See [the upload queue](stats.md#upload-queue).
