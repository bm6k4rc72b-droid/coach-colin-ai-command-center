# Clouds: volumetric 3D skies for films

`scripts/clouds.mjs` draws a real sky of 3D clouds: heaps of cumulus with lit tops and flat grey bases, low stratus sheets,
storm towers, sunset clouds lit from below, a full overcast. The clouds are raymarched through a layer of noise in WebGL 2,
lit by the sun through the cloud and by the sky around it, under a physically based blue sky. Everything is drawn in code
from a seed: no AI pictures, no credits, no network. It can take the cloud cover, the wind and the sun's place from a real
day (`scripts/weather.mjs --json`), and it can write the clouds alone with a soft matte to lay over another film.

The ideas come from the MIT-licensed cloud-lab (github.com/lovisdotio/cloud-lab, Copyright (c) 2026 Lovis Odin): seeded
formations moved by the wind, the Perlin-Worley shape with Worley erosion, the multi-lobe phase function and the
multiple-scattering octaves. Also Andrew Schneider's "The real-time volumetric cloudscapes of Horizon Zero Dawn" (2015)
and Wrenninge's multiple-scattering approximation. No code was copied: the shaders were written new for this tool.

<!-- contents -->
**Contents:** Commands · The skies · Sun, wind and a real day · Cameras · A sky layer under another film (`--alpha`) · Speed · Looking at it · Known limits
<!-- /contents -->

## Commands

```
node scripts/clouds.mjs skies
node scripts/clouds.mjs make --out <folder> [--sky cumulus|stratus|storm|sunset|overcast|clear] [--cover 0-1]
     [--sun <hour, 15:30, or 8deg[,azimuth]>] [--wind <km/h,from degrees>] [--camera still|drift|flythrough|timelapse]
     [--size 1920x1080] [--fps 24] [--seconds 8] [--seed N] [--quality draft|normal|high]
     [--frame sky|horizon] [--weather <weather.json> --hour <0-23.99>] [--alpha]
node scripts/clouds.mjs test
```

`make` writes `film.html` (the `window.film` contract: `seconds, ready, draw(t), params, set()`) and prints the render line:

```
node ".../scripts/render.mjs" ".../film.html" ".../clouds.mp4" --shape 1920x1080 --fps 24
```

Live settings on the page (`film.params`, `film.set({...})`): `sky`, `cover`, `sunElevation`, `sunAzimuth`, `windSpeed`,
`camera`, `frame`, and `seed` (bakes the noise again). Same seed, same sky; `draw(t)` gives the same picture for the same `t`
after any jump: the wind offset, the slow boiling of the shapes, the camera path and (in a timelapse) the sun are all
functions of `t`, the march jitter is a fixed per-pixel pattern, and nothing carries over from the frame before.

## The skies

| sky | layer | looks like |
|---|---|---|
| cumulus | 1.3-3.6 km, cover 0.42 | fair-weather heaps, white tops, flat grey bases, blue gaps |
| stratus | 0.45-1.25 km, cover 0.9 | a low even grey sheet with soft lumps underneath |
| storm | 0.9-7.5 km, cover 0.6 | tall towers, dark ragged bases, a dimmed sky, shafts where the sun breaks through |
| sunset | 2.4-3.9 km, cover 0.45 | mid-level clouds lit gold from below by a sun on the horizon |
| overcast | 0.8-2.4 km, cover 1 | a full grey cover with darker rolls, no sun to be seen |
| clear | 1.3-2.6 km, cover 0.16 | a few small cumulus and thin high cirrus |

`--cover` is the share of the sky (seen from above) that holds cloud: the threshold is calibrated against the noise, so
0.4 really is about 40%. Each sky has its own hour (sunset 18:07, storm 16:30) unless `--sun` says otherwise.

## Sun, wind and a real day

- `--sun 15` or `--sun 15:30`: that hour at 40 N on the equinox, or at the `--weather` place and day (scripts/sun.mjs).
  `--sun 8deg` or `--sun 8deg,250`: the height above the horizon and the compass direction it shines from.
- `--wind 20,250`: 20 km/h at 10 m, blowing **from** 250 degrees. Clouds move 1.8 times that, as the wind aloft does.
- `--weather day.json --hour 15` reads the file from `node scripts/weather.mjs ... --json`: the cloud cover, wind speed
  and direction and the weather code at that hour (blended between two rows; the wind turns the short way round), the sky
  from the code (fog: stratus, rain or drizzle: overcast, showers or thunder: storm, little cloud: clear, else cumulus),
  and the sun from the place's latitude, longitude, date and time zone. `--sky`, `--cover`, `--wind` or `--sun` still win.
  The data licence from the file is printed: credit it in the film's description.

## Cameras

- `still`: on the ground looking up, the sun just off the frame; the clouds drift with the wind and slowly change shape.
- `drift`: the same view panning about 2 degrees a second.
- `flythrough`: flying through the layer at about 600 km/h, a slight bank; above the deck for stratus and overcast.
- `timelapse`: the still view at 120x, one film second is two minutes of sky; the sun moves along its true path.

`--frame sky` (the default for still, drift and timelapse) tilts the view up about 32 degrees so no ground shows: a
clean sky plate. `--frame horizon` (the default for flythrough) keeps the horizon in frame: the far cloud field thins
and melts into the haze, and the land below fades into the same haze, so sky and ground meet without a line.

## A sky layer under another film (`--alpha`)

`--alpha` also writes `cloudsonly.html` (the clouds' own colour, no sky) and `matte.html` (white where there is cloud,
soft at the edges). Render both and join them with the printed ffmpeg line into `clouds-alpha.mov` (ProRes 4444 with
alpha). Lay it over a painted backdrop, a gradient or another film: thin cloud lets what is under it show through. Use
the same `--seed`, `--size`, `--fps` and `--seconds` for both renders (the printed commands do).

## Speed

The cloud pass runs at half size (`normal`), a third (`draft`) or three quarters (`high`), then a full-size pass adds the
sun's disc, tone mapping and grain. Measured on this machine at 1920x1080, normal quality, `drift` camera:

- software renderer (the default, no graphics card): 710 s for a 5 s film at 30 fps, about 4.7 s a frame
- `FILM_GPU=1` (the graphics card): 25 s for the same film, encoding included

Draft is roughly 0.4 times the normal time and high about 2.6 times (estimated from the work per frame, not timed).
On a machine without a graphics card, look at drafts and stills, then leave the final render running.

`make` prints an estimate for the size and quality asked for. Use `--quality draft` to look, `normal` to deliver.

## Looking at it

Before rendering a whole film, take stills with `render.mjs ... --still 1,4` and look at them at full size against real
cloud photographs: soft edges, sunlit tops brighter than the shaded sides, grey flat bases (darker under taller clouds),
far clouds fading into the haze, no banding in the sky gradient, no grain glittering in the clouds. Near clouds should
show crisp cauliflower billows on their edges, not a soft blur; backlit (sunset) cores should be lit grey-violet or
gold, never near-black. The self-test also checks every sky in the horizon frame for a seam (a sharp row-to-row jump
in brightness in the lower three quarters of the picture), and for terraces: it moves where the ray march samples
fall by half a step and draws again; clouds whose surfaces follow the step grid (stacked slices on their sides and
bases) change in bands and fail. Stratus and overcast should show darker rolls, brighter thin patches and a lumpy
underside, not a flat grey card.

## Known limits

- No night sky, stars or moonlight: below about -2.5 degrees the sun's light is off and the sky goes dark.
- No rain shafts, lightning, anvils or mammatus; the storm is tall cumulus with dark bases.
- The ground in `--frame horizon` is a plain hazed floor with no fields, sea or hills (it is meant to be covered, cropped
  or replaced by the film it goes under); use `--frame sky` for a sky alone.
- Close clouds directly overhead can still look soft when the camera is inside the cloud-pass blur; `--quality high`
  renders the cloud pass at three quarters size.
- Low sun straight behind thick clouds can still leave a few bright grains in their dark cores at normal quality.
- Real-time on a graphics card, but a software renderer (no GPU) is slow: see Speed.
