#!/usr/bin/env node
// The script supervisor's ledger: what every scene carries over (who, what they wear and hold, which side the light comes from,
// which way they face), and the check that refuses a change nobody wrote down.
//   node scripts/continuity.mjs sheet script.txt [--out continuity.md]   one entry per scene of the board script, place pre-filled from AT:
//   node scripts/continuity.mjs check continuity.md                       refuses: light side or facing flips in the same place, a thing worn or
//                                                                          held that changes, with no Note saying how; blanks left
// Fill the sheet before the make stage; gate.mjs cut checks two sides of one cut, this checks the whole film against itself.
import './oops.js'; // plain-English errors
import fs from 'node:fs';

const [cmd, file, ...rest] = process.argv.slice(2), opt = k => { const i = rest.indexOf('--' + k); return i < 0 ? null : rest[i + 1]; };
const usage = () => { console.log('node scripts/continuity.mjs sheet script.txt [--out continuity.md] | check continuity.md'); process.exit(1); };
if (!cmd || !file || !fs.existsSync(file)) usage();
const FIELDS = ['Place', 'Who', 'Wears', 'Holds', 'Light from', 'Faces', 'Time of day', 'Note'];

if (cmd === 'sheet') {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/), scenes = [];
  for (const l of lines) { const m = l.match(/^\[([^\]]+)\]\s*(.*)$/); if (!m) continue; const at = (m[2].match(/\bAT:\s*([^\n]*?)(?=\s+\b(?:SEE|HEAR|SHOT|TEXT|SOUND|CUT):|$)/i) || [])[1] || ''; const see = (m[2].match(/\bSEE:\s*(.*?)(?=\s+\b(?:HEAR|SHOT|AT|TEXT|SOUND|CUT):|$)/i) || [])[1] || ''; scenes.push({ t: m[1], at: at.trim(), see: see.trim() }); }
  if (!scenes.length) { console.error('No [time] scene lines in ' + file); process.exit(1); }
  const out = opt('out') || 'continuity.md';
  const L = ['# Continuity ledger', '', 'One entry per scene. Every change between scenes needs a Note that says how it happened on screen (she sets the hammer down; the sun has moved: 4 hours later). Blanks are refused. Light from: left | right | front | back | above. Faces: left | right | camera | away.', ''];
  for (const s of scenes) L.push(`## [${s.t}] ${s.see.slice(0, 70)}`, `Place: ${s.at}`, 'Who: ', 'Wears: ', 'Holds: ', 'Light from: ', 'Faces: ', 'Time of day: ', 'Note: none', '');
  fs.writeFileSync(out, L.join('\n'));
  console.log(`Wrote ${out}: ${scenes.length} scenes to fill. Then: node scripts/continuity.mjs check ${out}`);
  process.exit(0);
}

if (cmd === 'check') {
  const blocks = fs.readFileSync(file, 'utf8').split(/^##\s+/m).slice(1).map(b => { const name = b.split('\n')[0].trim(), get = k => ((b.match(new RegExp('^' + k + ':[ \\t]*(.*)$', 'mi')) || [])[1] || '').trim(); return { name, ...Object.fromEntries(FIELDS.map(k => [k, get(k)])) }; });
  if (!blocks.length) { console.error('No "## [time]" entries in ' + file + '. Start from: node scripts/continuity.mjs sheet script.txt'); process.exit(1); }
  const P = [], norm = s => s.toLowerCase().replace(/\s+/g, ' ').trim(), items = s => norm(s).split(/,|;| and /).map(x => x.trim()).filter(x => x && x !== 'nothing' && x !== 'none' && x !== '-');
  blocks.forEach((b, i) => {
    const blank = FIELDS.filter(k => k !== 'Note' && !b[k]); if (blank.length) P.push(`${b.name}: blank ${blank.join(', ')}`);
    const noted = norm(b.Note) && norm(b.Note) !== 'none', p = blocks[i - 1]; if (!p) return;
    const same = norm(p.Place) && norm(p.Place) === norm(b.Place), who = norm(p.Who) === norm(b.Who);
    if (same && b['Light from'] && p['Light from'] && norm(b['Light from']) !== norm(p['Light from']) && !noted) P.push(`${b.name}: the light moves from ${p['Light from']} to ${b['Light from']} in the same place with no Note (a lamp switched on? hours later?)`);
    if (same && who && b.Faces && p.Faces && norm(b.Faces) !== norm(p.Faces) && !noted) P.push(`${b.name}: ${b.Who} faces ${b.Faces} after facing ${p.Faces} with no Note: the line is crossed, the viewer feels the room flip`);
    if (who && b.Wears && p.Wears && norm(b.Wears) !== norm(p.Wears) && !noted) P.push(`${b.name}: ${b.Who} wears "${b.Wears}" after "${p.Wears}" with no Note`);
    const gained = items(b.Holds).filter(x => !items(p.Holds).includes(x)), lost = items(p.Holds).filter(x => !items(b.Holds).includes(x));
    if (who && (gained.length || lost.length) && !noted) P.push(`${b.name}: ${b.Who} ${gained.length ? 'now holds ' + gained.join(', ') : ''}${gained.length && lost.length ? ' and ' : ''}${lost.length ? 'no longer holds ' + lost.join(', ') : ''}, with no Note saying where it came from or went (tools come from the kit and go back to it)`);
    if (same && b['Time of day'] && p['Time of day'] && norm(b['Time of day']) !== norm(p['Time of day']) && !noted) P.push(`${b.name}: time of day jumps from ${p['Time of day']} to ${b['Time of day']} with no Note (a caption the viewer can account for: "4 hours later")`);
  });
  for (const p of P) console.log('REFUSED ' + p);
  console.log(P.length ? `Continuity: ${P.length} problem${P.length > 1 ? 's' : ''} in ${blocks.length} scenes. Write the Note that shows how it changed, or fix the scene.` : `Continuity: ${blocks.length} scenes, every change accounted for.`);
  process.exit(P.length ? 2 : 0);
}
usage();
