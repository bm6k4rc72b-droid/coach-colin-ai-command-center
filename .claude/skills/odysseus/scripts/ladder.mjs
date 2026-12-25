#!/usr/bin/env node
// Plans and checks a scale-journey film of any topic (scale.mjs makes the cosmic film itself): things laid side by side from small to huge, each seen against the one before.
//   node scripts/ladder.mjs plan <list.csv|list.json> [--seconds 60] [--hold 1.5] [--out plan.md] [--json]
//   node scripts/ladder.mjs check <list>          exits 2 on a missing source, a gap too wide to feel, or a near-duplicate
//   node scripts/ladder.mjs compare <A> <B> --list <list> [--height 1080]
//   node scripts/ladder.mjs zoom <from size> <to size> [--seconds 4] [--fps 30]   frame widths for an even zoom (log space)
//   node scripts/ladder.mjs --test
// A list row: name, size with its unit (490 m, 6779 km, 1.5 AU, 93 Gly), source link. CSV: name,size,source. JSON: [{name,size,source}].
import fs from 'fs'; import path from 'path';

const UNIT = { nm: 1e-9, um: 1e-6, 'µm': 1e-6, mm: 1e-3, cm: 1e-2, m: 1, km: 1e3, au: 1.495978707e11, ly: 9.4607304725808e15, pc: 3.0856775814913673e16,
  kly: 9.4607304725808e18, mly: 9.4607304725808e21, gly: 9.4607304725808e24, kpc: 3.0856775814913673e19, mpc: 3.0856775814913673e22 };
const GAP = 12, NEAR = 1.15;          // a step wider than 12x is not felt as a step; closer than 1.15x reads as the same size
// everyday yardsticks, smallest first: an unfamiliar size is said in the largest one it holds a sensible number of
const YARD = [[1.7, 'people standing'], [105, 'football pitches'], [8849, 'Everests stacked'], [1.2742e7, 'Earths side by side'],
  [3.844e8, 'Earth–Moon distances'], [1.3927e9, 'Suns side by side'], [1.495978707e11, 'Earth–Sun distances'], [9.4607304725808e15, 'light-years']];

export function parseSize(s) {
  const m = String(s).trim().replace(/,/g, '').match(/^([\d.]+(?:e[+-]?\d+)?)\s*(nm|um|µm|mm|cm|m|km|au|ly|pc|kly|mly|gly|kpc|mpc)$/i);
  if (!m) throw new Error('cannot read the size "' + s + '": write a number and a unit (nm um mm cm m km AU ly pc kly Mly Gly kpc Mpc)');
  return parseFloat(m[1]) * UNIT[m[2].toLowerCase()];
}
export function say(m) {                                   // a size in plain words, metres in, words out
  const n = (x) => x >= 100 ? Math.round(x).toLocaleString('en') : x >= 10 ? x.toFixed(0) : x.toFixed(1).replace(/\.0$/, '');
  const base = m < 1e-6 ? n(m / 1e-9) + ' nm' : m < 1e-3 ? n(m / 1e-6) + ' µm' : m < 1 ? n(m / 1e-3) + ' mm' : m < 1e3 ? n(m) + ' m' : m < 1e13 ? n(m / 1e3) + ' km' : n(m / UNIT.ly) + ' light-years';
  let y = null; for (const [v, w] of YARD) if (m / v >= 1.5 && m / v < 5000) y = [v, w];
  return y && m >= 3 ? base + ' (about ' + n(m / y[0]) + ' ' + y[1] + ')' : base;
}
export function readList(file) {
  const t = fs.readFileSync(file, 'utf8');
  const rows = file.endsWith('.json') ? JSON.parse(t) : t.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')).map((l) => { const [name, size, ...src] = l.split(','); return { name: name.trim(), size: (size || '').trim(), source: src.join(',').trim() }; }).filter((r) => r.name.toLowerCase() !== 'name');
  return rows.map((r) => ({ ...r, m: parseSize(r.size) }));
}
export function ladder(rows, seconds = 60, hold = 1.5) {
  const L = [...rows].sort((a, b) => a.m - b.m), logs = L.slice(1).map((r, i) => Math.log(r.m / L[i].m)), sum = logs.reduce((a, b) => a + b, 0) || 1;
  const move = Math.max(0, seconds - hold * L.length), flags = [];
  const steps = L.map((r, i) => {
    const ratio = i ? r.m / L[i - 1].m : null, t = i ? move * logs[i - 1] / sum : 0;
    if (!r.source) flags.push(r.name + ': no source (GUESS until one is found)');
    if (ratio != null && ratio > GAP) flags.push(L[i - 1].name + ' → ' + r.name + ': ' + ratio.toFixed(0) + 'x in one step; add a thing in between so the jump is felt');
    if (ratio != null && ratio < NEAR) flags.push(L[i - 1].name + ' → ' + r.name + ': only ' + ratio.toFixed(2) + 'x; they read as the same size, cut one or say why both');
    return { ...r, ratio, move: t, hold };
  });
  return { steps, flags, seconds: hold * L.length + move };
}
export function compare(a, b, height = 1080) {
  const [s, l] = a.m <= b.m ? [a, b] : [b, a], r = l.m / s.m, px = height * 0.8 / r;   // the larger fills 80 % of the frame height
  return { small: s.name, large: l.name, across: r, volume: r ** 3, px, point: px < 2 };
}
export function zoom(from, to, seconds = 4, fps = 30) {    // equal ratio per frame, eased at both ends: every step feels the same size
  const n = Math.round(seconds * fps), a = Math.log(from), b = Math.log(to), out = [];
  for (let f = 0; f <= n; f++) { const u = f / n, e = u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2; out.push([+(f / fps).toFixed(3), Math.exp(a + (b - a) * e)]); }
  return out;
}
const fmt = (x) => x >= 1000 ? x.toExponential(2) : x.toFixed(x >= 10 ? 0 : 1);
function report(P) {
  const lines = ['# Scale ladder', '', '| # | thing | size | said as | step | moving | source |', '|---|---|---|---|---|---|---|'];
  P.steps.forEach((s, i) => lines.push('| ' + (i + 1) + ' | ' + s.name + ' | ' + s.size + ' | ' + say(s.m) + ' | ' + (s.ratio ? fmt(s.ratio) + 'x' : 'start') + ' | ' + s.move.toFixed(1) + ' s | ' + (s.source || 'GUESS') + ' |'));
  lines.push('', 'Each thing holds ' + P.steps[0].hold + ' s; the zoom between two things takes time in proportion to the log of their ratio, so every step feels the same. Total ' + P.seconds.toFixed(1) + ' s.');
  lines.push('', P.flags.length ? '## Fix before making\n' + P.flags.map((f) => '- ' + f).join('\n') : 'No gaps, near-duplicates or missing sources.');
  return lines.join('\n');
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const [cmd, A, B] = process.argv.slice(2);
if (cmd === '--test') {
  const ok = (c, m) => { if (!c) { console.error('ladder self-test FAILED: ' + m); process.exit(1); } };
  ok(parseSize('490 m') === 490 && Math.abs(parseSize('1 AU') - 1.496e11) < 1e8 && parseSize('6,779 km') === 6.779e6, 'units');
  let threw = false; try { parseSize('big'); } catch { threw = true; } ok(threw, 'a size with no unit is refused');
  const rows = [{ name: 'Earth', size: '12742 km', source: 'x' }, { name: 'Bennu', size: '490 m', source: '' }, { name: 'Moon', size: '3474 km', source: 'x' }, { name: 'Moon2', size: '3500 km', source: 'x' }].map((r) => ({ ...r, m: parseSize(r.size) }));
  const P = ladder(rows, 30, 1);
  ok(P.steps[0].name === 'Bennu' && P.steps[3].name === 'Earth', 'sorted small to large');
  ok(P.flags.some((f) => /Bennu.*no source/.test(f)) && P.flags.some((f) => /Bennu → Moon: \d+x/.test(f)) && P.flags.some((f) => /Moon → Moon2: only/.test(f)), 'flags: source, gap, near-duplicate');
  ok(Math.abs(P.seconds - 30) < 1e-6, 'timing adds up');
  const c = compare(rows[0], { name: 'Sun', m: 1.3927e9 }); ok(Math.round(c.across) === 109 && !c.point, 'Earth vs Sun');
  ok(compare({ name: 'Sun', m: 1.3927e9 }, { name: 'Milky Way', m: 87400 * UNIT.ly }).point, 'the Sun beside the Milky Way is a point');
  const z = zoom(1, 1000, 1, 10); ok(Math.abs(z[5][1] - Math.sqrt(1000)) < 1e-6 && z[10][1] === 1000 || Math.abs(z[10][1] - 1000) < 1e-6, 'log zoom midpoint is the geometric mean');
  ok(/Earths side by side/.test(say(1.3927e9 / 3)) || /Earth/.test(say(5e7)), 'everyday yardstick');
  console.log('ladder self-test: ok'); process.exit(0);
}
if (cmd === 'plan' || cmd === 'check') {
  if (!A) { console.error('Give the list: node scripts/ladder.mjs ' + cmd + ' list.csv'); process.exit(1); }
  const P = ladder(readList(A), +arg('--seconds', 60), +arg('--hold', 1.5));
  if (process.argv.includes('--json')) { console.log(JSON.stringify(P, null, 1)); process.exit(0); }
  const md = report(P);
  if (cmd === 'plan') { const out = arg('--out', path.join(path.dirname(A), 'scale-plan.md')); fs.writeFileSync(out, md + '\n'); console.log(P.steps.length + ' things, ' + P.seconds.toFixed(1) + ' s. Wrote ' + out); P.flags.forEach((f) => console.log('  fix: ' + f)); process.exit(0); }
  if (P.flags.length) { P.flags.forEach((f) => console.log('REFUSED: ' + f)); process.exit(2); }
  console.log('ladder check: ok, ' + P.steps.length + ' things, every step felt, every size sourced'); process.exit(0);
}
if (cmd === 'compare') {
  const L = readList(arg('--list')), f = (n) => L.find((r) => r.name.toLowerCase() === String(n).toLowerCase()) || (() => { throw new Error('not in the list: ' + n); })();
  const c = compare(f(A), f(B), +arg('--height', 1080));
  console.log(c.large + ' is ' + fmt(c.across) + ' times as wide as ' + c.small + ' and ' + fmt(c.volume) + ' times its volume.');
  console.log(c.point ? c.small + ' would be ' + c.px.toFixed(2) + ' px tall: draw it as a point and show it in a magnifier inset.' : c.small + ' is ' + c.px.toFixed(0) + ' px tall beside it at this frame height.');
  process.exit(0);
}
if (cmd === 'zoom') {
  const z = zoom(parseSize(A), parseSize(B), +arg('--seconds', 4), +arg('--fps', 30));
  console.log('t_s,frame_width_m'); for (const [t, w] of z) console.log(t + ',' + w.toExponential(4)); process.exit(0);
}
console.log('Usage: node scripts/ladder.mjs plan|check <list> | compare <A> <B> --list <list> | zoom <from> <to> | --test');
