# A big GPU somewhere else, the game on your laptop

What you asked: can a graphics card live on a cloud server, run Unreal Engine there, and have the game show up on your
laptop? Yes. That is exactly what game streaming is, and all of the pieces are open source. This page is the honest version:
what each piece does, what it costs, and which parts are installed here already.

## The shape of it

Three things have to happen, and each one is a separate program:

1. **A machine with a real graphics card.** Rented by the hour. This is the only part that costs money.
2. **Something on that machine that captures the game and encodes it to video,** in hardware, on the same card that drew it.
3. **Something on your laptop that plays the video and sends your keys, mouse and pad back up.** This is the easy part: your
   laptop is only ever decoding a video stream, so a thin laptop plays the same game as a tower.

The whole trick is latency. A frame has to be drawn, encoded, sent, decoded and shown inside about 60 ms or it feels like
you are playing through treacle. That is why all of these use hardware encoders (NVENC on NVIDIA, VA-API on AMD and Intel)
and UDP, not a normal screen-sharing tool.

## The pieces worth having

| What | Repo | Licence | What it is for |
|---|---|---|---|
| **Sunshine** | [LizardByte/Sunshine](https://github.com/LizardByte/Sunshine) | GPLv3 | The host. Runs on the GPU machine, captures any game, encodes on NVENC/VA-API, pairs with a client over its own web page. Installed here: `/home/user/lizardbyte/Sunshine` |
| **Moonlight** | [moonlight-stream/moonlight-qt](https://github.com/moonlight-stream/moonlight-qt) | GPLv3 | The client, for your laptop. Windows, macOS, Linux, iOS, Android, even a Raspberry Pi. Pairs with Sunshine and plays |
| **Selkies** | [selkies-project/selkies](https://github.com/selkies-project/selkies) | MPL 2.0 | The same idea but in a browser tab: a Linux desktop with a GPU, streamed over WebRTC, no client to install. Made for containers and Kubernetes. Installed here: `/home/user/selkies-project/selkies` |
| **Pixel Streaming Infrastructure** | [EpicGamesExt/PixelStreamingInfrastructure](https://github.com/EpicGamesExt/PixelStreamingInfrastructure) | MIT | Epic's own. The Unreal build itself does the encoding; this is the signalling server (now called Wilbur) and the browser front end that get a player connected to it. Installed and running here: `/home/user/epicgamesext/PixelStreamingInfrastructure` |
| **Nestri** | [nestriness/nestri](https://github.com/nestriness/nestri) | AGPL-3.0 | A self-hosted GeForce NOW: a whole front end around the streaming, rather than one session |

### Which one for what

- **An Unreal game of your own** → Pixel Streaming. The engine encodes the frames itself, so there is no screen capture in the
  way, and the player gets a plain web page with no install. This is the one to use for anything you build.
- **A game you bought, or an editor you want to sit in** → Sunshine on the GPU box, Moonlight on the laptop. It streams the
  whole machine, so it works with anything, including the Unreal Editor itself.
- **No install allowed on the laptop at all** → Selkies, which is a browser tab.

## What is already working in this container

The web half of Pixel Streaming is installed and was started to check it:

```
cd /home/user/epicgamesext/PixelStreamingInfrastructure
npm install --ignore-scripts        # the SFU builds mediasoup from source and needs hosts this network blocks; it is optional
(cd Common && npm run build) && (cd Signalling && npm run build) && (cd SignallingWebServer && npm run build)
(cd Frontend/library && npm run build) && (cd Frontend/ui-library && npm run build)
(cd Frontend/implementations/typescript && npm run build)
cd SignallingWebServer && node ./dist/index.js --serve --http_root www --player_port 8099
```

It came up and served the player page: `Listening for streamer connections on port 8888`, `Http server listening on port
8099`, player page HTTP 200. So the signalling and the browser front end are proven. What cannot be proven here is the
other half: this container has no graphics card and no Unreal Engine, so there is nothing to connect to port 8888 yet.

## What it costs, and the part nobody mentions

Renting the card is cheap by the hour. Checked at the end of December 2026, an RTX 4090 runs about **$0.30–0.90 an hour** on
RunPod depending on whether it is community or secure, and roughly **$0.13–0.50** on Vast.ai's marketplace, where the price
moves hourly; an L4 is around **$0.40–0.50**. Those are rented-by-the-second machines, so an evening of play is a couple of
dollars. Check the live pages before trusting any of those figures.

The catch is the shape of the machine, not the price. Most of the cheap GPU marketplaces rent you a **container** for
training models: no desktop, no display, often no UDP ports you can open. Game streaming needs a graphics session. So:

- **Marketplace containers (Vast.ai, RunPod):** workable, but you supply the desktop. Selkies exists for exactly this, and
  Vast.ai will rent you a machine with an open port range. Expect an evening of setup.
- **A proper GPU VM (AWS G-series, Azure NV-series, Google Cloud with an L4, Paperspace):** more per hour, far less fighting.
  Sunshine installs like it would on a desktop. This is the sane first try.
- **Unreal specifically:** Epic's docs describe exactly this deployment, and the engine's own `-PixelStreamingURL` switch
  points a packaged build at your signalling server. Build the game for Linux or Windows, upload it, run it with the switch,
  open the player page.

One more honest note: your games in this repo are **web games**. They already run on your laptop with no server at all, and
nothing above would make them faster — streaming would only add latency and a bill. The cloud GPU path is for Unreal work
and for games you own, not for these.

## Repos worth having for the graphics themselves

Not streaming, but the other half of "make it look like a console game": these are the ones whose ideas are in the games now.

| Repo | Licence | Used for |
|---|---|---|
| [GPUOpen-Effects/FidelityFX-FSR2](https://github.com/GPUOpen-Effects/FidelityFX-FSR2) | MIT | AMD's upscaling and sharpening. The contrast-adaptive sharpen in Ninth & Nowhere follows its RCAS idea |
| [zeux/meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT | Simplifying meshes for the levels of detail in every game here |
| [N8python/n8ao](https://github.com/N8python/n8ao) | MIT | The ambient occlusion pass in Ninth & Nowhere |
| [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) | Zlib | The effect chain the sharpen plugs into |
| [turanszkij/WickedEngine](https://github.com/turanszkij/WickedEngine) | MIT | Where several of the shading and wind techniques came from |
