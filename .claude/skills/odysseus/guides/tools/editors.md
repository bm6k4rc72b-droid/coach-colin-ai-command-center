# Editors: handing the cut to any app, and the apps Claude can drive

**Use it for** choosing where a cut goes after Odysseus makes it, and how: a free editor by default, the maker's own paid app only when they already own it. **Not for** making the shots (the routes in `parts/routes.md`) or the final checks (`qc.mjs`, `framegate.mjs`).

The free path comes first. Every paid app below is an optional plug-in: used only when the maker says they own it, never bought for them, and switched on with their yes.

## Which editor, and how the cut gets there

| The maker uses | Command | What they get |
|---|---|---|
| DaVinci Resolve (free) | `node scripts/handoff.mjs <project> --format fcpxml` (or `otio`, `edl`) | A timeline Resolve imports (File > Import > Timeline) |
| Shotcut | `node scripts/handoff.mjs <project> --format mlt` | `edit/cut.mlt`, opened with File > Open: shots on V1, the mix on A1 |
| Kdenlive | `node scripts/handoff.mjs <project> --format otio` | An OpenTimelineIO file Kdenlive imports |
| OpenCut (browser) | `node scripts/handoff.mjs <project> --format opencut` | A numbered media folder and `cut.txt` (`guides/tools/opencut.md`) |
| CapCut or JianYing | capcut-cli (below) | An editable CapCut draft |
| Final Cut Pro | `node scripts/handoff.mjs <project> --format fcpxml` | FCPXML 1.10 (File > Import > XML) |
| Premiere Pro | `node scripts/handoff.mjs <project> --format edl` (or `otio` with the OTIO plug-in) | A timeline Premiere imports |
| Nothing: just trim or join | `node scripts/lossless.mjs trim` / `join` | No re-encode (`guides/tools/ffmpeg.md`, "Trim without losing quality") |
| Raw phone clips, no script | `node scripts/footage.mjs log <folder>`, then `vlog <folder> --seconds 45` | The best seconds of each clip in shooting order, with `--edl` |

Built from: [AcademySoftwareFoundation/OpenTimelineIO](https://github.com/AcademySoftwareFoundation/OpenTimelineIO) (Apache-2.0), the otio format; [EditAtlas/skills](https://github.com/EditAtlas/skills) (Apache-2.0) and [DareDev256/fcp-mcp-server](https://github.com/DareDev256/fcp-mcp-server) (MIT), timeline and FCPXML handoffs; [znyupup/ai-video-editing-skill](https://github.com/znyupup/ai-video-editing-skill) (MIT), a vlog from unscripted clips.

## Shotcut and Kdenlive timeline

`handoff.mjs --format mlt` writes the cut as MLT XML, the format Shotcut saves in: one producer per shot, the shots end to end at the film's size and frame rate, and the mix on a sound track under them. The maker opens it and trims, reorders, adds titles or transitions by hand; nothing is flattened. Kdenlive also runs on MLT but opens its own `.kdenlive` projects, so give Kdenlive the `otio` file (Project > Open, or File > Import). Both editors render with `melt` if the maker wants a command-line export. Guide: `guides/tools/kdenlive-shotcut.md`.

Pitfalls: shots moved after the handoff (the file holds their full paths); a different frame rate set in Shotcut than in the file, which drops or doubles frames.

Built from: [matrodrigs/shotcut-mcp](https://github.com/matrodrigs/shotcut-mcp) (MIT), an editable Shotcut timeline the agent writes; ideas from [WeftCut/WeftCut](https://github.com/WeftCut/WeftCut), [naman-sharma12345/kimo](https://github.com/naman-sharma12345/kimo), [ronak-create/FableCut](https://github.com/ronak-create/FableCut), [open-ribbi/velocut](https://github.com/open-ribbi/velocut), [walterlow/freecut](https://github.com/walterlow/freecut), [b-editor/beutl](https://github.com/b-editor/beutl), [MartinDelophy/ai-video-editor](https://github.com/MartinDelophy/ai-video-editor), [frankShan001/CutVoke](https://github.com/frankShan001/CutVoke), [AH64-dll/OpenEdit](https://github.com/AH64-dll/OpenEdit), [1mrnewton/cutlass](https://github.com/1mrnewton/cutlass), [metiutek/editorvideo-ai](https://github.com/metiutek/editorvideo-ai), [codie1982/chorono-editor](https://github.com/codie1982/chorono-editor), [dongnguyenvie/BashCut](https://github.com/dongnguyenvie/BashCut) and [blazejkustra/uncut](https://github.com/blazejkustra/uncut) (all MIT; the last two are macOS only); ideas only: [0xsline/OpenChatCut](https://github.com/0xsline/OpenChatCut), [x007xyz/flycut](https://github.com/x007xyz/flycut) and [sxp-studio/subjective-zero](https://github.com/sxp-studio/subjective-zero) (AGPL-3.0), [VelornLabs/velorn](https://github.com/VelornLabs/velorn) (GPL-3.0), [0xPasho/agentcut](https://github.com/0xPasho/agentcut) (no licence), [rakaga66/hojas-studio](https://github.com/rakaga66/hojas-studio) (no clear licence), a browser timeline to fine-tune before export.

## Live timelines the agent edits

Many of the finds above are editors where the agent and the maker edit one live timeline at once. Odysseus does not ship its own editor: a timeline app is a big program to keep working, and the free editors above already do the hand pass well. The pattern Odysseus keeps instead is **agent cuts, file hands over, maker finishes**: the cut goes out as a real editable timeline (MLT, OTIO, FCPXML, or a CapCut draft), so the maker's hand edits are never flattened, and every changed cut comes back in as a new version of the shots. If a maker wants a live editor anyway, Shotcut and Kdenlive are the free ones to drive by hand, and Resolve, Premiere and After Effects can be driven by an MCP server (below).

## CapCut and JianYing drafts

CapCut's draft format is private and changes between releases, so Odysseus does not write it itself. [renezander030/capcut-cli](https://github.com/renezander030/capcut-cli) (MIT) does, and keeps up with CapCut's versions: a command-line tool that builds real CapCut and JianYing projects with every track still editable, with no upload.

1. **Only with the maker's yes:** `npm install -g capcut-cli` (it is a download), then `capcut doctor` to see that it finds CapCut.
2. A finished film with its captions: `capcut quickstart <folder> --video film.mp4 --srt film.srt`, then `capcut info <folder> -H` to check it. Open the project in CapCut to adjust and export there.
3. Talking footage already in a CapCut project: `capcut detect-silence` and `capcut detect-retakes` find the cuts; check them against `tighten.mjs` before applying.

Guard: its `caption --cloud` and `translate` options upload sound or text to outside services; use them only after saying so and getting a yes. Close CapCut before capcut-cli writes to a project, and keep a copy of the draft folder first.

Built from: [renezander030/capcut-cli](https://github.com/renezander030/capcut-cli) (MIT), the tool itself; [mrbuslov/capcut-ai-editor](https://github.com/mrbuslov/capcut-ai-editor) (MIT), silence and retake cuts inside a CapCut project; [wangcanyu/daihuo-fanpai](https://github.com/wangcanyu/daihuo-fanpai), [SkyNotSilent/insightcut-jianying-image-video](https://github.com/SkyNotSilent/insightcut-jianying-image-video) and [Agions/dramaxis](https://github.com/Agions/dramaxis) (MIT), shots, voice and subtitles in a draft; ideas only: [YeJe-cpu/easy-jianying](https://github.com/YeJe-cpu/easy-jianying) (no clear licence), [ArcReel/ArcReel](https://github.com/ArcReel/ArcReel) and [xixihhhh/clipforge](https://github.com/xixihhhh/clipforge) (AGPL-3.0), [AISEO-VirtualabDigital/mcp-video-editor](https://github.com/AISEO-VirtualabDigital/mcp-video-editor) and [shiz81463/your-best-AIGC-end-to-end-Director](https://github.com/shiz81463/your-best-AIGC-end-to-end-Director) and [YeJe-cpu/SeeCut](https://github.com/YeJe-cpu/SeeCut) (no clear licence).

## DaVinci Resolve live control

The handoff file is the default. For a maker who wants Claude to work inside Resolve itself (build the timeline, import media, add markers, queue a render), a Resolve MCP server can be added. Two limits: Resolve's scripting from outside the app needs **Resolve Studio** (paid); the free version runs scripts only from its own console (Workspace > Console). And an MCP server can change or delete the open project, so: a backup of the project first (File > Export Project), one job at a time, and every render or delete said in plain words before it runs.

Reading the maker's changes back: export the edited timeline from Resolve as OTIO or EDL, and compare it with `edit/cut.otio` to see which shots moved, so the next version keeps the maker's choices.

Built from: [samuelgursky/davinci-resolve-mcp](https://github.com/samuelgursky/davinci-resolve-mcp), [apvlv/davinci-resolve-mcp](https://github.com/apvlv/davinci-resolve-mcp), [flamexnreal/davinci-resolve-ai-bridge-mcp](https://github.com/flamexnreal/davinci-resolve-ai-bridge-mcp), [willturner-maker/resolve-ai-workflow](https://github.com/willturner-maker/resolve-ai-workflow) (all MIT); [JamesDimachkie/legible-film](https://github.com/JamesDimachkie/legible-film) (Apache-2.0), revisions read back; [erhanmeydan/kilnframe](https://github.com/erhanmeydan/kilnframe) (Apache-2.0), code-made inserts placed on a marked range.

## Adobe apps and Final Cut (optional plug-ins)

For a maker who already owns Premiere Pro, After Effects, Photoshop, Illustrator or Final Cut, an MCP server lets Claude work inside that app. These are paid apps: never suggest buying one; the free path (Resolve, Shotcut, Krita, GIMP, Photopea, Inkscape) does the same jobs. Switch one on only with the maker's yes, and only one at a time.

- **Premiere Pro:** build and change the timeline, captions and exports inside Premiere. Without a server: the EDL or OTIO handoff.
- **After Effects:** build comps, keyframes and expressions, render a frame to check. For a code-made film handed to a motion designer, give them the layers as separate files (the transparent overlay from `guides/tools/ffmpeg.md`) and the timing from the shot sheet; the py-aep library reads an `.aep` project's layers and keyframes back without opening After Effects.
- **Photoshop and Illustrator:** layered edits, masks, actions and batch resizes; vector art drawn and exported as SVG for `art.mjs`. A layered thumbnail the maker finishes by hand is the same idea.
- **Photopea** is free and runs in the browser, so it is the Photoshop route for makers without Photoshop.
- **Final Cut:** the FCPXML handoff already opens there; a server adds markers and titles.

Guards for every app server: the server runs scripts inside the app, so it can save over or delete work. Back up the project first; never let it export to an account, upload or post; never type a password into it; stop and ask before any step that cannot be undone.

Built from (all optional plug-ins): Premiere: [hetpatel-11/Adobe_Premiere_Pro_MCP](https://github.com/hetpatel-11/Adobe_Premiere_Pro_MCP), [leancoderkavy/premiere-pro-mcp](https://github.com/leancoderkavy/premiere-pro-mcp), [ayushozha/AdobePremiereProMCP](https://github.com/ayushozha/AdobePremiereProMCP), [antipaster/Adobe-Premiere-Pro-MCP](https://github.com/antipaster/Adobe-Premiere-Pro-MCP) (MIT). After Effects: [solomondivyananth/aftereffects-mcp](https://github.com/solomondivyananth/aftereffects-mcp), [JUNKDOGE-JOE/after-effects-mcp](https://github.com/JUNKDOGE-JOE/after-effects-mcp), [ishu86/after-effects-mcp](https://github.com/ishu86/after-effects-mcp), [Arman-Luthra/aftr](https://github.com/Arman-Luthra/aftr), [AnmolChandiok/claude-after-effects-skill](https://github.com/AnmolChandiok/claude-after-effects-skill), [forticheprod/py-aep](https://github.com/forticheprod/py-aep) (MIT). All of them: [zachshallbetter/adobe-mcp](https://github.com/zachshallbetter/adobe-mcp) (MIT). Photoshop: [alisaitteke/photoshop-mcp](https://github.com/alisaitteke/photoshop-mcp), [Tanvir-Chowdhury/LucentEdit](https://github.com/Tanvir-Chowdhury/LucentEdit) (MIT). Illustrator: [ie3jp/illustrator-mcp-server](https://github.com/ie3jp/illustrator-mcp-server) (MIT); ideas only: [krVatsal/illustrator-mcp](https://github.com/krVatsal/illustrator-mcp) (no licence). Photopea: [attalla1/photopea-mcp-server](https://github.com/attalla1/photopea-mcp-server) (MIT). Final Cut: [DareDev256/fcp-mcp-server](https://github.com/DareDev256/fcp-mcp-server) (MIT). Instagram Edits (macOS only): [faisalkhanzemi/insta-edits-for-claude](https://github.com/faisalkhanzemi/insta-edits-for-claude) (MIT).

## Free still editors

For a still that needs a hand fix (a cut-out, an expression, a sign's text, an object removed): Krita (`guides/tools/krita.md`) or GIMP (`guides/tools/gimp-darktable.md`) by hand, Photopea in the browser, or the local fix-one-part route (`guides/local-ai.md`, "Fixing one part of a still") to remove an object or extend the canvas on the maker's own graphics card. Keep the fix a layer over the original, so it can be undone. Painters can bring their own brushes into Blender's texture paint and Grease Pencil, and send a texture to Krita and back for hand painting.

Built from: [beckettharriman/openfill](https://github.com/beckettharriman/openfill) (Apache-2.0), local remove-object and expand-canvas; ideas only: [gimp-mcp/gimp-mcp](https://github.com/gimp-mcp/gimp-mcp), [heisenshark/blender-krita-link-plugin](https://github.com/heisenshark/blender-krita-link-plugin), [chsh2/import_paint_brush](https://github.com/chsh2/import_paint_brush), [HelpFreedom/slojka](https://github.com/HelpFreedom/slojka) (GPL-3.0), [editmamei/editmamei](https://github.com/editmamei/editmamei) (no clear licence).

## Notes, reviews and revisions back

Notes at an exact time go in `notes.mjs` ("0:42 the map moves too fast"), and a stop is not approved while one is open. A note can point at a frame: give the time to the frame (0:42.12) and keep a still of that frame beside the note, then show the before and after still when it is fixed, for the maker to keep or reject. To mark the picture itself: `notes.mjs <project> page edit/cut.mp4` opens a review page on this computer only; the maker stops the film, marks it with a pin, box, arrow or pencil and says what is wrong, and each note is saved with its time, where the mark is, and `notes/note-N.jpg` (that frame with the mark on it) for the agent to look at. Notes on the script are written against the line, quoted, in the same list. Trimming talk by deleting words is `tighten.mjs`: it lists the retakes, fillers and gaps as cuts from the words as heard.

Built from (ideas only): [rtadewald/agent-video-editor](https://github.com/rtadewald/agent-video-editor) (no licence), frame.io-style notes on each version; [hormuz-labs/agentshot](https://github.com/hormuz-labs/agentshot) (GPL-3.0), notes pointed at the frame with a before and after; [bloknayrb/tandem](https://github.com/bloknayrb/tandem) (no clear licence), comments anchored to a paragraph; [nuzkyapp/nuzky](https://github.com/nuzkyapp/nuzky) (GPL-3.0), trim talk by deleting words. Code: [ekanshvcpkg/VBASE](https://github.com/ekanshvcpkg/VBASE) (MIT), a review room pinned to frames; [hashfunction/MarkuprPlus](https://github.com/hashfunction/MarkuprPlus) (MIT), a mark circled on the frame while talking becomes a note with its own still.

## Reframing, punch-ins and angles

A talking take made vertical, punch-ins that hide a jump cut, and switching between angles are `multicam.mjs` (`guides/talking-head-ai.md`, "Multicam from one take"): virtual angles cropped from the real take with ffmpeg (punch-in, tight, wide, left and right), placed on the beats of the words. When the speaker moves across the frame, pick the left or right crop for that stretch instead of one fixed centre, and check the face stays in frame on the contact sheet (`review.mjs`). Kinetic text over the talk, exported with a transparent background, is "Kinetic supers" in the same guide. YouTube chapters (a line starting 0:00 in the description) are checked by `publish.mjs`.

Built from: [social-media-skills/video-editing-skill](https://github.com/social-media-skills/video-editing-skill) (MIT), punch-in zooms over jump cuts and chapters; ideas only: [navidshad/frameflow](https://github.com/navidshad/frameflow), automatic angle switching, [AhsanAyaz/ossclip](https://github.com/AhsanAyaz/ossclip), a reframe that follows the face, [jeszhou/overlay-studio](https://github.com/jeszhou/overlay-studio), overlays from the subtitles with alpha (no clear licence).

## Agent traces and cost

`tokens.mjs` measures how many tokens each stage of a video used, from the chat's own log. For one chat in detail, the same log shows every step in order: which agent, which tool, how long, how many tokens. Read it before blaming a stage for the cost, and compare two runs of the same stage step by step to see where one spent more. A hosted trace service can show this as a web page, but it uploads every step's text: only with the maker's yes, and never with their keys or private files in the steps.

Built from: [patoles/agent-flow](https://github.com/patoles/agent-flow) (Apache-2.0), [dlupiak/claude-session-dashboard](https://github.com/dlupiak/claude-session-dashboard), [mikehasa/agentacct](https://github.com/mikehasa/agentacct), [unixzii/agent-explorer](https://github.com/unixzii/agent-explorer), [FankChen/tracecrate](https://github.com/FankChen/tracecrate) (MIT), a session as a timeline; ideas only: [langfuse/langfuse](https://github.com/langfuse/langfuse) (no clear licence for the whole repo).

## Brain memories that change

When a fact in the brain changes (a new voice, a new price), the new value replaces the old one for the same thing, and a conflict between two stored facts is shown to the maker rather than settled silently. Recall by meaning, not only by exact words, is a later step for `brain.mjs`.

Built from: [remete618/widemem-ai](https://github.com/remete618/widemem-ai) (Apache-2.0); ideas only: [Danialsamadi/synapse](https://github.com/Danialsamadi/synapse) (GPL-3.0).

## Code films edited by hand

A code-made film is HTML, so it stays editable: change the page, render again. For a maker who wants to drag things instead: open `film.html` in the browser, nudge a value in its live settings, and keep the change in the page. Timed action in three.js films is a list of beats (at second N, this happens) read each frame, the same way `kit.js` films keep their timing. Rendering HTML overlays with no browser at all is a later option for `canvas.mjs`, which plays 2D kit.js films without one.

Built from: [pmndrs/timeline](https://github.com/pmndrs/timeline), [xzdarcy/react-timeline-editor](https://github.com/xzdarcy/react-timeline-editor), [leyscore/kalka](https://github.com/leyscore/kalka), [geneva-render/geneva](https://github.com/geneva-render/geneva) (MIT); ideas only: [mysteropodes/nemo](https://github.com/mysteropodes/nemo) (GPL-3.0), auto-inbetweening of drawn frames.

## Node canvases

Odysseus has no picture canvas of its own: the plan, board and shot sheets are files. For a maker who thinks in nodes, ComfyUI is the free node canvas for generation (`guides/local-ai.md`); a hosted canvas adds nothing the files do not, and its generations need the maker's paid keys.

Built from: [BeatAPI/BeatDesign](https://github.com/BeatAPI/BeatDesign) (Apache-2.0), [zaylora/video-canvas](https://github.com/zaylora/video-canvas) (MIT); ideas only: [Utopai-Research/pai-code](https://github.com/Utopai-Research/pai-code) (no clear licence).

## Sound handed over

The mix travels with every handoff (the sound track in MLT, FCPXML and OTIO). To mix by hand in layers, give the stems to Ardour (`guides/tools/ardour.md`).

Built from (ideas only): [kvoltmer/Audionaut](https://github.com/kvoltmer/Audionaut) (no clear licence).

## Ideas for other parts of a film

Finds filed under editors that belong to other stages, each a one-line route:

- **Diagrams and charts:** editorial diagrams (quadrant, sequence, flow) are `diagram.mjs`; charts from data are `datastory.mjs`; a diagram the maker wants to drag and fix by hand can be drawn in draw.io and exported as SVG. From [cathrynlavery/diagram-design](https://github.com/cathrynlavery/diagram-design) (MIT, ideas), [MitchStares/drawio-design](https://github.com/MitchStares/drawio-design) (MIT), [larashero3-dotcom/lieflat-charts](https://github.com/larashero3-dotcom/lieflat-charts) (ideas), [sirioberati/YouTube-AI-Motion-Graphics](https://github.com/sirioberati/YouTube-AI-Motion-Graphics) (MIT), voice-synced chart boards.
- **A coat of arms or banner for a history explainer:** Armoria makes one in the browser and exports SVG for `art.mjs`. From [Azgaar/Armoria](https://github.com/Azgaar/Armoria) (no licence: use the web app, not the code).
- **Branching interactive stories and visual novels:** a film page can hold choices (two buttons that jump to two scenes); for a full visual novel, WebGAL is the free engine. From [firzencode/kiny](https://github.com/firzencode/kiny) (Apache-2.0), [OpenWebGAL/WebGAL_Terre](https://github.com/OpenWebGAL/WebGAL_Terre) (MPL-2.0, ideas).
- **Anime 3D dance (MikuMikuDance):** MMD models and motions import into Blender (`guides/tools/blender.md`); MMD itself is Windows only. From [BeamManP/mmd-mcp](https://github.com/BeamManP/mmd-mcp) (MIT-0), [AmyangXYZ/reze-studio](https://github.com/AmyangXYZ/reze-studio) (GPL-3.0, ideas).
- **3D assets checked and merged without Blender, and one room kept for a series:** check a model before use with `bkit.mjs`; keep a set's floor plan and props list in the series bible (`series.mjs`). From [fernandotonon/QtMeshEditor](https://github.com/fernandotonon/QtMeshEditor) (MIT), [3dneweraai/3d-new-era-ai](https://github.com/3dneweraai/3d-new-era-ai) (Apache-2.0).
- **Learning a web tool by watching the maker once:** record the steps the maker takes (`guides/capture.md`), then replay them as browser steps, never logging a password. From [ugarchance/record-and-replay-skill](https://github.com/ugarchance/record-and-replay-skill) (MIT).
- **App store screenshot ads with device frames:** a phone frame around the app's screens at each store's sizes. From [ParthJadhav/app-store-screenshots](https://github.com/ParthJadhav/app-store-screenshots) (MIT).
- **Real brand logos in a film:** from Simple Icons (free SVG logos), only where the brand is named fairly and the platform allows it. From [notivn/AIEVv2](https://github.com/notivn/AIEVv2) (MIT).
- **Film-stock looks with halation:** `grade.mjs` grades; a measured stock curve plus a red glow round bright edges reads as film. From [jeremieLouvaert/ComfyUI-Darkroom](https://github.com/jeremieLouvaert/ComfyUI-Darkroom) (no licence, ideas).
- **Real datamosh:** drop the keyframes from a clip so motion smears through the next shot (the glitch style). From [supermosh/supermosh.github.io](https://github.com/supermosh/supermosh.github.io) (GPL-3.0, ideas).
- **A poster where the title weaves behind the subject:** cut the subject out (`cutout.mjs`), lay the title, then the subject over it. From [op7418/guizang-yingzao-skill](https://github.com/op7418/guizang-yingzao-skill) (no licence, ideas).
- **Scheduling posts:** `publish.mjs` and `guides/publishing.md`; Odysseus never posts without the maker's yes. From [MerlinStacks/socaliseit](https://github.com/MerlinStacks/socaliseit) (MIT).
