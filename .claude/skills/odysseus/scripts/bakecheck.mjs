#!/usr/bin/env node
// Checks a baked break, fall or collapse before it is rendered: pieces through the floor, pieces that move before the hit,
// pieces shot off by the solver, a simulation that was never baked. Reads the .blend, never changes it.
//   node scripts/bakecheck.mjs <shot.blend> [--floor 0] [--hit 19] [--sink 0.05] [--speed 60] [--move 0.05] [--rest]
//        --floor  height of the ground in metres     --hit   the frame of the impact: nothing may move before it
//        --sink   how deep counts as a fault, metres  --speed the fastest a piece may go, m/s   --rest  must be still at the end
//        Writes <shot>.bakecheck.json; exit 2 on a fault, 1 when it could not run.
//   node scripts/bakecheck.mjs test                    plants faults and proves each is caught
// A shot baked with an add-on in its own Blender profile: set BLENDER_USER_RESOURCES to that profile first. guides/physics.md
import './oops.js';
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { findBlender } from './bkit.mjs';
const PY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'blender', 'bakecheck.py');
const num = (a, k, d) => { const i = a.indexOf('--' + k); if (i < 0) return d; const v = Number(a[i + 1]); if (a[i + 1] === undefined || !Number.isFinite(v)) throw new Error(`--${k} needs a number`); return v; };
function run(file, o) {
  const bl = findBlender(); if (!bl) throw new Error('Blender is not installed or not found. Install it from blender.org (free), or set BLENDER=<path to blender>.');
  const r = spawnSync(bl, ['-b', '--disable-autoexec', ...(file ? [file] : []), '--python-exit-code', '1', '-P', PY, '--', JSON.stringify(o)], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const l = (r.stdout || '').split(/\r?\n/).find(x => x.startsWith('BAKECHECK '));
  if (r.status || !l) throw new Error('Blender could not check it: ' + ((r.stderr || '') + (r.stdout || '')).trim().split('\n').slice(-3).join(' | '));
  return JSON.parse(l.slice(10));
}
export function check(file, a = []) {
  const o = { floor: num(a, 'floor', 0), hit: num(a, 'hit', 0), sink: num(a, 'sink', .05), speed: num(a, 'speed', 60), move: num(a, 'move', .05), rest: a.includes('--rest') };
  if (!fs.existsSync(file)) throw new Error('no such file: ' + file);
  return run(path.resolve(file), o);
}
function test() {
  if (!findBlender()) { console.log('bakecheck self-test: skipped, no Blender'); return; }
  const got = run(null, { test: true }), miss = got.filter(([w, g]) => w !== g);
  if (miss.length) { console.error('bakecheck self-test: FAILED ' + miss.map(([w, g]) => `wanted ${w}, got ${g}`).join('; ')); process.exitCode = 1; return; }
  console.log('bakecheck self-test: ok (' + got.map(x => x[0]).join(', ') + ')');
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const [f, ...a] = process.argv.slice(2);
  try {
    if (!f || f === '--help') console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 10).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
    else if (f === 'test') test();
    else {
      const r = check(f, a); fs.writeFileSync(f.replace(/\.blend$/i, '') + '.bakecheck.json', JSON.stringify(r, null, 1));
      for (const x of r.faults) console.log(`FAULT ${x.code}  ${x.say}`); if (r.note) console.log('note  ' + r.note);
      console.log(r.faults.length ? `REFUSED: ${r.faults.length} fault(s) in ${r.pieces} pieces. Fix the setup and bake again (guides/physics.md).` : `PASS: ${r.pieces} pieces, ${r.moved} move, frames ${r.frames.join('-')}.`);
      if (r.faults.length) process.exitCode = 2;
    }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
