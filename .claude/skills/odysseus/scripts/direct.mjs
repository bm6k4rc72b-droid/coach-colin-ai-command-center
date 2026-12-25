#!/usr/bin/env node
// Line direction for the voice: every spoken line carries its read (pace, the stressed word, the pause before it, the feeling),
// the way a director marks a script before the session. A narrator reads a direction; a reader reads words.
//   node scripts/direct.mjs sheet script.txt [--out voice-direction.md]   one entry per HEAR line, first guesses from the punctuation
//   node scripts/direct.mjs check voice-direction.md                      refuses blanks, a stressed word not in the line, every line at the same pace
//   node scripts/direct.mjs prompt voice-direction.md                      the lines with their directions in brackets, for a voice tool that reads them
import './oops.js'; // plain-English errors
import fs from 'node:fs';

const [cmd, file, ...rest] = process.argv.slice(2), opt = k => { const i = rest.indexOf('--' + k); return i < 0 ? null : rest[i + 1]; };
const usage = () => { console.log('node scripts/direct.mjs sheet script.txt [--out voice-direction.md] | check voice-direction.md | prompt voice-direction.md'); process.exit(1); };
if (!cmd || !file || !fs.existsSync(file)) usage();
const PACE = ['slow', 'measured', 'normal', 'quick', 'rushed'];

if (cmd === 'sheet') {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/), L = ['# Voice direction', '', 'One entry per line. Pace: slow | measured | normal | quick | rushed. Stress: the one word that carries the line (it must be in the line). Pause before: none | short | long. Feeling: one or two words a person can act (dry, warm, urgent, amused, flat on purpose). Guesses from the punctuation are filled in; change what is wrong.', ''];
  let t = '', n = 0;
  for (const l of lines) { const m = l.match(/^\[([^\]]+)\]/); if (m) t = m[1]; const h = l.match(/\bHEAR:\s*(.*)$/i); if (!h) continue; const s = h[1].trim(); if (!s) continue; n++;
    const q = /\?\s*$/.test(s), turn = /^(but|and yet|except|until|unless|so)\b/i.test(s), short = s.split(/\s+/).length <= 4, words = s.replace(/[^\w\s']/g, '').split(/\s+/).filter(Boolean), long = words.filter(w => w.length > 4), stress = (long.length ? long[long.length - 1] : words[words.length - 1] || '').toLowerCase();
    L.push(`## [${t}] ${s}`, `Pace: ${short ? 'slow' : turn ? 'measured' : 'normal'}`, `Stress: ${stress}`, `Pause before: ${turn ? 'long' : q ? 'short' : 'none'}`, `Feeling: ${q ? 'curious' : turn ? 'dry' : ''}`, ''); }
  if (!n) { console.error('No HEAR: lines in ' + file); process.exit(1); }
  const out = opt('out') || 'voice-direction.md'; fs.writeFileSync(out, L.join('\n'));
  console.log(`Wrote ${out}: ${n} lines to direct. Then: node scripts/direct.mjs check ${out}`); process.exit(0);
}

const blocks = fs.readFileSync(file, 'utf8').split(/^##\s+/m).slice(1).map(b => { const head = b.split('\n')[0].trim(), get = k => ((b.match(new RegExp('^' + k + ':[ \\t]*(.*)$', 'mi')) || [])[1] || '').trim(); return { head, line: head.replace(/^\[[^\]]*\]\s*/, ''), pace: get('Pace').toLowerCase(), stress: get('Stress').toLowerCase(), pause: get('Pause before').toLowerCase(), feeling: get('Feeling') }; });
if (!blocks.length) { console.error('No "## [time] line" entries in ' + file + '. Start from: node scripts/direct.mjs sheet script.txt'); process.exit(1); }

if (cmd === 'check') {
  const P = [];
  for (const b of blocks) { for (const k of ['pace', 'stress', 'pause', 'feeling']) if (!b[k]) P.push(`${b.head.slice(0, 50)}: ${k} blank`); if (b.pace && !PACE.includes(b.pace)) P.push(`${b.head.slice(0, 50)}: pace "${b.pace}" is not one of ${PACE.join(', ')}`); if (b.stress && !b.line.toLowerCase().replace(/[^\w\s']/g, ' ').split(/\s+/).includes(b.stress.replace(/[^\w']/g, ''))) P.push(`${b.head.slice(0, 50)}: the stressed word "${b.stress}" is not in the line`); }
  const paces = new Set(blocks.map(b => b.pace).filter(Boolean)); if (blocks.length > 5 && paces.size === 1) P.push(`every line is "${[...paces][0]}": a read with one pace is a reader, not a narrator. Slow the turn, quicken the list.`);
  for (const p of P) console.log('REFUSED ' + p);
  console.log(P.length ? `Line direction: ${P.length} problem${P.length > 1 ? 's' : ''} in ${blocks.length} lines.` : `Line direction: ${blocks.length} lines directed, ${paces.size} paces used.`);
  process.exit(P.length ? 2 : 0);
}
if (cmd === 'prompt') { for (const b of blocks) console.log(`${b.pause === 'long' ? '... ' : b.pause === 'short' ? '. ' : ''}[${b.feeling || 'plain'}, ${b.pace || 'normal'}, stress "${b.stress}"] ${b.line}`); process.exit(0); }
usage();
