# Fewer "allow?" prompts

A full video runs hundreds of small steps: measuring, rendering, mixing, saving. The app asks the maker before each one unless the maker allows that kind of step once. Most of the prompts come from the app, not from this skill, so only the maker can turn them off. This page is what to tell them, in plain words.

<!-- contents -->
**Contents:** What the agent does to keep prompts down · What the maker can do once (their choice, never the agent's) · The guard · Vetting a tool before you trust it
<!-- /contents -->

## What the agent does to keep prompts down

- One simple command per call, always starting the same way (`node`, `ffmpeg`, `ffprobe`). "Always allow" then has a chance to cover later commands that start that way (the app decides; when it offers only the exact text, the settings lines below are the real fix). A command with `cd`, `;`, `&&` or a pipe is approved only for that exact text, so the maker is asked again next time.
- Multi-step work goes inside this skill's scripts, so it is one command.
- In a browser, put a whole sequence (open, click, type, download) in one batch call.
- The line the maker reads under each prompt is one plain sentence: what it does, to what, and "(reads only)", "(changes files)" or "(uploads)". For example "Put the Alia and Scytale pictures side by side to compare them (makes one new picture)", never the command itself.
- Never ask the maker about a step that only reads or only writes inside the project folder; take the default and say so in one line.

## What the maker can do once (their choice, never the agent's)

Tell the maker, once, near the start of their first video:

> Making a video runs a lot of small steps, and the app may ask you to allow each one. To stop that, you can allow the safe kinds once. Type `/fewer-permission-prompts` in the message box, or add the lines below to your settings. You can undo it any time by deleting them.

Lines for `.claude/settings.json` in the maker's video folder (only that folder):

```json
{
  "permissions": {
    "allow": [
      "Bash(node *)",
      "Bash(ffmpeg *)",
      "Bash(ffprobe *)",
      "Read",
      "Edit",
      "Write"
    ]
  }
}
```

Say plainly what this allows: the agent can then run Node scripts and ffmpeg and change files in that folder without asking. Node can run any code, so only add it in a folder the maker trusts. Spending credits, posting and sending messages still ask every time.

In OpenCode the same kinds are allowed in its own permission settings (`opencode.json`, see https://opencode.ai/docs/permissions): shell commands starting with `node`, `ffmpeg` and `ffprobe`, and edits in that folder. The same rule holds: the maker adds them, never the agent.

In a browser extension, "always allow on this site" for the one image or video site the maker uses removes most browser prompts.

The agent never adds these rules itself: the maker types or pastes them.

## The guard

The plugin ships one hook (`plugin/hooks/hooks.json`): before each shell command, each file read and each connector tool, `scripts/toolguard.mjs` checks five of Odysseus's rules, so they hold even when the agent forgets them. It never blocks on its own; when a rule would be broken, Claude Code asks the maker, with the reason.

- **Posting:** publishing, posting, uploading or replying in public through any connector. Odysseus never posts; the maker does.
- **Spending:** a tool that makes something and may cost money or credits, with no `spend.mjs <project> --check <amount>` passed in the last ten minutes in this chat, for the project this chat is working in (a check from another chat or for another project does not count). Say the price, run the check, then make the call. Quotes, estimates, prices and lists pass.
- **Deleting, how it decides:** a command that holds a delete word anywhere (`rm`, `del`, `erase`, `rd`, `rmdir`, `ri`, `Remove-Item`, `unlink`, `shred`, `rimraf`, `Clear-Content`, `find -delete`, `rsync --delete`, `robocopy /mir`, `os.remove`, `rmSync` and the like) stays quiet only when the guard can read every target and each one is a single file inside the project (with no Odysseus project, inside the open folder). Everything else asks: a folder, a wildcard, a variable, names from a pipe, the temp folder, a `cd` in the same command, a delete inside another shell or program (`bash -c`, `ssh`, `node -e`), a form it does not know. So name each file by its path, in a command of its own. The word is read as text, and stays quiet, in a command that only reads or prints (`echo`, `grep`, `git commit -m`), unless that text is handed to a shell. Taking a package out (`npm rm`) passes. A force push, `git reset --hard`, `git clean -f` and the like ask too. It asks; it never blocks for good.
- **Keys going out, how it decides:** in a shell command or a connector call, a value counts as a key when it has a known start (`sk-`, `ghp_`, `AKIA`, a private key, a password in a link), or when the name beside it holds key, token, secret, password, pat, auth or bearer (any case, any separator: `FISH_API_KEY=`, `fal_key:`, `--token`, `?key=`, `setx`, `"name": "X_KEY", "value": ...`) and it looks random: 16 or more characters with letters and digits, and not words, a path, a date, a version, an address or a placeholder. The ask shows the kind and a masked value, never the key. A key read from an environment variable passes, and so do names of a place, an order or a file (`pageToken`, `next_token`, `sortKey`, `cacheKey`, `fileKey`) and, in a connector call, a signed media link. One finder (`scripts/keyfind.js`) serves the guard, `upkeep.mjs leaks` and `--redact`, `tokens.mjs trace` and `vet.mjs --lock`. **Not seen:** a key with no such name beside it and no known start (`echo 9f8e...`, `curl -u name:key`, `mysql -p`, a name such as `credential`), one shorter than 16 characters or with no digit in it, one made of plain words, one written in pieces or encoded, and a key inside a file the command reads or sends.
- **The maker's own rules:** `node scripts/toolguard.mjs --rule "words" --why "reason"` adds a rule to the brain (`guard-rules.json`): a call that holds every word asks, with the reason. `--rules` lists them, `--unrule <n>` drops one. Only the maker adds a rule; a rejected action becomes one this way, so it is asked about before it runs next time.
- **Outside the project:** inside an Odysseus project, a delete or a move of something outside its folder. The temp folder (unless the project itself sits in it), an `Old` folder and the folders in `ODYSSEUS_GUARD_FOLDERS` pass. It reads inside loops, `if`, brackets, pipes (`xargs`, `| Remove-Item`), `find -delete` and `-exec`, `$( )`, `bash -c` and `powershell -Command`. When the place cannot be known (a variable set elsewhere, names read from a file), it asks. For a delete, the temp and `Old` folders ask too (see Deleting); list a folder in `ODYSSEUS_GUARD_FOLDERS` to let single files in it go. **Not seen, for deletes and moves:** what a program or a script file does when the command itself holds no delete word (`node clean.mjs`, `make clean`, a `.sh` or `.ps1`), an encoded command, a delete word put together from pieces while it runs, a file written over (`>`, `cp`, `mv` onto it), a delete inside a connector, and a move handed to another program, `wsl`, `docker` or `ssh`. It is a reminder, not a wall: keep the app's own permission prompts on.
- **What a delete takes:** the ask says how many files, how big and how new, and the command that keeps a checked copy first (`node scripts/toolguard.mjs --keep <path>`, into the `Old` folder beside it; it deletes nothing). For a git reset or clean it says how many changed and untracked files would go.
- **Private words:** `node scripts/toolguard.mjs --private "<a name, an address>"` makes the guard ask before a connector call, a web search or a command such as curl carries it out (`--but "gmail"` lets one tool have it; `--private-list` shows them masked). An email, a phone number or the home folder's path in a web search asks too.
- **Installing:** `npm install <name>`, `pip install`, `winget install`, `npx -y`, a piped install and the like. Nothing is installed without the maker's yes: say what it is, its licence and its size first. A name one or two letters from a well-known package (`remotoin` for `remotion`) is called out, since look-alike packages are made to be mistyped; `npx`, `bunx` or `pnpx` with such a name asks even with no `-y` (any other `npx <name>` with no `-y` is not checked). A project's own `npm install` or `npm ci` passes.
- **Key files:** `.env`, an SSH private key, cloud credentials, `.netrc`, `.npmrc`, read by a command or by the Read tool. Keys stay out of the chat and its log; a script reads the key from an environment variable. `.env.example` passes, and so do a word searched for (`ls -a | grep .env`) and a copy that lands in the file (`cp .env.example .env`).
- **Off:** set `ODYSSEUS_GUARD=off` for a session that needs it off. A guard that cannot read its input lets the tool run, so a fault never stops work.
- **Test it on your own history:** `node scripts/toolguard.mjs --replay commands.txt` (one command a line) lists what it would have asked about. A safe command on the list is a false alarm, a harmful one missing is a miss: both are worth reporting.
- The hook works in Claude Code. In other hosts the same rules stay in the stage briefs and in `spend.mjs`.

The plugin ships two more hooks, both read only and silent when they have nothing to say:

- **Harvest, at the end of each reply** (`scripts/harvest.mjs`), off until the maker sets `ODYSSEUS_HARVEST=on`, because it saves their own words: in a chat that worked on Odysseus, the maker's corrections and decisions ("no, slower", "use the Fish voice, not Kokoro") become proposed lessons. Nothing is used until the maker says yes, and only they can read the lines: `brain.mjs status` shows them in a terminal the maker types in, and gives an assistant only a count. Only the new part of the chat log is read; nothing leaves the machine. `node scripts/harvest.mjs <session.jsonl>` lists them by hand, for a log the maker names. `node scripts/harvest.mjs repeats <folder of chat logs> [--projects <folder of videos>]` counts what was said in two chats or more, the scripts run in the same order again and again, and the stage sent back in video after video; it reads only the folder the maker names, masks keys and personal details, and proposes only with `--propose`.
- **Recap, when a chat starts, and again after it is compacted** (`scripts/recap.mjs`): inside an Odysseus project folder, the stage and the next command come back into the chat from the project files. `ODYSSEUS_RECAP=off` turns it off.

Two more save a missed check and a needless reply:

- **Write gate, after a project file is written** (`scripts/writegate.mjs`): the quick check that belongs to that file runs by itself (the script, the pins, the continuity ledger, the voice direction, the fact sheet, the video prompts, a code film), and what it refuses goes straight back to the agent. It stops nothing; the hand-in runs the same checks. `--list` shows which file gets which. `ODYSSEUS_WRITEGATE=off` turns it off.
- **Quick words, when a message is sent** (`scripts/quick.mjs`): a message that is only "ody status", "ody next", "ody notes", "ody spend", "ody tokens" or "ody render" is answered by the script on this computer, with no model reply and no tokens. "ody commands" lists them. Anything else goes to the model untouched. `ODYSSEUS_QUICK=off` turns it off.

**A status line, if the maker wants one:** `node scripts/hud.mjs setup` prints the line to add to Claude Code's settings (project, stage, render progress, tokens so far, the plan's limits, and how long the chat's prompt cache still lives: a reply after that re-sends the whole chat at full price). It changes nothing: adding it is the maker's choice.

Built from: [thedotmack/claude-mem](https://github.com/thedotmack/claude-mem) (Apache-2.0) and [zhayujie/CowAgent](https://github.com/zhayujie/CowAgent) (MIT) for the harvest; [OthmanAdi/planning-with-files](https://github.com/OthmanAdi/planning-with-files) (MIT) for the recap; [jarrodwatts/claude-hud](https://github.com/jarrodwatts/claude-hud) (MIT) for the status line.

Built from: [garrytan/gstack](https://github.com/garrytan/gstack) (MIT), a hook that asks before destructive commands, measured on real past commands; [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official), hooks shipped inside a plugin.

## Vetting a tool before you trust it

A skill, plugin, hook or MCP server runs with the maker's files and keys. Before Odysseus recommends or installs one:

1. **The never-use list.** `node scripts/vet.mjs <owner/name or link>` refuses a repo on `scripts/never.json` and says why: leaked system prompts, proxies that share or disguise consumer logins, a relay that sees every prompt and key, attack playbooks, and tools that strip AI labels. `toolbox.mjs tip` checks the same list. `node scripts/vet.mjs --list` shows it. A repo goes on with its reason and comes off only with the owner's yes.
2. **The scan.** Download it (with the maker's yes) into its own empty folder, then `node scripts/vet.mjs <that folder>`. It reads every text file and runs nothing. High: a piped install (`curl … | sh`), reading SSH or cloud keys or browser cookies, code that rewrites agent settings, hidden code that is decoded and run, text aimed at AI agents, turning permission prompts off. Medium: sending data out, wide deletes, telemetry, no sandbox, long encoded blobs. Low: reading environment variables. A high finding means do not install until every line has a good reason; the maker hears what the tool can touch either way.
3. **What is already installed.** `node scripts/vet.mjs --installed` scans every installed skill and pins a fingerprint of each clean one (`vetted.json` in the brain). After that it says which skill changed since it was pinned (an update is unknown until read again, a plugin's new version folder included: `--accept <skill>` after reading it), and which hold high-risk lines. `toolbox.mjs refresh` prints its one line by itself. Exit 2 when something is risky or changed.
   **Connectors too:** every MCP server in the apps' config files is pinned with them, by its package and version, its address or its own script, and named when it changes. One with no version written in its config runs the newest version at each start, unread: write `name@1.2.3`. Only the server entries are read; keys and accounts are never read out or kept.
   **The same setup elsewhere:** `node scripts/vet.mjs --lock setup.json` writes every skill and connector with its version and fingerprint; `--lock-check setup.json` on another machine says what is missing or different. Logins, everything after a `?` and long random parts of an address are written as `***`. A short secret, or one in the server's own name, is not recognised: read the file before you share it.
4. **Try it away from your files.** A static scan runs nothing. To run an unknown tool first: Windows Sandbox (part of Windows Pro, free, wiped when closed), or [microsoft/wassette](https://github.com/microsoft/wassette) (MIT, free) for tools built as WebAssembly parts, which get only the permissions they are given. For an npm package, `npm audit` (free, ships with npm) lists known vulnerabilities before and after install. The maker runs these; none was tried here.
5. **What it cannot see.** A static scan misses what a program fetches later. Install from the official repo, pin a version, and watch the first run.
6. **Also found by the scan:** hidden characters (zero-width, right-to-left overrides, tag characters: text a model reads and a person cannot see), a key or token written into a file (shown masked; in `.env`, `.npmrc`, `.netrc` and `.pypirc` only the name of a line is ever shown), an MCP config that grants every tool without asking, a server fetched fresh at every start with no version pinned (`npx some-server`), and a shell command built from text the tool was given. A folder with more files than it reads says so.
7. **Skills already installed are vetted too.** `node scripts/toolbox.mjs scan` runs the same scan once on every installed skill and again only when a skill changes. A risky one is listed and carries `CHECK FIRST` wherever the toolbox would recommend it. `ODYSSEUS_VET=off` turns this off; the next scan with it on vets them all again. `node scripts/vet.mjs test` and `node scripts/toolguard.mjs test` check the checks.
8. **Stronger than a scan (links, not installed by Odysseus):** try an unknown tool inside Windows Sandbox or a container, not on the real machine; `npm audit` or [google/osv-scanner](https://github.com/google/osv-scanner) (Apache-2.0) lists known holes in what a tool depends on. Each is the maker's choice to install.

Ideas only for the key ask, the maker's rules and the pins: [coo-quack/sensitive-canary](https://github.com/coo-quack/sensitive-canary) (MIT), [IgorGanapolsky/ThumbGate](https://github.com/IgorGanapolsky/ThumbGate) (MIT), [RiskAverseTech/toolgate](https://github.com/RiskAverseTech/toolgate) (MIT), [microsoft/apm](https://github.com/microsoft/apm) (Apache-2.0), [yeasy/ask](https://github.com/yeasy/ask) (MIT).

### A box to run it in

When a tool must be run to be judged, run it where it cannot reach the maker's files or keys. All free; none is tried here yet, and each is the maker's own install and choice: coop (Trail of Bits, Apache-2.0), skilllite (MIT), claude-code-docker-container (MIT, network allowlist), tupper (MIT, macOS only). VirusTotal MCP (Apache-2.0, free key with daily limits) checks a downloaded file's hash; it sends that hash to VirusTotal, so ask first. GrantGuard (MIT) audits an allow list for risky entries.

Built from: [NVIDIA/SkillSpector](https://github.com/NVIDIA/SkillSpector) (Apache-2.0), static checks for agent skills before install; [affaan-m/ECC](https://github.com/affaan-m/ECC) (MIT), checking what a skill, hook or server can touch. The never-use list comes from the 2026-12-10 review of the GitHub Ranking Top 100 Claude repos.

### A package an AI told you to install

AI tools invent package names, and other people register them. Before any `npm install` or `pip install` that a chat, a guide or a comment suggested: `node scripts/vet.mjs package <name>` (add `--pip yes` for Python). It refuses a name one slip away from a known one, a name nobody registered, and a package less than 30 days old, and says when it runs a script at install. Only the name is sent.
