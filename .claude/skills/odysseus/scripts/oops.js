// Plain-English errors: a script that crashes says in one sentence what went wrong and what to do, not a stack trace.
// Every script imports it first. STYLE_DEBUG=1 shows the full stack for whoever fixes the skill.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// --brain <folder> picks the brain, like ODYSSEUS_BRAIN, but keeps the command starting with "node" so "always allow" sticks
const bi = process.argv.indexOf('--brain');
if (bi > 1 && process.argv[bi + 1]) { process.env.ODYSSEUS_BRAIN = path.resolve(process.argv[bi + 1]); process.argv.splice(bi, 2); }
// The brain folder was ~/.style-bible before 3.24.0: move it once; if it cannot move (a chat has it open), keep using it there
if (!process.env.ODYSSEUS_BRAIN) {
  const old = path.join(os.homedir(), '.style-bible'), now = path.join(os.homedir(), '.odysseus');
  if (process.env.STYLE_BRAIN) process.env.ODYSSEUS_BRAIN = process.env.STYLE_BRAIN;
  else if (!fs.existsSync(now) && fs.existsSync(old)) try { fs.renameSync(old, now); } catch { process.env.ODYSSEUS_BRAIN = old; }
}

export function explain(e) {
  const f = e && (e.path || e.dest) ? ` (${path.basename(String(e.path || e.dest))})` : '', m = String((e && e.message) || e);
  if (e && e.code === 'ENOENT' && e.syscall && /spawn/.test(e.syscall)) return `A program this needs is not installed or not found: ${e.path}. Run node scripts/doctor.mjs: it says what is missing and how to install it.`;
  if (e && e.code === 'ENOENT') return `A file or folder is missing${f}. Check the name and the folder, or make that stage first.`;
  if (e && (e.code === 'EACCES' || e.code === 'EPERM' || e.code === 'EBUSY')) return `A file is locked or not allowed${f}. Close it in any program that has it open (a player, an editor, Explorer's preview), then run it again.`;
  if (e && e.code === 'ENOSPC') return 'The drive is full. Free space first: move finished videos to another drive, or let archive.mjs list the heavy files, then run it again.';
  if (e instanceof SyntaxError && /JSON/.test(m)) return `A settings file is broken (${m.split('\n')[0]}). It was probably edited by hand: undo the last change to project.json or channel.json, or restore it from git.`;
  if (/node:sqlite|Node 22/.test(m)) return 'This needs Node 22.5 or newer. Install it from nodejs.org, then run it again.';
  return `It stopped: ${m.split('\n')[0]}. Nothing else was changed. Tell the maker this line, and run it again with STYLE_DEBUG=1 for the details.`;
}
const stop = e => { console.error(explain(e)); if (process.env.STYLE_DEBUG) console.error(e && e.stack || e); process.exit(1); };
process.on('uncaughtException', stop);
process.on('unhandledRejection', stop);
