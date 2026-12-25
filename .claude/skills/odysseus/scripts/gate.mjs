#!/usr/bin/env node
// Checks for realistic AI video, one per stage (guides/ai-video.md, "Stage gates for realistic AI video").
//   node scripts/gate.mjs brief                         a blank shot brief to fill for every clip
//   node scripts/gate.mjs briefs shots.md               every brief has all five parts, and each start matches the last end
//   node scripts/gate.mjs face still.png ref.jpg [ref2.jpg] [--out face-check.jpg]   the still beside the references, same height
//   node scripts/gate.mjs clip clip.mp4 [--fps 4] [--out clip-sheet.jpg]             every frame at 4 a second on one sheet, and what to reject
//   node scripts/gate.mjs cut a.mp4 b.mp4 [--out cut-check.jpg]                      the last frame of a beside the first frame of b
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const [cmd, ...args] = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : String(args[i + 1] ?? d); };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--')));
const ff = x => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...x], { encoding: 'utf8' }); if (r.error || r.status) { console.error('ffmpeg failed: ' + ((r.stderr || '').trim() || r.error) + ' (node scripts/doctor.mjs says if ffmpeg is installed)'); process.exit(1); } };
const need = (...f) => f.forEach(x => { if (!x || !fs.existsSync(x)) { console.error('No file ' + (x || '(missing)')); process.exit(1); } });
const PARTS = ['Starting state', 'Visible action', 'Ending state', 'Camera and pace', 'Reject if'];
const FLAGS = 'Reject or trim if you see: face drift (face, hair or body changes), an extra person or stray hand, melting (objects, walls or fingers warp or merge), a pop-in (a tool or object from nowhere), floating, fake contact (the tool does not touch the surface), a pose snap or a look at the camera, wrong physics (liquid, cloth, debris), a glossy look (plastic skin, over-sharp, over-saturated), or a change before the tool reaches the spot.';

if (cmd === 'brief') {
  console.log(`## Shot NN
Starting state: what the object looks like now; "same outfit, same tools as the last clip"
Visible action: what the left hand does, what the right hand does; one main action
Ending state: what is now visible, and what stays in place
Camera and pace: an angle a person could set up, normal speed, what must stay in frame (the point of contact)
Reject if: the concrete failures for this shot (the mark appears before the tool reaches it, something moves by itself, the outfit changes, a wrong grip)`);
} else if (cmd === 'briefs') {
  const [f] = pos; need(f);
  const shots = fs.readFileSync(f, 'utf8').split(/^##\s+/m).slice(1);
  if (!shots.length) { console.error('No "## Shot" headings in ' + f + '. Start from: node scripts/gate.mjs brief'); process.exit(1); }
  let bad = 0, lastEnd = '';
  shots.forEach((s, i) => {
    const name = s.split('\n')[0].trim(), get = p => ((s.match(new RegExp('^' + p + ':\\s*(.*)$', 'mi')) || [])[1] || '').trim();
    const miss = PARTS.filter(p => get(p).length < 4);
    const acts = (get('Visible action').match(/\b(then|after that|and then)\b/gi) || []).length;
    const w = [];
    if (miss.length) w.push('missing: ' + miss.join(', '));
    if (acts > 1) w.push(`${acts + 1} actions in sequence: one main action per clip`);
    if (i && lastEnd && get('Starting state') && !/same|as the last|as before|from shot|continues/i.test(get('Starting state'))) w.push('the starting state does not say it carries on from the last clip (outfit, tools, marks): ' + lastEnd.slice(0, 60));
    lastEnd = get('Ending state');
    if (w.length) bad++;
    console.log(`${name}: ${w.length ? w.join('; ') : 'ok'}`);
  });
  console.log(bad ? `\n${bad} of ${shots.length} briefs need work before any clip is made.` : `\nAll ${shots.length} briefs are complete.`);
  process.exit(bad ? 2 : 0);
} else if (cmd === 'face') {
  const [still, ...refs] = pos; need(still, ...refs);
  if (!refs.length) { console.error('Usage: gate.mjs face still.png ref.jpg [ref2.jpg]'); process.exit(1); }
  const out = opt('out', 'face-check.jpg'), all = [still, ...refs];
  ff([...all.flatMap(x => ['-i', x]), '-filter_complex', all.map((_, i) => `[${i}]scale=-2:1200[v${i}]`).join(';') + ';' + all.map((_, i) => `[v${i}]`).join('') + `hstack=inputs=${all.length}`, '-frames:v', '1', out]);
  console.log(`Face check: ${out} (the still on the left). Same face shape, hair and parting, body and outfit? Five fingers, a real grip? No border, rounded frame or warped corner? Show it to the maker and wait for their yes before any clip.`);
} else if (cmd === 'clip') {
  const [clip] = pos; need(clip);
  const fps = +opt('fps', 4), out = opt('out', 'clip-sheet.jpg');
  const d = +(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip], { encoding: 'utf8' }).stdout || 0) || 6;
  const n = Math.max(1, Math.ceil(d * fps)), cols = Math.min(n, 6), rows = Math.ceil(n / cols);
  ff(['-i', clip, '-vf', `fps=${fps},scale=320:-2,tile=${cols}x${rows}`, '-frames:v', '1', out]);
  console.log(`Clip sheet: ${out} (${n} frames at ${fps} a second, left to right). ${FLAGS}\nThen watch it once at normal speed, pausing where the tool touches the material. Most clips have two good seconds: keep those. Three failed tries: change the shot (wider, another angle, hide the hands), not the words.`);
} else if (cmd === 'cut') {
  const [a, b] = pos; need(a, b);
  const out = opt('out', 'cut-check.jpg'), la = out + '.a.png', fb = out + '.b.png';
  ff(['-sseof', '-0.2', '-i', a, '-update', '1', '-frames:v', '1', la]);
  ff(['-i', b, '-frames:v', '1', fb]);
  ff(['-i', la, '-i', fb, '-filter_complex', '[0]scale=-2:900[x];[1]scale=-2:900[y];[x][y]hstack', '-frames:v', '1', out]);
  fs.rmSync(la, { force: true }); fs.rmSync(fb, { force: true });
  console.log(`Cut check: ${out} (end of the first clip, start of the next). Same outfit and dirt, the object facing the same way, the same stage of work or a time jump the viewer can account for? Tools where they were left?`);
} else {
  console.log('node scripts/gate.mjs brief | briefs shots.md | face still ref [ref2] | clip clip.mp4 [--fps 4] | cut a.mp4 b.mp4');
}
