#!/usr/bin/env node
// Repair a drifted face locally: only the moments that failed the face gate (face.mjs) go through the maker's face-restore
// template in ComfyUI, against the approved reference; the clip is rebuilt with its own timing and sound, the original is kept,
// and the face gate runs again. guides/ai-video.md, "Fixing a shot". Under the reel gates a still that fails is redone, not patched.
//   node scripts/facefix.mjs clip.mp4 --report clip.mp4.face.json --ref face.jpg --template face-restore [--out clip.fixed.mp4]
//        [--pad 0.25] [--project <p> --cast <id>] [--url <ComfyUI>]
// The template is the maker's own (a restore add-on), added with: node scripts/local.mjs templates add face-restore <file>
//   --slots image=<node>.image,ref=<node>.image
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runTemplate } from './local.mjs';
import { castFolder, consented, WRITE } from './lora.mjs';

const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[++i]; if (v === undefined) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v } return o };
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.error) throw Error('ffmpeg is needed and was not found'); if (r.status) throw Error('ffmpeg stopped: ' + (r.stderr || '').trim().split('\n').pop()); };

// the moments to repair: each failing sample of the face report, widened by pad seconds, overlaps merged
export function ranges(scores, fps, min, pad) {
  const r = scores.map((x, i) => ({ x, t: (Number(String(x.frame || '').match(/\d+/)?.[0] || i + 1) - 1) / fps })).filter(({ x }) => x.score !== null && x.score < min).map(({ t }) => [Math.max(0, t - pad), t + pad]);
  return r.sort((a, b) => a[0] - b[0]).reduce((m, s) => { const l = m[m.length - 1]; if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else m.push([...s]); return m }, []);
}

async function main() {
  const o = opts(process.argv.slice(2)), clip = o._[0];
  if (!clip || !o.report || !o.ref || !o.template) throw Error('node scripts/facefix.mjs clip.mp4 --report clip.mp4.face.json --ref face.jpg --template face-restore');
  for (const f of [clip, o.report, o.ref]) if (!fs.existsSync(f)) throw Error('File not found: ' + path.resolve(f));
  if (o.project && o.cast) { // a real person's face is changed only with their yes on the rights sheet
    const c = castFolder(o.project, o.cast);
    if (c.sheet && /real person|likeness of|the maker (themself|themselves)|based on a real/i.test(fs.readFileSync(c.sheet, 'utf8')) && !consented(o.project, c.name)) throw Error(`${c.name} is a real person: changing their face needs their yes. Add a row under People and voices in ${path.join(o.project, 'rights.md')} with their yes in Consent, like this: ${WRITE}`);
  }
  const rep = JSON.parse(fs.readFileSync(o.report, 'utf8')), entry = rep.clips?.[path.basename(clip)];
  if (!entry?.scores) throw Error(`${o.report} has no scores for ${path.basename(clip)}: run node scripts/face.mjs ${o.ref} ${clip} first`);
  const fps = Number(rep.fps || 2), min = Number(o.min || rep.min || 0.45), r = ranges(entry.scores, fps, min, Number(o.pad || 0.5 / fps));
  if (!r.length) return console.log(`nothing to repair: every sampled face in ${path.basename(clip)} is at or over ${min}`);
  const still = /\.(png|jpe?g)$/i.test(clip), out = o.out || clip.replace(/(\.\w+)$/, '.fixed$1'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-facefix-'));
  const restore = async (pic, n) => { const rec = await runTemplate(o.template, { image: pic, ref: o.ref, out: path.join(tmp, 'run' + n), url: o.url, poll: o.poll, seed: o.seed }); const f = rec.files.find(x => /\.(png|jpe?g|webp)$/i.test(x)); if (!f) throw Error(`the ${o.template} template saved no picture: it needs a Save Image node`); return path.join(rec.out, f) };
  let done = 0;
  try {
    if (still) { fs.copyFileSync(await restore(clip, 0), out); done = 1 }
    else {
      const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,width,height', '-of', 'csv=p=0', clip], { encoding: 'utf8' }).stdout.trim().split(',');
      const [W, H] = [pr[0], pr[1]], [a, b = 1] = pr[2].split('/').map(Number), vfps = a / b;
      ff('-i', clip, path.join(tmp, 'f%05d.png'));
      const frames = fs.readdirSync(tmp).filter(f => /^f\d+\.png$/.test(f)).sort();
      for (const [i, f] of frames.entries()) {
        const t = i / vfps; if (!r.some(([s, e]) => t >= s && t <= e)) continue;
        const fixed = await restore(path.join(tmp, f), i); ff('-i', fixed, '-vf', `scale=${W}:${H}`, path.join(tmp, f)); done++;
      }
      ff('-framerate', String(vfps), '-i', path.join(tmp, 'f%05d.png'), '-i', clip, '-map', '0:v', '-map', '1:a?', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', String(vfps), '-c:a', 'copy', out);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  console.log(`repaired ${done} frames in ${r.length} moment${r.length > 1 ? 's' : ''} (${r.map(([s, e]) => `${s.toFixed(2)}-${e.toFixed(2)} s`).join(', ')}): ${path.resolve(out)} (the original is kept)`);
  const gate = process.env.ODYSSEUS_FACE_SCRIPT || fileURLToPath(new URL('./face.mjs', import.meta.url));
  const g = spawnSync(process.execPath, [gate, o.ref, out, '--min', String(min)], { stdio: 'inherit' });
  if (g.status === 2) { console.log('face gate: still fails after repair. Redo the shot from its still instead.'); process.exit(2) }
  console.log(g.status ? 'face gate: could not run (face.mjs said why); check the repaired clip by eye before using it' : 'face gate: passed. Use the repaired clip.');
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { await main() } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
