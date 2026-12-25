#!/usr/bin/env node
// Keep the maker's hand edits when a code film is made again. Every generated file is remembered as it was generated; when the maker (or anyone)
// changed it by hand since, the next generation is merged with those changes instead of written over them.
//   node scripts/handkeep.mjs write <film.html> --from <new version>   put the new version in, hand edits kept; exit 2 when both changed the same lines
//   node scripts/handkeep.mjs show <film.html>                          what was changed by hand since it was generated
//   node scripts/handkeep.mjs base <film.html>                          remember it as generated now (after the maker says the hand edits are the new start)
//   node scripts/handkeep.mjs test
// film.mjs and scene.mjs write through it by themselves. On a clash nothing is overwritten: the new version waits beside it as <name>.new<ext>
// and each clash is quoted, both sides, for the maker to choose. The remembered copies live in .handkeep/ beside the file. Needs git (for its
// three-way merge); without it a hand-edited file is left alone and the new version waits beside it.
// Ideas only, our own code: kiyeonjeon21/reframe (licence unclear), an agent's new version keeps the edits made by hand.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const baseOf = f => path.join(path.dirname(f), '.handkeep', path.basename(f)), lf = t => t.replace(/\r\n/g, '\n'), read = f => lf(fs.readFileSync(f, 'utf8'));
const remember = (f, t) => { fs.mkdirSync(path.dirname(baseOf(f)), { recursive: true }); fs.writeFileSync(baseOf(f), t) };
function git(args, texts) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'handkeep-')); try { const fs3 = texts.map((t, i) => { const p = path.join(d, 'abc'[i]); fs.writeFileSync(p, t); return p }); return spawnSync('git', [...args, ...fs3], { encoding: 'utf8', cwd: d, maxBuffer: 1 << 28 }) } finally { fs.rmSync(d, { recursive: true, force: true }) } }
// { how: 'new' | 'same' | 'written' | 'merged' | 'clash' | 'aside', clashes }
export function put(file, text) {
  file = path.resolve(file); text = lf(text); fs.mkdirSync(path.dirname(file), { recursive: true }); const e = path.parse(file), aside = path.join(e.dir, `${e.name}.new${e.ext}`), wait = (how, clashes = []) => { fs.writeFileSync(aside, text); return { how, clashes, aside } };
  if (!fs.existsSync(file)) { fs.writeFileSync(file, text); remember(file, text); return { how: 'new', clashes: [] } }
  const now = read(file), base = fs.existsSync(baseOf(file)) ? read(baseOf(file)) : null;
  if (now === text) { remember(file, text); return { how: 'same', clashes: [] } }
  if (base === null) { // made before this script knew it: nobody can say what was changed by hand, so the old one is kept, never lost
    const old = path.join(e.dir, 'Old', `${e.name}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}${e.ext}`); fs.mkdirSync(path.dirname(old), { recursive: true }); fs.copyFileSync(file, old); fs.writeFileSync(file, text); remember(file, text); return { how: 'written', clashes: [], old };
  }
  if (now === base) { fs.writeFileSync(file, text); remember(file, text); return { how: 'written', clashes: [] } }
  const m = git(['merge-file', '-p', '-L', 'by hand', '-L', 'before', '-L', 'new'], [now, base, text]); if (m.error || m.status === null || m.status < 0 || m.status > 127) return wait('aside');
  if (m.status > 0) return wait('clash', [...lf(m.stdout).matchAll(/^<<<<<<< by hand\n([\s\S]*?)^=======\n([\s\S]*?)^>>>>>>> new$/gm)].map(x => ({ hand: x[1].trim(), made: x[2].trim() })));
  fs.writeFileSync(file, m.stdout); remember(file, text); return { how: 'merged', clashes: [] };
}
export function byHand(file) { const b = baseOf(path.resolve(file)); if (!fs.existsSync(b)) return null; const q = git(['diff', '--no-index', '--no-color', '-U0'], [read(b), read(file)]); return lf(q.stdout || '').split('\n').filter(l => /^[+-](?![+-]{2} )/.test(l)) }
export const say = (file, r) => ({ new: `Wrote ${file}`, same: `${file} is already this version`, written: `Wrote ${file}${r.old ? ` (the one before is kept in ${r.old})` : ''}`, merged: `Wrote ${file}, with the changes made by hand kept (node scripts/handkeep.mjs show ${file})`, aside: `${file} was changed by hand and git is not here to merge it, so it was left alone. The new version is ${r.aside}`,
  clash: `NOT written over: ${r.clashes.length} place${r.clashes.length === 1 ? '' : 's'} in ${file} changed both by hand and in the new version. Ask the maker which one stays; the new version is ${r.aside}\n${r.clashes.slice(0, 8).map((c, i) => `${i + 1}. by hand: ${c.hand.split('\n').slice(0, 4).join(' | ').slice(0, 200) || '(taken out)'}\n   new:     ${c.made.split('\n').slice(0, 4).join(' | ').slice(0, 200) || '(taken out)'}`).join('\n')}` })[r.how];

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, file, ...rest] = process.argv.slice(2), from = rest[rest.indexOf('--from') + 1];
  if (cmd === 'test') { selfTest(); process.exit(0) }
  if (!['write', 'show', 'base'].includes(cmd) || !file) { console.error('Use: handkeep.mjs write <film.html> --from <new version> | show <film.html> | base <film.html>'); process.exit(1) }
  if (cmd === 'write') { if (!rest.includes('--from') || !from || !fs.existsSync(from)) { console.error('Name the new version: --from <file>'); process.exit(1) } const r = put(file, fs.readFileSync(from, 'utf8')); console.log(say(file, r)); process.exit(['clash', 'aside'].includes(r.how) ? 2 : 0) }
  if (!fs.existsSync(file)) { console.error(`There is no file at ${file}`); process.exit(1) }
  if (cmd === 'base') { remember(path.resolve(file), read(file)); console.log(`Remembered: ${file} as it is now is the start for the next version.`); process.exit(0) }
  const d = byHand(file); console.log(d === null ? 'Not known: this file was not written through handkeep.mjs yet.' : d.length ? `Changed by hand since it was generated (- before, + now):\n${d.slice(0, 80).join('\n')}` : 'Nothing was changed by hand.');
}

function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL handkeep: ' + m); process.exit(1) } }, d = fs.mkdtempSync(path.join(os.tmpdir(), 'hand keep ')), f = path.join(d, 'film.html'), ed = (a, b) => fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(a, b));
  try {
    const v1 = ['<style>', 'h1{color:red}', '', 'p{font-size:20px}', '</style>', '<h1>Storm</h1>', '', '<p>one</p>', ''].join('\n');
    T(put(f, v1).how === 'new' && put(f, v1).how === 'same', 'first written, then the same'); T(put(f, v1.replace('one', 'two')).how === 'written', 'no hand edit: the new version simply goes in');
    ed('color:red', 'color:#0a3'); T(byHand(f).join().includes('+h1{color:#0a3}'), 'the hand edit is shown'); const r = put(f, v1.replace('one', 'three')); T(r.how === 'merged' && /#0a3/.test(read(f)) && /three/.test(read(f)), 'the hand edit and the new line both stay: ' + JSON.stringify(r));
    T(put(f, v1.replace('one', 'four')).how === 'merged' && /#0a3/.test(read(f)), 'and stay again the next time'); const before = read(f), c = put(f, v1.replace('color:red', 'color:blue').replace('one', 'four'));
    T(c.how === 'clash' && c.clashes.length === 1 && /#0a3/.test(c.clashes[0].hand) && /blue/.test(c.clashes[0].made) && read(f) === before && /blue/.test(read(c.aside)), 'both changed one line: nothing is overwritten, both sides are quoted: ' + JSON.stringify(c));
    fs.writeFileSync(f, read(f).replace(/\n/g, '\r\n')); T(put(f, v1.replace('one', 'five')).how === 'merged' && /five/.test(read(f)) && /#0a3/.test(read(f)), 'an editor that saved Windows line ends is not a clash');
    const g = path.join(d, 'old.html'); fs.writeFileSync(g, 'hand made'); const o = put(g, v1); T(o.how === 'written' && fs.readFileSync(o.old, 'utf8') === 'hand made', 'a file nobody remembered is kept in Old, never lost');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
  console.log('handkeep self-test: ok');
}
