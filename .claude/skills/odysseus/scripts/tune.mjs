#!/usr/bin/env node
// Find the better setting by measuring, and keep a change only when it really won. Two ways to use it:
//   node scripts/tune.mjs run plan.json [--repeat 3] [--max 40]     tries the settings in the plan one at a time (render samples, CRF, thread
//       count, a prompt's wording), keeps a setting only when it beats the best so far by more than the noise, and measures the winner
//       against the start once more, turn about. "Same picture, half the render time" is this.
//   node scripts/tune.mjs start plan.json                           for work edited by hand or by an agent (a prompt, a script, a page):
//   node scripts/tune.mjs try plan.json --tried "shorter opening"   measure it, then change the files and try: better is kept, anything
//       else is put back. The losing version is kept in tries/, never deleted. Three losses in a row: change the idea, not the wording.
//   node scripts/tune.mjs show plan.json                            every try so far, and the best
//   node scripts/tune.mjs example [run|try]                         a filled-in plan
//   node scripts/tune.mjs test
// The plan (JSON). {name} is a setting, {out} this try's own folder, {base} the folder of the first measurement:
//   { "goal": "same picture, faster", "command": "ffmpeg -y -i master.mov -preset {preset} -crf {crf} {out}/x.mp4",
//     "knobs": { "preset": ["slow", "medium", "fast"], "crf": [18, 21] },          the first of each is what you use today
//     "measure": "seconds" | "size:{out}/x.mp4" | { "run": "node count.mjs", "read": "score ([\\d.]+)" },   "better": "lower" | "higher",
//     ("none": 0 in a { run, read } is the number when those words are not there: a checker with nothing to say)
//     "gain": 3,                                                                   percent a win must be worth (default 3)
//     "hold": [ { "same": "{out}/x.mp4", "as": "{base}/x.mp4", "ssim": 0.97 },      what must stay true, or the try loses whatever it scored:
//               { "run": "node check.mjs {out}" },                                  a picture still the same, a check that still passes,
//               { "run": "node score.mjs held-back.txt", "read": "score ([\\d.]+)", "worse": 0 } ] }     a second score that may not get worse
// For wording scored on examples, keep some examples out of "measure" and put them in a "hold": a prompt that only learnt the test loses there.
// It runs only the commands in the plan, on this computer. Never put a paid tool in a plan: every try would be a spend (spend.mjs).
// Ideas from evo-hq/evo, ResearcherSkill, codex-autoresearch, Agent-Loop-Skills, promptomatix, ax, AgenticAlgorithmEngineering and
// Artificial-General-Research (a fixed measure, keep or revert, noise-aware acceptance, a held-back set); all written fresh.
import './oops.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const EXAMPLES = {
  run: { goal: 'the same picture, a faster export', command: 'ffmpeg -v error -y -i master.mp4 -c:v libx264 -preset {preset} -crf {crf} {out}/x.mp4', knobs: { preset: ['slow', 'medium', 'veryfast'], crf: [18, 20] }, measure: 'seconds', better: 'lower', gain: 5, hold: [{ same: '{out}/x.mp4', as: '{base}/x.mp4', ssim: 0.98 }] },
  try: { goal: 'fewer machine-sounding lines, nothing lost', files: ['script.txt'], measure: { run: 'node scripts/humanize.mjs check script.txt', read: 'REWRITE\\. (\\d+) tells', none: 0 }, better: 'lower', hold: [{ run: 'node scripts/script.mjs --check script.txt --seconds 60' }] }
};
const mid = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 };
const num = v => +(+v).toPrecision(5);
// a win: every new run beats every old one (so it is not the noise), and the middle one is better by at least `gain` percent
export function wins(old, now, better, gain) {
  const s = better === 'higher' ? -1 : 1, a = old.map(v => v * s), b = now.map(v => v * s), from = mid(old), to = mid(now);
  const pct = from ? (to - from) / Math.abs(from) * 100 : to ? 100 : 0, by = `${num(from)} -> ${num(to)} (${pct >= 0 ? '+' : ''}${pct.toFixed(1)} %)`;
  if (!(mid(b) < mid(a))) return { win: false, why: 'no better: ' + by };
  if (Math.abs(pct) < gain) return { win: false, why: `too small to matter: ${by}, a win is ${gain} % or more` };
  if (!(Math.max(...b) < Math.min(...a))) return { win: false, why: `inside the noise: ${by}, but the runs overlap (${old.map(num).join(', ')} against ${now.map(num).join(', ')}); more --repeat, or it is not real` };
  return { win: true, why: by };
}
// the plan, with every fault said in words
export function read(p, dir) {
  const bad = [], P = { better: 'lower', gain: 3, hold: [], ...p, dir };
  if (!P.goal) bad.push('"goal": say in words what better means');
  if (!['lower', 'higher'].includes(P.better)) bad.push('"better" is lower or higher');
  const M = P.measure; if (!M) bad.push('"measure" is missing: "seconds", "size:<file>" or { "run", "read" }');
  else if (typeof M === 'string' ? !/^(seconds|size:.+)$/.test(M) : !M.run || !M.read) bad.push('"measure" is "seconds", "size:<file>", or { "run": a command, "read": the words around its number, e.g. "score ([\\\\d.]+)" }');
  if (P.files) { for (const f of P.files) if (!fs.existsSync(path.resolve(dir, f))) bad.push(`"files": no ${f}`); if (!P.files.length) bad.push('"files" is empty'); }
  else {
    if (!P.command) bad.push('"command" is missing: what makes the thing');
    if (!P.knobs || !Object.keys(P.knobs).length) bad.push('"knobs" is missing: { "crf": [18, 21] }, the first value is what you use today (or "files" for work edited by hand)');
    const all = JSON.stringify([P.command, P.measure, P.hold]), names = Object.keys(P.knobs || {});
    for (const k of names) { if (!Array.isArray(P.knobs[k]) || !P.knobs[k].length) bad.push(`knob "${k}" needs a list of values`); if (!all.includes(`{${k}}`)) bad.push(`knob "${k}" does nothing: {${k}} is nowhere in the plan`) }
    for (const m of new Set((String(P.command || '').match(/\{\w+\}/g) || []).map(x => x.slice(1, -1)))) if (!names.includes(m) && !['out', 'base'].includes(m)) bad.push(`the command uses {${m}}, which is not a knob`);
  }
  for (const h of P.hold) if (!h.run && !(h.same && h.as)) bad.push('a "hold" is { "run": a command } or { "same": file, "as": file, "ssim": 0.97 }');
  if (bad.length) throw Error('The plan has problems: ' + bad.join('; '));
  return P;
}
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m);
const sh = (c, dir) => spawnSync(c, { shell: true, cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28 }); // portable-ok: the plan's own command line, written by the maker
const last = r => String(r.stderr || r.stdout || '').trim().split('\n').pop().slice(0, 160);
function score(m, v, dir) { // a number from a command's words
  const r = sh(fill(m.run, v), dir), hit = new RegExp(m.read).exec(r.stdout + '\n' + r.stderr);
  if (!hit && Number.isFinite(m.none) && r.status !== null) return m.none; // a checker that finds nothing prints no count
  if (!hit || !Number.isFinite(+hit[1])) throw Error(`the measure gave no number: "${m.read}" is not in what it printed (${last(r) || 'nothing'})`);
  return +hit[1];
}
function ssim(a, b) { const r = spawnSync('ffmpeg', ['-hide_banner', '-i', a, '-i', b, '-lavfi', '[1:v][0:v]scale2ref[r][o];[o][r]ssim', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }), m = /All:([\d.]+)/.exec(r.stderr || ''); if (!m) throw Error(`could not compare ${path.basename(a)} with ${path.basename(b)}: ${last(r)}`); return +m[1] }
// one measurement, `repeat` times: { runs: [numbers], held: null | why it broke }
function once(P, set, out, base, repeat, held0) {
  const v = { ...set, out: out.replace(/\\/g, '/'), base: base.replace(/\\/g, '/') }, runs = []; fs.mkdirSync(out, { recursive: true });
  for (let i = 0; i < repeat; i++) {
    let secs = 0; if (P.command) { const t = process.hrtime.bigint(), r = sh(fill(P.command, v), P.dir); secs = Number(process.hrtime.bigint() - t) / 1e9; if (r.status !== 0) return { runs, held: `the command stopped with ${r.status}: ${last(r)}`, broke: true } }
    if (P.measure === 'seconds') runs.push(secs);
    else if (typeof P.measure === 'string') { const f = path.resolve(P.dir, fill(P.measure.slice(5), v)); if (!fs.existsSync(f)) return { runs, held: `it made no ${path.basename(f)}`, broke: true }; runs.push(fs.statSync(f).size) }
    else runs.push(score(P.measure, v, P.dir));
  }
  const kept = [];
  for (const [i, h] of P.hold.entries()) {
    if (h.same) { if (out === base) continue; const s = ssim(path.resolve(P.dir, fill(h.same, v)), path.resolve(P.dir, fill(h.as, v))), min = h.ssim ?? 0.97; if (s < min) return { runs, held: `must stay true: the picture changed (${s.toFixed(4)} alike, ${min} asked)` } }
    else if (h.read) { const n = score(h, v, P.dir); kept[i] = n; const was = held0 && held0[i], s = (h.better || P.better) === 'higher' ? -1 : 1; if (was !== undefined && was !== null && (n - was) * s > Math.abs(was) * (h.worse || 0) / 100 + 1e-9) return { runs, kept, held: `must stay true: "${fill(h.run, v).slice(0, 60)}" went from ${was} to ${n}` } }
    else { const r = sh(fill(h.run, v), P.dir); if (r.status !== 0) return { runs, held: `must stay true: "${fill(h.run, v).slice(0, 60)}" says no (${last(r)})` } }
  }
  return { runs, held: null, kept };
}
const bookOf = f => f.replace(/\.json$/i, '') + '.tune', load = f => { const b = path.join(bookOf(f), 'log.json'); return fs.existsSync(b) ? JSON.parse(fs.readFileSync(b, 'utf8')) : null };
const save = (f, L) => { fs.mkdirSync(bookOf(f), { recursive: true }); fs.writeFileSync(path.join(bookOf(f), 'log.json'), JSON.stringify(L, null, 1)) };
const says = s => Object.entries(s).map(([k, v]) => `${k} ${v}`).join(', ');

export function run(file, { repeat = 3, max = 40, say = console.log } = {}) {
  const f = path.resolve(file), P = read(JSON.parse(fs.readFileSync(f, 'utf8')), path.dirname(f)); if (P.files) throw Error('This plan has "files", so it is worked by hand: tune.mjs start, then tune.mjs try');
  const start = Object.fromEntries(Object.entries(P.knobs).map(([k, v]) => [k, v[0]])), tries = Object.values(P.knobs).reduce((n, v) => n + v.length - 1, 0), need = (tries + 1) * repeat + 2 * repeat;
  if (need > max) throw Error(`This is up to ${need} runs, over --max ${max}: fewer values, --repeat ${Math.max(1, Math.floor(max / (tries + 3)))}, or a higher --max`);
  const same = JSON.stringify([P.command, P.knobs, P.measure, P.better, P.gain, P.hold, repeat]); let L = load(f); if (!L || L.plan !== same) L = { plan: same, tries: [] };
  let made = 0; const base = path.join(bookOf(f), 'out', '0');
  const measure = set => { const key = JSON.stringify(set), old = L.tries.find(t => JSON.stringify(t.set) === key); if (old) return old; const out = L.tries.length ? path.join(bookOf(f), 'out', String(L.tries.length)) : base, r = once(P, set, out, base, repeat, L.tries[0] && L.tries[0].kept); made += r.runs.length; const t = { set, ...r, out }; L.tries.push(t); save(f, L); return t };
  const b = measure(start); if (b.held) throw Error(`The settings you use today do not pass the plan, so there is nothing to compare with: ${b.held}`);
  b.verdict = 'start'; if (made) say(`Start: ${says(start)}: ${num(mid(b.runs))}${P.measure === 'seconds' ? ` s a run. Up to ${need - repeat} more runs, about ${Math.ceil(mid(b.runs) * (need - repeat) / 60)} min` : ''}.`);
  let best = b;
  for (const k of Object.keys(P.knobs)) for (const v of P.knobs[k].slice(1)) {
    const t = measure({ ...best.set, [k]: v }); if (t.verdict) { if (t.verdict === 'kept') best = t; continue }
    const w = t.held ? { win: false, why: t.held } : wins(best.runs, t.runs, P.better, P.gain); t.verdict = w.win ? 'kept' : 'lost'; t.why = w.why; if (w.win) best = t; save(f, L); say(`${t.verdict.padEnd(5)} ${k} ${v}: ${w.why}`);
  }
  // the winner against the start once more, turn about, so a computer that sped up or slowed down meanwhile does not decide it
  if (best !== b && !L.final) { const A = [], B = []; for (let i = 0; i < repeat; i++) { A.push(once({ ...P, hold: [] }, b.set, base, base, 1).runs[0]); B.push(once({ ...P, hold: [] }, best.set, best.out, base, 1).runs[0]); made += 2 } L.final = { start: A, best: B, ...wins(A, B, P.better, P.gain) }; save(f, L) }
  if (best === b) say(`Nothing beat what you use today (${says(start)}). ${made} runs.`);
  else say(L.final.win ? `Best: ${says(best.set)}. Checked again against the start, turn about: ${L.final.why}. ${made} runs. ${P.hold.length ? 'Everything that must stay true did' : 'Nothing was held, so look at it yourself'}: ${best.out}` : `NOT SURE: ${says(best.set)} won once, but measured again it did not (${L.final.why}). Keep today's settings, or --repeat more.`);
  return { best: L.final && !L.final.win ? b.set : best.set, tries: L.tries, final: L.final, runs: made };
}

export function attempt(file, { start = false, tried = '', repeat = 0, say = console.log } = {}) {
  const f = path.resolve(file), P = read(JSON.parse(fs.readFileSync(f, 'utf8')), path.dirname(f)); if (!P.files) throw Error('This plan has "knobs", so it runs by itself: tune.mjs run');
  const D = bookOf(f), put = (from, to) => { for (const x of P.files) { const t = path.join(to, x); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(from, x), t) } }, best = path.join(D, 'best'); let L = load(f);
  const n = repeat || (P.measure === 'seconds' ? 3 : 1);
  if (P.files.some(x => path.isAbsolute(x) || x.split(/[\\/]/).includes('..'))) throw Error('"files" are named from the plan\'s own folder, inside it');
  if (start) { if (L && L.tries.length) throw Error(`${path.basename(D)} already has ${L.tries.length} tries: go on with tune.mjs try, or move that folder away for a fresh start`); const b = once(P, {}, path.join(D, 'out', '0'), path.join(D, 'out', '0'), n); if (b.held) throw Error('What you have today does not pass the plan: ' + b.held); put(P.dir, best); save(f, { best: b.runs, kept: b.kept, tries: [] }); say(`Start: ${num(mid(b.runs))} (${P.better} is better). Change ${P.files.join(', ')}, one idea at a time, then: node scripts/tune.mjs try ${file} --tried "the idea"`); return { verdict: 'start' } }
  if (!L) throw Error(`Measure what you have first: node scripts/tune.mjs start ${file}`); if (!tried) throw Error('Say what was tried: --tried "shorter opening"');
  if (P.files.every(x => fs.readFileSync(path.join(P.dir, x)).equals(fs.readFileSync(path.join(best, x))))) throw Error(`${P.files.join(', ')} is not changed since the best version: nothing to measure`);
  const i = L.tries.length + 1, dir = path.join(D, 'tries', String(i)); put(P.dir, dir); let r, w; try { r = once(P, {}, path.join(D, 'out', String(i)), path.join(D, 'out', '0'), n, L.kept) } catch (e) { r = { runs: [], held: e.message } }
  w = r.held ? { win: false, why: r.held } : wins(L.best, r.runs, P.better, P.gain); const verdict = w.win ? 'kept' : 'lost';
  if (w.win) { put(P.dir, best); L.best = r.runs; L.kept = r.kept } else put(best, P.dir);
  L.tries.push({ tried, verdict, why: w.why, dir }); save(f, L); let run = 0; for (const t of [...L.tries].reverse()) { if (t.verdict !== 'lost') break; run++ }
  say(`${verdict === 'kept' ? 'KEPT' : 'PUT BACK'} "${tried}": ${w.why}${verdict === 'lost' ? `. ${P.files.join(', ')} is the best version again; this one is in ${dir}` : ''}`); if (run >= 3) say(`${run} losses in a row: change the idea, not the wording. So far: ${L.tries.slice(-run).map(t => `"${t.tried}"`).join(', ')}`);
  return { verdict, why: w.why, dir, stop: run >= 3 };
}
function show(file) { const L = load(path.resolve(file)); if (!L) throw Error('Nothing tried yet'); for (const t of L.tries) console.log(`${(t.verdict || '?').padEnd(5)} ${t.tried ? `"${t.tried}"` : says(t.set)}${t.runs ? ': ' + num(mid(t.runs.length ? t.runs : [NaN])) : ''}${t.why ? '  ' + t.why : ''}`); if (L.final) console.log(`Winner checked again: ${L.final.why}`); if (L.best) console.log(`Best now: ${num(mid(L.best))}`) }

function selfTest() {
  let bad = 0; const T = (c, m) => { if (!c) { bad++; console.error('FAIL tune: ' + m) } };
  // the rule: a win is outside the noise and worth the gain
  T(wins([10, 10.2, 9.9], [8, 8.1, 7.9], 'lower', 3).win, 'a clear drop wins');
  T(!wins([10, 12, 8], [9.5, 11, 7.9], 'lower', 3).win && /noise/.test(wins([10, 12, 8], [9.5, 11, 7.9], 'lower', 3).why), 'planted fault: a drop inside the noise does not win');
  T(!wins([10, 10, 10], [9.9, 9.9, 9.9], 'lower', 3).win, 'planted fault: a drop too small to matter does not win');
  T(wins([3], [5], 'higher', 3).win && !wins([5], [3], 'higher', 3).win, 'higher can be better');
  T(wins([0], [2], 'higher', 3).win && !wins([0], [0], 'higher', 3).win, 'a start of zero works');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'odysseus-tune-')), J = JSON.stringify, N = JSON.stringify(process.execPath), w = (f, s) => fs.writeFileSync(path.join(tmp, f), s), quiet = () => {};
  try {
    // cost falls with b, a does nothing; b=3 is the cheapest but breaks what must hold
    w('cost.mjs', 'const [a,b]=process.argv.slice(2).map(Number);console.log("cost "+(100-b*20+a*0))');
    w('ok.mjs', 'process.exit(process.argv[2]==="3"?2:0)');
    w('plan.json', J({ goal: 't', knobs: { a: [1, 2], b: [1, 2, 3] }, command: `${N} -e "0"`, measure: { run: `${N} cost.mjs {a} {b}`, read: 'cost ([\\d.]+)' }, better: 'lower', hold: [{ run: `${N} ok.mjs {b}` }] }));
    const r = run(path.join(tmp, 'plan.json'), { repeat: 2, say: quiet });
    T(r.best.b === 2 && r.best.a === 1, 'the best setting that keeps what must hold: ' + J(r.best));
    T(r.tries.some(t => t.set.b === 3 && t.verdict === 'lost' && /must stay true/.test(t.why)), 'planted fault: the cheapest one broke a check and lost');
    T(r.tries.find(t => t.set.a === 2).verdict === 'lost', 'a setting that changes nothing is not kept');
    const n = r.runs, again = run(path.join(tmp, 'plan.json'), { repeat: 2, say: quiet }); T(again.runs === 0 && n > 0, 'a finished search is not run again: ' + again.runs);
    w('plan2.json', J({ goal: 't', knobs: { a: [1, 2, 3, 4, 5] }, command: `${N} -e "{a}"`, measure: 'seconds' })); let e = ''; try { run(path.join(tmp, 'plan2.json'), { repeat: 3, max: 4, say: quiet }) } catch (x) { e = x.message } T(/12 runs|15 runs|--max/.test(e), 'a search over the limit is refused before it starts: ' + e);
    for (const [p, re] of [[{ command: 'x {q}', knobs: { a: [1] } }, /\{q\}/], [{ command: 'x', knobs: { a: [1, 2] } }, /does nothing/], [{ command: 'x {a}', knobs: { a: [1] }, measure: { run: 'y' } }, /read/], [{ knobs: { a: [1, 2] } }, /command/]]) { let m = ''; try { read({ goal: 'g', measure: 'seconds', ...p }, tmp) } catch (x) { m = x.message } T(re.test(m), 'a broken plan says what is wrong: ' + re + ' got ' + m) }
    w('bad.json', J({ goal: 't', knobs: { a: [1, 2] }, command: `${N} -e "process.exit(+'{a}'-1)"`, measure: 'seconds' })); const c = run(path.join(tmp, 'bad.json'), { repeat: 1, say: quiet }); T(c.tries.find(t => t.set.a === 2).verdict === 'lost' && c.best.a === 1, 'a command that fails loses');
    T(score({ run: `${N} -e "console.log('clean')"`, read: 'found (\\d+)', none: 0 }, {}, tmp) === 0, 'a checker with nothing to say counts as its none');
    // the hand-edited way: kept when better, put back when not, and the loser is still there
    w('count.mjs', 'const t=require("fs").readFileSync("p.txt","utf8");console.log("n "+(t.match(/x/g)||[]).length)'.replace('require("fs")', '(await import("node:fs"))'));
    w('p.txt', 'xxxx'); w('t.json', J({ goal: 't', files: ['p.txt'], measure: { run: `${N} count.mjs`, read: 'n (\\d+)' }, better: 'lower' }));
    const P = path.join(tmp, 't.json'), S = o => attempt(P, { say: quiet, ...o }), now = () => fs.readFileSync(path.join(tmp, 'p.txt'), 'utf8');
    S({ start: true }); w('p.txt', 'xx'); T(S({ tried: 'half' }).verdict === 'kept' && now() === 'xx', 'better is kept');
    w('p.txt', 'xxxxx'); const l = S({ tried: 'more' }); T(l.verdict === 'lost' && now() === 'xx' && fs.readFileSync(path.join(l.dir, 'p.txt'), 'utf8') === 'xxxxx', 'planted fault: worse is put back, and the losing version is kept');
    let m = ''; try { S({ tried: 'nothing' }) } catch (x) { m = x.message } T(/not changed/.test(m), 'nothing changed is not a try: ' + m);
    w('p.txt', 'xxx'); S({ tried: 'b' }); w('p.txt', 'xxy'); T(S({ tried: 'c' }).stop, 'three losses in a row say change the idea');
    m = ''; w('p.txt', 'x'); try { S({}) } catch (x) { m = x.message } T(/--tried/.test(m), 'a try is named'); m = ''; try { S({ start: true }) } catch (x) { m = x.message } T(/already/.test(m), 'start does not overwrite a run in progress');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  console.log(bad ? `tune self-test: ${bad} FAILED` : 'tune self-test: ok'); process.exit(bad ? 1 : 0);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
  const [cmd, f] = pos;
  if (cmd === 'test') selfTest();
  else if (cmd === 'example') console.log(JSON.stringify(EXAMPLES[f || 'run'] || EXAMPLES.run, null, 2));
  else if (['run', 'start', 'try', 'show'].includes(cmd) && f && fs.existsSync(f)) {
    if (cmd === 'run') run(f, { repeat: +o.repeat || 3, max: +o.max || 40 });
    else if (cmd === 'show') show(f);
    else { const r = attempt(f, { start: cmd === 'start', tried: o.tried === true ? '' : o.tried, repeat: +o.repeat || 0 }); if (r.verdict === 'lost') process.exitCode = 2 }
  } else { console.log('node scripts/tune.mjs run plan.json | start plan.json | try plan.json --tried "..." | show plan.json | example [run|try] | test'); process.exit(1) }
}
