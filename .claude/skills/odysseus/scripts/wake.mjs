#!/usr/bin/env node
// The whole look-around of a first reply in one command, so the maker allows one command, not eight. Reads only, no credits.
//   node scripts/wake.mjs [the maker's folder] [--brain <folder>]
// Runs brain recall, status and suggest, doctor, update (check only), watch --clean (lists, closes nothing), toolbox refresh once a day,
// then finds channels (channel.json) and projects (brief.md) up to three folders deep and runs loop.mjs due and project.mjs next on them,
// and loops.mjs due for the maker's standing loops (loops.json). Each project's recovery card (card.md) and the card of each loop that
// waits on someone is printed before its next step, so a fresh chat resumes in one read.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BRAIN } from './brain-store.js';
import { cardText, CARD } from './guard.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(process.argv[2] || '.');
const run = (title, ...a) => { const r = spawnSync(process.execPath, [path.join(here, a[0]), ...a.slice(1)], { encoding: 'utf8', env: process.env }); const out = ((r.stdout || '') + (r.stderr || '')).trim(); console.log(`== ${title} ==\n${out || '(nothing)'}\n`); };

// what is in the maker's folder: skip this skill and any copy of it, and folders nobody edits
export function scan(dir, depth = 3, found = { chans: [], projs: [] }) {
  if (depth < 0 || !fs.existsSync(dir) || fs.existsSync(path.join(dir, 'styles.json'))) return found;
  if (fs.existsSync(path.join(dir, 'channel.json'))) { found.chans.push(dir); return found; } // its videos are read by loop.mjs due
  if (fs.existsSync(path.join(dir, 'brief.md'))) found.projs.push(dir);
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && !/^(\.|node_modules$|examples$)/.test(e.name)) scan(path.join(dir, e.name), depth - 1, found);
  return found;
}

if (process.argv[2] === '--test') {
  const t = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TEMP || '/tmp'), 'wake-'));
  fs.mkdirSync(path.join(t, 'ch', 'videos', 'v1'), { recursive: true }); fs.writeFileSync(path.join(t, 'ch', 'channel.json'), '{}');
  fs.mkdirSync(path.join(t, 'p')); fs.writeFileSync(path.join(t, 'p', 'brief.md'), '');
  fs.mkdirSync(path.join(t, 'skill')); fs.writeFileSync(path.join(t, 'skill', 'styles.json'), '');
  const f = scan(t); fs.rmSync(t, { recursive: true, force: true });
  if (f.chans.length !== 1 || f.projs.length !== 1) { console.error('FAIL wake finds one channel and one project, skips skill copies'); process.exit(1); }
  console.log('wake self-test: ok'); process.exit(0);
}

fs.mkdirSync(BRAIN, { recursive: true }); // a new test brain needs no mkdir from the agent
console.log(`Folder: ${root}\nBrain: ${BRAIN}\n`);
run('Brain: lessons to follow', 'brain.mjs', 'recall');
run('Brain: waiting for the maker', 'brain.mjs', 'status');
run('Brain: suggestions', 'brain.mjs', 'suggest');
try { const B = await import('./brain-store.js'); if (B.exists() && B.sqliteOk()) console.log(`== Megamind ==\n${B.megaLine(await B.open())} (megamind.mjs status, ladder, graph)\n`); } catch { }
run('This machine', 'doctor.mjs');
run('Updates (checks only, installs nothing)', 'update.mjs');
run('Programs left running (closes nothing)', 'watch.mjs', '--clean');
const stamp = path.join(BRAIN, 'toolbox-refreshed.txt'), day = new Date().toISOString().slice(0, 10);
if ((fs.existsSync(stamp) ? fs.readFileSync(stamp, 'utf8').trim() : '') !== day) { run('Installed skills (once a day)', 'toolbox.mjs', 'refresh'); fs.mkdirSync(BRAIN, { recursive: true }); fs.writeFileSync(stamp, day); }
const { chans, projs } = scan(root);
const demo = c => { try { return /\(demo/.test(JSON.parse(fs.readFileSync(path.join(c, 'channel.json'), 'utf8')).name || ''); } catch { return false; } };
const real = chans.filter(c => !demo(c));
const first = !chans.length && !projs.length && /^0 memories/m.test(spawnSync(process.execPath, [path.join(here, 'brain.mjs'), 'status'], { encoding: 'utf8', env: process.env }).stdout || '');
console.log(`== Work in progress ==\n${first ? 'First-time maker: an empty brain and nothing in progress.\n' : ''}${real.length} channel(s), ${projs.length} project(s) outside channels${chans.length > real.length ? `, plus the demo channel (made-up numbers: never owed, offer to delete it)` : ''}.${!real.length && !projs.length ? ' Nothing in progress.' : ''}\n`);
for (const c of real) run(`Due: ${path.basename(c)}`, 'loop.mjs', 'due', c);
// the recovery card first (guides/long-runs.md): where each project stands, written by the last agents.mjs go, so a fresh chat resumes in one read
for (const d of projs.slice(0, 5)) { const card = cardText(path.join(d, CARD), d); if (card) console.log(`== Card: ${path.basename(d)} ==\n${card.split('\n').filter(l => !/^# /.test(l)).join('\n')}\n`); run(`Next: ${path.basename(d)}`, 'project.mjs', 'next', d); }
// standing loops (loops.json in a channel or project): due ones, briefs waiting, paused ones and steps held for the maker; silent when there are none
{ const r = spawnSync(process.execPath, [path.join(here, 'loops.mjs'), 'due', root], { encoding: 'utf8', env: process.env }), out = ((r.stdout || '') + (r.stderr || '')).trim(); if (out) console.log(`== Standing loops ==\n${out}\n(For the agent, not the maker: run each DUE loop with its command; name every PAUSED loop and every HELD step to the maker in one line each.)\n`);
  // a loop that waits on the agent or the maker: its card, so the work picks up where it stopped
  if (out) { let J = []; try { J = JSON.parse(spawnSync(process.execPath, [path.join(here, 'loops.mjs'), 'due', root, '--json'], { encoding: 'utf8', env: process.env }).stdout || '[]'); } catch { }
    for (const x of J.filter(x => x.waiting || x.status === 'paused' || (x.held || []).length).slice(0, 5)) { const c = cardText(path.join(x.folder, 'loops', x.name, CARD), x.folder, ['loop-' + x.name]); if (c) console.log(`== Loop card: ${x.name} ==\n${c.split('\n').filter(l => !/^# /.test(l)).join('\n')}\n`); } } }
if (real.length > 1) console.log('More than one channel: offer the board (node scripts/loop.mjs board <folder>).\n');
console.log(`(For the agent, not the maker: report this in three lines at most. ${first ? 'First-time maker: offer the two-minute demo (node scripts/demo.mjs) in one line. ' : ''}Do toolbox's web searches later, never in this first reply.)`);
