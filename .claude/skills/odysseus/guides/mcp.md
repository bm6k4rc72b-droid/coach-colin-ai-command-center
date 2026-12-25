# The MCP server: optional, for hosts that would rather have tools

The skill works fully without this. Every job in it runs as `node scripts/<name>.mjs` with flags, and a host that reads skills and runs commands (Claude Code, Codex, OpenCode, Cursor with skills) needs nothing more. Nothing loads the server by default; you add it by hand if you want it.

It is for two kinds of maker:

- **A host that takes MCP servers but will not run a skill's commands:** a locked-down Cursor or another agent that only gets the tools you list for it.
- **A maker who would rather not copy a skill folder** into each host and just point the host at one server.

It runs on your own machine over stdio. A chat in the browser (claude.ai on the web, ChatGPT) cannot start it, because those take only servers on the internet; there, upload the skill instead (see the README).

It is small on purpose. Six tools, each a script you already have, started for you, and what the script printed given back. It decides nothing the scripts do not already decide, and it spends no credits: no tool here calls an image, video or voice model.

## The tools

| Tool | Runs | Reads only or changes files |
|---|---|---|
| find_style | `find.mjs`: search by words, or the image prompt (prompt) or the video plan (video) for one style and a subject | Reads only |
| wake | `wake.mjs` on a folder: brain, projects, channels, doctor and the update check, as a first reply does | Reads only |
| project_status | `project.mjs status`, or `project.mjs next` with next set | Reads only |
| agents_go | `agents.mjs go` on a project: every checked stage moves on, stops at the maker's gates | Changes files in the project folder |
| brain_recall | `brain.mjs recall`: the approved lessons, taste and memories about some words, the same brain in every app on this computer | Reads only |
| brain_note | `brain.mjs note`: one loved, rejected, lesson-seen, fact, decision or gap note | Changes the brain database |
| check_film | `review.mjs`, `frames.mjs` and `qc.mjs` on one film | Writes the contact sheet beside the film, nothing else |

Each tool's description says the same thing in one sentence, so a host that asks before every change can tell the two kinds apart. The gates still hold: agents_go stops where the maker must say yes, exactly as the command does, and the server has no way to approve for them.

## Add it in two steps

It needs Node 18 or newer.

**1. Install its one dependency**, the official MCP SDK, inside the server's own folder (one package and its dependencies from npm, no credits):

```sh
cd <full path>/plugin/mcp
npm install
```

**2. Tell the host about it.** In Claude Code:

```sh
claude mcp add odysseus -- node <full path>/plugin/mcp/server.mjs
```

In another host, the same entry goes in its MCP config. Codex (`~/.codex/config.toml`):

```toml
[mcp_servers.odysseus]
command = "node"
args = ["<full path>/plugin/mcp/server.mjs"]
```

Cursor (`~/.cursor/mcp.json`), and most other hosts take the same shape:

```json
{ "mcpServers": { "odysseus": { "command": "node", "args": ["<full path>/plugin/mcp/server.mjs"] } } }
```

`<full path>` is where your copy of the repository or the plugin lives. If you installed the plugin, a plugin update replaces its folder, so run step 1 again after an update. Started without step 1, the server prints one line saying so and stops.

Paths in a tool's arguments (a project folder, a film) are read from the folder the host starts the server in, so give full paths when in doubt.

## Check it

`node tools/mcp-test.mjs` from the repository starts the server, says hello the MCP way, checks that the seven tools are listed with a reads-only-or-changes sentence each, and runs one search. It prints `MCP server: all good` or the line that failed. When step 1 has not been done it says it skipped and passes, since the server is optional.

## What it is not

It is not the skill. The rules, the stages, the stops and the craft live in `SKILL.md` and the guides, and a model that only sees these seven tools knows none of them. For making a film, give the host the skill; use the server for the quick jobs it names, or alongside the skill where a host prefers tools to commands.

## Long sessions: keeping the chat small

Odysseus scripts print a short summary and write long logs (renders, audits, frame lists) to a file, with the path printed (SKILL.md, core rules). For very long sessions, a free add-on can keep tool output out of the chat as well: [mksglu/context-mode](https://github.com/mksglu/context-mode) (Elastic-2.0: free to use, not to resell as a service) or RTK. Optional; `tokens.mjs tips` shows when render or audit stages are the heavy ones.
