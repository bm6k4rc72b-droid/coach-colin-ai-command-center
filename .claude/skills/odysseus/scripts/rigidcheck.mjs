// node scripts/rigidcheck.mjs test
// node scripts/rigidcheck.mjs nocast.mp4 --planned film.planned.json --out film.rigid.txt [--px 0.125] [--looked "2.5,83.6"]
// Proof that everything meant to stand still does (maker's rule 2026-12-09: "even the tiniest should be fixed").
// Input: the film rendered again with the characters hidden (sets, props, light, camera only), usually at half size.
// A tile check on the finished film cannot tell a character drawn on twos, or two layers at different depths in one tile
// (a globe rim against space, a near leaf against far ones), from a jitter. Without the characters, nothing should step:
//   1. pathcheck: the camera path, 0 unplanned breaks (blocking)
//   2. wobblecheck TILE-TWOS: a line, texture or prop redrawn on twos (blocking)
//   3. wobblecheck TILE-KICK / TILE-EDGE: every cluster is listed; each must be looked at frame by frame (before, flagged,
//      after) and named in --looked once it was seen to step evenly. An unlooked cluster blocks.
// Writes the report to --out with RIGID PASS or RIGID FAIL on its first line; deliver_gate.mjs reads it.
// Found on Ramayana P1: lamp bases inside a step face (flickered), fire cones pulsing at 4-6 Hz, outline boil on twos.
import fs from 'node:fs'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { plannedOrExit } from './planned.mjs';
function check() {
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const v = argv[0], out = opt('out'), pf = opt('planned'), px = opt('px') || '0.125';
if (!v || !fs.existsSync(v) || !out) { console.error('usage: node scripts/rigidcheck.mjs nocast.mp4 --planned planned.json --out film.rigid.txt [--looked "t1,t2"]'); process.exit(1); }
if (pf) plannedOrExit(pf); // every planned time says what was checked
const S = path.dirname(fileURLToPath(import.meta.url)), P = pf ? ['--planned', pf] : [];
const run = (s, a) => { const r = spawnSync(process.execPath, [path.join(S, s), v, ...a], { encoding: 'utf8', maxBuffer: 1 << 27, stdio: ['ignore', 'pipe', 'pipe'] }); return (r.stdout || '') + (r.stderr || ''); };
const po = run('pathcheck.mjs', P), wo = run('wobblecheck.mjs', [...P, '--px', px]);
const pathBad = po.split(/\r?\n/).filter(l => /^(STOP|JUMP|KICK)\s/.test(l));
const twos = wo.split(/\r?\n/).filter(l => /^TILE-TWOS\s/.test(l));
const kicks = wo.split(/\r?\n/).filter(l => /^TILE-(KICK|EDGE)\s/.test(l)).map(l => ({ l, t: +l.match(/\s([\d.]+) s/)[1] }));
// clusters: flags within 0.5 s of each other are one place to look at
const cl = []; for (const k of kicks) { const c = cl[cl.length - 1]; if (c && k.t - c.b <= 0.5) { c.b = k.t; c.n++; } else cl.push({ a: k.t, b: k.t, n: 1 }); }
const looked = (opt('looked') || '').split(',').filter(Boolean).map(Number);
const open = cl.filter(c => !looked.some(t => t >= c.a - 0.2 && t <= c.b + 0.2));
const ran = /path flags/.test(po) && /wobble flags/.test(wo);
const ok = ran && !pathBad.length && !twos.length && !open.length;
const rep = [`RIGID ${ok ? 'PASS' : 'FAIL'}  ${new Date().toISOString()}  ${v}`,
  `camera path: ${pathBad.length} unplanned break(s)${ran ? '' : '  (a check did not run)'}`, ...pathBad.map(l => '  ' + l),
  `stepping on twos (TILE-TWOS): ${twos.length}`, ...twos.map(l => '  ' + l),
  `tile kicks: ${kicks.length} in ${cl.length} places; looked at frame by frame: ${cl.length - open.length}; still to look at: ${open.length}`,
  ...cl.map(c => `  ${open.includes(c) ? 'LOOK ' : 'seen '} ${c.a.toFixed(2)}-${c.b.toFixed(2)} s (${c.n} flags)`)].join('\n');
fs.writeFileSync(out, rep + "\n"); console.log(rep); process.exitCode = ok ? 0 : 2;
}

function selfTest() {
  if (spawnSync('ffmpeg', ['-version']).error) { console.log('rigidcheck self-test: ok (skipped: no ffmpeg)'); process.exit(0); }
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rigidcheck test ')), self = fileURLToPath(import.meta.url), bad = [], tex = path.join(d, 'tex.png');
  const ff = (...a) => spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...a]);
  const clip = (name, x) => { const f = path.join(d, name); ff('-loop', '1', '-framerate', '30', '-i', tex, '-vf', `crop=1280:720:x='${x}':y=200,scale=640:360:flags=area,format=yuv420p`, '-t', '2', '-c:v', 'libx264', '-crf', '6', '-preset', 'veryfast', f); return f; };
  const run = (...a) => { const q = spawnSync(process.execPath, [self, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] }); return { code: q.status, out: (q.stdout || '') + (q.stderr || '') }; };
  try {
    ff('-f', 'lavfi', '-i', 'color=c=gray:s=2560x1440,noise=alls=100:allf=t,gblur=sigma=4', '-frames:v', '1', tex);
    const ok = clip('ok.mp4', '400+4*n'), kick = clip('kick.mp4', '400+4*n+if(eq(n,30),4,0)'), rep = path.join(d, 'r.txt');
    let r = run(ok, '--out', rep);
    if (!(r.code === 0 && /^RIGID PASS/.test(fs.readFileSync(rep, 'utf8')))) bad.push('a steady pan passes:\n' + r.out);
    r = run(kick, '--out', rep);
    if (!(r.code === 2 && /^RIGID FAIL/.test(fs.readFileSync(rep, 'utf8')) && /JUMP|KICK/.test(r.out))) bad.push('a one-frame kick fails:\n' + r.out);
    fs.writeFileSync(path.join(d, 'p.json'), '[1.0]');
    r = run(kick, '--out', rep, '--planned', path.join(d, 'p.json'));
    if (!(r.code === 1 && /bare times/.test(r.out))) bad.push('a planned list of bare times is refused:\n' + r.out);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  if (bad.length) { console.log('rigidcheck self-test: FAILED\n' + bad.join('\n')); process.exit(2); }
  console.log('rigidcheck self-test: ok (a steady pan passes, a one-frame kick fails, bare planned times refused)');
  process.exit(0);
}
const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) { if (process.argv[2] === 'test') selfTest(); else check(); }
