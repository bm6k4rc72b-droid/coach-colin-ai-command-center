# Standing loops

The content loop (`guides/loop.md`) makes one video after another and learns from each. A standing loop is smaller and runs by itself: a job the maker sets once for a channel or a project, which Odysseus runs on a cadence until the maker stops it or its goal is met. A weekly trend digest, a daily results check-in, a comment sweep every three days, "get this Short to 10k views". Everything lives in one file in that folder, `loops.json`, and in `scripts/loops.mjs`. There is no hosted service, no account and nothing to install.

The ideas come from loopany (superdesigndev/loopany-platform, MIT licence), written here in our own words: a loop with a kind, a cadence, cheap steps first, a role that may change the loop and one that may not, and guards that stop a broken loop.

## What a loop is

| Field | What it holds |
|---|---|
| name | lower-case words joined by dashes |
| kind | open (runs until paused: a digest, a check-in, a sweep) or closed (ends when its goal is met) |
| goal | a closed loop's finish line, in words; `--done "<pattern>"` finishes it by itself when a pre-stage output matches |
| cadence | `--every 7d` (also 1d, 2w, 12h) or `--cron "0 9 * * 1"` (minute, hour, day, month, weekday), read in the maker's timezone (`--tz`, default this machine's) |
| pre-stage | cheap steps that run first, each one of this skill's scripts (`--pre "loop.mjs due {folder} --json ; loop.mjs trend {folder}"`); `{folder}` is the loop's folder |
| nothing | a pattern in the pre-stage output that means nothing new (`--nothing`); the run stops there, cleanly |
| job | one of this skill's scripts (`--job`), or a brief the agent does (`--brief`) |
| state | what one run hands the next (`report --set views=8200`) |
| history | one line per run, the newest 60 kept |
| held | steps that would spend credits or post, waiting for the maker |

## Running it

```sh
node scripts/loops.mjs starters channels/strange-history        # three starter loops, offered as commands; makes nothing
node scripts/loops.mjs add channels/strange-history --starter results
node scripts/loops.mjs add channels/strange-history/videos/004-the-flood --name ten-k --kind closed --goal "10k views" --every 1d --brief "..."
node scripts/loops.mjs due .                                    # due, waiting, paused and held (wake runs this)
node scripts/loops.mjs run trend-digest --in channels/strange-history
node scripts/loops.mjs report trend-digest --in channels/strange-history --ok --note "saved 2 trends"
node scripts/loops.mjs list .
node scripts/loops.mjs pause ten-k --why "the maker is on holiday"   # also resume, finish (closed loops), clear (held steps dealt with)
node scripts/loops.mjs schedule .                               # the one line for a scheduler; installs nothing
```

`wake.mjs` runs `loops.mjs due` on the maker's folder at every first reply and stays silent when there are no loops. Run each DUE loop with the command it prints. Name every PAUSED loop and every HELD step to the maker in one line each.

## One run, step by step

1. **The pre-stage.** Its scripts run in order. They are cheap and give the same answer twice: is anything owed, any trend saved, any comment new.
2. **Nothing new is a clean stop.** When the nothing pattern matches, the run ends with one line in the history and no job. A loop never invents activity to look busy.
3. **A closed loop's goal.** When the done pattern matches, the loop finishes. The agent can also finish it (`loops.mjs finish <name> --note "how"`). An open loop cannot be finished, only paused.
4. **The job.** A script job runs at once. A brief job writes `loops/<name>/<time>.md` for the agent: the job, the rules, the state, the last runs and the pre-stage output. A failed pre-stage goes in as context, so the agent knows what broke before it starts. The agent does it once and records it with `loops.mjs report --ok`, `--nothing-new` or `--fail`. A loop with a brief waiting does not run again until that report.

## The two roles

- **Exec** does the job. It can save state and hold steps, never change the loop.
- **Evolve** (`loops.mjs evolve <name> --every 14d --brief "..."`) is the only pass that rewrites a loop's brief, job, pre-stage or cadence. When a change would spend credits or change what gets posted (a step that spends or posts, a brief that starts doing either), it needs the maker's yes and runs again with `--yes`. Every change goes in the history.

## The guards

- **Circuit breaker.** Three failures in a row (or `--max-fails N`) pause the loop, with the last error as the reason. Wake says so until the maker resumes it after a fix.
- **Cadence floor.** No loop runs more than once a day unless the maker set it at `add` with `--fast`. Evolve can never go faster than daily on its own. A cron line counts as faster than daily when it names more than one minute or hour.
- **Credits and posting are held.** A loop never spends a credit and never posts, schedules or uploads. A step that would (`spend.mjs --add`, anything with `--approve`, `--upload`, `--post` or `--yes`, `publish.mjs` beyond its plan and check, `critic.mjs run`) is not run. It is held and listed for the maker at the next wake, and `loops.mjs clear` empties the list once the maker has dealt with it. A brief job holds the same way: `report --hold "what, and why"`.
- **Only this skill's scripts run.** A pre-stage or script job naming anything else is refused at `add`. Anything outside the skill goes in a brief, where the agent's usual rules apply.
- **One run at a time, work only on news, a card to resume from.** Each run holds a lease (`.leases/loop-<name>.json`), so a second chat or scheduler is refused while it runs. A loop added with `--watch "<files>"` skips with one line when its watched files are unchanged or a step waits on the maker (`--force` runs anyway), and a held job is never held twice. Every run rewrites `loops/<name>/card.md`. See `guides/long-runs.md`.

## Starter loops

`loops.mjs starters <channel>` offers three. Add one only after the maker says yes.

| Starter | Cadence | What it does |
|---|---|---|
| trend digest | every 7 days | The trend scout (`parts/loop.md`, "Trend scout"): at most three fitting ideas, saved with `loop.mjs trend` |
| results check-in | every day | `loop.mjs due --json` first; nothing owed stops cleanly; otherwise the numbers are fetched with a connected stats tool and logged with `loop.mjs result`, and what no tool returns is held for the maker |
| comments sweep | every 3 days | New comments read with a read-only tool, sorted with `comments.mjs`, replies drafted and held, never posted |

## Running with no chat open

Loops run whenever a chat opens. To run them while no chat is open, the maker adds one line to a scheduler. `loops.mjs schedule <folder>` prints it for Windows Task Scheduler, cron and a Claude Code scheduled task. Odysseus prints these lines and never installs them. A scheduler calls `loops.mjs tick`, which runs every due loop once. Script jobs finish there and then. A brief job writes its brief and waits for the next chat, or for the Claude Code task, which can do the brief itself.

Say it to the maker in plain words, as in `guides/permissions.md`: what the line does (runs the loops once a day), what it can change (files in that folder only, never credits or posts), and how to undo it (delete the task, or the line in crontab).

## Writing a good loop

- One job per loop. A digest that also replies to comments is two loops.
- Put the cheap check in the pre-stage and give it a nothing pattern, so most runs cost no tokens.
- A brief says where its result goes (a file, a trend, a result) and what counts as nothing new.
- A closed loop needs a goal that can be checked: a number with a source, not "does well".
