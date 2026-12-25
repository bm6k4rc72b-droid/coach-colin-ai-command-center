#!/usr/bin/env node
// How long a render will take, measured before it starts, so no one waits eight hours for a broken film.
//   node scripts/estimate.mjs film.html [--fps 24] [--seconds 30] [--shape 9:16] [--probe 10] [--blur 8]   times --probe frames, projects the whole film (--blur: 8 drawings a frame)
//   node scripts/estimate.mjs scene.blend --frames 720 [--probe 1]                              times one frame in Blender, projects --frames
//   node scripts/estimate.mjs --minutes 95                                                        the rule alone: over 30 minutes needs the maker's yes
// Writes <file>.estimate.json; watch.mjs reads it and refuses a render over 30 minutes without --ok (the maker's yes, with the number said).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const LIMIT_MIN = 30; // a render past this is started only after the maker heard the number and said yes
const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const say = m => m < 1 ? 'under a minute' : m < 90 ? `about ${Math.round(m)} minutes` : `about ${(m / 60).toFixed(1)} hours`;
export const verdict = minutes => minutes > LIMIT_MIN ? `${say(minutes)}: over ${LIMIT_MIN} minutes, so it starts only after the maker hears this number and says yes (then add --ok to the watch.mjs command).` : `${say(minutes)}: under ${LIMIT_MIN} minutes, it may start.`;

if (o.minutes && !pos.length) { console.log(verdict(+o.minutes)); process.exit(+o.minutes > LIMIT_MIN ? 2 : 0); }
const file = pos[0]; if (!file || !fs.existsSync(file)) { console.log('node scripts/estimate.mjs film.html [--fps 24] [--seconds 30] | scene.blend --frames N | --minutes N'); process.exit(1); }
let perFrame, frames, how;
const t0 = Date.now();
if (/\.html?$/i.test(file)) {
  const fps = +(o.fps || 24), probe = +(o.probe || 10);
  let secs = +(o.seconds || 0);
  if (!secs) { const m = fs.readFileSync(file, 'utf8').match(/seconds\s*:\s*([\d.]+)/); secs = m ? +m[1] : 30; }
  frames = Math.ceil(secs * fps);
  const ts = Array.from({ length: probe }, (_, i) => (secs * (i + 0.5) / probe).toFixed(2)).join(','), out = path.join(path.dirname(path.resolve(file)), '.estimate-probe.jpg');
  const r = spawnSync(process.execPath, [path.join(here, 'render.mjs'), file, out, '--still', ts, ...(o.shape ? ['--shape', String(o.shape)] : [])], { encoding: 'utf8' });
  fs.rmSync(out, { force: true });
  if (r.status) { console.error('The probe render failed: ' + (r.stderr || r.stdout).trim().slice(0, 300)); process.exit(1); }
  const blur = Math.max(1, Math.round(+(o.blur || 1)));
  perFrame = (Date.now() - t0) / 1000 / probe * blur; how = `${probe} frames drawn in the browser` + (blur > 1 ? `, times ${blur} drawings a frame for motion blur` : '');
} else if (/\.blend$/i.test(file)) {
  frames = +(o.frames || 0); if (!frames) { console.error('Say how many frames the job renders: --frames 720'); process.exit(1); }
  const probe = +(o.probe || 1), bl = o.blender || 'blender';
  const r = spawnSync(bl, ['-b', file, '-o', path.join(path.dirname(path.resolve(file)), '.estimate-probe-####'), '-f', String(1)], { encoding: 'utf8' });
  if (r.error || r.status) { console.error(`Blender did not run (${r.error ? r.error.message : 'exit ' + r.status}). Give its path with --blender, or time one frame yourself and pass --minutes to watch.mjs.`); process.exit(1); }
  for (const f of fs.readdirSync(path.dirname(path.resolve(file)))) if (f.startsWith('.estimate-probe-')) fs.rmSync(path.join(path.dirname(path.resolve(file)), f), { force: true });
  perFrame = (Date.now() - t0) / 1000 / probe; how = `${probe} frame rendered in Blender (the first frame also pays for loading the file, so this is a little high)`;
} else { console.error('estimate.mjs times a film.html (render.mjs) or a .blend file.'); process.exit(1); }
const total = perFrame * frames, minutes = total / 60;
const est = { file: path.resolve(file), frames, perFrameSeconds: +perFrame.toFixed(3), minutes: +minutes.toFixed(1), how, measured: new Date().toISOString() };
fs.writeFileSync(file + '.estimate.json', JSON.stringify(est, null, 2) + '\n');
console.log(`${frames} frames at ${perFrame.toFixed(2)} s a frame (${how}): ${verdict(minutes)}\nWritten: ${file}.estimate.json (watch.mjs reads it).`);
process.exit(minutes > LIMIT_MIN ? 2 : 0);
