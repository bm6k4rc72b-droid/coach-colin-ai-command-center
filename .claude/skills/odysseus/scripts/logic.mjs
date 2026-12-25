#!/usr/bin/env node
// The logic gate log: one plain sentence per second, each marked pass or fail. See guides/remake.md, "The logic gate".
//   node scripts/logic.mjs logic.md --seconds 30            check: every second has a line, none fails
//   node scripts/logic.mjs logic.md --seconds 30 --new      write a blank log to fill (never over an existing file)
//   node scripts/logic.mjs logic.md --video film.mp4        take the length from the video (needs ffprobe)
// A line: "12 s: the boy flips the switch and the room goes dark | pass"
//         "13 s: the switch turns into a chair | fail: cut to a new shot already at the desk"
// A range is fine when nothing changes: "14-16 s: he sleeps, the clock climbs | pass"
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const a = process.argv.slice(2), file = a.find(x => !x.startsWith('--') && !/^\d/.test(x)), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a[i + 1] };
if (!file) { console.error('Use: node scripts/logic.mjs logic.md --seconds 30 [--new]'); process.exit(1) }
let secs = +opt('seconds') || 0;
if (!secs && opt('video')) secs = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', opt('video')], { encoding: 'utf8' }).trim();
secs = Math.ceil(secs - 0.05);
if (!secs) { console.error('Say how long the video is: --seconds 30, or --video film.mp4'); process.exit(1) }

if (a.includes('--new')) {
  if (fs.existsSync(file)) { console.error(file + ' already exists; nothing written.'); process.exit(1) }
  fs.writeFileSync(file, '# Logic gate\n\nOne plain sentence per second, then | pass or | fail: the fix. Pass 3 is written from frames of the finished video.\n\n' + [...Array(secs)].map((_, i) => `${i} s:  | `).join('\n') + '\n');
  console.log(`Wrote ${file}: ${secs} lines to fill.`); process.exit(0);
}

const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/), seen = new Array(secs).fill(null), out = [];
for (const l of lines) {
  const m = l.match(/^\s*[-*]?\s*(\d+(?:\.\d+)?)\s*(?:-|to)?\s*(\d+(?:\.\d+)?)?\s*s\s*:\s*(.*)$/i); if (!m) continue;
  const from = Math.floor(+m[1]), to = m[2] ? Math.floor(+m[2]) : from, [say, verdict = ''] = m[3].split('|').map(x => x.trim());
  for (let s = from; s <= Math.min(to, secs - 1); s++) seen[s] = { say, verdict, line: l.trim() };
}
const missing = seen.map((x, i) => x ? null : i).filter(x => x !== null);
const empty = seen.map((x, i) => x && !x.say ? i : null).filter(x => x !== null);
const fails = seen.map((x, i) => x && /^fail/i.test(x.verdict) ? i : null).filter(x => x !== null);
const open = seen.map((x, i) => x && x.say && !/^(pass|fail)/i.test(x.verdict) ? i : null).filter(x => x !== null);
const span = s => { const r = []; for (const n of s) { const l = r[r.length - 1]; if (l && n === l[1] + 1) l[1] = n; else r.push([n, n]) } return r.map(([x, y]) => x === y ? x + ' s' : `${x}-${y} s`).join(', ') };
if (missing.length) out.push(`! No line for ${span(missing)}. Every second needs one plain sentence.`);
if (empty.length) out.push(`! No sentence written for ${span(empty)}.`);
if (open.length) out.push(`! Not judged yet (end the line with | pass or | fail: the fix): ${span(open)}.`);
if (fails.length) { out.push(`! Failing: ${span(fails)}. Fix in this order: prompt again naming the rule, split the shot, cut around it, clean plate, build it in code, rewrite the beat.`); for (const s of [...new Set(fails.map(i => seen[i].line))].slice(0, 6)) out.push('    ' + s) }
const dull = seen.filter(x => x && x.say && /^(nothing|same|still|holds?|continues?)\b/i.test(x.say)).length;
if (dull > Math.max(1, secs / 10)) out.push(`! ${dull} seconds read as nothing happening. Something new every 2 to 3 seconds.`);
console.log(out.length ? out.join('\n') : `All ${secs} seconds have a line and pass.`);
process.exitCode = out.length ? 1 : 0;
