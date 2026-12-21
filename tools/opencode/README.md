# OpenCode + NVIDIA Nemotron (free coding agent)

[OpenCode](https://github.com/anomalyco/opencode) (MIT, formerly sst/opencode) is an open-source terminal coding agent,
similar to Claude Code. Pinned version: `opencode-ai@1.19.6` (npm).

## Install (laptop or this container)

    npm i -g opencode-ai@1.19.6      # or: curl -fsSL https://opencode.ai/install | bash
    opencode --version

## Use NVIDIA Nemotron 3 through OpenRouter

1. Make a free key at openrouter.ai (Keys page).
2. `opencode auth login` → choose **OpenRouter** → paste the key. It is stored in `~/.local/share/opencode/auth.json`,
   never in this repo.
3. The repo's `opencode.json` already picks `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` (Nemotron 3 Ultra, free tier, 1M-token context on OpenRouter) and `nemotron-3.5-lightning:free` for small jobs. `opencode models openrouter | grep -i nemotron` lists the others.
4. Run `opencode` in the repo folder, type `/models` and pick the Nemotron model, or start with
   `opencode -m openrouter/<id from step 3>`.

The repo's `opencode.json` points OpenCode at `AGENTS.md`/`CLAUDE.md`, so it gets the same project rules as Claude Code.

## The catch (from the post, and true)

- The free OpenRouter tier is capped (about 50 requests a day without credit on the account).
- Free endpoints may log prompts and use them for training. Don't paste secrets or private code you care about.
