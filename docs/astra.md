# ASTRA — Peptide Intelligence Platform

A research facility for peptide science, built around one idea: **every claim
carries its evidence tier, and every tier opens into its sources.** Search,
compare, verify, understand.

It lives at [`public/astra/`](../public/astra) and shares nothing with the
Cesium globe app but the repository and the dark instrument aesthetic. No build
step, no framework, no dependencies, no backend, no account. Locally it is
`/astra/` (`http://localhost:4173/astra/` under `./start.sh`); on a static host
it is `/astra/`.

```sh
npm run test:astra   # 134 unit tests, no browser needed
npm run qa:astra     # 97 end-to-end checks driving the real platform in Chromium
npm run qa:astra -- --out shot.png   # …and a screenshot
```

---

## The positioning, and why it is the product

This is deliberately **not** a platform that tells anyone what to take. It does
not diagnose, does not recommend a compound to a person, and does not produce
dosing or treatment protocols. Ask it "what should I take for my knee" and it
says so plainly, then offers to show you what has actually been studied.

That constraint is what makes everything else possible. A platform that
recommends has to defend each recommendation; a platform that teaches evidence
literacy only has to be honest, and honesty is something you can build in code
and test in CI. Almost every interesting mechanism here — the confidence meter,
the compliance guardian, the debate room — exists because the product is
education rather than advice.

Three layers, as the brief framed them:

| Layer | Decks | What it does |
| --- | --- | --- |
| **Peptide Intelligence Engine** | Engine, Map, Record | Ask anything; get an eight-section dossier with graded claims and openable sources |
| **Research Laboratory** | Decoder, AR, Lab, Verify | Decode a paper, stand a compound in your room, compare compounds, convene a review panel, simulate a study design, check a claim |
| **Marketing Command Centre** | Studio, Command | Turn one paper into thirty governed assets; propose a campaign a human approves |

---

## The evidence model

This is the part worth reading even if you never open the app, because every
number on every screen comes out of it.

### Seven tiers, each a band rather than a point

| Tier | Band | What it means |
| --- | --- | --- |
| Human RCT | 62–96% | Randomised, controlled, in people |
| Human trial | 46–78% | Non-randomised or open-label human study |
| Human observational | 30–62% | Cohort, case-control, registry, case series |
| Animal model | 16–45% | In vivo, non-human |
| In vitro / cell | 10–34% | Cells, tissue, biochemical assay |
| Mechanistic rationale | 6–24% | A pathway argument, not a result |
| Anecdote / marketing | 2–12% | Testimonial, forum, vendor copy |

**The best available design picks the band. The quantity, replication and
consistency of the studies place you inside it.** Nothing can leave its band in
either direction, which makes "ten mouse studies never reach one randomised
trial" a property of the arithmetic rather than a slogan — every animal reading
is capped at 45%, and every reading with a relevant randomised human trial in it
starts at 62%. There is a test asserting exactly that
([`tests/astra/corpus.test.mjs`](../tests/astra/corpus.test.mjs)).

### Relevance, separately from design quality

Conflating *how well a study was done* with *how much it bears on the claim* is
the single most common way an evidence summary flatters a compound, and the
peptide market runs on it. TB-500 is the textbook case: the randomised human
trials people cite used **full-length thymosin beta-4, applied topically, to an
eye, for dry eye disease**. That is a real randomised trial. It says almost
nothing about an injected fragment used for a tendon.

So every study carries a `relevance` in (0, 1]. Below 0.6 it is counted one tier
down; below 0.35, two tiers down. The study card in the dossier shows the
adjustment — original tier, arrow, adjusted tier, and a sentence saying why —
rather than burying it in the arithmetic.

### Topline results and substudies

Two more kinds of record are shown in full but handled carefully in the
arithmetic:

- **Unpublished topline readouts** (`preliminary: true`), meaning the sponsor's
  announcement of a trial's headline numbers before the paper exists. They are
  counted one tier below their design, and they carry no weight at all while
  peer-reviewed trials of the same compound are available. A press release is
  not yet evidence that anyone outside the sponsor has checked.
- **Substudies of a trial already counted** (`subsetOf: '<study id>'`). These
  add no weight when the parent trial is in the same evidence base, because
  their participants would otherwise be counted twice.

The meter's reasons say how many records were set aside and why. Retatrutide is
why this exists. Its Phase 3 TRIUMPH programme has reported topline numbers that
are the largest weight losses in the field, and counting them at full weight
would push an unapproved drug above semaglutide's outcome trials, a result the
corpus tests forbid.

The effect on the library is the whole argument in one table:

| Compound | Best design on paper | Reading | Why |
| --- | --- | --- | --- |
| Semaglutide | Human RCT | **86%** Well established | Three large outcome trials, on the endpoint claimed |
| Retatrutide | Human RCT | **86%** Well established | Three peer-reviewed RCTs; four Phase 3 toplines shown but not weighed (below) |
| Tesamorelin | Human RCT | **82%** Well established | Approved, pivotal trial on the claimed endpoint |
| GHK-Cu | Human trial | **63%** Human-supported | Small cosmetic trials, topical, appearance endpoints |
| CJC-1295 | Human RCT | **54%** Emerging | The trial measured a hormone level, not an outcome |
| Ipamorelin | Human RCT | **52%** Emerging | Its one good human trial was for an unrelated indication, and missed |
| BPC-157 | Human trial | **39%** Preclinical only | The human trial is cited far more often than it is read |
| TB-500 | Human RCT | **34%** Preclinical only | Different molecule, different route, different indication |
| KPV | Animal | **22%** Preclinical only | Clean mouse work, no human study at all |
| KLOW Stack | Animal | **16%** Speculative | Bounded by its weakest member, then penalised again |

### Stacks inherit the weakest link

A combination with no combination study does not average its members' evidence —
that would make a stack look *better* than its parts. It is bounded below by its
weakest member, then multiplied by 0.7 for an interaction surface nobody has
measured. One function, `entryReading()` in
[`js/engine.js`](../public/astra/js/engine.js), owns that rule, and every
surface that shows a number goes through it. An earlier version pooled the
members' studies and reported KLOW as "Well established · 66%"; the tests now
make that regression impossible.

---

## What is actually in it

### The entrance

A scroll-linked descent through six chapters. The WebGL laboratory behind the
text flies between camera waypoints as each chapter arrives, the score changes
key, layered cards parallax at different rates, and the compound showcase
reveals one card at a time.

Three decisions worth knowing:

- **Scroll drives everything through one number.** Each chapter reports its own
  progress; every transform is a function of it. There is no animation state to
  fall out of sync, which is what makes fast scrolling and scrubbing back up
  feel solid.
- **Reveals are one-way.** A card that has been seen stays revealed. Re-hiding
  content on scroll-up is the most common way scroll animation becomes annoying
  to actually read.
- **Reduced motion is honoured completely** — not damped, off. The page becomes
  an ordinary document.

The showcase cards are drawn from the compound card art the platform was
designed against: one saturated neon accent per compound, gold rules, a glass
vial, key claims each with their tier — and, where the marketing puts a dosage,
an evidence meter.

### The laboratory renderer

A hand-written WebGL2 scene in [`js/lab.js`](../public/astra/js/lab.js): a
hexagonal vault with a peptide helix on the dais, a plinth of vials, ambient
dust, and — when you open the map — the knowledge graph replacing the room.
Every vertex is generated from maths in
[`js/geometry.js`](../public/astra/js/geometry.js), which is why the whole
platform is a few hundred kilobytes and loads no model files.

Three shader programs draw all of it: additive point sprites, glowing lines, and
a per-node-coloured point program for the graph. Bloom is faked by drawing each
cloud twice, once wide and soft and once tight and bright — one extra draw call
instead of a second framebuffer.

The camera is the "travelling between sections" mechanic: each deck owns a
waypoint and changing deck flies there rather than cutting. A lateral **framing**
offset slides the subject clear of whatever UI is over it — right of the
entrance's copy, left of the console's panel. Drag to orbit, scroll to dolly,
and tilt the device to parallax the whole volume. The renderer watches its own
frame rate and drops resolution rather than frames; without WebGL2 it reports
failure and the app falls back to a CSS-only backdrop.

### The nine decks

**Engine** — type a question, get an answer with citations, then the eight-section
dossier: what it is, proposed mechanism, human evidence, preclinical evidence,
active research, known uncertainties, regulatory considerations, sources. Always
those eight, always in that order, so no compound gets a friendlier layout for
being more popular. Human evidence comes *before* preclinical, and uncertainties
*before* regulatory status, because that is the order a careful reader needs
rather than the order a marketer would pick.

Every claim carries a **Show me the science** control that expands into the
studies behind it — design, population, n, finding, and the limitation, with a
live PubMed search rather than a link that can rot. Claims with nothing behind
them say so: *"No study in the corpus supports this claim. That is the finding."*

**Map** — the knowledge graph: compounds → mechanisms → body systems → studies,
83 nodes and 99 edges, laid out by a deterministic force simulation so the map
is in the same place on every visit. It answers "what connects these two
things?" with a shortest path.

**Decoder** — paste an abstract, get the five answers: what was studied, in whom,
what was found, what limits it, and what it does not prove. It runs on
structural cues — design vocabulary, sample-size patterns, species words,
statistical reporting, hedging density — and is deliberately conservative: when
it cannot tell, it says so. "Randomised" applied to rats does not promote the
study.

**AR** — the augmented-reality bench. The compound lifts out of the vault and
stands in the room you are actually in: the device camera becomes the
background, the molecule turns on a fixed plinth, and its evidence orbits it as
panels anchored in three dimensions — each claim with its tier, each study with
its design, population, sample size, finding, limitation and a live link to the
literature. Tap a panel to read it in full; **Capture card** composites the
whole view into a PNG with the compound, its evidence level and the disclosure
baked into a footer band.

Four decisions make it work on a laptop, an iPhone and an Android alike:

- **The camera is optional.** Without one, or when access is declined, the scene
  falls back to a studio backdrop and everything else is identical. Nothing in
  the bench is gated behind a permission.
- **Rotation comes from whatever the device has** — the gyroscope where it
  exists and is permitted, a drag everywhere else, and a slow auto-rotate when
  neither is in use.
- **Panels are DOM, anchored by projection.** They are positioned each frame
  from the renderer's own matrix, so they track the rotation exactly while
  staying real text: selectable, readable by a screen reader, with working
  links. The fade uses eye-space distance rather than clip-space `z`, which with
  a far plane at 120 saturates near 1 for everything in the scene and would read
  every panel as maximally distant.
- **The stage is measured, not assumed.** The console covers the right of a
  laptop and the bottom of a phone, so the bench measures the free area, centres
  the compound in it by moving the camera, confines panels to it, and gives it a
  budget — six panels on a laptop, two on a phone. Fading the back half is not
  enough on a small screen: four panels in a 360-pixel stage cover the compound
  entirely, which defeats the point of putting it in your room. The rest wait
  their turn as the compound rotates.

No frame is uploaded or stored. The camera is read into a canvas for the capture
button and discarded.

**Scanning a card into the bench.** Each compound has a deep link —
`…/astra/?compound=kpv#ar` — that opens its AR bench directly, and the bench
builds a printable sheet of QR codes, one per compound, so a printed card can
be scanned with a phone's native camera and land on the right molecule. No app,
no install.

A QR code is a *launcher*, not an anchor: it carries a URL and its work is done
once the page opens. It does not hold the molecule onto the card — that would
be image-target tracking, which is a separate and larger piece of work.

Two details are load-bearing:

- **The codes encode the live origin.** They are generated in the browser from
  `location.origin + location.pathname` at the moment the sheet is shown, not
  baked into the repository as images. A baked image hardcodes one deployment
  and fails silently on every other — localhost, a custom domain, a fork.
- **A stale card says so.** A code naming a compound the library no longer
  covers reports that plainly rather than quietly showing a different compound.
  Silently swapping the subject is a small lie, and this platform does not get
  to tell those.

The encoder is in [`js/qr.js`](../public/astra/js/qr.js): byte mode, error
correction level M, versions 1 to 10, no dependencies. It is the kind of code
that looks perfect and produces symbols that scan as nothing, so every encoding
test round-trips through `jsqr` — a real, independent decoder, a devDependency
used only by the tests. If the decoder cannot read it, neither can a phone.

**Lab** — three tabs. *Comparison* puts two compounds across five axes and names
which has the better **evidence** (never which works better). *Debate Room*
convenes four reviewers — research scientist, clinical evidence reviewer,
sceptical reviewer, statistics reviewer — who disagree for structural reasons,
then writes the consensus. *Simulator* does not simulate taking anything; it
simulates **designing a study**. Move the sample size, the blinding and the prior
plausibility, and watch the same observed result change value: statistical
power, minimum detectable effect, and false-positive risk
(`FPR = 1 − power·prior / (power·prior + α(1−prior))`). Most people have never
seen how violently a conclusion moves when only the design changes.

**Verify** — one engine, three hats. *Myth Detector* walks claim → evidence →
contradicting evidence → confidence → source. *Social Fact Checker* returns
APPROVED / APPROVED WITH EDITS / HOLD before you publish. *Compliance Guardian*
flags language regulators read as drug claims — treatment and cure claims,
guarantees, implied approvals, dosing instructions, testimonial-as-evidence —
and offers a compliant rewrite. It is a drafting aid, not legal advice, and it
says so on screen.

A claim that names no compound the corpus knows returns "No compound
identified" rather than guessing. The detector attributing a stray sentence to
whatever the index ranked first would be worse than no detector.

**Studio** — one paper becomes thirty assets: an 8-slide carousel, a Reel script,
a YouTube outline, an email, a blog outline, an infographic concept, 6 FAQs, 6
hooks and a 5-question quiz. Every asset passes back through the compliance
guardian before you see it, so the studio cannot hand you a caption its own fact
checker would block — there is a test asserting `blocked === 0` across three
different source papers. Exports as Markdown. Below it, an A/B laboratory that
weights a result by how much of it there is, so a 2-of-4 variant never beats
180-of-1000.

**Command** — the private half. An executive dashboard built from events stored
on this device (nothing is uploaded, and the platform ships no tracking), a
demand-versus-evidence view showing where readers ask most and the library is
weakest, an arrival profile, the **AI Research Radar** reading Europe PMC live
from the browser, and **⚡ Generate campaign** — a seven-day plan derived from
the demand gap, with deliverables, compliance guardrails, and an approval gate.
Nothing publishes itself.

**Record** — interests that reorganise the whole platform, plus the progression
system. **Settings** — the optional model connection, sensors, calm mode, and the
full tier key.

### Progression, and the honest version of it

The brief asked for a progression loop built on the mechanics that drive return
visits: levels, streaks, unlocks, and rewards on a variable schedule. It is
here, and it works — clearance levels from Visitor to Director, seven gated
capabilities, streak bonuses, and research "drops" that arrive roughly one
action in five.

It is built with one constraint that changes what it is. **Every point is earned
by an act of research literacy** — expanding the sources behind a claim (14 XP),
opening the primary literature (22), decoding a paper (30), surfacing evidence
that contradicts a claim (34). Nothing is awarded for time on site, scroll depth
or returning for its own sake, and repeated identical actions decay toward a
floor so grinding one button is not a route to a rank. Every research drop is a
real limitation or contradiction from the library, not a badge.

**Calm mode**, in Settings, turns off streak pressure and the reward drops while
keeping the record; **Erase my record** deletes it. Both are offered plainly
rather than buried, because a persuasion system nobody can switch off is a dark
pattern regardless of how good its intentions are.

### Sensors and sound

**Motion** — device tilt parallaxes the lab camera, the entrance's layers and the
page background. iOS needs a gesture-bound permission request, which is why it
is a button (◈). On a laptop the same parallax runs from the pointer, so the
effect exists everywhere.

**Camera** (⊙) — scans a QR code or label and looks the compound up, and reads
ambient light so the facility warms toward the room you are sitting in. Frames
are read into a canvas and discarded: nothing is recorded, uploaded or stored.

**Score** — synthesised with Web Audio, not shipped as files, so it never has a
seam. A detuned sawtooth pad through a lowpass, a sub drone, sparse bells on a
pentatonic scale, all through a convolution reverb built from generated noise.
Each deck has its own chord and filter colour, so the harmony changes as you
travel: the ear notices the room change before the eye finishes the transition.

---

## Astra, the concierge

Two brains, one interface. The **local brain** retrieves from the corpus and
composes a cited answer; it needs no key, no network and no account, and it is
what runs by default. If an operator supplies an API key in Settings, the same
question goes to a language model with the *graded* evidence as context and the
answer streams back.

The local path is not a degraded mode — it is the guarantee. The platform
answers with citations offline, and there is an end-to-end check that asserts
exactly that with the network cut.

**A connected model can improve the prose but never the tier.** Evidence grading
always comes from the corpus, so a model cannot talk the platform into more
confidence than the studies support. The system prompt forbids diagnosing,
recommending, producing protocols, and inventing studies.

> The key is stored in that browser only. Calling a model API directly from a
> browser exposes the key to anything running on the page — use a restricted
> key, or leave it empty and run on the corpus.

---

## The corpus

Twelve compounds and two stacks, in
[`js/data/peptides.js`](../public/astra/js/data/peptides.js): BPC-157, TB-500,
KPV, GHK-Cu, semaglutide, tirzepatide, retatrutide, CJC-1295, ipamorelin,
tesamorelin, Semax, Selank, plus the KLOW and CJC-1295/Ipamorelin stacks. 38
catalogued studies, 40 graded claims, 38 mechanisms.

Two editorial rules govern the file:

1. **Nothing is a recommendation.** Dosing appears only as `reported` context —
   what the literature and the market describe — never as guidance, always with
   its own caveat. A test asserts that every compound's dosing note disclaims
   itself.
2. **Weak evidence is labelled weak.** Where a compound is popular and the human
   evidence is absent, the corpus says so rather than borrowing confidence from
   a mouse.

Studies store a **literature query rather than a link**, so "Open the literature"
runs a live PubMed search and a reader lands on the papers themselves rather
than on a URL that has rotted.

> **Verify every citation before republishing.** The corpus is curated, and the
> studies are described from the published record as summarised here. It is
> written to be a teaching instrument and a starting point for your own reading,
> not a substitute for reading the paper. Where a record is thin — BPC-157's
> human trial is the clearest case — the corpus says so in the limitation field
> and the relevance score reflects it.

---

## Offline

A service worker precaches the shell and serves it cache-first. The corpus, the
grading, the decoder, the graph layout and the renderer are all local, so the
whole platform works on a plane. The research radar's requests are cross-origin
and deliberately never cached: a stale literature sweep presented as fresh is
worse than an honest CACHED or OFFLINE badge, which the radar handles with its
own last-good store.

---

## Testing

```sh
npm run test:astra   # 134 unit tests over the pure logic
npm run qa:astra     # 97 end-to-end checks in headless Chromium
```

The unit tests cover the corpus's shape, the evidence arithmetic and its
invariants, retrieval, the dossier, the stack rule, the graph, the comparison
lab, the reviewers and simulator, the decoder, the compliance rules, the studio
and the progression system. The interesting ones are the invariants:

- No quantity of weak evidence outranks one good trial.
- Every tier's ceiling is a hard cap, not a soft one.
- Every stack scores at or below its weakest member.
- The studio never emits copy its own guardian would block.
- Every dossier section is populated for every compound.
- Every claim's cited studies actually exist on that compound.
- Every AR panel's evidence reading agrees with the dossier's.
- Every compound's printed QR code decodes back to its own deep link.
- A stale or malformed card link is refused rather than followed.
- No AR panel escapes the stage, and none is drawn from behind the camera.

The end-to-end suite drives the real platform: the entrance reveals and
scroll-links to the lab camera, WebGL renders, all nine decks open, the engine
answers and builds a dossier, "Show me the science" expands into studies with
working literature links, the decoder grades an animal study as animal evidence,
the guardian blocks unpublishable copy, the studio generates thirty governed
assets, the command centre proposes a campaign behind an approval gate, the AR
bench anchors its panels in three dimensions and carries them round as the
compound turns, and the whole thing keeps answering with the network cut.

Set `PUPPETEER_EXECUTABLE_PATH` to use a browser Puppeteer did not download.

---

## Files

```
public/astra/
  index.html            the shell
  styles.css            the visual system
  sw.js                 offline
  js/
    app.js              wiring: routing, entrance, rewards, service worker
    intro.js            the scroll-linked entrance
    env.js              the photographed environment behind the lab

  showcase/             the Peptide Chamber, a separate three.js page
    main.js             scroll, wheel, keys, finger and device-tilt wiring; Colin's desk
    colin.js            the receptionist: voice choice, speech in/out, intents, manners
    i18n.js             Colin's lines in English, Japanese and Spanish; multilingual commands
    i18n2.js            Colin's lines in French, German, Chinese and Arabic
    hub.js              translation hub: on-device Translator/LanguageDetector, phrasebook, glossary
    court.js            courtroom engine: exhibits, objections, witness, jury, verdict, transcript
    cards3.js           translation hub and courtroom cards; synthesised gavel
    holograms3.js       interpreter and judge Colin, network globe, gavel, scales, jury
    screens3.js         hub and courtroom wall screens
    classified.js       EX-039 file: exenatide identity, GLP-1 alignment, PK maths, cited studies, teaser check
    vault.js            classified station: signature pad, thumbprint scanner, vault-door unlock sequence
    lab.js              the Black Lab: goo layer, 3D exendin-4 with falling drops, dossier panels, custodian
    holograms4.js       the vault door on the classified pedestal
    screens4.js         classified wall screen
    judge.js            Judge Colin's AI clips: director, video textures, judge cam, gavel timing
    scenes.js           living pictures: five key-art scenes with tap-points, live overlays and moving light
    sfx.js              synthesised vault sounds: bolts, hiss, creak, alarm, lab drone
    i18n3.js            the custodian's lines in seven languages
    briefing.js         weekly research briefing via the Europe PMC radar, library fallback
    arlab.js            AR mode: WebXR hit-test placement, or camera + gyro; photo capture
    cards.js            each station's controls, driving ASTRA's own engines
    cards2.js           half-life bench, holo-scan, globe, influencer roast, future wing
    wing.js             PK model, body zones, regulatory snapshot, roast + argument scoring, pipeline
    room.js             the circular room, twenty-two stations, reference holograms
    holograms.js        the cut-out factory, Colin, map, balance, debate table, myth glass, simulator, archive, studio
    holograms2.js       PK ribbon, body scan, globe, influencer post, pipeline spiral
    screens2.js         wall screens for the new wing
    screens.js          the wall screens: canvas instruments over the photographs
    sections.js         station copy, plates, trial numbers, SPPS yield maths
    kit.js              shared colours, PRNG, glow materials, sprites, instanced atoms
    vendor/             three.js r16x and the post-processing addons
    lab.js              WebGL2 renderer
    geometry.js         procedural vault, helix, molecules, vials
    mathkit.js          matrices, easing, seeded RNG
    audio.js            the synthesised score
    sensors.js          device tilt, camera, reduced motion
    dom.js              element factory, formatters
    data/peptides.js    the corpus
    evidence.js         tiers, bands, relevance, the confidence arithmetic
    engine.js           retrieval, the eight-section dossier, the stack rule
    astra.js            the concierge, local and model paths
    ar.js               the augmented-reality bench
    qr.js               the QR encoder, for printable compound cards
    decoder.js          the research paper decoder
    claims.js           myth detector, fact checker, compliance guardian
    compare.js          the comparison lab
    reviewers.js        the debate room and the study simulator
    graph.js            the knowledge graph and its layout
    studio.js           one paper into thirty governed assets
    command.js          telemetry, dashboard, radar, campaigns, arrival
    progress.js         clearance, streaks, unlocks, research drops
    decks.js            every panel
```

---

## What this is not

It does not diagnose, prescribe, or generate individualised dosing or treatment
plans, and it will not be extended to. Several compounds it covers are
prescription medicines; most of the rest are not approved for anything, and some
are prohibited in tested sport. The platform's job is to make that legible.

---

## Courtroom Sector 7 in 3D, and Colin's ElevenLabs voice

The courtroom card's header is a live three.js court (`showcase/courtroom3d.js`): mirror-marble floor, walnut and gold
bench, Judge Colin's 3D figure with the gavel (his video feed on the wall monitor and in the JUDGE CAM inset), Defence
and Prosecution at their tables, a witness stand and a jury box of twelve. `cards3.js` sends it the trial's events:

| Event | What the court does |
|---|---|
| Open the case | Camera to the bench, "COURT IS IN SESSION" with the case number |
| Argument | That counsel stands and gestures, "+N PTS" rises over their table, camera cuts to them |
| Objection | The objector springs up with "OBJECTION!", then SUSTAINED / OVERRULED over the bench |
| Witness | Exhibit hologram rises over the stand, camera to the witness |
| Jury vote | The juror's visor and seat light turn the side's colour and a hand goes up |
| Gavel | Wind-up and strike timed to `state.court.gavelAt` (the knock), shockwave, light flash, camera shake |
| Verdict | House lights down, spotlight and confetti on the winner, "VERDICT · …" |

It renders only while the courtroom is the current station, and honours reduced motion (no orbit or shake).

**Voice.** `npm run astra:voice` records every scripted English line plus the court's fixed sentences ("All rise.",
"Sustained.", "Overruled. Do sit down.", the sentences, "Exhibit A, take the stand.", …) in the owner's ElevenLabs voice
(the voice named "Colin", or `--voice <id>`), saves them to `public/astra/assets/voice/el/` and lists them in
`showcase/voicebank-el.js`. Those recordings win over the older Higgsfield ones; anything unrecorded (names, numbers,
other languages) stays on the device voice. Needs `ELEVENLABS_API_KEY` (starts with `sk_`); the key is never shipped to the site.

## Derm Lab: selfie skin view

Panel 02 of COLIN Dermal Technologies (`showcase/selfieview.js`) shows the visitor's own selfie with switchable maps: redness (erythema
index vs the face's own median), tone evenness (L* vs a local mean ~10% of the face wide; darker patches blue, lighter amber), shine
(near-specular pixels surrounded by skin, so white caps and shirts don't count), fine texture (|L* − 3×3 mean|), and skin tone as ITA°
(Chardon et al. 1991), reported as "not readable" when a blue/grey cast makes b* ≤ 4. A wipe slider compares photo and map, a zone table
gives the share of skin pixels each map marks (forehead / mid-face / lower face), and "Use a different selfie" analyses an uploaded photo.
The face scan now also keeps a sharper 3:4 photo (≤ 640 px) in memory for this view; nothing is stored or uploaded. Cosmetic visuals only:
the panel says it cannot see moles, rashes or disease and cannot measure wrinkles or collagen. Tests: `tests/astra/selfieview.test.mjs`.
