#!/usr/bin/env node
// The recap: when a chat starts, and again after Claude Code compacts it (SessionStart runs then too), the open project's stage,
// its gate and the next command come back into the chat, so the work picks up where the files say it is, not where a summary remembers it.
//   node scripts/recap.mjs --hook     the plugin's SessionStart hook ({cwd} on stdin); silent outside a project
//   node scripts/recap.mjs [folder]   the same, by hand
// Read only: it runs project.mjs next (one small node call). ODYSSEUS_RECAP=off turns the hook off.
// Built from: OthmanAdi/planning-with-files (MIT): the plan kept in files and read back in at the start of a session and before compacting.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { find, where } from './hud.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export function recap(dir) {
  const d = find(dir); if (!d) return '';
  const w = where(d), q = spawnSync(process.execPath, [path.join(here, 'project.mjs'), 'next', d], { encoding: 'utf8', timeout: 8000 });
  const next = (q.stdout || '').trim().split('\n').filter(l => l.trim()).slice(0, 14).join('\n');
  return [`Odysseus project "${w.title}" (${d}): stage ${w.stage}. From the project files:`, next, `Before new work: node "${path.join(here, 'agents.mjs').replace(/\\/g, '/')}" go "${d.replace(/\\/g, '/')}"`].filter(Boolean).join('\n');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  if (process.argv[2] === '--hook') {
    try { if (String(process.env.ODYSSEUS_RECAP || '').toLowerCase() !== 'off') { const inp = JSON.parse(fs.readFileSync(0, 'utf8')), t = recap(inp.cwd || process.cwd()); if (t) console.log(t) } } catch {}
    process.exit(0);
  }
  const t = recap(process.argv[2] || process.cwd()); console.log(t || 'No project.json here or above: nothing to recap.');
}
