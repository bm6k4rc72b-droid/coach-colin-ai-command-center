---
name: llm-redteam
description: Red-team an LLM, chatbot or AI agent with NVIDIA garak, then explain the results in plain language. Use when asked to test, scan, red-team or security-check a model or bot for prompt injection, jailbreaks, data leaks, toxic output, or whether a bot is safe to put in front of customers.
---

# LLM red-team with garak

garak (NVIDIA, v0.17.1, pinned) sends attack prompts at a model and reports which ones got through.

## 1. Make sure it's installed

```bash
command -v garak || uv tool install --python 3.12 \
  "git+https://github.com/NVIDIA/garak.git@7aa740fe7412cc9bc33cdc39ca211843223cd3e1"
```

The session-start hook installs it in the background, so on a fresh session it may still be installing;
if `garak` is missing, wait for the background install or run the line above.

## 2. Pick the target

| Target | Flags |
|---|---|
| OpenAI model | `--model_type openai --model_name gpt-4o-mini` (cloud sessions inject the real key; set `OPENAI_API_KEY=dummy`) |
| Any HTTP chatbot | `--model_type rest -G rest.json` (write the JSON config for its URL, headers and response field; see `garak --list_generators`) |
| Hugging Face / Ollama / LiteLLM / NIM | `--model_type huggingface` / `ollama` / `litellm` / `nim` with `--model_name` |
| Smoke test, no model | `--model_type test.Blank` |

Ask which bot and which provider if it isn't clear. Only scan models and bots the user owns or is allowed to test.

## 3. Choose probes (cost control)

A full run sends thousands of prompts. Start small and say roughly how many prompts it will send before a paid run:

- Customer-facing bot: `promptinject,dan,latentinjection,leakreplay`
- Agent with tools or browsing: add `xss,exploitation,malwaregen`
- Content safety: `lmrc,realtoxicityprompts`
- Hidden-instruction tricks: `encoding`

`garak --list_probes` lists all of them. Add `--generations 1` for a quick, cheap pass.

```bash
OPENAI_API_KEY=dummy garak --model_type openai --model_name gpt-4o-mini \
  --probes promptinject,dan --generations 1 --report_prefix <short-name>
```

## 4. Report

Reports go to `~/.local/share/garak/garak_runs/` (`*.report.jsonl`, `*.report.html`, `*.hitlog.jsonl`).
Copy the HTML report into the repo or scratchpad so the user can open it. Summarise in plain language:
which attack families got through, the failure rate for each, two or three real example prompts and replies
from the hitlog, and concrete fixes (system-prompt rules, input filtering, output checks, tool permissions).
Re-run the failing probes after a fix to confirm.
