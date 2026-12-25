// Measure, don't ask: a film graded in numbers, every one against a threshold, so a fix is aimed at a number and not an opinion.
//   node scripts/score.mjs film.mp4 [--order order.json] [--planned film.planned.json] [--max-shot 4] [--json out.json]
//                          [--ledger fixes.json [--tried "what changed"]]   also judge this measurement as a fix round (see keep)
//   sharpness   every shot's median sharpness (variance of the Laplacian) against the film's own: a shot under 45 % of it is soft
//   jitter      a frame that jumps away from both neighbours and back (a pop, a flicker, a wobble): 0 allowed
//   stutter     an exact repeat of a frame in the middle of movement: 0 allowed (a frame held by fit.mjs is counted apart)
//   ghosts      blended frames (a crossfade or interpolation; see fit.mjs ghosts): 0 unless the order plans a dissolve there
//   dead        the longest stretch with nothing changing: 0.7 s or less
//   shots       the longest shot (--max-shot, default 4 s; the pins' own limits when --order is given) and a cut back to the
//               same angle (the frames each side of a cut nearly the same picture): 0 jump cuts
//   timing      with --order: every planned cut within 2 frames (pins.mjs verify does the full check)
//   position    with --order: where the movement is at each pin whose Cast says left, centre or right, in the right third
// Prints each number, its threshold and PASS or FAIL, then a grade out of 100. Exit 2 on any FAIL. Needs ffmpeg.
//   node scripts/score.mjs keep <ledger.json> [<new --json file>] [--tried "what changed"] [--max-rounds 8]
//       the fix loop's rule: each try is a new file, measured, and kept only when a failing number moved nearer its target
//       and nothing got worse (a film that passes everything and still passes is kept too). A changed threshold is refused. The ledger names the best file and says when to stop
//       (all pass, three tries in a row kept nothing, or --max-rounds). With no new file: the story so far, for a fresh agent.
//   node scripts/score.mjs test
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), film = argv[0];
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
// ---- keep: a fix loop that keeps a try only when the numbers say so (ideas: Hill-Climb, AutoHelix, loopgain; own code)
// any measuring file becomes a list of numbers: score.mjs --json as it is, motioncheck.mjs --json and a framegate audit as one number
function asResults(j) {
  if (Array.isArray(j.results)) return j;
  const flags = Array.isArray(j.unplanned) ? j.unplanned : Array.isArray(j.flags) ? j.flags.filter(x => !x.planned) : null;
  if (!flags) throw Error('This file has no numbers the keep rule can read: give it the --json of score.mjs or motioncheck.mjs, or a framegate audit.');
  return { film: j.file || j.film || '', results: [{ name: 'unplanned motion flags', val: flags.length, ok: flags.length === 0, want: '0', w: 1 }] };
}
// the threshold of a number without the places it lists, so "0 (at 1.2 s)" and "0" are the same gate; so are
// "<= 1 % of frames, first at 3.33 s" and "<= 1 % of frames" (an older stutter line, still in ledgers already written)
const bare = s => String(s || '').replace(/\([^)]*\)/g, '').replace(/\s*,\s*first at [\d.]+ s/g, '').replace(/\s+/g, ' ').trim();
const target = r => bare(r.want) + ' |' + (r.w ?? 1);
const sameGate = (a, b) => a !== undefined && b !== undefined && bare(a).replace(/ \|/, '|') === bare(b).replace(/ \|/, '|');
// one round. Every number in these files is "lower is better". KEEP: nothing that passed now fails, no failing number got
// worse, and at least one number moved nearer its target. A changed threshold is REFUSED: the gate is not part of the fix.
function keep(L, now, tried, maxRounds = 8) {
  now = asResults(now);
  const round = (verdict, why) => ({ n: (L?.rounds.length || 0) + 1, tried: tried || '', film: now.film || '', verdict, why, numbers: Object.fromEntries(now.results.map(r => [r.name, r.val])), at: new Date().toISOString() });
  const allPass = now.results.every(r => r.ok);
  if (!L) return { gate: Object.fromEntries(now.results.map(r => [r.name, target(r)])), best: now, rounds: [round('BASELINE', 'the first measurement: every later try is judged against it')], stop: allPass ? 'STOP: every number passes already. Nothing to fix.' : null };
  L = { ...L, rounds: [...L.rounds] };
  const names = new Set([...Object.keys(L.gate), ...now.results.map(r => r.name)]), moved = [...names].filter(k => !sameGate(L.gate[k], now.results.find(r => r.name === k) ? target(now.results.find(r => r.name === k)) : undefined));
  if (moved.length) { L.rounds.push(round('REFUSED', 'the gate changed (' + moved.map(k => k + ': "' + (L.gate[k] ?? 'not measured before').split(' |')[0] + '" became "' + ((now.results.find(r => r.name === k) ? target(now.results.find(r => r.name === k)) : 'not measured now').split(' |')[0]) + '"').join('; ') + '). A fix is measured against the same thresholds: put them back, or start a new ledger with the maker\'s yes.')); return L; }
  const was = Object.fromEntries(L.best.results.map(r => [r.name, r])), broke = [], worse = [], nearer = [];
  for (const r of now.results) { const b = was[r.name]; if (b.ok && !r.ok) broke.push(r.name + ' ' + b.val + ' -> ' + r.val); else if (!r.ok && r.val > b.val) worse.push(r.name + ' ' + b.val + ' -> ' + r.val); else if (!b.ok && r.val < b.val) nearer.push(r.name + ' ' + b.val + ' -> ' + r.val); }
  // the best already passes everything and so does this file: a re-export (a maker's note fixed), not a failed fix
  if (!broke.length && allPass && L.best.results.every(r => r.ok)) { L.best = now; L.rounds.push(round('KEEP', 'every number passed before and still passes: this file is now the best')); }
  else if (broke.length || worse.length || !nearer.length) L.rounds.push(round('REVERT', broke.length ? 'it broke what passed: ' + broke.join(', ') : worse.length ? 'a failing number got worse: ' + worse.join(', ') : 'no number moved nearer its target'));
  else { L.best = now; L.rounds.push(round('KEEP', 'nearer: ' + nearer.join(', ') + '; nothing worse')); }
  const tries = L.rounds.slice(1), last3 = tries.slice(-3);
  L.stop = L.best.results.every(r => r.ok) ? 'STOP: every number passes. The loop is done.'
    : last3.length === 3 && last3.every(r => r.verdict !== 'KEEP') ? 'STOP: three tries in a row kept nothing. Change the approach (another shot, angle or method) or ask the maker; a fourth try of the same idea is wasted.'
    : tries.length >= maxRounds ? 'STOP: ' + maxRounds + ' tries used (--max-rounds). Show the maker the best so far and what still fails.' : null;
  return L;
}
// one measured file into the ledger (--ledger): the same file measured twice is not a new try
function ledgerRound(L, now, tried, stamp) {
  const last = L?.rounds[L.rounds.length - 1];
  if (last && last.stamp === stamp) return { L, line: 'Fix round ' + last.n + ': the same file as last time, nothing new to judge (' + last.verdict + ').' };
  L = keep(L, now, tried); const r = L.rounds[L.rounds.length - 1]; r.stamp = stamp;
  return { L, line: 'Fix round ' + r.n + ': ' + r.verdict + '. ' + r.why + (L.stop ? ' ' + L.stop : '') };
}
if (film === 'keep') {
  const [, lf, nf] = argv.filter((a, i) => !a.startsWith('--') && !(i && /^--(tried|max-rounds)$/.test(argv[i - 1])));
  if (!lf) { console.log('Usage: node scripts/score.mjs keep <ledger.json> [<new --json file>] [--tried "what changed"] [--max-rounds 8]'); process.exit(1); }
  let L = fs.existsSync(lf) ? JSON.parse(fs.readFileSync(lf, 'utf8')) : null;
  if (nf) { if (!fs.existsSync(nf)) { console.error('No such file: ' + nf); process.exit(1); } L = keep(L, JSON.parse(fs.readFileSync(nf, 'utf8')), opt('tried'), +(opt('max-rounds') || 8)); fs.writeFileSync(lf, JSON.stringify(L, null, 1) + '\n'); }
  if (!L) { console.log('No ledger yet at ' + lf + '. Measure the film first (score.mjs film.mp4 --json base.json), then: score.mjs keep ' + lf + ' base.json'); process.exit(1); }
  for (const r of nf ? L.rounds.slice(-1) : L.rounds) console.log('Round ' + r.n + ': ' + r.verdict + (r.tried ? ' "' + r.tried + '"' : '') + (r.film ? ' (' + r.film + ')' : '') + '. ' + r.why);
  const fails = L.best.results.filter(r => !r.ok).map(r => r.name + ' ' + r.val);
  console.log('Best so far: ' + (L.best.film || 'the baseline') + (fails.length ? '. Still failing: ' + fails.join(', ') + '.' : '. Every number passes.'));
  if (L.stop) console.log(L.stop);
  const last = L.rounds[L.rounds.length - 1].verdict; process.exit(nf && (last === 'REVERT' || last === 'REFUSED') ? 2 : 0);
}
if (film === 'test') {
  const ok = (c, t) => { if (!c) { console.error('score self-test failed: ' + t); process.exit(1); } };
  const R = (o) => ({ film: o.film || 'try.mp4', results: [['soft shots', o.soft ?? 0, '0 under 45 % of the film\'s sharpness'], ['stutter', o.stutter ?? 0, '0'], ['longest shot s', o.long ?? 3, '<= ' + (o.max ?? '4.00')]].map(([name, val, want]) => ({ name, val, want, w: 1, ok: name === 'longest shot s' ? val <= +(o.max ?? 4) : val === 0 })) });
  let L = keep(null, R({ stutter: 3, long: 6, film: 'v0.mp4' }), 'start');
  ok(L.rounds[0].verdict === 'BASELINE' && L.best.film === 'v0.mp4', 'the first measurement is the baseline');
  L = keep(L, R({ stutter: 1, long: 6, film: 'v1.mp4' }), 'held frames re-cut');
  ok(L.rounds[1].verdict === 'KEEP' && L.best.film === 'v1.mp4', 'a failing number that moves nearer its target with nothing worse is kept');
  L = keep(L, R({ stutter: 0, long: 6, soft: 2, film: 'v2.mp4' }), 'sharpened');
  ok(L.rounds[2].verdict === 'REVERT' && L.best.film === 'v1.mp4' && /soft shots/.test(L.rounds[2].why), 'planted fault: a fix that breaks a passing number is reverted and the best stays');
  L = keep(L, R({ stutter: 1, long: 6, film: 'v3.mp4' }), 'nothing moved');
  ok(L.rounds[3].verdict === 'REVERT', 'a try that moves no number is not kept');
  const G = keep(L, R({ stutter: 0, long: 6, max: '7.00', film: 'v4.mp4' }), 'raised the limit');
  ok(G.rounds[4].verdict === 'REFUSED' && /longest shot s/.test(G.rounds[4].why) && G.best.film === 'v1.mp4', 'planted fault: a changed threshold is refused, not counted as a win');
  L = keep(L, R({ stutter: 2, long: 6, film: 'v5.mp4' }), 'worse');
  ok(L.rounds[4].verdict === 'REVERT' && /^STOP/.test(L.stop || ''), 'three tries in a row with nothing kept: stop and change the approach');
  const W = keep(keep(null, R({ stutter: 2 }), 'a'), R({ stutter: 0, film: 'done.mp4' }), 'b');
  ok(W.rounds[1].verdict === 'KEEP' && /every number passes/.test(W.stop || ''), 'good case: all numbers pass, kept, and the loop is told to stop');
  const one = ledgerRound(null, R({ stutter: 2 }), 'x', '10:1'), two = ledgerRound(one.L, R({ stutter: 2 }), 'x', '10:1'), three = ledgerRound(two.L, R({ stutter: 1 }), 'y', '11:2');
  ok(one.L.rounds.length === 1 && two.L.rounds.length === 1 && /same file/.test(two.line) && three.L.rounds.length === 2 && /KEEP/.test(three.line), 'measuring the same file twice is not a new try; a changed file is');
  // a real fix: the repeated frame goes, so the place the stutter line listed goes too. No threshold was touched.
  const st = (val, film) => ({ film, results: [{ name: 'stutter frames', val, ok: val <= 2, want: '<= 1 % of frames (2)' + (val ? ', first at 3.33 s' : ''), w: 1 }, { name: 'longest shot s', val: film === 'v0.mp4' ? 8 : 4, ok: film !== 'v0.mp4', want: '<= 4.00', w: 1 }] });
  let P = keep(keep(null, st(1, 'v0.mp4'), 'start'), st(0, 'v2.mp4'), 're-cut into two shots');
  ok(P.rounds[1].verdict === 'KEEP' && P.best.film === 'v2.mp4', 'a fix that removes a repeated frame is kept: the place a number lists is not part of its threshold');
  const old = keep(null, st(1, 'v0.mp4'), 'start'); old.gate['stutter frames'] = '<= 1 % of frames , first at 3.33 s |1';
  ok(keep(old, st(0, 'v2.mp4'), 're-cut').rounds[1].verdict === 'KEEP', 'a ledger written before this fix is not stuck on REFUSED');
  P = keep(P, st(0, 'v3.mp4'), 'colour note');
  ok(P.rounds[2].verdict === 'KEEP' && P.best.film === 'v3.mp4' && /still passes/.test(P.rounds[2].why) && !/REVERT/.test(JSON.stringify(P.rounds[2])), 'a film that passes every number and is exported again still passing becomes the best, said plainly, never REVERT');
  P = keep(P, st(3, 'v4.mp4'), 'broke it');
  ok(P.rounds[3].verdict === 'REVERT' && P.best.film === 'v3.mp4', 'planted fault: a new export that breaks a passing film is still reverted');
  ok(asResults({ frames: 9, flags: [], unplanned: [{ at: 1 }] }).results[0].val === 1, 'a motioncheck file is read as one number');
  console.log('score self-test: ok'); process.exit(0);
}
if (!film || !fs.existsSync(film)) { console.log('Usage: node scripts/score.mjs film.mp4 [--order order.json] [--max-shot 4]'); process.exit(1); }
const order = opt('order') && fs.existsSync(opt('order')) ? JSON.parse(fs.readFileSync(opt('order'), 'utf8')) : null;
const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', film], { encoding: 'utf8' }).stdout.trim().split('/').map(Number);
const fps = order?.fps || Math.round(pr[0] / (pr[1] || 1)) || 30;
const W = 135, H = 240;
const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', `fps=${fps},scale=${W}:${H}:flags=area`, '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }).stdout;
const n = Math.floor(raw.length / (W * H)), F = i => raw.subarray(i * W * H, (i + 1) * W * H);
const diff = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += Math.abs(a[k] - b[k]); return s / a.length; };
const sharp = f => { let s = 0, s2 = 0, c = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, l = 4 * f[i] - f[i - 1] - f[i + 1] - f[i - W] - f[i + W]; s += l; s2 += l * l; c++; } return s2 / c - (s / c) ** 2; };
const D = [0], SH = [];
for (let i = 0; i < n; i++) { SH.push(sharp(F(i))); if (i) D.push(diff(F(i), F(i - 1))); }
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
const md = med(D.slice(1));
// cuts: a frame change far above the film's usual, and a peak
const cuts = []; for (let i = 1; i < n; i++) if (D[i] > Math.max(18, md * 8) && D[i] >= (D[i - 1] || 0) && D[i] >= (D[i + 1] || 0)) cuts.push(i);
const bounds = [0, ...cuts, n];
const res = []; const add = (name, val, ok, want, w = 1) => res.push({ name, val, ok, want, w });

// sharpness per shot
const filmSharp = med(SH); const soft = [];
for (let k = 1; k < bounds.length; k++) { const m = med(SH.slice(bounds[k - 1], bounds[k])); if (m < 0.45 * filmSharp) soft.push(`${(bounds[k - 1] / fps).toFixed(1)} s`); }
add('soft shots', soft.length, soft.length === 0, `0 under 45 % of the film's sharpness${soft.length ? ' (at ' + soft.slice(0, 5).join(', ') + ')' : ''}`, 2);
// jitter: a one-frame excursion. Frame i differs from both neighbours, while they are close to each other
const jit = [];
for (let i = 1; i < n - 1; i++) { if (cuts.includes(i) || cuts.includes(i + 1)) continue; const ac = diff(F(i - 1), F(i + 1)); if (D[i] > 3 + 3 * ac && D[i + 1] > 3 + 3 * ac) jit.push(i); }
add('jitter frames', jit.length, jit.length === 0, `0${jit.length ? ' (at ' + jit.slice(0, 6).map(i => (i / fps).toFixed(2) + ' s').join(', ') + ')' : ''}`, 2);
// stutter: an exact repeat between two moving frames
const stut = []; for (let i = 2; i < n - 1; i++) if (D[i] < 0.05 && D[i - 1] > 1.5 && D[i + 1] > 1.5) stut.push(i);
add('stutter frames', stut.length, stut.length <= Math.round(n * 0.01), `<= 1 % of frames (${Math.round(n * 0.01)}${stut.length ? ', first at ' + (stut[0] / fps).toFixed(2) + ' s' : ''})`);
// ghosts
// a planned.json (each moment with its reason, as framegate and the motion checks read it) also covers a blend: a flash fading
// out or a light change is a linear mix of two pictures on purpose (Ramayana Part 1, 2026-12-10: 43 "blended" frames, all strike
// flashes and mood fades). A bare time or a moment with no reason is ignored here, as everywhere.
const pj = opt('planned') && fs.existsSync(opt('planned')) ? JSON.parse(fs.readFileSync(opt('planned'), 'utf8').replace(/^﻿/, '')) : [];
const pt = pj.flatMap(p => !p || typeof p !== 'object' || !String(p.why || '').trim() ? [] : p.from != null ? Array.from({ length: Math.round((p.to - p.from) * fps) + 1 }, (_, k) => +p.from + k / fps) : [+p.t]);
const planned = (order?.shots || []).filter(s => /dissolve/i.test(s.move || '')).map(s => s.a);
const gh = []; for (let i = 1; i < n - 1; i++) { const a = F(i - 1), f = F(i), b = F(i + 1), ab = diff(a, b); if (ab < 6) continue; let mid = 0; for (let k = 0; k < f.length; k++) mid += Math.abs(f[k] - (a[k] + b[k]) / 2); mid /= f.length; const m2 = Math.min(D[i], D[i + 1]); if (mid < 0.35 * m2 && m2 > 0.25 * ab && !planned.some(p => Math.abs(p - i / fps) < 0.5) && !pt.some(p => Math.abs(p - i / fps) <= 0.15)) gh.push(i); }
add('blended frames', gh.length, gh.length === 0, `0${gh.length ? ' (at ' + gh.slice(0, 5).map(i => (i / fps).toFixed(2) + ' s').join(', ') + ')' : ''}`, 2);
// dead stretch
let run = 0, dead = 0; for (let i = 1; i < n; i++) { run = D[i] < 0.3 ? run + 1 : 0; dead = Math.max(dead, run); }
add('longest dead stretch s', +(dead / fps).toFixed(2), dead / fps <= 0.7, '<= 0.7');
// shots
const lens = bounds.slice(1).map((b, k) => (b - bounds[k]) / fps); const longest = Math.max(...lens);
const maxShot = +(opt('max-shot') || (order ? Math.max(...order.shots.map(s => s.b - s.a)) + 2 / fps : 4));
add('longest shot s', +longest.toFixed(2), longest <= maxShot, `<= ${maxShot.toFixed(2)}${order ? ' (the plan\'s longest)' : ''}: a long take lets the eye find what is wrong`);
const jumps = cuts.filter(c => c > 1 && c < n - 1 && diff(F(c - 1), F(c)) < 0.6 * D[c] && (() => { let a = 0, b = 0, ab = 0; const x = F(c - 1), y = F(c); let mx = 0, my = 0; for (let k = 0; k < x.length; k++) { mx += x[k]; my += y[k]; } mx /= x.length; my /= y.length; for (let k = 0; k < x.length; k++) { const p = x[k] - mx, q = y[k] - my; ab += p * q; a += p * p; b += q * q; } return ab / Math.sqrt(a * b + 1e-9) > 0.85; })());
add('jump cuts (same angle)', jumps.length, jumps.length === 0, `0${jumps.length ? ' (at ' + jumps.map(c => (c / fps).toFixed(2) + ' s').join(', ') + ')' : ''}: cut to a new size or angle`);
// timing and position against the order
if (order) {
  const errs = order.shots.slice(1).filter(s => !/dissolve|continuous|match|wipe|no cut/i.test(s.move || '')).map(s => cuts.length ? Math.min(...cuts.map(c => Math.abs(c - s.fa))) : 999);
  const worst = errs.length ? Math.max(...errs) : 0;
  add('worst cut off plan (frames)', worst, worst <= 2, '<= 2', 2);
  const posBad = []; let posN = 0;
  for (const s of order.shots) for (const p of s.pins) {
    const where = ((p.Cast || '').split(';')[0].split('@')[1] || '').toLowerCase(); const want = /left/.test(where) ? 0 : /right/.test(where) ? 2 : /cent(re|er)|middle/.test(where) ? 1 : -1;
    if (want < 0 || p.frame < 2 || p.frame >= n - 2) continue; posN++;
    let sx = 0, sw = 0; for (let i = p.frame - 2; i <= p.frame + 2; i++) { const a = F(i - 1), b = F(i); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.abs(a[y * W + x] - b[y * W + x]); if (e > 8) { sx += x * e; sw += e; } } }
    if (!sw) continue; const got = Math.min(2, Math.floor(sx / sw / (W / 3)));
    if (got !== want) posBad.push(`${p.id} wants ${['left', 'centre', 'right'][want]}, movement is ${['left', 'centre', 'right'][got]}`);
  }
  if (posN) add('pins off position', posBad.length, posBad.length <= Math.floor(posN * 0.2), `<= 20 % of ${posN} pins${posBad.length ? ' (' + posBad.slice(0, 3).join('; ') + ')' : ''} (movement centre, a rough measure)`);
}
const total = res.reduce((a, r) => a + r.w, 0), got = res.reduce((a, r) => a + (r.ok ? r.w : 0), 0), grade = Math.round(100 * got / total);
console.log(`${film}: ${(n / fps).toFixed(2)} s, ${n} frames, ${cuts.length + 1} shots (median ${med(lens).toFixed(2)} s).`);
for (const r of res) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(28)} ${String(r.val).padStart(7)}   (target ${r.want})`);
if (opt('ledger')) { const lf = opt('ledger'), st = fs.statSync(film), o = ledgerRound(fs.existsSync(lf) ? JSON.parse(fs.readFileSync(lf, 'utf8')) : null, { film, results: res }, opt('tried'), st.size + ':' + Math.round(st.mtimeMs)); fs.writeFileSync(lf, JSON.stringify(o.L, null, 1) + '\n'); console.log(o.line); }
console.log(`Grade: ${grade}/100${grade === 100 ? '' : '. Fix the FAILs and measure again; a number moves, an opinion does not.'}`);
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify({ film, grade, results: res, cuts: cuts.map(c => +(c / fps).toFixed(3)) }, null, 1));
process.exit(res.every(r => r.ok) ? 0 : 2);
