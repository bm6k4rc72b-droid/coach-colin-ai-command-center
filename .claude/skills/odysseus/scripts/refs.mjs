#!/usr/bin/env node
// The maker's references: pictures, clips, voices, tracks and links they love, kept per stage, and a match sheet for a picture. See guides/references.md.
//   node scripts/refs.mjs add <project> <file or link> --for <stage> [--note "what I love about it"]   copy it into refs/<stage>/ and list it
//   node scripts/refs.mjs list <project> [--for <stage>]                                             what the maker gave, per stage
//   node scripts/refs.mjs match <picture>                                                            its colours, light and contrast, and the sheet to fill to match it
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pngText, graphSettings } from './local.mjs';

const [cmd, ...args] = process.argv.slice(2);
const opt = k => { const i = args.indexOf('--' + k); return i < 0 ? '' : String(args[i + 1] ?? ''); };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--')));
const listFile = d => path.join(d, 'refs', 'refs.json');
const load = d => fs.existsSync(listFile(d)) ? JSON.parse(fs.readFileSync(listFile(d), 'utf8')) : [];

if (cmd === 'add') {
  const [d, src] = pos, stage = opt('for') || 'look';
  if (!d || !src || !fs.existsSync(path.join(d, 'project.json'))) { console.error('Usage: refs.mjs add <project folder> <file or link> --for <stage> --note "what you love about it"'); process.exit(1); }
  let where = src;
  if (!/^https?:\/\//i.test(src)) {
    if (!fs.existsSync(src)) { console.error(`No file ${src}`); process.exit(1); }
    const dir = path.join(d, 'refs', stage); fs.mkdirSync(dir, { recursive: true });
    where = path.join('refs', stage, path.basename(src)); fs.copyFileSync(src, path.join(d, where));
  }
  const L = load(d); L.push({ stage, ref: where, source: opt('source') || src, licence: opt('licence'), note: opt('note'), added: new Date().toISOString().slice(0, 10) });
  fs.mkdirSync(path.join(d, 'refs'), { recursive: true }); fs.writeFileSync(listFile(d), JSON.stringify(L, null, 2) + '\n');
  console.log(`Saved for ${stage}: ${where}${opt('note') ? ' (' + opt('note') + ')' : ''}. ${L.filter(r => r.stage === stage).length} reference(s) for ${stage} now.`);
} else if (cmd === 'list') {
  const [d] = pos, stage = opt('for'), L = load(d || '.').filter(r => !stage || r.stage === stage);
  if (!L.length) console.log(stage ? `No references for ${stage} yet.` : 'No references yet.');
  for (const r of L) console.log(`${r.stage.padEnd(10)} ${r.ref}${r.note ? '  - ' + r.note : ''}`);
} else if (cmd === 'match') {
  const [pic] = pos;
  if (!pic || !fs.existsSync(pic)) { console.error('Usage: refs.mjs match <picture>'); process.exit(1); }
  { // a picture saved by ComfyUI carries how it was made: give it back first, it beats guessing from colours
    const t = /\.png$/i.test(pic) ? pngText(pic) : {}; let g = null; try { g = t.prompt && JSON.parse(t.prompt) } catch {}
    if (g) { const st = graphSettings(g); console.log(`made with ComfyUI: seed ${st.seed ?? '?'}${st.models.length ? ', model ' + st.models.join(', ') : ''}\nprompt: ${st.prompt || '(none found)'}${t.workflow ? '\nthe whole workflow is inside too: drag the picture into ComfyUI to open it' : ''}\n`) }
  }
  const N = 8, r = spawnSync('ffmpeg', ['-v', 'error', '-i', pic, '-frames:v', '1', '-vf', `scale=${N}:${N}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 20 });
  if (r.status !== 0 || !r.stdout || r.stdout.length < N * N * 3) { console.error('ffmpeg could not read that picture (node scripts/doctor.mjs says if ffmpeg is installed).'); process.exit(1); }
  const px = []; for (let i = 0; i < N * N; i++) px.push([r.stdout[i * 3], r.stdout[i * 3 + 1], r.stdout[i * 3 + 2]]);
  // colours closer than 48 count as one; the biggest areas first
  const groups = [];
  for (const p of px) { const g = groups.find(g => Math.hypot(g.c[0] - p[0], g.c[1] - p[1], g.c[2] - p[2]) < 48); if (g) { g.n++; g.s = g.s.map((v, i) => v + p[i]); } else groups.push({ c: p, n: 1, s: [...p] }); }
  const hex = g => '#' + g.s.map(v => Math.round(v / g.n).toString(16).padStart(2, '0')).join('');
  const top = groups.sort((a, b) => b.n - a.n).slice(0, 6);
  const luma = px.map(([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b), mean = luma.reduce((a, b) => a + b, 0) / luma.length;
  const sd = Math.sqrt(luma.reduce((a, b) => a + (b - mean) ** 2, 0) / luma.length);
  const sat = px.reduce((a, p) => a + (Math.max(...p) - Math.min(...p)) / 255, 0) / px.length, warm = px.reduce((a, p) => a + p[0] - p[2], 0) / px.length;
  console.log(`PALETTE (biggest areas first): ${top.map(g => `${hex(g)} ${Math.round(g.n / px.length * 100)}%`).join(', ')}`);
  console.log(`LIGHT: ${mean < 80 ? 'dark, low key' : mean > 170 ? 'bright, high key' : 'middle key'} (average ${Math.round(mean / 2.55)}%), contrast ${sd < 35 ? 'soft' : sd > 70 ? 'hard' : 'medium'}, colour ${sat < 0.15 ? 'nearly monochrome' : sat > 0.45 ? 'saturated' : 'muted'}, ${warm > 15 ? 'warm' : warm < -15 ? 'cool' : 'neutral'}.`);
  console.log(`
Now look at the picture and fill every line, in exact words, before writing the prompt (guides/references.md):
MEDIUM: what it is made with (oil, gouache, cel, 3D toon, film photo, clay...) and what tool left the marks
MARKS AND EDGES: line weight and colour, brush or grain size, hard or soft edges, outlines or none
PALETTE: the colours above, named, with which areas they fill; the darkest dark and the lightest light
LIGHT: where it comes from, how hard, the colour of light and of shadow, any rim or glow
CAMERA: distance, height, lens feel (wide, normal, long), depth of field
COMPOSITION: where the subject sits, how much empty space, what leads the eye
SHAPES AND PEOPLE: proportions, faces, hands, how simplified
SURFACE AND TEXTURE: paper, canvas, film grain, noise, dust; how clean it is
WHAT IS NOT THERE: everything it avoids (gradients, outlines, detail, saturation...). Each becomes a NEGATIVE.
Then make one, put it beside the reference, list every difference, and fix only those. Borrow the look, never its characters, logos or exact scene.`);
} else {
  console.log('node scripts/refs.mjs add <project> <file or link> --for <stage> --note "..." | list <project> [--for <stage>] | match <picture>');
}
