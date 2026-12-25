# The departments: everyone behind the 29 agents, in both modes

A film's credits run to thousands of names because every one of them stops a fault the others would not see: the boom operator hears the fridge, the script supervisor sees the hammer that changed hands, the focus puller sees the soft eye. Odysseus has 29 agents, but each agent is a department head, and the department is the whole team. `scripts/departments.json` lists every role under every agent, what it does and which sin it exists to catch. The agent carries all of them.

<!-- contents -->
**Contents:** How an agent carries its department · Three levels, and nothing moves until the tree is closed · Every award has a head · Every credit on a crew list · Two modes, one crew · Evidence on every Done line · The 28th agent: the early-screening critic · The producers and the ghost director · Load balancing · Why the sheet, and not a longer checklist · Adding a role
<!-- /contents -->

## How an agent carries its department

1. The brief (`agents.mjs brief <stage>`) lists every role of the department with its duty.
2. The agent makes the department sheet: `node scripts/agents.mjs department <stage> <folder>` writes `departments/<stage>.md`, one block per role with a `Done:` line.
3. Before handing in, it fills every `Done:` line with what was done (a file, a number, a timecode) or `not needed: <why>` (one line; a real reason, not "small video").
4. The watchdog's review reads the sheet. A missing sheet or a blank `Done:` is a refusal: the hand-in goes back.

Some roles name the greats of their craft: the sheet and the brief add "Borrow a method: crew.mjs --<kind> list" under them (editor, cinematographer, writer, production designer, set decorator, costume designer, hair and make-up, sound designer, re-recording mixer, composer, colourist, stunt and physics, VFX and special effects supervisors, second unit director, casting director, producer). `node scripts/crew.mjs list` shows every kind. A card is a method to borrow (Murch's rule of six for a cut, Rydstrom's drop to near-silence), never a shot, design or line to copy.

Nobody is skipped in silence. A role on a job it is not needed for is marked so, by name, and the watchdog can see the reason.

## Three levels, and nothing moves until the tree is closed

Every award exists because its craft decides whether a film works, so every craft has a head. A head is an agent. Under the head are its roles (sub-agents), and under every role are its tasks (sub-sub-agents). Each level reports up in a loop:

1. **Tasks** do the work in order: gather, do, measure, audit. Each closes with evidence (a file, a number, a timecode) or "not needed: why".
2. **Review** is each role's last task. It is the report to the head, and it is refused if any task under it is still open.
3. **The head** closes when every role's review has closed.
4. **The stage** passes only when its own head and every craft it hosts have closed. `agents.mjs tree <stage> <folder>` exits 2 until then, and the watchdog refuses the stage on it.

Some roles carry their own tasks. Sound is split into design, Foley, mixing and mastering: gather sounds, spot, insert, layer and shape, check, then review; balance, carve the voice's pocket, pan, check; master to the platform, measure, listen three ways. Every other role gets the standard five.

```
node scripts/agents.mjs department <stage or craft> <folder>   the sheet: every role, every task, a Done line on each
node scripts/agents.mjs tree <stage or craft> <folder>         what is still open, and anything reported out of order
```

## Every award has a head

The 29 agents, plus craft agents that work inside a host stage. A craft agent is listed only when the film needs it, judged from the script, the cast and the pins (a song only when there is one). A craft that does not apply closes its tasks with "not needed: why".

| Award | Head | Where |
|---|---|---|
| Best Picture; category rules (animated, documentary, international, live action, short or feature) | producer (purpose), with a category-rules role | purpose |
| Best Director; the cinematic designer (the overall feel) | **director** (craft) | inside board |
| Outstanding Series | **showrunner** (craft), only on a series: the vision across every episode, the season plan | inside script |
| The safety of everyone on set, before any award | **safety** officer (craft), on every real shoot: safety coordinator, set medic, intimacy coordinator, children and animals | inside schedule |
| Best Actor, Actress, Supporting Actor, Supporting Actress; Best Ensemble (SAG) | **performance** director (craft), with lead, supporting, ensemble, voice and animation-acting roles | inside make |
| Best Original and Adapted Screenplay | writer (script), with an adaptation writer | script |
| Best Casting | casting director (crew) | crew |
| Best Stunt Design (from 2028) | **stunts** coordinator (craft) | inside board |
| Best Choreography | **choreography** (craft) | inside board |
| Best Cinematography | cinematographer (camera) and gaffer (light) | camera, light |
| Best Film Editing | editor | edit |
| Best Production Design | art director and production designer (look) | look |
| Best Costume Design | **costume** designer (craft) | inside look |
| Best Makeup and Hairstyling | **makeup** and hair designer (craft) | inside look |
| Best Sound | sound designer, with design, Foley, mixing and mastering | sound |
| Best Voice-Over and Motion Capture | **voice** director (craft): how every line is said, its sync, captured performances | inside sound |
| Best Original Score; Best Soundtrack and Music Supervision | **score**: composer, music editor, music supervisor (every track fits its scene and is licensed) | inside sound |
| Best Original Song | **song** writer (craft), only when there is a song | inside sound |
| Best Visual Effects | **vfx** supervisor (craft): plan, composite, simulation | inside make |
| Best Poster and Trailer | packager: the thumbnail is the poster, plus the trailer or teaser | package |
| Best Title Design | publisher: the release kit (title, description, tags, title and end cards) | publish |
| Scientific and Technical Awards | planner: the tools and the pipeline | plan |
| Jean Hersholt Humanitarian Award | rights clearer: consent, people first | rights |
| Irving G. Thalberg Award | archivist: a body of work, kept | archive |
| The Academy's yes | watchdog, and the critic's second opinion | every stage |

## Every credit on a crew list

Every job on a film's crew list is a role here, under its usual name or in the brackets beside it (`agents.mjs list` prints them all). The check `tools/evals.mjs` fails if one goes missing.

- **On set only.** The jobs of a real shoot (production sound mixer, boom operator, grips, electricians, clapper loader, DIT, drone operator, construction, transport, catering, assistants) sit in the film-set stages: finance, crew, locations, schedule, deliver. A drawn or AI film never opens those sheets.
- **Short sheets for support jobs.** A support role has two tasks, the work and its review, not five.
- **Two that became heads.** The showrunner, because on a series nobody else answers for more than one film. The safety officer, because safety cannot report to the people it may have to stop: a risk with no answer is a scene that is not filmed, whatever the day costs.

## Two modes, one crew

Odysseus has two modes (SKILL.md, "Routes by job"). The question is decided at the start, from the maker's words or asked once:

**Light mode** ("quick", "free", "just make it", a first-time maker's first video). The whole crew is on sabbatical except the skeleton crew: the roles marked `light: true` in departments.json, which are the department heads themselves (one per stage) and, on the watchdog's side, the executive and the sin counter. There is no road and no stage sheet: `light.mjs` makes the film in one pass, and the sin counter still watches the delivered file every frame (`framegate.mjs audit`, `frames.mjs`, `cues.mjs`). A skip or a flash is refused even in light mode; everything else is reported for the maker to see, with the offer of full mode.

**Full mode** (every other job: a named audience, money, actors, a character, a series, a client, a long form, or the words "best quality", "no errors", "film"). Everyone is present and caffeinated: every role of every department on the road, the sheets filled, the watchdog reviewing every hand-in with every check, the cinema on every cut and export, the second opinion on the cut, the finish and the package, the continuity ledger, the dailies, the cold read, the line direction, the render estimate, the build records.

Which mode, decided without a pop-up when the words say it:

| The maker says or the job is | Mode |
|---|---|
| "quick", "free", "rough", "draft", "just make it", "light mode", a first video from a first-time maker | light |
| a client, money in or out, real people filmed, a face or character that must stay the same, a series, a long form, "best", "no errors", "film quality", "full mode" | full |
| nothing that says either | ask once, as the first question of the intake: "Light (free, minutes, one pass, the sin counter on the final file) or full (every department, every check, the watchdog on every stage)?" A maker who says nothing about speed gets full. |

The rules that never bend in either mode: the frame audit on the delivered file, the price before every spend, the maker posts, nothing fabricated.

## Evidence on every Done line

A Done line is a claim, and the watchdog refuses a claim with nothing behind it. "Done: checked" is blank with extra words. A Done line that passes names what shows the duty was done: the file (`board/continuity.md`), the number (`14 clips audited, 0 flagged`) or the timecode (`the held title at 0:00 is meant`), or it says "not needed: <why>" (the Foley role on a film with no sound effects). The rule is the same one the maker lives by: a result they can open, not a word they must trust.

## The 28th agent: the early-screening critic

After the studio executive and before the maker sits the critic. It has read nothing of the project but the brief the watchdog writes (`watchdog/<stage>-second.md`): the film, a frame sheet, and the questions a working critic answers for the viewer, with stars and timecodes. Its department is two roles, the critic and the audience stand-in, and it never fixes the work. `critic.mjs run` hands the brief to another model (Codex or Claude on this machine), so the second opinion is provably another pair of eyes; on a machine with neither it goes to a person. In light mode the critic is on sabbatical with the rest; in full mode no cut, finish or package reaches the maker without its signed verdict.

## The producers and the ghost director

Three producers watch the job, not one stage of it. `node scripts/oversee.mjs <project>` prints a line from each, and every `agents.mjs go` runs it:

- **Executive producer** (purpose): the whole job. Which stages hold, which do not, which were forced through, and who has to step in.
- **Line producer** (plan on every project; finance on a shoot): the money and time. Spend against the cap, a missing cap, a cap nearly used.
- **Co-producer** (purpose): the hand-overs. Open notes and hand-ins still waiting for their review.

**The ghost director** is the 29th agent, and most films never meet it. Every time a stage is sent back, by the watchdog or the maker, it is written down with the reason. The second time on the same stage, the director has lost the thread or is not getting the best out of it, so the next try goes to fresh eyes first:

1. `agents.mjs go` says the ghost director steps in, and the stage cannot be handed in until it has. The maker can call it at any time: `oversee.mjs call <stage> <project> "why"`.
2. `agents.mjs brief ghost <stage> <project>` gives it the vision, every send-back note and the work. It fills `ghost/<stage>.md`: what drifted, what stays, at most five orders, and how to tell it is fixed. It never does the work and never starts the film again.
3. `oversee.mjs close <stage> <project>` refuses a blank line or a sixth order, then puts the orders in the stage's own brief. The stage's agent carries them out and the watchdog reviews the result as always.
4. Sent back twice more after that: the maker decides, in plain words, whether to change the plan, drop it or go on (`oversee.mjs decide`). Nothing goes round a fifth time unseen.

A check that fails on its own does not count as a send-back: the ghost is for work that passes its checks and still is not good enough.

The **second unit director** (camera) is a different job: it makes the scenes the director hands over by name (action, inserts, cutaways, places), matched to the main unit.

## Load balancing

Odysseus holds more than any one agent can read. `node scripts/load.mjs` shows what each agent carries, and `tools/evals.mjs` fails when one is over a line:

- **Reading.** A guide over 3,000 words is never read whole: `agents.mjs brief` gives a map of its sections with their line numbers, and the agent opens the ones this film needs, always including the checks. No section is over 3,000 words.
- **Filling in.** No department sheet is over 40 lines. A new role that would push one over goes to a craft of its own, or gets two tasks.
- **The core.** `SKILL.md` stays under 8,500 words, because every chat loads it. Detail goes in `parts/` and `guides/`.

## Why the sheet, and not a longer checklist

A checklist is read once and forgotten. A sheet with a blank the watchdog refuses is a gate: the role either did its job or wrote why it had none. The eight-hour render of a broken film happened because nobody was the render supervisor; now someone is, on every project, and the watchdog asks them by name.

## Adding a role

A fault that reaches the maker and that no role catches is a missing role. Add it to departments.json under the stage that should have caught it, with the sin it catches (`guides/faults.md` lists the sins), and it is in every brief from then on.
