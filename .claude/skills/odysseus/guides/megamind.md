# Megamind: the brain's graph

Megamind is part of the brain (brain.sqlite, the same file). It starts empty and grows as Odysseus works. Every refused check, every watchdog note, every maker OK or redo, every fix, lesson, study and result becomes a node, linked to the project, the stage, the style, the tool and the check that caught it. The next brief already knows. It is pure code: no model, no tokens.

## What it learns, and when

| Moment | What goes in | When it reaches memory |
|---|---|---|
| A stage check refuses a hand-in (`agents.mjs gate`, `go`) | one fault per failing line, caught by `project.mjs stage <stage>` | in the tray until the watchdog's yes |
| The stage passes later | a fix: the pass note, or "passed on rerun" | in the tray until the yes |
| The watchdog review refuses | its lines as faults; the checks it ran as "used" | in the tray until the yes |
| The watchdog sends a stage back (`verdict --back`) | each reason as a fault | at once (the watchdog's own finding) |
| A broken promise | "promised X, made Y" as a promise fault | at once |
| The maker's OK or redo (`gate --approve`, `--redo`) | taste, linked to the stage | OK: at once, and it commits the tray; redo: in the tray |
| The delivery gate (`megamind.mjs ingest <video>.audit.json --project <name>`) | each unplanned line as a fault at deliver | at once |
| `loop.mjs result` | a result node with the call it printed, linked to the project and its style | at once |
| `brain.mjs match`, `brain.mjs lesson` | the study and the styles it matched; the lesson and the fault it most likely came from | at once |

**The watchdog guards memory.** The tray (`node scripts/megamind.mjs tray`) holds what a stage learned until the watchdog says yes. Recall never reads the tray, so a lesson from work that was then thrown out never reaches a brief. A send-back keeps the tray waiting.

## The promise check

Every watchdog review checks that what was chosen is what was made. A mismatch goes back as "promised X, made Y" and is stored as a fault.

- A pick changed after it was made (`project.mjs pick look watercolor` over film noir) is a suggestion until the maker says yes: `project.mjs pick look watercolor <folder> --yes`.
- The story method: open-close needs the [OPEN] and [CLOSE] chain in script.txt and `script.mjs --check script.txt --story` to pass.
- The style picked is the slug on the brief's Look line.
- The voice picked is named in sound/.
- At finish and package: the length and shape in project.json, and an adopted study passes `brain.mjs compare`.
- A promise no code can check is listed UNCHECKED, never passed.

## Every brief remembers

`agents.mjs brief` ends with "Megamind remembers": up to 12 lines on what went wrong before at this stage, with this style or voice, each with its fix, the check that catches it and where it came from. Recall starts from 1 to 3 nodes (the stage, the project, the style, the best word matches), walks two steps and keeps to about 1500 tokens. Old faults, fixes and taste fade with a 30-day half-life unless they come back; approved lessons never fade. When nothing is known it says so in one line. `wake.mjs` prints one Megamind line.

## The quality ladder

A finished film (package approved, or its delivery gate ingested) is scored: 100, less 8 per unplanned delivery fault, 10 per maker redo, 4 per watchdog send-back, 3 per check refusal. A fault seen on an earlier project costs double. The rung is the average of the last 3 films, in tenths: 0 to 9 is 240p, then 480p, 720p, 1080p, 2K, 4K, 8K, 16K, IMAX, and 90 to 100 is Sphere. `node scripts/megamind.mjs ladder` shows the rung, the trend of the last 10, what cost the most on the last film, the top 3 faults that keep coming back, and how many recalled faults it avoided.

## Commands

`node scripts/megamind.mjs` with:

- `status`, `recall <words> [--stage s] [--project p] [--style x]`, `ladder`, `tray`
- `fault "text" --project p --stage s [--check c]`, `fix <fault> "what fixed it"`, `link <kind:key> <rel> <kind:key>`, `alias "other name" <node>`
- `ingest <video>.audit.json --project <name>`
- `health` (dangling links, self-loops, missing nodes, and a guard if the graph shrank), `path <a> <b>`, `explain <node>`
- `rate <node> useful|dead_end|corrected ["correction"]`, then `reflect` writes MEGAMIND-LESSONS.md in the brain folder: preferred (useful twice, never a dead end), contested (rated both ways), dead ends, corrections, repeat faults. Every brief reads it.
- `report`: the most connected nodes, surprising links, which styles, tools and checks go with the best films, faults with no fix.
- `graph [out.html]`: one self-contained page (nothing fetched), coloured by kind, with a search box. Above 2000 nodes it starts as one bubble per kind; click to open.
- `test`: the self-test, on a throwaway brain.

## What the maker decided, when it changed

`node scripts/brain.mjs note decision "The narrator is the storyteller" --about narrator --quote "no, the storyteller"` keeps the decision and their exact words. A later decision or fact with the same `--about` replaces it: `recall` gives the newest and says what it was before, and says to ask when it changed often in two days. A note or an approved lesson that names a script is marked "check first" once that script has changed.

## How links are known

Every link says how it is known: seen (1.0), inferred (0.95 to 0.55) or unsure (0.1 to 0.3), and its source. Ids are the kind plus a normalised key (numbers, times and paths taken out of faults, so "jitter at 12.3 s" and "jitter at 40 s" are one fault); `alias` teaches two names. A newer fix supersedes an older one, which stays as history. Nothing private goes in: emails and file paths are taken out of every label.

**For Obsidian:** `megamind.mjs export --canvas [file]` writes the graph as a JSON Canvas: a column per kind (faults, fixes, lessons, styles, tools), most-seen first, each link named by its relation. Idea from [kepano/obsidian-skills](https://github.com/kepano/obsidian-skills) (MIT).

## One brain on two machines

Every app on one computer already shares the brain: it is one folder (`~/.odysseus`, or `ODYSSEUS_BRAIN`), read by the same scripts in Claude Code, Codex or OpenCode, and by any app through the connector (`brain_recall`, `brain_note`, guides/mcp.md). Between two computers it is carried:

    node scripts/brain.mjs pack my-brain.sqlite         on the first machine
    node scripts/brain.mjs merge my-brain.sqlite        on the second: counts what would come in
    node scripts/brain.mjs merge my-brain.sqlite --yes

Nothing is doubled or deleted, so it can run both ways, as often as you like. A lesson approved on one side is approved on the other; decided differently on both, the newer decision stays and both are said. The brain as it was is kept in `backups/` first. Never put the live brain in a synced folder (OneDrive, Dropbox): two machines writing one database breaks it. The file holds private notes: carry it, never post it.
