# Long runs: leases, the guarded heartbeat and the recovery card

A project or a standing loop can outlive the chat that started it: a second chat opens on the same folder, a scheduler wakes the road at night, a chat closes halfway through a stage. Three small guards keep that safe and cheap. All three live in plain files in the folder, in `scripts/guard.mjs`; nothing is installed, nothing is sent anywhere.

The ideas come from LoopX (github.com/loopx-project/loopx, Apache-2.0 licence): a claim with a lease before work starts, a heartbeat that asks "should this run at all?" before it spends anything, and a short first-read state a fresh session resumes from. Written here in our own words; none of its code or text is included, and Odysseus never installs or calls it.

## Leases: one worker per stage

Before an agent works a stage, `agents.mjs brief <stage>` takes a lease: `<project>/.leases/<stage>.json` with the holder, when it started, when it expires (2 hours), the process and the machine. A loop run takes `.leases/loop-<name>.json` for the length of the run (30 minutes at most).

| When | What happens |
|---|---|
| Nobody holds it | Taken. |
| The same chat asks again | Renewed. |
| Another chat holds it, still live | Refused, exit 2, with who holds it and until when. `agents.mjs go` prints the same as a `wait` line. |
| It expired | Taken over; the takeover is written to `.leases/log.txt`. |
| The stage is handed in, approved or sent back (`agents.mjs gate`) | Given back. A loop gives its lease back when its run ends. |

Chats are told apart by `--holder`, then `ODYSSEUS_HOLDER`, then the chat's session id, then user@machine. Two chats on one machine with none of these look like one chat: give each its own `ODYSSEUS_HOLDER` when that matters.

```sh
node scripts/guard.mjs lease list <project>
node scripts/guard.mjs lease take <project> <name> [--ttl 2h] [--holder <id>]
node scripts/guard.mjs lease release <project> <name> [--force]   # --force only when the holder is surely gone
node scripts/guard.mjs split <project> make --items "shot01,shot02,..." --lanes 3 [--needs "shot05:shot04"]   # one stage shared out: a lease and a folder per lane
node scripts/guard.mjs lanes <project> make     # who holds each lane, what is handed in, what is left
node scripts/guard.mjs join <project> make      # refuses while a lane is held, a thing is missing or a file would be written over; then copies, deletes nothing
```

`--force` on a brief takes a live lease over; it is logged like any takeover. Use it only when the other chat is closed.

## The guarded heartbeat: work only when something changed

A wake from a scheduler or a fresh chat should cost nothing when there is nothing to do. Each guarded run stores a fingerprint of what it reads (text files by their words, other files by size and time; dot files, `card.md`, `progress.html` and the loop's own files are never inputs). The next run decides, in this order:

1. `--force`: run.
2. Another chat holds a stage: `skip: <who> is working <stage> until <time>`.
3. The maker owes an answer: `skip: waiting on the maker for <what>`.
4. The fingerprint is unchanged: `skip: nothing changed`.
5. Otherwise run, and store the new fingerprint after the run, so the run's own writes are not counted as news.

A skip prints one line and exits 0. Where it fires:

- **`agents.mjs go <project> --wake`**, the road as a heartbeat. The maker owes an answer when the last run stopped at a stop (their OK at Stop 1, Stop 2 or posting); their yes or no rewrites `project.json`, and the next wake runs. Plain `agents.mjs go` is never guarded: a maker who asks always gets the road.
- **`loops.mjs run` and `tick`.** A loop added with `--watch "results.json, notes.md"` is guarded: it runs only when a watched file changed and nothing of it is held for the maker (`loops.mjs clear` after the maker deals with it). Leave `--watch` off a loop that looks outward (a trend digest, a comment sweep): its news is not in the folder. Every loop, guarded or not, skips a job that is already held for the maker instead of holding it again.

A skip counts as the run for the cadence: the once-a-day floor of standing loops still holds.

## The recovery card: resume in one read

Every `agents.mjs go` rewrites `<project>/card.md`, and every loop run, report, pause or resume rewrites `<folder>/loops/<name>/card.md`. Under 15 lines:

- **Goal:** the idea in one sentence and who it is for (a loop: its goal or the first line of its job).
- **Done when:** every stage on the road approved, and how many so far (a closed loop: its goal; an open loop: never).
- **Last evidence:** the last check and what it said.
- **Next step:** who does what next, with the command.
- **Waiting on:** the maker for what, or nothing.
- **Lease:** who holds what until when, read live each time the card is shown.

**A safe moment to compact.** Right after a maker stop is approved, the stage, its gate and the next command are in the files, so the chat can be compacted or a fresh one started with nothing lost: `recap.mjs` puts the card back by itself when the chat starts again. In the middle of a stage is the wrong moment: what was tried and refused lives only in the chat. Idea from compact-adviser (kunchenguid, MIT).

`wake.mjs` prints each project's card before its next step, and the card of any loop that waits on the agent or the maker. `agents.mjs brief` prints the card above the task. `guard.mjs card <folder> [--loop <name>]` shows one. A fresh chat reads the card and goes on; it does not need the old chat.

## Points to go back to

Every hand-in and every "send it back" keeps the project as it was: its text, plans and boards whole, its pictures, sounds and clips by fingerprint (`scripts/snap.mjs`, in `.snaps/`).

    node scripts/snap.mjs list <project>
    node scripts/snap.mjs diff <project> 3
    node scripts/snap.mjs branch <project> 3 <new folder>

**diff** says what is new, changed and gone since that point, and for the script which lines were taken out and put in: read it out with any new version, so nothing the maker approved disappears without a word. **branch** opens the project as it was at that point in a new folder, to try another way from there; the project itself is never rolled back. A clip that is no longer there is named. `ODYSSEUS_SNAPS=off` turns it off.
