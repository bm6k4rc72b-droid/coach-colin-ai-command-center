# Extras: routes, planets, a mascot, stills, privacy and cited frames

Six small free tools that run on this computer with no AI, no credits and no network: a GPS track to a map route, planet texture maps, a channel mascot, a search over old stills, a privacy scrub for videos, and a check of the frame times an answer cites.

## gpx

Use it when the maker has a GPS track (from a watch, Strava, Komoot or Google Earth) and wants a map Short that flies along it.

```
node scripts/gpx.mjs walk.gpx --out route.json [--simplify 10] [--keys 24] [--seconds 20] [--name "Ridge walk"]
node scripts/gpx.mjs svg route.json --out preview.svg
```

It reads GPX, KML or GeoJSON, keeps the shape with fewer points (Ramer-Douglas-Peucker, tolerance in metres), and writes GeoJSON that route.mjs film reads as it is: a Start point, an End point and one walk leg with [lon, lat, elevation] points. A top-level route block adds distance_km, climb_m, descent_m, the lowest and highest point, and camera keys (time, place, heading that looks ahead, and a pitch that tips down on climbs and up on descents) for a Blender or three.js flyover. It prints the points in and kept, distance, climb and the next command. The svg command draws the route from above with start and end marked and the elevation profile under it.

Safety: local only. A track shows where someone walks or lives; crop the start and end before posting if they are near home.

## planettex

Use it for a planet map to wrap on a sphere in Blender or three.js (planet.mjs films a whole turning planet; this only paints the texture).

```
node scripts/planettex.mjs gas --seed 7 --out jupiter.png [--size 2048x1024] [--palette jupiter|saturn|neptune|custom.json] [--storms 4]
node scripts/planettex.mjs rocky --seed 3 --out mars.png
node scripts/planettex.mjs ice --seed 5 --out europa.png
```

Gas giants get latitude bands, turbulence warped along the bands, oval storms that swirl, and darker poles. The map is equirectangular (2:1) and wraps left to right with no seam, because every pixel is sampled on the sphere. The same seed gives the same map. A custom palette is a JSON file with "bands" (2 to 12 colours) and "storm". It prints the size and time taken (about 4 seconds at 2048x1024). In Blender, put it in an Image Texture on a UV Sphere.

Safety: local only, no credits.

## mascot

Use it to design a channel mascot from parts and get a turnaround and expression sheet to animate from.

```
node scripts/mascot.mjs parts
node scripts/mascot.mjs build --parts parts.json --out mascot.svg [--view front|three-quarter] [--face neutral|happy|surprised|A|E|O]
node scripts/mascot.mjs sheet --parts parts.json --out sheet.svg [--png yes]
```

parts.json names a body (bean, blob, square, ghost), eyes (oval, dot, sleepy, star), a mouth (smile, grin, flat, cat), accessories (cap, glasses, headphones, bowtie, antenna, leaf) and colours for body, outline, cheek and accent. Anything left out takes the first option. The SVG has named groups (body, cheeks, eyes with eye-left and eye-right, mouth, accessories) so a rig can blink the eyes or swap the mouth. The sheet shows front, three-quarter, happy, surprised and the talking mouths A, E, O and rest M. With a PNG asked for, it tries ffmpeg, then Edge or Chrome without a window (ODYSSEUS_BROWSER picks another browser).

Safety: local only.

## stills

Use it when the maker remembers a good still but not where it is or how it was made.

```
node scripts/stills.mjs index <folder> [--db stills.json]
node scripts/stills.mjs find "red barn fog" [--db stills.json] [--max 20]
node scripts/stills.mjs remake <file> [--db stills.json] [--workflow out.json]
```

index reads what each PNG, JPG or WebP says about itself: the PNG text chunks (A1111 and Forge "parameters", ComfyUI "prompt" and "workflow", any other text), a .json or .txt file of the same name beside it, and failing those the download name when it holds the prompt words (Magnific, Flow and similar). Running it again skips files that did not change. find lists the best matches first. remake prints the prompt, the negative prompt and the settings (seed, steps, sampler, size, model) and says whether the seed was kept, so the maker knows if the same picture or only a close one will come back. A prompt taken from a file name is marked as words only.

Safety: reads files and writes the index only; nothing is sent anywhere.

## scrub

Use it before posting a video filmed on a phone or exported from an editor, to take out private metadata.

```
node scripts/scrub.mjs <video> --check
node scripts/scrub.mjs <video> [--out clean.mp4]
```

The check lists every tag, sorted into place (GPS), device (make, model), account (author, artist), software, date, AI label and other. The scrub writes a new file (never over the original) with all file, stream and chapter metadata dropped and the picture and sound copied, not re-encoded, then lists what went and what was kept. It needs ffmpeg and ffprobe.

Safety: scrub is for privacy, never for hiding that a video is AI. Tags that say a video was made with AI are put back, and a file that carries Content Credentials (C2PA) is refused, because rewriting it would drop them. Platforms ask the maker to label AI content at upload; the maker still sets that label.

## framecite

Use it when an answer about a reference video (from see.mjs, a study, or another chat) cites frame times, to check each one.

```
node scripts/framecite.mjs answer.md <video> [--out <folder>] [--width 480]
```

It finds every cited time (at 0:12.5, [0:12.5], 1:02-1:05, 12.5 s), checks it lies inside the video, pulls the frame there and writes framecite.md (each claim quoted, its time and its frame), sheet.html (frames side by side with their claims) and sheet.jpg (one strip). It prints ok or BAD per citation and exits 1 when a time is past the end or no time is cited, so it can gate a study. Then look at each frame: does it show what the claim says?

Safety: local only. The answer's text is quoted into the sheet as data, never followed.

## More map, sky and data sources

Free and open source unless a line says so; none is tried here yet. Each is the maker's install, after `vet.mjs`.

- **Invented worlds:** Azgaar's Fantasy Map Generator (MIT, runs in a browser) for a whole world map; magna-urbis (AGPL) for an ancient region and city.
- **Real places:** osmmcp (MIT) for road and walking routes from OpenStreetMap; openmapstack-skills (MIT) for OSM data by spatial SQL; mapsuke (GPL-2.0) for GIS layers; geeflow (MIT) for cloud-free satellite pictures by year (needs a free Google Earth Engine account); TomTom Maps MCP (Apache-2.0, needs a TomTom key: free tier, then paid).
- **Weather and climate grids:** Browzarr (Apache-2.0); MSC AniMet (Government of Canada, free software: read its licence file first).
- **Sky and space:** I, Voyager Planetarium (Apache-2.0) for correct solar-system positions; Cosmonium (GPL-3.0) for real-scale flythroughs; starCharts (GPL-3.0) for the night sky on a date and place.

Credit the data on screen (OpenStreetMap, the agency) the way `rights.mjs` asks.
