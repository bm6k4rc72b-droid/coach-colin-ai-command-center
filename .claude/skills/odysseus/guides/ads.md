# Ads for clients, end to end

**Use it for** an ad for a client (a car dealer, a shop, a Fiverr order) or for the maker's own product: the brand read off their site, one ad per item in stock, variants that test one thing, what the competitors run, the copy, picking the winner, the paid side read and planned, and the pictures and posts that go around the ad. The ad itself is made the usual way: `guides/kits.md` ("Ad"), AI UGC ads in `guides/ugc.md`, the look in `guides/design.md`.

Three rules come first. **Nothing posts, pays, logs in or changes an ad account**: the maker does those, after a yes given at the moment. **Brand pulls and competitor research read public pages only**, the ones the maker named or Meta's public Ad Library, never behind a sign-in. **A real person's face or voice goes in only with their written yes** on file.

<!-- contents -->
**Contents:** Pull the client's brand · One ad per car from a stock list · Variants that change one thing · Competitors' live ads · Reference to recipe · The buyer first · Ad copy that sells · A sales video that is watched to the end · Pick the winner · One look across every shot · A real face or voice, or a swapped product · Paid ads: read, plan, never run · Scheduling and other platforms · Shop listings · Carousels · App and software ads · Getting found · Testing Odysseus itself · Fewer tokens and safer tools · Also found · Built from
<!-- /contents -->

## Pull the client's brand

`node scripts/ads.mjs brand https://their-site.com <folder>` reads one public page the maker named and the site's own stylesheets (at most four, with a pause between): the accent, ink and base colours, the fonts, the logo and share picture. It writes `.agents/brand.md` as a draft, or `brand-site.md` beside the maker's own file, never over it. Then `brand.mjs approve` after the maker's yes. A sign-in, account or checkout page, a private address or a page that needs a login is refused.

The logo read off a page is a pointer: ask the client for the real file. A paid web font is licensed to their site, not to the ad; take the free match (`guides/design.md`).

## One ad per car from a stock list

`node scripts/ads.mjs catalog stock.csv <folder>` makes one folder per row (columns `name, price, photos`, and any of `year, make, model, miles, features, link`), each with `brief.md` and a five-shot `shots.md`. A row with no price or fewer than three photos stops only itself. The price, mileage and every number are text laid on in the edit, read off the list: a model never draws them. The product is always the real photo; a model may move the camera, never change the car, its badge or its colour. Finance lines ("$0 down") need the client's written wording.

## Variants that change one thing

Write the control ad as the first row of `variants.csv` (columns such as `hook, opening, cta, format`), one variant per row under it. `node scripts/ads.mjs variants variants.csv <folder>` refuses a row that changes two things or nothing, and writes `variants.md` with the results columns for the maker. Draft every variant low and look at all of them before any full render (`guides/ugc.md`, "One ad into ten").

When the clips are already shot, put them in one folder per part in play order (`1 hooks`, `2 body`, `3 call`) and run `node scripts/ads.mjs pool <pool folder> <out folder>`. It lists every hook with every body and call in `pool.md` and marks which ads change one thing from the first, so only fair pairs are compared. More than 12 ads is refused until `--max` says so. Run it again into a new folder with `--build yes` to join each ad with ffmpeg at the first clip's size; each is measured against the length of its parts. One shape per pool (a phone clip counts as the shape it plays in), and sound on every clip or none.

## Competitors' live ads

`node scripts/ads.mjs library "<advertiser or words>" --country US` gives the link to Meta's public Ad Library (active video ads, no sign-in) and writes `ad-research.md`, a sheet to fill by eye: first line, first second, how the product shows, the call, the landing page. Read five to ten that have run longest; an ad running for weeks is likely paying its way. Take the order of hook, proof and offer, never the words, footage or music. No scraping, no logins, a few pages at a time.

The same sheet works for a whole brand's machine: its ads, its landing pages, its offer and its posts, read before writing its ad. Post and comment research on TikTok, Instagram or Reddit goes through `niche.mjs` and what the maker pastes, not a scraper behind a login.

## Reference to recipe

A studied reference video (`study.mjs`, `guides/remake.md`) becomes a recipe with blanks: `{{character}}`, `{{product}}`, `{{place}}`, `{{offer}}`, each shot's prompt and length kept. One recipe, many clients: fill the blanks per order, keep the structure. Never keep the reference's people, brand or footage.

## The buyer first

Before any hook: `node scripts/ads.mjs buyer <folder> --product "<what is sold>"` writes `buyer.md`: who buys (one real kind of person), their own words with where each was read (the client's reviews and calls, rivals' reviews, forums, comments), their pains, what they tried, their objections, and the **awareness stage** they are at. `node scripts/ads.mjs buyer --check <folder>/buyer.md` refuses a sheet with no stage, fewer than three sourced quotes, a quote with no source, or no pains, buyer or objections, and prints what the first seconds must do for that stage:

| Stage | The first seconds |
|---|---|
| unaware | a moment from their day they recognise; no product yet |
| problem | the problem in their words, then that an answer exists |
| solution | why the usual answers fail them, then the one thing that is different |
| product | proof (a number, a review, a before and after) and the top objection answered |
| most | the offer itself: price, deadline, button |

A cold audience is rarely past problem; people who visited the site or the lot are product or most. One ad, one stage. The hooks then come from the quotes and go into `ads.mjs bracket`.

## Ad copy that sells

- **Direct response, four steps:** research the buyer's own words, find the one mechanism (why this works when others did not), write the brief, then the copy. The hook names the buyer's problem in their words; the proof is specific (a number, a name, a date the client can back up).
- **Headlines and taglines:** short, concrete, one idea; a print or billboard line is read in two seconds.
- **Persuasion, honestly:** scarcity only when stock is really short, an anchor price only when it is the real earlier price, social proof only with real reviews. A bias used on a false fact is a false claim.
- **Two-layer lines** (a phrase that reads two ways) work on posters and hooks when the second meaning stays clean for the platform.
- **Ready formats** for the ad route: UGC talk to camera, before and after, unboxing, a problem in the first second, a comparison. Each keeps the rules in `guides/kits.md`.
- **Check the idea against what has been done:** name the three best-known ads with the same idea. If it is one of them, change the angle.

Every line goes through `humanize.mjs check`.

## A sales video that is watched to the end

A video of 2 to 12 minutes on a sales page (a VSL): `node scripts/script.mjs --method vsl --seconds 240` gives the beats and words. The rules that decide it: the first line says who it is for and who should leave; one new idea, shown once; real proof with a number, a name and a date, and leave to show it; the price said out loud; the strongest doubt said fairly; one step to take. In the edit: words on screen for every number and for the offer, a picture change at each beat, no music under the price, captions on because pages autoplay muted, and a first frame that reads as a still. Cut the first 30 seconds as its own ad. A guarantee, a deadline or a result that is not real is a false claim: leave it out.

## Pick the winner

- **Before posting:** `node scripts/ads.mjs bracket hooks.txt` pairs every hook (or script, or idea) with every other, each pair asked twice in both orders. A blind judge (a person, or a fresh chat that has not seen the project) writes A or B. `ads.mjs score <bracket.md>` counts a pair that flips with the order as a tie. A simulated panel of buyers is a sketch, never proof; `screen.mjs` with real viewers is the test.
- **Voices:** play two or three candidate voices on the same line to a listener who does not know which is which, and keep the one picked as most human.
- **After posting:** `node scripts/adspend.mjs compare --a 12/400 --b 17/410` says whether B really beat A (a 95% Newcombe range for the gap, honest at zero and on small counts) or how many more views it needs. It calls no winner on fewer than 10 clicks between the two or 30 views each. `audit` cuts an ad that spent with nothing to show before it says "too early", keeps a reused ad or ad group name in another campaign apart, and drops total and summary rows.

## One look across every shot

- **First frames on one sheet:** make every shot's first frame together in one 4x3 grid picture, then slice it, so they share one light, grade and face. Check each slice against the reference before any clip (the reel gates).
- **Tape and film finishes:** VHS, CRT and film-fault looks for a code film, from `grade.mjs` and the editing styles (`find.mjs vhs`).

## A real face or voice, or a swapped product

Swapping the person, outfit or product in an existing video while keeping its shots and timing: first `node scripts/ads.mjs swap <project> --person "<name>" [--uses face|voice|both] [--client "<client>"] [--on <platform>]`. Only a table with a header row under a `## People and voices` heading counts (never a table under another heading, a code block or a comment), and only the row whose name is exactly that person. Every Consent column that applies to the use (`Consent (voice)` for a voice, a plain `Consent` for both) must read yes through the shared strict reader (`readAnswer` in `lora.mjs`, the same one the LoRA, face, voice and lipsync gates use), written like `yes, 2026-12-01`; a no in any of that person's cells wins. The Covers column (or Use, or Scope) must name ads, with no no-word, condition or date in it ("ads but no face", "ads pending", "until 2025" are all refused; dates belong in the Consent cell), nothing narrowing the yes to something else, and the client's name when `--client` is given. A Covers cell that names only the face (her face, photos) clears a face and never a voice, and the reverse (her voice, radio ads); "only on Instagram" clears an ad that runs there, with `--on instagram`. Without all of that, nothing is made. A stranger's or a famous person's face is never used. The ad is labelled as AI where the platform asks (`rights.mjs --disclose`). A swapped product must be the client's own, shown as it really is.

## Paid ads: read, plan, never run

- **Read the account:** the maker exports by ad and by day from Meta, Google or TikTok Ads. `node scripts/adspend.mjs audit export.csv [--min 1000]` (an ad is judged after `--min` views, 1000 unless given) says which ads to cut (spend with no result, or a result at over twice the account's cost), which are tired (clicks per view falling as the same people see it again), which to keep and which are too early to judge. It reads a file; it changes nothing.
- **Plan a campaign:** `node scripts/adspend.mjs plan --budget 300 --days 10 --goal calls --ads 3` writes a dry-run plan: one campaign, the daily cap, the check-in days, a thin budget flagged, finance wording flagged as Meta's credit category. The maker builds it in their own account and presses the button.
- **Running several ideas at once and funding the ones that win** is the same loop: plan small, audit, cut, put the money on the winner, all by the maker's hand.
- **Plug-ins that can act on an account** (a Meta, Google or TikTok Ads connector): opt-in only. Before each action say what it does and the amount, and act only on the maker's yes to that action. Never launch, raise a budget, or pause by itself. Reading reports through one is fine.
- **Rented GPUs** for open models are a spend: price per hour and the whole job first (`guides/local-ai.md`).

## Scheduling and other platforms

- `promote.mjs` writes the posting calendar. A self-hosted scheduler can hold the queue; Odysseus never posts and never connects one without the maker's yes.
- **LinkedIn:** text first, the video native (not a link), captions on, the first two lines carry the hook before "see more", a professional angle on the same story.
- **A Facebook Page:** reels and posts on the Page itself, a weekly plan of a few posts, the Page's own audience in its insights.
- **Threads:** read numbers from what the maker exports or pastes.

## Shop listings

`node scripts/adsets.mjs listing "<product>" --shop amazon|shopee|tiktok|etsy` plans the picture set, one job per picture (main, in use, the selling feature, size and box, problem solved, detail, comparison). `node scripts/adsets.mjs main <picture> --shop amazon` checks the main picture: a pure white edge, the product filling at least 85%, the size. Every picture starts from a real photo of the real product; a claim needs its proof or `[NEEDS FACT]`. Product on a model, flat-lay to worn: the AI route in `guides/ugc.md`, with the same product lock.

## Carousels

`node scripts/adsets.mjs carousel script.txt --brand <folder>` cuts a video's script into 1080x1350 cards: the hook as the cover, one point per card (at most 25 words), the call to act last, in the brand's colours. It writes `cards.html` (one section per card) and `cards.md`.

## App and software ads

- **A recorded demo of a web app:** a script (Playwright or the browser tools) drives the real app (sign up, make a project), the cursor is drawn larger, and the edit zooms to each click and back out. Use a test account the maker set up, never their own sign-in. The narration is written after the recording, timed to it.
- **A real page on a tilted 3D plane** with depth of field, or an exploded layer view of one component: capture the real page, then move it in Blender or a code film (`guides/code-film.md`). Rebuilding the app's screens as sharp animated beats (typing, hovers, the pointer) beats a blurry screen recording for a launch film. A real screen is never generated (`guides/ugc.md`, "A real screen, never a generated one").
- **Screenshots in a phone:** `node scripts/adsets.mjs phone <screenshot or screen recording>` sets the real capture in a flat drawn phone on a plain backdrop (`--size 1080x1350` for a feed ad), keeps its shape and refuses a wide or blown-up one. For a phone that turns in 3D, place the screenshot on a phone model in Blender (`guides/blender.md`), close-up, product-shot light.
- **Store pictures and previews:** `node scripts/adsets.mjs store <files>` says which App Store or Google Play slot each file fits. A screenshot set reads left to right as one panorama when the background runs across them.
- **A launch film from a repo or website:** read its README or home page for the three things it does, then script it like any ad.
- **A hardware or CAD product:** export the model to a format Blender opens (glTF or OBJ from the CAD tool) and light it as a product shot; a circuit board renders from its design file the same way.
- **"How it was built":** the final film side by side with its drafts, as a portfolio piece for Fiverr.
- **Small animated icons and UI motion:** pick each move from the motion styles (`find.mjs ui motion`), with one gesture per icon.

## Getting found

- **Search and AI answers:** a page per video with a plain description and a transcript, the facts stated with their sources, so search and AI answers can cite it (`guides/publishing.md`).
- **The channel profile:** a bio that says who it is for and what they get, the links, the banner text.
- **Questions people ask** in a niche are ideas and promotion input (`niche.mjs`, `guides/idea.md`).
- **The maker's own product:** a landing page and email copy that use the same offer, buyer and proof as the ad; a launch plan for Odysseus itself sits with the project, not in a video.

## Testing Odysseus itself

A change to a guide or script is proved before it lands: the same tasks with and without it, judged blind, in both orders, with the pass rate, the tokens and a range on the gap (`adspend.mjs compare` does the sums for pass/fail counts). Hidden checks the agent cannot see keep it honest. The harness test (`tools/harness-test.mjs`) and `evals/` are where those cases live.

## Fewer tokens and safer tools

- Batch many connector calls (twenty status checks) in one script step instead of twenty turns.
- A hard token cap per stage agent, then a cheaper model or a stop; `tokens.mjs` shows where they go.
- Strip menus, ads and scripts from fetched pages before reading them; trim long logs and tool output.
- Keep the memory index short: past its load limit, lines are dropped without a word.
- Before installing any skill, plugin or mod, read what it can reach (files, network, commands); `toolbox.mjs` suggests from what is installed.

## Also found

- A frame-accurate review player with an A/B wipe and drawn notes, and team review with tasks: `review.mjs` sheets and `notes.mjs` serve one maker.
- A screenplay file (Fountain, FDX) brought into the breakdown: convert it to plain lines for `board.mjs`.
- Liquid simulation for pours and floods, and a brick-by-brick toy build, in Blender (`guides/blender.md`).
- A list of primary sources per subject for `facts.mjs` to suggest.

## Built from

dembrandt/dembrandt (MIT), Manavarya09/design-extract (MIT), byadityaraj/designmd (MIT), david-d2c2/motion-promo-reels (MIT), fendouai/ViralForge (Apache-2.0), iart-ai/ad-video-skills (MIT), RamsesAguirre777/facebook-ads-library-mcp (MIT), ScrapeAtlas/social-media-agent-skills (MIT), dansugc/reverse-engineer-marketing (MIT), dansugc/reverse-engineer-higgsfield (MIT), coleschaffer/copywritingskills-rmbc (MIT), coleschaffer/dtc-copywriting-skills (MIT), avectats7/copy-that-sells (MIT), MADEVAL/MindFluence (MIT), crawfordxx/xiaoma-durex-copywriter (idea only), LichAmnesia/awesome-ad-video-prompts (idea only), smixs/creative-director-skill (CC-BY-4.0), Jakeschincariol/arena-skill (MIT), DaoyuanLi2816/pairjudge (MIT), VapiAI/humanness-index (Apache-2.0), DarkWorldCoder/market-mirror (idea only, AGPL), tttg2010/tj-short (MIT), dmitrykurash/vhs-productions (MIT), riffkit/skill (MIT), AgriciDaniel/claude-ads (MIT), nowork-studio/notfair-plugin (MIT), thatrebeccarae/claude-marketing (MIT), logly/mureo (Apache-2.0), Ryze-AI-Adgent/marketing-engineering-skills (idea only), Yuzzyuk/marketing-os (MIT), adkit/ads-skills (MIT), kLOsk/adloop (MIT), fourteenwm/ppc-ai-skills (MIT), XuHo-IT/Content-Agent-Kit (MIT), AdsMCP/tiktok-ads-mcp-server (MIT), EfrainTorres/armavita-meta-ads-mcp (idea only, AGPL), itallstartedwithaidea/advertising-hub (MIT), ProjectDXAI/labrat (MIT), DataTalksClub/production-ai-agents-for-media-generation (MIT), gitroomhq/postiz-app (idea only, AGPL), pendpost/pendpost (MIT), trypostit/trypost (idea only, AGPL), Jakeschincariol/linkedin-agent-skill (MIT), avi691/linkedin-agent-skill (MIT), sergebulaev/facebook-skills (MIT), ridemountainpig/threads-analytics (idea only, AGPL), the six shop-listing skills and three carousel skills named in `scripts/adsets.mjs`, trunghaiy/appshot (MIT), zaferayan/store-screenshots-panorama-skill (MIT), and as ideas for the app and software section: Avijit07x/cursorcam, muayadjamal/flow-video-recorder, AlexAnsart/demo-studio, AnayDhawan/openvidstudio, Co-Messi/supercut, nirholas/LooK, pritamux/ui-perspective-shots, display-dev/product-film, diip3sh/exploded, 0xBreadguy/dolly, latent-spaces/brag, hridaya423/silkreel, chenpaner/Import-CAD-Model (GPL), blixvip/NullMotion, matinmonshizadeh/animation-handbook, SoraLabsOSS/skills; for getting found: mverab/eGEOagents, AgriciDaniel/all-profile, dancolta/subscope, coreyhaines31/marketingskills, AIDevGTM/gtm-cofounder; for testing and tokens: justinwetch/SkillEval, edonadei/caliper, sx4im/skillcheck, UiPath/coder_eval, adamentwistle/fable-skills, globalmpc/backendskills, DaizeDong/self-evolve, vitaliikapliuk/modelharness, ianarawjo/evalstats, dolev31/lasagna, janwilmake/agent-codemode, Kocoro-lab/Shannon, fkiene/llmtrim (MPL), alxsuv/pino, KKonstantinov/markdown-for-agents, alexknowshtml/claude-memory-health, karanb192/awesome-claude-code-mods, the911fund/skill-of-skills; also: ggarra13/mrv2, cgwire/kitsu (AGPL), wassermanproductions/scriptbreak, rlguy/Blender-FLIP-Fluids (GPL), siliconbag/lego-build, MLT-OSS/FirstData. The code in `ads.mjs`, `adspend.mjs` and `adsets.mjs` is our own.
