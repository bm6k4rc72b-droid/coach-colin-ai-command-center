#!/usr/bin/env node
// Rebuild only what changed. A revision should cost the steps it touches, not the whole film again.
// A recipe names each product (a render, an overlay, a mix, the final file), the command that makes it and what it is made from.
// The planner works back from the goals, fingerprints every input, and runs only the steps whose inputs, command or output
// changed since their last build, then everything downstream of them, in order. Shared steps run once. Idea from the goal
// planner of sculta (github.com/wrong-nebula/sculta): receipts, a dry run, and silence when nothing changed.
//   node scripts/rebuild.mjs plan <rebuild.json> [goal ...]   what would run, in order, and why (reads only)
//   node scripts/rebuild.mjs run  <rebuild.json> [goal ...]   runs only the stale steps; stops at the first failure (changes files)
//   node scripts/rebuild.mjs test
// rebuild.json, paths relative to its own folder:
//   { "goals": ["final"],
//     "products": {
//       "render":  { "cmd": "blender -b --python world/scene.py", "inputs": ["world/scene.py", "cam.json"], "output": "out/render.mp4", "watch": true },
//       "overlay": { "cmd": "npx remotion render Film out/overlay.mp4", "inputs": ["src/Film.tsx", "${render}"], "output": "out/overlay.mp4", "watch": true },
//       "final":   { "cmd": "node mix.mjs ${overlay} voice.mp3 final.mp4", "inputs": ["${overlay}", "voice.mp3"], "output": "final.mp4" } } }
// ${name} is that product's output path, in inputs and in cmd. An input may be a folder (every file in it counts).
// "watch": true runs the step through watch.mjs (stall restarts, free-space check); "done": N is passed on as --done.
// "refresh": true always rebuilds it (for a step that reads something the recipe cannot fingerprint).
// Receipts live in .rebuild/receipts.json next to the recipe; each built output also gets the build record provenance.mjs checks.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { spawnArgsSync } from './spawnargs.mjs'; // arguments kept whole, spaces and all (LESSONS.md)

const HERE = path.dirname(fileURLToPath(import.meta.url));
// the same fingerprint as provenance.mjs, so its check reads our build records
const sha = f => { const h = crypto.createHash('sha1'), st = fs.statSync(f); if (st.isDirectory()) { for (const x of fs.readdirSync(f).sort()) { const p = path.join(f, x); if (fs.statSync(p).isFile()) h.update(x).update(fs.readFileSync(p)); } } else h.update(fs.readFileSync(f)); return h.digest('hex').slice(0, 16); };

export function load(recipe) {
  if (!fs.existsSync(recipe)) throw new Error(`No recipe at ${recipe}. Write a rebuild.json first (see the top of scripts/rebuild.mjs).`);
  const dir = path.dirname(path.resolve(recipe)), r = JSON.parse(fs.readFileSync(recipe, 'utf8')), P = r.products || {};
  if (!Object.keys(P).length) throw new Error('The recipe has no products.');
  for (const [n, p] of Object.entries(P)) if (!p.cmd || !p.output) throw new Error(`Product "${n}" needs both "cmd" and "output".`);
  const out = n => path.resolve(dir, P[n].output);
  const sub = s => s.replace(/\$\{([\w-]+)\}/g, (m, n) => { if (!P[n]) throw new Error(`"${m}" names no product.`); return out(n); });
  const deps = n => (P[n].inputs || []).concat(P[n].cmd.match(/\$\{[\w-]+\}/g) || []).map(s => (s.match(/^\$\{([\w-]+)\}$/) || [])[1]).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
  const files = n => (P[n].inputs || []).filter(s => !/^\$\{[\w-]+\}$/.test(s)).map(s => path.resolve(dir, sub(s)));
  return { dir, r, P, out, sub, deps, files, rf: path.join(dir, '.rebuild', 'receipts.json') };
}

// works back from the goals: the order to build in, and which steps are stale and why
export function plan(recipe, goals) {
  const R = load(recipe), { P, deps, files, out, sub } = R, rc = fs.existsSync(R.rf) ? JSON.parse(fs.readFileSync(R.rf, 'utf8')) : {};
  goals = goals.length ? goals : (R.r.goals || Object.keys(P));
  for (const g of goals) if (!P[g]) throw new Error(`No product named "${g}". The recipe has: ${Object.keys(P).join(', ')}.`);
  const order = [], state = {};
  const visit = (n, trail) => {
    if (state[n] === 'done') return; if (state[n] === 'open') throw new Error(`The recipe goes round in a circle: ${trail.concat(n).join(' -> ')}.`);
    state[n] = 'open'; for (const d of deps(n)) visit(d, trail.concat(n)); state[n] = 'done'; order.push(n);
  };
  for (const g of goals) visit(g, []);
  const why = {};
  for (const n of order) {
    const p = P[n], c = rc[n], o = out(n), W = [];
    for (const f of files(n)) if (!fs.existsSync(f)) throw new Error(`"${n}" is made from ${f}, which does not exist.`);
    if (p.refresh) W.push('marked refresh');
    if (!fs.existsSync(o)) W.push('no output yet');
    else if (!c) W.push('never built by this recipe');
    else {
      if (c.cmd !== sub(p.cmd)) W.push('its command changed');
      if (sha(o) !== c.out) W.push('the output was changed by hand after its build');
      for (const f of files(n)) if (c.inputs[f] !== sha(f)) W.push(`${path.relative(R.dir, f)} changed`);
      const gone = Object.keys(c.inputs).filter(f => !files(n).includes(f)); if (gone.length) W.push('its list of inputs changed');
    }
    for (const d of deps(n)) if (why[d]) W.push(`${d} will be rebuilt`); else if (rc[d] && c && c.deps && c.deps[d] !== rc[d].out) W.push(`${d} was rebuilt since`);
    if (W.length) why[n] = W;
  }
  return { R, order, why, rc };
}

const say = (pl, verb) => {
  const stale = pl.order.filter(n => pl.why[n]);
  if (!stale.length) { console.log(`Nothing to rebuild: ${pl.order.length} step${pl.order.length > 1 ? 's' : ''} up to date.`); return stale; }
  console.log(`${verb} ${stale.length} of ${pl.order.length} steps, in this order (${pl.order.length - stale.length} reused):`);
  stale.forEach((n, i) => console.log(`  ${i + 1}. ${n}: ${pl.why[n].join('; ')}`));
  return stale;
};

function build(pl, n) {
  const { R } = pl, p = R.P[n], cmd = R.sub(p.cmd), o = R.out(n);
  fs.mkdirSync(path.dirname(o), { recursive: true });
  // the command goes in a small script file, so no quoting is lost between node, watch.mjs and the shell
  const WIN = process.platform === 'win32', step = path.join(path.dirname(R.rf), `step-${n}.${WIN ? 'cmd' : 'sh'}`);
  fs.mkdirSync(path.dirname(step), { recursive: true });
  fs.writeFileSync(step, WIN ? `@echo off\r\ncd /d "${R.dir}"\r\n${cmd}\r\nexit /b %ERRORLEVEL%\r\n` : `cd "${R.dir}"\n${cmd}\n`);
  const sh = WIN ? [`"${step}"`] : ['/bin/sh', step]; // on Windows both here and in watch.mjs it runs through the shell, so the path is quoted
  const argv = p.watch ? [process.execPath, [path.join(HERE, 'watch.mjs'), '--out', path.dirname(o), ...(p.done ? ['--done', String(p.done)] : []), '--', ...sh]] : [sh[0], sh.slice(1)];
  console.log(`-> ${n}`);
  const q = p.watch ? spawnArgsSync(argv[0], argv[1], { cwd: R.dir, stdio: 'inherit' }) : spawnSync(argv[0], argv[1], { cwd: R.dir, stdio: 'inherit', shell: WIN }); // portable-ok: a whole command line from the recipe, quoted above
  if (q.status !== 0) return `"${n}" failed (exit ${q.status ?? q.signal}). Nothing after it ran; its receipt is unchanged, so the next run tries it again.`;
  if (!fs.existsSync(o)) return `"${n}" finished but did not write ${p.output}.`;
  const inputs = Object.fromEntries(R.files(n).map(f => [f, sha(f)])), rc = fs.existsSync(R.rf) ? JSON.parse(fs.readFileSync(R.rf, 'utf8')) : {};
  const deps = Object.fromEntries(R.deps(n).map(d => [d, rc[d] ? rc[d].out : sha(R.out(d))]));
  rc[n] = { cmd, inputs, deps, out: sha(o), built: new Date().toISOString() };
  fs.mkdirSync(path.dirname(R.rf), { recursive: true }); fs.writeFileSync(R.rf, JSON.stringify(rc, null, 2) + '\n');
  const srcs = R.files(n).concat(R.deps(n).map(R.out)).map(f => ({ file: f, sha: sha(f) })), st = fs.statSync(o);
  fs.writeFileSync(o + '.build.json', JSON.stringify({ file: o, bytes: st.size, mtimeMs: st.mtimeMs, sha: sha(o), by: 'rebuild.mjs ' + n, sources: srcs, built: rc[n].built }, null, 2) + '\n');
  return null;
}

function selfTest() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rebuild test ')), w = (f, s) => fs.writeFileSync(path.join(d, f), s), N = `"${process.execPath}"`;
  const cp = (a, b) => `${N} -e "require('fs').writeFileSync(process.argv[2], require('fs').readFileSync(process.argv[1],'utf8')+'+')" "${a}" "${b}"`;
  w('in.txt', 'one'); w('own.txt', 'b');
  w('rebuild.json', JSON.stringify({ goals: ['b'], products: { a: { cmd: cp('in.txt', 'out/a.txt'), inputs: ['in.txt'], output: 'out/a.txt' }, b: { cmd: cp('${a}', 'out/b.txt'), inputs: ['${a}', 'own.txt'], output: 'out/b.txt' } } }));
  const rec = path.join(d, 'rebuild.json'), stale = () => { const p = plan(rec, []); return p.order.filter(n => p.why[n]).join(','); }, all = () => { const p = plan(rec, []); for (const n of p.order.filter(n => p.why[n])) { const e = build(p, n); if (e) return e; } return null; };
  const bad = [], t = (name, got, want) => { if (got !== want) bad.push(`${name}: got "${got}", wanted "${want}"`); };
  const quiet = console.log; console.log = () => {};
  try {
    t('first time builds both', stale(), 'a,b'); t('build runs', all(), null);
    t('second time builds nothing', stale(), '');
    w('own.txt', 'b2'); t('own input changes only that step', stale(), 'b'); all();
    w('in.txt', 'two'); t('an upstream change rebuilds downstream', stale(), 'a,b'); all();
    w('out/a.txt', 'hand patch'); t('a hand-patched output is rebuilt', stale(), 'a,b'); all();
    t('provenance record written', fs.existsSync(path.join(d, 'out/b.txt.build.json')), true);
    const r = JSON.parse(fs.readFileSync(rec, 'utf8')); r.products.a.cmd = `${N} -e "process.exit(3)"`; fs.writeFileSync(rec, JSON.stringify(r));
    t('a failed step stops the run', /failed \(exit 3\)/.test(all() || ''), true);
    t('and stays stale', stale(), 'a,b');
    r.products.a.inputs.push('${b}'); fs.writeFileSync(rec, JSON.stringify(r));
    let msg = ''; try { plan(rec, []); } catch (e) { msg = e.message; } t('a circle is refused', /circle/.test(msg), true);
  } finally { console.log = quiet; }
  if (bad.length) { console.log('rebuild self-test: FAILED\n' + bad.join('\n')); process.exit(2); }
  console.log('rebuild self-test: ok (fingerprints, downstream rebuilds, hand patches, failures, circles)');
}

const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  const [cmd, recipe, ...goals] = process.argv.slice(2);
  if (cmd === 'test') selfTest();
  else if ((cmd === 'plan' || cmd === 'run') && recipe) {
    const pl = plan(recipe, goals), stale = say(pl, cmd === 'plan' ? 'Would rebuild' : 'Rebuilding');
    if (cmd === 'run') for (const n of stale) { const e = build(pl, n); if (e) { console.log('STOPPED ' + e); process.exit(2); } }
    if (cmd === 'run' && stale.length) console.log(`Done: ${stale.length} rebuilt, ${pl.order.length - stale.length} reused.`);
  } else { console.log('node scripts/rebuild.mjs plan|run <rebuild.json> [goal ...]   |   node scripts/rebuild.mjs test'); process.exit(1); }
}
