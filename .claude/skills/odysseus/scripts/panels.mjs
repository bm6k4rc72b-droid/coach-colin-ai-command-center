#!/usr/bin/env node
// Panels: one grid picture made at once (faces and rooms stay the same across panels) cut into exact panels, one panel made again and
// pasted back without touching the others, and finished panels laid out as a comic page or a storyboard sheet. guides/storyboard.md.
//   node scripts/panels.mjs cut grid.png --grid 2x2 --out panels/                       panel1.png ... panelN.png, left to right, top to bottom
//   node scripts/panels.mjs paste grid.png --grid 2x2 --panel 3 --from new.png --out grid2.png   only that panel's area changes
//   node scripts/panels.mjs page p1.png p2.png ... --layout 2x2 [--gutter 12] [--colour white] --out page.png
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[++i]; if (v === undefined) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v } return o };
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.error) throw Error('ffmpeg is needed and was not found'); if (r.status) throw Error('ffmpeg stopped: ' + (r.stderr || '').trim().split('\n').pop()) };
const size = f => { if (!f || !fs.existsSync(f)) throw Error('Picture not found: ' + f); const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim().split(',').map(Number); if (!r[0]) throw Error('Not a picture ffprobe can read: ' + f); return { w: r[0], h: r[1] } };
const grid = g => { const m = /^(\d+)x(\d+)$/.exec(g || ''); if (!m) throw Error('--grid columns x rows, e.g. 2x2 or 3x2'); return { cols: +m[1], rows: +m[2] } };
// the box of panel n (1-based, left to right, top to bottom): exact pixel edges, so panels tile the picture with nothing lost
export function box(W, H, cols, rows, n) { const c = (n - 1) % cols, r = Math.floor((n - 1) / cols), x0 = Math.round(c * W / cols), x1 = Math.round((c + 1) * W / cols), y0 = Math.round(r * H / rows), y1 = Math.round((r + 1) * H / rows); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } }

function cut(o) {
  const pic = o._[1], { w, h } = size(pic), { cols, rows } = grid(o.grid), out = o.out || pic.replace(/\.\w+$/, '-panels'); fs.mkdirSync(out, { recursive: true });
  for (let n = 1; n <= cols * rows; n++) { const b = box(w, h, cols, rows, n); ff('-i', pic, '-vf', `crop=${b.w}:${b.h}:${b.x}:${b.y}`, '-frames:v', '1', path.join(out, `panel${n}.png`)) }
  const b = box(w, h, cols, rows, 1); console.log(`${cols * rows} panels of ${b.w}x${b.h} cut from ${path.basename(pic)}: ${path.resolve(out)}`);
}
function paste(o) {
  const pic = o._[1], { w, h } = size(pic), { cols, rows } = grid(o.grid), n = Number(o.panel); if (!(n >= 1 && n <= cols * rows)) throw Error(`--panel must be 1 to ${cols * rows}`);
  size(o.from); const b = box(w, h, cols, rows, n), out = o.out || pic.replace(/(\.\w+)$/, `-p${n}$1`);
  ff('-i', pic, '-i', o.from, '-filter_complex', `[1]scale=${b.w}:${b.h}:flags=lanczos[p];[0][p]overlay=${b.x}:${b.y}:format=auto`, '-frames:v', '1', out);
  console.log(`panel ${n} replaced (${b.w}x${b.h} at ${b.x},${b.y}); the other panels are untouched: ${path.resolve(out)}`);
}
function page(o) {
  const pics = o._.slice(1); if (!pics.length) throw Error('node scripts/panels.mjs page p1.png p2.png ... --layout 2x2 --out page.png');
  const { cols, rows } = grid(o.layout || `${Math.min(pics.length, 2)}x${Math.ceil(pics.length / 2)}`); if (pics.length > cols * rows) throw Error(`${pics.length} panels do not fit a ${cols}x${rows} layout`);
  const { w, h } = size(pics[0]), g = Number(o.gutter ?? 12), W = cols * w + (cols + 1) * g, H = rows * h + (rows + 1) * g, colour = o.colour || 'white', out = o.out || 'page.png';
  const inputs = pics.flatMap(p => ['-i', p]), chain = pics.map((_, i) => `[${i + 1}]scale=${w}:${h}[s${i}]`).join(';');
  let last = '0', steps = []; pics.forEach((_, i) => { const x = g + (i % cols) * (w + g), y = g + Math.floor(i / cols) * (h + g), next = i === pics.length - 1 ? 'out' : `o${i}`; steps.push(`[${last}][s${i}]overlay=${x}:${y}[${next}]`); last = next });
  ff('-f', 'lavfi', '-i', `color=c=${colour}:s=${W}x${H}`, ...inputs, '-filter_complex', `${chain};${steps.join(';')}`, '-map', '[out]', '-frames:v', '1', out);
  console.log(`page: ${W}x${H}, ${pics.length} panels in a ${cols}x${rows} layout, ${g} px gutters: ${path.resolve(out)}`);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2)), c = o._[0];
    if (c === 'cut') cut(o); else if (c === 'paste') paste(o); else if (c === 'page') page(o);
    else throw Error('Use cut, paste or page (node scripts/panels.mjs cut grid.png --grid 2x2)');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
