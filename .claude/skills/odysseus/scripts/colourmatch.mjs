#!/usr/bin/env node
// Colour matched to one hero clip, measured: ffmpeg's signalstats gives every clip's average brightness, contrast and the two colour
// axes; a clip that sits far from the hero's is a clip the eye reads as a different film (a warmer shot, a washed one).
//   node scripts/colourmatch.mjs hero.mp4 clip.mp4 [clip2.mp4 ...] | hero.mp4 --folder make/ [--max 12] [--out colourmatch.json]
//       [--max-de 10|off]
//       the distance is in 8-bit levels across brightness (Y), the colour axes (U, V) and contrast (Y spread); exit 2 over --max.
//       Levels are not what the eye sees: 8 levels of colour cast on a grey scene is a plain tint, while 8 levels on a saturated one
//       is nothing. So each clip's average colour is also compared with the hero's as the eye would (CIEDE2000, "Delta E": about 2
//       is just visible side by side, 5 is clear at a glance); exit 2 over --max-de too. --max-de off judges the levels only.
//   node scripts/colourmatch.mjs test     self-check: a planted cast is refused, matching clips pass
// CIEDE2000 is the CIE's published formula (Sharma, Wu and Dalal 2005, whose test pairs the self-test checks); written fresh.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
if (pos[0] === 'test') { // self-test: a planted grey cast the levels miss, and good clips that must pass untouched
  const os = await import('node:os'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-col-')), me = process.argv[1];
  const mk = (n, y, u, v) => { const f = path.join(d, n + '.mp4'), r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'nullsrc=s=160x90:d=1:r=10', '-vf', `format=yuv420p,geq=lum=${y}:cb=${u}:cr=${v}`, '-c:v', 'libx264', '-qp', '0', '-color_range', 'tv', f]); if (r.status) throw new Error('ffmpeg could not make the test clip ' + n); return f };
  const run = (...a) => { const r = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') } };
  let fails = 0; const ok = (name, pass, got) => { console.log((pass ? 'ok   ' : 'FAIL ') + name + (pass ? '' : '\n     ' + String(got).trim().split('\n').join('\n     '))); if (!pass) fails++ };
  const hero = mk('hero', 126, 128, 128), same = mk('same', 126, 128, 128), bright = mk('bright', 137, 128, 128), cast = mk('cast', 126, 136, 136), far = mk('far', 160, 128, 128);
  let r = run(hero, same, bright, '--out', path.join(d, 'a.json')); ok('a matching clip and one 11 levels brighter pass untouched (exit 0)', r.code === 0 && /one film/.test(r.out), r.out);
  r = run(hero, cast, '--out', path.join(d, 'b.json')); const j = fs.existsSync(path.join(d, 'b.json')) ? JSON.parse(fs.readFileSync(path.join(d, 'b.json'), 'utf8')) : {};
  ok('planted fault: a colour cast on grey that sits under the 12-level limit is refused by its perceptual difference', r.code === 2 && /REFUSED cast\.mp4/.test(r.out) && /Delta E/.test(r.out), r.out);
  ok('the report carries the perceptual difference (CIEDE2000) of every clip', j.clips && j.clips[0].dE > 12 && j.clips[0].dE < 16 && j.clips[0].dist < 12, JSON.stringify(j.clips));
  r = run(hero, cast, '--max-de', 'off', '--out', path.join(d, 'c.json')); ok('--max-de off is the way back: only the levels are judged', r.code === 0, r.out);
  r = run(hero, far, '--out', path.join(d, 'd.json')); ok('a clip far off in levels is still refused as before', r.code === 2 && /levels from the hero/.test(r.out), r.out);
  const de = deltaE2000; ok('CIEDE2000 gives the published test values (Sharma 2005)', de && Math.abs(de([50, 2.6772, -79.7751], [50, 0, -82.7485]) - 2.0425) < 1e-4 && Math.abs(de([50, 2.5, 0], [73, 25, -18]) - 27.1492) < 1e-4 && Math.abs(de([50, 2.5, 0], [50, 0, -2.5]) - 4.3065) < 1e-4, 'wrong values');
  fs.rmSync(d, { recursive: true, force: true }); console.log(fails ? fails + ' failed' : 'colourmatch self-test passed'); process.exit(fails ? 1 : 0);
}
const [hero, ...rest] = pos;
const clips = o.folder && o.folder !== true ? fs.readdirSync(String(o.folder)).filter(f => /\.(mp4|mov|mkv|webm)$/i.test(f)).map(f => path.join(String(o.folder), f)) : rest;
if (!hero || !fs.existsSync(hero) || !clips.length) { console.log('node scripts/colourmatch.mjs hero.mp4 clip.mp4 [...] | hero.mp4 --folder make/ [--max 12]'); process.exit(1); }
const stats = f => { const r = spawnSync('ffmpeg', ['-nostats', '-i', f, '-vf', 'fps=2,signalstats,metadata=print:file=-', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }); const take = k => { const xs = [...r.stdout.matchAll(new RegExp('signalstats\\.' + k + '=(-?[\\d.]+)', 'g'))].map(m => +m[1]); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; }; const s = { Y: take('YAVG'), U: take('UAVG'), V: take('VAVG'), spread: (take('YHIGH') ?? 0) - (take('YLOW') ?? 0) }; if (s.Y === null) { console.error('ffmpeg signalstats gave nothing for ' + f); process.exit(1); } return s; };
const H = stats(hero), max = +(o.max || 12), maxDe = /^(off|no|0)$/i.test(String(o['max-de'] ?? '')) ? Infinity : +(o['max-de'] && o['max-de'] !== true ? o['max-de'] : 10), rows = [], bad = [];
if (!(max > 0) || !(maxDe > 0)) { console.error('--max and --max-de take a number above 0 (or --max-de off)'); process.exit(1); }
for (const c of clips) { if (path.resolve(c) === path.resolve(hero)) continue; const s = stats(c), d = { Y: s.Y - H.Y, U: s.U - H.U, V: s.V - H.V, spread: s.spread - H.spread }, dist = +Math.sqrt(d.Y * d.Y + d.U * d.U + d.V * d.V + (d.spread * d.spread) / 4).toFixed(1), dE = +deltaE2000(yuvToLab(H.Y, H.U, H.V), yuvToLab(s.Y, s.U, s.V)).toFixed(1); rows.push({ clip: path.basename(c), ...s, dist, dE, delta: d }); if (dist > max || dE > maxDe) bad.push(rows[rows.length - 1]); }
const say = d => [d.Y > 4 ? 'brighter' : d.Y < -4 ? 'darker' : '', d.V > 3 ? 'warmer' : d.V < -3 ? 'cooler' : '', d.U > 3 ? 'bluer' : d.U < -3 ? 'yellower' : '', d.spread > 8 ? 'more contrast' : d.spread < -8 ? 'flatter' : ''].filter(Boolean).join(', ') || 'off in several ways';
for (const b of bad) console.log(b.dist > max ? `REFUSED ${b.clip}: ${b.dist} levels from the hero (${say(b.delta)}); grade it to the hero (grade.mjs) before the cut.` : `REFUSED ${b.clip}: its average colour is Delta E ${b.dE} from the hero's (limit ${maxDe}; ${say(b.delta)}), a tint the eye sees though it is only ${b.dist} levels; grade it to the hero (grade.mjs) before the cut, or pass --max-de off if the shot is meant to differ.`);
const out = o.out && o.out !== true ? String(o.out) : (o.folder && o.folder !== true ? path.join(String(o.folder), 'colourmatch.json') : hero + '.colourmatch.json');
fs.writeFileSync(out, JSON.stringify({ hero: path.resolve(hero), heroStats: H, max, maxDe: Number.isFinite(maxDe) ? maxDe : 'off', clips: rows, ran: new Date().toISOString() }, null, 1));
console.log(`Colour match: ${rows.length} clips against ${path.basename(hero)}, farthest ${rows.length ? Math.max(...rows.map(r => r.dist)) : 0} levels (limit ${max}) and Delta E ${rows.length ? Math.max(...rows.map(r => r.dE)) : 0} (limit ${Number.isFinite(maxDe) ? maxDe : 'off'}), ${bad.length ? bad.length + ' refused' : 'one film'}. Written: ${out}`);
process.exit(bad.length ? 2 : 0);

// 8-bit video-range BT.709 Y'CbCr to CIE Lab (D65), by way of sRGB
function yuvToLab(Y, U, V) {
  const y = (Y - 16) / 219, u = (U - 128) / 224, v = (V - 128) / 224, lin = c => { c = Math.min(1, Math.max(0, c)); return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 };
  const r = lin(y + 1.5748 * v), g = lin(y - 0.1873 * u - 0.4681 * v), b = lin(y + 1.8556 * u), f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
  const X = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047), W = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b), Z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * W - 16, 500 * (X - W), 200 * (W - Z)];
}
// CIEDE2000 colour difference between two Lab colours
function deltaE2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180, C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2, G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const p1 = (1 + G) * a1, p2 = (1 + G) * a2, D1 = Math.hypot(p1, b1), D2 = Math.hypot(p2, b2), hue = (b, a) => { if (!b && !a) return 0; const x = Math.atan2(b, a) / rad; return x < 0 ? x + 360 : x }, h1 = hue(b1, p1), h2 = hue(b2, p2);
  const dL = L2 - L1, dC = D2 - D1; let dh = 0; if (D1 * D2) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360 }
  const dH = 2 * Math.sqrt(D1 * D2) * Math.sin(dh / 2 * rad), Lb = (L1 + L2) / 2, Db = (D1 + D2) / 2;
  let hb = h1 + h2; if (D1 * D2) { if (Math.abs(h1 - h2) <= 180) hb /= 2; else hb = hb < 360 ? (hb + 360) / 2 : (hb - 360) / 2 }
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const SL = 1 + 0.015 * (Lb - 50) ** 2 / Math.sqrt(20 + (Lb - 50) ** 2), SC = 1 + 0.045 * Db, SH = 1 + 0.015 * Db * T, RT = -2 * Math.sqrt(Db ** 7 / (Db ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hb - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}
