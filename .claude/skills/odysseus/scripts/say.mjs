#!/usr/bin/env node
// The pronunciation sheet: every name in the script with how to say it, so the voice says it right and the captions spell it right.
//   node scripts/say.mjs <project>                 lists the names in script.txt that say.md does not cover yet (exit 2 if any)
//   node scripts/say.mjs <project> --voice out.txt  the script with each name swapped for how to say it: give this to the voice tool
//   node scripts/say.mjs test
// say.md lines: "Odysseus = oh-DISS-ee-us". Captions keep the real spelling; only the voice gets the spoken one.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';

const COMMON = new Set('I A The And But So Then When What Why How Who Where This That These Those It Its He She They We You Our Your His Her Their In On At Of For To From With By As If Or Not No Yes All One Two Three First Last Now Here There Every Each Some Most More Just Even Still After Before Over Under Into Out Up Down SEE HEAR SHOT VO'.split(' '));
// names: capitalised words (or runs of them) that are not the first word of a sentence and not common words
export function names(text) {
  const found = new Set();
  for (const line of text.split(/\r?\n/)) {
    const bare = line.replace(/^\s*(\[[^\]]*\]\s*)*/, ''); // "[0:00] [Context] SEE: ..." is still a picture line
    if (/^\s*(SEE|SHOT|TEXT|#)/.test(bare)) continue; // only what is said
    const said = bare.replace(/^\s*(HEAR|VO)\s*:?/i, '');
    for (const m of said.matchAll(/(^|[.!?]\s+|\s)((?:[A-Z][\p{L}'-]+)(?:\s+[A-Z][\p{L}'-]+)*)/gu)) {
      const first = m.index === 0 || /[.!?]\s+$/.test(m[1]) || /^\s*$/.test(said.slice(0, m.index + m[1].length));
      const words = m[2].split(/\s+/).filter((w, i) => !(i === 0 && first) && !COMMON.has(w));
      if (words.length) found.add(words.join(' ').replace(/'s$/, ''));
    }
  }
  return [...found];
}
export const sheet = t => Object.fromEntries(t.split(/\r?\n/).filter(l => !/^\s*#/.test(l)).map(l => l.match(/^\s*[-*]?\s*(.+?)\s*=\s*(.+?)\s*$/)).filter(Boolean).map(m => [m[1], m[2]]));
export const spoken = (text, S) => Object.entries(S).sort((a, b) => b[0].length - a[0].length).reduce((t, [n, s]) => t.replace(new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g'), s), text);

const argv = process.argv.slice(2);
if (argv[0] === 'test') {
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
  const n = names('HEAR: Then Odysseus sailed past Scylla and Charybdis. The gods watched.\nSEE: Ithaca at dawn');
  ok(n.includes('Odysseus') && n.includes('Scylla') && n.includes('Charybdis') && !n.includes('Then') && !n.includes('Ithaca'), 'finds the said names only: ' + n);
  ok(!names('[0:00] [Context] SEE: a wide sky  TEXT: WHY NOT PURPLE?\nHEAR: The sky.').length, 'a timed picture line is not said');
  ok(spoken('Odysseus met Odysseus', sheet('Odysseus = oh-DISS-ee-us')) === 'oh-DISS-ee-us met oh-DISS-ee-us', 'swaps names for the voice');
  console.log('say self-test: ok'); process.exit(0);
}
const d = argv[0], read = f => fs.existsSync(path.join(d || '', f)) ? fs.readFileSync(path.join(d, f), 'utf8') : '';
if (!d || !read('script.txt')) { console.error('node scripts/say.mjs <project folder with script.txt> [--voice out.txt]'); process.exit(1); }
const S = sheet(read('say.md')), all = names(read('script.txt')), missing = all.filter(n => !S[n] && !n.split(' ').every(w => S[w]));
const vi = argv.indexOf('--voice');
if (vi > 0) { fs.writeFileSync(argv[vi + 1], spoken(read('script.txt'), S)); console.log(`wrote ${argv[vi + 1]}: the script with ${Object.keys(S).length} names spelled as they are said. Give this to the voice tool, never the captions.`); }
if (!missing.length) { console.log(`Every name in the script (${all.length}) is on the sheet.`); process.exit(0); }
if (!read('say.md')) fs.writeFileSync(path.join(d, 'say.md'), '# How to say the names (name = how it sounds)\n\n');
console.log(`${missing.length} name(s) are not on say.md yet. Add each with how it is said (look it up: a dictionary, the person's own videos, the place's own guide), one per line:\n` + missing.map(n => `${n} = ?`).join('\n') + '\nAsk the maker for any name about them, their family, brand or town.');
process.exit(2);
