#!/usr/bin/env node
// A Blender script read against the Blender on this computer before it is run: an operator, a setting, a node, a modifier or a render engine
// that this version does not have (renamed, removed, or made up) is named with the line and the nearest real name. A headless run that dies
// on line 40 costs a minute and a wrong guess; this costs nothing.
//   node scripts/bpycheck.mjs api                      asks the installed Blender once for its own list and keeps it (a few seconds, no render)
//   node scripts/bpycheck.mjs shot.py [more.py ...]    checks scripts against that list; exit 2 on a name that is not there, 1 when there is
//        no list yet. A line ending in  # bpycheck: ok  is let through (an operator your own add-on registers)
//   node scripts/bpycheck.mjs test
// --api <file> uses another version's list (made on another computer); BLENDER=<path> picks the Blender to ask. The list is kept beside the
// brain (ODYSSEUS_BRAIN, else ~/.odysseus). It reads names, not values it cannot see: bpy.ops called through a variable is not checked.
// The need is from nutti/fake-bpy-module (MIT; type stubs for editors, needs Python): idea only, written fresh, nothing to install.
import './oops.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KEEP = () => path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'bpy-api.json');
const ASK = `
import bpy, json, sys
ops = {}
for g in dir(bpy.ops):
    if g.startswith('_'): continue
    for n in dir(getattr(bpy.ops, g)):
        if n.startswith('_'): continue
        try: ops[g + '.' + n] = [p.identifier for p in getattr(getattr(bpy.ops, g), n).get_rna_type().properties if p.identifier != 'rna_type']
        except Exception: pass
E = lambda t, k: [i.identifier for i in getattr(bpy.types, t).bl_rna.properties[k].enum_items]
enums = {'Modifier.type': E('Modifier', 'type'), 'Constraint.type': E('Constraint', 'type'), 'engine': []}
try: bpy.context.scene.render.engine = '?'
except Exception as e: enums['engine'] = [w.strip(" '") for w in str(e).split('(')[-1].split(')')[0].split(',')]
open(sys.argv[-1], 'w').write(json.dumps({'version': bpy.app.version_string, 'ops': ops, 'types': [t for t in dir(bpy.types) if not t.startswith('_')], 'enums': enums}))
`;
function findBlender() {
  if (process.env.BLENDER) return process.env.BLENDER; const w = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['blender'], { encoding: 'utf8' }); if (w.status === 0 && w.stdout.trim()) return w.stdout.trim().split(/\r?\n/)[0];
  if (process.platform === 'win32') { const d = 'C:/Program Files/Blender Foundation'; try { return fs.readdirSync(d).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })).map(v => path.join(d, v, 'blender.exe')).find(f => fs.existsSync(f)) || null } catch { return null } }
  return ['/Applications/Blender.app/Contents/MacOS/Blender', '/snap/bin/blender'].find(f => fs.existsSync(f)) || null;
}
function ask() {
  const b = findBlender(); if (!b) throw Error('Blender was not found: install it from blender.org (free), or set BLENDER=<path to blender>'); const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-bpy-')), py = path.join(d, 'ask.py'), out = path.join(d, 'api.json');
  try { fs.writeFileSync(py, ASK); const r = spawnSync(b, ['-b', '--factory-startup', '-P', py, '--', out], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120000 }); if (!fs.existsSync(out)) throw Error('Blender did not answer: ' + String(r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' ')); return JSON.parse(fs.readFileSync(out, 'utf8')) } finally { fs.rmSync(d, { recursive: true, force: true }) }
}
const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, k) => k); for (let x = 1; x <= a.length; x++) { let p = d[0]; d[0] = x; for (let z = 1; z <= b.length; z++) { const t = d[z]; d[z] = Math.min(d[z] + 1, d[z - 1] + 1, p + (a[x - 1] === b[z - 1] ? 0 : 1)); p = t } } return d[b.length] };
const nearest = (w, list) => { const s = list.map(v => [lev(w, v) - (v.startsWith(w) || w.startsWith(v) ? 3 : 0), v]).sort((a, b) => a[0] - b[0])[0]; return s && s[0] <= Math.max(3, w.length * 0.4) ? ` (did you mean ${s[1]}?)` : '' };
// the script with its comments blanked and its strings kept apart, every character still in its place
function plain(src) { let out = '', i = 0; const str = []; while (i < src.length) { const c = src[i]; if (c === '#') { while (i < src.length && src[i] !== '\n') { out += ' '; i++ } continue } if (c === '"' || c === "'") { const q = src.startsWith(c.repeat(3), i) ? c.repeat(3) : c, at = i; i += q.length; while (i < src.length && !src.startsWith(q, i)) i += src[i] === '\\' ? 2 : 1; const s = src.slice(at + q.length, i); i = Math.min(src.length, i + q.length); str.push([at, s]); out += c + src.slice(at + 1, i - 1).replace(/[^\n]/g, '_') + (i - at > 1 ? c : ''); continue } out += c; i++ } return { out, str: new Map(str) } }
export function check(src, A) {
  const bad = [], { out, str } = plain(String(src).replace(/\r\n/g, '\n')), text = String(src).replace(/\r\n/g, '\n').split('\n'), lineOf = i => out.slice(0, i).split('\n').length, say = (i, what) => { const line = lineOf(i); if (!/#\s*bpycheck:\s*ok\s*$/.test(text[line - 1] || '')) bad.push({ line, what }) }, own = new Set([...String(src).matchAll(/bl_idname\s*=\s*["']([\w.]+)["']/g)].map(m => m[1])), types = new Set(A.types);
  for (const m of out.matchAll(/\bbpy\.ops\.(\w+)\.(\w+)\s*\(/g)) {
    const name = m[1] + '.' + m[2], have = A.ops[name]; if (own.has(name)) continue; if (!have) { const g = Object.keys(A.ops).filter(k => k.startsWith(m[1] + '.')); say(m.index, `no operator bpy.ops.${name}${nearest(name, g.length ? g : Object.keys(A.ops))}`); continue }
    let i = m.index + m[0].length, depth = 1, fresh = true; for (; i < out.length && depth; i++) { const c = out[i]; if ('([{'.includes(c)) { depth++; fresh = false } else if (')]}'.includes(c)) depth--; else if (depth === 1 && c === ',') fresh = true; else if (depth === 1 && fresh && /[A-Za-z_]/.test(c)) { const k = /^(\w+)\s*=(?!=)/.exec(out.slice(i, i + 80)); if (k && !have.includes(k[1])) say(i, `bpy.ops.${name} has no setting "${k[1]}"${nearest(k[1], have)}; it takes ${have.slice(0, 12).join(', ') || 'nothing'}`); fresh = false; i += (/^\w+/.exec(out.slice(i)) || [''])[0].length - 1 } else if (!/\s/.test(c)) fresh = false }
  }
  for (const m of out.matchAll(/\bbpy\.types\.(\w+)/g)) if (!types.has(m[1]) && !new RegExp(`bpy\\.types\\.${m[1]}\\s*=`).test(out)) say(m.index, `no type bpy.types.${m[1]}${nearest(m[1], A.types)}`);
  // names given as text: nodes, modifiers, constraints and the render engine
  for (const [at, s] of str) { const before = out.slice(Math.max(0, at - 90), at); if (/^(Shader|Geometry|Compositor|Texture|Function)Node[A-Z]\w+$/.test(s) && !types.has(s)) say(at, `no node ${s}${nearest(s, A.types.filter(t => /Node/.test(t)))}`);
    else if (/\.render\.engine\s*(==|=|!=)\s*$/.test(before) && A.enums.engine.length && !A.enums.engine.includes(s)) say(at, `no render engine ${s}${nearest(s, A.enums.engine)}; this Blender has ${A.enums.engine.join(', ')}`);
    else for (const [k, key] of [['modifiers', 'Modifier.type'], ['constraints', 'Constraint.type']]) if (new RegExp(`\\.${k}\\.new\\s*\\([^()]*$`).test(before) && /^[A-Z][A-Z0-9_]+$/.test(s) && A.enums[key].length && !A.enums[key].includes(s) && (k === 'constraints' || /,\s*(type\s*=\s*)?$|type\s*=\s*$/.test(before))) say(at, `no ${k.slice(0, -1)} type ${s}${nearest(s, A.enums[key])}`) }
  return bad.sort((a, b) => a.line - b.line);
}

function selfTest() {
  let bad = 0; const T = (c, m) => { if (!c) { bad++; console.error('FAIL bpycheck: ' + m) } };
  const A = { version: '5.3.0', ops: { 'mesh.primitive_cube_add': ['size', 'location', 'rotation', 'scale'], 'mesh.primitive_uv_sphere_add': ['radius', 'location'], 'render.render': ['animation', 'write_still'], 'wm.read_factory_settings': ['use_empty'] }, types: ['ShaderNodeBsdfPrincipled', 'ShaderNodeTexImage', 'ShaderNodeOutputMaterial', 'Object', 'Operator'], enums: { 'Modifier.type': ['SUBSURF', 'BEVEL', 'NODES'], 'Constraint.type': ['TRACK_TO'], 'engine': ['BLENDER_EEVEE', 'BLENDER_WORKBENCH', 'CYCLES'] } };
  const go = s => check(s, A), one = (s, re, m) => { const r = go(s); T(r.length === 1 && re.test(r[0].what), m + ': ' + JSON.stringify(r)) };
  T(go(`import bpy\nbpy.ops.mesh.primitive_cube_add(size=2, location=(0, 0, 1))\no.modifiers.new('Soft', 'SUBSURF')\nn = t.nodes.new('ShaderNodeTexImage')\nsc.render.engine = 'CYCLES'\nk = cam.constraints.new('TRACK_TO')`).length === 0, 'a good script passes');
  one("bpy.ops.mesh.primitive_cube_ad(size=2)", /primitive_cube_ad .*primitive_cube_add/, 'planted fault: a misspelt operator, with the nearest'); one("bpy.ops.mesh.primitive_uv_sphere_add(size=1)", /no setting "size".*radius/, 'planted fault: a setting that operator does not have');
  one("sc.render.engine = 'BLENDER_EEVEE_NEXT'", /BLENDER_EEVEE_NEXT.*BLENDER_EEVEE/, 'planted fault: the engine name of another version'); one("n = nodes.new(type='ShaderNodeBsdfPrinciple')", /ShaderNodeBsdfPrincipled/, 'planted fault: a node that does not exist'); one("ob.modifiers.new(name='x', type='SUBSURFACE')", /SUBSURF/, 'planted fault: a modifier that does not exist');
  T(!go("# bpy.ops.mesh.gone()\ns = 'bpy.ops.mesh.gone()'\nbpy.ops.mesh.mine()  # bpycheck: ok").length, 'comments, quoted text and lines let through are not calls'); T(go("bpy.ops.mesh.primitive_cube_add(\n    size=2,\n    colour='red')")[0]?.line === 3, 'a call over several lines is read whole: ' + JSON.stringify(go("bpy.ops.mesh.primitive_cube_add(\n    size=2,\n    colour='red')")));
  T(!go("bpy.ops.mesh.primitive_cube_add('EXEC_DEFAULT', location=(f(a=1), 0, 0), size=max(1, 2))").length, 'a named value inside another call is not a setting'); T(!go("class X(bpy.types.Operator):\n    bl_idname = 'my.tool'\nbpy.ops.my.tool()").length, 'an operator the script registers itself is known'); one("x = bpy.types.Objekt", /Objekt.*Object/, 'planted fault: a type that does not exist');
  T(/bl_rna|get_rna_type/.test(ASK) && /json/.test(ASK), 'the question to Blender is there'); console.log(bad ? `bpycheck self-test: ${bad} FAILED` : 'bpycheck self-test: ok'); process.exit(bad ? 1 : 0);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), ai = argv.indexOf('--api'), from = ai >= 0 ? argv.splice(ai, 2)[1] : null;
  if (argv[0] === 'test') selfTest();
  else if (argv[0] === 'api') { const A = ask(), f = from || KEEP(); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(A)); console.log(`Blender ${A.version}: ${Object.keys(A.ops).length} operators, ${A.types.length} types. Kept in ${f}`) }
  else if (argv.length && argv.every(f => fs.existsSync(f))) {
    const f = from || KEEP(); if (!fs.existsSync(f)) { console.error('No list of this Blender yet: node scripts/bpycheck.mjs api (a few seconds, no render)'); process.exit(1) }
    const A = JSON.parse(fs.readFileSync(f, 'utf8')); let n = 0; for (const p of argv) for (const x of check(fs.readFileSync(p, 'utf8'), A)) { n++; console.log(`REFUSED ${path.basename(p)}:${x.line}  ${x.what}`) }
    console.log(n ? `${n} name${n > 1 ? 's' : ''} Blender ${A.version} does not have` : `ok: every name is in Blender ${A.version} (names only: it still has to be run)`); process.exit(n ? 2 : 0);
  } else { console.log('node scripts/bpycheck.mjs api | shot.py [more.py] [--api list.json] | test'); process.exit(1) }
}
