# Starting a project

Part of the Odysseus skill. Commands are written from the skill's folder (the one with SKILL.md); when the shell starts elsewhere, give node the script's full path instead of cd. Read SKILL.md first: its rules always apply.

## 0. Start: what is it for?

**Ask first, every time.** Before making any video (and before any style, script, picture or credit), ask the intake questions, all in one go, with the host's question tool if it has one:

```sh
node scripts/project.mjs questions          # the questions, their options, and a link for each
node scripts/project.mjs questions --json   # the same, for a question tool
```

Eight short questions, one line each, so nobody is bored: what it is about; who it is for and what they should feel or do; where, how long and by when; what they already have; **what will make it better than the rest** (an angle only they have, a look nobody uses, deeper proof, a director's method); which paid tools they already have, if any (an image or video model, Fish Audio, ElevenLabs, an editor), and what it can spend (nothing is a fine answer: every stage can be done in code with free, open-source tools, and that is the default); whether it is true or made up, and what may go in it (**the rights policy**: copyright-free, meaning only their own work, CC0 and public domain, with CC BY too if they allow credit lines; or licensed, copyrighted material with a licence and proof: never assumed); and whether it is their first video and will earn money. Offer the options and always "you decide". Then run `node scripts/advise.mjs <project>` for the tools that way of making needs. Skip only a question the user already answered in their message. Do not guess the audience or the goal; they decide the style, the script and the direction.

**Read what the maker already wrote down.** If the folder (or a parent) has a shared marketing file from other skills, read it before asking: `.agents/product-marketing.md` (or `.claude/product-marketing.md`, `product-marketing-context.md`) for who it is for, the problem, the proof and the customer's own words, and `.agents/brand.md` or `.agents/design.md` for colours, type, logo and voice. Skip every intake question it answers, say in one line which file you used, and take its colours and type into the style's materials (`guides/no-slop.md`). **An ad for a shop or brand with no brand file:** draft one before anything else, `node scripts/brand.mjs draft <folder> --business "<what it does>" --name "<its name>"` (a starting palette, type pair, voice and avoid list for its trade), show it, change what the maker says, then `brand.mjs approve <folder>`. Every ad, thumbnail and end card then uses it.

**When someone is not sure what they want,** don't push them to pick: give them the link printed beside that question, plus the style gallery (https://shihaanhussain.github.io/odysseus/), the whole road (https://shihaanhussain.github.io/odysseus/lifecycle-guide/) and the worked examples (https://github.com/shihaanhussain/odysseus/tree/main/plugin/skills/odysseus/examples), then ask again. `project.mjs next` gives each stage's guide online too.

For a single picture or prompt (not a video), ask only what is missing: the subject, where it will be used (shape), and the look if they have one in mind.

**Never invent a date.** The post date is the maker's alone: if they have not said one, ask once, "when do you want to post?", and offer "as soon as it's good" as the plain answer. Never set, assume or default a date, even as a guess to confirm. YouTube, Shorts and social videos are planned in hours and days, not film weeks; a date goes in only with their own words (`--post 2027-01-18 --said "the 18th"`, or `--post soon`).

Then record the answers with `project.mjs new` (below) and walk them through `guides/lifecycle.md` stage by stage: idea, research, plan, rights, script, boards, look, camera, light, make, edit, sound, finish, test screening, package, publish, promote, measure, money, archive. Match the depth to them: a beginner gets the "first video" line of each stage, others the "getting good" or "pro" line. Skip stages they have already done. Not every project needs every stage: choose the road with `project.mjs road <folder>` (`guides/production.md`). A video made on a computer runs the core stages; film-set stages (finance, crew, locations, schedule, deliver) are added only when real people or places are filmed, outside money comes in, or it goes to cinemas, festivals or press.

Keep each video in a project folder so nothing is lost between stages:

```sh
node scripts/project.mjs new "The Boston molasses flood" --for shorts --seconds 30 --post 2027-01-15 --said "mid January, the 15th" --level first --who "history fans" --will "share the weird fact" --have "my voice" --edge "the 2016 Harvard study" --earns no --kind fact --rights copyright-free
node scripts/project.mjs status <folder>   # all 21 stages, done or not, read from the files themselves
node scripts/project.mjs next <folder>     # the next stage, the guide to read and the commands to run
node scripts/project.mjs done light <folder>   # for stages a file can't prove (light, edit, finish ...)
node scripts/project.mjs log <folder> --views 1200 --ctr 6.1 --retention 54 --note "hook too slow"
node scripts/project.mjs pick look film-noir <folder>   # remember a choice (look, hook, thumb, music, voice, director)
node scripts/project.mjs learn --in <folder of videos>  # the second brain: which picks beat your usual numbers
node scripts/agents.mjs go <folder>        # the whole road: every checked stage moves on, stops for the next agent, the two OKs and posting (--every: OK every stage)
```

`new` makes the folder (board, assets, make, edit, sound, out) with a brief, fact sheet, budget, ideas list and board script ready to fill in. `status` runs the checks (`brief.mjs`, `facts.mjs`, `camera.mjs`) to decide what is done. `examples/project-molasses/` is a first video taken from the questions to a logged result, every check passing (numbers invented and labelled): show it to beginners. `examples/project-launch/` is the real launch film taken through all 21 stages: show it to anyone who wants to see the whole road.

**The content loop** (read `guides/loop.md`): for a channel, not a single video, use `scripts/loop.mjs`. `channel` makes the channel folder and its formula, `next` makes each video with one test already picked, `publish` is the gate before posting (the maker posts, never the skill), `due` and `result` collect the 2, 7 and 28 day numbers, and `retention` turns drop-offs into script rules that `check` enforces. Repeat until `formula.md` says a winning formula is in place.

The second brain: record picks with `project.mjs pick` and results with `project.mjs log` on every video, and `project.mjs learn` turns them into hints and rules from the maker's own numbers; `new` and `next` show them where they matter. To run the stages as agents (one per stage, the maker approving each gate), use `agents.mjs` and read "Run it with agents" in `guides/lifecycle.md`.

## Rights, screening, money and archive

Four stages most makers skip, each with a guide and a tool:

```sh
node scripts/rights.mjs --sheet rights.md && node scripts/rights.mjs --check rights.md --money yes   # licences, proof, consent, labels (guides/rights.md)
node scripts/rights.mjs --disclose --for youtube          # the AI and paid-promotion labels for that platform
node scripts/screen.mjs --sheet screening.md --script script.txt   # 3-5 fresh viewers before publishing (guides/screening.md)
node scripts/screen.mjs --read screening.md --script script.txt    # the moments two or more viewers lost
node scripts/money.mjs --check --for youtube --subs 800 --hours 2500   # programmes, ad ranges, sponsor prices (guides/money.md)
node scripts/archive.mjs --pack <folder> && node scripts/archive.mjs --next <folder>   # keep, back up, reuse, next video (guides/archive.md)
```

Check rights at the plan stage and again the day before posting. Never invent screening viewers or earnings: they come from the maker.

## Rank the whole road

After step 0, rank the choices for every stage from SS (best fit) to F (avoid), and show the user the top of each list with its reason, so picking is easy:

```sh
node scripts/rank.mjs --idea "the user's idea" --for shorts --goal explain --face no --budget free --level first
```

Goals: explain, story, teach, sell, entertain, review, news, vlog. Say plainly that the ranks are a start from rules; the user's taste decides. Never recommend an F choice. Push for one original choice: a niche angle, a style mix, real effort. Read the "Originality wins" part of `guides/lifecycle.md`.
