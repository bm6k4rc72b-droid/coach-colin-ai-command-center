# The sin catalogue: everything that can be wrong with a video, and who or what catches it

The watchdog watches as CinemaSins would: it counts every sin. The film is done when the count is zero and the sin counter has no video to make. This is the catalogue the count is taken from. Each line: the sin, the tool that finds it (a machine check), or the role that looks for it (an eye check, in `scripts/departments.json`). Million-dollar films ship continuity errors because the eye checks were skipped under time pressure; here the eye checks are on a sheet the watchdog refuses blank.

<!-- contents -->
**Contents:** Frames (the machine finds these) · Motion and physics (the eye finds these, on the dailies and in the cinema) · Continuity (the ledger finds these) · Sound and sync · Words on screen · Story · Delivery · How to use the catalogue
<!-- /contents -->

## Frames (the machine finds these)

| Sin | Found by |
|---|---|
| A skip: a picture shorter than 0.4 s between two cuts | `framegate.mjs audit` (refuses) |
| A flash: one stray frame inside a shot | `frames.mjs` FLASH; `framegate.mjs audit` |
| A blink: one object or a caption flickers for a frame while the rest of the picture holds | `frames.mjs` BLINK (the watchdog names each as meant or sends it back) |
| A painted card stands inside a set piece: the box cuts through the painting and the cut edge flickers as the card sways ("the stool is half, then whole") | `blender/cardclip.py` before rendering |
| A voice that jitters: speed jumps inside a sentence, or a few syllables said twice where fitted pieces overlap | `voicecheck.mjs voice.wav --fit fit.txt` |
| Something appears mid-shot and stays ("this frame no stool, next it is there"): a set piece switched on, or a sun shadow that sharpens as the camera pushes in | `popin.mjs final.mp4 --planned planned.json`, every flag looked at on a before/after sheet |
| A planned window hides a real fault: a caption window excused the whole frame | `popin.mjs` excuses only the caption rows for a window marked caption; every planned entry needs its reason |
| A colour or light change snaps: a toon shading step flips a whole surface in one frame, or a time-lapse stops halfway and jumps back at the cut ("the effect slowly comes in") | `popin.mjs` on the final; keep sun changes above the toon step, and land every colour cycle before its cut |
| A voice freezes or stutters on a held vowel after slowing it, or in the take itself | `voicestuck.mjs voice.wav 0 <end>`; slow with rubberband (formants kept), never atempo; a fault in the take is re-voiced with the same voice and spliced at the real onset |
| A strobe: three or more short pictures in a row (a camera through rings) | `framegate.mjs audit`; prevented by `camera.mjs --check` |
| A stub: a 1 to 11 frame "shot" at a cut (a tail from the source) | `frames.mjs` STUB; prevented by `framegate.mjs edl` |
| A freeze: three or more identical frames in a moving stretch | `frames.mjs` FREEZE |
| A dropped or doubled frame: one frame repeated inside motion | `frames.mjs` DUP |
| Jitter: the frame rocks back and forth (a shaky hold, two eases fighting) | `frames.mjs` JITTER |
| A lazy shot: over 2.5 s with nothing moving (a slide, not a film) | `frames.mjs` LAZY; `review.mjs` held stills |
| Black frames that are not meant | `review.mjs` black parts (the watchdog refuses) |
| A piece borrowed across a source cut | `framegate.mjs edl` (refuses; `watch.mjs` refuses the render) |
| Flashing that can cause a seizure | `qc.mjs` (refuses) |
| Two frame rates in one film, a resampled judder | `export.mjs --check`; `review.mjs` |
| A count, timer or simulation that differs between the viewport and the background render | bake it (a text object per value; Bake To Keyframes); `guides/blender.md` test still |
| Numbers on screen that disagree with the objects counted | count in code and print it; the shot's Check line |

Every frame flag must be named in the watchdog's notes with why it is meant (lightning, a hit shake, a held title card), or the verdict refuses it.

## Motion and physics (the eye finds these, on the dailies and in the cinema)

| Sin | Who looks |
|---|---|
| A face, hair or body that changes mid-clip or between clips | dailies supervisor (make), face gate keeper (look), the reference face on the dailies sheet |
| An extra person, a stray hand, six fingers | dailies supervisor, VFX supervisor |
| Melting: fingers, walls, tools that merge or warp | VFX supervisor |
| A pop-in: a tool or object from nowhere | continuity assistant (make), props master (board) |
| Floating: things that ignore gravity | stunt and physics (make) |
| Fake contact: the tool does not touch the surface, the mark appears before it | continuity assistant; the shot brief's "Reject if" |
| A pose snap: she suddenly poses or looks at the camera | dailies supervisor |
| Liquid, cloth or debris that moves wrong | stunt and physics |
| A grip nobody uses, a weight nobody feels | stunt and physics, subject expert (research) |
| A camera move a person could not make, or with no reason | camera operator, cinematographer; `camera.mjs --check` |
| Speed that hides a broken motion | pace and rhythm (edit): review at normal speed first |
| Labels or callouts that leave the frame during a move | `guides/blender.md` in-frame check; bkit camera_frustum_check |
| Leader lines, strings or cables that do not touch what they join | a hook or constraint at both ends, checked at several frames |
| Parts that pass through each other (an exploded view, a probe in foam, a latch) | bkit objects_overlap at the midpoint frame; the shot's Check line |
| Contact that slips (a rolling wheel, a belt, a follower on a cam) | motion driven from the geometry, never by eye |
| A planted foot that slips on the ground while the camera moves (it can sit still on screen and still slide) | `rigcheck.mjs feet` (under 2 px against its two ground spots, from the rig contacts) |
| A camera path with an isolated jerk or rotation spike | `rigcheck.mjs camera` before render (no frame off the line of its four neighbours by 5 % of the biggest step, or by 0.1 deg of aim or roll; a planned shake is named with why) |
| A stretched head that still matches two widths | `rigcheck.mjs head` (width against height inside a target band, never two widths) |
| A character swap whose feet land on new spots | `rigcheck.mjs swap` (same contacts, under 2 px) |
| A wrong-handed helix, wrong base pairs, or a mechanism that could not work | subject expert (research) |
| Rain that vanishes because it is lit from the front | gaffer on the test still: rain needs back or side light (`guides/blender.md`, Weather and atmosphere shots) |
| Lightning or a flickering lamp faster than three flashes a second | `qc.mjs` (refuses) |
| Two shadows from one sun (a sky sun disc on top of a Sun lamp) | gaffer; `sun_disc` off (`guides/blender.md`, Blender 5 traps) |
| Toon bands gone flat in Cycles (Shader to RGB) | the test still; EEVEE, or the sun-driven toon route |
| A decal or puddle that flickers, flush with the surface | `bkit.mjs check` flicker; lift it 2 mm |
| Cloth that explodes on the first frame | stunt and physics; it started inside a collider or has a zero-area face |
| A fast simulated object passing through what it hits | stunt and physics; a thicker collider, more substeps |
| A 3D object sliding on tracked footage | the solve error (over 1 px slides; `guides/camera.md`, Matching a 3D camera to footage) |
| Footage colours shifted in a Blender edit | the edit scene left on AgX: set it to Standard |
| Everything wet or snowy that should not be | art director; a shared material: duplicate it first |
| Camera shake that keeps growing or drifts the shot | one camera writer; shake added on top of the base pose, never fed back into it (`guides/camera.md`, Camera in code films) |
| A hit effect or shake on a swing that missed | fire impact cues only on a confirmed hit (`guides/tools/mixamo.md`, Motion feel for action) |
| A generated model walking backwards, or standing on a grey sheet | its facing and its invented floor checked on import (`guides/game.md`, A generated or downloaded model) |
| A painted cut-out that flickers, or loses part of itself, as it sways | it passes through another surface (a seat box, a wall, the floor) and the two faces fight. Check every card at both ends of its sway and keep it clear of other meshes, or take the box away; blender-asset-qa finds the z-fighting (`guides/tools/blender.md`) |

## Continuity (the ledger finds these)

| Sin | Found by |
|---|---|
| The light changes side in the same place with no cause | `continuity.mjs check` (refuses without a Note); best boy |
| The line is crossed: a person faces left, then right | `continuity.mjs check`; continuity checker (edit) |
| An outfit that changes shade, cut or state | `continuity.mjs check`; wardrobe |
| A prop in hand that was not picked up, gone without being set down | `continuity.mjs check`; props master |
| Dirt, sweat or damage that resets | hair and make-up; continuity assistant |
| Time of day that jumps with no caption | `continuity.mjs check`; "4 hours later" in the edit |
| A room that reads as a different room from a new angle | production designer: the location card in every prompt |
| Something installed that is later uninstalled, a scrap that vanishes | continuity assistant: the still kept from each approved clip |
| Both sides of a cut disagree (outfit, direction, stage of work) | continuity checker (edit), the muted test |

## Sound and sync

| Sin | Found by |
|---|---|
| A move on screen with no sound, a sound with no move | `cues.mjs` (refuses when under half the cuts carry a hit); Foley artist |
| A hit two frames off the frame of contact | `cues.mjs` window; sync and timing (watchdog) |
| The model's own audio kept | re-recording mixer; sound designer |
| Music that fights the voice, a loop that ignores the picture | composer and music editor |
| A voice too quiet on a phone, a peak that clips | `mix.mjs --check`; re-recording mixer |
| A reader, not a narrator: one pace for every line | `direct.mjs check` (refuses one pace over five lines); voice director |
| A name said wrong | `say.mjs`; dialogue editor |
| No room tone under a shot (a hole) | re-recording mixer |
| A generated song or bed taken at its asked length, not its real one | ffprobe the file before planning cuts; `guides/sound.md` |
| A file at 44.1 or 96 kHz in a 48 kHz mix | `mix.mjs --check`; re-recording mixer |
| A lip-synced clip whose mouth never moved | mouth-region sheets of source and result (`guides/ai-video.md`, "Lip sync and dubbing") |

## Words on screen

| Sin | Found by |
|---|---|
| A caption that contradicts the picture, or the voice | caption designer (finish); the picture-against-line read in guides/audit.md |
| A caption unreadable on a phone, over the brightest or darkest frame, outside the safe area | `qc.mjs`; caption designer |
| A misspelling, a name spelled unlike the fact sheet | caption designer; `say.mjs` |
| Text over a face in the thumbnail, text unreadable at phone size | thumbnail designer; `thumb.mjs` checks |
| A title that promises another video | copywriter; the watchdog's package questions |
| Hype words in a prompt or a script | `make.mjs --lint`; the watchdog's script review |

## Story

| Sin | Found by |
|---|---|
| A hook that sells a different video than the ending pays | story analyst (idea); `coldread.mjs check` PROMISE vs PAID |
| A stranger lost in the first 15 seconds | `coldread.mjs check` (refuses) |
| A script that is understood and breaks no rule, but is not good | `taste.mjs check` (a blind critic's scores, each with its quoted line) |
| A dead stretch over 4 s, a bored viewer at 10 s | `pace.mjs`; `coldread.mjs check` BORED |
| A script that tells everything and says nothing | big-picture reader: the first and last line alone tell what it is |
| A skipped step the result depends on | subject expert (research); the stranger (screen) explains the order of work |
| A claim with no source, a number that is a guess | `facts.mjs --check`; fact checker |
| A model's words sold as the maker's | `script.mjs --check` [YOU:] lines; writer |
| A shot that does nothing | storyboard artist: the story with the words covered |

## Delivery

| Sin | Found by |
|---|---|
| The file that was audited is not the file that was sent | `framegate.mjs handover` (audit newer than file, same bytes) |
| A hand-patched or re-encoded export with no record | `provenance.mjs check` (refuses) |
| A source changed after the build (re-timed voice, edited script) | `provenance.mjs check`; `project.mjs` editPrint re-opens the edit |
| qc never ran, or ran on an older file | `framegate.mjs handover` |
| A render started that would take all night on a broken film | `estimate.mjs`; `watch.mjs` refuses over 30 minutes without `--ok` |
| A drive that fills halfway through | `watch.mjs` minimum free space |
| A stalled job holding the machine | `watch.mjs` idle restart |
| The wrong file posted, the AI label missing, a platform limit broken | platform compliance (publish); `export.mjs --check` |
| A takedown: music, likeness, logo, release | `rights.mjs`; music supervisor; releases |
| An AI background, plate or full-frame AI picture in a drawn, coded or built world | `lookgate.mjs plan` (refuses the line); the art director |
| A batch of pictures or renders started before one test still was put beside the references and approved | `lookgate.mjs check`; `agents.mjs brief make` refuses |
| A line of the script never said in the delivered file, or words missed | `transcript.mjs` (whisper.cpp, free and local) |
| A face that drifts from the reference across the clips | `face.mjs` (insightface, free and local); the dailies sheet |
| An extra hand, a melted or fused hand, merged fingertips | `hands.mjs` (mediapipe, free and local); the dailies sheet |
| A typo or made-up lettering on screen, text cut by the frame edge, a thumbnail unreadable at phone size | `ocr.mjs` (RapidOCR, free and local; on Windows with no Python, the reader Windows already has) |
| A picture that contradicts its line, or a cut that landed late | `match.mjs` (OpenCLIP, free and local); the frame sheet beside the script |
| A source that does not say what the claim says | `sources.mjs` (opens the page, looks for the numbers and names) |
| The voice buried under the music | `voiceclear.mjs` (ebur128 on the stems) |
| A caption that leads or lags its word | `captime.mjs` (whisper word times against the .ass or .srt) |
| A clip graded differently from the hero | `colourmatch.mjs` (signalstats against the hero clip) |
| A pop-in or a vanish away from any tool (a camera's world) | `physics.mjs` (optical flow; melting is pointed at, not refused) |
| Too clean, too sharp, too saturated for a phone shot (a camera's world) | `real.mjs` (noise, edge energy, saturation; `--fix` adds grain and sway) |
| Gloss words in a motion prompt (crisp, vibrant, pristine) | `make.mjs --lint` |
| A Done line with nothing behind it | the watchdog's evidence check on the department sheet |
| A second opinion that is the executive's own words | `critic.mjs run` (another model writes it); the signed last verdict line |
| A retake kept, a filler shown, a gap over 0.6 s left in talking footage | `tighten.mjs --check` (word times; the cut list with its air); `mix.mjs --check`; pace and rhythm (edit), to the lines in `guides/numbers.md` |
| A caption over a face, or outside the stricter app safe zone (x 71 to 1027, y 347 to 1426 on 1080 by 1920) | `qc.mjs --strict-safe` (the OCR's boxes); caption designer for the face; `guides/numbers.md` |
| A loop whose last frame does not join its first (the seam jumps) | `review.mjs --loop` (frames 0, 1, last and last-but-one against the median step); `guides/numbers.md` seam rule |
| A label on screen before its word, a number that reaches its value early | `match.mjs`; `captime.mjs`; `guides/numbers.md` |
| Two shots in a row at the same size, a last shot over a quarter of the film, an end card held over 1.4 s | storyboard artist; pace and rhythm (edit); `guides/numbers.md` |
| A hit that lands off its cut, a whoosh that starts under 0.2 s before it, two hits within 80 ms | `cues.mjs --music-led`; `guides/numbers.md` sound rows |
| A phone copy over 29 MB, a clip that came back shorter than planned and was cut on anyway | `export.mjs --check`; `framegate.mjs edl` |
| A plate or character sheet used as a start frame (the grey sheet shows) | dailies supervisor (make) |
| A near-real 3D shot sent to Blender or a video model when free models in the browser would do it | `ways.mjs` reach lines; `guides/tools/threejs.md`, "Models and worlds" |
| A clip whose real width and height are not the delivery shape (a 4:5 asked, 29:36 back) | ffprobe every clip; the shape ladder in `guides/captions.md` |
| A WebM overlay whose alpha was lost in the decode | `-c:v libvpx-vp9` before `-i`; finisher |
| A paid job sent twice after a timeout | `spend.mjs`; fetch the first job by its id |
| A length left on auto and billed at the model's maximum | `spend.mjs --check`; the length set on every job |
| A built shot tweaked by eye with no target or score | `guides/references.md`, "Build to a target picture" |

## How to use the catalogue

- The watchdog's notes name sins from this list by their name and timecode, never "looks off".
- A sin that reached the maker and is not in this list is added, with the check or the role that will catch it next time. That is how the list grows; it never shrinks.
- The light mode runs only the Frames section's refusals on the delivered file; the full mode runs it all (`guides/departments.md`).

Weather, toon, simulation and tracking faults checked against EL4CTEO/blender-skills (MIT, v1.2.0), in our own words.
