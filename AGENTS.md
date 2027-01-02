# Coach Colin AI Command Center: notes for any coding agent

The rules in `CLAUDE.md` apply here too. This file adds what an agent needs to work on the games.

## The games

| Folder | Game | Build | Main tests |
| --- | --- | --- | --- |
| `titans/assize` | Last Assize | `cd titans && node build.mjs assize` | `node tests/assize.mjs [part]` |
| `titans/fault` | Faultborn | `cd titans && node build.mjs fault` | `node tests/fault.mjs [part]` |
| `titans/rime` | Rimebrand | `cd titans && node build.mjs rime` | `node tests/rime.mjs [part]` |
| `titans/ombra` | Ombra Protocol | `cd titans && node build.mjs ombra` | `node tests/ombra.mjs [part]` |
| `titans/gridiron90` | Gridiron '90 | `cd titans && node build.mjs gridiron90` | `node tests/gridiron90.mjs` |
| `titans/clonewars` | Clone Wars: Geonosis | `cd titans && node build.mjs clonewars` | `node tests/clonewars.mjs` |
| `gutterlight` | Gutterlight | `cd gutterlight && node build.mjs` | `node tests/play.mjs [part]` |
| `ninth` | Ninth & Nowhere | `cd ninth && node build.mjs` | `node tests/play.mjs [part]`, `jobs`, `crowd`, `drive`, `levels`, `search`, `map` |
| `redline` | Redline Mile | `cd redline && node build.mjs` | `node tests/play.mjs` |

- First time: `npm install` in `titans`, `ninth` and `gutterlight`. Tests need Playwright with Chromium (`npm install playwright && npx playwright install chromium` in the repository root, without committing it).
- `titans` games are plain scripts joined in file-name order into one scope: `shared/*.js`, then the game's `src`. No two files may use the same top-level name.
- `ninth` and `gutterlight` are ES modules. Their `src/wicked.js`, `stride.js`, `levels.js` and `motion.js` are made by `node titans/tools/wickedkit.mjs`; edit the originals in `titans/shared`.
- Built files (`game.js` and the game pages) are committed, except Ombra's. Build before you commit. Pushing to `main` publishes the site.

## House rules

- Original characters, names, art and music only. Notices for everything borrowed: `titans/THIRD_PARTY_NOTICES.md`. Installed tools: `docs/AI_TOOLS.md`.
- Exception: `last-assize/` (built from `titans/assize`) is a personal fan project. It may use Mortal Kombat and Dragon Ball names, likenesses and move names. That exemption does not cover the other games.
- Never commit keys or tokens. This repository is public.
- A mission must not open with the player being shot at: armour and weapons are picked first.
