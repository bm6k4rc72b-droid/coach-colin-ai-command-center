#!/usr/bin/env node
// Frame gates: the checks that refuse (exit 2), so a lesson learned from a failure can never be forgotten.
// Written after a long form shipped with skips: borrowed pieces crossed the source's cuts, pieces were 1-9 frames long,
// and a camera flying through twelve rings strobed. Each was caught by a frame-by-frame audit nobody ran.
//   node scripts/framegate.mjs audit film.mp4 [--planned "12.3=why"] [--min 0.4] [--cut 0.25]
//       every frame of the file you deliver: a picture shorter than --min seconds between two cuts is a skip or a flash,
//       three or more in a row is a strobe. --planned lists wanted flashes, each with what was checked
//       ("12.3=lightning on 'strike', strip checked" or a planned.json; a bare time is refused, see planned.mjs). Writes film.mp4.audit.json.
//   node scripts/framegate.mjs cuts source.mp4 --into edit.json [--name src]    the source's cut times, saved in the edit list
//   node scripts/framegate.mjs edl edit.json      every piece of an edit list stays inside one unbroken source shot and lasts --min
//       edit.json: { "fps": 30, "min": 0.4, "sources": { "src": { "cuts": [4.2, 9.8] } }, "pieces": [ { "src": "src", "a": 1.0, "b": 3.5 } ] }
//       a wanted short piece carries "planned": true
//   node scripts/framegate.mjs handover film.mp4 [--project <folder>]   before anyone is sent the file: its audit is newer than it and
//       clean, the edit list passes, qc passed; prints which checks ran, with their numbers, to paste into the message
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { plannedOrExit, plannedFor } from './planned.mjs';

const [cmd, file, ...rest] = process.argv.slice(2), o = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) o[rest[i].slice(2)] = rest[i + 1] === undefined || rest[i + 1].startsWith('--') ? true : rest[++i];
const usage = 'node scripts/framegate.mjs audit film.mp4 [--planned "12.3=why"] | cuts source.mp4 --into edit.json [--name src] | edl edit.json | handover film.mp4 [--project <folder>]';
if (!cmd || !file) { console.log(usage); process.exit(1); }
if (!fs.existsSync(file)) { console.error('No file ' + file); process.exit(1); }
const W = 32, H = 18;

// every frame shrunk to 32 x 18; a cut is a frame whose colours differ from the last by more than --cut (0 to 1)
function scan(f, cut = +(o.cut || 0.25)) {
  const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  if (pr.error || pr.status) { console.error('ffprobe could not read ' + f + ' (node scripts/doctor.mjs says if ffmpeg is installed)'); process.exit(1); }
  const [a, b] = pr.stdout.trim().split('/').map(Number), fps = a / (b || 1);
  const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `scale=${W}:${H}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 }).stdout, n = W * H * 3, frames = Math.floor(raw.length / n), cuts = [];
  for (let i = 1; i < frames; i++) { let s = 0; for (let k = 0; k < n; k++) s += Math.abs(raw[i * n + k] - raw[(i - 1) * n + k]); if (s / n / 255 > cut) cuts.push(i); }
  return { fps, frames, cuts };
}

if (cmd === 'audit') {
  const planned = plannedOrExit(o.planned); // read first: a list without reasons is refused before the long scan
  const { fps, frames, cuts } = scan(file), minF = Math.round(+(o.min || 0.4) * fps);
  const edges = [0, ...cuts, frames], short = [];
  for (let i = 0; i + 1 < edges.length; i++) { const len = edges[i + 1] - edges[i]; if (len < minF) short.push({ f: edges[i], len }); }
  // runs of short pictures next to each other are one fault: three or more is a strobe
  const flags = [];
  for (const s of short) { const l = flags[flags.length - 1]; if (l && l.f + l.len === s.f) { l.len += s.len; l.n++; } else flags.push({ ...s, n: 1 }); }
  const out = flags.map(x => ({ at: +(x.f / fps).toFixed(2), frames: x.len, kind: x.n >= 3 ? 'strobe' : 'skip or flash', planned: !!plannedFor(planned, x.f / fps, x.f / fps, 0.25), why: (plannedFor(planned, x.f / fps, x.f / fps, 0.25) || {}).why }));
  const bad = out.filter(x => !x.planned), st = fs.statSync(file);
  const audit = { file: path.resolve(file), bytes: st.size, mtimeMs: st.mtimeMs, fps: +fps.toFixed(3), frames, cuts: cuts.length, cutFrames: cuts, min: minF, flags: out, clean: !bad.length, ran: new Date().toISOString() };
  fs.writeFileSync(file + '.audit.json', JSON.stringify(audit, null, 2) + '\n');
  for (const x of out) console.log(`${x.planned ? 'planned' : 'FLAG   '} ${x.at.toFixed(2)} s: ${x.frames} frame${x.frames > 1 ? 's' : ''}, ${x.kind}`);
  console.log(`Frame audit: ${frames} frames, ${cuts.length} cuts, ${bad.length} unplanned flag${bad.length === 1 ? '' : 's'}, ${out.length - bad.length} planned (pictures under ${minF} frames). Written: ${file}.audit.json`);
  if (bad.length) console.log('Do not deliver. A skip: the edit borrowed frames across a cut, or a piece is too short; fix the edit list (framegate.mjs edl). A strobe: repeated objects pass the lens one per frame; hold the camera and let the object move, or slow the move so each takes 4 frames or more. A wanted flash: --planned <seconds>.');
  process.exit(bad.length ? 2 : 0);
}

if (cmd === 'cuts') {
  if (!o.into) { console.error('Say which edit list to save the cuts in: --into edit.json'); process.exit(1); }
  const { fps, cuts } = scan(file), name = o.name || path.basename(file, path.extname(file));
  const e = fs.existsSync(o.into) ? JSON.parse(fs.readFileSync(o.into, 'utf8')) : { fps: Math.round(fps), min: 0.4, sources: {}, pieces: [] };
  e.sources = { ...(e.sources || {}), [name]: { file: path.resolve(file), cuts: cuts.map(c => +(c / fps).toFixed(3)) } };
  fs.writeFileSync(o.into, JSON.stringify(e, null, 2) + '\n');
  console.log(`${name}: ${cuts.length} cuts saved in ${o.into}. Pieces borrowed from it must stay between two of them.`);
  process.exit(0);
}

function edl(f) {
  const e = JSON.parse(fs.readFileSync(f, 'utf8')), fps = e.fps || 30, min = e.min ?? 0.4, half = 0.5 / fps, P = [];
  (e.pieces || []).forEach((p, i) => {
    const s = (e.sources || {})[p.src], name = `piece ${i + 1}${p.shot ? ' (shot ' + p.shot + ')' : ''}`;
    if (p.src && !s) P.push(`${name}: source "${p.src}" has no cut list (framegate.mjs cuts <file> --into ${path.basename(f)} --name ${p.src})`);
    const x = s ? (s.cuts || []).filter(c => c > p.a + half && c < p.b - half) : [];
    if (x.length) P.push(`${name}: ${p.src} ${p.a}-${p.b} s crosses the source cut at ${x.join(', ')} s, so ${Math.round(Math.min(...x.map(c => Math.min(c - p.a, p.b - c))) * fps)} frames of another picture come along. Keep it inside one shot.`);
    if (p.b - p.a < min && !p.planned) P.push(`${name}: ${((p.b - p.a) * fps).toFixed(0)} frames, under ${min} s: it reads as a skip. Lengthen it, drop it, or mark "planned": true if the flash is wanted.`);
  });
  return { n: (e.pieces || []).length, P };
}

if (cmd === 'edl') {
  const { n, P } = edl(file);
  for (const p of P) console.log('REFUSED ' + p);
  console.log(P.length ? `Edit gate: ${P.length} problem${P.length > 1 ? 's' : ''} in ${n} pieces. Nothing renders until it passes.` : `Edit gate: ${n} pieces, none crosses a source cut, none under the minimum.`);
  process.exit(P.length ? 2 : 0);
}

if (cmd === 'handover') {
  const st = fs.statSync(file), af = file + '.audit.json', L = [], bad = [];
  const a = fs.existsSync(af) ? JSON.parse(fs.readFileSync(af, 'utf8')) : null;
  if (!a) bad.push('the frame audit never ran on this file: node scripts/framegate.mjs audit ' + file);
  else if (a.bytes !== st.size || st.mtimeMs > a.mtimeMs + 1000) bad.push('the file changed after its frame audit (re-timed, re-exported or re-encoded): audit it again');
  else if (!a.clean) bad.push(`the frame audit has ${a.flags.filter(x => !x.planned).length} unplanned flags`);
  if (a) L.push(`Frame audit on this exact file: ${a.frames} frames, every one checked; ${a.cuts} cuts; ${a.flags.filter(x => !x.planned).length} unplanned flags, ${a.flags.filter(x => x.planned).length} planned (${a.ran.slice(0, 16).replace('T', ' ')})`);
  // provenance: the file was built from its sources by a script, and neither changed since (provenance.mjs)
  if (fs.existsSync(file + '.build.json')) { const pv = spawnSync(process.execPath, [path.join(path.dirname(decodeURIComponent(new URL(import.meta.url).pathname).replace(/^\/(\w:)/, '$1')), 'provenance.mjs'), 'check', file], { encoding: 'utf8' }); L.push((pv.stdout.match(/^Provenance:.*$/m) || ['Provenance: checked'])[0]); if (pv.status) bad.push('provenance: ' + (pv.stdout.match(/^REFUSED (.*)$/m) || [, 'the file or its sources changed after the build'])[1]); }
  else L.push('Provenance: no build record (render.mjs and export.mjs write one; a file without one cannot be shown to come from its sources: provenance.mjs record)');
  if (o.project) {
    const ej = path.join(o.project, 'edit', 'edit.json');
    if (fs.existsSync(ej)) { const r = edl(ej); L.push(`Edit gate: ${r.n} pieces, ${r.P.length} problems`); if (r.P.length) bad.push('the edit list fails its gate'); }
    const qc = path.join(o.project, 'out', 'qc.txt');
    if (!fs.existsSync(qc)) bad.push('qc.mjs never ran: node scripts/qc.mjs ' + file + ' --project ' + o.project);
    else { const q = fs.readFileSync(qc, 'utf8'); if (fs.statSync(qc).mtimeMs < st.mtimeMs - 1000) bad.push('qc.txt is older than the file'); else if (!/RESULT: PASS/.test(q)) bad.push('qc.mjs did not pass'); L.push('Safety and captions (qc.mjs): ' + ((q.match(/^Flashing:.*$/m) || q.match(/^FLASHING:.*$/m) || [''])[0] || 'see out/qc.txt') + ' ' + (/RESULT: PASS/.test(q) ? 'PASS' : 'FAIL')); }
  }
  console.log('Checks that ran:\n- ' + (L.join('\n- ') || 'none'));
  if (bad.length) { console.log('\nNOT READY TO SEND: ' + bad.join('; ') + '. Do not call it reviewed or send it.'); process.exit(2); }
  console.log('\nReady to send. Paste the lines above into the message: say what was checked, with its numbers, and nothing more.');
  process.exit(0);
}
console.log(usage); process.exit(1);
