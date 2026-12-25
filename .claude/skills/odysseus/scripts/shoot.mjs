#!/usr/bin/env node
// The film-set stages, used only when a project needs them (project.mjs road): money, cast and crew, locations, the shooting schedule and delivery.
// See guides/production.md.
//   node scripts/shoot.mjs --sheet <finance|crew|locations|schedule|deliver> <project>   write the sheet to fill in
//   node scripts/shoot.mjs --check <finance|crew|locations|schedule|deliver> <project>   0 = every row filled and safe, 2 = problems listed, 1 = no sheet
//   node scripts/shoot.mjs --callsheet <project> --day 1        the call sheet for one shooting day, from schedule.md, crew.md and locations.md
//   node scripts/shoot.mjs --offload <card folder> --to <copy 1>,<copy 2> [--project <project>]   copy the day's cards to two places, checked file by file
//   node scripts/shoot.mjs --dcp <film.mp4>                      does the master fit a cinema package (DCP), and how to make one free
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);

// each sheet: its file, its text, and the column rules a row must meet
const SHEETS = {
  finance: ['finance.md', `# Money for the film

Only what this film needs. Leave a table out with "not needed" under its heading.

## Money in
| Source | Amount | Status | Paper |
|---|---|---|---|
| <!-- own savings, investor, grant, crowdfunding, sponsor, pre-sale --> | | pledged, signed or received | contract or email, where it is saved |

## Tax incentives
| Where | What it pays back | Applied on | Status |
|---|---|---|---|

## Insurance
| Cover | Insurer | Policy number | Until |
|---|---|---|---|
<!-- general liability for any location; equipment for rented gear; errors and omissions before any sale or festival -->

## Payroll
| Who | Rate | Paid how | Paperwork |
|---|---|---|---|
`, { Status: /pledged|signed|received|applied|approved|refused|not needed/i, Paper: /./, Paperwork: /contract|deal memo|invoice|volunteer|not needed/i }],
  crew: ['crew.md', `# Cast and crew

## Cast
| Role | Who | Audition or why | Rate | Release signed |
|---|---|---|---|---|

## Crew
| Job | Who | Rate | Contract | Phone |
|---|---|---|---|---|
<!-- the smallest crew that can make it: director, camera, sound, light; then art, make-up, script supervisor -->
`, { 'Release signed': /^(yes|signed)/i, Contract: /signed|deal memo|volunteer|not needed/i }],
  locations: ['locations.md', `# Locations, gear and sets

## Locations
| Scene | Place | Address | Owner said yes | Permit | Power, parking, toilets | Sun and noise |
|---|---|---|---|---|---|---|

## Gear
| Item | Own or rented | From | Days | Cost | Insured |
|---|---|---|---|---|---|

## Sets and props
| Set | Built or dressed | By | Ready on |
|---|---|---|---|
`, { 'Owner said yes': /^(yes|signed)/i, Permit: /granted|yes|not needed/i, Insured: /yes|own|not needed/i }],
  schedule: ['schedule.md', `# Shooting schedule

One row per scene. Group scenes by place, then by actor, so nobody waits and nobody travels twice.

| Day | Date | Call | Scene | Place | Cast | Make-up and hair | Rehearse | Wrap |
|---|---|---|---|---|---|---|---|---|

## Every day
- Back up every card twice before anyone goes home: node scripts/shoot.mjs --offload <card> --to <copy 1>,<copy 2> --project .
- Note the takes the editor should use, and anything to shoot again in reshoots.md.
`, { Call: /\d/, Wrap: /\d/ }],
  deliver: ['deliver.md', `# Delivery and press

## Versions
| Version | For | File | Status |
|---|---|---|---|
<!-- online master, cinema package (DCP: shoot.mjs --dcp), festival screener, subtitled, trailer -->

## Festivals and buyers
| Where | Deadline | Fee | Sent |
|---|---|---|---|

## Press kit
| Piece | File | Status |
|---|---|---|
<!-- one-line logline, short and long synopsis, director's statement, cast and crew list, 5 stills, poster, trailer link, contact -->
`, { Status: /ready|sent|done|not needed/i, Sent: /yes|no|sent|not yet|\d/i }],
};
const blank = c => !c || /^(_+|\?|tbd|todo|-)$/i.test(c) || /<!--/.test(c);

function rows(text) {
  // every markdown table under a heading: { heading, cols, rows: [cells] }; a heading that says "not needed" has no table to fill
  const out = []; let h = '', cols = null;
  for (const line of text.split(/\r?\n/)) {
    if (/^#+ /.test(line)) { h = line.replace(/^#+ /, ''); cols = null; continue; }
    if (!line.trim().startsWith('|')) { if (cols && line.trim()) cols = null; continue; }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    if (cells.every(c => /^-+$/.test(c))) continue;
    if (!cols) { cols = cells; out.push({ h, cols, rows: [] }); continue; }
    out[out.length - 1].rows.push(cells);
  }
  return { tables: out, skipped: [...text.matchAll(/^#+ (.+)\n+not needed/gim)].map(m => m[1].trim()) };
}

function check(kind, dir) {
  const [file, , rules] = SHEETS[kind], f = path.join(dir, file);
  if (!fs.existsSync(f)) return { status: 1, problems: [`no ${file}: node scripts/shoot.mjs --sheet ${kind} ${dir}`] };
  const { tables, skipped } = rows(fs.readFileSync(f, 'utf8')), problems = [];
  for (const t of tables) {
    if (skipped.includes(t.h)) continue;
    const filled = t.rows.filter(r => r.some(c => !blank(c)));
    if (!filled.length) { problems.push(`${t.h}: no rows (or write "not needed" under the heading)`); continue; }
    for (const r of filled) t.cols.forEach((c, i) => {
      const v = r[i] || '', name = r.find(x => !blank(x)) || '';
      if (blank(v)) problems.push(`${t.h}, "${name}": ${c} is empty`);
      else if (rules[c] && !rules[c].test(v)) problems.push(`${t.h}, "${name}": ${c} says "${v}"`);
    });
  }
  return { status: problems.length ? 2 : 0, problems, rows: tables.reduce((n, t) => n + t.rows.length, 0) };
}

if (o.sheet) {
  const kind = o.sheet, dir = path.resolve(pos[0] || '.');
  if (!SHEETS[kind]) { console.error('Sheets: ' + Object.keys(SHEETS).join(', ')); process.exit(1); }
  const f = path.join(dir, SHEETS[kind][0]);
  if (fs.existsSync(f)) { console.log(`${f} already exists: fill it in, then --check ${kind}.`); process.exit(0); }
  fs.writeFileSync(f, SHEETS[kind][1]); console.log(`Wrote ${f}. Fill every row, then: node scripts/shoot.mjs --check ${kind} ${pos[0] || '.'}`); process.exit(0);
}

if (o.check) {
  const kind = o.check; if (!SHEETS[kind]) { console.error('Sheets: ' + Object.keys(SHEETS).join(', ')); process.exit(1); }
  const r = check(kind, path.resolve(pos[0] || '.'));
  console.log(r.status === 0 ? `${SHEETS[kind][0]}: ${r.rows} rows, 0 problems.` : r.problems.map(p => '- ' + p).join('\n') + (r.status === 2 ? `\n${r.problems.length} problems in ${SHEETS[kind][0]}.` : ''));
  process.exit(r.status);
}

if (o.callsheet) {
  const dir = path.resolve(o.callsheet === true ? '.' : o.callsheet), day = String(o.day || 1);
  const get = (file, h) => { const f = path.join(dir, file); return fs.existsSync(f) ? rows(fs.readFileSync(f, 'utf8')).tables.find(t => t.h.startsWith(h)) : null; };
  const sch = get('schedule.md', 'Shooting schedule'); if (!sch) { console.error('No schedule.md: node scripts/shoot.mjs --sheet schedule <project>'); process.exit(1); }
  const c = n => sch.cols.indexOf(n), today = sch.rows.filter(r => r[c('Day')] === day);
  if (!today.length) { console.error(`No scenes on day ${day} in schedule.md.`); process.exit(1); }
  const cast = get('crew.md', 'Cast'), crew = get('crew.md', 'Crew'), locs = get('locations.md', 'Locations');
  const places = [...new Set(today.map(r => r[c('Place')]))], who = new Set(today.flatMap(r => r[c('Cast')].split(/,\s*/)));
  const L = [`# Call sheet, day ${day}${today[0][c('Date')] ? ', ' + today[0][c('Date')] : ''}`, '', `**Crew call:** ${today[0][c('Call')]}   **Wrap:** ${today[today.length - 1][c('Wrap')]}`, '', '## Where'];
  for (const p of places) { const l = locs && locs.rows.find(r => r[1] === p); L.push(`- ${p}${l ? `: ${l[2]}. ${l[5]}` : ''}`); }
  L.push('', '## Scenes', '| Call | Scene | Place | Cast | Make-up and hair | Rehearse |', '|---|---|---|---|---|---|', ...today.map(r => `| ${r[c('Call')]} | ${r[c('Scene')]} | ${r[c('Place')]} | ${r[c('Cast')]} | ${r[c('Make-up and hair')]} | ${r[c('Rehearse')]} |`));
  L.push('', '## Cast', ...(cast ? cast.rows.filter(r => who.has(r[0]) || who.has(r[1])).map(r => `- ${r[1]} as ${r[0]}`) : ['- (crew.md has no cast yet)']));
  L.push('', '## Crew', ...(crew ? crew.rows.map(r => `- ${r[0]}: ${r[1]}, ${r[4] || ''}`) : ['- (crew.md has no crew yet)']));
  L.push('', '## Before anyone goes home', '- Every card backed up twice: node scripts/shoot.mjs --offload <card> --to <copy 1>,<copy 2> --project .', '- Takes to use and shots to redo written in reshoots.md.');
  const out = path.join(dir, 'callsheets', `day${day}.md`); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, L.join('\n') + '\n');
  console.log(`Wrote ${out}: ${today.length} scenes at ${places.length} place${places.length > 1 ? 's' : ''}. Send it to the cast and crew the evening before.`); process.exit(0);
}

if (o.offload) {
  const src = path.resolve(o.offload), dests = String(o.to || '').split(',').map(s => s.trim()).filter(Boolean);
  if (dests.length < 2) { console.error('Give two places to copy to, on different drives: --to E:/footage,F:/footage'); process.exit(1); }
  const sum = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const list = walk(src), stamp = new Date().toISOString().slice(0, 10), bad = [];
  for (const f of list) {
    const rel = path.relative(src, f), want = sum(f);
    for (const d of dests) { const t = path.join(d, stamp, path.basename(src), rel); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(f, t); if (sum(t) !== want) bad.push(t); }
  }
  const line = `${new Date().toISOString()}  ${src}  ${list.length} files  ->  ${dests.join(', ')}  ${bad.length ? bad.length + ' FAILED' : 'checked'}\n`;
  if (o.project) { const lg = path.join(path.resolve(o.project), 'make', 'offload.log'); fs.mkdirSync(path.dirname(lg), { recursive: true }); fs.appendFileSync(lg, line); }
  if (bad.length) { console.log(`${bad.length} copies do not match their card. Do not wipe the card. Copy again:\n${bad.map(b => '- ' + b).join('\n')}`); process.exit(2); }
  console.log(`${list.length} files copied to ${dests.length} places and checked. The card may be wiped once both drives are stored apart.`); process.exit(0);
}

if (o.dcp) {
  const f = path.resolve(o.dcp), r = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', f], { encoding: 'utf8' });
  if (r.status) { console.error(`ffprobe could not read ${f}.`); process.exit(1); }
  const s = JSON.parse(r.stdout).streams, v = s.find(x => x.codec_type === 'video'), a = s.find(x => x.codec_type === 'audio'), P = [];
  const [n, dd] = (v.r_frame_rate || '0/1').split('/').map(Number), fps = +(n / dd).toFixed(3);
  if (![24, 25, 48].includes(fps)) P.push(`${fps} fps: cinemas play 24 (or 25, 48). Conform it, do not just relabel it.`);
  const flat = v.width === 1998 && v.height === 1080, scope = v.width === 2048 && v.height === 858, full = v.width === 2048 && v.height === 1080;
  if (!flat && !scope && !full) P.push(`${v.width}x${v.height}: a 2K cinema frame is 1998x1080 (flat, 1.85) or 2048x858 (scope, 2.39). DCP-o-matic pads or scales it; check nothing important is cut.`);
  if (!a) P.push('no sound: a cinema package needs at least stereo, 48 kHz.'); else if (+a.sample_rate !== 48000) P.push(`sound at ${a.sample_rate} Hz: cinema sound is 48 kHz, 24-bit.`);
  console.log(`${path.basename(f)}: ${v.width}x${v.height}, ${fps} fps, ${a ? a.channels + ' channels at ' + a.sample_rate + ' Hz' : 'no sound'}.`);
  console.log(P.length ? P.map(p => '- ' + p).join('\n') : 'Fits a 2K cinema package.');
  console.log(`\nMake the package with DCP-o-matic (free, open source, https://dcpomatic.com): add the master, set the container (Flat or Scope), the content type (FTR for a film, SHR for a short, TLR for a trailer), the title in the naming convention, then Make DCP. Play it in its own player before sending, and test it on a real cinema projector before a festival. This skill checks the master; it does not make the DCP itself.`);
  process.exit(P.length ? 2 : 0);
}

console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
