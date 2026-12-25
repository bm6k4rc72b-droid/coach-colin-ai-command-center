#!/usr/bin/env node
// The Blender kit: 137 checked Blender tools for films, from the MIT add-on of MifBlender (scripts/blender/MifBlender,
// credit and licence in scripts/blender/SOURCE.md), run in headless Blender or through a Blender connector. Each tool
// refuses a wrong value with the reason, reads the scene back after it writes, and is one undo step.
//   node scripts/bkit.mjs list [group]                    the tools by group (check, render, shot, anim, gpencil, edit,
//                                                          track, rig, physics, build, basic), one line each
//   node scripts/bkit.mjs check <shot.blend> --cast A,B [--ignore Lamp,Sign] [--floor 0] [--key key.png] [--frame 72]
//        [--seen 0.6] [--hours 3]                         the pre-render check: cast in frame and seen, nothing floating
//        or sunk, no faces that flicker, exposure, why it would render black, output folder, render time against the
//        budget, and with --key a quarter-size still scored against the approved key still (overlay beside the .blend).
//        Writes <shot>.bkit-check.json; exit 2 on a fault, so it can gate the render.
//   node scripts/bkit.mjs run <shot.blend|new> <tool> ['{"param": 1}'] [--save]     one tool; new = an empty scene
//   node scripts/bkit.mjs calls <shot.blend|new> calls.json [--save]   [{"tool": "...", "params": {...}}, ...] in order
//   node scripts/bkit.mjs describe <tool>                 what a tool takes, from its own code
//   node scripts/bkit.mjs connector <tool> ['{json}']     the Python to paste into a Blender connector (the open file)
//   node scripts/bkit.mjs test                            self-check: every tool loads, others are refused, and a scene
//                                                          built with five planted faults gets all five caught
// --allow <folder> lets tools write there too (they write only beside the .blend and in temp otherwise).
// BLENDER=<path> picks the Blender to run.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PY = path.join(HERE, 'blender', 'bkit.py');
const KIT = JSON.parse(fs.readFileSync(path.join(HERE, 'blender', 'bkit.json'), 'utf8'));
const ALL = Object.fromEntries(Object.entries(KIT.groups).flatMap(([g, v]) => Object.keys(v.tools).map(t => [t, g])));

export function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER;
  const which = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['blender'], { encoding: 'utf8' });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim().split(/\r?\n/)[0];
  if (process.platform === 'win32') { const d = 'C:/Program Files/Blender Foundation'; try { return fs.readdirSync(d).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })).map(v => path.join(d, v, 'blender.exe')).find(f => fs.existsSync(f)) || null; } catch { return null; } }
  for (const f of ['/Applications/Blender.app/Contents/MacOS/Blender', '/snap/bin/blender']) if (fs.existsSync(f)) return f;
  return null;
}

function opts(a) {
  const o = { _: [] };
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else o._.push(a[i]);
  return o;
}
const list = s => (typeof s === 'string' ? s.split(',').map(x => x.trim()).filter(Boolean) : []);

// run a request in Blender; returns the parsed result
export function blender(file, request, o = {}) {
  const bl = findBlender();
  if (!bl) throw new Error('Blender is not installed or not found. Install it from blender.org (free), or set BLENDER=<path to blender>.');
  if (file && file !== 'new' && !fs.existsSync(file)) throw new Error(`${file} does not exist.`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bkit-'));
  const req = path.join(tmp, 'request.json'), out = path.join(tmp, 'result.json');
  fs.writeFileSync(req, JSON.stringify({ ...request, out }));
  const env = { ...process.env };
  if (o.allow) { const rf = path.join(tmp, 'write_roots.json'); fs.writeFileSync(rf, JSON.stringify({ folders: list(o.allow).map(f => path.resolve(f)) })); env.MIF_WRITE_ROOTS_FILE = rf; }
  const args = ['-b', ...(file && file !== 'new' ? [path.resolve(file)] : ['--factory-startup']), ...(o.pre ? ['--python', o.pre] : []), '--python', PY, '--', req];
  const r = spawnSync(bl, args, { encoding: 'utf8', env, maxBuffer: 1 << 28 });
  if (!fs.existsSync(out)) throw new Error('Blender gave no result. Its last words:\n' + String(r.stderr || r.stdout || '').trim().split('\n').slice(-12).join('\n'));
  const res = JSON.parse(fs.readFileSync(out, 'utf8'));
  fs.rmSync(tmp, { recursive: true, force: true });
  return res;
}

function checkCalls(o, blend) {
  const cast = list(o.cast), dir = path.dirname(path.resolve(blend)), stem = path.basename(blend, '.blend');
  const C = [];
  if (cast.length) C.push({ tool: 'camera_frustum_check', params: { objects: cast } });
  for (const c of cast) C.push({ tool: 'camera_occlusion_report', params: { subject: [c] } });
  C.push({ tool: 'audit_placement', params: { ...(o.floor !== undefined ? { floor: +o.floor } : {}), ...(list(o.ignore).length ? { ignore: list(o.ignore) } : {}) } });
  C.push({ tool: 'coplanar_overlaps', params: {} });
  C.push({ tool: 'render_info', params: {} });
  C.push({ tool: 'solve_exposure', params: { apply: false } });
  C.push({ tool: 'render_preflight', params: {} });
  if (o.key) {
    const still = path.join(dir, stem + '.bkit-still.png');
    C.push({ tool: 'render_still', params: { filePath: still, percentage: 25, ...(o.frame ? { frame: +o.frame } : {}) } });
    C.push({ tool: 'compare_to_reference', params: { image: still, reference: path.resolve(o.key), overlay: path.join(dir, stem + '.bkit-compare.png') } });
  }
  return C;
}

// plain verdicts from the results: faults stop the render, notes are for the maker to look at
export function verdict(res, o = {}) {
  const F = [], N = [], seen = +(o.seen || 0.6), budget = +(o.hours || 3) * 3600, by = t => res.results.filter(r => r.tool === t);
  for (const r of res.results) if (!r.ok) F.push(`${r.tool} could not run: ${r.error}`);
  for (const r of by('camera_frustum_check')) {
    for (const k of ['outside', 'behind', 'clippedAway']) for (const n of r[k] || []) F.push(`${n} is ${k === 'clippedAway' ? 'clipped away by the camera\'s clip planes' : k + ' the frame'}`);
    for (const n of r.partial || []) N.push(`${n} is cut by the frame edge: planned?`);
  }
  for (const r of by('camera_occlusion_report')) if (r.ok && r.inFrame > 0 && r.visibleShare < seen) F.push(`${r.subject.join(', ')} is ${Math.round(r.visibleShare * 100)}% seen (under ${Math.round(seen * 100)}%), hidden by ${(r.occluders || []).map(x => x.object).join(', ') || 'itself'}`);
  for (const r of by('audit_placement')) {
    for (const x of r.floating || []) F.push(`${x.object} floats ${x.gap} above the floor (hung on purpose? add it to --ignore)`);
    for (const x of r.sunken || []) F.push(`${x.object} sinks into the floor`);
    for (const x of r.overlaps || []) N.push(`${x.objects ? x.objects.join(' and ') : JSON.stringify(x)} may overlap (boxes only; objects_overlap tests the geometry)`);
  }
  for (const r of by('coplanar_overlaps')) if (r.ok && !r.clean) F.push(`faces in one plane will flicker: ${(r.overlaps || []).slice(0, 5).map(x => x.objects.join(' + ')).join('; ')}. ${r.note || ''}`.trim());
  for (const r of by('render_info')) { for (const b of r.blockers || []) F.push(`renders wrong: ${b}`); if (r.ok && r.wouldRenderSomething === false && !(r.blockers || []).length) F.push('the render would come out empty'); }
  for (const r of by('solve_exposure')) if (r.ok && Math.abs(r.exposure - r.exposureBefore) > 1) N.push(`exposure is ${Math.abs(r.exposure - r.exposureBefore).toFixed(1)} stops off mid-grey (${r.exposure > r.exposureBefore ? 'dark' : 'bright'}); solve_exposure would set ${r.exposure.toFixed(2)}: fix the light first if the look is not meant to be ${r.exposure > r.exposureBefore ? 'low-key' : 'high-key'}`);
  for (const r of by('render_preflight')) {
    for (const c of r.checks || []) if (c.status === 'fail') F.push(`preflight ${c.check}: ${(c.why || '').split('. To allow')[0]}`); else if (c.status === 'warn') N.push(`preflight ${c.check}: ${c.why || ''}`);
    const t = (r.checks || []).find(c => c.check === 'timeEstimate');
    if (t && t.value && t.value.totalSeconds) { const h = t.value.totalSeconds / 3600; (t.value.totalSeconds > budget ? F : N).push(`render time about ${t.value.secondsPerFrame.toFixed(1)} s a frame x ${t.value.frames} = ${h < 1 ? Math.round(h * 60) + ' min' : h.toFixed(1) + ' h'}${t.value.totalSeconds > budget ? ` (over the ${budget / 3600} h budget: guides/blender.md, "Test still, then render", step 5)` : ''}`); }
  }
  for (const r of by('compare_to_reference')) if (r.ok) (r.silhouetteIoU < 0.6 ? F : N).push(`against the key still: silhouette match ${r.silhouetteIoU}, mean difference ${r.meanAbsDiff}${r.silhouetteIoU < 0.6 ? ' (the composition has moved off the approved still)' : ''}; overlay: grey both, red missing, cyan extra`);
  return { faults: F, notes: N };
}

async function test() {
  const bl = findBlender();
  const n = Object.keys(ALL).length;
  if (!bl) { console.log(`bkit self-test: ok (${n} tools listed; Blender not found, so nothing ran)`); return; }
  const r = blender('new', { selftest: true, stopOnError: false, calls: [{ tool: 'ping' }, { tool: 'run_python', params: {} }] });
  const fail = [];
  if (r.selftest.missing.length) fail.push('tools missing from the add-on: ' + r.selftest.missing.join(', '));
  if (!r.results[0].ok) fail.push('ping failed');
  if (r.results[1].ok) fail.push('a tool outside the kit was not refused');
  // a scene with five planted faults: an actor off frame, one hidden, a floating cup, two signs in one plane, no world light
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bkit-test-')), blend = path.join(tmp, 'faults.blend').replace(/\\/g, '/');
  const make = path.join(tmp, 'make.py');
  fs.writeFileSync(make, `import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
def add(kind, name, loc, scale=(1,1,1), rot=(0,0,0)):
    getattr(bpy.ops.mesh, "primitive_%s_add" % kind)(location=loc, rotation=rot); o=bpy.context.object; o.name=name; o.scale=scale
add("plane","Floor",(0,0,0),(10,10,1))
add("cube","Cast_A",(0,0,1),(0.4,0.4,1)); add("cube","Cast_B",(0,4,1),(0.4,0.4,1)); add("cube","Pillar",(0,2,1.5),(0.8,0.8,1.5))
add("cube","Cast_C",(30,0,1),(0.4,0.4,1)); add("cube","Cup",(2,0,0.6),(0.15,0.15,0.15)); add("cube","Mug",(0,2,3.15),(0.15,0.15,0.15))
add("plane","SignA",(-2,0,1.5),(0.5,0.5,1),(1.5708,0,0)); add("plane","SignB",(-1.8,0,1.5),(0.5,0.5,1),(1.5708,0,0))
bpy.ops.object.camera_add(location=(0,-9,2.2), rotation=(1.47,0,0)); bpy.context.scene.camera=bpy.context.object
bpy.ops.object.light_add(type='SUN', location=(0,0,6))
bpy.context.scene.render.filepath = "${tmp.replace(/\\/g, '/')}/frames/"
bpy.ops.wm.save_as_mainfile(filepath="${blend}")
`);
  spawnSync(bl, ['-b', '--python', make], { encoding: 'utf8' });
  if (!fs.existsSync(blend)) fail.push('could not build the test scene');
  else {
    const o = { cast: 'Cast_A,Cast_B,Cast_C', floor: '0', ignore: 'Floor' };
    const v = verdict(blender(blend, { stopOnError: false, calls: checkCalls(o, blend) }), o), all = v.faults.join('\n');
    for (const [want, re] of [['the actor off frame', /Cast_C is outside/], ['the hidden actor', /Cast_B is 0% seen/], ['the floating cup', /Cup floats/], ['the flickering signs', /flicker: SignA \+ SignB|flicker: SignB \+ SignA/], ['the missing world light', /no world/i]]) if (!re.test(all)) fail.push(`missed ${want}`);
    if (/Cast_A is/.test(all)) fail.push('flagged Cast_A, which is fine');
    if (/Mug floats/.test(all)) fail.push('flagged the mug resting on the pillar as floating');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  if (fail.length) { console.log('bkit self-test: FAIL\n- ' + fail.join('\n- ')); process.exit(1); }
  console.log(`bkit self-test: ok (${n} tools load in Blender ${r.blender}, others refused, all 5 planted faults caught)`);
}

const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  const [cmd, ...rest] = process.argv.slice(2), o = opts(rest);
  const show = res => { for (const r of res.results) console.log(JSON.stringify(r, null, 1)); if (res.saved) console.log('saved ' + res.saved); if (!res.ok) process.exit(2); };
  if (cmd === 'list') {
    for (const [g, v] of Object.entries(KIT.groups)) {
      if (o._[0] && o._[0] !== g) continue;
      console.log(`\n${g}: ${v.about}`);
      for (const [t, d] of Object.entries(v.tools)) console.log(`  ${t.padEnd(28)} ${d}`);
    }
    console.log(`\n${Object.keys(ALL).length} tools. From the MifBlender add-on ${KIT.source.version} (MIT): scripts/blender/SOURCE.md.`);
  } else if (cmd === 'check') {
    const blend = o._[0];
    if (!blend) throw new Error('Which .blend? node scripts/bkit.mjs check <shot.blend> --cast Name1,Name2');
    if (!o.cast) console.log('(no --cast given: the frame and visibility checks need the cast objects\' names)');
    const res = blender(blend, { stopOnError: false, calls: checkCalls(o, blend) }, o), v = verdict(res, o);
    const rep = blend.replace(/\.blend$/i, '') + '.bkit-check.json';
    fs.writeFileSync(rep, JSON.stringify({ when: new Date().toISOString(), options: o, ...v, results: res.results }, null, 1));
    console.log(v.faults.length ? `FAULTS (fix before rendering):\n- ${v.faults.join('\n- ')}` : 'No faults.');
    if (v.notes.length) console.log(`Look at:\n- ${v.notes.join('\n- ')}`);
    console.log(`Full report: ${rep}`);
    if (v.faults.length) process.exit(2);
  } else if (cmd === 'run') {
    const [file, tool, json] = o._;
    if (!ALL[tool]) throw new Error(`'${tool}' is not a kit tool. node scripts/bkit.mjs list`);
    show(blender(file, { calls: [{ tool, params: json ? JSON.parse(json) : {} }], save: !!o.save }, o));
  } else if (cmd === 'calls') {
    const [file, cf] = o._;
    show(blender(file, { calls: JSON.parse(fs.readFileSync(cf, 'utf8')), save: !!o.save, stopOnError: !o['keep-going'] }, o));
  } else if (cmd === 'describe') {
    const r = blender('new', { calls: [{ tool: 'describe_op', params: { op: o._[0] } }] }).results[0];
    if (!r.ok) throw new Error(r.error);
    console.log(`${r.op}: ${r.summary}\n`);
    for (const p of r.params || []) console.log(`  ${p.key}${p.required ? ' (required)' : ''}${p.default != null ? ' = ' + JSON.stringify(p.default) : ''}: ${p.meaning || p.type || ''}`);
    if (r.commonMistakes && r.commonMistakes.length) console.log('\nCommon mistakes:\n  ' + [].concat(r.commonMistakes).map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('\n  '));
  } else if (cmd === 'connector') {
    const [tool, json] = o._;
    if (!ALL[tool]) throw new Error(`'${tool}' is not a kit tool. node scripts/bkit.mjs list`);
    console.log(`import json, runpy\nrunpy.run_path(r"${PY}", init_globals={"BKIT_REQUEST": json.loads(r'''${JSON.stringify({ calls: [{ tool, params: json ? JSON.parse(json) : {} }] })}''')})`);
  } else if (cmd === 'test') await test();
  else console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
}
